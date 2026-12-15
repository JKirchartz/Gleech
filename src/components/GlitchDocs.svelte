<svelte:options customElement={{ tag: 'glitch-docs', shadow: 'none' }} />

<script>
  import { onMount } from 'svelte';
  import { gleech } from '../core/gleech-engine.js';
  import { algorithmParams } from '../core/algorithm-params.js';
  import { workerPool } from '../workers/worker-pool.js';
  import { createDefaultTestImage, resultToDataUrl } from '../core/canvas-utils.js';

  let selectedAlgorithm = 'theWorks';
  let isTesting = false;
  let testDuration = 0;
  let previewUrl = '';
  let originalSampleUrl = '';
  let sampleImageData = null;
  let activeFilter = 'all';
  let searchQuery = '';
  let copiedCommand = '';
  let currentOptions = {};

  $: {
    const schema = algorithmParams[selectedAlgorithm];
    const initialOpts = {};
    if (schema && schema.params) {
      for (const p of schema.params) {
        initialOpts[p.id] = p.default;
      }
    }
    currentOptions = initialOpts;
  }

  function updateParam(id, val) {
    currentOptions = {
      ...currentOptions,
      [id]: val
    };
  }

  function resetParamsToDefault() {
    const schema = algorithmParams[selectedAlgorithm];
    const initialOpts = {};
    if (schema && schema.params) {
      for (const p of schema.params) {
        initialOpts[p.id] = p.default;
      }
    }
    currentOptions = initialOpts;
  }

  function resetInteractiveTest() {
    if (originalSampleUrl) {
      previewUrl = originalSampleUrl;
      testDuration = 0;
    }
  }

  $: dynamicCliCommand = (() => {
    let cmd = `gleech ${selectedAlgorithm} input.jpg output.png`;
    const schema = algorithmParams[selectedAlgorithm];
    if (schema && schema.params) {
      for (const p of schema.params) {
        const val = currentOptions[p.id];
        if (val !== undefined && val !== 'auto') {
          cmd += ` --${p.id}=${val}`;
        }
      }
    }
    return cmd;
  })();

  const algorithmDetails = {
    theWorks: { category: 'preset', desc: 'Randomly shuffles and cascades multiple non-sorting glitch filters for a complete overhaul.' },
    randomGlitch: { category: 'preset', desc: 'Randomly picks 3 to 6 distinct glitch algorithms and applies them in sequence.' },
    glitch: { category: 'preset', desc: 'Runs 10 consecutive random passes mixing color shifts, dithering, and inversions.' },
    preset1: { category: 'preset', desc: 'Curated combination: Color shift + Atkinson dither + horizontal slice.' },
    preset2: { category: 'preset', desc: 'Curated combination: Drumroll wave + Floyd-Steinberg + RGB glitch.' },
    preset3: { category: 'preset', desc: 'Curated combination: Fractal ghosts + shortsort + Bayer dither.' },
    preset4: { category: 'preset', desc: 'Curated combination: Scanlines + pixelFunk + channel inversion.' },

    ditherFloydSteinberg: { category: 'dither', desc: 'Classic error-diffusion dithering distributing quantization error to 4 neighboring pixels.' },
    ditherAtkinsons: { category: 'dither', desc: 'Bill Atkinson (Apple Macintosh) error-diffusion dither with 1/8 error dispersal.' },
    ditherBayer: { category: 'dither', desc: 'Ordered Bayer matrix threshold dithering producing a characteristic retro crosshatch texture.' },
    ditherBayer3: { category: 'dither', desc: 'Expanded 3-bit color Bayer matrix dither producing vibrant primary color patterns.' },
    dither8Bit: { category: 'dither', desc: 'Reduces color depth to classic 8-bit aesthetic with randomized error distribution.' },
    ditherHalftone: { category: 'dither', desc: 'Emulates print halftone dot screening using mathematical thresholding.' },
    ditherBitmask: { category: 'dither', desc: 'Fast bitwise bitmask quantization truncating lower color bits.' },
    ditherRandom: { category: 'dither', desc: 'Monochrome random threshold noise dithering resembling photocopier artifacts.' },
    ditherRandom3: { category: 'dither', desc: 'RGB multi-channel random threshold dither creating speckled color noise.' },

    pixelFunk: { category: 'sort', desc: 'Mutates random square pixel blocks with configurable block size for digital mosaic corruption.' },
    superPixelFunk: { category: 'sort', desc: 'High-intensity mosaic corruption with randomized multi-scale block transfers.' },
    sort: { category: 'sort', desc: 'Horizontal pixel sorting across pixel byte streams based on luminance intensity.' },
    shortsort: { category: 'sort', desc: 'Short-stride byte sort creating fine directional brushed-metal glitch trails.' },
    shortdumbsort: { category: 'sort', desc: 'Random-pivot byte sorting creating fragmented, unpredictable jagged streaks.' },
    slicesort: { category: 'sort', desc: 'Slices image into vertical/horizontal partitions and independently sorts each slice.' },
    sortStripe: { category: 'sort', desc: 'Interleaved zebra-stripe pixel sorting creating horizontal barcode-like scan traces.' },
    sortRows: { category: 'sort', desc: 'Individual row-by-row pixel sorting creating liquid horizontal color smear streaks.' },
    randomSortRows: { category: 'sort', desc: 'Stochastically selects random pixel rows to sort, preserving partial image structure.' },
    dumbSortRows: { category: 'sort', desc: 'Heavily randomized row sorting with coarse pivot thresholds.' },
    pixelSort: { category: 'sort', desc: 'Adaptive threshold-based pixel sort simulating classic ASDF / Processing sorting.' },

    slice: { category: 'slice', desc: 'Displaces random horizontal image slices sideways, emulating analog tracking errors.' },
    slice2: { category: 'slice', desc: 'Alternating bidirectional slice displacement with wrapped edges.' },
    slice3: { category: 'slice', desc: 'Dense multi-frequency slice glitch with variable horizontal amplitude.' },
    superSlice: { category: 'slice', desc: 'Aggressive multi-pass slicing with chromatic displacement between slices.' },
    superSlice2: { category: 'slice', desc: 'Complex layered slice shifts with inter-channel channel bleeding.' },
    scanlines: { category: 'slice', desc: 'Emulates CRT monitor scanlines by darkening alternate raster rows.' },
    focusImage: { category: 'slice', desc: 'Sharp high-contrast edge amplification and center focus thresholding.' },
    fractal: { category: 'slice', desc: 'Fractal feedback loop copying and blending scaled quad segments.' },
    fractal2: { category: 'slice', desc: 'Inverted fractal recursion with alternate quadrant mirroring.' },
    fractalGhosts: { category: 'slice', desc: 'Semitransparent displaced ghost echoes with variable opacity overlays.' },
    fractalGhosts2: { category: 'slice', desc: 'Dual-axis ghosting displacement producing chromatic ghost trails.' },
    fractalGhosts3: { category: 'slice', desc: 'High-frequency ghost echoes producing vibrating holographic artifacts.' },
    fractalGhosts4: { category: 'slice', desc: 'Cascading geometric ghost feedback across multiple scale factors.' },

    DrumrollHorizontal: { category: 'drumroll', desc: 'Horizontal CRT horizontal-hold slip emulation causing tearing bands.' },
    DrumrollVertical: { category: 'drumroll', desc: 'Vertical V-Hold rolling distortion shifting frame alignment downward.' },
    DrumrollHorizontalWave: { category: 'drumroll', desc: 'Sinusoidal horizontal wave displacement emulating tape flutter.' },
    DrumrollVerticalWave: { category: 'drumroll', desc: 'Vertical sinusoidal wave warping producing wobbling tape distortion.' },
    vcrTracking: { category: 'drumroll', desc: 'Simulates VCR rotary head-switch tracking errors with quadratic skew, snow bursts, and chroma phase drift.' },
    verticalHold: { category: 'drumroll', desc: 'Lost analog TV vertical sync (V-HOLD roll), rendering thick dark VBI blanking bar and teletext pulse lines.' },
    antennaGhost: { category: 'drumroll', desc: 'Multipath RF television reception echoes, producing delayed, attenuated, edge-emphasized ghost reflections.' },
    interlaceJitter: { category: 'drumroll', desc: 'Simulates 480i / 576i interlaced field misregistration with horizontal comb tearing on odd scanlines.' },

    jpegBlockRot: { category: 'jpeg', desc: 'JPEG 8×8 MCU macroblock phase desync, DC baseline drift, and boundary edge spikes.' },
    mosquitoRings: { category: 'jpeg', desc: 'Simulates Gibbs phenomenon with resonant damped cosine ringing halos around high-contrast edges.' },
    chromaBleed420: { category: 'jpeg', desc: 'Decimates YCbCr chrominance to 16×16 blocks, quantizes color depth, and introduces asymmetric phase smear.' },
    huffmanSlip: { category: 'jpeg', desc: 'Simulates JPEG variable-length Huffman entropy bitstream desync, causing cascading diagonal neon shifts.' },
    nyquistPoison: { category: 'jpeg', desc: 'Anti-JPEG adversarial spatial checkerboard oscillation forcing maximum-magnitude 8×8 AC coefficients.' },
    restartMarkerDrop: { category: 'jpeg', desc: 'Simulates dropped JPEG restart (RST) markers causing horizontal strip shearing and DC baseline jump.' },
    quantizeCrush: { category: 'jpeg', desc: 'Zeroes out low-frequency DC gradients while amplifying high-frequency corner variations across 8×8 blocks.' },
    subsamplingShear: { category: 'jpeg', desc: 'Horizontal chrominance plane shear across macro-slices while preserving sharp monochrome luminance.' },
    ghostBlocks: { category: 'jpeg', desc: 'Interleaved MCU frame-buffer memory leak, stamping cloned macroblocks with XOR/inverted blending.' },

    tsPacketLoss: { category: 'digitaltv', desc: 'Simulates DVB/ATSC MPEG transport stream dropped packets, defaulting missing macroblocks to neon green or lilac.' },
    macroblockFreeze: { category: 'digitaltv', desc: 'Simulates dropped I-frames with drifting P-frame motion vectors smearing 16×16 blocks across coordinates.' },
    digitalArtifacts: { category: 'digitaltv', desc: 'MPEG-2 / H.264 entropy decode desync with discrete cosine ringing and rectangular bitplane flips.' },

    rgb_glitch: { category: 'shift', desc: 'Displaces red, green, and blue color planes along randomized coordinate vectors.' },
    superShift: { category: 'shift', desc: 'Wide-amplitude chromatic offset with channel inversion on wrap.' },
    colorShift: { category: 'shift', desc: 'Rotates color channel indices (R->G, G->B, B->R) across pixel buffers.' },
    colorShift2: { category: 'shift', desc: 'Reverse color channel cyclic shift with luminance modulation.' },
    redShift: { category: 'shift', desc: 'Isolates and amplifies the red channel while suppressing green and blue.' },
    greenShift: { category: 'shift', desc: 'Isolates and amplifies the green channel producing phosphor CRT green.' },
    blueShift: { category: 'shift', desc: 'Isolates and amplifies the blue channel producing deep cyan-blue ambiance.' },
    invert: { category: 'shift', desc: 'Inverts all RGB pixel values (255 - value) producing negative exposure.' },

    edgePixelSort: { category: 'sort', desc: 'Sobel-guided threshold sort that confines pixel streaks to organic boundary contours.' },
    edgeMotionSort: { category: 'sort', desc: 'One-sided Sobel edge sorter that trails pixels left-to-right like directional motion blur while keeping the other side sharp.' },
    meltSort: { category: 'sort', desc: 'Top-to-bottom vertical edge melter dripping pixels downward in organic curtains beneath detected contours.' },
    extremeEdgeMotionSort: { category: 'sort', desc: 'High-sensitivity one-sided edge sorter blasting long motion-blur streaks across the frame while keeping the opposite edge crisp.' },
    extremeMeltSort: { category: 'sort', desc: 'Deep full-bleed vertical edge melter liquefying contours into viscous stalactite waterfalls.' },
    edgeCascadeSort: { category: 'sort', desc: 'Compound two-axis extreme edge sort combining top-to-bottom melting with left-to-right kinetic shearing.' },
    databend: { category: 'databend', desc: 'Universal databending bridge converting pixels to raw uncompressed byte buffer for audio-inspired DSP or header stride shear.' },
    headerShear: { category: 'databend', desc: 'Corrupts declared DIB width in the file header, forcing decoder to wrap scanlines diagonally.' },
    bytebeatRaster: { category: 'databend', desc: 'Treats pixel bytes as 8-bit PCM audio, applying algorithmic bytebeat math equations across raster.' },
    audioEchoBend: { category: 'databend', desc: 'Simulates opening image as raw PCM in Audacity with multi-pass delay and feedback decay.' },

    radialChromaticAberration: { category: 'shift', desc: 'Radial lens chromatic aberration warping Red, Green, and Blue outward from center with optional spectral twist.' },
    bitPlaneXor: { category: 'shift', desc: 'Rotates, slices, Gray-decodes, or XOR-scrambles individual pixel bit-planes across channels and scanlines.' },
    clutScramble: { category: 'shift', desc: 'Quantizes pixels to an indexed color palette and mutates only the Color Look-Up Table entries.' },
    ntscRainbow: { category: 'drumroll', desc: 'Composite YIQ NTSC modulation causing sharp edges and fine detail to bleed false rainbow chroma & dot crawl.' },
    crtPhosphorMask: { category: 'drumroll', desc: 'RGB Trinitron aperture grille, delta shadow-mask, and slot-mask phosphor subpixels with halation & tube curvature.' },
    diagonalPixelSort: { category: 'sort', desc: 'Sweeps parallel scanlines at any angle and sorts spans using luminance, hue, saturation, channel, or per-span cycling methods.' },
    polarPixelSort: { category: 'sort', desc: 'Polar-coordinate pixel sorting along concentric rings or radial rays with selectable or per-ring/ray sort methods.' },
    datamoshBloom: { category: 'digitaltv', desc: 'Estimates local gradient motion vectors and iteratively advects macroblocks without clearing frames.' },
    haarWaveletCorrupt: { category: 'jpeg', desc: 'Multi-level 2D Haar wavelet transform (JPEG2000-style) dropping, quantizing, or inverting detail sub-bands.' },
    quadtreeShatter: { category: 'slice', desc: 'Variance-driven recursive quadtree subdivision that averages, mirrors, inverts, or swaps leaf blocks.' },
    voronoiShatter: { category: 'slice', desc: 'Jump-flood cellular Voronoi crystal shatter displacing shard interiors with highlighted facet seams.' },
    seamCarveMelt: { category: 'slice', desc: 'Iteratively removes lowest-energy Sobel seams and stretches the remaining geometry into surreal warps.' },
    slitScanWarp: { category: 'slice', desc: 'Progressive spatial-temporal slit-scan phase displacement creating elastic ribbon and spiral warps.' },
    ditherRiemersma: { category: 'dither', desc: 'Riemersma dithering diffusing quantization error along a Hilbert space-filling curve without worm artifacts.' },
    pngFilterRunaway: { category: 'databend', desc: 'Injects faults into PNG scanline prediction residuals (Sub/Up/Average/Paeth) triggering runaway rainbow cascades.' },
    hilbertCurveBend: { category: 'databend', desc: 'Re-indexes pixels along a 1D Hilbert or Z-order curve, bends the stream, and unwraps into fractal tilings.' },
    cellularAutomataBend: { category: 'databend', desc: 'Seeds Wolfram 1D elementary cellular automata (Rules 30/90/110) from image contours for fractal XOR interference.' },

    deepDreamApprox: { category: 'shift', desc: 'Procedural DeepDream approximation using multi-octave Gabor/DoG pareidolia gradient ascent and opponent-hue amplification.' },
    analogVideoFeedback: { category: 'drumroll', desc: 'Simulates CRT camera-at-monitor video feedback loops with recursive zoom, spiral rotation, hue cycling, and bloom.' },
    phaseSpectrumGlitch: { category: 'jpeg', desc: 'Transforms channels with a 2D Cooley-Tukey FFT and quantizes, shifts, swaps, or notches Fourier phase spectra.' },
    anisotropicFlowSort: { category: 'sort', desc: 'Follows smoothed gradient-tangent streamlines with curl noise, sorting along flowing liquid contours with selectable or per-flow methods.' },
    reactionDiffusionCorrupt: { category: 'databend', desc: 'Seeds a Gray-Scott 2-chemical Turing PDE from image edges to grow organic coral and mitosis interference.' },
    complexOrbitWarp: { category: 'slice', desc: 'Iterates Julia complex-plane orbits (z = z² + c) to warp texture coordinates into fractal orbit-trap folds.' },

    ruttEtraSynth: { category: 'drumroll', desc: 'Analog Rutt-Etra video-synth extruding horizontal scanlines upward by luminance in 3D perspective.' },
    anamorphicGlare: { category: 'drumroll', desc: 'Thresholded specular highlight extractor casting wide horizontal cyan, amber, or magenta anamorphic lens streaks.' },
    attributeClash: { category: 'digitaltv', desc: 'Restricts every 8×8 tile to two hardware colors (ink & paper) with Bayer dithering for authentic ZX Spectrum color clash.' },
    ditherBlueNoise: { category: 'dither', desc: 'Tiled 32×32 Void-and-Cluster blue-noise dithering for organic film-grain stippling without grid patterns.' },
    gameBoyLcd: { category: 'dither', desc: '4-shade DMG olive, Pocket gray, or Virtual Boy red ordered Bayer dithering with visible LCD dot-matrix gaps.' },
    kuwaharaOilMelt: { category: 'slice', desc: 'Quadrant-variance Kuwahara filter (summed-area accelerated) melting noisy textures into glossy acid-paint slabs.' },
    curlFluidMarbling: { category: 'slice', desc: 'Divergenceless curl-noise advection swirling pixels like Ebru water marbling without tearing.' },
    liquidChrome: { category: 'shift', desc: 'Converts Sobel gradients into 3D surface normals lit by metallic lights and thin-film soap-bubble iridescence.' },
    solarizeMackie: { category: 'shift', desc: 'Darkroom Sabattier tonal reversal folded at midtones with bright Mackie chemical-exhaustion contour halos.' },

    conformalDroste: { category: 'slice', desc: 'Log-polar conformal mapping (w = alpha ln z) winding pixels into an infinite Escher-style Droste spiral.' },
    kaleidoscopeFold: { category: 'slice', desc: 'Dihedral Coxeter kaleidoscope folding polar sectors across symmetry planes into crystalline mandalas.' },
    waveCaustics: { category: 'slice', desc: 'Evolves a 2D damped wave PDE seeded by image edges and refracts colors with sparkling water caustics.' },
    peronaMalikDiffusion: { category: 'slice', desc: 'Perona-Malik edge-stopping anisotropic diffusion smoothing flat areas like porcelain while keeping contours crisp.' },
    lineIntegralConv: { category: 'slice', desc: 'Line Integral Convolution integrating image colors and fiber grain along smoothed contour tangent streamlines.' },
    physarumSlime: { category: 'databend', desc: 'Chemotactic Physarum slime-mold swarm steering toward bright pixels to weave glowing vascular networks.' },
    lichtenbergArcs: { category: 'databend', desc: 'Dielectric breakdown simulation growing fractal Lichtenberg lightning arcs through low-resistance dark paths.' },
    radonSinogram: { category: 'jpeg', desc: 'Medical CT Radon transform projecting slices along X-ray angles, corrupting sinogram bands, and backprojecting ghosts.' },
    guillocheEngrave: { category: 'dither', desc: 'Banknote sinusoidal guilloche line & shadow crosshatch engraving modulating stroke weight with luminance.' },
    oklchHarmonizer: { category: 'shift', desc: 'Perceptual OkLab/OkLCh colorizer snapping hues to triadic, complementary, split, or golden-ratio attractors.' },
    voronoiPixelSort: { category: 'sort', desc: 'Jump-Flood Voronoi polygon tessellation sorting each shard with its own per-cell method (luma, hue, saturation, RGB, uint32, dumbsort) and axis.' },
    sierpinskiXorSort: { category: 'sort', desc: 'Partitions scanlines using Pascal/Sierpinski bitwise masks ((x & y) === 0 or carpet) and sorts inside voids with selectable or per-void methods.' },
    fftHologramFilter: { category: 'jpeg', desc: '2D FFT spectral filter reconstructing phase-only edge holograms, 4-fold Fourier symmetry, or frequency bandpass rings.' },
    cgaPalette4Color: { category: 'dither', desc: '1981 IBM CGA Mode 4 4-color Bayer dithering with cyan/magenta/white and red/green/brown hardware palettes.' },
    apple2NtscArtifact: { category: 'drumroll', desc: 'Apple II HGR 1-bit Bayer bitstream decoded via 3.58MHz NTSC phase artifacts into Violet/Green and Blue/Orange.' },
    teletextMosaic: { category: 'digitaltv', desc: 'BBC Ceefax Teletext 2×3 sub-character block mosaic quantized to 8 saturated hardware RGB primaries.' },
    amigaHam6: { category: 'digitaltv', desc: 'Commodore Amiga Hold-And-Modify (HAM-6) encoding updating one R, G, or B channel per clock for rainbow edge smears.' },
    conwayLifeGlitch: { category: 'databend', desc: 'Seeds Conway B3/S23 Game of Life from midtone edges and composites living generations with XOR or phosphor glow.' }
  };

  const categoryLabels = {
    preset: 'Preset',
    jpeg: 'JPEG Corrupt',
    digitaltv: 'Digital TV',
    drumroll: 'Analog TV & CRT',
    dither: 'Dither',
    sort: 'Pixel Sort',
    slice: 'Geometry',
    shift: 'Color Shift',
    databend: 'Databending'
  };

  const allAlgorithmsList = Object.keys(algorithmDetails);

  $: filteredAlgorithms = allAlgorithmsList.filter(name => {
    const item = algorithmDetails[name] || { category: 'other', desc: '' };
    if (activeFilter !== 'all' && item.category !== activeFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
    }
    return true;
  });

  async function runInteractiveTest(algo = selectedAlgorithm) {
    selectedAlgorithm = algo;
    if (!sampleImageData) {
      const sample = createDefaultTestImage(240, 240);
      sampleImageData = sample.imageData;
      originalSampleUrl = sample.dataUrl;
    }
    isTesting = true;
    try {
      const res = await workerPool.run({
        algorithm: algo,
        imageData: sampleImageData,
        options: { ...currentOptions },
        useOffscreen: true
      });
      testDuration = res.duration;
      previewUrl = resultToDataUrl(res);
    } catch (err) {
      console.error('Interactive test error:', err);
    } finally {
      isTesting = false;
    }
  }

  function copyToClipboard(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      copiedCommand = text;
      setTimeout(() => { copiedCommand = ''; }, 2000);
    }
  }

  onMount(() => {
    const sample = createDefaultTestImage(240, 240);
    sampleImageData = sample.imageData;
    originalSampleUrl = sample.dataUrl;
    previewUrl = sample.dataUrl;
  });
