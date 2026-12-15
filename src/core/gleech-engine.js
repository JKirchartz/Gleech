import { algorithmParams } from './algorithm-params.js';
import * as databendModule from './databend.js';

/**
 * @file gleech-engine.js
 * @module gleech
 * @author J. Kirchartz <me@jkirchartz.com>
 * @license GPL-3.0
 * @description Core procedural glitch, dithering, and image manipulation engine.
 * Functions operate in-place on raw RGBA ImageData buffers (Uint8ClampedArray).
 * Stride formula: index = (y * width + x) * 4 [R, G, B, A].
 * For fast 32-bit pixel operations, cast to Uint32Array (0xAABBGGRR on little-endian).
 */

var gleech = (function(gleech) {
  'use strict';
  var imageData, originalImageData;

  /**
   * Algorithm categories grouping all glitch filters.
   * @type {Object.<string, string[]>}
   */
  gleech.categories = {
    presets: ['theWorks', 'randomGlitch', 'glitch', 'preset1', 'preset2', 'preset3', 'preset4'],
    jpegCorrupt: ['jpegBlockRot', 'mosquitoRings', 'chromaBleed420', 'huffmanSlip', 'nyquistPoison', 'restartMarkerDrop', 'quantizeCrush', 'subsamplingShear', 'ghostBlocks', 'haarWaveletCorrupt', 'phaseSpectrumGlitch', 'radonSinogram', 'fftHologramFilter'],
    digitalTV: ['tsPacketLoss', 'macroblockFreeze', 'digitalArtifacts', 'datamoshBloom', 'attributeClash', 'teletextMosaic', 'amigaHam6'],
    analogCRT: ['DrumrollHorizontal', 'DrumrollVertical', 'DrumrollHorizontalWave', 'DrumrollVerticalWave', 'vcrTracking', 'verticalHold', 'antennaGhost', 'interlaceJitter', 'ntscRainbow', 'crtPhosphorMask', 'analogVideoFeedback', 'ruttEtraSynth', 'anamorphicGlare', 'apple2NtscArtifact'],
    dithering: ['ditherFloydSteinberg', 'ditherAtkinsons', 'ditherBayer', 'ditherBayer3', 'dither8Bit', 'ditherHalftone', 'ditherBitmask', 'ditherRandom', 'ditherRandom3', 'ditherRiemersma', 'ditherBlueNoise', 'gameBoyLcd', 'guillocheEngrave', 'cgaPalette4Color'],
    pixelSorting: ['pixelFunk', 'superPixelFunk', 'sort', 'shortsort', 'shortdumbsort', 'slicesort', 'sortStripe', 'sortRows', 'randomSortRows', 'dumbSortRows', 'pixelSort', 'edgePixelSort', 'edgeMotionSort', 'meltSort', 'extremeEdgeMotionSort', 'extremeMeltSort', 'edgeCascadeSort', 'diagonalPixelSort', 'polarPixelSort', 'anisotropicFlowSort', 'voronoiPixelSort', 'sierpinskiXorSort'],
    geometry: ['slice', 'slice2', 'slice3', 'superSlice', 'superSlice2', 'scanlines', 'focusImage', 'fractal', 'fractal2', 'fractalGhosts', 'fractalGhosts2', 'fractalGhosts3', 'fractalGhosts4', 'quadtreeShatter', 'voronoiShatter', 'seamCarveMelt', 'slitScanWarp', 'complexOrbitWarp', 'kuwaharaOilMelt', 'curlFluidMarbling', 'conformalDroste', 'kaleidoscopeFold', 'waveCaustics', 'peronaMalikDiffusion', 'lineIntegralConv'],
    colorShifts: ['rgb_glitch', 'superShift', 'colorShift', 'colorShift2', 'redShift', 'greenShift', 'blueShift', 'invert', 'radialChromaticAberration', 'bitPlaneXor', 'clutScramble', 'deepDreamApprox', 'liquidChrome', 'solarizeMackie', 'oklchHarmonizer'],
    databending: ['databend', 'headerShear', 'bytebeatRaster', 'audioEchoBend', 'pngFilterRunaway', 'hilbertCurveBend', 'cellularAutomataBend', 'reactionDiffusionCorrupt', 'physarumSlime', 'lichtenbergArcs', 'conwayLifeGlitch']
  };

  /**
   * Master list of all algorithm names.
   * @type {string[]}
   */
  gleech.all = [
    ...gleech.categories.presets,
    ...gleech.categories.jpegCorrupt,
    ...gleech.categories.digitalTV,
    ...gleech.categories.analogCRT,
    ...gleech.categories.dithering,
    ...gleech.categories.pixelSorting,
    ...gleech.categories.geometry,
    ...gleech.categories.colorShifts,
    ...gleech.categories.databending
  ];

  /* Structured parameter metadata and configurable controls for all 68 glitch commands */
  gleech.commands = algorithmParams;
  gleech.parameters = algorithmParams;

  /**
   * Initializes Gleech with an active ImageData instance.
   * Stores a copy of original data for non-destructive resetting.
   *
   * @param {ImageData} data - HTML5 canvas ImageData instance
   * @returns {Object} gleech instance
   * @throws {Error} When data is not an ImageData instance
   */
  gleech.init = function init(data) {
    if ( data.toString() !== "[object ImageData]" ) {
      throw new Error('Gleech expects ImageData');
    } else {
      gleech.imageData = data;
      gleech.originalImageData = data;
    }
    return this;
  };

  /* --- Core Helpers & Comparators --- */
  function pushErr(data, idx, errs, fraction) {
    data[idx]     = data[idx]     + fraction * errs[0];
    data[idx + 1] = data[idx + 1] + fraction * errs[1];
    data[idx + 2] = data[idx + 2] + fraction * errs[2];
  }
  var n = pushErr;

  function getOpt(options, key, autoFallback, defaultVal) {
    if (options != null) {
      if (typeof options === 'object') {
        if (options[key] !== undefined && options[key] !== 'auto' && options[key] !== '') {
          var val = options[key];
          if (typeof defaultVal === 'number' || (typeof autoFallback === 'function' && typeof autoFallback() === 'number')) {
            var num = Number(val);
            if (!isNaN(num)) return num;
          }
          if (typeof defaultVal === 'boolean') {
            if (typeof val === 'boolean') return val;
            if (typeof val === 'string') return val === 'true' || val === '1';
          }
          return val;
        }
      } else if ((typeof options === 'number' || typeof options === 'boolean' || typeof options === 'string') && options !== 'auto') {
        var nVal = Number(options);
        return isNaN(nVal) ? options : nVal;
      }
    }
    return typeof autoFallback === 'function' ? autoFallback() : defaultVal;
  }
  var r = getOpt;

  function randFloor(max) { return Math.floor(Math.random() * max); }
  var i = randFloor;

  function randRound(max) { return Math.round(Math.random() * max); }
  var a = randRound;

  function randRange(min, max) { return Math.round(Math.random() * max) + min; }
  var o = randRange;

  function coinToss() { return Math.random() > 0.5; }
  var s = coinToss;

  function randomPair(min, max) {
    var first = Math.round(randRange(min, max));
    return [first, Math.round(randRange(first, max))];
  }
  var c = randomPair;

  function sortedRandomPair(min, max) {
    var p1 = Math.round(randRange(min, max)),
      p2 = Math.round(randRange(min, max));
    return p1 < p2 ? [p1, p2] : [p2, p1];
  }
  var l = sortedRandomPair;

  function randChoice(arr) { return arr[randFloor(arr.length)]; }
  var u = randChoice;

  function chance(percentage) { return Math.random() < (percentage / 100); }
  var d = chance;

  function leftSort(first, second) { return Number(first) - Number(second); }
  var f = leftSort;

  function rightSort(first, second) { return Number(second) - Number(first); }
  var p = rightSort;

  var t = gleech;

  /* --- Core Pixel Sorting Engine (DRY / Any-Length Arrays) --- */
  var CELL_CYCLE_SORT_METHODS = ['luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort'];
  var ALL_SORT_METHODS = ['perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random'];

  function getSortMethodOpt(options, defaultMethod) {
    var fallback = defaultMethod || 'luma';
    if (options && typeof options === 'object') {
      if (options.sortMethod !== undefined && options.sortMethod !== 'auto' && options.sortMethod !== '') {
        return String(options.sortMethod);
      }
      if (options.sortBy !== undefined && options.sortBy !== 'auto' && options.sortBy !== '') {
        return String(options.sortBy);
      }
    }
    return fallback;
  }

  function resolveSortMethod(method, index, offset) {
    if (method === 'perCell' || method === 'mixed' || method === 'perSpan') {
      var len = CELL_CYCLE_SORT_METHODS.length;
      var idx = ((index || 0) + (offset || 0)) % len;
      if (idx < 0) idx += len;
      return CELL_CYCLE_SORT_METHODS[idx];
    }
    return method || 'luma';
  }

  function computeLumaFloat(data, totalPixels) {
    var count = totalPixels != null ? totalPixels : (data.length >>> 2);
    var luma = new Float32Array(count);
    for (var i = 0, p = 0; p < count; i += 4, p++) {
      luma[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    return luma;
  }

  function computePixelScore(px, method) {
    if (method === 'uint32') return px >>> 0;
    var rVal = px & 0xFF;
    if (method === 'red') return rVal;
    var gVal = (px >>> 8) & 0xFF;
    if (method === 'green') return gVal;
    var bVal = (px >>> 16) & 0xFF;
    if (method === 'blue') return bVal;
    if (method === 'saturation' || method === 'hue') {
      var max = rVal > gVal ? (rVal > bVal ? rVal : bVal) : (gVal > bVal ? gVal : bVal);
      var min = rVal < gVal ? (rVal < bVal ? rVal : bVal) : (gVal < bVal ? gVal : bVal);
      var delta = max - min;
      if (method === 'saturation') return max === 0 ? 0 : (delta / max) * 255;
      if (delta === 0) return 0;
      var h;
      if (max === rVal) h = ((gVal - bVal) / delta) % 6;
      else if (max === gVal) h = (bVal - rVal) / delta + 2;
      else h = (rVal - gVal) / delta + 4;
      h *= 60;
      return h < 0 ? h + 360 : h;
    }
    return 0.299 * rVal + 0.587 * gVal + 0.114 * bVal;
  }

  function createSortScratch(initialSize) {
    var cap = Math.max(64, initialSize || 64);
    return {
      vals: new Uint32Array(cap),
      scores: new Float64Array(cap),
      order: new Int32Array(cap)
    };
  }

  function ensureSortScratch(scratch, needed) {
    if (!scratch) return createSortScratch(needed);
    if (scratch.vals.length < needed) {
      var nextCap = Math.max(needed, scratch.vals.length * 2);
      scratch.vals = new Uint32Array(nextCap);
      scratch.scores = new Float64Array(nextCap);
      scratch.order = new Int32Array(nextCap);
    }
    return scratch;
  }

  function shuffleSpanValues(vals, count) {
    for (var k = count - 1; k > 0; k--) {
      var swapIdx = Math.floor(Math.random() * (k + 1));
      var tmp = vals[k];
      vals[k] = vals[swapIdx];
      vals[swapIdx] = tmp;
    }
  }

  function sortValuesAndOrder(vals, scores, order, count, method, descending) {
    if (method === 'random') {
      shuffleSpanValues(vals, count);
      return false;
    }
    for (var k = 0; k < count; k++) order[k] = k;
    var activeOrder = order.subarray(0, count);
    if (method === 'dumbsort') {
      var strKeys = new Array(count);
      for (var dIdx = 0; dIdx < count; dIdx++) strKeys[dIdx] = String(vals[dIdx] >>> 0);
      if (descending) {
        activeOrder.sort(function(a, b) {
          return strKeys[a] < strKeys[b] ? 1 : strKeys[a] > strKeys[b] ? -1 : 0;
        });
      } else {
        activeOrder.sort(function(a, b) {
          return strKeys[a] < strKeys[b] ? -1 : strKeys[a] > strKeys[b] ? 1 : 0;
        });
      }
    } else if (descending) {
      activeOrder.sort(function(a, b) { return scores[b] - scores[a]; });
    } else {
      activeOrder.sort(function(a, b) { return scores[a] - scores[b]; });
    }
    return true;
  }

  /**
   * Sorts any contiguous pixel array (Uint32Array, subarray, or JS Array of any length) in-place.
   */
  function sortPixelArray(pixels, method, descending, scratch, precomputedLuma, offset) {
    if (!pixels) return pixels;
    var count = pixels.length;
    if (count <= 1) return pixels;
    var activeMethod = method || 'luma';

    if (activeMethod === 'random') {
      for (var k = count - 1; k > 0; k--) {
        var rIdx = Math.floor(Math.random() * (k + 1));
        var tmp = pixels[k];
        pixels[k] = pixels[rIdx];
        pixels[rIdx] = tmp;
      }
      return pixels;
    }

    if (activeMethod === 'uint32' && pixels instanceof Uint32Array) {
      pixels.sort();
      if (descending) pixels.reverse();
      return pixels;
    }

    scratch = ensureSortScratch(scratch, count);
    var vals = scratch.vals;
    var scores = scratch.scores;
    var order = scratch.order;
    var useLumaCache = activeMethod === 'luma' && precomputedLuma && precomputedLuma.length >= (offset || 0) + count;
    var base = offset || 0;

    for (var s = 0; s < count; s++) {
      var v = pixels[s] >>> 0;
      vals[s] = v;
      if (activeMethod !== 'dumbsort') {
        scores[s] = useLumaCache ? precomputedLuma[base + s] : computePixelScore(v, activeMethod);
      }
    }

    var usedOrder = sortValuesAndOrder(vals, scores, order, count, activeMethod, Boolean(descending));
    if (usedOrder) {
      for (var j = 0; j < count; j++) pixels[j] = vals[order[j]];
    } else {
      for (var j2 = 0; j2 < count; j2++) pixels[j2] = vals[j2];
    }
    return pixels;
  }

  /**
   * Sorts an indirect pixel span indexed by indices[0..count-1] (of any length) inside pixels in-place.
   */
  function sortPixelSpan(pixels, indices, count, method, descending, scratch, precomputedLuma) {
    var len = count != null ? count : (indices ? indices.length : 0);
    if (!pixels || !indices || len <= 1) return scratch;
    var activeMethod = method || 'luma';

    scratch = ensureSortScratch(scratch, len);
    var vals = scratch.vals;
    var scores = scratch.scores;
    var order = scratch.order;
    var useLumaCache = activeMethod === 'luma' && precomputedLuma;

    for (var s = 0; s < len; s++) {
      var pIdx = indices[s];
      var v = pixels[pIdx] >>> 0;
      vals[s] = v;
      if (activeMethod !== 'dumbsort' && activeMethod !== 'random') {
        scores[s] = useLumaCache ? precomputedLuma[pIdx] : computePixelScore(v, activeMethod);
      }
    }

    var usedOrder = sortValuesAndOrder(vals, scores, order, len, activeMethod, Boolean(descending));
    if (usedOrder) {
      for (var j = 0; j < len; j++) pixels[indices[j]] = vals[order[j]];
    } else {
      for (var j2 = 0; j2 < len; j2++) pixels[indices[j2]] = vals[j2];
    }
    return scratch;
  }

  function isAnchorBrighterThanSpan(pixels, indices, count, method, reverse, luma) {
    if (count <= 1) return Boolean(reverse);
    var useLuma = method === 'luma' && luma;
    var anchorScore = useLuma ? luma[indices[0]] : computePixelScore(pixels[indices[0]], method);
    var sum = 0;
    for (var k = 1; k < count; k++) {
      sum += useLuma ? luma[indices[k]] : computePixelScore(pixels[indices[k]], method);
    }
    var desc = anchorScore >= (sum / (count - 1));
    return reverse ? !desc : desc;
  }

  gleech.sortMethods = ALL_SORT_METHODS;
  gleech.sortPixelArray = sortPixelArray;
  gleech.sortPixelSpan = sortPixelSpan;



  /**
   * Returns unchanged image data buffer.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Unmodified image data
   */
  gleech.original = function original(e){return e};

  /**
   * Block-averaged 8-bit color quantization.
   * Averages NxN pixel clusters and thresholds each RGB channel to 0 or 255.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number|string} [options.size=4] - Cluster block size in pixels
   * @returns {ImageData} Mutated image data
   */
  gleech.dither8Bit = function dither8Bit(e,t){for(var n=e.width,i=e.height,a=e.data,o=Math.max(1,Math.round(r(t,`size`,null,4))),s,c,l,u,d,f,p=0;p<i;p+=o)for(var m=0;m<n;m+=o){s=0,c=0,l=0;for(var h=0,g,_;h<o;h++)for(g=0;g<o;g++)_=4*(n*(p+h)+(m+g)),s+=a[_],c+=a[_+1],l+=a[_+2];for(u=s/(o*o)>127?255:0,d=c/(o*o)>127?255:0,f=l/(o*o)>127?255:0,h=0;h<o;h++)for(g=0;g<o;g++)_=4*(n*(p+h)+(m+g)),a[_]=u,a[_+1]=d,a[_+2]=f}return e};

  /**
   * 3x3 halftone dot screen dithering.
   * Simulates CMYK newsprint rotogravure dot density based on cluster luminance.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number|string} [options.size=3] - Dot grid size
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherHalftone = function ditherHalftone(e,t){var n=e.width,i=e.height,a=e.data;Math.max(2,Math.round(r(t,`size`,null,3)));for(var o=0;o<=i-2;o+=3)for(var s=0;s<=n-2;s+=3){for(var c=0,l=0,u=0,d=[],f=0,p=0;p<3;p++)for(var m=0;m<3;m++){var h=4*(n*(o+p)+(s+m));c+=a[h],l+=a[h+1],u+=a[h+2],a[h]=a[h+1]=a[h+2]=255,d.push(h),f++}var g=c/9>127?255:0,_=l/9>127?255:0,v=u/9>127?255:0,y=(g+_+v)/3,b=Math.round(y*9/255);b<9&&(a[d[4]]=g,a[d[4]+1]=_,a[d[4]+2]=v),b<8&&(a[d[5]]=g,a[d[5]+1]=_,a[d[5]+2]=v),b<7&&(a[d[1]]=g,a[d[1]+1]=_,a[d[1]+2]=v),b<6&&(a[d[6]]=g,a[d[6]+1]=_,a[d[6]+2]=v),b<5&&(a[d[3]]=g,a[d[3]+1]=_,a[d[3]+2]=v),b<4&&(a[d[8]]=g,a[d[8]+1]=_,a[d[8]+2]=v),b<3&&(a[d[2]]=g,a[d[2]+1]=_,a[d[2]+2]=v),b<2&&(a[d[0]]=g,a[d[0]+1]=_,a[d[0]+2]=v),b<1&&(a[d[7]]=g,a[d[7]+1]=_,a[d[7]+2]=v)}return e};

  /**
   * Atkinson error-diffusion dithering (Bill Atkinson / Apple MacPaint).
   * Diffuses 3/4 of quantization error to 6 neighboring pixels, preserving specular whites.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.threshold=128] - Luminance cutoff threshold (0-255)
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherAtkinsons = function ditherAtkinsons(e,t){for(var i=e.width,a=e.height,o=e.data,s=r(t,`threshold`,null,128),c=0;c<a;c++)for(var l=0;l<i;l++){var u=4*(c*i+l),d=o[u],f=o[u+1],p=o[u+2],m=d>s?255:0,h=f>s?255:0,g=p>s?255:0;o[u]=m,o[u+1]=h,o[u+2]=g;var _=d-m,v=f-h,y=p-g,b=0;l<i-1&&(b=u+4,n(o,b,[_,v,y],1/8),c<a-1&&(b=b+i*4+4,n(o,b,[_,v,y],1/8)),l<i-2&&(b=u+8,n(o,b,[_,v,y],1/8))),c<a-1&&(b=u+i*4,n(o,b,[_,v,y],1/8),l>0&&(b-=4,n(o,b,[_,v,y],1/8)),c<a-2&&(b=u+2*i*4,n(o,b,[_,v,y],1/8)))}return e};

  /**
   * Floyd-Steinberg error-diffusion dithering.
   * Distributes 100% of quantization residual error to 4 forward neighbor pixels (7/16, 3/16, 5/16, 1/16).
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.threshold=128] - Luminance cutoff threshold (0-255)
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherFloydSteinberg = function ditherFloydSteinberg(e,t){for(var i=e.width,a=e.height,o=e.data,s=r(t,`threshold`,null,128),c=0;c<a;c++)for(var l=0;l<i;l++){var u=4*(c*i+l),d=o[u],f=o[u+1],p=o[u+2],m=d>s?255:0,h=f>s?255:0,g=p>s?255:0;o[u]=m,o[u+1]=h,o[u+2]=g;var _=d-m,v=f-h,y=p-g,b=0,x=0,S=0,C=0;l<i-1&&(b=u+4,n(o,b,[_,v,y],7/16),c<a-1&&(C=b+i*4,n(o,C,[_,v,y],1/16))),c<a-1&&(x=u+i*4,n(o,x,[_,v,y],5/16),l>0&&(S=x-4,n(o,S,[_,v,y],3/16)))}return e};

  /**
   * Bayer matrix ordered threshold dithering (monochrome).
   * Uses recursive 2x2, 3x3, 4x4, or 8x8 index matrices to eliminate banding without error diffusion.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number|string} [options.mapIndex] - Threshold matrix preset index
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherBayer = function ditherBayer(e,t){for(var n=e.width,a=e.height,o=e.data,s=[[[3,7,4],[6,1,9],[2,8,5]],[[1,9,3,11],[13,5,15,7],[4,12,2,10],[16,8,14,6]],[[1,49,13,61,4,52,16,64],[33,17,45,29,36,20,48,32],[9,57,5,53,12,60,8,56],[41,25,37,21,44,28,40,24],[3,51,15,63,2,50,14,62],[35,19,47,31,34,18,46,30],[11,59,7,55,10,58,6,54],[43,27,39,23,42,26,38,22]]],c=r(t,`mapIndex`,function(){return i(s.length)}),l=s[Math.abs(c)%s.length],u=l.length,d=0;d<a;d++)for(var f=0;f<n;f++){var p=4*(d*n+f),m=(.3*o[p]+.59*o[p+1]+.11*o[p+2])*17/255<l[f%u][d%u]?0:255;o[p]=o[p+1]=o[p+2]=m}return e};

  /**
   * Bayer 3-bit RGB ordered threshold dithering.
   * Quantizes red, green, and blue color channels independently against spatial threshold matrices.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number|string} [options.mapIndex] - Threshold matrix preset index
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherBayer3 = function ditherBayer3(e,t){for(var n=e.width,a=e.height,o=e.data,s=[[[3,7,4],[6,1,9],[2,8,5]],[[1,9,3,11],[13,5,15,7],[4,12,2,10],[16,8,14,6]],[[1,49,13,61,4,52,16,64],[33,17,45,29,36,20,48,32],[9,57,5,53,12,60,8,56],[41,25,37,21,44,28,40,24],[3,51,15,63,2,50,14,62],[35,19,47,31,34,18,46,30],[11,59,7,55,10,58,6,54],[43,27,39,23,42,26,38,22]]],c=r(t,`mapIndex`,function(){return i(s.length)}),l=s[Math.abs(c)%s.length],u=l.length,d=0;d<a;d++)for(var f=0;f<n;f++){var p=4*(d*n+f);o[p]=o[p]*17/255<l[f%u][d%u]?0:255,o[p+1]=o[p+1]*17/255<l[f%u][d%u]?0:255,o[p+2]=o[p+2]*17/255<l[f%u][d%u]?0:255}return e};

  /**
   * Stochastic white noise dithering.
   * Compares average pixel luminance against random noise thresholds for organic film grain.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.threshold] - Noise threshold limit (0-255)
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherRandom = function ditherRandom(e,t){for(var n=e.width,i=e.height,o=e.data,s=r(t,`threshold`,null,null),c=0,l,u,d=n*i*4;c<d;c+=4)u=(o[c]+o[c+1]+o[c+2])/3%255,l=u<(s??a(128))?0:255,o[c]=o[c+1]=o[c+2]=l;return e};

  /**
   * Stochastic 3-bit RGB white noise dithering.
   * Compares each color channel independently against stochastic noise thresholds.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.threshold] - Noise threshold limit (0-255)
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherRandom3 = function ditherRandom3(e,t){for(var n=e.width,i=e.height,o=e.data,s=r(t,`threshold`,null,null),c=0,l=n*i*4;c<l;c+=4){var u=s??a(128);o[c]=o[c]<u?0:255,o[c+1]=o[c+1]<u?0:255,o[c+2]=o[c+2]<u?0:255}return e};

  /**
   * Bitwise logical OR masking across color channels.
   * Forces selected bit planes high, producing stepped chromatic quantization.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.mask] - Bitmask integer applied via bitwise OR
   * @returns {ImageData} Mutated image data
   */
  gleech.ditherBitmask = function ditherBitmask(e,t){for(var n=e.width,i=e.height,a=e.data,s=Math.round(r(t,`mask`,function(){return o(1,125)})),c=0,l=n*i*4;c<l;c+=4)a[c]|=s,a[c+1]|=s,a[c+2]|=s;return e};

  /**
   * Cyclic RGB channel permutation.
   * Rotates color values across channels (R->G, G->B, B->R).
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {string} [options.mode='random'] - Rotation direction ('forward', 'reverse', 'random')
   * @returns {ImageData} Mutated image data
   */
  gleech.colorShift = function colorShift(e,t){for(var n=e.width,i=e.height,a=e.data,o=r(t,`mode`,null,`random`),c=o===`forward`||o!==`reverse`&&s(),l=0,u=n*i*4;l<u;l+=4){var d=a[l],f=a[l+1],p=a[l+2];a[l]=c?f:p,a[l+1]=c?p:d,a[l+2]=c?d:f}return e};

  /**
   * Fast 32-bit integer channel rotation.
   * Permutes packed ARGB byte lanes using bitwise shift and mask operations.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {string} [options.mode='random'] - Rotation direction
   * @returns {ImageData} Mutated image data
   */
  gleech.colorShift2 = function colorShift2(e,t){e.width,e.height;for(var n=new Uint32Array(e.data.buffer),i=r(t,`mode`,null,`random`),a=i===`forward`||i!==`reverse`&&s(),o=0,c=n.length;o<c;o++){var l=n[o]>>24&255,u=n[o]>>16&255,d=n[o]>>8&255,f=n[o]&255;u=(a?d:f)&255,d=(a?f:u)&255,f=(a?u:d)&255,n[o]=(l<<24)+(u<<16)+(d<<8)+f}return e};

  /**
   * Selective green color spectrum boost and complementary channel subtraction.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.amount] - Shift offset (1-128)
   * @returns {ImageData} Mutated image data
   */
  gleech.greenShift = function greenShift(imageData, options) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data;
    var shift = Math.max(1, Math.round(getOpt(options, 'amount', function() {
      return randRange(1, 64);
    })));
    for (var i = 0, len = width * height * 4; i < len; i += 4) {
      var boosted = data[i + 1] + shift;
      data[i]     -= shift;
      data[i + 1] = boosted > 255 ? 255 : boosted;
      data[i + 2] -= shift;
    }
    return imageData;
  };

  /**
   * Selective red color spectrum boost and complementary channel subtraction.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.amount] - Shift offset (1-128)
   * @returns {ImageData} Mutated image data
   */
  gleech.redShift = function redShift(imageData, options) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data;
    var shift = Math.max(1, Math.round(getOpt(options, 'amount', function() {
      return randRange(1, 64);
    })));
    for (var i = 0, len = width * height * 4; i < len; i += 4) {
      var boosted = data[i] + shift;
      data[i]     = boosted > 255 ? 255 : boosted;
      data[i + 1] -= shift;
      data[i + 2] -= shift;
    }
    return imageData;
  };

  /**
   * Selective blue color spectrum boost and complementary channel subtraction.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.amount] - Shift offset (1-128)
   * @returns {ImageData} Mutated image data
   */
  gleech.blueShift = function blueShift(imageData, options) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data;
    var shift = Math.max(1, Math.round(getOpt(options, 'amount', function() {
      return randRange(1, 64);
    })));
    for (var i = 0, len = width * height * 4; i < len; i += 4) {
      var boosted = data[i + 2] + shift;
      data[i]     -= shift;
      data[i + 1] -= shift;
      data[i + 2] = boosted > 255 ? 255 : boosted;
    }
    return imageData;
  };

  /**
   * Cascading iterative color channel rotation passes.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.shift] - Number of colorShift passes
   * @returns {ImageData} Mutated image data
   */
  gleech.superShift = function superShift(imageData, options) {
    var mode = getOpt(options, 'mode', null, coinToss() ? 'forward' : 'reverse');
    var shiftCount = Math.max(1, Math.round(getOpt(options, 'shift', function() {
      return (Math.random() < 0.5) ? 1 : 2;
    })));
    if (shiftCount % 3 === 0) shiftCount = 1;
    var shiftOpts = { mode: mode };
    for (var i = 0; i < shiftCount; i++) {
      imageData = gleech.colorShift(imageData, shiftOpts);
    }
    return imageData;
  };

  /**
   * Diagnostic color palette sampler logging hex color integers.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Unmodified image data
   */
  gleech.getColors = function getColors(e) {
    if (e && e.data && e.data.buffer) {
      var t = new Uint32Array(e.data.buffer);
      if (typeof console !== 'undefined' && console.log) {
        console.log('Sample color:', t[0] !== undefined ? t[0].toString(16) : '0');
      }
    }
    return e;
  };

  /**
   * Clustered mosaic decimation with primary color tinting.
   * Downsamples random rectangular regions and applies selective color masks.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.pixelation] - Block size in pixels
   * @param {number} [options.chance=50] - Probability percentage per block
   * @param {string} [options.color='random'] - Tint channel ('red', 'green', 'blue', 'random')
   * @returns {ImageData} Mutated image data
   */
  gleech.superPixelFunk = function superPixelFunk(e,t){for(var n=new Uint32Array(e.data.buffer),i=e.height,a=e.width,c=Math.max(1,Math.round(r(t,`pixelation`,function(){return o(2,15)}))),l=r(t,`chance`,null,50),f=r(t,`color`,null,`random`),p=0;p<i;p+=c)for(var m=0;m<a;m+=c)if(d(l)){for(var h=s(),g=f===`red`?16711680:f===`green`?65280:f===`blue`?255:u([16711680,65280,255]),_=s()?p*a+m:p*a+(m-c*2),v=0;v<c;v++)for(var y=0;y<c;y++)if(m+y<a){var b=a*(p+v)+(m+y);n[b]=h?n[_]:n[b]|g}}return e};

  /**
   * Stochastic mosaic decimation.
   * Clones seed pixels across NxN square regions to create chunky mosaic artifacts.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.pixelation] - Block size in pixels
   * @param {number} [options.chance=50] - Probability percentage per block
   * @returns {ImageData} Mutated image data
   */
  gleech.pixelFunk = function pixelFunk(e,t){for(var n=new Uint32Array(e.data.buffer),i=e.height,a=e.width,s=Math.max(1,Math.round(r(t,`pixelation`,function(){return o(2,10)}))),c=r(t,`chance`,null,50),l=0;l<i;l+=s)for(var u=0;u<a;u+=s)if(d(c)){for(var f=l*a+u,p=0;p<s;p++)for(var m=0;m<s;m++)if(u+m<a){var h=a*(l+p)+(u+m);n[h]=n[f]}}return e};

  /**
   * Coarse block sampling simulating focal blur degradation.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.radius] - Block radius in pixels
   * @returns {ImageData} Mutated image data
   */
  gleech.focusImage = function focusImage(e,t){for(var n=new Uint32Array(e.data.buffer),i=e.height,a=e.width,s=Math.max(1,Math.round(r(t,`radius`,function(){return o(2,10)}))),c=0;c<i;c+=s)for(var l=0;l<a;l+=s)for(var u=c*a+l,d=0;d<s;d++)for(var f=0;f<s;f++)if(l+f<a){var p=a*(c+d)+(l+f);n[p]=n[u]}return e};

  /**
   * Contiguous byte buffer segment displacement.
   * Copies slices of raw image bytes and writes them to stochastic buffer offsets.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.slices=1] - Number of displaced buffer slices
   * @returns {ImageData} Mutated image data
   */
  gleech.slice = function slice(e,t){for(var n=e.width,a=e.height,o=e.data,s=Math.max(1,Math.round(r(t,`slices`,null,1))),c=0;c<s;c++){var l=i(n*a*4),u=Math.floor(l/1.7),d=o.subarray(u,l);o.set(d,i(n*a*4-d.length))}return e.data.set(o),e};

  /**
   * Fine-grained buffer slicing with stochastic length distributions.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.slices] - Number of slice operations
   * @returns {ImageData} Mutated image data
   */
  gleech.slice2 = function slice2(e,t){for(var n=e.width,o=e.height,s=e.data,c=Math.max(1,Math.round(r(t,`slices`,function(){return a(11)}))),l=0;l<c;l++){var u=Math.random()<.75?i(n*o*4):n*o*4,d=Math.floor(u/1.7),f=s.subarray(d,u);s.set(f,i(n*o*4-f.length))}return e.data.set(s),e};

  /**
   * Large-offset contiguous buffer slicing.
   * Displaces fixed-range memory blocks across wide buffer distances.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.slices] - Number of slice operations
   * @returns {ImageData} Mutated image data
   */
  gleech.slice3 = function slice3(e,t){for(var n=e.width,s=e.height,c=e.data,l=Math.max(1,Math.round(r(t,`slices`,function(){return a(20)}))),u=0;u<l;u++){var d=i(n*s*4),f=d-o(1e3,5100),p=c.subarray(f,d);c.set(p,i(n*s*4-p.length))}return e.data.set(c),e};

  /**
   * Stochastic combination of slicing algorithms (slice, slice2, slice3).
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.iterations] - Number of random slice passes
   * @returns {ImageData} Mutated image data
   */
  gleech.superSlice2 = function superSlice2(e,n){for(var o=[`slice`,`slice2`,`slice3`],s=Math.max(1,Math.round(r(n,`iterations`,function(){return a(o.length)}))),c=0;c<s;c++)e=t[o[i(o.length)]](e);return e};

  /**
   * Cascading triple-slicing pipeline (slice -> slice2 -> slice3).
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.iterations] - Number of cascading iterations
   * @returns {ImageData} Mutated image data
   */
  gleech.superSlice = function superSlice(e,n){for(var i=Math.max(1,Math.round(r(n,`iterations`,function(){return o(1,10)}))),a=0;a<i;a++)e=t.slice(t.slice2(t.slice3(e)));return e};

  /**
   * Self-similar modulo feedback overlay.
   * Compares source bytes against 2x modulo positions, writing the lesser value.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.ghosts=1] - Number of feedback passes
   * @returns {ImageData} Mutated image data
   */
  gleech.fractalGhosts = function fractalGhosts(e,t){for(var n=e.data,i=Math.max(1,Math.round(r(t,`ghosts`,null,1))),a=0;a<i;a++)for(var o=0;o<n.length;o++)parseInt(n[o*2%n.length],10)<parseInt(n[o],10)&&(n[o]=n[o*2%n.length]);return e.data.set(n),e};

  /**
   * Multiplier-modulated fractal feedback overlay.
   * Uses configurable step multipliers to project recursive harmonic reflections.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.ghosts] - Feedback pass count and step multiplier
   * @returns {ImageData} Mutated image data
   */
  gleech.fractalGhosts2 = function fractalGhosts2(e,t){for(var n=e.data,i=Math.max(2,Math.round(r(t,`ghosts`,function(){return o(2,10)}))),a=0;a<n.length;a++){var s=a*i%n.length;parseInt(n[s],10)<parseInt(n[a],10)&&(n[a]=n[s])}return e.data.set(n),e};

  /**
   * Channel-isolated fractal feedback overlay.
   * Confines recursive feedback to specific RGBA byte lanes while maxing non-target lanes.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.ghosts] - Step multiplier
   * @param {number} [options.channel] - Target byte lane (0-3)
   * @returns {ImageData} Mutated image data
   */
  gleech.fractalGhosts3 = function fractalGhosts3(e,t){for(var n=e.data,i=Math.max(1,Math.round(r(t,`ghosts`,function(){return o(1,10)}))),a=Math.round(r(t,`channel`,function(){return o(0,4)})),s=0;s<n.length;s++){if(s%4===a){n[s]=255;continue}var c=s*i%n.length;parseInt(n[c],10)<parseInt(n[s],10)&&(n[s]=n[c])}return e.data.set(n),e};

  /**
   * 2x modulo harmonic feedback on isolated color channels.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.channel] - Target byte lane (0-3)
   * @returns {ImageData} Mutated image data
   */
  gleech.fractalGhosts4 = function fractalGhosts4(e,t){for(var n=e.data,i=Math.round(r(t,`channel`,function(){return o(0,4)})),a=0;a<n.length;a++){if(a%4===i){n[a]=255;continue}parseInt(n[a*2%n.length],10)<parseInt(n[a],10)&&(n[a]=n[a*2%n.length])}return e.data.set(n),e};

  /**
   * Reverse-scan 32-bit integer fractal feedback.
   * Traverses packed 32-bit pixels in reverse, feeding modulo reflections into lower values.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.passes=1] - Number of fractal passes
   * @returns {ImageData} Mutated image data
   */
  gleech.fractal = function fractal(e,t){for(var n=new Uint32Array(e.data.buffer),i=Math.max(1,Math.round(r(t,`passes`,null,1))),a=0;a<i;a++)for(var o=n.length;o;o--)parseInt(n[o*2%n.length],10)<parseInt(n[o],10)&&(n[o]=n[o*2%n.length]);return e};

  /**
   * Forward-scan 32-bit integer fractal feedback with dynamic multiplier.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.passes] - Iteration count and stride multiplier
   * @returns {ImageData} Mutated image data
   */
  gleech.fractal2 = function fractal2(e,t){for(var n=new Uint32Array(e.data.buffer),i=Math.max(2,Math.round(r(t,`passes`,function(){return o(2,8)}))),a=0;a<n.length;a++)parseInt(n[a*i%n.length],10)<parseInt(n[a],10)&&(n[a]=n[a*i%n.length]);return e};

  /**
   * Random short contiguous segment sorting.
   * Sorts 32-bit packed pixel chunks in either ascending or descending order.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.segments=1] - Number of segments to sort
   * @returns {ImageData} Mutated image data
   */
  gleech.shortsort = function shortsort(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var segments = Math.max(1, Math.round(getOpt(options, 'segments', null, 1)));
    var sortMethod = getSortMethodOpt(options, 'uint32');
    var asc = coinToss();
    var scratch = createSortScratch(256);
    for (var i = 0; i < segments; i++) {
      var range = sortedRandomPair(0, pixels.length);
      if (range[1] - range[0] < 8) {
        range[1] = Math.min(pixels.length, range[0] + 32);
      }
      var method = resolveSortMethod(sortMethod, i, 0);
      sortPixelArray(pixels.subarray(range[0], range[1]), method, !asc, scratch);
    }
    return imageData;
  };

  /**
   * Fast segment sorting using default JavaScript string comparison.
   * Sorts short buffer segments using native lexicographical sorting.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.segments=1] - Number of segments to sort
   * @returns {ImageData} Mutated image data
   */
  gleech.shortdumbsort = function shortdumbsort(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var segments = Math.max(1, Math.round(getOpt(options, 'segments', null, 1)));
    var sortMethod = getSortMethodOpt(options, 'dumbsort');
    var maxSpan = 65536;
    var scratch = createSortScratch(256);
    for (var i = 0; i < segments; i++) {
      var range = sortedRandomPair(0, pixels.length);
      if (range[1] - range[0] < 8) {
        range[1] = Math.min(pixels.length, range[0] + 32);
      } else if (range[1] - range[0] > maxSpan) {
        range[1] = range[0] + maxSpan;
      }
      var method = resolveSortMethod(sortMethod, i, 0);
      sortPixelArray(pixels.subarray(range[0], range[1]), method, false, scratch);
    }
    return imageData;
  };

  /**
   * Full-buffer 32-bit pixel sorting.
   * Reorders all pixels in the image by packed integer value or selected sort metric.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {string} [options.direction='auto'] - Sort direction ('left', 'right', 'asc', 'desc', 'auto')
   * @returns {ImageData} Mutated image data
   */
  gleech.sort = function sort(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var dir = getOpt(options, 'direction', null, 'auto');
    var sortMethod = getSortMethodOpt(options, 'uint32');
    var asc = dir === 'left' || dir === 'asc' || (dir !== 'right' && dir !== 'desc' && coinToss());
    sortPixelArray(pixels, resolveSortMethod(sortMethod, 0, 0), !asc);
    return imageData;
  };

  /**
   * Segment sort with random destination buffer displacement.
   * Extracts a sorted pixel segment and writes it to a stochastic destination offset.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.iterations=1] - Sort and displace passes
   * @returns {ImageData} Mutated image data
   */
  gleech.slicesort = function slicesort(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var iterations = Math.max(1, Math.round(getOpt(options, 'iterations', null, 1)));
    var sortMethod = getSortMethodOpt(options, 'uint32');
    var scratch = createSortScratch(256);
    for (var i = 0; i < iterations; i++) {
      var range = sortedRandomPair(0, pixels.length);
      if (range[1] - range[0] < 2) continue;
      var slice = new Uint32Array(pixels.subarray(range[0], range[1]));
      sortPixelArray(slice, resolveSortMethod(sortMethod, i, 0), false, scratch);
      var dest = randFloor(Math.max(1, pixels.length - slice.length));
      pixels.set(slice, dest);
    }
    return imageData;
  };

  /**
   * Row-by-row horizontal pixel sorting.
   * Sorts pixels within individual horizontal scanlines.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.step=1] - Row interval step
   * @returns {ImageData} Mutated image data
   */
  gleech.sortRows = function sortRows(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var width = imageData.width;
    var step = Math.max(1, Math.round(getOpt(options, 'step', null, 1)));
    var sortMethod = getSortMethodOpt(options, 'uint32');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));
    var scratch = createSortScratch(width);
    var rowCounter = 0;
    for (var row = 0; row < pixels.length; row += width * step) {
      var end = Math.min(pixels.length, row + width);
      if (end - row > 1) {
        sortPixelArray(pixels.subarray(row, end), resolveSortMethod(sortMethod, rowCounter++, 0), reverse, scratch);
      }
    }
    return imageData;
  };

  /**
   * Vertical stripe column sorting.
   * Sorts pixels within fixed horizontal window intervals down all scanlines.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.stripes=1] - Number of vertical stripe columns
   * @returns {ImageData} Mutated image data
   */
  gleech.sortStripe = function sortStripe(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var width = imageData.width;
    var stripes = Math.max(1, Math.round(getOpt(options, 'stripes', function() { return randRange(1, 4); }, 1)));
    var sortMethod = getSortMethodOpt(options, 'uint32');
    var scratch = createSortScratch(width);
    for (var s = 0; s < stripes; s++) {
      var minSpan = Math.max(4, Math.floor(width / 8));
      var xStart = Math.floor(Math.random() * Math.max(1, width - minSpan));
      var xEnd = Math.min(width, xStart + minSpan + Math.floor(Math.random() * (width - xStart - minSpan + 1)));
      var asc = Math.random() > 0.5;
      var method = resolveSortMethod(sortMethod, s, 0);
      for (var row = 0, total = pixels.length; row < total; row += width) {
        var segEnd = Math.min(total, row + xEnd);
        var segStart = Math.min(segEnd, row + xStart);
        if (segEnd - segStart > 1) {
          sortPixelArray(pixels.subarray(segStart, segEnd), method, !asc, scratch);
        }
      }
    }
    return imageData;
  };

  /**
   * Lexicographical row sorting with probability threshold.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.chance=100] - Percentage chance to sort each row
   * @returns {ImageData} Mutated image data
   */
  gleech.dumbSortRows = function dumbSortRows(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var width = imageData.width;
    var rowChance = getOpt(options, 'chance', null, 100);
    var sortMethod = getSortMethodOpt(options, 'dumbsort');
    var scratch = createSortScratch(width);
    var rowCounter = 0;
    for (var rIdx = 0; rIdx < pixels.length; rIdx += width) {
      if (chance(rowChance)) {
        var end = Math.min(pixels.length, rIdx + width);
        sortPixelArray(pixels.subarray(rIdx, end), resolveSortMethod(sortMethod, rowCounter++, 0), false, scratch);
      }
    }
    return imageData;
  };

  /**
   * Stochastic row sorting with Fisher-Yates shuffle or per-row sort method.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.chance=100] - Percentage chance to sort each row
   * @returns {ImageData} Mutated image data
   */
  gleech.randomSortRows = function randomSortRows(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength >>> 2);
    var width = imageData.width;
    var rowChance = getOpt(options, 'chance', null, 100);
    var sortMethod = getSortMethodOpt(options, 'random');
    var scratch = createSortScratch(width);
    var rowCounter = 0;
    for (var rIdx = 0; rIdx < pixels.length; rIdx += width) {
      if (chance(rowChance)) {
        var end = Math.min(pixels.length, rIdx + width);
        sortPixelArray(pixels.subarray(rIdx, end), resolveSortMethod(sortMethod, rowCounter++, 0), false, scratch);
      }
    }
    return imageData;
  };

  /**
   * Bitwise color inversion.
   * Inverts packed 32-bit pixel values while preserving the alpha channel.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {string} [options.channel='all'] - Target channel ('all', 'red', 'green', 'blue')
   * @returns {ImageData} Mutated image data
   */
  gleech.invert = function invert(e,t){var n=r(t,`channel`,null,`all`);if(n===`all`){for(var i=new Uint32Array(e.data.buffer),a=0;a<i.length;a++)i[a]=~i[a]|4278190080;e.data.set(i.buffer)}else for(var o=e.data,s=n===`red`?0:n===`green`?1:2,c=0;c<o.length;c+=4)o[c+s]=255-o[c+s];return e};

  /**
   * Chromatic aberration channel displacement.
   * Offsets red, green, and blue color channels horizontally to simulate prism misregistration.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.shift] - Pixel displacement offset
   * @returns {ImageData} Mutated image data
   */
  gleech.rgb_glitch = function rgb_glitch(imageData, options) {
    var data = imageData.data,
      width = imageData.width,
      height = imageData.height;
    var copy = new Uint8ClampedArray(data);
    var shift = Math.max(1, Math.round(getOpt(options, 'shift', function() {
      return Math.floor(Math.random() * (Math.max(4, width - 4))) + 2;
    })));
    var channel = Math.floor(Math.random() * 3);
    var dir = coinToss() ? 1 : -1;

    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var srcX = (x + dir * shift + width * 1000) % width;
        var srcIdx = (y * width + srcX) * 4;
        var dstIdx = (y * width + x) * 4;
        data[dstIdx + channel] = copy[srcIdx + channel];
      }
    }
    return imageData;
  };

  /**
   * Vertical sinusoidal CRT beam deflection.
   * Displaces vertical raster scanlines along a cosine trigonometric curve.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.frequency=1] - Sine wave frequency
   * @returns {ImageData} Mutated image data
   */
  gleech.DrumrollVerticalWave = function DrumrollVerticalWave(imageData, options) {
    var data = imageData.data,
      width = imageData.width,
      height = imageData.height;
    var copy = new Uint8ClampedArray(data);
    var frequency = getOpt(options, 'frequency', function() { return 1; });
    var roll = Math.floor(height * 0.2);
    for (var x = 0; x < width; x++) {
      if (Math.random() > 0.85) {
        roll = Math.floor(Math.cos(x * frequency) * (height * 0.35));
      }
      if (Math.random() > 0.95) {
        roll = 0;
      }
      for (var y = 0; y < height; y++) {
        var dstY = (y + roll) % height;
        if (dstY < 0) dstY += height;
        var srcIdx = (y * width + x) * 4;
        var dstIdx = (dstY * width + x) * 4;
        data[dstIdx]     = copy[srcIdx];
        data[dstIdx + 1] = copy[srcIdx + 1];
        data[dstIdx + 2] = copy[srcIdx + 2];
      }
    }
    return imageData;
  };

  /**
   * Horizontal sinusoidal CRT beam deflection.
   * Displaces horizontal raster scanlines along a cosine trigonometric curve.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.frequency=1] - Sine wave frequency
   * @returns {ImageData} Mutated image data
   */
  gleech.DrumrollHorizontalWave = function DrumrollHorizontalWave(imageData, options) {
    var data = imageData.data,
      width = imageData.width,
      height = imageData.height;
    var copy = new Uint8ClampedArray(data);
    var frequency = getOpt(options, 'frequency', function() { return 1; });
    var roll = Math.floor(width * 0.2);
    for (var y = 0; y < height; y++) {
      if (Math.random() > 0.85) {
        roll = Math.floor(Math.cos(y * frequency) * (width * 0.35));
      }
      if (Math.random() > 0.95) {
        roll = 0;
      }
      for (var x = 0; x < width; x++) {
        var dstX = (x + roll) % width;
        if (dstX < 0) dstX += width;
        var srcIdx = (y * width + x) * 4;
        var dstIdx = (y * width + dstX) * 4;
        data[dstIdx]     = copy[srcIdx];
        data[dstIdx + 1] = copy[srcIdx + 1];
        data[dstIdx + 2] = copy[srcIdx + 2];
      }
    }
    return imageData;
  };

  /**
   * Vertical raster sync desynchronization (V-SYNC tear).
   * Displaces columns vertically with stochastic slip intervals.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.rolls=1] - Roll intensity
   * @returns {ImageData} Mutated image data
   */
  gleech.DrumrollVertical = function DrumrollVertical(e,t){var n=e.data,a=e.width,o=e.height;Math.max(1,Math.round(r(t,`rolls`,null,1)));for(var s=0,c=0;c<a;c++){Math.random()>.95&&(s=i(o)),Math.random()>.95&&(s=0);for(var l=0;l<o;l++){var u=(c+l*a)*4,d=l+s;d>o-1&&(d-=o);for(var f=(c+d*a)*4,p=0;p<4;p++)n[f+p]=n[u+p]}}return e.data.set(n),e};

  /**
   * Horizontal raster sync desynchronization (H-SYNC tear).
   * Displaces scanlines horizontally with stochastic slip intervals.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.rolls=1] - Roll intensity
   * @returns {ImageData} Mutated image data
   */
  gleech.DrumrollHorizontal = function DrumrollHorizontal(imageData, options) {
    var data = imageData.data,
      width = imageData.width,
      height = imageData.height;
    var copy = new Uint8ClampedArray(data);
    var rolls = Math.max(1, Math.round(getOpt(options, 'rolls', null, 1)));
    var rollOffset = randRange(2, height - 2);
    var rollStart = randFloor(Math.max(1, width - 8));
    var rollWidth = randRange(4, Math.max(6, Math.floor(width / 2)));
    for (var x = 0; x < width; x++) {
      var shiftY = (x >= rollStart && x < rollStart + rollWidth) ? rollOffset : 0;
      if (shiftY === 0 && Math.random() < 0.08) {
        shiftY = randFloor(height);
      }
      if (shiftY !== 0) {
        for (var y = 0; y < height; y++) {
          var srcY = (y + shiftY) % height;
          var srcIdx = (srcY * width + x) * 4;
          var dstIdx = (y * width + x) * 4;
          data[dstIdx]     = copy[srcIdx];
          data[dstIdx + 1] = copy[srcIdx + 1];
          data[dstIdx + 2] = copy[srcIdx + 2];
        }
      }
    }
    return imageData;
  };

  /**
   * CRT phosphor aperture grille scanline simulation.
   * Applies bitwise masks across periodic horizontal scanline intervals.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.density] - Scanline spacing interval
   * @returns {ImageData} Mutated image data
   */
  gleech.scanlines = function scanlines(imageData, options) {
    var pixels = new Uint32Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength / 4);
    var width = imageData.width;
    var mode = randRange(0, 3);
    var density = Math.max(1, Math.round(getOpt(options, 'density', function() { return randRange(3, 15); })));
    var maskXor = randChoice([5592405, 4278255360, 15790320, 3355443]);
    var maskOr = randChoice([4283782485, 0xffff00ff00, 4293980400, 4281545523]);
    for (var row = 0, len = pixels.length; row < len; row += width * density) {
      var end = Math.min(len, row + width);
      for (var idx = row; idx < end; idx++) {
        pixels[idx] = mode === 0 ? pixels[idx] ^ maskXor : mode === 1 ? pixels[idx] | maskOr : ~pixels[idx] | 4278190080;
      }
    }
    return imageData;
  };

  /**
   * Internal multi-directional interval pixel sorter.
   * Supports horizontal, vertical, and diagonal passes bounded by brightness thresholds or edge contours.
   */
  function runIntervalSort(imageData, options, defaultMode, defaultDirection) {
    var width = imageData.width;
    var height = imageData.height;
    var data = imageData.data;
    var pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);

    var direction = getOpt(options, 'direction', null, defaultDirection || 'horizontal');
    var mode = getOpt(options, 'mode', null, defaultMode || 'threshold');
    var threshold = Math.max(0, Math.min(255, Math.round(getOpt(options, 'threshold', null, 128))));
    var edgeThreshold = Math.max(1, Math.min(255, Math.round(getOpt(options, 'edgeThreshold', null, 25))));
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));

    var totalPixels = width * height;
    var maxLine = Math.max(width, height) * 2 + 2;
    var lineIndices = new Int32Array(maxLine);
    var sortScratch = createSortScratch(maxLine);
    var spanCounter = 0;

    var luma = computeLumaFloat(data, totalPixels);

    var edges = null;
    if (mode === 'edge') {
      edges = new Uint8Array(totalPixels);
      for (var y = 1; y < height - 1; y++) {
        var rowOffset = y * width;
        var prevRow = (y - 1) * width;
        var nextRow = (y + 1) * width;
        for (var x = 1; x < width - 1; x++) {
          var gx = -luma[prevRow + x - 1] + luma[prevRow + x + 1]
                   - 2 * luma[rowOffset + x - 1] + 2 * luma[rowOffset + x + 1]
                   - luma[nextRow + x - 1] + luma[nextRow + x + 1];
          var gy = -luma[prevRow + x - 1] - 2 * luma[prevRow + x] - luma[prevRow + x + 1]
                   + luma[nextRow + x - 1] + 2 * luma[nextRow + x] + luma[nextRow + x + 1];
          if (Math.hypot(gx, gy) >= edgeThreshold) {
            edges[rowOffset + x] = 1;
          }
        }
      }
    }

    function processLine(count) {
      var spanStart = -1;
      var spanLen = 0;
      if (mode === 'edge') {
        for (var idx = 0; idx < count; idx++) {
          var pIdx = lineIndices[idx];
          if (edges[pIdx]) {
            if (spanLen > 1) {
              sortPixelSpan(pixels, lineIndices.subarray(spanStart, spanStart + spanLen), spanLen, resolveSortMethod(sortMethod, spanCounter++, 0), reverse, sortScratch, luma);
            }
            spanStart = -1;
            spanLen = 0;
          } else {
            if (spanStart === -1) spanStart = idx;
            spanLen++;
          }
        }
        if (spanLen > 1) {
          sortPixelSpan(pixels, lineIndices.subarray(spanStart, spanStart + spanLen), spanLen, resolveSortMethod(sortMethod, spanCounter++, 0), reverse, sortScratch, luma);
        }
      } else {
        for (var k = 0; k < count; k++) {
          var pIdx2 = lineIndices[k];
          if (luma[pIdx2] >= threshold) {
            if (spanStart === -1) spanStart = k;
            spanLen++;
          } else {
            if (spanLen > 1) {
              sortPixelSpan(pixels, lineIndices.subarray(spanStart, spanStart + spanLen), spanLen, resolveSortMethod(sortMethod, spanCounter++, 0), reverse, sortScratch, luma);
            }
            spanStart = -1;
            spanLen = 0;
          }
        }
        if (spanLen > 1) {
          sortPixelSpan(pixels, lineIndices.subarray(spanStart, spanStart + spanLen), spanLen, resolveSortMethod(sortMethod, spanCounter++, 0), reverse, sortScratch, luma);
        }
      }
    }

    if (direction === 'vertical' || direction === 'up' || direction === 'down') {
      for (var col = 0; col < width; col++) {
        for (var row = 0; row < height; row++) lineIndices[row] = row * width + col;
        processLine(height);
      }
    } else if (direction === 'diagonal' || direction === 'diagonal-down') {
      for (var d = -(height - 1); d < width; d++) {
        var dx = d >= 0 ? d : 0;
        var dy = d >= 0 ? 0 : -d;
        var dCount = 0;
        while (dx < width && dy < height) {
          lineIndices[dCount++] = dy * width + dx;
          dx++;
          dy++;
        }
        if (dCount > 1) processLine(dCount);
      }
    } else if (direction === 'diagonal-alt' || direction === 'diagonal-up') {
      for (var s = 0; s < width + height - 1; s++) {
        var sx = s < width ? s : width - 1;
        var sy = s < width ? 0 : s - (width - 1);
        var sCount = 0;
        while (sx >= 0 && sy < height) {
          lineIndices[sCount++] = sy * width + sx;
          sx--;
          sy++;
        }
        if (sCount > 1) processLine(sCount);
      }
    } else {
      for (var hRow = 0; hRow < height; hRow++) {
        var base = hRow * width;
        for (var hCol = 0; hCol < width; hCol++) lineIndices[hCol] = base + hCol;
        processLine(width);
      }
    }

    return imageData;
  }

  /**
   * Kim Asendorf threshold-bounded interval pixel sorting across horizontal, vertical, or diagonal axes.
   * Scans lines for contiguous brightness runs between threshold bounds and sorts pixels within each run.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {string} [options.direction='horizontal'] - Sort direction ('horizontal', 'vertical', 'diagonal', 'diagonal-alt')
   * @param {string} [options.mode='threshold'] - Boundary mode ('threshold' or 'edge')
   * @param {number} [options.threshold=128] - Luminance cutoff threshold (0-255)
   * @param {number} [options.edgeThreshold=25] - Edge sensitivity threshold if in edge mode (1-255)
   * @param {string} [options.sortMethod='luma'] - Sort method ('perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random')
   * @param {boolean} [options.reverse=false] - Invert sort ordering
   * @returns {ImageData} Mutated image data
   */
  gleech.pixelSort = function pixelSort(imageData, options) {
    return runIntervalSort(imageData, options, 'threshold', 'horizontal');
  };

  /**
   * Edge-guided contour-bounded pixel sorting.
   * Detects image edges using a Sobel gradient filter and sorts pixel spans bounded by contours,
   * without rendering or overlaying the detected edges onto the photo.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {string} [options.direction='vertical'] - Sort direction ('vertical', 'horizontal', 'diagonal', 'diagonal-alt')
   * @param {number} [options.edgeThreshold=25] - Edge sensitivity threshold (lower = more edges)
   * @param {string} [options.sortMethod='luma'] - Sort method ('perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random')
   * @param {boolean} [options.reverse=false] - Invert sort ordering
   * @returns {ImageData} Mutated image data
   */
  gleech.edgePixelSort = function edgePixelSort(imageData, options) {
    return runIntervalSort(imageData, options, 'edge', 'vertical');
  };

  /**
   * Computes Rec.601 luminance and Sobel gradient magnitude arrays for edge-guided sorting.
   */
  function computeLumaAndEdgeMag(data, width, height) {
    var totalPixels = width * height;
    var luma = computeLumaFloat(data, totalPixels);
    var edgeMag = new Float32Array(totalPixels);

    for (var y = 0; y < height; y++) {
      var ym1 = y > 0 ? y - 1 : 0;
      var yp1 = y < height - 1 ? y + 1 : height - 1;
      var prevRow = ym1 * width;
      var curRow = y * width;
      var nextRow = yp1 * width;

      for (var x = 0; x < width; x++) {
        var xm1 = x > 0 ? x - 1 : 0;
        var xp1 = x < width - 1 ? x + 1 : width - 1;

        var gx = -luma[prevRow + xm1] + luma[prevRow + xp1]
                 - 2 * luma[curRow + xm1] + 2 * luma[curRow + xp1]
                 - luma[nextRow + xm1] + luma[nextRow + xp1];
        var gy = -luma[prevRow + xm1] - 2 * luma[prevRow + x] - luma[prevRow + xp1]
                 + luma[nextRow + xm1] + 2 * luma[nextRow + x] + luma[nextRow + xp1];

        edgeMag[curRow + x] = Math.hypot(gx, gy);
      }
    }

    return { luma: luma, edgeMag: edgeMag };
  }

  /**
   * Edge-triggered one-sided horizontal pixel sort simulating directional motion blur.
   * Detects Sobel edges and sorts pixels on only one side of each edge from left to right
   * (or right to left), leaving the opposite side of the edge crisp.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.edgeThreshold=40] - Sobel gradient threshold to trigger streaks (5-150)
   * @param {number} [options.streakLength=48] - Maximum streak trail length in pixels
   * @param {string} [options.side='right'] - Which side of the edge to sort ('right' or 'left')
   * @param {string} [options.sortMethod='luma'] - Sort key / method
   * @param {boolean} [options.reverse=false] - Invert luminance trail direction
   * @returns {ImageData} Mutated image data
   */
  gleech.edgeMotionSort = function edgeMotionSort(imageData, options) {
    var width = imageData.width;
    var height = imageData.height;
    var data = imageData.data;
    var pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);

    var edgeThreshold = Math.max(5, Math.min(255, Math.round(getOpt(options, 'edgeThreshold', null, 40))));
    var streakLength = Math.max(4, Math.min(width, Math.round(getOpt(options, 'streakLength', null, 48))));
    var side = getOpt(options, 'side', null, 'right');
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));

    var analysis = computeLumaAndEdgeMag(data, width, height);
    var luma = analysis.luma;
    var edgeMag = analysis.edgeMag;

    var maxSpan = Math.min(width, streakLength) + 2;
    var indices = new Int32Array(maxSpan);
    var sortScratch = createSortScratch(maxSpan);
    var spanCounter = 0;

    for (var y = 0; y < height; y++) {
      var row = y * width;

      if (side === 'left') {
        for (var xL = width - 1; xL >= 0; xL--) {
          if (edgeMag[row + xL] < edgeThreshold) continue;

          var ridgeStepsL = 0;
          while (xL > 0 && ridgeStepsL < 2 && edgeMag[row + xL - 1] > edgeMag[row + xL]) {
            xL--;
            ridgeStepsL++;
          }

          var limitL = Math.max(0, xL - streakLength + 1);
          var countL = 0;
          indices[countL++] = row + xL;
          for (var kxL = xL - 1; kxL >= limitL; kxL--) {
            if (xL - kxL > 2 && edgeMag[row + kxL] >= edgeThreshold * 1.25) break;
            indices[countL++] = row + kxL;
          }

          if (countL > 1) {
            var spanMethodL = resolveSortMethod(sortMethod, spanCounter++, 0);
            var descL = isAnchorBrighterThanSpan(pixels, indices, countL, spanMethodL, reverse, luma);
            sortPixelSpan(pixels, indices, countL, spanMethodL, descL, sortScratch, luma);
          }

          xL = Math.max(0, xL - countL + 1);
        }
      } else {
        for (var x = 0; x < width; x++) {
          if (edgeMag[row + x] < edgeThreshold) continue;

          var ridgeSteps = 0;
          while (x + 1 < width && ridgeSteps < 2 && edgeMag[row + x + 1] > edgeMag[row + x]) {
            x++;
            ridgeSteps++;
          }

          var limit = Math.min(width, x + streakLength);
          var count = 0;
          indices[count++] = row + x;
          for (var kx = x + 1; kx < limit; kx++) {
            if (kx - x > 2 && edgeMag[row + kx] >= edgeThreshold * 1.25) break;
            indices[count++] = row + kx;
          }

          if (count > 1) {
            var spanMethod = resolveSortMethod(sortMethod, spanCounter++, 0);
            var desc = isAnchorBrighterThanSpan(pixels, indices, count, spanMethod, reverse, luma);
            sortPixelSpan(pixels, indices, count, spanMethod, desc, sortScratch, luma);
          }

          x += count - 1;
        }
      }
    }

    return imageData;
  };

  /**
   * Vertical melting pixel sort from detected edges downward (top to bottom).
   * Scans each column top-to-bottom; when an edge is encountered, pixels below it
   * melt into organic variable-length drips while everything above the edge remains sharp.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.edgeThreshold=40] - Sobel gradient threshold to trigger drips (5-150)
   * @param {number} [options.meltLength=64] - Maximum drip melt distance in pixels
   * @param {number} [options.viscosity=50] - Drip length variation across columns (0-100)
   * @param {string} [options.sortMethod='luma'] - Sort key / method
   * @param {boolean} [options.reverse=false] - Invert drip luminance sort order
   * @returns {ImageData} Mutated image data
   */
  gleech.meltSort = function meltSort(imageData, options) {
    var width = imageData.width;
    var height = imageData.height;
    var data = imageData.data;
    var pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);

    var edgeThreshold = Math.max(5, Math.min(255, Math.round(getOpt(options, 'edgeThreshold', null, 40))));
    var meltLength = Math.max(4, Math.min(height * 2, Math.round(getOpt(options, 'meltLength', null, 64))));
    var viscosity = Math.max(0, Math.min(100, Number(getOpt(options, 'viscosity', null, 50)))) / 100;
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));

    var analysis = computeLumaAndEdgeMag(data, width, height);
    var luma = analysis.luma;
    var edgeMag = analysis.edgeMag;

    var maxSpan = height + 2;
    var indices = new Int32Array(maxSpan);
    var sortScratch = createSortScratch(maxSpan);
    var spanCounter = 0;

    for (var x = 0; x < width; x++) {
      var dripWave = 0.65
        + 0.30 * Math.sin(x * 0.085 + 0.7)
        + 0.20 * Math.cos(x * 0.21 - 1.1)
        + 0.12 * Math.sin(x * 0.47 + 2.3);
      var colFactor = Math.max(0.25, Math.min(1.6, (1 - viscosity) + viscosity * dripWave));

      for (var y = 0; y < height; y++) {
        var edgeIdx = y * width + x;
        if (edgeMag[edgeIdx] < edgeThreshold) continue;

        var crestSteps = 0;
        while (y + 1 < height && crestSteps < 2 && edgeMag[(y + 1) * width + x] > edgeMag[y * width + x]) {
          y++;
          crestSteps++;
        }

        var crestIdx = y * width + x;
        var strengthBoost = Math.min(1.4, 0.75 + edgeMag[crestIdx] / 255);
        var dripLen = Math.max(3, Math.round(meltLength * colFactor * strengthBoost));
        var limitY = Math.min(height, y + dripLen);

        var count = 0;
        indices[count++] = crestIdx;
        for (var ky = y + 1; ky < limitY; ky++) {
          var pIdx = ky * width + x;
          if (ky - y > 3 && edgeMag[pIdx] >= edgeThreshold * 1.4) break;
          indices[count++] = pIdx;
        }

        if (count > 1) {
          var spanMethod = resolveSortMethod(sortMethod, spanCounter++, 0);
          var desc = isAnchorBrighterThanSpan(pixels, indices, count, spanMethod, reverse, luma);
          sortPixelSpan(pixels, indices, count, spanMethod, desc, sortScratch, luma);
        }

        y += count - 1;
      }
    }

    return imageData;
  };

  /**
   * Extreme one-sided horizontal edge motion-blur pixel sort.
   * Uses high edge sensitivity and resolution-relative streak spans that blast
   * through intermediate textures from left to right while keeping the left side
   * of each triggering edge sharp.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.edgeThreshold=22] - Sobel gradient threshold (5-150)
   * @param {number} [options.streakPercent=55] - Streak span as % of image width (10-100)
   * @param {string} [options.side='right'] - Which side of the edge to sort ('right' or 'left')
   * @param {string} [options.sortMethod='luma'] - Sort key ('perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random')
   * @param {boolean} [options.reverse=false] - Invert trail luminance order
   * @returns {ImageData} Mutated image data
   */
  gleech.extremeEdgeMotionSort = function extremeEdgeMotionSort(imageData, options) {
    var width = imageData.width;
    var height = imageData.height;
    var data = imageData.data;
    var pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);

    var edgeThreshold = Math.max(5, Math.min(255, Math.round(getOpt(options, 'edgeThreshold', null, 22))));
    var streakPercent = Math.max(5, Math.min(100, Number(getOpt(options, 'streakPercent', null, 55))));
    var streakLength = Math.max(4, Math.round((width * streakPercent) / 100));
    var side = getOpt(options, 'side', null, 'right');
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));

    var analysis = computeLumaAndEdgeMag(data, width, height);
    var luma = analysis.luma;
    var edgeMag = analysis.edgeMag;

    var maxSpan = width + 2;
    var indices = new Int32Array(maxSpan);
    var sortScratch = createSortScratch(maxSpan);
    var spanCounter = 0;

    for (var y = 0; y < height; y++) {
      var row = y * width;

      if (side === 'left') {
        for (var xL = width - 1; xL >= 0; xL--) {
          if (edgeMag[row + xL] < edgeThreshold) continue;

          var strengthBoostL = Math.min(1.5, 0.8 + edgeMag[row + xL] / 220);
          var spanLenL = Math.min(width, Math.max(4, Math.round(streakLength * strengthBoostL)));
          var limitL = Math.max(0, xL - spanLenL + 1);
          var countL = 0;

          indices[countL++] = row + xL;
          for (var kxL = xL - 1; kxL >= limitL; kxL--) {
            indices[countL++] = row + kxL;
          }

          if (countL > 1) {
            var spanMethodL = resolveSortMethod(sortMethod, spanCounter++, 0);
            var descL = isAnchorBrighterThanSpan(pixels, indices, countL, spanMethodL, reverse, luma);
            sortPixelSpan(pixels, indices, countL, spanMethodL, descL, sortScratch, luma);
          }

          xL = Math.max(0, xL - countL + 1);
        }
      } else {
        for (var x = 0; x < width; x++) {
          if (edgeMag[row + x] < edgeThreshold) continue;

          var strengthBoost = Math.min(1.5, 0.8 + edgeMag[row + x] / 220);
          var spanLen = Math.min(width, Math.max(4, Math.round(streakLength * strengthBoost)));
          var limit = Math.min(width, x + spanLen);
          var count = 0;

          indices[count++] = row + x;
          for (var kx = x + 1; kx < limit; kx++) {
            indices[count++] = row + kx;
          }

          if (count > 1) {
            var spanMethod = resolveSortMethod(sortMethod, spanCounter++, 0);
            var desc = isAnchorBrighterThanSpan(pixels, indices, count, spanMethod, reverse, luma);
            sortPixelSpan(pixels, indices, count, spanMethod, desc, sortScratch, luma);
          }

          x += count - 1;
        }
      }
    }

    return imageData;
  };

  /**
   * Extreme vertical melting pixel sort from detected edges downward (top to bottom).
   * Pushes resolution-relative stalactite drips deep through lower contours and groups
   * adjacent columns into viscous painterly ribbons.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.edgeThreshold=22] - Sobel gradient threshold (5-150)
   * @param {number} [options.meltPercent=65] - Drip reach as % of image height (10-100)
   * @param {number} [options.viscosity=85] - Organic drip contour variation (0-100)
   * @param {number} [options.dripWidth=2] - Coherent ribbon width in pixels (1-6)
   * @param {string} [options.sortMethod='luma'] - Sort key ('perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random')
   * @param {boolean} [options.reverse=false] - Invert drip luminance order
   * @returns {ImageData} Mutated image data
   */
  gleech.extremeMeltSort = function extremeMeltSort(imageData, options) {
    var width = imageData.width;
    var height = imageData.height;
    var data = imageData.data;
    var pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);

    var edgeThreshold = Math.max(5, Math.min(255, Math.round(getOpt(options, 'edgeThreshold', null, 22))));
    var meltPercent = Math.max(5, Math.min(100, Number(getOpt(options, 'meltPercent', null, 65))));
    var baseMelt = Math.max(4, Math.round((height * meltPercent) / 100));
    var viscosity = Math.max(0, Math.min(100, Number(getOpt(options, 'viscosity', null, 85)))) / 100;
    var dripWidth = Math.max(1, Math.min(8, Math.round(getOpt(options, 'dripWidth', null, 2))));
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));

    var analysis = computeLumaAndEdgeMag(data, width, height);
    var luma = analysis.luma;
    var edgeMag = analysis.edgeMag;

    var maxSpan = height + 2;
    var indices = new Int32Array(maxSpan);
    var sortScratch = createSortScratch(maxSpan);
    var spanCounter = 0;

    for (var x = 0; x < width; x++) {
      var rx = Math.floor(x / dripWidth) * dripWidth;
      var dripWave = 0.65
        + 0.35 * Math.sin(rx * 0.065 + 0.4)
        + 0.25 * Math.cos(rx * 0.17 - 0.9)
        + 0.15 * Math.sin(rx * 0.41 + 1.8);
      var colFactor = Math.max(0.25, Math.min(1.75, (1 - viscosity) + viscosity * dripWave));

      for (var y = 0; y < height; y++) {
        var edgeIdx = y * width + x;
        if (edgeMag[edgeIdx] < edgeThreshold) continue;

        var strengthBoost = Math.min(1.5, 0.8 + edgeMag[edgeIdx] / 220);
        var dripLen = Math.max(4, Math.round(baseMelt * colFactor * strengthBoost));
        var limitY = Math.min(height, y + dripLen);

        var count = 0;
        indices[count++] = edgeIdx;
        for (var ky = y + 1; ky < limitY; ky++) {
          indices[count++] = ky * width + x;
        }

        if (count > 1) {
          var spanMethod = resolveSortMethod(sortMethod, spanCounter++, 0);
          var desc = isAnchorBrighterThanSpan(pixels, indices, count, spanMethod, reverse, luma);
          sortPixelSpan(pixels, indices, count, spanMethod, desc, sortScratch, luma);
        }

        y += count - 1;
      }
    }

    return imageData;
  };

  /**
   * Compound two-axis extreme edge cascade sort.
   * Melts edges vertically top-to-bottom and then shears the melted ridges
   * horizontally left-to-right into sweeping kinetic shards.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number} [options.edgeThreshold=25] - Sobel gradient sensitivity (5-150)
   * @param {number} [options.intensity=50] - Combined vertical melt & horizontal streak reach (10-100%)
   * @param {string} [options.sortMethod='luma'] - Sort key ('perCell', 'luma', 'hue', 'saturation', 'red', 'green', 'blue', 'uint32', 'dumbsort', 'random')
   * @param {boolean} [options.reverse=false] - Invert cascade luminance order
   * @returns {ImageData} Mutated image data
   */
  gleech.edgeCascadeSort = function edgeCascadeSort(imageData, options) {
    var edgeThreshold = Math.max(5, Math.min(255, Math.round(getOpt(options, 'edgeThreshold', null, 25))));
    var intensity = Math.max(10, Math.min(100, Number(getOpt(options, 'intensity', null, 50))));
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = Boolean(getOpt(options, 'reverse', null, false));

    gleech.extremeMeltSort(imageData, {
      edgeThreshold: edgeThreshold,
      meltPercent: intensity,
      viscosity: 80,
      dripWidth: 2,
      sortMethod: sortMethod,
      reverse: reverse
    });

    gleech.extremeEdgeMotionSort(imageData, {
      edgeThreshold: edgeThreshold,
      streakPercent: intensity,
      side: 'right',
      sortMethod: sortMethod,
      reverse: reverse
    });

    return imageData;
  };

  /**
   * 2D coordinate loop boilerplate template for custom spatial algorithms.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Image data
   */
  gleech.XYtemplate = function XYtemplate(e){for(var t=new Uint32Array(e.data.buffer),n=e.width,r=e.height,i=0;i<r;++i)for(var a=0;a<n;++a);return e.data.set(t.buffer),e};

  /**
   * Row-by-row iteration boilerplate template for scanline algorithms.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Image data
   */
  gleech.RowTemplate = function RowTemplate(e){var t=new Uint32Array(e.data.buffer),n=e.width;e.height;for(var r=0,i=t.length;r<i;r+=n){var a=Array.apply([],t.subarray(r,r+n));t.set(a,r)}return e.data.set(t.buffer),e};

  /**
   * Preset 1: Clustered funk, channel shifts, and Floyd-Steinberg dithering.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.preset1 = function preset1(e){var n=[`ditherRandom3`,`shortdumbsort`,`slice`,`invert`,`shortsort`,`shortsort`,`ditherRandom3`,`DrumrollVerticalWave`,`ditherBayer3`,`dumbSortRows`,`slicesort`,`DrumrollVertical`];for(var r in n)t[n[r]](e);return e};

  /**
   * Preset 2: Slicing, RGB displacement, and CRT sine wave tearing.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.preset2 = function preset2(e){var n=[`shortsort`,`slice2`,`fractalGhosts4`,`sort`,`fractalGhosts2`,`colorShift`];for(var r in n)t[n[r]](e);return e};

  /**
   * Preset 3: Random dithering, radial blur, and scanlines.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.preset3 = function preset3(e){var n=[`ditherRandom3`,`focusImage`,`scanlines`];for(var r in n)t[n[r]](e);return e};

  /**
   * Preset 4: Atkinson dithering, focus blur, and noise dither.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.preset4 = function preset4(e){var n=[`ditherAtkinsons`,`focusImage`,`ditherRandom3`,`focusImage`];for(var r in n)t[n[r]](e);return e};

  /**
   * Kitchen sink composite glitch pipeline.
   * Stochastically selects and executes 2 to 5 distinct glitch algorithms
   * from anywhere except presets, mutilating the original image without overriding it.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number|'auto'} [options.iterations] - Number of glitch algorithms to apply (2–5)
   * @returns {ImageData} Mutated image data
   */
  gleech.theWorks = function theWorks(imageData, options) {
    var presetNames = (gleech.categories && gleech.categories.presets)
      ? gleech.categories.presets
      : ['theWorks', 'randomGlitch', 'glitch', 'preset1', 'preset2', 'preset3', 'preset4'];

    var candidates = gleech.all.filter(function(name) {
      return !presetNames.includes(name) &&
        name !== 'sort' &&
        name !== 'XYtemplate' &&
        name !== 'RowTemplate' &&
        typeof gleech[name] === 'function';
    });

    var requested = getOpt(options, 'iterations', null, null);
    if (requested === null || requested === 'auto' || isNaN(requested)) {
      requested = getOpt(options, 'count', null, null);
    }
    var count = (typeof requested === 'number' && !isNaN(requested))
      ? Math.max(2, Math.min(5, Math.round(requested)))
      : (Math.floor(Math.random() * 4) + 2); // 2, 3, 4, or 5

    // Fisher-Yates shuffle candidate pool to pick distinct glitches
    var pool = candidates.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    var selected = pool.slice(0, count);
    for (var k = 0; k < selected.length; k++) {
      var fn = gleech[selected[k]];
      if (typeof fn === 'function') {
        imageData = fn(imageData);
      }
    }

    gleech.theWorks.lastSelected = selected;
    return imageData;
  };

  /**
   * Stochastic algorithm sequence applicator.
   * Selects 2 to 4 random glitch algorithms from non-presets and executes them in sequence.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Configuration options
   * @param {number|'auto'} [options.amount] - Number of glitches to apply (2–4)
   * @returns {ImageData} Mutated image data
   */
  gleech.randomGlitch = function randomGlitch(imageData, options) {
    var presetNames = (gleech.categories && gleech.categories.presets)
      ? gleech.categories.presets
      : ['theWorks', 'randomGlitch', 'glitch', 'preset1', 'preset2', 'preset3', 'preset4'];

    var candidates = gleech.all.filter(function(name) {
      return !presetNames.includes(name) &&
        name !== 'sort' &&
        name !== 'XYtemplate' &&
        name !== 'RowTemplate' &&
        typeof gleech[name] === 'function';
    });

    var requested = getOpt(options, 'amount', null, null);
    var count = (typeof requested === 'number' && !isNaN(requested))
      ? Math.max(2, Math.min(4, Math.round(requested)))
      : (Math.floor(Math.random() * 3) + 2); // 2, 3, or 4

    var pool = candidates.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    var selected = pool.slice(0, count);
    for (var k = 0; k < selected.length; k++) {
      var fn = gleech[selected[k]];
      if (typeof fn === 'function') {
        imageData = fn(imageData);
      }
    }

    gleech.randomGlitch.lastSelected = selected;
    return imageData;
  };

  /****************************************************************************
   * COMPRESSION & BROADCAST FORENSIC ARTIFACTS
   ****************************************************************************/

  /**
   * JPEG 8x8 MCU block rotation and DC coefficient drift.
   * Simulates discrete cosine transform macroblock corruption.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Options
   * @returns {ImageData} Mutated image data
   */
  gleech.jpegBlockRot = function jpegBlockRot(imageData, options) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      blockSize = Math.max(4, Math.round(getOpt(options, 'blockSize', null, 8))),
      chromaShift = getOpt(options, 'chromaShift', null, true);
    for (var by = 0; by < height; by += blockSize) {
      for (var bx = 0; bx < width; bx += blockSize) {
        if (Math.random() < 0.65) {
          var sumR = 0, sumG = 0, sumB = 0, count = 0;
          for (var py = 0; py < blockSize && by + py < height; py++) {
            for (var px = 0; px < blockSize && bx + px < width; px++) {
              var idx = ((by + py) * width + (bx + px)) * 4;
              sumR += data[idx];
              sumG += data[idx + 1];
              sumB += data[idx + 2];
              count++;
            }
          }
          if (count === 0) continue;
          var dcR = sumR / count,
            dcG = sumG / count,
            dcB = sumB / count;

          var rotDrift = Math.random() < 0.4 ? (randFloor(90) - 45) : 0;
          var qStep = Math.random() < 0.5 ? 48 : 32;

          for (var py = 0; py < blockSize && by + py < height; py++) {
            for (var px = 0; px < blockSize && bx + px < width; px++) {
              var idx = ((by + py) * width + (bx + px)) * 4;
              var isBorder = (px === blockSize - 1 || py === blockSize - 1);
              if (isBorder && Math.random() < 0.5) {
                data[idx]     = Math.min(255, Math.max(0, data[idx] + 40));
                data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] - 30));
                data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] + 40));
              } else {
                var r = dcR + rotDrift + Math.round((data[idx] - dcR) / qStep) * qStep;
                var g = dcG + rotDrift + Math.round((data[idx + 1] - dcG) / qStep) * qStep;
                var b = dcB + rotDrift + Math.round((data[idx + 2] - dcB) / qStep) * qStep;
                data[idx]     = Math.min(255, Math.max(0, r));
                data[idx + 1] = Math.min(255, Math.max(0, g));
                data[idx + 2] = Math.min(255, Math.max(0, b));
              }
            }
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Gibbs phenomenon edge ringing (mosquito noise).
   * Injects high-frequency ripples near high-contrast step edges.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Options
   * @returns {ImageData} Mutated image data
   */
  gleech.mosquitoRings = function mosquitoRings(imageData, options) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      ringRadius = Math.max(1, Math.round(getOpt(options, 'radius', null, 5))),
      intensityVal = getOpt(options, 'intensity', null, 45);
    for (var y = 2; y < height - 2; y += 2) {
      for (var x = 2; x < width - 2; x += 2) {
        var idx = (y * width + x) * 4;
        var lumC = copy[idx] * 0.299 + copy[idx + 1] * 0.587 + copy[idx + 2] * 0.114;
        var lumR = copy[idx + 4] * 0.299 + copy[idx + 5] * 0.587 + copy[idx + 6] * 0.114;
        var lumD = copy[idx + width * 4] * 0.299 + copy[idx + width * 4 + 1] * 0.587 + copy[idx + width * 4 + 2] * 0.114;
        var grad = Math.abs(lumR - lumC) + Math.abs(lumD - lumC);

        if (grad > 40) {
          for (var r = 1; r <= ringRadius; r++) {
            var wave = Math.cos(r * 1.7) * Math.exp(-r * 0.35) * intensityVal;
            if (x + r < width) {
              var tidx = (y * width + (x + r)) * 4;
              data[tidx]     = Math.min(255, Math.max(0, data[tidx] + wave));
              data[tidx + 1] = Math.min(255, Math.max(0, data[tidx + 1] + wave * 0.8));
              data[tidx + 2] = Math.min(255, Math.max(0, data[tidx + 2] - wave));
            }
            if (y + r < height) {
              var tidx2 = ((y + r) * width + x) * 4;
              data[tidx2]     = Math.min(255, Math.max(0, data[tidx2] - wave * 0.7));
              data[tidx2 + 1] = Math.min(255, Math.max(0, data[tidx2 + 1] + wave));
              data[tidx2 + 2] = Math.min(255, Math.max(0, data[tidx2 + 2] + wave * 0.9));
            }
          }
        }
      }
    }
    return imageData;
  };

  /**
   * YCbCr 4:2:0 chroma subsampling and phase bleed.
   * Halves horizontal and vertical chrominance resolution while retaining luminance.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @param {Object} [options] - Options
   * @returns {ImageData} Mutated image data
   */
  gleech.chromaBleed420 = function chromaBleed420(imageData, options) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      total = width * height,
      Y = new Float32Array(total),
      Cb = new Float32Array(total),
      Cr = new Float32Array(total);

    // Step 1: Forward RGB -> YCbCr transform
    for (var i = 0, p = 0; i < total; i++, p += 4) {
      var r = data[p], g = data[p + 1], b = data[p + 2];
      Y[i]  =  0.299    * r + 0.587    * g + 0.114    * b;
      Cb[i] = -0.168736 * r - 0.331264 * g + 0.5      * b + 128;
      Cr[i] =  0.5      * r - 0.418688 * g - 0.081312 * b + 128;
    }

    var smearOffset = Math.round(getOpt(options, 'bleed', function() { return randRange(8, 26); }));
    var mbSize = 16;

    // Step 2: Quantize and smear chroma across 16x16 macroblocks
    for (var my = 0; my < height; my += mbSize) {
      for (var mx = 0; mx < width; mx += mbSize) {
        var anchorIdx = my * width + mx;
        var avgCb = Math.round(Cb[anchorIdx] / 24) * 24;
        var avgCr = Math.round(Cr[anchorIdx] / 24) * 24;

        for (var dy = 0; dy < mbSize && my + dy < height; dy++) {
          for (var dx = 0; dx < mbSize && mx + dx < width; dx++) {
            var targetX = mx + dx + smearOffset;
            if (targetX < width) {
              var tidx = (my + dy) * width + targetX;
              Cb[tidx] = avgCb;
              Cr[tidx] = avgCr;
            }
          }
        }
      }
    }

    // Step 3: Inverse YCbCr -> RGB transform
    for (var i = 0, p = 0; i < total; i++, p += 4) {
      var yVal = Y[i];
      var cbVal = Cb[i] - 128;
      var crVal = Cr[i] - 128;
      data[p]     = Math.min(255, Math.max(0, yVal + 1.402    * crVal));
      data[p + 1] = Math.min(255, Math.max(0, yVal - 0.344136 * cbVal - 0.714136 * crVal));
      data[p + 2] = Math.min(255, Math.max(0, yVal + 1.772    * cbVal));
    }
    return imageData;
  };

  /**
   * Huffman entropy bitstream desynchronization.
   * Simulates bit slips causing horizontal shearing and color displacement.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.huffmanSlip = function huffmanSlip(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      mcuHeight = 8;

    for (var bandY = 0; bandY < height; bandY += mcuHeight) {
      if (Math.random() < 0.45) {
        var slipX = randFloor(Math.floor(width * 0.65));
        var channelCycle = randChoice([1, 2]);
        var slope = (Math.random() * 0.6) + 0.2;

        for (var y = bandY; y < bandY + mcuHeight && y < height; y++) {
          for (var x = slipX; x < width; x++) {
            var offset = Math.floor((x - slipX) * slope);
            var srcX = (x + offset) % width;
            var srcIdx = (y * width + srcX) * 4;
            var dstIdx = (y * width + x) * 4;

            if (channelCycle === 1) {
              data[dstIdx]     = copy[srcIdx + 1];
              data[dstIdx + 1] = copy[srcIdx + 2];
              data[dstIdx + 2] = copy[srcIdx];
            } else {
              data[dstIdx]     = copy[srcIdx + 2];
              data[dstIdx + 1] = copy[srcIdx];
              data[dstIdx + 2] = copy[srcIdx + 1];
            }
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Anti-JPEG Nyquist limit checkerboard poison.
   * Injects alternating 1-pixel high-frequency noise that disrupts DCT compression.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.nyquistPoison = function nyquistPoison(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      amp = randRange(20, 42);

    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var idx = (y * width + x) * 4;
        var sign = ((x + y) % 2 === 0) ? 1 : -1;
        var r = data[idx]     + sign * amp;
        var g = data[idx + 1] - sign * amp;
        var b = data[idx + 2] + sign * amp;
        data[idx]     = Math.min(255, Math.max(0, r));
        data[idx + 1] = Math.min(255, Math.max(0, g));
        data[idx + 2] = Math.min(255, Math.max(0, b));
      }
    }
    return imageData;
  };

  /**
   * JPEG restart marker (RST) dropout simulation.
   * Drops synchronization markers causing scanline collapse.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.restartMarkerDrop = function restartMarkerDrop(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      bandH = randRange(12, 24);

    var targetBand = randFloor(Math.max(1, Math.floor(height / bandH)));
    var bandIdx = 0;
    for (var y = 0; y < height; y += bandH, bandIdx++) {
      if (bandIdx === targetBand || Math.random() < 0.5) {
        var shiftMag = randRange(4, Math.max(5, Math.floor(width / 4)));
        var shift = shiftMag * (coinToss() ? 1 : -1);
        var tint = randChoice(['green', 'magenta', 'dcShift', 'invert']);
        var actualH = Math.min(bandH, height - y);

        for (var dy = 0; dy < actualH; dy++) {
          for (var x = 0; x < width; x++) {
            var srcX = (x - shift + width) % width;
            var srcIdx = ((y + dy) * width + srcX) * 4;
            var dstIdx = ((y + dy) * width + x) * 4;

            var r = copy[srcIdx];
            var g = copy[srcIdx + 1];
            var b = copy[srcIdx + 2];

            if (tint === 'green') {
              r = Math.floor(r * 0.2);
              g = Math.min(255, g + 80);
              b = Math.floor(b * 0.3);
            } else if (tint === 'magenta') {
              r = Math.min(255, r + 80);
              g = Math.floor(g * 0.2);
              b = Math.min(255, b + 90);
            } else if (tint === 'dcShift') {
              r = (r + 70) % 256;
              g = (g + 70) % 256;
              b = (b + 70) % 256;
            } else if (tint === 'invert') {
              r = 255 - r;
              g = 255 - g;
              b = 255 - b;
            }

            data[dstIdx]     = r;
            data[dstIdx + 1] = g;
            data[dstIdx + 2] = b;
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Hostile DCT quantization matrix crush.
   * Re-quantizes color channels into coarse steps simulating extreme compression.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.quantizeCrush = function quantizeCrush(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      blockSize = 8;

    for (var by = 0; by < height; by += blockSize) {
      for (var bx = 0; bx < width; bx += blockSize) {
        var dcR = 0, dcG = 0, dcB = 0, count = 0;
        for (var py = 0; py < blockSize && by + py < height; py++) {
          for (var px = 0; px < blockSize && bx + px < width; px++) {
            var idx = ((by + py) * width + (bx + px)) * 4;
            dcR += copy[idx];
            dcG += copy[idx + 1];
            dcB += copy[idx + 2];
            count++;
          }
        }
        if (count === 0) continue;
        dcR = Math.round(dcR / count / 48) * 48;
        dcG = Math.round(dcG / count / 48) * 48;
        dcB = Math.round(dcB / count / 48) * 48;

        for (var py = 0; py < blockSize && by + py < height; py++) {
          for (var px = 0; px < blockSize && bx + px < width; px++) {
            var idx = ((by + py) * width + (bx + px)) * 4;
            var hfR = (copy[idx]     - dcR) * 2.6;
            var hfG = (copy[idx + 1] - dcG) * 2.6;
            var hfB = (copy[idx + 2] - dcB) * 2.6;

            data[idx]     = Math.min(255, Math.max(0, dcR + hfR));
            data[idx + 1] = Math.min(255, Math.max(0, dcG + hfG));
            data[idx + 2] = Math.min(255, Math.max(0, dcB + hfB));
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Chrominance subsampling shear.
   * Horizontally shears color components independently of luminance.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.subsamplingShear = function subsamplingShear(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      sliceH = 4;

    for (var y = 0; y < height; y += sliceH) {
      if (Math.random() < 0.6) {
        var shift = randRange(8, 40) * (coinToss() ? 1 : -1);
        var actualH = Math.min(sliceH, height - y);

        for (var dy = 0; dy < actualH; dy++) {
          for (var x = 0; x < width; x++) {
            var targetX = (x + shift + width) % width;
            var srcIdx = ((y + dy) * width + x) * 4;
            var tgtIdx = ((y + dy) * width + targetX) * 4;

            var lumTgt = 0.299 * data[tgtIdx] + 0.587 * data[tgtIdx + 1] + 0.114 * data[tgtIdx + 2];
            var rDiff  = data[srcIdx]     - (0.299 * data[srcIdx] + 0.587 * data[srcIdx + 1] + 0.114 * data[srcIdx + 2]);
            var bDiff  = data[srcIdx + 2] - (0.299 * data[srcIdx] + 0.587 * data[srcIdx + 1] + 0.114 * data[srcIdx + 2]);

            data[tgtIdx]     = Math.min(255, Math.max(0, lumTgt + rDiff));
            data[tgtIdx + 2] = Math.min(255, Math.max(0, lumTgt + bDiff));
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Macroblock cache ghost leak.
   * Replaces random macroblocks with displaced ghost copies from earlier buffer positions.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.ghostBlocks = function ghostBlocks(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      numBlocks = randRange(20, 50);

    for (var n = 0; n < numBlocks; n++) {
      var size = randChoice([8, 16]);
      var srcX = randFloor(Math.max(1, width - size));
      var srcY = randFloor(Math.max(1, height - size));
      var dstX = randFloor(Math.max(1, width - size));
      var dstY = randFloor(Math.max(1, height - size));
      var blendMode = randChoice(['xor', 'inv', 'swap']);

      for (var dy = 0; dy < size && dstY + dy < height && srcY + dy < height; dy++) {
        for (var dx = 0; dx < size && dstX + dx < width && srcX + dx < width; dx++) {
          var sIdx = ((srcY + dy) * width + (srcX + dx)) * 4;
          var dIdx = ((dstY + dy) * width + (dstX + dx)) * 4;

          if (blendMode === 'xor') {
            data[dIdx]     = data[dIdx]     ^ copy[sIdx];
            data[dIdx + 1] = data[dIdx + 1] ^ copy[sIdx + 1];
            data[dIdx + 2] = data[dIdx + 2] ^ copy[sIdx + 2];
          } else if (blendMode === 'inv') {
            data[dIdx]     = 255 - copy[sIdx];
            data[dIdx + 1] = 255 - copy[sIdx + 1];
            data[dIdx + 2] = 255 - copy[sIdx + 2];
          } else {
            data[dIdx]     = copy[sIdx + 1];
            data[dIdx + 1] = copy[sIdx + 2];
            data[dIdx + 2] = copy[sIdx];
          }
        }
      }
    }
    return imageData;
  };

  /**
   * VCR tape head-switching noise and tracking error.
   * Injects head-switching hash and horizontal skewing at frame margins.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.vcrTracking = function vcrTracking(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      bandHeight = Math.floor(height * (Math.random() * 0.15 + 0.1)),
      startAtBottom = coinToss(),
      startY = startAtBottom ? height - bandHeight : 0,
      maxSkew = randRange(25, 65);

    for (var y = startY; y < startY + bandHeight && y < height; y++) {
      var progress = (y - startY) / bandHeight;
      var skew = Math.floor(Math.pow(progress, 2.2) * maxSkew);
      var isSnowLine = Math.random() < 0.35;

      for (var x = 0; x < width; x++) {
        var dstIdx = (y * width + x) * 4;
        if (isSnowLine && Math.random() < 0.6) {
          var noiseVal = Math.random() < 0.5 ? 255 : (Math.random() < 0.5 ? 0 : 128);
          data[dstIdx]     = noiseVal;
          data[dstIdx + 1] = noiseVal;
          data[dstIdx + 2] = noiseVal;
        } else {
          var srcX = (x + skew) % width;
          var srcIdx = (y * width + srcX) * 4;
          data[dstIdx]     = copy[srcIdx];
          data[dstIdx + 1] = Math.min(255, copy[srcIdx + 1] + 25);
          data[dstIdx + 2] = Math.max(0, copy[srcIdx + 2] - 25);
        }
      }
    }
    return imageData;
  };

  /**
   * Vertical hold sync slip.
   * Renders the vertical blanking bar and simulates teletext data pulse noise.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.verticalHold = function verticalHold(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      rollOffset = randRange(Math.floor(height * 0.2), Math.floor(height * 0.8)),
      vbiHeight = randRange(18, 32);

    for (var y = 0; y < height; y++) {
      var targetY = (y + rollOffset) % height;
      for (var x = 0; x < width; x++) {
        var sIdx = (y * width + x) * 4;
        var dIdx = (targetY * width + x) * 4;
        data[dIdx]     = copy[sIdx];
        data[dIdx + 1] = copy[sIdx + 1];
        data[dIdx + 2] = copy[sIdx + 2];
      }
    }

    var vbiTop = rollOffset;
    for (var vy = vbiTop; vy < vbiTop + vbiHeight; vy++) {
      var row = vy % height;
      var isSyncPulse = (vy - vbiTop) < 4;
      var isTeletext = (vy - vbiTop) === 8 || (vy - vbiTop) === 12;

      for (var x = 0; x < width; x++) {
        var idx = (row * width + x) * 4;
        if (isSyncPulse) {
          data[idx] = 8; data[idx + 1] = 8; data[idx + 2] = 8;
        } else if (isTeletext && (Math.floor(x / 8) % 2 === 0)) {
          data[idx] = 230; data[idx + 1] = 230; data[idx + 2] = 230;
        } else {
          data[idx] = 22; data[idx + 1] = 26; data[idx + 2] = 22;
        }
      }
    }
    return imageData;
  };

  /**
   * Multipath RF antenna ghost echoes.
   * Adds displaced, attenuated ghost copies of video lines simulating broadcast reflections.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.antennaGhost = function antennaGhost(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      numGhosts = randRange(1, 3);

    for (var g = 1; g <= numGhosts; g++) {
      var delayX = randRange(12 * g, 24 * g);
      var attenuation = 0.45 / g;

      for (var y = 0; y < height; y++) {
        for (var x = 0; x < width; x++) {
          if (x >= delayX) {
            var sIdx = (y * width + (x - delayX)) * 4;
            var dIdx = (y * width + x) * 4;
            data[dIdx]     = Math.min(255, data[dIdx]     + copy[sIdx]     * attenuation);
            data[dIdx + 1] = Math.min(255, data[dIdx + 1] + copy[sIdx + 1] * attenuation * 0.95);
            data[dIdx + 2] = Math.min(255, data[dIdx + 2] + copy[sIdx + 2] * attenuation * 1.1);
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Interlaced field misregistration (comb artifacts).
   * Displaces alternating scanline fields horizontally.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.interlaceJitter = function interlaceJitter(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      jitterShift = randRange(6, 18);

    for (var y = 0; y < height; y++) {
      var isOddField = (y % 2 === 1);
      var shift = isOddField ? jitterShift : 0;

      for (var x = 0; x < width; x++) {
        var srcX = (x + shift) % width;
        var sIdx = (y * width + srcX) * 4;
        var dIdx = (y * width + x) * 4;

        data[dIdx]     = copy[sIdx];
        data[dIdx + 1] = copy[sIdx + 1];
        data[dIdx + 2] = copy[sIdx + 2];
      }
    }
    return imageData;
  };

  /**
   * MPEG transport stream packet loss.
   * Simulates broadcast packet drops with frozen rectangular macroblocks and dropouts.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.tsPacketLoss = function tsPacketLoss(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      mbSize = 16,
      numCorruptRuns = randRange(3, 8);

    for (var r = 0; r < numCorruptRuns; r++) {
      var mbY = randFloor(Math.floor(height / mbSize)) * mbSize;
      var mbX = randFloor(Math.floor(width / mbSize)) * mbSize;
      var runLength = randRange(2, 6);
      var fallbackColor = randChoice(['neonGreen', 'magenta', 'stripe']);

      for (var run = 0; run < runLength && mbX + run * mbSize < width; run++) {
        var curX = mbX + run * mbSize;
        for (var py = 0; py < mbSize && mbY + py < height; py++) {
          for (var px = 0; px < mbSize && curX + px < width; px++) {
            var idx = ((mbY + py) * width + (curX + px)) * 4;
            if (fallbackColor === 'neonGreen') {
              data[idx]     = 16;
              data[idx + 1] = 235;
              data[idx + 2] = 32;
            } else if (fallbackColor === 'magenta') {
              data[idx]     = 215;
              data[idx + 1] = 25;
              data[idx + 2] = 210;
            } else {
              var stripe = (py % 4 < 2) ? 240 : 15;
              data[idx]     = stripe;
              data[idx + 1] = 255 - stripe;
              data[idx + 2] = stripe;
            }
          }
        }
      }
    }
    return imageData;
  };

  /**
   * P-frame macroblock freeze (datamoshing).
   * Freezes selected macroblock regions to simulate lost I-frame reference updates.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.macroblockFreeze = function macroblockFreeze(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      copy = new Uint8ClampedArray(data),
      mbSize = 16,
      numFreezes = randRange(3, 7);

    for (var f = 0; f < numFreezes; f++) {
      var srcMbX = randFloor(Math.max(1, Math.floor(width / mbSize))) * mbSize;
      var srcMbY = randFloor(Math.max(1, Math.floor(height / mbSize))) * mbSize;
      var smearLength = randRange(3, 8);
      var horizontal = coinToss();

      for (var step = 0; step < smearLength; step++) {
        var dstMbX = horizontal ? srcMbX + step * mbSize : srcMbX;
        var dstMbY = !horizontal ? srcMbY + step * mbSize : srcMbY;
        if (dstMbX + mbSize > width || dstMbY + mbSize > height) break;

        for (var py = 0; py < mbSize; py++) {
          for (var px = 0; px < mbSize; px++) {
            var sIdx = ((srcMbY + py) * width + (srcMbX + px)) * 4;
            var dIdx = ((dstMbY + py) * width + (dstMbX + px)) * 4;
            data[dIdx]     = copy[sIdx];
            data[dIdx + 1] = copy[sIdx + 1];
            data[dIdx + 2] = copy[sIdx + 2];
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Digital tuner mosaic posterization and bit flips.
   * Corrupts discrete bit planes producing colorful digital noise tiles.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.digitalArtifacts = function digitalArtifacts(imageData) {
    var width = imageData.width,
      height = imageData.height,
      data = imageData.data,
      blockSize = 16,
      numTiles = randRange(15, 35);

    for (var t = 0; t < numTiles; t++) {
      var bx = randFloor(Math.floor(width / blockSize)) * blockSize;
      var by = randFloor(Math.floor(height / blockSize)) * blockSize;
      var artifactType = randChoice(['bitFlip', 'mosaic', 'channelShift']);

      var avgR = 0, avgG = 0, avgB = 0, count = 0;
      for (var py = 0; py < blockSize && by + py < height; py++) {
        for (var px = 0; px < blockSize && bx + px < width; px++) {
          var idx = ((by + py) * width + (bx + px)) * 4;
          avgR += data[idx];
          avgG += data[idx + 1];
          avgB += data[idx + 2];
          count++;
        }
      }
      if (count === 0) continue;
      avgR = Math.floor(avgR / count);
      avgG = Math.floor(avgG / count);
      avgB = Math.floor(avgB / count);

      for (var py = 0; py < blockSize && by + py < height; py++) {
        for (var px = 0; px < blockSize && bx + px < width; px++) {
          var idx = ((by + py) * width + (bx + px)) * 4;
          if (artifactType === 'bitFlip') {
            data[idx]     = data[idx]     ^ 0x60;
            data[idx + 1] = data[idx + 1] ^ 0x30;
            data[idx + 2] = data[idx + 2] ^ 0x50;
          } else if (artifactType === 'mosaic') {
            data[idx]     = avgR;
            data[idx + 1] = avgG;
            data[idx + 2] = avgB;
          } else {
            var temp = data[idx];
            data[idx]     = data[idx + 1];
            data[idx + 1] = data[idx + 2];
            data[idx + 2] = temp;
          }
        }
      }
    }
    return imageData;
  };

  /**
   * Interactive composite glitch filter.
   * Combines slicing, channel shifts, and sorting in a stochastic sequence.
   *
   * @param {ImageData} imageData - Target canvas image data
   * @returns {ImageData} Mutated image data
   */
  gleech.glitch = function glitch(imageData) {
    var hist = [];
    for (var i = 0, l = randRange(5, 10); i < l; i++) {
      switch (randFloor(13)) {
        case 0:
          imageData = gleech.focusImage(imageData);
          hist.push('focusImage');
          break;
        case 1:
          imageData = gleech.ditherBitmask(imageData);
          hist.push('ditherBitmask');
          break;
        case 2:
          imageData = (Math.random() > 0.5) ? gleech.superSlice(imageData) :
          gleech.superSlice2(imageData);
          hist.push('superSlice/2');
          break;
        case 3:
          imageData = gleech.colorShift(imageData);
          hist.push('colorShift');
          break;
        case 4:
          imageData = gleech.ditherRandom3(imageData);
          hist.push('ditherRandom3');
          break;
        case 5:
          imageData = gleech.ditherBayer3(imageData);
          hist.push('ditherBayer3');
          break;
        case 6:
          imageData = gleech.ditherAtkinsons(imageData);
          hist.push('ditherAtkinsons');
          break;
        case 7:
          imageData = gleech.ditherFloydSteinberg(imageData);
          hist.push('ditherFloydSteinberg');
          break;
        case 8:
          imageData = gleech.ditherHalftone(imageData);
          hist.push('ditherHalftone');
          break;
        case 9:
          imageData = gleech.dither8Bit(imageData);
          hist.push('dither8bit');
          break;
        case 10:
          if (coinToss()) {
            var picker = randFloor(3);
            if (picker == 1) {
              imageData = gleech.redShift(imageData);
              hist.push('redShift');
            } else if (picker == 2) {
              imageData = gleech.greenShift(imageData);
              hist.push('greenShift');
            } else {
              imageData = gleech.blueShift(imageData);
              hist.push('blueShift');
            }
          }
          break;
        default:
          imageData = gleech.invert(imageData);
          hist.push('invert');
          break;
      }
    }
    console.log('glitch history', hist);
    return imageData;
  };

  /* =========================================================================
   * Databending & Raw Byte Corruption Algorithms
   * ========================================================================= */

  /**
   * Universal Databending filter.
   * Converts ImageData to uncompressed byte buffer, applies header stride shear
   * or audio-inspired DSP (delay, comb, bytebeat), and decodes back.
   *
   * @param {ImageData} [imgData] - Target image buffer
   * @param {Object} [options] - Filter parameters
   * @returns {ImageData} Mutated ImageData
   */
  gleech.databend = function databend(imgData, options) {
    imgData = imgData || gleech.imageData;
    const res = databendModule.databend(imgData, options);
    if (res && res.data && res.data !== imgData.data) {
      imgData.data.set(res.data);
    }
    return imgData;
  };
  // Expose raw byte databending methods and format parsers directly on gleech.databend
  Object.assign(gleech.databend, databendModule);

  /**
   * Header Stride Shear.
   * Corrupts declared DIB width in the file header, forcing decoder to wrap scanlines diagonally.
   *
   * @param {ImageData} [imgData] - Target image buffer
   * @param {Object} [options] - Filter parameters
   * @param {number} [options.strideDelta=2] - Stride shift in pixels
   * @returns {ImageData} Mutated ImageData
   */
  gleech.headerShear = function headerShear(imgData, options) {
    imgData = imgData || gleech.imageData;
    const strideDelta = (options && options.strideDelta !== undefined) ? options.strideDelta : 2;
    const res = databendModule.databend(imgData, { technique: 'headerShear', strideDelta });
    if (res && res.data && res.data !== imgData.data) {
      imgData.data.set(res.data);
    }
    return imgData;
  };

  /**
   * Bytebeat Audio Raster.
   * Treats pixel bytes as 8-bit PCM audio, applying algorithmic formulas (Viznut, Sierpinski).
   *
   * @param {ImageData} [imgData] - Target image buffer
   * @param {Object} [options] - Filter parameters
   * @param {number} [options.formula=1] - Preset formula (1-5)
   * @param {number} [options.mix=0.5] - Blend ratio
   * @returns {ImageData} Mutated ImageData
   */
  gleech.bytebeatRaster = function bytebeatRaster(imgData, options) {
    imgData = imgData || gleech.imageData;
    const formula = (options && options.formula) || 1;
    const mix = (options && options.mix !== undefined) ? options.mix : 0.5;
    const res = databendModule.databend(imgData, { technique: 'bytebeat', formula, mix });
    if (res && res.data && res.data !== imgData.data) {
      imgData.data.set(res.data);
    }
    return imgData;
  };

  /**
   * Audacity Echo Bend.
   * Multi-tap delay and feedback decay across raw PCM bytes.
   *
   * @param {ImageData} [imgData] - Target image buffer
   * @param {Object} [options] - Filter parameters
   * @param {number} [options.delay=128] - Delay in bytes
   * @param {number} [options.decay=0.5] - Feedback decay
   * @param {number} [options.passes=2] - Number of passes
   * @returns {ImageData} Mutated ImageData
   */
  gleech.audioEchoBend = function audioEchoBend(imgData, options) {
    imgData = imgData || gleech.imageData;
    const delay = (options && options.delay) || 128;
    const decay = (options && options.decay !== undefined) ? options.decay : 0.5;
    const passes = (options && options.passes) || 2;
    const res = databendModule.databend(imgData, { technique: 'audioEcho', delay, decay, passes });
    if (res && res.data && res.data !== imgData.data) {
      imgData.data.set(res.data);
    }
    return imgData;
  };

  /* =========================================================================
   * Extended Popular & Rare Glitch Algorithms
   * ========================================================================= */

  // Shared bilinear pixel sampler into flat Uint8ClampedArray
  function sampleBilinearRGB(src, width, height, x, y, out, outIdx) {
    if (x < 0) x = 0; else if (x > width - 1) x = width - 1;
    if (y < 0) y = 0; else if (y > height - 1) y = height - 1;
    var x0 = x | 0;
    var y0 = y | 0;
    var x1 = x0 + 1 < width ? x0 + 1 : x0;
    var y1 = y0 + 1 < height ? y0 + 1 : y0;
    var fx = x - x0;
    var fy = y - y0;
    var w00 = (1 - fx) * (1 - fy);
    var w10 = fx * (1 - fy);
    var w01 = (1 - fx) * fy;
    var w11 = fx * fy;
    var i00 = (y0 * width + x0) * 4;
    var i10 = (y0 * width + x1) * 4;
    var i01 = (y1 * width + x0) * 4;
    var i11 = (y1 * width + x1) * 4;
    out[outIdx]     = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
    out[outIdx + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
    out[outIdx + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
  }

  // Space-filling Hilbert curve helper: index d -> [x, y] in n x n grid (n power of 2)
  function hilbertD2XY(n, d) {
    var x = 0, y = 0, t = d;
    for (var s = 1; s < n; s <<= 1) {
      var rx = 1 & (t >> 1);
      var ry = 1 & (t ^ rx);
      if (ry === 0) {
        if (rx === 1) {
          x = s - 1 - x;
          y = s - 1 - y;
        }
        var tmp = x;
        x = y;
        y = tmp;
      }
      x += s * rx;
      y += s * ry;
      t = Math.floor(t / 4);
    }
    return [x, y];
  }

  // Morton Z-order helper: index d -> [x, y]
  function mortonD2XY(d) {
    var x = 0, y = 0, bit = 0;
    while (d > 0) {
      x |= (d & 1) << bit;
      y |= ((d >> 1) & 1) << bit;
      d >>= 2;
      bit++;
    }
    return [x, y];
  }

  /**
   * 1. Radial / Lens Chromatic Aberration.
   * Scales and optionally twists Red, Green, and Blue planes radially from the center.
   */
  gleech.radialChromaticAberration = function radialChromaticAberration(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var strength = Math.max(0.5, getOpt(options, 'strength', 12, 12));
    var twist = getOpt(options, 'twist', 0, 0) * (Math.PI / 180);
    var falloff = getOpt(options, 'falloff', 1.6, 1.6);

    var src = new Uint8ClampedArray(data);
    var cx = (width - 1) * 0.5;
    var cy = (height - 1) * 0.5;
    var maxR = Math.hypot(cx, cy) || 1;
    var dispScale = (strength / 100) * 0.35;

    var cosT = Math.cos(twist), sinT = Math.sin(twist);

    for (var y = 0; y < height; y++) {
      var dy = y - cy;
      for (var x = 0; x < width; x++) {
        var dx = x - cx;
        var normR = Math.hypot(dx, dy) / maxR;
        var factor = Math.pow(normR, falloff) * dispScale;

        // Red outward, Blue inward, Green slight intermediate twist
        var rx = cx + dx * (1 - factor);
        var ry = cy + dy * (1 - factor);
        var bx = cx + dx * (1 + factor);
        var by = cy + dy * (1 + factor);

        var gx = x, gy = y;
        if (twist !== 0) {
          var sa = Math.sin(twist * normR);
          var csa = Math.cos(sa), ssa = Math.sin(sa);
          var drx = rx - cx, dry = ry - cy;
          rx = cx + drx * csa + dry * ssa;
          ry = cy - drx * ssa + dry * csa;
          var dbx = bx - cx, dby = by - cy;
          bx = cx + dbx * csa - dby * ssa;
          by = cy + dbx * ssa + dby * csa;
          var cg = Math.cos(sa * 0.25), sg = Math.sin(sa * 0.25);
          gx = cx + dx * cg - dy * sg;
          gy = cy + dx * sg + dy * cg;
        }

        var idx = (y * width + x) * 4;
        var tmp = [0, 0, 0];
        sampleBilinearRGB(src, width, height, rx, ry, tmp, 0);
        data[idx] = tmp[0];
        if (twist !== 0) {
          sampleBilinearRGB(src, width, height, gx, gy, tmp, 0);
          data[idx + 1] = tmp[1];
        }
        sampleBilinearRGB(src, width, height, bx, by, tmp, 0);
        data[idx + 2] = tmp[2];
      }
    }
    return imgData;
  };

  /**
   * 2. Bit-Plane Slicing & Bitwise XOR / Gray-Code Scramble.
   * Extracts, permutes, XORs, or Gray-encodes pixel bit-planes across channels and scanlines.
   */
  gleech.bitPlaneXor = function bitPlaneXor(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mode = getOpt(options, 'mode', 'scramble', 'scramble');
    var shiftBits = Math.max(1, Math.min(7, Math.floor(getOpt(options, 'shiftBits', 3, 3))));
    var xorMask = Math.max(0, Math.min(255, Math.floor(getOpt(options, 'xorMask', 170, 170))));

    for (var y = 0; y < height; y++) {
      var prevR = 0, prevG = 0, prevB = 0;
      for (var x = 0; x < width; x++) {
        var idx = (y * width + x) * 4;
        var r = data[idx], g = data[idx + 1], b = data[idx + 2];

        if (mode === 'gray') {
          // Inverse Gray-code misinterpretation + high-bit XOR
          r = r ^ (r >> 1) ^ (g & 0xC0);
          g = g ^ (g >> 1) ^ (b & 0xC0);
          b = b ^ (b >> 1) ^ (r & 0xC0);
        } else if (mode === 'rotate') {
          // Circular bit rotation per channel
          r = ((r << shiftBits) | (r >>> (8 - shiftBits))) & 0xFF;
          g = ((g << ((shiftBits + 2) % 8 || 1)) | (g >>> (8 - ((shiftBits + 2) % 8 || 1)))) & 0xFF;
          b = ((b << ((shiftBits + 4) % 8 || 1)) | (b >>> (8 - ((shiftBits + 4) % 8 || 1)))) & 0xFF;
        } else if (mode === 'slice') {
          // Keep only selected high/low bit slice amplified + XOR mask
          var mask = (0xFF << (8 - shiftBits)) & 0xFF;
          var lowR = (r & ~mask) << (shiftBits > 4 ? 2 : shiftBits);
          var lowG = (g & ~mask) << (shiftBits > 4 ? 2 : shiftBits);
          var lowB = (b & ~mask) << (shiftBits > 4 ? 2 : shiftBits);
          r = (lowR ^ (g & mask)) & 0xFF;
          g = (lowG ^ (b & mask)) & 0xFF;
          b = (lowB ^ (r & mask)) & 0xFF;
        } else {
          // Cross-channel & neighbor XOR scramble with bit-plane swap
          var rotR = ((r << shiftBits) | (r >>> (8 - shiftBits))) & 0xFF;
          var nr = (rotR ^ (prevG & xorMask)) & 0xFF;
          var ng = (g ^ (b & xorMask) ^ (prevB >> 2)) & 0xFF;
          var nb = (b ^ (r & (255 - xorMask)) ^ (prevR >> 1)) & 0xFF;
          prevR = r; prevG = g; prevB = b;
          r = nr; g = ng; b = nb;
        }

        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
      }
    }
    return imgData;
  };

  /**
   * 3. CLUT / Indexed Color Table Scramble.
   * Quantizes the image to an indexed palette and mutates only the Color Look-Up Table.
   */
  gleech.clutScramble = function clutScramble(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var total = width * height;
    var colors = Math.max(8, Math.min(256, Math.floor(getOpt(options, 'colors', 32, 32))));
    var mode = getOpt(options, 'mode', 'shuffle', 'shuffle');
    var shift = Math.floor(getOpt(options, 'shift', 7, 7));

    // Build 4x4x4 = 64 or adaptive histogram bucket palette
    // Fast 5-bit color quantization into k-bucket centroids via popularity/uniform grid
    var levels = Math.max(2, Math.round(Math.cbrt(colors)));
    var step = 255 / Math.max(1, levels - 1);
    var palSize = levels * levels * levels;
    var palR = new Uint8Array(palSize);
    var palG = new Uint8Array(palSize);
    var palB = new Uint8Array(palSize);
    var sumsR = new Float64Array(palSize);
    var sumsG = new Float64Array(palSize);
    var sumsB = new Float64Array(palSize);
    var counts = new Uint32Array(palSize);
    var indices = new Uint16Array(total);

    for (var p = 0; p < total; p++) {
      var idx = p * 4;
      var r = data[idx], g = data[idx + 1], b = data[idx + 2];
      var qr = Math.min(levels - 1, Math.round((r / 255) * (levels - 1)));
      var qg = Math.min(levels - 1, Math.round((g / 255) * (levels - 1)));
      var qb = Math.min(levels - 1, Math.round((b / 255) * (levels - 1)));
      var cIdx = (qr * levels + qg) * levels + qb;
      indices[p] = cIdx;
      sumsR[cIdx] += r;
      sumsG[cIdx] += g;
      sumsB[cIdx] += b;
      counts[cIdx]++;
    }

    // Build centroid palette
    for (var c = 0; c < palSize; c++) {
      if (counts[c] > 0) {
        palR[c] = Math.round(sumsR[c] / counts[c]);
        palG[c] = Math.round(sumsG[c] / counts[c]);
        palB[c] = Math.round(sumsB[c] / counts[c]);
      } else {
        var qr0 = Math.floor(c / (levels * levels));
        var qg0 = Math.floor((c / levels) % levels);
        var qb0 = c % levels;
        palR[c] = Math.round(qr0 * step);
        palG[c] = Math.round(qg0 * step);
        palB[c] = Math.round(qb0 * step);
      }
    }

    // Corrupt ONLY the CLUT mapping
    var map = new Uint16Array(palSize);
    for (var m = 0; m < palSize; m++) map[m] = m;

    if (mode === 'rotate') {
      var sOff = ((shift % palSize) + palSize) % palSize || 1;
      for (var k = 0; k < palSize; k++) map[k] = (k + sOff) % palSize;
    } else if (mode === 'bitflip') {
      for (var k2 = 0; k2 < palSize; k2++) {
        palR[k2] = (palR[k2] ^ (shift * 19 + 0x55)) & 0xFF;
        palG[k2] = (palG[k2] ^ (shift * 31 + 0x33)) & 0xFF;
        palB[k2] = (palB[k2] ^ (shift * 47 + 0x69)) & 0xFF;
      }
    } else if (mode === 'invertSort') {
      // Reverse luminance mapping across active palette entries
      for (var k3 = 0; k3 < palSize; k3++) map[k3] = palSize - 1 - k3;
    } else {
      // Deterministic-seeded or random Fisher-Yates shuffle on palette entries
      for (var k4 = palSize - 1; k4 > 0; k4--) {
        var j = Math.floor(Math.random() * (k4 + 1));
        var tmp = map[k4];
        map[k4] = map[j];
        map[j] = tmp;
      }
    }

    for (var p2 = 0; p2 < total; p2++) {
      var mapped = map[indices[p2]];
      var outIdx = p2 * 4;
      data[outIdx]     = palR[mapped];
      data[outIdx + 1] = palG[mapped];
      data[outIdx + 2] = palB[mapped];
    }
    return imgData;
  };

  /**
   * 4. NTSC Composite Rainbowing & Dot Crawl.
   * Simulates composite YIQ analog modulation where sharp luminance transitions leak false chroma.
   */
  gleech.ntscRainbow = function ntscRainbow(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var crosstalk = Math.max(0.1, getOpt(options, 'crosstalk', 1.4, 1.4));
    var carrierFreq = Math.max(0.5, getOpt(options, 'carrierFreq', 2.1, 2.1));
    var chromaSmear = Math.max(1, Math.min(12, Math.floor(getOpt(options, 'chromaSmear', 4, 4))));

    var total = width * height;
    var Y = new Float32Array(total);
    var I = new Float32Array(total);
    var Q = new Float32Array(total);
    var comp = new Float32Array(width);

    for (var p = 0; p < total; p++) {
      var idx = p * 4;
      var r = data[idx], g = data[idx + 1], b = data[idx + 2];
      Y[p] = 0.299 * r + 0.587 * g + 0.114 * b;
      I[p] = 0.596 * r - 0.274 * g - 0.322 * b;
      Q[p] = 0.211 * r - 0.523 * g + 0.312 * b;
    }

    for (var y = 0; y < height; y++) {
      var rowOff = y * width;
      // NTSC 180-deg subcarrier phase alternation per line + 227.5 cycles aesthetic wobble
      var linePhase = (y % 2) * Math.PI + (y % 4) * 0.785398;

      // Encode YIQ onto a single 1D composite carrier wave
      for (var x = 0; x < width; x++) {
        var theta = x * carrierFreq + linePhase;
        var pIdx = rowOff + x;
        comp[x] = Y[pIdx] + I[pIdx] * Math.cos(theta) + Q[pIdx] * Math.sin(theta);
      }

      // Imperfect comb/notch demodulation: sharp Y edges leak into demodulated I/Q
      for (var x2 = 0; x2 < width; x2++) {
        var theta2 = x2 * carrierFreq + linePhase;
        var prevX = x2 > 0 ? comp[x2 - 1] : comp[x2];
        var nextX = x2 + 1 < width ? comp[x2 + 1] : comp[x2];
        // High-pass extract of composite signal mixes luma transients with chroma carrier
        var bp = comp[x2] - 0.5 * (prevX + nextX);

        // Box blur chroma smear horizontally
        var accI = 0, accQ = 0;
        for (var k = -chromaSmear; k <= chromaSmear; k++) {
          var sx = Math.max(0, Math.min(width - 1, x2 + k));
          var thS = sx * carrierFreq + linePhase;
          var hi = comp[sx] - 0.5 * ((sx > 0 ? comp[sx - 1] : comp[sx]) + (sx + 1 < width ? comp[sx + 1] : comp[sx]));
          accI += (I[rowOff + sx] + hi * Math.cos(thS) * crosstalk);
          accQ += (Q[rowOff + sx] + hi * Math.sin(thS) * crosstalk);
        }
        var norm = 1 / (chromaSmear * 2 + 1);
        var demI = accI * norm;
        var demQ = accQ * norm;
        var demY = Y[rowOff + x2] - bp * 0.25 * Math.cos(theta2);

        var rOut = demY + 0.956 * demI + 0.621 * demQ;
        var gOut = demY - 0.272 * demI - 0.647 * demQ;
        var bOut = demY - 1.106 * demI + 1.703 * demQ;

        var outIdx = (rowOff + x2) * 4;
        data[outIdx]     = rOut;
        data[outIdx + 1] = gOut;
        data[outIdx + 2] = bOut;
      }
    }
    return imgData;
  };

  /**
   * 5. CRT Phosphor Mask & Barrel Curvature.
   * Simulates RGB aperture grille / shadow-mask / slot-mask subpixels with phosphor halation & curvature.
   */
  gleech.crtPhosphorMask = function crtPhosphorMask(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var maskType = getOpt(options, 'maskType', 'grille', 'grille');
    var curvature = Math.max(0, getOpt(options, 'curvature', 0.22, 0.22));
    var bloom = Math.max(0, getOpt(options, 'bloom', 0.45, 0.45));
    var maskStrength = Math.max(0.1, Math.min(1, getOpt(options, 'maskStrength', 0.65, 0.65)));

    var src = new Uint8ClampedArray(data);
    var cx = width * 0.5, cy = height * 0.5;
    var tmp = [0, 0, 0];

    for (var y = 0; y < height; y++) {
      var ny = (y - cy) / (cy || 1);
      for (var x = 0; x < width; x++) {
        var nx = (x - cx) / (cx || 1);
        var r2 = nx * nx + ny * ny;
        var warp = 1 + curvature * r2;
        var sx = nx * warp * cx + cx;
        var sy = ny * warp * cy + cy;

        var outIdx = (y * width + x) * 4;
        if (sx < 0 || sx >= width || sy < 0 || sy >= height) {
          data[outIdx] = 6; data[outIdx + 1] = 6; data[outIdx + 2] = 8;
          continue;
        }

        sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);
        var r = tmp[0], g = tmp[1], b = tmp[2];

        // Horizontal phosphor halation bloom
        if (bloom > 0) {
          var blTmp = [0, 0, 0];
          sampleBilinearRGB(src, width, height, sx - 2, sy, blTmp, 0);
          var brTmp = [0, 0, 0];
          sampleBilinearRGB(src, width, height, sx + 2, sy, brTmp, 0);
          r += (blTmp[0] + brTmp[0]) * 0.28 * bloom;
          g += (blTmp[1] + brTmp[1]) * 0.28 * bloom;
          b += (blTmp[2] + brTmp[2]) * 0.28 * bloom;
        }

        // Subpixel phosphor triad mask
        var mR = 1, mG = 1, mB = 1;
        var triad = x % 3;
        var rowMod = y % 3;
        if (maskType === 'shadow') {
          var sTriad = (x + (y % 2) * 2) % 3;
          mR = sTriad === 0 ? 1.35 : (1 - maskStrength);
          mG = sTriad === 1 ? 1.35 : (1 - maskStrength);
          mB = sTriad === 2 ? 1.35 : (1 - maskStrength);
          if (y % 2 === 1) { mR *= 0.85; mG *= 0.85; mB *= 0.85; }
        } else if (maskType === 'slot') {
          mR = triad === 0 ? 1.35 : (1 - maskStrength);
          mG = triad === 1 ? 1.35 : (1 - maskStrength);
          mB = triad === 2 ? 1.35 : (1 - maskStrength);
          var brick = (rowMod === 2 && ((x / 3) | 0) % 2 === 0) || (rowMod === 0 && ((x / 3) | 0) % 2 === 1);
          if (brick) { mR *= 0.65; mG *= 0.65; mB *= 0.65; }
        } else {
          // Trinitron Aperture Grille + scanline gap
          mR = triad === 0 ? 1.38 : (1 - maskStrength);
          mG = triad === 1 ? 1.38 : (1 - maskStrength);
          mB = triad === 2 ? 1.38 : (1 - maskStrength);
          if (y % 2 === 1) { mR *= 0.78; mG *= 0.78; mB *= 0.78; }
        }

        // Subtle CRT corner vignette
        var vig = Math.max(0.25, 1 - r2 * curvature * 0.85);
        data[outIdx]     = r * mR * vig;
        data[outIdx + 1] = g * mG * vig;
        data[outIdx + 2] = b * mB * vig;
      }
    }
    return imgData;
  };

  /**
   * 6. Diagonal / Arbitrary-Angle Pixel Sorting.
   * Sweeps parallel lines across any angle, sorting luminance spans between brightness/edge cuts.
   */
  gleech.diagonalPixelSort = function diagonalPixelSort(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var angle = getOpt(options, 'angle', 45, 45) * (Math.PI / 180);
    var threshold = getOpt(options, 'threshold', 90, 90);
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = getOpt(options, 'reverse', false, false);

    var u32 = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);
    var total = width * height;
    var luma = computeLumaFloat(data, total);

    var dx = Math.cos(angle), dy = Math.sin(angle);
    if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) { dx = 0.7071; dy = 0.7071; }
    var nx = -dy, ny = dx;
    var diag = Math.ceil(Math.hypot(width, height));
    var cx = (width - 1) * 0.5, cy = (height - 1) * 0.5;
    var visited = new Uint8Array(total);

    var maxSpan = diag + 4;
    var coordBuf = new Int32Array(maxSpan);
    var sortScratch = createSortScratch(maxSpan);
    var spanCounter = 0;

    for (var offset = -diag; offset <= diag; offset++) {
      var ox = cx + nx * offset;
      var oy = cy + ny * offset;
      var lineLen = 0;

      for (var t = -diag; t <= diag; t++) {
        var px = Math.round(ox + dx * t);
        var py = Math.round(oy + dy * t);
        if (px < 0 || px >= width || py < 0 || py >= height) continue;
        var pIdx = py * width + px;
        if (visited[pIdx]) continue;
        visited[pIdx] = 1;
        coordBuf[lineLen++] = pIdx;
      }

      if (lineLen < 3) continue;

      var i = 0;
      while (i < lineLen) {
        if (luma[coordBuf[i]] < threshold) { i++; continue; }
        var start = i;
        while (i < lineLen && luma[coordBuf[i]] >= threshold) i++;
        var count = i - start;
        if (count > 1) {
          var spanMethod = resolveSortMethod(sortMethod, spanCounter++, 0);
          sortPixelSpan(u32, coordBuf.subarray(start, i), count, spanMethod, reverse, sortScratch, luma);
        }
      }
    }
    return imgData;
  };

  /**
   * 7. Polar / Radial Pixel Sorting.
   * Sorts pixels along concentric rings (vortex) or outward rays (starburst) from center.
   */
  gleech.polarPixelSort = function polarPixelSort(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mode = getOpt(options, 'mode', 'rings', 'rings');
    var threshold = getOpt(options, 'threshold', 75, 75);
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = getOpt(options, 'reverse', false, false);

    var u32 = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);
    var total = width * height;
    var luma = computeLumaFloat(data, total);

    var cx = (width - 1) * 0.5, cy = (height - 1) * 0.5;
    var maxR = Math.ceil(Math.hypot(cx, cy)) + 1;
    var numBuckets = mode === 'rays' ? Math.max(120, Math.round(Math.max(width, height) * 1.4)) : maxR;

    var counts = new Int32Array(numBuckets);
    var pixelBucket = new Int32Array(total);
    var pixelSubKey = new Float32Array(total);

    for (var y = 0; y < height; y++) {
      var dy = y - cy;
      for (var x = 0; x < width; x++) {
        var dx = x - cx;
        var pIdx = y * width + x;
        var dist = Math.hypot(dx, dy);
        var theta = Math.atan2(dy, dx) + Math.PI;
        if (mode === 'rays') {
          var bIdx = Math.min(numBuckets - 1, Math.floor((theta / (Math.PI * 2)) * numBuckets));
          pixelBucket[pIdx] = bIdx;
          pixelSubKey[pIdx] = dist;
          counts[bIdx]++;
        } else {
          var rIdx = Math.min(numBuckets - 1, Math.floor(dist));
          pixelBucket[pIdx] = rIdx;
          pixelSubKey[pIdx] = theta;
          counts[rIdx]++;
        }
      }
    }

    var offsets = new Int32Array(numBuckets + 1);
    for (var b = 0; b < numBuckets; b++) offsets[b + 1] = offsets[b] + counts[b];
    var bucketPixels = new Int32Array(total);
    var cursor = new Int32Array(offsets);
    for (var p2 = 0; p2 < total; p2++) {
      var bk = pixelBucket[p2];
      bucketPixels[cursor[bk]++] = p2;
    }

    var maxBin = 0;
    for (var b2 = 0; b2 < numBuckets; b2++) if (counts[b2] > maxBin) maxBin = counts[b2];
    var orderIdx = new Int32Array(maxBin);
    var sortScratch = createSortScratch(maxBin);

    for (var b3 = 0; b3 < numBuckets; b3++) {
      var cnt = counts[b3];
      if (cnt < 3) continue;
      var base = offsets[b3];
      var subOrder = new Array(cnt);
      for (var i = 0; i < cnt; i++) subOrder[i] = bucketPixels[base + i];
      subOrder.sort(function(a, b) { return pixelSubKey[a] - pixelSubKey[b]; });
      for (var i2 = 0; i2 < cnt; i2++) orderIdx[i2] = subOrder[i2];

      var bucketMethod = resolveSortMethod(sortMethod, b3, 0);
      var k = 0;
      while (k < cnt) {
        if (luma[orderIdx[k]] < threshold) { k++; continue; }
        var start = k;
        while (k < cnt && luma[orderIdx[k]] >= threshold) k++;
        var span = k - start;
        if (span > 1) {
          sortPixelSpan(u32, orderIdx.subarray(start, k), span, bucketMethod, reverse, sortScratch, luma);
        }
      }
    }
    return imgData;
  };

  /**
   * 8. Datamosh Bloom (Gradient Motion-Vector Advection).
   * Iteratively advects macroblocks along computed spatial gradient flow without clearing frames.
   */
  gleech.datamoshBloom = function datamoshBloom(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var frames = Math.max(1, Math.min(20, Math.floor(getOpt(options, 'frames', 8, 8))));
    var blockSize = Math.max(4, Math.min(32, Math.floor(getOpt(options, 'blockSize', 8, 8))));
    var momentum = Math.max(1, getOpt(options, 'momentum', 5, 5));

    var cols = Math.max(1, Math.ceil(width / blockSize));
    var rows = Math.max(1, Math.ceil(height / blockSize));
    var vx = new Float32Array(cols * rows);
    var vy = new Float32Array(cols * rows);

    // Estimate pseudo optical-flow motion vectors from spatial luminance gradients per block
    for (var by = 0; by < rows; by++) {
      for (var bx = 0; bx < cols; bx++) {
        var gx = 0, gy = 0, count = 0;
        var y0 = by * blockSize, x0 = bx * blockSize;
        for (var py = 0; py < blockSize && y0 + py < height; py++) {
          for (var px = 0; px < blockSize && x0 + px < width; px++) {
            var x = x0 + px, y = y0 + py;
            var xr = x + 1 < width ? x + 1 : x;
            var yd = y + 1 < height ? y + 1 : y;
            var iC = (y * width + x) * 4;
            var iR = (y * width + xr) * 4;
            var iD = (yd * width + x) * 4;
            var lC = data[iC] * 0.3 + data[iC + 1] * 0.59 + data[iC + 2] * 0.11;
            var lR = data[iR] * 0.3 + data[iR + 1] * 0.59 + data[iR + 2] * 0.11;
            var lD = data[iD] * 0.3 + data[iD + 1] * 0.59 + data[iD + 2] * 0.11;
            gx += (lR - lC);
            gy += (lD - lC);
            count++;
          }
        }
        var norm = count > 0 ? (1 / (count * 12)) : 0;
        var bi = by * cols + bx;
        // Bias slightly toward directional drift + edge curl
        vx[bi] = Math.max(-blockSize, Math.min(blockSize, gx * norm * momentum + momentum * 0.35));
        vy[bi] = Math.max(-blockSize, Math.min(blockSize, gy * norm * momentum + momentum * 0.2));
      }
    }

    var buf = new Uint8ClampedArray(data);
    for (var f = 0; f < frames; f++) {
      var prev = new Uint8ClampedArray(buf);
      for (var by2 = 0; by2 < rows; by2++) {
        for (var bx2 = 0; bx2 < cols; bx2++) {
          var bi2 = by2 * cols + bx2;
          var dx = Math.round(vx[bi2]);
          var dy = Math.round(vy[bi2]);
          if (dx === 0 && dy === 0) continue;
          var yStart = by2 * blockSize, xStart = bx2 * blockSize;
          for (var py2 = 0; py2 < blockSize && yStart + py2 < height; py2++) {
            for (var px2 = 0; px2 < blockSize && xStart + px2 < width; px2++) {
              var dstX = xStart + px2, dstY = yStart + py2;
              var srcX = ((dstX - dx) % width + width) % width;
              var srcY = ((dstY - dy) % height + height) % height;
              var sIdx = (srcY * width + srcX) * 4;
              var dIdx = (dstY * width + dstX) * 4;
              buf[dIdx]     = prev[sIdx];
              buf[dIdx + 1] = prev[sIdx + 1];
              buf[dIdx + 2] = prev[sIdx + 2];
            }
          }
        }
      }
    }
    data.set(buf);
    return imgData;
  };

  /**
   * 9. 2D Haar Wavelet Corruption (JPEG2000-style sub-band destruction).
   * Performs multi-level 2D Haar wavelet transform and drops/quantizes/shifts detail sub-bands.
   */
  gleech.haarWaveletCorrupt = function haarWaveletCorrupt(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var levels = Math.max(1, Math.min(5, Math.floor(getOpt(options, 'levels', 3, 3))));
    var mode = getOpt(options, 'mode', 'zeroBand', 'zeroBand');
    var intensity = Math.max(1, getOpt(options, 'intensity', 64, 64));

    var plane = new Float32Array(width * height);
    var tmpRow = new Float32Array(width);
    var tmpCol = new Float32Array(height);

    for (var ch = 0; ch < 3; ch++) {
      for (var p = 0; p < width * height; p++) plane[p] = data[p * 4 + ch];

      var curW = width, curH = height;
      var dims = [];

      // Forward 2D Haar pyramid (handles arbitrary even/odd widths safely)
      for (var lv = 0; lv < levels; lv++) {
        var ew = curW - (curW % 2);
        var eh = curH - (curH % 2);
        if (ew < 2 || eh < 2) break;
        dims.push([ew, eh]);

        // Horizontal 1D Haar on active rows
        var halfW = ew >> 1;
        for (var y = 0; y < eh; y++) {
          var rowOff = y * width;
          for (var x = 0; x < halfW; x++) {
            var a = plane[rowOff + x * 2];
            var b = plane[rowOff + x * 2 + 1];
            tmpRow[x] = (a + b) * 0.5;
            tmpRow[halfW + x] = (a - b) * 0.5;
          }
          for (var x2 = 0; x2 < ew; x2++) plane[rowOff + x2] = tmpRow[x2];
        }

        // Vertical 1D Haar on active cols
        var halfH = eh >> 1;
        for (var x3 = 0; x3 < ew; x3++) {
          for (var y2 = 0; y2 < halfH; y2++) {
            var a2 = plane[(y2 * 2) * width + x3];
            var b2 = plane[(y2 * 2 + 1) * width + x3];
            tmpCol[y2] = (a2 + b2) * 0.5;
            tmpCol[halfH + y2] = (a2 - b2) * 0.5;
          }
          for (var y3 = 0; y3 < eh; y3++) plane[y3 * width + x3] = tmpCol[y3];
        }

        curW = halfW;
        curH = halfH;
      }

      // Corrupt wavelet detail sub-bands (LH, HL, HH)
      var invLevels = dims.length;
      for (var lv2 = 0; lv2 < invLevels; lv2++) {
        var ew2 = dims[lv2][0], eh2 = dims[lv2][1];
        var hw2 = ew2 >> 1, hh2 = eh2 >> 1;
        for (var y4 = 0; y4 < eh2; y4++) {
          for (var x4 = 0; x4 < ew2; x4++) {
            // Skip LL approximation quadrant unless last coarsest quantization
            if (x4 < hw2 && y4 < hh2) continue;
            var pi = y4 * width + x4;
            var v = plane[pi];
            if (mode === 'quantize') {
              var qStep = Math.max(4, intensity * 0.8);
              plane[pi] = Math.round(v / qStep) * qStep;
            } else if (mode === 'amplify') {
              plane[pi] = v * (1 + intensity / 24);
            } else if (mode === 'invertBand') {
              plane[pi] = -v * (1 + intensity / 64);
            } else {
              // zeroBand: drop small/medium coefficients or specific sub-bands depending on channel
              if ((ch === 0 && x4 >= hw2 && y4 < hh2) ||
                  (ch === 1 && x4 < hw2 && y4 >= hh2) ||
                  Math.abs(v) < intensity * 0.9) {
                plane[pi] = 0;
              } else {
                plane[pi] = v * 1.45;
              }
            }
          }
        }
      }

      // Inverse 2D Haar reconstruction from coarsest back to finest
      for (var lv3 = invLevels - 1; lv3 >= 0; lv3--) {
        var ew3 = dims[lv3][0], eh3 = dims[lv3][1];
        var hw3 = ew3 >> 1, hh3 = eh3 >> 1;

        for (var x5 = 0; x5 < ew3; x5++) {
          for (var y5 = 0; y5 < hh3; y5++) {
            var lo = plane[y5 * width + x5];
            var hi = plane[(hh3 + y5) * width + x5];
            tmpCol[y5 * 2] = lo + hi;
            tmpCol[y5 * 2 + 1] = lo - hi;
          }
          for (var y6 = 0; y6 < eh3; y6++) plane[y6 * width + x5] = tmpCol[y6];
        }

        for (var y7 = 0; y7 < eh3; y7++) {
          var rowOff2 = y7 * width;
          for (var x6 = 0; x6 < hw3; x6++) {
            var lo2 = plane[rowOff2 + x6];
            var hi2 = plane[rowOff2 + hw3 + x6];
            tmpRow[x6 * 2] = lo2 + hi2;
            tmpRow[x6 * 2 + 1] = lo2 - hi2;
          }
          for (var x7 = 0; x7 < ew3; x7++) plane[rowOff2 + x7] = tmpRow[x7];
        }
      }

      for (var p2 = 0; p2 < width * height; p2++) data[p2 * 4 + ch] = plane[p2];
    }
    return imgData;
  };

  /**
   * 10. Adaptive Quadtree Block Shatter.
   * Recursively subdivides high-variance image regions and scrambles/mirrors/averages leaves.
   */
  gleech.quadtreeShatter = function quadtreeShatter(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var varianceThreshold = getOpt(options, 'varianceThreshold', 28, 28);
    var minBlock = Math.max(2, Math.floor(getOpt(options, 'minBlock', 4, 4)));
    var action = getOpt(options, 'action', 'mixed', 'mixed');

    var src = new Uint8ClampedArray(data);
    var leaves = [];

    function subdivide(x, y, w, h, depth) {
      if (w <= minBlock || h <= minBlock || depth >= 7) {
        leaves.push([x, y, w, h]);
        return;
      }
      // Compute mean & variance of luminance inside rect
      var sum = 0, sumSq = 0, cnt = 0;
      var step = Math.max(1, Math.floor(Math.min(w, h) / 8));
      for (var py = y; py < y + h; py += step) {
        for (var px = x; px < x + w; px += step) {
          var i = (py * width + px) * 4;
          var lum = src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
          sum += lum;
          sumSq += lum * lum;
          cnt++;
        }
      }
      var mean = sum / (cnt || 1);
      var std = Math.sqrt(Math.max(0, (sumSq / (cnt || 1)) - mean * mean));

      if (std > varianceThreshold) {
        var hw = w >> 1, hh = h >> 1;
        if (hw >= 1 && hh >= 1) {
          subdivide(x, y, hw, hh, depth + 1);
          subdivide(x + hw, y, w - hw, hh, depth + 1);
          subdivide(x, y + hh, hw, h - hh, depth + 1);
          subdivide(x + hw, y + hh, w - hw, h - hh, depth + 1);
          return;
        }
      }
      leaves.push([x, y, w, h]);
    }

    subdivide(0, 0, width, height, 0);

    for (var l = 0; l < leaves.length; l++) {
      var rect = leaves[l];
      var rx = rect[0], ry = rect[1], rw = rect[2], rh = rect[3];
      var choice = action === 'mixed' ? (l % 4) : (action === 'average' ? 0 : action === 'mirror' ? 1 : action === 'invert' ? 2 : 3);

      if (choice === 0) {
        // Mean fill with subtle border outline
        var sr = 0, sg = 0, sb = 0, cnt2 = rw * rh;
        for (var py2 = ry; py2 < ry + rh; py2++) {
          for (var px2 = rx; px2 < rx + rw; px2++) {
            var si = (py2 * width + px2) * 4;
            sr += src[si]; sg += src[si + 1]; sb += src[si + 2];
          }
        }
        var mr = sr / cnt2, mg = sg / cnt2, mb = sb / cnt2;
        for (var py3 = ry; py3 < ry + rh; py3++) {
          for (var px3 = rx; px3 < rx + rw; px3++) {
            var di = (py3 * width + px3) * 4;
            var edge = (px3 === rx || py3 === ry) ? 0.72 : 1;
            data[di] = mr * edge; data[di + 1] = mg * edge; data[di + 2] = mb * edge;
          }
        }
      } else if (choice === 1) {
        // Horizontal + vertical flip inside leaf
        for (var py4 = 0; py4 < rh; py4++) {
          for (var px4 = 0; px4 < rw; px4++) {
            var si2 = ((ry + rh - 1 - py4) * width + (rx + rw - 1 - px4)) * 4;
            var di2 = ((ry + py4) * width + (rx + px4)) * 4;
            data[di2] = src[si2]; data[di2 + 1] = src[si2 + 1]; data[di2 + 2] = src[si2 + 2];
          }
        }
      } else if (choice === 2 && l % 3 === 0) {
        // Selective channel rotation / invert
        for (var py5 = ry; py5 < ry + rh; py5++) {
          for (var px5 = rx; px5 < rx + rw; px5++) {
            var di3 = (py5 * width + px5) * 4;
            data[di3] = 255 - src[di3 + 1];
            data[di3 + 1] = src[di3 + 2];
            data[di3 + 2] = src[di3];
          }
        }
      } else {
        // Swapped neighbor leaf / offset sampling
        var buddy = leaves[(l + Math.max(1, leaves.length >> 3)) % leaves.length];
        for (var py6 = 0; py6 < rh; py6++) {
          for (var px6 = 0; px6 < rw; px6++) {
            var sx6 = Math.min(width - 1, buddy[0] + (px6 % buddy[2]));
            var sy6 = Math.min(height - 1, buddy[1] + (py6 % buddy[3]));
            var si3 = (sy6 * width + sx6) * 4;
            var di4 = ((ry + py6) * width + (rx + px6)) * 4;
            data[di4] = src[si3]; data[di4 + 1] = src[si3 + 1]; data[di4 + 2] = src[si3 + 2];
          }
        }
      }
    }
    return imgData;
  };

  /**
   * 11. Cellular Voronoi Crystal Shatter (Jump-Flood Accelerated).
   * Partitions image into Voronoi polygons and displaces/facet-colors crystal shards.
   */
  gleech.voronoiShatter = function voronoiShatter(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var cells = Math.max(6, Math.min(400, Math.floor(getOpt(options, 'cells', 64, 64))));
    var displace = getOpt(options, 'displace', 18, 18);
    var metric = getOpt(options, 'metric', 'euclidean', 'euclidean');

    var total = width * height;
    var seedX = new Int32Array(cells);
    var seedY = new Int32Array(cells);
    var seedOffX = new Int32Array(cells);
    var seedOffY = new Int32Array(cells);
    var cellOwner = new Int32Array(total);
    cellOwner.fill(-1);

    for (var c = 0; c < cells; c++) {
      var sx = randFloor(width);
      var sy = randFloor(height);
      seedX[c] = sx;
      seedY[c] = sy;
      seedOffX[c] = Math.round((Math.random() - 0.5) * 2 * displace);
      seedOffY[c] = Math.round((Math.random() - 0.5) * 2 * displace);
      cellOwner[sy * width + sx] = c;
    }

    // Jump Flooding Algorithm (JFA) for O(N log N) Voronoi tessellation
    var maxDim = Math.max(width, height);
    var step = 1;
    while (step * 2 < maxDim) step <<= 1;

    var nextOwner = new Int32Array(total);
    while (step >= 1) {
      nextOwner.set(cellOwner);
      for (var y = 0; y < height; y++) {
        for (var x = 0; x < width; x++) {
          var pIdx = y * width + x;
          var bestSeed = cellOwner[pIdx];
          var bestDist = Infinity;
          if (bestSeed >= 0) {
            var bx = x - seedX[bestSeed], by = y - seedY[bestSeed];
            bestDist = metric === 'manhattan' ? (Math.abs(bx) + Math.abs(by)) : (bx * bx + by * by);
          }

          for (var ny = -1; ny <= 1; ny++) {
            var sy2 = y + ny * step;
            if (sy2 < 0 || sy2 >= height) continue;
            for (var nx = -1; nx <= 1; nx++) {
              if (nx === 0 && ny === 0) continue;
              var sx2 = x + nx * step;
              if (sx2 < 0 || sx2 >= width) continue;
              var cand = cellOwner[sy2 * width + sx2];
              if (cand < 0) continue;
              var dx = x - seedX[cand], dy = y - seedY[cand];
              var d = metric === 'manhattan' ? (Math.abs(dx) + Math.abs(dy)) : (dx * dx + dy * dy);
              if (d < bestDist) {
                bestDist = d;
                bestSeed = cand;
              }
            }
          }
          nextOwner[pIdx] = bestSeed;
        }
      }
      cellOwner.set(nextOwner);
      step >>= 1;
    }

    var src = new Uint8ClampedArray(data);
    for (var y2 = 0; y2 < height; y2++) {
      for (var x2 = 0; x2 < width; x2++) {
        var idx = y2 * width + x2;
        var own = cellOwner[idx];
        if (own < 0) continue;
        var sx3 = ((x2 + seedOffX[own]) % width + width) % width;
        var sy3 = ((y2 + seedOffY[own]) % height + height) % height;
        var sIdx = (sy3 * width + sx3) * 4;
        var dIdx = idx * 4;

        // Subtle crystalline facet highlight on cell boundaries
        var isEdge = (x2 + 1 < width && cellOwner[idx + 1] !== own) ||
                     (y2 + 1 < height && cellOwner[idx + width] !== own);
        if (isEdge) {
          data[dIdx]     = Math.min(255, src[sIdx] * 1.25 + 24);
          data[dIdx + 1] = Math.min(255, src[sIdx + 1] * 1.25 + 24);
          data[dIdx + 2] = Math.min(255, src[sIdx + 2] * 1.25 + 24);
        } else {
          data[dIdx]     = src[sIdx];
          data[dIdx + 1] = src[sIdx + 1];
          data[dIdx + 2] = src[sIdx + 2];
        }
      }
    }
    return imgData;
  };

  /**
   * 12. Content-Aware Seam-Carving Melt.
   * Computes dual-gradient energy, finds lowest-energy seams, and removes/stretches them surrealistically.
   */
  gleech.seamCarveMelt = function seamCarveMelt(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var direction = getOpt(options, 'direction', 'vertical', 'vertical');
    var defaultSeams = Math.min(48, Math.max(4, Math.floor((direction === 'horizontal' ? height : width) * 0.18)));
    var seams = Math.max(1, Math.min(120, Math.floor(getOpt(options, 'seams', defaultSeams, defaultSeams))));

    if (width < 4 || height < 4) return imgData;

    var curW = width, curH = height;
    var buf = new Uint8ClampedArray(data);
    var energy = new Float32Array(width * height);
    var dp = new Float32Array(width * height);
    var seamPath = new Int32Array(Math.max(width, height));

    var iterations = Math.min(seams, (direction === 'horizontal' ? height : width) - 2);

    if (direction === 'horizontal') {
      for (var s = 0; s < iterations; s++) {
        // Compute pixel energy in active [width x curH]
        for (var y = 0; y < curH; y++) {
          var yu = y > 0 ? y - 1 : y;
          var yd = y + 1 < curH ? y + 1 : y;
          for (var x = 0; x < width; x++) {
            var xl = x > 0 ? x - 1 : x;
            var xr = x + 1 < width ? x + 1 : x;
            var il = (y * width + xl) * 4, ir = (y * width + xr) * 4;
            var iu = (yu * width + x) * 4, id = (yd * width + x) * 4;
            var dx2 = (buf[ir] - buf[il]) * (buf[ir] - buf[il]) + (buf[ir + 1] - buf[il + 1]) * (buf[ir + 1] - buf[il + 1]) + (buf[ir + 2] - buf[il + 2]) * (buf[ir + 2] - buf[il + 2]);
            var dy2 = (buf[id] - buf[iu]) * (buf[id] - buf[iu]) + (buf[id + 1] - buf[iu + 1]) * (buf[id + 1] - buf[iu + 1]) + (buf[id + 2] - buf[iu + 2]) * (buf[id + 2] - buf[iu + 2]);
            energy[y * width + x] = dx2 + dy2;
          }
        }

        for (var y2 = 0; y2 < curH; y2++) dp[y2 * width] = energy[y2 * width];
        for (var x2 = 1; x2 < width; x2++) {
          for (var y3 = 0; y3 < curH; y3++) {
            var best = dp[y3 * width + x2 - 1];
            if (y3 > 0 && dp[(y3 - 1) * width + x2 - 1] < best) best = dp[(y3 - 1) * width + x2 - 1];
            if (y3 + 1 < curH && dp[(y3 + 1) * width + x2 - 1] < best) best = dp[(y3 + 1) * width + x2 - 1];
            dp[y3 * width + x2] = energy[y3 * width + x2] + best;
          }
        }

        var minY = 0;
        for (var y4 = 1; y4 < curH; y4++) if (dp[y4 * width + width - 1] < dp[minY * width + width - 1]) minY = y4;
        seamPath[width - 1] = minY;
        for (var x3 = width - 2; x3 >= 0; x3--) {
          var prevY = seamPath[x3 + 1];
          var bestY = prevY;
          if (prevY > 0 && dp[(prevY - 1) * width + x3] < dp[bestY * width + x3]) bestY = prevY - 1;
          if (prevY + 1 < curH && dp[(prevY + 1) * width + x3] < dp[bestY * width + x3]) bestY = prevY + 1;
          seamPath[x3] = bestY;
        }

        // Remove seam vertically
        for (var x4 = 0; x4 < width; x4++) {
          var cut = seamPath[x4];
          for (var y5 = cut; y5 < curH - 1; y5++) {
            var dI = (y5 * width + x4) * 4;
            var sI = ((y5 + 1) * width + x4) * 4;
            buf[dI] = buf[sI]; buf[dI + 1] = buf[sI + 1]; buf[dI + 2] = buf[sI + 2];
          }
        }
        curH--;
      }

      // Stretch carved height back to original canvas height (surreal smear)
      for (var y6 = 0; y6 < height; y6++) {
        var sy6 = (y6 * (curH - 1)) / Math.max(1, height - 1);
        for (var x5 = 0; x5 < width; x5++) {
          sampleBilinearRGB(buf, width, curH, x5, sy6, data, (y6 * width + x5) * 4);
        }
      }
    } else {
      for (var s2 = 0; s2 < iterations; s2++) {
        for (var y7 = 0; y7 < height; y7++) {
          var yu2 = y7 > 0 ? y7 - 1 : y7;
          var yd2 = y7 + 1 < height ? y7 + 1 : y7;
          for (var x6 = 0; x6 < curW; x6++) {
            var xl2 = x6 > 0 ? x6 - 1 : x6;
            var xr2 = x6 + 1 < curW ? x6 + 1 : x6;
            var il2 = (y7 * width + xl2) * 4, ir2 = (y7 * width + xr2) * 4;
            var iu2 = (yu2 * width + x6) * 4, id2 = (yd2 * width + x6) * 4;
            var dx3 = (buf[ir2] - buf[il2]) * (buf[ir2] - buf[il2]) + (buf[ir2 + 1] - buf[il2 + 1]) * (buf[ir2 + 1] - buf[il2 + 1]) + (buf[ir2 + 2] - buf[il2 + 2]) * (buf[ir2 + 2] - buf[il2 + 2]);
            var dy3 = (buf[id2] - buf[iu2]) * (buf[id2] - buf[iu2]) + (buf[id2 + 1] - buf[iu2 + 1]) * (buf[id2 + 1] - buf[iu2 + 1]) + (buf[id2 + 2] - buf[iu2 + 2]) * (buf[id2 + 2] - buf[iu2 + 2]);
            energy[y7 * curW + x6] = dx3 + dy3;
          }
        }

        for (var x7 = 0; x7 < curW; x7++) dp[x7] = energy[x7];
        for (var y8 = 1; y8 < height; y8++) {
          for (var x8 = 0; x8 < curW; x8++) {
            var best2 = dp[(y8 - 1) * curW + x8];
            if (x8 > 0 && dp[(y8 - 1) * curW + x8 - 1] < best2) best2 = dp[(y8 - 1) * curW + x8 - 1];
            if (x8 + 1 < curW && dp[(y8 - 1) * curW + x8 + 1] < best2) best2 = dp[(y8 - 1) * curW + x8 + 1];
            dp[y8 * curW + x8] = energy[y8 * curW + x8] + best2;
          }
        }

        var minX = 0;
        var lastRow = (height - 1) * curW;
        for (var x9 = 1; x9 < curW; x9++) if (dp[lastRow + x9] < dp[lastRow + minX]) minX = x9;
        seamPath[height - 1] = minX;
        for (var y9 = height - 2; y9 >= 0; y9--) {
          var prevX = seamPath[y9 + 1];
          var bestX = prevX;
          if (prevX > 0 && dp[y9 * curW + prevX - 1] < dp[y9 * curW + bestX]) bestX = prevX - 1;
          if (prevX + 1 < curW && dp[y9 * curW + prevX + 1] < dp[y9 * curW + bestX]) bestX = prevX + 1;
          seamPath[y9] = bestX;
        }

        for (var y10 = 0; y10 < height; y10++) {
          var cut2 = seamPath[y10];
          for (var x10 = cut2; x10 < curW - 1; x10++) {
            var dI2 = (y10 * width + x10) * 4;
            var sI2 = (y10 * width + x10 + 1) * 4;
            buf[dI2] = buf[sI2]; buf[dI2 + 1] = buf[sI2 + 1]; buf[dI2 + 2] = buf[sI2 + 2];
          }
        }
        curW--;
      }

      // Stretch remaining carved buffer width back to full canvas width
      for (var y11 = 0; y11 < height; y11++) {
        for (var x11 = 0; x11 < width; x11++) {
          var sx7 = (x11 * (curW - 1)) / Math.max(1, width - 1);
          var x0 = sx7 | 0;
          var x1 = x0 + 1 < curW ? x0 + 1 : x0;
          var fx = sx7 - x0;
          var i0 = (y11 * width + x0) * 4;
          var i1 = (y11 * width + x1) * 4;
          var oIdx = (y11 * width + x11) * 4;
          data[oIdx]     = buf[i0] * (1 - fx) + buf[i1] * fx;
          data[oIdx + 1] = buf[i0 + 1] * (1 - fx) + buf[i1 + 1] * fx;
          data[oIdx + 2] = buf[i0 + 2] * (1 - fx) + buf[i1 + 2] * fx;
        }
      }
    }
    return imgData;
  };

  /**
   * 13. Temporal Slit-Scan & Phase Warp.
   * Progressive spatial-temporal phase displacement producing stretched elastic ribbon warps.
   */
  gleech.slitScanWarp = function slitScanWarp(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mode = getOpt(options, 'mode', 'elastic', 'elastic');
    var amplitude = getOpt(options, 'amplitude', 38, 38);
    var frequency = getOpt(options, 'frequency', 2.5, 2.5);

    var src = new Uint8ClampedArray(data);
    var ampPx = (amplitude / 100) * Math.max(width, height) * 0.45;
    var tmp = [0, 0, 0];

    for (var y = 0; y < height; y++) {
      var ny = y / (height || 1);
      for (var x = 0; x < width; x++) {
        var nx = x / (width || 1);
        var sx = x, sy = y;

        if (mode === 'freezeSlit') {
          // Slit freezes a central vertical scanline across the horizontal sweep weighted by distance
          var slitX = width * (0.5 + 0.25 * Math.sin(ny * Math.PI * frequency));
          sx = x * 0.35 + slitX * 0.65;
          sy = y + Math.cos(nx * Math.PI * frequency) * ampPx * 0.25;
        } else if (mode === 'spiral') {
          var cx = width * 0.5, cy = height * 0.5;
          var dx = x - cx, dy = y - cy;
          var dist = Math.hypot(dx, dy) / (Math.hypot(cx, cy) || 1);
          var ang = Math.atan2(dy, dx) + dist * (amplitude / 22) * Math.sin(dist * Math.PI * frequency);
          var rad = Math.hypot(dx, dy);
          sx = cx + Math.cos(ang) * rad;
          sy = cy + Math.sin(ang) * rad;
        } else {
          // Progressive elastic shear wave with cross-axis time smear
          var lumIdx = (y * width + x) * 4;
          var lumaN = (src[lumIdx] + src[lumIdx + 1] + src[lumIdx + 2]) / 765;
          sx = x + Math.sin(ny * Math.PI * frequency * 2 + lumaN * 1.4) * ampPx;
          sy = y + Math.cos(nx * Math.PI * frequency + lumaN) * (ampPx * 0.35);
        }

        sx = ((sx % width) + width) % width;
        sy = ((sy % height) + height) % height;
        sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);
        var outIdx = (y * width + x) * 4;
        data[outIdx]     = tmp[0];
        data[outIdx + 1] = tmp[1];
        data[outIdx + 2] = tmp[2];
      }
    }
    return imgData;
  };

  /**
   * 14. Riemersma Hilbert-Curve Dithering.
   * Diffuses quantization error along a space-filling Hilbert path with zero directional artifacts.
   */
  gleech.ditherRiemersma = function ditherRiemersma(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var colorMode = getOpt(options, 'color', true, true);
    var levels = Math.max(2, Math.min(16, Math.floor(getOpt(options, 'levels', 2, 2))));
    var qLen = 16;

    // Smallest power of 2 square covering width x height
    var n = 1;
    var maxDim = Math.max(width, height);
    while (n < maxDim) n <<= 1;

    // Exponentially decaying weights across the trailing history queue
    var weights = new Float32Array(qLen);
    var mRatio = Math.exp(Math.log(16) / (qLen - 1));
    var wSum = 0;
    for (var q = 0; q < qLen; q++) {
      weights[q] = Math.exp(Math.log(16) * (q / (qLen - 1)));
      wSum += weights[q];
    }
    for (var q2 = 0; q2 < qLen; q2++) weights[q2] /= wSum;

    var errR = new Float32Array(qLen);
    var errG = new Float32Array(qLen);
    var errB = new Float32Array(qLen);
    var qHead = 0;
    var stepVal = 255 / (levels - 1);
    var totalGrid = n * n;

    for (var d = 0; d < totalGrid; d++) {
      var xy = hilbertD2XY(n, d);
      var x = xy[0], y = xy[1];
      if (x >= width || y >= height) continue;

      var idx = (y * width + x) * 4;
      var accR = 0, accG = 0, accB = 0;
      for (var i = 0; i < qLen; i++) {
        var slot = (qHead + i) % qLen;
        accR += errR[slot] * weights[i];
        accG += errG[slot] * weights[i];
        accB += errB[slot] * weights[i];
      }

      if (colorMode) {
        var nr = Math.max(0, Math.min(255, data[idx] + accR));
        var ng = Math.max(0, Math.min(255, data[idx + 1] + accG));
        var nb = Math.max(0, Math.min(255, data[idx + 2] + accB));
        var qr = Math.round(nr / stepVal) * stepVal;
        var qg = Math.round(ng / stepVal) * stepVal;
        var qb = Math.round(nb / stepVal) * stepVal;
        data[idx] = qr; data[idx + 1] = qg; data[idx + 2] = qb;
        errR[qHead] = nr - qr;
        errG[qHead] = ng - qg;
        errB[qHead] = nb - qb;
      } else {
        var luma = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
        var nl = Math.max(0, Math.min(255, luma + accR));
        var ql = Math.round(nl / stepVal) * stepVal;
        data[idx] = ql; data[idx + 1] = ql; data[idx + 2] = ql;
        errR[qHead] = nl - ql;
      }
      qHead = (qHead + 1) % qLen;
    }
    return imgData;
  };

  /**
   * 15. PNG Filter Predictor Runaway (Sub / Up / Average / Paeth).
   * Encodes scanline prediction residuals, injects delta faults, and decodes with wrapping accumulator.
   */
  gleech.pngFilterRunaway = function pngFilterRunaway(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var filterMode = getOpt(options, 'filter', 'paeth', 'paeth');
    var faults = Math.max(1, Math.min(40, Math.floor(getOpt(options, 'faults', 8, 8))));
    var magnitude = Math.max(4, Math.min(255, Math.floor(getOpt(options, 'magnitude', 48, 48))));

    var rowBytes = width * 4;
    var residuals = new Uint8Array(height * rowBytes);

    function paethPredictor(a, b, c) {
      var p = a + b - c;
      var pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      if (pa <= pb && pa <= pc) return a;
      if (pb <= pc) return b;
      return c;
    }

    // 1. Encode image into PNG filter prediction residuals
    for (var y = 0; y < height; y++) {
      var rowOff = y * rowBytes;
      var prevRow = y > 0 ? (y - 1) * rowBytes : -1;
      for (var b = 0; b < rowBytes; b++) {
        var cur = data[rowOff + b];
        var left = b >= 4 ? data[rowOff + b - 4] : 0;
        var up = prevRow >= 0 ? data[prevRow + b] : 0;
        var upLeft = (prevRow >= 0 && b >= 4) ? data[prevRow + b - 4] : 0;
        var pred = 0;
        if (filterMode === 'sub') pred = left;
        else if (filterMode === 'up') pred = up;
        else if (filterMode === 'average') pred = (left + up) >> 1;
        else pred = paethPredictor(left, up, upLeft);
        residuals[rowOff + b] = (cur - pred) & 0xFF;
      }
    }

    // 2. Inject byte corruptions into RGB channels (preserve alpha byte % 4 === 3)
    for (var f = 0; f < faults; f++) {
      var fy = randFloor(height);
      var fx = randFloor(width);
      var ch = randFloor(3);
      var pos = fy * rowBytes + fx * 4 + ch;
      residuals[pos] = (residuals[pos] + randRange(Math.max(4, magnitude >> 1), magnitude)) & 0xFF;
    }

    // 3. Reconstruct scanlines with modular uint8 wraparound causing diagonal/vertical rainbows
    for (var y2 = 0; y2 < height; y2++) {
      var rowOff2 = y2 * rowBytes;
      var prevRow2 = y2 > 0 ? (y2 - 1) * rowBytes : -1;
      for (var b2 = 0; b2 < rowBytes; b2++) {
        if ((b2 & 3) === 3) continue; // preserve alpha intact
        var left2 = b2 >= 4 ? data[rowOff2 + b2 - 4] : 0;
        var up2 = prevRow2 >= 0 ? data[prevRow2 + b2] : 0;
        var upLeft2 = (prevRow2 >= 0 && b2 >= 4) ? data[prevRow2 + b2 - 4] : 0;
        var pred2 = 0;
        if (filterMode === 'sub') pred2 = left2;
        else if (filterMode === 'up') pred2 = up2;
        else if (filterMode === 'average') pred2 = (left2 + up2) >> 1;
        else pred2 = paethPredictor(left2, up2, upLeft2);
        data[rowOff2 + b2] = (residuals[rowOff2 + b2] + pred2) & 0xFF;
      }
    }
    return imgData;
  };

  /**
   * 16. Space-Filling Hilbert / Z-Order Curve Databend.
   * Re-indexes 2D pixels onto a 1D Hilbert or Morton Z-order curve, bends the 1D stream, and unwraps.
   */
  gleech.hilbertCurveBend = function hilbertCurveBend(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var curve = getOpt(options, 'curve', 'hilbert', 'hilbert');
    var op = getOpt(options, 'op', 'echo', 'echo');
    var shift = Math.max(1, Math.floor(getOpt(options, 'shift', 192, 192)));

    var n = 1;
    var maxDim = Math.max(width, height);
    while (n < maxDim) n <<= 1;

    // Collect valid pixel offsets in space-filling curve order
    var total = width * height;
    var order = new Int32Array(total);
    var count = 0;
    var gridSize = n * n;

    for (var d = 0; d < gridSize; d++) {
      var xy = curve === 'zorder' ? mortonD2XY(d) : hilbertD2XY(n, d);
      if (xy[0] < width && xy[1] < height) {
        order[count++] = xy[1] * width + xy[0];
      }
    }

    var stream = new Uint8ClampedArray(count * 3);
    for (var k = 0; k < count; k++) {
      var si = order[k] * 4;
      var ti = k * 3;
      stream[ti] = data[si]; stream[ti + 1] = data[si + 1]; stream[ti + 2] = data[si + 2];
    }

    // Apply 1D databending along the curve stream
    var out = new Uint8ClampedArray(stream);
    if (op === 'shift') {
      var sOff = shift % count;
      for (var k2 = 0; k2 < count; k2++) {
        var srcK = (k2 + sOff) % count;
        out[k2 * 3]     = stream[srcK * 3];
        out[k2 * 3 + 1] = stream[srcK * 3 + 1];
        out[k2 * 3 + 2] = stream[srcK * 3 + 2];
      }
    } else if (op === 'sort') {
      // Chunked luma sort along space-filling curve segments
      var seg = Math.min(4096, Math.max(16, shift));
      var chunkVals = new Uint32Array(seg);
      var chunkKeys = new Int32Array(seg);
      for (var start = 0; start < count; start += seg) {
        var len = Math.min(seg, count - start);
        for (var j = 0; j < len; j++) {
          var t = (start + j) * 3;
          var lum = (stream[t] * 77 + stream[t + 1] * 150 + stream[t + 2] * 29) >> 8;
          chunkKeys[j] = (lum << 16) | j;
          chunkVals[j] = (stream[t] << 16) | (stream[t + 1] << 8) | stream[t + 2];
        }
        var kSlice = chunkKeys.subarray(0, len);
        kSlice.sort();
        for (var j2 = 0; j2 < len; j2++) {
          var v = chunkVals[kSlice[j2] & 0xFFFF];
          var o = (start + j2) * 3;
          out[o] = (v >> 16) & 0xFF; out[o + 1] = (v >> 8) & 0xFF; out[o + 2] = v & 0xFF;
        }
      }
    } else if (op === 'reverseBlocks') {
      var blk = Math.max(8, shift);
      for (var start2 = 0; start2 < count; start2 += blk * 2) {
        var end2 = Math.min(count, start2 + blk);
        for (var j3 = 0; j3 < end2 - start2; j3++) {
          var sPos = (end2 - 1 - j3) * 3;
          var dPos = (start2 + j3) * 3;
          out[dPos] = stream[sPos]; out[dPos + 1] = stream[sPos + 1]; out[dPos + 2] = stream[sPos + 2];
        }
      }
    } else {
      // Recursive 1D audio echo along the Hilbert fractal curve
      for (var k3 = shift; k3 < count; k3++) {
        var dk = k3 * 3;
        var sk = (k3 - shift) * 3;
        out[dk]     = stream[dk] * 0.65 + out[sk] * 0.45;
        out[dk + 1] = stream[dk + 1] * 0.65 + out[sk + 1] * 0.45;
        out[dk + 2] = stream[dk + 2] * 0.65 + out[sk + 2] * 0.45;
      }
    }

    for (var k4 = 0; k4 < count; k4++) {
      var di = order[k4] * 4;
      var ti2 = k4 * 3;
      data[di] = out[ti2]; data[di + 1] = out[ti2 + 1]; data[di + 2] = out[ti2 + 2];
    }
    return imgData;
  };

  /**
   * 17. 1D Elementary Cellular Automata Contour Glitch (Wolfram Rules 30 / 90 / 110 / 150).
   * Seeds 1D CA bit-rows from image edges/luminance and propagates fractal interference downward.
   */
  gleech.cellularAutomataBend = function cellularAutomataBend(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var rule = Math.max(0, Math.min(255, Math.floor(getOpt(options, 'rule', 90, 90))));
    var threshold = getOpt(options, 'threshold', 120, 120);
    var blend = Math.max(0.1, Math.min(1, getOpt(options, 'blend', 0.6, 0.6)));

    var cur = new Uint8Array(width);
    var next = new Uint8Array(width);

    // Seed row 0 from initial image brightness/edge threshold
    for (var x = 0; x < width; x++) {
      var i = x * 4;
      var lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      cur[x] = lum >= threshold ? 1 : 0;
    }

    for (var y = 0; y < height; y++) {
      for (var x2 = 0; x2 < width; x2++) {
        var idx = (y * width + x2) * 4;
        var lum2 = (data[idx] * 77 + data[idx + 1] * 150 + data[idx + 2] * 29) >> 8;
        // Contour injection: high contrast pixels re-seed CA state XOR-wise
        var seedBit = Math.abs(lum2 - threshold) < 18 ? 1 : 0;
        var state = cur[x2] ^ seedBit;

        if (state) {
          // Interference XOR / neon inversion blended with underlying pixel
          var invR = (data[idx] ^ 0xA5);
          var invG = (data[idx + 1] ^ 0x5A);
          var invB = (data[idx + 2] ^ 0xFF);
          data[idx]     = data[idx] * (1 - blend) + invR * blend;
          data[idx + 1] = data[idx + 1] * (1 - blend) + invG * blend;
          data[idx + 2] = data[idx + 2] * (1 - blend) + invB * blend;
        }
      }

      // Evolve 1D Wolfram Rule for next scanline
      for (var x3 = 0; x3 < width; x3++) {
        var l = cur[x3 > 0 ? x3 - 1 : width - 1];
        var c = cur[x3];
        var r = cur[x3 + 1 < width ? x3 + 1 : 0];
        var pat = (l << 2) | (c << 1) | r;
        next[x3] = (rule >> pat) & 1;
      }
      var tmpArr = cur;
      cur = next;
      next = tmpArr;
    }
    return imgData;
  };

  /* =========================================================================
   * DeepDream Approximation, Fourier Phase, Video Feedback & Emergent Systems
   * ========================================================================= */

  // Fast separable 1D-box blur on Float32Array plane
  function boxBlurFloat(src, dst, tmp, width, height, radius) {
    var inv = 1 / (radius * 2 + 1);
    // Horizontal pass
    for (var y = 0; y < height; y++) {
      var off = y * width;
      var sum = 0;
      for (var k = -radius; k <= radius; k++) {
        var xk = k < 0 ? 0 : (k >= width ? width - 1 : k);
        sum += src[off + xk];
      }
      for (var x = 0; x < width; x++) {
        tmp[off + x] = sum * inv;
        var addX = x + radius + 1 < width ? x + radius + 1 : width - 1;
        var subX = x - radius >= 0 ? x - radius : 0;
        sum += src[off + addX] - src[off + subX];
      }
    }
    // Vertical pass
    for (var x2 = 0; x2 < width; x2++) {
      var sumV = 0;
      for (var k2 = -radius; k2 <= radius; k2++) {
        var yk = k2 < 0 ? 0 : (k2 >= height ? height - 1 : k2);
        sumV += tmp[yk * width + x2];
      }
      for (var y2 = 0; y2 < height; y2++) {
        dst[y2 * width + x2] = sumV * inv;
        var addY = y2 + radius + 1 < height ? y2 + radius + 1 : height - 1;
        var subY = y2 - radius >= 0 ? y2 - radius : 0;
        sumV += tmp[addY * width + x2] - tmp[subY * width + x2];
      }
    }
  }

  /**
   * 18. DeepDream Procedural Approximation (Multi-Scale Gabor/DoG Pareidolia Ascent).
   * Simulates CNN Inceptionism feature hallucination via multi-octave center-surround &
   * oriented arch/eye resonance gradient ascent with opponent-color hyper-saturation.
   */
  gleech.deepDreamApprox = function deepDreamApprox(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var octaves = Math.max(1, Math.min(4, Math.floor(getOpt(options, 'octaves', 3, 3))));
    var intensity = Math.max(5, Math.min(100, getOpt(options, 'intensity', 55, 55)));
    var style = getOpt(options, 'style', 'pareidolia', 'pareidolia');

    var total = width * height;
    var luma = new Float32Array(total);
    var blurA = new Float32Array(total);
    var blurB = new Float32Array(total);
    var blurTmp = new Float32Array(total);
    var energy = new Float32Array(total);
    var work = new Float32Array(total * 3);
    var nextWork = new Float32Array(total * 3);

    for (var p = 0; p < total; p++) {
      var i = p * 4;
      work[p * 3]     = data[i];
      work[p * 3 + 1] = data[i + 1];
      work[p * 3 + 2] = data[i + 2];
    }

    var gain = (intensity / 100) * 1.45;
    var passes = Math.max(2, Math.min(4, Math.round(intensity / 28)));

    for (var pass = 0; pass < passes; pass++) {
      energy.fill(0);
      for (var p2 = 0; p2 < total; p2++) {
        var p3 = p2 * 3;
        luma[p2] = work[p3] * 0.299 + work[p3 + 1] * 0.587 + work[p3 + 2] * 0.114;
      }

      // Accumulate multi-octave bandpass + oriented edge/arch resonance
      for (var oct = 0; oct < octaves; oct++) {
        var r1 = 1 + oct * 2;
        var r2 = 3 + oct * 4;
        boxBlurFloat(luma, blurA, blurTmp, width, height, r1);
        boxBlurFloat(luma, blurB, blurTmp, width, height, r2);

        var octWeight = 1 / (1 + oct * 0.45);
        var stride = 1 + oct;

        for (var y = 0; y < height; y++) {
          var yu = y >= stride ? y - stride : 0;
          var yd = y + stride < height ? y + stride : height - 1;
          for (var x = 0; x < width; x++) {
            var xl = x >= stride ? x - stride : 0;
            var xr = x + stride < width ? x + stride : width - 1;
            var idx = y * width + x;

            // Difference of Gaussians (eye/iris center-surround ring detector)
            var dog = blurA[idx] - blurB[idx];

            // 4-orientation Gabor-like bar/arch response winner-take-all
            var c = blurA[idx];
            var hResp = Math.abs(c - 0.5 * (blurA[y * width + xl] + blurA[y * width + xr]));
            var vResp = Math.abs(c - 0.5 * (blurA[yu * width + x] + blurA[yd * width + x]));
            var d1Resp = Math.abs(c - 0.5 * (blurA[yu * width + xl] + blurA[yd * width + xr]));
            var d2Resp = Math.abs(c - 0.5 * (blurA[yu * width + xr] + blurA[yd * width + xl]));
            var maxOri = Math.max(hResp, vResp, d1Resp, d2Resp);

            var feat = style === 'eyes'
              ? (dog * 1.45 + Math.max(0, maxOri - 4) * 0.9)
              : style === 'arches'
                ? (maxOri * 1.8 - Math.abs(dog) * 0.4)
                : (dog * 0.85 + maxOri * 1.35);

            // Nonlinear Soft-Sign amplification (mimics gradient ascent of activated CNN channels)
            energy[idx] += Math.tanh(feat * 0.08) * 32 * octWeight;
          }
        }
      }

      // Advect RGB slightly uphill along feature-energy gradient + hallucinate opponent hues
      for (var y2 = 0; y2 < height; y2++) {
        var yU = y2 > 0 ? y2 - 1 : 0;
        var yD = y2 + 1 < height ? y2 + 1 : height - 1;
        for (var x2 = 0; x2 < width; x2++) {
          var xL = x2 > 0 ? x2 - 1 : 0;
          var xR = x2 + 1 < width ? x2 + 1 : width - 1;
          var idx2 = y2 * width + x2;

          var gx = (energy[y2 * width + xR] - energy[y2 * width + xL]) * 0.04 * gain;
          var gy = (energy[yD * width + x2] - energy[yU * width + x2]) * 0.04 * gain;

          var sx = Math.max(0, Math.min(width - 1, x2 - gx));
          var sy = Math.max(0, Math.min(height - 1, y2 - gy));
          var x0 = sx | 0, y0 = sy | 0;
          var x1 = x0 + 1 < width ? x0 + 1 : x0;
          var y1 = y0 + 1 < height ? y0 + 1 : y0;
          var fx = sx - x0, fy = sy - y0;
          var w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;

          var i00 = (y0 * width + x0) * 3;
          var i10 = (y0 * width + x1) * 3;
          var i01 = (y1 * width + x0) * 3;
          var i11 = (y1 * width + x1) * 3;

          var r = work[i00] * w00 + work[i10] * w10 + work[i01] * w01 + work[i11] * w11;
          var g = work[i00 + 1] * w00 + work[i10 + 1] * w10 + work[i01 + 1] * w01 + work[i11 + 1] * w11;
          var b = work[i00 + 2] * w00 + work[i10 + 2] * w10 + work[i01 + 2] * w01 + work[i11 + 2] * w11;

          // Feature activation & opponent-color chromatic hallucination (HSV-style saturation kick)
          var act = energy[idx2] * gain * 0.55;
          var lum = (r + g + b) / 3;
          var satBoost = 1 + 0.14 * gain;
          r = lum + (r - lum) * satBoost + act * (1 + 0.35 * Math.sin(act * 0.12));
          g = lum + (g - lum) * satBoost + act * (0.75 + 0.35 * Math.cos(act * 0.12));
          b = lum + (b - lum) * satBoost - act * (0.45 - 0.55 * Math.sin(act * 0.08 + 1.2));

          var outI = idx2 * 3;
          nextWork[outI]     = Math.max(0, Math.min(255, r));
          nextWork[outI + 1] = Math.max(0, Math.min(255, g));
          nextWork[outI + 2] = Math.max(0, Math.min(255, b));
        }
      }

      var swap = work;
      work = nextWork;
      nextWork = swap;
    }

    for (var p3 = 0; p3 < total; p3++) {
      var di = p3 * 4, si = p3 * 3;
      data[di]     = work[si];
      data[di + 1] = work[si + 1];
      data[di + 2] = work[si + 2];
    }
    return imgData;
  };

  /**
   * 19. Analog CRT Camera-at-Monitor Video Feedback Loop.
   * Recursively zooms, rotates, shifts hue, and composites phosphor highlights into glowing tunnels.
   */
  gleech.analogVideoFeedback = function analogVideoFeedback(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var loops = Math.max(1, Math.min(16, Math.floor(getOpt(options, 'loops', 7, 7))));
    var zoom = Math.max(0.82, Math.min(1.18, getOpt(options, 'zoom', 0.95, 0.95)));
    var angle = getOpt(options, 'angle', 4.5, 4.5) * (Math.PI / 180);
    var hueShift = getOpt(options, 'hueShift', 22, 22) * (Math.PI / 180);
    var decay = Math.max(0.3, Math.min(0.95, getOpt(options, 'decay', 0.72, 0.72)));

    var cx = (width - 1) * 0.5;
    var cy = (height - 1) * 0.5;
    var invZoom = 1 / zoom;
    var cosA = Math.cos(angle) * invZoom;
    var sinA = Math.sin(angle) * invZoom;

    // 3x3 Rodrigues hue-rotation matrix around [1, 1, 1]/sqrt(3)
    var cosH = Math.cos(hueShift), sinH = Math.sin(hueShift);
    var k = 1 / 3;
    var sq = Math.sqrt(k);
    var m00 = cosH + (1 - cosH) * k,         m01 = (1 - cosH) * k - sq * sinH, m02 = (1 - cosH) * k + sq * sinH;
    var m10 = (1 - cosH) * k + sq * sinH,    m11 = cosH + (1 - cosH) * k,      m12 = (1 - cosH) * k - sq * sinH;
    var m20 = (1 - cosH) * k - sq * sinH,    m21 = (1 - cosH) * k + sq * sinH, m22 = cosH + (1 - cosH) * k;

    var cur = new Uint8ClampedArray(data);
    var nxt = new Uint8ClampedArray(data.length);
    var tmp = [0, 0, 0];

    for (var l = 0; l < loops; l++) {
      for (var y = 0; y < height; y++) {
        var dy = y - cy;
        for (var x = 0; x < width; x++) {
          var dx = x - cx;
          var sx = cx + dx * cosA - dy * sinA;
          var sy = cy + dx * sinA + dy * cosA;
          var idx = (y * width + x) * 4;

          var fbR = 0, fbG = 0, fbB = 0;
          if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
            sampleBilinearRGB(cur, width, height, sx, sy, tmp, 0);
            // Apply analog hue rotation & soft phosphor compression
            fbR = (tmp[0] * m00 + tmp[1] * m01 + tmp[2] * m02) * decay;
            fbG = (tmp[0] * m10 + tmp[1] * m11 + tmp[2] * m12) * decay;
            fbB = (tmp[0] * m20 + tmp[1] * m21 + tmp[2] * m22) * decay;
          }

          // Camera re-captures original + decaying rotated screen with bloom
          var oR = data[idx], oG = data[idx + 1], oB = data[idx + 2];
          nxt[idx]     = Math.max(oR * 0.78, fbR * 0.92 + oR * 0.35);
          nxt[idx + 1] = Math.max(oG * 0.78, fbG * 0.92 + oG * 0.35);
          nxt[idx + 2] = Math.max(oB * 0.78, fbB * 0.92 + oB * 0.35);
        }
      }
      cur.set(nxt);
    }

    for (var i = 0; i < data.length; i += 4) {
      data[i]     = cur[i];
      data[i + 1] = cur[i + 1];
      data[i + 2] = cur[i + 2];
    }
    return imgData;
  };

  // Iterative radix-2 Cooley-Tukey 1D FFT (re, im length n = power of 2)
  function fft1d(re, im, n, invert) {
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        var tr = re[i]; re[i] = re[j]; re[j] = tr;
        var ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = (2 * Math.PI / len) * (invert ? 1 : -1);
      var wlenR = Math.cos(ang), wlenI = Math.sin(ang);
      for (var i2 = 0; i2 < n; i2 += len) {
        var wR = 1, wI = 0;
        var half = len >> 1;
        for (var j2 = 0; j2 < half; j2++) {
          var uR = re[i2 + j2], uI = im[i2 + j2];
          var k = i2 + j2 + half;
          var vR = re[k] * wR - im[k] * wI;
          var vI = re[k] * wI + im[k] * wR;
          re[i2 + j2] = uR + vR;
          im[i2 + j2] = uI + vI;
          re[k] = uR - vR;
          im[k] = uI - vI;
          var nextWR = wR * wlenR - wI * wlenI;
          wI = wR * wlenI + wI * wlenR;
          wR = nextWR;
        }
      }
    }
    if (invert) {
      var invN = 1 / n;
      for (var i3 = 0; i3 < n; i3++) { re[i3] *= invN; im[i3] *= invN; }
    }
  }

  function fft2d(re, im, pw, ph, invert) {
    var rowR = new Float32Array(pw), rowI = new Float32Array(pw);
    for (var y = 0; y < ph; y++) {
      var off = y * pw;
      rowR.set(re.subarray(off, off + pw));
      rowI.set(im.subarray(off, off + pw));
      fft1d(rowR, rowI, pw, invert);
      re.set(rowR, off);
      im.set(rowI, off);
    }
    var colR = new Float32Array(ph), colI = new Float32Array(ph);
    for (var x = 0; x < pw; x++) {
      for (var y2 = 0; y2 < ph; y2++) {
        colR[y2] = re[y2 * pw + x];
        colI[y2] = im[y2 * pw + x];
      }
      fft1d(colR, colI, ph, invert);
      for (var y3 = 0; y3 < ph; y3++) {
        re[y3 * pw + x] = colR[y3];
        im[y3 * pw + x] = colI[y3];
      }
    }
  }

  /**
   * 20. 2D Fourier Phase-Spectrum Glitch.
   * Transforms RGB channels via separable 2D Cooley-Tukey FFT and mutates Fourier phase or frequency bands.
   */
  gleech.phaseSpectrumGlitch = function phaseSpectrumGlitch(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mode = getOpt(options, 'mode', 'phaseQuantize', 'phaseQuantize');
    var intensity = Math.max(1, Math.min(100, getOpt(options, 'intensity', 55, 55)));

    // Use full-frame padded FFT up to 512x512, or tile by 256x256 for multi-megapixel inputs
    var pw = 1, ph = 1;
    while (pw < width && pw < 256) pw <<= 1;
    while (ph < height && ph < 256) ph <<= 1;
    if (width <= 512 && height <= 512) {
      pw = 1; while (pw < width) pw <<= 1;
      ph = 1; while (ph < height) ph <<= 1;
    }

    var tileW = (width <= 512 && height <= 512) ? width : pw;
    var tileH = (width <= 512 && height <= 512) ? height : ph;

    var size = pw * ph;
    var chRe = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];
    var chIm = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];

    for (var ty = 0; ty < height; ty += tileH) {
      for (var tx = 0; tx < width; tx += tileW) {
        var bw = Math.min(tileW, width - tx);
        var bh = Math.min(tileH, height - ty);

        for (var ch = 0; ch < 3; ch++) {
          chRe[ch].fill(0);
          chIm[ch].fill(0);
          for (var y = 0; y < bh; y++) {
            for (var x = 0; x < bw; x++) {
              chRe[ch][y * pw + x] = data[((ty + y) * width + (tx + x)) * 4 + ch];
            }
          }
          // Mirror/clamp pad edges to reduce boundary wrap ringing
          for (var yP = 0; yP < ph; yP++) {
            var sy = yP < bh ? yP : bh - 1;
            for (var xP = bw; xP < pw; xP++) chRe[ch][yP * pw + xP] = chRe[ch][sy * pw + (bw - 1)];
          }
          for (var yP2 = bh; yP2 < ph; yP2++) {
            for (var xP2 = 0; xP2 < bw; xP2++) chRe[ch][yP2 * pw + xP2] = chRe[ch][(bh - 1) * pw + xP2];
          }
          fft2d(chRe[ch], chIm[ch], pw, ph, false);
        }

        if (mode === 'channelPhaseSwap') {
          // Preserve each channel's magnitude while cyclically swapping Fourier phase spectra (R<-G<-B)
          var tmpPhR = new Float32Array(size), tmpPhI = new Float32Array(size);
          for (var i = 0; i < size; i++) {
            var m0 = Math.hypot(chRe[0][i], chIm[0][i]);
            var m1 = Math.hypot(chRe[1][i], chIm[1][i]);
            var m2 = Math.hypot(chRe[2][i], chIm[2][i]);
            var p0 = Math.atan2(chIm[0][i], chRe[0][i]);
            var p1 = Math.atan2(chIm[1][i], chRe[1][i]);
            var p2 = Math.atan2(chIm[2][i], chRe[2][i]);
            var mix = intensity / 100;
            var np0 = p0 * (1 - mix) + p1 * mix;
            var np1 = p1 * (1 - mix) + p2 * mix;
            var np2 = p2 * (1 - mix) + p0 * mix;
            chRe[0][i] = m0 * Math.cos(np0); chIm[0][i] = m0 * Math.sin(np0);
            chRe[1][i] = m1 * Math.cos(np1); chIm[1][i] = m1 * Math.sin(np1);
            chRe[2][i] = m2 * Math.cos(np2); chIm[2][i] = m2 * Math.sin(np2);
          }
        } else {
          var qLevels = Math.max(2, Math.round(14 - (intensity / 100) * 11));
          var phaseStep = (Math.PI * 2) / qLevels;
          var shiftRad = (intensity / 100) * Math.PI;
          var notchLo = 0.08 + (intensity / 100) * 0.15;
          var notchHi = notchLo + 0.18;

          for (var ch2 = 0; ch2 < 3; ch2++) {
            var re = chRe[ch2], im = chIm[ch2];
            for (var fy = 0; fy < ph; fy++) {
              var sfy = fy <= (ph >> 1) ? fy : fy - ph;
              for (var fx = 0; fx < pw; fx++) {
                if (fx === 0 && fy === 0) continue; // preserve DC average brightness
                var sfx = fx <= (pw >> 1) ? fx : fx - pw;
                var idx = fy * pw + fx;
                var mag = Math.hypot(re[idx], im[idx]);
                var phase = Math.atan2(im[idx], re[idx]);

                if (mode === 'phaseShift') {
                  var rNorm = Math.hypot(sfx / (pw * 0.5), sfy / (ph * 0.5));
                  phase += shiftRad * rNorm * (ch2 - 1);
                  re[idx] = mag * Math.cos(phase);
                  im[idx] = mag * Math.sin(phase);
                } else if (mode === 'magnitudeDrop') {
                  var rNorm2 = Math.hypot(sfx / (pw * 0.5), sfy / (ph * 0.5));
                  if (rNorm2 > notchLo && rNorm2 < notchHi) {
                    re[idx] *= 0.05;
                    im[idx] *= 0.05;
                  } else if (Math.abs(sfx) === Math.abs(sfy) && mag > 0) {
                    re[idx] *= 2.2;
                    im[idx] *= 2.2;
                  }
                } else {
                  // phaseQuantize: quantizes spectral phase angles, causing ghostly symmetry & ringing
                  var qPhase = Math.round(phase / phaseStep) * phaseStep;
                  re[idx] = mag * Math.cos(qPhase);
                  im[idx] = mag * Math.sin(qPhase);
                }
              }
            }
          }
        }

        for (var ch3 = 0; ch3 < 3; ch3++) {
          fft2d(chRe[ch3], chIm[ch3], pw, ph, true);
          for (var y2 = 0; y2 < bh; y2++) {
            for (var x2 = 0; x2 < bw; x2++) {
              data[((ty + y2) * width + (tx + x2)) * 4 + ch3] = chRe[ch3][y2 * pw + x2];
            }
          }
        }
      }
    }
    return imgData;
  };

  /**
   * 21. Anisotropic Vector-Flow Pixel Sort.
   * Computes smoothed image tangent vectors and sorts pixels along curved contour streamlines.
   */
  gleech.anisotropicFlowSort = function anisotropicFlowSort(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var maxLen = Math.max(8, Math.min(200, Math.floor(getOpt(options, 'maxLength', 64, 64))));
    var curl = getOpt(options, 'curl', 0.35, 0.35);
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = getOpt(options, 'reverse', false, false);

    var total = width * height;
    var u32 = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);
    var luma = computeLumaFloat(data, total);
    var vx = new Float32Array(total);
    var vy = new Float32Array(total);
    var smoothX = new Float32Array(total);
    var smoothY = new Float32Array(total);
    var tmp = new Float32Array(total);

    for (var y = 0; y < height; y++) {
      var ym = y > 0 ? y - 1 : 0, yp = y + 1 < height ? y + 1 : height - 1;
      for (var x = 0; x < width; x++) {
        var xm = x > 0 ? x - 1 : 0, xp = x + 1 < width ? x + 1 : width - 1;
        var gx = -luma[ym * width + xm] - 2 * luma[y * width + xm] - luma[yp * width + xm]
                 +luma[ym * width + xp] + 2 * luma[y * width + xp] + luma[yp * width + xp];
        var gy = -luma[ym * width + xm] - 2 * luma[ym * width + x] - luma[ym * width + xp]
                 +luma[yp * width + xm] + 2 * luma[yp * width + x] + luma[yp * width + xp];
        var idx = y * width + x;
        var ang = Math.sin((x / 22) + Math.cos(y / 22)) * curl * 2.5;
        vx[idx] = -gy + Math.cos(ang) * 18;
        vy[idx] = gx + Math.sin(ang) * 18;
      }
    }

    boxBlurFloat(vx, smoothX, tmp, width, height, 2);
    boxBlurFloat(vy, smoothY, tmp, width, height, 2);

    var visited = new Uint8Array(total);
    var pathCoords = new Int32Array(maxLen);
    var sortScratch = createSortScratch(maxLen);
    var flowCounter = 0;

    for (var startY = 0; startY < height; startY++) {
      for (var startX = 0; startX < width; startX++) {
        var startIdx = startY * width + startX;
        if (visited[startIdx]) continue;

        var cx = startX, cy = startY;
        var count = 0;

        while (count < maxLen) {
          var ix = Math.round(cx), iy = Math.round(cy);
          if (ix < 0 || ix >= width || iy < 0 || iy >= height) break;
          var pIdx = iy * width + ix;
          if (visited[pIdx]) break;

          visited[pIdx] = 1;
          pathCoords[count++] = pIdx;

          var fx = smoothX[pIdx], fy = smoothY[pIdx];
          var mag = Math.hypot(fx, fy);
          if (mag < 1e-3) { fx = 1; fy = 0; mag = 1; }
          cx += (fx / mag) * 1.15;
          cy += (fy / mag) * 1.15;
        }

        if (count > 2) {
          var flowMethod = resolveSortMethod(sortMethod, flowCounter++, 0);
          sortPixelSpan(u32, pathCoords, count, flowMethod, reverse, sortScratch, luma);
        }
      }
    }
    return imgData;
  };

  /**
   * 22. Gray-Scott Reaction-Diffusion Image Corruptor.
   * Seeds a 2-chemical Turing PDE from image edges & luminance and lets organic spots/stripes eat contours.
   */
  gleech.reactionDiffusionCorrupt = function reactionDiffusionCorrupt(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var preset = getOpt(options, 'preset', 'coral', 'coral');
    var steps = Math.max(4, Math.min(50, Math.floor(getOpt(options, 'steps', 22, 22))));
    var warp = Math.max(0, getOpt(options, 'warp', 14, 14));

    var feed = 0.0545, kill = 0.062;
    if (preset === 'mitosis') { feed = 0.0367; kill = 0.0649; }
    else if (preset === 'waves') { feed = 0.014; kill = 0.045; }
    else if (preset === 'fingerprint') { feed = 0.037; kill = 0.060; }

    var total = width * height;
    var U = new Float32Array(total);
    var V = new Float32Array(total);
    var nextU = new Float32Array(total);
    var nextV = new Float32Array(total);

    // Seed V from high-contrast luminance/edge structure
    for (var y = 0; y < height; y++) {
      var yu = y > 0 ? y - 1 : 0;
      for (var x = 0; x < width; x++) {
        var xl = x > 0 ? x - 1 : 0;
        var idx = y * width + x;
        var i = idx * 4;
        var lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
        var iL = (y * width + xl) * 4, iU = (yu * width + x) * 4;
        var lumL = (data[iL] * 77 + data[iL + 1] * 150 + data[iL + 2] * 29) >> 8;
        var lumU = (data[iU] * 77 + data[iU + 1] * 150 + data[iU + 2] * 29) >> 8;
        var edge = Math.abs(lum - lumL) + Math.abs(lum - lumU);
        var seed = (edge > 28 || lum > 175) ? 0.45 : 0.02;
        U[idx] = 1 - seed * 0.5;
        V[idx] = seed;
      }
    }

    var Du = 1.0, Dv = 0.48, dt = 1.0;
    for (var s = 0; s < steps; s++) {
      for (var y2 = 0; y2 < height; y2++) {
        var ym = y2 > 0 ? y2 - 1 : height - 1;
        var yp = y2 + 1 < height ? y2 + 1 : 0;
        var row = y2 * width, rowU = ym * width, rowD = yp * width;
        for (var x2 = 0; x2 < width; x2++) {
          var xm = x2 > 0 ? x2 - 1 : width - 1;
          var xp = x2 + 1 < width ? x2 + 1 : 0;
          var p = row + x2;
          var u = U[p], v = V[p];
          // 9-point isotropic Laplacian
          var lapU = 0.2 * (U[row + xm] + U[row + xp] + U[rowU + x2] + U[rowD + x2])
                   + 0.05 * (U[rowU + xm] + U[rowU + xp] + U[rowD + xm] + U[rowD + xp]) - u;
          var lapV = 0.2 * (V[row + xm] + V[row + xp] + V[rowU + x2] + V[rowD + x2])
                   + 0.05 * (V[rowU + xm] + V[rowU + xp] + V[rowD + xm] + V[rowD + xp]) - v;
          var uvv = u * v * v;
          nextU[p] = Math.max(0, Math.min(1, u + (Du * lapU - uvv + feed * (1 - u)) * dt));
          nextV[p] = Math.max(0, Math.min(1, v + (Dv * lapV + uvv - (feed + kill) * v) * dt));
        }
      }
      var tu = U; U = nextU; nextU = tu;
      var tv = V; V = nextV; nextV = tv;
    }

    var src = new Uint8ClampedArray(data);
    var tmp = [0, 0, 0];
    for (var y3 = 0; y3 < height; y3++) {
      var yU = y3 > 0 ? y3 - 1 : 0, yD = y3 + 1 < height ? y3 + 1 : height - 1;
      for (var x3 = 0; x3 < width; x3++) {
        var xL = x3 > 0 ? x3 - 1 : 0, xR = x3 + 1 < width ? x3 + 1 : width - 1;
        var idx2 = y3 * width + x3;
        var gx = (V[y3 * width + xR] - V[y3 * width + xL]) * warp * 3.5;
        var gy = (V[yD * width + x3] - V[yU * width + x3]) * warp * 3.5;
        var sx = ((x3 + gx) % width + width) % width;
        var sy = ((y3 + gy) % height + height) % height;
        sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);

        // Morphogenetic XOR-inspired hue contour modulation from V concentration
        var chem = V[idx2];
        var outI = idx2 * 4;
        var tint = (chem - 0.18) * 320;
        data[outI]     = tmp[0] + tint;
        data[outI + 1] = tmp[1] - tint * 0.55;
        data[outI + 2] = tmp[2] + tint * 0.85;
      }
    }
    return imgData;
  };

  /**
   * 23. Complex-Plane Julia Orbit Trap Warp.
   * Iterates z = z^2 + c across normalized canvas coordinates to warp UVs and inject orbital rings.
   */
  gleech.complexOrbitWarp = function complexOrbitWarp(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var iterations = Math.max(1, Math.min(8, Math.floor(getOpt(options, 'iterations', 4, 4))));
    var zoom = Math.max(0.5, getOpt(options, 'zoom', 1.5, 1.5));
    var cReal = getOpt(options, 'cReal', -0.74, -0.74);
    var cImag = getOpt(options, 'cImag', 0.18, 0.18);
    var colorMix = Math.max(0, Math.min(1, getOpt(options, 'colorMix', 0.35, 0.35)));

    var src = new Uint8ClampedArray(data);
    var halfW = (width - 1) * 0.5 || 1;
    var halfH = (height - 1) * 0.5 || 1;
    var tmp = [0, 0, 0];

    for (var y = 0; y < height; y++) {
      var ny = ((y - halfH) / halfH) * zoom;
      for (var x = 0; x < width; x++) {
        var nx = ((x - halfW) / halfW) * zoom;
        var idx = (y * width + x) * 4;
        var lumaMod = ((src[idx] + src[idx + 1] + src[idx + 2]) / 765 - 0.5) * 0.18;

        var zx = nx, zy = ny;
        var cr = cReal + lumaMod, ci = cImag - lumaMod * 0.7;
        var minDist = 1e6;

        for (var it = 0; it < iterations; it++) {
          var zx2 = zx * zx - zy * zy + cr;
          var zy2 = 2 * zx * zy + ci;
          zx = zx2;
          zy = zy2;
          var d = Math.hypot(zx, zy);
          if (d < minDist) minDist = d;
          if (d > 16) break;
        }

        // Map bounded complex orbit back to wrapped texture UV coordinates
        var u = ((Math.atan2(zy, zx) / (Math.PI * 2) + 0.5) * width + zx * width * 0.12);
        var v = ((minDist * 0.85) * height + zy * height * 0.12);
        u = ((u % width) + width) % width;
        v = ((v % height) + height) % height;

        sampleBilinearRGB(src, width, height, u, v, tmp, 0);
        var trapRing = Math.sin(minDist * 14) * 55 * colorMix;
        data[idx]     = tmp[0] + trapRing;
        data[idx + 1] = tmp[1] + trapRing * Math.cos(zx);
        data[idx + 2] = tmp[2] - trapRing;
      }
    }
    return imgData;
  };

  /* =========================================================================
   * Extended Video Synth, 8-Bit Hardware, Oil-Melt, Fluid & Darkroom Effects
   * ========================================================================= */

  /**
   * 24. Rutt-Etra 3D Scanline Synth.
   * Extrudes horizontal CRT scanlines vertically by brightness with pseudo-3D perspective & phosphor glow.
   */
  gleech.ruttEtraSynth = function ruttEtraSynth(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var lineStep = Math.max(2, Math.min(12, Math.floor(getOpt(options, 'lineStep', 4, 4))));
    var extrude = getOpt(options, 'extrude', 26, 26);
    var skew = getOpt(options, 'skew', 0.14, 0.14);
    var rgbSplit = getOpt(options, 'rgbSplit', true, true);

    var src = new Uint8ClampedArray(data);
    // Clear raster to deep CRT void while retaining alpha
    for (var i = 0; i < data.length; i += 4) {
      data[i] = 4; data[i + 1] = 6; data[i + 2] = 9;
    }

    var cx = (width - 1) * 0.5;
    var depthPx = (extrude / 100) * height * 0.65;

    function plotAdd(px, py, r, g, b) {
      if (px < 0 || px >= width || py < 0 || py >= height) return;
      var idx = (py * width + px) * 4;
      data[idx]     = Math.min(255, data[idx] + r);
      data[idx + 1] = Math.min(255, data[idx + 1] + g);
      data[idx + 2] = Math.min(255, data[idx + 2] + b);
    }

    for (var sy = 0; sy < height; sy += lineStep) {
      var prevX = -1, prevY = -1;
      for (var sx = 0; sx < width; sx++) {
        var sIdx = (sy * width + sx) * 4;
        var lum = (src[sIdx] * 77 + src[sIdx + 1] * 150 + src[sIdx + 2] * 29) / 65280;
        // Isometric / CRT perspective tilt + Z extrusion
        var projX = Math.round(cx + (sx - cx) * (0.86 + 0.14 * (sy / (height || 1))) + (sy - height * 0.5) * skew);
        var projY = Math.round(sy * 0.85 + height * 0.12 - lum * depthPx);

        var r = rgbSplit ? Math.min(255, src[sIdx] * 1.35 + 25) : Math.min(255, lum * 255 + 30);
        var g = rgbSplit ? Math.min(255, src[sIdx + 1] * 1.35 + 35) : Math.min(255, lum * 255 + 55);
        var b = rgbSplit ? Math.min(255, src[sIdx + 2] * 1.35 + 45) : Math.min(255, lum * 255 + 25);

        if (prevX >= 0) {
          var steps = Math.max(1, Math.max(Math.abs(projX - prevX), Math.abs(projY - prevY)));
          for (var st = 0; st <= steps; st++) {
            var t = st / steps;
            var ix = Math.round(prevX + (projX - prevX) * t);
            var iy = Math.round(prevY + (projY - prevY) * t);
            plotAdd(ix, iy, r * 0.85, g * 0.85, b * 0.85);
            if (rgbSplit) {
              plotAdd(ix - 1, iy, r * 0.25, 0, 0);
              plotAdd(ix + 1, iy, 0, 0, b * 0.25);
            }
          }
        } else {
          plotAdd(projX, projY, r, g, b);
        }
        prevX = projX;
        prevY = projY;
      }
    }
    return imgData;
  };

  /**
   * 25. Anamorphic Horizontal Lens Glare & Threshold Streak Bloom.
   * Extracts specular highlights and smears directional cyan/amber anamorphic flares.
   */
  gleech.anamorphicGlare = function anamorphicGlare(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var threshold = getOpt(options, 'threshold', 185, 185);
    var streakRadius = Math.max(4, Math.min(120, Math.floor(getOpt(options, 'streakRadius', 42, 42))));
    var intensity = Math.max(0.2, getOpt(options, 'intensity', 1.35, 1.35));
    var tint = getOpt(options, 'tint', 'cyan', 'cyan');

    var total = width * height;
    var hiR = new Float32Array(total);
    var hiG = new Float32Array(total);
    var hiB = new Float32Array(total);

    for (var p = 0; p < total; p++) {
      var i = p * 4;
      var lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (lum > threshold) {
        var excess = (lum - threshold) / Math.max(1, 255 - threshold);
        var boost = excess * excess * 255;
        hiR[p] = (data[i] / 255) * boost;
        hiG[p] = (data[i + 1] / 255) * boost;
        hiB[p] = (data[i + 2] / 255) * boost;
      }
    }

    var streak = new Float32Array(total * 3);
    // Fast wide horizontal exponential IIR blur (left->right + right->left) in O(W*H)
    var decay = Math.exp(-2.2 / streakRadius);
    for (var y = 0; y < height; y++) {
      var off = y * width;
      var accR = 0, accG = 0, accB = 0;
      for (var x = 0; x < width; x++) {
        var idx = off + x;
        accR = accR * decay + hiR[idx] * (1 - decay);
        accG = accG * decay + hiG[idx] * (1 - decay);
        accB = accB * decay + hiB[idx] * (1 - decay);
        streak[idx * 3]     += accR;
        streak[idx * 3 + 1] += accG;
        streak[idx * 3 + 2] += accB;
      }
      accR = 0; accG = 0; accB = 0;
      for (var x2 = width - 1; x2 >= 0; x2--) {
        var idx2 = off + x2;
        accR = accR * decay + hiR[idx2] * (1 - decay);
        accG = accG * decay + hiG[idx2] * (1 - decay);
        accB = accB * decay + hiB[idx2] * (1 - decay);
        streak[idx2 * 3]     += accR;
        streak[idx2 * 3 + 1] += accG;
        streak[idx2 * 3 + 2] += accB;
      }
    }

    var mulR = tint === 'amber' ? 1.55 : tint === 'magenta' ? 1.45 : 0.45;
    var mulG = tint === 'amber' ? 1.05 : tint === 'magenta' ? 0.45 : 1.15;
    var mulB = tint === 'amber' ? 0.35 : tint === 'magenta' ? 1.55 : 1.75;

    for (var p2 = 0; p2 < total; p2++) {
      var o = p2 * 4, s = p2 * 3;
      var sR = streak[s] * mulR * intensity;
      var sG = streak[s + 1] * mulG * intensity;
      var sB = streak[s + 2] * mulB * intensity;
      // Screen-like highlight composite
      data[o]     = 255 - ((255 - data[o]) * (255 - Math.min(255, sR))) / 255;
      data[o + 1] = 255 - ((255 - data[o + 1]) * (255 - Math.min(255, sG))) / 255;
      data[o + 2] = 255 - ((255 - data[o + 2]) * (255 - Math.min(255, sB))) / 255;
    }
    return imgData;
  };

  /**
   * 26. ZX Spectrum / Teletext 8x8 Attribute Clash.
   * Restricts every 8x8 tile to only two hardware-quantized colors (ink & paper) with Bayer dither.
   */
  gleech.attributeClash = function attributeClash(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var blockSize = Math.max(4, Math.min(24, Math.floor(getOpt(options, 'blockSize', 8, 8))));
    var quantize16 = getOpt(options, 'palette16', true, true);

    var bayer4 = [
      [ 0,  8,  2, 10],
      [12,  4, 14,  6],
      [ 3, 11,  1,  9],
      [15,  7, 13,  5]
    ];

    function snapZX(r, g, b) {
      if (!quantize16) return [r, g, b];
      var bright = Math.max(r, g, b) > 175 ? 255 : 205;
      return [r > 105 ? bright : 0, g > 105 ? bright : 0, b > 105 ? bright : 0];
    }

    for (var by = 0; by < height; by += blockSize) {
      for (var bx = 0; bx < width; bx += blockSize) {
        var minLum = 999, maxLum = -1;
        var darkR = 0, darkG = 0, darkB = 0;
        var lightR = 255, lightG = 255, lightB = 255;

        for (var py = 0; py < blockSize && by + py < height; py++) {
          for (var px = 0; px < blockSize && bx + px < width; px++) {
            var idx = ((by + py) * width + (bx + px)) * 4;
            var r = data[idx], g = data[idx + 1], b = data[idx + 2];
            var lum = r * 0.299 + g * 0.587 + b * 0.114;
            if (lum < minLum) { minLum = lum; darkR = r; darkG = g; darkB = b; }
            if (lum > maxLum) { maxLum = lum; lightR = r; lightG = g; lightB = b; }
          }
        }

        var ink = snapZX(darkR, darkG, darkB);
        var paper = snapZX(lightR, lightG, lightB);
        var span = Math.max(1, maxLum - minLum);

        for (var py2 = 0; py2 < blockSize && by + py2 < height; py2++) {
          for (var px2 = 0; px2 < blockSize && bx + px2 < width; px2++) {
            var idx2 = ((by + py2) * width + (bx + px2)) * 4;
            var lum2 = data[idx2] * 0.299 + data[idx2 + 1] * 0.587 + data[idx2 + 2] * 0.114;
            var norm = (lum2 - minLum) / span;
            var thresh = (bayer4[py2 & 3][px2 & 3] + 0.5) / 16;
            var chosen = norm >= thresh ? paper : ink;
            data[idx2]     = chosen[0];
            data[idx2 + 1] = chosen[1];
            data[idx2 + 2] = chosen[2];
          }
        }
      }
    }
    return imgData;
  };

  // Lazy cached 32x32 Void-and-Cluster Blue-Noise threshold tile
  var cachedBlueNoise = null;
  function getBlueNoise32() {
    if (cachedBlueNoise) return cachedBlueNoise;
    var size = 32, n = size * size;
    // Fast deterministic toroidal farthest-point progressive sequence (blue-noise property)
    var tile = new Uint8Array(n);
    var minD2 = new Float32Array(n);
    minD2.fill(1e9);

    // Seed initial point
    var cur = 0;
    for (var rank = 0; rank < n; rank++) {
      tile[cur] = Math.floor((rank / n) * 256);
      minD2[cur] = -1;
      var cx = cur & 31, cy = cur >> 5;
      var bestIdx = -1, bestDist = -1;
      for (var y = 0; y < size; y++) {
        var dy = Math.abs(y - cy);
        if (dy > 16) dy = 32 - dy;
        for (var x = 0; x < size; x++) {
          var idx = (y << 5) + x;
          if (minD2[idx] < 0) continue;
          var dx = Math.abs(x - cx);
          if (dx > 16) dx = 32 - dx;
          var d2 = dx * dx + dy * dy;
          if (d2 < minD2[idx]) minD2[idx] = d2;
          // Tie-break deterministically with golden-ratio jitter for isotropy
          var score = minD2[idx] + (((idx * 1103515245 + 12345) >>> 16) & 255) * 1e-4;
          if (score > bestDist) { bestDist = score; bestIdx = idx; }
        }
      }
      cur = bestIdx >= 0 ? bestIdx : 0;
    }
    cachedBlueNoise = tile;
    return tile;
  }

  /**
   * 27. Blue-Noise Void-and-Cluster Dithering.
   * Organic stippled quantization using a tiled 32x32 blue-noise threshold matrix.
   */
  gleech.ditherBlueNoise = function ditherBlueNoise(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var color = getOpt(options, 'color', true, true);
    var levels = Math.max(2, Math.min(8, Math.floor(getOpt(options, 'levels', 2, 2))));
    var bn = getBlueNoise32();
    var step = 255 / (levels - 1);

    for (var y = 0; y < height; y++) {
      var bnRow = (y & 31) << 5;
      for (var x = 0; x < width; x++) {
        var idx = (y * width + x) * 4;
        var nVal = bn[bnRow + (x & 31)] / 256 - 0.5;
        if (color) {
          var nG = bn[(((y + 11) & 31) << 5) + ((x + 17) & 31)] / 256 - 0.5;
          var nB = bn[(((y + 23) & 31) << 5) + ((x + 7) & 31)] / 256 - 0.5;
          data[idx]     = Math.max(0, Math.min(255, Math.round((data[idx] + nVal * step) / step) * step));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round((data[idx + 1] + nG * step) / step) * step));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round((data[idx + 2] + nB * step) / step) * step));
        } else {
          var lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
          var q = Math.max(0, Math.min(255, Math.round((lum + nVal * step) / step) * step));
          data[idx] = q; data[idx + 1] = q; data[idx + 2] = q;
        }
      }
    }
    return imgData;
  };

  /**
   * 28. Game Boy DMG / Pocket 4-Shade LCD Matrix.
   * Ordered 4-shade olive/gray/red handheld palette quantization with optional dot-matrix grid.
   */
  gleech.gameBoyLcd = function gameBoyLcd(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var paletteName = getOpt(options, 'palette', 'dmg', 'dmg');
    var pixelSize = Math.max(1, Math.min(8, Math.floor(getOpt(options, 'pixelSize', 2, 2))));
    var grid = getOpt(options, 'grid', true, true);

    var palettes = {
      dmg: [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]],
      pocket: [[28, 32, 24], [84, 92, 74], [156, 168, 138], [216, 224, 196]],
      virtualBoy: [[12, 0, 2], [75, 0, 8], [168, 0, 14], [248, 22, 28]]
    };
    var pal = palettes[paletteName] || palettes.dmg;
    var bayer4 = [
      [ 0,  8,  2, 10],
      [12,  4, 14,  6],
      [ 3, 11,  1,  9],
      [15,  7, 13,  5]
    ];

    var src = new Uint8ClampedArray(data);
    for (var y = 0; y < height; y++) {
      var by = Math.floor(y / pixelSize) * pixelSize;
      var gy = by + (pixelSize >> 1);
      if (gy >= height) gy = height - 1;
      for (var x = 0; x < width; x++) {
        var bx = Math.floor(x / pixelSize) * pixelSize;
        var gx = bx + (pixelSize >> 1);
        if (gx >= width) gx = width - 1;

        var sIdx = (gy * width + gx) * 4;
        var lum = (src[sIdx] * 0.299 + src[sIdx + 1] * 0.587 + src[sIdx + 2] * 0.114) / 255;
        var dither = (bayer4[Math.floor(y / pixelSize) & 3][Math.floor(x / pixelSize) & 3] / 16 - 0.5) * 0.28;
        var shade = Math.max(0, Math.min(3, Math.round((lum + dither) * 3)));
        var col = pal[shade];

        var gap = (grid && pixelSize > 1 && (x % pixelSize === 0 || y % pixelSize === 0)) ? 0.82 : 1.0;
        var outIdx = (y * width + x) * 4;
        data[outIdx]     = col[0] * gap;
        data[outIdx + 1] = col[1] * gap;
        data[outIdx + 2] = col[2] * gap;
      }
    }
    return imgData;
  };

  /**
   * 29. Anisotropic Kuwahara Oil-Melt (Summed-Area Table O(W*H) Accelerated).
   * Picks the lowest-variance quadrant around every pixel, producing glassy acid-paint blocks.
   */
  gleech.kuwaharaOilMelt = function kuwaharaOilMelt(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var radius = Math.max(2, Math.min(10, Math.floor(getOpt(options, 'radius', 4, 4))));
    var passes = Math.max(1, Math.min(3, Math.floor(getOpt(options, 'passes', 1, 1))));

    var sw = width + 1;
    var satSize = sw * (height + 1);
    var satR = new Float64Array(satSize);
    var satG = new Float64Array(satSize);
    var satB = new Float64Array(satSize);
    var satL2 = new Float64Array(satSize);
    var src = new Uint8ClampedArray(data.length);

    function boxSum(sat, x0, y0, x1, y1) {
      return sat[(y1 + 1) * sw + (x1 + 1)] - sat[y0 * sw + (x1 + 1)] - sat[(y1 + 1) * sw + x0] + sat[y0 * sw + x0];
    }

    for (var pass = 0; pass < passes; pass++) {
      src.set(data);
      // Build Summed-Area Tables for R, G, B, and Luma^2
      for (var y = 0; y < height; y++) {
        var rAcc = 0, gAcc = 0, bAcc = 0, l2Acc = 0;
        var rowPrev = y * sw, rowCur = (y + 1) * sw;
        for (var x = 0; x < width; x++) {
          var i = (y * width + x) * 4;
          var r = src[i], g = src[i + 1], b = src[i + 2];
          var lum = r * 0.299 + g * 0.587 + b * 0.114;
          rAcc += r; gAcc += g; bAcc += b; l2Acc += lum * lum;
          satR[rowCur + x + 1]  = satR[rowPrev + x + 1] + rAcc;
          satG[rowCur + x + 1]  = satG[rowPrev + x + 1] + gAcc;
          satB[rowCur + x + 1]  = satB[rowPrev + x + 1] + bAcc;
          satL2[rowCur + x + 1] = satL2[rowPrev + x + 1] + l2Acc;
        }
      }

      for (var y2 = 0; y2 < height; y2++) {
        var yMin = Math.max(0, y2 - radius), yMax = Math.min(height - 1, y2 + radius);
        for (var x2 = 0; x2 < width; x2++) {
          var xMin = Math.max(0, x2 - radius), xMax = Math.min(width - 1, x2 + radius);
          var quads = [
            [xMin, yMin, x2, y2],
            [x2, yMin, xMax, y2],
            [xMin, y2, x2, yMax],
            [x2, y2, xMax, yMax]
          ];

          var bestVar = Infinity, bestR = 0, bestG = 0, bestB = 0;
          for (var q = 0; q < 4; q++) {
            var qx0 = quads[q][0], qy0 = quads[q][1], qx1 = quads[q][2], qy1 = quads[q][3];
            var area = (qx1 - qx0 + 1) * (qy1 - qy0 + 1);
            var sr = boxSum(satR, qx0, qy0, qx1, qy1) / area;
            var sg = boxSum(satG, qx0, qy0, qx1, qy1) / area;
            var sb = boxSum(satB, qx0, qy0, qx1, qy1) / area;
            var meanL = sr * 0.299 + sg * 0.587 + sb * 0.114;
            var meanL2 = boxSum(satL2, qx0, qy0, qx1, qy1) / area;
            var v = meanL2 - meanL * meanL;
            if (v < bestVar) {
              bestVar = v;
              bestR = sr; bestG = sg; bestB = sb;
            }
          }

          var outIdx = (y2 * width + x2) * 4;
          data[outIdx] = bestR; data[outIdx + 1] = bestG; data[outIdx + 2] = bestB;
        }
      }
    }
    return imgData;
  };

  /**
   * 30. Curl-Noise Fluid Marbling (Ebru Liquid Swirl).
   * Advects pixels along a divergenceless smooth trigonometric/hash stream-function curl field.
   */
  gleech.curlFluidMarbling = function curlFluidMarbling(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var scale = Math.max(0.5, getOpt(options, 'scale', 2.4, 2.4));
    var strength = getOpt(options, 'strength', 28, 28);
    var steps = Math.max(1, Math.min(10, Math.floor(getOpt(options, 'steps', 5, 5))));

    // Smooth analytic multi-harmonic stream function psi(u, v) -> guarantees zero divergence
    function psi(u, v) {
      return Math.sin(u * 3.1 + Math.cos(v * 2.7)) * 0.55
           + Math.cos(v * 4.3 - Math.sin(u * 3.7)) * 0.30
           + Math.sin((u + v) * 6.7) * 0.15;
    }

    var stepPx = (strength / steps) * (Math.max(width, height) / 240);
    var src = new Uint8ClampedArray(data);
    var work = new Uint8ClampedArray(data);
    var tmp = [0, 0, 0];
    var eps = 0.015;
    var invDim = scale / Math.max(1, Math.min(width, height));

    for (var s = 0; s < steps; s++) {
      src.set(work);
      for (var y = 0; y < height; y++) {
        var v = y * invDim;
        for (var x = 0; x < width; x++) {
          var u = x * invDim;
          // Curl of scalar potential psi: vx = d(psi)/dy, vy = -d(psi)/dx
          var vx = (psi(u, v + eps) - psi(u, v - eps)) / (2 * eps);
          var vy = -(psi(u + eps, v) - psi(u - eps, v)) / (2 * eps);

          var sx = ((x - vx * stepPx * 0.12) % width + width) % width;
          var sy = ((y - vy * stepPx * 0.12) % height + height) % height;
          sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);
          var idx = (y * width + x) * 4;
          work[idx] = tmp[0]; work[idx + 1] = tmp[1]; work[idx + 2] = tmp[2];
        }
      }
    }
    data.set(work);
    return imgData;
  };

  /**
   * 31. Liquid Chrome & Thin-Film Holographic Iridescence.
   * Converts Sobel luminance gradients into 3D surface normals with Blinn-Phong specular & soap-film spectrum.
   */
  gleech.liquidChrome = function liquidChrome(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var relief = Math.max(0.5, getOpt(options, 'relief', 3.5, 3.5));
    var iridescence = Math.max(0, Math.min(1, getOpt(options, 'iridescence', 0.7, 0.7)));
    var blend = Math.max(0.2, Math.min(1, getOpt(options, 'blend', 0.85, 0.85)));

    var total = width * height;
    var luma = new Float32Array(total);
    for (var p = 0; p < total; p++) {
      var i = p * 4;
      luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) / 65280;
    }

    // Two opposing studio lights
    var l1x = 0.55, l1y = -0.65, l1z = 0.52;
    var l2x = -0.52, l2y = 0.58, l2z = 0.62;

    for (var y = 0; y < height; y++) {
      var ym = y > 0 ? y - 1 : 0, yp = y + 1 < height ? y + 1 : height - 1;
      for (var x = 0; x < width; x++) {
        var xm = x > 0 ? x - 1 : 0, xp = x + 1 < width ? x + 1 : width - 1;
        var gx = (luma[ym * width + xp] + 2 * luma[y * width + xp] + luma[yp * width + xp])
               - (luma[ym * width + xm] + 2 * luma[y * width + xm] + luma[yp * width + xm]);
        var gy = (luma[yp * width + xm] + 2 * luma[yp * width + x] + luma[yp * width + xp])
               - (luma[ym * width + xm] + 2 * luma[ym * width + x] + luma[ym * width + xp]);

        var nx = -gx * relief, ny = -gy * relief, nz = 1.0;
        var invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen; ny *= invLen; nz *= invLen;

        // Metallic env reflection + specular highlights
        var spec1 = Math.pow(Math.max(0, nx * l1x + ny * l1y + nz * l1z), 10);
        var spec2 = Math.pow(Math.max(0, nx * l2x + ny * l2y + nz * l2z), 8);
        var chrome = Math.sin((nx * 1.8 + ny * 1.4 + nz) * Math.PI) * 0.5 + 0.5;
        var baseMetal = (chrome * 0.55 + spec1 * 0.85 + spec2 * 0.55) * 245;

        // Thin-film soap/oil spectral phase from surface tilt
        var phase = (1 - nz) * 9.5 + (nx - ny) * 2.2;
        var irR = (0.5 + 0.5 * Math.cos(phase)) * 255;
        var irG = (0.5 + 0.5 * Math.cos(phase + 2.094)) * 255;
        var irB = (0.5 + 0.5 * Math.cos(phase + 4.188)) * 255;

        var cR = baseMetal * (1 - iridescence * 0.55) + irR * (iridescence * 0.72) + spec1 * 90;
        var cG = baseMetal * (1 - iridescence * 0.55) + irG * (iridescence * 0.72) + spec1 * 90;
        var cB = baseMetal * (1 - iridescence * 0.55) + irB * (iridescence * 0.72) + spec2 * 90;

        var outI = (y * width + x) * 4;
        data[outI]     = data[outI] * (1 - blend) + cR * blend;
        data[outI + 1] = data[outI + 1] * (1 - blend) + cG * blend;
        data[outI + 2] = data[outI + 2] * (1 - blend) + cB * blend;
      }
    }
    return imgData;
  };

  /**
   * 32. Darkroom Sabattier Solarization & Mackie Edge Halos.
   * Reverses tones above threshold with chemical exhaustion glowing Mackie contour lines.
   */
  gleech.solarizeMackie = function solarizeMackie(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var threshold = Math.max(20, Math.min(235, getOpt(options, 'threshold', 128, 128)));
    var mackieGlow = Math.max(0, getOpt(options, 'mackieGlow', 0.85, 0.85));
    var monochrome = getOpt(options, 'monochrome', false, false);

    var total = width * height;
    var luma = new Uint8Array(total);
    for (var p = 0; p < total; p++) {
      var i = p * 4;
      luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    }

    function sabattierCurve(v) {
      return v > threshold ? Math.max(0, 255 - ((v - threshold) * 255) / (255 - threshold)) : (v * 255) / threshold;
    }

    for (var y = 0; y < height; y++) {
      var yu = y > 0 ? y - 1 : 0, yd = y + 1 < height ? y + 1 : height - 1;
      for (var x = 0; x < width; x++) {
        var xl = x > 0 ? x - 1 : 0, xr = x + 1 < width ? x + 1 : width - 1;
        var idx = (y * width + x) * 4;
        var r = data[idx], g = data[idx + 1], b = data[idx + 2];

        // Mackie chemical-exhaustion line: sharp gradient near solarization boundary
        var grad = Math.abs(luma[y * width + xr] - luma[y * width + xl])
                 + Math.abs(luma[yd * width + x] - luma[yu * width + x]);
        var halo = Math.min(180, grad * mackieGlow * 1.4);

        if (monochrome) {
          var s = sabattierCurve(luma[y * width + x]);
          var out = Math.min(255, s + halo);
          data[idx] = out; data[idx + 1] = out * 0.97; data[idx + 2] = out * 0.91;
        } else {
          data[idx]     = Math.min(255, sabattierCurve(r) + halo);
          data[idx + 1] = Math.min(255, sabattierCurve(g) + halo * 0.92);
          data[idx + 2] = Math.min(255, sabattierCurve(b) + halo * 1.05);
        }
      }
    }
    return imgData;
  };

  /* =========================================================================
   * Conformal Maps, PDEs, Integral Transforms, Voronoi/Sierpinski Sorts & Retro HW
   * ========================================================================= */

  /**
   * 33. Conformal Log-Polar Droste Spiral & Mobius Twist.
   * Maps pixel coordinates through w = alpha * ln(z) into an Escher-style infinite Droste spiral.
   */
  gleech.conformalDroste = function conformalDroste(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var innerRatio = Math.max(0.15, Math.min(0.65, getOpt(options, 'innerRatio', 0.35, 0.35)));
    var twist = getOpt(options, 'twist', 1, 1);
    var zoomShift = getOpt(options, 'zoomShift', 0.25, 0.25);

    var src = new Uint8ClampedArray(data);
    var cx = (width - 1) * 0.5, cy = (height - 1) * 0.5;
    var outerR = Math.min(cx, cy) * 0.92 || 1;
    var innerR = outerR * innerRatio;
    var logPeriod = Math.log(outerR / innerR) || 1;
    // Conformal Escher twist angle: tan(phi) = twist * logPeriod / (2*pi)
    var angle = Math.atan((twist * logPeriod) / (Math.PI * 2));
    var cosA = Math.cos(angle), sinA = Math.sin(angle);
    var scale = cosA;
    var tmp = [0, 0, 0];

    for (var y = 0; y < height; y++) {
      var dy = y - cy;
      for (var x = 0; x < width; x++) {
        var dx = x - cx;
        var r = Math.hypot(dx, dy);
        if (r < 0.5) r = 0.5;
        var theta = Math.atan2(dy, dx);
        var u = Math.log(r / innerR);
        var v = theta;

        // Complex conformal rotation & scaling in log-polar space
        var ur = (u * cosA - v * sinA) * scale + zoomShift * logPeriod;
        var vr = (u * sinA + v * cosA) * scale;

        // Wrap radial band infinitely into [0, logPeriod)
        var modU = ((ur % logPeriod) + logPeriod) % logPeriod;
        var finalR = innerR * Math.exp(modU);

        var sx = Math.max(0, Math.min(width - 1, cx + finalR * Math.cos(vr)));
        var sy = Math.max(0, Math.min(height - 1, cy + finalR * Math.sin(vr)));
        sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);
        var idx = (y * width + x) * 4;
        data[idx] = tmp[0]; data[idx + 1] = tmp[1]; data[idx + 2] = tmp[2];
      }
    }
    return imgData;
  };

  /**
   * 34. Coxeter Kaleidoscope Mirror Folding (Dihedral / p6m Symmetry).
   * Repeatedly reflects polar coordinates into a fundamental crystal wedge.
   */
  gleech.kaleidoscopeFold = function kaleidoscopeFold(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mirrors = Math.max(2, Math.min(16, Math.floor(getOpt(options, 'mirrors', 6, 6))));
    var rotateDeg = getOpt(options, 'rotate', 15, 15) * (Math.PI / 180);
    var zoom = Math.max(0.4, Math.min(2.5, getOpt(options, 'zoom', 1.0, 1.0)));

    var src = new Uint8ClampedArray(data);
    var cx = (width - 1) * 0.5, cy = (height - 1) * 0.5;
    var sector = (Math.PI * 2) / mirrors;
    var halfSector = sector * 0.5;
    var tmp = [0, 0, 0];

    for (var y = 0; y < height; y++) {
      var dy = y - cy;
      for (var x = 0; x < width; x++) {
        var dx = x - cx;
        var r = Math.hypot(dx, dy) / zoom;
        var ang = Math.atan2(dy, dx) + rotateDeg;
        ang = ((ang % sector) + sector) % sector;
        if (ang > halfSector) ang = sector - ang;
        ang += rotateDeg * 0.5;

        var sx = ((cx + r * Math.cos(ang)) % width + width) % width;
        var sy = ((cy + r * Math.sin(ang)) % height + height) % height;
        sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);
        var idx = (y * width + x) * 4;
        data[idx] = tmp[0]; data[idx + 1] = tmp[1]; data[idx + 2] = tmp[2];
      }
    }
    return imgData;
  };

  /**
   * 35. 2D Damped Wave Equation Interference & Water Caustics.
   * Evolves acoustic ripples seeded from image contours and refracts colors through the wave surface.
   */
  gleech.waveCaustics = function waveCaustics(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var steps = Math.max(4, Math.min(40, Math.floor(getOpt(options, 'steps', 16, 16))));
    var refract = Math.max(1, getOpt(options, 'refract', 18, 18));
    var damping = Math.max(0.85, Math.min(0.995, getOpt(options, 'damping', 0.96, 0.96)));

    var total = width * height;
    var uPrev = new Float32Array(total);
    var uCur = new Float32Array(total);
    var uNext = new Float32Array(total);

    // Seed wave height from high-frequency Sobel edges
    for (var y = 1; y < height - 1; y++) {
      for (var x = 1; x < width - 1; x++) {
        var iC = (y * width + x) * 4, iL = iC - 4, iU = iC - width * 4;
        var lC = data[iC] * 0.3 + data[iC + 1] * 0.59 + data[iC + 2] * 0.11;
        var lL = data[iL] * 0.3 + data[iL + 1] * 0.59 + data[iL + 2] * 0.11;
        var lU = data[iU] * 0.3 + data[iU + 1] * 0.59 + data[iU + 2] * 0.11;
        var edge = Math.abs(lC - lL) + Math.abs(lC - lU);
        if (edge > 24) {
          uCur[y * width + x] = edge * 0.65;
          uPrev[y * width + x] = edge * 0.35;
        }
      }
    }

    var c2 = 0.24;
    for (var s = 0; s < steps; s++) {
      for (var y2 = 1; y2 < height - 1; y2++) {
        var row = y2 * width;
        for (var x2 = 1; x2 < width - 1; x2++) {
          var p = row + x2;
          var lap = uCur[p - 1] + uCur[p + 1] + uCur[p - width] + uCur[p + width] - 4 * uCur[p];
          uNext[p] = (2 * uCur[p] - uPrev[p] + c2 * lap) * damping;
        }
      }
      var tmpArr = uPrev; uPrev = uCur; uCur = uNext; uNext = tmpArr;
    }

    var src = new Uint8ClampedArray(data);
    var tmp = [0, 0, 0];
    for (var y3 = 0; y3 < height; y3++) {
      var yu = y3 > 0 ? y3 - 1 : 0, yd = y3 + 1 < height ? y3 + 1 : height - 1;
      for (var x3 = 0; x3 < width; x3++) {
        var xl = x3 > 0 ? x3 - 1 : 0, xr = x3 + 1 < width ? x3 + 1 : width - 1;
        var idx = y3 * width + x3;
        var gx = (uCur[y3 * width + xr] - uCur[y3 * width + xl]) * 0.08 * refract;
        var gy = (uCur[yd * width + x3] - uCur[yu * width + x3]) * 0.08 * refract;
        var sx = Math.max(0, Math.min(width - 1, x3 + gx));
        var sy = Math.max(0, Math.min(height - 1, y3 + gy));
        sampleBilinearRGB(src, width, height, sx, sy, tmp, 0);

        // Specular caustic sparkle where wave curvature focuses light
        var caustic = Math.max(0, uCur[idx] * 1.15);
        var outI = idx * 4;
        data[outI]     = tmp[0] + caustic * 0.75;
        data[outI + 1] = tmp[1] + caustic * 0.95;
        data[outI + 2] = tmp[2] + caustic * 1.15;
      }
    }
    return imgData;
  };

  /**
   * 36. Perona-Malik Edge-Stopping Anisotropic Diffusion.
   * Smooths flat interiors into porcelain silk while keeping high-contrast contours razor-sharp.
   */
  gleech.peronaMalikDiffusion = function peronaMalikDiffusion(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var steps = Math.max(2, Math.min(30, Math.floor(getOpt(options, 'steps', 12, 12))));
    var kappa = Math.max(5, getOpt(options, 'kappa', 28, 28));
    var lambda = 0.22;
    var invK2 = 1 / (kappa * kappa);

    var total = width * height;
    var cur = new Float32Array(total * 3);
    var nxt = new Float32Array(total * 3);
    for (var p = 0; p < total; p++) {
      var i = p * 4;
      cur[p * 3] = data[i]; cur[p * 3 + 1] = data[i + 1]; cur[p * 3 + 2] = data[i + 2];
    }

    for (var s = 0; s < steps; s++) {
      for (var y = 0; y < height; y++) {
        var ym = y > 0 ? y - 1 : 0, yp = y + 1 < height ? y + 1 : height - 1;
        for (var x = 0; x < width; x++) {
          var xm = x > 0 ? x - 1 : 0, xp = x + 1 < width ? x + 1 : width - 1;
          var pC = (y * width + x) * 3;
          var pN = (ym * width + x) * 3, pS = (yp * width + x) * 3;
          var pW = (y * width + xm) * 3, pE = (y * width + xp) * 3;

          for (var ch = 0; ch < 3; ch++) {
            var v = cur[pC + ch];
            var dN = cur[pN + ch] - v, dS = cur[pS + ch] - v;
            var dW = cur[pW + ch] - v, dE = cur[pE + ch] - v;
            var cN = Math.exp(-(dN * dN) * invK2);
            var cS = Math.exp(-(dS * dS) * invK2);
            var cW = Math.exp(-(dW * dW) * invK2);
            var cE = Math.exp(-(dE * dE) * invK2);
            nxt[pC + ch] = v + lambda * (cN * dN + cS * dS + cW * dW + cE * dE);
          }
        }
      }
      var swp = cur; cur = nxt; nxt = swp;
    }

    for (var p2 = 0; p2 < total; p2++) {
      var i2 = p2 * 4;
      data[i2]     = cur[p2 * 3];
      data[i2 + 1] = cur[p2 * 3 + 1];
      data[i2 + 2] = cur[p2 * 3 + 2];
    }
    return imgData;
  };

  /**
   * 37. Line Integral Convolution (LIC) Brushed Flow.
   * Integrates color and synthetic grain forward/backward along smoothed contour tangent streamlines.
   */
  gleech.lineIntegralConv = function lineIntegralConv(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var steps = Math.max(3, Math.min(20, Math.floor(getOpt(options, 'length', 9, 9))));
    var grain = Math.max(0, Math.min(1, getOpt(options, 'grain', 0.35, 0.35)));

    var total = width * height;
    var luma = new Float32Array(total);
    var vx = new Float32Array(total), vy = new Float32Array(total);
    var sx = new Float32Array(total), sy = new Float32Array(total);
    var tmp = new Float32Array(total);

    for (var p = 0; p < total; p++) {
      var i = p * 4;
      luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    }

    for (var y = 0; y < height; y++) {
      var ym = y > 0 ? y - 1 : 0, yp = y + 1 < height ? y + 1 : height - 1;
      for (var x = 0; x < width; x++) {
        var xm = x > 0 ? x - 1 : 0, xp = x + 1 < width ? x + 1 : width - 1;
        var gx = -luma[ym * width + xm] - 2 * luma[y * width + xm] - luma[yp * width + xm]
                 +luma[ym * width + xp] + 2 * luma[y * width + xp] + luma[yp * width + xp];
        var gy = -luma[ym * width + xm] - 2 * luma[ym * width + x] - luma[ym * width + xp]
                 +luma[yp * width + xm] + 2 * luma[yp * width + x] + luma[yp * width + xp];
        var idx = y * width + x;
        vx[idx] = -gy + 12;
        vy[idx] = gx;
      }
    }
    boxBlurFloat(vx, sx, tmp, width, height, 2);
    boxBlurFloat(vy, sy, tmp, width, height, 2);

    var src = new Uint8ClampedArray(data);
    for (var y2 = 0; y2 < height; y2++) {
      for (var x2 = 0; x2 < width; x2++) {
        var accR = 0, accG = 0, accB = 0, accN = 0, wSum = 0;
        for (var dir = -1; dir <= 1; dir += 2) {
          var cx = x2, cy = y2;
          for (var st = 0; st < steps; st++) {
            var ix = Math.max(0, Math.min(width - 1, Math.round(cx)));
            var iy = Math.max(0, Math.min(height - 1, Math.round(cy)));
            var pIdx = iy * width + ix;
            var w = 1 - st / (steps + 1);
            var sI = pIdx * 4;
            accR += src[sI] * w; accG += src[sI + 1] * w; accB += src[sI + 2] * w;
            // Deterministic white-noise grain along streamlines creates tactile charcoal/brush fibers
            var nHash = (((ix * 374761393 + iy * 668265263) ^ ((ix * iy) << 3)) >>> 0) & 255;
            accN += nHash * w;
            wSum += w;

            var fx = sx[pIdx], fy = sy[pIdx];
            var mag = Math.hypot(fx, fy) || 1;
            cx += (fx / mag) * dir * 1.1;
            cy += (fy / mag) * dir * 1.1;
          }
        }
        var oIdx = (y2 * width + x2) * 4;
        var gMod = (accN / wSum - 128) * grain * 1.3;
        data[oIdx]     = accR / wSum + gMod;
        data[oIdx + 1] = accG / wSum + gMod;
        data[oIdx + 2] = accB / wSum + gMod;
      }
    }
    return imgData;
  };

  /**
   * 38. Physarum Slime-Mold Chemotactic Vascular Trails.
   * Simulated biological slime-mold agents steer toward bright/edged pixels and weave glowing networks.
   */
  gleech.physarumSlime = function physarumSlime(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var numAgents = Math.max(200, Math.min(6000, Math.floor(getOpt(options, 'agents', 2400, 2400))));
    var steps = Math.max(4, Math.min(35, Math.floor(getOpt(options, 'steps', 18, 18))));
    var tint = getOpt(options, 'tint', 'bioluminescent', 'bioluminescent');

    var total = width * height;
    var attract = new Float32Array(total);
    var trail = new Float32Array(total);
    var nextTrail = new Float32Array(total);

    for (var p = 0; p < total; p++) {
      var i = p * 4;
      attract[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) / 65280;
    }

    var ax = new Float32Array(numAgents);
    var ay = new Float32Array(numAgents);
    var aa = new Float32Array(numAgents);
    for (var a = 0; a < numAgents; a++) {
      ax[a] = Math.random() * width;
      ay[a] = Math.random() * height;
      aa[a] = Math.random() * Math.PI * 2;
    }

    var sensorAngle = 0.45, sensorDist = 6.0, turnSpeed = 0.42, moveSpeed = 1.45;
    function sense(x, y) {
      var ix = ((x | 0) % width + width) % width;
      var iy = ((y | 0) % height + height) % height;
      var idx = iy * width + ix;
      return trail[idx] * 0.75 + attract[idx] * 0.65;
    }

    for (var s = 0; s < steps; s++) {
      for (var k = 0; k < numAgents; k++) {
        var x = ax[k], y = ay[k], ang = aa[k];
        var f = sense(x + Math.cos(ang) * sensorDist, y + Math.sin(ang) * sensorDist);
        var l = sense(x + Math.cos(ang - sensorAngle) * sensorDist, y + Math.sin(ang - sensorAngle) * sensorDist);
        var r = sense(x + Math.cos(ang + sensorAngle) * sensorDist, y + Math.sin(ang + sensorAngle) * sensorDist);

        if (f > l && f > r) { /* stay */ }
        else if (f < l && f < r) ang += (Math.random() - 0.5) * 2 * turnSpeed;
        else if (l > r) ang -= turnSpeed;
        else if (r > l) ang += turnSpeed;

        x = ((x + Math.cos(ang) * moveSpeed) % width + width) % width;
        y = ((y + Math.sin(ang) * moveSpeed) % height + height) % height;
        ax[k] = x; ay[k] = y; aa[k] = ang;
        trail[(y | 0) * width + (x | 0)] = Math.min(2.0, trail[(y | 0) * width + (x | 0)] + 0.55);
      }

      // Fast 3x3 trail diffusion + evaporation
      for (var y2 = 0; y2 < height; y2++) {
        var ym = y2 > 0 ? y2 - 1 : height - 1, yp = y2 + 1 < height ? y2 + 1 : 0;
        for (var x2 = 0; x2 < width; x2++) {
          var xm = x2 > 0 ? x2 - 1 : width - 1, xp = x2 + 1 < width ? x2 + 1 : 0;
          var sum = trail[ym * width + xm] + trail[ym * width + x2] + trail[ym * width + xp]
                  + trail[y2 * width + xm] + trail[y2 * width + x2] + trail[y2 * width + xp]
                  + trail[yp * width + xm] + trail[yp * width + x2] + trail[yp * width + xp];
          nextTrail[y2 * width + x2] = (sum / 9) * 0.88;
        }
      }
      var swp = trail; trail = nextTrail; nextTrail = swp;
    }

    for (var p2 = 0; p2 < total; p2++) {
      var t = Math.min(1, trail[p2] * 0.95);
      var i2 = p2 * 4;
      if (tint === 'gold') {
        data[i2]     = data[i2] * (1 - t * 0.4) + t * 255;
        data[i2 + 1] = data[i2 + 1] * (1 - t * 0.4) + t * 205;
        data[i2 + 2] = data[i2 + 2] * (1 - t * 0.5) + t * 40;
      } else if (tint === 'invert') {
        data[i2]     = data[i2] * (1 - t) + (255 - data[i2]) * t;
        data[i2 + 1] = data[i2 + 1] * (1 - t) + (255 - data[i2 + 1]) * t;
        data[i2 + 2] = data[i2 + 2] * (1 - t) + (255 - data[i2 + 2]) * t;
      } else {
        data[i2]     = data[i2] * (1 - t * 0.35) + t * 45;
        data[i2 + 1] = data[i2 + 1] * (1 - t * 0.35) + t * 250;
        data[i2 + 2] = data[i2 + 2] * (1 - t * 0.35) + t * 195;
      }
    }
    return imgData;
  };

  /**
   * 39. Dielectric Breakdown / Lichtenberg Fractal Lightning.
   * Grows branching electrical fracture paths toward dark regions from bright highlight seeds.
   */
  gleech.lichtenbergArcs = function lichtenbergArcs(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var bolts = Math.max(1, Math.min(16, Math.floor(getOpt(options, 'bolts', 6, 6))));
    var branches = Math.max(10, Math.min(250, Math.floor(getOpt(options, 'branches', 90, 90))));
    var color = getOpt(options, 'color', 'electricCyan', 'electricCyan');

    var total = width * height;
    var glow = new Float32Array(total);

    function drawSegment(x0, y0, x1, y1, energy) {
      var steps = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
      for (var st = 0; st <= steps; st++) {
        var px = Math.round(x0 + (x1 - x0) * (st / steps));
        var py = Math.round(y0 + (y1 - y0) * (st / steps));
        if (px < 0 || px >= width || py < 0 || py >= height) continue;
        glow[py * width + px] = Math.max(glow[py * width + px], energy);
        if (px + 1 < width) glow[py * width + px + 1] = Math.max(glow[py * width + px + 1], energy * 0.45);
        if (py + 1 < height) glow[(py + 1) * width + px] = Math.max(glow[(py + 1) * width + px], energy * 0.45);
      }
    }

    for (var b = 0; b < bolts; b++) {
      // Pick bright candidate start pixel
      var bestX = randFloor(width), bestY = randFloor(height), bestLum = -1;
      for (var t = 0; t < 16; t++) {
        var cx = randFloor(width), cy = randFloor(height);
        var i = (cy * width + cx) * 4;
        var lum = data[i] + data[i + 1] + data[i + 2];
        if (lum > bestLum) { bestLum = lum; bestX = cx; bestY = cy; }
      }

      var queue = [[bestX, bestY, Math.random() * Math.PI * 2, 1.0]];
      for (var s = 0; s < branches && queue.length > 0; s++) {
        var node = queue.pop();
        var x = node[0], y = node[1], ang = node[2], energy = node[3];
        if (energy < 0.12) continue;

        // Steer slightly toward darkest neighbor (least electrical resistance)
        var bestAng = ang;
        var bestScore = Infinity;
        var stepLen = 3 + randFloor(Math.max(2, Math.floor(Math.min(width, height) * 0.08)));
        for (var cand = -2; cand <= 2; cand++) {
          var a = ang + cand * 0.42 + (Math.random() - 0.5) * 0.25;
          var nx = Math.round(x + Math.cos(a) * stepLen);
          var ny = Math.round(y + Math.sin(a) * stepLen);
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          var ni = (ny * width + nx) * 4;
          var lumN = (data[ni] + data[ni + 1] + data[ni + 2]) * 0.333 + Math.random() * 85;
          if (lumN < bestScore) { bestScore = lumN; bestAng = a; }
        }

        var ex = Math.max(0, Math.min(width - 1, Math.round(x + Math.cos(bestAng) * stepLen)));
        var ey = Math.max(0, Math.min(height - 1, Math.round(y + Math.sin(bestAng) * stepLen)));
        drawSegment(x, y, ex, ey, energy);
        queue.push([ex, ey, bestAng, energy * 0.93]);
        if (Math.random() < 0.34 && queue.length < 32) {
          queue.push([ex, ey, bestAng + (coinToss() ? 0.65 : -0.65), energy * 0.72]);
        }
      }
    }

    for (var p = 0; p < total; p++) {
      var g = glow[p];
      if (g <= 0.01) continue;
      var o = p * 4;
      if (color === 'violetPlasma') {
        data[o]     = Math.min(255, data[o] + g * 220);
        data[o + 1] = Math.min(255, data[o + 1] + g * 120);
        data[o + 2] = Math.min(255, data[o + 2] + g * 255);
      } else if (color === 'amberArc') {
        data[o]     = Math.min(255, data[o] + g * 255);
        data[o + 1] = Math.min(255, data[o + 1] + g * 185);
        data[o + 2] = Math.min(255, data[o + 2] + g * 75);
      } else {
        data[o]     = Math.min(255, data[o] + g * 130);
        data[o + 1] = Math.min(255, data[o + 1] + g * 235);
        data[o + 2] = Math.min(255, data[o + 2] + g * 255);
      }
    }
    return imgData;
  };

  /**
   * 40. CT Scan Radon Sinogram & Filtered Backprojection Corruptor.
   * Projects channels along sparse X-ray angles, corrupts sinogram strips, and backprojects ghosts.
   */
  gleech.radonSinogram = function radonSinogram(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var numAngles = Math.max(8, Math.min(48, Math.floor(getOpt(options, 'angles', 20, 20))));
    var corruptBands = Math.max(0, Math.min(10, Math.floor(getOpt(options, 'corruptBands', 4, 4))));
    var mix = Math.max(0.2, Math.min(1.0, getOpt(options, 'mix', 0.72, 0.72)));

    var cx = (width - 1) * 0.5, cy = (height - 1) * 0.5;
    var diag = Math.ceil(Math.hypot(width, height));
    var halfDiag = diag * 0.5;
    var numBins = diag + 2;

    var sinogram = new Float32Array(numAngles * numBins * 3);
    var counts = new Int32Array(numAngles * numBins);
    var cosT = new Float32Array(numAngles), sinT = new Float32Array(numAngles);

    for (var a = 0; a < numAngles; a++) {
      var th = (a / numAngles) * Math.PI;
      cosT[a] = Math.cos(th);
      sinT[a] = Math.sin(th);
    }

    // Forward Radon Transform (projection accumulation)
    for (var y = 0; y < height; y++) {
      var dy = y - cy;
      for (var x = 0; x < width; x++) {
        var dx = x - cx;
        var i = (y * width + x) * 4;
        var r = data[i], g = data[i + 1], b = data[i + 2];
        for (var a2 = 0; a2 < numAngles; a2++) {
          var rho = Math.round(dx * cosT[a2] + dy * sinT[a2] + halfDiag);
          if (rho < 0 || rho >= numBins) continue;
          var sIdx = a2 * numBins + rho;
          sinogram[sIdx * 3]     += r;
          sinogram[sIdx * 3 + 1] += g;
          sinogram[sIdx * 3 + 2] += b;
          counts[sIdx]++;
        }
      }
    }

    // Mean projection + optional ramp high-pass edge boost + dropped sinogram slice fault
    for (var a3 = 0; a3 < numAngles; a3++) {
      for (var bin = 0; bin < numBins; bin++) {
        var idx = a3 * numBins + bin;
        var c = counts[idx] || 1;
        sinogram[idx * 3]     /= c;
        sinogram[idx * 3 + 1] /= c;
        sinogram[idx * 3 + 2] /= c;
      }
    }

    for (var cb = 0; cb < corruptBands; cb++) {
      var badA = randFloor(numAngles);
      var shift = randRange(4, Math.max(6, Math.floor(numBins * 0.15)));
      var base = badA * numBins;
      for (var bin2 = numBins - 1; bin2 >= shift; bin2--) {
        var dstI = (base + bin2) * 3, srcI = (base + bin2 - shift) * 3;
        sinogram[dstI]     = sinogram[srcI] * 1.35;
        sinogram[dstI + 1] = sinogram[srcI + 1] * 0.75;
        sinogram[dstI + 2] = sinogram[srcI + 2] * 1.45;
      }
    }

    // Backproject from Radon domain back to 2D
    var invA = 1 / numAngles;
    for (var y2 = 0; y2 < height; y2++) {
      var dy2 = y2 - cy;
      for (var x2 = 0; x2 < width; x2++) {
        var dx2 = x2 - cx;
        var accR = 0, accG = 0, accB = 0;
        for (var a4 = 0; a4 < numAngles; a4++) {
          var rho2 = Math.round(dx2 * cosT[a4] + dy2 * sinT[a4] + halfDiag);
          if (rho2 < 0 || rho2 >= numBins) continue;
          var sIdx2 = (a4 * numBins + rho2) * 3;
          accR += sinogram[sIdx2];
          accG += sinogram[sIdx2 + 1];
          accB += sinogram[sIdx2 + 2];
        }
        var o = (y2 * width + x2) * 4;
        // Stretch tomographic contrast around midtone
        var bpR = (accR * invA - 128) * 2.1 + 128;
        var bpG = (accG * invA - 128) * 2.1 + 128;
        var bpB = (accB * invA - 128) * 2.1 + 128;
        data[o]     = data[o] * (1 - mix) + bpR * mix;
        data[o + 1] = data[o + 1] * (1 - mix) + bpG * mix;
        data[o + 2] = data[o + 2] * (1 - mix) + bpB * mix;
      }
    }
    return imgData;
  };

  /**
   * 41. Banknote Guilloche & Flow Crosshatch Engraving.
   * Renders sinusoidal undulating engraving lines whose thickness and crosshatch track brightness.
   */
  gleech.guillocheEngrave = function guillocheEngrave(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var lineFreq = Math.max(0.4, getOpt(options, 'frequency', 1.4, 1.4));
    var crosshatch = getOpt(options, 'crosshatch', true, true);
    var colorTint = getOpt(options, 'colorTint', false, false);

    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var i = (y * width + x) * 4;
        var lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) / 65280;

        // Primary undulating guilloche line modulated by image brightness
        var phase1 = (y * 0.8 + x * 0.25 + Math.sin(x * 0.08 + lum * 2.5) * 3.0) * lineFreq;
        var wave1 = Math.sin(phase1) * 0.5 + 0.5;
        var ink = wave1 < (1 - lum * 0.92) ? 0 : 1;

        if (crosshatch && lum < 0.45) {
          var phase2 = (x * 0.8 - y * 0.3 + Math.cos(y * 0.08) * 2.5) * lineFreq;
          var wave2 = Math.sin(phase2) * 0.5 + 0.5;
          if (wave2 < (0.52 - lum)) ink = 0;
        }

        if (colorTint) {
          data[i]     = ink ? Math.min(255, data[i] * 0.55 + 125) : data[i] * 0.25;
          data[i + 1] = ink ? Math.min(255, data[i + 1] * 0.55 + 125) : data[i + 1] * 0.25;
          data[i + 2] = ink ? Math.min(255, data[i + 2] * 0.55 + 115) : data[i + 2] * 0.25;
        } else {
          // Currency parchment paper & deep engraving ink
          data[i]     = ink ? 242 : 18;
          data[i + 1] = ink ? 236 : 28;
          data[i + 2] = ink ? 216 : 24;
        }
      }
    }
    return imgData;
  };

  /**
   * 42. OkLCh Perceptual Harmonic Palette Quantizer.
   * Converts sRGB -> OkLab -> OkLCh and snaps hues to golden/triadic/complementary harmonic attractors.
   */
  gleech.oklchHarmonizer = function oklchHarmonizer(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var harmony = getOpt(options, 'harmony', 'triadic', 'triadic');
    var baseHueDeg = getOpt(options, 'baseHue', 25, 25);
    var chromaBoost = Math.max(0.2, getOpt(options, 'chromaBoost', 1.45, 1.45));

    var baseRad = baseHueDeg * (Math.PI / 180);
    var attractors;
    if (harmony === 'complementary') attractors = [baseRad, baseRad + Math.PI];
    else if (harmony === 'golden') attractors = [baseRad, baseRad + 2.39996, baseRad + 4.79992, baseRad + 0.9167];
    else if (harmony === 'split') attractors = [baseRad, baseRad + 2.61799, baseRad - 2.61799];
    else attractors = [baseRad, baseRad + (Math.PI * 2) / 3, baseRad + (Math.PI * 4) / 3];

    function srgbToLin(c) {
      c /= 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    function linToSrgb(c) {
      c = Math.max(0, Math.min(1, c));
      var s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      return Math.round(s * 255);
    }

    for (var i = 0; i < data.length; i += 4) {
      var r = srgbToLin(data[i]), g = srgbToLin(data[i + 1]), b = srgbToLin(data[i + 2]);
      // Linear sRGB -> OkLab (Bjorn Ottosson)
      var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
      var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
      var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

      var L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
      var a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
      var bO = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;

      var C = Math.hypot(a, bO) * chromaBoost;
      var h = Math.atan2(bO, a);

      // Snap hue softly/tightly toward nearest harmonic attractor
      var bestH = attractors[0], bestDist = 999;
      for (var k = 0; k < attractors.length; k++) {
        var diff = Math.atan2(Math.sin(attractors[k] - h), Math.cos(attractors[k] - h));
        if (Math.abs(diff) < bestDist) { bestDist = Math.abs(diff); bestH = attractors[k]; }
      }
      // Pull neutrals into subtle harmonic tint too
      if (C < 0.04) C = 0.045 * chromaBoost;
      var na = C * Math.cos(bestH);
      var nb = C * Math.sin(bestH);

      var l_ = L + 0.3963377774 * na + 0.2158037573 * nb;
      var m_ = L - 0.1055613458 * na - 0.0638541728 * nb;
      var s_ = L - 0.0894841775 * na - 1.2914855480 * nb;

      var l3 = l_ * l_ * l_, m3 = m_ * m_ * m_, s3 = s_ * s_ * s_;
      data[i]     = linToSrgb(+4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3);
      data[i + 1] = linToSrgb(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3);
      data[i + 2] = linToSrgb(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3);
    }
    return imgData;
  };

  /**
   * 43. Voronoi Crystalline Pixel Sort (Jump-Flood Tessellated Sort).
   * Partitions image into Voronoi polygons via JFA and sorts pixels inside each crystal cell.
   */
  gleech.voronoiPixelSort = function voronoiPixelSort(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var cells = Math.max(8, Math.min(300, Math.floor(getOpt(options, 'cells', 48, 48))));
    var axis = getOpt(options, 'axis', 'radial', 'radial');
    var sortMethod = getSortMethodOpt(options, 'perCell');
    var reverse = getOpt(options, 'reverse', false, false);

    var total = width * height;
    var u32 = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);
    var luma = computeLumaFloat(data, total);

    var seedX = new Int32Array(cells), seedY = new Int32Array(cells);
    var owner = new Int32Array(total);
    owner.fill(-1);
    for (var c = 0; c < cells; c++) {
      seedX[c] = randFloor(width);
      seedY[c] = randFloor(height);
      owner[seedY[c] * width + seedX[c]] = c;
    }

    var maxDim = Math.max(width, height);
    var step = 1; while (step * 2 < maxDim) step <<= 1;
    var nextOwner = new Int32Array(total);
    while (step >= 1) {
      nextOwner.set(owner);
      for (var y = 0; y < height; y++) {
        for (var x = 0; x < width; x++) {
          var pIdx = y * width + x;
          var best = owner[pIdx];
          var bestD = best >= 0 ? ((x - seedX[best]) * (x - seedX[best]) + (y - seedY[best]) * (y - seedY[best])) : Infinity;
          for (var ny = -1; ny <= 1; ny++) {
            var sy = y + ny * step;
            if (sy < 0 || sy >= height) continue;
            for (var nx = -1; nx <= 1; nx++) {
              if (nx === 0 && ny === 0) continue;
              var sx = x + nx * step;
              if (sx < 0 || sx >= width) continue;
              var cand = owner[sy * width + sx];
              if (cand < 0) continue;
              var dx = x - seedX[cand], dy = y - seedY[cand];
              var d = dx * dx + dy * dy;
              if (d < bestD) { bestD = d; best = cand; }
            }
          }
          nextOwner[pIdx] = best;
        }
      }
      owner.set(nextOwner);
      step >>= 1;
    }

    var counts = new Int32Array(cells);
    for (var p2 = 0; p2 < total; p2++) if (owner[p2] >= 0) counts[owner[p2]]++;
    var offsets = new Int32Array(cells + 1);
    for (var c2 = 0; c2 < cells; c2++) offsets[c2 + 1] = offsets[c2] + counts[c2];
    var cellPixels = new Int32Array(total);
    var cursor = new Int32Array(offsets);
    for (var p3 = 0; p3 < total; p3++) {
      var o = owner[p3];
      if (o >= 0) cellPixels[cursor[o]++] = p3;
    }

    var maxCell = 0;
    for (var c3 = 0; c3 < cells; c3++) if (counts[c3] > maxCell) maxCell = counts[c3];
    var sortScratch = createSortScratch(maxCell);
    var cellAxes = ['radial', 'spiral', 'vertical', 'horizontal'];

    for (var c4 = 0; c4 < cells; c4++) {
      var cnt = counts[c4];
      if (cnt < 3) continue;
      var base = offsets[c4];
      var slice = cellPixels.subarray(base, base + cnt);
      var cellAxis = axis === 'perCell' ? cellAxes[c4 & 3] : axis;

      if (cellAxis === 'radial' || cellAxis === 'spiral') {
        var cx = seedX[c4], cy = seedY[c4];
        var orderArr = new Array(cnt);
        for (var k = 0; k < cnt; k++) orderArr[k] = slice[k];
        orderArr.sort(function(pa, pb) {
          var xa = pa % width, ya = (pa / width) | 0;
          var xb = pb % width, yb = (pb / width) | 0;
          if (cellAxis === 'spiral') {
            return Math.atan2(ya - cy, xa - cx) - Math.atan2(yb - cy, xb - cx);
          }
          return ((xa - cx) * (xa - cx) + (ya - cy) * (ya - cy)) - ((xb - cx) * (xb - cx) + (yb - cy) * (yb - cy));
        });
        for (var k2 = 0; k2 < cnt; k2++) slice[k2] = orderArr[k2];
      } else if (cellAxis === 'vertical') {
        var orderArr2 = new Array(cnt);
        for (var k3 = 0; k3 < cnt; k3++) orderArr2[k3] = slice[k3];
        orderArr2.sort(function(pa, pb) {
          var xa = pa % width, xb = pb % width;
          return xa !== xb ? xa - xb : ((pa / width) | 0) - ((pb / width) | 0);
        });
        for (var k4 = 0; k4 < cnt; k4++) slice[k4] = orderArr2[k4];
      }

      var cellMethod = resolveSortMethod(sortMethod, c4, 0);
      sortPixelSpan(u32, slice, cnt, cellMethod, reverse, sortScratch, luma);
    }
    return imgData;
  };

  /**
   * 44. Sierpinski Bitwise Fractal Sort.
   * Partitions scanlines using Pascal/Sierpinski bitwise voids ((x & y) === 0) and sorts within fractal masks.
   */
  gleech.sierpinskiXorSort = function sierpinskiXorSort(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var pattern = getOpt(options, 'pattern', 'triangle', 'triangle');
    var scale = Math.max(0, Math.min(4, Math.floor(getOpt(options, 'scale', 1, 1))));
    var xorGlow = getOpt(options, 'xorGlow', true, true);
    var sortMethod = getSortMethodOpt(options, 'luma');
    var reverse = getOpt(options, 'reverse', false, false);

    var total = width * height;
    var u32 = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);
    var luma = computeLumaFloat(data, total);
    var sortScratch = createSortScratch(width);
    var voidCounter = 0;

    function inSierpinskiMask(x, y) {
      var sx = x >> scale, sy = y >> scale;
      if (pattern === 'carpet') {
        while (sx > 0 || sy > 0) {
          if (sx % 3 === 1 && sy % 3 === 1) return false;
          sx = (sx / 3) | 0;
          sy = (sy / 3) | 0;
        }
        return true;
      }
      return (sx & sy) === 0;
    }

    for (var y = 0; y < height; y++) {
      var rowOff = y * width;
      var x = 0;
      while (x < width) {
        var inMask = inSierpinskiMask(x, y);
        var start = x;
        while (x < width && inSierpinskiMask(x, y) === inMask) x++;
        if (inMask && (x - start) > 1) {
          var spanMethod = resolveSortMethod(sortMethod, voidCounter++, 0);
          sortPixelArray(u32.subarray(rowOff + start, rowOff + x), spanMethod, reverse, sortScratch, luma, rowOff + start);
        }
      }
    }

    if (xorGlow) {
      for (var y2 = 0; y2 < height; y2++) {
        for (var x2 = 0; x2 < width; x2++) {
          if (inSierpinskiMask(x2, y2)) continue;
          var idx = (y2 * width + x2) * 4;
          var xPat = ((x2 ^ y2) * 3) & 63;
          data[idx]     = data[idx] ^ xPat;
          data[idx + 2] = data[idx + 2] ^ (63 - xPat);
        }
      }
    }
    return imgData;
  };

  /**
   * 45. 2D Fourier Hologram & Spectral Lattice Filter.
   * Performs phase-only hologram reconstruction, 4-fold Fourier symmetry, or concentric frequency rings.
   */
  gleech.fftHologramFilter = function fftHologramFilter(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mode = getOpt(options, 'mode', 'edgeHologram', 'edgeHologram');
    var band = Math.max(0.05, Math.min(0.95, getOpt(options, 'band', 0.32, 0.32)));

    var pw = 1, ph = 1;
    while (pw < width && pw < 256) pw <<= 1;
    while (ph < height && ph < 256) ph <<= 1;
    if (width <= 512 && height <= 512) {
      pw = 1; while (pw < width) pw <<= 1;
      ph = 1; while (ph < height) ph <<= 1;
    }

    var tileW = (width <= 512 && height <= 512) ? width : pw;
    var tileH = (width <= 512 && height <= 512) ? height : ph;
    var size = pw * ph;
    var re = new Float32Array(size), im = new Float32Array(size);

    for (var ty = 0; ty < height; ty += tileH) {
      for (var tx = 0; tx < width; tx += tileW) {
        var bw = Math.min(tileW, width - tx);
        var bh = Math.min(tileH, height - ty);

        for (var ch = 0; ch < 3; ch++) {
          re.fill(0); im.fill(0);
          for (var y = 0; y < bh; y++) {
            for (var x = 0; x < bw; x++) {
              re[y * pw + x] = data[((ty + y) * width + (tx + x)) * 4 + ch];
            }
          }
          fft2d(re, im, pw, ph, false);

          if (mode === 'quadrantMirror') {
            for (var fy = 0; fy < ph; fy++) {
              for (var fx = 0; fx < pw; fx++) {
                var idx = fy * pw + fx;
                var mir = ((ph - fy) % ph) * pw + ((pw - fx) % pw);
                var avgR = 0.5 * (re[idx] + re[mir]);
                var avgI = 0.5 * (im[idx] - im[mir]);
                re[idx] = avgR;
                im[idx] = avgI * 1.4;
              }
            }
          } else if (mode === 'ringBandpass') {
            for (var fy2 = 0; fy2 < ph; fy2++) {
              var sfy = fy2 <= (ph >> 1) ? fy2 : fy2 - ph;
              for (var fx2 = 0; fx2 < pw; fx2++) {
                if (fx2 === 0 && fy2 === 0) continue;
                var sfx = fx2 <= (pw >> 1) ? fx2 : fx2 - pw;
                var rNorm = Math.hypot(sfx / (pw * 0.5), sfy / (ph * 0.5));
                var gain = Math.exp(-Math.pow((rNorm - band) / 0.12, 2)) * 2.4;
                var idx2 = fy2 * pw + fx2;
                re[idx2] *= gain;
                im[idx2] *= gain;
              }
            }
          } else {
            // Phase-only Fourier edge hologram: set uniform magnitude (suppresses DC dominance)
            var magConst = Math.sqrt(size) * 42;
            for (var i = 1; i < size; i++) {
              var m = Math.hypot(re[i], im[i]);
              if (m > 1e-4) {
                re[i] = (re[i] / m) * magConst;
                im[i] = (im[i] / m) * magConst;
              }
            }
            re[0] *= 0.25; im[0] = 0;
          }

          fft2d(re, im, pw, ph, true);

          if (mode === 'edgeHologram') {
            var minV = Infinity, maxV = -Infinity;
            for (var y2 = 0; y2 < bh; y2++) {
              for (var x2 = 0; x2 < bw; x2++) {
                var val = re[y2 * pw + x2];
                if (val < minV) minV = val;
                if (val > maxV) maxV = val;
              }
            }
            var span = (maxV - minV) || 1;
            for (var y3 = 0; y3 < bh; y3++) {
              for (var x3 = 0; x3 < bw; x3++) {
                var norm = ((re[y3 * pw + x3] - minV) / span) * 255;
                data[((ty + y3) * width + (tx + x3)) * 4 + ch] = norm;
              }
            }
          } else {
            for (var y4 = 0; y4 < bh; y4++) {
              for (var x4 = 0; x4 < bw; x4++) {
                data[((ty + y4) * width + (tx + x4)) * 4 + ch] = re[y4 * pw + x4];
              }
            }
          }
        }
      }
    }
    return imgData;
  };

  /**
   * 46. IBM CGA 4-Color Mode 4 Hardware Dither.
   * Quantizes colors to authentic 1981 CGA 4-color palettes with Bayer ordered dithering.
   */
  gleech.cgaPalette4Color = function cgaPalette4Color(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var mode = getOpt(options, 'palette', 'cyanMagenta', 'cyanMagenta');
    var scale = Math.max(1, Math.min(4, Math.floor(getOpt(options, 'pixelScale', 2, 2))));

    var palettes = {
      cyanMagenta: [[0, 0, 0], [85, 255, 255], [255, 85, 255], [255, 255, 255]],
      redGreen: [[0, 0, 0], [85, 255, 85], [255, 85, 85], [255, 255, 85]],
      warmCyan: [[0, 0, 0], [85, 255, 255], [255, 85, 85], [255, 255, 255]]
    };
    var pal = palettes[mode] || palettes.cyanMagenta;
    var bayer4 = [
      [ 0,  8,  2, 10],
      [12,  4, 14,  6],
      [ 3, 11,  1,  9],
      [15,  7, 13,  5]
    ];

    var src = new Uint8ClampedArray(data);
    for (var y = 0; y < height; y++) {
      var sy = Math.min(height - 1, Math.floor(y / scale) * scale);
      for (var x = 0; x < width; x++) {
        var sx = Math.min(width - 1, Math.floor(x / scale) * scale);
        var sIdx = (sy * width + sx) * 4;
        var d = (bayer4[Math.floor(y / scale) & 3][Math.floor(x / scale) & 3] / 16 - 0.5) * 95;
        var r = src[sIdx] + d, g = src[sIdx + 1] + d, b = src[sIdx + 2] + d;

        var best = 0, bestDist = Infinity;
        for (var p = 0; p < 4; p++) {
          var dr = r - pal[p][0], dg = g - pal[p][1], db = b - pal[p][2];
          var dist = dr * dr + dg * dg + db * db;
          if (dist < bestDist) { bestDist = dist; best = p; }
        }
        var o = (y * width + x) * 4;
        data[o] = pal[best][0]; data[o + 1] = pal[best][1]; data[o + 2] = pal[best][2];
      }
    }
    return imgData;
  };

  /**
   * 47. Apple II HGR NTSC Artifact Coloring.
   * Dithers to 1-bit horizontal bits and decodes bit pairs via NTSC 3.58MHz colorburst phase artifacts.
   */
  gleech.apple2NtscArtifact = function apple2NtscArtifact(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var glitches = Math.max(0, Math.min(20, Math.floor(getOpt(options, 'bitGlitches', 2, 2))));

    var bayer4 = [
      [ 0,  8,  2, 10],
      [12,  4, 14,  6],
      [ 3, 11,  1,  9],
      [15,  7, 13,  5]
    ];

    var bits = new Uint8Array(width * height);
    var highBit = new Uint8Array(Math.ceil(width / 7) * height);

    // 1. Convert luminance to monochrome HGR bit stream + choose 7-pixel palette high bit
    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var i = (y * width + x) * 4;
        var lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
        var thresh = (bayer4[y & 3][x & 3] + 0.5) * 16;
        bits[y * width + x] = lum > thresh ? 1 : 0;
        if (x % 7 === 0) {
          // Warm colors (red > blue) select Orange/Blue palette (highBit=1), else Green/Violet
          var hb = data[i] > data[i + 2] + 20 ? 1 : 0;
          highBit[y * Math.ceil(width / 7) + ((x / 7) | 0)] = hb;
        }
      }
    }

    // Optional hardware bit-slip glitches
    for (var g = 0; g < glitches; g++) {
      var gy = randFloor(height);
      var gx = randFloor(width);
      bits[gy * width + gx] ^= 1;
    }

    // 2. Decode alternating 2-bit horizontal NTSC phase artifacts
    var cellsPerRow = Math.ceil(width / 7);
    for (var y2 = 0; y2 < height; y2++) {
      for (var x2 = 0; x2 < width; x2++) {
        var bCur = bits[y2 * width + x2];
        var bPrev = x2 > 0 ? bits[y2 * width + x2 - 1] : 0;
        var bNext = x2 + 1 < width ? bits[y2 * width + x2 + 1] : 0;
        var hb2 = highBit[y2 * cellsPerRow + ((x2 / 7) | 0)];
        var o = (y2 * width + x2) * 4;

        if ((bCur && bPrev) || (bCur && bNext)) {
          data[o] = 250; data[o + 1] = 248; data[o + 2] = 245;
        } else if (bCur) {
          // Odd vs even horizontal dot phase produces Apple II Violet/Green or Blue/Orange!
          var odd = x2 & 1;
          if (hb2) {
            if (odd) { data[o] = 255; data[o + 1] = 108; data[o + 2] = 20; } // HGR Orange
            else     { data[o] = 35;  data[o + 1] = 148; data[o + 2] = 255; } // HGR Blue
          } else {
            if (odd) { data[o] = 48;  data[o + 1] = 232; data[o + 2] = 56; } // HGR Green
            else     { data[o] = 218; data[o + 1] = 45;  data[o + 2] = 235; } // HGR Violet
          }
        } else {
          data[o] = 6; data[o + 1] = 7; data[o + 2] = 10;
        }
      }
    }
    return imgData;
  };

  /**
   * 48. BBC Ceefax / Teletext 2x3 Block Mosaic.
   * Renders coarse 6x9 character blocks using 2x3 chunky sub-pixels and 8 hardware RGB primaries.
   */
  gleech.teletextMosaic = function teletextMosaic(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var cellW = Math.max(4, Math.min(18, Math.floor(getOpt(options, 'cellWidth', 6, 6))));
    var cellH = Math.max(6, Math.min(27, Math.floor(getOpt(options, 'cellHeight', 9, 9))));

    function snapTeletext(r, g, b) {
      return [r > 127 ? 255 : 0, g > 127 ? 255 : 0, b > 127 ? 255 : 0];
    }

    for (var cy = 0; cy < height; cy += cellH) {
      for (var cx = 0; cx < width; cx += cellW) {
        // Compute 2x3 sub-cell averages
        var subR = new Float32Array(6), subG = new Float32Array(6), subB = new Float32Array(6);
        var subL = new Float32Array(6), subCnt = new Int32Array(6);

        var minL = 999, maxL = -1, ink = [0, 0, 0], paper = [255, 255, 255];
        for (var py = 0; py < cellH && cy + py < height; py++) {
          var sy = Math.min(2, Math.floor((py / cellH) * 3));
          for (var px = 0; px < cellW && cx + px < width; px++) {
            var sx = Math.min(1, Math.floor((px / cellW) * 2));
            var sIdx = sy * 2 + sx;
            var i = ((cy + py) * width + (cx + px)) * 4;
            subR[sIdx] += data[i]; subG[sIdx] += data[i + 1]; subB[sIdx] += data[i + 2];
            subCnt[sIdx]++;
          }
        }

        for (var k = 0; k < 6; k++) {
          if (subCnt[k] > 0) {
            subR[k] /= subCnt[k]; subG[k] /= subCnt[k]; subB[k] /= subCnt[k];
          }
          subL[k] = subR[k] * 0.299 + subG[k] * 0.587 + subB[k] * 0.114;
          if (subL[k] < minL) { minL = subL[k]; ink = snapTeletext(subR[k], subG[k], subB[k]); }
          if (subL[k] > maxL) { maxL = subL[k]; paper = snapTeletext(subR[k], subG[k], subB[k]); }
        }
        var mid = (minL + maxL) * 0.5;

        for (var py2 = 0; py2 < cellH && cy + py2 < height; py2++) {
          var sy2 = Math.min(2, Math.floor((py2 / cellH) * 3));
          for (var px2 = 0; px2 < cellW && cx + px2 < width; px2++) {
            var sx2 = Math.min(1, Math.floor((px2 / cellW) * 2));
            var on = subL[sy2 * 2 + sx2] >= mid;
            var col = on ? paper : ink;
            var o = ((cy + py2) * width + (cx + px2)) * 4;
            data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2];
          }
        }
      }
    }
    return imgData;
  };

  /**
   * 49. Amiga Hold-And-Modify (HAM-6) Smear.
   * Scans row pixels updating only one R, G, or B 4-bit channel per clock, causing iconic color-fringe smears.
   */
  gleech.amigaHam6 = function amigaHam6(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var smearBoost = getOpt(options, 'fringeBias', 0.45, 0.45);
    var allowSet = getOpt(options, 'paletteReset', true, true);

    // Fixed 16-color 4-bit base hardware palette (grayscale + primaries)
    var pal16 = [
      [0, 0, 0], [34, 34, 34], [68, 68, 68], [119, 119, 119],
      [170, 170, 170], [221, 221, 221], [255, 255, 255], [221, 34, 34],
      [34, 221, 34], [34, 68, 221], [221, 221, 34], [34, 221, 221],
      [221, 34, 221], [221, 136, 34], [136, 85, 34], [255, 170, 170]
    ];

    function snap4(v) { return Math.min(255, Math.round(v / 17) * 17); }

    for (var y = 0; y < height; y++) {
      var curR = 0, curG = 0, curB = 0;
      for (var x = 0; x < width; x++) {
        var i = (y * width + x) * 4;
        var tr = data[i], tg = data[i + 1], tb = data[i + 2];

        // Evaluate 3 HAM Hold-and-Modify options: modify only R, modify only G, modify only B
        var mR = snap4(tr), mG = snap4(tg), mB = snap4(tb);
        var eR = (mR - tr) * (mR - tr) + (curG - tg) * (curG - tg) + (curB - tb) * (curB - tb);
        var eG = (curR - tr) * (curR - tr) + (mG - tg) * (mG - tg) + (curB - tb) * (curB - tb);
        var eB = (curR - tr) * (curR - tr) + (curG - tg) * (curG - tg) + (mB - tb) * (mB - tb);

        var bestR = mR, bestG = curG, bestB = curB, bestErr = eR;
        if (eG < bestErr) { bestErr = eG; bestR = curR; bestG = mG; bestB = curB; }
        if (eB < bestErr) { bestErr = eB; bestR = curR; bestG = curG; bestB = mB; }

        // Optionally allow jumping to a 16-color register (higher threshold = stronger HAM smear!)
        if (allowSet) {
          var palPenalty = 1 + smearBoost * 4.5;
          for (var p = 0; p < 16; p++) {
            var pr = pal16[p][0], pg = pal16[p][1], pb = pal16[p][2];
            var pe = ((pr - tr) * (pr - tr) + (pg - tg) * (pg - tg) + (pb - tb) * (pb - tb)) * palPenalty;
            if (pe < bestErr) { bestErr = pe; bestR = pr; bestG = pg; bestB = pb; }
          }
        }

        curR = bestR; curG = bestG; curB = bestB;
        data[i] = curR; data[i + 1] = curG; data[i + 2] = curB;
      }
    }
    return imgData;
  };

  /**
   * 50. Conway's Game of Life Morphogenetic Glitch.
   * Seeds B3/S23 cellular life from brightness edges, evolves generations, and composites trails.
   */
  gleech.conwayLifeGlitch = function conwayLifeGlitch(imgData, options) {
    imgData = imgData || gleech.imageData;
    var width = imgData.width, height = imgData.height, data = imgData.data;
    var generations = Math.max(1, Math.min(40, Math.floor(getOpt(options, 'generations', 10, 10))));
    var threshold = getOpt(options, 'threshold', 120, 120);
    var mode = getOpt(options, 'mode', 'xor', 'xor');

    var total = width * height;
    var grid = new Uint8Array(total);
    var nextGrid = new Uint8Array(total);
    var history = new Float32Array(total);

    for (var p = 0; p < total; p++) {
      var i = p * 4;
      var lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      grid[p] = (lum > threshold - 25 && lum < threshold + 45) ? 1 : 0;
    }

    for (var g = 0; g < generations; g++) {
      for (var y = 0; y < height; y++) {
        var ym = y > 0 ? y - 1 : height - 1, yp = y + 1 < height ? y + 1 : 0;
        for (var x = 0; x < width; x++) {
          var xm = x > 0 ? x - 1 : width - 1, xp = x + 1 < width ? x + 1 : 0;
          var idx = y * width + x;
          var n = grid[ym * width + xm] + grid[ym * width + x] + grid[ym * width + xp]
                + grid[y * width + xm]                          + grid[y * width + xp]
                + grid[yp * width + xm] + grid[yp * width + x] + grid[yp * width + xp];
          var alive = grid[idx] ? (n === 2 || n === 3 ? 1 : 0) : (n === 3 ? 1 : 0);
          nextGrid[idx] = alive;
          if (alive) history[idx] = Math.min(1, history[idx] + 0.35);
        }
      }
      var swp = grid; grid = nextGrid; nextGrid = swp;
    }

    for (var p2 = 0; p2 < total; p2++) {
      var h = history[p2];
      var live = grid[p2];
      if (!live && h <= 0.05) continue;
      var o = p2 * 4;
      if (mode === 'phosphor') {
        data[o]     = Math.min(255, data[o] * 0.7 + h * 40 + live * 55);
        data[o + 1] = Math.min(255, data[o + 1] * 0.7 + h * 195 + live * 165);
        data[o + 2] = Math.min(255, data[o + 2] * 0.7 + h * 140 + live * 90);
      } else if (mode === 'invert') {
        var m = live ? 1 : h * 0.75;
        data[o]     = data[o] * (1 - m) + (255 - data[o]) * m;
        data[o + 1] = data[o + 1] * (1 - m) + (255 - data[o + 1]) * m;
        data[o + 2] = data[o + 2] * (1 - m) + (255 - data[o + 2]) * m;
      } else {
        var mask = live ? 0xD5 : ((h * 90) | 0);
        data[o]     = data[o] ^ mask;
        data[o + 1] = data[o + 1] ^ (mask >> 1);
        data[o + 2] = data[o + 2] ^ (255 - mask);
      }
    }
    return imgData;
  };

  return gleech;
}(typeof globalThis !== 'undefined' ? (globalThis.gleech = globalThis.gleech || {}) : {}));

export { gleech };
export default gleech;
