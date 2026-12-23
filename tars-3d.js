/**
 * AirsoftHQ TARS — Photorealistic Closed-Exterior 3D Visor Viewer (Three.js)
 * Built 1:1 from external dimensions of V4 modular housing + custom rear cap.
 * Strictly exterior-only solid geometry (no internal cavities, electronics, or printable CAD).
 * Classic script wrapper so it works cleanly both over http(s):// and direct file:// opens.
 */
(() => {
  'use strict';

  const CONTAINER = document.getElementById('tars-3d-canvas-wrap');
  if (!CONTAINER) return;

  const isFileProtocol = window.location.protocol === 'file:';

  Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/environments/RoomEnvironment.js')
  ])
    .then(([THREE, { OrbitControls }, { RoomEnvironment }]) => {
      initTars3DViewer(CONTAINER, THREE, OrbitControls, RoomEnvironment);
    })
    .catch((err) => {
      console.error('TARS 3D viewer load error:', err);
      CONTAINER.innerHTML =
        '<div class="visor3d-loading">No se pudo cargar Three.js. Comprueba tu conexión a internet o abre la landing desde un servidor local.</div>';
    });

  function initTars3DViewer(container, THREE, OrbitControls, RoomEnvironment) {
  const statusEl = document.getElementById('tars-3d-status');
  const swatchBtns = Array.from(document.querySelectorAll('[data-polymer-color]'));
  const viewBtns = Array.from(document.querySelectorAll('[data-camera-view]'));
  const mountToggleBtn = document.getElementById('tars-3d-toggle-mount');
  const autoRotateBtn = document.getElementById('tars-3d-toggle-spin');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Matte tactical polymer color presets (calibrated for ACES Filmic tone mapping)
  const POLYMER_FINISHES = {
    black: {
      name: 'Negro táctico',
      body: 0x202225,
      bezel: 0x1a1c1f,
      knob: 0x1e2023,
      mount: 0x1b1d20,
      accent: 0xe66a1c,
      rearBase: '#222428',
      rearRim: '#e06d1b',
      rearText: '#e6e8ea',
      rearSub: '#9aa0a6'
    },
    coyote: {
      name: 'Coyote Tan',
      body: 0x866f51,
      bezel: 0x745f44,
      knob: 0x232426,
      mount: 0x222326,
      accent: 0x262626,
      rearBase: '#7c664a',
      rearRim: '#262422',
      rearText: '#efe9df',
      rearSub: '#c8bca9'
    },
    ranger: {
      name: 'Ranger Green',
      body: 0x454e3f,
      bezel: 0x394134,
      knob: 0x212324,
      mount: 0x202223,
      accent: 0xd96b1f,
      rearBase: '#3f483a',
      rearRim: '#d97224',
      rearText: '#e6eadf',
      rearSub: '#aeb6a6'
    },
    grey: {
      name: 'Wolf Grey',
      body: 0x5d646b,
      bezel: 0x4c5259,
      knob: 0x222427,
      mount: 0x222427,
      accent: 0xe66a1c,
      rearBase: '#555c63',
      rearRim: '#e66a1c',
      rearText: '#eef1f4',
      rearSub: '#b8c0c8'
    },
    sand: {
      name: 'Desert Sand',
      body: 0xb19e7f,
      bezel: 0x9c8a6d,
      knob: 0x292826,
      mount: 0x282725,
      accent: 0x302b24,
      rearBase: '#a89576',
      rearRim: '#322d26',
      rearText: '#23201c',
      rearSub: '#4a4338'
    }
  };

  let currentFinishKey = 'black';
  let showMount = true;
  let autoRotate = !reducedMotion;
  let isVisible = true;
  let userDragging = false;
  let screenUpdateFrame = 0;

  // -------------------------------------------------------------------------
  // 1. Renderer, Scene & Studio IBL Environment
  // -------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'tars-3d__canvas';
  renderer.domElement.setAttribute('aria-label', 'Modelo 3D interactivo del visor AirsoftHQ TARS');

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Subtle studio environment reflection (softbox highlights on matte polymer & Lexan)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.045).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Camera
  const camera = new THREE.PerspectiveCamera(
    34,
    (container.clientWidth || 640) / (container.clientHeight || 480),
    0.05,
    30
  );

  // Studio Lights (calibrated to match the warm dark Kiln aesthetic)
  const hemiLight = new THREE.HemisphereLight(0xf6efe6, 0x1e1a18, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.35);
  keyLight.position.set(-1.7, 2.4, 2.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 9;
  keyLight.shadow.camera.left = -1.4;
  keyLight.shadow.camera.right = 1.4;
  keyLight.shadow.camera.top = 1.4;
  keyLight.shadow.camera.bottom = -1.4;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.015;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdbe8ff, 1.25);
  rimLight.position.set(2.2, 1.4, -2.1);
  scene.add(rimLight);

  const warmAccentRim = new THREE.DirectionalLight(0xffb473, 0.65);
  warmAccentRim.position.set(-2.4, -0.4, -1.6);
  scene.add(warmAccentRim);

  // Subtle soft contact shadow floor
  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.ShadowMaterial({ opacity: 0.36, color: 0x050403 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = -0.46;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  // Subtle glowing studio pedestal ring under the visor
  const pedestalRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.686, 96),
    new THREE.MeshBasicMaterial({
      color: 0xe8d9c8,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide
    })
  );
  pedestalRing.rotation.x = -Math.PI / 2;
  pedestalRing.position.y = -0.458;
  scene.add(pedestalRing);

  // -------------------------------------------------------------------------
  // 2. Procedural Micro-Grain Matte Polymer PBR Textures
  // -------------------------------------------------------------------------
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function createMattePolymerTextures() {
    const size = 512;

    // Fine tactical glass-bead / PA12 matte micro-grain bump + roughness maps
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rctx = roughCanvas.getContext('2d');

    const bImg = bctx.createImageData(size, size);
    const rImg = rctx.createImageData(size, size);

    // Deterministic pseudo-random PRNG (Mulberry32) for consistent stipple
    let seed = 0x54415253;
    const rand = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Multi-frequency isotropic polymer stipple (blends fine sandblast + micro-pores)
    const coarseSize = 128;
    const coarse = new Float32Array(coarseSize * coarseSize);
    for (let i = 0; i < coarse.length; i++) coarse[i] = rand();

    for (let y = 0; y < size; y++) {
      const cy = (y >> 2) & (coarseSize - 1);
      const cy1 = (cy + 1) & (coarseSize - 1);
      const fy = (y & 3) / 4;
      for (let x = 0; x < size; x++) {
        const cx = (x >> 2) & (coarseSize - 1);
        const cx1 = (cx + 1) & (coarseSize - 1);
        const fx = (x & 3) / 4;

        const c00 = coarse[cy * coarseSize + cx];
        const c10 = coarse[cy * coarseSize + cx1];
        const c01 = coarse[cy1 * coarseSize + cx];
        const c11 = coarse[cy1 * coarseSize + cx1];
        const cVal = (c00 * (1 - fx) + c10 * fx) * (1 - fy) + (c01 * (1 - fx) + c11 * fx) * fy;

        const fine = rand();
        const micro = rand();
        const grain = 0.45 * fine + 0.35 * cVal + 0.2 * micro;

        const idx = (y * size + x) * 4;
        const bByte = Math.max(0, Math.min(255, Math.round(grain * 255)));
        bImg.data[idx] = bByte;
        bImg.data[idx + 1] = bByte;
        bImg.data[idx + 2] = bByte;
        bImg.data[idx + 3] = 255;

        // Roughness in range ~0.72..0.90 (matte tactical polymer, no plastic sheen)
        const rByte = Math.round((0.72 + grain * 0.18) * 255);
        rImg.data[idx] = rByte;
        rImg.data[idx + 1] = rByte;
        rImg.data[idx + 2] = rByte;
        rImg.data[idx + 3] = 255;
      }
    }

    bctx.putImageData(bImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(0.085, 0.085); // Scaled for mm-space geometry UVs
    bumpMap.anisotropy = maxAniso;

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(0.085, 0.085);
    roughnessMap.anisotropy = maxAniso;

    // Unit-UV variants for CylinderGeometry/BoxGeometry (knob & rubberized antenna)
    const bumpMapUnit = bumpMap.clone();
    bumpMapUnit.repeat.set(4.5, 4.5);
    bumpMapUnit.needsUpdate = true;

    const roughnessMapUnit = roughnessMap.clone();
    roughnessMapUnit.repeat.set(4.5, 4.5);
    roughnessMapUnit.needsUpdate = true;

    return { bumpMap, roughnessMap, bumpMapUnit, roughnessMapUnit };
  }

  const {
    bumpMap: polymerBump,
    roughnessMap: polymerRough,
    bumpMapUnit: polymerBumpUnit,
    roughnessMapUnit: polymerRoughUnit
  } = createMattePolymerTextures();

  // Primary matte polymer materials (color-swappable)
  const matPolymerBody = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.body,
    roughness: 0.96,
    roughnessMap: polymerRough,
    metalness: 0.04,
    bumpMap: polymerBump,
    bumpScale: 0.0022,
    clearcoat: 0.06,
    clearcoatRoughness: 0.72,
    envMapIntensity: 0.78
  });

  const matPolymerBezel = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.bezel,
    roughness: 0.94,
    roughnessMap: polymerRough,
    metalness: 0.05,
    bumpMap: polymerBump,
    bumpScale: 0.002,
    clearcoat: 0.08,
    clearcoatRoughness: 0.68,
    envMapIntensity: 0.82
  });

  const matPolymerKnob = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.knob,
    roughness: 0.88,
    roughnessMap: polymerRoughUnit,
    metalness: 0.08,
    bumpMap: polymerBumpUnit,
    bumpScale: 0.0024,
    clearcoat: 0.08,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.85
  });

  const matPolymerMount = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.mount,
    roughness: 0.95,
    roughnessMap: polymerRough,
    metalness: 0.05,
    bumpMap: polymerBump,
    bumpScale: 0.0022,
    envMapIntensity: 0.75
  });

  const matAccent = new THREE.MeshStandardMaterial({
    color: POLYMER_FINISHES.black.accent,
    roughness: 0.52,
    metalness: 0.08
  });

  // Fixed realistic hardware materials
  const matDarkInner = new THREE.MeshStandardMaterial({
    color: 0x0b0c0e,
    roughness: 0.88,
    metalness: 0.1
  });

  const matRubberAntenna = new THREE.MeshStandardMaterial({
    color: 0x18191c,
    roughness: 0.86,
    roughnessMap: polymerRoughUnit,
    metalness: 0.02,
    bumpMap: polymerBumpUnit,
    bumpScale: 0.0032
  });

  const matBlackOxideSteel = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.36,
    metalness: 0.86,
    envMapIntensity: 1.15
  });

  const matBrassSma = new THREE.MeshStandardMaterial({
    color: 0xc29b4b,
    roughness: 0.28,
    metalness: 0.92,
    envMapIntensity: 1.25
  });

  const matNylonScrew = new THREE.MeshStandardMaterial({
    color: 0x242629,
    roughness: 0.58,
    metalness: 0.02
  });

  const matSwitchRocker = new THREE.MeshStandardMaterial({
    color: 0x161719,
    roughness: 0.48,
    metalness: 0.04
  });

  // Ballistic 3 mm Lexan polycarbonate optical glass (crystal-clear specular reflection)
  const matLexan = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.13,
    roughness: 0.04,
    metalness: 0.0,
    ior: 1.58,
    reflectivity: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
    depthWrite: false
  });

  // -------------------------------------------------------------------------
  // 3. Live Screen Texture (#tars-radar) + Clean Animated Fallback + Top OLED
  // -------------------------------------------------------------------------
  const heroRadarCanvas = document.getElementById('tars-radar');
  let screenTexture = null;
  let usingLiveHeroCanvas = false;
  let fallbackScreenCtx = null;
  let fallbackTerrainCanvas = null;

  function createFallbackTerrain() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Deep woodland tactical satellite base (untainted procedural terrain for file://)
    const base = ctx.createRadialGradient(256, 256, 24, 256, 256, 260);
    base.addColorStop(0, '#182b1d');
    base.addColorStop(0.55, '#112016');
    base.addColorStop(1, '#08100b');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Organic woodland canopy patches
    const patches = [
      [150, 140, 88, '#1f3624'],
      [340, 170, 96, '#1b3120'],
      [210, 340, 108, '#1a2f1f'],
      [370, 350, 82, '#223a27'],
      [120, 290, 68, '#15271a'],
      [280, 95, 64, '#243e29']
    ];
    for (const [px, py, pr, col] of patches) {
      const g = ctx.createRadialGradient(px, py, 6, px, py, pr);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(15, 28, 19, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dirt forest trails
    ctx.strokeStyle = 'rgba(148, 166, 128, 0.24)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(40, 370);
    ctx.bezierCurveTo(160, 310, 240, 210, 440, 120);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(215, 258);
    ctx.quadraticCurveTo(295, 315, 390, 450);
    ctx.stroke();

    // Topographic contour lines
    ctx.strokeStyle = 'rgba(92, 224, 134, 0.13)';
    ctx.lineWidth = 1.5;
    for (const r of [74, 126, 182, 238]) {
      ctx.beginPath();
      ctx.ellipse(278, 228, r * 1.08, r * 0.84, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    return c;
  }

  function drawFallbackRadarFrame(ctx, elapsed = 0) {
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);
    ctx.drawImage(fallbackTerrainCanvas, 0, 0);

    ctx.save();
    // Range rings
    ctx.strokeStyle = 'rgba(77, 224, 125, 0.34)';
    ctx.lineWidth = 2;
    for (const r of [64, 128, 192, 240]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Crosshair
    ctx.strokeStyle = 'rgba(77, 224, 125, 0.2)';
    ctx.beginPath();
    ctx.moveTo(cx, 16);
    ctx.lineTo(cx, 496);
    ctx.moveTo(16, cy);
    ctx.lineTo(496, cy);
    ctx.stroke();

    // FOV wedge
    const fovGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 236);
    fovGrad.addColorStop(0, 'rgba(77, 224, 125, 0.26)');
    fovGrad.addColorStop(1, 'rgba(77, 224, 125, 0.02)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 236, -Math.PI / 2 - 0.44, -Math.PI / 2 + 0.44);
    ctx.closePath();
    ctx.fill();

    // Subtle UAV sweep line
    const sweepA = ((elapsed * 0.55) % (Math.PI * 2)) - Math.PI / 2;
    ctx.strokeStyle = 'rgba(77, 224, 125, 0.48)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepA) * 238, cy + Math.sin(sweepA) * 238);
    ctx.stroke();

    // Pulsing contact ping zone
    const pingPulse = 1 + 0.18 * Math.sin(elapsed * 3.8);
    ctx.strokeStyle = 'rgba(240, 84, 56, 0.72)';
    ctx.fillStyle = 'rgba(240, 84, 56, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + 82, cy - 92, 22 * pingPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // North marker
    ctx.fillStyle = '#f06914';
    ctx.font = '700 22px "Geist Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx - 64, 56);

    // Squad blips
    const blips = [
      { x: cx - 58, y: cy - 86, color: '#eab955', label: 'VIP' },
      { x: cx + 74, y: cy - 34, color: '#4de07d', label: 'KAI' },
      { x: cx + 44, y: cy + 88, color: '#5ce1ff', label: 'DOC' },
      { x: cx - 96, y: cy + 32, color: '#54bed8', label: 'REX' }
    ];
    for (const b of blips) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2f4f0';
      ctx.font = '600 17px "Geist Mono", monospace';
      ctx.fillText(b.label, b.x, b.y - 15);
    }

    // Center player chevron
    ctx.fillStyle = '#f2f4f0';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 10, cy + 10);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 10, cy + 10);
    ctx.closePath();
    ctx.fill();

    // HUD footer
    ctx.fillStyle = '#4de07d';
    ctx.font = '600 18px "Geist Mono", monospace';
    ctx.fillText('HDG 034°   100m', cx, 464);
    ctx.restore();
  }

  function createFallbackScreenTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    fallbackScreenCtx = c.getContext('2d');
    fallbackTerrainCanvas = createFallbackTerrain();
    drawFallbackRadarFrame(fallbackScreenCtx, 0);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  if (!isFileProtocol && heroRadarCanvas && heroRadarCanvas.width > 0) {
    try {
      // Test readability (in case of cross-origin taint)
      heroRadarCanvas.getContext('2d').getImageData(0, 0, 1, 1);
      screenTexture = new THREE.CanvasTexture(heroRadarCanvas);
      screenTexture.colorSpace = THREE.SRGBColorSpace;
      screenTexture.anisotropy = maxAniso;
      usingLiveHeroCanvas = true;
    } catch {
      screenTexture = createFallbackScreenTexture();
    }
  } else {
    screenTexture = createFallbackScreenTexture();
  }

  const matScreen = new THREE.MeshStandardMaterial({
    map: screenTexture,
    emissive: 0xffffff,
    emissiveMap: screenTexture,
    emissiveIntensity: 0.92,
    roughness: 0.16,
    metalness: 0.05
  });

  // Top OLED mini-display texture (13 x 22 mm portrait monochrome OLED)
  function createTopOledTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 440;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#050709';
    ctx.fillRect(0, 0, c.width, c.height);

    // Subtle pixel scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < c.height; y += 6) ctx.fillRect(0, y, c.width, 2);

    ctx.strokeStyle = 'rgba(130, 224, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, c.width - 28, c.height - 28);

    ctx.fillStyle = '#dff6ff';
    ctx.font = '700 34px "Geist Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TARS', 128, 72);

    ctx.fillStyle = '#7cd7f8';
    ctx.font = '500 22px "Geist Mono", monospace';
    ctx.fillText('AIRSOFTHQ', 128, 108);

    ctx.fillStyle = 'rgba(124, 215, 248, 0.25)';
    ctx.fillRect(30, 128, 196, 3);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#d4f1ff';
    ctx.font = '500 24px "Geist Mono", monospace';
    ctx.fillText('RF   868M', 32, 178);
    ctx.fillText('GPS  11 SAT', 32, 224);
    ctx.fillText('SQD  ALPHA', 32, 270);
    ctx.fillText('BAT  94%', 32, 316);

    // Battery bar
    ctx.strokeStyle = '#7cd7f8';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 344, 176, 30);
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(38, 350, 152, 18);
    ctx.fillRect(208, 352, 10, 14);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  const topOledTex = createTopOledTexture();
  const matTopOled = new THREE.MeshStandardMaterial({
    map: topOledTex,
    emissive: 0xb9eaff,
    emissiveMap: topOledTex,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.08
  });

  // -------------------------------------------------------------------------
  // 4. Rear Custom Protector Cap Relief Texture (Diffuse + Emboss Bump Map)
  // -------------------------------------------------------------------------
  const rearDiffCanvas = document.createElement('canvas');
  rearDiffCanvas.width = 768;
  rearDiffCanvas.height = 768;
  const rearBumpCanvas = document.createElement('canvas');
  rearBumpCanvas.width = 768;
  rearBumpCanvas.height = 768;

  const rearDiffTex = new THREE.CanvasTexture(rearDiffCanvas);
  rearDiffTex.colorSpace = THREE.SRGBColorSpace;
  rearDiffTex.anisotropy = maxAniso;

  const rearBumpTex = new THREE.CanvasTexture(rearBumpCanvas);
  rearBumpTex.anisotropy = maxAniso;

  let rearLogoImg = null;
  if (!isFileProtocol) {
    const logoLoader = new Image();
    logoLoader.onload = () => {
      rearLogoImg = logoLoader;
      renderRearCapTextures(POLYMER_FINISHES[currentFinishKey]);
    };
    logoLoader.src = './assets/tars_logo_badge.svg';
  }

  function renderRearCapTextures(finish) {
    const W = rearDiffCanvas.width;
    const H = rearDiffCanvas.height;
    const dctx = rearDiffCanvas.getContext('2d');
    const bctx = rearBumpCanvas.getContext('2d');

    // Base polymer color & recessed height
    dctx.fillStyle = finish.rearBase;
    dctx.fillRect(0, 0, W, H);

    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, W, H);

    // Subtle polymer grain on rear plate
    dctx.fillStyle = 'rgba(255,255,255,0.018)';
    for (let i = 0; i < 1600; i++) {
      const gx = (i * 197) % W;
      const gy = (i * 389) % H;
      dctx.fillRect(gx, gy, 2, 2);
    }

    // Raised perimeter tactical border rim matching rear_silhouette_2d()
    const traceSilhouette = (ctx, pad) => {
      // Normalized to box: X in [-27.3..+27.3] (54.6 mm), Z in [-6.5..+50.0] (56.5 mm)
      const mapX = (rx) => ((rx + 27.3) / 54.6) * W;
      const mapY = (rz) => ((50.0 - rz) / 56.5) * H;
      const pts = [
        [-27.3 + pad, -6.5 + pad],
        [27.3 - pad, -6.5 + pad],
        [27.3 - pad, 3.5],
        [24.0 - pad, 6.8],
        [24.0 - pad, 32.2],
        [27.3 - pad, 35.5],
        [27.3 - pad, 50.0 - pad],
        [-27.3 + pad, 50.0 - pad],
        [-27.3 + pad, 35.5],
        [-24.0 + pad, 32.2],
        [-24.0 + pad, 6.8],
        [-27.3 + pad, 3.5]
      ];
      ctx.beginPath();
      ctx.moveTo(mapX(pts[0][0]), mapY(pts[0][1]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(mapX(pts[i][0]), mapY(pts[i][1]));
      ctx.closePath();
    };

    // Border rim in relief
    dctx.save();
    traceSilhouette(dctx, 1.3);
    dctx.strokeStyle = finish.rearRim;
    dctx.lineWidth = 26;
    dctx.lineJoin = 'miter';
    dctx.stroke();
    dctx.restore();

    bctx.save();
    traceSilhouette(bctx, 1.3);
    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 26;
    bctx.lineJoin = 'miter';
    bctx.stroke();
    bctx.restore();

    // Emblem / badge in upper half (SVG over http(s) or clean untainted vector emblem over file://)
    if (rearLogoImg) {
      dctx.save();
      dctx.drawImage(rearLogoImg, W * 0.28, H * 0.13, W * 0.44, W * 0.44);
      dctx.restore();

      bctx.save();
      bctx.filter = 'brightness(3.2) contrast(2)';
      bctx.drawImage(rearLogoImg, W * 0.28, H * 0.13, W * 0.44, W * 0.44);
      bctx.restore();
    } else {
      const drawVectorEmblem = (ctx, ringCol, textCol) => {
        ctx.save();
        const ex = W * 0.5;
        const ey = H * 0.34;
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(ex, ey, 118, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(ex, ey, 72, 0, Math.PI * 2);
        ctx.stroke();

        // Tactical crosshair ticks
        ctx.lineWidth = 10;
        for (let a = 0; a < 4; a++) {
          const ang = (a * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(ex + Math.cos(ang) * 90, ey + Math.sin(ang) * 90);
          ctx.lineTo(ex + Math.cos(ang) * 142, ey + Math.sin(ang) * 142);
          ctx.stroke();
        }

        // Center radar chevron
        ctx.fillStyle = textCol;
        ctx.beginPath();
        ctx.moveTo(ex, ey - 42);
        ctx.lineTo(ex + 30, ey + 28);
        ctx.lineTo(ex, ey + 10);
        ctx.lineTo(ex - 30, ey + 28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawVectorEmblem(dctx, finish.rearRim, finish.rearText);
      drawVectorEmblem(bctx, '#ffffff', '#ffffff');
    }

    // Tactical divider bar
    dctx.fillStyle = finish.rearRim;
    dctx.fillRect(W * 0.19, H * 0.60, W * 0.62, 16);
    bctx.fillStyle = '#ffffff';
    bctx.fillRect(W * 0.19, H * 0.60, W * 0.62, 16);

    // AIRSOFTHQ / TARS embossed lettering
    dctx.fillStyle = finish.rearText;
    dctx.font = '800 108px "Geist", system-ui, sans-serif';
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    dctx.fillText('TARS', W * 0.5, H * 0.74);

    dctx.fillStyle = finish.rearSub;
    dctx.font = '600 28px "Geist Mono", monospace';
    dctx.fillText('AIRSOFTHQ.NET', W * 0.5, H * 0.86);

    bctx.fillStyle = '#ffffff';
    bctx.font = '800 108px "Geist", system-ui, sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('TARS', W * 0.5, H * 0.74);

    bctx.font = '600 28px "Geist Mono", monospace';
    bctx.fillText('AIRSOFTHQ.NET', W * 0.5, H * 0.86);

    rearDiffTex.needsUpdate = true;
    rearBumpTex.needsUpdate = true;
  }

  renderRearCapTextures(POLYMER_FINISHES.black);

  const matRearPlate = new THREE.MeshPhysicalMaterial({
    map: rearDiffTex,
    bumpMap: rearBumpTex,
    bumpScale: 0.012,
    roughness: 0.88,
    roughnessMap: polymerRoughUnit,
    metalness: 0.05,
    clearcoat: 0.05,
    clearcoatRoughness: 0.72,
    envMapIntensity: 0.8
  });

  // -------------------------------------------------------------------------
  // 5. Build 1:1 Closed-Exterior AirsoftHQ TARS V4 Geometry (OpenSCAD mm space)
  //    OpenSCAD coords: X = width (-2.5..45.5), Y = front(-22.5)..rear(89.5), Z = bottom(-6.5)..top(50.0)
  //    Mapped cleanly to Three.js via rotation.x = -PI/2 & scale = 0.01
  // -------------------------------------------------------------------------
  const visorPivot = new THREE.Group();
  scene.add(visorPivot);

  const cadScaleGroup = new THREE.Group();
  cadScaleGroup.rotation.x = -Math.PI / 2;
  cadScaleGroup.scale.setScalar(0.01);
  visorPivot.add(cadScaleGroup);

  // Center the visor cleanly around its visual mass (including antenna & 45° mount)
  const cadGroup = new THREE.Group();
  const CX = 21.5; // inner_w / 2
  const CY = 36.0; // visual length center (includes visor + body + rear cap)
  const CZ = 24.0; // balanced vertical center with antenna
  cadGroup.position.set(-CX, -CY, -CZ);
  cadScaleGroup.add(cadGroup);

  const innerW = 43.0;
  const innerL = 84.0;
  const innerH = 46.0;
  const wall = 2.5;
  const floorT = 6.5;
  const lidT = 4.0;
  const bezelT = 6.5;
  const hoodL = 16.0;
  const hoodWingT = 2.4;
  const bezelCheek = 5.0;
  const gcGlassCz = 20.0;
  const gcScreenDia = 33.0;
  const encY = 42.0;
  const encZ = 24.5;
  const antX = 36.5;
  const antY = 22.5;
  const helX = 17.7;
  const helY = 32.0;
  const yRear = innerL + wall; // 86.5

  // Helpers to build crisp beveled extrusions in OpenSCAD space
  function addShadowMesh(geo, mat, parent = cadGroup) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function createBeveledBox(w, d, h, bevel = 0.45) {
    // Extrude in local XY then center: w (X), h (Z), d (Y)
    const bw = Math.max(0.1, w - bevel * 2);
    const bh = Math.max(0.1, h - bevel * 2);
    const shape = new THREE.Shape();
    shape.moveTo(-bw / 2, -bh / 2);
    shape.lineTo(bw / 2, -bh / 2);
    shape.lineTo(bw / 2, bh / 2);
    shape.lineTo(-bw / 2, bh / 2);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.1, d - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 12
    });
    // Local Z is extrusion (depth = d), local X = w, local Y = h
    // Rotate so extrusion goes along OpenSCAD Y, X stays X, local Y becomes OpenSCAD Z
    geo.translate(0, 0, -(d - bevel * 2) / 2);
    geo.rotateX(Math.PI / 2);
    return geo;
  }

  function addBoxMM(x0, y0, z0, sx, sy, sz, mat, bevel = 0.4, parent = cadGroup) {
    const geo = bevel > 0 ? createBeveledBox(sx, sy, sz, bevel) : new THREE.BoxGeometry(sx, sy, sz);
    const mesh = addShadowMesh(geo, mat, parent);
    mesh.position.set(x0 + sx / 2, y0 + sy / 2, z0 + sz / 2);
    return mesh;
  }

  // Helper: realistic black-oxide M3 socket-head cap screw
  function addM3Screw(x, y, z, axis = 'z', dir = 1, parent = cadGroup) {
    const g = new THREE.Group();
    // Cylindrical cap head (Ø 5.4 mm, h 2.0 mm)
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.65, 1.9, 20),
      matBlackOxideSteel
    );
    head.castShadow = true;
    head.receiveShadow = true;
    g.add(head);

    // Recessed hex socket dark core
    const hex = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 0.35, 6),
      matDarkInner
    );
    hex.position.y = 0.92;
    g.add(hex);

    // Rotate so cylinder +Y points along requested OpenSCAD axis & direction
    if (axis === 'z') {
      g.rotation.x = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else if (axis === 'y') {
      g.rotation.x = dir > 0 ? 0 : Math.PI;
    } else if (axis === 'x') {
      g.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  // --- A. MAIN CLOSED CHASSIS SHELL (SOLID, ZERO INTERNAL CAVITIES) ---
  addBoxMM(-wall, 0.25, -floorT, innerW + 2 * wall, innerL + wall - 0.25, innerH + floorT - 0.2, matPolymerBody, 0.55);

  // Subtle dark assembly seam lines between chassis, front bezel, and top lid
  addBoxMM(-wall + 0.3, -0.05, -floorT + 0.3, innerW + 2 * wall - 0.6, 0.4, innerH + floorT - 0.6, matDarkInner, 0);
  addBoxMM(-wall + 0.3, 0.3, innerH - 0.22, innerW + 2 * wall - 0.6, innerL + wall - 0.6, 0.44, matDarkInner, 0);

  // 4 corner upper + lower square tactical ears with authentic 45° chamfers
  const lidBossX = [-2.5, innerW + 2.5];
  for (const side of [-1, 1]) {
    const px = side < 0 ? lidBossX[0] : lidBossX[1];
    const xOut = side < 0 ? px - 3.3 : px + 3.3;
    const xWall = side < 0 ? -wall : innerW + wall;
    const xIn = side < 0 ? -wall + 1.0 : innerW + wall - 1.0;

    for (const py of [14.0, 83.0]) {
      const y0 = py - 3.3;
      const y1 = py > 80.0 ? yRear : py + 3.3;
      const ly = y1 - y0;

      // Upper chamfered ear polygon in XZ plane extruded along Y
      const upShape = new THREE.Shape();
      if (side < 0) {
        upShape.moveTo(xIn, innerH - 13.8);
        upShape.lineTo(xWall, innerH - 13.8);
        upShape.lineTo(xOut, innerH - 10.5);
        upShape.lineTo(xOut, innerH);
        upShape.lineTo(xIn, innerH);
      } else {
        upShape.moveTo(xIn, innerH - 13.8);
        upShape.lineTo(xIn, innerH);
        upShape.lineTo(xOut, innerH);
        upShape.lineTo(xOut, innerH - 10.5);
        upShape.lineTo(xWall, innerH - 13.8);
      }
      upShape.closePath();

      const upGeo = new THREE.ExtrudeGeometry(upShape, {
        depth: ly - 0.4,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      upGeo.rotateX(Math.PI / 2);
      const upMesh = addShadowMesh(upGeo, matPolymerBody);
      upMesh.position.set(0, y1 - 0.2, 0);

      // Lower symmetric foot ear with 45° top chamfer
      const loShape = new THREE.Shape();
      if (side < 0) {
        loShape.moveTo(xIn, -floorT);
        loShape.lineTo(xOut, -floorT);
        loShape.lineTo(xOut, 3.5);
        loShape.lineTo(xWall, 6.8);
        loShape.lineTo(xIn, 6.8);
      } else {
        loShape.moveTo(xIn, -floorT);
        loShape.lineTo(xIn, 6.8);
        loShape.lineTo(xWall, 6.8);
        loShape.lineTo(xOut, 3.5);
        loShape.lineTo(xOut, -floorT);
      }
      loShape.closePath();

      const loGeo = new THREE.ExtrudeGeometry(loShape, {
        depth: ly - 0.4,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      loGeo.rotateX(Math.PI / 2);
      const loMesh = addShadowMesh(loGeo, matPolymerBody);
      loMesh.position.set(0, y1 - 0.2, 0);
    }
  }

  // 4 front tactical square ears (spanning chassis Y=0..9 + bezel Y=-6.5..0)
  for (const side of [-1, 1]) {
    const px = side < 0 ? -1.5 : innerW + 1.5;
    const xOut = side < 0 ? px - 3.4 : px + 3.4;
    const xWall = side < 0 ? -wall : innerW + wall;
    const xIn = side < 0 ? -wall + 1.0 : innerW + wall - 1.0;

    for (const pz of [6.0, 40.0]) {
      const fShape = new THREE.Shape();
      if (side < 0) {
        fShape.moveTo(xIn, pz - 5.9);
        fShape.lineTo(xWall, pz - 5.9);
        fShape.lineTo(xOut, pz - 3.4);
        fShape.lineTo(xOut, pz + 3.4);
        fShape.lineTo(xWall, pz + 5.9);
        fShape.lineTo(xIn, pz + 5.9);
      } else {
        fShape.moveTo(xIn, pz - 5.9);
        fShape.lineTo(xIn, pz + 5.9);
        fShape.lineTo(xWall, pz + 5.9);
        fShape.lineTo(xOut, pz + 3.4);
        fShape.lineTo(xOut, pz - 3.4);
        fShape.lineTo(xWall, pz - 5.9);
      }
      fShape.closePath();

      // Chassis section (Y = 0.2 .. 9.0)
      const chGeo = new THREE.ExtrudeGeometry(fShape, {
        depth: 8.6,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      chGeo.rotateX(Math.PI / 2);
      const chMesh = addShadowMesh(chGeo, matPolymerBody);
      chMesh.position.set(0, 8.9, 0);

      // Front bezel matching ear (Y = -6.5 .. -0.1)
      const bzGeo = new THREE.ExtrudeGeometry(fShape, {
        depth: bezelT - 0.5,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      bzGeo.rotateX(Math.PI / 2);
      const bzMesh = addShadowMesh(bzGeo, matPolymerBezel);
      bzMesh.position.set(0, -0.25, 0);

      // Front M3 socket-head screw
      addM3Screw(px, -bezelT - 0.35, pz, 'y', -1);
    }
  }

  // Iconic left-side chevron guards < (O) > protecting the rotary dial
  for (const side of [-1, 1]) {
    const yIn = encY + side * 10.5;
    const ySh = encY + side * 14.0;
    const yVtx = encY + side * 16.8;
    const t = 2.6;

    // Chevron profile in YZ plane (Y horizontal, Z vertical), extruded outward along -X
    const chev = new THREE.Shape();
    if (side > 0) {
      chev.moveTo(yIn, encZ - 15.0);
      chev.lineTo(ySh, encZ - 6.0);
      chev.lineTo(yVtx, encZ - 1.2);
      chev.lineTo(yVtx, encZ + 1.2);
      chev.lineTo(ySh, encZ + 6.0);
      chev.lineTo(yIn, encZ + 15.0);
      chev.lineTo(yIn + t, encZ + 15.0);
      chev.lineTo(ySh + t, encZ + 6.0);
      chev.lineTo(yVtx + t, encZ + 1.2);
      chev.lineTo(yVtx + t, encZ - 1.2);
      chev.lineTo(ySh + t, encZ - 6.0);
      chev.lineTo(yIn + t, encZ - 15.0);
    } else {
      chev.moveTo(yIn - t, encZ - 15.0);
      chev.lineTo(ySh - t, encZ - 6.0);
      chev.lineTo(yVtx - t, encZ - 1.2);
      chev.lineTo(yVtx - t, encZ + 1.2);
      chev.lineTo(ySh - t, encZ + 6.0);
      chev.lineTo(yIn - t, encZ + 15.0);
      chev.lineTo(yIn, encZ + 15.0);
      chev.lineTo(ySh, encZ + 6.0);
      chev.lineTo(yVtx, encZ + 1.2);
      chev.lineTo(yVtx, encZ - 1.2);
      chev.lineTo(ySh, encZ - 6.0);
      chev.lineTo(yIn, encZ - 15.0);
    }
    chev.closePath();

    const chevGeo = new THREE.ExtrudeGeometry(chev, {
      depth: 8.2,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.3,
      bevelSegments: 2
    });
    // Local X = Y, local Y = Z, local Z = extrusion (+X)
    chevGeo.rotateX(Math.PI / 2);
    chevGeo.rotateZ(Math.PI / 2);
    const chevMesh = addShadowMesh(chevGeo, matPolymerBody);
    chevMesh.position.set(-wall - 8.2, 0, 0);
  }

  // --- B. FRONT BEZEL WITH CIRCULAR APERTURE, RECESSED SCREEN & 3mm LEXAN ---
  {
    const bzShape = new THREE.Shape();
    bzShape.moveTo(-wall, -floorT);
    bzShape.lineTo(innerW + wall, -floorT);
    bzShape.lineTo(innerW + wall, 14.0);
    bzShape.lineTo(innerW + bezelCheek, 18.0);
    bzShape.lineTo(innerW + bezelCheek, innerH);
    bzShape.lineTo(-bezelCheek, innerH);
    bzShape.lineTo(-bezelCheek, 18.0);
    bzShape.lineTo(-wall, 14.0);
    bzShape.closePath();

    // Circular screen aperture hole (Ø 33.0 mm centered at CX, gcGlassCz)
    const hole = new THREE.Path();
    hole.absarc(CX, gcGlassCz, gcScreenDia / 2, 0, Math.PI * 2, true);
    bzShape.holes.push(hole);

    const bzGeo = new THREE.ExtrudeGeometry(bzShape, {
      depth: bezelT - 0.8,
      bevelEnabled: true,
      bevelThickness: 0.4,
      bevelSize: 0.4,
      bevelSegments: 3,
      curveSegments: 56
    });
    bzGeo.rotateX(Math.PI / 2);
    const bzMesh = addShadowMesh(bzGeo, matPolymerBezel);
    bzMesh.position.set(0, -0.4, 0);

    // Dark recessed optical barrel behind aperture (gives authentic bezel depth)
    const barrelGeo = new THREE.CylinderGeometry(
      gcScreenDia / 2 + 0.1,
      gcScreenDia / 2 + 0.1,
      5.4,
      48,
      1,
      true
    );
    const barrelMesh = new THREE.Mesh(barrelGeo, matDarkInner);
    barrelMesh.material = matDarkInner.clone();
    barrelMesh.material.side = THREE.BackSide;
    barrelMesh.position.set(CX, -3.2, gcGlassCz);
    cadGroup.add(barrelMesh);

    // Circular IPS Screen displaying live TARS radar image (facing -Y)
    const screenGeo = new THREE.CircleGeometry(gcScreenDia / 2 + 0.35, 64);
    screenGeo.rotateX(Math.PI / 2);
    const screenMesh = new THREE.Mesh(screenGeo, matScreen);
    screenMesh.position.set(CX, -1.25, gcGlassCz);
    cadGroup.add(screenMesh);

    // Subtle dark metallic inner optical gasket ring framing the screen
    const gasketGeo = new THREE.TorusGeometry(gcScreenDia / 2 + 0.05, 0.35, 12, 64);
    gasketGeo.rotateX(Math.PI / 2);
    const gasketMesh = new THREE.Mesh(gasketGeo, matBlackOxideSteel);
    gasketMesh.position.set(CX, -4.55, gcGlassCz);
    cadGroup.add(gasketMesh);

    // 3 mm Ballistic Lexan Shield seated cleanly in front of the screen (single crystal-clear optical plane)
    const lexanFaceGeo = new THREE.CircleGeometry(gcScreenDia / 2 + 0.15, 64);
    lexanFaceGeo.rotateX(Math.PI / 2);
    const lexanFace = new THREE.Mesh(lexanFaceGeo, matLexan);
    lexanFace.position.set(CX, -4.65, gcGlassCz);
    cadGroup.add(lexanFace);

    // Bottom L-shaped Lexan retention cap (lexan_cap)
    addBoxMM(CX - 20.2, -bezelT + 1.0, -floorT - 2.4, 40.4, bezelT - 1.0, 2.4, matPolymerBezel, 0.3);
    addBoxMM(CX - 6.0, -0.2, -floorT - 2.4, 12.0, 5.8, 2.4, matPolymerBezel, 0.25);
    addM3Screw(CX, 3.0, -floorT - 2.55, 'z', -1);
  }

  // Subtle ambient screen spill light inside the solar hood
  const screenSpillLight = new THREE.PointLight(0x4de07d, 0.16, 0.38, 2);
  screenSpillLight.position.set(CX, -11.0, gcGlassCz);
  cadGroup.add(screenSpillLight);

  // --- C. TOP LID WITH INTEGRATED SOLAR VISOR HOOD & OLED WINDOW ---
  {
    const wingInL = -bezelCheek - 0.25; // -5.25
    const wingOutL = wingInL - hoodWingT; // -7.65
    const wingInR = innerW + bezelCheek + 0.25; // 48.25
    const wingOutR = wingInR + hoodWingT; // 50.65

    // Main lid + continuous visor roof + 45° transition + 4 corner ears (single clean 2D shape in XY!)
    const lidShape = new THREE.Shape();
    lidShape.moveTo(wingOutL, -bezelT - hoodL);
    lidShape.lineTo(wingOutR, -bezelT - hoodL);
    lidShape.lineTo(wingOutR, -0.5);
    lidShape.lineTo(innerW + wall, 5.5);
    // Front-right M3 ear
    lidShape.lineTo(innerW + wall, 10.7);
    lidShape.lineTo(innerW + 2.5 + 3.3, 10.7);
    lidShape.lineTo(innerW + 2.5 + 3.3, 17.3);
    lidShape.lineTo(innerW + wall, 17.3);
    // Rear-right M3 ear
    lidShape.lineTo(innerW + wall, 79.7);
    lidShape.lineTo(innerW + 2.5 + 3.3, 79.7);
    lidShape.lineTo(innerW + 2.5 + 3.3, yRear);
    // Rear edge
    lidShape.lineTo(-2.5 - 3.3, yRear);
    // Rear-left M3 ear
    lidShape.lineTo(-2.5 - 3.3, 79.7);
    lidShape.lineTo(-wall, 79.7);
    // Front-left M3 ear
    lidShape.lineTo(-wall, 17.3);
    lidShape.lineTo(-2.5 - 3.3, 17.3);
    lidShape.lineTo(-2.5 - 3.3, 10.7);
    lidShape.lineTo(-wall, 10.7);
    lidShape.lineTo(-wall, 5.5);
    lidShape.lineTo(wingOutL, -0.5);
    lidShape.closePath();

    // Cut clean rectangular OLED window in top lid (13.0 x 22.0 mm)
    const oledX0 = helX + 6.0;
    const oledY0 = helY + 11.5;
    const oledHole = new THREE.Path();
    oledHole.moveTo(oledX0, oledY0);
    oledHole.lineTo(oledX0, oledY0 + 22.0);
    oledHole.lineTo(oledX0 + 13.0, oledY0 + 22.0);
    oledHole.lineTo(oledX0 + 13.0, oledY0);
    oledHole.closePath();
    lidShape.holes.push(oledHole);

    const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
      depth: lidT - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 2
    });
    const lidMesh = addShadowMesh(lidGeo, matPolymerBody);
    lidMesh.position.set(0, 0, innerH + 0.35);

    // Top OLED recessed display + clear Lexan top shield + 4 M2 nylon pan-head screws
    const oledWell = new THREE.Mesh(new THREE.BoxGeometry(13.6, 22.6, 2.4), matDarkInner);
    oledWell.position.set(oledX0 + 6.5, oledY0 + 11.0, innerH + 0.8);
    cadGroup.add(oledWell);

    const oledPlaneGeo = new THREE.PlaneGeometry(13.0, 22.0);
    const oledPlane = new THREE.Mesh(oledPlaneGeo, matTopOled);
    oledPlane.position.set(oledX0 + 6.5, oledY0 + 11.0, innerH + 2.08);
    cadGroup.add(oledPlane);

    const oledGlass = new THREE.Mesh(new THREE.PlaneGeometry(13.0, 22.0), matLexan);
    oledGlass.position.set(oledX0 + 6.5, oledY0 + 11.0, innerH + lidT - 0.18);
    cadGroup.add(oledGlass);

    for (const sx of [-6.5, 6.5]) {
      for (const sy of [-14.0, 14.0]) {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(1.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          matNylonScrew
        );
        cap.rotation.x = Math.PI / 2;
        cap.scale.set(1, 0.58, 1);
        cap.position.set(helX + 12.5 + sx, helY + 22.5 + sy, innerH + lidT - 0.05);
        cap.castShadow = true;
        cadGroup.add(cap);
      }
    }

    // 4 Top Lid M3 socket-head screws
    for (const px of lidBossX) {
      for (const py of [14.0, 83.0]) {
        addM3Screw(px, py, innerH + lidT + 0.35, 'z', 1);
      }
    }

    // Sloped side wings of the solar visor hood (2.4 mm thick, hanging down to Z = 14.0)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-bezelT - hoodL, innerH + lidT - 0.3);
    wingShape.lineTo(0.0, innerH + lidT - 0.3);
    wingShape.lineTo(0.0, 14.0);
    wingShape.lineTo(-bezelT - 2.0, 14.0);
    wingShape.lineTo(-bezelT - 2.0, 16.0);
    wingShape.lineTo(-bezelT - hoodL, innerH);
    wingShape.closePath();

    for (const wx of [wingOutL, wingInR]) {
      const wGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: hoodWingT - 0.5,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      // Map local X->Y, local Y->Z, local Z->X
      wGeo.rotateX(Math.PI / 2);
      wGeo.rotateZ(Math.PI / 2);
      const wMesh = addShadowMesh(wGeo, matPolymerBody);
      wMesh.position.set(wx + 0.25, 0, 0);
    }
  }

  // --- D. KNURLED ROTARY ENCODER KNOB (LEFT WALL, BETWEEN CHEVRON GUARDS) ---
  const knobGroup = new THREE.Group();
  knobGroup.position.set(-wall - 1.2, encY, encZ);
  cadGroup.add(knobGroup);
  {
    const kh = 14.0;
    // Recessed M7 hex nut collar peeking behind knob skirt
    const m7Nut = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 2.2, 6),
      matBlackOxideSteel
    );
    m7Nut.rotation.z = Math.PI / 2;
    m7Nut.position.set(0.2, 0, 0);
    knobGroup.add(m7Nut);

    // Main cylinder of knob extending along -X
    const mainCyl = addShadowMesh(
      new THREE.CylinderGeometry(8.9, 9.0, kh - 1.2, 36),
      matPolymerKnob,
      knobGroup
    );
    mainCyl.rotation.z = Math.PI / 2;
    mainCyl.position.set(-(kh - 1.2) / 2, 0, 0);

    // Beveled outer front cap
    const capBev = addShadowMesh(
      new THREE.CylinderGeometry(7.6, 8.9, 1.3, 36),
      matPolymerKnob,
      knobGroup
    );
    capBev.rotation.z = Math.PI / 2;
    capBev.position.set(-kh + 0.65, 0, 0);

    // Subtle recessed center face + tactile accent index mark
    const capDish = new THREE.Mesh(
      new THREE.CylinderGeometry(5.4, 5.4, 0.3, 32),
      matPolymerBezel
    );
    capDish.rotation.z = Math.PI / 2;
    capDish.position.set(-kh - 0.02, 0, 0);
    knobGroup.add(capDish);

    const indexBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.3, 4.4),
      matAccent
    );
    indexBar.position.set(-kh - 0.1, 0, 3.3);
    knobGroup.add(indexBar);

    // 16 tactical knurl flutes around circumference
    const fluteGeo = new THREE.CylinderGeometry(0.95, 0.95, kh - 1.6, 10);
    fluteGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const flute = addShadowMesh(fluteGeo, matPolymerKnob, knobGroup);
      flute.position.set(-kh / 2 + 0.2, Math.cos(a) * 8.65, Math.sin(a) * 8.65);
    }
  }

  // --- E. 868 MHz STUBBY LORA ANTENNA & SMA CONNECTOR ---
  {
    const antGroup = new THREE.Group();
    antGroup.position.set(antX, antY, innerH + lidT);
    cadGroup.add(antGroup);

    // Brass SMA bulkhead hex nut + washer on top lid
    const washer = addShadowMesh(
      new THREE.CylinderGeometry(5.2, 5.2, 0.8, 24),
      matBrassSma,
      antGroup
    );
    washer.rotation.x = Math.PI / 2;
    washer.position.set(0, 0, 0.4);

    const hexNut = addShadowMesh(
      new THREE.CylinderGeometry(5.3, 5.3, 2.4, 6),
      matBrassSma,
      antGroup
    );
    hexNut.rotation.x = Math.PI / 2;
    hexNut.position.set(0, 0, 2.0);

    // Knurled black SMA connector collar
    const collar = addShadowMesh(
      new THREE.CylinderGeometry(4.85, 4.85, 7.2, 24),
      matBlackOxideSteel,
      antGroup
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, 6.8);

    // Strain relief boot
    const boot = addShadowMesh(
      new THREE.CylinderGeometry(4.55, 4.9, 4.0, 24),
      matRubberAntenna,
      antGroup
    );
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, 0, 12.2);

    // Matte rubberized antenna mast (slightly tapered tactical stubby, total height ~49 mm)
    const mast = addShadowMesh(
      new THREE.CylinderGeometry(3.85, 4.55, 32.0, 28),
      matRubberAntenna,
      antGroup
    );
    mast.rotation.x = Math.PI / 2;
    mast.position.set(0, 0, 30.0);

    // Tactile grip grooves near base of mast
    for (const gz of [16.5, 19.2, 21.9]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.42, 0.25, 10, 28),
        matDarkInner
      );
      ring.position.set(0, 0, gz);
      antGroup.add(ring);
    }

    // Rounded tactical tip cap
    const tip = addShadowMesh(
      new THREE.SphereGeometry(3.85, 24, 16),
      matRubberAntenna,
      antGroup
    );
    tip.position.set(0, 0, 46.0);
  }

  // --- F. BOTTOM KCD11 TACTICAL ROCKER SWITCH ---
  {
    const swGroup = new THREE.Group();
    swGroup.position.set(CX, 10.5, -floorT);
    cadGroup.add(swGroup);

    // Outer snap-fit rectangular frame (15 x 10 mm)
    addBoxMM(-7.5, -5.0, -1.6, 15.0, 10.0, 1.8, matSwitchRocker, 0.25, swGroup);
    // Slightly tilted rocker paddle (ON position)
    const paddle = addShadowMesh(
      new THREE.BoxGeometry(10.8, 6.6, 2.8),
      matSwitchRocker,
      swGroup
    );
    paddle.position.set(0, 0, -2.1);
    paddle.rotation.y = 0.22;
  }

  // --- G. REAR CUSTOM PROTECTOR CAP (tars_rear_cap.scad, CLOSED OVER USB-C) ---
  {
    const wMid = innerW / 2 + wall; // 24.0
    const wLug = wMid + 3.3; // 27.3
    const capThick = 3.0;

    // 12-point exact silhouette matching main_chassis + top_lid lugs
    const capShape = new THREE.Shape();
    capShape.moveTo(CX - wLug, -floorT);
    capShape.lineTo(CX + wLug, -floorT);
    capShape.lineTo(CX + wLug, 3.5);
    capShape.lineTo(CX + wMid, 6.8);
    capShape.lineTo(CX + wMid, innerH - 13.8);
    capShape.lineTo(CX + wLug, innerH - 10.5);
    capShape.lineTo(CX + wLug, innerH + lidT);
    capShape.lineTo(CX - wLug, innerH + lidT);
    capShape.lineTo(CX - wLug, innerH - 10.5);
    capShape.lineTo(CX - wMid, innerH - 13.8);
    capShape.lineTo(CX - wMid, 6.8);
    capShape.lineTo(CX - wLug, 3.5);
    capShape.closePath();

    const capGeo = new THREE.ExtrudeGeometry(capShape, {
      depth: capThick - 0.5,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 2
    });
    // Normalize UVs on rear face to [0..1] for the embossed AirsoftHQ TARS plate
    const pos = capGeo.attributes.position;
    const uv = capGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getY(i); // before rotation, shape Y is OpenSCAD Z
      // Rear view looking from +Y towards -Y: left-to-right is +X to -X
      const u = (CX + wLug - px) / (2 * wLug);
      const v = (pz + floorT) / (innerH + lidT + floorT);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    capGeo.rotateX(Math.PI / 2);

    const capMesh = addShadowMesh(capGeo, [matRearPlate, matPolymerBezel]);
    capMesh.position.set(0, yRear + capThick - 0.25, 0);

    // Side retention clips gripping the chassis waist (Z = 9.0 .. 29.5)
    for (const side of [-1, 1]) {
      const xClip = side < 0 ? -wall - 2.6 : innerW + wall + 0.2;
      addBoxMM(xClip, yRear - 8.5, 9.0, 2.4, 8.8, 20.5, matPolymerBezel, 0.3);
    }
    // Top thumb-lip tab over top_lid
    addBoxMM(CX - 9.0, yRear - 4.0, innerH + lidT, 18.0, 7.0, 2.0, matPolymerBezel, 0.3);
  }

  // --- H. MODULAR 45° OFFSET PICATINNY MOUNT (mount_down_45) ---
  const mountGroup = new THREE.Group();
  cadGroup.add(mountGroup);
  {
    const shoeY0 = 17.0;
    const shoeL = 67.5;
    const armL = 40.0;
    const armY0 = shoeY0 + shoeL - armL; // 44.5

    // Sliding dovetail shoe under chassis
    addBoxMM(CX - 13.0, shoeY0, -floorT - 4.0, 26.0, shoeL, 4.1, matPolymerMount, 0.35, mountGroup);
    addM3Screw(CX, 20.0, -floorT - 4.1, 'z', -1, mountGroup);

    // Horizontal extension bridge
    addBoxMM(CX + 5.5, armY0, -floorT - 4.0, 27.0, armL, 4.8, matPolymerMount, 0.35, mountGroup);

    // 45° angled arm rising toward the rifle Picatinny rail
    const armShape = new THREE.Shape();
    armShape.moveTo(48.0, -floorT - 4.0);
    armShape.lineTo(54.5, -floorT - 4.0);
    armShape.lineTo(65.5, 13.0);
    armShape.lineTo(65.5, 18.5);
    armShape.lineTo(59.0, 18.5);
    armShape.lineTo(48.0, -floorT + 0.8);
    armShape.closePath();

    const armGeo = new THREE.ExtrudeGeometry(armShape, {
      depth: armL - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 2
    });
    armGeo.rotateX(Math.PI / 2);
    const armMesh = addShadowMesh(armGeo, matPolymerMount, mountGroup);
    armMesh.position.set(0, armY0 + armL - 0.35, 0);

    // Picatinny clamp body with authentic recessed MIL-STD-1913 jaw cutout
    const clampShape = new THREE.Shape();
    // Outer rectangle: X = 59..87, Z = 12..23.5, with Picatinny slot centered at X = 73, open downward
    clampShape.moveTo(59.0, 12.0);
    clampShape.lineTo(64.8, 12.0);
    clampShape.lineTo(62.2, 14.5);
    clampShape.lineTo(62.2, 17.2);
    clampShape.lineTo(64.8, 19.8);
    clampShape.lineTo(81.2, 19.8);
    clampShape.lineTo(83.8, 17.2);
    clampShape.lineTo(83.8, 14.5);
    clampShape.lineTo(81.2, 12.0);
    clampShape.lineTo(87.0, 12.0);
    clampShape.lineTo(87.0, 23.5);
    clampShape.lineTo(59.0, 23.5);
    clampShape.closePath();

    const clampGeo = new THREE.ExtrudeGeometry(clampShape, {
      depth: armL - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 2
    });
    clampGeo.rotateX(Math.PI / 2);
    const clampMesh = addShadowMesh(clampGeo, matPolymerMount, mountGroup);
    clampMesh.position.set(0, armY0 + armL - 0.35, 0);

    // M3 Picatinny clamp cross-bolt & hex nut
    const boltShaft = addShadowMesh(
      new THREE.CylinderGeometry(1.5, 1.5, 29.0, 16),
      matBlackOxideSteel,
      mountGroup
    );
    boltShaft.rotation.z = Math.PI / 2;
    boltShaft.position.set(73.0, armY0 + armL / 2, 15.5);

    addM3Screw(87.1, armY0 + armL / 2, 15.5, 'x', 1, mountGroup);
    const hexNut = addShadowMesh(
      new THREE.CylinderGeometry(3.2, 3.2, 2.4, 6),
      matBlackOxideSteel,
      mountGroup
    );
    hexNut.rotation.z = Math.PI / 2;
    hexNut.position.set(58.4, armY0 + armL / 2, 15.5);
  }

  // -------------------------------------------------------------------------
  // 6. Camera Presets & Smooth OrbitControls
  // -------------------------------------------------------------------------
  const CAMERA_PRESETS = {
    hero: { pos: [-1.42, 0.72, 2.38], target: [0.06, 0.14, 0.0] },
    front: { pos: [-0.04, 0.14, 2.15], target: [0.02, 0.08, 0.04] },
    dial: { pos: [-2.15, 0.34, 0.52], target: [-0.06, 0.12, -0.02] },
    rear: { pos: [1.05, 0.56, -2.32], target: [0.04, 0.12, -0.04] }
  };

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 1.15;
  controls.maxDistance = 3.8;
  controls.maxPolarAngle = Math.PI * 0.68;
  controls.minPolarAngle = Math.PI * 0.1;
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 0.85;

  camera.position.set(...CAMERA_PRESETS.hero.pos);
  controls.target.set(...CAMERA_PRESETS.hero.target);
  controls.update();

  let camLerp = null;

  function animateCameraTo(presetKey) {
    const p = CAMERA_PRESETS[presetKey];
    if (!p) return;
    camLerp = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...p.pos),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...p.target),
      t: 0
    };
    viewBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.cameraView === presetKey));
    });
  }

  controls.addEventListener('start', () => {
    userDragging = true;
    camLerp = null;
    if (autoRotate) {
      autoRotate = false;
      controls.autoRotate = false;
      if (autoRotateBtn) {
        autoRotateBtn.setAttribute('aria-pressed', 'false');
        autoRotateBtn.textContent = 'Girar 360°';
      }
    }
  });
  controls.addEventListener('end', () => {
    userDragging = false;
  });

  // -------------------------------------------------------------------------
  // 7. Color Finish Switcher (Smooth Polymer Transition)
  // -------------------------------------------------------------------------
  let colorTween = null;

  function applyPolymerFinish(key, instant = false) {
    const finish = POLYMER_FINISHES[key];
    if (!finish) return;
    currentFinishKey = key;

    if (instant) {
      matPolymerBody.color.setHex(finish.body);
      matPolymerBezel.color.setHex(finish.bezel);
      matPolymerKnob.color.setHex(finish.knob);
      matPolymerMount.color.setHex(finish.mount);
      matAccent.color.setHex(finish.accent);
    } else {
      colorTween = {
        t: 0,
        from: {
          body: matPolymerBody.color.clone(),
          bezel: matPolymerBezel.color.clone(),
          knob: matPolymerKnob.color.clone(),
          mount: matPolymerMount.color.clone(),
          accent: matAccent.color.clone()
        },
        to: {
          body: new THREE.Color(finish.body),
          bezel: new THREE.Color(finish.bezel),
          knob: new THREE.Color(finish.knob),
          mount: new THREE.Color(finish.mount),
          accent: new THREE.Color(finish.accent)
        }
      };
    }

    renderRearCapTextures(finish);

    swatchBtns.forEach((btn) => {
      const active = btn.dataset.polymerColor === key;
      btn.setAttribute('aria-pressed', String(active));
    });

    if (statusEl) {
      statusEl.textContent = `Polímero mate · ${finish.name}`;
    }
  }

  swatchBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPolymerFinish(btn.dataset.polymerColor, reducedMotion);
    });
  });

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (autoRotate) {
        autoRotate = false;
        controls.autoRotate = false;
        if (autoRotateBtn) {
          autoRotateBtn.setAttribute('aria-pressed', 'false');
          autoRotateBtn.textContent = 'Girar 360°';
        }
      }
      animateCameraTo(btn.dataset.cameraView);
    });
  });

  if (mountToggleBtn) {
    mountToggleBtn.addEventListener('click', () => {
      showMount = !showMount;
      mountGroup.visible = showMount;
      mountToggleBtn.setAttribute('aria-pressed', String(showMount));
      mountToggleBtn.textContent = showMount ? 'Montura 45°: Sí' : 'Montura 45°: No';
    });
  }

  if (autoRotateBtn) {
    autoRotateBtn.setAttribute('aria-pressed', String(autoRotate));
    autoRotateBtn.textContent = autoRotate ? 'Pausar giro' : 'Girar 360°';
    autoRotateBtn.addEventListener('click', () => {
      autoRotate = !autoRotate;
      controls.autoRotate = autoRotate;
      autoRotateBtn.setAttribute('aria-pressed', String(autoRotate));
      autoRotateBtn.textContent = autoRotate ? 'Pausar giro' : 'Girar 360°';
    });
  }

  // -------------------------------------------------------------------------
  // 8. Responsive Resize & Visibility-Gated Animation Loop
  // -------------------------------------------------------------------------
  function handleResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const ro = new ResizeObserver(handleResize);
  ro.observe(container);

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '120px' }
    );
    io.observe(container);
  }

  const clock = new THREE.Clock();

  function tick() {
    requestAnimationFrame(tick);
    if (!isVisible) {
      clock.getDelta();
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.05);

    // Smooth camera preset transition
    if (camLerp) {
      camLerp.t = Math.min(1, camLerp.t + dt * 2.8);
      const ease = 1 - Math.pow(1 - camLerp.t, 3);
      camera.position.lerpVectors(camLerp.startPos, camLerp.endPos, ease);
      controls.target.lerpVectors(camLerp.startTarget, camLerp.endTarget, ease);
      if (camLerp.t >= 1) camLerp = null;
    }

    // Smooth polymer color transition
    if (colorTween) {
      colorTween.t = Math.min(1, colorTween.t + dt * 5.0);
      const ease = 1 - Math.pow(1 - colorTween.t, 3);
      matPolymerBody.color.lerpColors(colorTween.from.body, colorTween.to.body, ease);
      matPolymerBezel.color.lerpColors(colorTween.from.bezel, colorTween.to.bezel, ease);
      matPolymerKnob.color.lerpColors(colorTween.from.knob, colorTween.to.knob, ease);
      matPolymerMount.color.lerpColors(colorTween.from.mount, colorTween.to.mount, ease);
      matAccent.color.lerpColors(colorTween.from.accent, colorTween.to.accent, ease);
      if (colorTween.t >= 1) colorTween = null;
    }

    // Gentle floating breath when idle
    if (!reducedMotion && !userDragging) {
      const elapsed = clock.elapsedTime;
      visorPivot.position.y = Math.sin(elapsed * 1.15) * 0.014;
    }

    // Sync live hero radar canvas (or animated fallback radar on file://) at ~20 fps
    if (screenTexture) {
      screenUpdateFrame++;
      if (screenUpdateFrame % 3 === 0) {
        if (!usingLiveHeroCanvas && fallbackScreenCtx) {
          drawFallbackRadarFrame(fallbackScreenCtx, clock.elapsedTime);
        }
        screenTexture.needsUpdate = true;
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }

  applyPolymerFinish('black', true);
  handleResize();
  tick();
  }
})();
