(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};
  var COLORS = ['#ff4081', '#00e5ff', '#ffea00', '#7c4dff']; // pink cyan yellow purple
  var NAMES = ['pink', 'cyan', 'yellow', 'purple'];
  window.PlayArcadeGames['color-switch'] = {
    init: function (env) {
      var ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'easy';
      var state = 'idle', raf = 0, last = 0, destroyed = false;
      var ball, rings, switchers, cameraY, score, best = 0, waiting = true;

      function cfg() {
        if (difficulty === 'hard') return { rot: 1.55, grav: 1150, jump: -430, gap: 330 };
        if (difficulty === 'medium') return { rot: 1.15, grav: 1050, jump: -420, gap: 340 };
        return { rot: 0.8, grav: 950, jump: -410, gap: 350 };
      }
      function makeRing(y, i) {
        return { x: W / 2, y: y, r: 82, rot: Math.random() * 6.28,
                 dir: (i % 2 === 0) ? 1 : -1, scored: false, prevDist: null };
      }
      function reset() {
        score = 0; env.setScore(0);
        ball = { x: W / 2, y: 380, vy: 0, r: 11, color: (Math.random() * 4) | 0 };
        rings = []; switchers = [];
        for (var i = 0; i < 6; i++) {
          rings.push(makeRing(190 - i * cfg().gap, i));
          switchers.push({ x: W / 2, y: 190 - i * cfg().gap - cfg().gap / 2, taken: false });
        }
        cameraY = 0; waiting = true;
        env.setStatus('Tap / Space to jump. Pass only through your ball colour!');
      }
      function segmentAt(ring, angle) {
        var a = (angle - ring.rot) % (Math.PI * 2);
        if (a < 0) a += Math.PI * 2;
        return Math.floor(a / (Math.PI / 2)) % 4;
      }
      function end(msg) {
        if (state === 'over') return;
        state = 'over'; best = Math.max(best, score);
        env.beep(150, 250); env.setStatus(msg);
        env.gameOver(msg + ' Score: ' + score); draw();
      }
      function jump() {
        if (state === 'idle' || state === 'over') { api.start(); }
        if (state !== 'running') return;
        waiting = false;
        ball.vy = cfg().jump; env.beep(520, 50);
      }
      function update(dt) {
        if (waiting) { // ball rests until first tap after Start
          rings.forEach(function (r) { r.rot += r.dir * cfg().rot * dt; });
          return;
        }
        ball.vy += cfg().grav * dt;
        var prevY = ball.y;
        ball.y += ball.vy * dt;
        // camera only moves up (world y decreases)
        var screenY = ball.y - cameraY;
        if (screenY < H * 0.45) cameraY = ball.y - H * 0.45;
        if (ball.y - cameraY > H + 30) { end('You fell!'); return; }

        var i, ring;
        for (i = 0; i < rings.length; i++) {
          ring = rings[i];
          ring.rot += ring.dir * cfg().rot * dt;
          var dist = Math.abs(ball.y - ring.y); // ball x == ring x
          if (ring.prevDist !== null) {
            var crossed = (ring.prevDist - ring.r) * (dist - ring.r) < 0 &&
                          Math.abs(dist - ring.r) < 40;
            if (crossed) {
              var angle = ball.y < ring.y ? -Math.PI / 2 : Math.PI / 2;
              if (segmentAt(ring, angle) !== ball.color) {
                end('Wrong colour! Ball was ' + NAMES[ball.color] + '.');
                return;
              } else env.beep(880, 60);
            }
          }
          ring.prevDist = dist;
          if (!ring.scored && prevY > ring.y && ball.y <= ring.y) {
            ring.scored = true; score++; env.setScore(score);
            env.setStatus('Score ' + score + ' — ball is ' + NAMES[ball.color]);
          }
          // recycle rings far below camera to above the highest ring
          if (ring.y - cameraY > H + 160) {
            var topY = Math.min.apply(null, rings.map(function (r) { return r.y; }));
            ring.y = topY - cfg().gap; ring.scored = false; ring.prevDist = null;
            ring.dir = Math.random() < 0.5 ? 1 : -1;
          }
        }
        for (i = 0; i < switchers.length; i++) {
          var s = switchers[i];
          if (!s.taken && Math.abs(ball.y - s.y) < 18) {
            s.taken = true;
            var nc; do { nc = (Math.random() * 4) | 0; } while (nc === ball.color);
            ball.color = nc; env.beep(1040, 90);
            env.setStatus('Colour changed to ' + NAMES[nc] + '! Score ' + score);
          }
          if (s.y - cameraY > H + 160) {
            var topS = Math.min.apply(null, switchers.map(function (x) { return x.y; }));
            s.y = topS - cfg().gap; s.taken = false;
          }
        }
      }
      function draw() {
        ctx.fillStyle = '#101018'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        rings.forEach(function (ring) {
          var y = ring.y - cameraY;
          if (y < -140 || y > H + 140) return;
          for (var i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc(ring.x, y, ring.r, ring.rot + i * Math.PI / 2 + 0.03, ring.rot + (i + 1) * Math.PI / 2 - 0.03);
            ctx.strokeStyle = COLORS[i]; ctx.lineWidth = 17; ctx.stroke();
          }
        });
        switchers.forEach(function (s) {
          if (s.taken) return;
          var y = s.y - cameraY;
          if (y < -40 || y > H + 40) return;
          for (var i = 0; i < 4; i++) {
            ctx.beginPath(); ctx.moveTo(s.x, y);
            ctx.arc(s.x, y, 13, i * Math.PI / 2, (i + 1) * Math.PI / 2);
            ctx.closePath(); ctx.fillStyle = COLORS[i]; ctx.fill();
          }
          ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif';
        });
        // ball
        ctx.beginPath(); ctx.arc(ball.x, ball.y - cameraY, ball.r, 0, 6.283);
        ctx.fillStyle = COLORS[ball.color]; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif';
        ctx.fillText(String(score), W / 2, 34);
        ctx.font = '15px sans-serif'; ctx.fillStyle = COLORS[ball.color];
        ctx.fillText('● ' + NAMES[ball.color], W / 2, 62);
        if (state === 'idle') overlay('🎨 Color Switch', 'Tap / click / Space to bounce up.\nCross each ring only where the\nsegment matches your ball colour.\nPress Start, then tap!');
        else if (state === 'paused') overlay('Paused', 'Press Resume to continue.');
        else if (state === 'over') overlay('Game Over', 'Score: ' + score + '   Best: ' + best + '\nPress Restart to play again.');
      }
      function overlay(title, body) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(title, W / 2, H / 2 - 70);
        ctx.font = '18px sans-serif';
        body.split('\n').forEach(function (line, i) { ctx.fillText(line, W / 2, H / 2 - 20 + i * 27); });
      }
      function loop(ts) {
        if (destroyed) return;
        raf = requestAnimationFrame(loop);
        var dt = Math.min(0.033, last ? (ts - last) / 1000 : 0.016); last = ts;
        if (state === 'running') update(dt);
        else if (state === 'idle') { rings.forEach(function (r) { r.rot += r.dir * cfg().rot * dt * 0.5; }); }
        draw();
      }
      function onPointer(e) { e.preventDefault(); jump(); }
      function onKey(e) {
        if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); }
        else if (e.code === 'KeyP') { if (state === 'running') api.pause(); else if (state === 'paused') api.resume(); }
      }
      env.canvas.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey);
      reset(); draw(); raf = requestAnimationFrame(loop);

      var api = {
        start: function () { if (state === 'over' || state === 'idle') reset(); state = 'running'; env.setStatus('Tap to jump — match your colour!'); },
        pause: function () { if (state === 'running') { state = 'paused'; env.setStatus('Paused'); draw(); } },
        resume: function () { if (state === 'paused') { state = 'running'; env.setStatus('Tap to jump!'); } },
        restart: function () { reset(); state = 'running'; },
        setDifficulty: function (d) { difficulty = d; if (state === 'idle' || state === 'over') reset(); draw(); },
        destroy: function () {
          destroyed = true; cancelAnimationFrame(raf);
          env.canvas.removeEventListener('pointerdown', onPointer);
          window.removeEventListener('keydown', onKey);
        }
      };
      return api;
    }
  };
})();
