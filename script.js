'use strict';

// G0405: Water Pressure — a fixed-step, single-canvas hydraulic puzzle platformer.
(() => {
  const canvas = document.querySelector('#game');
  const ctx = canvas.getContext('2d', { alpha: false });
  const W = canvas.width;
  const H = canvas.height;
  const FIXED_DT = 1 / 60;
  const MAX_FRAME_DT = 0.05;
  const $ = (selector) => document.querySelector(selector);
  const ui = {
    status: $('#statusText'), time: $('#runTime'), footer: $('#levelFooter'), toast: $('#toast'),
    backdrop: $('#modalBackdrop'), modalTitle: $('#modalTitle'), modalEyebrow: $('#modalEyebrow'),
    modalContent: $('#modalContent'), modalActions: $('#modalActions'), close: $('#modalClose'),
    sound: $('#soundButton'), soundLabel: $('#soundLabel'), help: $('#helpButton')
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const center = (a) => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
  const rect = (x, y, w, h, extra = {}) => ({ x, y, w, h, ...extra });

  const LEVELS = [
    { name: 'Intake', subtitle: 'THE FIRST LIFT', spawn: [76, 452], goal: [858, 132, 52, 48], startPressure: 28, solids: [[0, 508, 960, 32], [185, 415, 180, 18], [545, 372, 145, 18], [765, 250, 195, 18]], platforms: [{ id: 'float-a', type: 'buoyant', x: 405, y: 440, w: 118, h: 16, travel: 150, speed: 105 }], tips: 'Raise the water to lift the floating raft. Ride it to the upper ledge.' },
    { name: 'Counterweight', subtitle: 'LOAD & LIFT', spawn: [70, 452], goal: [862, 144, 48, 48], startPressure: 38, solids: [[0, 508, 960, 32], [195, 390, 125, 18], [655, 335, 130, 18], [810, 250, 150, 18]], platforms: [{ id: 'loaded-float', type: 'buoyant', x: 380, y: 445, w: 145, h: 16, travel: 195, speed: 90 }], crates: [[245, 352]], tips: 'The crate weighs down the raft. Push it aside before pumping.' },
    { name: 'Piston One', subtitle: 'HYDRAULIC REACH', spawn: [65, 452], goal: [862, 142, 48, 48], startPressure: 24, solids: [[0, 508, 960, 32], [180, 402, 125, 18], [650, 337, 150, 18], [812, 250, 148, 18]], platforms: [{ id: 'ram-a', type: 'piston', x: 340, y: 430, w: 105, h: 16, travelX: 180, travelY: -82, threshold: 48, speed: 170 }], tips: 'Pump past the piston mark; it will extend diagonally toward the tower.' },
    { name: 'Pressure Door', subtitle: 'HOLD THE BAND', spawn: [70, 452], goal: [855, 154, 52, 46], startPressure: 34, solids: [[0, 508, 960, 32], [190, 415, 140, 18], [572, 355, 130, 18], [785, 242, 175, 18]], platforms: [{ id: 'float-b', type: 'buoyant', x: 375, y: 442, w: 126, h: 16, travel: 140, speed: 100 }, { id: 'piston-b', type: 'piston', x: 505, y: 345, w: 92, h: 16, travelX: 95, travelY: -25, threshold: 48, speed: 150 }], threshold: [42, 66], gates: [{ x: 735, y: 182, w: 18, h: 60, min: 42, max: 66 }], tips: 'The yellow gate only unlocks inside the 42–66 PSI band.' },
    { name: 'Switchyard', subtitle: 'POWER ROUTING', spawn: [65, 452], goal: [862, 137, 48, 48], startPressure: 30, solids: [[0, 508, 960, 32], [178, 412, 145, 18], [650, 332, 142, 18], [812, 236, 148, 18]], platforms: [{ id: 'float-c', type: 'buoyant', x: 355, y: 442, w: 125, h: 16, travel: 155, speed: 95 }, { id: 'ram-c', type: 'piston', x: 485, y: 345, w: 104, h: 16, travelX: 115, travelY: -25, threshold: 50, speed: 150 }], crates: [[248, 374]], switches: [{ id: 'switch-c', x: 690, y: 311, w: 38, h: 20, gateId: 'gate-c' }], gates: [{ id: 'gate-c', x: 774, y: 175, w: 16, h: 61, switchId: 'switch-c' }], tips: 'Put the crate on the floor switch to unlatch the tower gate.' },
    { name: 'Twin Reservoir', subtitle: 'SHARED SUPPLY', spawn: [65, 452], goal: [860, 138, 50, 48], startPressure: 42, dual: true, solids: [[0, 508, 960, 32], [170, 415, 130, 18], [455, 364, 125, 18], [700, 300, 112, 18], [824, 218, 136, 18]], platforms: [{ id: 'float-left', type: 'buoyant', x: 330, y: 435, w: 116, h: 16, travel: 160, reservoir: 0, speed: 100 }, { id: 'float-right', type: 'buoyant', x: 586, y: 392, w: 104, h: 16, travel: 155, reservoir: 1, speed: 90 }], valves: [{ id: 'valve-east', x: 486, y: 322, route: 1, label: 'EAST' }], tips: 'The reservoirs share pressure. Use the valve console to route water east.' },
    { name: 'Jet Gallery', subtitle: 'WATCH THE CYCLE', spawn: [64, 452], goal: [855, 142, 52, 48], startPressure: 48, solids: [[0, 508, 960, 32], [170, 410, 128, 18], [438, 361, 138, 18], [685, 308, 120, 18], [816, 220, 144, 18]], platforms: [{ id: 'float-d', type: 'buoyant', x: 312, y: 443, w: 108, h: 16, travel: 135, speed: 95 }, { id: 'ram-d', type: 'piston', x: 560, y: 370, w: 100, h: 16, travelX: 100, travelY: -52, threshold: 52, speed: 155 }], hazards: [{ x: 416, y: 318, w: 20, h: 58, period: 3.2, offset: 0.4 }, { x: 661, y: 251, w: 20, h: 58, period: 3.8, offset: 1.7 }], tips: 'Jets flash before firing. Wait for the warning pulse, then cross.' },
    { name: 'Safe Window', subtitle: 'PRECISION PRESSURE', spawn: [65, 452], goal: [862, 145, 48, 46], startPressure: 26, threshold: [54, 64], solids: [[0, 508, 960, 32], [180, 414, 135, 18], [470, 360, 132, 18], [802, 239, 158, 18]], platforms: [{ id: 'float-e', type: 'buoyant', x: 330, y: 444, w: 126, h: 16, travel: 150, speed: 108 }, { id: 'ram-e', type: 'piston', x: 598, y: 358, w: 106, h: 16, travelX: 125, travelY: -68, threshold: 56, speed: 170 }], gates: [{ x: 758, y: 174, w: 18, h: 65, min: 54, max: 64 }], hazards: [{ x: 625, y: 282, w: 18, h: 68, period: 3.5, offset: 2 }], tips: 'Keep PSI between 54 and 64. The piston and door both depend on it.' },
    { name: 'Manifold', subtitle: 'TWO VALVES, ONE ROUTE', spawn: [62, 452], goal: [865, 139, 48, 48], startPressure: 38, dual: true, solids: [[0, 508, 960, 32], [156, 420, 132, 18], [417, 366, 125, 18], [677, 301, 120, 18], [820, 220, 140, 18]], platforms: [{ id: 'float-f', type: 'buoyant', x: 290, y: 440, w: 108, h: 16, reservoir: 0, travel: 155, speed: 95 }, { id: 'ram-f', type: 'piston', x: 520, y: 376, w: 102, h: 16, travelX: 105, travelY: -44, threshold: 50, speed: 150 }, { id: 'float-g', type: 'buoyant', x: 698, y: 360, w: 98, h: 16, reservoir: 1, travel: 120, speed: 100 }], valves: [{ id: 'valve-west', x: 438, y: 326, route: 0, label: 'WEST' }, { id: 'valve-east', x: 687, y: 261, route: 1, label: 'EAST' }], switches: [{ id: 'switch-f', x: 825, y: 197, w: 34, h: 18, gateId: 'gate-f' }], gates: [{ id: 'gate-f', x: 786, y: 154, w: 16, h: 66, switchId: 'switch-f' }], hazards: [{ x: 399, y: 315, w: 18, h: 49, period: 3.7, offset: 1.2 }], tips: 'Route water between chambers, then use the upper switch to release the exit.' },
    { name: 'Master Manifold', subtitle: 'FACILITY 04 / FINAL', spawn: [56, 452], goal: [865, 139, 48, 48], startPressure: 32, dual: true, threshold: [58, 70], solids: [[0, 508, 960, 32], [148, 423, 124, 18], [388, 371, 118, 18], [650, 306, 116, 18], [817, 218, 143, 18]], platforms: [{ id: 'float-final', type: 'buoyant', x: 270, y: 439, w: 112, h: 16, reservoir: 0, travel: 165, speed: 105 }, { id: 'ram-final', type: 'piston', x: 500, y: 379, w: 102, h: 16, travelX: 130, travelY: -60, threshold: 60, speed: 165 }, { id: 'float-east', type: 'buoyant', x: 680, y: 363, w: 100, h: 16, reservoir: 1, travel: 135, speed: 95 }], crates: [[190, 385]], switches: [{ id: 'switch-final', x: 676, y: 280, w: 36, h: 20, gateId: 'gate-final' }], gates: [{ id: 'gate-final', x: 786, y: 153, w: 17, h: 65, switchId: 'switch-final', min: 58, max: 70 }], valves: [{ id: 'valve-final', x: 412, y: 330, route: 0, label: 'WEST' }, { id: 'valve-final-east', x: 690, y: 261, route: 1, label: 'EAST' }], hazards: [{ x: 366, y: 321, w: 18, h: 49, period: 3.4, offset: 0.6 }, { x: 615, y: 247, w: 18, h: 57, period: 4, offset: 2.2 }], tips: 'Final sequence: lift the float, route east, hold the safe band, and trigger the switch.' }
  ];

  const saved = (() => { try { return JSON.parse(localStorage.getItem('water-pressure-save') || '{}'); } catch { return {}; } })();
  const progress = { unlocked: clamp(Number(saved.unlocked) || 1, 1, LEVELS.length), completed: Array.isArray(saved.completed) ? saved.completed : [], best: saved.best || {} };
  const settings = { sound: saved.sound !== false, shake: saved.shake !== false, hitboxes: saved.hitboxes === true };
  const input = { left: false, right: false, pump: false, vent: false, jump: false };
  const particles = [];
  const game = {
    levelIndex: 0, level: null, pressure: 30, pumpMode: 'HOLD', elapsed: 0, runElapsed: 0,
    accumulator: 0, lastFrame: 0, dt: 0, fps: 0, fpsFrames: 0, fpsClock: 0,
    status: 'playing', modal: null, debug: false, shake: 0, activeRoute: 0,
    soundCtx: null, pumpOsc: null, pumpGain: null, toastTimer: 0, checkpoint: null,
    screenShake: 0, lastJump: false, keysDown: new Set(), lastHazardReset: -10
  };

  const save = () => {
    try { localStorage.setItem('water-pressure-save', JSON.stringify({ ...progress, ...settings })); } catch { /* Storage can be disabled. */ }
  };
  const announce = (message) => {
    ui.toast.textContent = message;
    ui.toast.classList.add('show');
    game.toastTimer = 1.7;
  };
  const setStatus = (text) => { if (ui.status) ui.status.textContent = text; };
  const freshLevel = (index) => {
    const config = LEVELS[index];
    game.levelIndex = index;
    Object.keys(input).forEach((key) => { input[key] = false; });
    game.level = {
      ...config,
      goal: [config.goal[0], config.goal[1] + 45, config.goal[2], config.goal[3]],
      solids: config.solids.map((r) => rect(...r)),
      platforms: (config.platforms || []).map((p) => ({ ...p, baseX: p.x, baseY: p.y, dx: 0, dy: 0, load: 0, active: false })),
      crates: (config.crates || []).map((c, i) => ({ id: `crate-${i}`, x: c[0], y: c[1], w: 28, h: 28, vx: 0, vy: 0, grounded: false })),
      switches: (config.switches || []).map((s) => ({ ...s, active: false, wasActive: false })),
      gates: (config.gates || []).map((g) => ({ ...g, open: false, x: g.x, y: g.y })),
      hazards: (config.hazards || []).map((h) => ({ ...h, phase: (h.offset || 0) % h.period, active: false })),
      valves: (config.valves || []).map((v) => ({ ...v, enabled: true })),
      timer: 0
    };
    game.pressure = config.startPressure;
    game.pumpMode = 'HOLD';
    game.elapsed = 0;
    game.runElapsed = 0;
    game.status = 'playing';
    game.activeRoute = 0;
    game.checkpoint = null;
    game.atCheckpoint = false;
    game.lastJump = false;
    particles.length = 0;
    player = { x: config.spawn[0], y: config.spawn[1], w: 23, h: 39, vx: 0, vy: 0, grounded: false, rideId: null, facing: 1, invulnerable: 0 };
    checkpointSnapshot();
    updateLabels();
    announce(`LEVEL ${String(index + 1).padStart(2, '0')} — ${config.name.toUpperCase()}`);
  };
  let player = { x: 72, y: 450, w: 23, h: 39, vx: 0, vy: 0, grounded: false, rideId: null, facing: 1, invulnerable: 0 };

  function updateLabels() {
    if (ui.footer) ui.footer.textContent = `LEVEL ${String(game.levelIndex + 1).padStart(2, '0')} / ${LEVELS.length}`;
  }
  function checkpointSnapshot() {
    game.checkpoint = {
      player: { x: player.x, y: player.y }, pressure: game.pressure,
      crates: game.level.crates.map((c) => ({ x: c.x, y: c.y, vx: 0, vy: 0 }))
    };
  }
  function restoreCheckpoint() {
    if (!game.checkpoint) return;
    player.x = game.checkpoint.player.x; player.y = game.checkpoint.player.y;
    player.vx = 0; player.vy = 0; player.rideId = null; player.invulnerable = 1;
    game.pressure = game.checkpoint.pressure;
    game.level.crates.forEach((c, i) => Object.assign(c, game.checkpoint.crates[i] || {}, { grounded: false }));
    announce('CHECKPOINT RESTORED');
    sfx('switch');
  }
  function levelReset() {
    if (game.modal) closeModal();
    freshLevel(game.levelIndex);
    announce('LEVEL RESET');
  }

  function sfx(kind) {
    if (!settings.sound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      game.soundCtx ||= new AudioContext();
      if (game.soundCtx.state === 'suspended') game.soundCtx.resume();
      const audio = game.soundCtx;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.connect(gain); gain.connect(audio.destination);
      const sounds = {
        switch: [740, 0.08, 'square'], piston: [105, 0.22, 'triangle'],
        win: [660, 0.42, 'sine'], jet: [190, 0.14, 'sawtooth'], jump: [320, 0.09, 'sine'],
        valve: [430, 0.16, 'triangle']
      };
      const [frequency, duration, type] = sounds[kind] || sounds.switch;
      osc.type = type; osc.frequency.setValueAtTime(frequency, now);
      if (kind === 'win') osc.frequency.exponentialRampToValueAtTime(990, now + duration);
      gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(kind === 'jet' ? 0.07 : 0.045, now + 0.015); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.start(now); osc.stop(now + duration + 0.02);
    } catch { /* Audio is an optional enhancement. */ }
  }

  function showModal(title, content, actions = [], eyebrow = 'OPERATOR CONSOLE') {
    game.modal = title;
    ui.modalTitle.textContent = title;
    ui.modalEyebrow.textContent = eyebrow;
    ui.modalContent.innerHTML = content;
    ui.modalActions.replaceChildren();
    actions.forEach(({ label, action, secondary = false }) => {
      const button = document.createElement('button');
      button.textContent = label;
      if (secondary) button.classList.add('secondary');
      button.addEventListener('click', action);
      ui.modalActions.append(button);
    });
    ui.backdrop.classList.remove('hidden');
  }
  function closeModal() {
    game.modal = null;
    ui.backdrop.classList.add('hidden');
    if (game.status === 'paused') { game.status = 'playing'; setStatus('SYSTEM ONLINE'); }
  }
  const helpContent = `<p>You're the shift operator in a flooded industrial plant. Control the pressure network, ride the machinery, and reach the glowing exit hatch.</p><ul><li><strong>A / D</strong> or <strong>← / →</strong> — move · <strong>Space</strong> — jump</li><li><strong>E</strong> — pump pressure up · <strong>Q</strong> — vent pressure</li><li><strong>F</strong> or <strong>Enter</strong> — use nearby valve console</li><li><strong>R</strong> — restart · <strong>Z</strong> — restore checkpoint</li><li><strong>P / Esc</strong> — pause · <strong>M</strong> — sound · <strong>F1</strong> — debug</li></ul><p>Floats rise with water level. Crates weigh them down. Piston arms need pressure, switches need weight, and yellow gates need the right PSI band. Red jets telegraph before firing.</p>`;
  function showHelp() {
    showModal('Controls & systems', helpContent, [{ label: 'BACK TO SHIFT', action: closeModal }], 'FIELD MANUAL / 01');
  }
  function showPause() {
    if (game.status !== 'paused') { game.status = 'paused'; setStatus('PAUSED'); }
    const content = `<p>Facility clock stopped. Adjust your operator settings below.</p><div class="setting-row"><span>Sound effects <strong>${settings.sound ? 'ON' : 'OFF'}</strong></span><button data-setting="sound">TOGGLE M</button></div><div class="setting-row"><span>Screen shake <strong>${settings.shake ? 'ON' : 'OFF'}</strong></span><button data-setting="shake">TOGGLE</button></div><div class="setting-row"><span>Hitboxes <strong>${settings.hitboxes ? 'ON' : 'OFF'}</strong></span><button data-setting="hitboxes">TOGGLE</button></div>`;
    showModal('Shift paused', content, [
      { label: 'RESUME', action: closeModal },
      { label: 'RESTART LEVEL', secondary: true, action: () => { closeModal(); levelReset(); } },
      { label: 'CONTROLS', secondary: true, action: showHelp }
    ], 'SYSTEM HOLD / ESC TO RESUME');
    ui.modalContent.querySelectorAll('[data-setting]').forEach((button) => button.addEventListener('click', () => {
      const key = button.dataset.setting; settings[key] = !settings[key]; save(); showPause();
    }));
  }
  function showLevelSelect() {
    const buttons = LEVELS.map((level, index) => {
      const unlocked = index + 1 <= progress.unlocked;
      const done = progress.completed.includes(index + 1);
      return `<button type="button" data-level="${index}" ${unlocked ? '' : 'disabled'} class="${done ? 'done' : ''}" title="${level.name}">${String(index + 1).padStart(2, '0')}${done ? ' ✓' : unlocked ? '' : ' ·'}</button>`;
    }).join('');
    showModal('Select a chamber', `<p>Choose any commissioned level. Completed chambers are marked in cyan.</p><div class="level-grid">${buttons}</div>`, [{ label: 'CANCEL', secondary: true, action: closeModal }], 'CAMPAIGN / 10 CHAMBERS');
    ui.modalContent.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => {
      const index = Number(button.dataset.level);
      if (index < progress.unlocked) { closeModal(); freshLevel(index); }
    }));
  }
  function toggleSound() { settings.sound = !settings.sound; save(); ui.soundLabel.textContent = settings.sound ? 'ON' : 'OFF'; if (settings.sound) sfx('switch'); }

  function emit(x, y, color, count = 5, vx = 0, vy = -30) {
    for (let i = 0; i < count; i += 1) particles.push({ x, y, vx: vx + (Math.random() - 0.5) * 55, vy: vy + (Math.random() - 0.5) * 35, life: 0.45 + Math.random() * 0.65, maxLife: 1.1, size: 1.5 + Math.random() * 3, color, gravity: color === '#f3bb6a' ? 42 : -12 });
  }
  function resetToSpawn(message) {
    if (game.elapsed - game.lastHazardReset < 1) return;
    game.lastHazardReset = game.elapsed;
    player.x = game.level.spawn[0]; player.y = game.level.spawn[1]; player.vx = 0; player.vy = 0; player.rideId = null; player.invulnerable = 1.2;
    game.screenShake = settings.shake ? 0.35 : 0;
    emit(player.x + player.w / 2, player.y + player.h, '#70d9ee', 15, 0, -75);
    announce(message); sfx('jet');
  }
  function allColliders(includeCrates = false) {
    const solids = game.level.solids.map((s, i) => ({ ...s, kind: 'solid', id: `solid-${i}` }));
    game.level.platforms.forEach((p) => solids.push({ ...p, kind: 'platform', id: p.id }));
    game.level.gates.forEach((g) => { if (!g.open) solids.push({ ...g, kind: 'gate', id: g.id || 'gate' }); });
    if (includeCrates) game.level.crates.forEach((c) => solids.push({ ...c, kind: 'crate', id: c.id }));
    return solids;
  }
  function moveBody(body, dx, dy, colliders, canPush = false) {
    body.grounded = false;
    body.x += dx;
    for (const other of colliders()) {
      if (!overlap(body, other)) continue;
      if (other.kind === 'crate' && canPush && dx !== 0) {
        const push = dx > 0 ? body.x + body.w - other.x : body.x - (other.x + other.w);
        other.x += push;
        if (allColliders(false).some((c) => c.id !== other.id && overlap(other, c))) other.x -= push;
      }
      if (overlap(body, other)) body.x = dx > 0 ? other.x - body.w : other.x + other.w;
      body.vx = 0;
    }
    body.y += dy;
    for (const other of colliders()) {
      if (!overlap(body, other)) continue;
      if (dy > 0) { body.y = other.y - body.h; body.grounded = true; body.rideId = other.kind === 'platform' ? other.id : null; }
      else if (dy < 0) body.y = other.y + other.h;
      body.vy = 0;
    }
  }

  function updatePlatforms(dt) {
    const level = game.level;
    level.platforms.forEach((p) => {
      const previousX = p.x; const previousY = p.y;
      if (p.type === 'buoyant') {
        const route = p.reservoir === undefined || game.activeRoute === p.reservoir;
        const availablePressure = level.dual && p.reservoir !== undefined ? (p.reservoir === 0 ? game.pressure : 100 - game.pressure) : game.pressure;
        const target = route ? p.baseY - clamp((availablePressure - 8) / 88, 0, 1) * p.travel + p.load * 19 : p.baseY;
        p.y += clamp(target - p.y, -p.speed * dt, p.speed * dt);
        p.active = Math.abs(p.y - p.baseY) > 4;
      } else {
        const extend = game.pressure >= p.threshold && (p.reservoir === undefined || game.activeRoute === p.reservoir);
        const amount = extend ? 1 : 0;
        const targetX = p.baseX + (p.travelX || 0) * amount;
        const targetY = p.baseY + (p.travelY || 0) * amount;
        const step = p.speed * dt;
        p.x += clamp(targetX - p.x, -step, step);
        p.y += clamp(targetY - p.y, -step, step);
        if (extend && !p.active) { emit(p.x + p.w / 2, p.y, '#f3bb6a', 8, 0, 15); sfx('piston'); }
        p.active = extend;
      }
      p.dx = p.x - previousX; p.dy = p.y - previousY;
    });
    level.platforms.forEach((p) => {
      p.load = level.crates.reduce((weight, c) => weight + (Math.abs(c.y + c.h - p.y) < 4 && c.x + c.w > p.x && c.x < p.x + p.w ? 1 : 0), 0);
    });
  }
  function updateCrates(dt) {
    const level = game.level;
    for (const crate of level.crates) {
      crate.vy = Math.min(crate.vy + 880 * dt, 520);
      crate.vx *= Math.pow(0.0008, dt);
      const movers = allColliders(false);
      moveBody(crate, crate.vx * dt, 0, () => movers, false);
      moveBody(crate, 0, crate.vy * dt, () => movers, false);
      if (crate.y > H + 40) { crate.x = game.level.spawn[0] + 52; crate.y = game.level.spawn[1] - 8; crate.vx = 0; crate.vy = 0; }
    }
  }
  function updateSwitches() {
    const level = game.level;
    for (const sw of level.switches) {
      const trigger = rect(sw.x, sw.y, sw.w, sw.h);
      const active = overlap(player, trigger) || level.crates.some((c) => overlap(c, trigger));
      sw.active = active;
      const gate = level.gates.find((g) => g.id === sw.gateId);
      if (gate) gate.open = active;
      if (active && !sw.wasActive) { emit(sw.x + sw.w / 2, sw.y, '#62dfd2', 8, 0, -25); sfx('switch'); announce('PRESSURE SWITCH ENGAGED'); }
      sw.wasActive = active;
    }
  }
  function updateGates() {
    for (const gate of game.level.gates) {
      let switchOpen = false;
      if (gate.switchId) {
        const sw = game.level.switches.find((item) => item.id === gate.switchId);
        switchOpen = Boolean(sw && sw.active);
      }
      const pressureOpen = gate.min !== undefined && game.pressure >= gate.min && game.pressure <= gate.max;
      gate.open = switchOpen || pressureOpen;
    }
  }
  function updateHazards(dt) {
    for (const hazard of game.level.hazards) {
      hazard.phase = (hazard.phase + dt) % hazard.period;
      hazard.active = hazard.phase > hazard.period * 0.46 && hazard.phase < hazard.period * 0.7;
      const warn = hazard.phase > hazard.period * 0.34 && hazard.phase < hazard.period * 0.46;
      if (warn && !hazard.warned) { emit(hazard.x + hazard.w / 2, hazard.y + hazard.h, '#f27872', 3, 0, 5); hazard.warned = true; }
      if (!warn) hazard.warned = false;
      if (hazard.active && overlap(player, hazard) && player.invulnerable <= 0) {
        player.vx = (player.x < hazard.x ? -1 : 1) * 310; player.vy = -260;
        resetToSpawn('JET BURST — RETURNING TO SAFE ZONE');
      }
    }
    if (game.pressure > 85 && game.level.hazards.length && Math.floor(game.elapsed * 2) % 4 === 0 && game.elapsed - game.lastHazardReset > 3.5) {
      player.vx = player.x < W / 2 ? -240 : 240; player.vy = -210;
      resetToSpawn('OVER-PRESSURE BURST — VENT BELOW 85 PSI');
    }
  }
  function nearestValve() {
    const pc = center(player);
    return game.level.valves.find((valve) => Math.hypot(pc.x - (valve.x + 14), pc.y - (valve.y + 14)) < 70);
  }
  function interact() {
    const valve = nearestValve();
    if (!valve) { announce('NO CONSOLE IN REACH'); return; }
    game.activeRoute = valve.route;
    announce(`${valve.label} MANIFOLD SELECTED`);
    emit(valve.x + 14, valve.y + 12, '#62dfd2', 12, 0, -24);
    sfx('valve');
  }
  function update(dt) {
    game.dt = dt;
    if (game.status !== 'playing' || game.modal) return;
    const level = game.level;
    game.elapsed += dt; game.runElapsed += dt; level.timer += dt;
    game.pressure = clamp(game.pressure + (input.pump ? 26 : 0) * dt - (input.vent ? 32 : 0) * dt, 0, 100);
    game.pumpMode = input.pump ? 'PUMPING' : input.vent ? 'VENTING' : 'HOLD';
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    updatePlatforms(dt);
    if (player.rideId) {
      const ride = level.platforms.find((p) => p.id === player.rideId);
      if (ride) { player.x += ride.dx; player.y += ride.dy; }
    }
    updateCrates(dt);
    const axis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (axis) { player.facing = axis; player.vx = axis * 225; }
    else player.vx *= Math.pow(0.0001, dt);
    if (input.jump && !game.lastJump && player.grounded) { player.vy = -455; player.grounded = false; player.rideId = null; emit(player.x + player.w / 2, player.y + player.h, '#c6e8df', 4, 0, 15); sfx('jump'); }
    game.lastJump = input.jump;
    player.vy = Math.min(player.vy + 980 * dt, 620);
    const colliders = () => allColliders(true);
    moveBody(player, player.vx * dt, 0, colliders, true);
    moveBody(player, 0, player.vy * dt, colliders, false);
    player.x = clamp(player.x, 20, W - player.w - 20);
    const trappedByMovingPart = level.platforms.some((p) => overlap(player, p)) &&
      (level.solids.some((solid) => overlap(player, solid)) || level.gates.some((gate) => !gate.open && overlap(player, gate)));
    if (trappedByMovingPart) resetToSpawn('CRUSH WARNING — RETURNING TO SAFE ZONE');
    if (player.y > H + 30 || player.y < 70) resetToSpawn('OUT OF BOUNDS — RESETTING');
    updateSwitches(); updateGates(); updateHazards(dt);
    for (const c of level.crates) {
      for (const p of level.platforms) if (overlap(c, p) && p.type === 'buoyant') p.load += 1;
    }
    const checkpointPad = level.checkpointPad;
    if (checkpointPad && overlap(player, rect(...checkpointPad)) && !game.atCheckpoint) { game.atCheckpoint = true; checkpointSnapshot(); announce('CHECKPOINT SAVED'); emit(player.x + player.w / 2, player.y, '#62dfd2', 10); }
    if (!checkpointPad || !overlap(player, rect(...checkpointPad))) game.atCheckpoint = false;
    if (overlap(player, rect(...level.goal)) && !level.gates.some((g) => !g.open && g.blocksGoal)) winLevel();
    if (level.threshold) setStatus(game.pressure >= level.threshold[0] && game.pressure <= level.threshold[1] ? 'SAFE PSI WINDOW' : 'PRESSURE WINDOW REQUIRED');
    else setStatus(game.pumpMode === 'HOLD' ? 'SYSTEM ONLINE' : `SYSTEM ${game.pumpMode}`);
    particles.forEach((p) => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; });
    while (particles.length > 230) particles.shift();
    for (let i = particles.length - 1; i >= 0; i -= 1) if (particles[i].life <= 0) particles.splice(i, 1);
    game.screenShake = Math.max(0, game.screenShake - dt);
    if (game.toastTimer > 0 && (game.toastTimer -= dt) <= 0) ui.toast.classList.remove('show');
  }
  function winLevel() {
    if (game.status === 'won') return;
    game.status = 'won'; setStatus('CHAMBER CLEARED'); sfx('win');
    const number = game.levelIndex + 1;
    if (!progress.completed.includes(number)) progress.completed.push(number);
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, number + 1));
    const seconds = levelTime();
    if (!progress.best[number] || seconds < progress.best[number]) progress.best[number] = seconds;
    save();
    if (game.levelIndex === LEVELS.length - 1) {
      showModal('Facility stabilized', `<p>All ten chambers are clear. You balanced the master manifold and brought Facility 04 back online.</p><p><strong>Final shift time:</strong> ${formatTime(game.runElapsed)}</p>`, [{ label: 'PLAY AGAIN', action: () => { closeModal(); game.runElapsed = 0; freshLevel(0); } }, { label: 'LEVEL SELECT', secondary: true, action: showLevelSelect }], 'CAMPAIGN COMPLETE');
    } else {
      showModal(`${game.level.name} cleared`, `<p>${game.level.tips}</p><p><strong>Chamber time:</strong> ${formatTime(seconds)}${progress.best[number] === seconds ? ' · NEW BEST' : ''}</p>`, [{ label: 'NEXT CHAMBER', action: () => { closeModal(); freshLevel(game.levelIndex + 1); } }, { label: 'LEVEL SELECT', secondary: true, action: showLevelSelect }], `LEVEL ${String(number).padStart(2, '0')} COMPLETE`);
    }
  }
  function levelTime() { return game.level.timer; }
  function formatTime(seconds) { const total = Math.floor(seconds); return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }

  function rounded(x, y, w, h, r, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  }
  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 78, 0, H);
    gradient.addColorStop(0, '#102c39'); gradient.addColorStop(0.46, '#0a202d'); gradient.addColorStop(1, '#07151f');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = 'rgba(107,165,180,.055)'; ctx.lineWidth = 1;
    for (let x = 28; x < W; x += 38) { ctx.beginPath(); ctx.moveTo(x, 82); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 110; y < H; y += 38) { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(W - 20, y); ctx.stroke(); }
    ctx.restore();
    // Background bulkheads, pipes and distant machinery.
    for (let x = 28; x < W; x += 190) {
      rounded(x, 98, 36, 380, 5, 'rgba(30,62,74,.32)');
      ctx.fillStyle = 'rgba(112,164,174,.18)'; ctx.fillRect(x + 5, 105, 3, 362);
      ctx.fillStyle = 'rgba(128,168,173,.15)';
      for (let y = 118; y < 470; y += 46) { ctx.beginPath(); ctx.arc(x + 18, y, 2, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = '#091923'; ctx.fillRect(0, 82, W, 6);
    ctx.fillStyle = 'rgba(98,223,210,.16)'; ctx.fillRect(26, 84, 150, 2);
    // Ambient indicator lights.
    for (let i = 0; i < 7; i += 1) {
      const x = 282 + i * 87;
      ctx.fillStyle = i === game.activeRoute ? 'rgba(98,223,210,.8)' : 'rgba(111,153,163,.22)';
      ctx.beginPath(); ctx.arc(x, 103, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawWater() {
    const level = game.level;
    const mainPressure = level.dual && game.activeRoute === 1 ? 100 - game.pressure : game.pressure;
    const waterHeight = 90 + mainPressure * 1.95;
    const top = H - waterHeight;
    ctx.save(); ctx.beginPath(); ctx.rect(22, 126, level.dual ? 425 : 910, 382); ctx.clip();
    const water = ctx.createLinearGradient(0, top, 0, H);
    water.addColorStop(0, 'rgba(34,163,187,.13)'); water.addColorStop(1, 'rgba(19,100,137,.29)');
    ctx.fillStyle = water;
    ctx.beginPath(); ctx.moveTo(20, top + Math.sin(game.elapsed * 2.2) * 2.5);
    for (let x = 20; x <= 448; x += 12) ctx.lineTo(x, top + Math.sin(game.elapsed * 2.2 + x * 0.026) * 2.5);
    ctx.lineTo(448, H); ctx.lineTo(20, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(91,220,222,.38)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let x = 20; x <= 448; x += 8) { const y = top + Math.sin(game.elapsed * 2.2 + x * 0.026) * 2.5; x === 20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
    if (level.dual) {
      const secondaryHeight = 90 + (100 - mainPressure) * 1.95;
      const top2 = H - secondaryHeight;
      ctx.save(); ctx.beginPath(); ctx.rect(500, 126, 436, 382); ctx.clip();
      const fill = ctx.createLinearGradient(0, top2, 0, H); fill.addColorStop(0, 'rgba(243,187,106,.08)'); fill.addColorStop(1, 'rgba(24,123,150,.25)'); ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(500, top2); for (let x = 500; x <= 936; x += 12) ctx.lineTo(x, top2 + Math.sin(game.elapsed * 2.4 + x * 0.02) * 2); ctx.lineTo(936, H); ctx.lineTo(500, H); ctx.fill();
      ctx.strokeStyle = 'rgba(243,187,106,.35)'; ctx.beginPath(); ctx.moveTo(500, top2); ctx.lineTo(936, top2); ctx.stroke(); ctx.restore();
    }
    // Pressure graduations.
    ctx.strokeStyle = 'rgba(134,199,205,.24)'; ctx.fillStyle = 'rgba(157,201,207,.5)'; ctx.font = '8px "DM Mono", monospace';
    for (let i = 0; i <= 5; i += 1) { const y = 176 + i * 54; ctx.beginPath(); ctx.moveTo(28, y); ctx.lineTo(42, y); ctx.stroke(); ctx.fillText(`${100 - i * 20}`, 46, y + 3); }
    if (level.dual) { ctx.fillStyle = 'rgba(98,223,210,.6)'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText(`TANK A ${Math.round(game.pressure)} PSI`, 42, 148); ctx.fillStyle = 'rgba(243,187,106,.75)'; ctx.fillText(`TANK B ${Math.round(100 - game.pressure)} PSI`, 512, 148); }
  }
  function drawSolids() {
    for (const solid of game.level.solids) {
      ctx.fillStyle = '#182f39'; ctx.fillRect(solid.x, solid.y, solid.w, solid.h);
      ctx.fillStyle = '#3a626c'; ctx.fillRect(solid.x, solid.y, solid.w, 3);
      ctx.fillStyle = 'rgba(2,10,14,.36)'; ctx.fillRect(solid.x, solid.y + solid.h - 4, solid.w, 4);
      for (let x = solid.x + 10; x < solid.x + solid.w - 6; x += 32) {
        ctx.fillStyle = '#71939a'; ctx.beginPath(); ctx.arc(x, solid.y + solid.h / 2, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  function drawPlatforms() {
    for (const p of game.level.platforms) {
      if (p.type === 'buoyant') {
        rounded(p.x - 3, p.y + 13, p.w + 6, 8, 3, '#173743');
        rounded(p.x, p.y, p.w, p.h, 4, p.active ? '#177586' : '#1c4b58');
        ctx.fillStyle = p.active ? '#62dfd2' : '#68aeb3'; ctx.fillRect(p.x + 5, p.y + 2, p.w - 10, 2);
        for (let x = p.x + 9; x < p.x + p.w - 4; x += 19) {
          ctx.fillStyle = '#9dd2ce'; ctx.beginPath(); ctx.arc(x, p.y + p.h / 2 + 1, 1.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(98,223,210,.22)'; ctx.fillRect(p.x + 12, p.y + p.h + 4, p.w - 24, 2);
      } else {
        const trackX = Math.min(p.baseX, p.x) - 16; const trackY = Math.min(p.baseY, p.y) - 12;
        ctx.strokeStyle = 'rgba(243,187,106,.24)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.baseX + p.w / 2, p.baseY + 9); ctx.lineTo(p.x + p.w / 2, p.y + 9); ctx.stroke();
        ctx.fillStyle = '#593f2a'; ctx.fillRect(trackX, trackY, 5, Math.max(16, Math.abs(p.baseY - p.y) + 22));
        rounded(p.x, p.y, p.w, p.h, 3, p.active ? '#b3763b' : '#705337');
        ctx.fillStyle = '#f3bb6a'; ctx.fillRect(p.x + 5, p.y + 2, p.w - 10, 2);
        for (let i = 0; i < 3; i += 1) { ctx.fillStyle = '#d6a461'; ctx.beginPath(); ctx.arc(p.x + 12 + i * ((p.w - 24) / 2), p.y + 8, 1.6, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }
  function drawCrates() {
    for (const c of game.level.crates) {
      rounded(c.x, c.y, c.w, c.h, 3, '#8a6341');
      ctx.strokeStyle = '#d3a16a'; ctx.lineWidth = 2; ctx.strokeRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
      ctx.beginPath(); ctx.moveTo(c.x + 5, c.y + 5); ctx.lineTo(c.x + c.w - 5, c.y + c.h - 5); ctx.moveTo(c.x + c.w - 5, c.y + 5); ctx.lineTo(c.x + 5, c.y + c.h - 5); ctx.stroke();
      ctx.fillStyle = '#efc183'; ctx.fillRect(c.x + 12, c.y + 12, 4, 4);
    }
  }
  function drawSwitches() {
    for (const sw of game.level.switches) {
      const gate = game.level.gates.find((g) => g.id === sw.gateId);
      if (gate) {
        ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = sw.active ? 'rgba(98,223,210,.7)' : 'rgba(98,223,210,.2)'; ctx.beginPath(); ctx.moveTo(sw.x + sw.w / 2, sw.y); ctx.lineTo(gate.x + gate.w / 2, gate.y + gate.h); ctx.stroke(); ctx.restore();
      }
      rounded(sw.x, sw.y, sw.w, sw.h, 3, sw.active ? '#197e79' : '#493e31');
      ctx.fillStyle = sw.active ? '#8af6d9' : '#f3bb6a'; ctx.fillRect(sw.x + 5, sw.y + 3, sw.w - 10, 3);
      ctx.fillStyle = 'rgba(4,17,23,.7)'; ctx.font = '7px "DM Mono", monospace'; ctx.fillText('SW', sw.x + 9, sw.y + 16);
    }
  }
  function drawGates() {
    for (const gate of game.level.gates) {
      if (gate.open) {
        ctx.strokeStyle = 'rgba(98,223,210,.32)'; ctx.setLineDash([4, 4]); ctx.strokeRect(gate.x, gate.y, gate.w, gate.h); ctx.setLineDash([]);
        ctx.fillStyle = '#62dfd2'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('OPEN', gate.x - 6, gate.y - 5);
      } else {
        ctx.fillStyle = gate.min !== undefined ? '#87682f' : '#3a545d'; ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
        ctx.fillStyle = gate.min !== undefined ? '#f3bb6a' : '#89a3aa'; ctx.fillRect(gate.x, gate.y, gate.w, 4);
        for (let y = gate.y + 11; y < gate.y + gate.h; y += 13) { ctx.fillStyle = 'rgba(9,24,31,.6)'; ctx.fillRect(gate.x + 3, y, gate.w - 6, 2); }
      }
    }
  }
  function drawValves() {
    for (const valve of game.level.valves) {
      const nearby = nearestValve() === valve;
      ctx.save(); ctx.translate(valve.x + 14, valve.y + 12);
      ctx.strokeStyle = nearby ? '#62dfd2' : '#91a5a9'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(game.activeRoute === valve.route ? game.elapsed * 0.25 : 0);
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke(); ctx.restore();
      ctx.fillStyle = nearby ? '#b7eee8' : '#77939a'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText(nearby ? '[F] ROUTE' : valve.label, valve.x - 9, valve.y + 31);
    }
  }
  function drawHazards() {
    for (const h of game.level.hazards) {
      const warning = h.phase > h.period * 0.34 && h.phase < h.period * 0.46;
      ctx.fillStyle = h.active ? '#c54844' : warning ? '#a97943' : '#38494c'; ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.fillStyle = h.active ? '#ff8b76' : warning ? '#ffd086' : '#849294';
      for (let y = h.y + 8; y < h.y + h.h; y += 12) { ctx.beginPath(); ctx.arc(h.x + h.w / 2, y, 2.4, 0, Math.PI * 2); ctx.fill(); }
      if (h.active) {
        const beam = ctx.createLinearGradient(h.x, h.y + h.h, h.x, h.y + h.h + 45); beam.addColorStop(0, 'rgba(249,104,86,.75)'); beam.addColorStop(1, 'rgba(249,104,86,0)');
        ctx.fillStyle = beam; ctx.fillRect(h.x - 9, h.y + h.h, h.w + 18, 45);
      }
      if (warning) { ctx.fillStyle = '#ffd086'; ctx.beginPath(); ctx.arc(h.x + h.w / 2, h.y - 7, 3 + Math.sin(game.elapsed * 18) * 1.2, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  function drawCheckpoint() {
    if (!game.level.checkpointPad) return;
    const [x, y, w, h] = game.level.checkpointPad;
    rounded(x, y, w, h, 5, '#153d48'); ctx.fillStyle = '#62dfd2'; ctx.fillRect(x + 5, y + 4, w - 10, 2);
    ctx.fillStyle = '#9be6da'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('CHECKPOINT', x - 9, y - 6);
  }
  function drawGoal() {
    const [x, y, w, h] = game.level.goal;
    ctx.save();
    ctx.shadowColor = '#62dfd2'; ctx.shadowBlur = 12 + Math.sin(game.elapsed * 3) * 5;
    rounded(x, y, w, h, 5, '#163e47'); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#62dfd2'; ctx.lineWidth = 2; ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    ctx.fillStyle = '#82f3dc'; ctx.beginPath(); ctx.moveTo(x + w * .68, y + h / 2); ctx.lineTo(x + w * .42, y + h * .31); ctx.lineTo(x + w * .42, y + h * .69); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9ad9d4'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('EXIT', x + 7, y + h + 13);
    ctx.restore();
  }
  function drawPlayer() {
    ctx.save();
    if (player.invulnerable > 0 && Math.floor(game.elapsed * 18) % 2 === 0) ctx.globalAlpha = 0.45;
    const x = Math.round(player.x); const y = Math.round(player.y);
    // Operator suit and helmet.
    rounded(x + 4, y + 12, 16, 23, 5, '#d58c50');
    rounded(x + 2, y + 1, 19, 17, 7, '#c7e6df');
    ctx.fillStyle = '#294e59'; ctx.fillRect(x + (player.facing > 0 ? 13 : 4), y + 7, 6, 4);
    ctx.fillStyle = '#25434a'; ctx.fillRect(x + 6, y + 19, 11, 12);
    ctx.fillStyle = '#f2c487'; ctx.fillRect(x + 4, y + 33, 6, 6); ctx.fillRect(x + 14, y + 33, 6, 6);
    ctx.fillStyle = '#62dfd2'; ctx.fillRect(x + (player.facing > 0 ? 19 : 1), y + 21, 4, 8);
    ctx.fillStyle = '#eff8e9'; ctx.fillRect(x + 8, y + 15, 7, 2);
    ctx.restore();
  }
  function drawParticles() {
    for (const p of particles) { ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function drawHud() {
    ctx.fillStyle = '#081923'; ctx.fillRect(0, 0, W, 82);
    ctx.fillStyle = '#16313d'; ctx.fillRect(0, 81, W, 2);
    ctx.fillStyle = '#62dfd2'; ctx.font = '10px "DM Mono", monospace'; ctx.fillText(`CHAMBER ${String(game.levelIndex + 1).padStart(2, '0')}`, 26, 24);
    ctx.fillStyle = '#d6e8e8'; ctx.font = '600 15px "Space Grotesk", sans-serif'; ctx.fillText(game.level.name, 26, 48);
    ctx.fillStyle = '#75909a'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText(game.level.subtitle, 26, 63);
    ctx.fillStyle = '#7896a0'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('SYSTEM PRESSURE', 235, 21);
    ctx.fillStyle = '#e9f4f2'; ctx.font = '500 20px "DM Mono", monospace'; ctx.fillText(`${Math.round(game.pressure)}`, 235, 48);
    ctx.fillStyle = '#73909a'; ctx.font = '9px "DM Mono", monospace'; ctx.fillText('PSI', 269, 47);
    const barX = 315; const barY = 32; const barW = 340; const barH = 10;
    rounded(barX, barY, barW, barH, 4, '#1b3944');
    const fillWidth = barW * game.pressure / 100;
    const color = game.pressure > 85 ? '#ed756c' : game.pressure > 65 ? '#efb96a' : '#62dfd2';
    if (fillWidth > 0) { rounded(barX, barY, fillWidth, barH, 4, color); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(barX + 4, barY + 2, Math.max(0, fillWidth - 8), 1); }
    for (let i = 0; i <= 10; i += 1) { const x = barX + i * barW / 10; ctx.fillStyle = '#0c202a'; ctx.fillRect(x - 1, barY - 2, 2, 3); }
    if (game.level.threshold) {
      const [min, max] = game.level.threshold; ctx.fillStyle = 'rgba(243,187,106,.85)'; ctx.fillRect(barX + barW * min / 100, barY - 4, barW * (max - min) / 100, 2);
      ctx.fillStyle = '#f3bb6a'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText(`TARGET ${min}–${max}`, barX + barW + 12, barY + 8);
    } else {
      ctx.fillStyle = '#6e8992'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('0', barX, barY + 22); ctx.fillText('100 PSI', barX + barW - 33, barY + 22);
    }
    const modeColor = game.pumpMode === 'PUMPING' ? '#62dfd2' : game.pumpMode === 'VENTING' ? '#f3bb6a' : '#8aa1a8';
    ctx.fillStyle = '#718890'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('PUMP / VALVE', 692, 21);
    ctx.fillStyle = modeColor; ctx.font = '10px "DM Mono", monospace'; ctx.fillText(game.pumpMode, 692, 40);
    ctx.fillStyle = game.activeRoute === 0 ? '#62dfd2' : '#f3bb6a'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText(`MANIFOLD ${game.activeRoute === 0 ? 'WEST' : 'EAST'}`, 692, 57);
    rounded(840, 15, 92, 48, 7, '#102833');
    ctx.fillStyle = '#78939b'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('SHIFT TIMER', 850, 32);
    ctx.fillStyle = '#d9eeee'; ctx.font = '13px "DM Mono", monospace'; ctx.fillText(formatTime(game.runElapsed), 850, 51);
    if (game.debug) {
      ctx.fillStyle = 'rgba(3,13,19,.9)'; ctx.fillRect(0, 70, W, 15);
      ctx.fillStyle = '#f3bb6a'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText(`DEBUG  ${game.fps.toFixed(0)} FPS  dt ${game.dt.toFixed(3)}  PLAYER ${player.x.toFixed(0)},${player.y.toFixed(0)}  PSI ${Math.round(game.pressure)}  [CLICK BAR TO SET PSI]`, 26, 81);
      ctx.fillStyle = '#274550'; ctx.fillRect(683, 76, 220, 4); ctx.fillStyle = '#f3bb6a'; ctx.fillRect(683 + 220 * game.pressure / 100 - 3, 73, 6, 10);
    }
  }
  function drawDebug() {
    if (!game.debug && !settings.hitboxes) return;
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,83,83,.75)'; ctx.setLineDash([4, 3]);
    [player, ...game.level.solids, ...game.level.platforms, ...game.level.crates, ...game.level.gates.filter((g) => !g.open)].forEach((r) => ctx.strokeRect(r.x, r.y, r.w, r.h));
    ctx.setLineDash([]); ctx.restore();
  }
  function render() {
    ctx.save();
    if (game.screenShake > 0) ctx.translate((Math.random() - 0.5) * 7 * game.screenShake / 0.35, (Math.random() - 0.5) * 5 * game.screenShake / 0.35);
    drawBackground(); drawWater(); drawSolids(); drawPlatforms(); drawCheckpoint(); drawSwitches(); drawGates(); drawHazards(); drawCrates(); drawValves(); drawGoal(); drawPlayer(); drawParticles(); drawHud(); drawDebug();
    if (game.status === 'won') {
      ctx.fillStyle = 'rgba(4,15,21,.58)'; ctx.fillRect(0, 82, W, H - 82);
      ctx.fillStyle = '#9af4df'; ctx.textAlign = 'center'; ctx.font = '600 34px "Space Grotesk", sans-serif'; ctx.fillText('CHAMBER CLEARED', W / 2, 248);
      ctx.fillStyle = '#bad2d2'; ctx.font = '11px "DM Mono", monospace'; ctx.fillText('SHIFT COMPLETE  /  CONTINUE FROM THE OPERATOR CONSOLE', W / 2, 274); ctx.textAlign = 'left';
    }
    ctx.restore();
  }
  function frame(timestamp) {
    if (!game.lastFrame) game.lastFrame = timestamp;
    const frameDt = clamp((timestamp - game.lastFrame) / 1000, 0, MAX_FRAME_DT);
    game.lastFrame = timestamp;
    game.accumulator += frameDt;
    while (game.accumulator >= FIXED_DT) { update(FIXED_DT); game.accumulator -= FIXED_DT; }
    game.fpsFrames += 1; game.fpsClock += frameDt;
    if (game.fpsClock >= 0.5) { game.fps = game.fpsFrames / game.fpsClock; game.fpsClock = 0; game.fpsFrames = 0; }
    ui.time.textContent = formatTime(game.runElapsed);
    render();
    requestAnimationFrame(frame);
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', ' ', 'arrowdown'].includes(key)) event.preventDefault();
    if (game.keysDown.has(key)) return;
    game.keysDown.add(key);
    if (key === 'm') toggleSound();
    else if (key === 'f1') { event.preventDefault(); game.debug = !game.debug; announce(`DEBUG ${game.debug ? 'ON' : 'OFF'}`); }
    else if (key === 'escape' || key === 'p') { if (game.modal) closeModal(); else showPause(); }
    else if (key === 'r') levelReset();
    else if (key === 'z') restoreCheckpoint();
    else if (key === 'l') showLevelSelect();
    else if (key === 'f' || key === 'enter') interact();
    if (game.modal) return;
    if (key === 'a' || key === 'arrowleft') input.left = true;
    if (key === 'd' || key === 'arrowright') input.right = true;
    if (key === ' ' || key === 'w' || key === 'arrowup') input.jump = true;
    if (key === 'e') input.pump = true;
    if (key === 'q') input.vent = true;
  }
  function onKeyUp(event) {
    const key = event.key.toLowerCase(); game.keysDown.delete(key);
    if (key === 'a' || key === 'arrowleft') input.left = false;
    if (key === 'd' || key === 'arrowright') input.right = false;
    if (key === ' ' || key === 'w' || key === 'arrowup') input.jump = false;
    if (key === 'e') input.pump = false;
    if (key === 'q') input.vent = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { Object.keys(input).forEach((key) => { input[key] = false; }); game.keysDown.clear(); });
  ui.soundLabel.textContent = settings.sound ? 'ON' : 'OFF';
  ui.sound.addEventListener('click', toggleSound);
  ui.help.addEventListener('click', showHelp);
  ui.close.addEventListener('click', closeModal);
  ui.backdrop.addEventListener('click', (event) => { if (event.target === ui.backdrop) closeModal(); });

  document.querySelectorAll('.touch-btn').forEach((button) => {
    const down = (event) => {
      event.preventDefault(); button.classList.add('active');
      const action = button.dataset.action; const hold = button.dataset.hold;
      if (hold) input[hold] = true;
      if (action === 'jump') input.jump = true;
      if (action === 'interact') interact();
      if (action === 'reset') levelReset();
      if (button.setPointerCapture && event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
    };
    const up = (event) => {
      event.preventDefault(); button.classList.remove('active');
      const hold = button.dataset.hold; const action = button.dataset.action;
      if (hold) input[hold] = false;
      if (action === 'jump') input.jump = false;
    };
    button.addEventListener('pointerdown', down); button.addEventListener('pointerup', up); button.addEventListener('pointercancel', up); button.addEventListener('lostpointercapture', up);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!game.debug) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * W / bounds.width;
    const y = (event.clientY - bounds.top) * H / bounds.height;
    if (y >= 69 && y <= 84) { game.pressure = Math.round(clamp((x - 683) / 220, 0, 1) * 100); announce(`DEBUG PSI SET: ${game.pressure}`); }
  });

  // Small HUD level-select affordance: click chamber title; keyboard shortcut L.
  canvas.addEventListener('dblclick', (event) => {
    const bounds = canvas.getBoundingClientRect(); const y = (event.clientY - bounds.top) * H / bounds.height;
    if (y < 70) showLevelSelect();
  });
  updateLabels();
  freshLevel(0);
  requestAnimationFrame(frame);
})();
