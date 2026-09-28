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
  let currentSourceDataUrl = '';
  let currentSourceImageData = null;
  let tiles = []; // 9 items: index 4 is center source, 0-3 and 5-8 are mutated variations
  let seqCounter = 0;
  let activeTileId = null;
  let tileDebounceTimers = {};
  let preImportTechnique = getPreImportDatabend().technique || 'none';

  function handlePreImportChange() {
    setPreImportDatabend(preImportTechnique);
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
    activeTileId = null;
    const loaded = await loadImageFromFile(file);
    currentSourceDataUrl = loaded.dataUrl;
    currentSourceImageData = loaded.imageData;
    await generateGrid(currentSourceImageData, currentSourceDataUrl);
  }

  async function loadSample() {
    activeTileId = null;
    const sample = createDefaultTestImage(200, 200);
    currentSourceDataUrl = sample.dataUrl;
    currentSourceImageData = sample.imageData;
    await generateGrid(currentSourceImageData, currentSourceDataUrl);
  }

  async function generateGrid(sourceImageData, sourceDataUrl) {
    if (!sourceImageData) return;
    isGenerating = true;
    activeTileId = null;

    const functions = gleech.all.filter(name => !['theWorks', 'randomGlitch', 'glitch'].includes(name));

    // Pick 8 algorithms sequentially or randomly
    const chosenAlgos = [];
    for (let i = 0; i < 8; i++) {
      const algoName = functions[seqCounter % functions.length];
      seqCounter++;
      chosenAlgos.push(algoName);
    }

    // Run the 8 algorithms in parallel via worker pool with default options
    const promises = chosenAlgos.map(algo => {
      const opts = getDefaultOptions(algo);
      return workerPool.run({
        algorithm: algo,
        imageData: sourceImageData,
        options: opts,
        useOffscreen: true
      });
    });

    const results = await Promise.all(promises);

    // Form 9-tile layout (center is index 4)
    const newTiles = [];
    let resultIdx = 0;
    for (let i = 0; i < 9; i++) {
      if (i === 4) {
        newTiles.push({
          id: 'tile_center_' + Date.now(),
          isCenter: true,
          algorithm: 'original',
          dataUrl: sourceDataUrl,
          imageData: sourceImageData,
          options: {},
          isUpdating: false
        });
      } else {
        const res = results[resultIdx++];
        const algo = res.algorithm;
        newTiles.push({
          id: 'tile_' + i + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          isCenter: false,
          algorithm: algo,
          dataUrl: resultToDataUrl(res),
          imageData: res.imageData,
          options: getDefaultOptions(algo),
          isUpdating: false
        });
      }
    }

    tiles = newTiles;
    isGenerating = false;
  }

  async function handleTileClick(tile) {
    if (!tile || !tile.dataUrl || isGenerating) return;
    activeTileId = null;
    // Set this tile as the new source
    currentSourceDataUrl = tile.dataUrl;
    if (tile.imageData) {
      currentSourceImageData = tile.imageData;
    } else {
      currentSourceImageData = await dataUrlToImageData(tile.dataUrl);
    }
    await generateGrid(currentSourceImageData, currentSourceDataUrl);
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
      rerenderTile(tile);
    }, 75);
  }

  async function rerenderTile(tile) {
    if (!currentSourceImageData || !tile || tile.isCenter) return;
    tile.isUpdating = true;
    tiles = [...tiles];

    try {
      const res = await workerPool.run({
        algorithm: tile.algorithm,
        imageData: currentSourceImageData,
        options: { ...tile.options },
        useOffscreen: false
      });
      tile.dataUrl = resultToDataUrl(res);
      tile.imageData = res.imageData;
    } catch (err) {
      console.error(`Error re-rendering ${tile.algorithm}:`, err);
    } finally {
      tile.isUpdating = false;
      tiles = [...tiles];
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
    Object.values(tileDebounceTimers).forEach(t => clearTimeout(t));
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

  <button type="button" id="sample_btn" on:click={loadSample}>Load Sample Image</button>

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
          <span class="tile-title" title={tile.algorithm}>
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

