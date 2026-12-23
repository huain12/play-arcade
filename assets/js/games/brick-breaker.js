window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['brick-breaker'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var PARAMS = {
      easy:   { speed: 285, paddle: 104, rows: 4 },
      medium: { speed: 345, paddle: 88,  rows: 5 },
      hard:   { speed: 420, paddle: 72,  rows: 6 }
    };
    var ROW_COLORS = ['#e63946', '#ff8c42', '#ffd93b', '#2ec44f', '#3a86ff', '#8338ec', '#ef476f', '#06d6a0'];
    var difficulty = PARAMS[env.difficulty] ? env.difficulty : 'medium';
    var COLS = 8, BRICK_W = 52, BRICK_H = 22, GAP = 4;
    var FIELD_W = COLS * BRICK_W + (COLS - 1) * GAP;
    var FIELD_X = (W - FIELD_W) / 2, FIELD_Y = 56;
    var PADDLE_H = 14, PADDLE_Y = H - 34, BALL_R = 8;
    var paddleX, paddleW, ball, bricks, score, lives, level, launched;
    var state = 'idle'; // idle|playing|paused|over
    var rafId = null, lastTime = 0, destroyed = false, keys = {}, dragging = false;

    function buildLevel() {
      bricks = [];
      var rows = Math.min(8, PARAMS[difficulty].rows + level - 1);
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < COLS; c++) {
          // Later levels get 2-hit bricks on the top rows.
          var hp = (level >= 2 && r === 0) || (level >= 3 && r <= 1) ? 2 : 1;
          bricks.push({
            x: FIELD_X + c * (BRICK_W + GAP), y: FIELD_Y + r * (BRICK_H + GAP),
            hp: hp, maxHp: hp, color: ROW_COLORS[r % ROW_COLORS.length], alive: true
          });
        }
      }
    }
    function resetBall() {
      launched = false;
      ball = { x: paddleX + paddleW / 2, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0 };
    }
    function reset() {
      paddleW = PARAMS[difficulty].paddle;
      paddleX = (W - paddleW) / 2;
      score = 0; lives = 3; level = 1;
      buildLevel(); resetBall();
      env.setScore(0);
    }
    function draw() {
      ctx.fillStyle = '#101522'; ctx.fillRect(0, 0, W, H);
      bricks.forEach(function (b) {
        if (!b.alive) return;
        ctx.fillStyle = b.color;
        ctx.globalAlpha = b.hp < b.maxHp ? 0.45 : 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(b.x, b.y, BRICK_W, BRICK_H, 4); else ctx.rect(b.x, b.y, BRICK_W, BRICK_H);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(b.x + 3, b.y + 3, BRICK_W - 6, 4);
        if (b.maxHp > 1 && b.hp === b.maxHp) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.font = 'bold 12px Arial, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('2', b.x + BRICK_W / 2, b.y + BRICK_H - 6);
        }
      });
      // HUD: lives + level (score is shown by the portal via env.setScore)
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('Level ' + level, 14, 30);
      ctx.textAlign = 'right';
      var hearts = '';
      for (var i = 0; i < lives; i++) hearts += '♥ ';
      ctx.fillStyle = '#ff5d73';
      ctx.fillText(hearts, W - 10, 30);
      // paddle
      ctx.fillStyle = '#e8ecf5';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(paddleX, PADDLE_Y, paddleW, PADDLE_H, 7);
      else ctx.rect(paddleX, PADDLE_Y, paddleW, PADDLE_H);
      ctx.fill();
      ctx.fillStyle = '#3a86ff';
      ctx.fillRect(paddleX + paddleW / 2 - 14, PADDLE_Y + 3, 28, PADDLE_H - 6);
      // ball
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(ball.x - 2.5, ball.y - 2.5, 2.6, 0, Math.PI * 2); ctx.fill();
      if (state === 'playing' && !launched) {
        ctx.fillStyle = '#cfd8ec'; ctx.font = '17px Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Click or press Space to launch', W / 2, H / 2 + 60);
      }
      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(0,0,0,0.58)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = 'bold 36px Arial, sans-serif';
        ctx.fillText(state === 'paused' ? 'Paused' : (state === 'over' ? 'Game Over' : 'Brick Breaker'), W / 2, H / 2 - 58);
        ctx.font = '17px Arial, sans-serif';
        var lines = state === 'paused' ? ['Press Resume or P to continue']
          : state === 'over' ? ['Score: ' + score + '  •  Level ' + level, 'Press Start / Restart to play again']
          : ['Move the paddle: mouse, touch or', 'Left / Right arrows. Space launches.', 'Break every brick to clear the level.', 'You have 3 lives. Good luck!'];
        lines.forEach(function (t, i) { ctx.fillText(t, W / 2, H / 2 - 16 + i * 27); });
      }
    }
    function launch() {
      if (state !== 'playing' || launched) return;
      var sp = PARAMS[difficulty].speed * (1 + (level - 1) * 0.08);
      var a = -Math.PI / 2 + (Math.random() * 0.7 - 0.35);
      ball.vx = Math.cos(a) * sp; ball.vy = Math.sin(a) * sp;
      launched = true; env.beep(660, 50);
    }
    function loseLife() {
      lives--; env.beep(150, 320);
      if (lives <= 0) {
        state = 'over'; stopLoop(); draw();
        env.setStatus('Game over — score ' + score);
        env.gameOver('Out of lives! Final score: ' + score + ' (level ' + level + ')');
        return;
      }
      env.setStatus('Ball lost — ' + lives + (lives === 1 ? ' life' : ' lives') + ' left');
      resetBall();
    }
    function nextLevel() {
      level++;
      score += 100; env.setScore(score); env.beep(1046, 200);
      buildLevel(); resetBall();
      env.setStatus('Level ' + level + ' — clear the bricks!');
    }
    function update(dt) {
      var move = 520 * dt;
      if (keys.left) paddleX -= move;
      if (keys.right) paddleX += move;
      paddleX = Math.max(0, Math.min(W - paddleW, paddleX));
      if (!launched) { ball.x = paddleX + paddleW / 2; ball.y = PADDLE_Y - BALL_R - 1; return; }
      var steps = 6, sdt = dt / steps;
      for (var s = 0; s < steps && state === 'playing' && launched; s++) {
        ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
        if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); env.beep(440, 25); }
        if (ball.x > W - BALL_R) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); env.beep(440, 25); }
        if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); env.beep(440, 25); }
        // paddle bounce: angle depends on where the ball lands
        if (ball.vy > 0 && ball.y + BALL_R >= PADDLE_Y && ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
            ball.x >= paddleX - BALL_R && ball.x <= paddleX + paddleW + BALL_R) {
          var rel = Math.max(-1, Math.min(1, (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2)));
          var sp = Math.min(720, Math.hypot(ball.vx, ball.vy) * 1.012);
          var a = -Math.PI / 2 + rel * 1.05;
          ball.vx = Math.cos(a) * sp; ball.vy = Math.sin(a) * sp;
          ball.y = PADDLE_Y - BALL_R - 1;
          env.beep(540, 30);
        }
        // bricks
        for (var i = 0; i < bricks.length; i++) {
          var b = bricks[i];
          if (!b.alive) continue;
          var nx = Math.max(b.x, Math.min(ball.x, b.x + BRICK_W));
          var ny = Math.max(b.y, Math.min(ball.y, b.y + BRICK_H));
          var dx = ball.x - nx, dy = ball.y - ny;
          if (dx * dx + dy * dy <= BALL_R * BALL_R) {
            var overlapX = (BRICK_W / 2 + BALL_R) - Math.abs(ball.x - (b.x + BRICK_W / 2));
            var overlapY = (BRICK_H / 2 + BALL_R) - Math.abs(ball.y - (b.y + BRICK_H / 2));
            if (overlapX < overlapY) ball.vx = ball.x < b.x + BRICK_W / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
            else ball.vy = ball.y < b.y + BRICK_H / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
            // keep a minimum vertical component so the ball never loops flat
            var spd = Math.hypot(ball.vx, ball.vy);
            if (Math.abs(ball.vy) < spd * 0.28) {
              ball.vy = (ball.vy < 0 ? -1 : 1) * spd * 0.28;
              ball.vx = (ball.vx < 0 ? -1 : 1) * Math.sqrt(spd * spd - ball.vy * ball.vy);
            }
            b.hp--;
            if (b.hp <= 0) {
              b.alive = false; score += 10; env.setScore(score); env.beep(880, 45);
              if (bricks.every(function (x) { return !x.alive; })) { nextLevel(); }
            } else { score += 5; env.setScore(score); env.beep(700, 40); }
            break;
          }
        }
        if (launched && ball.y - BALL_R > H) { loseLife(); return; }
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
    function onKeyDown(e) {
      var k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(k) !== -1) e.preventDefault();
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = true;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = true;
      else if (k === ' ' || k === 'ArrowUp') launch();
      else if (k === 'p' || k === 'P') { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    }
    function onKeyUp(e) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    }
    function movePaddleTo(clientX) {
      var r = canvas.getBoundingClientRect();
      var x = (clientX - r.left) * (W / (r.width || W));
      paddleX = Math.max(0, Math.min(W - paddleW, x - paddleW / 2));
    }
    function onPointerDown(e) { e.preventDefault(); dragging = true; movePaddleTo(e.clientX); launch(); }
    function onPointerMove(e) { if (dragging || e.pointerType === 'mouse') movePaddleTo(e.clientX); }
    function onPointerUp(e) { e.preventDefault(); dragging = false; }
    function start() {
      if (destroyed) return;
      if (state === 'paused') { resume(); return; }
      reset(); state = 'playing';
      env.setStatus('Brick Breaker — level 1, click / Space to launch'); draw(); startLoop();
    }
    function pause() { if (state !== 'playing') return; state = 'paused'; stopLoop(); draw(); env.setStatus('Paused'); }
    function resume() {
      if (destroyed || state !== 'paused') return;
      state = 'playing'; env.setStatus('Brick Breaker — level ' + level); startLoop();
    }
    function restart() { if (!destroyed) start(); }
    function setDifficulty(d) {
      if (!PARAMS[d]) return;
      difficulty = d;
      var center = paddleX + paddleW / 2;
      paddleW = PARAMS[d].paddle;
      paddleX = Math.max(0, Math.min(W - paddleW, center - paddleW / 2));
      if (launched) { // rescale ball speed to the new difficulty
        var cur = Math.hypot(ball.vx, ball.vy) || 1;
        var target = PARAMS[d].speed * (1 + (level - 1) * 0.08);
        ball.vx *= target / cur; ball.vy *= target / cur;
      }
    }
    function destroy() {
      destroyed = true; stopLoop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    reset(); state = 'idle'; draw(); env.setStatus('Brick Breaker — press Start');
    return { start: start, pause: pause, resume: resume, restart: restart, destroy: destroy, setDifficulty: setDifficulty };
  }
};
