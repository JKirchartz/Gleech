<svelte:options customElement={{ tag: 'glitch-canvas', shadow: 'none' }} />

<script>
  import { onMount } from 'svelte';
  import { workerPool } from '../workers/worker-pool.js';
  import { loadImageFromUrl, resultToDataUrl, ensureImageData } from '../core/canvas-utils.js';

  export let src = '';
  export let algorithm = 'theWorks';
  export let autostart = true;
  export let alt = 'Glitched Canvas';

  let canvasEl;
  let processing = false;
  let duration = 0;
  let errorMsg = '';
  let resultDataUrl = '';

  export async function process(inputSrc = src, algo = algorithm) {
    if (!inputSrc) return;
    processing = true;
    errorMsg = '';
    try {
      const { imageData, width, height } = await loadImageFromUrl(inputSrc);
      const res = await workerPool.run({
        algorithm: algo,
        imageData,
        useOffscreen: true
      });
      duration = res.duration;
      resultDataUrl = resultToDataUrl(res, { closeBitmap: false });

      if (canvasEl) {
        canvasEl.width = width;
        canvasEl.height = height;
        const ctx = canvasEl.getContext('2d');
        if (res.bitmap) {
          ctx.drawImage(res.bitmap, 0, 0);
        } else if (res.imageData) {
          const validImageData = ensureImageData(res.imageData, width, height);
          ctx.putImageData(validImageData, 0, 0);
        }
      }
      if (res.bitmap && typeof res.bitmap.close === 'function') {
        res.bitmap.close();
        res.bitmap = null;
      }

      // Dispatch custom event
      if (canvasEl) {
        canvasEl.dispatchEvent(new CustomEvent('glitch:complete', {
          bubbles: true,
          detail: { algorithm: algo, duration, dataUrl: resultDataUrl }
        }));
      }
    } catch (err) {
      console.error('GlitchCanvas error:', err);
      errorMsg = err.message;
    } finally {
      processing = false;
    }
  }

  onMount(() => {
    if (autostart && src) {
      process();
    }
  });

  $: if (src && autostart) {
    process(src, algorithm);
  }
</script>

<div class="glitch-canvas-wrapper">
  {#if processing}
    <div class="glitch-canvas-rendering">
      Rendering ({algorithm})...
    </div>
  {/if}
  {#if errorMsg}
    <div class="glitch-canvas-error">{errorMsg}</div>
  {/if}
  <canvas bind:this={canvasEl} aria-label={alt}></canvas>
</div>
