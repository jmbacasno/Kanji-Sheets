const PRINT_IFRAME_ID = 'kanji-sheet-print-iframe';
const ASSET_WAIT_TIMEOUT_MS = 1500;
const TITLE_RESTORE_FALLBACK_MS = 1000;
const AFTERPRINT_REMOVE_DELAY_MS = 250;

export interface PrintInIframeOptions {
  elementId: string;
  title?: string;
  pageCssSize: string;
}

function buildPrintOverrideCss(pageCssSize: string): string {
  return `
    @page {
      size: ${pageCssSize};
      margin: 0;
    }

    :root {
      color-scheme: light;
    }

    html,
    body {
      background: #ffffff !important;
      color: #1f1d1b !important;
      margin: 0 !important;
      padding: 0 !important;
      width: auto !important;
      height: auto !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .practice-sheet-print-root {
      display: block !important;
      gap: 0 !important;
      padding: 0 !important;
      margin: 0 !important;
      transform: none !important;
      width: 100% !important;
    }

    .practice-sheet-scale-frame {
      display: block !important;
      width: auto !important;
      height: auto !important;
      overflow: visible !important;
      margin: 0 !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: page;
      page-break-after: always;
    }

    .practice-sheet-scale-frame:last-child {
      break-after: auto;
      page-break-after: auto;
    }

    .practice-sheet-page {
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      margin: 0 !important;
      transform: none !important;
      overflow: hidden !important;
      break-inside: avoid;
      page-break-inside: avoid;
    }
  `;
}

function waitForStylesheet(link: HTMLLinkElement): Promise<void> {
  if (link.sheet) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      link.removeEventListener('load', done);
      link.removeEventListener('error', done);
      resolve();
    };
    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
  });
}

function waitForIframeAssets(
  iframeDoc: Document,
  stylesheetLinks: HTMLLinkElement[]
): Promise<void> {
  const linkPromises = stylesheetLinks.map(waitForStylesheet);
  const fontsPromise =
    iframeDoc.fonts && 'ready' in iframeDoc.fonts
      ? iframeDoc.fonts.ready.then(() => undefined).catch(() => undefined)
      : Promise.resolve();

  const allReady = Promise.all([...linkPromises, fontsPromise]).then(
    () => undefined
  );

  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, ASSET_WAIT_TIMEOUT_MS);
    void allReady.finally(() => {
      window.clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Clones the target print root into a hidden off-screen iframe and prints from
 * the iframe window so the main app never enters @media print layout.
 * Returns a cleanup function that cancels pending work and removes the iframe.
 */
export function printElementInIframe({
  elementId,
  title,
  pageCssSize,
}: PrintInIframeOptions): (() => void) | null {
  const source = document.getElementById(elementId);
  if (!source) return null;

  document.getElementById(PRINT_IFRAME_ID)?.remove();

  const iframe = document.createElement('iframe');
  iframe.id = PRINT_IFRAME_ID;
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('tabindex', '-1');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '100vw';
  iframe.style.height = '100vh';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  document.body.appendChild(iframe);

  const iframeWin = iframe.contentWindow;
  const iframeDoc = iframe.contentDocument ?? iframeWin?.document;
  if (!iframeWin || !iframeDoc) {
    iframe.remove();
    return null;
  }

  iframeDoc.open();
  iframeDoc.write(
    '<!doctype html><html lang="en"><head></head><body></body></html>'
  );
  iframeDoc.close();

  const nextTitle = (title ?? '').trim();
  const previousParentTitle = document.title;
  iframeDoc.title = nextTitle || previousParentTitle;

  // Copy stylesheets and inline <style> blocks into the iframe using absolute hrefs
  const stylesheetLinks: HTMLLinkElement[] = [];
  for (const node of Array.from(document.head.children)) {
    if (node instanceof HTMLLinkElement) {
      if (node.rel.toLowerCase() !== 'stylesheet' || !node.href) continue;
      const clonedLink = iframeDoc.createElement('link');
      clonedLink.rel = 'stylesheet';
      clonedLink.href = node.href;
      if (node.media) clonedLink.media = node.media;
      if (node.crossOrigin) clonedLink.crossOrigin = node.crossOrigin;
      iframeDoc.head.appendChild(clonedLink);
      stylesheetLinks.push(clonedLink);
    } else if (node instanceof HTMLStyleElement) {
      iframeDoc.head.appendChild(iframeDoc.importNode(node, true));
    }
  }

  // Append explicit print overrides last so they always win
  const overrideStyle = iframeDoc.createElement('style');
  overrideStyle.textContent = buildPrintOverrideCss(pageCssSize);
  iframeDoc.head.appendChild(overrideStyle);

  // Clone only the requested print root (keeps the live app completely untouched)
  iframeDoc.body.appendChild(iframeDoc.importNode(source, true));

  let cancelled = false;
  let titleTimer: number | null = null;
  let removeTimer: number | null = null;
  let titleRestored = false;

  const restoreParentTitle = () => {
    if (titleRestored) return;
    titleRestored = true;
    if (document.title === nextTitle && nextTitle) {
      document.title = previousParentTitle;
    }
  };

  const handleAfterPrint = () => {
    if (titleTimer !== null) {
      window.clearTimeout(titleTimer);
      titleTimer = null;
    }
    restoreParentTitle();
    if (removeTimer !== null) window.clearTimeout(removeTimer);
    removeTimer = window.setTimeout(() => {
      iframe.remove();
    }, AFTERPRINT_REMOVE_DELAY_MS);
  };

  const cleanup = () => {
    cancelled = true;
    if (titleTimer !== null) {
      window.clearTimeout(titleTimer);
      titleTimer = null;
    }
    if (removeTimer !== null) {
      window.clearTimeout(removeTimer);
      removeTimer = null;
    }
    restoreParentTitle();
    iframeWin.removeEventListener('afterprint', handleAfterPrint);
    iframe.remove();
  };

  void waitForIframeAssets(iframeDoc, stylesheetLinks).then(() => {
    if (cancelled) return;

    iframeWin.requestAnimationFrame(() => {
      if (cancelled) return;
      iframeWin.requestAnimationFrame(() => {
        if (cancelled) return;

        if (nextTitle) {
          document.title = nextTitle;
          titleTimer = window.setTimeout(
            restoreParentTitle,
            TITLE_RESTORE_FALLBACK_MS
          );
        }

        iframeWin.addEventListener('afterprint', handleAfterPrint, {
          once: true,
        });

        try {
          iframeWin.focus();
          iframeWin.print();
        } catch {
          cleanup();
        }
      });
    });
  });

  return cleanup;
}
