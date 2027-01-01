# Kanji Sheet

A simple web app for creating printable Japanese kanji practice sheets—complete with stroke order guides, custom grids, live preview, and PDF export.

<!-- Add a screenshot or short demo GIF here, e.g.: ![Kanji Sheet Demo](./docs/demo.gif) -->

## Why I built it

When studying kanji, I kept running into the same problem: most printable worksheets online are fixed PDFs that don't match the exact characters I'm learning. I wanted a simple, clean tool where I can pick the kanji I need, adjust the layout, preview it right away, and print or download a neat practice sheet.

## Features

- **Easy kanji search** — Browse 2,383 kanji by meaning, reading, JLPT level (`N5`–`N1`), or school grade. You can also paste Japanese text to pull out and add matching kanji all at once.
- **Quick sets & custom order** — Start fast with preset lists (`Elements`, `Numbers`, `Nature`, `Time`), and drag or use arrow buttons to arrange characters in the order you want.
- **Live sheet preview** — See your worksheet update as you edit, sized accurately for `A4`, `US Letter`, and `Legal` paper with zoom and single/all-page views.
- **Right-click quick preview** — Right-click anywhere on the sheet (or on a single kanji) to open the PDF preview, view a focused 3-row sheet for that character, inspect a page up close, print, download, reorder, or remove it.
- **Flexible sheet settings** — Pick paper size (`A4`, `US Letter`, `Legal`), guide lines (`Cross`, `Line`, `Dots`, `Blank`), rows per kanji (`1`–`5`), box size (`Small`, `Medium`, `Large`), and trace guides (`None`, `3`, `Whole row`).
- **Clear kanji details** — Displays the kanji beside its meaning, stroke count, JLPT level, `音` (On'yomi), `訓` (Kun'yomi), and `例` (example word), with toggles for `Name & date line`, `Readings`, `Example word`, and `Stroke order`.
- **Consistent preview & PDF** — Both the live preview and downloaded PDF share the same layout rules so what you see matches what you print.
- **Save locally & dark mode** — Save favorite sheets in your browser and switch comfortably between light and dark mode.
- **Ready for GitHub Pages** — Includes a GitHub Actions workflow so you can deploy it as a free static site with minimal setup.

## Built with

React 19, TypeScript, Vite 8, Tailwind CSS v4, `@react-pdf/renderer`, Lucide React, and GitHub Actions.

## Getting started

```bash
# Install dependencies
npm install

# Run locally at http://localhost:3000
npm run dev
```

### Useful scripts

```bash
npm run dev      # Start the dev server
npm run lint     # Check code with ESLint
npm run build    # Build the app into dist/
npm run start    # Preview the production build
```

### Environment & deployment

If you need a custom base path for manual hosting, copy `.env.example` to `.env` and update:

```env
VITE_BASE_PATH="/"
```

To deploy with **GitHub Pages**, push to `main` (or `master`), then go to **Settings → Pages → Build and deployment → Source** and pick **GitHub Actions**. The workflow automatically handles the base path and publishes your site.

## Resources

- **[KanjiVG](https://kanjivg.tagaini.net/)** by Ulrich Apel & contributors — Stroke order paths (`CC BY-SA 3.0`)
- **[OpenJLPT](https://github.com/evanclan/OpenJLPT)** by evanclan & contributors — Kanji info, JLPT levels, grades, readings, and meanings (`CC BY-SA 4.0`)
- **[JMdict Simplified](https://github.com/scriptin/jmdict-simplified)** by scriptin & EDRDG — Vocabulary examples, readings, and meanings (`CC BY-SA 4.0`)
- **[KRADFILE](https://www.edrdg.org/krad/kradinf.html)** by EDRDG / Jim Breen & scriptin — Kanji components (`CC BY-SA 3.0`)
- **[Kangxi Radicals (Wikipedia)](https://en.wikipedia.org/wiki/Kangxi_radical)** — Radical reference data (`CC BY-SA 4.0`)
- **[Google Fonts](https://fonts.google.com/)** & **[jsDelivr](https://www.jsdelivr.com/)** — `Zen Old Mincho`, `Zen Maru Gothic`, `Klee One`, `Kosugi Maru`, and `LXGW WenKai TC` (`SIL OFL 1.1` / `Apache-2.0`)

## License

The app code is licensed under the [MIT License](./LICENSE). The kanji datasets and fonts belong to their original creators under the licenses listed in [Resources](#resources)—please keep those credits if you share or reuse them.

---

I made this for myself and for fellow Japanese learners. I hope it helps with your studies. 頑張ってください! 🔥
