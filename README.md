<p align="center">
  <img src="assets/logo.png" alt="Obsidian Timechain Logo" width="200" />
</p>

<h1 align="center">Obsidian Timechain</h1>

<p align="center">
  <strong>Live Demo:</strong> <a href="https://tnbassfishin.github.io/obsidian-timechain/">https://tnbassfishin.github.io/obsidian-timechain/</a>
</p>

**Obsidian Timechain** is a movie-grade **Three.js WebGL2 PBR 3D Bitcoin Blockclock** sculpted in architectural beveled **volcanic obsidian** with seven crystal-clear blown-glass vacuum tubes housing **real 3D bent tubular metal cathode numerals (`TubeGeometry`)**, physical machined hardware controls, planar wet volcanic basalt reflections, laser-sharp 1999 Matrix Katakana rain, AgX cinema HDR post-processing, procedural Web Audio synthesis, and live Bitcoin Mainnet sync.

## Features

- **Three.js WebGL2 PBR Engine & Procedural 360° Studio HDRI**: Uses `PMREMGenerator` dark-studio overhead softbox & rim-card IBL, static baked soft shadows, WebGL2 Half-Float MSAA `EffectComposer`, `UnrealBloomPass`, HDR-safe halo-free optical sharpening, subtle edge chromatic aberration, 35mm film grain, and `AgXToneMapping`.
- **Real 3D Bent Tubular Metal Cathode Stacks**: Every digit (`0`–`9`, `₿`, `$`) is real 3D `TubeGeometry` with a razor-sharp HDR glowing wire core, coaxial view-Fresnel ionized gas plasma sheath, and 4 stacked unlit dark-nickel 3D metal ghost numerals positioned behind it for genuine 3D parallax when orbiting.
- **Seven Blown-Glass Vacuum Tubes**: Custom `LatheGeometry` borosilicate envelopes with blown-glass exhaust pips, dark-chrome metallic barium getter crowns, double-wall optical Fresnel rim caustics, internal etched hexagonal anode wire cages, dual vertical stainless support rods, ceramic wafers, 9 gold lead pins, 5 copper jumpers, knurled blackened-gunmetal socket collars, and stepped oxidized-brass mounting flanges.
- **Sculpted Volcanic Obsidian Monolith & Tactile Hardware**: High-resolution chamfered volcanic obsidian slab with organic conchoidal flank cleavage, diamond-lapped mirror top deck, 4 stainless hex-socket deck cap screws, engraved dark-titanium serial plate (`OBSIDIAN // TIMECHAIN · MK-IV`), live-animated knurled brass rotary HV dimmer knob, live-animated red-tipped mechanical Sentinel Breach toggle switch, and a braided dark Kevlar power cable exiting a brass gland.
- **Wet Honed Volcanic Basalt Tabletop**: Real-time Three.js `Reflector` planar reflections with micro-normal contact-hardening blur and soft monolith contact occlusion.
- **3D Parallax 1999 Matrix Katakana Rain**: Multi-plane cascading half-width Japanese Katakana & numeral rain with optical depth bokeh and a dark contrast pocket behind the 7-tube hero silhouette.
- **Red-Alert Sentinel Breach Mode (`B`)**: Flips the physical 3D toggle switch and shifts the cathodes, plasma sheaths, Fresnel glass rims, bounce lighting, and Katakana rain into unstable crimson alert with faster voltage flickers and a rhythmic sonar double-pulse.
- **Procedural Web Audio Synthesizer (`A`)**: Power-on relay clunk, warm analog ballast hum (`110Hz / 220Hz / 330Hz`), electrostatic hiss, Geiger/arc ticks on tube flickers, and a left-to-right relay lock cascade + sub-thump on new blocks.
- **Live Bitcoin Mainnet Sync**: Streams live block height, tip hash, block age, and recommended fees from `mempool.space` and live BTC/USD (or BTC/USDT fallback) spot prices from Coinbase (`api.coinbase.com` / `ws-feed.exchange.coinbase.com`) and Binance (`stream.binance.com:9443`) with no API key required and an automatic offline simulator fallback.
- **Controls & Keyboard Shortcuts**:
  - **Drag** — Orbit 3D camera (**Scroll** to zoom, **Double-click** to reset)
  - `1`–`4` — Switch display mode (**Block**, **BTC/USD**, **Sats/$**, **Clock**)
  - `Space` — Trigger a Matrix new-block hash-lock surge
  - `B` — Toggle Red-Alert **Sentinel Breach** mode (flips physical 3D toggle switch)
  - `A` — Toggle procedural Web Audio hum & Geiger effects
  - `R` — Toggle 3D parallax Matrix Katakana digital rain
  - `F` — Fullscreen desk display mode

## Local Development & GitHub Pages

The repository includes the pre-built zero-CDN production bundle (`index.html` + `app.bundle.js`), so GitHub Pages deploys directly from `main` root `/` with no external CDNs or CI build step required.

To rebuild from `src/main.js`:

```bash
npm ci --ignore-scripts
npm run build
```

## License

MIT
