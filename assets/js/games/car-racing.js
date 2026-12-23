window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['car-racing'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var PARAMS = {
      easy:   { base: 230, accel: 4,  traffic: 0.45, spawn: 1.15 },
      medium: { base: 300, accel: 7,  traffic: 0.55, spawn: 0.95 },
      hard:   { base: 380, accel: 11, traffic: 0.65, spawn: 0.78 }
    };
    var difficulty = PARAMS[env.difficulty] ? env.difficulty : 'medium';
    var ROAD_X = 70, ROAD_W = W - ROAD_X * 2, LANES = 3, LANE_W = ROAD_W / LANES;
    var CAR_W = 52, CAR_H = 88, PLAYER_Y = H - 118;
    var COLORS = ['#3a86ff', '#8338ec', '#ffbe0b', '#06d6a0', '#ef476f', '#118ab2'];
    var playerX, targetLane, cars, score, dist, speed, roadOffset, spawnTimer, nearMissCd;
    var state = 'idle'; // idle|playing|paused|over
    var rafId = null, lastTime = 0, destroyed = false, keys = {};
    var dragX = null;

    function laneCenter(l) { return ROAD_X + LANE_W * l + LANE_W / 2; }
    function reset() {
      targetLane = 1; playerX = laneCenter(1); cars = []; score = 0; dist = 0;
      speed = PARAMS[difficulty].base; roadOffset = 0; spawnTimer = 0.5; nearMissCd = 0;
      env.setScore(0);
    }
    function drawCar(x, y, color, isPlayer) {
      var l = x - CAR_W / 2, t = y - CAR_H / 2;
      ctx.fillStyle = '#1a1a1a';
      [[l - 4, t + 10], [l + CAR_W - 6, t + 10], [l - 4, t + CAR_H - 26], [l + CAR_W - 6, t + CAR_H - 26]]
        .forEach(function (w) { ctx.fillRect(w[0], w[1], 10, 18); });
      ctx.fillStyle = color;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(l, t, CAR_W, CAR_H, 12); else ctx.rect(l, t, CAR_W, CAR_H);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,30,45,0.9)';
      ctx.fillRect(l + 7, t + (isPlayer ? 22 : CAR_H - 40), CAR_W - 14, 18); // windshield faces travel dir
      ctx.fillRect(l + 7, t + (isPlayer ? CAR_H - 34 : 16), CAR_W - 14, 13);
      ctx.fillStyle = isPlayer ? '#ffe66d' : '#ffdddd';
      ctx.fillRect(l + 5, t + (isPlayer ? 3 : CAR_H - 9), 11, 6);
      ctx.fillRect(l + CAR_W - 16, t + (isPlayer ? 3 : CAR_H - 9), 11, 6);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(l + 5, t + (isPlayer ? CAR_H - 9 : 3), 11, 6);
      ctx.fillRect(l + CAR_W - 16, t + (isPlayer ? CAR_H - 9 : 3), 11, 6);
      if (isPlayer) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x - 4, t + 8, 8, CAR_H - 16); }
    }
    function draw() {
      ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#3a3a42'; ctx.fillRect(ROAD_X, 0, ROAD_W, H);
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(ROAD_X + 4, 0, 5, H); ctx.fillRect(ROAD_X + ROAD_W - 9, 0, 5, H);
      ctx.fillStyle = '#ffd93b';
      for (var l = 1; l < LANES; l++) {
        for (var y = -60 + (roadOffset % 60); y < H; y += 60) {
          ctx.fillRect(ROAD_X + LANE_W * l - 3, y, 6, 34);
        }
      }
      cars.forEach(function (c) { drawCar(laneCenter(c.lane), c.y, c.color, false); });
      drawCar(playerX, PLAYER_Y, '#e63946', true);
      if (state === 'playing' || state === 'paused') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(8, 8, 128, 30);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 17px Arial, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(Math.round(speed / 3) + ' km/h', 16, 29);
      }
      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = 'bold 38px Arial, sans-serif';
        ctx.fillText(state === 'paused' ? 'Paused' : (state === 'over' ? 'Crashed!' : 'Car Racing'), W / 2, H / 2 - 56);
        ctx.font = '18px Arial, sans-serif';
        var lines = state === 'paused' ? ['Press Resume or P to continue']
          : state === 'over' ? ['Score: ' + score, 'Press Start / Restart to race again']
          : ['Steer with Left / Right arrows, A / D,', 'or drag / swipe. Dodge the traffic!', 'Near misses earn bonus points.'];
        lines.forEach(function (t, i) { ctx.fillText(t, W / 2, H / 2 - 14 + i * 28); });
      }
    }
    function crash() {
      state = 'over'; stopLoop(); draw(); env.beep(110, 400);
      env.setStatus('Crashed — score ' + score);
      env.gameOver('You crashed! Final score: ' + score);
    }
    function spawn() {
      var P = PARAMS[difficulty];
      // Never block every lane at the same height: cap fresh cars per wave.
      var lane = Math.floor(Math.random() * LANES);
      var blocked = cars.filter(function (c) { return c.y < 40; }).map(function (c) { return c.lane; });
      if (blocked.indexOf(lane) !== -1) return;
      if (blocked.length >= LANES - 1 && blocked.indexOf(lane) === -1) return;
      cars.push({ lane: lane, y: -CAR_H, color: COLORS[Math.floor(Math.random() * COLORS.length)],
                  rel: P.traffic + Math.random() * 0.15, passed: false });
    }
    function update(dt) {
      var P = PARAMS[difficulty];
      speed += P.accel * dt;
      dist += speed * dt;
      roadOffset += speed * dt;
      var newScore = Math.floor(dist / 25);
      if (newScore !== score) { score = newScore; env.setScore(score); }
      if (keys.left) targetLane = Math.max(0, targetLane - dt * 4.2);
      if (keys.right) targetLane = Math.min(LANES - 1, targetLane + dt * 4.2);
      var tx = laneCenter(targetLane);
      playerX += (tx - playerX) * Math.min(1, dt * 10);
      spawnTimer -= dt;
      if (spawnTimer <= 0) { spawn(); spawnTimer = P.spawn * (0.75 + Math.random() * 0.6) * (300 / speed); }
      nearMissCd = Math.max(0, nearMissCd - dt);
      for (var i = cars.length - 1; i >= 0; i--) {
        var c = cars[i];
        c.y += speed * (1 - c.rel) * dt + 40 * dt;
        var cx = laneCenter(c.lane);
        if (Math.abs(cx - playerX) < CAR_W - 8 && Math.abs(c.y - PLAYER_Y) < CAR_H - 12) { crash(); return; }
        if (!c.passed && c.y - CAR_H / 2 > PLAYER_Y + CAR_H / 2) {
          c.passed = true;
          if (Math.abs(cx - playerX) < LANE_W * 1.15 && nearMissCd <= 0) {
            score += 25; dist += 25 * 25; env.setScore(score); env.beep(1175, 60);
            env.setStatus('Near miss! +25'); nearMissCd = 0.8;
          }
        }
        if (c.y - CAR_H > H) cars.splice(i, 1);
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
    function nudge(d) { if (state === 'playing') targetLane = Math.max(0, Math.min(LANES - 1, Math.round(targetLane) + d)); }
    function onKeyDown(e) {
      var k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(k) !== -1) e.preventDefault();
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (!keys.left) nudge(-1); keys.left = true; }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (!keys.right) nudge(1); keys.right = true; }
      else if (k === 'p' || k === 'P') { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    }
    function onKeyUp(e) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    }
    function canvasX(e) {
      var r = canvas.getBoundingClientRect();
      return (e.clientX - r.left) * (W / (r.width || W));
    }
    function onPointerDown(e) { e.preventDefault(); dragX = canvasX(e); }
    function onPointerMove(e) {
      if (dragX === null || state !== 'playing') return;
      e.preventDefault();
      var x = canvasX(e);
      targetLane = Math.max(0, Math.min(LANES - 1, (x - ROAD_X) / LANE_W - 0.5));
      dragX = x;
    }
    function onPointerUp(e) {
      e.preventDefault();
      if (dragX !== null && state === 'playing') targetLane = Math.round(targetLane);
      dragX = null;
    }
    function start() {
      if (destroyed) return;
      if (state === 'paused') { resume(); return; }
      reset(); state = 'playing'; env.setStatus('Car Racing — dodge the traffic!'); draw(); startLoop();
    }
    function pause() { if (state !== 'playing') return; state = 'paused'; stopLoop(); draw(); env.setStatus('Paused'); }
    function resume() {
      if (destroyed || state !== 'paused') return;
      state = 'playing'; env.setStatus('Car Racing — dodge the traffic!'); startLoop();
    }
    function restart() { if (!destroyed) start(); }
    function setDifficulty(d) {
      if (!PARAMS[d]) return;
      difficulty = d;
      if (state === 'playing') speed = Math.max(speed, PARAMS[d].base);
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
    reset(); state = 'idle'; draw(); env.setStatus('Car Racing — press Start');
    return { start: start, pause: pause, resume: resume, restart: restart, destroy: destroy, setDifficulty: setDifficulty };
  }
};
