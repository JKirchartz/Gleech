# Gleech

Universal image glitching and 3-bit dithering engine for **Node.js CLI & scripts** and **Web Browsers** — a modernized fork of [Glitchy3bitDither](https://github.com/JKirchartz/Glitchy3bitdither/).

Gleech is an aleatoric image mutation suite featuring **128 algorithms** across **9 categories**: procedural pixel sorting, Voronoi tessellation, FFT/Radon/Haar spectral corruption, reaction-diffusion & cellular automata databending, ordered/error-diffusion/blue-noise dithering, analog CRT/VHS/NTSC tracking emulation, digital broadcast artifacts, non-Euclidean geometry warps, and perceptual color shifts. Run it directly from the terminal, chain filters in Node.js scripts, or embed the zero-dependency core engine in browser apps with Web Workers and `OffscreenCanvas`.

---

## Features

- **128 Algorithmic Mutators (9 Categories)**: Presets, Databending & Byte Corruption, JPEG & Anti-JPEG Corruption, Digital TV & Broadcast, Analog TV & CRT, Dithering, Pixel Sorting, Geometry & Slicing, and Color Shifts.
- **Composable Pixel Sorting Engine**: Shared, arbitrary-length sorting core supporting `luma`, `hue`, `saturation`, `red`, `green`, `blue`, `uint32`, `dumbsort`, `random`, and `perCell` cycling across spatial, edge-guided, polar, diagonal, Voronoi, flow, and Sierpinski sorters.
- **Node.js CLI Application**: Executable via `npx gleech` or global installation, complete with categorized directory listings (`list`) and per-algorithm parameter inspection (`info`).
- **Programmatic Node.js Library**: Supports async/await, Jimp method chaining pipelines, legacy callbacks, and file-to-file processing.
- **Zero-Dependency Browser Engine**: Core filter engine (`src/core/gleech-engine.js`) and shared math kernels (`src/core/engine-math.js`) operate directly on standard `ImageData` and typed pixel arrays.
- **Multi-Threaded Web Workers**: Worker pool (`src/workers/worker-pool.js`) with transferable buffers and `OffscreenCanvas` keeps UI interactions responsive during heavy renders.
- **Modular Svelte Web Components**: Custom elements (`<glitch-docs>`, `<glitch-only>`, `<glitch-cruiser>`, `<glitch-chooser>`, `<glitch-canvas>`, `<glitch-dialog>`) usable directly in HTML pages.

---

## Web Applications & Interactive Explorers

When running the web app with Vite (`npm run dev` on port `3000`):

- **[Documentation & Live Explorer](index.html) (`/index.html` or `/`)**: Searchable catalog of all 128 algorithms with live parameter sliders, Web Worker execution metrics, and copyable CLI/JS snippets.
- **[Glitch Only](glitch.html) (`/glitch.html`)**: Focused single-canvas interactive glitch studio with real-time controls.
- **[Glitch Cruiser](GlitchCruiser.html) (`/GlitchCruiser.html`)**: 3x3 automated cruising workspace generating simultaneous randomized glitch permutations around a source frame.
- **[Glitch Chooser](GlitchChooser.html) (`/GlitchChooser.html`)**: Evolutionary side-by-side breeding tool for iteratively steering mutations across generations.

---

## Command-Line Interface (CLI)

**Requirement:** Node.js **22 or later** (`engines.node: ">=22"`).
Supports PNG, JPEG, BMP, GIF, TIFF, and ICO input/output files.

### Installing the CLI

```bash
# Option 1: Install globally from npm
npm install -g gleech

# Option 2: Run once without installing
npx gleech ditherFloydSteinberg input.jpg output.png

# Option 3: Install globally from a local git clone
git clone https://github.com/jkirchartz/Gleech.git
cd Gleech
npm install
npm link            # Makes the `gleech` command available globally

# Or run directly from the repo without linking:
node ./bin/gleech ditherFloydSteinberg input.jpg output.png
```

### CLI Syntax

```bash
gleech <algorithm> <input> <output> [--param=val ...] [positionalParams...]
gleech <input> <output> [algorithm] [--param=val ...]
gleech list
gleech info <algorithm>
gleech completion <bash|fish>
```

The CLI is quiet by default (pass `-v` or `--verbose` to print dimensions, timing, and which algorithms `theWorks` / `randomGlitch` selected). Parameters can be passed as `--name=value` flags (check `gleech info <algorithm>` for available options) or positionally in parameter order.

### CLI Commands & Options

| Command / Option | Description |
|---|---|
| `gleech <algo> <in> <out> [params...]` | Glitches `<in>` using `<algo>` and writes the result to `<out>`. |
| `gleech <in> <out> [algo] [params...]` | Convenience syntax defaulting to `theWorks` if `<algo>` is omitted. |
| `gleech list` | Prints a categorized directory of all 128 algorithms. |
| `gleech info <algo>` | Displays description, CLI/API syntax, and editable parameters for `<algo>`. |
| `gleech completion <bash\|fish>` | Prints a shell completion script for Bash or Fish. |
| `-v, --verbose` | Prints image dimensions, timing, and chosen random presets. |
| `-V, --version` | Outputs the current version number (`-v` alone also prints version). |
| `-h, --help` | Displays CLI usage help. |

### CLI Examples

```bash
# Direct algorithm invocation:
gleech ditherFloydSteinberg photo.jpg dithered.png

# Convenience syntax (defaults to `theWorks` when algorithm is omitted):
gleech photo.jpg glitched.png

# Full randomized multi-pass glitch with verbose logging:
gleech theWorks photo.jpg glitched.png -v

# Pixel funk with positional parameter (blockSize=8):
gleech pixelFunk photo.jpg funky.png 8

# Named parameter flags (use `gleech info <algo>` to see all flags):
gleech voronoiPixelSort photo.jpg voronoi.png --cells=64 --sortMethod=perCell --axis=radial

# Spectral FFT hologram filter:
gleech fftHologramFilter photo.jpg hologram.png

# List all available algorithms or inspect one:
gleech list
gleech info voronoiPixelSort
```

### Shell Completions (Bash & Fish)

The CLI includes dynamic tab-completion for commands, all 128 algorithms, file paths, and per-algorithm `--param=val` flags (`completions/gleech.bash` and `completions/gleech.fish`).

**Bash:**
```bash
# Load in the current shell:
source <(gleech completion bash)

# Or install persistently (Linux / macOS bash-completion):
mkdir -p ~/.local/share/bash-completion/completions
gleech completion bash > ~/.local/share/bash-completion/completions/gleech
```

**Fish:**
```fish
# Load in the current shell:
gleech completion fish | source

# Or install persistently:
mkdir -p ~/.config/fish/completions
gleech completion fish > ~/.config/fish/completions/gleech.fish
```

---

## Programmatic Library Usage (`npm install gleech`)

### 1. Node.js (Async/Await & Method Chaining)

```javascript
import { gleech } from 'gleech';

// Option A: Quick one-liner file processing
await gleech.glitchFile('portrait.jpg', 'glitched.png', 'ditherFloydSteinberg');

// Option B: Multi-filter pipeline with method chaining
const image = await gleech.read('photo.jpg');
image
  .pixelFunk(6)
  .shortsort()
  .ditherBayer();

await image.writeAsync('glitched-pipeline.png');
```

Legacy Node callback style is also supported:

```javascript
gleech.read('photo.jpg', (err, image) => {
  if (err) throw err;
  image.fractal().ditherBayer().write('output.png');
});
```

### 2. Browser & HTML5 Canvas

The core engine operates on standard `ImageData` with zero external dependencies:

```javascript
import { gleech } from 'gleech/core';

const canvas = document.getElementById('myCanvas');
const ctx = canvas.getContext('2d');
const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

// In-place mutation:
gleech.voronoiPixelSort(imageData, { cells: 64, sortMethod: 'perCell' });

// Render back to canvas:
ctx.putImageData(imageData, 0, 0);
```

### 3. Multi-Threaded Web Workers & OffscreenCanvas

Transfer `ArrayBuffer` memory directly to a Web Worker for zero-copy background rendering:

```javascript
import { gleech } from 'gleech/core';

self.onmessage = (e) => {
  const { buffer, width, height, algo, options } = e.data;
  const imageData = new ImageData(new Uint8ClampedArray(buffer), width, height);

  gleech[algo](imageData, options);

  self.postMessage({ buffer: imageData.data.buffer }, [imageData.data.buffer]);
};
```

---

## Algorithm Catalog (128 Algorithms)

All algorithms, categories, descriptions, and parameter schemas are defined in `src/core/algorithm-params.js` and shared across the engine, UI components, documentation explorer, and CLI.

### Presets (7)
- `theWorks`: Stochastically chains 2–5 distinct non-preset glitch algorithms to mutilate the original image without overriding it.
- `randomGlitch`: Randomly samples 2–4 distinct non-preset glitch algorithms.
- `glitch`: Stochastic combination of slicing, channel swapping, and sorting.
- `preset1`: Pixel funk clustered blocks combined with super color shift and Floyd-Steinberg dithering.
- `preset2`: Horizontal slicing paired with RGB channel displacement and CRT sine wave.
- `preset3`: DCT 8x8 block rotation, RF multipath antenna ghosts, and bottom VCR head tracking noise.
- `preset4`: MPEG-TS packet drop macroblocks, interlace comb jitter, and Bayer matrix dithering.

### Databending & Byte Corruption (11)
- `databend`: Treats the image pixel buffer as a raw uncompressed audio stream and injects audio-style echoes, reverb, bitcrushing, and ring modulation.
- `headerShear`: Simulates corrupting an image container stride header and reading pixel offsets misaligned.
- `bytebeatRaster`: Synthesizes 8-bit chiptune algorithmic audio math equations directly onto pixel rows as interference waveforms.
- `audioEchoBend`: Simulates analog audio delay line distortion applied horizontally over packed pixel channels.
- `pngFilterRunaway`: Emulates broken PNG Paeth/Sub scanline prediction causing infinite differential color bleed.
- `hilbertCurveBend`: Maps 2D image coordinates onto a continuous 1D space-filling Hilbert curve, injects audio databending along the curve, and maps back.
- `cellularAutomataBend`: Evolves Wolfram Elementary 1D Cellular Automata (Rule 30, 90, 110, 150, 184) row-by-row over image bitstreams.
- `reactionDiffusionCorrupt`: Simulates Gray-Scott chemical reaction-diffusion PDEs directly seeded by image luminance, generating Turing spots and coral fingerprints.
- `physarumSlime`: Simulates thousands of Physarum slime-mold chemotaxis agents navigating image brightness gradients and leaving glowing transport networks.
- `lichtenbergArcs`: Grows recursive high-voltage dielectric breakdown lightning trees following bright pathways across the canvas.
- `conwayLifeGlitch`: Seeds Conway's Game of Life from bright pixel silhouettes and steps cellular evolution across color planes.

### JPEG & Anti-JPEG Corruption (13)
- `jpegBlockRot`: Rotates discrete cosine transform (DCT) macroblocks and swaps chroma matrices.
- `mosquitoRings`: Simulates Gibbs ringing artifacts and high-frequency mosquito distortion around sharp edges.
- `chromaBleed420`: Simulates YUV 4:2:0 subsampling color smearing across horizontal luma transitions.
- `huffmanSlip`: Simulates Huffman entropy decoding desynchronization, drifting downstream scanline rows.
- `nyquistPoison`: Injects spatial frequency aliasing exceeding the Nyquist sampling limit into high-frequency blocks.
- `restartMarkerDrop`: Simulates lost JPEG RST markers, desynchronizing subsequent MCU blocks.
- `quantizeCrush`: Extreme high-frequency quantization matrix compression crushing blocks into step patterns.
- `subsamplingShear`: Horizontal and diagonal subsampling shearing distortion applied to chroma planes.
- `ghostBlocks`: Repeats and blends echoes of preceding 8x8 macroblocks over subsequent image coordinates.
- `haarWaveletCorrupt`: Transforms pixel blocks via 2D Haar Discrete Wavelet Transform (JPEG2000), drops/scrambles detail coefficients, and reconstructs blocky spectral echoes.
- `phaseSpectrumGlitch`: Computes 2D Fast Fourier Transform per tile, scrambles phase/magnitude spectra, and inverts back for eerie wave-interference echoes.
- `radonSinogram`: Projects the image along rotating angles into a CT Radon sinogram, glitches/shifts projection rays, and performs filtered back-projection.
- `fftHologramFilter`: Applies 2D Cooley-Tukey FFT spectral masks (ring band-pass, high-pass edge extraction, notch comb, or conjugate phase ghosting).

### Digital TV & Broadcast (7)
- `tsPacketLoss`: Simulates 188-byte MPEG Transport Stream packet drop corruptions.
- `macroblockFreeze`: Simulates dropped P-frame / I-frame vectors locking stale blocks while pixels shift underneath.
- `digitalArtifacts`: Multi-band digital terrestrial broadcast (ATSC/DVB-T) multipath interference and burst error blocks.
- `datamoshBloom`: Simulates I-frame removal and P-frame motion vector accumulation, bleeding textures outward along brightness gradients.
- `attributeClash`: Quantizes 8x8 blocks to 2 colors each like ZX Spectrum hardware, creating iconic retro color-bleed clash.
- `teletextMosaic`: Converts the frame into 2x3 Teletext / Videotex block-mosaic graphics with broadcast row colors.
- `amigaHam6`: Emulates Commodore Amiga Hold-And-Modify (HAM6) sequential scanline decoding where pixels hold or modify one RGB channel at a time, leaving classic horizontal color fringing.

### Analog TV & CRT (14)
- `DrumrollHorizontal`: Simulates CRT horizontal sync pulse wobble and scanline shifting.
- `DrumrollVertical`: Simulates CRT vertical sync pulse drift rolling the raster vertically.
- `DrumrollHorizontalWave`: Emulates sinusoidal horizontal hold failure and wavy raster distortion.
- `DrumrollVerticalWave`: Emulates sinusoidal vertical hold wave distortion.
- `vcrTracking`: Emulates VHS magnetic tape head switching noise and tracking tear bands at frame bottom.
- `verticalHold`: Emulates analog CRT vertical hold failure rolling the image frame with blanking bar gap.
- `antennaGhost`: Emulates RF multipath over-the-air broadcast ghosting with attenuated horizontal offsets.
- `interlaceJitter`: Separates even and odd interlaced scan fields with subtle spatial combing and vibration.
- `ntscRainbow`: Simulates NTSC composite YIQ chroma subcarrier cross-color rainbow shimmering along high-contrast edges.
- `crtPhosphorMask`: Emulates curved CRT television glass with RGB aperture grille phosphor triads, bloom, and vignette.
- `analogVideoFeedback`: Simulates pointing a camera at a CRT monitor with scaled, rotated recursive video tunnel echoes and chroma trail saturation.
- `ruttEtraSynth`: Emulates a 1970s Rutt/Etra analog video synthesizer distorting raster scanlines vertically by luminance into glowing wireframe terrain.
- `anamorphicGlare`: Simulates anamorphic cinema lens bloom and horizontal streak flares across bright highlights.
- `apple2NtscArtifact`: Simulates Apple II 1-bit NTSC artifact coloring where alternating even/odd bit runs bloom into purple, green, blue, and orange scanline fringes.

### Dithering (14)
- `ditherFloydSteinberg`: Classic Floyd-Steinberg error-diffusion dithering distributing quantization error to neighbors.
- `ditherAtkinsons`: Bill Atkinson's error-diffusion algorithm preserving high contrast with crisp bright highlights (classic Macintosh).
- `ditherBayer`: Ordered Bayer 4x4 threshold matrix dithering creating structured halftone crosshatching.
- `ditherBayer3`: 3-bit RGB Bayer matrix dithering with 8-color primary palette output.
- `dither8Bit`: Block-based 8-bit retro color quantization with pixelated resolution stepping.
- `ditherHalftone`: Simulates newspaper print rotogravure halftone dots.
- `ditherBitmask`: Logical bitwise AND masking across color byte channels.
- `ditherRandom`: Stochastic noise thresholding creating organic film grain.
- `ditherRandom3`: Stochastic RGB noise thresholding yielding chromatic speckle.
- `ditherRiemersma`: Diffuses quantization error along a space-filling Hilbert curve, eliminating directional worm patterns.
- `ditherBlueNoise`: Organic film-grain quantization using a tiled 32x32 Void-and-Cluster blue-noise threshold matrix.
- `gameBoyLcd`: 4-shade DMG olive, Pocket gray, or Virtual Boy red ordered Bayer dithering with subpixel dot-matrix grid.
- `guillocheEngrave`: Currency-style sinusoidal undulating engraving lines and shadow crosshatching tracking luminance.
- `cgaPalette4Color`: Quantizes frames with Bayer dithering into authentic 1981 4-color IBM CGA Mode 4 palettes.

### Pixel Sorting (22)
- `pixelFunk`: Pixelates random blocks across the image with cluster jitter.
- `superPixelFunk`: Enlarged pixelation blocks infused with primary color tinting.
- `sort`: Sorts entire image pixel buffer by packed uint32, luminance, hue, saturation, or RGB channels.
- `shortsort`: Sorts short contiguous segments of the pixel buffer using a configurable or per-segment sort method.
- `shortdumbsort`: Sorts short segments by lexicographical string or configurable metric.
- `slicesort`: Takes arbitrary slices and sorts their pixel arrays with a configurable or per-slice method.
- `sortStripe`: Sorts isolated vertical column stripes across the canvas.
- `sortRows`: Sorts horizontal pixel rows sequentially with configurable or per-row sort methods.
- `randomSortRows`: Sorts or shuffles randomly selected horizontal scanlines.
- `dumbSortRows`: Sorts selected rows lexicographically or by per-row metric.
- `pixelSort`: Interval-based sorting across horizontal, vertical, or diagonal axes bounded by brightness or edge contours.
- `edgePixelSort`: Detects structural image edges and sorts pixel spans bounded by contours without rendering the edges.
- `edgeMotionSort`: Detects edges and sorts pixels on only one side from left to right, creating directional motion-blur streaks while keeping the opposite edge crisp.
- `meltSort`: Detects edges and melts pixels downward from top to bottom in organic variable-length drips while keeping the top edge sharp.
- `extremeEdgeMotionSort`: High-sensitivity one-sided edge sorter blasting long directional motion-blur streaks across the canvas while keeping the opposite edge crisp.
- `extremeMeltSort`: Liquefies detected edges into deep full-bleed stalactite waterfalls dripping top-to-bottom across the frame.
- `edgeCascadeSort`: Two-axis extreme edge sort: liquefies contours top-to-bottom then shears melted ridges left-to-right into sweeping shards.
- `diagonalPixelSort`: Sweeps parallel lines across any arbitrary angle and sorts pixel spans using selectable or per-span cycling methods.
- `polarPixelSort`: Sorts pixels along concentric circular rings or outward radial rays with configurable or per-ring/ray sort methods.
- `anisotropicFlowSort`: Traces curved tangent streamlines with curl turbulence and sorts pixels along flowing contours.
- `voronoiPixelSort`: Tessellates the frame with Jump-Flood Voronoi polygons and sorts each crystal cell with its own selectable or per-cell sort method and axis.
- `sierpinskiXorSort`: Partitions scanlines using Pascal/Sierpinski triangle (`(x & y) === 0`) or carpet masks and sorts inside voids with selectable or per-void methods.

### Geometry & Slicing (25)
- `slice`: Displaces random rectangular horizontal bands of pixels across the canvas.
- `slice2`: Subtle high-frequency horizontal band displacements.
- `slice3`: Wide horizontal band offsets with wrap-around tearing.
- `superSlice`: Cascading sequence of multi-slice passes.
- `superSlice2`: Iterative multi-algorithm slicing pipeline.
- `scanlines`: Overlays analog CRT aperture grille horizontal phosphor scanlines.
- `focusImage`: Distorts edge sharpness while maintaining central focal alignment.
- `fractal`: Recursively subdivides and clones quadrant frames across the canvas.
- `fractal2`: High-frequency fractal repetition across scaled viewports.
- `fractalGhosts`: Overlays translucent fractal ghost reflections across the image.
- `fractalGhosts2`: Multi-scale fractal ghost reflections.
- `fractalGhosts3`: Fractal ghosting applied selectively to individual color channels.
- `fractalGhosts4`: High-density color channel fractal reflection.
- `quadtreeShatter`: Recursively subdivides high-variance regions into a quadtree and averages, flips, or swaps leaf blocks.
- `voronoiShatter`: Tessellates canvas into cellular Voronoi shards with displaced interiors and crystalline edges.
- `seamCarveMelt`: Removes lowest-energy Sobel seams and stretches the remaining geometry for surreal content-aware warps.
- `slitScanWarp`: Applies progressive spatial-temporal phase displacement creating elastic ribbon and spiral slit-scan warps.
- `complexOrbitWarp`: Iterates `z = z^2 + c` across normalized canvas coordinates to fold texture UVs into fractal orbit traps.
- `kuwaharaOilMelt`: Summed-area accelerated 4-quadrant variance filter turning edges into glossy, blocky acid-paint slabs.
- `curlFluidMarbling`: Advects pixels through a divergenceless curl-noise flow field like Ebru water-marbled paint.
- `conformalDroste`: Log-polar conformal mapping (`w = alpha * ln z`) winding the frame into an infinite Escher spiral.
- `kaleidoscopeFold`: Reflects polar image wedges across dihedral Coxeter mirror symmetry planes into crystalline mandalas.
- `waveCaustics`: Simulates 2D damped wave PDE interference seeded from edges and refracts light into bright caustics.
- `peronaMalikDiffusion`: Anisotropic heat PDE melting flat regions into porcelain silk while leaving strong contours sharp.
- `lineIntegralConv`: Cabral-Leedom Line Integral Convolution brushing color & charcoal grain along smoothed contour tangents.

### Color Shifts (15)
- `rgb_glitch`: Splits red, green, and blue color channels with spatial displacement.
- `superShift`: Displaces all primary color planes across multiple coordinate axes.
- `colorShift`: Permutes RGB color channel values (e.g. Red->Blue, Green->Red).
- `colorShift2`: Inverts selective color components with chromatic tinting.
- `redShift`: Selectively boosts or shifts the red color spectrum.
- `greenShift`: Selectively boosts or shifts the green color spectrum.
- `blueShift`: Selectively boosts or shifts the blue color spectrum.
- `invert`: Inverts RGB tonal values.
- `radialChromaticAberration`: Warps Red, Green, and Blue planes radially outward from center with lens dispersion and optional angular twist.
- `bitPlaneXor`: Rotates, slices, Gray-decodes, or XOR-scrambles individual pixel bit-planes across channels.
- `clutScramble`: Quantizes image to an indexed color palette and mutates only the Color Look-Up Table entries.
- `deepDreamApprox`: Procedural CNN-style Inceptionism using multi-octave Difference-of-Gaussians & oriented arch/eye resonance gradient ascent.
- `liquidChrome`: Treats Sobel gradients as 3D surface normals lit by metallic studio lights & thin-film holographic spectrum.
- `solarizeMackie`: Darkroom tonal reversal above threshold with luminous Mackie chemical-exhaustion contour halos.
- `oklchHarmonizer`: Converts sRGB -> OkLab -> OkLCh and snaps hues to triadic, complementary, split, or golden-ratio attractors.

---

## Development & Testing

```bash
# Install dependencies
npm install

# Start development server on port 3000
npm run dev

# Run syntax, CLI, unit tests, and the 128-algorithm verification rig
npm test

# Run only the algorithmic verification test rig
npm run test:rig

# Check syntax across CLI, engine, math kernels, schemas, and worker code
npm run lint

# Compile production bundles into dist/ and sync into docs/
npm run build
```

### Code Style

Formatting conventions are defined in `.editorconfig` (UTF-8, LF line endings, final newline, trimmed trailing whitespace, 2-space indentation).

---

## Deployment (GitHub Pages)

Gleech supports GitHub Pages deployment via `.github/workflows/deploy.yml`:

1. **GitHub Actions Workflow**: Pushes to `main` or `master` build the Vite bundle (`npm run build`), upload `./dist` as a `github-pages` artifact (`actions/upload-pages-artifact@v3`), and deploy with `actions/deploy-pages@v4`. Make sure **Settings → Pages → Build and deployment → Source** in your repository is set to **GitHub Actions**.
2. **Pre-Built `/docs` Output**: `npm run build` also updates `/docs` with compiled, content-hashed assets and a `.nojekyll` marker for subpath-safe (`./`) static hosting.

---

## License & Credits

- Based on Nolan Caudill's [3bitdither](https://github.com/mncaudill/3bitdither) (MIT License).
- Forked from [Glitchy3bitDither](https://github.com/JKirchartz/Glitchy3bitdither/).
- Extended, modernized, and maintained in [Gleech](https://github.com/JKirchartz/Gleech) by JKirchartz.
- Distributed under the terms of the **GPL 3.0** license.
