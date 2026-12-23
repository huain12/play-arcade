window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['snake'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var CELL = 24, COLS = Math.floor(W / CELL), ROWS = Math.floor(H / CELL);
    var SPEEDS = { easy: 7, medium: 10, hard: 14 };
    var difficulty = SPEEDS[env.difficulty] ? env.difficulty : 'medium';
    var snake, dir, pendingDir, food, score, state = 'idle'; // idle|playing|paused|over
    var rafId = null, lastTime = 0, acc = 0, touchStart = null, destroyed = false;

    function reset() {
      var cx = Math.floor(COLS / 2), cy = Math.floor(ROWS / 2);
      snake = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }];
      dir = { x: 1, y: 0 }; pendingDir = dir; score = 0; acc = 0;
      placeFood(); env.setScore(0);
    }
    function placeFood() {
      while (true) {
        var f = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
        if (!snake.some(function (s) { return s.x === f.x && s.y === f.y; })) { food = f; return; }
      }
    }
    function draw() {
      ctx.fillStyle = '#0f1f16'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
      for (var i = 1; i < COLS; i++) { ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, H); ctx.stroke(); }
      for (var j = 1; j < ROWS; j++) { ctx.beginPath(); ctx.moveTo(0, j * CELL); ctx.lineTo(W, j * CELL); ctx.stroke(); }
      if (food) {
        ctx.fillStyle = '#e63946';
        ctx.beginPath(); ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a9d4a'; ctx.fillRect(food.x * CELL + CELL / 2 - 1, food.y * CELL + 1, 3, 6);
      }
      if (snake) snake.forEach(function (s, idx) {
        ctx.fillStyle = idx === 0 ? '#8be04e' : (idx % 2 ? '#57b83a' : '#4aa832');
        var pad = idx === 0 ? 1 : 2;
        ctx.fillRect(s.x * CELL + pad, s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2);
        if (idx === 0) {
          ctx.fillStyle = '#10240f';
          var ex = s.x * CELL + CELL / 2 + dir.x * 5, ey = s.y * CELL + CELL / 2 + dir.y * 5;
          ctx.beginPath(); ctx.arc(ex - dir.y * 5, ey - dir.x * 5, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + dir.y * 5, ey + dir.x * 5, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      });
      if (state === 'idle' || state === 'over' || state === 'paused') {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
        ctx.font = 'bold 40px Arial, sans-serif';
        ctx.fillText(state === 'paused' ? 'Paused' : (state === 'over' ? 'Game Over' : 'Snake'), W / 2, H / 2 - 50);
        ctx.font = '18px Arial, sans-serif';
        var lines = state === 'paused' ? ['Press Resume or P to continue']
          : state === 'over' ? ['Score: ' + score, 'Press Start / Restart to play again']
          : ['Eat the apples, grow longer.', 'Avoid walls and your own tail.', 'Arrows / WASD / swipe to steer.'];
        lines.forEach(function (l, i) { ctx.fillText(l, W / 2, H / 2 - 8 + i * 28); });
      }
    }
    function step() {
      dir = pendingDir;
      var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS ||
          snake.some(function (s) { return s.x === head.x && s.y === head.y; })) {
        state = 'over'; stopLoop(); draw(); env.beep(140, 300);
        env.setStatus('Game over — score ' + score);
        env.gameOver('Snake crashed! Final score: ' + score);
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10; env.setScore(score); env.beep(880, 70);
        if (snake.length >= COLS * ROWS) {
          state = 'over'; stopLoop(); draw();
          env.gameOver('You filled the whole board! Score: ' + score); return;
        }
        placeFood();
      } else { snake.pop(); }
    }
    function loop(ts) {
      if (destroyed || state !== 'playing') return;
      if (!lastTime) lastTime = ts;
      acc += (ts - lastTime) / 1000; lastTime = ts;
      var interval = 1 / SPEEDS[difficulty];
      while (acc >= interval && state === 'playing') { acc -= interval; step(); }
      if (state === 'playing') { draw(); rafId = requestAnimationFrame(loop); }
    }
    function startLoop() { stopLoop(); lastTime = 0; rafId = requestAnimationFrame(loop); }
    function stopLoop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
    function setDir(x, y) {
      if (state !== 'playing') return;
      if (dir.x === -x && dir.y === -y) return; // no reversing
      if (pendingDir.x === -x && pendingDir.y === -y) return;
      pendingDir = { x: x, y: y };
    }
    function onKey(e) {
      var k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(k) !== -1) e.preventDefault();
      if (k === 'ArrowUp' || k === 'w' || k === 'W') setDir(0, -1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') setDir(0, 1);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') setDir(-1, 0);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') setDir(1, 0);
      else if (k === 'p' || k === 'P') { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    }
    function onPointerDown(e) { e.preventDefault(); touchStart = { x: e.clientX, y: e.clientY }; }
    function onPointerUp(e) {
      e.preventDefault();
      if (!touchStart) return;
      var dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y; touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
      if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0); else setDir(0, dy > 0 ? 1 : -1);
    }
    function start() {
      if (destroyed) return;
      if (state === 'paused') { resume(); return; }
      reset(); state = 'playing'; env.setStatus('Snake — eat the apples!'); draw(); startLoop();
    }
    function pause() {
      if (state !== 'playing') return;
      state = 'paused'; stopLoop(); draw(); env.setStatus('Paused');
    }
    function resume() {
      if (destroyed || state !== 'paused') return;
      state = 'playing'; env.setStatus('Snake — eat the apples!'); startLoop();
    }
    function restart() { if (!destroyed) start(); }
    function setDifficulty(d) { if (SPEEDS[d]) difficulty = d; }
    function destroy() {
      destroyed = true; stopLoop();
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    }
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    reset(); state = 'idle'; draw(); env.setStatus('Snake — press Start');
    return { start: start, pause: pause, resume: resume, restart: restart, destroy: destroy, setDifficulty: setDifficulty };
  }
};
