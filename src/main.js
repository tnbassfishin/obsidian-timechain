import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

(() => {
  const canvas = document.getElementById('glCanvas');
  const stageWrap = document.getElementById('stageWrap');
  const hud = document.getElementById('hud');
  const hudLeft = document.getElementById('hudLeft');
  const hudRight = document.getElementById('hudRight');
  const modeBtns = Array.from(document.querySelectorAll('.mode-btn'));
  const mineBtn = document.getElementById('mineBtn');
  const breachBtn = document.getElementById('breachBtn');
  const audioBtn = document.getElementById('audioBtn');
  const rainBtn = document.getElementById('rainBtn');
  const fsBtn = document.getElementById('fsBtn');
  const glowSlider = document.getElementById('glowSlider');
  const isInline = document.body.dataset.inline === 'true';

  if (!canvas || !stageWrap) return;

  // ============================================================
  // 1. WEBGL2 PBR RENDERER + SCENE + CAMERA + DAMPED ORBITCONTROLS
  // ============================================================
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
  } catch (_) {
    if (hudLeft) hudLeft.textContent = 'WebGL2 unavailable in this browser';
    return;
  }

  const glCtx = renderer.getContext();
  const dbgExt = glCtx.getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbgExt ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '') : '';
  const isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(gpuName);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGpu ? 1.0 : 2.0));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  renderer.transmissionResolutionScale = isSoftwareGpu ? 0.35 : 0.65;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010302);
  scene.fog = new THREE.FogExp2(0x010302, 0.036);

  const camera = new THREE.PerspectiveCamera(32, 2.0, 0.1, 60);
  const HERO_POS = new THREE.Vector3(-1.12, 1.88, 5.95);
  const HERO_TARGET = new THREE.Vector3(0.0, 0.86, 0.0);
  camera.position.copy(HERO_POS);

  const controls = new OrbitControls(camera, stageWrap);
  controls.target.copy(HERO_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 10.5;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minAzimuthAngle = -1.35;
  controls.maxAzimuthAngle = 1.35;
  controls.update();

  // ============================================================
  // 2. PROCEDURAL 360° DARK PHOTOGRAPHY STUDIO HDRI (PMREM)
  //    Segmented overhead 3-bay softbox grid + feathered key strip
  //    + emerald rim reflector + low grazing front obsidian fill card!
  // ============================================================
  function buildStudioEnvironment() {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x020403);

    const addPanel = (w, h, colorHex, intensity, pos, lookAt) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(intensity),
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      envScene.add(mesh);
      return mesh;
    };

    // 3-bay segmented overhead studio softbox ceiling bank (reflected cleanly on curved glass domes!)
    addPanel(4.2, 2.4, 0xd8f0e2, 2.4, [-5.0, 9.0, 1.2], [0, 0.9, 0]);
    addPanel(4.2, 2.4, 0xe2f6ea, 2.8, [0.0, 9.0, 1.2], [0, 0.9, 0]);
    addPanel(4.2, 2.4, 0xd8f0e2, 2.4, [5.0, 9.0, 1.2], [0, 0.9, 0]);

    // Tall left vertical product-photography key strip softbox
    addPanel(2.6, 11.0, 0xe8faf0, 3.2, [-11.5, 4.2, 6.5], [0, 1.0, 0]);
    // Secondary crisp right rim strip (subtle cool emerald tint)
    addPanel(2.0, 9.5, 0x74d89e, 1.75, [12.0, 3.6, 5.2], [0, 1.0, 0]);
    // Low front grazing fill cards so chiseled volcanic obsidian facets gleam across the whole slab!
    addPanel(8.5, 1.8, 0xa8d4bc, 1.25, [-4.5, 1.4, 11.0], [0, 0.2, 0]);
    addPanel(8.5, 1.6, 0x62b488, 0.95, [4.8, 1.2, 10.5], [0, 0.2, 0]);
    // Subtle rear edge rim kicker
    addPanel(14.0, 2.2, 0x62b886, 0.95, [0, 5.5, -10.5], [0, 0.8, 0]);

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromScene(envScene, 0.025);
    pmrem.dispose();
    return envRT.texture;
  }

  scene.environment = buildStudioEnvironment();

  // Studio key & raking directional lights (static shadow map baked once after scene builds = 0ms/frame!)
  const keyLight = new THREE.DirectionalLight(0xdcf2e4, 1.75);
  keyLight.position.set(-4.2, 7.5, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 20.0;
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -2.2;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rakeLeft = new THREE.DirectionalLight(0xc2e6d0, 1.25);
  rakeLeft.position.set(-7.8, 1.8, 5.4);
  scene.add(rakeLeft);

  const rakeRight = new THREE.DirectionalLight(0x4ac878, 0.95);
  rakeRight.position.set(7.4, 2.0, 5.2);
  scene.add(rakeRight);

  // ============================================================
  // 3. HIGH-RES PROCEDURAL PBR TEXTURES (NORMAL, ROUGHNESS, HEX MESH, PLAQUE, CABLE)
  // ============================================================
  function makeNormalFromHeight(size, heightFn, strength = 2.0) {
    const hBuf = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        hBuf[y * size + x] = heightFn(x / size, y / size);
      }
    }
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const dx = (hBuf[y * size + xp] - hBuf[y * size + xm]) * strength;
        const dy = (hBuf[yp * size + x] - hBuf[ym * size + x]) * strength;
        const len = Math.sqrt(dx * dx + dy * dy + 1.0);
        const idx = (y * size + x) * 4;
        data[idx]     = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function tileNoise(u, v, freq) {
    const x = u * freq, y = v * freq;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix % freq, iy % freq);
    const b = hash2((ix + 1) % freq, iy % freq);
    const c = hash2(ix % freq, (iy + 1) % freq);
    const d = hash2((ix + 1) % freq, (iy + 1) % freq);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  }

  // Subtle obsidian volcanic glass micro-polish normal map (zero zebra stripes — true facets come from 3D sculpted geometry!)
  const obsidianNormalTex = makeNormalFromHeight(256, (u, v) => {
    return tileNoise(u, v, 8) * 0.55 + tileNoise(u, v, 20) * 0.30 + tileNoise(u, v, 48) * 0.15;
  }, 0.32);
  obsidianNormalTex.repeat.set(2, 1);

  // Silky fine-grained honed wet volcanic basalt tabletop normal map
  const basaltNormalTex = makeNormalFromHeight(256, (u, v) => {
    return tileNoise(u, v, 10) * 0.50 + tileNoise(u, v, 24) * 0.32 + tileNoise(u, v, 52) * 0.18;
  }, 0.72);
  basaltNormalTex.repeat.set(5, 5);

  // Machined vertical knurling bump map for blackened-gunmetal sockets & rotary HV knob
  const knurlNormalTex = makeNormalFromHeight(256, (u, v) => {
    const flute = Math.sin(u * 48 * Math.PI * 2) * 0.5 + 0.5;
    const cross = Math.sin((u * 24 + v * 6) * Math.PI * 2) * 0.12;
    return flute * 0.85 + cross;
  }, 2.4);

  // Braided Kevlar-weave power cable bump map
  const braidNormalTex = makeNormalFromHeight(128, (u, v) => {
    const a = Math.sin((u * 12 + v * 32) * Math.PI * 2);
    const b = Math.sin((u * 12 - v * 32) * Math.PI * 2);
    return (a * b) * 0.5 + 0.5;
  }, 2.8);
  braidNormalTex.repeat.set(2, 18);

  // Etched steel hexagonal anode wire cage texture (opaque alphaTest so Three.js physical glass refracts it!)
  function buildHexMeshTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    const r = 12;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < 20; row++) {
      for (let col = -1; col < 20; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3;
          const px = cx + Math.cos(ang) * r;
          const py = cy + Math.sin(ang) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.0, 2.2);
    return tex;
  }
  const hexMeshAlphaTex = buildHexMeshTexture();

  // Organic metallic barium getter flash alpha gradient (opaque chrome cap near apex, feathered vapor edge)
  function buildGetterAlphaTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(256, 128);
    for (let y = 0; y < 128; y++) {
      const v = 1 - y / 127; // 1 = top apex, 0 = bottom edge of dome
      for (let x = 0; x < 256; x++) {
        const u = x / 256;
        const wave = Math.sin(u * Math.PI * 6) * 0.06 + Math.cos(u * Math.PI * 10 + 1.2) * 0.03;
        const t = Math.max(0, Math.min(1, (v - (0.36 + wave)) / 0.44));
        const val = Math.round(Math.pow(t, 1.35) * 242);
        const idx = (y * 256 + x) * 4;
        img.data[idx] = val; img.data[idx + 1] = val; img.data[idx + 2] = val; img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }
  const getterAlphaTex = buildGetterAlphaTexture();

  // Engraved dark-titanium serial badge texture for obsidian front bevel
  function buildSerialPlateTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d1210';
    ctx.fillRect(0, 0, 512, 96);
    // Subtle brushed horizontal grain
    for (let y = 0; y < 96; y++) {
      const a = 0.03 + Math.random() * 0.05;
      ctx.fillStyle = `rgba(180,220,200,${a})`;
      ctx.fillRect(0, y, 512, 1);
    }
    ctx.strokeStyle = 'rgba(130, 175, 152, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 496, 80);
    ctx.fillStyle = 'rgba(195, 232, 212, 0.72)';
    ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OBSIDIAN // TIMECHAIN · MK-IV', 256, 49);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const serialPlateTex = buildSerialPlateTexture();

  // ============================================================
  // 4. REAL 3D MULTI-PLANE PARALLAX MATRIX KATAKANA RAIN (2048x1024)
  //    Far plane = opaque bokeh backdrop; Mid plane = crisp alphaTest
  //    Katakana plane REFRACTED through physical 3D glass bulbs!
  // ============================================================
  const RAIN_W = 1024;
  const RAIN_H = 512;
  const rainCanvas = document.createElement('canvas');
  rainCanvas.width = RAIN_W;
  rainCanvas.height = RAIN_H;
  const rainCtx = rainCanvas.getContext('2d');

  const MATRIX_CHARS = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789Z:."=*+-<>';
  const rainCols = [];
  (function initRain() {
    const planes = [
      { fontSize: 11, step: 14, speedMin: 36, speedMax: 72,  alphaScale: 0.50, blur: 0 },
      { fontSize: 16, step: 21, speedMin: 68, speedMax: 122, alphaScale: 0.86, blur: 0 },
      { fontSize: 22, step: 32, speedMin: 102, speedMax: 168, alphaScale: 1.00, blur: 6 }
    ];
    for (const pl of planes) {
      const count = Math.ceil(RAIN_W / pl.step);
      for (let i = 0; i < count; i++) {
        const trail = 12 + Math.floor(Math.random() * 14);
        const chars = Array.from({ length: trail }, () => MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)]);
        rainCols.push({
          x: i * pl.step + pl.step * 0.5 + (Math.random() - 0.5) * 6,
          y: Math.random() * (RAIN_H + trail * pl.fontSize) - trail * pl.fontSize * 0.5,
          speed: pl.speedMin + Math.random() * (pl.speedMax - pl.speedMin),
          fontSize: pl.fontSize,
          alphaScale: pl.alphaScale,
          blur: pl.blur,
          trail,
          chars,
          mutTimer: Math.random() * 0.14
        });
      }
    }
  })();

  const rainTex = new THREE.CanvasTexture(rainCanvas);
  rainTex.colorSpace = THREE.SRGBColorSpace;
  rainTex.wrapS = THREE.RepeatWrapping;
  rainTex.wrapT = THREE.ClampToEdgeWrapping;
  rainTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  let rainAccum = 1.0;
  function updateMatrixRain(dt, breach, surge, active) {
    rainAccum += dt;
    if (rainAccum < 0.040) return;
    const stepDt = Math.min(0.08, rainAccum);
    rainAccum = 0;

    rainCtx.clearRect(0, 0, RAIN_W, RAIN_H);

    if (active || surge > 0.04) {
      const masterAlpha = (active ? 1.0 : 0.0) + surge * 0.72;
      const speedBoost = (1 + surge * 2.4) * (1 + breach * 0.45);
      rainCtx.textAlign = 'center';
      rainCtx.textBaseline = 'middle';

      const leadR = Math.round(218 + 37 * breach);
      const leadG = Math.round(255 - 48 * breach);
      const leadB = Math.round(226 - 14 * breach);

      const nearR = Math.round(36 * (1 - breach) + 255 * breach);
      const nearG = Math.round(255 * (1 - breach) + 52 * breach);
      const nearB = Math.round(98 * (1 - breach) + 60 * breach);

      const bodyR = Math.round(8 * (1 - breach) + 218 * breach);
      const bodyG = Math.round(208 * (1 - breach) + 24 * breach);
      const bodyB = Math.round(56 * (1 - breach) + 32 * breach);
      const headGlow = breach > 0.5 ? 'rgba(255,44,62,0.85)' : 'rgba(18,255,82,0.85)';

      for (let i = 0; i < rainCols.length; i++) {
        const c = rainCols[i];
        c.y += c.speed * speedBoost * stepDt;
        c.mutTimer -= stepDt;
        if (c.mutTimer <= 0) {
          c.mutTimer = 0.06 + Math.random() * 0.12;
          const idx = Math.floor(Math.random() * c.trail);
          c.chars[idx] = MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)];
        }
        if (c.y - c.trail * c.fontSize > RAIN_H + 36) {
          c.y = -Math.random() * RAIN_H * 0.30;
        }
        rainCtx.font = `700 ${c.fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        const lineH = c.fontSize * 1.06;

        for (let k = 0; k < c.trail; k++) {
          const gy = c.y - k * lineH;
          if (gy < -c.fontSize || gy > RAIN_H + c.fontSize) continue;
          const fade = Math.pow(1 - k / c.trail, 1.38);
          const a = Math.min(1.0, fade * c.alphaScale * masterAlpha);
          if (a < 0.04) continue;

          if (k === 0) {
            if (c.blur > 0) { rainCtx.shadowColor = headGlow; rainCtx.shadowBlur = c.blur; }
            rainCtx.fillStyle = `rgba(${leadR},${leadG},${leadB},${Math.min(1, a * 1.3).toFixed(3)})`;
            rainCtx.fillText(c.chars[k], c.x, gy);
            if (c.blur > 0) rainCtx.shadowBlur = 0;
          } else if (k === 1) {
            rainCtx.fillStyle = `rgba(${nearR},${nearG},${nearB},${(a * 0.98).toFixed(3)})`;
            rainCtx.fillText(c.chars[k], c.x, gy);
          } else {
            rainCtx.fillStyle = `rgba(${bodyR},${bodyG},${bodyB},${(a * 0.88).toFixed(3)})`;
            rainCtx.fillText(c.chars[k], c.x, gy);
          }
        }
      }
    }
    rainTex.needsUpdate = true;
  }

  // 3D curved/layered Matrix rain backdrop planes with real depth parallax & f/1.4 bokeh feel!
  // Opaque/alphaTest (NOT transparent:true) so Three.js physical glass transmission REFRACTS them cleanly!
  const rainMidMat = new THREE.ShaderMaterial({
    uniforms: {
      uRainTex: { value: rainTex },
      uOpacity: { value: 0.80 },
      uBokeh: { value: 0.0012 },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uDimCenter: { value: 0.14 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uRainTex;
      uniform float uOpacity, uBokeh, uDimCenter;
      uniform vec2 uUvOffset;
      varying vec2 vUv;
      void main() {
        vec2 u = vec2(fract(vUv.x + uUvOffset.x), vUv.y);
        vec4 c = texture2D(uRainTex, u) * 0.40;
        c += texture2D(uRainTex, vec2(fract(u.x + uBokeh), clamp(u.y + uBokeh * 0.5, 0.002, 0.998))) * 0.15;
        c += texture2D(uRainTex, vec2(fract(u.x - uBokeh), clamp(u.y - uBokeh * 0.5, 0.002, 0.998))) * 0.15;
        c += texture2D(uRainTex, vec2(fract(u.x - uBokeh * 0.5), clamp(u.y + uBokeh, 0.002, 0.998))) * 0.15;
        c += texture2D(uRainTex, vec2(fract(u.x + uBokeh * 0.5), clamp(u.y - uBokeh, 0.002, 0.998))) * 0.15;
        if (c.a < 0.06) discard;
        // Soft dark depth pocket directly behind the 7-tube silhouette so the 3D glowing cathodes pop with cinema contrast,
        // while keeping iconic crisp Matrix Katakana columns bright along the flanks and upper canopy!
        vec2 heroD = vec2((vUv.x - 0.50) / 0.30, (vUv.y - 0.32) / 0.24);
        float heroPocket = exp(-dot(heroD, heroD) * 1.15);
        float centerMask = mix(1.0, uDimCenter, heroPocket);
        float edgeVig = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        gl_FragColor = vec4(c.rgb * uOpacity * centerMask * edgeVig, 1.0);
      }
    `,
    transparent: false,
    depthWrite: true
  });

  const rainFarMat = new THREE.ShaderMaterial({
    uniforms: {
      uRainTex: { value: rainTex },
      uBreach: { value: 0.0 },
      uBokeh: { value: 0.0058 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uRainTex;
      uniform float uBreach, uBokeh;
      varying vec2 vUv;
      void main() {
        vec2 u = vec2(fract(vUv.x * 1.45 + 0.37), vUv.y);
        vec4 c = texture2D(uRainTex, u) * 0.28;
        c += texture2D(uRainTex, vec2(fract(u.x + uBokeh), clamp(u.y + uBokeh * 0.5, 0.002, 0.998))) * 0.18;
        c += texture2D(uRainTex, vec2(fract(u.x - uBokeh), clamp(u.y - uBokeh * 0.5, 0.002, 0.998))) * 0.18;
        c += texture2D(uRainTex, vec2(fract(u.x - uBokeh * 0.5), clamp(u.y + uBokeh, 0.002, 0.998))) * 0.18;
        c += texture2D(uRainTex, vec2(fract(u.x + uBokeh * 0.5), clamp(u.y - uBokeh, 0.002, 0.998))) * 0.18;
        vec3 voidCol = mix(vec3(0.002, 0.009, 0.005), vec3(0.014, 0.003, 0.004), uBreach);
        float rad = exp(-dot((vUv - vec2(0.5, 0.45)) * vec2(1.4, 1.8), (vUv - vec2(0.5, 0.45)) * vec2(1.4, 1.8)));
        vec3 col = voidCol * (0.3 + 0.7 * rad) + c.rgb * c.a * 0.34 * smoothstep(0.0, 0.22, vUv.y);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: false
  });

  const rainFarMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 11.5), rainFarMat);
  rainFarMesh.position.set(0, 3.6, -10.5);
  scene.add(rainFarMesh);

  const rainMidMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 6.4), rainMidMat);
  rainMidMesh.position.set(0, 2.25, -3.8);
  scene.add(rainMidMesh);

  // ============================================================
  // 5. WET HONED VOLCANIC BASALT TABLETOP WITH REAL PLANAR REFLECTOR
  // ============================================================
  const tableGeo = new THREE.PlaneGeometry(28, 22);
  const reflSize = isSoftwareGpu ? 384 : 512;
  const basaltReflector = new Reflector(tableGeo, {
    clipBias: 0.003,
    textureWidth: reflSize,
    textureHeight: reflSize,
    color: 0xffffff,
    shader: {
      name: 'WetBasaltReflectorShader',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uNormalMap: { value: basaltNormalTex },
        uBreach: { value: 0.0 }
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 vUv;
        varying vec2 vWorldXZ;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D uNormalMap;
        uniform float uBreach;
        varying vec4 vUv;
        varying vec2 vWorldXZ;
        void main() {
          vec2 nUv1 = vWorldXZ * 0.44;
          vec2 nUv2 = vWorldXZ * 1.25;
          vec3 n1 = texture2D(uNormalMap, nUv1).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, nUv2).xyz * 2.0 - 1.0;
          vec2 micro = n1.xy * 0.65 + n2.xy * 0.35;

          // Distance from obsidian monolith footprint (silky contact-hardening reflection!)
          vec2 dFoot = max(abs(vWorldXZ) - vec2(2.74, 0.54), vec2(0.0));
          float dist = length(dFoot);
          float blurAmp = clamp(0.005 + dist * 0.011, 0.005, 0.032);

          vec4 projUv = vUv;
          projUv.xy += micro * blurAmp * projUv.w;

          // Smooth 5-tap wet honed basalt reflection
          vec3 refl = texture2DProj(tDiffuse, projUv).rgb * 0.40;
          vec2 spread = vec2(0.005 + dist * 0.009) * projUv.w;
          refl += texture2DProj(tDiffuse, projUv + vec4(spread.x, 0.0, 0.0, 0.0)).rgb * 0.15;
          refl += texture2DProj(tDiffuse, projUv - vec4(spread.x, 0.0, 0.0, 0.0)).rgb * 0.15;
          refl += texture2DProj(tDiffuse, projUv + vec4(0.0, spread.y, 0.0, 0.0)).rgb * 0.15;
          refl += texture2DProj(tDiffuse, projUv - vec4(0.0, spread.y, 0.0, 0.0)).rgb * 0.15;

          // Dramatic studio hero pool & deep physical contact AO under the heavy obsidian monolith
          float pool = exp(-dot(vWorldXZ * vec2(0.24, 0.38), vWorldXZ * vec2(0.24, 0.38)));
          float contactAO = mix(0.03, 1.0, smoothstep(0.0, 0.34, dist));
          float heroWidth = exp(-pow(vWorldXZ.x / 3.4, 2.0));
          float reflFade = exp(-dist * 0.88) * smoothstep(2.8, 0.15, vWorldXZ.y) * (0.28 + 0.72 * heroWidth);

          // Deep dark honed volcanic basalt stone albedo (zero static noise!)
          vec3 stoneBase = vec3(0.0035, 0.0052, 0.0044) * (0.88 + 0.24 * (n1.z * 0.5 + 0.5));
          vec3 col = stoneBase * pool + refl * (0.06 + 0.46 * reflFade) * contactAO;

          float edgeFade = smoothstep(-3.8, -0.4, vWorldXZ.y) * exp(-vWorldXZ.x * vWorldXZ.x * 0.038);
          gl_FragColor = vec4(col * edgeFade, 1.0);
        }
      `
    }
  });
  basaltReflector.rotation.x = -Math.PI / 2;
  basaltReflector.position.y = 0.0;
  scene.add(basaltReflector);

  // Subtle shadow-receiving invisible plane 1mm above reflector so real soft shadows ground the monolith & cable!
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.ShadowMaterial({ opacity: 0.62 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.002;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  // ============================================================
  // 6. HIGH-POLY SCULPTED 3D VOLCANIC OBSIDIAN MONOLITH + HARDWARE
  // ============================================================
  const clockRoot = new THREE.Group();
  scene.add(clockRoot);

  function createSculptedObsidianGeometry() {
    // High-resolution brutalist architectural volcanic obsidian monolith:
    // Crisp continuous 45° beveled brow + broad angled obsidian front apron + natural conchoidal flank cleavage (zero checkerboard triangles!)
    const W = 5.48, H = 0.39, D = 1.08;
    const geo = new THREE.BoxGeometry(W, H, D, 64, 14, 16);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const ny = (v.y + H * 0.5) / H; // 0 at bottom, 1 at top

      // Architectural trapezoidal plinth batter (wider heavy base, narrower top deck)
      const taper = (1.0 - ny) * 0.135;
      v.x *= (1.0 + taper * 0.28);
      v.z *= (1.0 + taper * 1.15);

      // Clean precision 45° machined obsidian brow bevel along top perimeter (catches continuous studio softbox ribbon!)
      if (ny > 0.78) {
        const b = (ny - 0.78) / 0.22;
        const inset = b * b * 0.056;
        if (Math.abs(v.z) > D * 0.42) v.z -= Math.sign(v.z) * inset;
        if (Math.abs(v.x) > W * 0.46) v.x -= Math.sign(v.x) * inset;
      }

      // Subtle architectural under-bevel at very bottom edge so monolith floats cleanly above shadow foot
      if (ny < 0.14) {
        const ub = (0.14 - ny) / 0.14;
        if (Math.abs(v.z) > D * 0.42) v.z -= Math.sign(v.z) * ub * 0.032;
        if (Math.abs(v.x) > W * 0.46) v.x -= Math.sign(v.x) * ub * 0.032;
      }

      // Authentic organic conchoidal volcanic cleavage ONLY on the far left/right corners & lower flanks
      // (keeps the central front obsidian face & beveled brow razor-sleek and museum-grade!)
      const flankMask = Math.max(0, (Math.abs(v.x) - W * 0.30) / (W * 0.22));
      const sideEnv = Math.sin(Math.min(1, Math.max(0, (ny - 0.12) / 0.66)) * Math.PI);
      if (flankMask > 0 && sideEnv > 0) {
        const flute = Math.sin(v.x * 4.2 + v.y * 9.5) * 0.55 + Math.cos(v.x * 2.6 - v.y * 6.0 + v.z * 3.0) * 0.45;
        const chip = flute * 0.022 * flankMask * sideEnv;
        if (Math.abs(v.z) > D * 0.42) v.z += Math.sign(v.z) * chip;
        if (Math.abs(v.x) > W * 0.46) v.x += Math.sign(v.x) * chip * 1.15;
      }

      pos.setXYZ(i, v.x, v.y, v.z);
    }

    geo.computeVertexNormals();
    return geo;
  }

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x060a08,
    metalness: 0.14,
    roughness: 0.055,
    ior: 1.54,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    normalMap: obsidianNormalTex,
    normalScale: new THREE.Vector2(0.06, 0.06),
    envMapIntensity: 2.1
  });

  const obsidianMesh = new THREE.Mesh(createSculptedObsidianGeometry(), obsidianMat);
  obsidianMesh.position.y = 0.22;
  obsidianMesh.castShadow = true;
  obsidianMesh.receiveShadow = true;
  clockRoot.add(obsidianMesh);

  const lappedDeckMat = new THREE.MeshPhysicalMaterial({
    color: 0x040705,
    metalness: 0.14,
    roughness: 0.025,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    ior: 1.54,
    envMapIntensity: 2.0
  });
  const lappedDeck = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.010, 0.96), lappedDeckMat);
  lappedDeck.position.y = 0.415;
  lappedDeck.receiveShadow = true;
  clockRoot.add(lappedDeck);

  const footMat = new THREE.MeshStandardMaterial({ color: 0x0b0e0d, metalness: 0.85, roughness: 0.42 });
  const footMesh = new THREE.Mesh(new THREE.BoxGeometry(5.18, 0.038, 0.92), footMat);
  footMesh.position.y = 0.02;
  footMesh.castShadow = true;
  clockRoot.add(footMesh);

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2220,
    metalness: 0.92,
    roughness: 0.28,
    normalMap: knurlNormalTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    envMapIntensity: 1.4
  });
  const agedBrassMat = new THREE.MeshStandardMaterial({
    color: 0x9e7438,
    metalness: 0.92,
    roughness: 0.24,
    envMapIntensity: 1.5
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x5c6662,
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.5
  });
  const goldPinMat = new THREE.MeshStandardMaterial({
    color: 0xdca444,
    metalness: 0.96,
    roughness: 0.18,
    envMapIntensity: 1.6
  });
  const copperLeadMat = new THREE.MeshStandardMaterial({
    color: 0xb66238,
    metalness: 0.92,
    roughness: 0.26
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0x141917,
    metalness: 0.08,
    roughness: 0.72
  });

  const boltGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.016, 16);
  const hexRecessGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.008, 6);
  const recessMat = new THREE.MeshStandardMaterial({ color: 0x050606, metalness: 0.5, roughness: 0.8 });
  for (const sx of [-2.52, 2.52]) {
    for (const sz of [-0.36, 0.36]) {
      const bolt = new THREE.Mesh(boltGeo, steelMat);
      bolt.position.set(sx, 0.422, sz);
      clockRoot.add(bolt);
      const hole = new THREE.Mesh(hexRecessGeo, recessMat);
      hole.position.set(sx, 0.428, sz);
      clockRoot.add(hole);
    }
  }

  const serialPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.145, 0.022),
    new THREE.MeshStandardMaterial({
      map: serialPlateTex,
      metalness: 0.78,
      roughness: 0.32,
      envMapIntensity: 1.25
    })
  );
  serialPlate.position.set(0, 0.185, 0.585);
  serialPlate.rotation.x = -0.14;
  clockRoot.add(serialPlate);

  const knobGroup = new THREE.Group();
  knobGroup.position.set(2.50, 0.42, 0.04);
  const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.024, 24), agedBrassMat);
  knobBase.position.y = 0.012;
  knobGroup.add(knobBase);
  const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.082, 32), gunmetalMat);
  knobBody.position.y = 0.062;
  knobBody.castShadow = true;
  knobGroup.add(knobBody);
  const knobTick = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.042), agedBrassMat);
  knobTick.position.set(0, 0.104, 0.024);
  knobGroup.add(knobTick);
  clockRoot.add(knobGroup);

  const switchGroup = new THREE.Group();
  switchGroup.position.set(-2.50, 0.42, 0.04);
  const swCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.032, 6), agedBrassMat);
  swCollar.position.y = 0.016;
  switchGroup.add(swCollar);
  const swPivot = new THREE.Group();
  swPivot.position.y = 0.032;
  const swBat = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.010, 0.095, 16), steelMat);
  swBat.position.y = 0.048;
  swPivot.add(swBat);
  const swTip = new THREE.Mesh(new THREE.SphereGeometry(0.020, 14, 14), new THREE.MeshStandardMaterial({ color: 0xb81a24, metalness: 0.35, roughness: 0.25 }));
  swTip.position.y = 0.096;
  swPivot.add(swTip);
  swPivot.rotation.z = 0.32;
  switchGroup.add(swPivot);
  clockRoot.add(switchGroup);

  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.09, 12), agedBrassMat);
  gland.rotation.z = Math.PI / 2;
  gland.position.set(2.77, 0.145, -0.10);
  clockRoot.add(gland);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.78, 0.145, -0.10),
    new THREE.Vector3(3.22, 0.132, -0.12),
    new THREE.Vector3(3.68, 0.058, -0.26),
    new THREE.Vector3(4.35, 0.042, -0.58),
    new THREE.Vector3(5.45, 0.042, -1.15),
    new THREE.Vector3(7.20, 0.042, -2.20)
  ]);
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x161a18,
    metalness: 0.18,
    roughness: 0.68,
    normalMap: braidNormalTex,
    normalScale: new THREE.Vector2(0.95, 0.95)
  });
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 48, 0.038, 10, false), cableMat);
  cableMesh.castShadow = true;
  cableMesh.receiveShadow = true;
  clockRoot.add(cableMesh);

  // ============================================================
  // 7. REAL 3D BENT TUBULAR METAL CATHODE GEOMETRIES (0-9, ₿, $)
  // ============================================================
  function buildGlyphPaths(idx) {
    const GW = 0.34, GH = 0.70;
    const pt = (x, y) => new THREE.Vector3((x - 0.5) * GW, (0.5 - y) * GH, 0);
    const curves = [];
    const addLine = (a, b) => curves.push(new THREE.LineCurve3(pt(a[0], a[1]), pt(b[0], b[1])));
    const addCubic = (a, b, c, d) => curves.push(new THREE.CubicBezierCurve3(pt(a[0], a[1]), pt(b[0], b[1]), pt(c[0], c[1]), pt(d[0], d[1])));
    const addQuad = (a, b, c) => curves.push(new THREE.QuadraticBezierCurve3(pt(a[0], a[1]), pt(b[0], b[1]), pt(c[0], c[1])));

    switch (idx) {
      case 0:
        addCubic([0.50, 0.10], [0.80, 0.10], [0.80, 0.35], [0.80, 0.50]);
        addCubic([0.80, 0.50], [0.80, 0.65], [0.80, 0.90], [0.50, 0.90]);
        addCubic([0.50, 0.90], [0.20, 0.90], [0.20, 0.65], [0.20, 0.50]);
        addCubic([0.20, 0.50], [0.20, 0.35], [0.20, 0.10], [0.50, 0.10]);
        break;
      case 1:
        addQuad([0.30, 0.27], [0.46, 0.19], [0.54, 0.10]);
        addLine([0.54, 0.10], [0.54, 0.90]);
        break;
      case 2:
        addCubic([0.21, 0.30], [0.21, 0.08], [0.79, 0.08], [0.79, 0.31]);
        addCubic([0.79, 0.31], [0.79, 0.48], [0.54, 0.58], [0.20, 0.88]);
        addLine([0.20, 0.88], [0.81, 0.88]);
        break;
      case 3:
        addCubic([0.23, 0.24], [0.26, 0.09], [0.78, 0.09], [0.78, 0.29]);
        addCubic([0.78, 0.29], [0.78, 0.44], [0.60, 0.47], [0.42, 0.48]);
        addCubic([0.42, 0.48], [0.65, 0.49], [0.81, 0.56], [0.81, 0.71]);
        addCubic([0.81, 0.71], [0.81, 0.91], [0.25, 0.92], [0.20, 0.75]);
        break;
      case 4:
        addLine([0.65, 0.90], [0.65, 0.11]);
        addLine([0.64, 0.11], [0.18, 0.64]);
        addLine([0.18, 0.64], [0.82, 0.64]);
        break;
      case 5:
        addLine([0.76, 0.11], [0.27, 0.11]);
        addLine([0.27, 0.11], [0.24, 0.46]);
        addCubic([0.24, 0.46], [0.36, 0.38], [0.80, 0.39], [0.80, 0.66]);
        addCubic([0.80, 0.66], [0.80, 0.91], [0.27, 0.92], [0.20, 0.76]);
        break;
      case 6:
        addCubic([0.73, 0.18], [0.64, 0.08], [0.24, 0.09], [0.20, 0.47]);
        addCubic([0.20, 0.47], [0.18, 0.76], [0.29, 0.90], [0.51, 0.90]);
        addCubic([0.51, 0.90], [0.76, 0.90], [0.81, 0.74], [0.81, 0.65]);
        addCubic([0.81, 0.65], [0.81, 0.46], [0.43, 0.41], [0.24, 0.55]);
        break;
      case 7:
        addLine([0.19, 0.11], [0.81, 0.11]);
        addCubic([0.81, 0.11], [0.63, 0.40], [0.48, 0.63], [0.39, 0.90]);
        break;
      case 8:
        addCubic([0.50, 0.47], [0.22, 0.45], [0.22, 0.10], [0.50, 0.10]);
        addCubic([0.50, 0.10], [0.78, 0.10], [0.78, 0.45], [0.50, 0.47]);
        addCubic([0.50, 0.47], [0.18, 0.49], [0.18, 0.90], [0.50, 0.90]);
        addCubic([0.50, 0.90], [0.82, 0.90], [0.82, 0.49], [0.50, 0.47]);
        break;
      case 9:
        addCubic([0.27, 0.82], [0.36, 0.92], [0.76, 0.91], [0.80, 0.53]);
        addCubic([0.80, 0.53], [0.82, 0.24], [0.71, 0.10], [0.49, 0.10]);
        addCubic([0.49, 0.10], [0.24, 0.10], [0.19, 0.26], [0.19, 0.35]);
        addCubic([0.19, 0.35], [0.19, 0.54], [0.57, 0.59], [0.76, 0.45]);
        break;
      case 10:
        addLine([0.28, 0.82], [0.28, 0.18]);
        addLine([0.28, 0.18], [0.56, 0.18]);
        addCubic([0.56, 0.18], [0.78, 0.18], [0.78, 0.48], [0.56, 0.48]);
        addLine([0.56, 0.48], [0.31, 0.48]);
        addCubic([0.55, 0.48], [0.82, 0.48], [0.82, 0.82], [0.56, 0.82]);
        addLine([0.56, 0.82], [0.28, 0.82]);
        addLine([0.40, 0.07], [0.40, 0.17]);
        addLine([0.55, 0.07], [0.55, 0.17]);
        addLine([0.40, 0.83], [0.40, 0.93]);
        addLine([0.55, 0.83], [0.55, 0.93]);
        break;
      case 11:
        addCubic([0.75, 0.25], [0.72, 0.12], [0.24, 0.12], [0.24, 0.30]);
        addCubic([0.24, 0.30], [0.24, 0.47], [0.77, 0.46], [0.77, 0.67]);
        addCubic([0.77, 0.67], [0.77, 0.86], [0.26, 0.86], [0.23, 0.72]);
        addLine([0.50, 0.07], [0.50, 0.16]);
        addLine([0.50, 0.83], [0.50, 0.93]);
        break;
    }
    return curves;
  }

  function mergeBufferGeometriesSimple(geos) {
    let totalVerts = 0, totalIdx = 0;
    for (const g of geos) {
      totalVerts += g.attributes.position.count;
      totalIdx += g.index ? g.index.count : g.attributes.position.count;
    }
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const indices = new Uint32Array(totalIdx);
    let vOff = 0, iOff = 0;
    for (const g of geos) {
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      positions.set(p, vOff * 3);
      normals.set(n, vOff * 3);
      if (g.index) {
        const idx = g.index.array;
        for (let k = 0; k < idx.length; k++) indices[iOff + k] = idx[k] + vOff;
        iOff += idx.length;
      } else {
        for (let k = 0; k < g.attributes.position.count; k++) indices[iOff + k] = vOff + k;
        iOff += g.attributes.position.count;
      }
      vOff += g.attributes.position.count;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    out.setIndex(new THREE.BufferAttribute(indices, 1));
    return out;
  }

  // Solid silky 3D bent tubular cathode wires (0.0115 spine + 0.025 Fresnel ionized plasma sheath + 0.0068 unlit ghost stack)
  const glyphCoreGeos = [];
  const glyphSheathGeos = [];
  const glyphGhostGeos = [];
  for (let g = 0; g < 12; g++) {
    const curves = buildGlyphPaths(g);
    const cores = [], sheaths = [], ghosts = [];
    for (const crv of curves) {
      const segs = crv instanceof THREE.LineCurve3 ? 4 : 20;
      cores.push(new THREE.TubeGeometry(crv, segs, 0.0115, 10, false));
      sheaths.push(new THREE.TubeGeometry(crv, segs, 0.025, 10, false));
      ghosts.push(new THREE.TubeGeometry(crv, Math.max(3, Math.floor(segs * 0.7)), 0.0066, 6, false));
      const s0 = new THREE.SphereGeometry(0.0115, 8, 8);
      const p0 = crv.getPoint(0); s0.translate(p0.x, p0.y, p0.z); cores.push(s0);
      const s1 = new THREE.SphereGeometry(0.0115, 8, 8);
      const p1 = crv.getPoint(1); s1.translate(p1.x, p1.y, p1.z); cores.push(s1);
    }
    glyphCoreGeos.push(mergeBufferGeometriesSimple(cores));
    glyphSheathGeos.push(mergeBufferGeometriesSimple(sheaths));
    glyphGhostGeos.push(mergeBufferGeometriesSimple(ghosts));
  }

  // ============================================================
  // 8. 7 BLOWN-GLASS VACUUM TUBES — CRYSTAL-CLEAR OPTICAL BOROSILICATE GLASS!
  //    (Full native-resolution sharp 3D cathodes inside + studio softbox clearcoat + Fresnel rim caustics!)
  // ============================================================
  const TUBE_SPACING = 0.70;
  const TUBE_R = 0.246;
  const BAY_COUNT = 7;

  function createGlassBulbGeometry() {
    const pts = [];
    pts.push(new THREE.Vector2(TUBE_R * 0.99, 0.0));
    pts.push(new THREE.Vector2(TUBE_R, 0.04));
    pts.push(new THREE.Vector2(TUBE_R, 1.04));
    const domeSteps = 20;
    for (let i = 1; i <= domeSteps; i++) {
      const t = i / domeSteps;
      const ang = t * (Math.PI * 0.44);
      pts.push(new THREE.Vector2(Math.cos(ang) * TUBE_R, 1.04 + Math.sin(ang) * TUBE_R));
    }
    pts.push(new THREE.Vector2(0.042, 1.04 + TUBE_R * 0.995));
    pts.push(new THREE.Vector2(0.032, 1.04 + TUBE_R + 0.025));
    pts.push(new THREE.Vector2(0.022, 1.04 + TUBE_R + 0.052));
    pts.push(new THREE.Vector2(0.004, 1.04 + TUBE_R + 0.062));
    return new THREE.LatheGeometry(pts, 44);
  }

  function createGetterCapGeometry() {
    const pts = [];
    const R = TUBE_R * 0.965;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const ang = 0.42 + t * (Math.PI * 0.5 - 0.42);
      pts.push(new THREE.Vector2(Math.cos(ang) * R, 1.04 + Math.sin(ang) * R));
    }
    return new THREE.LatheGeometry(pts, 36);
  }

  function createBrassFlangeGeometry() {
    const pts = [
      new THREE.Vector2(TUBE_R * 1.02, 0.0),
      new THREE.Vector2(TUBE_R * 1.19, 0.0),
      new THREE.Vector2(TUBE_R * 1.19, 0.018),
      new THREE.Vector2(TUBE_R * 1.13, 0.032),
      new THREE.Vector2(TUBE_R * 1.06, 0.032)
    ];
    return new THREE.LatheGeometry(pts, 36);
  }

  const glassBulbGeo = createGlassBulbGeometry();
  const getterCapGeo = createGetterCapGeometry();
  const brassFlangeGeo = createBrassFlangeGeometry();
  const socketCollarGeo = new THREE.CylinderGeometry(TUBE_R * 1.065, TUBE_R * 1.085, 0.095, 36);
  const hexCageGeo = new THREE.CylinderGeometry(TUBE_R * 0.88, TUBE_R * 0.88, 0.86, 30, 1, true);
  const supportRodGeo = new THREE.CylinderGeometry(0.0072, 0.0072, 1.02, 8);
  const pinGeo = new THREE.CylinderGeometry(0.0046, 0.0046, 0.22, 6);
  const copperJumperGeo = new THREE.CylinderGeometry(0.0030, 0.0030, 0.13, 6);
  const botWaferGeo = new THREE.CylinderGeometry(TUBE_R * 0.78, TUBE_R * 0.78, 0.018, 24);
  const topWaferGeo = new THREE.TorusGeometry(TUBE_R * 0.66, 0.011, 8, 28);

  // Subtle smoked-obsidian back-wall absorption inside each vacuum tube so glowing 3D digits pop against Katakana rain!
  const interiorBackMat = new THREE.MeshBasicMaterial({
    color: 0x020604,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.BackSide
  });

  // Crystal-clear optical borosilicate outer reflection glass (reflects studio HDRI softboxes, zero frosted blur!)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x08120c,
    metalness: 0.05,
    roughness: 0.025,
    ior: 1.52,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.018,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    envMapIntensity: 2.5,
    side: THREE.FrontSide
  });

  // Dedicated optical Fresnel double-wall glass rim & internal emerald caustic shader shell!
  const glassRimMat = new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: { value: new THREE.Color(0x20ff68) },
      uIntensity: { value: 0.92 }
    },
    vertexShader: `
      varying vec3 vN, vV, vLocal;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uRimColor;
      uniform float uIntensity;
      varying vec3 vN, vV, vLocal;
      void main() {
        float ndv = max(0.0, dot(normalize(vN), normalize(vV)));
        // Outer borosilicate Fresnel + inner glass wall double-edge thickness ring!
        float outerRim = pow(1.0 - ndv, 4.4);
        float innerWall = exp(-pow((ndv - 0.30) / 0.065, 2.0)) * 0.38;
        float glassWhite = pow(1.0 - ndv, 5.8) * 0.50;
        vec3 col = uRimColor * (outerRim * 0.52 + innerWall * 0.38) * uIntensity + vec3(0.75, 0.92, 0.84) * glassWhite;
        float a = clamp((outerRim * 0.68 + innerWall * 0.32 + glassWhite * 0.46), 0.0, 0.82);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide
  });

  function makePlasmaSheathMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0.02, 2.1, 0.36) },
        uOpacity: { value: 0.42 }
      },
      vertexShader: `
        varying vec3 vN, vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vN, vV;
        void main() {
          // Soft cylindrical radial plasma falloff (brightest around metal wire spine, seamlessly 0 at outer silhouette!)
          float ndv = max(0.0, dot(normalize(vN), normalize(vV)));
          float soft = pow(ndv, 2.1);
          gl_FragColor = vec4(uColor * soft * uOpacity, soft * uOpacity);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
  }

  const getterMat = new THREE.MeshStandardMaterial({
    color: 0x1e2422,
    metalness: 0.98,
    roughness: 0.07,
    alphaMap: getterAlphaTex,
    transparent: true,
    opacity: 0.94,
    envMapIntensity: 2.3,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const hexCageMat = new THREE.MeshStandardMaterial({
    color: 0x24302a,
    metalness: 0.88,
    roughness: 0.34,
    alphaMap: hexMeshAlphaTex,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
    side: THREE.BackSide,
    envMapIntensity: 1.15
  });

  const unlitNickelMat = new THREE.MeshStandardMaterial({
    color: 0x1e2422,
    metalness: 0.90,
    roughness: 0.34,
    envMapIntensity: 1.15
  });

  const tubeAssemblies = [];
  for (let i = 0; i < BAY_COUNT; i++) {
    const cx = (i - 3) * TUBE_SPACING;
    const g = new THREE.Group();
    g.position.set(cx, 0.418, 0.0);
    clockRoot.add(g);

    const flange = new THREE.Mesh(brassFlangeGeo, agedBrassMat);
    flange.castShadow = true;
    g.add(flange);

    const collar = new THREE.Mesh(socketCollarGeo, gunmetalMat);
    collar.position.y = 0.052;
    collar.castShadow = true;
    g.add(collar);

    const botWafer = new THREE.Mesh(botWaferGeo, ceramicMat);
    botWafer.position.y = 0.24;
    g.add(botWafer);

    const topWafer = new THREE.Mesh(topWaferGeo, ceramicMat);
    topWafer.rotation.x = Math.PI / 2;
    topWafer.position.y = 1.03;
    g.add(topWafer);

    for (const rx of [-0.168, 0.168]) {
      const rod = new THREE.Mesh(supportRodGeo, steelMat);
      rod.position.set(rx, 0.56, -0.015);
      g.add(rod);
    }

    for (let p = 0; p < 9; p++) {
      const px = (p - 4) * 0.036;
      const pin = new THREE.Mesh(pinGeo, goldPinMat);
      pin.position.set(px, 0.14, 0.008 * Math.sin(p * 1.4));
      g.add(pin);
    }
    for (let j = 0; j < 5; j++) {
      const jx = (j - 2) * 0.056;
      const lead = new THREE.Mesh(copperJumperGeo, copperLeadMat);
      lead.position.set(jx, 0.305, 0.012 * Math.cos(j * 1.7));
      g.add(lead);
    }

    const cage = new THREE.Mesh(hexCageGeo, hexCageMat);
    cage.position.y = 0.64;
    cage.renderOrder = 1;
    g.add(cage);

    // Saturated razor-sharp HDR Matrix emerald glowing 3D cathode wire (solid tubular core + smooth Fresnel gas sheath)
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.82, 3.90, 1.08), toneMapped: false });
    const sheathMat = makePlasmaSheathMaterial();
    const prevMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.02, 1.35, 0.30),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });

    const activeCore = new THREE.Mesh(glyphCoreGeos[0], coreMat);
    activeCore.position.y = 0.645;
    activeCore.renderOrder = 2;
    g.add(activeCore);

    const activeSheath = new THREE.Mesh(glyphSheathGeos[0], sheathMat);
    activeSheath.position.y = 0.645;
    activeSheath.renderOrder = 2;
    g.add(activeSheath);

    const prevMesh = new THREE.Mesh(glyphCoreGeos[0], prevMat);
    prevMesh.position.y = 0.645;
    prevMesh.visible = false;
    g.add(prevMesh);

    // Stack unlit dark-nickel 3D metal ghost digits strictly behind the active glowing cathode plane (real 3D depth, zero occlusion speckles!)
    const ghostZPlanes = [-0.088, -0.062, -0.036, -0.012];
    const ghostMeshes = ghostZPlanes.map((gz, gi) => {
      const gm = new THREE.Mesh(glyphGhostGeos[(i * 3 + gi * 2 + 1) % 10], unlitNickelMat);
      gm.position.set(0, 0.645, gz);
      g.add(gm);
      return gm;
    });

    const interiorBack = new THREE.Mesh(glassBulbGeo, interiorBackMat);
    interiorBack.position.y = 0.07;
    interiorBack.scale.setScalar(0.985);
    interiorBack.renderOrder = 1;
    g.add(interiorBack);

    const getterCap = new THREE.Mesh(getterCapGeo, getterMat);
    getterCap.position.y = 0.07;
    getterCap.renderOrder = 3;
    g.add(getterCap);

    const glassBulb = new THREE.Mesh(glassBulbGeo, glassMat);
    glassBulb.position.y = 0.07;
    glassBulb.renderOrder = 4;
    g.add(glassBulb);

    const glassRim = new THREE.Mesh(glassBulbGeo, glassRimMat);
    glassRim.position.y = 0.07;
    glassRim.scale.setScalar(1.002);
    glassRim.renderOrder = 5;
    g.add(glassRim);

    tubeAssemblies.push({
      group: g,
      activeCore,
      activeSheath,
      prevMesh,
      ghostMeshes,
      coreMat,
      sheathMat,
      prevMat,
      curIdx: 12,
      prevIdx: 12
    });
  }

  // Soft wide-angle cathode bounce lighting (overhead + hemisphere) — bathes obsidian deck, brass collars, pins & serial plate
  // in dynamic emerald/red glow with ZERO artificial zero-radius point-light specular balls on the mirror-black obsidian face!
  const tubeBounceLight = new THREE.DirectionalLight(0x18ff58, 1.15);
  tubeBounceLight.position.set(0.0, 4.2, -1.2);
  clockRoot.add(tubeBounceLight);

  const cathodeHemiLight = new THREE.HemisphereLight(0x16ff56, 0x04120a, 0.42);
  clockRoot.add(cathodeHemiLight);

  // Bake static soft shadows once (0ms/frame during animation!)
  renderer.shadowMap.needsUpdate = true;

  const colonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 3.6, 1.0), toneMapped: false });
  const colonMeshes = [];
  for (const cx of [-0.5 * TUBE_SPACING, 1.5 * TUBE_SPACING]) {
    for (const cy of [0.94, 1.18]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), colonMat);
      m.position.set(cx, cy, 0.06);
      m.visible = false;
      clockRoot.add(m);
      colonMeshes.push(m);
    }
  }

  // ============================================================
  // 9. WEBGL2 MSAA HALF-FLOAT EFFECTCOMPOSER:
  //    RenderPass -> UnrealBloomPass -> CinemaFinish (CAS + Edge CA + 35mm Grain) -> OutputPass
  // ============================================================
  const rtParams = { type: THREE.HalfFloatType, samples: isSoftwareGpu ? 0 : 4 };
  let renderTarget = new THREE.WebGLRenderTarget(800, 400, rtParams);
  const composer = new EffectComposer(renderer, renderTarget);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 400), 0.34, 0.30, 1.18);
  composer.addPass(bloomPass);

  const CinemaFinishShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 800, 1 / 400) },
      uTime: { value: 0 },
      uBreach: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      uniform float uTime, uBreach;
      varying vec2 vUv;

      float filmNoise(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec2 fc = vUv - 0.5;
        float r2 = dot(fc, fc);

        // HDR-safe, halo-free perceptual optical sharpening (zero black ringing around bright glowing cathode filaments!)
        vec3 cM = texture2D(tDiffuse, vUv).rgb;
        vec3 cL = texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb;
        vec3 cR = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb;
        vec3 cD = texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
        vec3 cU = texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb;
        vec3 avg = (cL + cR + cD + cU) * 0.25;
        vec3 mn = min(cM, min(min(cL, cR), min(cD, cU)));
        vec3 mx = max(cM, max(max(cL, cR), max(cD, cU)));
        // Only apply subtle positive crispness where contrast is moderate; never carve negative black halos next to HDR filaments!
        vec3 sharpDelta = clamp((cM - avg) * 0.16, -cM * 0.12, cM * 0.22);
        vec3 col = clamp(cM + sharpDelta, mn, mx);

        // Subtle corner optical chromatic aberration only near outer lens periphery
        vec2 ca = fc * r2 * 0.0028;
        float caMask = smoothstep(0.14, 0.50, r2);
        col.r = mix(col.r, texture2D(tDiffuse, clamp(vUv + ca, 0.001, 0.999)).r, caMask);
        col.b = mix(col.b, texture2D(tDiffuse, clamp(vUv - ca, 0.001, 0.999)).b, caMask);

        // Soft cinema anamorphic lens vignette + ultra-fine 35mm film grain
        col *= mix(0.78, 1.0, smoothstep(1.08, 0.26, r2));
        float grain = (filmNoise(gl_FragCoord.xy + fract(uTime * 23.7) * 512.0) - 0.5) * 0.008;
        gl_FragColor = vec4(max(vec3(0.0), col + grain), 1.0);
      }
    `
  };

  const cinemaPass = new ShaderPass(CinemaFinishShader);
  composer.addPass(cinemaPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // ============================================================
  // 10. AUDIBLE SPEAKER-TUNED WEB AUDIO SYNTH
  // ============================================================
  const audioEngine = { ctx: null, master: null, noiseBuf: null, enabled: false, pulseTimer: 0 };
  function ensureAudioContext() {
    if (audioEngine.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      const ac = new AC(), master = ac.createGain(); master.gain.value = 0.0001; master.connect(ac.destination);
      const bufLen = ac.sampleRate * 2, noiseBuf = ac.createBuffer(1, bufLen, ac.sampleRate), data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
      const humBus = ac.createGain(); humBus.gain.value = 0.24;
      const humFilter = ac.createBiquadFilter(); humFilter.type = 'lowpass'; humFilter.frequency.value = 520; humFilter.Q.value = 2.2;
      humBus.connect(humFilter); humFilter.connect(master);
      for (const spec of [{ f: 110, type: 'sawtooth', g: 0.42 }, { f: 220.6, type: 'triangle', g: 0.34 }, { f: 330.2, type: 'sine', g: 0.14 }]) {
        const osc = ac.createOscillator(), og = ac.createGain(); osc.type = spec.type; osc.frequency.value = spec.f; og.gain.value = spec.g; osc.connect(og); og.connect(humBus); osc.start();
      }
      const hissSrc = ac.createBufferSource(); hissSrc.buffer = noiseBuf; hissSrc.loop = true;
      const band = ac.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 2600; band.Q.value = 1.4;
      const hissGain = ac.createGain(); hissGain.gain.value = 0.03;
      hissSrc.connect(band); band.connect(hissGain); hissGain.connect(master); hissSrc.start();
      audioEngine.ctx = ac; audioEngine.master = master; audioEngine.noiseBuf = noiseBuf; return true;
    } catch (_) { return false; }
  }
  function playPowerOnChime() {
    if (!audioEngine.ctx) return;
    try {
      const ac = audioEngine.ctx, now = ac.currentTime;
      const clunk = ac.createBufferSource(); clunk.buffer = audioEngine.noiseBuf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(950, now); bp.Q.value = 2.5;
      const cg = ac.createGain(); cg.gain.setValueAtTime(0.45, now); cg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      clunk.connect(bp); bp.connect(cg); cg.connect(audioEngine.master); clunk.start(now); clunk.stop(now + 0.05);
      const osc = ac.createOscillator(), og = ac.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(160, now + 0.02); osc.frequency.exponentialRampToValueAtTime(330, now + 0.24);
      og.gain.setValueAtTime(0.001, now + 0.02); og.gain.linearRampToValueAtTime(0.28, now + 0.07); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(og); og.connect(audioEngine.master); osc.start(now + 0.02); osc.stop(now + 0.36);
    } catch (_) {}
  }
  function toggleAudio() {
    if (!audioEngine.enabled) {
      if (!ensureAudioContext()) return;
      audioEngine.enabled = true;
      const ac = audioEngine.ctx; if (ac.state === 'suspended') ac.resume().catch(() => {});
      const now = ac.currentTime; audioEngine.master.gain.cancelScheduledValues(now);
      audioEngine.master.gain.setValueAtTime(Math.max(0.001, audioEngine.master.gain.value), now);
      audioEngine.master.gain.linearRampToValueAtTime(0.72, now + 0.08);
      playPowerOnChime();
    } else {
      audioEngine.enabled = false;
      if (audioEngine.ctx) { const now = audioEngine.ctx.currentTime; audioEngine.master.gain.cancelScheduledValues(now); audioEngine.master.gain.setTargetAtTime(0.0001, now, 0.05); }
    }
    audioBtn?.setAttribute('aria-pressed', String(audioEngine.enabled));
  }
  function playGeigerTick(intensity = 0.65, freq = 1850) {
    if (!audioEngine.enabled || !audioEngine.ctx) return;
    try {
      const ac = audioEngine.ctx; if (ac.state === 'suspended') ac.resume().catch(() => {});
      const now = ac.currentTime;
      const src = ac.createBufferSource(); src.buffer = audioEngine.noiseBuf;
      const hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = freq; hp.Q.value = 3.0;
      const ng = ac.createGain(); ng.gain.setValueAtTime(0.38 * intensity, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      src.connect(hp); hp.connect(ng); ng.connect(audioEngine.master); src.start(now); src.stop(now + 0.032);
      const osc = ac.createOscillator(), og = ac.createGain();
      osc.type = 'square'; osc.frequency.setValueAtTime(freq * 0.65 + Math.random() * 280, now); osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
      og.gain.setValueAtTime(0.18 * intensity, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      osc.connect(og); og.connect(audioEngine.master); osc.start(now); osc.stop(now + 0.04);
    } catch (_) {}
  }
  function playBlockLockThump() {
    if (!audioEngine.enabled || !audioEngine.ctx) return;
    try {
      const ac = audioEngine.ctx, now = ac.currentTime;
      const sub = ac.createOscillator(), sg = ac.createGain();
      sub.type = 'triangle'; sub.frequency.setValueAtTime(175, now); sub.frequency.exponentialRampToValueAtTime(62, now + 0.28);
      sg.gain.setValueAtTime(0.48, now); sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      sub.connect(sg); sg.connect(audioEngine.master); sub.start(now); sub.stop(now + 0.36);
      const ping = ac.createOscillator(), pg = ac.createGain();
      ping.type = 'sine'; ping.frequency.setValueAtTime(880, now); ping.frequency.exponentialRampToValueAtTime(660, now + 0.22);
      pg.gain.setValueAtTime(0.18, now); pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      ping.connect(pg); pg.connect(audioEngine.master); ping.start(now); ping.stop(now + 0.28);
    } catch (_) {}
  }
  function playBreachPulse() {
    if (!audioEngine.enabled || !audioEngine.ctx) return;
    try {
      const ac = audioEngine.ctx, now = ac.currentTime;
      for (const offset of [0, 0.22]) {
        const osc = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(240, now + offset); osc.frequency.exponentialRampToValueAtTime(148, now + offset + 0.18);
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(920, now + offset); lp.frequency.exponentialRampToValueAtTime(260, now + offset + 0.18); lp.Q.value = 3.2;
        g.gain.setValueAtTime(0.0001, now + offset); g.gain.linearRampToValueAtTime(0.26, now + offset + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.20);
        osc.connect(lp); lp.connect(g); g.connect(audioEngine.master); osc.start(now + offset); osc.stop(now + offset + 0.22);
      }
    } catch (_) {}
  }

  // ============================================================
  // 11. LIVE BITCOIN MEMPOOL SYNC + STATE + RENDER LOOP
  // ============================================================
  const btcState = {
    live: false, height: 932418, priceUsd: 96840, feeFast: 14,
    lastBlockTime: Date.now() - 134000, hashHex: '00000000000000000002a7f9c4e18b3d'
  };
  function randomBlockHash() {
    const hex = '0123456789abcdef'; let out = '0000000000000000000';
    for (let i = 0; i < 13; i++) out += hex[Math.floor(Math.random() * 16)];
    return out;
  }
  async function fetchLiveBitcoin() {
    const timeoutFetch = async (url) => {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 4500);
      try { const res = await fetch(url, { signal: ac.signal }); if (!res.ok) throw new Error('HTTP ' + res.status); return await res.text(); }
      finally { clearTimeout(t); }
    };
    try {
      const [blocksText, priceText, feesText] = await Promise.all([
        timeoutFetch('https://mempool.space/api/v1/blocks'),
        timeoutFetch('https://mempool.space/api/v1/prices'),
        timeoutFetch('https://mempool.space/api/v1/fees/recommended')
      ]);
      const blocks = JSON.parse(blocksText), prices = JSON.parse(priceText), fees = JSON.parse(feesText);
      if (Array.isArray(blocks) && blocks.length > 0 && Number.isFinite(blocks[0].height)) {
        const tip = blocks[0], changed = btcState.live && tip.height > btcState.height;
        btcState.height = tip.height; btcState.live = true;
        if (typeof tip.id === 'string' && tip.id.length >= 16) btcState.hashHex = tip.id;
        if (Number.isFinite(tip.timestamp)) btcState.lastBlockTime = tip.timestamp * 1000;
        if (prices && Number.isFinite(prices.USD)) btcState.priceUsd = Math.round(prices.USD);
        if (fees && Number.isFinite(fees.fastestFee)) btcState.feeFast = Math.round(fees.fastestFee);
        if (changed) triggerBlockCascade(true);
      }
    } catch (_) {}
  }
  fetchLiveBitcoin();
  setInterval(fetchLiveBitcoin, 30000);
  setInterval(() => { if (!btcState.live) btcState.priceUsd = Math.max(40000, btcState.priceUsd + Math.round((Math.random() - 0.49) * 34)); }, 4500);

  function charToIndex(ch) { return (ch >= '0' && ch <= '9') ? ch.charCodeAt(0) - 48 : (ch === '₿' ? 10 : (ch === '$' ? 11 : 12)); }

  let mode = 'block', showRain = true, isBreach = false, breachMix = 0, glowIntensity = 0.92, rainSurge = 0, nextFlickerCountdown = 2.6;
  const bayStates = Array.from({ length: BAY_COUNT }, () => ({ cur: 12, prev: 12, curA: 1, prevA: 0, ignition: 0, scrambleTimer: 0, scrambleTick: 0, scrambleIdx: 0, voltageDip: 0, dipTimer: 0 }));

  function triggerBlockCascade(playAudio = false) {
    rainSurge = 1.0;
    for (let i = 0; i < BAY_COUNT; i++) { bayStates[i].scrambleTimer = 0.34 + i * 0.10; bayStates[i].scrambleTick = 0; }
    if (playAudio && audioEngine.enabled) {
      for (let i = 0; i < BAY_COUNT; i++) setTimeout(() => playGeigerTick(0.72, 1300 + i * 240), Math.round((0.34 + i * 0.10) * 1000));
      setTimeout(() => playBlockLockThump(), Math.round((0.34 + (BAY_COUNT - 1) * 0.10) * 1000));
    }
  }
  function mineSimulatedBlock() {
    btcState.height += 1; btcState.lastBlockTime = Date.now(); btcState.hashHex = randomBlockHash();
    btcState.feeFast = Math.max(3, Math.min(64, btcState.feeFast + Math.round((Math.random() - 0.5) * 6)));
    if (mode !== 'block') { mode = 'block'; syncModeButtons(); }
    triggerBlockCascade(true);
  }
  function getTargetDisplay() {
    if (mode === 'block') { const s = String(btcState.height).padStart(6, ' ').slice(-6); return { chars: ['₿', s[0], s[1], s[2], s[3], s[4], s[5]], colons: 0, subtitle: isBreach ? 'SENTINEL BREACH // TIMECHAIN LOCK' : 'BITCOIN BLOCK HEIGHT' }; }
    if (mode === 'price') { const s = String(Math.round(btcState.priceUsd)).padStart(6, ' ').slice(-6); return { chars: ['$', s[0], s[1], s[2], s[3], s[4], s[5]], colons: 0, subtitle: isBreach ? 'SENTINEL BREACH // FIAT INDEX' : 'BTC / USD SPOT' }; }
    if (mode === 'sats') { const sats = Math.round(100000000 / Math.max(1, btcState.priceUsd)); const s = String(sats).padStart(6, ' ').slice(-6); return { chars: ['₿', s[0], s[1], s[2], s[3], s[4], s[5]], colons: 0, subtitle: 'MOSCOW TIME · SATS PER $1' }; }
    const now = new Date();
    return { chars: ['₿', String(now.getHours()).padStart(2, '0')[0], String(now.getHours()).padStart(2, '0')[1], String(now.getMinutes()).padStart(2, '0')[0], String(now.getMinutes()).padStart(2, '0')[1], String(now.getSeconds()).padStart(2, '0')[0], String(now.getSeconds()).padStart(2, '0')[1]], colons: 1, subtitle: isBreach ? 'ALERT // EMP CHRONO' : 'LOCAL TIME · 24H' };
  }

  function resize() {
    const isFs = Boolean(document.fullscreenElement);
    const rect = stageWrap.getBoundingClientRect();
    const cssW = Math.max(280, Math.round(isFs ? window.innerWidth : rect.width));
    const cssH = isInline
      ? Math.round(Math.min(Math.max(cssW * 0.45, 210), 336))
      : (isFs ? Math.max(260, window.innerHeight) : Math.round(Math.min(Math.max(cssW * 0.48, 220), Math.min(window.innerHeight * 0.75, 560))));

    const dpr = Math.min(window.devicePixelRatio || 1, isSoftwareGpu ? 1.0 : 2.0);
    renderer.setPixelRatio(dpr);
    renderer.setSize(cssW, cssH, true);
    composer.setPixelRatio(dpr);
    composer.setSize(cssW, cssH);

    camera.aspect = cssW / cssH;
    const baseDist = Math.max(5.85, 11.4 / Math.max(camera.aspect, 1.15));
    if (!controls.dragging) {
      const dir = camera.position.clone().sub(controls.target).normalize();
      camera.position.copy(controls.target).addScaledVector(dir, baseDist);
    }
    camera.updateProjectionMatrix();

    bloomPass.resolution.set(Math.round(cssW * dpr * 0.5), Math.round(cssH * dpr * 0.5));
    cinemaPass.uniforms.uTexel.value.set(1 / Math.max(1, cssW * dpr), 1 / Math.max(1, cssH * dpr));
  }

  const colCoreGreen = new THREE.Color(0.76, 3.85, 1.02);
  const colCoreRed   = new THREE.Color(3.95, 0.72, 0.78);
  const colPlasmaGreen = new THREE.Color(0.02, 2.25, 0.36);
  const colPlasmaRed   = new THREE.Color(2.35, 0.08, 0.12);
  const colLightGreen  = new THREE.Color(0x16ff56);
  const colLightRed    = new THREE.Color(0xff2030);
  const colTmpA = new THREE.Color();
  const colTmpB = new THREE.Color();

  let lastTime = performance.now(), hudTick = 0;
  function scheduleNextFrame(frameMs) {
    if (frameMs > 65) {
      setTimeout(() => requestAnimationFrame(animate), 40);
    } else {
      requestAnimationFrame(animate);
    }
  }

  function animate(now) {
    const frameStart = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const tSec = now * 0.001;

    rainSurge *= Math.exp(-dt * 1.4);
    breachMix += ((isBreach ? 1 : 0) - breachMix) * Math.min(1, dt * 6.5);

    knobGroup.rotation.y = (glowIntensity - 0.7) * 3.8;
    const targetSw = isBreach ? -0.34 : 0.32;
    swPivot.rotation.z += (targetSw - swPivot.rotation.z) * Math.min(1, dt * 14);

    if (isBreach && audioEngine.enabled) { audioEngine.pulseTimer -= dt; if (audioEngine.pulseTimer <= 0) { audioEngine.pulseTimer = 1.5; playBreachPulse(); } }
    else { audioEngine.pulseTimer = 0.2; }

    nextFlickerCountdown -= dt;
    if (nextFlickerCountdown <= 0) {
      nextFlickerCountdown = isBreach ? (0.7 + Math.random() * 1.8) : (2.8 + Math.random() * 5.0);
      const idx = Math.floor(Math.random() * BAY_COUNT);
      bayStates[idx].dipTimer = 0.065 + Math.random() * 0.095;
      bayStates[idx].voltageDip = (isBreach ? 0.36 : 0.22) + Math.random() * 0.22;
      playGeigerTick(isBreach ? 0.72 : 0.45, isBreach ? 1400 : 2100);
    }

    const disp = getTargetDisplay();
    const bayEffs = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < BAY_COUNT; i++) {
      const st = bayStates[i], targetIdx = charToIndex(disp.chars[i] || ' ');
      if (st.dipTimer > 0) { st.dipTimer = Math.max(0, st.dipTimer - dt); if (st.dipTimer === 0) { st.voltageDip = 0; st.ignition = Math.max(st.ignition, 0.32); } }
      if (st.scrambleTimer > 0) {
        st.scrambleTimer = Math.max(0, st.scrambleTimer - dt); st.scrambleTick -= dt;
        if (st.scrambleTick <= 0) { st.scrambleTick = 0.048; st.scrambleIdx = (i === 0 && targetIdx >= 10 && targetIdx <= 11) ? targetIdx : Math.floor(Math.random() * 10); }
        st.cur = st.scrambleIdx; st.curA = 0.96; st.prevA = 0;
        if (st.scrambleTimer === 0) { st.prev = st.cur; st.cur = targetIdx; st.prevA = 0.48; st.curA = 0.25; st.ignition = 1.0; }
      } else {
        if (targetIdx !== st.cur) { st.prev = st.cur; st.prevA = Math.max(st.prevA, st.curA); st.cur = targetIdx; st.curA = 0.08; st.ignition = 0.85; }
        st.curA += (1 - st.curA) * (1 - Math.exp(-dt * 20)); st.prevA *= Math.exp(-dt * 7.5); st.ignition *= Math.exp(-dt * 9.5);
      }

      const asm = tubeAssemblies[i];
      const volt = Math.max(0.28, (1 - st.voltageDip) * (1 + st.ignition * 0.25 + Math.sin(tSec * 28 + i * 1.9) * 0.015));
      const eff = st.curA * glowIntensity * volt;
      bayEffs[i] = eff;

      if (st.cur !== asm.curIdx) {
        asm.curIdx = st.cur;
        if (st.cur < 12) {
          asm.activeCore.geometry = glyphCoreGeos[st.cur];
          asm.activeSheath.geometry = glyphSheathGeos[st.cur];
          const zPlane = 0.016 + ((st.cur * 0.37) % 1) * 0.036;
          asm.activeCore.position.z = zPlane;
          asm.activeSheath.position.z = zPlane;
          asm.activeCore.visible = true;
          asm.activeSheath.visible = true;
          for (let g = 0; g < asm.ghostMeshes.length; g++) {
            const gi = (st.cur + 2 + g * 2) % 10;
            asm.ghostMeshes[g].geometry = glyphGhostGeos[gi];
          }
        } else {
          asm.activeCore.visible = false;
          asm.activeSheath.visible = false;
        }
      }

      if (st.prev !== asm.prevIdx) {
        asm.prevIdx = st.prev;
        if (st.prev < 12) asm.prevMesh.geometry = glyphCoreGeos[st.prev];
      }

      colTmpA.copy(colCoreGreen).lerp(colCoreRed, breachMix).multiplyScalar(eff);
      asm.coreMat.color.copy(colTmpA);

      colTmpB.copy(colPlasmaGreen).lerp(colPlasmaRed, breachMix);
      asm.sheathMat.uniforms.uColor.value.copy(colTmpB);
      asm.sheathMat.uniforms.uOpacity.value = Math.min(0.68, eff * 0.56);

      asm.prevMesh.visible = st.prev < 12 && st.prevA > 0.03 && st.prev !== st.cur;
      if (asm.prevMesh.visible) {
        asm.prevMat.color.copy(colTmpB);
        asm.prevMat.opacity = st.prevA * glowIntensity * 0.6;
      }
    }

    // Drive soft orb-free emerald/red cathode bounce lighting across obsidian, brass & tabletop
    const avgEff = (bayEffs[0] + bayEffs[1] + bayEffs[2] + bayEffs[3] + bayEffs[4] + bayEffs[5] + bayEffs[6]) / 7;
    colTmpA.copy(colLightGreen).lerp(colLightRed, breachMix);
    tubeBounceLight.color.copy(colTmpA);
    tubeBounceLight.intensity = avgEff * 1.15;
    cathodeHemiLight.color.copy(colTmpA);
    cathodeHemiLight.intensity = 0.22 + avgEff * 0.34;

    // Colon bulbs in 24H Clock mode
    const colonPulse = disp.colons ? (0.48 + 0.52 * Math.pow(0.5 + 0.5 * Math.cos((Date.now() % 1000) / 1000 * Math.PI * 2), 1.4)) : 0;
    colonMat.color.copy(colCoreGreen).lerp(colCoreRed, breachMix).multiplyScalar(colonPulse * glowIntensity);
    for (const cm of colonMeshes) cm.visible = disp.colons > 0 && colonPulse > 0.05;

    // Update rim lights & optical glass Fresnel rim tint on Sentinel Breach & HV slider
    rakeRight.color.setHex(0x4ac878).lerp(new THREE.Color(0xff3848), breachMix);
    glassRimMat.uniforms.uRimColor.value.setHex(0x20ff68).lerp(new THREE.Color(0xff2838), breachMix);
    glassRimMat.uniforms.uIntensity.value = glowIntensity;

    // Update live 2048x1024 Matrix Katakana rain texture + shaders
    updateMatrixRain(dt, breachMix, rainSurge, showRain);
    rainMidMesh.visible = showRain || rainSurge > 0.04;
    rainFarMat.uniforms.uBreach.value = breachMix;
    basaltReflector.material.uniforms.uBreach.value = breachMix;
    cinemaPass.uniforms.uTime.value = tSec;
    cinemaPass.uniforms.uBreach.value = breachMix;

    hudTick += dt;
    if (hudTick > 0.25) {
      hudTick = 0;
      if (hudLeft) hudLeft.textContent = disp.subtitle;
      const el = Math.max(0, Math.floor((Date.now() - btcState.lastBlockTime) / 1000));
      if (hudRight) hudRight.textContent = `${btcState.feeFast} SAT/vB · ${Math.floor(el / 60)}m${String(el % 60).padStart(2, '0')}s · ${btcState.live ? 'MAINNET LIVE' : 'SIM'}`;
    }

    controls.update();
    composer.render();
    scheduleNextFrame(performance.now() - frameStart);
  }

  // ============================================================
  // 12. INTERACTIVE CONTROLS & KEYBOARD SHORTCUTS
  // ============================================================
  function syncModeButtons() { modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode))); }
  function switchMode(nextMode) {
    mode = nextMode; syncModeButtons(); rainSurge = Math.max(rainSurge, 0.5); playGeigerTick(0.6, 1950);
    for (let i = 0; i < BAY_COUNT; i++) { bayStates[i].scrambleTimer = 0.14 + i * 0.048; bayStates[i].scrambleTick = 0; }
  }
  function toggleBreach() {
    isBreach = !isBreach; breachBtn?.setAttribute('aria-pressed', String(isBreach));
    document.body.classList.toggle('breach-active', isBreach);
    hud?.classList.toggle('breach', isBreach);
    rainSurge = Math.max(rainSurge, 0.85);
    for (let i = 0; i < BAY_COUNT; i++) { bayStates[i].dipTimer = 0.11; bayStates[i].voltageDip = 0.45; }
    if (isBreach) playBreachPulse(); else playGeigerTick(0.7, 2400);
  }

  modeBtns.forEach((btn) => btn.addEventListener('click', () => switchMode(btn.dataset.mode)));
  mineBtn?.addEventListener('click', () => mineSimulatedBlock());
  breachBtn?.addEventListener('click', () => toggleBreach());
  audioBtn?.addEventListener('click', () => toggleAudio());
  rainBtn?.addEventListener('click', () => { showRain = !showRain; rainBtn.setAttribute('aria-pressed', String(showRain)); });
  fsBtn?.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => { fsBtn?.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement))); resize(); });
  glowSlider?.addEventListener('input', (e) => { glowIntensity = Number(e.target.value) / 100; });

  stageWrap.addEventListener('dblclick', () => {
    camera.position.copy(HERO_POS);
    controls.target.copy(HERO_TARGET);
    controls.update();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.key === '1') switchMode('block');
    else if (e.key === '2') switchMode('price');
    else if (e.key === '3') switchMode('sats');
    else if (e.key === '4') switchMode('clock');
    else if (e.key === ' ') { e.preventDefault(); mineSimulatedBlock(); }
    else if (k === 'b') toggleBreach();
    else if (k === 'a') toggleAudio();
    else if (k === 'r') rainBtn?.click();
    else if (k === 'f' && fsBtn) fsBtn.click();
  });

  const ro = new ResizeObserver(() => resize());
  ro.observe(stageWrap);
  window.addEventListener('resize', resize);
  resize();
  triggerBlockCascade(false);
  requestAnimationFrame(animate);
})();
