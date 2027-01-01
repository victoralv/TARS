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
  const modelBtns = Array.from(document.querySelectorAll('[data-3d-model]'));
  const sideViewBtn = document.getElementById('tars-3d-side-btn');
  const subtitleEl = document.getElementById('visor3d-subtitle');
  const mountToggleBtn = document.getElementById('tars-3d-toggle-mount');
  const autoRotateBtn = document.getElementById('tars-3d-toggle-spin');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Matte tactical polymer color presets (calibrated for ACES Filmic tone mapping)
  const POLYMER_FINISHES = {
    black: {
      name: 'Negro táctico',
      body: 0x0b0c0e,
      bezel: 0x08090b,
      lexanFrame: 0x07080a,
      knob: 0x0d0e10,
      mount: 0x090a0c,
      groove: 0x040506,
      accent: 0xe66a1c,
      rearBase: '#101215',
      rearRim: '#e06d1b',
      rearText: '#e6e8ea',
      rearSub: '#adb4bc'
    },
    tan_black: {
      name: 'Tan + Negro mate',
      body: 0x8b7354,
      bezel: 0x846c4e,
      lexanFrame: 0x090a0c,
      knob: 0x0b0c0e,
      mount: 0x090a0c,
      groove: 0x5c4b36,
      accent: 0xe66a1c,
      rearBase: '#7f694c',
      rearRim: '#141619',
      rearText: '#f0eae0',
      rearSub: '#cfc2ae'
    },
    coyote: {
      name: 'Coyote Tan',
      body: 0x866f51,
      bezel: 0x745f44,
      lexanFrame: 0x745f44,
      knob: 0x232426,
      mount: 0x222326,
      groove: 0x584834,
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
      lexanFrame: 0x394134,
      knob: 0x212324,
      mount: 0x202223,
      groove: 0x2a3126,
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
      lexanFrame: 0x4c5259,
      knob: 0x222427,
      mount: 0x222427,
      groove: 0x3a3f45,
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
      lexanFrame: 0x9c8a6d,
      knob: 0x292826,
      mount: 0x282725,
      groove: 0x7c6e56,
      accent: 0x302b24,
      rearBase: '#a89576',
      rearRim: '#322d26',
      rearText: '#23201c',
      rearSub: '#4a4338'
    }
  };

  let currentFinishKey = 'tan_black';
  let currentModelKey = 'hud';
  let showMount = true;
  let showStraps = true;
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
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'tars-3d__canvas';
  renderer.domElement.setAttribute('aria-label', 'Modelo 3D interactivo del visor AirsoftHQ TARS');

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Subtle studio environment reflection (controlled intensity so matte black stays deep black)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.045).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.52;
  pmrem.dispose();

  // Camera
  const camera = new THREE.PerspectiveCamera(
    34,
    (container.clientWidth || 640) / (container.clientHeight || 480),
    0.05,
    30
  );

  // Studio Lights (calibrated to preserve deep matte black polymer while keeping bevel highlights)
  const hemiLight = new THREE.HemisphereLight(0xf2e8dc, 0x100d0b, 0.36);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff2e0, 2.05);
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

  const rimLight = new THREE.DirectionalLight(0xdbe8ff, 1.15);
  rimLight.position.set(2.2, 1.4, -2.1);
  scene.add(rimLight);

  const warmAccentRim = new THREE.DirectionalLight(0xffb473, 0.55);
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

  // Primary matte polymer materials (color-swappable; low clearcoat & envMap so black stays truly dark)
  const matPolymerBody = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.body,
    roughness: 0.95,
    roughnessMap: polymerRough,
    metalness: 0.03,
    bumpMap: polymerBump,
    bumpScale: 0.0022,
    clearcoat: 0.02,
    clearcoatRoughness: 0.88,
    envMapIntensity: 0.45
  });

  const matPolymerBezel = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.bezel,
    roughness: 0.94,
    roughnessMap: polymerRough,
    metalness: 0.04,
    bumpMap: polymerBump,
    bumpScale: 0.002,
    clearcoat: 0.03,
    clearcoatRoughness: 0.85,
    envMapIntensity: 0.48
  });

  const matPolymerLexanFrame = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.lexanFrame,
    roughness: 0.92,
    roughnessMap: polymerRough,
    metalness: 0.04,
    bumpMap: polymerBump,
    bumpScale: 0.002,
    clearcoat: 0.03,
    clearcoatRoughness: 0.82,
    envMapIntensity: 0.5
  });

  const matPolymerGroove = new THREE.MeshStandardMaterial({
    color: POLYMER_FINISHES.black.groove,
    roughness: 0.96,
    metalness: 0.02
  });

  const matPolymerKnob = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.knob,
    roughness: 0.88,
    roughnessMap: polymerRoughUnit,
    metalness: 0.06,
    bumpMap: polymerBumpUnit,
    bumpScale: 0.0024,
    clearcoat: 0.04,
    clearcoatRoughness: 0.78,
    envMapIntensity: 0.52
  });

  const matPolymerMount = new THREE.MeshPhysicalMaterial({
    color: POLYMER_FINISHES.black.mount,
    roughness: 0.95,
    roughnessMap: polymerRough,
    metalness: 0.04,
    bumpMap: polymerBump,
    bumpScale: 0.0022,
    envMapIntensity: 0.45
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

  // Ballistic 3 mm Lexan polycarbonate optical glass (subtle realistic reflection without washing out screen)
  const matLexan = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.08,
    roughness: 0.04,
    metalness: 0.0,
    ior: 1.58,
    reflectivity: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.15,
    depthWrite: false
  });

  // -------------------------------------------------------------------------
  // 3. Live Screen Texture (#tars-radar) + Harmonized Fallback + Top OLED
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

    // Deep muted woodland satellite palette matching galicia_sat_map.jpg graded at brightness(0.48)
    ctx.fillStyle = '#0c130d';
    ctx.fillRect(0, 0, 512, 512);

    // Deterministic PRNG for realistic aerial forest canopy & clearings
    let seed = 0x47414c31;
    const rand = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Broad terrain zones (dark pine groves + earthy dry clearings)
    const zones = [
      [115, 130, 125, 'rgba(30, 42, 27, 0.78)'],
      [355, 145, 138, 'rgba(26, 38, 25, 0.76)'],
      [190, 355, 145, 'rgba(24, 35, 22, 0.78)'],
      [390, 360, 120, 'rgba(33, 44, 29, 0.72)'],
      [255, 235, 92,  'rgba(46, 48, 34, 0.50)'],
      [120, 320, 74,  'rgba(44, 42, 30, 0.45)'],
      [340, 265, 68,  'rgba(38, 43, 30, 0.52)']
    ];
    for (const [zx, zy, zr, col] of zones) {
      const g = ctx.createRadialGradient(zx, zy, 8, zx, zy, zr);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(12, 19, 13, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(zx, zy, zr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine satellite tree-crown canopy texture (hundreds of varied olive/dark-moss crowns)
    for (let i = 0; i < 680; i++) {
      const tx = rand() * 512;
      const ty = rand() * 512;
      const tr = 2.5 + rand() * 8.5;
      const lum = rand();
      ctx.fillStyle =
        lum < 0.38 ? 'rgba(12, 18, 12, 0.55)' :
        lum < 0.74 ? 'rgba(28, 39, 25, 0.44)' :
        lum < 0.92 ? 'rgba(42, 51, 33, 0.36)' :
                     'rgba(58, 56, 40, 0.30)';
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Natural forest dirt track & narrow path (muted ochre-grey matching Galicia orthophoto)
    ctx.strokeStyle = 'rgba(84, 78, 60, 0.42)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, 392);
    ctx.bezierCurveTo(148, 322, 238, 226, 462, 112);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(104, 96, 74, 0.24)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(78, 74, 58, 0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(212, 260);
    ctx.quadraticCurveTo(298, 318, 396, 466);
    ctx.stroke();

    // Subtle stone parcel walls
    ctx.strokeStyle = 'rgba(110, 112, 98, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(64, 188); ctx.lineTo(194, 152); ctx.lineTo(234, 240);
    ctx.moveTo(318, 92); ctx.lineTo(366, 206);
    ctx.stroke();

    // Subtle dark vignette at rim
    const vig = ctx.createRadialGradient(256, 256, 150, 256, 256, 260);
    vig.addColorStop(0, 'rgba(8, 14, 10, 0)');
    vig.addColorStop(1, 'rgba(6, 10, 8, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 512, 512);
    return c;
  }

  function drawFallbackRadarFrame(ctx, elapsed = 0) {
    const sim = window.TARS_SIM;
    const snap = sim && typeof sim.getRenderSnapshot === 'function' ? sim.getRenderSnapshot() : null;
    const p = (snap && snap.pal) || {
      bg: '#080e0a', ringOuter: '#294c34', contour: 'rgba(96,216,132,0.14)',
      fov: 'rgba(92,226,134,0.10)', accent: '#4de07d', ally: '#54bed8',
      tl: '#eab955', medic: '#5ce1ff', bomb: '#f05438', dead: '#b4bcba',
      text: '#f2f4f0', north: '#f06914'
    };
    const hdg = snap ? snap.heading : 34;
    const hdgRad = (hdg * Math.PI) / 180;
    const zoom = snap ? snap.zoomM : 100;
    const R = 114;
    const pxPerM = R / zoom;
    const callsign = snap ? snap.callsign : 'VIP';
    const role = snap ? snap.role : 'TL';
    const battery = snap ? snap.battery : 88;
    const mapType = snap ? snap.mapType : 'OUTDOOR';

    const worldTo240 = (wx, wy) => {
      const c = Math.cos(hdgRad), s = Math.sin(hdgRad);
      return [120 + (wx * c - wy * s) * pxPerM, 120 - (wx * s + wy * c) * pxPerM];
    };

    ctx.save();
    ctx.clearRect(0, 0, 512, 512);
    // Render in exact 240x240 logical space scaled cleanly into 512x512
    const k = 512 / 240;
    ctx.scale(k, k);

    ctx.beginPath();
    ctx.arc(120, 120, 120, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 240, 240);

    // 1. Harmonized background map (rotated by live heading, matching simulator darkness)
    if (mapType === 'CQB' && sim && typeof sim.drawCqbOnContext === 'function') {
      sim.drawCqbOnContext(ctx, 120, 120, pxPerM, hdgRad, p, 'COLOR', true);
    } else {
      ctx.save();
      ctx.translate(120, 120);
      ctx.rotate(-hdgRad);
      const mapSpan = Math.max(240, 320 * (100 / zoom));
      ctx.drawImage(fallbackTerrainCanvas, -mapSpan / 2, -mapSpan / 2, mapSpan, mapSpan);
      ctx.restore();

      // Subtle topographic contour relief lines matching simulator
      ctx.strokeStyle = p.contour;
      ctx.lineWidth = 0.7;
      const woods = [
        { x: -72, y: 62, r: 58 }, { x: 88, y: 54, r: 66 },
        { x: -108, y: -68, r: 72 }, { x: 64, y: -112, r: 62 }
      ];
      for (const w of woods) {
        const [sx, sy] = worldTo240(w.x, w.y);
        const sr = w.r * pxPerM;
        ctx.beginPath(); ctx.arc(sx, sy, sr * 0.82, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(sx, sy, sr * 0.48, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // 2. Subtle -45..+45 FOV cone (identical to simulator)
    ctx.fillStyle = p.fov;
    ctx.beginPath();
    ctx.moveTo(120, 120);
    ctx.arc(120, 120, R, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.closePath();
    ctx.fill();

    // 3. Three concentric distance rings (exact simulator color & thickness)
    ctx.strokeStyle = p.ringOuter;
    ctx.lineWidth = 1;
    [0.33, 0.66, 0.99].forEach((f) => {
      ctx.beginPath(); ctx.arc(120, 120, R * f, 0, Math.PI * 2); ctx.stroke();
    });

    // 4. Objectives (synchronized with simulator)
    const objectives = (snap && snap.objectives) || [
      { label: 'OBJ-A', kind: 'flag', x: 52, y: 42, triggerM: 180 },
      { label: 'EXTR', kind: 'extract', x: -58, y: -28, triggerM: 180 }
    ];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const obj of objectives) {
      if (Math.hypot(obj.x, obj.y) > obj.triggerM) continue;
      let [ox, oy] = worldTo240(obj.x, obj.y);
      const dx = ox - 120, dy = oy - 120, dp = Math.hypot(dx, dy);
      if (dp > R - 10) {
        ox = 120 + (dx / dp) * (R - 10);
        oy = 120 + (dy / dp) * (R - 10);
      }
      const oCol = obj.kind === 'bomb' ? p.bomb : (obj.kind === 'extract' ? p.medic : p.tl);
      ctx.strokeStyle = oCol;
      ctx.fillStyle = oCol;
      ctx.lineWidth = 1.5;
      if (obj.kind === 'flag' || obj.kind === 'bomb') {
        ctx.beginPath();
        ctx.moveTo(ox, oy - 5.2); ctx.lineTo(ox + 5.2, oy);
        ctx.lineTo(ox, oy + 5.2); ctx.lineTo(ox - 5.2, oy);
        ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.arc(ox, oy, 1.8, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeRect(ox - 4.2, oy - 4.2, 8.4, 8.4);
        ctx.fillRect(ox - 1.4, oy - 1.4, 2.8, 2.8);
      }
      ctx.font = '700 8px "Geist Mono", monospace';
      const labelX = ox > 165 ? ox - 38 : ox + 7;
      ctx.fillText(obj.label, labelX, oy + 0.5);
    }

    // 5. Squadmates (exact simulator icons & colors)
    const squadList = (snap && snap.squadPositions) || [
      { id: 'DOC', role: 'MED', wx: -28 + Math.cos(elapsed * 0.28 + 1.4) * 5, wy: 36 + Math.sin(elapsed * 0.22 + 1.4) * 6, sameSquad: true, status: 'ALIVE' },
      { id: 'GHO', role: 'RIF', wx: 48 + Math.cos(elapsed * 0.34 + 0.4) * 6, wy: -14 + Math.sin(elapsed * 0.27 + 0.4) * 5, sameSquad: true, status: 'ALIVE' },
      { id: 'KAI', role: 'RIF', wx: -54 + Math.cos(elapsed * 0.24 + 3.1) * 5, wy: 12 + Math.sin(elapsed * 0.19 + 3.1) * 4, sameSquad: false, status: 'ALIVE' },
      { id: 'REX', role: 'RIF', wx: 20, wy: -56, sameSquad: true, status: 'ELIMINATED' }
    ];
    ctx.font = '600 8px "Geist Mono", monospace';
    for (const m of squadList) {
      const [sx, sy] = worldTo240(m.wx, m.wy);
      let col = m.sameSquad ? p.accent : p.ally;
      if (m.status === 'ELIMINATED') col = p.dead;
      else if (m.role === 'MED') col = p.medic;
      ctx.fillStyle = col;
      if (m.role === 'MED') {
        ctx.fillRect(sx - 1.3, sy - 4, 2.6, 8);
        ctx.fillRect(sx - 4, sy - 1.3, 8, 2.6);
      } else {
        ctx.beginPath(); ctx.arc(sx, sy, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(6, 10, 8, 0.90)';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.strokeText(m.id, sx + 6, sy + 2.5);
      ctx.fillStyle = m.status === 'ELIMINATED' ? p.dead : p.text;
      ctx.fillText(m.id, sx + 6, sy + 2.5);
    }

    // 6. Rotating orange North pill (exact simulator match)
    const nAng = -hdgRad - Math.PI / 2;
    const nx = 120 + Math.cos(nAng) * 106;
    const ny = 120 + Math.sin(nAng) * 106;
    ctx.fillStyle = p.north;
    ctx.beginPath(); ctx.arc(nx, ny, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0d0f12';
    ctx.font = '700 9.5px "Geist", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    // 7. Center player chevron
    ctx.fillStyle = p.text;
    ctx.beginPath();
    ctx.moveTo(120, 113); ctx.lineTo(125, 125); ctx.lineTo(120, 122); ctx.lineTo(115, 125);
    ctx.closePath();
    ctx.fill();

    // 8. Bottom player HUD capsule (exact simulator match)
    if (!snap || snap.showHud) {
      ctx.beginPath();
      ctx.moveTo(63, 198);
      ctx.arcTo(186, 198, 186, 216, 9);
      ctx.arcTo(186, 216, 54, 216, 9);
      ctx.arcTo(54, 216, 54, 198, 9);
      ctx.arcTo(54, 198, 186, 198, 9);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10, 14, 12, 0.86)';
      ctx.fill();
      ctx.strokeStyle = p.ringOuter;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = p.text;
      ctx.font = '600 8px "Geist Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#01 ${callsign} ${role}  ${zoom}m  ${battery}%`, 120, 207.5);
    }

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

  // Emissive-driven IPS panel with dark off-state black level (prevents studio light from washing out blacks)
  const matScreen = new THREE.MeshStandardMaterial({
    color: 0x050706,
    emissive: 0xffffff,
    emissiveMap: screenTexture,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.04,
    envMapIntensity: 0.22
  });

  // Live 3.5" panoramic TARS PIP screen texture (#tars-pip-screen or clean vector fallback on file://)
  const heroPipCanvas = document.getElementById('tars-pip-screen');
  let pipScreenTexture = null;
  let usingLivePipCanvas = false;
  let fallbackPipCtx = null;

  function drawFallbackPipFrame(ctx) {
    const W = 480, H = 320, topH = 28, botH = 24, splitX = 292;
    const sim = window.TARS_SIM;
    const snap = sim && typeof sim.getRenderSnapshot === 'function' ? sim.getRenderSnapshot() : null;
    const p = (snap && snap.pal) || {
      bg: '#080e0a', surface: '#111b14', accentSoft: '#152a1b',
      ringDark: '#1b2e21', ringOuter: '#294c34', accent: '#4de07d',
      ally: '#54bed8', tl: '#eab955', medic: '#5ce1ff', dead: '#b4bcba',
      text: '#f2f4f0', textDim: '#8a9890'
    };
    ctx.save();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    // Left full-rectangle radar pane from fallbackScreenCtx (cropped square filling 292x268)
    if (fallbackScreenCtx) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, topH, splitX, H - topH - botH);
      ctx.clip();
      const midH = H - topH - botH;
      const drawSize = Math.max(splitX, midH) + 32;
      ctx.drawImage(
        fallbackScreenCtx.canvas,
        splitX / 2 - drawSize / 2,
        topH + midH / 2 - drawSize / 2,
        drawSize,
        drawSize
      );
      ctx.restore();
    }

    // Right tactical squad & objectives pane
    ctx.fillStyle = p.surface;
    ctx.fillRect(splitX, topH, W - splitX, H - topH - botH);
    ctx.strokeStyle = p.ringOuter;
    ctx.beginPath();
    ctx.moveTo(splitX + 0.5, topH);
    ctx.lineTo(splitX + 0.5, H - botH);
    ctx.stroke();

    const rx = splitX + 10, rw = W - splitX - 20;
    ctx.fillStyle = p.accentSoft;
    ctx.fillRect(rx, topH + 10, rw, 22);
    ctx.fillStyle = p.accent;
    ctx.font = '700 10.5px "Geist Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EN LINEA · OK', rx + rw / 2, topH + 21);

    const rows = [
      ['DOC', 'MED', '24m', p.medic],
      ['GHO', 'SQ1', '38m', p.accent],
      ['KAI', 'SQ2', '56m', p.ally],
      ['REX', 'BAJA', '71m', p.dead]
    ];
    let ry = topH + 46;
    ctx.textAlign = 'left';
    for (const [id, tag, d, col] of rows) {
      ctx.fillStyle = p.bg;
      ctx.fillRect(rx, ry, rw, 22);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(rx + 9, ry + 11, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.text;
      ctx.font = '600 11px "Geist Mono", monospace';
      ctx.fillText(id, rx + 18, ry + 11);
      ctx.fillStyle = p.textDim;
      ctx.font = '500 9.5px "Geist Mono", monospace';
      ctx.fillText(tag, rx + 50, ry + 11);
      ctx.fillStyle = col;
      ctx.textAlign = 'right';
      ctx.fillText(d, rx + rw - 6, ry + 11);
      ctx.textAlign = 'left';
      ry += 26;
    }

    ry += 10;
    const objs = [['OBJ-A', '52m', p.tl], ['EXTR', '74m', p.medic]];
    for (const [lbl, d, col] of objs) {
      ctx.fillStyle = p.bg;
      ctx.fillRect(rx, ry, rw, 22);
      ctx.fillStyle = col;
      ctx.fillRect(rx + 6, ry + 7, 7, 7);
      ctx.fillStyle = p.text;
      ctx.font = '600 10.5px "Geist Mono", monospace';
      ctx.fillText(lbl, rx + 18, ry + 11);
      ctx.fillStyle = col;
      ctx.textAlign = 'right';
      ctx.fillText(d, rx + rw - 6, ry + 11);
      ctx.textAlign = 'left';
      ry += 26;
    }

    // Top & bottom bars
    ctx.fillStyle = p.surface;
    ctx.fillRect(0, 0, W, topH);
    ctx.fillRect(0, H - botH, W, botH);
    ctx.fillStyle = p.accent;
    ctx.font = '700 11px "Geist Mono", monospace';
    ctx.fillText('TARS PIP · #01 VIP (TL)', 10, topH / 2);
    ctx.fillStyle = p.text;
    ctx.textAlign = 'right';
    ctx.fillText('HDG 034° · 100m · 88%', W - 10, topH / 2);
    ctx.fillStyle = p.textDim;
    ctx.textAlign = 'center';
    ctx.font = '600 10px "Geist Mono", monospace';
    ctx.fillText('▲ ZOOM-   |   OK: MENU   |   ▼ ZOOM+', W / 2, H - botH / 2);
    ctx.restore();
  }

  function createFallbackPipTexture() {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 320;
    fallbackPipCtx = c.getContext('2d');
    drawFallbackPipFrame(fallbackPipCtx);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  if (!isFileProtocol && heroPipCanvas && heroPipCanvas.width > 0) {
    try {
      heroPipCanvas.getContext('2d').getImageData(0, 0, 1, 1);
      pipScreenTexture = new THREE.CanvasTexture(heroPipCanvas);
      pipScreenTexture.colorSpace = THREE.SRGBColorSpace;
      pipScreenTexture.anisotropy = maxAniso;
      usingLivePipCanvas = true;
    } catch {
      pipScreenTexture = createFallbackPipTexture();
    }
  } else {
    pipScreenTexture = createFallbackPipTexture();
  }

  const matPipScreen = new THREE.MeshStandardMaterial({
    color: 0x050706,
    emissive: 0xffffff,
    emissiveMap: pipScreenTexture,
    emissiveIntensity: 0.88,
    roughness: 0.22,
    metalness: 0.04,
    envMapIntensity: 0.22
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
    roughness: 0.9,
    roughnessMap: polymerRoughUnit,
    metalness: 0.04,
    clearcoat: 0.02,
    clearcoatRoughness: 0.85,
    envMapIntensity: 0.48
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
  const bezelT = 2.4;
  const pcThick = 2.0;
  const lexLipT = 1.0;
  const lexFrameT = pcThick + lexLipT; // 3.0 mm
  const hoodL = 16.0;
  const hoodWingT = 2.4;
  const bezelCheek = 5.0;
  const gcGlassCz = 22.0;
  const gcScreenDia = 33.0;
  const encY = 42.0;
  const encZ = 24.5;
  const antX = 36.5;
  const antY = 22.5;
  const helX = 17.7;
  const helY = 31.0;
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

  // Helper: flush countersunk black-oxide DIN 7991 screw (M3 for front_bezel, M2.5 for lexan_frame)
  function addCountersunkScrew(x, y, z, headR = 2.7, hexR = 1.15, axis = 'y', dir = -1, parent = cadGroup) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(headR, headR * 0.7, 0.55, 20),
      matBlackOxideSteel
    );
    head.castShadow = true;
    head.receiveShadow = true;
    g.add(head);

    const hex = new THREE.Mesh(
      new THREE.CylinderGeometry(hexR, hexR, 0.25, 6),
      matDarkInner
    );
    hex.position.y = 0.22;
    g.add(hex);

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

      // Front bezel matching ear (Y = -bezelT .. -0.1)
      const bzGeo = new THREE.ExtrudeGeometry(fShape, {
        depth: Math.max(0.4, bezelT - 0.5),
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      bzGeo.rotateX(Math.PI / 2);
      const bzMesh = addShadowMesh(bzGeo, matPolymerBezel);
      bzMesh.position.set(0, -0.25, 0);

      // Flush countersunk M3 DIN 7991 front bezel screw
      addCountersunkScrew(px, -bezelT - 0.06, pz, 2.8, 1.2, 'y', -1);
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

  // --- B. COMPACT SINGLE-WALL FRONT BEZEL (2.4 mm) + H-PATTERN LEXAN FRAME ---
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

    // Circular screen aperture hole (Ø 33.0 mm centered at CX, gcGlassCz = 22.0)
    const hole = new THREE.Path();
    hole.absarc(CX, gcGlassCz, gcScreenDia / 2, 0, Math.PI * 2, true);
    bzShape.holes.push(hole);

    const bzGeo = new THREE.ExtrudeGeometry(bzShape, {
      depth: Math.max(0.5, bezelT - 0.5),
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 2,
      curveSegments: 56
    });
    bzGeo.rotateX(Math.PI / 2);
    const bzMesh = addShadowMesh(bzGeo, matPolymerBezel);
    bzMesh.position.set(0, -0.25, 0);

    // Dark recessed optical barrel behind aperture
    const barrelGeo = new THREE.CylinderGeometry(
      gcScreenDia / 2 + 0.1,
      gcScreenDia / 2 + 0.1,
      4.4,
      48,
      1,
      true
    );
    const barrelMesh = new THREE.Mesh(barrelGeo, matDarkInner);
    barrelMesh.material = matDarkInner.clone();
    barrelMesh.material.side = THREE.BackSide;
    barrelMesh.position.set(CX, -2.1, gcGlassCz);
    cadGroup.add(barrelMesh);

    // Circular IPS Screen displaying live TARS radar image (facing -Y, brought forward with bezel_t = 2.4)
    const screenGeo = new THREE.CircleGeometry(gcScreenDia / 2 + 0.35, 64);
    screenGeo.rotateX(Math.PI / 2);
    const screenMesh = new THREE.Mesh(screenGeo, matScreen);
    screenMesh.position.set(CX, -0.35, gcGlassCz);
    cadGroup.add(screenMesh);

    // Subtle dark metallic inner optical gasket ring framing the screen
    const gasketGeo = new THREE.TorusGeometry(gcScreenDia / 2 + 0.05, 0.3, 12, 64);
    gasketGeo.rotateX(Math.PI / 2);
    const gasketMesh = new THREE.Mesh(gasketGeo, matBlackOxideSteel);
    gasketMesh.position.set(CX, -2.55, gcGlassCz);
    cadGroup.add(gasketMesh);

    // 2 mm Ballistic Lexan polycarbonate shield seated inside lexan_frame
    const lexanFaceGeo = new THREE.CircleGeometry(gcScreenDia / 2 + 0.25, 64);
    lexanFaceGeo.rotateX(Math.PI / 2);
    const lexanFace = new THREE.Mesh(lexanFaceGeo, matLexan);
    lexanFace.position.set(CX, -bezelT - pcThick - 0.05, gcGlassCz);
    cadGroup.add(lexanFace);

    // --- B2. H-PATTERN LEXAN FRAME (lexan_frame: flat top/bottom octagon 39x39 + 4 lateral lugs 2h/4h/8h/10h + 4x M2.5) ---
    const lfShape = new THREE.Shape();
    lfShape.moveTo(CX - 17.5, gcGlassCz + 19.5);
    lfShape.lineTo(CX + 17.5, gcGlassCz + 19.5); // Flat top edge (12h clear of pins)
    lfShape.lineTo(CX + 19.5, gcGlassCz + 17.5);
    lfShape.lineTo(CX + 19.5, gcGlassCz + 13.44);
    lfShape.lineTo(CX + 23.0, gcGlassCz + 11.8); // Upper-right lateral lug (2h)
    lfShape.lineTo(CX + 23.0, gcGlassCz + 6.2);
    lfShape.lineTo(CX + 19.5, gcGlassCz + 4.56);
    lfShape.lineTo(CX + 19.5, gcGlassCz - 4.56); // Right central waist recess (3h)
    lfShape.lineTo(CX + 23.0, gcGlassCz - 6.2);  // Lower-right lateral lug (4h)
    lfShape.lineTo(CX + 23.0, gcGlassCz - 11.8);
    lfShape.lineTo(CX + 19.5, gcGlassCz - 13.44);
    lfShape.lineTo(CX + 19.5, gcGlassCz - 17.5);
    lfShape.lineTo(CX + 17.5, gcGlassCz - 19.5);
    lfShape.lineTo(CX - 17.5, gcGlassCz - 19.5); // Flat bottom edge (6h clear of flex)
    lfShape.lineTo(CX - 19.5, gcGlassCz - 17.5);
    lfShape.lineTo(CX - 19.5, gcGlassCz - 13.44);
    lfShape.lineTo(CX - 23.0, gcGlassCz - 11.8); // Lower-left lateral lug (8h)
    lfShape.lineTo(CX - 23.0, gcGlassCz - 6.2);
    lfShape.lineTo(CX - 19.5, gcGlassCz - 4.56);
    lfShape.lineTo(CX - 19.5, gcGlassCz + 4.56); // Left central waist recess (9h)
    lfShape.lineTo(CX - 23.0, gcGlassCz + 6.2);  // Upper-left lateral lug (10h)
    lfShape.lineTo(CX - 23.0, gcGlassCz + 11.8);
    lfShape.lineTo(CX - 19.5, gcGlassCz + 13.44);
    lfShape.lineTo(CX - 19.5, gcGlassCz + 17.5);
    lfShape.closePath();

    const lfHole = new THREE.Path();
    lfHole.absarc(CX, gcGlassCz, gcScreenDia / 2 + 0.95, 0, Math.PI * 2, true);
    lfShape.holes.push(lfHole);

    const lfGeo = new THREE.ExtrudeGeometry(lfShape, {
      depth: lexFrameT - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 2,
      curveSegments: 56
    });
    lfGeo.rotateX(Math.PI / 2);
    const lfMesh = addShadowMesh(lfGeo, matPolymerLexanFrame);
    lfMesh.position.set(0, -bezelT - 0.35, 0);

    // 45° conical front inner aperture bevel ring (Ø 35.0 mm -> Ø 33.0 mm) via closed LatheGeometry
    const bevelPts = [
      new THREE.Vector2(gcScreenDia / 2, -bezelT - pcThick),
      new THREE.Vector2(gcScreenDia / 2 + 1.0, -bezelT - lexFrameT),
      new THREE.Vector2(gcScreenDia / 2 + 1.2, -bezelT - lexFrameT),
      new THREE.Vector2(gcScreenDia / 2 + 0.2, -bezelT - pcThick),
      new THREE.Vector2(gcScreenDia / 2, -bezelT - pcThick)
    ];
    const bevelLathe = new THREE.LatheGeometry(bevelPts, 56);
    const bevelRingMesh = addShadowMesh(bevelLathe, matPolymerLexanFrame);
    bevelRingMesh.position.set(CX, 0, gcGlassCz);

    // 4 lateral M2.5 countersunk screws in H-pattern (2h/4h/8h/10h at dx = ±20.0, dz = ±9.0 mm)
    const hPts = [
      [-20.0,  9.0],
      [-20.0, -9.0],
      [ 20.0,  9.0],
      [ 20.0, -9.0]
    ];
    for (const [dx, dz] of hPts) {
      addCountersunkScrew(CX + dx, -bezelT - lexFrameT - 0.04, gcGlassCz + dz, 2.25, 0.95, 'y', -1);
    }
  }

  // --- C. TOP LID WITH TACTICAL CHAMFERED SOLAR VISOR, BAFFLES & ENGRAVED LINES ---
  {
    const wingInL = -bezelCheek - 0.25; // -5.25
    const wingOutL = wingInL - hoodWingT; // -7.65
    const wingInR = innerW + bezelCheek + 0.25; // 48.25
    const wingOutR = wingInR + hoodWingT; // 50.65
    const visorYTip = -bezelT - hoodL; // -18.4
    const visorYWng = visorYTip + 3.0; // -15.4

    // Main lid + chamfered trapezoidal visor roof + 45° transition + 4 corner ears
    const lidShape = new THREE.Shape();
    lidShape.moveTo(wingOutL + 3.2, visorYTip);
    lidShape.lineTo(wingOutR - 3.2, visorYTip);
    lidShape.lineTo(wingOutR, visorYWng);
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
    lidShape.lineTo(wingOutL, visorYWng);
    lidShape.closePath();

    // Cut clean rectangular OLED window in top lid (13.0 x 22.0 mm, shifted +2.0 mm toward antenna side)
    const oledX0 = helX + 8.0;
    const oledY0 = helY + 20.5 - 11.0; // 40.5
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

    // Top OLED recessed display + clear Lexan top shield + 4 recessed M2 nylon counterbore screws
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
        const hx = helX + 12.5 + sx;
        const hy = helY + 20.5 + sy;
        // Recessed Ø 4.4 mm counterbore well
        const well = new THREE.Mesh(
          new THREE.CylinderGeometry(2.15, 2.15, 0.35, 18),
          matDarkInner
        );
        well.rotation.x = Math.PI / 2;
        well.position.set(hx, hy, innerH + lidT - 0.12);
        cadGroup.add(well);

        // Flush M2 nylon pan head inside counterbore
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(1.65, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          matNylonScrew
        );
        cap.rotation.x = Math.PI / 2;
        cap.scale.set(1, 0.48, 1);
        cap.position.set(hx, hy, innerH + lidT - 0.25);
        cap.castShadow = true;
        cadGroup.add(cap);
      }
    }

    // 4 Top Lid flush countersunk M3 DIN 7991 screws
    for (const px of lidBossX) {
      for (const py of [14.0, 83.0]) {
        addCountersunkScrew(px, py, innerH + lidT + 0.05, 2.8, 1.2, 'z', 1);
      }
    }

    // Sloped side wings of the solar visor hood (2.4 mm thick, starting at visorYWng = -15.4)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(visorYWng, innerH + lidT - 0.3);
    wingShape.lineTo(0.0, innerH + lidT - 0.3);
    wingShape.lineTo(0.0, 14.0);
    wingShape.lineTo(-bezelT - 2.0, 14.0);
    wingShape.lineTo(-bezelT - 2.0, 16.0);
    wingShape.lineTo(visorYWng, innerH);
    wingShape.closePath();

    for (const wx of [wingOutL, wingInR]) {
      const wGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: hoodWingT - 0.5,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 2
      });
      wGeo.rotateX(Math.PI / 2);
      wGeo.rotateZ(Math.PI / 2);
      const wMesh = addShadowMesh(wGeo, matPolymerBody);
      wMesh.position.set(wx + 0.25, 0, 0);
    }

    // 4 interior optical anti-glare baffles under the visor roof
    for (const by of [visorYTip + 4.3, visorYTip + 6.7, visorYTip + 9.1, visorYTip + 11.5]) {
      const bafShape = new THREE.Shape();
      bafShape.moveTo(by - 0.85, innerH + 0.1);
      bafShape.lineTo(by + 0.85, innerH + 0.1);
      bafShape.lineTo(by + 0.3, innerH - 1.15);
      bafShape.lineTo(by - 0.3, innerH - 1.15);
      bafShape.closePath();
      const bafGeo = new THREE.ExtrudeGeometry(bafShape, {
        depth: wingInR - wingInL,
        bevelEnabled: false
      });
      bafGeo.rotateX(Math.PI / 2);
      bafGeo.rotateZ(Math.PI / 2);
      const bafMesh = addShadowMesh(bafGeo, matPolymerBody);
      bafMesh.position.set(wingInL, 0, 0);
    }

    // 2 interior 45° roof-to-wing corner gussets inside the visor
    for (const side of [-1, 1]) {
      const xW = side < 0 ? wingInL : wingInR;
      const gShape = new THREE.Shape();
      if (side < 0) {
        gShape.moveTo(xW, innerH + 0.1);
        gShape.lineTo(xW + 2.2, innerH + 0.1);
        gShape.lineTo(xW, innerH - 2.2);
      } else {
        gShape.moveTo(xW, innerH + 0.1);
        gShape.lineTo(xW, innerH - 2.2);
        gShape.lineTo(xW - 2.2, innerH + 0.1);
      }
      gShape.closePath();
      const gGeo = new THREE.ExtrudeGeometry(gShape, {
        depth: Math.abs(visorYWng) - 6.6,
        bevelEnabled: false
      });
      gGeo.rotateX(Math.PI / 2);
      const gMesh = addShadowMesh(gGeo, matPolymerBody);
      gMesh.position.set(0, -6.0, 0);
    }

    // Recessed CNC-style tactical side panels on outer faces of both visor wings
    const wingPanelShape = new THREE.Shape();
    wingPanelShape.moveTo(-11.4, 42.9);
    wingPanelShape.lineTo(-2.4, 42.9);
    wingPanelShape.lineTo(-2.2, 21.5);
    wingPanelShape.lineTo(-4.2, 21.5);
    wingPanelShape.closePath();
    for (const side of [-1, 1]) {
      const pGeo = new THREE.ExtrudeGeometry(wingPanelShape, {
        depth: 0.2,
        bevelEnabled: false
      });
      pGeo.rotateX(Math.PI / 2);
      pGeo.rotateZ(Math.PI / 2);
      const pMesh = new THREE.Mesh(pGeo, matPolymerGroove);
      pMesh.position.set(side < 0 ? wingOutL - 0.05 : wingOutR - 0.15, 0, 0);
      cadGroup.add(pMesh);
    }

    // Engraved tactical top decoration lines (visor + top lid flanks + rear alignment marks)
    const addTopGroove = (gx, y0, len) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.35, len, 0.22), matPolymerGroove);
      m.position.set(gx, y0 + len / 2, innerH + lidT - 0.05);
      cadGroup.add(m);
    };
    // Visor front 3 reference grooves
    addTopGroove(4.0, visorYTip + 4.4, (-visorYTip - 4.4) + 13.5);
    addTopGroove(innerW - 4.0, visorYTip + 4.4, (-visorYTip - 4.4) + 13.5);
    addTopGroove(CX, visorYTip + 1.4, 5.2);
    // Long flank grooves along solid lid perimeter (between front & rear M3 ears)
    addTopGroove(0.0, 19.0, 59.0);
    addTopGroove(innerW, 19.0, 59.0);
    // Rear alignment grooves matching visor lines
    addTopGroove(4.0, 71.0, 11.5);
    addTopGroove(innerW - 4.0, 71.0, 11.5);
    addTopGroove(CX, 75.5, 7.0);
  }

  // --- D. COMPACT KNURLED ROTARY ENCODER KNOB (11.2 mm LOW-PROFILE + DEBOSSED MARKINGS) ---
  const knobGroup = new THREE.Group();
  knobGroup.position.set(-wall - 1.2, encY, encZ);
  cadGroup.add(knobGroup);
  {
    const kh = 11.2;
    // Recessed M7 hex nut hidden behind deep knob skirt
    const m7Nut = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 2.2, 6),
      matBlackOxideSteel
    );
    m7Nut.rotation.z = Math.PI / 2;
    m7Nut.position.set(0.1, 0, 0);
    knobGroup.add(m7Nut);

    // Main cylinder of compact knob extending along -X (Ø 18.0 mm)
    const mainCyl = addShadowMesh(
      new THREE.CylinderGeometry(9.0, 9.0, kh - 1.0, 36),
      matPolymerKnob,
      knobGroup
    );
    mainCyl.rotation.z = Math.PI / 2;
    mainCyl.position.set(-(kh - 1.0) / 2, 0, 0);

    // 45° beveled outer front cap (Ø 18.0 -> Ø 16.0 mm)
    const capBev = addShadowMesh(
      new THREE.CylinderGeometry(8.0, 9.0, 1.0, 36),
      matPolymerKnob,
      knobGroup
    );
    capBev.rotation.z = Math.PI / 2;
    capBev.position.set(-kh + 0.5, 0, 0);

    // Debossed circular tactical ring groove (Ø 10.2 .. 12.2 mm) on front face
    const ringGrooveGeo = new THREE.RingGeometry(5.1, 6.1, 48);
    ringGrooveGeo.rotateY(-Math.PI / 2);
    const ringGroove = new THREE.Mesh(ringGrooveGeo, matDarkInner);
    ringGroove.position.set(-kh - 0.03, 0, 0);
    knobGroup.add(ringGroove);

    // Debossed deep radial index slot (2.0 mm wide, r = 0.8..6.6 mm at 12h) with subtle recessed accent fill
    // Note: rotateY(-PI/2) maps local +X -> OpenSCAD +Z (12h), local +Z normal -> OpenSCAD -X (front of knob)
    const makeCapsuleShape = (r, x0, x1) => {
      const s = new THREE.Shape();
      s.absarc(x0, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
      s.absarc(x1, 0, r, -Math.PI / 2, Math.PI / 2, false);
      s.closePath();
      return s;
    };
    const slotOuterGeo = new THREE.ShapeGeometry(makeCapsuleShape(1.0, 1.8, 5.6), 16);
    slotOuterGeo.rotateY(-Math.PI / 2);
    const slotOuter = new THREE.Mesh(slotOuterGeo, matDarkInner);
    slotOuter.position.set(-kh - 0.04, 0, 0);
    knobGroup.add(slotOuter);

    const slotFillGeo = new THREE.ShapeGeometry(makeCapsuleShape(0.68, 1.8, 5.6), 16);
    slotFillGeo.rotateY(-Math.PI / 2);
    const slotFill = new THREE.Mesh(slotFillGeo, matAccent);
    slotFill.position.set(-kh - 0.055, 0, 0);
    knobGroup.add(slotFill);

    // 16 tactical knurl flutes with 45° conical ramp blending cleanly below the front bevel
    const fluteGeo = new THREE.CylinderGeometry(0.95, 0.95, kh - 1.9, 10);
    fluteGeo.rotateZ(Math.PI / 2);
    const fluteTipGeo = new THREE.CylinderGeometry(0.12, 0.95, 0.9, 10);
    fluteTipGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const fy = Math.cos(a) * 8.6;
      const fz = Math.sin(a) * 8.6;
      const flute = addShadowMesh(fluteGeo, matPolymerKnob, knobGroup);
      flute.position.set(-(kh - 1.9) / 2, fy, fz);
      const tip = addShadowMesh(fluteTipGeo, matPolymerKnob, knobGroup);
      tip.position.set(-(kh - 1.9) - 0.45, fy, fz);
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

    // Side retention clips flush-anchored to rear cap back face (Z = 9.0 .. 29.5)
    for (const side of [-1, 1]) {
      const xClip = side < 0 ? -wall - 2.6 : innerW + wall + 0.2;
      addBoxMM(xClip, yRear - 8.5, 9.0, 2.4, 8.5 + capThick, 20.5, matPolymerBezel, 0.3);
      // Solid root bridge into waist frame
      const xBridge = side < 0 ? -wall - 1.0 : innerW + wall - 1.4;
      addBoxMM(xBridge, yRear, 9.0, 2.4, capThick, 20.5, matPolymerBezel, 0.15);
    }
    // Top thumb-lip tab over top_lid
    addBoxMM(CX - 10.0, yRear - 5.0, innerH + lidT + 0.2, 20.0, 5.0 + capThick, 2.0, matPolymerBezel, 0.3);
  }

  // --- H. NEW 2-PIECE HIGH-CLEARANCE 45° PICATINNY MOUNT (mount_down_45 + jaw, 2x M3) ---
  const mountGroup = new THREE.Group();
  cadGroup.add(mountGroup);
  {
    const shoeY0 = 17.0;
    const shoeL = 67.5;
    const armL = 36.0;
    const armY0 = shoeY0 + shoeL - armL; // 48.5
    const railCx = 90.0;
    const railZBot = 8.0;
    const zBolt = railZBot + 4.7; // 12.7

    // 1. Sliding dovetail shoe under chassis
    addBoxMM(CX - 13.0, shoeY0, -floorT - 4.5, 26.0, shoeL, 4.5, matPolymerMount, 0.35, mountGroup);
    addM3Screw(CX, 20.0, -floorT - 4.6, 'z', -1, mountGroup);

    // 2. Lower flat horizontal plate (strictly below -floorT - 0.2)
    addBoxMM(CX + 12.0, armY0, -floorT - 4.5, 56.5 - (CX + 12.0), armL, 4.3, matPolymerMount, 0.3, mountGroup);

    // 3. Stepped angled riser clearing right chassis ear (X=48.8) & wide quad-rail handguard
    const riserShape = new THREE.Shape();
    riserShape.moveTo(51.0, -floorT - 4.5);
    riserShape.lineTo(56.5, -floorT - 4.5);
    riserShape.lineTo(61.0, railZBot + 8.2);
    riserShape.lineTo(61.0, railZBot + 13.2);
    riserShape.lineTo(55.5, railZBot + 13.2);
    riserShape.lineTo(51.0, -floorT - 0.2);
    riserShape.closePath();

    const riserGeo = new THREE.ExtrudeGeometry(riserShape, {
      depth: armL - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 2
    });
    riserGeo.rotateX(Math.PI / 2);
    const riserMesh = addShadowMesh(riserGeo, matPolymerMount, mountGroup);
    riserMesh.position.set(0, armY0 + armL - 0.35, 0);

    // 4. Upper horizontal bridge over handguard (Z = 16.2 .. 21.2)
    addBoxMM(55.5, armY0, railZBot + 8.2, (railCx - 14.5) - 55.5, armL, 5.0, matPolymerMount, 0.3, mountGroup);

    // 5. Fixed MIL-STD-1913 Picatinny clamp body (left jaw + top roof + anti-tilt guide)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(railCx - 15.0, railZBot + 0.2);
    bodyShape.lineTo(railCx - 8.1, railZBot + 0.2);
    bodyShape.lineTo(railCx - 10.9, railZBot + 2.8);
    bodyShape.lineTo(railCx - 10.9, railZBot + 3.2);
    bodyShape.lineTo(railCx - 8.1, railZBot + 6.2);
    bodyShape.lineTo(railCx + 7.5, railZBot + 6.2);
    bodyShape.lineTo(railCx + 7.5, railZBot + 8.2);
    bodyShape.lineTo(railCx + 14.5, railZBot + 8.2);
    bodyShape.lineTo(railCx + 14.5, railZBot + 13.2);
    bodyShape.lineTo(railCx - 15.0, railZBot + 13.2);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: armL - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 2
    });
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMesh = addShadowMesh(bodyGeo, matPolymerMount, mountGroup);
    bodyMesh.position.set(0, armY0 + armL - 0.35, 0);

    // 6. Removable right Picatinny clamp jaw (visible 0.4 mm split seam at Z = railZBot + 7.8..8.2)
    const jawShape = new THREE.Shape();
    jawShape.moveTo(railCx + 8.1, railZBot + 0.2);
    jawShape.lineTo(railCx + 15.0, railZBot + 0.2);
    jawShape.lineTo(railCx + 15.0, railZBot + 7.8);
    jawShape.lineTo(railCx + 8.1, railZBot + 7.8);
    jawShape.lineTo(railCx + 8.1, railZBot + 6.2);
    jawShape.lineTo(railCx + 10.9, railZBot + 3.2);
    jawShape.lineTo(railCx + 10.9, railZBot + 2.8);
    jawShape.closePath();

    const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
      depth: armL - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.3,
      bevelSize: 0.3,
      bevelSegments: 2
    });
    jawGeo.rotateX(Math.PI / 2);
    const jawMesh = addShadowMesh(jawGeo, matPolymerMount, mountGroup);
    jawMesh.position.set(0, armY0 + armL - 0.35, 0);

    // 7. Dual M3 x 25/30 mm Picatinny recoil-slot through-bolts (20.0 mm spacing) + captive hex nuts
    const yc = armY0 + armL / 2;
    for (const dy of [-10.0, 10.0]) {
      const boltShaft = addShadowMesh(
        new THREE.CylinderGeometry(1.45, 1.45, 29.0, 14),
        matBlackOxideSteel,
        mountGroup
      );
      boltShaft.rotation.z = Math.PI / 2;
      boltShaft.position.set(railCx, yc + dy, zBolt);

      // Right jaw socket-head M3 cap screw
      addM3Screw(railCx + 13.8, yc + dy, zBolt, 'x', 1, mountGroup);

      // Left clamp captive M3 hex nut
      const hexNut = addShadowMesh(
        new THREE.CylinderGeometry(3.15, 3.15, 2.4, 6),
        matBlackOxideSteel,
        mountGroup
      );
      hexNut.rotation.z = Math.PI / 2;
      hexNut.position.set(railCx - 14.3, yc + dy, zBolt);
    }
  }

  // -------------------------------------------------------------------------
  // 5B. Build 1:1 Closed-Exterior AirsoftHQ TARS PIP (Octagonal Armored 4-M3 from tars_wrist.scad)
  //     OpenSCAD mm space: X = -2.6..114.6 (elbow -X, wrist +X), Y = -2.6..79.1, Z = -2.2..34.0
  //     Pure chamfered octagonal silhouette (ZERO sticking-out corner ears); 4 M3 corner screws clamp
  //     the proud matte-black armored overframe + front_bezel + Lexan onto the Tan chassis.
  // -------------------------------------------------------------------------
  const pipScaleGroup = new THREE.Group();
  pipScaleGroup.rotation.x = -0.54; // ~-31 deg ergonomic forearm angle facing camera
  pipScaleGroup.scale.setScalar(0.0098);
  pipScaleGroup.visible = false;
  visorPivot.add(pipScaleGroup);

  const pipGroup = new THREE.Group();
  const P_IX = 112.0, P_IY = 76.5, P_W = 2.6, P_BASE = 2.2;
  const P_IZ = 25.4, P_BZ = 3.6; // 3000mAh stack + 2mm Lexan front_bezel
  const P_OVZ = P_IZ + P_BZ;     // 29.0 mm overframe seat
  const P_RIM_H = 4.2;
  pipGroup.position.set(-P_IX / 2 + 6.0, -P_IY / 2, -(P_IZ / 2));
  pipScaleGroup.add(pipGroup);

  const pipStrapsGroup = new THREE.Group();
  pipGroup.add(pipStrapsGroup);

  {
    const makeChamferedRectShape = (x0, y0, x1, y1, ch) => {
      const s = new THREE.Shape();
      s.moveTo(x0 + ch, y0);
      s.lineTo(x1 - ch, y0);
      s.lineTo(x1, y0 + ch);
      s.lineTo(x1, y1 - ch);
      s.lineTo(x1 - ch, y1);
      s.lineTo(x0 + ch, y1);
      s.lineTo(x0, y1 - ch);
      s.lineTo(x0, y0 + ch);
      s.closePath();
      return s;
    };

    const addPipExtrude = (shape, z0, h, mat, bevel = 0.55, parent = pipGroup) => {
      const b = Math.min(bevel, h * 0.35);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.2, h - b * 2),
        bevelEnabled: b > 0,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 2
      });
      const mesh = addShadowMesh(geo, mat, parent);
      mesh.position.z = z0 + b;
      return mesh;
    };

    const scrCx = 54.0, scrCy = 41.55, actX = 73.44, actY = 48.96;
    const winX0 = scrCx - actX / 2, winX1 = scrCx + actX / 2;
    const winY0 = scrCy - actY / 2, winY1 = scrCy + actY / 2;
    const btnXs = [P_IX / 2 - 22.0, P_IX / 2, P_IX / 2 + 22.0];
    const btnY = 7.2;

    // 1. Main octagonal Tan chassis body (Z = -2.2 .. 25.4, bold 7.0 mm 45° corner chamfers, NO corner ears)
    const bodyShape = makeChamferedRectShape(-P_W, -P_W, P_IX + P_W, P_IY + P_W, 7.0);
    addPipExtrude(bodyShape, -P_BASE, P_IZ + P_BASE - 0.15, matPolymerBody, 0.8);

    // Side armor bumpers + 4 deep horizontal Tan grip grooves visible from BOTH front shoulders and flanks!
    const lxWaist = Math.max(-P_W + 1.4 + 7.5, winX0 - 7.8);
    const rxWaist = Math.min(P_IX + P_W - 1.4 - 7.5, winX1 + 7.8);
    addBoxMM(-P_W - 1.0, 12.0, 4.0, 1.3, P_IY - 24.0, P_IZ - 6.0, matPolymerBody, 0.35, pipGroup);
    addBoxMM(P_IX + P_W - 0.3, 12.0, 4.0, 1.3, P_IY - 24.0, P_IZ - 6.0, matPolymerBody, 0.35, pipGroup);

    // Subtle dark rain-lip assembly seam between chassis and front bezel
    const seamShape = makeChamferedRectShape(-P_W + 0.1, -P_W + 0.1, P_IX + P_W - 0.1, P_IY + P_W - 0.1, 7.0);
    addPipExtrude(seamShape, P_IZ - 0.2, 0.45, matDarkInner, 0);

    // 2. Tan front_bezel base (Z = 25.4 .. 29.0) WITH generous screen cutout so zero Tan peeks inside screen!
    const bezelShape = makeChamferedRectShape(-P_W, -P_W, P_IX + P_W, P_IY + P_W, 7.0);
    const bezelWinHole = new THREE.Path();
    bezelWinHole.moveTo(winX0 - 1.5, winY0 - 1.5);
    bezelWinHole.lineTo(winX1 + 1.5, winY0 - 1.5);
    bezelWinHole.lineTo(winX1 + 1.5, winY1 + 1.5);
    bezelWinHole.lineTo(winX0 - 1.5, winY1 + 1.5);
    bezelWinHole.closePath();
    bezelShape.holes.push(bezelWinHole);
    addPipExtrude(bezelShape, P_IZ + 0.1, P_BZ - 0.1, matPolymerBezel, 0.55);

    // 4 deep dark grip grooves carved across the exposed front Tan shoulders (creating 5 proud Tan armor ribs)
    for (const gy of [scrCy - 13.5, scrCy - 4.5, scrCy + 4.5, scrCy + 13.5]) {
      const lSpan = (lxWaist - 1.2) - (-P_W - 1.0);
      const rStart = rxWaist + 1.2;
      const rSpan = (P_IX + P_W + 1.0) - rStart;
      addBoxMM(-P_W - 1.05, gy - 1.5, P_IZ + P_BZ - 1.6, lSpan, 3.0, 1.7, matPolymerGroove, 0.15, pipGroup);
      addBoxMM(rStart, gy - 1.5, P_IZ + P_BZ - 1.6, rSpan, 3.0, 1.7, matPolymerGroove, 0.15, pipGroup);
      // Matching side flank continuation
      addBoxMM(-P_W - 1.15, gy - 1.5, P_IZ - 9.0, 1.2, 3.0, 11.2, matPolymerGroove, 0.1, pipGroup);
      addBoxMM(P_IX + P_W - 0.05, gy - 1.5, P_IZ - 9.0, 1.2, 3.0, 11.2, matPolymerGroove, 0.1, pipGroup);
    }

    // Dark recessed optical well behind the 3.5" screen aperture
    addBoxMM(winX0 - 2.0, winY0 - 2.0, P_IZ - 0.5, actX + 4.0, actY + 4.0, 2.0, matDarkInner, 0, pipGroup);

    // 3. Aggressive Sculpted Matte-Black Exoskeleton Overframe (matching the Photo-1 concept 1:1!)
    //    - 4 chunky chamfered M3 corner pods
    //    - Deep left/right waist cutouts (~10 mm) revealing the 5 Tan grip ribs
    //    - Deep top cutout between top M3 pods
    //    - Crenellated bottom comb (4 vertical armor teeth opening cleanly below the 3 buttons onto the Tan bumper!)
    const ox0 = -P_W + 1.4, ox1 = P_IX + P_W - 1.4;
    const oy0 = -P_W + 1.4, oy1 = P_IY + P_W - 1.4;
    const chO = 5.0;
    const tyWaist = Math.min(oy1 - 4.2, winY1 + 5.8);
    const byWaist = oy0 + 3.2;
    const btnTopY = btnY + 4.8;

    const overShape = new THREE.Shape();
    // Bottom edge (-Y): pod inf-izq -> crenellated 4-tooth comb open under the 3 buttons -> pod inf-der
    overShape.moveTo(ox0 + chO, oy0);
    overShape.lineTo(15.5, oy0);
    overShape.lineTo(19.0, byWaist);
    // Open bay for Left button (btnXs[0])
    overShape.lineTo(btnXs[0] - 7.5, byWaist);
    overShape.lineTo(btnXs[0] - 7.5, btnTopY);
    overShape.lineTo(btnXs[0] + 7.5, btnTopY);
    overShape.lineTo(btnXs[0] + 7.5, byWaist);
    // Divider tooth 1-2 -> Open bay for Center OK button (btnXs[1])
    overShape.lineTo(btnXs[1] - 7.5, byWaist);
    overShape.lineTo(btnXs[1] - 7.5, btnTopY);
    overShape.lineTo(btnXs[1] + 7.5, btnTopY);
    overShape.lineTo(btnXs[1] + 7.5, byWaist);
    // Divider tooth 2-3 -> Open bay for Right button (btnXs[2])
    overShape.lineTo(btnXs[2] - 7.5, byWaist);
    overShape.lineTo(btnXs[2] - 7.5, btnTopY);
    overShape.lineTo(btnXs[2] + 7.5, btnTopY);
    overShape.lineTo(btnXs[2] + 7.5, byWaist);
    // Right lower shoulder -> pod inf-der
    overShape.lineTo(P_IX - 19.0, byWaist);
    overShape.lineTo(P_IX - 15.5, oy0);
    overShape.lineTo(ox1 - chO, oy0);
    // Bottom-right 45° chamfer -> DEEP right waist cutout revealing Tan armor ribs -> top-right pod
    overShape.lineTo(ox1, oy0 + chO);
    overShape.lineTo(ox1, 14.5);
    overShape.lineTo(rxWaist, 22.5);
    overShape.lineTo(rxWaist, 54.5);
    overShape.lineTo(ox1, 62.5);
    overShape.lineTo(ox1, oy1 - chO);
    // Top-right 45° chamfer -> DEEP top waist cutout -> top-left pod
    overShape.lineTo(ox1 - chO, oy1);
    overShape.lineTo(P_IX - 14.0, oy1);
    overShape.lineTo(P_IX - 19.5, tyWaist);
    overShape.lineTo(19.5, tyWaist);
    overShape.lineTo(14.0, oy1);
    overShape.lineTo(ox0 + chO, oy1);
    // Top-left 45° chamfer -> DEEP left waist cutout revealing Tan armor ribs -> bottom-left pod
    overShape.lineTo(ox0, oy1 - chO);
    overShape.lineTo(ox0, 62.5);
    overShape.lineTo(lxWaist, 54.5);
    overShape.lineTo(lxWaist, 22.5);
    overShape.lineTo(ox0, 14.5);
    overShape.lineTo(ox0, oy0 + chO);
    overShape.closePath();

    // Crisp black inner screen aperture (exact actX x actY -> zero Tan rim peeking inside!)
    const overWinHole = new THREE.Path();
    overWinHole.moveTo(winX0, winY0);
    overWinHole.lineTo(winX1, winY0);
    overWinHole.lineTo(winX1, winY1);
    overWinHole.lineTo(winX0, winY1);
    overWinHole.closePath();
    overShape.holes.push(overWinHole);

    addPipExtrude(overShape, P_OVZ, P_RIM_H, matPolymerLexanFrame, 1.0);

    // 3b. Proud stepped inner armored screen surround (+0.8 mm beveled lip framing the 3.5" display)
    const innerRingShape = makeChamferedRectShape(
      winX0 - 4.4,
      winY0 - 2.4,
      winX1 + 4.4,
      winY1 + 3.8,
      3.0
    );
    const innerRingHole = new THREE.Path();
    innerRingHole.moveTo(winX0 - 0.4, winY0 - 0.4);
    innerRingHole.lineTo(winX1 + 0.4, winY0 - 0.4);
    innerRingHole.lineTo(winX1 + 0.4, winY1 + 0.4);
    innerRingHole.lineTo(winX0 - 0.4, winY1 + 0.4);
    innerRingHole.closePath();
    innerRingShape.holes.push(innerRingHole);
    addPipExtrude(innerRingShape, P_OVZ + P_RIM_H - 0.9, 1.7, matPolymerLexanFrame, 0.6);

    // 4. The 4 integrated corner M3 black-oxide hex screws recessed INSIDE the 4 chunky corner pods
    const pipBosses = [
      [4.2, 4.6],
      [P_IX - 4.2, 4.6],
      [P_IX - 4.2, P_IY - 4.6],
      [4.2, P_IY - 4.6]
    ];
    for (const [bx, by] of pipBosses) {
      const pocketRing = addShadowMesh(new THREE.CylinderGeometry(3.2, 3.2, 0.45, 20), matDarkInner, pipGroup);
      pocketRing.rotation.x = Math.PI / 2;
      pocketRing.position.set(bx, by, P_OVZ + P_RIM_H - 0.1);
      addCountersunkScrew(bx, by, P_OVZ + P_RIM_H + 0.04, 2.7, 1.2, 'z', 1, pipGroup);
    }

    // 5. 3 beveled matte-black tactile keycaps nestled inside the crenellated bottom armor comb
    btnXs.forEach((bx, idx) => {
      const kS = makeChamferedRectShape(bx - 6.3, btnY - 3.8, bx + 6.3, btnY + 3.8, 1.1);
      addPipExtrude(kS, P_OVZ - 0.2, P_RIM_H + 0.1, matPolymerKnob, 0.55);
      const barY = idx === 0 ? btnY + 1.0 : (idx === 1 ? btnY : btnY - 1.0);
      const barW = idx === 1 ? 7.4 : 5.4;
      addBoxMM(bx - barW / 2, barY - 0.55, P_OVZ + P_RIM_H - 0.1, barW, 1.1, 0.6, matBlackOxideSteel, 0.15, pipGroup);
    });

    // 6. Live 3.5" panoramic IPS screen + clear ballistic Lexan shield (100% framed, zero clipping!)
    const pipScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(actX - 0.4, actY - 0.4), matPipScreen);
    pipScreenMesh.position.set(scrCx, scrCy, P_OVZ - 0.35);
    pipGroup.add(pipScreenMesh);

    const pipLexanMesh = new THREE.Mesh(new THREE.PlaneGeometry(actX + 0.2, actY + 0.2), matLexan);
    pipLexanMesh.position.set(scrCx, scrCy, P_OVZ + 0.2);
    pipGroup.add(pipLexanMesh);

    // 7. Left wall (-X = ELBOW SIDE): SMA 868 MHz stubby antenna + KCD11 switch + USB-C dust plug
    const smaY = 19.0, smaZ = 16.4;
    const smaNut = addShadowMesh(new THREE.CylinderGeometry(4.4, 4.4, 5.5, 6), matBrassSma, pipGroup);
    smaNut.rotation.z = Math.PI / 2;
    smaNut.position.set(-P_W - 2.6, smaY, smaZ);

    const antCollar = addShadowMesh(new THREE.CylinderGeometry(4.7, 4.9, 8.0, 24), matRubberAntenna, pipGroup);
    antCollar.rotation.z = Math.PI / 2;
    antCollar.position.set(-P_W - 9.0, smaY, smaZ);

    const antShaft = addShadowMesh(new THREE.CylinderGeometry(4.1, 4.6, 36.0, 24), matRubberAntenna, pipGroup);
    antShaft.rotation.z = Math.PI / 2;
    antShaft.position.set(-P_W - 31.0, smaY, smaZ);

    const antTip = addShadowMesh(new THREE.SphereGeometry(4.1, 20, 14), matRubberAntenna, pipGroup);
    antTip.position.set(-P_W - 49.0, smaY, smaZ);

    for (let r = 0; r < 3; r++) {
      const ring = addShadowMesh(new THREE.TorusGeometry(4.65, 0.35, 10, 24), matDarkInner, pipGroup);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-P_W - 14.5 - r * 3.8, smaY, smaZ);
    }

    // Recessed KCD11 power rocker switch (Y = 34.5, Z = 5.5 on -X wall)
    addBoxMM(-P_W - 1.6, 34.5 - 7.2, 5.5 - 4.8, 1.8, 14.4, 9.6, matSwitchRocker, 0.25, pipGroup);
    const rocker = addBoxMM(-P_W - 2.5, 34.5 - 5.2, 5.5 - 3.4, 1.4, 10.4, 6.8, matBlackOxideSteel, 0.2, pipGroup);
    rocker.rotation.z = 0.14;

    // Removable matte-black USB-C dust plug (Y = 55.0 on -X wall)
    addBoxMM(-P_W - 2.2, 55.0 - 7.8, 12.2, 2.0, 15.6, 9.4, matPolymerKnob, 0.35, pipGroup);

    // 8. 4 chamfered tactical strap lugs (25 mm) on -Y and +Y + 2 toggleable nylon wrist straps
    const strapXs = [25.0, P_IX - 25.0];
    for (const sx of strapXs) {
      for (const sy of [-P_W - 5.8, P_IY + P_W]) {
        const lugLoop = makeChamferedRectShape(sx - 15.0, sy, sx + 15.0, sy + 5.8, 1.2);
        const slot = new THREE.Path();
        slot.moveTo(sx - 12.6, sy + 1.5);
        slot.lineTo(sx + 12.6, sy + 1.5);
        slot.lineTo(sx + 12.6, sy + 4.3);
        slot.lineTo(sx - 12.6, sy + 4.3);
        slot.closePath();
        lugLoop.holes.push(slot);
        addPipExtrude(lugLoop, -P_BASE, 5.8, matPolymerBody, 0.4);
      }

      // Simulated 25 mm matte black tactical forearm strap loop (toggleable)
      const strapMat = matRubberAntenna;
      // Flat bridge under chassis + curved forearm band
      addBoxMM(sx - 12.5, -P_W - 4.2, -P_BASE - 2.4, 25.0, P_IY + 2 * P_W + 8.4, 2.2, strapMat, 0.2, pipStrapsGroup);
      // Curved C-loop wrapping under the forearm (purely visual cue for wrist wearing)
      const bandPts = [];
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI;
        const py = P_IY / 2 + Math.cos(a) * (P_IY / 2 + P_W + 3.2);
        const pz = -P_BASE - 2.2 - Math.sin(a) * 32.0;
        bandPts.push(new THREE.Vector2(py, pz));
      }
      for (let i = 0; i < segs; i++) {
        const p0 = bandPts[i], p1 = bandPts[i + 1];
        const dy = p1.x - p0.x, dz = p1.y - p0.y;
        const len = Math.hypot(dy, dz) + 0.6;
        const segMesh = addShadowMesh(new THREE.BoxGeometry(24.6, len, 2.2), strapMat, pipStrapsGroup);
        segMesh.position.set(sx, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
        segMesh.rotation.x = Math.atan2(dz, dy);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 6. Camera Presets & Smooth OrbitControls (HUD + PIP)
  // -------------------------------------------------------------------------
  const CAMERA_PRESETS_BY_MODEL = {
    hud: {
      hero: { pos: [-1.52, 0.76, 2.52], target: [0.10, 0.14, 0.0] },
      front: { pos: [-0.04, 0.14, 2.15], target: [0.02, 0.08, 0.04] },
      dial: { pos: [-2.15, 0.34, 0.52], target: [-0.06, 0.12, -0.02] },
      rear: { pos: [1.12, 0.58, -2.42], target: [0.08, 0.12, -0.04] }
    },
    pip: {
      hero: { pos: [-1.18, 0.92, 2.18], target: [-0.04, 0.02, 0.0] },
      front: { pos: [0.0, 0.96, 1.72], target: [0.0, 0.02, 0.0] },
      dial: { pos: [-2.15, 0.52, 0.62], target: [-0.14, 0.02, 0.0] },
      rear: { pos: [0.85, -0.22, -2.18], target: [0.0, -0.04, 0.0] }
    }
  };
  let CAMERA_PRESETS = CAMERA_PRESETS_BY_MODEL.hud;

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
      matPolymerLexanFrame.color.setHex(finish.lexanFrame);
      matPolymerKnob.color.setHex(finish.knob);
      matPolymerMount.color.setHex(finish.mount);
      matPolymerGroove.color.setHex(finish.groove);
      matAccent.color.setHex(finish.accent);
    } else {
      colorTween = {
        t: 0,
        from: {
          body: matPolymerBody.color.clone(),
          bezel: matPolymerBezel.color.clone(),
          lexanFrame: matPolymerLexanFrame.color.clone(),
          knob: matPolymerKnob.color.clone(),
          mount: matPolymerMount.color.clone(),
          groove: matPolymerGroove.color.clone(),
          accent: matAccent.color.clone()
        },
        to: {
          body: new THREE.Color(finish.body),
          bezel: new THREE.Color(finish.bezel),
          lexanFrame: new THREE.Color(finish.lexanFrame),
          knob: new THREE.Color(finish.knob),
          mount: new THREE.Color(finish.mount),
          groove: new THREE.Color(finish.groove),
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

  function setActive3DModel(modelKey, jumpCamera = true) {
    const key = modelKey === 'pip' ? 'pip' : 'hud';
    currentModelKey = key;
    const isPip = key === 'pip';

    cadScaleGroup.visible = !isPip;
    pipScaleGroup.visible = isPip;
    CAMERA_PRESETS = CAMERA_PRESETS_BY_MODEL[key];

    modelBtns.forEach((btn) => {
      const active = btn.getAttribute('data-3d-model') === key;
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('aria-pressed', String(active));
    });

    if (sideViewBtn) {
      sideViewBtn.textContent = isPip ? 'Antena' : 'Dial';
    }
    if (mountToggleBtn) {
      if (isPip) {
        mountToggleBtn.setAttribute('aria-pressed', String(showStraps));
        mountToggleBtn.textContent = showStraps ? 'Correas 25 mm: Sí' : 'Correas 25 mm: No';
      } else {
        mountToggleBtn.setAttribute('aria-pressed', String(showMount));
        mountToggleBtn.textContent = showMount ? 'Montura 45°: Sí' : 'Montura 45°: No';
      }
    }
    if (subtitleEl) {
      subtitleEl.textContent = isPip
        ? 'Terminal de antebrazo TARS PIP: pantalla panorámica 3,5", sobremarco táctico blindado, 3 teclas y antena hacia el codo.'
        : 'Chasis cerrado TARS HUD en polímero táctico mate, visera solar integrada y pantalla circular tras Lexan de 2 mm.';
    }
    if (jumpCamera) {
      animateCameraTo('hero');
    }
  }

  modelBtns.forEach((btn) => {
    btn.addEventListener('click', () => setActive3DModel(btn.getAttribute('data-3d-model'), true));
  });

  // Wire product card CTA buttons ("Explorar HUD en 3D" / "Explorar PIP en 3D")
  document.querySelectorAll('[data-jump-3d]').forEach((link) => {
    link.addEventListener('click', () => {
      setActive3DModel(link.getAttribute('data-jump-3d'), true);
    });
  });

  if (mountToggleBtn) {
    mountToggleBtn.addEventListener('click', () => {
      if (currentModelKey === 'pip') {
        showStraps = !showStraps;
        pipStrapsGroup.visible = showStraps;
        mountToggleBtn.setAttribute('aria-pressed', String(showStraps));
        mountToggleBtn.textContent = showStraps ? 'Correas 25 mm: Sí' : 'Correas 25 mm: No';
      } else {
        showMount = !showMount;
        mountGroup.visible = showMount;
        mountToggleBtn.setAttribute('aria-pressed', String(showMount));
        mountToggleBtn.textContent = showMount ? 'Montura 45°: Sí' : 'Montura 45°: No';
      }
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
      matPolymerLexanFrame.color.lerpColors(colorTween.from.lexanFrame, colorTween.to.lexanFrame, ease);
      matPolymerKnob.color.lerpColors(colorTween.from.knob, colorTween.to.knob, ease);
      matPolymerMount.color.lerpColors(colorTween.from.mount, colorTween.to.mount, ease);
      matPolymerGroove.color.lerpColors(colorTween.from.groove, colorTween.to.groove, ease);
      matAccent.color.lerpColors(colorTween.from.accent, colorTween.to.accent, ease);
      if (colorTween.t >= 1) colorTween = null;
    }

    // Gentle floating breath when idle
    if (!reducedMotion && !userDragging) {
      const elapsed = clock.elapsedTime;
      visorPivot.position.y = Math.sin(elapsed * 1.15) * 0.014;
    }

    // Sync live hero radar & PIP canvases (or harmonized fallbacks on file://) at ~20 fps
    if (screenTexture || pipScreenTexture) {
      screenUpdateFrame++;
      if (screenUpdateFrame % 3 === 0) {
        if (screenTexture) {
          if (!usingLiveHeroCanvas && fallbackScreenCtx) {
            drawFallbackRadarFrame(fallbackScreenCtx, clock.elapsedTime);
          }
          screenTexture.needsUpdate = true;
        }
        if (pipScreenTexture) {
          if (!usingLivePipCanvas && fallbackPipCtx) {
            drawFallbackPipFrame(fallbackPipCtx);
          }
          pipScreenTexture.needsUpdate = true;
        }
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }

  applyPolymerFinish('tan_black', true);
  handleResize();
  tick();
  }
})();
