<svelte:options customElement={{ tag: 'glitch-cruiser', shadow: 'none' }} />

<script>
  import { onMount, onDestroy } from 'svelte';
  import * as dat from 'dat.gui';
  import { gleech } from '../core/gleech-engine.js';
  import { algorithmParams } from '../core/algorithm-params.js';
  import { workerPool } from '../workers/worker-pool.js';
  import {
    loadImageFromFile,
    createDefaultTestImage,
    resultToDataUrl,
    dataUrlToImageData,
    setPreImportDatabend,
    getPreImportDatabend
  } from '../core/canvas-utils.js';

  let isGenerating = false;
  let originalDataUrl = '';
  let sampleDataUrl = '';
  let currentCenterDataUrl = '';
  let tiles = []; // 9 display-only tiles: index 4 is center source, 0-3 and 5-8 are mutated variations
  let seqCounter = 0;
  let originalSeqStart = 0;
  let isOriginalGrid = false;
  let activeTileId = null;
  let activeGenerationId = 0;
  let tileDebounceTimers = {};
  let preImportTechnique = getPreImportDatabend().technique || 'none';

  function handlePreImportChange() {
    setPreImportDatabend(preImportTechnique);
    sampleDataUrl = '';
  }

  function clearTileTimers() {
    Object.values(tileDebounceTimers).forEach(t => clearTimeout(t));
    tileDebounceTimers = {};
  }

  function getDefaultOptions(algo) {
    const schema = algorithmParams[algo];
    const opts = {};
    if (schema && schema.params) {
      for (const p of schema.params) {
        if (p.type === 'range') {
          opts[p.id] = typeof p.default === 'number' ? p.default : Math.round((p.min + p.max) / 2);
        } else if (p.type === 'boolean') {
          opts[p.id] = Boolean(p.default);
        } else if (p.type === 'select') {
          opts[p.id] = p.default;
        } else {
          opts[p.id] = p.default;
        }
      }
    }
    return opts;
  }

  async function handleFileInput(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !file.type.match(/^image\//)) return;
    clearTileTimers();
    activeTileId = null;
    const loaded = await loadImageFromFile(file);
    originalDataUrl = loaded.dataUrl;
    currentCenterDataUrl = loaded.dataUrl;
    originalSeqStart = seqCounter;
    const transientImageData = loaded.imageData;
    loaded.imageData = null;
    await generateGrid(transientImageData, { isOriginal: true });
  }

  async function loadSample() {
    if (isGenerating) return;
    if (sampleDataUrl && currentCenterDataUrl === sampleDataUrl && tiles.length > 0) return;
    const sample = createDefaultTestImage(200, 200);
    sampleDataUrl = sample.dataUrl;
    if (currentCenterDataUrl === sampleDataUrl && tiles.length > 0) {
      sample.imageData = null;
      return;
    }
    clearTileTimers();
    activeTileId = null;
    originalDataUrl = sample.dataUrl;
    currentCenterDataUrl = sample.dataUrl;
    originalSeqStart = seqCounter;
    const transientImageData = sample.imageData;
    sample.imageData = null;
    await generateGrid(transientImageData, { isOriginal: true });
  }

  async function resetToOriginal() {
    if (!originalDataUrl || isGenerating || (isOriginalGrid && currentCenterDataUrl === originalDataUrl)) return;
    clearTileTimers();
    activeTileId = null;
    currentCenterDataUrl = originalDataUrl;
    seqCounter = originalSeqStart;
    await generateGrid(null, { isOriginal: true });
  }

  async function generateGrid(preDecodedImageData = null, { isOriginal = false } = {}) {
    if (!currentCenterDataUrl && !preDecodedImageData) return;
    clearTileTimers();
    const genId = ++activeGenerationId;
    const centerUrlSnapshot = currentCenterDataUrl;
    isGenerating = true;
    activeTileId = null;

    try {
      let sourceImageData = preDecodedImageData || await dataUrlToImageData(centerUrlSnapshot);
      if (genId !== activeGenerationId || !sourceImageData) {
        sourceImageData = null;
        return;
      }

      const functions = gleech.all.filter(name => !['theWorks', 'randomGlitch', 'glitch'].includes(name));

      // Pick 8 algorithms sequentially
      const chosenAlgos = [];
      for (let i = 0; i < 8; i++) {
        const algoName = functions[seqCounter % functions.length];
        seqCounter++;
        chosenAlgos.push(algoName);
      }

      // Run the 8 algorithms across worker pool, converting each result to Data-URI
      // and discarding its pixel buffer immediately so memory stays bounded.
      const tileResults = await Promise.all(
        chosenAlgos.map(async (algo) => {
          const defaultOpts = getDefaultOptions(algo);
          try {
            let res = await workerPool.run({
              algorithm: algo,
              imageData: sourceImageData,
              options: defaultOpts,
              useOffscreen: false
            });
            const dataUrl = resultToDataUrl(res);
            res = null;
            return { algorithm: algo, dataUrl, options: defaultOpts, error: '' };
          } catch (err) {
            console.error(`Glitch Cruiser error running ${algo}:`, err);
            return {
              algorithm: algo,
              dataUrl: centerUrlSnapshot,
              options: defaultOpts,
              error: err && err.message ? err.message : 'Failed'
            };
          }
        })
      );

      // Release transient source ImageData immediately after dispatch completes
      sourceImageData = null;

      if (genId !== activeGenerationId) return;

      // Form 9-tile display layout (center is index 4)
      const stamp = Date.now();
      const newTiles = [];
      let resultIdx = 0;
      for (let i = 0; i < 9; i++) {
        if (i === 4) {
          newTiles.push({
            id: `tile_center_${stamp}`,
            isCenter: true,
            algorithm: 'original',
            dataUrl: centerUrlSnapshot,
            options: {},
            isUpdating: false,
            error: ''
          });
        } else {
          const item = tileResults[resultIdx++];
          newTiles.push({
            id: `tile_${i}_${stamp}_${Math.random().toString(36).slice(2, 6)}`,
            isCenter: false,
            algorithm: item.algorithm,
            dataUrl: item.dataUrl,
            options: item.options,
            isUpdating: false,
            error: item.error
          });
        }
      }

      tiles = newTiles;
      isOriginalGrid = Boolean(isOriginal);
    } catch (err) {
      console.error('Error generating Glitch Cruiser grid:', err);
    } finally {
      if (genId === activeGenerationId) {
        isGenerating = false;
      }
    }
  }

  async function handleTileClick(tile) {
    if (!tile || !tile.dataUrl || isGenerating) return;
    clearTileTimers();
    activeTileId = null;
    if (!tile.isCenter) {
      currentCenterDataUrl = tile.dataUrl;
    }
    await generateGrid();
  }

  function toggleTileGui(tileId) {
    if (activeTileId === tileId) {
      activeTileId = null;
    } else {
      activeTileId = tileId;
    }
  }

  function scheduleTileRerender(tile) {
    clearTimeout(tileDebounceTimers[tile.id]);
    tileDebounceTimers[tile.id] = setTimeout(() => {
      delete tileDebounceTimers[tile.id];
      rerenderTile(tile);
    }, 75);
  }

  async function rerenderTile(tile) {
    if (!currentCenterDataUrl || !tile || tile.isCenter) return;
    const targetGenId = activeGenerationId;
    tile.isUpdating = true;
    tiles = [...tiles];

    try {
      let sourceImageData = await dataUrlToImageData(currentCenterDataUrl);
      if (targetGenId !== activeGenerationId) {
        sourceImageData = null;
        return;
      }
      let res = await workerPool.run({
        algorithm: tile.algorithm,
        imageData: sourceImageData,
        options: { ...tile.options },
        useOffscreen: false
      });
      sourceImageData = null;
      if (targetGenId !== activeGenerationId) {
        res = null;
        return;
      }
      tile.dataUrl = resultToDataUrl(res);
      tile.error = '';
      isOriginalGrid = false;
      res = null;
    } catch (err) {
      console.error(`Error re-rendering ${tile.algorithm}:`, err);
    } finally {
      if (targetGenId === activeGenerationId) {
        tile.isUpdating = false;
        tiles = [...tiles];
      }
    }
  }

  function initTileGui(node, tile) {
    const schema = algorithmParams[tile.algorithm];
    const tileGui = new dat.GUI({ autoPlace: false, width: 270 });
    node.appendChild(tileGui.domElement);

    if (schema && schema.params && schema.params.length > 0) {
      for (const param of schema.params) {
        if (param.type === 'range') {
          if (tile.options[param.id] === undefined || typeof tile.options[param.id] !== 'number') {
            tile.options[param.id] = typeof param.default === 'number' ? param.default : Math.round((param.min + param.max) / 2);
          }
          const ctrl = tileGui.add(tile.options, param.id, param.min, param.max);
          if (param.step) ctrl.step(param.step);
          ctrl.name(param.label || param.id);
          ctrl.onChange(() => {
            scheduleTileRerender(tile);
          });
        } else if (param.type === 'boolean') {
          if (tile.options[param.id] === undefined) {
            tile.options[param.id] = Boolean(param.default);
          }
          const ctrl = tileGui.add(tile.options, param.id);
          ctrl.name(param.label || param.id);
          ctrl.onChange(() => {
            scheduleTileRerender(tile);
          });
        } else if (param.type === 'select') {
          if (tile.options[param.id] === undefined) {
            tile.options[param.id] = param.default;
          }
          const ctrl = tileGui.add(tile.options, param.id, param.options);
          ctrl.name(param.label || param.id);
          ctrl.onChange(() => {
            scheduleTileRerender(tile);
          });
        }
      }
    } else {
      const infoObj = { mode: 'Stochastic variation' };
      tileGui.add(infoObj, 'mode').name('Preset Mode');
    }

    const actions = {
      reset: () => {
        tile.options = getDefaultOptions(tile.algorithm);
        scheduleTileRerender(tile);
        if (tileGui.__controllers) {
          tileGui.__controllers.forEach(c => {
            if (c.updateDisplay) c.updateDisplay();
          });
        }
      },
      reroll: () => {
        scheduleTileRerender(tile);
      }
    };
    tileGui.add(actions, 'reset').name('↺ Reset Defaults');
    tileGui.add(actions, 'reroll').name('⚄ Re-roll Tile');

    return {
      destroy() {
        tileGui.destroy();
      }
    };
  }

  onMount(() => {
    loadSample();
  });

  onDestroy(() => {
    activeGenerationId++;
    clearTileTimers();
    originalDataUrl = '';
    sampleDataUrl = '';
    currentCenterDataUrl = '';
    isOriginalGrid = false;
    tiles = [];
  });
</script>

<h1>Glitch Cruiser</h1>
<p>When you upload an image it appears in the center surrounded by glitchy alternatives.
   If one of these images suits your fancy, click on it and it will become the new source for the
   next round of glitches. If you do not like any of the suggested glitches, click on the center
   image, and the alternatives will change, but your source will not.
   Click the <strong>⚙ gear icon</strong> on any tile to open dat.GUI and tune its glitch parameters live!</p>

<div id="form">
  <input type="file" id="uploader" accept="image/*" on:change={handleFileInput} />
  
  <div class="pre-import-pill" title="Pre-import raw byte databending & header corruption before canvas decode">
    <span class="pre-import-tag">PRE-IMPORT:</span>
    <select id="pre_import_select_cruiser" bind:value={preImportTechnique} on:change={handlePreImportChange}>
      <option value="none">Clean (None)</option>
      <option value="headerShear">Header Stride Shear</option>
      <option value="audioEcho">Audacity PCM Echo</option>
      <option value="combFilter">Resonant Comb Filter</option>
      <option value="bytebeat">Bytebeat Audio Raster</option>
      <option value="jpegEntropy">JPEG Entropy Rot</option>
    </select>
  </div>

  <button
    type="button"
    id="sample_btn"
    on:click={loadSample}
    disabled={isGenerating || (Boolean(sampleDataUrl) && currentCenterDataUrl === sampleDataUrl && tiles.length > 0)}
    title={Boolean(sampleDataUrl) && currentCenterDataUrl === sampleDataUrl ? 'Sample image is already the center source' : 'Load the built-in sample image'}
  >
    Load Sample Image
  </button>
  <button
    type="button"
    id="reset_original_btn"
    on:click={resetToOriginal}
    disabled={!originalDataUrl || isGenerating || (isOriginalGrid && currentCenterDataUrl === originalDataUrl)}
    title="Restore the original center image and its original 8 surrounding glitches"
  >
    Reset to Original
  </button>

  {#if isGenerating}
    <div class="generating-status">
      <span class="spinner-dot"></span>
      Generating 8 multi-threaded glitch alternatives...
    </div>
  {/if}
</div>

<div id="output">
  <div class="cruiser-grid">
    {#each tiles as tile, i (tile.id)}
      <!-- svelte-ignore a11y-click-events-have-key-events -->
      <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
      <div
        class="cruiser-tile-card"
        class:is-center={tile.isCenter}
        class:has-gui-open={activeTileId === tile.id}
      >
        <!-- svelte-ignore a11y-no-static-element-interactions -->
        <div class="image-box" on:click={() => handleTileClick(tile)}>
          <img
            src={tile.dataUrl}
            alt={tile.algorithm}
            title={tile.isCenter ? 'Center Source (click to re-roll surrounding variations)' : `Click to cruise with ${tile.algorithm}`}
          />
          {#if tile.isUpdating}
            <div class="updating-overlay">
              <span>⚡ Updating...</span>
            </div>
          {/if}
        </div>

        <div class="tile-bar">
          <span class="tile-title" title={tile.error ? `${tile.algorithm}: ${tile.error}` : tile.algorithm}>
            {tile.isCenter ? '★ Source Image' : tile.algorithm}
          </span>
          {#if !tile.isCenter}
            <button
              type="button"
              class="tile-gear-btn"
              class:gear-active={activeTileId === tile.id}
              on:click|stopPropagation={() => toggleTileGui(tile.id)}
              title={`Tune ${tile.algorithm} parameters with dat.GUI`}
            >
              ⚙
            </button>
          {/if}
        </div>

        {#if activeTileId === tile.id}
          <!-- svelte-ignore a11y-no-static-element-interactions -->
          <div class="tile-gui-popup" on:click|stopPropagation>
            <div class="tile-gui-header">
              <span class="gui-title">{tile.algorithm} dat.GUI</span>
              <button
                type="button"
                class="gui-close-btn"
                on:click|stopPropagation={() => toggleTileGui(tile.id)}
                title="Close parameters panel"
              >
                ✕
              </button>
            </div>
            <div class="tile-gui-mount" use:initTileGui={tile}></div>
          </div>
        {/if}
      </div>
    {/each}
  </div>
</div>

