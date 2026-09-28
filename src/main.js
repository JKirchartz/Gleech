import './core/debug.js';
import '../style.css';
import './components/GlitchCanvas.svelte';
import './components/GlitchCruiser.svelte';
import './components/GlitchChooser.svelte';
import './components/GlitchOnly.svelte';
import './components/GlitchDialog.svelte';
import './components/GlitchDocs.svelte';
import { gleech } from './core/gleech-engine.js';
import { workerPool } from './workers/worker-pool.js';
import { isDebug, applyDebugMode } from './core/debug.js';

const THEME_STORAGE_KEY = 'gleech_theme_mode';

/**
 * Initialize theme toggle (white-mode default, supports prefers-color-scheme: dark ~50% grey)
 */
function initTheme() {
  function getSystemPreference() {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light'; // default white-mode
  }

  function getActiveTheme() {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return getSystemPreference();
  }

  function updateToggleButton(theme) {
    const toggleBtns = document.querySelectorAll('#theme_toggle, .theme-toggle-btn');
    toggleBtns.forEach((btn) => {
      if (theme === 'dark') {
        btn.innerHTML = '☀️ Light';
        btn.setAttribute('title', 'Switch to White mode');
        btn.setAttribute('aria-label', 'Switch to White mode');
      } else {
        btn.innerHTML = '🌙 Dark';
        btn.setAttribute('title', 'Switch to Dark mode (~50% grey)');
        btn.setAttribute('aria-label', 'Switch to Dark mode (~50% grey)');
      }
    });
  }

  function setTheme(theme, save = true) {
    document.documentElement.setAttribute('data-theme', theme);
    if (save) {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    updateToggleButton(theme);
  }

  // Initial theme application
  const initialTheme = getActiveTheme();
  setTheme(initialTheme, false);

  // Listen to OS prefers-color-scheme changes when user hasn't explicitly set preference
  if (typeof window !== 'undefined' && window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!localStorage.getItem(THEME_STORAGE_KEY)) {
        setTheme(e.matches ? 'dark' : 'light', false);
      }
    });
  }

  // Bind or inject theme toggle button in header
  function setupHeaderToggle() {
    const header = document.querySelector('header');
    if (!header) return;

    let toggleBtn = document.getElementById('theme_toggle');
    if (!toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.id = 'theme_toggle';
      toggleBtn.type = 'button';
      toggleBtn.className = 'theme-toggle-btn';

      // Insert before info_btn or append
      const infoBtn = document.getElementById('info_btn');
      if (infoBtn && infoBtn.parentNode === header) {
        header.insertBefore(toggleBtn, infoBtn);
      } else {
        const tools = header.querySelector('.header-tools');
        if (tools) {
          tools.prepend(toggleBtn);
        } else {
          header.appendChild(toggleBtn);
        }
      }
    }

    toggleBtn.onclick = (e) => {
      e.preventDefault();
      const current = document.documentElement.getAttribute('data-theme') || getActiveTheme();
      const next = current === 'dark' ? 'light' : 'dark';
      setTheme(next, true);
    };

    updateToggleButton(document.documentElement.getAttribute('data-theme') || initialTheme);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupHeaderToggle);
  } else {
    setupHeaderToggle();
  }

  window.gleechSetTheme = setTheme;
  window.gleechGetTheme = () => document.documentElement.getAttribute('data-theme') || initialTheme;
}

// Attach gleech to window for developer console and backward compatibility
if (typeof window !== 'undefined') {
  window.gleech = gleech;
  window.glitchWorkerPool = workerPool;
  window.gleech.isDebug = isDebug;
  window.gleech.setDebug = applyDebugMode;

  initTheme();

  // Set active nav highlighting matching style.css:
  // e.g., body#Documentation, body#glitch, body#GlitchCruiser, body#GlitchChooser
  const path = window.location.pathname;
  if (path.includes('GlitchCruiser')) {
    document.body.id = 'GlitchCruiser';
  } else if (path.includes('GlitchChooser')) {
    document.body.id = 'GlitchChooser';
  } else if (path.includes('glitch.')) {
    document.body.id = 'glitch';
  } else {
    document.body.id = 'Documentation';
  }

  // Legacy helper function drawDitherResult for backward compatibility
  window.drawDitherResult = function(canvas, ditherer, text, append) {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const output = document.getElementById('output');
    if (typeof gleech[ditherer] === 'function') {
      const res = gleech[ditherer](imageData);
      if (res) {
        let out = res;
        if (typeof ImageData !== 'undefined' && !(out instanceof ImageData)) {
          out = new ImageData(out.data, out.width || canvas.width, out.height || canvas.height);
        }
        ctx.putImageData(out, 0, 0);
      }
    }
    const img = document.createElement('img');
    img.src = canvas.toDataURL('image/png');
    img.alt = ditherer;
    if (text && output) {
      const h2 = document.createElement('h2');
      h2.innerText = ditherer;
      output.appendChild(h2);
    }
    if (output) {
      if (append) {
        output.appendChild(img);
      } else {
        output.insertBefore(img, output.childNodes[0]);
      }
    }
  };
}

