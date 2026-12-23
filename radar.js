(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. Faithful AirsoftHQ TARS Firmware Simulator (240x240 circular display + rotary dial)
  //    Replicates UIController + RadarRenderer views & curved carousel menus
  // -------------------------------------------------------------------------
  const canvas = document.getElementById('tars-radar');
  const headingInput = document.getElementById('heading-range');
  const readoutHdg = document.getElementById('readout-hdg');
  const readoutZoom = document.getElementById('readout-zoom');
  const readoutView = document.getElementById('readout-view');
  const statusEl = document.getElementById('radar-status');
  const stageEl = document.querySelector('[data-loop]');
  const pauseBtn = document.querySelector('[data-loop-toggle]');
  const knobBtn = document.getElementById('encoder-knob');
  const knobRing = document.getElementById('encoder-ring');
  const heroBgCanvas = document.getElementById('hero-radar-bg');
  const heroRxCanvas = document.getElementById('hero-rx-overlay');

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ZOOM_LEVELS = [50, 100, 250, 500];
    const BRIGHTNESS_LEVELS = [20, 40, 60, 80, 100];
    const PING_PRESETS = [
      { label: '10m', dist: 10, unc: 5 },
      { label: '20m', dist: 20, unc: 7 },
      { label: '30m', dist: 30, unc: 10 },
      { label: '40m', dist: 40, unc: 12 },
      { label: '>50m', dist: 60, unc: 16 }
    ];
    const MAP_MODES = ['COLOR', 'GRIS', 'TEMA', 'OFF'];
    const THEMES_ORDER = ['green', 'amber', 'nvg'];

    const PALETTES = {
      green: {
        short: 'GRN', nameEs: 'TAC GREEN', nameEn: 'TAC GREEN',
        bg: '#080e0a', surface: '#111b14', accentSoft: '#152a1b', alertBg: '#2b1210',
        ringDark: '#1b2e21', ringOuter: '#294c34',
        landA: '#132017', landB: '#1b2e20', trail: 'rgba(138,162,130,0.30)', contour: 'rgba(96,216,132,0.14)',
        fov: 'rgba(92,226,134,0.10)', accent: '#4de07d', ally: '#54bed8',
        tl: '#eab955', medic: '#5ce1ff', bomb: '#f05438', dead: '#b4bcba',
        text: '#f2f4f0', textDim: '#8a9890', north: '#f06914'
      },
      amber: {
        short: 'AMB', nameEs: 'AMBER DAY', nameEn: 'AMBER DAY',
        bg: '#100c07', surface: '#1d160d', accentSoft: '#2b200f', alertBg: '#30140e',
        ringDark: '#2e2212', ringOuter: '#4f3a1c',
        landA: '#1e170d', landB: '#2a1f10', trail: 'rgba(202,162,98,0.28)', contour: 'rgba(242,174,68,0.15)',
        fov: 'rgba(242,174,68,0.11)', accent: '#f4b53f', ally: '#76c5cf',
        tl: '#ffe082', medic: '#7ae3ff', bomb: '#f25638', dead: '#bdb5aa',
        text: '#f6efe2', textDim: '#9e907b', north: '#f06914'
      },
      nvg: {
        short: 'NVG', nameEs: 'NVG RED', nameEn: 'NVG RED',
        bg: '#100707', surface: '#1d0d0d', accentSoft: '#2c1212', alertBg: '#361111',
        ringDark: '#2e1414', ringOuter: '#522020',
        landA: '#1d0e0e', landB: '#291212', trail: 'rgba(196,98,92,0.28)', contour: 'rgba(235,86,72,0.16)',
        fov: 'rgba(235,86,72,0.12)', accent: '#eb574c', ally: '#d48d72',
        tl: '#f2ae66', medic: '#f5b8ad', bomb: '#ff6e30', dead: '#b6a5a4',
        text: '#f5e6e4', textDim: '#9b7b79', north: '#ff7a29'
      }
    };

    const I18N = {
      ES: {
        menuTitle: 'MENU TACTICO',
        cfgTitle: 'CONFIGURACION',
        btnOk: 'PULSA: OK',
        pingTitle: 'DIST. CONTACTO',
        pingHint: 'GIRA / PULSA: OK',
        pingContact: 'PING CONTACTO',
        wounded: 'MARCAR HERIDO',
        healed: 'CONFIRMAR CURA',
        revive: 'VOLVER A VIVO',
        respawn: 'IR A RESPAWN',
        support: 'PEDIR APOYO',
        config: 'CONFIGURACION',
        stats: 'ESTADISTICAS',
        charge: 'MODO CARGA',
        exit: 'SALIR',
        cfgBright: 'BRILLO',
        cfgTheme: 'TEMA VISUAL',
        cfgLang: 'IDIOMA',
        cfgHud: 'INFO JUGADOR',
        cfgCal: 'CALIBRAR BRUJULA',
        cfgSys: 'INFO SISTEMA',
        cfgMap: 'MAPA FONDO',
        cfgBack: 'VOLVER',
        calTitle: 'CALIBRANDO',
        calSub: 'GIRA 360 GRADOS',
        chargeNotice1: 'MODO CARGA',
        chargeNotice2: 'INTERRUPTOR EN ON',
        chargeActive: 'CARGANDO BATERIA',
        chargeExit: 'PULSA PARA SALIR',
        statsTitle: 'ESTADISTICAS',
        sysTitle: 'INFO SISTEMA',
        viewNames: {
          RADAR: 'Radar', MENU: 'Menú táctico', PING_DIST: 'Ping contacto',
          CONFIG: 'Configuración', BRIGHTNESS: 'Brillo', THEME: 'Tema visual',
          LANGUAGE: 'Idioma', CALIBRATION: 'Calibración', STATS: 'Estadísticas',
          SYS_INFO: 'Info sistema', CHARGE_NOTICE: 'Modo carga', CHARGE_ACTIVE: 'Modo carga',
          PROVISIONING: 'Cargando partida'
        }
      },
      EN: {
        menuTitle: 'TACTICAL MENU',
        cfgTitle: 'SETTINGS',
        btnOk: 'CLICK: OK',
        pingTitle: 'CONTACT DIST.',
        pingHint: 'TURN / CLICK: OK',
        pingContact: 'CONTACT PING',
        wounded: 'MARK WOUNDED',
        healed: 'CONFIRM HEAL',
        revive: 'BACK TO ALIVE',
        respawn: 'GO TO RESPAWN',
        support: 'REQ. SUPPORT',
        config: 'SETTINGS',
        stats: 'STATISTICS',
        charge: 'CHARGE MODE',
        exit: 'EXIT',
        cfgBright: 'BRIGHTNESS',
        cfgTheme: 'VISUAL THEME',
        cfgLang: 'LANGUAGE',
        cfgHud: 'PLAYER HUD',
        cfgCal: 'CALIBRATE COMPASS',
        cfgSys: 'SYSTEM INFO',
        cfgMap: 'BG MAP',
        cfgBack: 'BACK',
        calTitle: 'CALIBRATING',
        calSub: 'ROTATE 360 DEG',
        chargeNotice1: 'CHARGE MODE',
        chargeNotice2: 'KEEP SWITCH ON',
        chargeActive: 'CHARGING BATTERY',
        chargeExit: 'CLICK TO WAKE',
        statsTitle: 'STATISTICS',
        sysTitle: 'SYSTEM INFO',
        viewNames: {
          RADAR: 'Radar', MENU: 'Tactical menu', PING_DIST: 'Contact ping',
          CONFIG: 'Settings', BRIGHTNESS: 'Brightness', THEME: 'Visual theme',
          LANGUAGE: 'Language', CALIBRATION: 'Calibration', STATS: 'Statistics',
          SYS_INFO: 'System info', CHARGE_NOTICE: 'Charge mode', CHARGE_ACTIVE: 'Charge mode',
          PROVISIONING: 'Loading match'
        }
      }
    };

    function deriveCallsign(nick) {
      const clean = String(nick || 'VIP')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      return (clean.slice(0, 3) || 'VIP').padEnd(3, 'X');
    }

    function formatMMSS(totalSec) {
      const s = Math.max(0, Math.ceil(totalSec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    const MATCH_PRESETS = {
      outdoor: {
        id: 'outdoor',
        name: 'Bosque Exterior · MilSim',
        shortMap: 'BOSQUE PNOA',
        mapType: 'OUTDOOR',
        pickerSpanM: 120,
        defaultZoomIdx: 1, // 100 m
        nick: 'Viper',
        role: 'TL',
        squadLabel: 'T1 / ALFA',
        bleedoutSec: 180,
        healsMax: 2,
        mapKb: 412,
        objectives: [
          { id: 'OBJ-A', label: 'OBJ-A', kind: 'flag',    x: 52,  y: 42,  triggerM: 180 },
          { id: 'OBJ-B', label: 'EXTR',  kind: 'extract', x: -58, y: -28, triggerM: 180 }
        ],
        squad: [
          { id: 'DOC', role: 'MED', bx: -28, by: 36,  rx: 5, ry: 6, spd: 0.28, ph: 1.4, sameSquad: true,  status: 'ALIVE' },
          { id: 'GHO', role: 'RIF', bx: 48,  by: -14, rx: 6, ry: 5, spd: 0.34, ph: 0.4, sameSquad: true,  status: 'ALIVE' },
          { id: 'KAI', role: 'RIF', bx: -54, by: 12,  rx: 5, ry: 4, spd: 0.24, ph: 3.1, sameSquad: false, status: 'ALIVE' },
          { id: 'REX', role: 'RIF', bx: 20,  by: -56, rx: 2, ry: 2, spd: 0.12, ph: 2.2, sameSquad: true,  status: 'ELIMINATED' }
        ]
      },
      cqb: {
        id: 'cqb',
        name: 'Nave Industrial CQB · 5v5',
        shortMap: 'NAVE CQB',
        mapType: 'CQB',
        pickerSpanM: 42,
        defaultZoomIdx: 0, // 50 m
        nick: 'Spectre',
        role: 'RIF',
        squadLabel: 'T1 / CQB-1',
        bleedoutSec: 60,
        healsMax: 1,
        mapKb: 268,
        objectives: [
          { id: 'OBJ-A', label: 'BOMB-A', kind: 'bomb',    x: -24, y: 12,  triggerM: 90 },
          { id: 'OBJ-B', label: 'OBJ-B',  kind: 'extract', x: 23,  y: 22,  triggerM: 90 }
        ],
        squad: [
          { id: 'DOC', role: 'MED', bx: -10, by: -17, rx: 2.2, ry: 1.8, spd: 0.42, ph: 1.1, sameSquad: true,  status: 'ALIVE' },
          { id: 'BRK', role: 'RIF', bx: -22, by: -9,  rx: 2.0, ry: 2.6, spd: 0.50, ph: 0.5, sameSquad: true,  status: 'ALIVE' },
          { id: 'KAI', role: 'RIF', bx: 19,  by: -11, rx: 2.6, ry: 2.0, spd: 0.46, ph: 2.6, sameSquad: true,  status: 'ALIVE' },
          { id: 'VEX', role: 'RIF', bx: 8,   by: 18,  rx: 2.2, ry: 1.6, spd: 0.36, ph: 3.9, sameSquad: false, status: 'ALIVE' }
        ]
      }
    };

    const st = {
      view: 'RADAR',
      heading: 34,
      zoomIdx: 1,
      brightIdx: 4, // 100%
      themeIdx: 0,  // green
      lang: 'ES',
      showHud: true,
      mapModeIdx: 0, // COLOR
      status: 'ALIVE', // ALIVE | MEDIC | ELIMINATED
      healsLeft: 2,
      bleedoutRemaining: 180,
      match: {
        presetId: 'outdoor',
        name: MATCH_PRESETS.outdoor.name,
        shortMap: MATCH_PRESETS.outdoor.shortMap,
        mapType: 'OUTDOOR',
        nick: MATCH_PRESETS.outdoor.nick,
        callsign: deriveCallsign(MATCH_PRESETS.outdoor.nick),
        role: MATCH_PRESETS.outdoor.role,
        squadLabel: MATCH_PRESETS.outdoor.squadLabel,
        bleedoutSec: MATCH_PRESETS.outdoor.bleedoutSec,
        healsMax: MATCH_PRESETS.outdoor.healsMax,
        mapKb: MATCH_PRESETS.outdoor.mapKb,
        objectives: MATCH_PRESETS.outdoor.objectives.map((o) => ({ ...o }))
      },
      provision: null,
      menuIdx: 0,
      cfgIdx: 0,
      pingDistIdx: 2, // 30m default
      lockedHeading: 34,
      menuActivityT: 0,
      pingActivityT: 0,
      calStartT: 0,
      chargeNoticeT: 0,
      holdPct: 0,
      knobAngle: 0,
      t: 0,
      uiT: 0,
      running: !reducedMotion,
      inView: true,
      provInView: false,
      pointerHover: false,
      draggingRadar: false,
      dragStartX: 0,
      dragStartHdg: 0,
      pings: [],
      supportReq: null,
      toast: null,
      stats: { pingsSent: 0, medicCalls: 0, battery: 88, rssi: -74, snr: 9.5 }
    };

    let squad = MATCH_PRESETS.outdoor.squad.map((m) => ({ ...m }));
    const woods = [
      { x: -72, y: 62, r: 58 }, { x: 88, y: 54, r: 66 },
      { x: -108, y: -68, r: 72 }, { x: 64, y: -112, r: 62 },
      { x: 16, y: 162, r: 70 }, { x: -162, y: 120, r: 78 }
    ];
    const trailPoints = [[-260,-140],[-140,-85],[-40,-25],[20,45],[85,130],[180,220]];

    // Top-down CQB Killhouse architectural blueprint (metres around center [0,0], 68x60 m)
    const CQB_WALLS = [
      // Outer shell with 4 tactical breach doorways (North, South, West, East)
      [-34,  30,  -5,  30], [  5,  30,  34,  30], // North exterior + gate
      [-34, -30,  -6, -30], [  6, -30,  34, -30], // South exterior + lobby entry
      [-34, -30, -34,  -6], [-34,   2, -34,  30], // West exterior + loading bay
      [ 34, -30,  34,  -8], [ 34,   0,  34,  30], // East exterior + fire exit
      // West wing (ALMACEN) partition with 2 doorways into central patio
      [-14, -30, -14, -18], [-14, -11, -14,   4], [-14,  11, -14,  21],
      // North corridor spine (PASILLO N)
      [-14,  21,  -4,  21], [  3,  21,  12,  21],
      // North-east office block (OFICINA)
      [ 12,  30,  12,  16], [ 12,   9,  12,   6], [ 12,   6,  23,   6], [ 29,   6,  34,   6],
      // South lobby wall (LOBBY)
      [-14, -14,  -4, -14], [  4, -14,  14, -14],
      // South-east cargo bay divider (CARGA)
      [ 14, -30,  14, -18], [ 14, -11,  14,  -2], [ 14,  -2,  22,  -2], [ 28,  -2,  34,  -2]
    ];

    const CQB_COVER = [
      // Warehouse shelving racks (West wing)
      { x: -29, y:  14, w: 9, h: 3.2, ang: 0 },
      { x: -29, y:   4, w: 9, h: 3.2, ang: 0 },
      { x: -29, y:  -6, w: 9, h: 3.2, ang: 0 },
      { x: -26, y: -22, w: 7, h: 4.0, ang: 0 },
      // Central killhouse arena barricades (center kept open around player origin [0,0])
      { x:  -9, y:   7, w: 5.5, h: 1.6, ang: 0.45 },
      { x:   4, y:   8, w: 5.5, h: 1.6, ang: -0.45 },
      { x:  -9, y:  -8, w: 5.5, h: 1.6, ang: -0.35 },
      { x:   4, y:  -8, w: 5.5, h: 1.6, ang: 0.35 },
      // Office desks & server rack (NE)
      { x:  20, y:  22, w: 8, h: 2.6, ang: 0 },
      { x:  17, y:  12, w: 4.5, h: 2.6, ang: 0 },
      // Shipping container & cover crates (SE CARGA)
      { x:  19, y: -21, w: 10, h: 4.2, ang: 0.12 },
      { x:  21, y:  -9, w: 4.5, h: 3.4, ang: 0 },
      // Lobby reception desk (S)
      { x:  -4, y: -23, w: 8, h: 2.4, ang: 0 }
    ];

    const CQB_ROOMS = [
      { label: 'ALMACEN', x: -24, y:  24 },
      { label: 'OFICINA', x:  23, y:  10 },
      { label: 'PATIO',   x:   0, y:  11 },
      { label: 'CARGA',   x:  24, y: -24 },
      { label: 'LOBBY',   x:   0, y: -25 }
    ];

    function drawCqbFloorplan(tCtx, cx, cy, pxPerM, hdgRad, p, mapMode, showLabels = true) {
      const c = Math.cos(hdgRad), s = Math.sin(hdgRad);
      const toPt = (wx, wy) => [cx + (wx * c - wy * s) * pxPerM, cy - (wx * s + wy * c) * pxPerM];

      tCtx.save();
      tCtx.translate(cx, cy);
      tCtx.rotate(-hdgRad);

      const bw = 68 * pxPerM;
      const bh = 60 * pxPerM;

      // Exterior asphalt apron & interior concrete slab
      tCtx.fillStyle = mapMode === 'GRIS' ? '#131618' : (mapMode === 'TEMA' ? p.surface : '#141c19');
      tCtx.fillRect(-bw / 2, -bh / 2, bw, bh);

      // Subtle architectural concrete grid (5 m)
      tCtx.strokeStyle = mapMode === 'GRIS'
        ? 'rgba(210, 220, 226, 0.08)'
        : 'rgba(130, 215, 170, 0.085)';
      tCtx.lineWidth = 0.65;
      for (let gx = -30; gx <= 30; gx += 5) {
        tCtx.beginPath();
        tCtx.moveTo(gx * pxPerM, -30 * pxPerM);
        tCtx.lineTo(gx * pxPerM, 30 * pxPerM);
        tCtx.stroke();
      }
      for (let gy = -25; gy <= 25; gy += 5) {
        tCtx.beginPath();
        tCtx.moveTo(-34 * pxPerM, -gy * pxPerM);
        tCtx.lineTo(34 * pxPerM, -gy * pxPerM);
        tCtx.stroke();
      }

      // Cover blocks (containers, shelving, angled barricades)
      for (const blk of CQB_COVER) {
        tCtx.save();
        tCtx.translate((blk.x + blk.w / 2) * pxPerM, -(blk.y + blk.h / 2) * pxPerM);
        tCtx.rotate(-blk.ang);
        const rw = blk.w * pxPerM;
        const rh = blk.h * pxPerM;
        tCtx.fillStyle = mapMode === 'GRIS' ? 'rgba(160,170,178,0.22)' : 'rgba(92, 185, 145, 0.17)';
        tCtx.strokeStyle = mapMode === 'GRIS' ? 'rgba(205,212,218,0.42)' : p.ringOuter;
        tCtx.lineWidth = 0.85;
        tCtx.fillRect(-rw / 2, -rh / 2, rw, rh);
        tCtx.strokeRect(-rw / 2, -rh / 2, rw, rh);
        tCtx.restore();
      }

      // Structural & partition walls (crisp architectural double-stroke)
      tCtx.lineCap = 'square';
      tCtx.strokeStyle = mapMode === 'GRIS' ? 'rgba(220, 226, 232, 0.68)' : p.accent;
      tCtx.globalAlpha = 0.72;
      tCtx.lineWidth = Math.max(1.6, 0.9 * pxPerM);
      for (const [x1, y1, x2, y2] of CQB_WALLS) {
        tCtx.beginPath();
        tCtx.moveTo(x1 * pxPerM, -y1 * pxPerM);
        tCtx.lineTo(x2 * pxPerM, -y2 * pxPerM);
        tCtx.stroke();
      }
      tCtx.globalAlpha = 1;
      tCtx.restore();

      // Upright architectural room callouts
      if (showLabels && pxPerM >= 1.45) {
        tCtx.save();
        tCtx.font = '600 6.5px "Geist Mono", monospace';
        tCtx.fillStyle = 'rgba(226, 236, 230, 0.56)';
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'middle';
        for (const rm of CQB_ROOMS) {
          const [rx, ry] = toPt(rm.x, rm.y);
          tCtx.fillText(rm.label, rx, ry);
        }
        tCtx.restore();
      }
    }

    // Real PNOA satellite orthophoto (1024x1024 px = 1200x1200 m of Galicia woodland)
    const SAT_MAP_SIZE_M = 1200;
    const satImg = new Image();
    let satImgReady = false;
    satImg.onload = () => {
      satImgReady = true;
      drawHeroBg(0);
      draw();
      if (typeof notifyListeners === 'function') notifyListeners();
    };
    satImg.src = './assets/galicia_sat_map.jpg';

    function tr() { return I18N[st.lang]; }
    function pal() { return PALETTES[THEMES_ORDER[st.themeIdx]]; }
    function zoomM() { return ZOOM_LEVELS[st.zoomIdx]; }

    function showToast(title, detail, colorKey, dur = 2.6) {
      st.toast = { title, detail, colorKey, untilT: st.uiT + dur };
    }

    function setHint(msg) {
      if (statusEl) statusEl.textContent = msg;
    }

    function updateReadout() {
      const h = ((Math.round(st.heading) % 360) + 360) % 360;
      if (readoutHdg) readoutHdg.textContent = `Rumbo ${String(h).padStart(3, '0')}°`;
      if (readoutZoom) readoutZoom.textContent = `Escala ${zoomM()}\u00A0m`;
      if (readoutView) readoutView.textContent = tr().viewNames[st.view] || 'Radar';
      if (headingInput && !st.draggingRadar) headingInput.value = String(h);
    }

    function getMenuItems() {
      const t = tr();
      const combatLbl =
        st.status === 'MEDIC' ? t.healed :
        st.status === 'ELIMINATED' ? t.revive : t.wounded;
      const alive = st.status === 'ALIVE';
      const items = [
        { id: 'PING',    label: t.pingContact, icon: 'target',  accent: 'bomb' },
        { id: 'COMBAT',  label: combatLbl,     icon: 'med',     accent: st.status === 'ALIVE' ? 'bomb' : (st.status === 'MEDIC' ? 'medic' : 'accent') },
        { id: 'SUPPORT', label: t.support,     icon: 'support', accent: 'tl' },
        { id: 'CONFIG',  label: t.config,      icon: 'gear',    accent: 'accent' },
        { id: 'STATS',   label: t.stats,       icon: 'bars',    accent: 'accent' },
        { id: 'CHARGE',  label: t.charge,      icon: 'bolt',    accent: 'accent' },
        { id: 'EXIT',    label: t.exit,        icon: 'back',    accent: 'accent' }
      ];
      if (st.status === 'MEDIC') {
        items.splice(2, 0, { id: 'RESPAWN', label: t.respawn, icon: 'target', accent: 'tl' });
      }
      if (!alive) {
        const tmp = items[0]; items[0] = items[1]; items[1] = tmp;
      }
      return items;
    }

    function getConfigItems() {
      const t = tr();
      return [
        { id: 'BRIGHT', label: t.cfgBright, val: `${BRIGHTNESS_LEVELS[st.brightIdx]}%`, col: 'tl' },
        { id: 'THEME',  label: t.cfgTheme,  val: pal().short,                           col: 'accent' },
        { id: 'LANG',   label: t.cfgLang,   val: st.lang,                               col: 'medic' },
        { id: 'HUD',    label: t.cfgHud,    val: st.showHud ? 'ON' : 'OFF',             col: st.showHud ? 'accent' : 'textDim' },
        { id: 'CAL',    label: t.cfgCal,    val: '',                                    col: 'medic' },
        { id: 'SYS',    label: t.cfgSys,    val: 'v1.0',                                col: 'textDim' },
        { id: 'MAP',    label: t.cfgMap,    val: MAP_MODES[st.mapModeIdx],              col: st.mapModeIdx < 3 ? 'accent' : 'textDim' },
        { id: 'BACK',   label: t.cfgBack,   val: '',                                    col: 'medic' }
      ];
    }

    function dispatchInput(ev) {
      // Animate physical encoder notch (20 detents = 18 deg per step)
      if (ev === 'CW') {
        st.knobAngle += 18;
        if (knobRing) knobRing.style.transform = `rotate(${st.knobAngle}deg)`;
      } else if (ev === 'CCW') {
        st.knobAngle -= 18;
        if (knobRing) knobRing.style.transform = `rotate(${st.knobAngle}deg)`;
      }

      const delta = ev === 'CW' ? 1 : (ev === 'CCW' ? -1 : 0);

      if (st.view === 'RADAR') {
        if (delta !== 0) {
          st.zoomIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, st.zoomIdx + delta));
          showToast('ZOOM', `${zoomM()} m`, 'accent', 1.4);
          setHint(`Escala cambiada a ${zoomM()} m con el dial.`);
        } else if (ev === 'SHORT') {
          st.view = 'MENU';
          st.menuIdx = 0;
          st.menuActivityT = st.uiT;
          st.lockedHeading = st.heading;
          setHint('Menú táctico abierto: gira para elegir, pulsa para entrar.');
        } else if (ev === 'LONG') {
          if (st.status === 'ALIVE') {
            st.status = 'MEDIC';
            st.bleedoutRemaining = st.match.bleedoutSec;
            st.stats.medicCalls += 1;
            showToast('MEDICO', `DESANGRE ${formatMMSS(st.bleedoutRemaining)}`, 'medic', 3.0);
            setHint(`Alerta de médico emitida (${formatMMSS(st.bleedoutRemaining)} de desangre).`);
            triggerSquadBroadcast('MEDIC', 'MEDICO', `${st.match.callsign} · ${formatMMSS(st.bleedoutRemaining)}`, '#5ce1ff');
          } else {
            st.status = 'ALIVE';
            st.bleedoutRemaining = st.match.bleedoutSec;
            showToast('EN PIE', 'ESTADO ACTIVO', 'accent', 2.2);
            setHint('Vuelves a estado activo en el radar.');
            triggerSquadBroadcast('ALIVE', 'EN PIE', `${st.match.callsign} ACTIVO`, '#4de07d');
          }
        }
      }
      else if (st.view === 'MENU') {
        const items = getMenuItems();
        st.menuActivityT = st.uiT;
        if (delta !== 0) {
          st.menuIdx = (st.menuIdx + delta + items.length) % items.length;
        } else if (ev === 'SHORT') {
          const cur = items[st.menuIdx];
          if (cur.id === 'PING') {
            st.view = 'PING_DIST';
            st.pingDistIdx = 2; // 30m default
            st.pingActivityT = st.uiT;
            setHint('Elige distancia del contacto y pulsa OK.');
          } else if (cur.id === 'RESPAWN') {
            st.status = 'ELIMINATED';
            st.view = 'RADAR';
            showToast('ELIMINADO', 'IR A RESPAWN', 'dead', 2.6);
            setHint('Marcado para respawn.');
          } else if (cur.id === 'COMBAT') {
            if (st.status === 'ALIVE') {
              st.status = 'MEDIC';
              st.bleedoutRemaining = st.match.bleedoutSec;
              st.stats.medicCalls += 1;
              showToast('HERIDO', `DESANGRE ${formatMMSS(st.bleedoutRemaining)}`, 'medic', 2.8);
              triggerSquadBroadcast('MEDIC', 'MEDICO', `${st.match.callsign} · ${formatMMSS(st.bleedoutRemaining)}`, '#5ce1ff');
            } else if (st.status === 'MEDIC') {
              st.status = 'ALIVE';
              if (st.healsLeft > 0) st.healsLeft -= 1;
              showToast('CURADO', `VIDAS: ${1 + st.healsLeft}`, 'accent', 2.4);
              triggerSquadBroadcast('ALIVE', 'CURADO', `${st.match.callsign} EN PIE`, '#4de07d');
            } else {
              st.status = 'ALIVE';
              st.healsLeft = st.match.healsMax;
              st.bleedoutRemaining = st.match.bleedoutSec;
              showToast('RESPAWN', 'VIDAS RESTAURADAS', 'accent', 2.4);
            }
            st.view = 'RADAR';
            setHint('Estado de combate actualizado.');
          } else if (cur.id === 'SUPPORT') {
            st.supportReq = { untilT: st.uiT + 12 };
            st.view = 'RADAR';
            showToast('APOYO TL', 'SOLICITADO A EQUIPO', 'tl', 2.8);
            setHint('Solicitud de apoyo de Team Leader enviada.');
            triggerSquadBroadcast('SUPPORT', 'APOYO TL', `${st.match.callsign} PIDE APOYO`, '#eab955');
          } else if (cur.id === 'CONFIG') {
            st.view = 'CONFIG';
            st.cfgIdx = 0;
            st.menuActivityT = st.uiT;
            setHint('Menú de configuración: gira para ajustar brillo, tema o idioma.');
          } else if (cur.id === 'STATS') {
            st.view = 'STATS';
            setHint('Estadísticas locales del visor. Pulsa para volver.');
          } else if (cur.id === 'CHARGE') {
            st.view = 'CHARGE_NOTICE';
            st.chargeNoticeT = st.uiT;
            setHint('Entrando en modo carga de bajo consumo.');
          } else if (cur.id === 'EXIT') {
            st.view = 'RADAR';
            setHint('De vuelta al radar principal.');
          }
        }
      }
      else if (st.view === 'PING_DIST') {
        st.pingActivityT = st.uiT;
        if (delta !== 0) {
          st.pingDistIdx = Math.max(0, Math.min(PING_PRESETS.length - 1, st.pingDistIdx + delta));
        } else if (ev === 'SHORT') {
          confirmContactPing();
        } else if (ev === 'LONG') {
          st.view = 'RADAR';
          setHint('Ping cancelado.');
        }
      }
      else if (st.view === 'CONFIG') {
        const items = getConfigItems();
        st.menuActivityT = st.uiT;
        if (delta !== 0) {
          st.cfgIdx = (st.cfgIdx + delta + items.length) % items.length;
        } else if (ev === 'SHORT') {
          const cur = items[st.cfgIdx];
          if (cur.id === 'BRIGHT') {
            st.view = 'BRIGHTNESS';
            setHint('Gira el encoder para regular el brillo PWM.');
          } else if (cur.id === 'THEME') {
            st.view = 'THEME';
            setHint('Gira el encoder para cambiar entre Verde, Ámbar y NVG.');
          } else if (cur.id === 'LANG') {
            st.view = 'LANGUAGE';
            setHint('Gira el encoder para alternar Español / English.');
          } else if (cur.id === 'HUD') {
            st.showHud = !st.showHud;
            setHint(`HUD de jugador ${st.showHud ? 'activado' : 'desactivado'}.`);
          } else if (cur.id === 'CAL') {
            st.view = 'CALIBRATION';
            st.calStartT = st.uiT;
            setHint('Calibración de brújula digital en curso.');
          } else if (cur.id === 'SYS') {
            st.view = 'SYS_INFO';
            setHint('Información del sistema. Pulsa para volver.');
          } else if (cur.id === 'MAP') {
            st.mapModeIdx = (st.mapModeIdx + 1) % MAP_MODES.length;
            setHint(`Mapa de fondo: ${MAP_MODES[st.mapModeIdx]}.`);
          } else if (cur.id === 'BACK') {
            st.view = 'MENU';
            st.menuActivityT = st.uiT;
          }
        }
      }
      else if (st.view === 'BRIGHTNESS') {
        if (delta !== 0) {
          st.brightIdx = Math.max(0, Math.min(BRIGHTNESS_LEVELS.length - 1, st.brightIdx + delta));
          setHint(`Brillo ajustado al ${BRIGHTNESS_LEVELS[st.brightIdx]} %.`);
        } else if (ev === 'SHORT' || ev === 'LONG') {
          st.view = 'CONFIG';
          st.menuActivityT = st.uiT;
        }
      }
      else if (st.view === 'THEME') {
        if (delta !== 0) {
          st.themeIdx = (st.themeIdx + delta + THEMES_ORDER.length) % THEMES_ORDER.length;
          setHint(`Tema visual: ${pal().nameEs}.`);
        } else if (ev === 'SHORT' || ev === 'LONG') {
          st.view = 'CONFIG';
          st.menuActivityT = st.uiT;
        }
      }
      else if (st.view === 'LANGUAGE') {
        if (delta !== 0) {
          st.lang = st.lang === 'ES' ? 'EN' : 'ES';
          setHint(`Idioma cambiado a ${st.lang}.`);
        } else if (ev === 'SHORT' || ev === 'LONG') {
          st.view = 'CONFIG';
          st.menuActivityT = st.uiT;
        }
      }
      else if (st.view === 'STATS' || st.view === 'SYS_INFO') {
        if (ev === 'SHORT' || ev === 'LONG') {
          st.view = st.view === 'STATS' ? 'MENU' : 'CONFIG';
          st.menuActivityT = st.uiT;
        }
      }
      else if (st.view === 'CHARGE_ACTIVE') {
        if (ev === 'SHORT' || ev === 'LONG') {
          st.view = 'RADAR';
          setHint('Visor reactivado desde modo carga.');
        }
      }

      draw();
      updateReadout();
    }

    function confirmContactPing() {
      const preset = PING_PRESETS[st.pingDistIdx];
      const rad = (st.lockedHeading * Math.PI) / 180;
      st.pings.push({
        x: Math.sin(rad) * preset.dist,
        y: Math.cos(rad) * preset.dist,
        unc: preset.unc,
        createdT: st.uiT,
        untilT: st.uiT + 15
      });
      if (st.pings.length > 4) st.pings.shift();
      st.stats.pingsSent += 1;
      st.view = 'RADAR';
      showToast('CONTACTO', `${preset.label} +- ${preset.unc}m`, 'bomb', 2.4);
      setHint(`Contacto proyectado a ${preset.label} (+-${preset.unc} m).`);
      triggerSquadBroadcast('PING', 'CONTACTO', `${preset.label} +- ${preset.unc}m`, '#f05438');
    }

    // --- Helper drawing primitives in 240x240 logical coordinates (scaled x2 to 480x480) ---
    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function drawRingArc(rMid, width, sweepDeg, color) {
      if (sweepDeg <= 0) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(120, 120, rMid, -Math.PI / 2, -Math.PI / 2 + (sweepDeg * Math.PI) / 180);
      ctx.stroke();
      ctx.restore();
    }

    function drawMenuIcon(kind, x, y, col) {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1.6;
      if (kind === 'target') {
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'med') {
        ctx.fillRect(x - 1.8, y - 5.5, 3.6, 11);
        ctx.fillRect(x - 5.5, y - 1.8, 11, 3.6);
      } else if (kind === 'support') {
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y + 5); ctx.lineTo(x - 6, y + 5); ctx.closePath(); ctx.stroke();
      } else if (kind === 'gear') {
        ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'bars') {
        ctx.fillRect(x - 5, y, 2.5, 5);
        ctx.fillRect(x - 1.2, y - 4, 2.5, 9);
        ctx.fillRect(x + 2.6, y - 2, 2.5, 7);
      } else if (kind === 'bolt') {
        ctx.beginPath();
        ctx.moveTo(x + 1, y - 6); ctx.lineTo(x - 4, y + 1); ctx.lineTo(x, y + 1);
        ctx.lineTo(x - 1, y + 6); ctx.lineTo(x + 4, y - 1); ctx.lineTo(x, y - 1);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y); ctx.lineTo(x + 4, y + 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    function worldTo240(wx, wy, pxPerM, hdgRad) {
      const c = Math.cos(hdgRad), s = Math.sin(hdgRad);
      return [120 + (wx * c - wy * s) * pxPerM, 120 - (wx * s + wy * c) * pxPerM];
    }

    // --- Screen renderers matching RadarRenderer.cpp ---
    function drawRadarScreen(p) {
      const R = 114;
      const pxPerM = R / zoomM();
      const hdgRad = (st.heading * Math.PI) / 180;
      const mapMode = MAP_MODES[st.mapModeIdx];

      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, 240, 240);

      // Background map (OUTDOOR PNOA Galicia satellite OR top-down CQB architectural blueprint)
      if (mapMode !== 'OFF') {
        if (st.match.mapType === 'CQB') {
          drawCqbFloorplan(ctx, 120, 120, pxPerM, hdgRad, p, mapMode, true);
        } else {
          if (satImgReady) {
            const mapPxSize = SAT_MAP_SIZE_M * pxPerM;
            ctx.save();
            ctx.translate(120, 120);
            ctx.rotate(-hdgRad);
            if (mapMode === 'GRIS') {
              ctx.filter = 'grayscale(1) brightness(0.46) contrast(1.18)';
            } else if (mapMode === 'TEMA') {
              ctx.filter = 'grayscale(1) brightness(0.42) contrast(1.22)';
            } else {
              ctx.filter = 'brightness(0.48) contrast(1.12) saturate(0.88)';
            }
            ctx.drawImage(satImg, -mapPxSize / 2, -mapPxSize / 2, mapPxSize, mapPxSize);
            ctx.filter = 'none';
            if (mapMode === 'TEMA') {
              ctx.globalCompositeOperation = 'multiply';
              ctx.fillStyle = p.accent;
              ctx.fillRect(-mapPxSize / 2, -mapPxSize / 2, mapPxSize, mapPxSize);
              ctx.globalCompositeOperation = 'source-over';
            }
            ctx.restore();
          } else {
            const landA = mapMode === 'GRIS' ? '#17191a' : (mapMode === 'TEMA' ? p.surface : p.landA);
            const landB = mapMode === 'GRIS' ? '#212426' : (mapMode === 'TEMA' ? p.accentSoft : p.landB);
            for (const w of woods) {
              const [sx, sy] = worldTo240(w.x, w.y, pxPerM, hdgRad);
              const sr = w.r * pxPerM;
              ctx.fillStyle = landA;
              ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = landB;
              ctx.beginPath(); ctx.arc(sx + sr * 0.14, sy - sr * 0.1, sr * 0.6, 0, Math.PI * 2); ctx.fill();
            }
          }
          // Subtle topographic contour relief lines overlaid on satellite map
          ctx.strokeStyle = p.contour;
          ctx.lineWidth = 0.7;
          for (const w of woods) {
            const [sx, sy] = worldTo240(w.x, w.y, pxPerM, hdgRad);
            const sr = w.r * pxPerM;
            ctx.beginPath(); ctx.arc(sx, sy, sr * 0.82, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(sx, sy, sr * 0.48, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }

      // -45..+45 FOV cone pointing straight up
      ctx.fillStyle = p.fov;
      ctx.beginPath();
      ctx.moveTo(120, 120);
      ctx.arc(120, 120, R, -Math.PI * 0.75, -Math.PI * 0.25);
      ctx.closePath();
      ctx.fill();

      // Concentric distance rings
      ctx.strokeStyle = p.ringOuter;
      ctx.lineWidth = 1;
      [0.33, 0.66, 0.99].forEach((f) => {
        ctx.beginPath(); ctx.arc(120, 120, R * f, 0, Math.PI * 2); ctx.stroke();
      });

      // Reserve occupied zones so icon labels never collide with center chevron, HUD capsules, or each other
      const occupiedBoxes = [
        { x0: 109, y0: 109, x1: 131, y1: 131 } // Center player chevron
      ];
      if (st.showHud) {
        occupiedBoxes.push({ x0: 52, y0: 196, x1: 188, y1: 218 });
      }
      if ((st.toast && st.uiT < st.toast.untilT) || st.status === 'MEDIC') {
        occupiedBoxes.push({ x0: 52, y0: 20, x1: 188, y1: 55 });
      }

      const boxesOverlap = (a, b) =>
        a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

      const placeLabel = (anchorX, anchorY, text, preferGap = 7) => {
        const w = Math.max(16, text.length * 5.1);
        const h = 9;
        const candidates = [
          { x: anchorX + preferGap, y: anchorY, align: 'left' },
          { x: anchorX - preferGap, y: anchorY, align: 'right' },
          { x: anchorX, y: anchorY - 10, align: 'center' },
          { x: anchorX, y: anchorY + 11, align: 'center' }
        ];
        for (const cand of candidates) {
          const x0 = cand.align === 'left' ? cand.x : (cand.align === 'right' ? cand.x - w : cand.x - w / 2);
          const box = { x0: x0 - 1, y0: cand.y - h / 2 - 1, x1: x0 + w + 1, y1: cand.y + h / 2 + 1 };
          const distCenter = Math.hypot((box.x0 + box.x1) / 2 - 120, (box.y0 + box.y1) / 2 - 120);
          if (distCenter > R - 6) continue;
          if (!occupiedBoxes.some((b) => boxesOverlap(box, b))) {
            occupiedBoxes.push(box);
            return cand;
          }
        }
        const fallback = anchorX > 165 ? candidates[1] : candidates[0];
        const fx0 = fallback.align === 'left' ? fallback.x : fallback.x - w;
        occupiedBoxes.push({ x0: fx0, y0: fallback.y - h / 2, x1: fx0 + w, y1: fallback.y + h / 2 });
        return fallback;
      };

      // Objectives (only within each objective's trigger_distance_m)
      ctx.textBaseline = 'middle';
      for (const obj of st.match.objectives) {
        if (Math.hypot(obj.x, obj.y) > obj.triggerM) continue;
        let [ox, oy] = worldTo240(obj.x, obj.y, pxPerM, hdgRad);
        const dx = ox - 120;
        const dy = oy - 120;
        const distPx = Math.hypot(dx, dy);
        if (distPx > R - 10) {
          ox = 120 + (dx / distPx) * (R - 10);
          oy = 120 + (dy / distPx) * (R - 10);
        }
        occupiedBoxes.push({ x0: ox - 6, y0: oy - 6, x1: ox + 6, y1: oy + 6 });
        const oCol = obj.kind === 'bomb' ? p.bomb : (obj.kind === 'extract' ? p.medic : p.tl);
        ctx.strokeStyle = oCol;
        ctx.fillStyle = oCol;
        ctx.lineWidth = 1.5;
        if (obj.kind === 'flag' || obj.kind === 'bomb') {
          ctx.beginPath();
          ctx.moveTo(ox, oy - 5.2);
          ctx.lineTo(ox + 5.2, oy);
          ctx.lineTo(ox, oy + 5.2);
          ctx.lineTo(ox - 5.2, oy);
          ctx.closePath();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ox, oy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeRect(ox - 4.2, oy - 4.2, 8.4, 8.4);
          ctx.fillRect(ox - 1.4, oy - 1.4, 2.8, 2.8);
        }
        ctx.font = '700 8px "Geist Mono", monospace';
        const pos = placeLabel(ox, oy, obj.label, 7);
        ctx.textAlign = pos.align;
        ctx.fillText(obj.label, pos.x, pos.y + 0.5);
      }

      // Active contact pings
      for (const ping of st.pings) {
        if (st.uiT > ping.untilT) continue;
        const [px, py] = worldTo240(ping.x, ping.y, pxPerM, hdgRad);
        const ur = Math.max(7, ping.unc * pxPerM);
        const age = st.uiT - ping.createdT;
        ctx.save();
        ctx.globalAlpha = Math.max(0.28, 1 - age / 15);
        ctx.strokeStyle = p.bomb;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.beginPath(); ctx.arc(px, py, ur, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = p.bomb;
        ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Squadmates (dark text halo keeps grey eliminated callsigns crisp over bright roofs/terrain)
      ctx.font = '600 8px "Geist Mono", monospace';
      for (const m of squad) {
        const wx = m.bx + Math.cos(st.t * m.spd + m.ph) * m.rx;
        const wy = m.by + Math.sin(st.t * m.spd * 0.8 + m.ph) * m.ry;
        const [sx, sy] = worldTo240(wx, wy, pxPerM, hdgRad);
        occupiedBoxes.push({ x0: sx - 5, y0: sy - 5, x1: sx + 5, y1: sy + 5 });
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
        const pos = placeLabel(sx, sy, m.id, 6);
        ctx.textAlign = pos.align;
        ctx.strokeStyle = 'rgba(6, 10, 8, 0.90)';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.strokeText(m.id, pos.x, pos.y + 0.5);
        ctx.fillStyle = m.status === 'ELIMINATED' ? p.dead : p.text;
        ctx.fillText(m.id, pos.x, pos.y + 0.5);
      }

      // Rotating North pill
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

      // Center player chevron
      ctx.fillStyle = st.status === 'MEDIC' ? p.medic : (st.status === 'ELIMINATED' ? p.dead : p.text);
      ctx.beginPath();
      ctx.moveTo(120, 113); ctx.lineTo(125, 125); ctx.lineTo(120, 122); ctx.lineTo(115, 125);
      ctx.closePath();
      ctx.fill();

      // Local MEDIC / ELIMINATED flashing border alert + live bleedout countdown
      if (st.status === 'MEDIC') {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(st.uiT * 4));
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = p.medic;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(120, 120, 117, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // Bleedout countdown capsule at top (unless toast is covering it)
        if (!st.toast || st.uiT >= st.toast.untilT) {
          const frac = Math.max(0, Math.min(1, st.bleedoutRemaining / Math.max(1, st.match.bleedoutSec)));
          roundRect(56, 22, 128, 28, 8);
          ctx.fillStyle = 'rgba(10, 14, 16, 0.92)';
          ctx.fill();
          ctx.strokeStyle = p.medic;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.fillStyle = p.medic;
          ctx.font = '700 8px "Geist", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`DESANGRE  ${formatMMSS(st.bleedoutRemaining)}`, 120, 32.5);

          // Depleting progress bar
          ctx.fillStyle = p.ringDark;
          ctx.fillRect(68, 41, 104, 3.5);
          ctx.fillStyle = frac < 0.25 ? p.bomb : p.medic;
          ctx.fillRect(68, 41, 104 * frac, 3.5);
        }
      } else if (st.supportReq && st.uiT < st.supportReq.untilT) {
        ctx.strokeStyle = p.tl;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(120, 120, 117, 0, Math.PI * 2); ctx.stroke();
      }

      // Optional bottom player HUD capsule (#01 CALLSIGN ROLE + zoom + battery)
      if (st.showHud) {
        roundRect(54, 198, 132, 18, 9);
        ctx.fillStyle = 'rgba(10, 14, 12, 0.86)';
        ctx.fill();
        ctx.strokeStyle = p.ringOuter;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = p.text;
        ctx.font = '600 8px "Geist Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#01 ${st.match.callsign} ${st.match.role}  ${zoomM()}m  ${st.stats.battery}%`, 120, 207.5);
      }

      // Top tactical toast (matching drawTacticalToast)
      if (st.toast && st.uiT < st.toast.untilT) {
        const tc = p[st.toast.colorKey] || p.accent;
        roundRect(54, 24, 132, 30, 8);
        ctx.fillStyle = 'rgba(10, 14, 12, 0.92)';
        ctx.fill();
        ctx.strokeStyle = tc;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = tc;
        ctx.font = '700 9px "Geist", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(st.toast.title, 120, 34);
        ctx.fillStyle = p.text;
        ctx.font = '500 8px "Geist Mono", monospace';
        ctx.fillText(st.toast.detail, 120, 46);
      }
    }

    function drawCarouselShell(p, title, accentCol, curIdx, count, elapsedSec, timeoutSec, bottomHint) {
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, 240, 240);

      // Outer 3px dark track + timeout sweep arc
      ctx.strokeStyle = p.ringDark;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(120, 120, 118, 0, Math.PI * 2); ctx.stroke();

      const rem = Math.max(0, timeoutSec - elapsedSec);
      if (rem > 0) drawRingArc(118, 3, (rem / timeoutSec) * 360, accentCol);

      // Left-arc position indicator dots (aligned with physical rotary dial)
      if (count > 1) {
        const startDeg = 152, endDeg = 208;
        const step = (endDeg - startDeg) / (count - 1);
        for (let i = 0; i < count; i++) {
          const rad = ((startDeg + step * i) * Math.PI) / 180;
          const dx = 120 + Math.cos(rad) * 110;
          const dy = 120 + Math.sin(rad) * 110;
          ctx.fillStyle = i === curIdx ? accentCol : p.textDim;
          ctx.beginPath(); ctx.arc(dx, dy, i === curIdx ? 2.8 : 1.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Header
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accentCol;
      ctx.font = '700 10px "Geist", sans-serif';
      ctx.fillText(title, 120, 33);

      ctx.strokeStyle = p.ringOuter;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(66, 44); ctx.lineTo(174, 44); ctx.stroke();

      ctx.fillStyle = p.textDim;
      ctx.font = '500 8px "Geist Mono", monospace';
      ctx.fillText(`${curIdx + 1}/${count}`, 120, 54);

      // Bottom hint
      ctx.fillStyle = p.textDim;
      ctx.font = '600 9px "Geist", sans-serif';
      ctx.fillText(bottomHint, 120, 198);
    }

    function drawMenuScreen(p) {
      const items = getMenuItems();
      const n = items.length;
      const cur = st.menuIdx % n;
      const prev = (cur + n - 1) % n;
      const next = (cur + 1) % n;
      const curItem = items[cur];
      const acc = p[curItem.accent] || p.accent;

      drawCarouselShell(p, tr().menuTitle, acc, cur, n, st.uiT - st.menuActivityT, 10, tr().btnOk);

      const drawSideRow = (item, y) => {
        roundRect(40, y - 13, 166, 26, 6);
        ctx.fillStyle = p.surface; ctx.fill();
        ctx.strokeStyle = p.ringDark; ctx.lineWidth = 1; ctx.stroke();
        drawMenuIcon(item.icon, 55, y, p.textDim);
        ctx.fillStyle = p.textDim;
        ctx.font = '500 10px "Geist", sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(item.label, 68, y + 0.5);
      };

      drawSideRow(items[prev], 78);

      // Active centered bold card
      roundRect(28, 102, 192, 40, 8);
      ctx.fillStyle = curItem.accent === 'bomb' ? p.alertBg : p.accentSoft;
      ctx.fill();
      ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.stroke();
      roundRect(28, 106, 5, 32, 2);
      ctx.fillStyle = acc; ctx.fill();
      drawMenuIcon(curItem.icon, 44, 122, acc);
      ctx.fillStyle = p.text;
      ctx.font = '700 12px "Geist", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(curItem.label, 58, 122.5);

      drawSideRow(items[next], 166);
    }

    function drawPingDistScreen(p) {
      const n = PING_PRESETS.length;
      const cur = st.pingDistIdx;
      drawCarouselShell(p, tr().pingTitle, p.bomb, cur, n, st.uiT - st.pingActivityT, 4.5, tr().pingHint);

      // Overwrite sub-header with frozen heading
      ctx.fillStyle = p.bg;
      ctx.fillRect(72, 47, 96, 14);
      const hInt = ((Math.round(st.lockedHeading) % 360) + 360) % 360;
      ctx.fillStyle = p.textDim;
      ctx.font = '500 8px "Geist Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`HDG ${String(hInt).padStart(3, '0')} DEG`, 120, 54);

      if (cur > 0) {
        roundRect(56, 65, 132, 26, 6);
        ctx.fillStyle = p.surface; ctx.fill();
        ctx.strokeStyle = p.ringDark; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = p.textDim; ctx.font = '600 11px "Geist Mono", monospace';
        ctx.fillText(PING_PRESETS[cur - 1].label, 122, 78);
      }

      // Active distance card
      roundRect(34, 102, 176, 40, 8);
      ctx.fillStyle = p.alertBg; ctx.fill();
      ctx.strokeStyle = p.bomb; ctx.lineWidth = 1.5; ctx.stroke();
      roundRect(34, 106, 5, 32, 2); ctx.fillStyle = p.bomb; ctx.fill();
      drawMenuIcon('target', 56, 122, p.bomb);

      ctx.fillStyle = p.text;
      ctx.font = '700 18px "Geist Mono", monospace';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(PING_PRESETS[cur].label, 72, 123);

      ctx.fillStyle = p.bomb;
      ctx.font = '700 11px "Geist Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`+-${PING_PRESETS[cur].unc}m`, 200, 122);

      if (cur + 1 < n) {
        roundRect(56, 153, 132, 26, 6);
        ctx.fillStyle = p.surface; ctx.fill();
        ctx.strokeStyle = p.ringDark; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = p.textDim; ctx.font = '600 11px "Geist Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(PING_PRESETS[cur + 1].label, 122, 166);
      }
    }

    function drawConfigScreen(p) {
      const items = getConfigItems();
      const n = items.length;
      const cur = st.cfgIdx % n;
      const prev = (cur + n - 1) % n;
      const next = (cur + 1) % n;

      drawCarouselShell(p, tr().cfgTitle, p.medic, cur, n, st.uiT - st.menuActivityT, 10, tr().btnOk);

      const drawCfgSide = (item, y) => {
        roundRect(40, y - 13, 166, 26, 6);
        ctx.fillStyle = p.surface; ctx.fill();
        ctx.strokeStyle = p.ringDark; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = p.textDim; ctx.font = '500 9px "Geist", sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(item.label, 52, y + 0.5);
        if (item.val) {
          ctx.textAlign = 'right';
          ctx.font = '500 9px "Geist Mono", monospace';
          ctx.fillText(item.val, 198, y + 0.5);
        }
      };

      drawCfgSide(items[prev], 78);

      // Active row with value capsule
      const cItem = items[cur];
      roundRect(28, 102, 192, 40, 8);
      ctx.fillStyle = p.accentSoft; ctx.fill();
      ctx.strokeStyle = p.medic; ctx.lineWidth = 1.5; ctx.stroke();
      roundRect(28, 106, 5, 32, 2); ctx.fillStyle = p.medic; ctx.fill();

      ctx.fillStyle = p.text;
      ctx.font = '700 11px "Geist", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(cItem.label, 42, 122.5);

      if (cItem.val) {
        const vc = p[cItem.col] || p.accent;
        roundRect(166, 111, 46, 22, 5);
        ctx.fillStyle = p.surface; ctx.fill();
        ctx.strokeStyle = vc; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = vc;
        ctx.font = '700 9px "Geist Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(cItem.val, 189, 122.5);
      }

      drawCfgSide(items[next], 166);
    }

    function drawBrightnessScreen(p) {
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, 240, 240);

      // 270 deg 5-segment dial (exact match to drawBrightnessScreen)
      for (let i = 0; i < BRIGHTNESS_LEVELS.length; i++) {
        const a0 = ((135 + i * 55) * Math.PI) / 180;
        const a1 = ((135 + i * 55 + 48) * Math.PI) / 180;
        ctx.strokeStyle = i <= st.brightIdx ? p.tl : p.ringDark;
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(120, 120, 96, a0, a1); ctx.stroke();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = p.tl;
      ctx.font = '700 11px "Geist", sans-serif';
      ctx.fillText(tr().cfgBright, 120, 74);
      ctx.fillStyle = p.text;
      ctx.font = '700 32px "Geist Mono", monospace';
      ctx.fillText(`${BRIGHTNESS_LEVELS[st.brightIdx]}%`, 120, 122);
      ctx.fillStyle = p.textDim;
      ctx.font = '600 9px "Geist", sans-serif';
      ctx.fillText(tr().btnOk, 120, 186);
    }

    function drawThemeOrLangScreen(p, isTheme) {
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, 240, 240);
      ctx.strokeStyle = p.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(120, 120, 114, 0, Math.PI * 2); ctx.stroke();

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = p.accent;
      ctx.font = '700 11px "Geist", sans-serif';
      ctx.fillText(isTheme ? tr().cfgTheme : tr().cfgLang, 120, 56);

      const opts = isTheme ? ['TAC GREEN', 'AMBER DAY', 'NVG RED'] : ['ESPAÑOL (ES)', 'ENGLISH (EN)'];
      const activeIdx = isTheme ? st.themeIdx : (st.lang === 'ES' ? 0 : 1);

      opts.forEach((lbl, i) => {
        const y = isTheme ? (96 + i * 32) : (106 + i * 38);
        const on = i === activeIdx;
        roundRect(42, y - 13, 156, 26, 7);
        ctx.fillStyle = on ? p.accentSoft : p.surface; ctx.fill();
        ctx.strokeStyle = on ? p.accent : p.ringDark; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke();
        ctx.fillStyle = on ? p.text : p.textDim;
        ctx.font = `${on ? '700' : '500'} 11px "Geist", sans-serif`;
        ctx.fillText(lbl, 120, y + 0.5);
      });

      ctx.fillStyle = p.textDim;
      ctx.font = '600 9px "Geist", sans-serif';
      ctx.fillText(tr().btnOk, 120, 198);
    }

    function drawCalibrationScreen(p) {
      const pct = Math.min(100, Math.round(((st.uiT - st.calStartT) / 3.0) * 100));
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, 240, 240);
      ctx.strokeStyle = p.ringDark; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(120, 120, 96, 0, Math.PI * 2); ctx.stroke();
      drawRingArc(96, 8, (pct / 100) * 360, p.medic);

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = p.medic; ctx.font = '700 11px "Geist", sans-serif';
      ctx.fillText(tr().calTitle, 120, 82);
      ctx.fillStyle = p.text; ctx.font = '700 28px "Geist Mono", monospace';
      ctx.fillText(`${pct}%`, 120, 120);
      ctx.fillStyle = p.textDim; ctx.font = '500 9px "Geist", sans-serif';
      ctx.fillText(tr().calSub, 120, 156);
    }

    function drawInfoLedgerScreen(p, title, rows) {
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, 240, 240);
      ctx.strokeStyle = p.ringOuter; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(120, 120, 114, 0, Math.PI * 2); ctx.stroke();

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = p.accent; ctx.font = '700 11px "Geist", sans-serif';
      ctx.fillText(title, 120, 42);

      rows.forEach(([k, v], i) => {
        const y = 74 + i * 24;
        ctx.textAlign = 'left'; ctx.fillStyle = p.textDim;
        ctx.font = '500 9px "Geist", sans-serif';
        ctx.fillText(k, 42, y);
        ctx.textAlign = 'right'; ctx.fillStyle = p.text;
        ctx.font = '700 10px "Geist Mono", monospace';
        ctx.fillText(v, 198, y);
      });

      ctx.textAlign = 'center'; ctx.fillStyle = p.textDim;
      ctx.font = '600 9px "Geist", sans-serif';
      ctx.fillText(tr().btnOk, 120, 198);
    }

    function drawProvisioningScreen(p) {
      const pr = st.provision;
      if (!pr) return;
      const pct = Math.max(0, Math.min(100, Math.round(pr.progress * 100)));
      const done = pr.phase === 'DONE';
      const acc = done ? p.accent : (pct >= 55 ? p.medic : p.north);

      ctx.fillStyle = '#070a09';
      ctx.fillRect(0, 0, 240, 240);

      // Subtle animated tile-grid scan during map download phase (55..94%)
      if (pct >= 50 && !done) {
        ctx.save();
        ctx.strokeStyle = 'rgba(92, 225, 255, 0.14)';
        ctx.lineWidth = 0.7;
        for (let g = 36; g <= 204; g += 18) {
          ctx.beginPath(); ctx.moveTo(g, 36); ctx.lineTo(g, 204); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(36, g); ctx.lineTo(204, g); ctx.stroke();
        }
        const scanY = 44 + ((pr.progress * 3.4) % 1) * 152;
        const grad = ctx.createLinearGradient(0, scanY - 18, 0, scanY + 6);
        grad.addColorStop(0, 'rgba(92, 225, 255, 0)');
        grad.addColorStop(1, 'rgba(92, 225, 255, 0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(28, scanY - 18, 184, 24);
        ctx.restore();
      }

      // Outer progress ring track + live transfer arc
      ctx.strokeStyle = p.ringDark;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(120, 120, 108, 0, Math.PI * 2); ctx.stroke();
      drawRingArc(108, 6, (pct / 100) * 360, acc);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Top source label
      ctx.fillStyle = acc;
      ctx.font = '700 9px "Geist Mono", monospace';
      ctx.fillText('AIRSOFTHQ.NET · USB-C', 120, 56);

      if (done) {
        // Green confirmation checkmark circle
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(120, 104, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(110, 104);
        ctx.lineTo(117, 112);
        ctx.lineTo(131, 96);
        ctx.stroke();

        ctx.fillStyle = p.text;
        ctx.font = '700 12px "Geist", sans-serif';
        ctx.fillText('PARTIDA CARGADA', 120, 145);
        ctx.fillStyle = p.accent;
        ctx.font = '600 9px "Geist Mono", monospace';
        ctx.fillText(`${pr.cfg.callsign} · ${pr.cfg.shortMap}`, 120, 164);
        ctx.fillStyle = p.textDim;
        ctx.font = '500 8px "Geist Mono", monospace';
        ctx.fillText(`DESANGRE ${formatMMSS(pr.cfg.bleedoutSec)}`, 120, 180);
      } else {
        // Stage title + large percentage + live telemetry bytes
        let stageTitle = 'CONECTANDO VISOR';
        let detail = 'PROVISION_MATCH JSON';
        if (pct >= 22 && pct < 55) {
          stageTitle = 'GUARDANDO NVS';
          detail = `${pr.cfg.callsign} · DESANGRE ${formatMMSS(pr.cfg.bleedoutSec)}`;
        } else if (pct >= 55) {
          stageTitle = 'CARGANDO MAPA';
          const mapFrac = Math.min(1, (pct - 55) / 42);
          const kbNow = Math.round(pr.cfg.mapKb * mapFrac);
          detail = `${pr.cfg.shortMap} · ${kbNow}/${pr.cfg.mapKb} KB`;
        }

        ctx.fillStyle = p.text;
        ctx.font = '700 11px "Geist", sans-serif';
        ctx.fillText(stageTitle, 120, 86);

        ctx.fillStyle = acc;
        ctx.font = '700 32px "Geist Mono", monospace';
        ctx.fillText(`${pct}%`, 120, 124);

        roundRect(42, 152, 156, 22, 6);
        ctx.fillStyle = 'rgba(12, 18, 16, 0.9)';
        ctx.fill();
        ctx.strokeStyle = p.ringOuter;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = p.text;
        ctx.font = '600 8px "Geist Mono", monospace';
        ctx.fillText(detail, 120, 163.5);
      }
    }

    function drawChargeScreen(p, notice) {
      ctx.fillStyle = '#070908';
      ctx.fillRect(0, 0, 240, 240);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (notice) {
        ctx.strokeStyle = p.tl; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(120, 120, 112, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = p.tl; ctx.font = '700 13px "Geist", sans-serif';
        ctx.fillText(tr().chargeNotice1, 120, 106);
        ctx.fillStyle = p.text; ctx.font = '600 10px "Geist Mono", monospace';
        ctx.fillText(tr().chargeNotice2, 120, 130);
      } else {
        // Low-power charge screen
        roundRect(98, 66, 44, 62, 5);
        ctx.strokeStyle = p.accent; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = p.accent; ctx.fillRect(111, 60, 18, 6);
        const fillH = Math.round((54 * st.stats.battery) / 100);
        ctx.fillRect(102, 124 - fillH, 36, fillH);
        ctx.fillStyle = p.text; ctx.font = '700 16px "Geist Mono", monospace';
        ctx.fillText(`${st.stats.battery}%`, 120, 148);
        ctx.fillStyle = p.textDim; ctx.font = '500 9px "Geist", sans-serif';
        ctx.fillText(tr().chargeActive, 120, 168);
        ctx.fillText(tr().chargeExit, 120, 190);
      }
    }

    function draw() {
      const p = pal();
      ctx.save();
      ctx.clearRect(0, 0, 480, 480);
      ctx.scale(2, 2);

      // Circular screen clip (240x240 display)
      ctx.beginPath();
      ctx.arc(120, 120, 120, 0, Math.PI * 2);
      ctx.clip();

      if (st.view === 'RADAR') drawRadarScreen(p);
      else if (st.view === 'MENU') drawMenuScreen(p);
      else if (st.view === 'PING_DIST') drawPingDistScreen(p);
      else if (st.view === 'CONFIG') drawConfigScreen(p);
      else if (st.view === 'BRIGHTNESS') drawBrightnessScreen(p);
      else if (st.view === 'THEME') drawThemeOrLangScreen(p, true);
      else if (st.view === 'LANGUAGE') drawThemeOrLangScreen(p, false);
      else if (st.view === 'CALIBRATION') drawCalibrationScreen(p);
      else if (st.view === 'PROVISIONING') drawProvisioningScreen(p);
      else if (st.view === 'STATS') {
        drawInfoLedgerScreen(p, tr().statsTitle, [
          ['CALLSIGN', `#01 ${st.match.callsign} (${st.match.role})`],
          ['ESCUADRA', st.match.squadLabel],
          ['DESANGRE', formatMMSS(st.match.bleedoutSec)],
          ['VIDAS', `${st.status === 'ELIMINATED' ? 0 : 1 + st.healsLeft}`],
          ['BATERIA', `${st.stats.battery}%`]
        ]);
      } else if (st.view === 'SYS_INFO') {
        drawInfoLedgerScreen(p, tr().sysTitle, [
          ['FIRMWARE', 'TARS v1.0.0'],
          ['MAPA', st.match.shortMap],
          ['RX RSSI', `${st.stats.rssi} dBm`],
          ['GNSS', st.match.mapType === 'CQB' ? 'INDOOR MAP' : 'FIX 3D OK'],
          ['BRUJULA', 'CALIBRADA']
        ]);
      } else if (st.view === 'CHARGE_NOTICE') drawChargeScreen(p, true);
      else if (st.view === 'CHARGE_ACTIVE') drawChargeScreen(p, false);

      // Hold-progress ring around bezel during long press
      if (st.holdPct > 0) {
        drawRingArc(116, 5, (st.holdPct / 100) * 360, p.medic);
      }

      // Live PWM brightness simulation overlay (when brightness < 100%)
      const bPct = BRIGHTNESS_LEVELS[st.brightIdx];
      if (bPct < 100 && st.view !== 'CHARGE_ACTIVE') {
        ctx.fillStyle = `rgba(0, 0, 0, ${((100 - bPct) * 0.0068).toFixed(3)})`;
        ctx.fillRect(0, 0, 240, 240);
      }

      ctx.restore();

      // Mirror live screen to the AirsoftHQ.net Provisioning console preview canvas if present
      const provCanvas = document.getElementById('prov-radar');
      if (provCanvas && provCanvas.getContext) {
        const pCtx = provCanvas.getContext('2d');
        pCtx.clearRect(0, 0, provCanvas.width, provCanvas.height);
        pCtx.drawImage(canvas, 0, 0, provCanvas.width, provCanvas.height);
      }
    }

    // --- Main update loop (pauses cleanly when user clicks Pausar or off-screen) ---
    let lastTs = performance.now();
    let userPaused = reducedMotion;

    // --- Ambient wide-field satellite + topographic relief radar behind Hero ---
    const bgCtx = heroBgCanvas && heroBgCanvas.getContext ? heroBgCanvas.getContext('2d') : null;

    // Multi-color squadmates, allied squad & tactical objectives positioned in guaranteed visible zones
    // (prefX/prefY guide quadrant balance; actual anchors avoid .hero__copy and .radar-stage on desktop & mobile)
    const bgEntities = [
      { label: 'VIP',      sub: 'TL',    kind: 'tl',      prefX: 0.72, prefY: 0.08, mobilePri: 1, drift: 7,  spd: 0.42, ph: 0.3, col: '#eab955', lit: 0.72, rssi: -71, distM: 28 },
      { label: 'DOC',      sub: 'MED',   kind: 'med',     prefX: 0.14, prefY: 0.14, mobilePri: 2, drift: 7,  spd: 0.36, ph: 1.5, col: '#5ce1ff', lit: 0.68, rssi: -73, distM: 42 },
      { label: 'GHO',      sub: 'ALFA',  kind: 'squad',   prefX: 0.32, prefY: 0.86, mobilePri: 3, drift: 8,  spd: 0.39, ph: 2.7, col: '#4de07d', lit: 0.68, rssi: -76, distM: 54 },
      { label: 'OBJ-A',    sub: 'ZONA',  kind: 'obj',     prefX: 0.36, prefY: 0.12, mobilePri: 4, drift: 0,  spd: 0.0,  ph: 0.0, col: '#eab955', lit: 0.76 },
      { label: 'CONTACTO', sub: '40M',   kind: 'ping',    prefX: 0.12, prefY: 0.84, mobilePri: 5, drift: 0,  spd: 0.0,  ph: 0.0, col: '#f06914', lit: 0.88 },
      { label: 'KAI',      sub: 'BRAVO', kind: 'ally',    prefX: 0.82, prefY: 0.92, mobilePri: 6, drift: 7,  spd: 0.33, ph: 0.8, col: '#54bed8', lit: 0.64, rssi: -82, distM: 76 },
      { label: 'NAV',      sub: 'ALFA',  kind: 'squad',   prefX: 0.56, prefY: 0.92, mobilePri: 7, drift: 7,  spd: 0.37, ph: 4.9, col: '#4de07d', lit: 0.66, rssi: -79, distM: 61 },
      { label: 'OBJ-B',    sub: 'EXTR',  kind: 'extract', prefX: 0.92, prefY: 0.10, mobilePri: 8, drift: 0,  spd: 0.0,  ph: 0.0, col: '#5ce1ff', lit: 0.74 },
      { label: 'SOL',      sub: 'BRAVO', kind: 'ally',    prefX: 0.24, prefY: 0.22, mobilePri: 9, drift: 6,  spd: 0.35, ph: 3.9, col: '#54bed8', lit: 0.62, rssi: -84, distM: 83 },
      { label: 'REX',      sub: 'BAJA',  kind: 'dead',    prefX: 0.44, prefY: 0.82, mobilePri: 10, drift: 2, spd: 0.18, ph: 1.9, col: '#bcc4c6', lit: 0.68, rssi: -88, distM: 92 }
    ];

    let bgLayoutKey = '';

    function getBgAvoidRects(heroRect) {
      const rects = [];
      const addRect = (el, padX, padY) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        rects.push({
          x0: r.left - heroRect.left - padX,
          y0: r.top - heroRect.top - padY,
          x1: r.right - heroRect.left + padX,
          y1: r.bottom - heroRect.top + padY
        });
      };
      // Measure individual copy blocks so open space next to short headlines/buttons stays usable
      const copyEl = document.querySelector('.hero__copy');
      if (copyEl) {
        const kids = copyEl.children;
        if (kids && kids.length) {
          for (const kid of kids) addRect(kid, 12, 8);
        } else {
          addRect(copyEl, 12, 10);
        }
      }
      addRect(stageEl, 14, 12);
      return rects;
    }

    function layoutBgEntities(cssW, cssH, force = false) {
      if (!heroBgCanvas || cssW < 200 || cssH < 200) return;
      const key = `${Math.round(cssW)}x${Math.round(cssH)}`;
      if (!force && key === bgLayoutKey) return;
      bgLayoutKey = key;

      const heroRect = heroBgCanvas.getBoundingClientRect();
      const avoidRects = getBgAvoidRects(heroRect);
      const isNarrow = cssW < 640;
      const isTablet = cssW >= 640 && cssW < 1024;
      const maxVisible = isNarrow ? 6 : (isTablet ? 8 : bgEntities.length);
      const minSep = isNarrow ? 72 : (isTablet ? 84 : 96);

      const boxHitsAny = (box) => {
        for (const r of avoidRects) {
          if (box.x0 < r.x1 && box.x1 > r.x0 && box.y0 < r.y1 && box.y1 > r.y0) return true;
        }
        return false;
      };

      const makeEntityBox = (x, y, labelSide, labelW) => (
        labelSide === 'left'
          ? { x0: x - labelW - 12, y0: y - 13, x1: x + 12, y1: y + 14 }
          : { x0: x - 12, y0: y - 13, x1: x + labelW + 12, y1: y + 14 }
      );

      // Generate candidate positions across the entire visible hero canvas
      const stepX = isNarrow ? 22 : 30;
      const stepY = isNarrow ? 16 : 20;
      const marginTop = 20;
      const marginBot = 24;
      const marginSide = 14;
      const candidates = [];

      for (let y = marginTop; y <= cssH - marginBot; y += stepY) {
        for (let x = marginSide + 8; x <= cssW - marginSide - 8; x += stepX) {
          const preferLeft = x > cssW - 96;
          const sides = preferLeft ? ['left', 'right'] : ['right', 'left'];
          for (const side of sides) {
            const box = makeEntityBox(x, y, side, 62);
            if (box.x0 < marginSide || box.x1 > cssW - marginSide) continue;
            if (box.y0 < 10 || box.y1 > cssH - 12) continue;
            if (!boxHitsAny(box)) {
              candidates.push({ x, y, side });
              break;
            }
          }
        }
      }

      // Reset all entities before greedy farthest-point assignment
      for (const e of bgEntities) {
        e.visible = false;
        e.ax = 0;
        e.ay = 0;
        e.labelSide = 'right';
        e.safeDrift = 0;
      }

      if (candidates.length === 0) return;

      const placed = [];
      const ordered = [...bgEntities].sort((a, b) => a.mobilePri - b.mobilePri);

      for (const e of ordered) {
        if (placed.length >= maxVisible) break;
        const labelW = Math.max(42, Math.max(e.label.length, e.sub.length) * 6.8 + 8);
        const targetX = e.prefX * cssW;
        const targetY = e.prefY * cssH;

        let best = null;
        let bestScore = -Infinity;

        for (const c of candidates) {
          const box = makeEntityBox(c.x, c.y, c.side, labelW);
          if (box.x0 < marginSide || box.x1 > cssW - marginSide || boxHitsAny(box)) continue;

          let minD = Infinity;
          for (const p of placed) {
            const d = Math.hypot(c.x - p.x, c.y - p.y);
            if (d < minD) minD = d;
          }
          if (placed.length > 0 && minD < minSep) continue;

          const prefDist = Math.hypot(c.x - targetX, c.y - targetY);
          const spreadBonus = placed.length === 0 ? 0 : Math.min(minD, 260) * 1.15;
          const score = spreadBonus - prefDist * 0.55;
          if (score > bestScore) {
            bestScore = score;
            best = c;
          }
        }

        if (!best) continue;

        // Compute maximum safe patrol drift that never enters avoidRects or clips edges
        let safeD = e.drift || 0;
        if (safeD > 0) {
          while (safeD > 1) {
            const testBox = makeEntityBox(best.x, best.y, best.side, labelW);
            const padded = {
              x0: testBox.x0 - safeD,
              y0: testBox.y0 - safeD,
              x1: testBox.x1 + safeD,
              y1: testBox.y1 + safeD
            };
            if (
              padded.x0 >= marginSide &&
              padded.x1 <= cssW - marginSide &&
              padded.y0 >= 10 &&
              padded.y1 <= cssH - 12 &&
              !boxHitsAny(padded)
            ) {
              break;
            }
            safeD -= 1.5;
          }
          if (safeD < 1.5) safeD = 0;
        }

        e.visible = true;
        e.ax = best.x;
        e.ay = best.y;
        e.labelSide = best.side;
        e.safeDrift = safeD;
        placed.push(best);
      }
    }

    // --- Hero Squad RX Overlay (RF wave + emerging teammate mini-visors with firmware toasts) ---
    const rxCtx = heroRxCanvas && heroRxCanvas.getContext ? heroRxCanvas.getContext('2d') : null;
    let activeBroadcast = null; // { kind, title, detail, color, startMs, durationMs, originX, originY, receivers: [...] }
    let rxCanvasDirty = false;

    function resizeHeroRx() {
      if (!heroRxCanvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = heroRxCanvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width * dpr));
      const nh = Math.max(1, Math.round(rect.height * dpr));
      if (heroRxCanvas.width !== nw || heroRxCanvas.height !== nh) {
        heroRxCanvas.width = nw;
        heroRxCanvas.height = nh;
      }
    }

    function getHeroAvoidRects(heroRect) {
      const rects = [];
      const pad = 16;
      const copyEl = document.querySelector('.hero__copy');
      if (copyEl) {
        const r = copyEl.getBoundingClientRect();
        rects.push({
          x0: r.left - heroRect.left - pad,
          y0: r.top - heroRect.top - pad,
          x1: r.right - heroRect.left + pad,
          y1: r.bottom - heroRect.top + pad
        });
      }
      if (stageEl) {
        const r = stageEl.getBoundingClientRect();
        rects.push({
          x0: r.left - heroRect.left - pad,
          y0: r.top - heroRect.top - pad,
          x1: r.right - heroRect.left + pad,
          y1: r.bottom - heroRect.top + pad
        });
      }
      return rects;
    }

    function circleHitsRect(cx, cy, r, rect) {
      const nx = Math.max(rect.x0, Math.min(cx, rect.x1));
      const ny = Math.max(rect.y0, Math.min(cy, rect.y1));
      return Math.hypot(cx - nx, cy - ny) < r;
    }

    function computeSafeVisorSpot(dotX, dotY, w, h, avoidRects, usedSpots, vr) {
      const marginX = vr + 18;
      const marginTop = vr + 34;
      const marginBot = vr + 18;

      const clampX = (x) => Math.max(marginX, Math.min(w - marginX, x));
      const clampY = (y) => Math.max(marginTop, Math.min(h - marginBot, y));

      // Generate local ring candidates around the teammate dot + clean perimeter slots
      const candidates = [];
      const radii = [vr + 26, vr + 64, vr + 108];
      for (const rad of radii) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          candidates.push([clampX(dotX + Math.cos(a) * rad), clampY(dotY + Math.sin(a) * rad)]);
        }
      }
      // Open perimeter anchors around Hero copy & radar stage
      const perim = [
        [w * 0.14, h * 0.16], [w * 0.34, h * 0.15], [w * 0.52, h * 0.14],
        [w * 0.88, h * 0.14], [w * 0.14, h * 0.84], [w * 0.36, h * 0.85],
        [w * 0.52, h * 0.86], [w * 0.88, h * 0.86], [w * 0.08, h * 0.50],
        [w * 0.93, h * 0.50]
      ];
      for (const [px, py] of perim) candidates.push([clampX(px), clampY(py)]);

      let best = null;
      let bestScore = Infinity;

      for (const [cx, cy] of candidates) {
        let penalty = 0;
        for (const rect of avoidRects) {
          if (circleHitsRect(cx, cy, vr + 8, rect)) penalty += 10000;
        }
        for (const u of usedSpots) {
          const d = Math.hypot(cx - u.vx, cy - u.vy);
          if (d < vr * 2.45) penalty += 6000;
        }
        const score = penalty + Math.hypot(cx - dotX, cy - dotY);
        if (score < bestScore) {
          bestScore = score;
          best = { vx: cx, vy: cy };
        }
      }
      return best || { vx: clampX(dotX), vy: clampY(dotY) };
    }

    function triggerSquadBroadcast(kind, title, detail, color) {
      if (!heroRxCanvas || !heroBgCanvas) return;
      drawHeroBg(0);
      resizeHeroRx();

      const heroEl = heroRxCanvas.parentElement;
      if (!heroEl) return;
      const heroRect = heroEl.getBoundingClientRect();
      const w = heroRect.width;
      const h = heroRect.height;
      if (w < 420 || h < 280) return;

      // Origin = center of the user's main circular TARS bezel
      const bezelEl = document.querySelector('.radar-bezel');
      let originX = w * 0.65;
      let originY = h * 0.5;
      if (bezelEl) {
        const br = bezelEl.getBoundingClientRect();
        originX = br.left - heroRect.left + br.width / 2;
        originY = br.top - heroRect.top + br.height / 2;
      }

      // Pick alive teammate receivers (prioritize DOC for MEDIC, GHO/NAV/KAI for SUPPORT/PING)
      const priority =
        kind === 'MEDIC' ? ['DOC', 'GHO', 'NAV', 'KAI', 'SOL'] :
        kind === 'SUPPORT' ? ['GHO', 'NAV', 'KAI', 'DOC', 'SOL'] :
        kind === 'PING' ? ['DOC', 'GHO', 'KAI', 'NAV', 'SOL'] :
        ['DOC', 'GHO', 'NAV'];

      const maxCount = w >= 1120 ? 3 : (w >= 760 ? 2 : 1);
      const avoidRects = getHeroAvoidRects(heroRect);
      const vr = w >= 1120 ? 48 : 42;
      const usedSpots = [];
      const receivers = [];

      for (const lbl of priority) {
        if (receivers.length >= maxCount) break;
        const ent = bgEntities.find((e) => e.label === lbl && e.visible !== false);
        if (!ent || typeof ent.px !== 'number') continue;

        const spot = computeSafeVisorSpot(ent.px, ent.py, w, h, avoidRects, usedSpots, vr);
        usedSpots.push(spot);

        const distFromOrigin = Math.hypot(ent.px - originX, ent.py - originY);
        const delayMs = reducedMotion ? 0 : Math.round(130 + (distFromOrigin / Math.max(w, h)) * 420);

        // Customize detail per teammate (e.g. DOC sees distance + medic priority)
        let rxTitle = title;
        let rxDetail = detail;
        if (kind === 'MEDIC') {
          rxTitle = ent.kind === 'med' ? 'MEDICO !' : 'HERIDO';
          rxDetail = `${st.match.callsign} · ${ent.distM || 45}m`;
        } else if (kind === 'SUPPORT') {
          rxTitle = 'APOYO TL';
          rxDetail = `${st.match.callsign} · ${ent.distM || 52}m`;
        }

        receivers.push({
          ent,
          vx: spot.vx,
          vy: spot.vy,
          vr,
          delayMs,
          rxTitle,
          rxDetail
        });
      }

      activeBroadcast = {
        kind,
        title,
        detail,
        color,
        startMs: performance.now(),
        durationMs: kind === 'ALIVE' ? 3600 : 5600,
        originX,
        originY,
        receivers
      };
    }

    function drawMiniVisorCard(ctx2, rec, bc, scale, alpha, pulseT) {
      const { ent, vx, vy, vr, rxTitle, rxDetail } = rec;
      const dotX = ent.px;
      const dotY = ent.py;

      // Interpolate center slightly from teammate dot -> target visor position during emergence
      const cx = dotX + (vx - dotX) * Math.min(1, scale);
      const cy = dotY + (vy - dotY) * Math.min(1, scale);
      const r = vr * Math.max(0.05, scale);

      ctx2.save();
      ctx2.globalAlpha = alpha;

      // 1. Live glowing tether line from teammate's dot on the map to the emerged mini-visor
      const angToVisor = Math.atan2(cy - dotY, cx - dotX);
      const edgeX = cx - Math.cos(angToVisor) * (r + 4);
      const edgeY = cy - Math.sin(angToVisor) * (r + 4);
      const dist = Math.hypot(cx - dotX, cy - dotY);

      if (dist > r + 10) {
        ctx2.strokeStyle = bc.color;
        ctx2.globalAlpha = alpha * 0.72;
        ctx2.lineWidth = 1.4;
        ctx2.setLineDash([4, 3]);
        ctx2.beginPath();
        ctx2.moveTo(dotX, dotY);
        ctx2.lineTo(edgeX, edgeY);
        ctx2.stroke();
        ctx2.setLineDash([]);

        // Glowing RX anchor ring directly on the teammate's dot
        ctx2.globalAlpha = alpha;
        ctx2.fillStyle = bc.color;
        ctx2.beginPath();
        ctx2.arc(dotX, dotY, 4.2, 0, Math.PI * 2);
        ctx2.fill();

        const pingR = 7 + ((pulseT * 18) % 14);
        ctx2.strokeStyle = bc.color;
        ctx2.globalAlpha = alpha * (1 - (pingR - 7) / 14) * 0.85;
        ctx2.lineWidth = 1.5;
        ctx2.beginPath();
        ctx2.arc(dotX, dotY, pingR, 0, Math.PI * 2);
        ctx2.stroke();
        ctx2.globalAlpha = alpha;
      }

      // 2. Outer matte tactical hardware bezel with soft shadow
      ctx2.save();
      ctx2.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx2.shadowBlur = 18;
      ctx2.shadowOffsetY = 6;
      ctx2.fillStyle = '#14171a';
      ctx2.beginPath();
      ctx2.arc(cx, cy, r + 4.5, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.restore();

      ctx2.strokeStyle = 'rgba(240, 232, 218, 0.22)';
      ctx2.lineWidth = 1.1;
      ctx2.beginPath();
      ctx2.arc(cx, cy, r + 4.5, 0, Math.PI * 2);
      ctx2.stroke();

      // 3. Clipped circular mini-screen
      ctx2.save();
      ctx2.beginPath();
      ctx2.arc(cx, cy, r, 0, Math.PI * 2);
      ctx2.clip();

      // Dark radar background
      ctx2.fillStyle = '#080e0a';
      ctx2.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Mini concentric radar rings + crosshair
      ctx2.strokeStyle = 'rgba(77, 224, 125, 0.22)';
      ctx2.lineWidth = 0.85;
      ctx2.beginPath(); ctx2.arc(cx, cy, r * 0.45, 0, Math.PI * 2); ctx2.stroke();
      ctx2.beginPath(); ctx2.arc(cx, cy, r * 0.82, 0, Math.PI * 2); ctx2.stroke();
      ctx2.beginPath();
      ctx2.moveTo(cx - r, cy); ctx2.lineTo(cx + r, cy);
      ctx2.moveTo(cx, cy - r); ctx2.lineTo(cx, cy + r);
      ctx2.stroke();

      // Blinking sender blip in actual direction of player's visor
      const angSender = Math.atan2(bc.originY - dotY, bc.originX - dotX);
      const sx = cx + Math.cos(angSender) * (r * 0.62);
      const sy = cy + Math.sin(angSender) * (r * 0.62);
      const blink = 0.5 + 0.5 * Math.sin(pulseT * 10);
      ctx2.fillStyle = bc.color;
      ctx2.globalAlpha = alpha * (0.45 + 0.55 * blink);
      ctx2.beginPath(); ctx2.arc(sx, sy, 3.6 * scale, 0, Math.PI * 2); ctx2.fill();
      ctx2.globalAlpha = alpha;

      // Teammate center chevron
      ctx2.fillStyle = '#f2f4f0';
      ctx2.beginPath();
      ctx2.moveTo(cx, cy - 4 * scale);
      ctx2.lineTo(cx + 3 * scale, cy + 3.5 * scale);
      ctx2.lineTo(cx, cy + 1.5 * scale);
      ctx2.lineTo(cx - 3 * scale, cy + 3.5 * scale);
      ctx2.closePath();
      ctx2.fill();

      // Pulsing alert border ring inside the mini-visor
      const ringPulse = 0.45 + 0.55 * Math.abs(Math.sin(pulseT * 5.2));
      ctx2.strokeStyle = bc.color;
      ctx2.globalAlpha = alpha * ringPulse;
      ctx2.lineWidth = 3.2;
      ctx2.beginPath();
      ctx2.arc(cx, cy, r - 1.6, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.globalAlpha = alpha;

      // Firmware Toast Pill centered inside mini-visor (scaled cleanly)
      if (scale > 0.35) {
        const tw = r * 1.68;
        const th = r * 0.72;
        const tx = cx - tw / 2;
        const ty = cy - th / 2;
        const trRad = 6 * scale;

        ctx2.beginPath();
        ctx2.moveTo(tx + trRad, ty);
        ctx2.arcTo(tx + tw, ty, tx + tw, ty + th, trRad);
        ctx2.arcTo(tx + tw, ty + th, tx, ty + th, trRad);
        ctx2.arcTo(tx, ty + th, tx, ty, trRad);
        ctx2.arcTo(tx, ty, tx + tw, ty, trRad);
        ctx2.closePath();
        ctx2.fillStyle = 'rgba(8, 12, 11, 0.94)';
        ctx2.fill();
        ctx2.strokeStyle = bc.color;
        ctx2.lineWidth = 1.4;
        ctx2.stroke();

        ctx2.textAlign = 'center';
        ctx2.textBaseline = 'middle';
        ctx2.fillStyle = bc.color;
        ctx2.font = `700 ${Math.max(8, Math.round(10.5 * scale))}px "Geist", sans-serif`;
        ctx2.fillText(rxTitle, cx, cy - th * 0.17);

        ctx2.fillStyle = '#f2f4f0';
        ctx2.font = `600 ${Math.max(7, Math.round(8.8 * scale))}px "Geist Mono", monospace`;
        ctx2.fillText(rxDetail, cx, cy + th * 0.21);
      }

      ctx2.restore(); // end circular clip

      // 4. Crisp teammate badge perched above the mini-visor bezel (e.g. DOC · MED · -73dBm)
      if (scale > 0.55) {
        const badgeText = `${ent.label} · ${ent.sub} · ${ent.rssi || -76}dBm`;
        ctx2.font = '600 9.5px "Geist Mono", monospace';
        const bw = ctx2.measureText(badgeText).width + 18;
        const bh = 18;
        const bx0 = cx - bw / 2;
        const by0 = cy - r - bh - 8;

        ctx2.beginPath();
        ctx2.moveTo(bx0 + 9, by0);
        ctx2.arcTo(bx0 + bw, by0, bx0 + bw, by0 + bh, 9);
        ctx2.arcTo(bx0 + bw, by0 + bh, bx0, by0 + bh, 9);
        ctx2.arcTo(bx0, by0 + bh, bx0, by0, 9);
        ctx2.arcTo(bx0, by0, bx0 + bw, by0, 9);
        ctx2.closePath();
        ctx2.fillStyle = 'rgba(13, 15, 16, 0.92)';
        ctx2.fill();
        ctx2.strokeStyle = bc.color;
        ctx2.lineWidth = 1;
        ctx2.stroke();

        // Tiny status LED dot
        ctx2.fillStyle = bc.color;
        ctx2.beginPath();
        ctx2.arc(bx0 + 8, by0 + bh / 2, 2.5, 0, Math.PI * 2);
        ctx2.fill();

        ctx2.textAlign = 'left';
        ctx2.textBaseline = 'middle';
        ctx2.fillStyle = '#f2f4f0';
        ctx2.fillText(badgeText, bx0 + 14, by0 + bh / 2 + 0.5);
      }

      ctx2.restore();
    }

    function drawHeroRxOverlay(nowMs) {
      if (!rxCtx || !heroRxCanvas) return;
      resizeHeroRx();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = heroRxCanvas.width / dpr;
      const h = heroRxCanvas.height / dpr;

      rxCtx.save();
      rxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rxCtx.clearRect(0, 0, w, h);

      if (!activeBroadcast) {
        rxCtx.restore();
        return;
      }

      const bc = activeBroadcast;
      const elapsed = Math.max(0, nowMs - bc.startMs);
      if (elapsed >= bc.durationMs) {
        activeBroadcast = null;
        rxCanvasDirty = false;
        rxCtx.restore();
        return;
      }
      rxCanvasDirty = true;

      // 1. Expanding 868 MHz RF transmission wave radiating from the user's radar bezel
      const waveDur = 950;
      if (elapsed < waveDur && !reducedMotion) {
        const wf = elapsed / waveDur;
        const maxWaveR = Math.hypot(w, h) * 0.78;
        const wr = 40 + maxWaveR * (1 - Math.pow(1 - wf, 2.2));
        rxCtx.save();
        rxCtx.strokeStyle = bc.color;
        rxCtx.globalAlpha = (1 - wf) * 0.65;
        rxCtx.lineWidth = 2.4;
        rxCtx.beginPath();
        rxCtx.arc(bc.originX, bc.originY, wr, 0, Math.PI * 2);
        rxCtx.stroke();

        rxCtx.globalAlpha = (1 - wf) * 0.25;
        rxCtx.lineWidth = 1.2;
        rxCtx.beginPath();
        rxCtx.arc(bc.originX, bc.originY, Math.max(10, wr - 24), 0, Math.PI * 2);
        rxCtx.stroke();
        rxCtx.restore();
      }

      // 2. Emerging teammate mini-visors tethered to their live dots
      const pulseT = elapsed / 1000;
      for (const rec of bc.receivers) {
        const localMs = elapsed - rec.delayMs;
        if (localMs <= 0) continue;

        const remainMs = bc.durationMs - elapsed;
        let scale = 1;
        let alpha = 1;

        if (!reducedMotion && localMs < 360) {
          // Elastic easeOutBack pop-in from teammate dot
          const t = localMs / 360;
          const c1 = 1.70158;
          const c3 = c1 + 1;
          scale = Math.max(0.05, 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2));
          alpha = Math.min(1, t * 2.4);
        } else if (!reducedMotion && remainMs < 460) {
          const t = Math.max(0, remainMs / 460);
          scale = 0.25 + 0.75 * t;
          alpha = t;
        }

        drawMiniVisorCard(rxCtx, rec, bc, scale, alpha, pulseT);
      }

      rxCtx.restore();
    }

    // Procedural topographic elevation hills (Galicia ridges & contour isolines)
    const topoHills = [
      { fx: 0.22, fy: 0.28, rx: 0.20, ry: 0.14, rot: -0.35, levels: 5 },
      { fx: 0.78, fy: 0.24, rx: 0.24, ry: 0.16, rot:  0.42, levels: 6 },
      { fx: 0.56, fy: 0.78, rx: 0.28, ry: 0.17, rot: -0.18, levels: 5 },
      { fx: 0.16, fy: 0.76, rx: 0.18, ry: 0.13, rot:  0.55, levels: 4 }
    ];

    let bgSweepAng = -Math.PI / 2;

    function resizeHeroBg() {
      if (!heroBgCanvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = heroBgCanvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width * dpr));
      const nh = Math.max(1, Math.round(rect.height * dpr));
      if (heroBgCanvas.width !== nw || heroBgCanvas.height !== nh) {
        heroBgCanvas.width = nw;
        heroBgCanvas.height = nh;
      }
    }

    function drawHeroBg(dt) {
      if (!bgCtx || !heroBgCanvas) return;
      resizeHeroBg();
      const w = heroBgCanvas.width;
      const h = heroBgCanvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = w / dpr;
      const cssH = h / dpr;
      layoutBgEntities(cssW, cssH, false);

      const cx = w * 0.64;
      const cy = h * 0.52;
      const maxR = Math.hypot(w, h) * 0.58;

      if (dt > 0) {
        bgSweepAng = (bgSweepAng + dt * ((Math.PI * 2) / 14)) % (Math.PI * 2);
      }

      bgCtx.clearRect(0, 0, w, h);

      // 1. Real Galicia PNOA satellite map layer (clear dark tactical grade)
      if (satImgReady) {
        const scale = Math.max(w / satImg.width, h / satImg.height) * 1.06;
        const dw = satImg.width * scale;
        const dh = satImg.height * scale;
        bgCtx.save();
        bgCtx.globalAlpha = 0.54;
        bgCtx.filter = 'contrast(1.14) saturate(0.84) brightness(0.74)';
        bgCtx.drawImage(satImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
        bgCtx.filter = 'none';
        bgCtx.restore();
      }

      // 2. Topographic elevation relief contours (organic hillshade rings + elevation lines)
      bgCtx.save();
      for (const hill of topoHills) {
        const hx = w * hill.fx;
        const hy = h * hill.fy;
        for (let lv = 1; lv <= hill.levels; lv++) {
          const frac = lv / hill.levels;
          const rx = w * hill.rx * frac;
          const ry = h * hill.ry * frac;
          bgCtx.save();
          bgCtx.translate(hx, hy);
          bgCtx.rotate(hill.rot);
          // Subtle relief shading step
          bgCtx.fillStyle = `rgba(240, 224, 198, ${(0.012 * (1 - frac)).toFixed(4)})`;
          bgCtx.beginPath();
          bgCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          bgCtx.fill();
          // Crisp topographic isoline
          bgCtx.strokeStyle = lv % 2 === 0
            ? 'rgba(240, 232, 218, 0.14)'
            : 'rgba(240, 232, 218, 0.075)';
          bgCtx.lineWidth = (lv % 2 === 0 ? 1.2 : 0.8) * dpr;
          bgCtx.stroke();
          bgCtx.restore();
        }
      }
      bgCtx.restore();

      // 3. Concentric radar range rings + cardinal crosshairs + degree ticks
      bgCtx.strokeStyle = 'rgba(240, 232, 218, 0.14)';
      bgCtx.lineWidth = 1.1 * dpr;
      for (let i = 1; i <= 5; i++) {
        bgCtx.beginPath();
        bgCtx.arc(cx, cy, (maxR * i) / 5, 0, Math.PI * 2);
        bgCtx.stroke();
      }

      bgCtx.strokeStyle = 'rgba(240, 232, 218, 0.09)';
      bgCtx.beginPath();
      bgCtx.moveTo(cx - maxR, cy); bgCtx.lineTo(cx + maxR, cy);
      bgCtx.moveTo(cx, cy - maxR); bgCtx.lineTo(cx, cy + maxR);
      bgCtx.stroke();

      const tickR = maxR * 0.6;
      for (let a = 0; a < 360; a += 15) {
        const rad = (a * Math.PI) / 180;
        const len = (a % 45 === 0 ? 12 : 6) * dpr;
        bgCtx.beginPath();
        bgCtx.moveTo(cx + Math.cos(rad) * (tickR - len), cy + Math.sin(rad) * (tickR - len));
        bgCtx.lineTo(cx + Math.cos(rad) * tickR, cy + Math.sin(rad) * tickR);
        bgCtx.stroke();
      }

      // 4. Sweeping ember radar beam
      const trailSteps = 14;
      const trailSpan = 0.85;
      for (let s = 0; s < trailSteps; s++) {
        const f0 = s / trailSteps;
        const f1 = (s + 1) / trailSteps;
        const a0 = bgSweepAng - trailSpan * (1 - f0);
        const a1 = bgSweepAng - trailSpan * (1 - f1);
        bgCtx.fillStyle = `rgba(240, 105, 20, ${(0.008 + 0.072 * f1 * f1).toFixed(4)})`;
        bgCtx.beginPath();
        bgCtx.moveTo(cx, cy);
        bgCtx.arc(cx, cy, maxR, a0, a1);
        bgCtx.closePath();
        bgCtx.fill();
      }

      bgCtx.strokeStyle = 'rgba(240, 105, 20, 0.52)';
      bgCtx.lineWidth = 1.6 * dpr;
      bgCtx.beginPath();
      bgCtx.moveTo(cx, cy);
      bgCtx.lineTo(cx + Math.cos(bgSweepAng) * maxR, cy + Math.sin(bgSweepAng) * maxR);
      bgCtx.stroke();

      // 5. Multi-color squadmates, callsigns, and objectives in guaranteed unobstructed zones
      bgCtx.textBaseline = 'middle';
      for (const e of bgEntities) {
        if (!e.visible) continue;

        const driftX = e.safeDrift > 0 ? Math.cos(st.t * e.spd + e.ph) * e.safeDrift : 0;
        const driftY = e.safeDrift > 0 ? Math.sin(st.t * e.spd * 0.82 + e.ph) * e.safeDrift : 0;
        const pxCss = e.ax + driftX;
        const pyCss = e.ay + driftY;
        const bx = pxCss * dpr;
        const by = pyCss * dpr;
        e.px = pxCss;
        e.py = pyCss;

        // Compute live angle from radar sweep origin so the sweep beam hits each entity naturally
        let entAng = Math.atan2(by - cy, bx - cx);
        if (entAng < 0) entAng += Math.PI * 2;
        if (dt > 0) {
          let diff = (bgSweepAng - entAng) % (Math.PI * 2);
          if (diff < 0) diff += Math.PI * 2;
          if (diff < 0.16) e.lit = 1;
          else e.lit = Math.max(0.58, e.lit - dt * 0.12);
        }

        const alpha = 0.52 + 0.46 * e.lit;

        bgCtx.save();
        bgCtx.globalAlpha = alpha;

        // Objective activation radius or contact uncertainty ring
        if (e.kind === 'obj' || e.kind === 'extract' || e.kind === 'ping') {
          bgCtx.strokeStyle = e.col;
          bgCtx.lineWidth = 1.1 * dpr;
          bgCtx.setLineDash([4 * dpr, 4 * dpr]);
          bgCtx.beginPath();
          bgCtx.arc(bx, by, (e.kind === 'ping' ? 18 : 22) * dpr, 0, Math.PI * 2);
          bgCtx.stroke();
          bgCtx.setLineDash([]);
        }

        // Expanding radar hit pulse right after sweep passes
        if (e.lit > 0.68) {
          const pr = (6 + (1 - e.lit) * 38) * dpr;
          bgCtx.strokeStyle = e.col;
          bgCtx.lineWidth = 1.2 * dpr;
          bgCtx.globalAlpha = (e.lit - 0.68) * 1.6;
          bgCtx.beginPath();
          bgCtx.arc(bx, by, pr, 0, Math.PI * 2);
          bgCtx.stroke();
          bgCtx.globalAlpha = alpha;
        }

        // Distinct tactical symbol by role / objective type
        bgCtx.fillStyle = e.col;
        bgCtx.strokeStyle = e.col;
        const sz = 4.5 * dpr;
        if (e.kind === 'tl') {
          bgCtx.beginPath();
          bgCtx.moveTo(bx, by - sz * 1.3);
          bgCtx.lineTo(bx + sz * 1.2, by + sz);
          bgCtx.lineTo(bx - sz * 1.2, by + sz);
          bgCtx.closePath();
          bgCtx.fill();
        } else if (e.kind === 'med') {
          bgCtx.fillRect(bx - sz * 0.35, by - sz * 1.2, sz * 0.7, sz * 2.4);
          bgCtx.fillRect(bx - sz * 1.2, by - sz * 0.35, sz * 2.4, sz * 0.7);
        } else if (e.kind === 'obj') {
          bgCtx.beginPath();
          bgCtx.moveTo(bx, by - sz * 1.3);
          bgCtx.lineTo(bx + sz * 1.3, by);
          bgCtx.lineTo(bx, by + sz * 1.3);
          bgCtx.lineTo(bx - sz * 1.3, by);
          bgCtx.closePath();
          bgCtx.fill();
        } else if (e.kind === 'extract') {
          bgCtx.lineWidth = 1.6 * dpr;
          bgCtx.strokeRect(bx - sz, by - sz, sz * 2, sz * 2);
          bgCtx.fillRect(bx - sz * 0.35, by - sz * 0.35, sz * 0.7, sz * 0.7);
        } else {
          bgCtx.beginPath();
          bgCtx.arc(bx, by, sz * 0.9, 0, Math.PI * 2);
          bgCtx.fill();
        }

        // Callsign / squad / objective label (auto-flips left near right viewport edge + dark halo for readability)
        const flipLeft = e.labelSide === 'left';
        const lx = bx + (flipLeft ? -9 : 9) * dpr;
        bgCtx.textAlign = flipLeft ? 'right' : 'left';
        bgCtx.strokeStyle = 'rgba(10, 8, 7, 0.82)';
        bgCtx.lineWidth = 3 * dpr;
        bgCtx.lineJoin = 'round';
        bgCtx.font = `600 ${Math.round(11 * dpr)}px "Geist Mono", monospace`;
        bgCtx.strokeText(e.label, lx, by - 4 * dpr);
        bgCtx.fillStyle = e.col;
        bgCtx.fillText(e.label, lx, by - 4 * dpr);
        bgCtx.font = `500 ${Math.round(9.5 * dpr)}px "Geist Mono", monospace`;
        bgCtx.strokeText(e.sub, lx, by + 8 * dpr);
        bgCtx.fillStyle = 'rgba(245, 239, 228, 0.86)';
        bgCtx.fillText(e.sub, lx, by + 8 * dpr);

        bgCtx.restore();
      }
    }

    const changeListeners = [];
    function notifyListeners() {
      for (const fn of changeListeners) {
        try { fn(st); } catch (_e) { /* ignore */ }
      }
    }

    function syncLoopState() {
      const anyVisible = st.inView || st.provInView;
      const active = !userPaused && anyVisible && !st.pointerHover;
      st.running = active;
      if (stageEl) stageEl.classList.toggle('is-running', active);
      if (pauseBtn) pauseBtn.textContent = userPaused ? 'Reanudar' : 'Pausar';
    }

    function tick(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const anyVisible = st.inView || st.provInView;
      const needsUiTick =
        st.view !== 'RADAR' ||
        st.status === 'MEDIC' ||
        st.holdPct > 0 ||
        (st.toast && st.uiT < st.toast.untilT) ||
        st.pings.some((pg) => st.uiT <= pg.untilT);

      if (st.running) st.t += dt;
      if (st.inView && !userPaused && !reducedMotion) {
        drawHeroBg(dt);
      }
      if (st.inView && (activeBroadcast || rxCanvasDirty)) {
        drawHeroRxOverlay(ts);
      }
      if (anyVisible && (st.running || needsUiTick)) {
        st.uiT += dt;

        // Live bleedout countdown when wounded (MEDIC)
        if (st.status === 'MEDIC' && st.view !== 'PROVISIONING') {
          st.bleedoutRemaining = Math.max(0, st.bleedoutRemaining - dt);
          if (st.bleedoutRemaining <= 0) {
            st.status = 'ELIMINATED';
            showToast('DESANGRADO', 'IR A RESPAWN', 'dead', 3.0);
            setHint('Tiempo de desangre agotado: marcado como eliminado.');
            notifyListeners();
          }
        }

        // Provisioning transfer sequence (AirsoftHQ.net -> TARS)
        if (st.view === 'PROVISIONING' && st.provision) {
          const pr = st.provision;
          const elapsed = st.uiT - pr.startT;
          const loadDur = reducedMotion ? 0.6 : 2.5;
          const doneHold = reducedMotion ? 0.45 : 0.9;

          if (elapsed < loadDur) {
            pr.progress = Math.min(0.99, elapsed / loadDur);
            pr.phase = 'LOADING';
            if (pr.onProgress) pr.onProgress(pr.progress, pr.phase);
          } else if (elapsed < loadDur + doneHold) {
            if (pr.phase !== 'DONE') {
              pr.progress = 1;
              pr.phase = 'DONE';
              applyProvisionedConfig(pr.cfg);
              if (pr.onProgress) pr.onProgress(1, 'DONE');
            }
          } else {
            const onDone = pr.onDone;
            st.provision = null;
            st.view = 'RADAR';
            showToast('PARTIDA OK', `${st.match.callsign} · ${st.match.shortMap}`, 'accent', 2.6);
            setHint(`Partida cargada desde AirsoftHQ.net (${st.match.name}).`);
            updateReadout();
            notifyListeners();
            if (onDone) onDone(st.match);
          }
        }

        // Timeouts matching UIController.cpp
        if ((st.view === 'MENU' || st.view === 'CONFIG') && (st.uiT - st.menuActivityT >= 10)) {
          st.view = 'RADAR';
          updateReadout();
        }
        if (st.view === 'PING_DIST' && (st.uiT - st.pingActivityT >= 4.5)) {
          confirmContactPing();
          updateReadout();
        }
        if (st.view === 'CALIBRATION' && (st.uiT - st.calStartT >= 3.0)) {
          st.view = 'RADAR';
          showToast('BRUJULA', 'CALIBRADA OK', 'accent', 2.2);
          setHint('Brújula digital calibrada.');
          updateReadout();
        }
        if (st.view === 'CHARGE_NOTICE' && (st.uiT - st.chargeNoticeT >= 1.5)) {
          st.view = 'CHARGE_ACTIVE';
          updateReadout();
        }

        draw();
      }
      requestAnimationFrame(tick);
    }

    function applyProvisionedConfig(cfg) {
      const preset = MATCH_PRESETS[cfg.presetId] || MATCH_PRESETS.outdoor;
      st.match = {
        presetId: preset.id,
        name: preset.name,
        shortMap: preset.shortMap,
        mapType: preset.mapType,
        nick: cfg.nick || preset.nick,
        callsign: deriveCallsign(cfg.nick || preset.nick),
        role: cfg.role || preset.role,
        squadLabel: preset.squadLabel,
        bleedoutSec: Math.max(15, Math.min(600, Number(cfg.bleedoutSec) || preset.bleedoutSec)),
        healsMax: preset.healsMax,
        mapKb: preset.mapKb,
        objectives: (cfg.objectives || preset.objectives).map((o) => ({ ...o }))
      };
      squad = preset.squad.map((m) => ({ ...m }));
      st.zoomIdx = preset.defaultZoomIdx;
      st.status = 'ALIVE';
      st.healsLeft = st.match.healsMax;
      st.bleedoutRemaining = st.match.bleedoutSec;
      st.pings = [];
      updateReadout();
      notifyListeners();
    }

    // Draw top-down interactive tactical field picker for AirsoftHQ.net panel
    function drawFieldPicker(pickerCanvas, draftCfg, activeObjIdx) {
      if (!pickerCanvas || !pickerCanvas.getContext) return;
      const pCtx = pickerCanvas.getContext('2d');
      const W = pickerCanvas.width;
      const H = pickerCanvas.height;
      const cx = W / 2;
      const cy = H / 2;
      const preset = MATCH_PRESETS[draftCfg.presetId] || MATCH_PRESETS.outdoor;
      const spanM = preset.pickerSpanM;
      const pxPerM = (Math.min(W, H) * 0.45) / spanM;
      const p = pal();

      pCtx.clearRect(0, 0, W, H);
      pCtx.fillStyle = '#0a0f0c';
      pCtx.fillRect(0, 0, W, H);

      if (preset.mapType === 'CQB') {
        drawCqbFloorplan(pCtx, cx, cy, pxPerM, 0, p, 'COLOR', true);
      } else {
        if (satImgReady) {
          const mapPxSize = SAT_MAP_SIZE_M * pxPerM;
          pCtx.save();
          pCtx.filter = 'brightness(0.55) contrast(1.12) saturate(0.88)';
          pCtx.drawImage(satImg, cx - mapPxSize / 2, cy - mapPxSize / 2, mapPxSize, mapPxSize);
          pCtx.filter = 'none';
          pCtx.restore();
        } else {
          for (const w of woods) {
            const sx = cx + w.x * pxPerM;
            const sy = cy - w.y * pxPerM;
            pCtx.fillStyle = '#182b1d';
            pCtx.beginPath(); pCtx.arc(sx, sy, w.r * pxPerM, 0, Math.PI * 2); pCtx.fill();
          }
        }
        // Subtle contour rings
        pCtx.strokeStyle = 'rgba(96, 216, 132, 0.16)';
        pCtx.lineWidth = 1;
        for (const w of woods) {
          const sx = cx + w.x * pxPerM;
          const sy = cy - w.y * pxPerM;
          pCtx.beginPath(); pCtx.arc(sx, sy, w.r * pxPerM * 0.8, 0, Math.PI * 2); pCtx.stroke();
        }
      }

      // Subtle tactical grid & prominent orange North compass pill
      pCtx.strokeStyle = 'rgba(240, 232, 218, 0.1)';
      pCtx.lineWidth = 1;
      pCtx.beginPath();
      pCtx.moveTo(cx, 28); pCtx.lineTo(cx, H - 12);
      pCtx.moveTo(12, cy); pCtx.lineTo(W - 12, cy);
      pCtx.stroke();

      pCtx.fillStyle = '#f06914';
      pCtx.beginPath();
      pCtx.arc(cx, 16, 11, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#0d0f12';
      pCtx.font = '700 13px "Geist", sans-serif';
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText('N', cx, 16.5);

      // Player center marker
      pCtx.fillStyle = '#f2f4f0';
      pCtx.beginPath();
      pCtx.moveTo(cx, cy - 8);
      pCtx.lineTo(cx + 6, cy + 6);
      pCtx.lineTo(cx, cy + 3);
      pCtx.lineTo(cx - 6, cy + 6);
      pCtx.closePath();
      pCtx.fill();

      // Draw objectives with selection halo and collision-free labels
      const pickerBoxes = [
        { x0: cx - 14, y0: cy - 14, x1: cx + 14, y1: cy + 14 }
      ];
      const pickerOverlap = (a, b) =>
        a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

      draftCfg.objectives.forEach((obj, idx) => {
        const ox = cx + obj.x * pxPerM;
        const oy = cy - obj.y * pxPerM;
        const isSel = idx === activeObjIdx;
        const oCol = obj.kind === 'bomb' ? '#f05438' : (obj.kind === 'extract' ? '#5ce1ff' : '#eab955');

        pickerBoxes.push({ x0: ox - 10, y0: oy - 10, x1: ox + 10, y1: oy + 10 });

        pCtx.save();
        if (isSel) {
          pCtx.strokeStyle = oCol;
          pCtx.lineWidth = 1.6;
          pCtx.setLineDash([4, 3]);
          pCtx.beginPath(); pCtx.arc(ox, oy, 16, 0, Math.PI * 2); pCtx.stroke();
          pCtx.setLineDash([]);
        }
        pCtx.fillStyle = 'rgba(10, 14, 12, 0.85)';
        pCtx.strokeStyle = oCol;
        pCtx.lineWidth = 2;
        pCtx.beginPath(); pCtx.arc(ox, oy, 7, 0, Math.PI * 2); pCtx.fill(); pCtx.stroke();

        pCtx.fillStyle = oCol;
        pCtx.beginPath(); pCtx.arc(ox, oy, 2.5, 0, Math.PI * 2); pCtx.fill();

        pCtx.font = '700 11px "Geist Mono", monospace';
        pCtx.textBaseline = 'middle';
        pCtx.fillStyle = '#f2f4f0';
        const lw = Math.max(32, obj.label.length * 7.2);
        const lh = 13;
        const candidates = [
          { x: ox + 12, y: oy, align: 'left' },
          { x: ox - 12, y: oy, align: 'right' },
          { x: ox, y: oy - 18, align: 'center' },
          { x: ox, y: oy + 18, align: 'center' }
        ];
        let chosen = ox > W - 76 ? candidates[1] : candidates[0];
        for (const cand of candidates) {
          const x0 = cand.align === 'left' ? cand.x : (cand.align === 'right' ? cand.x - lw : cand.x - lw / 2);
          const box = { x0, y0: cand.y - lh / 2, x1: x0 + lw, y1: cand.y + lh / 2 };
          if (box.x0 < 6 || box.x1 > W - 6 || box.y0 < 16 || box.y1 > H - 6) continue;
          if (!pickerBoxes.some((b) => pickerOverlap(box, b))) {
            chosen = cand;
            pickerBoxes.push(box);
            break;
          }
        }
        pCtx.textAlign = chosen.align;
        pCtx.fillText(obj.label, chosen.x, chosen.y);
        pCtx.restore();
      });
    }

    // Public bridge for the AirsoftHQ.net Provisioning Console UI & 3D Viewer Sync
    window.TARS_SIM = {
      getPresets: () => MATCH_PRESETS,
      getMatch: () => ({ ...st.match, status: st.status, bleedoutRemaining: st.bleedoutRemaining }),
      getRenderSnapshot: () => ({
        heading: st.heading,
        zoomM: zoomM(),
        pal: pal(),
        mapType: st.match.mapType,
        callsign: st.match.callsign,
        role: st.match.role,
        battery: st.stats.battery,
        showHud: st.showHud,
        objectives: st.match.objectives,
        squadPositions: squad.map((m) => ({
          id: m.id,
          role: m.role,
          sameSquad: m.sameSquad,
          status: m.status,
          wx: m.bx + Math.cos(st.t * m.spd + m.ph) * m.rx,
          wy: m.by + Math.sin(st.t * m.spd * 0.8 + m.ph) * m.ry
        }))
      }),
      drawCqbOnContext: drawCqbFloorplan,
      deriveCallsign,
      formatMMSS,
      onChange: (fn) => { changeListeners.push(fn); },
      setProvInView: (visible) => {
        st.provInView = Boolean(visible);
        syncLoopState();
        if (visible) draw();
      },
      setHeading: (deg) => {
        st.heading = ((Number(deg) % 360) + 360) % 360;
        draw();
        updateReadout();
      },
      getHeading: () => st.heading,
      toggleWounded: () => {
        if (st.view === 'PROVISIONING') return;
        st.view = 'RADAR';
        if (st.status === 'ALIVE') {
          st.status = 'MEDIC';
          st.bleedoutRemaining = st.match.bleedoutSec;
          showToast('HERIDO', `DESANGRE ${formatMMSS(st.bleedoutRemaining)}`, 'medic', 2.4);
        } else {
          st.status = 'ALIVE';
          st.bleedoutRemaining = st.match.bleedoutSec;
          showToast('CURADO', 'ESTADO ACTIVO', 'accent', 2.0);
        }
        draw();
        notifyListeners();
      },
      startProvisioning: (cfg, callbacks = {}) => {
        const preset = MATCH_PRESETS[cfg.presetId] || MATCH_PRESETS.outdoor;
        const prepared = {
          presetId: preset.id,
          shortMap: preset.shortMap,
          mapKb: preset.mapKb,
          nick: cfg.nick || preset.nick,
          callsign: deriveCallsign(cfg.nick || preset.nick),
          role: cfg.role || preset.role,
          bleedoutSec: Math.max(15, Math.min(600, Number(cfg.bleedoutSec) || preset.bleedoutSec)),
          objectives: (cfg.objectives || preset.objectives).map((o) => ({ ...o }))
        };
        st.view = 'PROVISIONING';
        st.status = 'ALIVE';
        st.toast = null;
        st.provision = {
          startT: st.uiT,
          progress: 0,
          phase: 'LOADING',
          cfg: prepared,
          onProgress: callbacks.onProgress || null,
          onDone: callbacks.onDone || null
        };
        updateReadout();
        draw();
        notifyListeners();
      },
      drawFieldPicker
    };

    // --- Interactive Rotary Encoder (mouse wheel + short/long press + side buttons) ---
    let holdTimer = null;
    let holdStartMs = 0;
    let holdFired = false;
    const HOLD_MS = 850;

    function beginPress() {
      if (knobBtn) knobBtn.classList.add('is-pressed');
      holdStartMs = performance.now();
      holdFired = false;
      clearInterval(holdTimer);
      holdTimer = setInterval(() => {
        const el = performance.now() - holdStartMs;
        st.holdPct = Math.min(100, Math.round((el / HOLD_MS) * 100));
        draw();
        if (el >= HOLD_MS && !holdFired) {
          holdFired = true;
          clearInterval(holdTimer);
          st.holdPct = 0;
          dispatchInput('LONG');
        }
      }, 30);
    }

    function endPress() {
      if (knobBtn) knobBtn.classList.remove('is-pressed');
      clearInterval(holdTimer);
      st.holdPct = 0;
      if (!holdFired && holdStartMs > 0) {
        dispatchInput('SHORT');
      }
      holdStartMs = 0;
      draw();
    }

    if (knobBtn) {
      knobBtn.addEventListener('wheel', (e) => {
        e.preventDefault();
        dispatchInput(e.deltaY > 0 ? 'CW' : 'CCW');
      }, { passive: false });

      knobBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        beginPress();
      });
      knobBtn.addEventListener('pointerup', endPress);
      knobBtn.addEventListener('pointerleave', () => {
        if (holdStartMs > 0) {
          clearInterval(holdTimer);
          holdStartMs = 0;
          st.holdPct = 0;
          knobBtn.classList.remove('is-pressed');
          draw();
        }
      });
      knobBtn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); dispatchInput('CW'); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); dispatchInput('CCW'); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatchInput('SHORT'); }
      });
    }

    // Explicit buttons under the encoder (Izq / Pulsar / Der / Médico / Apoyo / Ping contacto)
    const btnCcw = document.getElementById('enc-ccw');
    const btnCw = document.getElementById('enc-cw');
    const btnPress = document.getElementById('enc-press');
    const btnHold = document.getElementById('enc-hold');
    const btnSupport = document.getElementById('enc-support');
    const btnPing = document.getElementById('enc-ping');

    if (btnCcw) btnCcw.addEventListener('click', () => dispatchInput('CCW'));
    if (btnCw) btnCw.addEventListener('click', () => dispatchInput('CW'));
    if (btnPress) btnPress.addEventListener('click', () => dispatchInput('SHORT'));
    if (btnHold) btnHold.addEventListener('click', () => dispatchInput('LONG'));
    if (btnSupport) {
      btnSupport.addEventListener('click', () => {
        st.supportReq = { untilT: st.uiT + 12 };
        st.view = 'RADAR';
        showToast('APOYO TL', 'SOLICITADO A EQUIPO', 'tl', 2.8);
        setHint('Solicitud de apoyo enviada por radio a tu escuadra.');
        triggerSquadBroadcast('SUPPORT', 'APOYO TL', `${st.match.callsign} PIDE APOYO`, '#eab955');
        draw();
        updateReadout();
      });
    }
    if (btnPing) {
      btnPing.addEventListener('click', () => {
        st.lockedHeading = st.heading;
        st.pingDistIdx = 2; // 30m default
        confirmContactPing();
        draw();
        updateReadout();
      });
    }

    // Also allow mouse wheel directly over the radar bezel for effortless rotation
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      dispatchInput(e.deltaY > 0 ? 'CW' : 'CCW');
    }, { passive: false });

    // Drag directly on the circular radar to rotate replica compass heading
    canvas.addEventListener('pointerdown', (e) => {
      st.draggingRadar = true;
      st.dragStartX = e.clientX;
      st.dragStartHdg = st.heading;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!st.draggingRadar) return;
      st.heading = ((st.dragStartHdg + (e.clientX - st.dragStartX) * 0.6) % 360 + 360) % 360;
      draw();
      updateReadout();
    });
    const endRadarDrag = () => { st.draggingRadar = false; };
    canvas.addEventListener('pointerup', endRadarDrag);
    canvas.addEventListener('pointercancel', endRadarDrag);

    if (headingInput) {
      headingInput.addEventListener('input', () => {
        st.heading = Number(headingInput.value);
        draw();
        updateReadout();
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        userPaused = !userPaused;
        syncLoopState();
      });
    }

    if (stageEl) {
      stageEl.addEventListener('pointerenter', () => { st.pointerHover = true; syncLoopState(); });
      stageEl.addEventListener('pointerleave', () => { st.pointerHover = false; syncLoopState(); });
      new IntersectionObserver(([entry]) => {
        st.inView = entry.isIntersecting;
        syncLoopState();
      }).observe(stageEl);
    }

    const focusRadarBtn = document.getElementById('focus-radar-btn');
    if (focusRadarBtn && knobBtn) {
      focusRadarBtn.addEventListener('click', () => {
        knobBtn.focus();
        dispatchInput('SHORT');
      });
    }

    window.addEventListener('resize', () => {
      bgLayoutKey = '';
      drawHeroBg(0);
      drawHeroRxOverlay(performance.now());
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        bgLayoutKey = '';
        drawHeroBg(0);
      });
    }
    syncLoopState();
    drawHeroBg(0);
    draw();
    updateReadout();
    requestAnimationFrame(tick);
  }

  // -------------------------------------------------------------------------
  // 1B. AirsoftHQ.net Match Provisioning Console (Outdoor vs. CQB + Live Upload)
  // -------------------------------------------------------------------------
  const provSection = document.getElementById('provision');
  const sim = window.TARS_SIM;

  if (provSection && sim) {
    const presets = sim.getPresets();
    const presetBtns = Array.from(provSection.querySelectorAll('[data-prov-preset]'));
    const objBtns = Array.from(provSection.querySelectorAll('[data-prov-obj]'));
    const nickInput = document.getElementById('prov-nick');
    const callsignPreview = document.getElementById('prov-callsign-preview');
    const bleedInput = document.getElementById('prov-bleedout');
    const bleedVal = document.getElementById('prov-bleedout-val');
    const pickerCanvas = document.getElementById('prov-map-picker');
    const jsonLine = document.getElementById('prov-json-line');
    const sendBtn = document.getElementById('prov-send-btn');
    const progressFill = document.getElementById('prov-progress-fill');
    const logEl = document.getElementById('prov-log');
    const connBadge = document.getElementById('prov-conn-badge');
    const devMapEl = document.getElementById('prov-device-map');
    const devCallsignEl = document.getElementById('prov-dev-callsign');
    const devBleedEl = document.getElementById('prov-dev-bleed');
    const devObjsEl = document.getElementById('prov-dev-objs');
    const testMedicBtn = document.getElementById('prov-test-medic');
    const provRadarCanvas = document.getElementById('prov-radar');

    let activeObjIdx = 0;
    let isSending = false;
    let draft = clonePreset('outdoor');

    function clonePreset(id) {
      const p = presets[id] || presets.outdoor;
      return {
        presetId: p.id,
        nick: p.nick,
        role: p.role,
        bleedoutSec: p.bleedoutSec,
        objectives: p.objectives.map((o) => ({ ...o }))
      };
    }

    function setBadge(text, stateClass = '') {
      if (!connBadge) return;
      connBadge.textContent = text;
      connBadge.classList.remove('is-pending', 'is-sending');
      if (stateClass) connBadge.classList.add(stateClass);
    }

    function updateDraftUI(markPending = false) {
      const p = presets[draft.presetId] || presets.outdoor;
      const cs = sim.deriveCallsign(draft.nick);

      presetBtns.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.provPreset === draft.presetId));
      });
      if (callsignPreview) callsignPreview.textContent = `#01 ${cs}`;
      if (bleedVal) bleedVal.textContent = `${sim.formatMMSS(draft.bleedoutSec)} (${draft.bleedoutSec} s)`;

      objBtns.forEach((btn, idx) => {
        const obj = draft.objectives[idx];
        if (obj) btn.textContent = `Mover ${obj.label}`;
        btn.setAttribute('aria-pressed', String(idx === activeObjIdx));
      });

      if (jsonLine) {
        const o0 = draft.objectives[0];
        const o1 = draft.objectives[1];
        jsonLine.textContent =
          `PROVISION_MATCH · nick:"${draft.nick || p.nick}" (${cs}) · bleedout:${draft.bleedoutSec}s · map:"${p.shortMap}" · ${o0.label}:(${Math.round(o0.x)},${Math.round(o0.y)}) ${o1.label}:(${Math.round(o1.x)},${Math.round(o1.y)})`;
      }

      sim.drawFieldPicker(pickerCanvas, draft, activeObjIdx);

      if (markPending && !isSending) {
        setBadge('Cambios sin enviar', 'is-pending');
        if (progressFill) progressFill.style.width = '0%';
        if (logEl) logEl.textContent = 'Pulsa "Enviar al dispositivo" para grabar en NVS y cargar el mapa.';
      }
    }

    function syncDeviceMeta() {
      const m = sim.getMatch();
      if (devMapEl) devMapEl.textContent = m.shortMap;
      if (devCallsignEl) devCallsignEl.textContent = `${m.callsign} · ${m.role}`;
      if (devBleedEl) devBleedEl.textContent = `Desangre ${sim.formatMMSS(m.bleedoutSec)}`;
      if (devObjsEl) devObjsEl.textContent = `${m.objectives.length} objetivos`;
      if (testMedicBtn) {
        const isMed = m.status === 'MEDIC';
        testMedicBtn.setAttribute('aria-pressed', String(isMed));
        testMedicBtn.textContent = isMed ? 'Confirmar cura' : 'Probar desangre';
      }
      sim.drawFieldPicker(pickerCanvas, draft, activeObjIdx);
    }

    // Preset selection (Bosque Exterior vs. Nave CQB)
    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isSending) return;
        const id = btn.dataset.provPreset;
        draft = clonePreset(id);
        activeObjIdx = 0;
        if (nickInput) nickInput.value = draft.nick;
        if (bleedInput) bleedInput.value = String(draft.bleedoutSec);
        updateDraftUI(true);
      });
    });

    // Objective pin tab selection
    objBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeObjIdx = Number(btn.dataset.provObj) || 0;
        updateDraftUI(false);
      });
    });

    // Nick & bleedout edits
    if (nickInput) {
      nickInput.addEventListener('input', () => {
        draft.nick = nickInput.value.trim().slice(0, 14) || presets[draft.presetId].nick;
        updateDraftUI(true);
      });
    }

    if (bleedInput) {
      bleedInput.addEventListener('input', () => {
        draft.bleedoutSec = Number(bleedInput.value);
        updateDraftUI(true);
      });
    }

    // Click / drag directly on the top-down field picker to move objectives
    if (pickerCanvas) {
      let draggingObj = false;

      function placeObjectiveFromPointer(e, allowSmartSwitch) {
        if (isSending) return;
        const rect = pickerCanvas.getBoundingClientRect();
        const scaleX = pickerCanvas.width / rect.width;
        const scaleY = pickerCanvas.height / rect.height;
        const px = (e.clientX - rect.left) * scaleX;
        const py = (e.clientY - rect.top) * scaleY;

        const cx = pickerCanvas.width / 2;
        const cy = pickerCanvas.height / 2;
        const p = presets[draft.presetId] || presets.outdoor;
        const pxPerM = (Math.min(pickerCanvas.width, pickerCanvas.height) * 0.45) / p.pickerSpanM;

        // If user clicks directly on the other objective pin, switch active objective to it
        if (allowSmartSwitch) {
          for (let i = 0; i < draft.objectives.length; i++) {
            const ox = cx + draft.objectives[i].x * pxPerM;
            const oy = cy - draft.objectives[i].y * pxPerM;
            if (Math.hypot(px - ox, py - oy) <= 18) {
              activeObjIdx = i;
              break;
            }
          }
        }

        const maxX = p.mapType === 'CQB' ? 30 : p.pickerSpanM * 0.85;
        const maxY = p.mapType === 'CQB' ? 26 : p.pickerSpanM * 0.85;
        const wx = Math.max(-maxX, Math.min(maxX, (px - cx) / pxPerM));
        const wy = Math.max(-maxY, Math.min(maxY, (cy - py) / pxPerM));

        draft.objectives[activeObjIdx].x = Math.round(wx);
        draft.objectives[activeObjIdx].y = Math.round(wy);
        updateDraftUI(true);
      }

      pickerCanvas.addEventListener('pointerdown', (e) => {
        draggingObj = true;
        pickerCanvas.setPointerCapture(e.pointerId);
        placeObjectiveFromPointer(e, true);
      });
      pickerCanvas.addEventListener('pointermove', (e) => {
        if (!draggingObj) return;
        placeObjectiveFromPointer(e, false);
      });
      const endObjDrag = () => { draggingObj = false; };
      pickerCanvas.addEventListener('pointerup', endObjDrag);
      pickerCanvas.addEventListener('pointercancel', endObjDrag);
    }

    // Send to device -> triggers realistic USB-C / NVS / Map upload animation on TARS radar
    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        if (isSending) return;
        isSending = true;
        sendBtn.disabled = true;
        sendBtn.textContent = 'Transfiriendo…';
        setBadge('USB-C · Transfiriendo', 'is-sending');

        const p = presets[draft.presetId] || presets.outdoor;
        sim.startProvisioning(draft, {
          onProgress: (prog, phase) => {
            const pct = Math.round(prog * 100);
            if (progressFill) progressFill.style.width = `${pct}%`;
            if (logEl) {
              if (phase === 'DONE') {
                logEl.textContent = `Partida "${p.shortMap}" grabada en NVS y activa en el visor.`;
              } else if (pct < 22) {
                logEl.textContent = 'Abriendo puerto USB-C CDC (115200 baudios)…';
              } else if (pct < 55) {
                logEl.textContent = `Escribiendo NVS: ${sim.deriveCallsign(draft.nick)}, desangre ${sim.formatMMSS(draft.bleedoutSec)} y objetivos…`;
              } else {
                const kb = Math.round(p.mapKb * Math.min(1, (pct - 55) / 42));
                logEl.textContent = `Cargando teselas de ${p.shortMap} (${kb}/${p.mapKb} KB)…`;
              }
            }
          },
          onDone: () => {
            isSending = false;
            sendBtn.disabled = false;
            sendBtn.textContent = 'Enviar al dispositivo';
            setBadge('USB-C · Sincronizado');
            syncDeviceMeta();
          }
        });
      });
    }

    // Test bleedout button directly on the connected visor preview
    if (testMedicBtn) {
      testMedicBtn.addEventListener('click', () => {
        sim.toggleWounded();
        syncDeviceMeta();
      });
    }

    // Drag directly on the connected circular visor preview to rotate compass heading
    if (provRadarCanvas) {
      let dragHdg = false;
      let startX = 0;
      let startHdg = 0;
      provRadarCanvas.addEventListener('pointerdown', (e) => {
        dragHdg = true;
        startX = e.clientX;
        startHdg = sim.getHeading();
        provRadarCanvas.setPointerCapture(e.pointerId);
      });
      provRadarCanvas.addEventListener('pointermove', (e) => {
        if (!dragHdg) return;
        sim.setHeading(startHdg + (e.clientX - startX) * 0.6);
      });
      const endHdg = () => { dragHdg = false; };
      provRadarCanvas.addEventListener('pointerup', endHdg);
      provRadarCanvas.addEventListener('pointercancel', endHdg);
    }

    // Pause/resume mirroring based on viewport visibility
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        ([entry]) => { sim.setProvInView(entry.isIntersecting); },
        { rootMargin: '120px' }
      ).observe(provSection);
    } else {
      sim.setProvInView(true);
    }

    sim.onChange(syncDeviceMeta);
    updateDraftUI(false);
    syncDeviceMeta();
  }

  // -------------------------------------------------------------------------
  // 2. Accessible Switcher Tabs (Jugadores vs. Campos)
  // -------------------------------------------------------------------------
  document.querySelectorAll('[data-switch]').forEach((root) => {
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const panels = Array.from(root.querySelectorAll('[role="tabpanel"]'));

    function activate(tab, moveFocus) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p) => {
        p.hidden = p.id !== tab.getAttribute('aria-controls');
      });
      if (moveFocus) tab.focus();
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab, false));
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          activate(tabs[next], true);
        }
      });
    });
  });

  // -------------------------------------------------------------------------
  // 3. Progressive Reveal (visible by default without JS)
  // -------------------------------------------------------------------------
  const reveals = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  // -------------------------------------------------------------------------
  // 4. Waitlist Form (decoupled hook for AI Studio / AirsoftHQ.net backend)
  // -------------------------------------------------------------------------
  const form = document.getElementById('tars-waitlist-form');
  const help = document.getElementById('wl-help');

  if (form && help) {
    const emailInput = form.querySelector('#wl-email');
    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      help.classList.remove('form-help--error');

      const validEmail = emailInput.checkValidity();
      emailInput.toggleAttribute('aria-invalid', !validEmail);
      if (!validEmail) {
        emailInput.setAttribute('aria-describedby', help.id);
        help.classList.add('form-help--error');
        help.textContent = 'Ese correo parece incompleto. Escríbelo como nombre@ejemplo.com.';
        emailInput.focus();
        return;
      }

      const payload = {
        email: emailInput.value.trim(),
        profile: form.querySelector('#wl-role').value,
        intent: form.querySelector('#wl-intent').value,
        price_range: form.querySelector('#wl-price').value,
        source: 'tars_landing_v1'
      };

      if (typeof window.TARS_ON_WAITLIST_SUBMIT === 'function') {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        try {
          await window.TARS_ON_WAITLIST_SUBMIT(payload);
          help.textContent = `Registro guardado para ${payload.email}.`;
          form.reset();
        } catch (_err) {
          help.classList.add('form-help--error');
          help.textContent = 'No se pudo completar el registro. Inténtalo de nuevo en un minuto.';
        } finally {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
        return;
      }

      if (form.dataset.endpoint) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        try {
          const res = await fetch(form.dataset.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            help.textContent = `Registro guardado para ${payload.email}.`;
            form.reset();
          } else {
            help.classList.add('form-help--error');
            help.textContent = 'No se pudo enviar la solicitud. Inténtalo de nuevo en un minuto.';
          }
        } catch (_err) {
          help.classList.add('form-help--error');
          help.textContent = 'Error de conexión al enviar. Comprueba tu red e inténtalo otra vez.';
        } finally {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
        return;
      }

      help.textContent = 'No se ha enviado ningún dato todavía: conecta data-endpoint o window.TARS_ON_WAITLIST_SUBMIT en AirsoftHQ.net.';
    });
  }
})();
