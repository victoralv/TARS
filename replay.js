(() => {
  'use strict';

  const appRoot = document.getElementById('tars-replay-app');
  const canvas = document.getElementById('replay-canvas');
  if (!appRoot || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // DOM references
  const metaPill = document.getElementById('replay-meta-pill');
  const sourceBadge = document.getElementById('replay-source-badge');
  const fileInput = document.getElementById('replay-file-input');

  const squadSelect = document.getElementById('replay-squad-select');
  const playerSelect = document.getElementById('replay-player-select');
  const followBtn = document.getElementById('replay-follow-btn');
  const trailsBtn = document.getElementById('replay-trails-btn');
  const conesBtn = document.getElementById('replay-cones-btn');
  const teamBtns = Array.from(document.querySelectorAll('[data-replay-team]'));

  const playBtn = document.getElementById('replay-play-btn');
  const resetBtn = document.getElementById('replay-reset-btn');
  const speedBtns = Array.from(document.querySelectorAll('[data-replay-speed]'));
  const scrubber = document.getElementById('replay-scrubber');
  const markersEl = document.getElementById('replay-markers');
  const timeReadout = document.getElementById('replay-time-readout');

  const hudClock = document.getElementById('hud-clock');
  const hudScore1 = document.getElementById('hud-score-1');
  const hudScore2 = document.getElementById('hud-score-2');
  const hudFocusPill = document.getElementById('hud-focus-pill');
  const hudBanner = document.getElementById('replay-hud-banner');
  const bannerTag = document.getElementById('replay-banner-tag');
  const bannerText = document.getElementById('replay-banner-text');

  const sideTabs = Array.from(document.querySelectorAll('[data-side-tab]'));
  const sidePanels = Array.from(document.querySelectorAll('[data-side-panel]'));
  const evFilterBtns = Array.from(document.querySelectorAll('[data-ev-filter]'));
  const feedEl = document.getElementById('replay-feed');
  const missionsEl = document.getElementById('replay-missions-list');
  const rosterEl = document.getElementById('replay-roster');

  // Visual palette aligned with AirsoftHQ TARS
  const COLORS = {
    alpha: '#3B82F6',
    alphaLight: '#60A5FA',
    bravo: '#F06914',
    bravoLight: '#FB923C',
    medic: '#5CE1FF',
    dead: '#9EA4AA',
    gold: '#F5C451',
    green: '#4DE07D',
    red: '#F05438',
    neutral: '#94A3B8',
    ink: '#F4F5F7',
    inkDim: 'rgba(244, 245, 247, 0.66)',
    grid: 'rgba(244, 245, 247, 0.08)',
  };

  const SAT_MAP_HALF_M = 600.0; // landing/assets/galicia_sat_map.jpg = 1200x1200 m
  const satImg = new Image();
  let satReady = false;
  satImg.onload = () => { satReady = true; renderFrame(); };
  satImg.src = './assets/galicia_sat_map.jpg';

  // Application state
  const state = {
    data: null,
    originLat: 42.22885,
    originLon: -7.86567,
    mPerDegLat: 111320.0,
    mPerDegLon: 111320.0 * Math.cos((42.22885 * Math.PI) / 180),
    fieldHalfW: 235,
    fieldHalfH: 175,
    duration: 1800,

    t: 0,
    playing: false,
    userPaused: false,
    speed: 6,
    lastRafMs: 0,

    filterTeam: 'all',     // 'all' | '1' | '2'
    filterSquad: 'all',    // 'all' | squad_id
    filterPlayer: 'all',   // 'all' | player_id
    followCamera: false,
    showTrails: true,
    showCones: true,
    evFilter: 'all',

    camX: 0,
    camY: 0,
    camZoom: 1,

    playerMap: {},
    squadMap: {},
    teamMap: {},
    beaconMap: {},
    respawnByTeam: {},
    playerStatusEvents: {},
    screenPositions: [],
    lastHighlightedEvId: null,
  };

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function geoToEnu(lat, lon) {
    return [
      (lon - state.originLon) * state.mPerDegLon,
      (lat - state.originLat) * state.mPerDegLat,
    ];
  }

  function lerpAngle(a, b, u) {
    let diff = ((b - a + 540) % 360) - 180;
    return (a + diff * u + 360) % 360;
  }

  function samplePlayerTrack(pid, t) {
    const rows = state.data.tracks.players[pid];
    if (!rows || rows.length === 0) return null;
    if (t <= rows[0][0]) {
      const [x, y] = geoToEnu(rows[0][1], rows[0][2]);
      return { x, y, hdg: rows[0][3], status: resolveExactStatus(pid, t, rows[0][4]) };
    }
    const last = rows[rows.length - 1];
    if (t >= last[0]) {
      const [x, y] = geoToEnu(last[1], last[2]);
      return { x, y, hdg: last[3], status: resolveExactStatus(pid, t, last[4]) };
    }

    // Binary search
    let lo = 0;
    let hi = rows.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (rows[mid][0] <= t) lo = mid;
      else hi = mid;
    }
    const r0 = rows[lo];
    const r1 = rows[hi];
    const u = r1[0] === r0[0] ? 0 : (t - r0[0]) / (r1[0] - r0[0]);
    const lat = r0[1] + (r1[1] - r0[1]) * u;
    const lon = r0[2] + (r1[2] - r0[2]) * u;
    const [x, y] = geoToEnu(lat, lon);
    const hdg = lerpAngle(r0[3], r1[3], u);
    const status = resolveExactStatus(pid, t, r0[4]);
    return { x, y, hdg, status };
  }

  function resolveExactStatus(pid, t, fallbackStatus) {
    const evs = state.playerStatusEvents[pid];
    if (!evs || evs.length === 0) return fallbackStatus;
    let st = 0;
    for (let i = 0; i < evs.length; i++) {
      if (evs[i].t <= t) st = evs[i].status;
      else break;
    }
    return st;
  }

  function sampleBeaconTrack(bid, t) {
    const rows = state.data.tracks.beacons[bid];
    if (!rows || rows.length === 0) return null;
    if (t <= rows[0][0]) {
      const [x, y] = geoToEnu(rows[0][1], rows[0][2]);
      return { x, y, active: rows[0][3], state: rows[0][4], owner: rows[0][5] };
    }
    const last = rows[rows.length - 1];
    if (t >= last[0]) {
      const [x, y] = geoToEnu(last[1], last[2]);
      return { x, y, active: last[3], state: last[4], owner: last[5] };
    }

    let lo = 0;
    let hi = rows.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (rows[mid][0] <= t) lo = mid;
      else hi = mid;
    }
    const r0 = rows[lo];
    const r1 = rows[hi];
    const u = r1[0] === r0[0] ? 0 : (t - r0[0]) / (r1[0] - r0[0]);
    const lat = r0[1] + (r1[1] - r0[1]) * u;
    const lon = r0[2] + (r1[2] - r0[2]) * u;
    const [x, y] = geoToEnu(lat, lon);
    // Use exact state from events if available for snappy visual transitions
    return { x, y, active: r0[3], state: r0[4], owner: r0[5] };
  }

  function getExactBeaconMeta(bid, t) {
    const base = sampleBeaconTrack(bid, t);
    if (!base) return null;
    let active = base.active;
    let st = base.state;
    let owner = base.owner;
    let armedAt = null;
    let countdownSec = 180;

    for (const ev of state.data.events) {
      if (ev.t > t) break;
      if (ev.target_id !== bid) continue;
      if (ev.type === 'BEACON_ACTIVATED') {
        active = 1;
        if (ev.data?.state) st = ev.data.state;
      } else if (ev.type === 'BEACON_DEACTIVATED') {
        active = 0;
        if (ev.data?.state) st = ev.data.state;
      } else if (ev.type === 'FLAG_CAPTURED') {
        active = 1;
        st = 'CAPTURED';
        owner = ev.data?.new_team_id ?? ev.team_id ?? owner;
      } else if (ev.type === 'BOMB_ARMED') {
        active = 1;
        st = 'ARMED';
        owner = ev.team_id ?? 2;
        armedAt = ev.t;
        countdownSec = ev.data?.countdown_sec ?? 180;
      } else if (ev.type === 'BOMB_DEFUSED') {
        active = 0;
        st = 'DEFUSED';
        owner = ev.team_id ?? 1;
        armedAt = null;
      } else if (ev.type === 'VIP_CAPTURED') {
        active = 1;
        st = 'CAPTURED';
        owner = ev.team_id ?? owner;
      } else if (ev.type === 'VIP_LIBERATED') {
        active = 1;
        st = 'DROPPED';
        owner = 0;
      } else if (ev.type === 'VIP_EXTRACTED') {
        active = 0;
        st = 'EXTRACTED';
        owner = ev.team_id ?? owner;
      } else if (ev.type === 'OBJ_ACTION_START') {
        active = 1;
        if (ev.data?.action_type === 'DESTROY') st = 'PLANTING';
        else if (ev.data?.action_type === 'HACK') st = 'HACKING';
        owner = ev.team_id ?? owner;
      } else if (ev.type === 'OBJ_ACTION_COMPLETE') {
        active = 0;
        if (ev.data?.state) st = ev.data.state;
        owner = ev.team_id ?? owner;
      }
    }
    return { ...base, active, state: st, owner, armedAt, countdownSec };
  }

  function eventCategory(ev) {
    const t = ev.type;
    if (
      t.startsWith('MISSION_') ||
      t.startsWith('BEACON_') ||
      t.startsWith('FLAG_') ||
      t.startsWith('BOMB_') ||
      t.startsWith('VIP_') ||
      t.startsWith('OBJ_ACTION_') ||
      t === 'ENGINEER_ACTION'
    ) {
      return 'objectives';
    }
    if (t.startsWith('STREAK_') || t === 'GM_STREAK_GRANTED') return 'streaks';
    if (
      t.startsWith('PLAYER_') ||
      t.startsWith('MEDIC_') ||
      t === 'CONTACT_PING' ||
      t === 'SUPPORT_REQUEST' ||
      t === 'SQUAD_RALLY' ||
      t === 'ENGINEER_CALL'
    ) {
      return 'combat';
    }
    return 'objectives';
  }

  function eventBadgeInfo(ev) {
    switch (ev.type) {
      case 'FLAG_CAPTURED':      return { text: 'BANDERA', cls: 'obj' };
      case 'BOMB_ARMED':         return { text: 'BOMBA ARMADA', cls: 'combat' };
      case 'BOMB_DEFUSED':       return { text: 'DESACTIVADA', cls: 'ok' };
      case 'VIP_CAPTURED':       return { text: 'VIP', cls: 'obj' };
      case 'VIP_LIBERATED':      return { text: 'VIP LIBERADO', cls: 'obj' };
      case 'VIP_EXTRACTED':      return { text: 'VIP EXTRAÍDO', cls: 'ok' };
      case 'ENGINEER_ACTION':    return { text: 'INGENIERO', cls: 'obj' };
      case 'OBJ_ACTION_START':   return { text: 'MANIPULAR', cls: 'obj' };
      case 'OBJ_ACTION_COMPLETE':return { text: 'DEMOLICIÓN', cls: 'ok' };
      case 'OBJ_ACTION_ABORT':   return { text: 'OP ABORTADA', cls: 'combat' };
      case 'SQUAD_RALLY':        return { text: 'REAGRUPAR', cls: 'streak' };
      case 'ENGINEER_CALL':      return { text: 'LLAMAR ING.', cls: 'medic' };
      case 'MATCH_COUNTDOWN':    return { text: 'CUENTA ATRÁS', cls: 'cmd' };
      case 'MATCH_PAUSED':       return { text: 'PAUSA GM', cls: 'combat' };
      case 'MATCH_RESUMED':      return { text: 'REANUDADA', cls: 'ok' };
      case 'MISSION_ASSIGNED':   return { text: ev.source === 'KIPP_GM' ? 'ORDEN GM' : 'ORDEN CMD', cls: 'cmd' };
      case 'MISSION_COMPLETED':  return { text: 'MISIÓN OK', cls: 'ok' };
      case 'MISSION_FAILED':     return { text: 'MISIÓN FALLIDA', cls: 'combat' };
      case 'BEACON_ACTIVATED':   return { text: 'BALIZA ON', cls: 'obj' };
      case 'BEACON_DEACTIVATED': return { text: 'BALIZA OFF', cls: 'cmd' };
      case 'PLAYER_DOWN':        return { text: 'HERIDO', cls: 'combat' };
      case 'MEDIC_REQUEST':      return { text: 'PIDE MÉDICO', cls: 'medic' };
      case 'MEDIC_HEAL':         return { text: 'CURACIÓN', cls: 'medic' };
      case 'PLAYER_REVIVED':     return { text: 'REVIVIDO', cls: 'ok' };
      case 'PLAYER_ELIMINATED':  return { text: 'ELIMINADO', cls: 'combat' };
      case 'PLAYER_RESPAWN':     return { text: 'RESPAWN', cls: 'cmd' };
      case 'CONTACT_PING':       return { text: 'PING CONTACTO', cls: 'streak' };
      case 'SUPPORT_REQUEST':    return { text: 'PIDE APOYO', cls: 'streak' };
      case 'STREAK_UAV':         return { text: 'RACHA UAV', cls: 'streak' };
      case 'STREAK_AIRSTRIKE':   return { text: 'ATAQUE AÉREO', cls: 'combat' };
      case 'GM_STREAK_GRANTED':  return { text: 'RACHA GM', cls: 'streak' };
      default:                   return { text: 'PARTIDA', cls: 'cmd' };
    }
  }

  function isPlayerHighlighted(p) {
    if (state.filterPlayer !== 'all') return p.id === state.filterPlayer;
    if (state.filterSquad !== 'all') return p.squad_id === state.filterSquad;
    if (state.filterTeam !== 'all') return String(p.team_id) === state.filterTeam;
    return true;
  }

  function loadReplayData(doc) {
    state.data = doc;
    state.originLat = doc.field.center[0];
    state.originLon = doc.field.center[1];
    state.mPerDegLat = 111320.0;
    state.mPerDegLon = 111320.0 * Math.cos((state.originLat * Math.PI) / 180);
    state.duration = doc.meta.duration_sec || 1800;

    // Derive field half extents from bounds
    const [xMin, yMin] = geoToEnu(doc.field.bounds.min_lat, doc.field.bounds.min_lon);
    const [xMax, yMax] = geoToEnu(doc.field.bounds.max_lat, doc.field.bounds.max_lon);
    state.fieldHalfW = Math.max(Math.abs(xMin), Math.abs(xMax), 220);
    state.fieldHalfH = Math.max(Math.abs(yMin), Math.abs(yMax), 165);

    state.playerMap = Object.fromEntries(doc.players.map((p) => [p.id, p]));
    state.squadMap = Object.fromEntries(doc.squads.map((s) => [s.id, s]));
    state.teamMap = Object.fromEntries(doc.teams.map((t) => [t.id, t]));
    state.beaconMap = Object.fromEntries(doc.beacons.map((b) => [b.id, b]));
    state.respawnByTeam = {};
    for (const r of doc.field.respawns || []) {
      state.respawnByTeam[r.team_id] = { ...r, enu: geoToEnu(r.pos[0], r.pos[1]) };
    }

    // Index exact player status transitions from events
    state.playerStatusEvents = {};
    for (const p of doc.players) state.playerStatusEvents[p.id] = [];
    for (const ev of doc.events) {
      if (!ev.actor_id || !state.playerStatusEvents[ev.actor_id]) continue;
      if (ev.type === 'PLAYER_DOWN') {
        state.playerStatusEvents[ev.actor_id].push({ t: ev.t, status: 2 });
      } else if (ev.type === 'PLAYER_ELIMINATED') {
        state.playerStatusEvents[ev.actor_id].push({ t: ev.t, status: 1 });
      } else if (ev.type === 'PLAYER_REVIVED' || ev.type === 'PLAYER_RESPAWN') {
        state.playerStatusEvents[ev.actor_id].push({ t: ev.t, status: 0 });
      }
    }

    // Reset timeline & filters
    state.t = 0;
    state.filterTeam = 'all';
    state.filterSquad = 'all';
    state.filterPlayer = 'all';
    state.followCamera = false;
    state.camX = 0;
    state.camY = 0;
    state.camZoom = 1;
    scrubber.max = String(state.duration);
    scrubber.value = '0';

    if (metaPill) {
      metaPill.textContent = `${doc.meta.title} · ${doc.squads.length} escuadras · ${doc.players.length} jugadores`;
    }
    if (sourceBadge) {
      sourceBadge.textContent = `Demo simulada · ${Math.round(state.duration / 60)} min · En desarrollo`;
    }

    populateDashboard(doc);
    populateFilters(doc);
    buildTimelineMarkers(doc);
    buildEventFeed(doc);
    buildMissionsList(doc);
    buildRoster(doc);
    updateFocusLabel();
    renderFrame();
  }

  function populateDashboard(doc) {
    const [t1, t2] = doc.summary.teams;
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    const fillTeam = (idx, ts) => {
      const card = document.querySelector(`[data-team-card="${idx}"]`);
      if (card) card.classList.toggle('is-winner', Boolean(ts.is_winner));
      const winEl = document.getElementById(`dash-t${idx}-winner`);
      if (winEl) winEl.hidden = !ts.is_winner;

      set(`dash-t${idx}-name`, ts.name);
      set(`dash-t${idx}-points`, ts.points);
      set(`dash-t${idx}-deaths`, ts.deaths);
      set(`dash-t${idx}-respawns`, ts.respawns);
      set(`dash-t${idx}-m-ok`, ts.missions_completed);
      set(`dash-t${idx}-m-fail`, ts.missions_failed);

      const km = (ts.distance_total_m / 1000).toFixed(1).replace('.', ',');
      set(
        `dash-t${idx}-foot`,
        `Curaciones médico: ${ts.heals} · Ingeniero: ${ts.engineer_objectives} · Rachas: ${ts.streaks_used} · Recorrido: ${km} km`
      );
    };

    if (t1) fillTeam(1, t1);
    if (t2) fillTeam(2, t2);
  }

  function populateFilters(doc) {
    squadSelect.innerHTML = '<option value="all">Todas las escuadras</option>';
    for (const sq of doc.squads) {
      const opt = document.createElement('option');
      opt.value = sq.id;
      opt.textContent = sq.name;
      squadSelect.appendChild(opt);
    }

    playerSelect.innerHTML = '<option value="all">Todos los jugadores</option>';
    for (const sq of doc.squads) {
      const grp = document.createElement('optgroup');
      grp.label = sq.name;
      for (const p of doc.players.filter((x) => x.squad_id === sq.id)) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `#${p.dorsal} ${p.callsign} · ${p.nick} (${p.role})`;
        grp.appendChild(opt);
      }
      playerSelect.appendChild(grp);
    }
  }

  function buildTimelineMarkers(doc) {
    markersEl.innerHTML = '';
    const important = new Set([
      'FLAG_CAPTURED', 'BOMB_ARMED', 'BOMB_DEFUSED', 'ENGINEER_ACTION',
      'OBJ_ACTION_COMPLETE', 'SQUAD_RALLY', 'ENGINEER_CALL',
      'VIP_CAPTURED', 'VIP_LIBERATED', 'VIP_EXTRACTED',
      'STREAK_UAV', 'STREAK_AIRSTRIKE', 'PLAYER_DOWN', 'MEDIC_HEAL',
    ]);

    for (const ev of doc.events) {
      if (!important.has(ev.type)) continue;
      const pct = (ev.t / state.duration) * 100;
      const dot = document.createElement('span');
      let cls = 'obj';
      if (ev.type === 'PLAYER_DOWN') cls = 'combat';
      else if (ev.type === 'MEDIC_HEAL') cls = 'medic';
      else if (ev.type.startsWith('STREAK_')) cls = 'streak';
      dot.className = `replay-marker replay-marker--${cls}`;
      dot.style.left = `${pct.toFixed(2)}%`;
      dot.title = `${fmtTime(ev.t)} · ${ev.label}`;
      markersEl.appendChild(dot);
    }
  }

  function buildEventFeed(doc) {
    feedEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const ev of doc.events) {
      if (state.evFilter !== 'all' && eventCategory(ev) !== state.evFilter) continue;
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'replay-ev-item';
      btn.dataset.evId = ev.id;
      btn.dataset.evT = String(ev.t);
      const badge = eventBadgeInfo(ev);
      btn.innerHTML =
        `<span class="replay-ev-time num">${fmtTime(ev.t)}</span>` +
        `<span class="replay-ev-body">` +
          `<span class="replay-ev-tag replay-ev-tag--${badge.cls}">${badge.text}</span>` +
          `<span class="replay-ev-label">${ev.label}</span>` +
        `</span>`;
      btn.addEventListener('click', () => {
        jumpTo(ev.t);
      });
      li.appendChild(btn);
      frag.appendChild(li);
    }
    feedEl.appendChild(frag);
    syncEventFeedHighlight(false);
  }

  function buildMissionsList(doc) {
    missionsEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const m of doc.missions) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'replay-mission-card';
      btn.dataset.missionId = m.id;
      const teamColor = m.team_id === 1 ? COLORS.alphaLight : COLORS.bravoLight;
      const metaBits = [`Asignada ${fmtTime(m.assigned_t)}`, `Resuelta ${fmtTime(m.resolved_t)}`];
      if (m.action_type) metaBits.push(m.action_type);
      if (m.required_role && m.required_role !== 'ANY') metaBits.push(`REQ: ${m.required_role}`);
      btn.innerHTML =
        `<div class="replay-mission-card__top">` +
          `<span style="color:${teamColor}">${m.id} · ${m.assigned_squad_id} · +${m.points} pts</span>` +
          `<span class="replay-m-pill" data-m-status="${m.id}"></span>` +
        `</div>` +
        `<div class="replay-mission-card__title">${m.name}</div>` +
        `<div class="replay-mission-card__meta">${metaBits.join(' · ')}</div>`;
      btn.addEventListener('click', () => {
        // Focus assigned squad & jump right before resolution
        selectSquad(m.assigned_squad_id);
        jumpTo(Math.max(0, m.resolved_t - 6));
      });
      li.appendChild(btn);
      frag.appendChild(li);
    }
    missionsEl.appendChild(frag);
    updateMissionPills();
  }

  function updateMissionPills() {
    if (!state.data) return;
    for (const m of state.data.missions) {
      const pill = missionsEl.querySelector(`[data-m-status="${m.id}"]`);
      if (!pill) continue;
      if (state.t < m.assigned_t) {
        pill.className = 'replay-m-pill';
        pill.textContent = 'PENDIENTE';
      } else if (state.t < m.resolved_t) {
        pill.className = 'replay-m-pill replay-m-pill--live';
        pill.textContent = 'EN CURSO';
      } else if (m.status === 'COMPLETED') {
        pill.className = 'replay-m-pill replay-m-pill--ok';
        pill.textContent = 'LOGRADA';
      } else {
        pill.className = 'replay-m-pill replay-m-pill--fail';
        pill.textContent = 'NO LOGRADA';
      }
    }
  }

  function buildRoster(doc) {
    rosterEl.innerHTML = '';
    const statsByPlayer = Object.fromEntries(doc.summary.players.map((s) => [s.player_id, s]));

    for (const sq of doc.squads) {
      const box = document.createElement('div');
      box.className = 'replay-squad-box';

      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'replay-squad-box__head';
      head.innerHTML =
        `<span style="color:${sq.color}">${sq.name}</span>` +
        `<span>Ver escuadra</span>`;
      head.addEventListener('click', () => {
        selectSquad(sq.id, true);
      });
      box.appendChild(head);

      for (const p of doc.players.filter((x) => x.squad_id === sq.id)) {
        const ps = statsByPlayer[p.id];
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'replay-player-row';
        row.dataset.rosterPid = p.id;
        const extra = p.role === 'MEDIC'
          ? ` · ${ps.heals_given}C`
          : p.role === 'ENGINEER'
            ? ` · ${ps.engineer_objectives}E`
            : '';
        row.innerHTML =
          `<span class="replay-player-row__left">` +
            `<span class="replay-st-dot" data-st-dot="${p.id}" style="background:${sq.color}"></span>` +
            `<strong>${p.callsign}</strong>` +
            `<span>${p.nick}</span>` +
            `<span class="replay-player-row__role">${p.role}</span>` +
          `</span>` +
          `<span class="replay-player-row__stats num">${ps.deaths}B · ${ps.respawns}R${extra}</span>`;
        row.addEventListener('click', () => {
          selectPlayer(p.id, true);
        });
        box.appendChild(row);
      }

      rosterEl.appendChild(box);
    }
  }

  function updateRosterStatusDots() {
    if (!state.data) return;
    for (const p of state.data.players) {
      const dot = rosterEl.querySelector(`[data-st-dot="${p.id}"]`);
      const row = rosterEl.querySelector(`[data-roster-pid="${p.id}"]`);
      if (row) row.classList.toggle('is-selected', state.filterPlayer === p.id);
      if (!dot) continue;
      const sample = samplePlayerTrack(p.id, state.t);
      if (!sample) continue;
      if (sample.status === 2) dot.style.background = COLORS.medic;
      else if (sample.status === 1) dot.style.background = COLORS.dead;
      else dot.style.background = state.squadMap[p.squad_id]?.color || COLORS.alpha;
    }
  }

  function syncEventFeedHighlight(autoScroll) {
    const items = feedEl.querySelectorAll('.replay-ev-item');
    let latestBtn = null;
    for (const btn of items) {
      const evT = Number(btn.dataset.evT);
      const isFuture = evT > state.t;
      btn.classList.toggle('is-future', isFuture);
      btn.classList.remove('is-current');
      if (!isFuture) latestBtn = btn;
    }
    if (latestBtn) {
      latestBtn.classList.add('is-current');
      if (autoScroll && latestBtn.dataset.evId !== state.lastHighlightedEvId) {
        state.lastHighlightedEvId = latestBtn.dataset.evId;
        const container = feedEl;
        const targetTop = latestBtn.offsetTop - container.offsetTop - container.clientHeight * 0.35;
        container.scrollTo({ top: Math.max(0, targetTop), behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    }
  }

  function updateLiveScoreAndBanner() {
    let s1 = 0;
    let s2 = 0;
    for (const m of state.data.missions) {
      if (m.status === 'COMPLETED' && state.t >= m.resolved_t) {
        if (m.team_id === 1) s1 += m.points;
        else if (m.team_id === 2) s2 += m.points;
      }
    }
    hudScore1.textContent = String(s1);
    hudScore2.textContent = String(s2);
    hudClock.textContent = fmtTime(state.t);
    timeReadout.textContent = `${fmtTime(state.t)} / ${fmtTime(state.duration)}`;

    // Major banner for active dramatic events (within last 16 s)
    const bannerTypes = new Set([
      'FLAG_CAPTURED', 'BOMB_ARMED', 'BOMB_DEFUSED', 'ENGINEER_ACTION',
      'STREAK_UAV', 'STREAK_AIRSTRIKE', 'VIP_CAPTURED', 'VIP_LIBERATED',
      'VIP_EXTRACTED', 'MEDIC_HEAL', 'MISSION_COMPLETED', 'MATCH_END',
    ]);
    let activeEv = null;
    for (let i = state.data.events.length - 1; i >= 0; i--) {
      const ev = state.data.events[i];
      if (ev.t <= state.t && state.t - ev.t <= 16 && bannerTypes.has(ev.type)) {
        activeEv = ev;
        break;
      }
    }
    if (activeEv) {
      const info = eventBadgeInfo(activeEv);
      bannerTag.textContent = info.text;
      bannerText.textContent = activeEv.label;
      hudBanner.hidden = false;
    } else {
      hudBanner.hidden = true;
    }
  }

  function updateFocusLabel() {
    if (state.filterPlayer !== 'all') {
      const p = state.playerMap[state.filterPlayer];
      hudFocusPill.textContent = `${state.followCamera ? 'Siguiendo' : 'Foco'}: ${p.callsign} (${p.squad_id} · ${p.role})`;
    } else if (state.filterSquad !== 'all') {
      hudFocusPill.textContent = `${state.followCamera ? 'Siguiendo' : 'Escuadra'}: ${state.filterSquad}`;
    } else if (state.filterTeam !== 'all') {
      hudFocusPill.textContent = state.filterTeam === '1' ? 'Equipo: Task Force Alpha' : 'Equipo: Sindicato Bravo';
    } else {
      hudFocusPill.textContent = 'Campo completo · 16 jugadores';
    }
    followBtn.setAttribute('aria-pressed', String(state.followCamera));
  }

  function selectSquad(squadId, enableFollow = false) {
    state.filterSquad = squadId;
    state.filterPlayer = 'all';
    if (squadId !== 'all') {
      state.filterTeam = String(state.squadMap[squadId].team_id);
      if (enableFollow) state.followCamera = true;
    }
    squadSelect.value = squadId;
    playerSelect.value = 'all';
    syncTeamButtons();
    updateFocusLabel();
    updateRosterStatusDots();
    renderFrame();
  }

  function selectPlayer(playerId, enableFollow = false) {
    state.filterPlayer = playerId;
    if (playerId !== 'all') {
      const p = state.playerMap[playerId];
      state.filterSquad = p.squad_id;
      state.filterTeam = String(p.team_id);
      if (enableFollow) state.followCamera = true;
    }
    playerSelect.value = playerId;
    squadSelect.value = state.filterSquad;
    syncTeamButtons();
    updateFocusLabel();
    updateRosterStatusDots();
    renderFrame();
  }

  function syncTeamButtons() {
    for (const btn of teamBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.replayTeam === state.filterTeam));
    }
  }

  function jumpTo(tSec) {
    state.t = Math.max(0, Math.min(state.duration, tSec));
    scrubber.value = String(Math.round(state.t));
    updateLiveScoreAndBanner();
    updateMissionPills();
    updateRosterStatusDots();
    syncEventFeedHighlight(false);
    renderFrame();
  }

  // -------------------------------------------------------------------------
  // Canvas Rendering Engine (HiDPI, Satellite PNOA, Camera Follow, Tactical FX)
  // -------------------------------------------------------------------------
  function computeCameraTarget() {
    if (!state.followCamera) {
      return { x: 0, y: 0, zoom: 1.0 };
    }
    if (state.filterPlayer !== 'all') {
      const s = samplePlayerTrack(state.filterPlayer, state.t);
      if (s) return { x: s.x, y: s.y, zoom: 2.15 };
    }
    if (state.filterSquad !== 'all') {
      const members = state.data.players.filter((p) => p.squad_id === state.filterSquad);
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (const m of members) {
        const s = samplePlayerTrack(m.id, state.t);
        if (s && s.status !== 1) {
          sx += s.x;
          sy += s.y;
          n++;
        }
      }
      if (n > 0) return { x: sx / n, y: sy / n, zoom: 1.75 };
    }
    return { x: 0, y: 0, zoom: 1.0 };
  }

  function renderFrame() {
    if (!state.data) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || 920));
    const cssH = Math.round(cssW * (580 / 920));
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Smooth camera interpolation
    const targetCam = computeCameraTarget();
    const camLerp = state.playing && !reducedMotion ? 0.12 : 1.0;
    state.camX += (targetCam.x - state.camX) * camLerp;
    state.camY += (targetCam.y - state.camY) * camLerp;
    state.camZoom += (targetCam.zoom - state.camZoom) * camLerp;

    const padX = 28;
    const padY = 46;
    const baseScale = Math.min(
      (cssW - padX * 2) / (state.fieldHalfW * 2),
      (cssH - padY * 2) / (state.fieldHalfH * 2)
    );
    const scale = baseScale * state.camZoom;

    const toScreen = (x, y) => [
      cssW * 0.5 + (x - state.camX) * scale,
      cssH * 0.52 - (y - state.camY) * scale,
    ];

    // 1. Background + Real PNOA Satellite Map
    ctx.fillStyle = '#0c110e';
    ctx.fillRect(0, 0, cssW, cssH);

    if (satReady) {
      const [sx0, sy0] = toScreen(-SAT_MAP_HALF_M, SAT_MAP_HALF_M);
      const [sx1, sy1] = toScreen(SAT_MAP_HALF_M, -SAT_MAP_HALF_M);
      ctx.save();
      ctx.filter = 'brightness(0.46) contrast(1.12) saturate(0.75)';
      ctx.drawImage(satImg, sx0, sy0, sx1 - sx0, sy1 - sy0);
      ctx.restore();
    }

    // Subtle tactical vignette
    const vig = ctx.createRadialGradient(cssW * 0.5, cssH * 0.5, cssW * 0.2, cssW * 0.5, cssH * 0.5, cssW * 0.72);
    vig.addColorStop(0, 'rgba(10, 14, 12, 0.12)');
    vig.addColorStop(1, 'rgba(8, 10, 12, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cssW, cssH);

    // 2. Metric Grid (100 m intervals)
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -300; gx <= 300; gx += 100) {
      const [xA, yA] = toScreen(gx, -250);
      const [xB, yB] = toScreen(gx, 250);
      ctx.moveTo(xA, yA);
      ctx.lineTo(xB, yB);
    }
    for (let gy = -200; gy <= 200; gy += 100) {
      const [xA, yA] = toScreen(-300, gy);
      const [xB, yB] = toScreen(300, gy);
      ctx.moveTo(xA, yA);
      ctx.lineTo(xB, yB);
    }
    ctx.stroke();

    // 3. Respawn Zones
    for (const r of state.data.field.respawns || []) {
      const [rx, ry] = geoToEnu(r.pos[0], r.pos[1]);
      const [px, py] = toScreen(rx, ry);
      const radPx = Math.max(14, r.radius_m * scale);
      const col = r.team_id === 1 ? COLORS.alpha : COLORS.bravo;

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, radPx, 0, Math.PI * 2);
      ctx.fillStyle = r.team_id === 1 ? 'rgba(59, 130, 246, 0.14)' : 'rgba(240, 105, 20, 0.14)';
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '600 10px "Geist Mono", monospace';
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      ctx.fillText(r.team_id === 1 ? 'RESPAWN ALPHA' : 'RESPAWN BRAVO', px, py + radPx + 13);
      ctx.restore();
    }

    // 4. Landmark sector labels
    ctx.save();
    ctx.font = '500 10px "Geist Mono", monospace';
    ctx.fillStyle = 'rgba(244, 245, 247, 0.42)';
    ctx.textAlign = 'center';
    for (const lm of state.data.field.landmarks || []) {
      const [lx, ly] = geoToEnu(lm.pos[0], lm.pos[1]);
      const [px, py] = toScreen(lx, ly);
      ctx.fillText(lm.name.toUpperCase(), px, py - 18);
    }
    ctx.restore();

    // 5. Tactical Event FX (UAV sweep, Airstrike circle, Contact Pings, Support, Heal beams)
    drawActiveEventEffects(toScreen, scale);

    // 6. Beacons (Flags, Bomb, Engineer Terminal, Mobile VIP)
    drawBeacons(toScreen, scale);

    // 7. Player Trails & Squad Cohesion Links
    const sampledPlayers = {};
    for (const p of state.data.players) {
      sampledPlayers[p.id] = samplePlayerTrack(p.id, state.t);
    }

    if (state.showTrails) {
      drawPlayerTrails(toScreen);
    }
    drawSquadCohesion(sampledPlayers, toScreen);

    // 8. Players
    state.screenPositions = [];
    for (const p of state.data.players) {
      const sp = sampledPlayers[p.id];
      if (!sp) continue;
      const highlighted = isPlayerHighlighted(p);
      const [px, py] = toScreen(sp.x, sp.y);
      state.screenPositions.push({ id: p.id, x: px, y: py });
      drawPlayerMarker(p, sp, px, py, scale, highlighted, toScreen);
    }

    // 9. Scale bar bottom-right
    const barM = 50;
    const barPx = barM * scale;
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 245, 247, 0.55)';
    ctx.lineWidth = 1.5;
    const bx = cssW - 18 - barPx;
    const by = cssH - 16;
    ctx.beginPath();
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.lineTo(bx + barPx, by - 4);
    ctx.stroke();
    ctx.font = '500 10px "Geist Mono", monospace';
    ctx.fillStyle = 'rgba(244, 245, 247, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(`${barM} m`, cssW - 18, by - 6);
    ctx.restore();

    ctx.restore();
  }

  function drawPlayerTrails(toScreen) {
    const trailSec = 120;
    const step = 10;
    for (const p of state.data.players) {
      const highlighted = isPlayerHighlighted(p);
      if (!highlighted) continue;
      const sqColor = state.squadMap[p.squad_id]?.color || COLORS.alpha;
      const tStart = Math.max(0, state.t - trailSec);
      if (state.t - tStart < 2) continue;

      ctx.save();
      ctx.beginPath();
      let first = true;
      for (let ts = tStart; ts <= state.t; ts += step) {
        const s = samplePlayerTrack(p.id, ts);
        if (!s) continue;
        const [px, py] = toScreen(s.x, s.y);
        if (first) { ctx.moveTo(px, py); first = false; }
        else ctx.lineTo(px, py);
      }
      const cur = samplePlayerTrack(p.id, state.t);
      if (cur) {
        const [cx, cy] = toScreen(cur.x, cur.y);
        ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = cur && cur.status === 1 ? 'rgba(158, 164, 170, 0.35)' : sqColor;
      ctx.globalAlpha = state.filterPlayer === p.id ? 0.72 : 0.28;
      ctx.lineWidth = state.filterPlayer === p.id ? 2.4 : 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSquadCohesion(sampledPlayers, toScreen) {
    for (const sq of state.data.squads) {
      const members = state.data.players.filter((p) => p.squad_id === sq.id);
      const tl = members.find((m) => m.role === 'TL');
      if (!tl) continue;
      const tlS = sampledPlayers[tl.id];
      if (!tlS || tlS.status === 1) continue;
      const [tx, ty] = toScreen(tlS.x, tlS.y);

      for (const m of members) {
        if (m.id === tl.id) continue;
        const ms = sampledPlayers[m.id];
        if (!ms || ms.status === 1) continue;
        if (!isPlayerHighlighted(m)) continue;
        const dist = Math.hypot(ms.x - tlS.x, ms.y - tlS.y);
        if (dist > 34) continue;
        const [mx, my] = toScreen(ms.x, ms.y);
        ctx.save();
        ctx.strokeStyle = sq.color;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawPlayerMarker(p, sp, px, py, scale, highlighted, toScreen) {
    const sqColor = state.squadMap[p.squad_id]?.color || (p.team_id === 1 ? COLORS.alpha : COLORS.bravo);
    const isDead = sp.status === 1;
    const isMedic = sp.status === 2;
    const isSelected = state.filterPlayer === p.id;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);

    ctx.save();
    ctx.globalAlpha = highlighted ? 1.0 : 0.22;

    // If ELIMINATED (grey), draw dashed vector toward respawn
    if (isDead && highlighted) {
      const rsp = state.respawnByTeam[p.team_id];
      if (rsp) {
        const [rx, ry] = toScreen(rsp.enu[0], rsp.enu[1]);
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = 'rgba(158, 164, 170, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Heading vision cone (only alive)
    if (state.showCones && !isDead && !isMedic && highlighted) {
      const rad = ((sp.hdg - 90) * Math.PI) / 180;
      const spread = 0.42;
      const coneLen = Math.min(34, Math.max(18, 14 * scale));
      const grad = ctx.createRadialGradient(px, py, 3, px, py, coneLen);
      grad.addColorStop(0, sqColor + '44');
      grad.addColorStop(1, sqColor + '00');
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, coneLen, rad - spread, rad + spread);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Wounded / Medic halo
    if (isMedic) {
      ctx.beginPath();
      ctx.arc(px, py, 10 + pulse * 6, 0, Math.PI * 2);
      ctx.strokeStyle = COLORS.medic;
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = highlighted ? (0.35 + pulse * 0.65) : 0.15;
      ctx.stroke();
      ctx.globalAlpha = highlighted ? 1.0 : 0.22;
    }

    // Selected player ring
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Core dot
    const r = p.role === 'TL' ? 7.2 : 6.2;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = isDead ? COLORS.dead : isMedic ? COLORS.medic : sqColor;
    ctx.fill();
    ctx.lineWidth = p.role === 'TL' && !isDead ? 2.0 : 1.3;
    ctx.strokeStyle = p.role === 'TL' && !isDead ? COLORS.gold : '#0B0D0F';
    ctx.stroke();

    // Inner role symbol
    if (isDead) {
      ctx.strokeStyle = '#14171A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - 2.6, py - 2.6);
      ctx.lineTo(px + 2.6, py + 2.6);
      ctx.moveTo(px + 2.6, py - 2.6);
      ctx.lineTo(px - 2.6, py + 2.6);
      ctx.stroke();
    } else if (p.role === 'MEDIC' || isMedic) {
      ctx.strokeStyle = '#081014';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px - 3, py);
      ctx.lineTo(px + 3, py);
      ctx.moveTo(px, py - 3);
      ctx.lineTo(px, py + 3);
      ctx.stroke();
    } else if (p.role === 'ENGINEER') {
      ctx.fillStyle = '#0B0D0F';
      ctx.fillRect(px - 2.2, py - 2.2, 4.4, 4.4);
    }

    // Callsign label
    if (highlighted) {
      ctx.font = '600 9.5px "Geist Mono", monospace';
      ctx.textAlign = 'center';
      const tag = isMedic ? `${p.callsign} +MED` : isDead ? `${p.callsign} RSP` : p.callsign;
      ctx.fillStyle = 'rgba(10, 12, 14, 0.78)';
      const tw = ctx.measureText(tag).width + 6;
      ctx.fillRect(px - tw * 0.5, py + r + 3, tw, 12);
      ctx.fillStyle = isDead ? COLORS.dead : isMedic ? COLORS.medic : COLORS.ink;
      ctx.fillText(tag, px, py + r + 12);
    }

    ctx.restore();
  }

  function drawBeacons(toScreen, scale) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.007);

    // VIP movement trail when active
    const vipMeta = getExactBeaconMeta('B-VIP-1', state.t);
    if (vipMeta && state.t >= 1140) {
      ctx.save();
      ctx.beginPath();
      let first = true;
      for (let ts = 1140; ts <= Math.min(state.t, 1710); ts += 15) {
        const s = sampleBeaconTrack('B-VIP-1', ts);
        if (!s) continue;
        const [px, py] = toScreen(s.x, s.y);
        if (first) { ctx.moveTo(px, py); first = false; }
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.55)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const b of state.data.beacons) {
      if (b.type === 'RESPAWN') continue;
      const meta = getExactBeaconMeta(b.id, state.t);
      if (!meta || (meta.active === 0 && meta.state === 'INACTIVE')) continue;

      const [px, py] = toScreen(meta.x, meta.y);
      ctx.save();

      if (b.type === 'FLAG') {
        const col = meta.owner === 1 ? COLORS.alpha : meta.owner === 2 ? COLORS.bravo : COLORS.neutral;
        // Flag base circle
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(12, 15, 18, 0.85)';
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Flag pole + pennant
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - 3, py + 5);
        ctx.lineTo(px - 3, py - 5);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(px - 3, py - 5);
        ctx.lineTo(px + 5, py - 2);
        ctx.lineTo(px - 3, py + 1);
        ctx.closePath();
        ctx.fill();
      } else if (b.type === 'BOMB') {
        const isArmed = meta.state === 'ARMED';
        const isDefused = meta.state === 'DEFUSED';
        const col = isArmed ? COLORS.red : isDefused ? COLORS.green : COLORS.gold;
        if (isArmed) {
          ctx.beginPath();
          ctx.arc(px, py, 13 + pulse * 10, 0, Math.PI * 2);
          ctx.strokeStyle = COLORS.red;
          ctx.globalAlpha = 0.25 + pulse * 0.65;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(18, 12, 12, 0.9)';
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '700 9.5px "Geist Mono", monospace';
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        let label = 'BOMBA';
        if (isArmed && meta.armedAt !== null) {
          const rem = Math.max(0, Math.round(meta.countdownSec - (state.t - meta.armedAt)));
          label = `BOMBA ${rem}s`;
        } else if (isDefused) {
          label = 'DESACTIVADA';
        }
        ctx.fillText(label, px, py + 21);
      } else if (b.type === 'DESTRUCTIBLE') {
        const isDestroyed = meta.state === 'DESTROYED';
        const isHot = meta.state === 'PLANTING' || meta.state === 'BLAST_WAIT';
        const col = isDestroyed ? COLORS.bravo : (isHot ? COLORS.red : COLORS.gold);
        if (isHot) {
          ctx.beginPath();
          ctx.arc(px, py, 13 + pulse * 6, 0, Math.PI * 2);
          ctx.strokeStyle = COLORS.red;
          ctx.globalAlpha = 0.45 + pulse * 0.5;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = 'rgba(18, 12, 10, 0.9)';
        ctx.fillRect(px - 8, py - 8, 16, 16);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 8, py - 8, 16, 16);
        ctx.beginPath();
        ctx.moveTo(px - 5, py - 5); ctx.lineTo(px + 5, py + 5);
        ctx.moveTo(px + 5, py - 5); ctx.lineTo(px - 5, py + 5);
        ctx.stroke();

        ctx.font = '600 9.5px "Geist Mono", monospace';
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        const gLbl = isDestroyed ? 'DEMOLIDA' : (meta.state === 'BLAST_WAIT' ? 'VOLADURA !' : (meta.state === 'PLANTING' ? 'CARGA C4' : 'COMPUERTA'));
        ctx.fillText(gLbl, px, py + 21);
      } else if (b.type === 'ENGINEER_OBJ') {
        const isDone = meta.state === 'COMPLETED';
        const col = isDone ? COLORS.bravo : COLORS.medic;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 6;
          const hx = px + Math.cos(a) * 10;
          const hy = py + Math.sin(a) * 10;
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(10, 16, 20, 0.88)';
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '600 9.5px "Geist Mono", monospace';
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.fillText(isDone ? 'HACKEADO' : 'TERMINAL ENG', px, py + 21);
      } else if (b.type === 'VIP') {
        const ringCol = meta.owner === 1 ? COLORS.alpha : meta.owner === 2 ? COLORS.bravo : COLORS.gold;
        ctx.beginPath();
        ctx.arc(px, py, 12 + pulse * 6, 0, Math.PI * 2);
        ctx.strokeStyle = COLORS.gold;
        ctx.globalAlpha = 0.4 + pulse * 0.5;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Gold diamond
        ctx.beginPath();
        ctx.moveTo(px, py - 9);
        ctx.lineTo(px + 9, py);
        ctx.lineTo(px, py + 9);
        ctx.lineTo(px - 9, py);
        ctx.closePath();
        ctx.fillStyle = COLORS.gold;
        ctx.fill();
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.font = '700 10px "Geist Mono", monospace';
        ctx.fillStyle = COLORS.gold;
        ctx.textAlign = 'center';
        const vipText =
          meta.state === 'EXTRACTED' ? 'VIP EXTRAÍDO' :
          meta.state === 'DROPPED' ? 'VIP LIBERADO' :
          meta.state === 'CAPTURED' ? (meta.owner === 1 ? 'VIP · ALPHA' : 'VIP · BRAVO') :
          'VIP ACTIVO';
        ctx.fillText(vipText, px, py - 14);
      }

      ctx.restore();
    }
  }

  function drawActiveEventEffects(toScreen, scale) {
    for (const ev of state.data.events) {
      if (ev.t > state.t) break;
      const age = state.t - ev.t;

      // 1. Contact Ping (18 s visibility)
      if (ev.type === 'CONTACT_PING' && age <= 18 && ev.pos && ev.data?.target_pos) {
        const [x0, y0] = geoToEnu(ev.pos[0], ev.pos[1]);
        const [x1, y1] = geoToEnu(ev.data.target_pos[0], ev.data.target_pos[1]);
        const [px0, py0] = toScreen(x0, y0);
        const [px1, py1] = toScreen(x1, y1);
        const fade = Math.max(0, 1 - age / 18);
        const uncPx = Math.max(10, (ev.data.uncertainty_m || 10) * scale);

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(px1, py1);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(px1, py1, uncPx, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(240, 84, 56, 0.18)';
        ctx.fill();
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Support Request / Squad Rally / Engineer Call pulses (22 s)
      if ((ev.type === 'SUPPORT_REQUEST' || ev.type === 'SQUAD_RALLY' || ev.type === 'ENGINEER_CALL') && age <= 22 && ev.pos) {
        const [x, y] = geoToEnu(ev.pos[0], ev.pos[1]);
        const [px, py] = toScreen(x, y);
        const prog = (age % 4) / 4;
        const pCol = ev.type === 'ENGINEER_CALL' ? COLORS.medic : (ev.type === 'SQUAD_RALLY' ? COLORS.green : COLORS.gold);
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 10 + prog * 34, 0, Math.PI * 2);
        ctx.strokeStyle = pCol;
        ctx.globalAlpha = (1 - prog) * 0.85;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Medic Heal beam (12 s)
      if (ev.type === 'MEDIC_HEAL' && age <= 12 && ev.pos) {
        const [x, y] = geoToEnu(ev.pos[0], ev.pos[1]);
        const [px, py] = toScreen(x, y);
        const fade = 1 - age / 12;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 12 + (1 - fade) * 18, 0, Math.PI * 2);
        ctx.strokeStyle = COLORS.medic;
        ctx.globalAlpha = fade * 0.9;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // 4. UAV Directional Sweep (duration_sec = 20 s)
      if (ev.type === 'STREAK_UAV' && age <= (ev.data?.duration_sec || 20) + 6 && ev.pos) {
        const dur = ev.data?.duration_sec || 20;
        const [ox, oy] = geoToEnu(ev.pos[0], ev.pos[1]);
        const rad = ((ev.data?.bearing_deg || 140) * Math.PI) / 180;
        const dx = Math.sin(rad);
        const dy = Math.cos(rad);
        const pxPerp = -dy;
        const pyPerp = dx;
        const range = ev.data?.range_m || 250;
        const halfW = (ev.data?.swath_width_m || 100) * 0.5;
        const sweepDist = Math.min(1, age / dur) * range;

        // Swath corridor
        const corners = [
          [ox + pxPerp * halfW, oy + pyPerp * halfW],
          [ox - pxPerp * halfW, oy - pyPerp * halfW],
          [ox + dx * sweepDist - pxPerp * halfW, oy + dy * sweepDist - pyPerp * halfW],
          [ox + dx * sweepDist + pxPerp * halfW, oy + dy * sweepDist + pyPerp * halfW],
        ].map(([cx, cy]) => toScreen(cx, cy));

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(corners[0][0], corners[0][1]);
        for (let k = 1; k < corners.length; k++) ctx.lineTo(corners[k][0], corners[k][1]);
        ctx.closePath();
        ctx.fillStyle = 'rgba(77, 224, 125, 0.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(77, 224, 125, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Leading UAV scan line
        ctx.beginPath();
        ctx.moveTo(corners[2][0], corners[2][1]);
        ctx.lineTo(corners[3][0], corners[3][1]);
        ctx.strokeStyle = COLORS.green;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Highlight detected enemies with red target diamonds
        for (const eid of ev.data?.detected_enemies || []) {
          const es = samplePlayerTrack(eid, state.t);
          if (!es) continue;
          const [ex, ey] = toScreen(es.x, es.y);
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(ex - 9, ey - 9, 18, 18);
        }
        ctx.restore();
      }

      // 5. Airstrike Warning Countdown + Impact Flash
      if (ev.type === 'STREAK_AIRSTRIKE' && ev.data?.target_pos) {
        const cd = ev.data.countdown_sec || 20;
        if (age <= cd + 8) {
          const [tx, ty] = geoToEnu(ev.data.target_pos[0], ev.data.target_pos[1]);
          const [px, py] = toScreen(tx, ty);
          const radPx = (ev.data.radius_m || 30) * scale;

          ctx.save();
          if (age < cd) {
            const rem = Math.ceil(cd - age);
            const pulse = 0.5 + 0.5 * Math.sin(age * 8);
            ctx.beginPath();
            ctx.arc(px, py, radPx, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(240, 84, 56, ${0.14 + pulse * 0.14})`;
            ctx.fill();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = COLORS.red;
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.font = '700 11px "Geist Mono", monospace';
            ctx.fillStyle = COLORS.ink;
            ctx.textAlign = 'center';
            ctx.fillText(`ATAQUE AÉREO · ${rem}s`, px, py - radPx - 7);
          } else {
            const blast = (age - cd) / 8;
            ctx.beginPath();
            ctx.arc(px, py, radPx * (1 + blast * 0.45), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(240, 105, 20, ${(1 - blast) * 0.45})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(240, 84, 56, ${1 - blast})`;
            ctx.lineWidth = 3;
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 6. Flag capture / Engineer completion / Demolition shockwave (12 s)
      if ((ev.type === 'FLAG_CAPTURED' || ev.type === 'BOMB_DEFUSED' || ev.type === 'VIP_EXTRACTED' || ev.type === 'OBJ_ACTION_COMPLETE') && age <= 12 && ev.pos) {
        const [x, y] = geoToEnu(ev.pos[0], ev.pos[1]);
        const [px, py] = toScreen(x, y);
        const prog = age / 12;
        const col = ev.team_id === 1 ? COLORS.alpha : ev.team_id === 2 ? COLORS.bravo : COLORS.gold;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 10 + prog * 48, 0, Math.PI * 2);
        ctx.strokeStyle = col;
        ctx.globalAlpha = (1 - prog) * 0.9;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // -------------------------------------------------------------------------
  // Animation Loop & UI Controls
  // -------------------------------------------------------------------------
  function setPlaying(shouldPlay) {
    state.playing = shouldPlay;
    playBtn.textContent = shouldPlay ? 'Pausar' : 'Reproducir';
    if (shouldPlay) {
      if (state.t >= state.duration) state.t = 0;
      state.lastRafMs = performance.now();
      requestAnimationFrame(tick);
    }
  }

  let uiSyncAccum = 0;
  function tick(nowMs) {
    if (!state.playing) return;
    const dtSec = Math.min(0.1, (nowMs - state.lastRafMs) / 1000);
    state.lastRafMs = nowMs;

    state.t += dtSec * state.speed;
    if (state.t >= state.duration) {
      state.t = state.duration;
      scrubber.value = String(state.duration);
      updateLiveScoreAndBanner();
      updateMissionPills();
      updateRosterStatusDots();
      syncEventFeedHighlight(true);
      renderFrame();
      setPlaying(false);
      return;
    }

    scrubber.value = String(Math.round(state.t));
    uiSyncAccum += dtSec;
    if (uiSyncAccum >= 0.12) {
      uiSyncAccum = 0;
      updateLiveScoreAndBanner();
      updateMissionPills();
      updateRosterStatusDots();
      syncEventFeedHighlight(true);
    }

    renderFrame();
    requestAnimationFrame(tick);
  }

  // Button listeners
  playBtn.addEventListener('click', () => {
    state.userPaused = state.playing;
    setPlaying(!state.playing);
  });

  resetBtn.addEventListener('click', () => {
    jumpTo(0);
  });

  scrubber.addEventListener('input', () => {
    jumpTo(Number(scrubber.value));
  });

  for (const btn of speedBtns) {
    btn.addEventListener('click', () => {
      state.speed = Number(btn.dataset.replaySpeed);
      for (const b of speedBtns) b.setAttribute('aria-pressed', String(b === btn));
    });
  }

  for (const btn of teamBtns) {
    btn.addEventListener('click', () => {
      state.filterTeam = btn.dataset.replayTeam;
      state.filterSquad = 'all';
      state.filterPlayer = 'all';
      squadSelect.value = 'all';
      playerSelect.value = 'all';
      if (state.filterTeam === 'all') state.followCamera = false;
      syncTeamButtons();
      updateFocusLabel();
      updateRosterStatusDots();
      renderFrame();
    });
  }

  squadSelect.addEventListener('change', () => {
    selectSquad(squadSelect.value, squadSelect.value !== 'all');
  });

  playerSelect.addEventListener('change', () => {
    selectPlayer(playerSelect.value, playerSelect.value !== 'all');
  });

  followBtn.addEventListener('click', () => {
    if (state.filterSquad === 'all' && state.filterPlayer === 'all') {
      // Auto-select ALFA-1 if user clicks Follow in full-field mode
      selectSquad('ALFA-1', true);
      return;
    }
    state.followCamera = !state.followCamera;
    updateFocusLabel();
    renderFrame();
  });

  trailsBtn.addEventListener('click', () => {
    state.showTrails = !state.showTrails;
    trailsBtn.setAttribute('aria-pressed', String(state.showTrails));
    renderFrame();
  });

  conesBtn.addEventListener('click', () => {
    state.showCones = !state.showCones;
    conesBtn.setAttribute('aria-pressed', String(state.showCones));
    renderFrame();
  });

  // Sidebar tabs
  for (const tab of sideTabs) {
    tab.addEventListener('click', () => {
      const target = tab.dataset.sideTab;
      for (const t of sideTabs) t.setAttribute('aria-selected', String(t === tab));
      for (const p of sidePanels) p.hidden = p.dataset.sidePanel !== target;
    });
  }

  for (const fbtn of evFilterBtns) {
    fbtn.addEventListener('click', () => {
      state.evFilter = fbtn.dataset.evFilter;
      for (const b of evFilterBtns) b.setAttribute('aria-pressed', String(b === fbtn));
      if (state.data) buildEventFeed(state.data);
    });
  }

  // Click directly on canvas to pick a player (or clear focus on empty click)
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    let closest = null;
    let bestD = 20;
    for (const item of state.screenPositions) {
      const d = Math.hypot(item.x - cx, item.y - cy);
      if (d < bestD) {
        bestD = d;
        closest = item;
      }
    }
    if (closest) {
      selectPlayer(closest.id, true);
    } else if (state.filterPlayer !== 'all' || state.filterSquad !== 'all') {
      state.filterTeam = 'all';
      state.filterSquad = 'all';
      state.filterPlayer = 'all';
      state.followCamera = false;
      squadSelect.value = 'all';
      playerSelect.value = 'all';
      syncTeamButtons();
      updateFocusLabel();
      updateRosterStatusDots();
      renderFrame();
    }
  });

  // Load custom tars-replay-v1 JSON file
  if (fileInput) {
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed.tracks?.players || !parsed.events || !parsed.summary) {
          throw new Error('JSON sin estructura tars-replay-v1');
        }
        setPlaying(false);
        loadReplayData(parsed);
      } catch (err) {
        if (sourceBadge) sourceBadge.textContent = `Error JSON: ${err.message}`;
      } finally {
        fileInput.value = '';
      }
    });
  }

  window.addEventListener('resize', () => {
    if (state.data) renderFrame();
  });

  // Auto-play smoothly when section scrolls into view (unless reduced-motion or user paused)
  if ('IntersectionObserver' in window && !reducedMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !state.playing && !state.userPaused && state.data) {
            setPlaying(true);
          } else if (!entry.isIntersecting && state.playing) {
            setPlaying(false);
          }
        }
      },
      { threshold: 0.25 }
    );
    io.observe(appRoot);
  }

  // Bootstrap: fetch JSON over HTTP or fall back cleanly to bundled window.TARS_SAMPLE_REPLAY (for file://)
  async function init() {
    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch('./assets/match_replay_cota420.json');
        if (res.ok) {
          const json = await res.json();
          loadReplayData(json);
          return;
        }
      } catch (_) {
        // Fallback below
      }
    }
    if (window.TARS_SAMPLE_REPLAY) {
      loadReplayData(window.TARS_SAMPLE_REPLAY);
    }
  }

  init();
})();
