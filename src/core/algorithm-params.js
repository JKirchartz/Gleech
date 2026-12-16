/**
 * @file algorithm-params.js
 * @module algorithm-params
 * @author J. Kirchartz <me@jkirchartz.com>
 * @license GPL-3.0
 * @description Parameter schemas and specifications for Gleech glitch and dithering algorithms.
 * Used by UI controls to render interactive sliders and by the CLI to parse command-line flags.
 */

const SORT_METHODS = ['perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random'];

export const algorithmParams = {
  // === Presets ===
  theWorks: {
    name: 'theWorks',
    label: 'The Works',
    category: 'presets',
    description: 'Stochastically chains 2–5 distinct non-preset glitch algorithms to mutilate the original image without overriding it',
    params: [
      { id: 'iterations', label: 'Glitch Count', type: 'range', min: 2, max: 5, step: 1, default: 'auto', defaultHint: 'Random (2–5 distinct glitches)' }
    ]
  },
  randomGlitch: {
    name: 'randomGlitch',
    label: 'Random Glitch',
    category: 'presets',
    description: 'Randomly samples 2–4 distinct non-preset glitch algorithms',
    params: [
      { id: 'amount', label: 'Glitch Count', type: 'range', min: 2, max: 4, step: 1, default: 'auto', defaultHint: 'Random (2–4 distinct glitches)' }
    ]
  },
  glitch: {
    name: 'glitch',
    label: 'Glitch',
    category: 'presets',
    description: 'Stochastic combination of slicing, channel swapping, and sorting',
    params: [
      { id: 'iterations', label: 'Iterations', type: 'range', min: 1, max: 20, step: 1, default: 'auto', defaultHint: 'Random (5–10 steps)' }
    ]
  },
  preset1: {
    name: 'preset1',
    label: 'Preset 1 (Funk + Shift + Floyd)',
    category: 'presets',
    description: 'Pixel funk clustered blocks combined with super color shift and Floyd-Steinberg dithering',
    params: []
  },
  preset2: {
    name: 'preset2',
    label: 'Preset 2 (Slice + RGB + CRT Wave)',
    category: 'presets',
    description: 'Horizontal slicing paired with RGB channel displacement and CRT sine wave',
    params: []
  },
  preset3: {
    name: 'preset3',
    label: 'Preset 3 (JPEG Rot + Ghost + VCR)',
    category: 'presets',
    description: 'DCT 8x8 block rotation, RF multipath antenna ghosts, and bottom VCR head tracking noise',
    params: []
  },
  preset4: {
    name: 'preset4',
    label: 'Preset 4 (TS Loss + Interlace + Bayer)',
    category: 'presets',
    description: 'MPEG-TS packet drop macroblocks, interlace comb jitter, and Bayer matrix dithering',
    params: []
  },

  // === JPEG & Anti-JPEG Corruption ===
  jpegBlockRot: {
    name: 'jpegBlockRot',
    label: 'JPEG Block Rot',
    category: 'jpegCorrupt',
    description: 'Rotates discrete cosine transform (DCT) macroblocks and swaps chroma matrices',
    params: [
      { id: 'blockSize', label: 'Block Size (px)', type: 'select', options: [8, 16, 32], default: 8, defaultHint: '8x8 DCT standard' },
      { id: 'rotations', label: 'Rotations', type: 'range', min: 1, max: 80, step: 1, default: 'auto', defaultHint: 'Random (15–40 blocks)' },
      { id: 'chromaShift', label: 'Chroma Inversion', type: 'boolean', default: true, defaultHint: 'Inverts UV channels on rot' }
    ]
  },
  mosquitoRings: {
    name: 'mosquitoRings',
    label: 'Mosquito Noise & Rings',
    category: 'jpegCorrupt',
    description: 'Simulates Gibbs ringing artifacts and high-frequency mosquito distortion around sharp edges',
    params: [
      { id: 'radius', label: 'Ring Radius (px)', type: 'range', min: 2, max: 16, step: 1, default: 4, defaultHint: '4px kernel' },
      { id: 'intensity', label: 'Ringing Intensity', type: 'range', min: 5, max: 100, step: 5, default: 25, defaultHint: '25% contrast shift' },
      { id: 'density', label: 'Artifact Density', type: 'range', min: 5, max: 50, step: 1, default: 'auto', defaultHint: 'Random (10–25 points)' }
    ]
  },
  chromaBleed420: {
    name: 'chromaBleed420',
    label: 'Chroma Bleed 4:2:0',
    category: 'jpegCorrupt',
    description: 'Simulates YUV 4:2:0 subsampling color smearing across horizontal luma transitions',
    params: [
      { id: 'bleed', label: 'Bleed Distance (px)', type: 'range', min: 2, max: 64, step: 2, default: 'auto', defaultHint: 'Random (8–26px)' },
      { id: 'direction', label: 'Bleed Direction', type: 'select', options: ['right', 'left', 'down'], default: 'right', defaultHint: 'Horizontal right' }
    ]
  },
  huffmanSlip: {
    name: 'huffmanSlip',
    label: 'Huffman Bit Slip',
    category: 'jpegCorrupt',
    description: 'Simulates Huffman entropy decoding desynchronization, drifting downstream scanline rows',
    params: [
      { id: 'slips', label: 'Bit Slip Count', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–3 slips)' },
      { id: 'drift', label: 'Drift Shift (px)', type: 'range', min: 5, max: 150, step: 5, default: 'auto', defaultHint: 'Random (20–80px)' }
    ]
  },
  nyquistPoison: {
    name: 'nyquistPoison',
    label: 'Nyquist Limit Poison',
    category: 'jpegCorrupt',
    description: 'Injects spatial frequency aliasing exceeding the Nyquist sampling limit into high-frequency blocks',
    params: [
      { id: 'frequency', label: 'Checker Grid Frequency', type: 'range', min: 2, max: 20, step: 1, default: 4, defaultHint: '4px grid' },
      { id: 'opacity', label: 'Pattern Opacity (%)', type: 'range', min: 10, max: 100, step: 5, default: 'auto', defaultHint: 'Random (20–42%)' }
    ]
  },
  restartMarkerDrop: {
    name: 'restartMarkerDrop',
    label: 'Restart Marker Drop',
    category: 'jpegCorrupt',
    description: 'Simulates missing JPEG restart markers (RST), drifting DC predictions and color quantization',
    params: [
      { id: 'drops', label: 'Dropped Markers', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (2–5 markers)' },
      { id: 'mode', label: 'Corruption Mode', type: 'select', options: ['random', 'green', 'magenta', 'dcShift', 'invert'], default: 'random', defaultHint: 'Stochastic' }
    ]
  },
  quantizeCrush: {
    name: 'quantizeCrush',
    label: 'Quantization Crush',
    category: 'jpegCorrupt',
    description: 'Simulates aggressive JPEG quantization matrices, reducing high-frequency detail into stepped tiers',
    params: [
      { id: 'levels', label: 'Color Levels', type: 'range', min: 2, max: 32, step: 1, default: 4, defaultHint: '4 tonal steps' },
      { id: 'blockSize', label: 'Matrix Block Size (px)', type: 'select', options: [4, 8, 16], default: 8, defaultHint: '8x8 matrix' }
    ]
  },
  subsamplingShear: {
    name: 'subsamplingShear',
    label: 'Subsampling Shear',
    category: 'jpegCorrupt',
    description: 'Shears alternating U and V color channel rows across subsampled macroblock boundaries',
    params: [
      { id: 'shear', label: 'Shear Displacement (px)', type: 'range', min: 4, max: 64, step: 2, default: 'auto', defaultHint: 'Random (8–40px)' },
      { id: 'rows', label: 'Affected Row Bands', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–4 bands)' }
    ]
  },
  ghostBlocks: {
    name: 'ghostBlocks',
    label: 'Ghost Blocks',
    category: 'jpegCorrupt',
    description: 'Scatters ghosted and inverted DCT macroblocks across previous frame coordinates',
    params: [
      { id: 'count', label: 'Block Count', type: 'range', min: 5, max: 60, step: 1, default: 'auto', defaultHint: 'Random (20–50 blocks)' },
      { id: 'blockSize', label: 'Block Size (px)', type: 'select', options: ['auto', 8, 16, 32], default: 'auto', defaultHint: 'Random (8 or 16px)' },
      { id: 'blend', label: 'Blend Mode', type: 'select', options: ['random', 'xor', 'inv', 'swap'], default: 'random', defaultHint: 'Stochastic' }
    ]
  },

  // === Digital TV & Broadcast ===
  tsPacketLoss: {
    name: 'tsPacketLoss',
    label: 'Transport Stream Loss',
    category: 'digitalTV',
    description: 'Simulates DVB/ATSC MPEG Transport Stream packet drops with corrupted neon and magenta macroblocks',
    params: [
      { id: 'losses', label: 'Packet Drops', type: 'range', min: 1, max: 12, step: 1, default: 'auto', defaultHint: 'Random (3–8 packets)' },
      { id: 'mbSize', label: 'Macroblock Size (px)', type: 'select', options: [8, 16, 32], default: 16, defaultHint: '16x16 standard' },
      { id: 'color', label: 'Artifact Palette', type: 'select', options: ['random', 'neonGreen', 'magenta', 'stripe'], default: 'random', defaultHint: 'Broadcast glitch colors' }
    ]
  },
  macroblockFreeze: {
    name: 'macroblockFreeze',
    label: 'Macroblock Freeze',
    category: 'digitalTV',
    description: 'Freezes macroblocks across motion vectors, smearing static blocks across successive scanline positions',
    params: [
      { id: 'blocks', label: 'Frozen Blocks', type: 'range', min: 1, max: 15, step: 1, default: 'auto', defaultHint: 'Random (3–7 blocks)' },
      { id: 'length', label: 'Smear Streak Length', type: 'range', min: 2, max: 16, step: 1, default: 'auto', defaultHint: 'Random (3–8 mb)' },
      { id: 'mbSize', label: 'Macroblock Size (px)', type: 'select', options: [8, 16, 32], default: 16, defaultHint: '16x16' }
    ]
  },
  digitalArtifacts: {
    name: 'digitalArtifacts',
    label: 'Digital Artifacts',
    category: 'digitalTV',
    description: 'Generates random digital bit-flips, mosaic compression errors, and channel offsets',
    params: [
      { id: 'count', label: 'Artifact Count', type: 'range', min: 5, max: 50, step: 1, default: 'auto', defaultHint: 'Random (15–35)' },
      { id: 'blockSize', label: 'Block Size (px)', type: 'select', options: [8, 16, 32], default: 16, defaultHint: '16x16' },
      { id: 'type', label: 'Artifact Type', type: 'select', options: ['random', 'bitFlip', 'mosaic', 'channelShift'], default: 'random', defaultHint: 'Stochastic' }
    ]
  },

  // === Analog TV & CRT ===
  DrumrollHorizontal: {
    name: 'DrumrollHorizontal',
    label: 'Horizontal Drumroll',
    category: 'analogCRT',
    description: 'Horizontal sync desynchronization tearing across horizontal raster scanlines',
    params: [
      { id: 'rolls', label: 'Roll Bands', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–3 bands)' },
      { id: 'offset', label: 'Displacement (px)', type: 'range', min: 5, max: 120, step: 5, default: 'auto', defaultHint: 'Random width' }
    ]
  },
  DrumrollVertical: {
    name: 'DrumrollVertical',
    label: 'Vertical Drumroll',
    category: 'analogCRT',
    description: 'Vertical sync desynchronization tearing down vertical columns',
    params: [
      { id: 'rolls', label: 'Roll Bands', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–3 bands)' },
      { id: 'offset', label: 'Displacement (px)', type: 'range', min: 5, max: 120, step: 5, default: 'auto', defaultHint: 'Random height' }
    ]
  },
  DrumrollHorizontalWave: {
    name: 'DrumrollHorizontalWave',
    label: 'Horizontal CRT Wave',
    category: 'analogCRT',
    description: 'Displaces scanlines along a horizontal trigonometric sine wave with analog power hum',
    params: [
      { id: 'frequency', label: 'Wave Frequency', type: 'range', min: 1, max: 16, step: 0.5, default: 'auto', defaultHint: 'Random (2–6 cycles)' },
      { id: 'amplitude', label: 'Wave Amplitude (px)', type: 'range', min: 2, max: 40, step: 1, default: 'auto', defaultHint: 'Random (5–25px)' }
    ]
  },
  DrumrollVerticalWave: {
    name: 'DrumrollVerticalWave',
    label: 'Vertical CRT Wave',
    category: 'analogCRT',
    description: 'Displaces scanlines along a vertical trigonometric sine wave',
    params: [
      { id: 'frequency', label: 'Wave Frequency', type: 'range', min: 1, max: 16, step: 0.5, default: 'auto', defaultHint: 'Random (2–6 cycles)' },
      { id: 'amplitude', label: 'Wave Amplitude (px)', type: 'range', min: 2, max: 40, step: 1, default: 'auto', defaultHint: 'Random (5–25px)' }
    ]
  },
  vcrTracking: {
    name: 'vcrTracking',
    label: 'VCR Head Tracking',
    category: 'analogCRT',
    description: 'Simulates VHS helical scan tracking errors, bottom head-switching jitter, and snowy static noise',
    params: [
      { id: 'bandHeight', label: 'Tracking Band (px)', type: 'range', min: 10, max: 80, step: 1, default: 'auto', defaultHint: 'Random (25–65px)' },
      { id: 'jitter', label: 'Jitter Severity (px)', type: 'range', min: 2, max: 40, step: 1, default: 'auto', defaultHint: 'Random (10–30px)' },
      { id: 'snowDensity', label: 'Static Snow Density (%)', type: 'range', min: 10, max: 100, step: 5, default: 60, defaultHint: '60% noise' }
    ]
  },
  verticalHold: {
    name: 'verticalHold',
    label: 'Vertical Hold Roll',
    category: 'analogCRT',
    description: 'Loss of vertical sync (V-HOLD) causing the frame to roll vertically, revealing the retrace blanking bar',
    params: [
      { id: 'offset', label: 'Roll Offset (px)', type: 'range', min: 10, max: 200, step: 5, default: 'auto', defaultHint: 'Random (20–50% height)' },
      { id: 'barHeight', label: 'Blanking Bar Height (px)', type: 'range', min: 5, max: 45, step: 1, default: 'auto', defaultHint: 'Random (18–32px)' }
    ]
  },
  antennaGhost: {
    name: 'antennaGhost',
    label: 'Antenna RF Ghost',
    category: 'analogCRT',
    description: 'Simulates multipath analog RF broadcast reflections with phase delay ghosts',
    params: [
      { id: 'ghosts', label: 'Ghost Count', type: 'range', min: 1, max: 4, step: 1, default: 'auto', defaultHint: 'Random (1–3 reflections)' },
      { id: 'offset', label: 'Phase Delay (px)', type: 'range', min: 5, max: 60, step: 1, default: 'auto', defaultHint: 'Random (12–40px)' },
      { id: 'opacity', label: 'Ghost Opacity (%)', type: 'range', min: 10, max: 80, step: 5, default: 40, defaultHint: '40% transmission' }
    ]
  },
  interlaceJitter: {
    name: 'interlaceJitter',
    label: 'Interlace Comb Jitter',
    category: 'analogCRT',
    description: 'Even/odd field interlace desynchronization causing rapid comb serrations on high motion',
    params: [
      { id: 'offset', label: 'Jitter Offset (px)', type: 'range', min: 1, max: 25, step: 1, default: 'auto', defaultHint: 'Random (6–18px)' },
      { id: 'alternate', label: 'Alternate Odd Rows', type: 'boolean', default: true, defaultHint: 'Even vs odd rows' }
    ]
  },

  // === Dithering ===
  ditherFloydSteinberg: {
    name: 'ditherFloydSteinberg',
    label: 'Floyd-Steinberg Dither',
    category: 'dithering',
    description: 'Classical 4-pixel error-diffusion dithering algorithm',
    params: [
      { id: 'threshold', label: 'Luminance Threshold', type: 'range', min: 0, max: 255, step: 1, default: 128, defaultHint: '128 mid-grey' },
      { id: 'color', label: 'RGB Channel Dither', type: 'boolean', default: false, defaultHint: 'Monochrome vs per-channel' }
    ]
  },
  ditherAtkinsons: {
    name: 'ditherAtkinsons',
    label: 'Atkinson Dither',
    category: 'dithering',
    description: 'Bill Atkinson (Apple Macintosh) error-diffusion preserving specular whites with 3/4 error attenuation',
    params: [
      { id: 'threshold', label: 'Luminance Threshold', type: 'range', min: 0, max: 255, step: 1, default: 128, defaultHint: '128 mid-grey' }
    ]
  },
  ditherBayer: {
    name: 'ditherBayer',
    label: 'Bayer Matrix Dither (2-Tone)',
    category: 'dithering',
    description: 'Ordered dithering using recursive threshold matrices (2x2, 3x3, 4x4, 8x8)',
    params: [
      { id: 'mapIndex', label: 'Matrix Size', type: 'select', options: ['auto', 0, 1, 2, 3], default: 'auto', defaultHint: 'Random (0=2x2, 1=3x3, 2=4x4, 3=8x8)' }
    ]
  },
  ditherBayer3: {
    name: 'ditherBayer3',
    label: 'Bayer 3-Bit RGB Dither',
    category: 'dithering',
    description: '8-color 3-bit RGB ordered threshold matrix dithering',
    params: [
      { id: 'mapIndex', label: 'Matrix Size', type: 'select', options: ['auto', 0, 1, 2, 3], default: 'auto', defaultHint: 'Random (0=2x2, 1=3x3, 2=4x4, 3=8x8)' }
    ]
  },
  dither8Bit: {
    name: 'dither8Bit',
    label: '8-Bit Average Dither',
    category: 'dithering',
    description: 'Block averaging quantizer downsampling pixels into 8-color retro computer clusters',
    params: [
      { id: 'size', label: 'Cluster Block Size (px)', type: 'range', min: 2, max: 16, step: 1, default: 4, defaultHint: '4x4 block average' }
    ]
  },
  ditherHalftone: {
    name: 'ditherHalftone',
    label: 'Halftone Dot Screen',
    category: 'dithering',
    description: 'Simulates CMYK newsprint rotogravure halftone dots',
    params: [
      { id: 'size', label: 'Dot Grid Size (px)', type: 'range', min: 2, max: 12, step: 1, default: 3, defaultHint: '3x3 grid' }
    ]
  },
  ditherBitmask: {
    name: 'ditherBitmask',
    label: 'Bitmask Quantizer',
    category: 'dithering',
    description: 'Logical bitwise AND masking across color byte channels',
    params: [
      { id: 'mask', label: 'Bitmask Value (1–255)', type: 'range', min: 1, max: 255, step: 1, default: 'auto', defaultHint: 'Random (1–125)' }
    ]
  },
  ditherRandom: {
    name: 'ditherRandom',
    label: 'Random White Noise Dither',
    category: 'dithering',
    description: 'Stochastic noise thresholding creating organic film grain',
    params: [
      { id: 'threshold', label: 'Noise Threshold (0–255)', type: 'range', min: 0, max: 255, step: 1, default: 'auto', defaultHint: 'Random (0–128)' }
    ]
  },
  ditherRandom3: {
    name: 'ditherRandom3',
    label: 'Random 3-Bit RGB Noise Dither',
    category: 'dithering',
    description: 'Stochastic RGB noise thresholding yielding chromatic speckle',
    params: [
      { id: 'threshold', label: 'Noise Threshold (0–255)', type: 'range', min: 0, max: 255, step: 1, default: 'auto', defaultHint: 'Random (0–128)' }
    ]
  },

  // === Pixel Sorting ===
  pixelFunk: {
    name: 'pixelFunk',
    label: 'Pixel Funk',
    category: 'pixelSorting',
    description: 'Pixelates random blocks across the image with cluster jitter',
    params: [
      { id: 'pixelation', label: 'Block Size (px)', type: 'range', min: 2, max: 32, step: 1, default: 'auto', defaultHint: 'Random (2–10px)' },
      { id: 'chance', label: 'Glitch Chance (%)', type: 'range', min: 10, max: 100, step: 5, default: 'auto', defaultHint: 'Random (~50%)' }
    ]
  },
  superPixelFunk: {
    name: 'superPixelFunk',
    label: 'Super Pixel Funk',
    category: 'pixelSorting',
    description: 'Enlarged pixelation blocks infused with primary color tinting',
    params: [
      { id: 'pixelation', label: 'Block Size (px)', type: 'range', min: 2, max: 40, step: 1, default: 'auto', defaultHint: 'Random (2–15px)' },
      { id: 'chance', label: 'Glitch Chance (%)', type: 'range', min: 10, max: 100, step: 5, default: 'auto', defaultHint: 'Random (~50%)' },
      { id: 'color', label: 'Tint Channel', type: 'select', options: ['random', 'red', 'green', 'blue'], default: 'random', defaultHint: 'Stochastic primary' }
    ]
  },
  sort: {
    name: 'sort',
    label: 'Whole Image Sort',
    category: 'pixelSorting',
    description: 'Sorts entire image pixel buffer by packed uint32, luminance, hue, saturation, or RGB channels',
    params: [
      { id: 'direction', label: 'Sort Direction', type: 'select', options: ['auto', 'asc', 'desc'], default: 'auto', defaultHint: 'Coin toss' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'uint32', defaultHint: 'Packed uint32' }
    ]
  },
  shortsort: {
    name: 'shortsort',
    label: 'Short Segment Sort',
    category: 'pixelSorting',
    description: 'Sorts short contiguous segments of the pixel buffer using a configurable or per-segment sort method',
    params: [
      { id: 'segments', label: 'Segment Count', type: 'range', min: 1, max: 16, step: 1, default: 'auto', defaultHint: 'Random (1–5 segments)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'uint32', defaultHint: 'Packed uint32' }
    ]
  },
  shortdumbsort: {
    name: 'shortdumbsort',
    label: 'Short Dumb Sort',
    category: 'pixelSorting',
    description: 'Sorts short segments by lexicographical string or configurable metric',
    params: [
      { id: 'segments', label: 'Segment Count', type: 'range', min: 1, max: 16, step: 1, default: 'auto', defaultHint: 'Random (1–5 segments)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'dumbsort', defaultHint: 'Lexicographical' }
    ]
  },
  slicesort: {
    name: 'slicesort',
    label: 'Slice Sort',
    category: 'pixelSorting',
    description: 'Takes arbitrary slices and sorts their pixel arrays with a configurable or per-slice method',
    params: [
      { id: 'iterations', label: 'Sort Passes', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–3 passes)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'uint32', defaultHint: 'Packed uint32' }
    ]
  },
  sortStripe: {
    name: 'sortStripe',
    label: 'Stripe Sort',
    category: 'pixelSorting',
    description: 'Sorts isolated vertical column stripes across the canvas',
    params: [
      { id: 'stripes', label: 'Stripe Count', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–4 stripes)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'uint32', defaultHint: 'Packed uint32' }
    ]
  },
  sortRows: {
    name: 'sortRows',
    label: 'Row Sort',
    category: 'pixelSorting',
    description: 'Sorts horizontal pixel rows sequentially with configurable or per-row sort methods',
    params: [
      { id: 'step', label: 'Row Interval Step', type: 'range', min: 1, max: 16, step: 1, default: 1, defaultHint: 'Every row' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'uint32', defaultHint: 'Packed uint32' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  randomSortRows: {
    name: 'randomSortRows',
    label: 'Random Row Sort',
    category: 'pixelSorting',
    description: 'Sorts or shuffles randomly selected horizontal scanlines',
    params: [
      { id: 'chance', label: 'Row Probability (%)', type: 'range', min: 10, max: 100, step: 5, default: 'auto', defaultHint: 'Random (~50%)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'random', defaultHint: 'Stochastic shuffle' }
    ]
  },
  dumbSortRows: {
    name: 'dumbSortRows',
    label: 'Dumb Row Sort',
    category: 'pixelSorting',
    description: 'Sorts selected rows lexicographically or by per-row metric',
    params: [
      { id: 'chance', label: 'Row Probability (%)', type: 'range', min: 10, max: 100, step: 5, default: 'auto', defaultHint: 'Random (~50%)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'dumbsort', defaultHint: 'Lexicographical' }
    ]
  },
  pixelSort: {
    name: 'pixelSort',
    label: 'Threshold Pixel Sort (Kim Asendorf)',
    category: 'pixelSorting',
    description: 'Interval-based sorting across horizontal, vertical, or diagonal axes bounded by brightness or edge contours',
    params: [
      { id: 'direction', label: 'Sort Direction', type: 'select', options: ['horizontal', 'vertical', 'diagonal', 'diagonal-alt'], default: 'horizontal', defaultHint: 'Horizontal rows' },
      { id: 'mode', label: 'Boundary Mode', type: 'select', options: ['threshold', 'edge'], default: 'threshold', defaultHint: 'Brightness threshold' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'threshold', label: 'Brightness Cutoff', type: 'range', min: 0, max: 255, step: 1, default: 128, defaultHint: '128 threshold' },
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 25, defaultHint: '25 threshold' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  edgePixelSort: {
    name: 'edgePixelSort',
    label: 'Edge-Guided Pixel Sort',
    category: 'pixelSorting',
    description: 'Detects structural image edges and sorts pixel spans bounded by contours without rendering the edges',
    params: [
      { id: 'direction', label: 'Sort Direction', type: 'select', options: ['vertical', 'horizontal', 'diagonal', 'diagonal-alt'], default: 'vertical', defaultHint: 'Vertical melt' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 25, defaultHint: '25 (lower = more edges)' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  edgeMotionSort: {
    name: 'edgeMotionSort',
    label: 'Edge Motion-Blur Sort',
    category: 'pixelSorting',
    description: 'Detects edges and sorts pixels on only one side from left to right, creating directional motion-blur streaks while keeping the opposite edge crisp',
    params: [
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 40, defaultHint: '40 (lower = more edges)' },
      { id: 'streakLength', label: 'Motion Streak Length (px)', type: 'range', min: 4, max: 240, step: 2, default: 48, defaultHint: '48px trail' },
      { id: 'side', label: 'Sorted Edge Side', type: 'select', options: ['right', 'left'], default: 'right', defaultHint: 'Right side (left-to-right)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Invert Streak Order', type: 'boolean', default: false, defaultHint: 'Flip bright/dark trail' }
    ]
  },
  meltSort: {
    name: 'meltSort',
    label: 'Edge Melt Sort',
    category: 'pixelSorting',
    description: 'Detects edges and melts pixels downward from top to bottom in organic variable-length drips while keeping the top edge sharp',
    params: [
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 40, defaultHint: '40 (lower = more edges)' },
      { id: 'meltLength', label: 'Max Melt Drip (px)', type: 'range', min: 8, max: 250, step: 2, default: 64, defaultHint: '64px drip' },
      { id: 'viscosity', label: 'Drip Variation (%)', type: 'range', min: 0, max: 100, step: 5, default: 50, defaultHint: '50% organic drip curve' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Invert Drip Order', type: 'boolean', default: false, defaultHint: 'Flip bright/dark melt' }
    ]
  },
  extremeEdgeMotionSort: {
    name: 'extremeEdgeMotionSort',
    label: 'Extreme Edge Motion-Blur Sort',
    category: 'pixelSorting',
    description: 'High-sensitivity one-sided edge sorter blasting long directional motion-blur streaks across the canvas while keeping the opposite edge crisp',
    params: [
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 22, defaultHint: '22 (high sensitivity)' },
      { id: 'streakPercent', label: 'Streak Reach (% Width)', type: 'range', min: 10, max: 100, step: 5, default: 55, defaultHint: '55% of image width' },
      { id: 'side', label: 'Sorted Edge Side', type: 'select', options: ['right', 'left'], default: 'right', defaultHint: 'Right side (left-to-right)' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Invert Streak Order', type: 'boolean', default: false, defaultHint: 'Flip bright/dark trail' }
    ]
  },
  extremeMeltSort: {
    name: 'extremeMeltSort',
    label: 'Extreme Edge Melt Sort',
    category: 'pixelSorting',
    description: 'Liquefies detected edges into deep full-bleed stalactite waterfalls dripping top-to-bottom across the frame',
    params: [
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 22, defaultHint: '22 (high sensitivity)' },
      { id: 'meltPercent', label: 'Melt Reach (% Height)', type: 'range', min: 10, max: 100, step: 5, default: 65, defaultHint: '65% of image height' },
      { id: 'viscosity', label: 'Drip Variation (%)', type: 'range', min: 0, max: 100, step: 5, default: 85, defaultHint: '85% deep icicle drips' },
      { id: 'dripWidth', label: 'Drip Ribbon Width (px)', type: 'range', min: 1, max: 8, step: 1, default: 2, defaultHint: '2px viscous ribbons' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Invert Drip Order', type: 'boolean', default: false, defaultHint: 'Flip bright/dark melt' }
    ]
  },
  edgeCascadeSort: {
    name: 'edgeCascadeSort',
    label: 'Extreme Edge Cascade Sort',
    category: 'pixelSorting',
    description: 'Two-axis extreme edge sort: liquefies contours top-to-bottom then shears melted ridges left-to-right into sweeping shards',
    params: [
      { id: 'edgeThreshold', label: 'Edge Sensitivity', type: 'range', min: 5, max: 150, step: 1, default: 25, defaultHint: '25 (high sensitivity)' },
      { id: 'intensity', label: 'Cascade Reach (%)', type: 'range', min: 10, max: 100, step: 5, default: 50, defaultHint: '50% melt & streak reach' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Invert Cascade Order', type: 'boolean', default: false, defaultHint: 'Flip bright/dark cascade' }
    ]
  },

  // === Geometry & Slicing ===
  slice: {
    name: 'slice',
    label: 'Horizontal Slice',
    category: 'geometry',
    description: 'Displaces random rectangular horizontal bands of pixels across the canvas',
    params: [
      { id: 'slices', label: 'Slice Count', type: 'range', min: 1, max: 16, step: 1, default: 'auto', defaultHint: 'Random (2–6 slices)' }
    ]
  },
  slice2: {
    name: 'slice2',
    label: 'Subtle Slice 2',
    category: 'geometry',
    description: 'Subtle high-frequency horizontal band displacements',
    params: [
      { id: 'slices', label: 'Slice Count', type: 'range', min: 1, max: 20, step: 1, default: 'auto', defaultHint: 'Random (2–11 slices)' }
    ]
  },
  slice3: {
    name: 'slice3',
    label: 'Aggressive Slice 3',
    category: 'geometry',
    description: 'Wide horizontal band offsets with wrap-around tearing',
    params: [
      { id: 'slices', label: 'Slice Count', type: 'range', min: 1, max: 25, step: 1, default: 'auto', defaultHint: 'Random (5–20 slices)' }
    ]
  },
  superSlice: {
    name: 'superSlice',
    label: 'Super Slice',
    category: 'geometry',
    description: 'Cascading sequence of multi-slice passes',
    params: [
      { id: 'iterations', label: 'Iterations', type: 'range', min: 1, max: 12, step: 1, default: 'auto', defaultHint: 'Random (1–10 passes)' }
    ]
  },
  superSlice2: {
    name: 'superSlice2',
    label: 'Super Slice 2',
    category: 'geometry',
    description: 'Iterative multi-algorithm slicing pipeline',
    params: [
      { id: 'iterations', label: 'Iterations', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–5 passes)' }
    ]
  },
  scanlines: {
    name: 'scanlines',
    label: 'CRT Scanlines',
    category: 'geometry',
    description: 'Overlays analog CRT aperture grille horizontal phosphor scanlines',
    params: [
      { id: 'density', label: 'Spacing Interval (px)', type: 'range', min: 2, max: 20, step: 1, default: 'auto', defaultHint: 'Random (3–15px)' },
      { id: 'thickness', label: 'Line Thickness (px)', type: 'range', min: 1, max: 4, step: 1, default: 'auto', defaultHint: 'Random (1–3px)' },
      { id: 'opacity', label: 'Line Opacity (%)', type: 'range', min: 10, max: 100, step: 5, default: 50, defaultHint: '50% darkness' }
    ]
  },
  focusImage: {
    name: 'focusImage',
    label: 'Focus Radial Blur',
    category: 'geometry',
    description: 'Distorts edge sharpness while maintaining central focal alignment',
    params: [
      { id: 'radius', label: 'Kernel Radius (px)', type: 'range', min: 2, max: 20, step: 1, default: 'auto', defaultHint: 'Random (2–10px)' }
    ]
  },
  fractal: {
    name: 'fractal',
    label: 'Recursive Fractal',
    category: 'geometry',
    description: 'Recursively subdivides and clones quadrant frames across the canvas',
    params: [
      { id: 'passes', label: 'Fractal Passes', type: 'range', min: 1, max: 6, step: 1, default: 2, defaultHint: '2 subdivisions' }
    ]
  },
  fractal2: {
    name: 'fractal2',
    label: 'Recursive Fractal 2',
    category: 'geometry',
    description: 'High-frequency fractal repetition across scaled viewports',
    params: [
      { id: 'passes', label: 'Fractal Passes', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (2–8 passes)' }
    ]
  },
  fractalGhosts: {
    name: 'fractalGhosts',
    label: 'Fractal Ghosts',
    category: 'geometry',
    description: 'Overlays translucent fractal ghost reflections across the image',
    params: [
      { id: 'ghosts', label: 'Ghost Count', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–5 ghosts)' }
    ]
  },
  fractalGhosts2: {
    name: 'fractalGhosts2',
    label: 'Fractal Ghosts 2',
    category: 'geometry',
    description: 'Multi-scale fractal ghost reflections',
    params: [
      { id: 'ghosts', label: 'Ghost Count', type: 'range', min: 1, max: 10, step: 1, default: 'auto', defaultHint: 'Random (1–10 ghosts)' }
    ]
  },
  fractalGhosts3: {
    name: 'fractalGhosts3',
    label: 'Fractal Ghosts 3 (Color Channel)',
    category: 'geometry',
    description: 'Fractal ghosting applied selectively to individual color channels',
    params: [
      { id: 'ghosts', label: 'Ghost Count', type: 'range', min: 1, max: 10, step: 1, default: 'auto', defaultHint: 'Random (1–10 ghosts)' },
      { id: 'channel', label: 'Target Channel', type: 'select', options: ['auto', 0, 1, 2, 3], default: 'auto', defaultHint: 'Random channel' }
    ]
  },
  fractalGhosts4: {
    name: 'fractalGhosts4',
    label: 'Fractal Ghosts 4',
    category: 'geometry',
    description: 'High-density color channel fractal reflection',
    params: [
      { id: 'channel', label: 'Target Channel', type: 'select', options: ['auto', 0, 1, 2, 3], default: 'auto', defaultHint: 'Random channel' }
    ]
  },

  // === Color Shifts ===
  rgb_glitch: {
    name: 'rgb_glitch',
    label: 'RGB Chromatic Aberration',
    category: 'colorShifts',
    description: 'Splits red, green, and blue color channels with spatial displacement',
    params: [
      { id: 'shift', label: 'Displacement (px)', type: 'range', min: 1, max: 40, step: 1, default: 'auto', defaultHint: 'Random (5–20px)' },
      { id: 'slices', label: 'Banded Slices', type: 'range', min: 1, max: 8, step: 1, default: 'auto', defaultHint: 'Random (1–4 bands)' }
    ]
  },
  superShift: {
    name: 'superShift',
    label: 'Super Color Shift',
    category: 'colorShifts',
    description: 'Displaces all primary color planes across multiple coordinate axes',
    params: [
      { id: 'shift', label: 'Offset Magnitude (px)', type: 'range', min: 1, max: 25, step: 1, default: 'auto', defaultHint: 'Random (1–10px)' }
    ]
  },
  colorShift: {
    name: 'colorShift',
    label: 'Channel Swap',
    category: 'colorShifts',
    description: 'Permutes RGB color channel values (e.g. Red->Blue, Green->Red)',
    params: [
      { id: 'mode', label: 'Swap Pattern', type: 'select', options: ['random', 'swap', 'cycle'], default: 'random', defaultHint: 'Stochastic swap' }
    ]
  },
  colorShift2: {
    name: 'colorShift2',
    label: 'Color Invert Shift',
    category: 'colorShifts',
    description: 'Inverts selective color components with chromatic tinting',
    params: [
      { id: 'mode', label: 'Invert Mode', type: 'select', options: ['random', 'invert', 'tint'], default: 'random', defaultHint: 'Stochastic' }
    ]
  },
  redShift: {
    name: 'redShift',
    label: 'Red Channel Shift',
    category: 'colorShifts',
    description: 'Selectively boosts or shifts the red color spectrum',
    params: [
      { id: 'amount', label: 'Shift Amount', type: 'range', min: 1, max: 128, step: 1, default: 'auto', defaultHint: 'Random (1–64)' }
    ]
  },
  greenShift: {
    name: 'greenShift',
    label: 'Green Channel Shift',
    category: 'colorShifts',
    description: 'Selectively boosts or shifts the green color spectrum',
    params: [
      { id: 'amount', label: 'Shift Amount', type: 'range', min: 1, max: 128, step: 1, default: 'auto', defaultHint: 'Random (1–64)' }
    ]
  },
  blueShift: {
    name: 'blueShift',
    label: 'Blue Channel Shift',
    category: 'colorShifts',
    description: 'Selectively boosts or shifts the blue color spectrum',
    params: [
      { id: 'amount', label: 'Shift Amount', type: 'range', min: 1, max: 128, step: 1, default: 'auto', defaultHint: 'Random (1–64)' }
    ]
  },
  invert: {
    name: 'invert',
    label: 'Invert Colors',
    category: 'colorShifts',
    description: 'Inverts RGB tonal values',
    params: [
      { id: 'channel', label: 'Target Channels', type: 'select', options: ['all', 'red', 'green', 'blue'], default: 'all', defaultHint: 'Full color invert' }
    ]
  },

  // === Databending & Raw Byte Manipulation ===
  databend: {
    name: 'databend',
    label: 'Universal Databend',
    category: 'databending',
    description: 'Bridges canvas to raw uncompressed byte buffer, applying header stride shear or audio-inspired DSP',
    params: [
      { id: 'technique', label: 'Technique', type: 'select', options: ['audioEcho', 'combFilter', 'bytebeat', 'headerShear'], default: 'audioEcho', defaultHint: 'Audacity delay echo' },
      { id: 'delay', label: 'Delay (bytes)', type: 'range', min: 8, max: 1024, step: 8, default: 128, defaultHint: '128 bytes' },
      { id: 'decay', label: 'Decay / Feedback', type: 'range', min: 0.1, max: 0.95, step: 0.05, default: 0.5, defaultHint: '50% decay' }
    ]
  },
  headerShear: {
    name: 'headerShear',
    label: 'Header Stride Shear',
    category: 'databending',
    description: 'Corrupts declared DIB width in the file header, forcing decoder to wrap scanlines diagonally',
    params: [
      { id: 'strideDelta', label: 'Stride Delta', type: 'range', min: -8, max: 8, step: 1, default: 2, defaultHint: '+2 pixel stride offset' }
    ]
  },
  bytebeatRaster: {
    name: 'bytebeatRaster',
    label: 'Bytebeat Audio Raster',
    category: 'databending',
    description: 'Treats pixel bytes as sound wave, running 8-bit algorithmic bytebeat equations across raster',
    params: [
      { id: 'formula', label: 'Formula Preset', type: 'select', options: [1, 2, 3, 4, 5], default: 1, defaultHint: 'Viznut equation 1' },
      { id: 'mix', label: 'Dry/Wet Mix', type: 'range', min: 0.1, max: 1.0, step: 0.05, default: 0.5, defaultHint: '50% blend' }
    ]
  },
  audioEchoBend: {
    name: 'audioEchoBend',
    label: 'Audacity Echo Bend',
    category: 'databending',
    description: 'Simulates opening image as raw PCM in Audacity and applying multi-pass delay/echo',
    params: [
      { id: 'delay', label: 'Echo Delay (bytes)', type: 'range', min: 16, max: 512, step: 16, default: 128, defaultHint: '128 byte echo' },
      { id: 'decay', label: 'Feedback Decay', type: 'range', min: 0.1, max: 0.95, step: 0.05, default: 0.5, defaultHint: '50% feedback' },
      { id: 'passes', label: 'Passes', type: 'range', min: 1, max: 4, step: 1, default: 2, defaultHint: '2 passes' }
    ]
  },

  // === Extended Popular & Rare Algorithms ===
  radialChromaticAberration: {
    name: 'radialChromaticAberration',
    label: 'Radial Chromatic Aberration',
    category: 'colorShifts',
    description: 'Warps Red, Green, and Blue planes radially outward from center with lens dispersion and optional angular twist',
    params: [
      { id: 'strength', label: 'Dispersion Strength (%)', type: 'range', min: 1, max: 50, step: 1, default: 12, defaultHint: '12% edge fringe' },
      { id: 'twist', label: 'Spectral Twist (deg)', type: 'range', min: -45, max: 45, step: 1, default: 0, defaultHint: '0 deg pure radial' },
      { id: 'falloff', label: 'Radial Falloff', type: 'range', min: 0.5, max: 3.0, step: 0.1, default: 1.6, defaultHint: '1.6 curve' }
    ]
  },
  bitPlaneXor: {
    name: 'bitPlaneXor',
    label: 'Bit-Plane XOR Scramble',
    category: 'colorShifts',
    description: 'Rotates, slices, Gray-decodes, or XOR-scrambles individual pixel bit-planes across channels',
    params: [
      { id: 'mode', label: 'Bit Mode', type: 'select', options: ['scramble', 'rotate', 'slice', 'gray'], default: 'scramble', defaultHint: 'Cross-channel XOR' },
      { id: 'shiftBits', label: 'Bit Shift (1-7)', type: 'range', min: 1, max: 7, step: 1, default: 3, defaultHint: '3 bits' },
      { id: 'xorMask', label: 'XOR Bitmask', type: 'range', min: 1, max: 255, step: 1, default: 170, defaultHint: '0xAA checkerboard' }
    ]
  },
  clutScramble: {
    name: 'clutScramble',
    label: 'CLUT Palette Scramble',
    category: 'colorShifts',
    description: 'Quantizes image to an indexed color palette and mutates only the Color Look-Up Table entries',
    params: [
      { id: 'colors', label: 'Palette Colors', type: 'range', min: 8, max: 256, step: 8, default: 32, defaultHint: '32 indexed colors' },
      { id: 'mode', label: 'Table Mutation', type: 'select', options: ['shuffle', 'rotate', 'bitflip', 'invertSort'], default: 'shuffle', defaultHint: 'Randomize CLUT' },
      { id: 'shift', label: 'Table Offset / Seed', type: 'range', min: 1, max: 64, step: 1, default: 7, defaultHint: '7' }
    ]
  },
  ntscRainbow: {
    name: 'ntscRainbow',
    label: 'NTSC Composite Rainbow',
    category: 'analogCRT',
    description: 'Modulates image through a 1D analog YIQ composite waveform so sharp detail bleeds false rainbow chroma & dot crawl',
    params: [
      { id: 'crosstalk', label: 'Luma-Chroma Crosstalk', type: 'range', min: 0.2, max: 4.0, step: 0.1, default: 1.4, defaultHint: '1.4x fringe' },
      { id: 'carrierFreq', label: 'Subcarrier Frequency', type: 'range', min: 0.5, max: 4.0, step: 0.1, default: 2.1, defaultHint: '2.1 rad/px' },
      { id: 'chromaSmear', label: 'Chroma Blur Radius', type: 'range', min: 1, max: 12, step: 1, default: 4, defaultHint: '4px NTSC blur' }
    ]
  },
  crtPhosphorMask: {
    name: 'crtPhosphorMask',
    label: 'CRT Phosphor Mask',
    category: 'analogCRT',
    description: 'Simulates RGB Trinitron grille, delta shadow-mask, or slot-mask phosphor subpixels with bloom & tube curvature',
    params: [
      { id: 'maskType', label: 'Tube Mask Type', type: 'select', options: ['grille', 'shadow', 'slot'], default: 'grille', defaultHint: 'Aperture grille' },
      { id: 'curvature', label: 'Barrel Curvature', type: 'range', min: 0, max: 0.6, step: 0.02, default: 0.22, defaultHint: '0.22 CRT bulge' },
      { id: 'bloom', label: 'Phosphor Halation', type: 'range', min: 0, max: 1.5, step: 0.05, default: 0.45, defaultHint: '0.45 glow' },
      { id: 'maskStrength', label: 'Mask Contrast', type: 'range', min: 0.1, max: 1.0, step: 0.05, default: 0.65, defaultHint: '0.65 mask depth' }
    ]
  },
  diagonalPixelSort: {
    name: 'diagonalPixelSort',
    label: 'Diagonal Angle Pixel Sort',
    category: 'pixelSorting',
    description: 'Sweeps parallel lines across any arbitrary angle and sorts pixel spans using selectable or per-span cycling methods',
    params: [
      { id: 'angle', label: 'Sweep Angle (deg)', type: 'range', min: -90, max: 90, step: 5, default: 45, defaultHint: '45 deg diagonal' },
      { id: 'threshold', label: 'Brightness Cutoff', type: 'range', min: 0, max: 255, step: 5, default: 90, defaultHint: '90 threshold' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  polarPixelSort: {
    name: 'polarPixelSort',
    label: 'Polar / Radial Pixel Sort',
    category: 'pixelSorting',
    description: 'Sorts pixels along concentric circular rings or outward radial rays with configurable or per-ring/ray sort methods',
    params: [
      { id: 'mode', label: 'Coordinate Path', type: 'select', options: ['rings', 'rays'], default: 'rings', defaultHint: 'Concentric rings' },
      { id: 'threshold', label: 'Brightness Cutoff', type: 'range', min: 0, max: 255, step: 5, default: 75, defaultHint: '75 threshold' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  datamoshBloom: {
    name: 'datamoshBloom',
    label: 'Datamosh Motion Bloom',
    category: 'digitalTV',
    description: 'Estimates local gradient motion vectors and iteratively advects macroblocks without clearing frames',
    params: [
      { id: 'frames', label: 'Advection Frames', type: 'range', min: 1, max: 20, step: 1, default: 8, defaultHint: '8 dropped P-frames' },
      { id: 'blockSize', label: 'Macroblock Size (px)', type: 'range', min: 4, max: 32, step: 4, default: 8, defaultHint: '8x8 blocks' },
      { id: 'momentum', label: 'Motion Momentum', type: 'range', min: 1, max: 16, step: 1, default: 5, defaultHint: '5x drift speed' }
    ]
  },
  haarWaveletCorrupt: {
    name: 'haarWaveletCorrupt',
    label: 'Haar Wavelet Corrupt (JPEG2000)',
    category: 'jpegCorrupt',
    description: 'Multi-level 2D Haar wavelet transform that drops, quantizes, or amplifies LH/HL/HH detail sub-bands',
    params: [
      { id: 'levels', label: 'Decomposition Levels', type: 'range', min: 1, max: 5, step: 1, default: 3, defaultHint: '3 wavelet levels' },
      { id: 'mode', label: 'Sub-Band Fault', type: 'select', options: ['zeroBand', 'quantize', 'amplify', 'invertBand'], default: 'zeroBand', defaultHint: 'Zero high-freq sub-bands' },
      { id: 'intensity', label: 'Corruption Intensity', type: 'range', min: 8, max: 200, step: 4, default: 64, defaultHint: '64 threshold' }
    ]
  },
  quadtreeShatter: {
    name: 'quadtreeShatter',
    label: 'Quadtree Block Shatter',
    category: 'geometry',
    description: 'Recursively subdivides high-variance regions into a quadtree and averages, flips, or swaps leaf blocks',
    params: [
      { id: 'varianceThreshold', label: 'Split Sensitivity', type: 'range', min: 5, max: 80, step: 1, default: 28, defaultHint: '28 std-dev cutoff' },
      { id: 'minBlock', label: 'Min Leaf Size (px)', type: 'range', min: 2, max: 32, step: 2, default: 4, defaultHint: '4px leaves' },
      { id: 'action', label: 'Leaf Mutation', type: 'select', options: ['mixed', 'average', 'mirror', 'invert', 'swap'], default: 'mixed', defaultHint: 'Mixed quadtree mutations' }
    ]
  },
  voronoiShatter: {
    name: 'voronoiShatter',
    label: 'Voronoi Crystal Shatter',
    category: 'geometry',
    description: 'Tessellates canvas into cellular Voronoi shards with displaced interiors and crystalline edges',
    params: [
      { id: 'cells', label: 'Crystal Cell Count', type: 'range', min: 8, max: 300, step: 4, default: 64, defaultHint: '64 Voronoi cells' },
      { id: 'displace', label: 'Shard Offset (px)', type: 'range', min: 2, max: 80, step: 2, default: 18, defaultHint: '18px displacement' },
      { id: 'metric', label: 'Distance Metric', type: 'select', options: ['euclidean', 'manhattan'], default: 'euclidean', defaultHint: 'Euclidean / Diamond' }
    ]
  },
  seamCarveMelt: {
    name: 'seamCarveMelt',
    label: 'Bad Seam-Carve Melt',
    category: 'geometry',
    description: 'Removes lowest-energy Sobel seams and stretches the remaining geometry for surreal content-aware warps',
    params: [
      { id: 'seams', label: 'Seams to Carve', type: 'range', min: 2, max: 100, step: 2, default: 'auto', defaultHint: '~18% of axis' },
      { id: 'direction', label: 'Carve Axis', type: 'select', options: ['vertical', 'horizontal'], default: 'vertical', defaultHint: 'Vertical seams' }
    ]
  },
  slitScanWarp: {
    name: 'slitScanWarp',
    label: 'Slit-Scan Phase Warp',
    category: 'geometry',
    description: 'Applies progressive spatial-temporal phase displacement creating elastic ribbon and spiral slit-scan warps',
    params: [
      { id: 'mode', label: 'Slit Mode', type: 'select', options: ['elastic', 'freezeSlit', 'spiral'], default: 'elastic', defaultHint: 'Elastic wave shear' },
      { id: 'amplitude', label: 'Warp Amplitude (%)', type: 'range', min: 5, max: 100, step: 5, default: 38, defaultHint: '38% amplitude' },
      { id: 'frequency', label: 'Wave Frequency', type: 'range', min: 0.5, max: 8, step: 0.5, default: 2.5, defaultHint: '2.5 cycles' }
    ]
  },
  ditherRiemersma: {
    name: 'ditherRiemersma',
    label: 'Riemersma Hilbert Dither',
    category: 'dithering',
    description: 'Diffuses quantization error along a space-filling Hilbert curve, eliminating directional worm patterns',
    params: [
      { id: 'color', label: 'Color Mode', type: 'boolean', default: true, defaultHint: 'Full RGB / Monochrome' },
      { id: 'levels', label: 'Levels per Channel', type: 'range', min: 2, max: 8, step: 1, default: 2, defaultHint: '2 levels (1-bit)' }
    ]
  },
  pngFilterRunaway: {
    name: 'pngFilterRunaway',
    label: 'PNG Filter Predictor Runaway',
    category: 'databending',
    description: 'Simulates PNG scanline delta prediction (Sub/Up/Average/Paeth) with injected faults causing runaway rainbow cascades',
    params: [
      { id: 'filter', label: 'Predictor Filter', type: 'select', options: ['paeth', 'sub', 'up', 'average'], default: 'paeth', defaultHint: 'Paeth diagonal cascade' },
      { id: 'faults', label: 'Injected Faults', type: 'range', min: 1, max: 40, step: 1, default: 8, defaultHint: '8 byte faults' },
      { id: 'magnitude', label: 'Fault Delta', type: 'range', min: 4, max: 255, step: 4, default: 48, defaultHint: '48 byte shift' }
    ]
  },
  hilbertCurveBend: {
    name: 'hilbertCurveBend',
    label: 'Hilbert / Z-Order Curve Bend',
    category: 'databending',
    description: 'Flattens 2D pixels onto a Hilbert or Morton Z-order curve, applies 1D echoes/shifts/sorts, and unwraps back to 2D',
    params: [
      { id: 'curve', label: 'Space-Filling Curve', type: 'select', options: ['hilbert', 'zorder'], default: 'hilbert', defaultHint: 'Hilbert fractal curve' },
      { id: 'op', label: '1D Stream Mutation', type: 'select', options: ['echo', 'shift', 'sort', 'reverseBlocks'], default: 'echo', defaultHint: '1D audio echo' },
      { id: 'shift', label: 'Offset / Block Size', type: 'range', min: 16, max: 2048, step: 16, default: 192, defaultHint: '192 pixels' }
    ]
  },
  cellularAutomataBend: {
    name: 'cellularAutomataBend',
    label: '1D Cellular Automata Glitch',
    category: 'databending',
    description: 'Seeds Wolfram 1D elementary cellular automata (Rules 30/90/110) from image contours for fractal XOR interference',
    params: [
      { id: 'rule', label: 'Wolfram Rule (0-255)', type: 'range', min: 0, max: 255, step: 1, default: 90, defaultHint: 'Rule 90 (Sierpinski)' },
      { id: 'threshold', label: 'Seed Luminance', type: 'range', min: 10, max: 245, step: 5, default: 120, defaultHint: '120 cutoff' },
      { id: 'blend', label: 'Interference Mix', type: 'range', min: 0.1, max: 1.0, step: 0.05, default: 0.6, defaultHint: '60% blend' }
    ]
  },

  deepDreamApprox: {
    name: 'deepDreamApprox',
    label: 'DeepDream Approximation',
    category: 'colorShifts',
    description: 'Procedural CNN-style Inceptionism using multi-octave Difference-of-Gaussians & oriented arch/eye resonance gradient ascent',
    params: [
      { id: 'style', label: 'Hallucination Style', type: 'select', options: ['pareidolia', 'eyes', 'arches'], default: 'pareidolia', defaultHint: 'Eyes + arches mix' },
      { id: 'octaves', label: 'Scale Octaves', type: 'range', min: 1, max: 4, step: 1, default: 3, defaultHint: '3 pyramid octaves' },
      { id: 'intensity', label: 'Dream Strength', type: 'range', min: 5, max: 100, step: 5, default: 55, defaultHint: '55% hallucination' }
    ]
  },
  analogVideoFeedback: {
    name: 'analogVideoFeedback',
    label: 'Analog Video Feedback',
    category: 'analogCRT',
    description: 'Simulates pointing a CRT camera at its own monitor: recursive zoom, rotation, hue rotation, and phosphor bloom tunnels',
    params: [
      { id: 'loops', label: 'Feedback Loops', type: 'range', min: 1, max: 16, step: 1, default: 7, defaultHint: '7 echoes' },
      { id: 'zoom', label: 'Tunnel Zoom', type: 'range', min: 0.85, max: 1.15, step: 0.01, default: 0.95, defaultHint: '0.95 inward zoom' },
      { id: 'angle', label: 'Rotation (deg)', type: 'range', min: -15, max: 15, step: 0.5, default: 4.5, defaultHint: '4.5 deg spiral' },
      { id: 'hueShift', label: 'Hue Shift / Loop (deg)', type: 'range', min: -60, max: 60, step: 2, default: 22, defaultHint: '22 deg chroma cycle' },
      { id: 'decay', label: 'Phosphor Decay', type: 'range', min: 0.3, max: 0.95, step: 0.05, default: 0.72, defaultHint: '0.72 persistence' }
    ]
  },
  phaseSpectrumGlitch: {
    name: 'phaseSpectrumGlitch',
    label: '2D Fourier Phase Glitch',
    category: 'jpegCorrupt',
    description: 'Transforms channels via 2D Cooley-Tukey FFT and quantizes, shifts, swaps, or notches Fourier phase spectra',
    params: [
      { id: 'mode', label: 'Spectral Corruption', type: 'select', options: ['phaseQuantize', 'phaseShift', 'magnitudeDrop', 'channelPhaseSwap'], default: 'phaseQuantize', defaultHint: 'Quantize Fourier phase' },
      { id: 'intensity', label: 'Corruption Intensity', type: 'range', min: 1, max: 100, step: 1, default: 55, defaultHint: '55% spectral bend' }
    ]
  },
  anisotropicFlowSort: {
    name: 'anisotropicFlowSort',
    label: 'Anisotropic Vector-Flow Sort',
    category: 'pixelSorting',
    description: 'Traces curved tangent streamlines with curl turbulence and sorts pixels along flowing contours',
    params: [
      { id: 'maxLength', label: 'Streamline Length (px)', type: 'range', min: 8, max: 200, step: 4, default: 64, defaultHint: '64px curved streak' },
      { id: 'curl', label: 'Curl Turbulence', type: 'range', min: 0, max: 2.0, step: 0.05, default: 0.35, defaultHint: '0.35 swirl' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  reactionDiffusionCorrupt: {
    name: 'reactionDiffusionCorrupt',
    label: 'Reaction-Diffusion Eater',
    category: 'databending',
    description: 'Seeds a Gray-Scott 2-chemical Turing PDE from edges and evolves organic coral/mitosis patterns over the frame',
    params: [
      { id: 'preset', label: 'Turing Pattern', type: 'select', options: ['coral', 'mitosis', 'waves', 'fingerprint'], default: 'coral', defaultHint: 'Coral labyrinth' },
      { id: 'steps', label: 'Simulation Steps', type: 'range', min: 4, max: 50, step: 2, default: 22, defaultHint: '22 PDE steps' },
      { id: 'warp', label: 'Morph Warp Strength', type: 'range', min: 0, max: 35, step: 1, default: 14, defaultHint: '14px chem warp' }
    ]
  },
  complexOrbitWarp: {
    name: 'complexOrbitWarp',
    label: 'Julia Complex Orbit Warp',
    category: 'geometry',
    description: 'Iterates z = z^2 + c across normalized canvas coordinates to fold texture UVs into fractal orbit traps',
    params: [
      { id: 'iterations', label: 'Orbit Iterations', type: 'range', min: 1, max: 8, step: 1, default: 4, defaultHint: '4 Julia steps' },
      { id: 'zoom', label: 'Complex Plane Scale', type: 'range', min: 0.5, max: 3.5, step: 0.1, default: 1.5, defaultHint: '1.5 scale' },
      { id: 'cReal', label: 'Julia Real (c_r)', type: 'range', min: -1.2, max: 0.6, step: 0.02, default: -0.74, defaultHint: '-0.74' },
      { id: 'cImag', label: 'Julia Imag (c_i)', type: 'range', min: -0.8, max: 0.8, step: 0.02, default: 0.18, defaultHint: '0.18' },
      { id: 'colorMix', label: 'Orbit Ring Glow', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35, defaultHint: '35% trap bands' }
    ]
  },

  ruttEtraSynth: {
    name: 'ruttEtraSynth',
    label: 'Rutt-Etra 3D Scanlines',
    category: 'analogCRT',
    description: 'Analog video-synthesizer effect extruding scanlines vertically by brightness into glowing 3D perspective traces',
    params: [
      { id: 'lineStep', label: 'Scanline Interval (px)', type: 'range', min: 2, max: 12, step: 1, default: 4, defaultHint: '4px spacing' },
      { id: 'extrude', label: '3D Luma Extrusion (%)', type: 'range', min: 5, max: 60, step: 1, default: 26, defaultHint: '26% height' },
      { id: 'skew', label: 'Perspective Skew', type: 'range', min: -0.4, max: 0.4, step: 0.02, default: 0.14, defaultHint: '0.14 tilt' },
      { id: 'rgbSplit', label: 'Phosphor RGB Split', type: 'boolean', default: true, defaultHint: 'Color traces' }
    ]
  },
  anamorphicGlare: {
    name: 'anamorphicGlare',
    label: 'Anamorphic Lens Glare',
    category: 'analogCRT',
    description: 'Extracts specular highlights and flares wide horizontal cyan, amber, or magenta anamorphic streaks',
    params: [
      { id: 'threshold', label: 'Highlight Threshold', type: 'range', min: 80, max: 245, step: 5, default: 185, defaultHint: '185 cutoff' },
      { id: 'streakRadius', label: 'Streak Reach (px)', type: 'range', min: 8, max: 120, step: 4, default: 42, defaultHint: '42px flare' },
      { id: 'intensity', label: 'Glare Intensity', type: 'range', min: 0.3, max: 3.0, step: 0.1, default: 1.35, defaultHint: '1.35x bloom' },
      { id: 'tint', label: 'Coating Tint', type: 'select', options: ['cyan', 'amber', 'magenta'], default: 'cyan', defaultHint: 'Classic cyan flare' }
    ]
  },
  attributeClash: {
    name: 'attributeClash',
    label: 'ZX Spectrum Attribute Clash',
    category: 'digitalTV',
    description: 'Quantizes each 8x8 tile to only two hardware-constrained colors (ink & paper) with Bayer dithering',
    params: [
      { id: 'blockSize', label: 'Attribute Block (px)', type: 'range', min: 4, max: 24, step: 2, default: 8, defaultHint: '8x8 Spectrum block' },
      { id: 'palette16', label: 'Snap 16-Color Hardware', type: 'boolean', default: true, defaultHint: 'Authentic 8-bit levels' }
    ]
  },
  ditherBlueNoise: {
    name: 'ditherBlueNoise',
    label: 'Blue-Noise Stipple Dither',
    category: 'dithering',
    description: 'Organic film-grain quantization using a tiled 32x32 Void-and-Cluster blue-noise threshold matrix',
    params: [
      { id: 'color', label: 'Color Mode', type: 'boolean', default: true, defaultHint: 'Full RGB / Monochrome' },
      { id: 'levels', label: 'Levels per Channel', type: 'range', min: 2, max: 8, step: 1, default: 2, defaultHint: '2 levels (1-bit)' }
    ]
  },
  gameBoyLcd: {
    name: 'gameBoyLcd',
    label: 'Game Boy 4-Shade LCD',
    category: 'dithering',
    description: '4-shade DMG olive, Pocket gray, or Virtual Boy red ordered Bayer dithering with subpixel dot-matrix grid',
    params: [
      { id: 'palette', label: 'Handheld Screen', type: 'select', options: ['dmg', 'pocket', 'virtualBoy'], default: 'dmg', defaultHint: 'Classic DMG olive' },
      { id: 'pixelSize', label: 'LCD Pixel Scale', type: 'range', min: 1, max: 6, step: 1, default: 2, defaultHint: '2px matrix' },
      { id: 'grid', label: 'LCD Pixel Grid', type: 'boolean', default: true, defaultHint: 'Visible subpixel gaps' }
    ]
  },
  kuwaharaOilMelt: {
    name: 'kuwaharaOilMelt',
    label: 'Kuwahara Oil-Paint Melt',
    category: 'geometry',
    description: 'Summed-area accelerated 4-quadrant variance filter turning edges into glossy, blocky acid-paint slabs',
    params: [
      { id: 'radius', label: 'Filter Radius (px)', type: 'range', min: 2, max: 10, step: 1, default: 4, defaultHint: '4px brush' },
      { id: 'passes', label: 'Smear Passes', type: 'range', min: 1, max: 3, step: 1, default: 1, defaultHint: '1 pass' }
    ]
  },
  curlFluidMarbling: {
    name: 'curlFluidMarbling',
    label: 'Curl-Noise Fluid Marbling',
    category: 'geometry',
    description: 'Advects pixels through a divergenceless curl-noise flow field like Ebru water-marbled paint',
    params: [
      { id: 'scale', label: 'Turbulence Scale', type: 'range', min: 0.5, max: 6.0, step: 0.2, default: 2.4, defaultHint: '2.4 harmonics' },
      { id: 'strength', label: 'Swirl Displacement', type: 'range', min: 4, max: 80, step: 2, default: 28, defaultHint: '28% swirl' },
      { id: 'steps', label: 'Advection Steps', type: 'range', min: 1, max: 10, step: 1, default: 5, defaultHint: '5 flow steps' }
    ]
  },
  liquidChrome: {
    name: 'liquidChrome',
    label: 'Liquid Chrome Iridescence',
    category: 'colorShifts',
    description: 'Treats Sobel gradients as 3D surface normals lit by metallic studio lights & thin-film holographic spectrum',
    params: [
      { id: 'relief', label: 'Normal Relief Depth', type: 'range', min: 0.5, max: 10, step: 0.5, default: 3.5, defaultHint: '3.5x depth' },
      { id: 'iridescence', label: 'Oil-Slick Spectrum', type: 'range', min: 0, max: 1, step: 0.05, default: 0.7, defaultHint: '70% rainbow thin-film' },
      { id: 'blend', label: 'Metallic Mix', type: 'range', min: 0.2, max: 1, step: 0.05, default: 0.85, defaultHint: '85% chrome' }
    ]
  },
  solarizeMackie: {
    name: 'solarizeMackie',
    label: 'Sabattier Solarization',
    category: 'colorShifts',
    description: 'Darkroom tonal reversal above threshold with luminous Mackie chemical-exhaustion contour halos',
    params: [
      { id: 'threshold', label: 'Reversal Cutoff', type: 'range', min: 30, max: 225, step: 5, default: 128, defaultHint: '128 midtone fold' },
      { id: 'mackieGlow', label: 'Mackie Halo Strength', type: 'range', min: 0, max: 2.0, step: 0.05, default: 0.85, defaultHint: '0.85 contour glow' },
      { id: 'monochrome', label: 'Silver-Gelatin B&W', type: 'boolean', default: false, defaultHint: 'Color / Darkroom B&W' }
    ]
  },

  conformalDroste: {
    name: 'conformalDroste',
    label: 'Conformal Droste Spiral',
    category: 'geometry',
    description: 'Log-polar conformal mapping (w = alpha ln z) winding the frame into an infinite Escher spiral',
    params: [
      { id: 'innerRatio', label: 'Inner Ring Ratio', type: 'range', min: 0.15, max: 0.65, step: 0.05, default: 0.35, defaultHint: '0.35 core radius' },
      { id: 'twist', label: 'Conformal Spiral Turns', type: 'range', min: -3, max: 3, step: 0.25, default: 1, defaultHint: '1 spiral turn' },
      { id: 'zoomShift', label: 'Radial Phase Shift', type: 'range', min: 0, max: 1, step: 0.05, default: 0.25, defaultHint: '0.25 depth offset' }
    ]
  },
  kaleidoscopeFold: {
    name: 'kaleidoscopeFold',
    label: 'Coxeter Kaleidoscope Fold',
    category: 'geometry',
    description: 'Reflects polar image wedges across dihedral Coxeter mirror symmetry planes into crystalline mandalas',
    params: [
      { id: 'mirrors', label: 'Symmetry Axes', type: 'range', min: 2, max: 16, step: 1, default: 6, defaultHint: '6-fold hexagon' },
      { id: 'rotate', label: 'Prism Rotation (deg)', type: 'range', min: -180, max: 180, step: 5, default: 15, defaultHint: '15 deg tilt' },
      { id: 'zoom', label: 'Facet Zoom', type: 'range', min: 0.4, max: 2.5, step: 0.05, default: 1.0, defaultHint: '1.0x scale' }
    ]
  },
  waveCaustics: {
    name: 'waveCaustics',
    label: '2D Wave & Water Caustics',
    category: 'geometry',
    description: 'Simulates 2D damped wave PDE interference seeded from edges and refracts light into bright caustics',
    params: [
      { id: 'steps', label: 'Wave Propagation Steps', type: 'range', min: 4, max: 40, step: 2, default: 16, defaultHint: '16 wave frames' },
      { id: 'refract', label: 'Refractive Index', type: 'range', min: 1, max: 45, step: 1, default: 18, defaultHint: '18px lensing' },
      { id: 'damping', label: 'Surface Damping', type: 'range', min: 0.85, max: 0.995, step: 0.005, default: 0.96, defaultHint: '0.96 persistence' }
    ]
  },
  peronaMalikDiffusion: {
    name: 'peronaMalikDiffusion',
    label: 'Perona-Malik Edge Diffusion',
    category: 'geometry',
    description: 'Anisotropic heat PDE melting flat regions into porcelain silk while leaving strong contours sharp',
    params: [
      { id: 'steps', label: 'Diffusion Iterations', type: 'range', min: 2, max: 30, step: 1, default: 12, defaultHint: '12 PDE steps' },
      { id: 'kappa', label: 'Edge Conductance (K)', type: 'range', min: 5, max: 80, step: 1, default: 28, defaultHint: '28 gradient barrier' }
    ]
  },
  lineIntegralConv: {
    name: 'lineIntegralConv',
    label: 'LIC Brushed Streamlines',
    category: 'geometry',
    description: 'Cabral-Leedom Line Integral Convolution brushing color & charcoal grain along smoothed contour tangents',
    params: [
      { id: 'length', label: 'Streamline Half-Length', type: 'range', min: 3, max: 20, step: 1, default: 9, defaultHint: '9px arc trace' },
      { id: 'grain', label: 'Fiber Noise Contrast', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35, defaultHint: '35% fiber grain' }
    ]
  },
  physarumSlime: {
    name: 'physarumSlime',
    label: 'Physarum Slime-Mold Network',
    category: 'databending',
    description: 'Swarm of chemotactic slime-mold agents steering toward luminance to weave organic vascular trails',
    params: [
      { id: 'agents', label: 'Slime Agents', type: 'range', min: 200, max: 6000, step: 200, default: 2400, defaultHint: '2400 agents' },
      { id: 'steps', label: 'Simulation Steps', type: 'range', min: 4, max: 35, step: 1, default: 18, defaultHint: '18 ticks' },
      { id: 'tint', label: 'Trail Chemistry', type: 'select', options: ['bioluminescent', 'gold', 'invert'], default: 'bioluminescent', defaultHint: 'Bioluminescent cyan' }
    ]
  },
  lichtenbergArcs: {
    name: 'lichtenbergArcs',
    label: 'Lichtenberg Fractal Lightning',
    category: 'databending',
    description: 'Dielectric breakdown branching electrical discharge paths steered toward low-resistance dark pixels',
    params: [
      { id: 'bolts', label: 'Discharge Roots', type: 'range', min: 1, max: 16, step: 1, default: 6, defaultHint: '6 strike points' },
      { id: 'branches', label: 'Max Branch Segments', type: 'range', min: 10, max: 250, step: 10, default: 90, defaultHint: '90 segments/bolt' },
      { id: 'color', label: 'Plasma Arc Hue', type: 'select', options: ['electricCyan', 'violetPlasma', 'amberArc'], default: 'electricCyan', defaultHint: 'Electric cyan' }
    ]
  },
  radonSinogram: {
    name: 'radonSinogram',
    label: 'CT Radon Sinogram Backproject',
    category: 'jpegCorrupt',
    description: 'Projects RGB channels through angular X-ray Radon slices, corrupts sinogram strips, and backprojects ghosts',
    params: [
      { id: 'angles', label: 'Tomographic Angles', type: 'range', min: 8, max: 48, step: 2, default: 20, defaultHint: '20 projections' },
      { id: 'corruptBands', label: 'Corrupted Sinogram Strips', type: 'range', min: 0, max: 10, step: 1, default: 4, defaultHint: '4 shifted strips' },
      { id: 'mix', label: 'Backprojection Blend', type: 'range', min: 0.2, max: 1.0, step: 0.04, default: 0.72, defaultHint: '72% CT ghost' }
    ]
  },
  guillocheEngrave: {
    name: 'guillocheEngrave',
    label: 'Banknote Guilloche Engrave',
    category: 'dithering',
    description: 'Currency-style sinusoidal undulating engraving lines and shadow crosshatching tracking luminance',
    params: [
      { id: 'frequency', label: 'Line Frequency', type: 'range', min: 0.4, max: 3.5, step: 0.1, default: 1.4, defaultHint: '1.4x density' },
      { id: 'crosshatch', label: 'Shadow Crosshatch', type: 'boolean', default: true, defaultHint: 'Double dark hatch' },
      { id: 'colorTint', label: 'Preserve Original Ink Hue', type: 'boolean', default: false, defaultHint: 'Currency parchment' }
    ]
  },
  oklchHarmonizer: {
    name: 'oklchHarmonizer',
    label: 'OkLCh Harmonic Quantizer',
    category: 'colorShifts',
    description: 'Converts sRGB -> OkLab -> OkLCh and snaps hues to triadic, complementary, split, or golden-ratio attractors',
    params: [
      { id: 'harmony', label: 'Harmonic Chord', type: 'select', options: ['triadic', 'complementary', 'split', 'golden'], default: 'triadic', defaultHint: '120 deg triadic' },
      { id: 'baseHue', label: 'Key Hue Angle (deg)', type: 'range', min: 0, max: 360, step: 5, default: 25, defaultHint: '25 deg root' },
      { id: 'chromaBoost', label: 'OkLCh Chroma Boost', type: 'range', min: 0.2, max: 2.5, step: 0.05, default: 1.45, defaultHint: '1.45x vividness' }
    ]
  },
  voronoiPixelSort: {
    name: 'voronoiPixelSort',
    label: 'Voronoi Crystalline Sort',
    category: 'pixelSorting',
    description: 'Tessellates the frame with Jump-Flood Voronoi polygons and sorts each crystal cell with its own selectable or per-cell sort method and axis',
    params: [
      { id: 'cells', label: 'Voronoi Crystal Cells', type: 'range', min: 8, max: 300, step: 4, default: 48, defaultHint: '48 shards' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'perCell', defaultHint: 'Cycles method per cell' },
      { id: 'axis', label: 'Intra-Cell Sort Axis', type: 'select', options: ['radial', 'spiral', 'vertical', 'horizontal', 'perCell'], default: 'radial', defaultHint: 'Radial from seed' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  sierpinskiXorSort: {
    name: 'sierpinskiXorSort',
    label: 'Sierpinski Fractal Bit Sort',
    category: 'pixelSorting',
    description: 'Partitions scanlines using Pascal/Sierpinski triangle ((x & y) === 0) or carpet masks and sorts inside voids with selectable or per-void methods',
    params: [
      { id: 'pattern', label: 'Fractal Lattice', type: 'select', options: ['triangle', 'carpet'], default: 'triangle', defaultHint: 'Sierpinski triangle' },
      { id: 'scale', label: 'Bit-Shift Scale', type: 'range', min: 0, max: 4, step: 1, default: 1, defaultHint: '2px fractal unit' },
      { id: 'sortMethod', label: 'Sort Method', type: 'select', options: SORT_METHODS, default: 'luma', defaultHint: 'Luminance (or perCell cycle)' },
      { id: 'xorGlow', label: 'XOR Void Interference', type: 'boolean', default: true, defaultHint: 'Bitwise XOR voids' },
      { id: 'reverse', label: 'Reverse Order', type: 'boolean', default: false, defaultHint: 'Ascending / Descending' }
    ]
  },
  fftHologramFilter: {
    name: 'fftHologramFilter',
    label: '2D FFT Hologram & Rings',
    category: 'jpegCorrupt',
    description: '2D Cooley-Tukey FFT spectral processor generating phase-only edge holograms, 4-fold symmetry, or frequency rings',
    params: [
      { id: 'mode', label: 'Fourier Transform Mode', type: 'select', options: ['edgeHologram', 'quadrantMirror', 'ringBandpass'], default: 'edgeHologram', defaultHint: 'Phase-only hologram' },
      { id: 'band', label: 'Ring Cutoff Radius', type: 'range', min: 0.05, max: 0.95, step: 0.03, default: 0.32, defaultHint: '0.32 normalized freq' }
    ]
  },
  cgaPalette4Color: {
    name: 'cgaPalette4Color',
    label: 'IBM CGA 4-Color Mode 4',
    category: 'dithering',
    description: 'Quantizes frames with Bayer dithering into authentic 1981 4-color IBM CGA Mode 4 palettes',
    params: [
      { id: 'palette', label: 'CGA Hardware Palette', type: 'select', options: ['cyanMagenta', 'redGreen', 'warmCyan'], default: 'cyanMagenta', defaultHint: 'Palette 1 (Cyan/Mag)' },
      { id: 'pixelScale', label: 'Chunky Pixel Scale', type: 'range', min: 1, max: 4, step: 1, default: 2, defaultHint: '2x low-res pixels' }
    ]
  },
  apple2NtscArtifact: {
    name: 'apple2NtscArtifact',
    label: 'Apple II NTSC HGR Artifact',
    category: 'analogCRT',
    description: '1-bit horizontal Bayer bitstream decoded via 3.58MHz NTSC colorburst phase artifacts (Violet/Green & Blue/Orange)',
    params: [
      { id: 'bitGlitches', label: 'Memory Bit-Flip Glitches', type: 'range', min: 0, max: 20, step: 1, default: 2, defaultHint: '2 stray bit flips' }
    ]
  },
  teletextMosaic: {
    name: 'teletextMosaic',
    label: 'BBC Ceefax Teletext Mosaic',
    category: 'digitalTV',
    description: 'Divides the picture into coarse 2x3 Teletext character cells using only 8 saturated hardware RGB primaries',
    params: [
      { id: 'cellWidth', label: 'Character Width (px)', type: 'range', min: 4, max: 18, step: 2, default: 6, defaultHint: '6px cell width' },
      { id: 'cellHeight', label: 'Character Height (px)', type: 'range', min: 6, max: 27, step: 3, default: 9, defaultHint: '9px cell height' }
    ]
  },
  amigaHam6: {
    name: 'amigaHam6',
    label: 'Amiga HAM-6 Color Smear',
    category: 'digitalTV',
    description: 'Simulates Commodore Amiga Hold-And-Modify updating only one R, G, or B channel per clock for rainbow edge smears',
    params: [
      { id: 'fringeBias', label: 'HAM Smear Aggression', type: 'range', min: 0, max: 1.5, step: 0.05, default: 0.45, defaultHint: '0.45 hold bias' },
      { id: 'paletteReset', label: 'Allow 16-Color Register Reset', type: 'boolean', default: true, defaultHint: 'Authentic HAM-6 Set' }
    ]
  },
  conwayLifeGlitch: {
    name: 'conwayLifeGlitch',
    label: 'Conway Game of Life Glitch',
    category: 'databending',
    description: 'Seeds Conway B3/S23 cellular life from midtone luminance contours and composites living XOR/phosphor trails',
    params: [
      { id: 'generations', label: 'Life Generations', type: 'range', min: 1, max: 40, step: 1, default: 10, defaultHint: '10 B3/S23 ticks' },
      { id: 'threshold', label: 'Seed Midtone Center', type: 'range', min: 20, max: 235, step: 5, default: 120, defaultHint: '120 seed band' },
      { id: 'mode', label: 'Composite Style', type: 'select', options: ['xor', 'phosphor', 'invert'], default: 'xor', defaultHint: 'Bitwise XOR trails' }
    ]
  }
};

export const CATEGORY_META = {
  presets:      { label: 'Presets', shortLabel: 'Presets', cssSlug: 'preset' },
  databending:  { label: 'Databending & Byte Corruption', shortLabel: 'Databending', cssSlug: 'databend' },
  jpegCorrupt:  { label: 'JPEG & Anti-JPEG Corruption', shortLabel: 'JPEG Corrupt', cssSlug: 'jpeg' },
  digitalTV:    { label: 'Digital TV & Broadcast', shortLabel: 'Digital TV', cssSlug: 'digitaltv' },
  analogCRT:    { label: 'Analog TV & CRT', shortLabel: 'Analog TV & CRT', cssSlug: 'drumroll' },
  dithering:    { label: 'Dithering', shortLabel: 'Dithering', cssSlug: 'dither' },
  pixelSorting: { label: 'Pixel Sorting', shortLabel: 'Pixel Sort', cssSlug: 'sort' },
  geometry:     { label: 'Geometry & Slicing', shortLabel: 'Geometry', cssSlug: 'slice' },
  colorShifts:  { label: 'Color Shifts', shortLabel: 'Color Shifts', cssSlug: 'shift' }
};

/**
 * Derives grouped `{ [categoryKey]: string[] }` lists from algorithmParams.
 */
export function getCategoriesFromParams(paramsMap = algorithmParams) {
  const categories = {};
  for (const key of Object.keys(CATEGORY_META)) {
    categories[key] = [];
  }
  for (const [name, meta] of Object.entries(paramsMap)) {
    if (!meta || !meta.category) continue;
    if (!categories[meta.category]) {
      categories[meta.category] = [];
    }
    categories[meta.category].push(name);
  }
  return categories;
}

/**
 * Builds an initial options object for an algorithm from its parameter schema.
 */
export function getDefaultOptions(algoName, { preserveAuto = false } = {}) {
  const schema = algorithmParams[algoName];
  const opts = {};
  if (!schema || !schema.params) return opts;
  for (const p of schema.params) {
    if (preserveAuto) {
      opts[p.id] = p.default;
    } else if (p.type === 'range') {
      opts[p.id] = typeof p.default === 'number' ? p.default : Math.round((p.min + p.max) / 2);
    } else if (p.type === 'boolean') {
      opts[p.id] = Boolean(p.default);
    } else {
      opts[p.id] = p.default;
    }
  }
  return opts;
}
