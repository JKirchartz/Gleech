/**
 * @file engine-math.js
 * @module engine-math
 * @author J. Kirchartz <me@jkirchartz.com>
 * @license GPL-3.0
 * @description Shared mathematical kernels for Gleech filters:
 * luminance & Sobel gradients, Jump-Flood Voronoi tessellation,
 * 2D Cooley-Tukey FFT tiling, and error-diffusion / Bayer dithering.
 */

/**
 * Computes Rec.601 luminance (0..255) for every pixel in an RGBA buffer.
 */
export function computeLumaFloat(data, totalPixels) {
  const luma = new Float32Array(totalPixels);
  for (let p = 0; p < totalPixels; p++) {
    const i = p * 4;
    luma[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return luma;
}

/**
 * Computes luminance and 3x3 Sobel gradients (`gx`, `gy`, and optional `mag`).
 */
export function computeSobelField(data, width, height, { normalize = false, needMag = false } = {}) {
  const total = width * height;
  const luma = computeLumaFloat(data, total);
  if (normalize) {
    const inv = 1 / 255;
    for (let p = 0; p < total; p++) luma[p] *= inv;
  }

  const gxArr = new Float32Array(total);
  const gyArr = new Float32Array(total);
  const magArr = needMag ? new Float32Array(total) : null;

  for (let y = 0; y < height; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y + 1 < height ? y + 1 : height - 1;
    const prevRow = ym * width;
    const curRow = y * width;
    const nextRow = yp * width;

    for (let x = 0; x < width; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x + 1 < width ? x + 1 : width - 1;

      const gx = -luma[prevRow + xm] + luma[prevRow + xp]
               - 2 * luma[curRow + xm] + 2 * luma[curRow + xp]
               - luma[nextRow + xm] + luma[nextRow + xp];
      const gy = -luma[prevRow + xm] - 2 * luma[prevRow + x] - luma[prevRow + xp]
               + luma[nextRow + xm] + 2 * luma[nextRow + x] + luma[nextRow + xp];

      const idx = curRow + x;
      gxArr[idx] = gx;
      gyArr[idx] = gy;
      if (magArr) magArr[idx] = Math.hypot(gx, gy);
    }
  }

  return { luma, gx: gxArr, gy: gyArr, mag: magArr };
}

/**
 * Jump-Flooding Algorithm (JFA) Voronoi tessellation in O(N log N).
 * Returns random seeds, per-pixel cell owners, and optional grouped cell pixel spans.
 */
export function computeVoronoiCells(width, height, cells, metric = 'euclidean', groupPixels = false) {
  const total = width * height;
  const seedX = new Int32Array(cells);
  const seedY = new Int32Array(cells);
  const owner = new Int32Array(total);
  owner.fill(-1);

  for (let c = 0; c < cells; c++) {
    const sx = Math.floor(Math.random() * width);
    const sy = Math.floor(Math.random() * height);
    seedX[c] = sx;
    seedY[c] = sy;
    owner[sy * width + sx] = c;
  }

  const maxDim = Math.max(width, height);
  let step = 1;
  while (step * 2 < maxDim) step <<= 1;

  const useManhattan = metric === 'manhattan';
  const nextOwner = new Int32Array(total);

  while (step >= 1) {
    nextOwner.set(owner);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pIdx = y * width + x;
        let bestSeed = owner[pIdx];
        let bestDist = Infinity;

        if (bestSeed >= 0) {
          const bx = x - seedX[bestSeed];
          const by = y - seedY[bestSeed];
          bestDist = useManhattan ? (Math.abs(bx) + Math.abs(by)) : (bx * bx + by * by);
        }

        for (let ny = -1; ny <= 1; ny++) {
          const sy = y + ny * step;
          if (sy < 0 || sy >= height) continue;
          for (let nx = -1; nx <= 1; nx++) {
            if (nx === 0 && ny === 0) continue;
            const sx = x + nx * step;
            if (sx < 0 || sx >= width) continue;
            const cand = owner[sy * width + sx];
            if (cand < 0) continue;
            const dx = x - seedX[cand];
            const dy = y - seedY[cand];
            const dist = useManhattan ? (Math.abs(dx) + Math.abs(dy)) : (dx * dx + dy * dy);
            if (dist < bestDist) {
              bestDist = dist;
              bestSeed = cand;
            }
          }
        }
        nextOwner[pIdx] = bestSeed;
      }
    }
    owner.set(nextOwner);
    step >>= 1;
  }

  if (!groupPixels) {
    return { seedX, seedY, owner };
  }

  const counts = new Int32Array(cells);
  for (let p = 0; p < total; p++) {
    if (owner[p] >= 0) counts[owner[p]]++;
  }
  const offsets = new Int32Array(cells + 1);
  for (let c = 0; c < cells; c++) {
    offsets[c + 1] = offsets[c] + counts[c];
  }
  const cellPixels = new Int32Array(total);
  const cursor = new Int32Array(offsets);
  for (let p = 0; p < total; p++) {
    const o = owner[p];
    if (o >= 0) cellPixels[cursor[o]++] = p;
  }

  return { seedX, seedY, owner, counts, offsets, cellPixels };
}

