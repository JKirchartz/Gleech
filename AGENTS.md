# AGENTS.md

Project guidance and agreed design decisions for **Gleech** (fork of Glitchy3bitDither).

## Architecture & Single Source of Truth

- **Algorithm Registry (`src/core/algorithm-params.js`)**:
  - `algorithmParams` and `CATEGORY_META` are the canonical source of truth for algorithm names, descriptions, categories, parameter schemas, and CSS category slugs (`cssSlug`).
  - `getCategoriesFromParams(algorithmParams)` derives `gleech.categories` and `gleech.all` in `src/core/gleech-engine.js` — never maintain duplicate category or algorithm lists in UI components, workers, or `bin/gleech`.
  - `getDefaultOptions(algoName, { preserveAuto })` provides shared option initialization across `GlitchChooser.svelte`, `GlitchCruiser.svelte`, and `GlitchDocs.svelte`.
  - Shared UI category dropdowns use `src/components/AlgorithmSelect.svelte`.

- **Zero-Dependency Core Engine (`src/core/gleech-engine.js` & `src/core/engine-math.js`)**:
  - Must run identically in Node.js CLI/library (`index.js`), browser main thread, and Web Workers (`src/workers/gleech.worker.js`) with zero external dependencies.
  - All filters mutate standard `ImageData` (`{ data: Uint8ClampedArray, width, height }`) safely across arbitrary/odd/prime dimensions (e.g., `37x23`) without producing `NaN`, `Infinity`, or wiping alpha.
  - Always create typed array views with `byteOffset`: `new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2)`.
  - Avoid minified one-liners or cryptic single-letter aliases; keep code DRY and human-readable.

- **Reusable Pixel Sorting & Math Kernels**:
  - Pixel-sorting filters share the arbitrary-length core in `gleech-engine.js`: `sortPixelArray`, `sortPixelSpan`, `resolveSortMethod`, `computePixelScore`, and `gleech.sortMethods`.
  - Spatial/cell sorters (such as `voronoiPixelSort`, `sierpinskiXorSort`, `diagonalPixelSort`, `polarPixelSort`, and `anisotropicFlowSort`) should support selectable `sortMethod` options including `'perCell'` method cycling.
  - Shared heavy math kernels live in `src/core/engine-math.js`: Rec.601 luminance & Sobel gradients (`computeLumaFloat`, `computeSobelField`), Jump-Flood Voronoi tessellation (`computeVoronoiCells`), padded/tiled 2D Cooley-Tukey FFT (`fft1d`, `fft2d`, `applyFft2D`), table-driven error diffusion (`DIFFUSION_KERNELS`, `applyErrorDiffusion`), and ordered Bayer dithering (`BAYER_MATRICES`, `applyOrderedBayer`).

## UI & UX Decisions

- **Glitch Cruiser (`src/components/GlitchCruiser.svelte`)**:
  - Clicking **Load Sample Image** loads the sample image once; if the current source image is already the sample image, it does **not** re-iterate permutations (unlike clicking the center source tile).
  - **Reset to Original** remains functional when the sample image is loaded and restores the original 8 surrounding glitched tiles.
- **Theme**: White-mode default with `prefers-color-scheme: dark` (~50% grey) toggle support (`src/main.js`).
- **Build & Deployment**:
  - `npm run build` compiles the Vite multi-page app (`index.html`, `glitch.html`, `GlitchCruiser.html`, `GlitchChooser.html`, `gleech.js.html`) into `dist/` and syncs production assets + `.nojekyll` into `docs/`.
  - `.github/workflows/deploy.yml` splits GitHub Pages deployment into separate `build` (`actions/configure-pages@v5` + `actions/upload-pages-artifact@v3`) and `deploy` (`needs: build` + `actions/deploy-pages@v4`) jobs.

## Code Style & Verification

- **Formatting**: Follow `.editorconfig` (UTF-8, LF line endings, final newline, trimmed trailing whitespace except Markdown, 2-space indentation).
- **License**: Distributed under GPL-3.0 (see `LICENSE` and `CONTRIBUTING.md`).
- **Verification before finishing changes**:
  - `npm test` — syntax checks, `bin/gleech list`, unit tests (`test/test.js`), and the 128-algorithm verification test rig (`test/test-rig.js`).
  - `npm run lint` — ESLint checks across JS and Svelte files.
  - `npm run build` — production Vite + `/docs` build.
