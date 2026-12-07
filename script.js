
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
		keys: new Set()
	};

	window.addEventListener('keydown', (event) => gameState.keys.add(event.key.toLowerCase()));
	window.addEventListener('keyup', (event) => gameState.keys.delete(event.key.toLowerCase()));
	window.addEventListener('blur', () => gameState.keys.clear());

	function update(dt) {
		gameState.dt = dt;
		gameState.elapsed += dt;
	}

	function render() {
		context.fillStyle = '#0a202b';
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.fillStyle = '#62dfd2';
		context.font = '12px monospace';
		context.fillText('G0405 / WATER PRESSURE', 28, 36);
		context.fillStyle = '#203b46';
		context.fillRect(0, canvas.height - 30, canvas.width, 30);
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