/**
 * Iterative radix-2 Cooley-Tukey 1D FFT (re, im length n = power of 2).
 */
export function fft1d(re, im, n, invert) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (2 * Math.PI / len) * (invert ? 1 : -1);
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let j = 0; j < half; j++) {
        const idxA = i + j;
        const idxB = idxA + half;
        const uR = re[idxA], uI = im[idxA];
        const vR = re[idxB] * wR - im[idxB] * wI;
        const vI = re[idxB] * wI + im[idxB] * wR;
        re[idxA] = uR + vR;
        im[idxA] = uI + vI;
        re[idxB] = uR - vR;
        im[idxB] = uI - vI;
        const nextWR = wR * wlenR - wI * wlenI;
        wI = wR * wlenI + wI * wlenR;
        wR = nextWR;
      }
    }
  }
  if (invert) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * Separable 2D Cooley-Tukey FFT over a power-of-2 grid (pw x ph).
 */
export function fft2d(re, im, pw, ph, invert) {
  const rowR = new Float32Array(pw);
  const rowI = new Float32Array(pw);
  for (let y = 0; y < ph; y++) {
    const off = y * pw;
    rowR.set(re.subarray(off, off + pw));
    rowI.set(im.subarray(off, off + pw));
    fft1d(rowR, rowI, pw, invert);
    re.set(rowR, off);
    im.set(rowI, off);
  }
  const colR = new Float32Array(ph);
  const colI = new Float32Array(ph);
  for (let x = 0; x < pw; x++) {
    for (let y = 0; y < ph; y++) {
      colR[y] = re[y * pw + x];
      colI[y] = im[y * pw + x];
    }
    fft1d(colR, colI, ph, invert);
    for (let y = 0; y < ph; y++) {
      re[y * pw + x] = colR[y];
      im[y * pw + x] = colI[y];
    }
  }
}

/**
 * Runs a padded/tiled 2D FFT pipeline across all 3 RGB channels of an ImageData buffer.
 * Handles power-of-2 tiling (full frame up to 512x512, 256x256 tiles for larger images),
 * forward transform, user spectral mutation, inverse transform, and pixel writeback.
 */
export function applyFft2D(imgData, { padClamp = false, onSpectrum, onSpatial }) {
  const { width, height, data } = imgData;
  let pw = 1, ph = 1;
  while (pw < width && pw < 256) pw <<= 1;
  while (ph < height && ph < 256) ph <<= 1;
  if (width <= 512 && height <= 512) {
    pw = 1; while (pw < width) pw <<= 1;
    ph = 1; while (ph < height) ph <<= 1;
  }

  const tileW = (width <= 512 && height <= 512) ? width : pw;
  const tileH = (width <= 512 && height <= 512) ? height : ph;
  const size = pw * ph;
  const chRe = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];
  const chIm = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];

  for (let ty = 0; ty < height; ty += tileH) {
    for (let tx = 0; tx < width; tx += tileW) {
      const bw = Math.min(tileW, width - tx);
      const bh = Math.min(tileH, height - ty);

      for (let ch = 0; ch < 3; ch++) {
        const re = chRe[ch];
        const im = chIm[ch];
        re.fill(0);
        im.fill(0);

        for (let y = 0; y < bh; y++) {
          for (let x = 0; x < bw; x++) {
            re[y * pw + x] = data[((ty + y) * width + (tx + x)) * 4 + ch];
          }
        }
        if (padClamp) {
          for (let yP = 0; yP < ph; yP++) {
            const sy = yP < bh ? yP : bh - 1;
            for (let xP = bw; xP < pw; xP++) re[yP * pw + xP] = re[sy * pw + (bw - 1)];
          }
          for (let yP = bh; yP < ph; yP++) {
            for (let xP = 0; xP < bw; xP++) re[yP * pw + xP] = re[(bh - 1) * pw + xP];
          }
        }
        fft2d(re, im, pw, ph, false);
      }

      onSpectrum(chRe, chIm, pw, ph, size);

      for (let ch = 0; ch < 3; ch++) {
        const re = chRe[ch];
        fft2d(re, chIm[ch], pw, ph, true);
        if (onSpatial) {
          onSpatial(re, data, width, pw, bw, bh, tx, ty, ch);
        } else {
          for (let y = 0; y < bh; y++) {
            for (let x = 0; x < bw; x++) {
              data[((ty + y) * width + (tx + x)) * 4 + ch] = re[y * pw + x];
            }
          }
        }
      }
    }
  }
}