</script>

<div class="docs-wrapper">
  <div class="docs-hero">
    <h1>Gleech Documentation</h1>
    <p class="lead">Universal image glitching and 3-bit dithering engine for <strong>Node.js CLI &amp; scripts</strong> and <strong>Web Browsers</strong>.</p>
    
    <div class="quick-badges">
      <span class="badge">Node.js CLI &amp; API</span>
      <span class="badge">Zero-Dependency Browser Core</span>
      <span class="badge">Web Workers &amp; OffscreenCanvas</span>
      <span class="badge">{allAlgorithmsList.length} Algorithmic Mutators</span>
    </div>
  </div>

  <!-- INTERACTIVE PLAYGROUND -->
  <section class="docs-card interactive-section">
    <h2>Live Algorithm Explorer</h2>
    <p>Test any algorithm instantly with multi-threaded Web Workers and zero UI blocking.</p>

    <div class="interactive-grid">
      <div class="interactive-preview">
        {#if previewUrl}
          <img src={previewUrl} alt={selectedAlgorithm} class="preview-img" />
        {/if}
        <div class="preview-meta">
          <strong>{selectedAlgorithm}</strong>
          {#if testDuration > 0}
            <span class="time-badge">{testDuration}ms</span>
          {/if}
        </div>
      </div>

      <div class="interactive-controls">
        <label for="algo-select">Select Algorithm to Preview:</label>
        <select id="algo-select" bind:value={selectedAlgorithm} on:change={() => runInteractiveTest(selectedAlgorithm)}>
          {#if gleech.categories}
            <optgroup label="Presets">
              {#each gleech.categories.presets as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            {#if gleech.categories.databending}
              <optgroup label="Databending &amp; Byte Corruption">
                {#each gleech.categories.databending as name}
                  <option value={name}>{name}</option>
                {/each}
              </optgroup>
            {/if}
            <optgroup label="JPEG &amp; Anti-JPEG Corruption">
              {#each gleech.categories.jpegCorrupt as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            <optgroup label="Digital TV &amp; Broadcast">
              {#each gleech.categories.digitalTV as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            <optgroup label="Analog TV &amp; CRT">
              {#each gleech.categories.analogCRT as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            <optgroup label="Dithering">
              {#each gleech.categories.dithering as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            <optgroup label="Pixel Sorting">
              {#each gleech.categories.pixelSorting as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            <optgroup label="Geometry &amp; Slicing">
              {#each gleech.categories.geometry as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
            <optgroup label="Color Shifts">
              {#each gleech.categories.colorShifts as name}
                <option value={name}>{name}</option>
              {/each}
            </optgroup>
          {:else}
            {#each gleech.all as name}
              <option value={name}>{name}</option>
            {/each}
          {/if}
        </select>

        {#if algorithmDetails[selectedAlgorithm]}
          <p class="algo-explanation">
            {algorithmDetails[selectedAlgorithm].desc}
          </p>
        {/if}

        {#if algorithmParams[selectedAlgorithm] && algorithmParams[selectedAlgorithm].params && algorithmParams[selectedAlgorithm].params.length > 0}
          <div class="params-box">
            <div class="params-header">
              <span class="params-title">Editable Parameters</span>
              <button type="button" class="btn-subtle-reset" on:click={resetParamsToDefault}>
                Reset to Random Defaults
              </button>
            </div>
            <div class="params-grid">
              {#each algorithmParams[selectedAlgorithm].params as param}
                <div class="param-row">
                  <div class="param-label-group">
                    <span class="param-label">{param.label}</span>
                    <span class="param-hint">
                      {currentOptions[param.id] === 'auto' ? `(Auto: ${param.defaultHint || 'randomized'})` : (param.type === 'boolean' ? '' : currentOptions[param.id])}
                    </span>
                  </div>

                  {#if param.type === 'range'}
                    <div class="param-input-group">
                      <input
                        type="range"
                        min={param.min}
                        max={param.max}
                        step={param.step || 1}
                        value={currentOptions[param.id] === 'auto' ? Math.round((param.min + param.max) / 2) : currentOptions[param.id]}
                        on:input={(e) => updateParam(param.id, Number(e.target.value))}
                      />
                      <button
                        type="button"
                        class="btn-auto"
                        class:active={currentOptions[param.id] === 'auto'}
                        on:click={() => updateParam(param.id, currentOptions[param.id] === 'auto' ? Math.round((param.min + param.max) / 2) : 'auto')}
                        title="Toggle between automatic randomized value and user-fixed value"
                      >
                        {currentOptions[param.id] === 'auto' ? 'Auto ⚄' : 'Manual'}
                      </button>
                    </div>
                  {:else if param.type === 'select'}
                    <div class="param-input-group">
                      <select
                        class="param-select"
                        value={currentOptions[param.id]}
                        on:change={(e) => updateParam(param.id, e.target.value)}
                      >
                        {#if param.default === 'auto'}
                          <option value="auto">Auto (Randomized)</option>
                        {/if}
                        {#each param.options as opt}
                          <option value={opt}>{opt}</option>
                        {/each}
                      </select>
                    </div>
                  {:else if param.type === 'boolean'}
                    <div class="param-input-group">
                      <label class="checkbox-label">
                        <input
                          type="checkbox"
                          checked={currentOptions[param.id] === true || currentOptions[param.id] === 'true'}
                          on:change={(e) => updateParam(param.id, e.target.checked)}
                        />
                        <span>Enabled</span>
                      </label>
                    </div>
                  {/if}
                </div>
              {/each}
            </div>
          </div>
        {/if}

        <div class="btn-row">
          <button type="button" class="btn-primary" on:click={() => runInteractiveTest(selectedAlgorithm)} disabled={isTesting}>
            {isTesting ? 'Processing...' : 'Run Algorithm'}
          </button>
          <button type="button" class="btn-secondary" on:click={() => runInteractiveTest('theWorks')}>
            Surprise Me (theWorks)
          </button>
          <button type="button" class="btn-reset" on:click={resetInteractiveTest} disabled={isTesting} title="Reset to original test image">
            Reset Image
          </button>
        </div>

        <div class="cli-snippet">
          <code>{dynamicCliCommand}</code>
          <button type="button" class="btn-copy" on:click={() => copyToClipboard(dynamicCliCommand)}>
            {copiedCommand === dynamicCliCommand ? 'Copied!' : 'Copy CLI'}
          </button>
        </div>
      </div>
    </div>
  </section>

  <!-- CLI APPLICATION GUIDE -->
  <section class="docs-card">
    <h2>Node.js CLI Application</h2>
    <p>Gleech includes a first-class command-line interface executable via <code>npx</code> or installed globally.</p>

    <div class="code-block">
      <div class="code-header">Terminal / Shell</div>
      <pre><code># Run directly with npx without global install:
npx gleech ditherFloydSteinberg photo.jpg art.png

# Or install globally:
npm install -g gleech

# Run any glitch algorithm:
gleech theWorks photo.jpg glitched.png

# Pixel funk with custom block size parameter (e.g. 8px):
gleech pixelFunk photo.jpg funky.png 8

# List all 52 available algorithms:
gleech list

# Inspect a specific algorithm:
gleech info shortsort</code></pre>
    </div>

    <h3>CLI Commands &amp; Options</h3>
    <table class="docs-table">
      <thead>
        <tr>
          <th>Command / Option</th>
          <th>Description</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><code>gleech &lt;algo&gt; &lt;in&gt; &lt;out&gt; [params...]</code></td>
          <td>Direct invocation: glitches an input image with the specified algorithm and writes to output.</td>
        </tr>
        <tr>
          <td><code>gleech &lt;in&gt; &lt;out&gt; [algo]</code></td>
          <td>Convenience invocation: defaults to <code>theWorks</code> if algorithm is omitted.</td>
        </tr>
        <tr>
          <td><code>gleech list</code></td>
          <td>Prints a categorized catalog of all 52 algorithms.</td>
        </tr>
        <tr>
          <td><code>gleech info &lt;algo&gt;</code></td>
          <td>Displays detailed information and calling syntax for a specific algorithm.</td>
        </tr>
        <tr>
          <td><code>-v, --version</code></td>
          <td>Outputs the current version of gleech.</td>
        </tr>
      </tbody>
    </table>
  </section>

  <!-- PROGRAMMATIC LIBRARY GUIDE -->
  <section class="docs-card">
    <h2>JavaScript / TypeScript Library Usage</h2>
    <p>Use Gleech in any Node.js backend service, build script, or browser application.</p>

    <div class="code-block">
      <div class="code-header">Install via npm</div>
      <pre><code>npm install gleech</code></pre>
    </div>

    <h3>1. Node.js (Async/Await &amp; Method Chaining)</h3>
    <p>Read any image file, chain multiple glitch filters, and save the result:</p>
    <div class="code-block">
      <div class="code-header">example-node.js (ESM)</div>
      <pre><code>import &#123; gleech &#125; from 'gleech';

// Option A: Quick one-liner file processing
await gleech.glitchFile('portrait.jpg', 'glitched.png', 'ditherFloydSteinberg');

// Option B: Multi-filter pipeline with method chaining
const image = await gleech.read('photo.jpg');
image
  .pixelFunk(6)
  .shortsort()
  .ditherBayer();

await image.writeAsync('glitched-pipeline.png');
console.log('Glitch finished!');</code></pre>
    </div>

    <h3>2. Browser / HTML5 Canvas</h3>
    <p>The core engine operates on standard <code>ImageData</code> and typed arrays with zero browser dependencies:</p>
    <div class="code-block">
      <div class="code-header">browser-app.js</div>
      <pre><code>import &#123; gleech &#125; from 'gleech/core';

const canvas = document.getElementById('myCanvas');
const ctx = canvas.getContext('2d');
const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

// In-place mutation
gleech.theWorks(imageData);

// Render back to canvas
ctx.putImageData(imageData, 0, 0);</code></pre>
    </div>

    <h3>3. Multi-Threaded Web Workers &amp; OffscreenCanvas</h3>
    <p>For smooth 60fps browser UI performance, transfer buffers to a Web Worker:</p>
    <div class="code-block">
      <div class="code-header">worker.js</div>
      <pre><code>import &#123; gleech &#125; from 'gleech/core';

self.onmessage = (e) =&gt; &#123;
  const &#123; buffer, width, height, algo &#125; = e.data;
  const imageData = new ImageData(new Uint8ClampedArray(buffer), width, height);

  gleech[algo](imageData);

  // Transfer back to main thread without memory copies
  self.postMessage(&#123; buffer: imageData.data.buffer &#125;, [imageData.data.buffer]);
&#125;;</code></pre>
    </div>
  </section>

  <!-- ALGORITHM DIRECTORY & FILTER -->
  <section class="docs-card">
    <h2>Algorithm Catalog ({filteredAlgorithms.length} of {allAlgorithmsList.length})</h2>
    <p>Browse the complete unified collection of {allAlgorithmsList.length} glitch, dithering, and mutation algorithms.</p>

    <div class="filter-bar">
      <div class="filter-tabs">
        <button type="button" class="tab {activeFilter === 'all' ? 'active' : ''}" on:click={() => activeFilter = 'all'}>All ({allAlgorithmsList.length})</button>
        <button type="button" class="tab {activeFilter === 'preset' ? 'active' : ''}" on:click={() => activeFilter = 'preset'}>Presets (7)</button>
        <button type="button" class="tab {activeFilter === 'databend' ? 'active' : ''}" on:click={() => activeFilter = 'databend'}>Databending (4)</button>
        <button type="button" class="tab {activeFilter === 'jpeg' ? 'active' : ''}" on:click={() => activeFilter = 'jpeg'}>JPEG Corrupt (9)</button>
        <button type="button" class="tab {activeFilter === 'digitaltv' ? 'active' : ''}" on:click={() => activeFilter = 'digitaltv'}>Digital TV (3)</button>
        <button type="button" class="tab {activeFilter === 'drumroll' ? 'active' : ''}" on:click={() => activeFilter = 'drumroll'}>Analog TV &amp; CRT (8)</button>
        <button type="button" class="tab {activeFilter === 'dither' ? 'active' : ''}" on:click={() => activeFilter = 'dither'}>Dithering (9)</button>
        <button type="button" class="tab {activeFilter === 'sort' ? 'active' : ''}" on:click={() => activeFilter = 'sort'}>Pixel Sort ({gleech.categories.pixelSorting.length})</button>
        <button type="button" class="tab {activeFilter === 'slice' ? 'active' : ''}" on:click={() => activeFilter = 'slice'}>Geometry (13)</button>
        <button type="button" class="tab {activeFilter === 'shift' ? 'active' : ''}" on:click={() => activeFilter = 'shift'}>Color Shifts (8)</button>
      </div>
      <input
        type="text"
        class="search-box"
        placeholder="Filter algorithms (e.g. dither, sort, wave)..."
        bind:value={searchQuery}
      />
    </div>

    <div class="algo-cards-grid">
      {#each filteredAlgorithms as name (name)}
        {@const details = algorithmDetails[name] || { category: 'preset', desc: '' }}
        <div class="algo-card cat-{details.category}">
          <div class="algo-card-top">
            <h4 class="algo-name">{name}</h4>
            <span class="algo-tag tag-{details.category}">
              {categoryLabels[details.category] || details.category}
            </span>
          </div>
          <p class="algo-desc">{details.desc}</p>
          <div class="algo-card-footer">
            <button type="button" class="btn-mini" on:click={() => runInteractiveTest(name)}>
              Preview Live
            </button>
            <button type="button" class="btn-mini-copy" on:click={() => copyToClipboard(`gleech glitch in.jpg out.png ${name}`)}>
              Copy CLI
            </button>
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>

