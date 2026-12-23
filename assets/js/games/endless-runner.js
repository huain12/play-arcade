/* Endless Runner — PlayArcadeGames module. Vanilla JS, canvas only, no assets.
   Jump the cacti, duck under the birds. Speed rises until you crash. */
(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  window.PlayArcadeGames['endless-runner'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx;
      var W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'medium';
      var GROUND_Y = 400; // y of the ground surface (feet level)

      var CONFIG = {
        easy:   { speed: 4.6, accel: 0.0012, maxSpeed: 9 },
        medium: { speed: 6.0, accel: 0.0018, maxSpeed: 12 },
        hard:   { speed: 7.6, accel: 0.0026, maxSpeed: 15 }
      };

      var state = 'idle'; // idle | playing | over
      var running = false, paused = false, destroyed = false;
      var rafId = null, lastTime = 0;
      var player = null, obstacles = [], speed = 0, distance = 0, score = 0;
      var spawnIn = 0, legPhase = 0, cloudOffset = 0;
      var duckHeld = false, pointerId = null;

      function cfg() { return CONFIG[difficulty] || CONFIG.medium; }
      function beep(f, d) { if (env.beep) env.beep(f, d); }
      function setStatus(t) { if (env.setStatus) env.setStatus(t); }

      function reset() {
        player = { x: 70, y: GROUND_Y, w: 34, h: 46, vy: 0, jumping: false, ducking: false };
        obstacles = [];
        speed = cfg().speed;
        distance = 0; score = 0;
        spawnIn = 70; // frames-ish until first obstacle
        legPhase = 0; cloudOffset = 0;
        duckHeld = false; pointerId = null;
        if (env.setScore) env.setScore(0);
      }

      function playerBox() {
        var h = player.ducking && !player.jumping ? 26 : player.h;
        return { x: player.x, y: player.y - h, w: player.w, h: h };
      }

      function draw() {
        var grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#bae6fd');
        grad.addColorStop(1, '#fef9c3');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Sun
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(W - 64, 62, 30, 0, Math.PI * 2); ctx.fill();

        // Clouds
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        for (var i = 0; i < 4; i++) {
          var cx = ((i * 173 - cloudOffset) % (W + 120) + W + 120) % (W + 120) - 60;
          var cy = 56 + (i % 3) * 42;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 32, 13, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 24, cy + 4, 24, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ground
        ctx.fillStyle = '#d6a860';
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(0, GROUND_Y, W, 4);
        ctx.fillStyle = 'rgba(146,64,14,0.5)';
        var dashOff = distance % 48;
        for (var d = -1; d < W / 48 + 1; d++) {
          ctx.fillRect(d * 48 - dashOff, GROUND_Y + 18, 24, 4);
          ctx.fillRect(d * 48 - dashOff + 20, GROUND_Y + 44, 16, 4);
        }

        // Obstacles
        for (var o = 0; o < obstacles.length; o++) drawObstacle(obstacles[o]);

        drawPlayer();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText('Score: ' + score, 14, 30);
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Distance: ' + Math.floor(distance / 50) + ' m', 14, 52);

        if (state === 'idle') {
          banner('Endless Runner', 'SPACE / ↑ / tap: jump the cacti 🌵\n↓ / hold lower screen: duck under birds 🐦\nPress Start (or tap) to run.');
        } else if (state === 'over') {
          banner('Crash!', 'Distance: ' + Math.floor(distance / 50) + ' m · Score: ' + score +
            '\nPress Restart to run again.');
        }
        if (paused) banner('Paused', '');
      }

      function banner(title, sub) {
        ctx.fillStyle = 'rgba(15,23,42,0.55)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 40px system-ui, sans-serif';
        ctx.fillText(title, W / 2, H / 2 - 52);
        ctx.font = '17px system-ui, sans-serif';
        var lines = sub.split('\n');
        for (var i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], W / 2, H / 2 - 6 + i * 25);
        }
      }

      function drawPlayer() {
        var box = playerBox();
        var x = box.x, y = box.y, w = box.w, h = box.h;
        // Legs (animated while grounded)
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        var swing = player.jumping ? 6 : Math.sin(legPhase) * 9;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.4, y + h - 4);
        ctx.lineTo(x + w * 0.4 + swing, GROUND_Y === player.y ? player.y : y + h + 8);
        ctx.moveTo(x + w * 0.65, y + h - 4);
        ctx.lineTo(x + w * 0.65 - swing, GROUND_Y === player.y ? player.y : y + h + 8);
        ctx.stroke();
        // Body
        ctx.fillStyle = '#2563eb';
        roundRect(x, y + h * 0.32, w, h * 0.62, 7); ctx.fill();
        // Head
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x + w * 0.62, y + h * 0.2, Math.min(13, h * 0.3), 0, Math.PI * 2);
        ctx.fill();
        // Cap + eye
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(x + w * 0.62, y + h * 0.2 - 3, Math.min(13, h * 0.3), Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x + w * 0.62, y + h * 0.2 - 5, 16, 4);
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(x + w * 0.62 + 5, y + h * 0.2, 2.2, 0, Math.PI * 2); ctx.fill();
      }

      function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }

      function drawObstacle(ob) {
        if (ob.type === 'cactus') {
          ctx.fillStyle = '#15803d';
          roundRect(ob.x, ob.y, ob.w, ob.h, 8); ctx.fill();
          roundRect(ob.x - 9, ob.y + 14, 9, 18, 4); ctx.fill();
          roundRect(ob.x + ob.w, ob.y + 9, 9, 20, 4); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(ob.x + 5, ob.y + 6, 3, ob.h - 14);
        } else {
          // Bird: body, flapping wing, beak
          var flap = Math.sin(legPhase * 2.2 + ob.x * 0.05) * 7;
          ctx.fillStyle = '#7c3aed';
          ctx.beginPath();
          ctx.ellipse(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.w / 2, ob.h / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#a78bfa';
          ctx.beginPath();
          ctx.ellipse(ob.x + ob.w / 2, ob.y + 2 - flap, 13, 6, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(ob.x, ob.y + ob.h / 2);
          ctx.lineTo(ob.x - 11, ob.y + ob.h / 2 + 4);
          ctx.lineTo(ob.x, ob.y + ob.h / 2 + 8);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(ob.x + 8, ob.y + ob.h / 2 - 3, 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#111827';
          ctx.beginPath(); ctx.arc(ob.x + 7, ob.y + ob.h / 2 - 3, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }

      function spawn() {
        if (Math.random() < 0.62) {
          var tall = Math.random() < 0.4;
          var h = tall ? 54 : 40;
          obstacles.push({ type: 'cactus', x: W + 20, y: GROUND_Y - h, w: 22, h: h });
        } else {
          // Bird flies at standing-head height: duck (or stay grounded low) to pass.
          obstacles.push({ type: 'bird', x: W + 20, y: GROUND_Y - 58, w: 40, h: 22 });
        }
        // Gap scales with speed so it always stays jumpable.
        spawnIn = (46 + Math.random() * 55) * (6 / speed) + 26;
      }

      function jump() {
        if (!running || paused || state !== 'playing') return;
        if (!player.jumping) {
          player.jumping = true;
          player.ducking = false;
          player.vy = -13.2;
          beep(700, 60);
        }
      }

      function update(dt) {
        speed = Math.min(cfg().maxSpeed, speed + cfg().accel * dt * 16.667);
        distance += speed * dt;
        cloudOffset += speed * 0.25 * dt;
        legPhase += 0.32 * dt * (speed / 6);

        player.ducking = duckHeld;
        if (player.jumping) {
          player.vy += (duckHeld ? 1.15 : 0.68) * dt; // hold duck to slam down
          player.y += player.vy * dt;
          if (player.y >= GROUND_Y) {
            player.y = GROUND_Y;
            player.vy = 0;
            player.jumping = false;
          }
        }

        spawnIn -= dt;
        if (spawnIn <= 0) spawn();

        for (var i = 0; i < obstacles.length; i++) obstacles[i].x -= speed * dt;
        obstacles = obstacles.filter(function (o) { return o.x + o.w > -30; });

        var newScore = Math.floor(distance / 50);
        if (newScore !== score) {
          score = newScore;
          if (env.setScore) env.setScore(score);
        }

        // Collision (slightly forgiving boxes).
        var b = playerBox();
        var px = b.x + 5, py = b.y + 3, pw = b.w - 10, ph = b.h - 3;
        for (var j = 0; j < obstacles.length; j++) {
          var ob = obstacles[j];
          var ox = ob.x + 3, oy = ob.y + 2, ow = ob.w - 6, oh = ob.h - 2;
          if (px < ox + ow && px + pw > ox && py < oy + oh && py + ph > oy) {
            endGame();
            return;
          }
        }
      }

      function loop(t) {
        if (destroyed || !running || paused) return;
        var dt = Math.min(32, t - lastTime) / 16.667;
        if (!(dt > 0)) dt = 1;
        lastTime = t;
        update(dt);
        draw();
        if (running && !paused && !destroyed) rafId = requestAnimationFrame(loop);
      }

      function endGame() {
        state = 'over';
        running = false;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        beep(150, 320);
        setStatus('Crash! Distance ' + Math.floor(distance / 50) + ' m, score ' + score + '.');
        draw();
        if (env.gameOver) env.gameOver('Endless Runner over — you ran ' +
          Math.floor(distance / 50) + ' m for a score of ' + score + '.');
      }

      function pointerPos(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleY = rect.height ? H / rect.height : 1;
        return (e.clientY - rect.top) * scaleY;
      }
      function onPointerDown(e) {
        e.preventDefault();
        if (state === 'idle' || state === 'over') { start(); return; }
        pointerId = e.pointerId;
        if (pointerPos(e) > H * 0.72) duckHeld = true;
        else jump();
      }
      function onPointerUp(e) {
        if (pointerId === e.pointerId) { pointerId = null; duckHeld = false; }
      }
      function onKeyDown(e) {
        if (e.code === 'Space' || e.key === ' ' ||
            e.key.indexOf('Arrow') === 0) e.preventDefault();
        if (e.repeat) return;
        if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' ||
            e.key === 'w' || e.key === 'W') {
          if (state === 'idle' || state === 'over') start(); else jump();
        }
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') duckHeld = true;
      }
      function onKeyUp(e) {
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') duckHeld = false;
      }

      if (canvas.style) canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      function start() {
        if (destroyed) return;
        if (running && paused) { resume(); return; }
        if (running) return;
        reset();
        state = 'playing';
        running = true; paused = false;
        setStatus('SPACE / tap to jump, ↓ to duck.');
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
        draw();
      }
      function pause() {
        if (!running || paused) return;
        paused = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        setStatus('Paused');
        draw();
      }
      function resume() {
        if (!running || !paused) return;
        paused = false;
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
        setStatus('Go!');
      }
      function restart() {
        if (destroyed) return;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        running = false; paused = false;
        start();
      }
      function setDifficulty(d) {
        if (CONFIG[d]) difficulty = d;
        if (!running) { reset(); draw(); }
      }
      function destroy() {
        destroyed = true;
        running = false; paused = false;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }

      reset();
      draw(); // idle screen, no auto-start
      setStatus('Endless Runner — press Start. Jump cacti, duck under birds.');

      return {
        start: start, pause: pause, resume: resume,
        restart: restart, destroy: destroy, setDifficulty: setDifficulty
      };
    }
  };
})();
