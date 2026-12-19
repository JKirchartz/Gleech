<svelte:options customElement={{ tag: 'glitch-docs', shadow: 'none' }} />

<script>
  import { onMount } from 'svelte';
  import { gleech } from '../core/gleech-engine.js';
  import { algorithmParams, CATEGORY_META, getDefaultOptions } from '../core/algorithm-params.js';
  import { workerPool } from '../workers/worker-pool.js';
  import { createDefaultTestImage, resultToDataUrl } from '../core/canvas-utils.js';
  import AlgorithmSelect from './AlgorithmSelect.svelte';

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

  $: currentOptions = getDefaultOptions(selectedAlgorithm, { preserveAuto: true });

  function updateParam(id, val) {
    currentOptions = {
      ...currentOptions,
      [id]: val
    };
  }

  function resetParamsToDefault() {
    currentOptions = getDefaultOptions(selectedAlgorithm, { preserveAuto: true });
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

  const allAlgorithmsList = Object.keys(algorithmParams);

  $: filteredAlgorithms = allAlgorithmsList.filter(name => {
    const item = algorithmParams[name] || { category: 'presets', description: '' };
    if (activeFilter !== 'all' && item.category !== activeFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return name.toLowerCase().includes(q)
        || (item.label && item.label.toLowerCase().includes(q))
        || (item.description && item.description.toLowerCase().includes(q));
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
    <p class="lead">
      Universal image glitching and 3-bit dithering engine for <strong>Node.js CLI &amp; scripts</strong> and <strong>Web Browsers</strong> — a modernized fork of
      <a href="https://github.com/JKirchartz/Glitchy3bitdither/" target="_blank" rel="noreferrer">Glitchy3bitDither</a>
      (based on <a href="https://github.com/mncaudill/3bitdither" target="_blank" rel="noreferrer">3bitdither</a>).
    </p>
    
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
        <AlgorithmSelect
          id="algo-select"
          bind:value={selectedAlgorithm}
          categories={gleech.categories}
          all={gleech.all}
          onChange={(val) => runInteractiveTest(val)}
        />

        {#if algorithmParams[selectedAlgorithm]}
          <p class="algo-explanation">
            {algorithmParams[selectedAlgorithm].description}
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
              {#each algorithmParams[selectedAlgorithm].params as param (param.id)}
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
                        {#each param.options as opt (opt)}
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
        {#each Object.entries(CATEGORY_META) as [catKey, meta] (catKey)}
          <button
            type="button"
            class="tab {activeFilter === catKey ? 'active' : ''}"
            on:click={() => activeFilter = catKey}
          >
            {meta.shortLabel} ({gleech.categories?.[catKey]?.length || 0})
          </button>
        {/each}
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
        {@const details = algorithmParams[name] || { category: 'presets', description: '' }}
        {@const catMeta = CATEGORY_META[details.category] || { shortLabel: details.category, cssSlug: 'preset' }}
        <div class="algo-card cat-{catMeta.cssSlug}">
          <div class="algo-card-top">
            <h4 class="algo-name">{name}</h4>
            <span class="algo-tag tag-{catMeta.cssSlug}">
              {catMeta.shortLabel}
            </span>
          </div>
          <p class="algo-desc">{details.description}</p>
          <div class="algo-card-footer">
            <button type="button" class="btn-mini" on:click={() => runInteractiveTest(name)}>
              Preview Live
            </button>
            <button type="button" class="btn-mini-copy" on:click={() => copyToClipboard(`gleech ${name} in.jpg out.png`)}>
              Copy CLI
            </button>
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>

