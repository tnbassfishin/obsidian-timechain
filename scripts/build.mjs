import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild-wasm';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const entry = path.join(root, 'src', 'main.js');
const bundlePath = path.join(root, 'app.bundle.js');

const result = await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outfile: bundlePath,
  logLevel: 'info'
});

const bundleCode = fs.readFileSync(bundlePath, 'utf8');
const bundleHash = crypto.createHash('sha256').update(bundleCode).digest('hex').slice(0, 10);
const icon64Path = path.join(root, 'assets', 'icon-64.png');
const iconDataUri = fs.existsSync(icon64Path)
  ? `data:image/png;base64,${fs.readFileSync(icon64Path).toString('base64')}`
  : './assets/favicon.png';
console.log(`Built app.bundle.js (${(bundleCode.length / 1024).toFixed(1)} KB, v=${bundleHash})`);

const standaloneHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Obsidian Timechain</title>
  <link rel="icon" type="image/png" href="./assets/favicon.png" />
  <meta name="description" content="Obsidian Timechain — 3D Volcanic Obsidian Matrix Bitcoin Blockclock with real 3D bent tubular metal cathodes, blown-glass vacuum tubes, physical hardware controls, wet basalt reflections, and live Bitcoin Mainnet sync." />
  <meta property="og:title" content="Obsidian Timechain" />
  <meta property="og:description" content="Interactive 3D Volcanic Obsidian Matrix Bitcoin Blockclock with real 3D bent tubular cathodes, blown-glass vacuum tubes, Sentinel Breach mode, and live Mempool Mainnet sync." />
  <meta property="og:image" content="https://tnbassfishin.github.io/obsidian-matrix-blockclock/assets/logo.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Obsidian Timechain" />
  <meta name="twitter:description" content="Interactive 3D Volcanic Obsidian Matrix Bitcoin Blockclock built with Three.js WebGL2 PBR." />
  <meta name="twitter:image" content="https://tnbassfishin.github.io/obsidian-matrix-blockclock/assets/logo.png" />
  <style>
    :root {
      --bg: #020403;
      --panel: rgba(5, 9, 7, 0.88);
      --border: rgba(46, 172, 92, 0.24);
      --border-active: rgba(120, 255, 168, 0.82);
      --text: #d8f6e3;
      --muted: rgba(142, 194, 160, 0.65);
      --accent: #22ea64;
      --breach-border: rgba(255, 60, 76, 0.84);
      --breach-bg: rgba(92, 10, 18, 0.62);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; width: 100%; min-height: 100%;
      background: #010202; color: var(--text);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
      -webkit-font-smoothing: antialiased; overflow-x: hidden;
    }
    body {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      min-height: 100dvh; padding: clamp(10px, 2.2vw, 24px); gap: 10px;
    }
    .app-shell { width: 100%; max-width: 1240px; display: flex; flex-direction: column; gap: 10px; }
    .stage-wrap {
      position: relative; width: 100%; border-radius: 12px; overflow: hidden;
      background: #010202; border: 1px solid rgba(56, 182, 102, 0.16);
      box-shadow: 0 32px 96px rgba(0, 0, 0, 0.96);
      user-select: none; -webkit-user-select: none; touch-action: none; cursor: grab;
    }
    .stage-wrap:active { cursor: grabbing; }
    canvas#glCanvas { position: relative; display: block; width: 100%; }
    .hud-overlay {
      position: absolute; left: 0; right: 0; top: 0; z-index: 3;
      display: flex; justify-content: space-between; align-items: center;
      padding: 10px 16px 24px;
      background: linear-gradient(to bottom, rgba(1, 3, 2, 0.88) 0%, rgba(1, 3, 2, 0.45) 55%, rgba(1, 3, 2, 0) 100%);
      pointer-events: none; font-size: 10.5px; letter-spacing: 0.055em; text-transform: uppercase;
      color: rgba(168, 246, 192, 0.78); text-shadow: 0 1px 8px rgba(0, 0, 0, 0.98);
      gap: 10px; white-space: nowrap;
    }
    .hud-brand {
      display: inline-flex; align-items: center; gap: 8px; min-width: 0;
    }
    .hud-logo {
      width: 22px; height: 22px; border-radius: 5px; object-fit: cover;
      border: 1px solid rgba(56, 224, 114, 0.36); box-shadow: 0 0 10px rgba(34, 234, 100, 0.28);
      flex-shrink: 0;
    }
    .hud-title { color: #d8ffe4; font-weight: 700; letter-spacing: 0.08em; }
    .hud-sep { opacity: 0.45; }
    .hud-center { display: none; }
    @media (min-width: 1040px) { .hud-center { display: inline; } }
    body.breach-active .hud-overlay {
      background: linear-gradient(to bottom, rgba(8, 1, 2, 0.90) 0%, rgba(8, 1, 2, 0.48) 55%, rgba(8, 1, 2, 0) 100%);
      color: rgba(255, 148, 158, 0.86);
    }
    body.breach-active .hud-logo {
      border-color: rgba(255, 68, 86, 0.48); box-shadow: 0 0 10px rgba(255, 42, 60, 0.35);
    }
    body.breach-active .hud-title { color: #ffe4e8; }
    .controls {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 8px 10px; padding: 8px 12px; border-radius: 8px;
      background: var(--panel); border: 1px solid var(--border); font-size: 12px;
      transition: border-color 240ms ease, background-color 240ms ease;
    }
    body.breach-active .controls { border-color: rgba(255, 58, 76, 0.36); background: rgba(16, 5, 7, 0.86); }
    .btn-group { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
    .ctrl-btn {
      font-family: inherit; font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; line-height: 1;
      padding: 6px 9px; border-radius: 4px; border: 1px solid var(--border);
      background: rgba(4, 8, 6, 0.74); color: var(--muted); cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
      white-space: nowrap;
    }
    .ctrl-btn:hover { background: rgba(16, 40, 24, 0.6); color: var(--text); border-color: rgba(88, 224, 134, 0.48); }
    .ctrl-btn[aria-pressed="true"] {
      background: rgba(18, 58, 32, 0.62); color: #eafff1;
      border-color: var(--border-active); box-shadow: 0 0 14px rgba(30, 230, 96, 0.24);
    }
    .mine-btn { color: #c4ffd8; border-color: rgba(74, 234, 128, 0.36); }
    .breach-btn { color: rgba(255, 152, 160, 0.86); border-color: rgba(255, 68, 86, 0.34); }
    .breach-btn:hover { background: rgba(86, 14, 22, 0.62); color: #ffe4e6; border-color: rgba(255, 86, 102, 0.64); }
    .breach-btn[aria-pressed="true"] { background: var(--breach-bg); color: #ffeaec; border-color: var(--breach-border); box-shadow: 0 0 18px rgba(255, 38, 58, 0.35); }
    .slider-label {
      display: inline-flex; align-items: center; gap: 6px; color: var(--muted);
      font-size: 11px; letter-spacing: 0.05em; text-transform: uppercase; padding-left: 4px; user-select: none;
    }
    input[type="range"].dimmer-slider { width: 68px; height: 4px; cursor: pointer; accent-color: var(--accent); }
    body.breach-active input[type="range"].dimmer-slider { accent-color: #ff2a3c; }
    :fullscreen body, :-webkit-full-screen body { padding: 0; overflow: hidden; }
    :fullscreen .app-shell, :-webkit-full-screen .app-shell { position: relative; max-width: none; width: 100vw; height: 100vh; justify-content: center; gap: 0; }
    :fullscreen .stage-wrap, :-webkit-full-screen .stage-wrap { border-radius: 0; border: none; width: 100%; height: 100%; }
    :fullscreen .controls, :-webkit-full-screen .controls {
      position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 20;
      width: min(94vw, 980px); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      background: rgba(3, 7, 5, 0.72); border-color: rgba(46, 172, 92, 0.28);
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.72);
      opacity: 0.80; transition: opacity 180ms ease, border-color 240ms ease, background-color 240ms ease;
    }
    :fullscreen .controls:hover, :fullscreen .controls:focus-within,
    :-webkit-full-screen .controls:hover, :-webkit-full-screen .controls:focus-within {
      opacity: 1; background: rgba(4, 10, 7, 0.92);
    }
    :fullscreen body.breach-active .controls, :-webkit-full-screen body.breach-active .controls {
      background: rgba(18, 4, 6, 0.76); border-color: rgba(255, 58, 76, 0.42);
    }
  </style>
</head>
<body>
  <main class="app-shell">
    <div id="stageWrap" class="stage-wrap">
      <canvas id="glCanvas" aria-label="Obsidian Timechain — 3D Volcanic Obsidian Matrix Bitcoin Blockclock"></canvas>
      <div id="hud" class="hud-overlay">
        <span class="hud-brand">
          <img class="hud-logo" src="${iconDataUri}" alt="Obsidian Timechain" />
          <span class="hud-title">OBSIDIAN TIMECHAIN</span>
          <span class="hud-sep">·</span>
          <span id="hudLeft">BITCOIN BLOCK HEIGHT</span>
        </span>
        <span class="hud-center">DRAG TO ORBIT 3D · SCROLL ZOOM · DOUBLE-CLICK RESET</span>
        <span id="hudRight">14 SAT/vB · SIM</span>
      </div>
    </div>

    <div class="controls" role="toolbar" aria-label="Obsidian Timechain controls">
      <div class="btn-group" role="group" aria-label="Display mode">
        <button class="ctrl-btn mode-btn" data-mode="block" aria-pressed="true">Block</button>
        <button class="ctrl-btn mode-btn" data-mode="price" aria-pressed="false">BTC/USD</button>
        <button class="ctrl-btn mode-btn" data-mode="sats" aria-pressed="false">Sats/$</button>
        <button class="ctrl-btn mode-btn" data-mode="clock" aria-pressed="false">Clock</button>
      </div>

      <div class="btn-group">
        <button id="mineBtn" class="ctrl-btn mine-btn" title="Trigger a Matrix new-block hash surge (Space)">Mine</button>
        <button id="breachBtn" class="ctrl-btn breach-btn" aria-pressed="false" title="Toggle Red-Alert Sentinel Breach mode (B)">Breach</button>
        <button id="audioBtn" class="ctrl-btn" aria-pressed="false" title="Toggle analog ballast hum & Geiger relay audio (A)">Audio</button>
        <button id="rainBtn" class="ctrl-btn" aria-pressed="true" title="Toggle Matrix Katakana rain (R)">Rain</button>
        <button id="fsBtn" class="ctrl-btn" title="Toggle fullscreen display (F)">Full</button>
        <label class="slider-label">
          <span>HV</span>
          <input id="glowSlider" class="dimmer-slider" type="range" min="45" max="100" value="92" aria-label="Cathode voltage brightness" />
        </label>
      </div>
    </div>
  </main>

  <script src="./app.bundle.js?v=${bundleHash}"></script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'index.html'), standaloneHtml, 'utf8');
console.log(`Updated index.html (v=${bundleHash})`);

const inlineTarget = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/6a18cc7b-935a-40ba-9f25-c69cdde7adaf/obsidian_3d_blockclock.html';
const inlineFreshTarget = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/6a18cc7b-935a-40ba-9f25-c69cdde7adaf/obsidian_timechain.html';
const inlineHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Obsidian Timechain</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: transparent; overflow-x: hidden; }
    .stage-wrap {
      position: relative; width: 100%; border-radius: 10px; overflow: hidden;
      background: #010202; user-select: none; -webkit-user-select: none;
      touch-action: none; cursor: grab;
    }
    .stage-wrap:active { cursor: grabbing; }
    canvas#glCanvas { position: relative; display: block; width: 100%; }
    .hud-overlay {
      position: absolute; left: 0; right: 0; top: 0; z-index: 3;
      display: flex; justify-content: space-between; align-items: center;
      padding: 9px 14px 20px;
      background: linear-gradient(to bottom, rgba(1, 3, 2, 0.88) 0%, rgba(1, 3, 2, 0.45) 55%, rgba(1, 3, 2, 0) 100%);
      pointer-events: none; font-size: 10.5px; letter-spacing: 0.055em; text-transform: uppercase;
      color: rgba(168, 246, 192, 0.78); text-shadow: 0 1px 6px rgba(0, 0, 0, 0.98);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace; gap: 8px; white-space: nowrap;
    }
    .hud-brand { display: inline-flex; align-items: center; gap: 7px; min-width: 0; }
    .hud-logo {
      width: 20px; height: 20px; border-radius: 4px; object-fit: cover;
      border: 1px solid rgba(56, 224, 114, 0.36); box-shadow: 0 0 8px rgba(34, 234, 100, 0.25); flex-shrink: 0;
    }
    .hud-title { color: #d8ffe4; font-weight: 700; letter-spacing: 0.08em; }
    .hud-sep { opacity: 0.45; }
    .hud-overlay.breach {
      background: linear-gradient(to bottom, rgba(8, 1, 2, 0.90) 0%, rgba(8, 1, 2, 0.48) 55%, rgba(8, 1, 2, 0) 100%);
      color: rgba(255, 148, 158, 0.86);
    }
    .hud-overlay.breach .hud-title { color: #ffe4e8; }
    .hud-overlay.breach .hud-logo { border-color: rgba(255, 68, 86, 0.48); box-shadow: 0 0 8px rgba(255, 42, 60, 0.32); }
    .ctrl-btn {
      font-size: 12px; line-height: 1; padding: 5px 8px; border-radius: 5px;
      border: 1px solid var(--card-border); background: transparent; color: var(--muted-foreground);
      cursor: pointer; transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
      white-space: nowrap;
    }
    .ctrl-btn:hover { background: var(--card); color: var(--foreground); }
    .ctrl-btn[aria-pressed="true"] { background: var(--card); color: var(--foreground); border-color: var(--foreground); }
    .mine-btn { color: var(--foreground); }
    .breach-btn[aria-pressed="true"] { border-color: #ff3a4c; color: #ff6b78; }
    input[type="range"].dimmer-slider { width: 62px; height: 4px; cursor: pointer; accent-color: var(--primary); }
    :fullscreen body, :-webkit-full-screen body { background: #010202 !important; overflow: hidden; }
    :fullscreen .inline-shell, :-webkit-full-screen .inline-shell { padding: 0 !important; width: 100vw; height: 100vh; }
    :fullscreen .stage-wrap, :-webkit-full-screen .stage-wrap { border-radius: 0; border: none !important; width: 100vw; height: 100vh; }
    :fullscreen .inline-controls, :-webkit-full-screen .inline-controls {
      position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 20;
      width: min(94vw, 960px); padding: 8px 12px !important; border-radius: 8px;
      background: rgba(3, 7, 5, 0.78); border: 1px solid rgba(46, 172, 92, 0.28);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    }
  </style>
</head>
<body data-inline="true" class="bg-transparent text-[var(--foreground)] antialiased p-0 m-0">
  <div class="inline-shell w-full min-w-0 py-1 space-y-2">
    <div id="stageWrap" class="stage-wrap border border-[var(--card-border)]">
      <canvas id="glCanvas" aria-label="Obsidian Timechain — 3D Volcanic Obsidian Matrix Bitcoin Blockclock"></canvas>
      <div id="hud" class="hud-overlay">
        <span class="hud-brand">
          <img class="hud-logo" src="${iconDataUri}" alt="Obsidian Timechain" />
          <span class="hud-title">OBSIDIAN TIMECHAIN</span>
          <span class="hud-sep hidden sm:inline">·</span>
          <span id="hudLeft" class="hidden sm:inline">BITCOIN BLOCK HEIGHT</span>
        </span>
        <span class="hidden lg:inline">DRAG TO ORBIT 3D · SCROLL ZOOM · DOUBLE-CLICK RESET</span>
        <span id="hudRight">14 SAT/vB · SIM</span>
      </div>
    </div>

    <div class="inline-controls flex flex-wrap items-center justify-between gap-x-2 gap-y-2 px-1 text-xs">
      <div class="flex items-center gap-1 overflow-x-auto" role="group" aria-label="Blockclock display mode">
        <button class="ctrl-btn mode-btn" data-mode="block" aria-pressed="true">Block</button>
        <button class="ctrl-btn mode-btn" data-mode="price" aria-pressed="false">BTC/USD</button>
        <button class="ctrl-btn mode-btn" data-mode="sats" aria-pressed="false">Sats/$</button>
        <button class="ctrl-btn mode-btn" data-mode="clock" aria-pressed="false">Clock</button>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <button id="mineBtn" class="ctrl-btn mine-btn" title="Trigger a Matrix new-block hash surge (Space)">Mine</button>
        <button id="breachBtn" class="ctrl-btn breach-btn" aria-pressed="false" title="Toggle Red-Alert Sentinel Breach mode (B)">Breach</button>
        <button id="audioBtn" class="ctrl-btn" aria-pressed="false" title="Toggle analog ballast hum & Geiger audio (A)">Audio</button>
        <button id="rainBtn" class="ctrl-btn" aria-pressed="true" title="Toggle Matrix Katakana rain (R)">Rain</button>
        <button id="fsBtn" class="ctrl-btn" aria-pressed="false" title="Toggle fullscreen display (F)">Full</button>
        <label class="flex items-center gap-1 text-[var(--muted-foreground)] select-none pl-0.5">
          <span>HV</span>
          <input id="glowSlider" class="dimmer-slider" type="range" min="45" max="100" value="92" aria-label="Cathode voltage" />
        </label>
      </div>
    </div>
  </div>

  <script>${bundleCode.replace(/<\/script>/gi, '<\\/script>')}</script>
</body>
</html>
`;

fs.writeFileSync(inlineTarget, inlineHtml, 'utf8');
fs.writeFileSync(inlineFreshTarget, inlineHtml, 'utf8');
console.log(`Updated inline artifacts (${(inlineHtml.length / 1024).toFixed(1)} KB)`);
