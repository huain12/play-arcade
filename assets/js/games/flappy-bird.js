window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['flappy-bird'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var PARAMS = {
      easy:   { gap: 150, speed: 135, gravity: 1150, flap: -370 },
      medium: { gap: 128, speed: 165, gravity: 1250, flap: -390 },
      hard:   { gap: 108, speed: 200, gravity: 1350, flap: -410 }
    };
    var difficulty = PARAMS[env.difficulty] ? env.difficulty : 'medium';
    var GROUND = 44, BIRD_X = 110, R = 15, PIPE_W = 68, SPACING = 215;
    var birdY, vel, pipes, score, state = 'idle'; // idle|playing|paused|over
    var rafId = null, lastTime = 0, wingT = 0, destroyed = false;

    function reset() {
      birdY = H / 2 - 30; vel = 0; pipes = []; score = 0; wingT = 0;
      env.setScore(0);
    }
    function spawnPipe(x) {
      var gap = PARAMS[difficulty].gap;
      var minTop = 50, maxTop = H - GROUND - gap - 50;
      var top = minTop + Math.random() * Math.max(10, maxTop - minTop);
      pipes.push({ x: x, top: top, gap: gap, scored: false });
    }
    function draw() {
      var grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#6ec6e8'); grad.addColorStop(1, '#cdeffd');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      [[70, 60], [300, 42], [410, 92], [180, 110]].forEach(function (c) {
        ctx.beginPath();
        ctx.ellipse(c[0], c[1], 34, 14, 0, 0, Math.PI * 2);
        ctx.ellipse(c[0] + 22, c[1] + 4, 24, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      pipes.forEach(function (p) {
        ctx.fillStyle = '#3f9e3f'; ctx.strokeStyle = '#2c722c'; ctx.lineWidth = 2;
        ctx.fillRect(p.x, 0, PIPE_W, p.top); ctx.strokeRect(p.x, -2, PIPE_W, p.top + 2);
        ctx.fillRect(p.x - 4, p.top - 26, PIPE_W + 8, 26); ctx.strokeRect(p.x - 4, p.top - 26, PIPE_W + 8, 26);
        var by = p.top + p.gap;
        ctx.fillRect(p.x, by, PIPE_W, H - GROUND - by); ctx.strokeRect(p.x, by, PIPE_W, H - GROUND - by + 2);
        ctx.fillRect(p.x - 4, by, PIPE_W + 8, 26); ctx.strokeRect(p.x - 4, by, PIPE_W + 8, 26);
      });
      ctx.fillStyle = '#e8d98a'; ctx.fillRect(0, H - GROUND, W, GROUND);
      ctx.fillStyle = '#5dbb4f'; ctx.fillRect(0, H - GROUND, W, 12);
      // bird
      ctx.save(); ctx.translate(BIRD_X, birdY);
      ctx.rotate(Math.max(-0.45, Math.min(1.1, vel / 650)));
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath(); ctx.ellipse(0, 0, R + 3, R - 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4b41a';
      var wingY = Math.sin(wingT * 18) * 4;
      ctx.beginPath(); ctx.ellipse(-5, 3 + wingY, 10, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(7, -5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(9, -5, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7b2e';
      ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(26, 2); ctx.lineTo(14, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (state === 'playing' || state === 'paused') {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4;
        ctx.font = 'bold 44px Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.strokeText(String(score), W / 2, 62); ctx.fillText(String(score), W / 2, 62);
      }
      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = 'bold 38px Arial, sans-serif';
        ctx.fillText(state === 'paused' ? 'Paused' : (state === 'over' ? 'Game Over' : 'Flappy Bird'), W / 2, H / 2 - 56);
        ctx.font = '18px Arial, sans-serif';
        var lines = state === 'paused' ? ['Press Resume or P to continue']
          : state === 'over' ? ['Score: ' + score, 'Press Start / Restart to fly again']
          : ['Tap, click or press Space to flap.', 'Fly through the gaps in the pipes.'];
        lines.forEach(function (l, i) { ctx.fillText(l, W / 2, H / 2 - 14 + i * 28); });
      }
    }
    function die() {
      state = 'over'; stopLoop(); draw(); env.beep(160, 320);
      env.setStatus('Game over — score ' + score);
      env.gameOver('The bird crashed! Final score: ' + score);
    }
    function update(dt) {
      var P = PARAMS[difficulty];
      wingT += dt;
      vel += P.gravity * dt; birdY += vel * dt;
      if (!pipes.length || pipes[pipes.length - 1].x < W - SPACING) {
        spawnPipe(pipes.length ? pipes[pipes.length - 1].x + SPACING : W + 60);
      }
      pipes.forEach(function (p) {
        p.x -= P.speed * dt;
        if (!p.scored && p.x + PIPE_W < BIRD_X - R) {
          p.scored = true; score++; env.setScore(score); env.beep(990, 60);
        }
      });
      pipes = pipes.filter(function (p) { return p.x + PIPE_W > -10; });
      if (birdY + R >= H - GROUND || birdY - R <= 0) { birdY = Math.min(birdY, H - GROUND - R); die(); return; }
      for (var i = 0; i < pipes.length; i++) {
        var p = pipes[i];
        if (BIRD_X + R - 3 > p.x && BIRD_X - R + 3 < p.x + PIPE_W &&
            (birdY - R + 3 < p.top || birdY + R - 3 > p.top + p.gap)) { die(); return; }
      }
    }
    function loop(ts) {
      if (destroyed || state !== 'playing') return;
      if (!lastTime) lastTime = ts;
      var dt = Math.min(0.033, (ts - lastTime) / 1000); lastTime = ts;
      update(dt);
      if (state === 'playing') { draw(); rafId = requestAnimationFrame(loop); }
    }
    function startLoop() { stopLoop(); lastTime = 0; rafId = requestAnimationFrame(loop); }
    function stopLoop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
    function flap() {
      if (state !== 'playing') return;
      vel = PARAMS[difficulty].flap; env.beep(620, 40);
    }
    function onKey(e) {
      var k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(k) !== -1) e.preventDefault();
      if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') flap();
      else if (k === 'p' || k === 'P') { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    }
    function onPointerDown(e) { e.preventDefault(); flap(); }
    function start() {
      if (destroyed) return;
      if (state === 'paused') { resume(); return; }
      reset(); state = 'playing'; env.setStatus('Flappy Bird — tap / Space to flap');
      draw(); startLoop(); flap();
    }
    function pause() { if (state !== 'playing') return; state = 'paused'; stopLoop(); draw(); env.setStatus('Paused'); }
    function resume() {
      if (destroyed || state !== 'paused') return;
      state = 'playing'; env.setStatus('Flappy Bird — tap / Space to flap'); startLoop();
    }
    function restart() { if (!destroyed) start(); }
    function setDifficulty(d) { if (PARAMS[d]) difficulty = d; }
    function destroy() {
      destroyed = true; stopLoop();
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onPointerDown);
    }
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    reset(); state = 'idle'; draw(); env.setStatus('Flappy Bird — press Start');
    return { start: start, pause: pause, resume: resume, restart: restart, destroy: destroy, setDifficulty: setDifficulty };
  }
};