export const DIFFUSION_KERNELS = {
  floydSteinberg: [
    [ 1, 0, 7 / 16],
    [-1, 1, 3 / 16],
    [ 0, 1, 5 / 16],
    [ 1, 1, 1 / 16]
  ],
  atkinsons: [
    [ 1, 0, 1 / 8],
    [ 2, 0, 1 / 8],
    [-1, 1, 1 / 8],
    [ 0, 1, 1 / 8],
    [ 1, 1, 1 / 8],
    [ 0, 2, 1 / 8]
  ]
};

/**
 * Applies a scanline error-diffusion dithering kernel in-place.
 */
export function applyErrorDiffusion(imageData, kernel, threshold = 128) {
  const { width, height, data } = imageData;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = 4 * (y * width + x);
      const r0 = data[idx], g0 = data[idx + 1], b0 = data[idx + 2];
      const qr = r0 > threshold ? 255 : 0;
      const qg = g0 > threshold ? 255 : 0;
      const qb = b0 > threshold ? 255 : 0;
      data[idx] = qr;
      data[idx + 1] = qg;
      data[idx + 2] = qb;

      const er = r0 - qr;
      const eg = g0 - qg;
      const eb = b0 - qb;

      for (let k = 0; k < kernel.length; k++) {
        const nx = x + kernel[k][0];
        const ny = y + kernel[k][1];
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const nIdx = 4 * (ny * width + nx);
          const w = kernel[k][2];
          data[nIdx]     += w * er;
          data[nIdx + 1] += w * eg;
          data[nIdx + 2] += w * eb;
        }
      }
    }
  }
  return imageData;
}

export const BAYER_MATRICES = [
  [
    [3, 7, 4],
    [6, 1, 9],
    [2, 8, 5]
  ],
  [
    [ 1,  9,  3, 11],
    [13,  5, 15,  7],
    [ 4, 12,  2, 10],
    [16,  8, 14,  6]
  ],
  [
    [ 1, 49, 13, 61,  4, 52, 16, 64],
    [33, 17, 45, 29, 36, 20, 48, 32],
    [ 9, 57,  5, 53, 12, 60,  8, 56],
    [41, 25, 37, 21, 44, 28, 40, 24],
    [ 3, 51, 15, 63,  2, 50, 14, 62],
    [35, 19, 47, 31, 34, 18, 46, 30],
    [11, 59,  7, 55, 10, 58,  6, 54],
    [43, 27, 39, 23, 42, 26, 38, 22]
  ]
];

/**
 * Applies ordered Bayer threshold matrix dithering (monochrome or 3-channel RGB).
 */
export function applyOrderedBayer(imageData, mapIndex, color = false) {
  const { width, height, data } = imageData;
  const matrix = BAYER_MATRICES[Math.abs(mapIndex) % BAYER_MATRICES.length];
  const size = matrix.length;
  const scale = 17 / 255;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = 4 * (y * width + x);
      const thresh = matrix[x % size][y % size];
      if (color) {
        data[idx]     = data[idx] * scale < thresh ? 0 : 255;
        data[idx + 1] = data[idx + 1] * scale < thresh ? 0 : 255;
        data[idx + 2] = data[idx + 2] * scale < thresh ? 0 : 255;
      } else {
        const lum = 0.3 * data[idx] + 0.59 * data[idx + 1] + 0.11 * data[idx + 2];
        const v = lum * scale < thresh ? 0 : 255;
        data[idx] = data[idx + 1] = data[idx + 2] = v;
      }
    }
  }
  return imageData;
}
