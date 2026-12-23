/* Ball Jump — PlayArcadeGames module. Vanilla JS, canvas only, no assets.
   The ball bounces by itself; steer it onto platforms and climb.
   Falling below the screen ends the game. */
(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  window.PlayArcadeGames['ball-jump'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx;
      var W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'medium';

      var CONFIG = {
        easy:   { platW: 96, gapMin: 66, gapMax: 92,  gravity: 0.34, bounce: -11.4, move: 4.6 },
        medium: { platW: 78, gapMin: 82, gapMax: 108, gravity: 0.38, bounce: -11.8, move: 4.8 },
        hard:   { platW: 60, gapMin: 98, gapMax: 126, gravity: 0.42, bounce: -12.2, move: 5.2 }
      };

      var state = 'idle'; // idle | playing | over
      var running = false, paused = false, destroyed = false;
      var rafId = null, lastTime = 0;
      var player = null, platforms = [], heightPx = 0, score = 0;
      var keys = { left: false, right: false };
      var pointerDir = 0, pointerId = null;

      function cfg() { return CONFIG[difficulty] || CONFIG.medium; }
      function beep(f, d) { if (env.beep) env.beep(f, d); }
      function setStatus(t) { if (env.setStatus) env.setStatus(t); }

      function makePlatform(y) {
        var c = cfg();
        return { x: Math.random() * (W - c.platW), y: y, w: c.platW, h: 12 };
      }

      function reset() {
        var c = cfg();
        player = { x: W / 2, y: H - 90, r: 16, vy: c.bounce };
        platforms = [{ x: W / 2 - 60, y: H - 60, w: 120, h: 12 }];
        var y = H - 60;
        while (y > -80) {
          y -= c.gapMin + Math.random() * (c.gapMax - c.gapMin);
          platforms.push(makePlatform(y));
        }
        heightPx = 0; score = 0;
        keys.left = keys.right = false; pointerDir = 0; pointerId = null;
        if (env.setScore) env.setScore(0);
      }

      function draw() {
        var grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#7dd3fc');
        grad.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Decorative clouds (positions derived from height so they drift past).
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (var i = 0; i < 5; i++) {
          var cx = ((i * 137) % W);
          var cy = ((i * 211 + heightPx * 0.4) % (H + 80)) - 40;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 34, 14, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 24, cy + 4, 26, 11, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Platforms
        for (var p = 0; p < platforms.length; p++) {
          var pl = platforms[p];
          ctx.fillStyle = '#92400e';
          ctx.fillRect(pl.x, pl.y + 5, pl.w, pl.h - 5);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(pl.x, pl.y, pl.w, 7);
        }

        // Ball
        if (player) {
          ctx.beginPath();
          ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(player.x - 5, player.y - 4, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(player.x + 5, player.y - 4, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#111827';
          ctx.beginPath(); ctx.arc(player.x - 5, player.y - 4, 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(player.x + 5, player.y - 4, 2, 0, Math.PI * 2); ctx.fill();
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText('Score: ' + score, 14, 30);
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Height: ' + Math.floor(heightPx / 10) + ' m', 14, 52);

        if (state === 'idle') {
          banner('Ball Jump', '← → / A D or hold left / right side to steer.\nLand on platforms — do not fall!\nPress Start (or tap) to play.');
        } else if (state === 'over') {
          banner('You fell!', 'Score: ' + score + ' · Height: ' + Math.floor(heightPx / 10) + ' m\nPress Restart to try again.');
        }
        if (paused) banner('Paused', '');
      }

      function banner(title, sub) {
        ctx.fillStyle = 'rgba(15,23,42,0.55)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 42px system-ui, sans-serif';
        ctx.fillText(title, W / 2, H / 2 - 46);
        ctx.font = '17px system-ui, sans-serif';
        var lines = sub.split('\n');
        for (var i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], W / 2, H / 2 + i * 24);
        }
      }

      function update(dt) {
        var c = cfg();
        var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + pointerDir;
        dir = Math.max(-1, Math.min(1, dir));
        player.x += dir * c.move * dt;
        // Wrap around the sides.
        if (player.x < -player.r) player.x = W + player.r;
        if (player.x > W + player.r) player.x = -player.r;

        var prevBottom = player.y + player.r;
        player.vy += c.gravity * dt;
        player.y += player.vy * dt;

        // Bounce only while falling onto a platform top.
        if (player.vy > 0) {
          for (var i = 0; i < platforms.length; i++) {
            var pl = platforms[i];
            if (player.x + player.r * 0.7 > pl.x &&
                player.x - player.r * 0.7 < pl.x + pl.w &&
                prevBottom <= pl.y + 1 &&
                player.y + player.r >= pl.y) {
              player.y = pl.y - player.r;
              player.vy = c.bounce;
              beep(520, 40);
              break;
            }
          }
        }

        // Camera: keep the ball below y=200 by scrolling the world down.
        if (player.y < 200) {
          var shift = 200 - player.y;
          player.y = 200;
          heightPx += shift;
          for (var j = 0; j < platforms.length; j++) platforms[j].y += shift;
        }

        // Recycle platforms.
        platforms = platforms.filter(function (p) { return p.y < H + 30; });
        var topY = Infinity;
        for (var k = 0; k < platforms.length; k++) topY = Math.min(topY, platforms[k].y);
        while (topY > -60) {
          topY -= c.gapMin + Math.random() * (c.gapMax - c.gapMin);
          platforms.push(makePlatform(topY));
        }

        var newScore = Math.floor(heightPx / 10);
        if (newScore !== score) {
          score = newScore;
          if (env.setScore) env.setScore(score);
        }

        if (player.y - player.r > H) endGame();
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
        beep(160, 300);
        setStatus('You fell! Score ' + score + '.');
        draw();
        if (env.gameOver) env.gameOver('Ball Jump over — you climbed ' +
          Math.floor(heightPx / 10) + ' m for a score of ' + score + '.');
      }

      function pointerPos(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleX = rect.width ? W / rect.width : 1;
        return (e.clientX - rect.left) * scaleX;
      }
      function onPointerDown(e) {
        e.preventDefault();
        if (state === 'idle' || state === 'over') { start(); return; }
        pointerId = e.pointerId;
        pointerDir = pointerPos(e) < W / 2 ? -1 : 1;
      }
      function onPointerMove(e) {
        if (pointerId === e.pointerId && running && !paused) {
          pointerDir = pointerPos(e) < W / 2 ? -1 : 1;
        }
      }
      function onPointerUp(e) {
        if (pointerId === e.pointerId) { pointerId = null; pointerDir = 0; }
      }
      function onKeyDown(e) {
        if (e.code === 'Space' || e.key === ' ' ||
            e.key.indexOf('Arrow') === 0) e.preventDefault();
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      }
      function onKeyUp(e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      }

      if (canvas.style) canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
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
        setStatus('Steer with ← → or hold a side of the screen.');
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
        canvas.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }

      reset();
      draw(); // idle screen, no auto-start
      setStatus('Ball Jump — press Start and steer onto the platforms.');

      return {
        start: start, pause: pause, resume: resume,
        restart: restart, destroy: destroy, setDifficulty: setDifficulty
      };
    }
  };
})();
