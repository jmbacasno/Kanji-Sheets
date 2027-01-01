import type { ReactElement } from 'react';
import type { DocumentProps } from '@react-pdf/renderer';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import { sanitizePdfFilename } from '@/utils/paginatePracticeSheet';
import { SHEET_FONT_URLS } from '@/utils/practiceSheetBlueprint';

let baseFontsRegistered = false;
let kleeFontRegistered = false;

function registerFonts(
  Font: typeof import('@react-pdf/renderer').Font,
  needsKleeFallback: boolean
) {
  if (!baseFontsRegistered) {
    Font.register({
      family: 'Zen Maru Gothic',
      fonts: [
        { src: SHEET_FONT_URLS.zenMaruRegular, fontWeight: 400 },
        { src: SHEET_FONT_URLS.zenMaruMedium, fontWeight: 500 },
      ],
    });

    Font.register({
      family: 'Zen Old Mincho',
      fonts: [{ src: SHEET_FONT_URLS.zenOldMinchoBold, fontWeight: 700 }],
    });

    Font.registerHyphenationCallback((word) => [word]);
    baseFontsRegistered = true;
  }

  if (needsKleeFallback && !kleeFontRegistered) {
    Font.register({
      family: 'Klee One',
      fonts: [{ src: SHEET_FONT_URLS.kleeOneRegular, fontWeight: 400 }],
    });
    kleeFontRegistered = true;
  }
}

export async function loadPracticeSheetPdfRuntime(needsKleeFallback: boolean) {
  const [
    { createElement },
    { Font, PDFViewer, pdf },
    { PracticeSheetPdfDocument },
  ] = await Promise.all([
    import('react'),
    import('@react-pdf/renderer'),
    import('@/pdf/PracticeSheetPdfDocument'),
  ]);

  registerFonts(Font, needsKleeFallback);

  return {
    createElement,
    PDFViewer,
    pdf,
    PracticeSheetPdfDocument,
    kleeFallbackLoaded: kleeFontRegistered,
  };
}

export async function createPracticeSheetPdfBlob({
  entries,
  options,
  strokesByChar,
}: {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
}): Promise<Blob> {
  const needsKleeFallback = entries.some(
    (entry) => !(strokesByChar[entry.character]?.paths.length ?? 0)
  );

  const { createElement, pdf, PracticeSheetPdfDocument, kleeFallbackLoaded } =
    await loadPracticeSheetPdfRuntime(needsKleeFallback);

  const documentElement = createElement(PracticeSheetPdfDocument, {
    entries,
    options,
    strokesByChar,
    kleeFallbackLoaded,
  }) as unknown as ReactElement<DocumentProps>;

  return pdf(documentElement).toBlob();
}

export async function generatePracticeSheetPdf({
  entries,
  options,
  strokesByChar,
}: {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
}): Promise<void> {
  if (entries.length === 0) return;

  const blob = await createPracticeSheetPdfBlob({
    entries,
    options,
    strokesByChar,
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizePdfFilename(options.title);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function printPracticeSheetPdf({
  entries,
  options,
  strokesByChar,
}: {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
}): Promise<void> {
  if (entries.length === 0) return;

  const blob = await createPracticeSheetPdfBlob({
    entries,
    options,
    strokesByChar,
  });

  const url = URL.createObjectURL(blob);

  await new Promise<void>((resolve, reject) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(url);
      }, 60_000);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          iframe.remove();
          URL.revokeObjectURL(url);
          reject(new Error('PDF print frame unavailable'));
          return;
        }
        win.focus();
        win.print();
        cleanup();
        resolve();
      } catch (err) {
        iframe.remove();
        URL.revokeObjectURL(url);
        reject(err instanceof Error ? err : new Error('PDF print failed'));
      }
    };

    iframe.onerror = () => {
      iframe.remove();
      URL.revokeObjectURL(url);
      reject(new Error('Could not load PDF for printing'));
    };

    iframe.src = url;
    document.body.appendChild(iframe);
  });
}
