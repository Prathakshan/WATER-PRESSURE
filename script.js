
'use strict';

(() => {
	const canvas = document.querySelector('#game');
	const context = canvas.getContext('2d');
	const status = document.querySelector('#status');
	const FIXED_DT = 1 / 60;
	const MAX_FRAME_DT = 0.05;
	const gameState = {
		running: true,
		elapsed: 0,
		dt: FIXED_DT,
		accumulator: 0,
		lastFrame: 0,
		keys: new Set(),
		jumpQueued: false,
		pressure: 30,
		pumpMode: 'HOLD',
		won: false,
		goal: { x: 875, y: 145, w: 48, h: 48 },
		solids: [
			{ x: 0, y: 510, w: 960, h: 30 },
			{ x: 190, y: 410, w: 170, h: 16 },
			{ x: 560, y: 340, w: 160, h: 16 },
			{ x: 790, y: 250, w: 170, h: 16 }
		],
		platforms: [
			{ type: 'buoyant', x: 390, y: 440, w: 130, h: 16, baseY: 440, travel: 160, speed: 90, dx: 0, dy: 0 },
			{ type: 'piston', x: 570, y: 310, w: 100, h: 16, baseX: 570, baseY: 310, travelX: 100, threshold: 55, speed: 150, dx: 0, dy: 0 }
		],
		player: { x: 60, y: 450, w: 24, h: 40, vx: 0, vy: 0, grounded: false, rideId: null }
	};
	gameState.levelIndex = 0;
	gameState.activeRoute = 0;
	gameState.crates = [];
	gameState.switches = [];
	gameState.gates = [];
	gameState.hazards = [];
	gameState.particles = [];
	gameState.muted = false;
	gameState.paused = false;
	gameState.debug = false;
	gameState.audioContext = null;
	gameState.levels = [
		{ name: 'Intake', spawn: [60, 450], startPressure: 30, solids: [[0, 510, 960, 30], [190, 410, 170, 16], [560, 340, 160, 16], [790, 250, 170, 16]], platforms: [{ type: 'buoyant', x: 390, y: 440, w: 130, h: 16, baseY: 440, travel: 160, speed: 90 }, { type: 'piston', x: 570, y: 310, w: 100, h: 16, baseX: 570, baseY: 310, travelX: 100, threshold: 55, speed: 150 }] },
		{ name: 'Counterweight', spawn: [64, 450], startPressure: 38, solids: [[0, 510, 960, 30], [195, 390, 125, 18], [655, 335, 130, 18], [810, 250, 150, 18]], platforms: [{ type: 'buoyant', x: 380, y: 445, w: 145, h: 16, baseY: 445, travel: 190, speed: 90 }] },
		{ name: 'Piston One', spawn: [60, 450], startPressure: 24, dual: true, solids: [[0, 510, 960, 30], [180, 402, 125, 18], [650, 337, 150, 18], [812, 250, 148, 18]], platforms: [{ type: 'piston', x: 340, y: 430, w: 105, h: 16, baseX: 340, baseY: 430, travelX: 180, threshold: 48, speed: 170, reservoir: 0 }] },
		{ name: 'Switchyard', spawn: [65, 450], startPressure: 34, solids: [[0, 510, 960, 30], [178, 412, 145, 18], [650, 332, 142, 18]], platforms: [{ type: 'buoyant', x: 355, y: 442, w: 125, h: 16, baseY: 442, travel: 155, speed: 95 }], switchPuzzle: true },
		{ name: 'Twin Reservoir', spawn: [65, 450], startPressure: 42, dual: true, solids: [[0, 510, 960, 30], [170, 415, 130, 18], [455, 364, 125, 18], [700, 300, 112, 18]], platforms: [{ type: 'buoyant', x: 330, y: 435, w: 116, h: 16, baseY: 435, travel: 160, speed: 100 }] },
		{ name: 'Switchback', spawn: [60, 450], startPressure: 46, solids: [[0, 510, 960, 30], [180, 400, 140, 18], [440, 340, 140, 18], [720, 270, 180, 18]], platforms: [{ type: 'piston', x: 360, y: 390, w: 100, h: 16, baseX: 360, baseY: 390, travelX: 110, threshold: 50, speed: 145 }] },
		{ name: 'Jet Gallery', spawn: [60, 450], startPressure: 48, hazards: [{ x: 430, y: 320, w: 20, h: 60, period: 3.2, phase: 0 }], solids: [[0, 510, 960, 30], [170, 410, 128, 18], [685, 308, 120, 18]], platforms: [{ type: 'buoyant', x: 312, y: 443, w: 108, h: 16, baseY: 443, travel: 135, speed: 95 }] },
		{ name: 'Safe Window', spawn: [60, 450], startPressure: 26, threshold: [54, 64], solids: [[0, 510, 960, 30], [180, 414, 135, 18], [802, 239, 158, 18]], platforms: [{ type: 'piston', x: 598, y: 358, w: 106, h: 16, baseX: 598, baseY: 358, travelX: 125, threshold: 56, speed: 170 }] },
		{ name: 'Manifold', spawn: [60, 450], startPressure: 38, dual: true, hazards: [{ x: 420, y: 300, w: 18, h: 50, period: 3.7, phase: 1 }], solids: [[0, 510, 960, 30], [156, 420, 132, 18], [677, 301, 120, 18]], platforms: [{ type: 'buoyant', x: 290, y: 440, w: 108, h: 16, baseY: 440, travel: 155, speed: 95 }] },
		{ name: 'Master Manifold', spawn: [55, 450], startPressure: 32, dual: true, threshold: [58, 70], hazards: [{ x: 360, y: 320, w: 18, h: 50, period: 3.4, phase: 0.6 }], solids: [[0, 510, 960, 30], [148, 423, 124, 18], [388, 371, 118, 18], [650, 306, 116, 18], [817, 218, 143, 18]], platforms: [{ type: 'buoyant', x: 270, y: 439, w: 112, h: 16, baseY: 439, travel: 165, speed: 105 }, { type: 'piston', x: 500, y: 379, w: 102, h: 16, baseX: 500, baseY: 379, travelX: 130, threshold: 60, speed: 165 }] }
	];
	function loadLevel(index) {
		const level = gameState.levels[index];
		gameState.levelIndex = index;
		gameState.solids = level.solids.map(([x, y, w, h]) => ({ x, y, w, h }));
		gameState.platforms = level.platforms.map((platform) => ({ ...platform, dx: 0, dy: 0 }));
		gameState.crates = index === 1 ? [{ x: 245, y: 360, w: 28, h: 28, vy: 0 }] : [];
		gameState.switches = index === 1 ? [{ x: 690, y: 315, w: 38, h: 18, active: false }] : [];
		gameState.gates = index === 1 ? [{ x: 780, y: 250, w: 16, h: 65, open: false }] : index === 2 ? [{ x: 760, y: 180, w: 18, h: 70, min: 40, max: 65, open: false }] : [];
		gameState.hazards = (level.hazards || (index === 2 ? [{ x: 610, y: 285, w: 20, h: 55, period: 3, phase: 0 }] : [])).map((hazard) => ({ ...hazard }));
		gameState.goal = { x: 875, y: 145, w: 48, h: 48 };
		gameState.player.x = level.spawn[0];
		gameState.player.y = level.spawn[1];
		gameState.pressure = level.startPressure;
		gameState.activeRoute = 0;
		gameState.won = false;
		gameState.checkpoint = { x: level.spawn[0], y: level.spawn[1], pressure: level.startPressure };
	}
	loadLevel(0);

	window.addEventListener('keydown', (event) => {
		const key = event.key.toLowerCase();
		if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(key)) event.preventDefault();
		if (key === 'r') {
			loadLevel(gameState.levelIndex);
			gameState.player.vx = 0;
			gameState.player.vy = 0;
			gameState.pressure = 30;
			gameState.won = false;
		}
		if (key === 'm') gameState.muted = !gameState.muted;
		if (key === 'z' && gameState.checkpoint) {
			gameState.player.x = gameState.checkpoint.x; gameState.player.y = gameState.checkpoint.y;
			gameState.player.vx = 0; gameState.player.vy = 0; gameState.pressure = gameState.checkpoint.pressure;
		}
		if (key === 'p' || key === 'escape') gameState.paused = !gameState.paused;
		if (key === 'f1') gameState.debug = !gameState.debug;
		if (key === 'l') loadLevel((gameState.levelIndex + 1) % gameState.levels.length);
		if ((key === 'f' || key === 'enter') && gameState.levels[gameState.levelIndex].dual && Math.hypot(gameState.player.x - 480, gameState.player.y - 300) < 110) {
			gameState.activeRoute = 1 - gameState.activeRoute;
			gameState.pressure = gameState.activeRoute === 0 ? gameState.pressure : 100 - gameState.pressure;
		}
		if (!gameState.keys.has(key) && [' ', 'w', 'arrowup'].includes(key)) gameState.jumpQueued = true;
		gameState.keys.add(key);
	});
	window.addEventListener('keyup', (event) => gameState.keys.delete(event.key.toLowerCase()));
	window.addEventListener('blur', () => gameState.keys.clear());
	document.querySelectorAll('[data-key]').forEach((button) => {
		const key = button.dataset.key;
		button.addEventListener('pointerdown', (event) => {
			event.preventDefault();
			gameState.keys.add(key);
			if (key === ' ') gameState.jumpQueued = true;
			if (key === 'r') loadLevel(gameState.levelIndex);
		});
		for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => gameState.keys.delete(key));
	});

	function update(dt) {
		if (gameState.paused) return;
		gameState.dt = dt;
		gameState.elapsed += dt;
		const pumping = gameState.keys.has('e');
		const venting = gameState.keys.has('q');
		gameState.pumpMode = pumping ? 'PUMPING' : venting ? 'VENTING' : 'HOLD';
		if (gameState.pumpMode !== 'HOLD' && !gameState.muted && Math.floor(gameState.elapsed * 2) !== Math.floor((gameState.elapsed - dt) * 2)) {
			try {
				gameState.audioContext ||= new AudioContext();
				const oscillator = gameState.audioContext.createOscillator();
				const gain = gameState.audioContext.createGain();
				oscillator.frequency.value = pumping ? 110 : 180;
				gain.gain.value = 0.025;
				oscillator.connect(gain); gain.connect(gameState.audioContext.destination);
				oscillator.start(); oscillator.stop(gameState.audioContext.currentTime + 0.07);
			} catch { /* Audio remains optional. */ }
		}
		gameState.pressure = Math.max(0, Math.min(100, gameState.pressure + (pumping ? 24 : 0) * dt - (venting ? 30 : 0) * dt));
		for (const platform of gameState.platforms) {
			const previousX = platform.x;
			const previousY = platform.y;
			if (platform.type === 'buoyant') {
				const targetY = platform.baseY - gameState.pressure / 100 * platform.travel;
				platform.y += Math.max(-platform.speed * dt, Math.min(platform.speed * dt, targetY - platform.y));
			} else {
				const targetX = platform.baseX + (gameState.pressure >= platform.threshold ? platform.travelX : 0);
				platform.x += Math.max(-platform.speed * dt, Math.min(platform.speed * dt, targetX - platform.x));
			}
			platform.dx = platform.x - previousX;
			platform.dy = platform.y - previousY;
		}
		const player = gameState.player;
		if (player.rideId !== null) {
			const ride = gameState.platforms[player.rideId];
			if (ride) { player.x += ride.dx; player.y += ride.dy; }
		}
		const horizontal = Number(gameState.keys.has('d') || gameState.keys.has('arrowright')) - Number(gameState.keys.has('a') || gameState.keys.has('arrowleft'));
		player.vx = horizontal * 220;
		if (gameState.jumpQueued && player.grounded) {
			player.vy = -420;
			player.grounded = false;
		}
		gameState.jumpQueued = false;
		player.vy = Math.min(player.vy + 980 * dt, 620);

		for (const crate of gameState.crates) {
			crate.vy = Math.min(crate.vy + 900 * dt, 580);
			crate.y += crate.vy * dt;
			for (const solid of gameState.solids) {
				if (crate.x < solid.x + solid.w && crate.x + crate.w > solid.x && crate.y < solid.y + solid.h && crate.y + crate.h > solid.y) {
					crate.y = solid.y - crate.h;
					crate.vy = 0;
				}
				for (const button of gameState.switches) {
					button.active = gameState.crates.some((crate) => crate.x < button.x + button.w && crate.x + crate.w > button.x && crate.y < button.y + button.h && crate.y + crate.h > button.y);
					for (const gate of gameState.gates) {
						const pressureOpen = gate.min !== undefined && gameState.pressure >= gate.min && gameState.pressure <= gate.max;
						gate.open = button.active || pressureOpen;
					}
					for (const hazard of gameState.hazards) {
						hazard.phase = (hazard.phase + dt) % hazard.period;
						if (hazard.phase > hazard.period * 0.6 && player.x < hazard.x + hazard.w && player.x + player.w > hazard.x && player.y < hazard.y + hazard.h && player.y + player.h > hazard.y) {
							player.x = 60; player.y = 450; player.vx = 0; player.vy = -260;
						}
						if (gameState.pumpMode === 'PUMPING' && Math.floor(gameState.elapsed * 5) !== Math.floor((gameState.elapsed - dt) * 5)) {
							gameState.particles.push({ x: 470 + Math.random() * 35, y: 430, life: 0.8, size: 2 + Math.random() * 2 });
						}
						gameState.particles.forEach((particle) => { particle.life -= dt; particle.y -= 38 * dt; });
						gameState.particles = gameState.particles.filter((particle) => particle.life > 0).slice(-80);
					}
					if (gameState.pressure > 85 && gameState.elapsed % 2 < dt) { player.x = 60; player.y = 450; player.vx = 0; player.vy = -180; }
				}
			}
			if (Math.abs(crate.y + crate.h - 456) < 3) gameState.platforms[0].y += 8;
		}

		player.x += player.vx * dt;
		for (const crate of gameState.crates) {
			if (player.x < crate.x + crate.w && player.x + player.w > crate.x && player.y < crate.y + crate.h && player.y + player.h > crate.y) crate.x += player.vx * dt;
		}
		for (const solid of [...gameState.solids, ...gameState.platforms, ...gameState.gates.filter((gate) => !gate.open)]) {
			if (player.x < solid.x + solid.w && player.x + player.w > solid.x && player.y < solid.y + solid.h && player.y + player.h > solid.y) {
				player.x = horizontal > 0 ? solid.x - player.w : solid.x + solid.w;
				player.vx = 0;
			}
		}
		player.y += player.vy * dt;
		player.grounded = false;
		player.rideId = null;
		for (const solid of [...gameState.solids, ...gameState.platforms, ...gameState.gates.filter((gate) => !gate.open)]) {
			if (player.x < solid.x + solid.w && player.x + player.w > solid.x && player.y < solid.y + solid.h && player.y + player.h > solid.y) {
				if (player.vy > 0) {
					player.y = solid.y - player.h;
					player.grounded = true;
					const platformIndex = gameState.platforms.indexOf(solid);
					if (platformIndex !== -1) player.rideId = platformIndex;
				} else {
					player.y = solid.y + solid.h;
				}
				player.vy = 0;
			}
		}
		player.x = Math.max(0, Math.min(canvas.width - player.w, player.x));
		const crushed = gameState.platforms.some((platform) => player.x < platform.x + platform.w && player.x + player.w > platform.x && player.y < platform.y + platform.h && player.y + player.h > platform.y);
		if (crushed || player.y > canvas.height + 40) {
			const spawn = gameState.levels[gameState.levelIndex].spawn;
			player.x = spawn[0]; player.y = spawn[1]; player.vx = 0; player.vy = 0; player.rideId = null;
		}
		const goal = gameState.goal;
		if (player.x < goal.x + goal.w && player.x + player.w > goal.x && player.y < goal.y + goal.h && player.y + player.h > goal.y && !gameState.won) {
			gameState.won = true;
			try {
				const save = JSON.parse(localStorage.getItem('water-pressure-save') || '{}');
				save.unlocked = Math.max(save.unlocked || 1, Math.min(gameState.levels.length, gameState.levelIndex + 2));
				localStorage.setItem('water-pressure-save', JSON.stringify(save));
			} catch { /* Progress saving is optional. */ }
		}
	}

	function render() {
		context.fillStyle = '#0a202b';
		context.fillRect(0, 0, canvas.width, canvas.height);
		const waterTop = canvas.height - 70 - gameState.pressure * 2.8;
		context.beginPath();
		context.moveTo(0, waterTop);
		for (let x = 0; x <= canvas.width; x += 16) {
			context.lineTo(x, waterTop + Math.sin(gameState.elapsed * 2 + x * 0.025) * 3);
		}
		context.lineTo(canvas.width, canvas.height);
		context.lineTo(0, canvas.height);
		context.closePath();
		context.fillStyle = 'rgba(24, 132, 160, 0.24)';
		context.fill();
		context.strokeStyle = 'rgba(98, 223, 210, 0.55)';
		context.stroke();
		context.fillStyle = '#071923';
		context.fillRect(0, 0, canvas.width, 72);
		context.fillStyle = '#62dfd2';
		context.font = '12px monospace';
		context.fillText('G0405 / WATER PRESSURE', 24, 25);
		context.fillStyle = '#e6f4f4';
		context.font = '16px monospace';
		context.fillText(`${Math.round(gameState.pressure)} PSI`, 24, 53);
		context.fillStyle = '#183843';
		context.fillRect(125, 39, 220, 10);
		context.fillStyle = gameState.pressure > 80 ? '#f07870' : '#62dfd2';
		context.fillRect(125, 39, 220 * gameState.pressure / 100, 10);
		context.fillStyle = '#a8bdc4';
		context.font = '11px monospace';
		context.fillText(gameState.pumpMode, 390, 46);
		if (gameState.levels[gameState.levelIndex].dual) {
			context.fillText(`TANK B ${Math.round(100 - gameState.pressure)} PSI`, 520, 46);
		}
		context.fillText('LEVEL 01', 720, 30);
		context.fillText('[R] RESET', 820, 30);
		if (gameState.levels[gameState.levelIndex].dual) context.fillText('[F] VALVE', 720, 52);
		context.fillStyle = '#203b46';
		for (const solid of gameState.solids) context.fillRect(solid.x, solid.y, solid.w, solid.h);
		for (const platform of gameState.platforms) {
			context.fillStyle = platform.type === 'piston' ? '#b3763b' : '#1c6b75';
			context.fillRect(platform.x, platform.y, platform.w, platform.h);
			context.fillStyle = platform.type === 'piston' ? '#f3bb6a' : '#62dfd2';
			context.fillRect(platform.x + 5, platform.y + 2, platform.w - 10, 2);
			for (let rivet = platform.x + 10; rivet < platform.x + platform.w - 5; rivet += 20) {
				context.beginPath(); context.arc(rivet, platform.y + 9, 1.5, 0, Math.PI * 2); context.fill();
			}
		}
		context.fillStyle = '#9b704b';
		for (const crate of gameState.crates) context.fillRect(crate.x, crate.y, crate.w, crate.h);
		for (const button of gameState.switches) {
			context.fillStyle = button.active ? '#62dfd2' : '#f3bb6a';
			context.fillRect(button.x, button.y, button.w, button.h);
		}
		for (const gate of gameState.gates) {
			if (!gate.open) { context.fillStyle = '#647b82'; context.fillRect(gate.x, gate.y, gate.w, gate.h); }
		}
		for (const hazard of gameState.hazards) {
			const active = hazard.phase > hazard.period * 0.6;
			const warning = hazard.phase > hazard.period * 0.45 && !active;
			context.fillStyle = active ? '#ef756c' : warning ? '#f3bb6a' : '#9a6241';
			context.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
			if (warning) { context.fillStyle = '#ffd086'; context.fillRect(hazard.x - 3, hazard.y - 7, hazard.w + 6, 3); }
		}
		context.fillStyle = 'rgba(116, 225, 225, 0.7)';
		for (const particle of gameState.particles) {
			context.globalAlpha = particle.life;
			context.beginPath(); context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); context.fill();
		}
		context.globalAlpha = 1;
		context.strokeStyle = '#62dfd2';
		context.strokeRect(gameState.goal.x, gameState.goal.y, gameState.goal.w, gameState.goal.h);
		context.fillStyle = '#d58c50';
		context.fillRect(gameState.player.x, gameState.player.y, gameState.player.w, gameState.player.h);
		context.fillStyle = '#c7e6df';
		context.fillRect(gameState.player.x + 2, gameState.player.y, gameState.player.w - 4, 17);
		context.fillStyle = '#244550';
		context.fillRect(gameState.player.x + 14, gameState.player.y + 7, 5, 4);
		context.fillStyle = '#f2c487';
		context.fillRect(gameState.player.x + 3, gameState.player.y + gameState.player.h - 5, 7, 5);
		context.fillRect(gameState.player.x + 15, gameState.player.y + gameState.player.h - 5, 7, 5);
		if (gameState.debug) {
			context.strokeStyle = '#ff6b64'; context.strokeRect(gameState.player.x, gameState.player.y, gameState.player.w, gameState.player.h);
			context.fillStyle = '#f3bb6a'; context.font = '11px monospace';
			context.fillText(`dt ${gameState.dt.toFixed(3)} / P ${gameState.player.x.toFixed(0)},${gameState.player.y.toFixed(0)} / PSI ${gameState.pressure.toFixed(0)}`, 24, 95);
		}
		if (gameState.won) {
			context.fillStyle = 'rgba(3, 14, 20, 0.8)';
			context.fillRect(0, 72, canvas.width, canvas.height - 72);
			context.fillStyle = '#9af4df';
			context.font = 'bold 30px monospace';
			context.fillText('CHAMBER CLEARED', 325, 260);
		}
		if (gameState.paused) {
			context.fillStyle = 'rgba(3, 14, 20, 0.8)'; context.fillRect(0, 72, canvas.width, canvas.height - 72);
			context.fillStyle = '#e6f4f4'; context.font = 'bold 28px monospace'; context.fillText('PAUSED / P TO RESUME', 270, 270);
		}
		status.textContent = gameState.running ? 'SYSTEM ONLINE' : 'SYSTEM HOLD';
	}

	function frame(timestamp) {
		if (!gameState.lastFrame) gameState.lastFrame = timestamp;
		const frameDt = Math.min((timestamp - gameState.lastFrame) / 1000, MAX_FRAME_DT);
		gameState.lastFrame = timestamp;
		gameState.accumulator += frameDt;
		while (gameState.accumulator >= FIXED_DT) {
			update(FIXED_DT);
			gameState.accumulator -= FIXED_DT;
		}
		render();
		requestAnimationFrame(frame);
	}

	requestAnimationFrame(frame);
})();
