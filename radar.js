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
        rally: 'REAGRUPAR',
        support: 'PEDIR APOYO',
        tlOrders: 'ORDENES TL',
        tlOrdersTitle: 'ORDENES TL',
        engCall: 'LLAMAR INGENIERO',
        missions: 'MISIONES',
        missionsTitle: 'MISIONES GM/CMD',
        manipulate: 'MANIPULAR',
        cancelOp: 'CANCELAR ACCION',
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
        cfgOrient: 'ORIENTACION',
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
          RADAR: 'Radar', MENU: 'Menú táctico', TL_ORDERS: 'Órdenes TL', MISSIONS: 'Misiones GM/CMD',
          PING_DIST: 'Ping contacto', CONFIG: 'Configuración', BRIGHTNESS: 'Brillo', THEME: 'Tema visual',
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
        rally: 'REGROUP',
        support: 'REQ. SUPPORT',
        tlOrders: 'TL ORDERS',
        tlOrdersTitle: 'TL ORDERS',
        engCall: 'CALL ENGINEER',
        missions: 'MISSIONS',
        missionsTitle: 'GM/CMD MISSIONS',
        manipulate: 'INTERACT',
        cancelOp: 'ABORT ACTION',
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
        cfgOrient: 'MAP ORIENT',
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
          RADAR: 'Radar', MENU: 'Tactical menu', TL_ORDERS: 'TL Orders', MISSIONS: 'GM/CMD Missions',
          PING_DIST: 'Contact ping', CONFIG: 'Settings', BRIGHTNESS: 'Brightness', THEME: 'Visual theme',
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
        missions: [
          { id: 'M01', code: 'BOMB-S',  titleEs: 'DESACTIVAR BOMBA',  titleEn: 'DEFUSE BOMB',     action: 'DEFUSE',    reqRole: 'ENG', issuer: 'GM',  durationSec: 12, blastSec: 0, x: 34,  y: 26,  acked: false, shared: false, completed: false },
          { id: 'M02', code: 'TERM-E',  titleEs: 'HACKEAR TERMINAL',  titleEn: 'HACK TERMINAL',   action: 'HACK',      reqRole: 'ENG', issuer: 'GM',  durationSec: 10, blastSec: 0, x: -42, y: 38,  acked: true,  shared: true,  completed: false },
          { id: 'M03', code: 'GATE-W',  titleEs: 'DESTRUIR COMPUERTA',titleEn: 'DESTROY GATE',    action: 'DESTROY',   reqRole: 'ANY', issuer: 'CMD', durationSec: 8,  blastSec: 5, x: 40,  y: -30, acked: true,  shared: true,  completed: false },
          { id: 'M04', code: 'VIP-01',  titleEs: 'TRANSPORTAR VIP',   titleEn: 'TRANSPORT VIP',   action: 'TRANSPORT', reqRole: 'ANY', issuer: 'GM',  durationSec: 6,  blastSec: 0, x: -24, y: -34, dest: { x: -58, y: -28 }, acked: true, shared: true, completed: false }
        ],
        squad: [
          { id: 'DOC', role: 'MED', bx: -28, by: 36,  rx: 5, ry: 6, spd: 0.28, ph: 1.4, sameSquad: true,  status: 'ALIVE' },
          { id: 'SPA', role: 'ENG', bx: 48,  by: -14, rx: 6, ry: 5, spd: 0.34, ph: 0.4, sameSquad: true,  status: 'ALIVE' },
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
        role: 'ENG',
        squadLabel: 'T1 / CQB-1',
        bleedoutSec: 60,
        healsMax: 1,
        mapKb: 268,
        objectives: [
          { id: 'OBJ-A', label: 'BOMB-A', kind: 'bomb',    x: -24, y: 12,  triggerM: 90 },
          { id: 'OBJ-B', label: 'OBJ-B',  kind: 'extract', x: 23,  y: 22,  triggerM: 90 }
        ],
        missions: [
          { id: 'M01', code: 'BOMB-A',  titleEs: 'DESACTIVAR BOMBA',  titleEn: 'DEFUSE BOMB',     action: 'DEFUSE',    reqRole: 'ENG', issuer: 'GM',  durationSec: 10, blastSec: 0, x: -24, y: 12,  acked: false, shared: false, completed: false },
          { id: 'M02', code: 'SRV-NE',  titleEs: 'HACKEAR SERVIDOR',  titleEn: 'HACK SERVER',     action: 'HACK',      reqRole: 'ANY', issuer: 'CMD', durationSec: 8,  blastSec: 0, x: 20,  y: 22,  acked: true,  shared: true,  completed: false },
          { id: 'M03', code: 'DOOR-S',  titleEs: 'DESTRUIR PUERTA',   titleEn: 'DESTROY DOOR',    action: 'DESTROY',   reqRole: 'ANY', issuer: 'CMD', durationSec: 7,  blastSec: 4, x: 21,  y: -14, acked: true,  shared: true,  completed: false }
        ],
        squad: [
          { id: 'DOC', role: 'MED', bx: -10, by: -17, rx: 2.2, ry: 1.8, spd: 0.42, ph: 1.1, sameSquad: true,  status: 'ALIVE' },
          { id: 'SPA', role: 'ENG', bx: -22, by: -9,  rx: 2.0, ry: 2.6, spd: 0.50, ph: 0.5, sameSquad: true,  status: 'ALIVE' },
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
      mapOrient: 'HEADING', // 'HEADING' | 'NORTH'
      heroDevice: 'hud', // 'hud' | 'pip'
      pipPanelCollapsed: false,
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
      tlOrdersIdx: 0,
      missionsIdx: 0,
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
      rally: null,
      engCall: null,
      matchCtrl: { phase: 'RUNNING', remSec: 0 },
      assignedMissions: MATCH_PRESETS.outdoor.missions.map((m) => ({ ...m, dest: m.dest ? { ...m.dest } : null })),
      nearMissionIdx: -1,
      activeOp: null,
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
      if (typeof updatePipButtonLabels === 'function') updatePipButtonLabels();
    }

    function missionActionLabel(action) {
      const en = st.lang === 'EN';
      if (action === 'DEFUSE') return en ? 'DEFUSE' : 'DESACTIVAR';
      if (action === 'HACK') return en ? 'HACK' : 'HACKEAR';
      if (action === 'DESTROY') return en ? 'DESTROY' : 'DESTRUIR';
      if (action === 'TRANSPORT') return en ? 'TRANSPORT' : 'TRANSPORTAR';
      return en ? 'INTERACT' : 'MANIPULAR';
    }

    function canRoleManipulate(m) {
      if (!m) return false;
      return !m.reqRole || m.reqRole === 'ANY' || m.reqRole === st.match.role;
    }

    function getMenuItems() {
      const t = tr();
      const combatLbl =
        st.status === 'MEDIC' ? t.healed :
        st.status === 'ELIMINATED' ? t.revive : t.wounded;
      const alive = st.status === 'ALIVE';
      const isTl = st.match.role === 'TL';
      const items = [];

      // Contextual position-0 "MANIPULAR" / "CANCELAR ACCION" (matching UIController.cpp)
      if (alive && st.matchCtrl.phase === 'RUNNING') {
        if (st.activeOp) {
          items.push({ id: 'MANIPULATE', label: t.cancelOp, icon: 'wrench', accent: 'bomb' });
        } else if (st.nearMissionIdx >= 0 && st.assignedMissions[st.nearMissionIdx] && !st.assignedMissions[st.nearMissionIdx].completed) {
          const nm = st.assignedMissions[st.nearMissionIdx];
          const ok = canRoleManipulate(nm);
          const lbl = ok ? `${missionActionLabel(nm.action)}` : `${t.manipulate} (${nm.reqRole})`;
          items.push({ id: 'MANIPULATE', label: lbl, icon: 'wrench', accent: ok ? 'accent' : 'dead' });
        }
      }

      items.push(
        { id: 'PING',    label: t.pingContact, icon: 'target',  accent: 'bomb' },
        { id: 'COMBAT',  label: combatLbl,     icon: 'med',     accent: st.status === 'ALIVE' ? 'bomb' : (st.status === 'MEDIC' ? 'medic' : 'accent') }
      );
      if (isTl) {
        items.push({ id: 'TL_ORDERS', label: t.tlOrders, icon: 'support', accent: 'tl' });
      }
      items.push(
        { id: 'CONFIG',  label: t.config,      icon: 'gear',    accent: 'accent' },
        { id: 'STATS',   label: t.stats,       icon: 'bars',    accent: 'accent' },
        { id: 'CHARGE',  label: t.charge,      icon: 'bolt',    accent: 'accent' },
        { id: 'EXIT',    label: t.exit,        icon: 'back',    accent: 'accent' }
      );
      if (st.status === 'MEDIC') {
        const combatPos = items.findIndex((i) => i.id === 'COMBAT');
        items.splice(combatPos + 1, 0, { id: 'RESPAWN', label: t.respawn, icon: 'target', accent: 'tl' });
      }
      if (!alive) {
        const pi = items.findIndex((i) => i.id === 'PING');
        const ci = items.findIndex((i) => i.id === 'COMBAT');
        if (pi >= 0 && ci >= 0 && pi < ci) {
          const tmp = items[pi]; items[pi] = items[ci]; items[ci] = tmp;
        }
      }
      return items;
    }

    function getTlOrdersItems() {
      const t = tr();
      const activeCnt = st.assignedMissions.filter((m) => !m.completed).length;
      return [
        { id: 'RALLY',    label: t.rally,    icon: 'rally',   accent: 'tl' },
        { id: 'ENG_CALL', label: t.engCall,  icon: 'wrench',  accent: 'medic' },
        { id: 'SUPPORT',  label: t.support,  icon: 'support', accent: 'tl' },
        { id: 'MISSIONS', label: `${t.missions} (${activeCnt})`, icon: 'target', accent: 'accent' },
        { id: 'BACK',     label: t.cfgBack,  icon: 'back',    accent: 'medic' }
      ];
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
        { id: 'ORIENT', label: t.cfgOrient, val: st.mapOrient === 'NORTH' ? (st.lang === 'EN' ? 'NORTH UP' : 'NORTE') : (st.lang === 'EN' ? 'HDG UP' : 'RUMBO'), col: st.mapOrient === 'NORTH' ? 'medic' : 'accent' },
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
        if (st.heroDevice === 'pip' && ev === 'CCW') {
          st.zoomIdx = (st.zoomIdx + 1) % ZOOM_LEVELS.length;
          showToast('ZOOM', `${zoomM()} m`, 'accent', 1.4);
          setHint(`Escala PIP ciclada a ${zoomM()} m.`);
        } else if (st.heroDevice === 'pip' && ev === 'CW') {
          st.pipPanelCollapsed = !st.pipPanelCollapsed;
          setHint(st.pipPanelCollapsed
            ? 'Panel de escuadra colapsado: mapa rectangular a ancho completo (480×268).'
            : 'Panel lateral de escuadra y objetivos expandido.');
        } else if (delta !== 0) {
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
          } else if (cur.id === 'MANIPULATE') {
            startOrAbortMissionOp();
          } else if (cur.id === 'TL_ORDERS') {
            st.view = 'TL_ORDERS';
            st.tlOrdersIdx = 0;
            st.menuActivityT = st.uiT;
            setHint('Submenú ÓRDENES TL: Reagrupar, Llamar Ingeniero, Apoyo o Misiones GM/CMD.');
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
      else if (st.view === 'TL_ORDERS') {
        const items = getTlOrdersItems();
        st.menuActivityT = st.uiT;
        if (delta !== 0) {
          st.tlOrdersIdx = (st.tlOrdersIdx + delta + items.length) % items.length;
        } else if (ev === 'SHORT') {
          const cur = items[st.tlOrdersIdx];
          if (cur.id === 'RALLY') {
            triggerRallyCall();
          } else if (cur.id === 'ENG_CALL') {
            triggerEngCall();
          } else if (cur.id === 'SUPPORT') {
            st.supportReq = { untilT: st.uiT + 12 };
            st.view = 'RADAR';
            showToast('APOYO TL', 'SOLICITADO A EQUIPO', 'tl', 2.8);
            setHint('Solicitud de apoyo de Team Leader enviada.');
            triggerSquadBroadcast('SUPPORT', 'APOYO TL', `${st.match.callsign} PIDE APOYO`, '#eab955');
          } else if (cur.id === 'MISSIONS') {
            st.view = 'MISSIONS';
            st.missionsIdx = 0;
            st.menuActivityT = st.uiT;
            setHint('Misiones GM/CMD: pulsa OK para confirmar ACK y compartir a tu escuadra.');
          } else if (cur.id === 'BACK') {
            st.view = 'MENU';
            st.menuActivityT = st.uiT;
          }
        } else if (ev === 'LONG') {
          st.view = 'MENU';
          st.menuActivityT = st.uiT;
        }
      }
      else if (st.view === 'MISSIONS') {
        const total = st.assignedMissions.length + 1; // +1 for BACK
        st.menuActivityT = st.uiT;
        if (delta !== 0) {
          st.missionsIdx = (st.missionsIdx + delta + total) % total;
        } else if (ev === 'SHORT') {
          if (st.missionsIdx >= st.assignedMissions.length) {
            st.view = 'TL_ORDERS';
            st.menuActivityT = st.uiT;
          } else {
            const m = st.assignedMissions[st.missionsIdx];
            const en = st.lang === 'EN';
            if (!m.acked) {
              m.acked = true;
              showToast(`${m.id} ACK`, en ? 'CONFIRMED TO GM/CMD' : 'CONFIRMADA A GM/CMD', 'accent', 2.6);
              setHint(`Misión ${m.id} confirmada por radio (MSG_MISSION_ACK). Pulsa de nuevo para compartir a tu escuadra.`);
            } else if (!m.shared) {
              m.shared = true;
              showToast(`${m.id} -> SQ`, en ? 'SHARED WITH SQUAD' : 'ENVIADA A ESCUADRA', 'tl', 2.8);
              setHint(`Misión ${m.id} compartida a tu escuadra por LoRa.`);
              triggerSquadBroadcast('MISSION', `${m.id} ${missionActionLabel(m.action)}`, `${m.code} · ${m.reqRole}`, '#eab955');
            } else {
              // Jump straight into proximity to test Manipular on this mission
              st.nearMissionIdx = st.missionsIdx;
              st.view = 'RADAR';
              showToast(m.id, `${missionActionLabel(m.action)} <=6m`, 'accent', 2.5);
              setHint(`Aprox. a ${m.id} (${m.code}): abre el menú para usar MANIPULAR.`);
            }
          }
        } else if (ev === 'LONG') {
          st.view = 'TL_ORDERS';
          st.menuActivityT = st.uiT;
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
          } else if (cur.id === 'ORIENT') {
            st.mapOrient = st.mapOrient === 'NORTH' ? 'HEADING' : 'NORTH';
            setHint(st.mapOrient === 'NORTH'
              ? 'Orientación del mapa: NORTE ARRIBA (la flecha gira con tu rumbo).'
              : 'Orientación del mapa: RUMBO ARRIBA (el mapa rota con la brújula).');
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

    function triggerRallyCall() {
      if (st.status === 'ELIMINATED') {
        st.view = 'RADAR';
        return;
      }
      const en = st.lang === 'EN';
      if (st.match.role === 'TL') {
        st.rally = {
          startT: st.uiT,
          untilT: st.uiT + 18,
          isLocalTl: true,
          targetId: null,
          reached: false
        };
        st.view = 'RADAR';
        showToast(en ? 'REGROUP SENT' : 'REAGRUPAR', en ? 'SQUAD TRACKING TL' : 'ESCUADRA AL TL', 'tl', 3.0);
        setHint('Llamada de reagrupación enviada: tu escuadra converge siguiendo al Team Lead en vivo.');
        triggerSquadBroadcast('RALLY', en ? '! REGROUP' : '! REAGRUPAR', `${st.match.callsign} · LIVE`, '#9cff57');
      } else {
        const tlMate = squad.find((m) => m.sameSquad && m.status === 'ALIVE') || squad[0];
        const targetId = tlMate ? tlMate.id : 'TL';
        st.rally = {
          startT: st.uiT,
          untilT: st.uiT + 18,
          isLocalTl: false,
          targetId,
          reached: false
        };
        st.view = 'RADAR';
        showToast(en ? '! REGROUP' : '! REAGRUPAR', `${targetId} · LIVE`, 'tl', 4.5);
        setHint(`Llamada de reagrupación recibida: siguiendo en vivo a ${targetId} (TL).`);
      }
    }

    function triggerEngCall() {
      if (st.status === 'ELIMINATED') {
        st.view = 'RADAR';
        return;
      }
      const en = st.lang === 'EN';
      if (st.match.role === 'TL') {
        st.engCall = {
          startT: st.uiT,
          untilT: st.uiT + 18,
          isLocalTl: true,
          targetId: null
        };
        st.view = 'RADAR';
        showToast(en ? 'CALL ENGINEER' : 'LLAMAR ING.', en ? 'ENG TRACKING TL' : 'INGENIERO AL TL', 'medic', 3.0);
        setHint('Llamada al Ingeniero enviada (MSG_ENG_CALL): el especialista SPA converge en vivo hacia tu posición.');
        triggerSquadBroadcast('ENG_CALL', en ? '! ENGINEER' : '! INGENIERO', `${st.match.callsign} · LIVE`, '#5ce1ff');
      } else {
        const tlMate = squad.find((m) => m.sameSquad && m.status === 'ALIVE') || squad[0];
        const targetId = tlMate ? tlMate.id : 'TL';
        st.engCall = {
          startT: st.uiT,
          untilT: st.uiT + 18,
          isLocalTl: false,
          targetId
        };
        st.view = 'RADAR';
        const isEng = st.match.role === 'ENG';
        showToast(en ? '! ENGINEER' : '! INGENIERO', isEng ? `${targetId} · LIVE` : `${targetId} PIDE ING`, 'medic', 4.2);
        setHint(isEng
          ? `Alerta prioritaria de Ingeniero recibida: siguiendo en vivo a ${targetId} (TL).`
          : `Aviso de llamada a Ingeniero recibida desde ${targetId} (cambia tu rol a ENG para ver la prioridad completa).`);
      }
    }

    function startOrAbortMissionOp() {
      const en = st.lang === 'EN';
      if (st.activeOp) {
        const prevM = st.assignedMissions[st.activeOp.missionIdx];
        st.activeOp = null;
        st.view = 'RADAR';
        showToast(en ? 'ABORTED' : 'ABORTADO', prevM ? prevM.id : 'OP', 'bomb', 2.4);
        setHint('Manipulación abortada: el progreso se reinicia a 0 % (igual que al salir de 10 m o caer abatido).');
        return;
      }
      const m = st.assignedMissions[st.nearMissionIdx];
      if (!m || m.completed) {
        st.view = 'RADAR';
        return;
      }
      if (!canRoleManipulate(m)) {
        st.view = 'RADAR';
        showToast(`REQ: ${m.reqRole}`, en ? 'ENGINEER ONLY' : 'SOLO INGENIERO', 'bomb', 3.0);
        setHint(`Objetivo ${m.id} (${m.code}) restringido a rol ${m.reqRole}. Cambia tu rol a ENG arriba para manipularlo.`);
        return;
      }
      st.activeOp = {
        missionIdx: st.nearMissionIdx,
        phase: 'WORKING',
        elapsedSec: 0,
        durationSec: m.durationSec,
        blastSec: m.blastSec || 0
      };
      st.view = 'RADAR';
      showToast(missionActionLabel(m.action), `${m.code} · <=10m`, 'accent', 2.4);
      setHint(`Ejecutando ${missionActionLabel(m.action)} en ${m.id} (${m.code}). Mantente vivo y en <= 10 m.`);
      triggerSquadBroadcast('OBJ_OP', missionActionLabel(m.action), `${st.match.callsign} · ${m.code}`, '#4de07d');
    }

    function triggerManipulateDemo() {
      if (st.status !== 'ALIVE') {
        st.status = 'ALIVE';
        st.bleedoutRemaining = st.match.bleedoutSec;
      }
      st.matchCtrl = { phase: 'RUNNING', remSec: 0 };
      if (st.activeOp) {
        startOrAbortMissionOp();
        return;
      }
      // Cycle through available missions (reset completed ones if all done)
      if (st.assignedMissions.every((m) => m.completed)) {
        st.assignedMissions.forEach((m) => { m.completed = false; });
      }
      let nextIdx = (st.nearMissionIdx + 1) % st.assignedMissions.length;
      for (let i = 0; i < st.assignedMissions.length; i++) {
        const cand = (nextIdx + i) % st.assignedMissions.length;
        if (!st.assignedMissions[cand].completed) { nextIdx = cand; break; }
      }
      st.nearMissionIdx = nextIdx;
      const m = st.assignedMissions[nextIdx];
      st.view = 'MENU';
      st.menuIdx = 0; // Position 0 is contextual MANIPULAR!
      st.menuActivityT = st.uiT;
      const ok = canRoleManipulate(m);
      setHint(ok
        ? `A <= 6 m de ${m.id} (${missionActionLabel(m.action)} · ${m.code}). Pulsa OK en el menú para iniciar.`
        : `A <= 6 m de ${m.id} (${m.code}, REQ:${m.reqRole}). Como ${st.match.role} verás el bloqueo; cambia a ENG para activarlo.`);
    }

    function cycleMatchControl() {
      const en = st.lang === 'EN';
      const cur = st.matchCtrl.phase;
      st.view = 'RADAR';
      if (cur === 'RUNNING') {
        st.activeOp = null;
        st.matchCtrl = { phase: 'COUNTDOWN', remSec: 5.0 };
        showToast(en ? 'GM START' : 'INICIO GM', '00:05', 'tl', 2.4);
        setHint('MSG_MATCH_CTRL: cuenta atrás sincronizada del Game Master (00:05 → EN CURSO).');
        triggerSquadBroadcast('MATCH_CTRL', 'INICIO GM', 'CUENTA ATRAS 00:05', '#eab955');
      } else if (cur === 'COUNTDOWN') {
        st.matchCtrl = { phase: 'PAUSED', remSec: 0 };
        showToast(en ? 'PAUSED' : 'PAUSA GM', en ? 'RETURN TO BASE' : 'REGRESO A BASE', 'tl', 3.0);
        setHint('MSG_MATCH_CTRL: suspensión temporal — todos los jugadores vuelven a base.');
        triggerSquadBroadcast('MATCH_CTRL', 'PAUSA GM', 'REGRESO A BASE', '#eab955');
      } else if (cur === 'PAUSED') {
        st.matchCtrl = { phase: 'EMERGENCY', remSec: 0 };
        showToast(en ? 'EMERGENCY' : 'EMERGENCIA', en ? 'STOP GAME' : 'PARADA TOTAL', 'bomb', 3.2);
        setHint('MSG_MATCH_CTRL: parada de emergencia (bloqueo total de pantalla). Pulsa de nuevo para reanudar.');
        triggerSquadBroadcast('MATCH_CTRL', '! EMERGENCIA', 'PARADA DE PARTIDA', '#f05438');
      } else {
        st.matchCtrl = { phase: 'RUNNING', remSec: 0 };
        showToast(en ? 'MATCH LIVE' : 'REANUDADA', 'EN CURSO', 'accent', 2.2);
        setHint('MSG_MATCH_CTRL: partida reanudada en curso.');
      }
    }

    const ROLE_DEFAULTS = {
      TL:  { nick: 'Viper',  callsign: 'VIP', hint: 'Rol TL: abre el menú (OK) para ver ÓRDENES TL (Reagrupar, Llamar Ing., Apoyo y Misiones GM/CMD).' },
      ENG: { nick: 'Spark',  callsign: 'SPA', hint: 'Rol ENG (Ingeniero): menú sin ÓRDENES TL, pero desbloquea Manipular en objetivos REQ: ENG (Bombas/Hack).' },
      MED: { nick: 'DocRay', callsign: 'DOC', hint: 'Rol MED (Médico): alerta prioritaria de heridos; manipula objetivos abiertos (ANY) y bloquea REQ: ENG.' },
      RIF: { nick: 'Kilo',   callsign: 'KIL', hint: 'Rol RIF (Fusilero): menú limpio de operador; manipula objetivos abiertos (ANY) y sigue órdenes del TL.' }
    };

    function setPlayerRole(newRole, { syncCallsign = true } = {}) {
      const r = ROLE_DEFAULTS[newRole] ? newRole : 'TL';
      const prevDef = ROLE_DEFAULTS[st.match.role];
      st.match.role = r;
      if (syncCallsign && (!prevDef || st.match.nick === prevDef.nick || st.match.nick === MATCH_PRESETS[st.match.presetId].nick)) {
        st.match.nick = ROLE_DEFAULTS[r].nick;
        st.match.callsign = ROLE_DEFAULTS[r].callsign;
      }
      // If currently inside TL-only views and switching away from TL, return cleanly to MENU
      if (r !== 'TL' && (st.view === 'TL_ORDERS' || st.view === 'MISSIONS')) {
        st.view = 'MENU';
      }
      // Clamp menu index when role changes menu length
      const items = getMenuItems();
      if (st.menuIdx >= items.length) st.menuIdx = 0;

      // Update Hero role pills
      document.querySelectorAll('[data-hero-role-btn]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.heroRoleBtn === r));
      });
      showToast(`ROL: ${r}`, `#01 ${st.match.callsign}`, r === 'TL' ? 'tl' : (r === 'ENG' || r === 'MED' ? 'medic' : 'accent'), 2.2);
      setHint(ROLE_DEFAULTS[r].hint);
      draw();
      updateReadout();
      notifyListeners();
    }

    function getSquadMemberPos(m) {
      let wx = m.bx + Math.cos(st.t * m.spd + m.ph) * m.rx;
      let wy = m.by + Math.sin(st.t * m.spd * 0.8 + m.ph) * m.ry;

      // When local TL issues REAGRUPAR, alive same-squad mates smoothly converge toward the TL
      if (st.rally && st.uiT < st.rally.untilT && st.rally.isLocalTl && m.sameSquad && m.status === 'ALIVE') {
        const elapsed = Math.max(0, st.uiT - st.rally.startT);
        const rem = Math.max(0, st.rally.untilT - st.uiT);
        const approach = Math.min(1, elapsed / 6.0);
        const release = Math.min(1, rem / 2.5);
        const pull = Math.min(approach, release);
        const dist = Math.hypot(wx, wy);
        if (dist > 10) {
          const targetDist = 10;
          const curDist = dist + (targetDist - dist) * pull;
          const ratio = curDist / dist;
          wx *= ratio;
          wy *= ratio;
        }
      }
      // When local TL calls ENGINEER, alive engineer mate smoothly converges toward the TL
      if (st.engCall && st.uiT < st.engCall.untilT && st.engCall.isLocalTl && m.role === 'ENG' && m.status === 'ALIVE') {
        const elapsed = Math.max(0, st.uiT - st.engCall.startT);
        const rem = Math.max(0, st.engCall.untilT - st.uiT);
        const pull = Math.min(Math.min(1, elapsed / 5.0), Math.min(1, rem / 2.5));
        const dist = Math.hypot(wx, wy);
        if (dist > 9) {
          const curDist = dist + (9 - dist) * pull;
          const ratio = curDist / dist;
          wx *= ratio;
          wy *= ratio;
        }
      }
      return [wx, wy];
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
      } else if (kind === 'rally') {
        ctx.beginPath(); ctx.arc(x, y, 5.2, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - 7, y); ctx.lineTo(x - 4.2, y);
        ctx.moveTo(x + 4.2, y); ctx.lineTo(x + 7, y);
        ctx.moveTo(x, y - 7); ctx.lineTo(x, y - 4.2);
        ctx.moveTo(x, y + 4.2); ctx.lineTo(x, y + 7);
        ctx.stroke();
      } else if (kind === 'support') {
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y + 5); ctx.lineTo(x - 6, y + 5); ctx.closePath(); ctx.stroke();
      } else if (kind === 'wrench') {
        ctx.beginPath();
        ctx.moveTo(x - 4.5, y + 4.5); ctx.lineTo(x + 2.5, y - 2.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + 3.5, y - 3.5, 2.8, 0.3, Math.PI * 1.7);
        ctx.stroke();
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
      const isNorthUp = st.mapOrient === 'NORTH';
      const effHdg = isNorthUp ? 0 : st.heading;
      const hdgRad = (effHdg * Math.PI) / 180;
      const arrowRad = ((isNorthUp ? st.heading : 0) * Math.PI) / 180;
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

      // -45..+45 FOV cone (rotates with player heading in NORTH-UP mode)
      ctx.save();
      ctx.translate(120, 120);
      ctx.rotate(arrowRad);
      ctx.fillStyle = p.fov;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, -Math.PI * 0.75, -Math.PI * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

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
        const [wx, wy] = getSquadMemberPos(m);
        const [sx, sy] = worldTo240(wx, wy, pxPerM, hdgRad);
        occupiedBoxes.push({ x0: sx - 5, y0: sy - 5, x1: sx + 5, y1: sy + 5 });
        let col = m.sameSquad ? p.accent : p.ally;
        if (m.status === 'ELIMINATED') col = p.dead;
        else if (m.role === 'MED' || m.role === 'ENG') col = p.medic;
        ctx.fillStyle = col;
        if (m.role === 'MED') {
          ctx.fillRect(sx - 1.3, sy - 4, 2.6, 8);
          ctx.fillRect(sx - 4, sy - 1.3, 8, 2.6);
        } else if (m.role === 'ENG') {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(sx - 3.8, sy - 3.8, 7.6, 7.6);
          ctx.fillRect(sx - 1.4, sy - 1.4, 2.8, 2.8);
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

      // Assigned GM/CMD missions (with REQ:ENG badge + TRANSPORT destination)
      for (let mi = 0; mi < st.assignedMissions.length; mi++) {
        const ms = st.assignedMissions[mi];
        if (ms.completed) continue;
        let [mx, my] = worldTo240(ms.x, ms.y, pxPerM, hdgRad);
        const mdx = mx - 120, mdy = my - 120;
        const mLen = Math.hypot(mdx, mdy);
        if (mLen > R - 10) {
          mx = 120 + (mdx / mLen) * (R - 10);
          my = 120 + (mdy / mLen) * (R - 10);
        }
        const mCol = ms.issuer === 'CMD' ? p.ally : (ms.action === 'DEFUSE' || ms.action === 'DESTROY' ? p.bomb : p.tl);
        ctx.save();
        ctx.strokeStyle = mCol;
        ctx.fillStyle = mCol;
        ctx.lineWidth = 1.4;
        if (mi === st.nearMissionIdx) {
          ctx.beginPath();
          ctx.arc(mx, my, 9 + 2 * Math.sin(st.uiT * 6), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(mx, my - 4.8); ctx.lineTo(mx + 4.8, my); ctx.lineTo(mx, my + 4.8); ctx.lineTo(mx - 4.8, my);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.bg;
        ctx.beginPath(); ctx.arc(mx, my, 1.5, 0, Math.PI * 2); ctx.fill();
        const mTag = (ms.reqRole && ms.reqRole !== 'ANY' && ms.reqRole !== st.match.role) ? `REQ:${ms.reqRole}` : ms.id;
        ctx.font = '700 7.5px "Geist Mono", monospace';
        const mPos = placeLabel(mx, my, mTag, 7);
        ctx.textAlign = mPos.align;
        ctx.fillStyle = mCol;
        ctx.fillText(mTag, mPos.x, mPos.y + 0.5);
        ctx.restore();
      }

      // Live Engineer Call overlay (following TL in real time)
      if (st.engCall && st.uiT < st.engCall.untilT) {
        const pulse = 0.5 + 0.5 * Math.sin(st.uiT * 6);
        if (st.engCall.isLocalTl) {
          const waveR = 12 + ((st.uiT * 24) % 24);
          ctx.save();
          ctx.strokeStyle = p.medic;
          ctx.globalAlpha = Math.max(0.2, 1 - (waveR - 12) / 24);
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(120, 120, waveR, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else {
          const tlMate = squad.find((m) => m.id === st.engCall.targetId);
          if (tlMate) {
            const [ewx, ewy] = getSquadMemberPos(tlMate);
            let [ex, ey] = worldTo240(ewx, ewy, pxPerM, hdgRad);
            const edx = ex - 120, edy = ey - 120, eLen = Math.hypot(edx, edy);
            if (eLen > R - 10) { ex = 120 + (edx / eLen) * (R - 10); ey = 120 + (edy / eLen) * (R - 10); }
            ctx.save();
            ctx.strokeStyle = p.medic;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 1.3;
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(120, 120); ctx.lineTo(ex, ey); ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = 0.55 + 0.45 * pulse;
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(ex, ey, 9 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
            ctx.font = '700 7.5px "Geist Mono", monospace';
            ctx.fillStyle = p.medic;
            ctx.textAlign = 'center';
            ctx.fillText(`ENG ${Math.round(Math.hypot(ewx, ewy))}m`, ex, ey > 36 ? ey - 14 : ey + 15);
            ctx.restore();
          }
        }
      }

      // Live Squad Rally overlay (following TL in real time)
      if (st.rally && st.uiT < st.rally.untilT) {
        const pulse = 0.5 + 0.5 * Math.sin(st.uiT * 6);
        if (st.rally.isLocalTl) {
          const waveR = 12 + ((st.uiT * 26) % 24);
          ctx.save();
          ctx.strokeStyle = p.tl;
          ctx.globalAlpha = Math.max(0.18, 1 - (waveR - 12) / 24);
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(120, 120, waveR, 0, Math.PI * 2); ctx.stroke();
          if (waveR > 20) {
            ctx.globalAlpha = 0.55;
            ctx.strokeStyle = p.accent;
            ctx.beginPath(); ctx.arc(120, 120, waveR - 10, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();
        } else {
          const tlMate = squad.find((m) => m.id === st.rally.targetId);
          if (tlMate) {
            const [rwx, rwy] = getSquadMemberPos(tlMate);
            const rDistM = Math.round(Math.hypot(rwx, rwy));
            let [rx, ry] = worldTo240(rwx, rwy, pxPerM, hdgRad);
            const rdx = rx - 120, rdy = ry - 120;
            const rLen = Math.hypot(rdx, rdy);
            const clamped = rLen > R - 10;
            if (clamped) {
              rx = 120 + (rdx / rLen) * (R - 10);
              ry = 120 + (rdy / rLen) * (R - 10);
            }
            ctx.save();
            if (st.status === 'ALIVE' && rDistM > 12) {
              ctx.strokeStyle = p.tl;
              ctx.globalAlpha = 0.72;
              ctx.lineWidth = 1.2;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(120, 120);
              ctx.lineTo(rx, ry);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.globalAlpha = 0.55 + 0.45 * pulse;
            ctx.strokeStyle = p.tl;
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(rx, ry, 9 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
            ctx.font = '700 7.5px "Geist Mono", monospace';
            ctx.fillStyle = p.tl;
            ctx.textAlign = 'center';
            ctx.fillText(`RLY ${rDistM}m`, rx, ry > 36 ? ry - 14 : ry + 15);
            ctx.restore();
          }
        }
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

      // Center player chevron (rotates in NORTH-UP mode)
      ctx.save();
      ctx.translate(120, 120);
      ctx.rotate(arrowRad);
      ctx.fillStyle = st.status === 'MEDIC' ? p.medic : (st.status === 'ELIMINATED' ? p.dead : p.text);
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2); ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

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
      } else if (st.engCall && st.uiT < st.engCall.untilT) {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(st.uiT * 4.5));
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = p.medic;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(120, 120, 117, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (st.rally && st.uiT < st.rally.untilT) {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(st.uiT * 4.5));
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = p.tl;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(120, 120, 117, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (st.supportReq && st.uiT < st.supportReq.untilT) {
        ctx.strokeStyle = p.tl;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(120, 120, 117, 0, Math.PI * 2); ctx.stroke();
      }

      // Active Objective Operation ("MANIPULAR") ring + bottom progress capsule
      if (st.activeOp && st.matchCtrl.phase === 'RUNNING') {
        const op = st.activeOp;
        const ms = st.assignedMissions[op.missionIdx];
        if (ms) {
          const isBlast = op.phase === 'BLAST';
          const isCarry = op.phase === 'CARRYING';
          const frac = isBlast
            ? Math.max(0, 1 - op.elapsedSec / Math.max(1, op.blastSec))
            : Math.min(1, op.elapsedSec / Math.max(1, op.durationSec));
          const pct = Math.round(frac * 100);
          const oCol = isBlast ? p.bomb : (isCarry ? p.medic : p.accent);

          drawRingArc(117, 4, frac * 360, oCol);
          roundRect(46, 168, 148, 24, 6);
          ctx.fillStyle = 'rgba(10, 14, 12, 0.94)';
          ctx.fill();
          ctx.strokeStyle = oCol;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.fillStyle = oCol;
          ctx.font = '700 8.5px "Geist Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const remS = Math.max(0, Math.ceil((isBlast ? op.blastSec : op.durationSec) - op.elapsedSec));
          let capTxt = `${missionActionLabel(ms.action)} ${pct}%`;
          if (isBlast) capTxt = `DETONA ${String(remS).padStart(2, '0')}s !`;
          else if (isCarry) capTxt = `TRANSPORT -> DST`;
          else if (ms.action === 'DEFUSE') capTxt = `DESACT ${formatMMSS(remS)}`;
          ctx.fillText(capTxt, 120, 177);

          ctx.fillStyle = p.ringDark;
          ctx.fillRect(58, 185, 124, 3.5);
          ctx.fillStyle = oCol;
          ctx.fillRect(58, 185, 124 * frac, 3.5);
        }
      } else if (st.nearMissionIdx >= 0 && st.matchCtrl.phase === 'RUNNING' && st.status === 'ALIVE') {
        const nm = st.assignedMissions[st.nearMissionIdx];
        if (nm && !nm.completed) {
          const ok = canRoleManipulate(nm);
          const nCol = ok ? p.accent : p.bomb;
          roundRect(46, 172, 148, 20, 6);
          ctx.fillStyle = 'rgba(10, 14, 12, 0.90)';
          ctx.fill();
          ctx.strokeStyle = nCol;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = nCol;
          ctx.font = '700 8px "Geist Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ok ? `OK: ${missionActionLabel(nm.action)} (${nm.id})` : `${nm.id} · REQ: ${nm.reqRole}`, 120, 182.5);
        }
      }

      // Global GM Match Control Overlay (COUNTDOWN / PAUSED / EMERGENCY)
      if (st.matchCtrl.phase !== 'RUNNING') {
        const ph = st.matchCtrl.phase;
        const em = ph === 'EMERGENCY';
        const mc = em ? p.bomb : p.tl;
        ctx.save();
        ctx.fillStyle = em ? 'rgba(42, 10, 10, 0.88)' : 'rgba(10, 12, 10, 0.82)';
        ctx.beginPath(); ctx.arc(120, 120, 118, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = mc;
        ctx.lineWidth = em ? 6 : 4;
        ctx.beginPath(); ctx.arc(120, 120, 115, 0, Math.PI * 2); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = mc;
        ctx.font = '700 12px "Geist", sans-serif';
        if (ph === 'COUNTDOWN') {
          ctx.fillText(st.lang === 'EN' ? 'MATCH START' : 'INICIO PARTIDA', 120, 88);
          ctx.fillStyle = p.text;
          ctx.font = '700 32px "Geist Mono", monospace';
          ctx.fillText(formatMMSS(st.matchCtrl.remSec), 120, 124);
          ctx.fillStyle = p.textDim;
          ctx.font = '600 8.5px "Geist Mono", monospace';
          ctx.fillText('MSG_MATCH_CTRL · GM', 120, 158);
        } else if (ph === 'PAUSED') {
          ctx.fillText(st.lang === 'EN' ? 'MATCH PAUSED' : 'PARTIDA PAUSADA', 120, 98);
          ctx.fillStyle = p.text;
          ctx.font = '700 13px "Geist Mono", monospace';
          ctx.fillText(st.lang === 'EN' ? 'RETURN TO BASE' : 'REGRESO A BASE', 120, 124);
          ctx.fillStyle = p.textDim;
          ctx.font = '500 8.5px "Geist", sans-serif';
          ctx.fillText('SUSPENSION TEMPORAL GM', 120, 150);
        } else {
          ctx.fillText(st.lang === 'EN' ? '! EMERGENCY STOP !' : '! EMERGENCIA !', 120, 98);
          ctx.fillStyle = p.text;
          ctx.font = '700 13px "Geist Mono", monospace';
          ctx.fillText(st.lang === 'EN' ? 'STOP PLAY IMMEDIATELY' : 'PARADA INMEDIATA', 120, 126);
          ctx.fillStyle = p.bomb;
          ctx.font = '600 8.5px "Geist Mono", monospace';
          ctx.fillText('SEGURO PUESTO · ESPERA GM', 120, 152);
        }
        ctx.restore();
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

    function drawTlOrdersScreen(p) {
      const items = getTlOrdersItems();
      const n = items.length;
      const cur = st.tlOrdersIdx % n;
      const prev = (cur + n - 1) % n;
      const next = (cur + 1) % n;
      const curItem = items[cur];
      const acc = p[curItem.accent] || p.tl;

      drawCarouselShell(p, tr().tlOrdersTitle, acc, cur, n, st.uiT - st.menuActivityT, 10, tr().btnOk);

      const drawSideRow = (item, y) => {
        roundRect(40, y - 13, 166, 26, 6);
        ctx.fillStyle = p.surface; ctx.fill();
        ctx.strokeStyle = p.ringDark; ctx.lineWidth = 1; ctx.stroke();
        drawMenuIcon(item.icon, 55, y, p.textDim);
        ctx.fillStyle = p.textDim;
        ctx.font = '500 9.5px "Geist", sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(item.label, 68, y + 0.5);
      };

      drawSideRow(items[prev], 78);

      roundRect(28, 102, 192, 40, 8);
      ctx.fillStyle = p.accentSoft;
      ctx.fill();
      ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.stroke();
      roundRect(28, 106, 5, 32, 2);
      ctx.fillStyle = acc; ctx.fill();
      drawMenuIcon(curItem.icon, 44, 122, acc);
      ctx.fillStyle = p.text;
      ctx.font = '700 11.5px "Geist", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(curItem.label, 58, 122.5);

      drawSideRow(items[next], 166);
    }

    function drawMissionsScreen(p) {
      const total = st.assignedMissions.length + 1;
      const cur = st.missionsIdx % total;
      const isBack = cur >= st.assignedMissions.length;
      const m = isBack ? null : st.assignedMissions[cur];
      const acc = isBack ? p.medic : (m.completed ? p.dead : (m.issuer === 'CMD' ? p.ally : p.tl));

      const hintTxt = isBack
        ? tr().btnOk
        : (!m.acked ? 'OK: CONFIRMAR ACK' : (!m.shared ? 'OK: ENVIAR ESCUADRA' : 'OK: ACERCAR <=6m'));
      drawCarouselShell(p, tr().missionsTitle, acc, cur, total, st.uiT - st.menuActivityT, 10, hintTxt);

      if (isBack) {
        roundRect(42, 102, 156, 40, 8);
        ctx.fillStyle = p.accentSoft; ctx.fill();
        ctx.strokeStyle = p.medic; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = p.text;
        ctx.font = '700 12px "Geist", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tr().cfgBack, 120, 122);
        return;
      }

      // Main mission card
      roundRect(26, 74, 188, 92, 9);
      ctx.fillStyle = p.surface; ctx.fill();
      ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.stroke();

      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = acc;
      ctx.font = '700 9.5px "Geist Mono", monospace';
      ctx.fillText(`${m.id} · ${m.issuer} · ${m.code}`, 38, 91);

      ctx.textAlign = 'right';
      ctx.fillStyle = m.reqRole === 'ENG' ? p.medic : p.accent;
      ctx.fillText(`REQ:${m.reqRole}`, 202, 91);

      ctx.textAlign = 'center';
      ctx.fillStyle = p.text;
      ctx.font = '700 11px "Geist", sans-serif';
      ctx.fillText(st.lang === 'EN' ? m.titleEn : m.titleEs, 120, 114);

      // Status pills
      const stBadge = m.completed ? 'COMPLETADA' : (m.shared ? 'COMPARTIDA SQ' : (m.acked ? 'ACK OK · SIN COMPARTIR' : 'NUEVA · SIN ACK'));
      const bCol = m.completed ? p.dead : (m.shared ? p.accent : p.tl);
      roundRect(42, 132, 156, 22, 6);
      ctx.fillStyle = p.bg; ctx.fill();
      ctx.strokeStyle = bCol; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = bCol;
      ctx.font = '700 8.5px "Geist Mono", monospace';
      ctx.fillText(stBadge, 120, 143.5);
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

    const pipCanvas = document.getElementById('tars-pip-screen');
    const pipCtx = pipCanvas && pipCanvas.getContext ? pipCanvas.getContext('2d') : null;

    function pipRoundRect(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function worldToPipRect(wx, wy, pxPerM, effHdgRad, x0, y0, w, h, margin = 12) {
      const cx = x0 + w / 2;
      const cy = y0 + h / 2;
      const c = Math.cos(effHdgRad);
      const s = Math.sin(effHdgRad);
      let dx = (wx * c - wy * s) * pxPerM;
      let dy = -(wx * s + wy * c) * pxPerM;
      const hw = w / 2 - margin;
      const hh = h / 2 - margin;
      const inside = Math.abs(dx) <= hw && Math.abs(dy) <= hh;
      if (!inside) {
        let t = 1;
        if (Math.abs(dx) > 1e-6) t = Math.min(t, hw / Math.abs(dx));
        if (Math.abs(dy) > 1e-6) t = Math.min(t, hh / Math.abs(dy));
        dx *= t;
        dy *= t;
      }
      return { x: cx + dx, y: cy + dy, inside };
    }

    function rayToPipBorder(angleDeg, x0, y0, w, h, margin = 11) {
      const cx = x0 + w / 2;
      const cy = y0 + h / 2;
      const hw = w / 2 - margin;
      const hh = h / 2 - margin;
      const rad = (angleDeg * Math.PI) / 180;
      const ux = Math.sin(rad);
      const uy = -Math.cos(rad);
      let t = 1e9;
      if (Math.abs(ux) > 1e-6) t = Math.min(t, hw / Math.abs(ux));
      if (Math.abs(uy) > 1e-6) t = Math.min(t, hh / Math.abs(uy));
      return { x: cx + ux * t, y: cy + uy * t };
    }

    function drawPipRectangularRadar(p, W, H, topH, botH, splitX) {
      const midH = H - topH - botH;
      const collapsed = Boolean(st.pipPanelCollapsed);
      const paneW = collapsed ? W : splitX;
      const cx = paneW / 2;
      const cy = topH + midH / 2;
      const scaleR = 118;
      const pxPerM = scaleR / zoomM();
      const isNorthUp = st.mapOrient === 'NORTH';
      const effHdg = isNorthUp ? 0 : st.heading;
      const effHdgRad = (effHdg * Math.PI) / 180;
      const arrowRad = ((isNorthUp ? st.heading : 0) * Math.PI) / 180;
      const mapMode = MAP_MODES[st.mapModeIdx];

      pipCtx.save();
      pipCtx.beginPath();
      pipCtx.rect(0, topH, paneW, midH);
      pipCtx.clip();

      // 1. Full-rectangle background map (PNOA satellite OR CQB blueprint — zero circular clip)
      pipCtx.fillStyle = p.bg;
      pipCtx.fillRect(0, topH, paneW, midH);
      if (mapMode !== 'OFF') {
        if (st.match.mapType === 'CQB') {
          drawCqbFloorplan(pipCtx, cx, cy, pxPerM, effHdgRad, p, mapMode, true);
        } else if (satImgReady) {
          const mapPxSize = SAT_MAP_SIZE_M * pxPerM;
          pipCtx.save();
          pipCtx.translate(cx, cy);
          pipCtx.rotate(-effHdgRad);
          if (mapMode === 'GRIS') {
            pipCtx.filter = 'grayscale(1) brightness(0.46) contrast(1.18)';
          } else if (mapMode === 'TEMA') {
            pipCtx.filter = 'grayscale(1) brightness(0.42) contrast(1.22)';
          } else {
            pipCtx.filter = 'brightness(0.48) contrast(1.12) saturate(0.88)';
          }
          pipCtx.drawImage(satImg, -mapPxSize / 2, -mapPxSize / 2, mapPxSize, mapPxSize);
          pipCtx.filter = 'none';
          if (mapMode === 'TEMA') {
            pipCtx.globalCompositeOperation = 'multiply';
            pipCtx.fillStyle = p.accent;
            pipCtx.fillRect(-mapPxSize / 2, -mapPxSize / 2, mapPxSize, mapPxSize);
            pipCtx.globalCompositeOperation = 'source-over';
          }
          pipCtx.restore();
        } else {
          const landA = mapMode === 'GRIS' ? '#17191a' : (mapMode === 'TEMA' ? p.surface : p.landA);
          const landB = mapMode === 'GRIS' ? '#212426' : (mapMode === 'TEMA' ? p.accentSoft : p.landB);
          for (const w of woods) {
            const pt = worldToPipRect(w.x, w.y, pxPerM, effHdgRad, 0, topH, paneW, midH, -300);
            const sr = w.r * pxPerM;
            pipCtx.fillStyle = landA;
            pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, sr, 0, Math.PI * 2); pipCtx.fill();
            pipCtx.fillStyle = landB;
            pipCtx.beginPath(); pipCtx.arc(pt.x + sr * 0.14, pt.y - sr * 0.1, sr * 0.6, 0, Math.PI * 2); pipCtx.fill();
          }
        }
      }

      // 2. Rotatable 60-deg FOV cone
      pipCtx.save();
      pipCtx.translate(cx, cy);
      pipCtx.rotate(arrowRad);
      pipCtx.fillStyle = p.fov;
      pipCtx.beginPath();
      pipCtx.moveTo(0, 0);
      pipCtx.arc(0, 0, scaleR + 70, -Math.PI * 0.67, -Math.PI * 0.33);
      pipCtx.closePath();
      pipCtx.fill();
      pipCtx.restore();

      // 3. Full-rectangle tactical crosshair + clipped distance rings (50%, 100%, 150%)
      pipCtx.strokeStyle = p.ringDark;
      pipCtx.lineWidth = 1;
      pipCtx.beginPath();
      pipCtx.moveTo(0, cy + 0.5); pipCtx.lineTo(paneW, cy + 0.5);
      pipCtx.moveTo(cx + 0.5, topH); pipCtx.lineTo(cx + 0.5, H - botH);
      pipCtx.stroke();

      [0.5, 1.0, 1.5].forEach((f, idx) => {
        pipCtx.strokeStyle = idx === 1 ? p.ringOuter : p.ringDark;
        pipCtx.beginPath();
        pipCtx.arc(cx, cy, scaleR * f, 0, Math.PI * 2);
        pipCtx.stroke();
      });

      pipCtx.fillStyle = p.textDim;
      pipCtx.font = '600 9px "Geist Mono", monospace';
      pipCtx.textAlign = 'left';
      pipCtx.textBaseline = 'bottom';
      pipCtx.fillText(`${Math.round(zoomM() * 0.5)}m`, cx + 4, cy - scaleR * 0.5 + 3);
      pipCtx.fillText(`${zoomM()}m`, cx + 4, cy - scaleR + 3);

      // 4. Objectives & assigned missions across the full rectangular viewport
      pipCtx.textBaseline = 'middle';
      for (const obj of st.match.objectives) {
        if (Math.hypot(obj.x, obj.y) > obj.triggerM) continue;
        const pt = worldToPipRect(obj.x, obj.y, pxPerM, effHdgRad, 0, topH, paneW, midH, 16);
        const oCol = obj.kind === 'bomb' ? p.bomb : (obj.kind === 'extract' ? p.medic : p.tl);
        pipCtx.strokeStyle = oCol;
        pipCtx.fillStyle = oCol;
        pipCtx.lineWidth = 1.6;
        if (obj.kind === 'flag' || obj.kind === 'bomb') {
          pipCtx.beginPath();
          pipCtx.moveTo(pt.x, pt.y - 6); pipCtx.lineTo(pt.x + 6, pt.y);
          pipCtx.lineTo(pt.x, pt.y + 6); pipCtx.lineTo(pt.x - 6, pt.y);
          pipCtx.closePath(); pipCtx.stroke();
          pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, 2, 0, Math.PI * 2); pipCtx.fill();
        } else {
          pipCtx.strokeRect(pt.x - 5, pt.y - 5, 10, 10);
          pipCtx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        }
        pipCtx.font = '700 9px "Geist Mono", monospace';
        pipCtx.textAlign = 'center';
        pipCtx.fillText(obj.label, pt.x, pt.y - 12);
      }

      for (const ms of (st.assignedMissions || [])) {
        if (ms.completed) continue;
        const pt = worldToPipRect(ms.x, ms.y, pxPerM, effHdgRad, 0, topH, paneW, midH, 16);
        const mCol = ms.issuer === 'CMD' ? p.ally : p.tl;
        pipCtx.fillStyle = mCol;
        pipCtx.beginPath();
        pipCtx.moveTo(pt.x, pt.y - 5); pipCtx.lineTo(pt.x + 5, pt.y);
        pipCtx.lineTo(pt.x, pt.y + 5); pipCtx.lineTo(pt.x - 5, pt.y);
        pipCtx.closePath(); pipCtx.fill();
        pipCtx.font = '700 8.5px "Geist Mono", monospace';
        pipCtx.textAlign = 'center';
        pipCtx.fillText(ms.id, pt.x, pt.y + 11);
      }

      // 5. Contact pings
      for (const ping of st.pings) {
        if (st.uiT > ping.untilT) continue;
        const pt = worldToPipRect(ping.x, ping.y, pxPerM, effHdgRad, 0, topH, paneW, midH, 14);
        const ur = Math.max(8, Math.min(28, ping.unc * pxPerM));
        const age = st.uiT - ping.createdT;
        pipCtx.save();
        pipCtx.globalAlpha = Math.max(0.3, 1 - age / 15);
        pipCtx.strokeStyle = p.bomb;
        pipCtx.lineWidth = 1.6;
        pipCtx.setLineDash([3, 2]);
        pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, ur, 0, Math.PI * 2); pipCtx.stroke();
        pipCtx.setLineDash([]);
        pipCtx.beginPath();
        pipCtx.moveTo(pt.x - 4, pt.y - 4); pipCtx.lineTo(pt.x + 4, pt.y + 4);
        pipCtx.moveTo(pt.x - 4, pt.y + 4); pipCtx.lineTo(pt.x + 4, pt.y - 4);
        pipCtx.stroke();
        pipCtx.restore();
      }

      // 6. Rally / Eng call markers
      if (st.rally && st.uiT < st.rally.untilT) {
        const pulse = 0.5 + 0.5 * Math.sin(st.uiT * 6);
        if (st.rally.isLocalTl) {
          pipCtx.strokeStyle = p.tl;
          pipCtx.lineWidth = 1.5;
          pipCtx.beginPath(); pipCtx.arc(cx, cy, 14 + pulse * 14, 0, Math.PI * 2); pipCtx.stroke();
        } else {
          const tlMate = squad.find((m) => m.id === st.rally.targetId);
          if (tlMate) {
            const [tx, ty] = getSquadMemberPos(tlMate);
            const pt = worldToPipRect(tx, ty, pxPerM, effHdgRad, 0, topH, paneW, midH, 14);
            pipCtx.save();
            pipCtx.strokeStyle = p.tl;
            pipCtx.lineWidth = 1.4;
            pipCtx.setLineDash([4, 4]);
            pipCtx.beginPath(); pipCtx.moveTo(cx, cy); pipCtx.lineTo(pt.x, pt.y); pipCtx.stroke();
            pipCtx.setLineDash([]);
            pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, 10 + pulse * 4, 0, Math.PI * 2); pipCtx.stroke();
            pipCtx.restore();
          }
        }
      }

      // 7. Squadmates
      for (const m of squad) {
        const [wx, wy] = getSquadMemberPos(m);
        const pt = worldToPipRect(wx, wy, pxPerM, effHdgRad, 0, topH, paneW, midH, 16);
        const col = m.status === 'ELIMINATED'
          ? p.dead
          : (m.status === 'MEDIC' ? p.medic : (m.role === 'TL' ? p.tl : (m.role === 'MED' ? p.medic : (m.sameSquad ? p.accent : p.ally))));

        if (m.status === 'MEDIC' && Math.floor(st.uiT * 3) % 2 === 0) {
          pipCtx.strokeStyle = p.bomb;
          pipCtx.lineWidth = 1.5;
          pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, 9, 0, Math.PI * 2); pipCtx.stroke();
        }
        if (m.status === 'ELIMINATED') {
          pipCtx.strokeStyle = col; pipCtx.lineWidth = 2;
          pipCtx.beginPath();
          pipCtx.moveTo(pt.x - 4, pt.y - 4); pipCtx.lineTo(pt.x + 4, pt.y + 4);
          pipCtx.moveTo(pt.x - 4, pt.y + 4); pipCtx.lineTo(pt.x + 4, pt.y - 4);
          pipCtx.stroke();
        } else if (m.role === 'MED') {
          pipCtx.fillStyle = p.bg;
          pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2); pipCtx.fill();
          pipCtx.strokeStyle = p.medic; pipCtx.lineWidth = 1.4;
          pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2); pipCtx.stroke();
          pipCtx.fillStyle = p.medic;
          pipCtx.fillRect(pt.x - 3.2, pt.y - 0.9, 6.4, 1.8);
          pipCtx.fillRect(pt.x - 0.9, pt.y - 3.2, 1.8, 6.4);
        } else if (m.role === 'TL') {
          pipCtx.fillStyle = col;
          pipCtx.beginPath();
          pipCtx.moveTo(pt.x, pt.y - 5.5); pipCtx.lineTo(pt.x + 5.5, pt.y);
          pipCtx.lineTo(pt.x, pt.y + 5.5); pipCtx.lineTo(pt.x - 5.5, pt.y);
          pipCtx.closePath(); pipCtx.fill();
        } else {
          pipCtx.fillStyle = col;
          pipCtx.beginPath(); pipCtx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2); pipCtx.fill();
        }

        pipCtx.font = '700 9px "Geist Mono", monospace';
        pipCtx.textAlign = 'center';
        pipCtx.strokeStyle = 'rgba(6, 10, 8, 0.85)';
        pipCtx.lineWidth = 2.6;
        pipCtx.strokeText(m.id, pt.x, pt.y + 12);
        pipCtx.fillStyle = col;
        pipCtx.fillText(m.id, pt.x, pt.y + 12);
      }

      // 8. Center player chevron (rotates with heading in NORTH-UP)
      pipCtx.save();
      pipCtx.translate(cx, cy);
      pipCtx.rotate(arrowRad);
      pipCtx.fillStyle = p.bg;
      pipCtx.beginPath();
      pipCtx.moveTo(0, -9.5); pipCtx.lineTo(7, 6.5); pipCtx.lineTo(0, 3); pipCtx.lineTo(-7, 6.5);
      pipCtx.closePath(); pipCtx.fill();
      pipCtx.fillStyle = st.status === 'MEDIC' ? p.medic : (st.status === 'ELIMINATED' ? p.dead : p.text);
      pipCtx.beginPath();
      pipCtx.moveTo(0, -8); pipCtx.lineTo(5.5, 5.5); pipCtx.lineTo(0, 2); pipCtx.lineTo(-5.5, 5.5);
      pipCtx.closePath(); pipCtx.fill();
      pipCtx.restore();

      pipCtx.restore(); // end rectangular clip

      // 9. Cardinal markers pinned to the rectangular border (N badge + E/S/W ticks)
      [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([lbl, az]) => {
        const rel = ((az - effHdg) % 360 + 360) % 360;
        const bp = rayToPipBorder(rel, 0, topH, paneW, midH, 12);
        if (lbl === 'N') {
          pipCtx.fillStyle = p.north;
          pipCtx.beginPath(); pipCtx.arc(bp.x, bp.y, 8.5, 0, Math.PI * 2); pipCtx.fill();
          pipCtx.fillStyle = '#0d0f12';
          pipCtx.font = '700 10px "Geist Mono", monospace';
          pipCtx.textAlign = 'center';
          pipCtx.textBaseline = 'middle';
          pipCtx.fillText('N', bp.x, bp.y + 0.5);
        } else {
          pipCtx.fillStyle = p.surface;
          pipCtx.fillRect(bp.x - 6, bp.y - 6, 12, 12);
          pipCtx.fillStyle = p.textDim;
          pipCtx.font = '700 9px "Geist Mono", monospace';
          pipCtx.textAlign = 'center';
          pipCtx.textBaseline = 'middle';
          pipCtx.fillText(lbl, bp.x, bp.y + 0.5);
        }
      });

      // 10. Crisp corner brackets on the rectangular viewport
      pipCtx.strokeStyle = p.ringOuter;
      pipCtx.lineWidth = 1.5;
      const bx0 = 3, bx1 = paneW - 3, by0 = topH + 3, by1 = H - botH - 3, bl = 9;
      pipCtx.beginPath();
      pipCtx.moveTo(bx0, by0 + bl); pipCtx.lineTo(bx0, by0); pipCtx.lineTo(bx0 + bl, by0);
      pipCtx.moveTo(bx1 - bl, by0); pipCtx.lineTo(bx1, by0); pipCtx.lineTo(bx1, by0 + bl);
      pipCtx.moveTo(bx0, by1 - bl); pipCtx.lineTo(bx0, by1); pipCtx.lineTo(bx0 + bl, by1);
      pipCtx.moveTo(bx1 - bl, by1); pipCtx.lineTo(bx1, by1); pipCtx.lineTo(bx1, by1 - bl);
      pipCtx.stroke();

      // 11. Floating expand tab + critical alert pill when right panel is collapsed
      if (collapsed) {
        const en = st.lang === 'EN';
        const tw = 74, th = 20, tx = paneW - tw - 6, ty = H - botH - th - 6;
        pipRoundRect(pipCtx, tx, ty, tw, th, 4);
        pipCtx.fillStyle = p.surface; pipCtx.fill();
        pipCtx.strokeStyle = p.ringOuter; pipCtx.lineWidth = 1; pipCtx.stroke();
        pipCtx.fillStyle = p.accent;
        pipCtx.font = '700 9.5px "Geist Mono", monospace';
        pipCtx.textAlign = 'center'; pipCtx.textBaseline = 'middle';
        pipCtx.fillText(`<< ${en ? 'SQD' : 'ESC'}:${squad.length}`, tx + tw / 2, ty + th / 2);

        if (st.status !== 'ALIVE' || st.matchCtrl.phase !== 'RUNNING' || st.activeOp) {
          const pw = 148, ph = 20, px = 6, py = H - botH - ph - 6;
          const pCol = st.matchCtrl.phase === 'EMERGENCY' ? p.bomb : (st.status === 'MEDIC' ? p.medic : p.accent);
          const pTxt = st.matchCtrl.phase === 'EMERGENCY' ? '! EMERGENCIA GM !'
            : (st.activeOp ? `OP ${Math.round(Math.min(1, st.activeOp.elapsedSec / Math.max(1, st.activeOp.durationSec)) * 100)}%`
              : (st.status === 'MEDIC' ? `MED ${formatMMSS(st.bleedoutRemaining)}` : 'IR A RESPAWN'));
          pipRoundRect(pipCtx, px, py, pw, ph, 4);
          pipCtx.fillStyle = p.alertBg; pipCtx.fill();
          pipCtx.strokeStyle = pCol; pipCtx.stroke();
          pipCtx.fillStyle = pCol;
          pipCtx.fillText(pTxt, px + pw / 2, py + ph / 2);
        }
      }

      // 12. Flashing combat status border
      if (st.status !== 'ALIVE') {
        const flash = Math.floor(st.uiT * 3) % 2 === 0;
        pipCtx.strokeStyle = st.status === 'MEDIC' ? (flash ? p.bomb : p.medic) : p.dead;
        pipCtx.lineWidth = 2.5;
        pipCtx.strokeRect(2, topH + 2, paneW - 4, midH - 4);
      }

      // 13. Floating tactical toast at top of map pane
      if (st.toast && st.uiT < st.toast.untilT) {
        const tCol = p[st.toast.colKey] || p.accent;
        const tw = Math.min(268, paneW - 24), th = 32;
        const tx = (paneW - tw) / 2, ty = topH + 8;
        pipRoundRect(pipCtx, tx, ty, tw, th, 5);
        pipCtx.fillStyle = 'rgba(8, 14, 10, 0.94)'; pipCtx.fill();
        pipCtx.strokeStyle = tCol; pipCtx.lineWidth = 1.2; pipCtx.stroke();
        pipCtx.textAlign = 'center'; pipCtx.textBaseline = 'middle';
        pipCtx.fillStyle = tCol;
        pipCtx.font = '700 10px "Geist Mono", monospace';
        pipCtx.fillText(st.toast.title, tx + tw / 2, ty + 11);
        pipCtx.fillStyle = p.text;
        pipCtx.font = '500 9.5px "Geist Mono", monospace';
        pipCtx.fillText(st.toast.detail, tx + tw / 2, ty + 23);
      }
    }

    function drawPipRectangularMenuView(p, W, H, topH, botH) {
      const midH = H - topH - botH;
      const t = tr();
      const en = st.lang === 'EN';
      pipCtx.fillStyle = p.bg;
      pipCtx.fillRect(0, topH, W, midH);

      const drawList = (title, accentCol, rows, selIdx, rightInfo) => {
        const listX = 12;
        const listW = rightInfo ? 286 : (W - 24);
        const listY0 = topH + 30;
        const rowH = Math.max(24, Math.floor((midH - 38) / Math.max(1, rows.length)));

        pipCtx.fillStyle = accentCol;
        pipCtx.font = '700 12.5px "Geist Mono", monospace';
        pipCtx.textAlign = 'left';
        pipCtx.textBaseline = 'middle';
        pipCtx.fillText(title, listX, topH + 16);

        rows.forEach((row, i) => {
          const sel = i === selIdx;
          const ry = listY0 + i * rowH;
          if (sel) {
            pipRoundRect(pipCtx, listX, ry + 1, listW, rowH - 3, 4);
            pipCtx.fillStyle = p.accentSoft; pipCtx.fill();
            pipCtx.strokeStyle = accentCol; pipCtx.lineWidth = 1.2; pipCtx.stroke();
            pipCtx.fillStyle = accentCol;
            pipCtx.fillRect(listX + 2, ry + 4, 4, rowH - 9);
          } else {
            pipCtx.fillStyle = p.ringDark;
            pipCtx.fillRect(listX + 4, ry + rowH - 1, listW - 8, 1);
          }
          pipCtx.font = '700 11.5px "Geist Mono", monospace';
          pipCtx.textAlign = 'left';
          pipCtx.fillStyle = sel ? p.text : p.textDim;
          pipCtx.fillText(sel ? '>' : ' ', listX + 10, ry + rowH / 2);
          pipCtx.fillText(row.label, listX + 24, ry + rowH / 2);
          if (row.val) {
            pipCtx.font = '700 10.5px "Geist Mono", monospace';
            pipCtx.textAlign = 'right';
            pipCtx.fillStyle = sel ? (p[row.col] || accentCol) : p.textDim;
            pipCtx.fillText(row.val, listX + listW - 10, ry + rowH / 2);
          }
        });

        if (rightInfo) {
          const cx = listX + listW + 12, cw = W - cx - 12, ch = midH - 38;
          pipRoundRect(pipCtx, cx, listY0, cw, ch, 6);
          pipCtx.fillStyle = p.surface; pipCtx.fill();
          pipCtx.strokeStyle = p.ringOuter; pipCtx.lineWidth = 1; pipCtx.stroke();
          pipCtx.textAlign = 'center';
          pipCtx.fillStyle = p.textDim;
          pipCtx.font = '600 9.5px "Geist Mono", monospace';
          pipCtx.fillText(en ? 'SELECTED' : 'SELECCION', cx + cw / 2, listY0 + 18);
          pipCtx.fillStyle = accentCol;
          pipCtx.font = '700 11.5px "Geist Mono", monospace';
          pipCtx.fillText(rightInfo.title, cx + cw / 2, listY0 + 48);
          pipCtx.fillStyle = p.text;
          pipCtx.font = '500 9.5px "Geist Mono", monospace';
          pipCtx.fillText(rightInfo.sub, cx + cw / 2, listY0 + 74);
          pipCtx.fillStyle = p.ringDark;
          pipCtx.fillRect(cx + 12, listY0 + 96, cw - 24, 1);
          pipCtx.fillStyle = p.textDim;
          pipCtx.fillText(`${en ? 'ROLE' : 'ROL'}: ${st.match.role}`, cx + cw / 2, listY0 + 120);
          pipCtx.fillText(`${st.match.squadLabel} · ${zoomM()}m`, cx + cw / 2, listY0 + 144);
          pipCtx.fillStyle = p.accent;
          pipCtx.font = '700 10.5px "Geist Mono", monospace';
          pipCtx.fillText(`BAT ${st.stats.battery}%`, cx + cw / 2, listY0 + 168);
        }
      };

      if (st.view === 'MENU') {
        const items = getMenuItems();
        const selIdx = st.menuIdx % items.length;
        const cur = items[selIdx];
        drawList(t.menuTitle, p[cur.accent] || p.accent, items, selIdx, {
          title: cur.label,
          sub: en ? 'Press OK to open' : 'Pulsa OK para entrar'
        });
      } else if (st.view === 'TL_ORDERS') {
        const items = getTlOrdersItems();
        drawList(t.tlOrdersTitle, p.tl, items, st.tlOrdersIdx % items.length, null);
      } else if (st.view === 'MISSIONS') {
        const rows = st.assignedMissions.map((m) => ({
          label: `${m.id} ${m.code} (${missionActionLabel(m.action)})`,
          val: m.completed ? 'OK' : (m.shared ? 'SQD' : (m.acked ? 'ACK' : 'NEW')),
          col: m.completed ? 'accent' : 'tl'
        }));
        rows.push({ label: t.cfgBack, val: '', col: 'medic' });
        drawList(t.missionsTitle, p.tl, rows, st.missionsIdx % rows.length, null);
      } else if (st.view === 'CONFIG') {
        const items = getConfigItems();
        drawList(t.cfgTitle, p.accent, items, st.cfgIdx % items.length, null);
      } else if (st.view === 'PING_DIST') {
        pipCtx.textAlign = 'center'; pipCtx.textBaseline = 'middle';
        pipCtx.fillStyle = p.bomb;
        pipCtx.font = '700 13px "Geist Mono", monospace';
        pipCtx.fillText(t.pingTitle, W / 2, topH + 28);
        const gap = 10, m = 18, cw = (W - 2 * m - gap * 4) / 5, ch = 96, cy = topH + 74;
        PING_PRESETS.forEach((pr, i) => {
          const sel = i === st.pingDistIdx;
          const cx = m + i * (cw + gap);
          pipRoundRect(pipCtx, cx, cy, cw, ch, 6);
          pipCtx.fillStyle = sel ? p.alertBg : p.surface; pipCtx.fill();
          pipCtx.strokeStyle = sel ? p.bomb : p.ringDark; pipCtx.lineWidth = 1.3; pipCtx.stroke();
          pipCtx.fillStyle = sel ? p.text : p.textDim;
          pipCtx.font = '700 15px "Geist Mono", monospace';
          pipCtx.fillText(pr.label, cx + cw / 2, cy + ch / 2 - 8);
          pipCtx.fillStyle = sel ? p.tl : p.textDim;
          pipCtx.font = '600 10px "Geist Mono", monospace';
          pipCtx.fillText(`±${pr.unc}m`, cx + cw / 2, cy + ch - 18);
        });
      } else if (st.view === 'BRIGHTNESS') {
        pipCtx.textAlign = 'center'; pipCtx.textBaseline = 'middle';
        pipCtx.fillStyle = p.accent;
        pipCtx.font = '700 13px "Geist Mono", monospace';
        pipCtx.fillText(t.cfgBright, W / 2, topH + 32);
        pipCtx.fillStyle = p.text;
        pipCtx.font = '700 34px "Geist Mono", monospace';
        pipCtx.fillText(`${BRIGHTNESS_LEVELS[st.brightIdx]}%`, W / 2, topH + 92);
        const bw = 360, gap = 10, sw = (bw - gap * 4) / 5, x0 = (W - bw) / 2, y0 = topH + 142;
        for (let i = 0; i < 5; i++) {
          pipRoundRect(pipCtx, x0 + i * (sw + gap), y0, sw, 34, 4);
          pipCtx.fillStyle = i <= st.brightIdx ? p.accent : p.surface; pipCtx.fill();
          pipCtx.strokeStyle = i <= st.brightIdx ? p.text : p.ringDark; pipCtx.stroke();
        }
      } else if (st.view === 'THEME') {
        const rows = THEMES_ORDER.map((key) => ({
          label: PALETTES[key].nameEs,
          val: key === THEMES_ORDER[st.themeIdx] ? '● ACTIVO' : '',
          col: 'accent'
        }));
        drawList(t.cfgTheme, p.accent, rows, st.themeIdx, null);
      } else if (st.view === 'LANGUAGE') {
        const rows = [
          { label: 'ESPAÑOL', val: st.lang === 'ES' ? '● ES' : '', col: 'medic' },
          { label: 'ENGLISH', val: st.lang === 'EN' ? '● EN' : '', col: 'medic' }
        ];
        drawList(t.cfgLang, p.medic, rows, st.lang === 'ES' ? 0 : 1, null);
      } else if (st.view === 'STATS' || st.view === 'SYS_INFO') {
        const rows = st.view === 'STATS'
          ? [
              { label: 'PINGS ENVIADOS', val: String(st.stats.pingsSent), col: 'bomb' },
              { label: 'ALERTAS MEDICO', val: String(st.stats.medicCalls), col: 'medic' },
              { label: 'BATERIA', val: `${st.stats.battery}%`, col: 'accent' },
              { label: 'RADIO LORA', val: `${st.stats.rssi} dBm / SNR ${st.stats.snr}`, col: 'accent' },
              { label: 'MAPA', val: `${st.match.shortMap} (${st.match.mapKb} KB)`, col: 'tl' }
            ]
          : [
              { label: 'FIRMWARE', val: 'v1.0-PIP (ESP32-S3)', col: 'accent' },
              { label: 'PANTALLA', val: '3.5" IPS 480x320', col: 'text' },
              { label: 'RADIO', val: 'SX1262 868MHz + FEM', col: 'accent' },
              { label: 'ORIENTACION', val: st.mapOrient === 'NORTH' ? 'NORTE ARRIBA' : 'RUMBO ARRIBA', col: 'medic' },
              { label: 'CONTROL', val: '3 BOTONES TACTILES', col: 'textDim' }
            ];
        drawList(st.view === 'STATS' ? t.statsTitle : t.sysTitle, p.accent, rows, -1, null);
      } else {
        // CALIBRATION / CHARGE_NOTICE / CHARGE_ACTIVE / PROVISIONING
        pipCtx.textAlign = 'center'; pipCtx.textBaseline = 'middle';
        pipCtx.fillStyle = p.accent;
        pipCtx.font = '700 14px "Geist Mono", monospace';
        const title = st.view === 'CALIBRATION' ? t.calTitle : (st.view === 'CHARGE_ACTIVE' ? t.chargeActive : t.chargeNotice1);
        const sub = st.view === 'CALIBRATION' ? t.calSub : (st.view === 'CHARGE_ACTIVE' ? t.chargeExit : t.chargeNotice2);
        pipCtx.fillText(title, W / 2, topH + midH / 2 - 14);
        pipCtx.fillStyle = p.text;
        pipCtx.font = '600 11.5px "Geist Mono", monospace';
        pipCtx.fillText(sub, W / 2, topH + midH / 2 + 16);
      }
    }

    function drawPipScreen(p) {
      if (!pipCtx) return;
      const W = 480, H = 320;
      const topH = 28, botH = 24, splitX = 292;
      const midH = H - topH - botH; // 268
      const collapsed = Boolean(st.pipPanelCollapsed);

      pipCtx.save();
      pipCtx.clearRect(0, 0, W, H);
      pipCtx.fillStyle = p.bg;
      pipCtx.fillRect(0, 0, W, H);

      if (st.view !== 'RADAR') {
        drawPipRectangularMenuView(p, W, H, topH, botH);
      } else {
        drawPipRectangularRadar(p, W, H, topH, botH, splitX);
      }

      // 3. Right telemetry & squad/objectives inspector pane (only in RADAR when expanded)
      if (st.view === 'RADAR' && !collapsed) {
      pipCtx.fillStyle = p.surface;
      pipCtx.fillRect(splitX, topH, W - splitX, midH);
      pipCtx.strokeStyle = p.ringOuter;
      pipCtx.lineWidth = 1;
      pipCtx.beginPath();
      pipCtx.moveTo(splitX + 0.5, topH);
      pipCtx.lineTo(splitX + 0.5, H - botH);
      pipCtx.stroke();

      const rx = splitX + 10;
      const rw = W - splitX - 20;
      let ry = topH + 12;

      // Status pill (MATCH_CTRL / ACTIVE_OP / ALIVE / MEDIC / ELIMINATED / ENG_CALL / RALLY / SUPPORT)
      const isMedic = st.status === 'MEDIC';
      const isDead = st.status === 'ELIMINATED';
      const hasRally = Boolean(st.rally && st.uiT < st.rally.untilT);
      const hasEngCall = Boolean(st.engCall && st.uiT < st.engCall.untilT);
      const mcPhase = st.matchCtrl.phase;
      let rallyBanner = '';
      if (hasRally) {
        const remSec = Math.max(1, Math.ceil(st.rally.untilT - st.uiT));
        if (st.rally.isLocalTl) {
          rallyBanner = st.lang === 'EN' ? `RALLY ACTIVE ${remSec}s` : `RALLY ACTIVO ${remSec}s`;
        } else {
          const tlMate = squad.find((m) => m.id === st.rally.targetId);
          const d = tlMate ? Math.round(Math.hypot(...getSquadMemberPos(tlMate))) : 25;
          rallyBanner = st.lang === 'EN' ? `! REGROUP ${d}m` : `! REAGRUPAR ${d}m`;
        }
      }
      let opBanner = '';
      if (st.activeOp) {
        const op = st.activeOp;
        const ms = st.assignedMissions[op.missionIdx];
        const frac = op.phase === 'BLAST'
          ? Math.max(0, 1 - op.elapsedSec / Math.max(1, op.blastSec))
          : Math.min(1, op.elapsedSec / Math.max(1, op.durationSec));
        opBanner = op.phase === 'BLAST'
          ? `DETONA ${Math.max(0, Math.ceil(op.blastSec - op.elapsedSec))}s`
          : `${ms ? missionActionLabel(ms.action).slice(0, 6) : 'OP'} ${Math.round(frac * 100)}%`;
      }
      const stCol = mcPhase === 'EMERGENCY' ? p.bomb
        : (mcPhase !== 'RUNNING' ? p.tl
          : (st.activeOp ? p.accent
            : (isMedic ? p.medic : (isDead ? p.dead : (hasEngCall ? p.medic : (hasRally ? p.tl : p.accent))))));
      const stText = mcPhase === 'EMERGENCY' ? '! EMERGENCIA GM !'
        : (mcPhase === 'PAUSED' ? 'PAUSA · A BASE'
          : (mcPhase === 'COUNTDOWN' ? `INICIO ${formatMMSS(st.matchCtrl.remSec)}`
            : (opBanner || (isMedic
              ? `HERIDO ${formatMMSS(st.bleedoutRemaining)}`
              : (isDead ? 'IR A RESPAWN' : (hasEngCall ? '! LLAMADA ENG' : (hasRally ? rallyBanner : (st.supportReq && st.supportReq.untilT > st.uiT ? 'APOYO ACTIVO' : 'EN LINEA · OK'))))))));
      pipCtx.fillStyle = (isMedic || mcPhase === 'EMERGENCY') ? p.alertBg : p.accentSoft;
      pipCtx.fillRect(rx, ry, rw, 22);
      pipCtx.strokeStyle = stCol;
      pipCtx.lineWidth = 1;
      pipCtx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, 21);
      pipCtx.fillStyle = stCol;
      pipCtx.font = '700 10.5px "Geist Mono", monospace';
      pipCtx.textAlign = 'center';
      pipCtx.textBaseline = 'middle';
      pipCtx.fillText(stText, rx + rw / 2, ry + 11);
      ry += 32;

      // Section: ESCUADRA
      pipCtx.fillStyle = p.textDim;
      pipCtx.font = '600 9.5px "Geist Mono", monospace';
      pipCtx.textAlign = 'left';
      pipCtx.fillText('ESCUADRA (LORA)', rx, ry);
      ry += 10;

      for (const m of squad) {
        const [wx, wy] = getSquadMemberPos(m);
        const distM = Math.round(Math.hypot(wx, wy));
        const dotCol = m.status === 'ELIMINATED'
          ? p.dead
          : (m.status === 'MEDIC' ? p.medic : (m.role === 'MED' ? p.medic : (m.sameSquad ? p.accent : p.ally)));

        pipCtx.fillStyle = p.bg;
        pipCtx.fillRect(rx, ry, rw, 22);
        pipCtx.fillStyle = dotCol;
        pipCtx.beginPath();
        pipCtx.arc(rx + 9, ry + 11, 3.5, 0, Math.PI * 2);
        pipCtx.fill();

        pipCtx.fillStyle = p.text;
        pipCtx.font = '600 11px "Geist Mono", monospace';
        pipCtx.textAlign = 'left';
        pipCtx.fillText(`${m.id}`, rx + 18, ry + 11);

        pipCtx.fillStyle = p.textDim;
        pipCtx.font = '500 9.5px "Geist Mono", monospace';
        const tag = m.status === 'ELIMINATED' ? 'BAJA' : (m.role === 'MED' ? 'MED' : (m.role === 'ENG' ? 'ENG' : (m.sameSquad ? 'SQ1' : 'SQ2')));
        pipCtx.fillText(tag, rx + 48, ry + 11);

        pipCtx.fillStyle = dotCol;
        pipCtx.font = '600 10.5px "Geist Mono", monospace';
        pipCtx.textAlign = 'right';
        pipCtx.fillText(`${distM}m`, rx + rw - 6, ry + 11);
        ry += 25;
      }

      ry += 5;
      // Section: OBJETIVOS
      pipCtx.fillStyle = p.textDim;
      pipCtx.font = '600 9.5px "Geist Mono", monospace';
      pipCtx.textAlign = 'left';
      pipCtx.fillText('OBJETIVOS ACTIVOS', rx, ry);
      ry += 10;

      const objs = (st.assignedMissions || []).filter((m) => !m.completed).slice(0, 2);
      for (const obj of objs) {
        const distM = Math.round(Math.hypot(obj.x, obj.y));
        const oCol = obj.action === 'DEFUSE' || obj.action === 'DESTROY' ? p.bomb : (obj.reqRole === 'ENG' ? p.medic : p.tl);
        pipCtx.fillStyle = p.bg;
        pipCtx.fillRect(rx, ry, rw, 22);
        pipCtx.fillStyle = oCol;
        pipCtx.fillRect(rx + 6, ry + 7, 7, 7);

        pipCtx.fillStyle = p.text;
        pipCtx.font = '600 10px "Geist Mono", monospace';
        pipCtx.textAlign = 'left';
        pipCtx.fillText(`${obj.id} ${obj.code}`, rx + 18, ry + 11);

        pipCtx.fillStyle = oCol;
        pipCtx.textAlign = 'right';
        pipCtx.fillText(obj.reqRole === 'ENG' ? 'ENG' : `${distM}m`, rx + rw - 6, ry + 11);
        ry += 25;
      }

      // Radio footer inside right pane
      pipCtx.fillStyle = p.textDim;
      pipCtx.font = '500 9px "Geist Mono", monospace';
      pipCtx.textAlign = 'left';
      pipCtx.fillText(`868MHz · ${st.stats.rssi}dBm · ${st.match.shortMap}`, rx, H - botH - 9);
      } // end if (st.view === 'RADAR' && !collapsed)

      // 4. Top Status Bar (Y = 0..topH)
      pipCtx.fillStyle = p.surface;
      pipCtx.fillRect(0, 0, W, topH);
      pipCtx.strokeStyle = p.ringOuter;
      pipCtx.beginPath();
      pipCtx.moveTo(0, topH - 0.5);
      pipCtx.lineTo(W, topH - 0.5);
      pipCtx.stroke();

      pipCtx.textBaseline = 'middle';
      pipCtx.font = '700 11.5px "Geist Mono", monospace';
      pipCtx.fillStyle = p.accent;
      pipCtx.textAlign = 'left';
      pipCtx.fillText(`TARS PIP · #01 ${st.match.callsign} (${st.match.role})`, 10, topH / 2);

      const hdgInt = String(Math.round(((st.heading % 360) + 360) % 360)).padStart(3, '0');
      const orientTag = st.mapOrient === 'NORTH' ? ' · N↑' : '';
      pipCtx.fillStyle = p.text;
      pipCtx.textAlign = 'center';
      pipCtx.fillText(`HDG ${hdgInt}°${orientTag} · ${zoomM()}m`, 262, topH / 2);

      pipCtx.fillStyle = p.textDim;
      pipCtx.textAlign = 'right';
      pipCtx.fillText(`GPS 9 · ${st.stats.battery}%`, W - 10, topH / 2);

      // 5. Bottom 3-Button Contextual Bar (Y = H - botH..H)
      pipCtx.fillStyle = p.surface;
      pipCtx.fillRect(0, H - botH, W, botH);
      pipCtx.strokeStyle = p.ringOuter;
      pipCtx.beginPath();
      pipCtx.moveTo(0, H - botH + 0.5);
      pipCtx.lineTo(W, H - botH + 0.5);
      pipCtx.stroke();

      const lbls = st.view === 'RADAR'
        ? [`▲ ZOOM ${zoomM()}m`, 'OK: MENU / HOLD: MED', collapsed ? '<< PANEL' : 'MAPA >>']
        : (st.view === 'STATS' || st.view === 'SYS_INFO'
          ? ['▲ VOLVER', 'OK: CERRAR', '▼ VOLVER']
          : ['▲ SUBIR', '● ELEGIR', '▼ BAJAR']);

      pipCtx.font = '600 10px "Geist Mono", monospace';
      pipCtx.fillStyle = p.textDim;
      pipCtx.textAlign = 'left';
      pipCtx.fillText(lbls[0], 14, H - botH / 2);
      pipCtx.fillStyle = p.accent;
      pipCtx.textAlign = 'center';
      pipCtx.fillText(lbls[1], W / 2, H - botH / 2);
      pipCtx.fillStyle = p.textDim;
      pipCtx.textAlign = 'right';
      pipCtx.fillText(lbls[2], W - 14, H - botH / 2);

      // Hold-progress bar at bottom during long press
      if (st.holdPct > 0) {
        pipCtx.fillStyle = p.medic;
        pipCtx.fillRect(0, H - 3, (W * st.holdPct) / 100, 3);
      }

      // PWM brightness simulation overlay
      const bPct = BRIGHTNESS_LEVELS[st.brightIdx];
      if (bPct < 100 && st.view !== 'CHARGE_ACTIVE') {
        pipCtx.fillStyle = `rgba(0, 0, 0, ${((100 - bPct) * 0.0068).toFixed(3)})`;
        pipCtx.fillRect(0, 0, W, H);
      }

      pipCtx.restore();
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
      else if (st.view === 'TL_ORDERS') drawTlOrdersScreen(p);
      else if (st.view === 'MISSIONS') drawMissionsScreen(p);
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

      // Mirror live panoramic screen to TARS PIP canvas (Hero + 3D studio live texture)
      drawPipScreen(p);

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

      // Origin = center of the active TARS Hero bezel (HUD circular or PIP panoramic)
      const hudBezel = document.getElementById('hero-hud-wrap');
      const pipBezel = document.getElementById('hero-pip-wrap');
      const bezelEl = (pipBezel && !pipBezel.hidden) ? pipBezel : (hudBezel || document.querySelector('.radar-bezel'));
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
        kind === 'RALLY' ? ['DOC', 'GHO', 'NAV', 'KAI', 'SOL'] :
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
        } else if (kind === 'RALLY') {
          rxTitle = st.lang === 'EN' ? '! REGROUP' : '! REAGRUPAR';
          rxDetail = `${st.match.callsign} · ${ent.distM || 38}m`;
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
        st.activeOp !== null ||
        st.matchCtrl.phase !== 'RUNNING' ||
        (st.engCall && st.uiT < st.engCall.untilT) ||
        (st.rally && st.uiT < st.rally.untilT) ||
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

        // Live GM Match Control countdown (COUNTDOWN -> RUNNING)
        if (st.matchCtrl.phase === 'COUNTDOWN') {
          st.matchCtrl.remSec = Math.max(0, st.matchCtrl.remSec - dt);
          if (st.matchCtrl.remSec <= 0) {
            st.matchCtrl = { phase: 'RUNNING', remSec: 0 };
            showToast(st.lang === 'EN' ? 'MATCH START!' : 'PARTIDA INICIADA', 'GO · GO · GO', 'accent', 2.8);
            setHint('Cuenta atrás GM completada: partida EN CURSO.');
          }
        }

        // Live "Manipular" objective operation progress (DEFUSE / HACK / DESTROY+BLAST / TRANSPORT)
        if (st.activeOp) {
          if (st.status !== 'ALIVE' || st.matchCtrl.phase !== 'RUNNING') {
            st.activeOp = null;
            showToast('OP ABORTADA', 'BAJA / PAUSA', 'bomb', 2.4);
          } else {
            const op = st.activeOp;
            const ms = st.assignedMissions[op.missionIdx];
            op.elapsedSec += dt;
            if (op.phase === 'WORKING' && op.elapsedSec >= op.durationSec) {
              if (ms && ms.action === 'DESTROY' && op.blastSec > 0) {
                op.phase = 'BLAST';
                op.elapsedSec = 0;
                showToast('CARGA ACTIVA', `DETONA EN ${op.blastSec}s`, 'bomb', 2.6);
                setHint(`Carga colocada en ${ms.code}: ¡aléjate! Detonación en ${op.blastSec} s.`);
              } else if (ms && ms.action === 'TRANSPORT') {
                op.phase = 'CARRYING';
                op.elapsedSec = 0;
                op.durationSec = 5;
                showToast('TRANSPORTANDO', 'LLEVAR A DST', 'medic', 2.6);
                setHint(`Objetivo ${ms.code} asegurado: transportando hacia el punto de entrega DST.`);
              } else {
                if (ms) ms.completed = true;
                st.activeOp = null;
                st.nearMissionIdx = -1;
                showToast('OBJ COMPLETADO', ms ? `${ms.id} OK` : 'OK', 'accent', 3.0);
                setHint(`Operación completada en ${ms ? ms.code : 'objetivo'} y notificada por LoRa (MSG_OBJ_ACTION).`);
                triggerSquadBroadcast('OBJ_OP', 'MISION OK', `${ms ? ms.id : 'OBJ'} COMPLETADO`, '#4de07d');
              }
            } else if ((op.phase === 'BLAST' && op.elapsedSec >= op.blastSec) ||
                       (op.phase === 'CARRYING' && op.elapsedSec >= op.durationSec)) {
              const wasBlast = op.phase === 'BLAST';
              if (ms) ms.completed = true;
              st.activeOp = null;
              st.nearMissionIdx = -1;
              showToast(wasBlast ? 'OBJ DESTRUIDO' : 'ENTREGADO OK', ms ? ms.code : 'OK', wasBlast ? 'bomb' : 'accent', 3.0);
              setHint(wasBlast
                ? `¡${ms ? ms.code : 'Objetivo'} demolido con éxito!`
                : `¡${ms ? ms.code : 'VIP'} entregado en la zona de extracción!`);
              triggerSquadBroadcast('OBJ_OP', wasBlast ? 'DEMOLIDO' : 'ENTREGADO', `${ms ? ms.code : 'OBJ'} OK`, wasBlast ? '#f05438' : '#4de07d');
            }
          }
        }

        // Timeouts matching UIController.cpp
        if ((st.view === 'MENU' || st.view === 'CONFIG' || st.view === 'TL_ORDERS' || st.view === 'MISSIONS') &&
            (st.uiT - st.menuActivityT >= 10)) {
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
      st.assignedMissions = (preset.missions || []).map((m) => ({ ...m, dest: m.dest ? { ...m.dest } : null }));
      st.nearMissionIdx = -1;
      st.activeOp = null;
      st.engCall = null;
      st.matchCtrl = { phase: 'RUNNING', remSec: 0 };
      st.zoomIdx = preset.defaultZoomIdx;
      st.status = 'ALIVE';
      st.healsLeft = st.match.healsMax;
      st.bleedoutRemaining = st.match.bleedoutSec;
      st.pings = [];
      document.querySelectorAll('[data-hero-role-btn]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.heroRoleBtn === st.match.role));
      });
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
      setRole: (role) => setPlayerRole(role),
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

    // Explicit buttons under the encoder (Izq / Pulsar / Der + Role selector + Phase 1 quick actions)
    const btnCcw = document.getElementById('enc-ccw');
    const btnCw = document.getElementById('enc-cw');
    const btnPress = document.getElementById('enc-press');
    const btnHold = document.getElementById('enc-hold');
    const btnRally = document.getElementById('enc-rally');
    const btnEngCall = document.getElementById('enc-eng-call');
    const btnManipulate = document.getElementById('enc-manipulate');
    const btnMatchCtrl = document.getElementById('enc-match-ctrl');
    const btnSupport = document.getElementById('enc-support');
    const btnPing = document.getElementById('enc-ping');

    document.querySelectorAll('[data-hero-role-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setPlayerRole(btn.dataset.heroRoleBtn);
      });
    });

    if (btnCcw) btnCcw.addEventListener('click', () => dispatchInput('CCW'));
    if (btnCw) btnCw.addEventListener('click', () => dispatchInput('CW'));
    if (btnPress) btnPress.addEventListener('click', () => dispatchInput('SHORT'));
    if (btnHold) btnHold.addEventListener('click', () => dispatchInput('LONG'));
    if (btnRally) {
      btnRally.addEventListener('click', () => {
        triggerRallyCall();
        draw();
        updateReadout();
      });
    }
    if (btnEngCall) {
      btnEngCall.addEventListener('click', () => {
        triggerEngCall();
        draw();
        updateReadout();
      });
    }
    if (btnManipulate) {
      btnManipulate.addEventListener('click', () => {
        triggerManipulateDemo();
        draw();
        updateReadout();
      });
    }
    if (btnMatchCtrl) {
      btnMatchCtrl.addEventListener('click', () => {
        cycleMatchControl();
        draw();
        updateReadout();
      });
    }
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

    // --- TARS HUD <-> TARS PIP Hero Device Switcher & 3-Button Controls ---
    const heroDeviceBtns = Array.from(document.querySelectorAll('[data-hero-device-btn]'));
    const heroHudWrap = document.getElementById('hero-hud-wrap');
    const heroPipWrap = document.getElementById('hero-pip-wrap');
    const heroCtrlLabel = document.getElementById('hero-ctrl-label');
    const hudEncButtons = document.getElementById('hud-enc-buttons');
    const pipDpad = document.getElementById('pip-dpad');
    const headingLabel = document.getElementById('heading-range-label');

    function updatePipButtonLabels() {
      const kUp = document.getElementById('pip-key-up');
      const kDn = document.getElementById('pip-key-down');
      const bUp = document.getElementById('pip-btn-up');
      const bDn = document.getElementById('pip-btn-down');
      if (st.view === 'RADAR') {
        if (kUp) kUp.textContent = `▲ ZOOM ${zoomM()}m`;
        if (kDn) kDn.textContent = st.pipPanelCollapsed ? '<< PANEL' : 'MAPA >>';
        if (bUp) bUp.textContent = `▲ Zoom ${zoomM()}m`;
        if (bDn) bDn.textContent = st.pipPanelCollapsed ? '<< Mostrar panel' : 'Mapa completo >>';
      } else {
        if (kUp) kUp.textContent = '▲ SUBIR';
        if (kDn) kDn.textContent = '▼ BAJAR';
        if (bUp) bUp.textContent = '▲ Subir';
        if (bDn) bDn.textContent = '▼ Bajar';
      }
    }

    function setHeroDeviceMode(mode) {
      const isPip = mode === 'pip';
      st.heroDevice = isPip ? 'pip' : 'hud';
      if (stageEl) stageEl.dataset.heroDevice = st.heroDevice;
      if (heroHudWrap) heroHudWrap.hidden = isPip;
      if (heroPipWrap) heroPipWrap.hidden = !isPip;
      if (knobBtn) knobBtn.hidden = isPip;
      if (hudEncButtons) hudEncButtons.hidden = isPip;
      if (pipDpad) pipDpad.hidden = !isPip;
      if (heroCtrlLabel) heroCtrlLabel.textContent = isPip ? '3 botones táctiles (PIP)' : 'Dial rotatorio (HUD)';
      if (headingLabel) headingLabel.textContent = isPip ? 'Rumbo de antebrazo' : 'Rumbo de réplica';
      heroDeviceBtns.forEach((b) => {
        b.setAttribute('aria-selected', String(b.dataset.heroDeviceBtn === st.heroDevice));
      });
      setHint(isPip
        ? 'TARS PIP (3,5"): Izq = Zoom, OK = Menú/Médico, Der = Colapsar panel para mapa completo.'
        : 'Rueda del ratón o botones para navegar el menú real.');
      updatePipButtonLabels();
      draw();
      updateReadout();
    }

    heroDeviceBtns.forEach((btn) => {
      btn.addEventListener('click', () => setHeroDeviceMode(btn.dataset.heroDeviceBtn));
    });

    // Wire physical PIP screen buttons + side 3-button pad
    const bindPipUp = (el) => { if (el) el.addEventListener('click', () => dispatchInput('CCW')); };
    const bindPipDown = (el) => { if (el) el.addEventListener('click', () => dispatchInput('CW')); };
    const bindPipOk = (el) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); beginPress(); });
      el.addEventListener('pointerup', endPress);
      el.addEventListener('pointerleave', () => {
        if (holdStartMs > 0) {
          clearInterval(holdTimer);
          holdStartMs = 0;
          st.holdPct = 0;
          draw();
        }
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatchInput('SHORT'); }
      });
    };

    bindPipUp(document.getElementById('pip-key-up'));
    bindPipOk(document.getElementById('pip-key-ok'));
    bindPipDown(document.getElementById('pip-key-down'));
    bindPipUp(document.getElementById('pip-btn-up'));
    bindPipOk(document.getElementById('pip-btn-ok'));
    bindPipDown(document.getElementById('pip-btn-down'));

    if (pipCanvas) {
      pipCanvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        dispatchInput(e.deltaY > 0 ? 'CW' : 'CCW');
      }, { passive: false });
      pipCanvas.addEventListener('pointerdown', (e) => {
        st.draggingRadar = true;
        st.dragStartX = e.clientX;
        st.dragStartHdg = st.heading;
        pipCanvas.setPointerCapture(e.pointerId);
      });
      pipCanvas.addEventListener('pointermove', (e) => {
        if (!st.draggingRadar) return;
        st.heading = ((st.dragStartHdg + (e.clientX - st.dragStartX) * 0.6) % 360 + 360) % 360;
        draw();
        updateReadout();
      });
      pipCanvas.addEventListener('pointerup', endRadarDrag);
      pipCanvas.addEventListener('pointercancel', endRadarDrag);
    }

    // TARS HUD real prototype 4-photo gallery switcher
    const hudPhotoImg = document.getElementById('hud-card-photo');
    const hudPhotoTag = document.getElementById('hud-card-tag');
    const hudPhotoBtns = Array.from(document.querySelectorAll('[data-hud-photo]'));
    const HUD_REAL_PHOTOS = {
      duo: {
        src: './assets/tars_hud_duo_real.jpg',
        width: 1600,
        height: 1056,
        pos: '50% 22%',
        tag: '2 unidades en red LoRa · Verde & Ámbar',
        alt: 'Foto real de dos prototipos AirsoftHQ TARS HUD (Tan y Negro) encendidos en directo con mapa satélite y posicionamiento mutuo por LoRa'
      },
      rail: {
        src: './assets/tars_hud_real_pov.jpg',
        width: 1440,
        height: 1800,
        pos: '50% 26%',
        tag: 'En tu réplica · Picatinny 45°',
        alt: 'Foto real en primera persona del prototipo AirsoftHQ TARS HUD montado en raíl Picatinny junto a un punto rojo mostrando el mapa táctico en vivo'
      },
      detail: {
        src: './assets/tars_hud_detail_real.jpg',
        width: 1600,
        height: 1056,
        pos: '50% 48%',
        tag: 'Chasis Tan · Dial táctil y escudo Lexan',
        alt: 'Foto real en detalle tres cuartos del prototipo AirsoftHQ TARS HUD Tan mostrando el dial rotatorio, visera solar, antena SMA y pantalla circular con mapa satélite'
      },
      switch: {
        src: './assets/tars_hud_switch_real.jpg',
        width: 1600,
        height: 1056,
        pos: '50% 50%',
        tag: 'Interruptor físico KCD11 · 2 HUDs activos',
        alt: 'Foto real de los dos prototipos AirsoftHQ TARS HUD activos mostrando el interruptor físico de batería KCD11 en la base y el posicionamiento mutuo'
      }
    };
    if (hudPhotoImg && hudPhotoBtns.length) {
      hudPhotoBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = HUD_REAL_PHOTOS[btn.dataset.hudPhoto];
          if (!item) return;
          hudPhotoImg.src = item.src;
          hudPhotoImg.width = item.width;
          hudPhotoImg.height = item.height;
          hudPhotoImg.style.objectPosition = item.pos;
          hudPhotoImg.alt = item.alt;
          if (hudPhotoTag) hudPhotoTag.textContent = item.tag;
          hudPhotoBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        });
      });
    }

    // Preselect waitlist model from TARS HUD / TARS PIP cards
    const wlModelSelect = document.getElementById('wl-model');
    document.querySelectorAll('[data-preselect-model]').forEach((link) => {
      link.addEventListener('click', () => {
        if (wlModelSelect && link.dataset.preselectModel) {
          wlModelSelect.value = link.dataset.preselectModel;
        }
      });
    });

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
    const roleSelect = document.getElementById('prov-role');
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
          `PROVISION_MATCH · nick:"${draft.nick || p.nick}" (${cs}) · role:"${draft.role}" · bleedout:${draft.bleedoutSec}s · map:"${p.shortMap}" · ${o0.label}:(${Math.round(o0.x)},${Math.round(o0.y)}) ${o1.label}:(${Math.round(o1.x)},${Math.round(o1.y)})`;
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
        if (roleSelect) roleSelect.value = draft.role;
        if (bleedInput) bleedInput.value = String(draft.bleedoutSec);
        updateDraftUI(true);
      });
    });

    if (roleSelect) {
      roleSelect.addEventListener('change', () => {
        draft.role = roleSelect.value;
        updateDraftUI(true);
      });
    }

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
  // 1C. Connected Ecosystem Interactive Loop (KIPP -> TARS -> CASE -> Replay)
  // -------------------------------------------------------------------------
  const ecoHub = document.getElementById('ecosistema');
  if (ecoHub) {
    const ecoNodes = Array.from(ecoHub.querySelectorAll('[data-eco-node]'));
    const ecoScenarios = Array.from(ecoHub.querySelectorAll('[data-eco-scenario]'));
    const flowTag = document.getElementById('eco-flow-tag');
    const flowText = document.getElementById('eco-flow-text');
    const flowCta = document.getElementById('eco-flow-cta');

    const ECO_NODE_DETAILS = {
      kipp: {
        tag: '01 · KIPP (GAME MASTER Y COMANDANTES)',
        html: 'Envía <strong>cuentas atrás, pausas y misiones dirigidas</strong> a todos los TL, a un bando o a una escuadra concreta por LoRa 868&nbsp;MHz, recibiendo confirmación <strong>ACK</strong> automática y telemetría de todo el campo.',
        ctaLabel: 'Probar carga de partida',
        ctaHref: '#provision'
      },
      tars: {
        tag: '02 · TARS HUD & TARS PIP (OPERADORES)',
        html: 'Cada visor muestra aliados por rol (<strong>TL, ENG, MED, RIF</strong>), reagrupación en vivo, llamadas a médico/ingeniero y habilita <strong>Manipular</strong> al entrar a ≤ 6&nbsp;m de un objetivo, sincronizando progreso y bloqueos con la escuadra.',
        ctaLabel: 'Probar simulador interactivo',
        ctaHref: '#inicio'
      },
      case: {
        tag: '03 · CASE (BALIZAS FÍSICAS EN EL TERRENO)',
        html: 'Balizas autónomas sin pantalla que emiten su posición fija o móvil (<strong>banderas, bombas, puertas destructibles, VIP y auto-respawn GPS</strong>) y validan capturas, cuentas atrás y detonaciones directamente por radio.',
        ctaLabel: 'Ver balizas en el Replay',
        ctaHref: '#replay'
      },
      cloud: {
        tag: '04 · AIRSOFTHQ.NET (ANTES Y DESPUÉS)',
        html: 'Prepara mapas satélite o planos CQB por USB-C en segundos antes de empezar, y al terminar compila todos los eventos de <strong>KIPP, TARS y CASE</strong> en un <strong>dashboard y replay táctico interactivo</strong>.',
        ctaLabel: 'Abrir Replay Operación Cota 420',
        ctaHref: '#replay'
      }
    };

    const ECO_SCENARIO_DETAILS = {
      breach: {
        tag: 'FLUJO REAL · DEMOLICIÓN EN BÚNKER',
        html: '<strong>KIPP-GM</strong> asigna demoler la compuerta a Bravo-1 → la baliza <strong>CASE</strong> aparece en sus <strong>TARS</strong> → el TL llama al Ingeniero y este ejecuta <em>Manipular: Destruir</em> a ≤ 6&nbsp;m → la voladura queda grabada en el <strong>Replay de AirsoftHQ.net</strong>.',
        ctaLabel: 'Ver jugada en el Replay',
        ctaHref: '#replay'
      },
      vip: {
        tag: 'FLUJO REAL · EXTRACCIÓN DE VIP MÓVIL',
        html: '<strong>KIPP</strong> activa la baliza móvil <strong>CASE</strong> del VIP → los <strong>TARS</strong> siguen su posición GPS en directo → si el portador cae abatido, la red emite relevo automático → la escolta y extracción completa se revive en <strong>AirsoftHQ.net</strong>.',
        ctaLabel: 'Seguir VIP en el Replay',
        ctaHref: '#replay'
      },
      gm: {
        tag: 'FLUJO REAL · CONTROL GLOBAL DE PARTIDA',
        html: 'Antes de empezar se cargan mapa y roles desde <strong>AirsoftHQ.net</strong> → <strong>KIPP-GM</strong> sincroniza la cuenta atrás de salida en todos los <strong>TARS</strong> a la vez y puede pausar o detener la partida al instante por seguridad.',
        ctaLabel: 'Probar Control GM arriba',
        ctaHref: '#inicio'
      }
    };

    function renderEcoFlow(entry, activeNodeKey, activeScenarioKey) {
      if (flowTag) flowTag.textContent = entry.tag;
      if (flowText) flowText.innerHTML = entry.html;
      if (flowCta) {
        flowCta.textContent = entry.ctaLabel;
        flowCta.setAttribute('href', entry.ctaHref);
      }
      ecoNodes.forEach((n) => {
        const isSel = activeNodeKey ? n.dataset.ecoNode === activeNodeKey : false;
        n.setAttribute('aria-selected', String(isSel));
        n.classList.toggle('is-highlighted', !activeNodeKey && Boolean(activeScenarioKey));
      });
      ecoScenarios.forEach((s) => {
        s.setAttribute('aria-pressed', String(s.dataset.ecoScenario === activeScenarioKey));
      });
    }

    ecoNodes.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ecoNode;
        if (ECO_NODE_DETAILS[key]) renderEcoFlow(ECO_NODE_DETAILS[key], key, '');
      });
    });

    ecoScenarios.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ecoScenario;
        if (ECO_SCENARIO_DETAILS[key]) renderEcoFlow(ECO_SCENARIO_DETAILS[key], '', key);
      });
    });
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
  // 4. Waitlist Form + Floating Pill & Slide-Over Right Drawer
  //    (decoupled hook for AI Studio / AirsoftHQ.net backend)
  // -------------------------------------------------------------------------
  const footerForm = document.getElementById('tars-waitlist-form');
  const drawerForm = document.getElementById('tars-drawer-form');
  const fabBtn = document.getElementById('waitlist-fab');
  const drawerEl = document.getElementById('waitlist-drawer');
  const backdropEl = document.getElementById('waitlist-backdrop');
  const drawerCloseBtn = document.getElementById('waitlist-drawer-close');
  const drawerEmailInput = document.getElementById('wl-d-email');
  const drawerModelSelect = document.getElementById('wl-d-model');
  const footerModelSelect = document.getElementById('wl-model');

  function bindWaitlistForm(formEl, ids, sourceTag) {
    if (!formEl) return;
    const helpEl = document.getElementById(ids.help);
    const emailInput = formEl.querySelector(`#${ids.email}`);
    const submitBtn = formEl.querySelector('button[type="submit"]');
    if (!helpEl || !emailInput || !submitBtn) return;

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      helpEl.classList.remove('form-help--error');

      const validEmail = emailInput.checkValidity();
      emailInput.toggleAttribute('aria-invalid', !validEmail);
      if (!validEmail) {
        emailInput.setAttribute('aria-describedby', helpEl.id);
        helpEl.classList.add('form-help--error');
        helpEl.textContent = 'Ese correo parece incompleto. Escríbelo como nombre@ejemplo.com.';
        emailInput.focus();
        return;
      }

      const modelSelect = formEl.querySelector(`#${ids.model}`);
      const roleEl = formEl.querySelector(`#${ids.role}`);
      const intentEl = formEl.querySelector(`#${ids.intent}`);
      const priceEl = formEl.querySelector(`#${ids.price}`);

      const payload = {
        email: emailInput.value.trim(),
        model_interest: modelSelect ? modelSelect.value : 'hud',
        profile: roleEl ? roleEl.value : 'player',
        intent: intentEl ? intentEl.value : 'buy',
        price_range: priceEl ? priceEl.value : '',
        source: sourceTag
      };

      const endpoint = formEl.dataset.endpoint || (footerForm && footerForm.dataset.endpoint) || '';

      if (typeof window.TARS_ON_WAITLIST_SUBMIT === 'function') {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        try {
          await window.TARS_ON_WAITLIST_SUBMIT(payload);
          helpEl.textContent = `Registro guardado para ${payload.email}.`;
          formEl.reset();
        } catch (_err) {
          helpEl.classList.add('form-help--error');
          helpEl.textContent = 'No se pudo completar el registro. Inténtalo de nuevo en un minuto.';
        } finally {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
        return;
      }

      if (endpoint) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            helpEl.textContent = `Registro guardado para ${payload.email}.`;
            formEl.reset();
          } else {
            helpEl.classList.add('form-help--error');
            helpEl.textContent = 'No se pudo enviar la solicitud. Inténtalo de nuevo en un minuto.';
          }
        } catch (_err) {
          helpEl.classList.add('form-help--error');
          helpEl.textContent = 'Error de conexión al enviar. Comprueba tu red e inténtalo otra vez.';
        } finally {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
        return;
      }

      helpEl.textContent = 'No se ha enviado ningún dato todavía: conecta data-endpoint o window.TARS_ON_WAITLIST_SUBMIT en AirsoftHQ.net.';
    });
  }

  bindWaitlistForm(
    footerForm,
    { email: 'wl-email', model: 'wl-model', role: 'wl-role', intent: 'wl-intent', price: 'wl-price', help: 'wl-help' },
    'tars_landing_footer'
  );
  bindWaitlistForm(
    drawerForm,
    { email: 'wl-d-email', model: 'wl-d-model', role: 'wl-d-role', intent: 'wl-d-intent', price: 'wl-d-price', help: 'wl-d-help' },
    'tars_landing_drawer'
  );

  // Slide-over drawer controller + smart FAB visibility (hidden on Hero & Footer #waitlist)
  if (drawerEl && backdropEl) {
    let drawerOpen = false;
    let lastTriggerEl = null;
    let heroVisible = true;
    let footerVisible = false;

    function syncFabVisibility() {
      if (!fabBtn) return;
      fabBtn.classList.toggle('is-visible', !heroVisible && !footerVisible && !drawerOpen);
    }

    function openWaitlistDrawer(preselectModel, triggerEl) {
      if (preselectModel) {
        if (drawerModelSelect) drawerModelSelect.value = preselectModel;
        if (footerModelSelect) footerModelSelect.value = preselectModel;
      }
      lastTriggerEl = triggerEl || document.activeElement;
      drawerOpen = true;
      syncFabVisibility();
      backdropEl.hidden = false;
      drawerEl.hidden = false;
      document.body.style.overflow = 'hidden';
      if (fabBtn) fabBtn.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => {
        backdropEl.classList.add('is-open');
        drawerEl.classList.add('is-open');
      });
      setTimeout(() => {
        if (drawerEmailInput) drawerEmailInput.focus();
      }, 140);
    }

    function closeWaitlistDrawer() {
      if (!drawerOpen) return;
      drawerOpen = false;
      syncFabVisibility();
      backdropEl.classList.remove('is-open');
      drawerEl.classList.remove('is-open');
      document.body.style.overflow = '';
      if (fabBtn) fabBtn.setAttribute('aria-expanded', 'false');
      setTimeout(() => {
        if (!drawerOpen) {
          backdropEl.hidden = true;
          drawerEl.hidden = true;
        }
      }, 280);
      if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      }
    }

    if (fabBtn) {
      fabBtn.addEventListener('click', () => openWaitlistDrawer('', fabBtn));
    }
    if (drawerCloseBtn) {
      drawerCloseBtn.addEventListener('click', closeWaitlistDrawer);
    }
    backdropEl.addEventListener('click', closeWaitlistDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawerOpen) closeWaitlistDrawer();
    });

    // Route all #waitlist CTAs (navbar, hero, HUD/PIP reserve buttons) into the right drawer
    document.querySelectorAll('a[href="#waitlist"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openWaitlistDrawer(link.dataset.preselectModel || '', link);
      });
    });

    // Smart FAB visibility: show only after leaving Hero and hide when #waitlist footer is visible
    if (fabBtn && 'IntersectionObserver' in window) {
      const heroSec = document.getElementById('inicio');
      const footerSec = document.getElementById('waitlist');

      if (heroSec) {
        new IntersectionObserver(
          ([entry]) => { heroVisible = entry.isIntersecting; syncFabVisibility(); },
          { threshold: 0.15 }
        ).observe(heroSec);
      }
      if (footerSec) {
        new IntersectionObserver(
          ([entry]) => { footerVisible = entry.isIntersecting; syncFabVisibility(); },
          { threshold: 0.08 }
        ).observe(footerSec);
      }
    } else if (fabBtn) {
      heroVisible = false;
      syncFabVisibility();
    }
  }
})();
