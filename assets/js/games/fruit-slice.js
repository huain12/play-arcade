(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};
  var FRUITS = [
    { e: '🍎', c: '#e53935' }, { e: '🍊', c: '#fb8c00' }, { e: '🍋', c: '#fdd835' },
    { e: '🍉', c: '#43a047' }, { e: '🍓', c: '#ec407a' }, { e: '🥝', c: '#7cb342' },
    { e: '🍍', c: '#ffb300' }, { e: '🍇', c: '#8e24aa' }
  ];
  window.PlayArcadeGames['fruit-slice'] = {
    init: function (env) {
      var ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'easy';
      var state = 'idle'; // idle | running | paused | over
      var items = [], particles = [], trail = [];
      var score = 0, lives = 3, timeLeft = 60, spawnT = 0, raf = 0, last = 0;
      var pointerDown = false, lastPt = null, destroyed = false;

      function cfg() {
        if (difficulty === 'hard') return { spawn: 0.55, bomb: 0.18, speed: 1.25, time: 60 };
        if (difficulty === 'medium') return { spawn: 0.75, bomb: 0.13, speed: 1.1, time: 60 };
        return { spawn: 0.95, bomb: 0.08, speed: 0.95, time: 60 };
      }
      function reset() {
        items = []; particles = []; trail = []; score = 0; lives = 3;
        timeLeft = cfg().time; spawnT = 0.2;
        env.setScore(0); env.setStatus('Swipe to slice fruit! Avoid bombs 💣');
      }
      function spawn() {
        var c = cfg(), bomb = Math.random() < c.bomb;
        var f = FRUITS[(Math.random() * FRUITS.length) | 0];
        items.push({
          x: 50 + Math.random() * (W - 100), y: H + 40,
          vx: (Math.random() - 0.5) * 170,
          vy: -(560 + Math.random() * 150) * c.speed,
          r: bomb ? 26 : 30, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 4,
          bomb: bomb, e: bomb ? '💣' : f.e, c: bomb ? '#263238' : f.c, sliced: false
        });
      }
      function burst(x, y, color) {
        for (var i = 0; i < 16; i++) {
          var a = Math.random() * 6.28, s = 60 + Math.random() * 220;
          particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.55, c: color });
        }
      }
      function end(msg) {
        if (state === 'over') return;
        state = 'over'; env.setStatus(msg); env.gameOver(msg + ' Score: ' + score);
        draw();
      }
      function loseLife(why) {
        lives--; env.beep(140, 180);
        env.setStatus(why + ' Lives left: ' + Math.max(0, lives));
        if (lives <= 0) end('Game over! ' + why);
      }
      function segCircle(x1, y1, x2, y2, cx, cy, r) {
        var dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
        var t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / len2));
        var px = x1 + t * dx - cx, py = y1 + t * dy - cy;
        return px * px + py * py <= r * r;
      }
      function sliceSegment(x1, y1, x2, y2) {
        if (state !== 'running') return;
        for (var i = items.length - 1; i >= 0; i--) {
          var it = items[i];
          if (!segCircle(x1, y1, x2, y2, it.x, it.y, it.r + 6)) continue;
          items.splice(i, 1); burst(it.x, it.y, it.c);
          if (it.bomb) { loseLife('Boom! You sliced a bomb.'); }
          else {
            score += 10; env.addScore(10); env.beep(700 + Math.random() * 300, 60);
            env.setStatus('Sliced! Score ' + score + ' · Lives ' + lives + ' · ' + Math.ceil(timeLeft) + 's');
          }
          if (state !== 'running') return;
        }
      }
      function update(dt) {
        timeLeft -= dt;
        if (timeLeft <= 0) { timeLeft = 0; end("Time's up!"); return; }
        spawnT -= dt;
        if (spawnT <= 0) { spawn(); if (Math.random() < 0.35) spawn(); spawnT = cfg().spawn * (0.7 + Math.random() * 0.6); }
        var i, it;
        for (i = items.length - 1; i >= 0; i--) {
          it = items[i]; it.vy += 780 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
          if (it.x < it.r) { it.x = it.r; it.vx = Math.abs(it.vx); }
          if (it.x > W - it.r) { it.x = W - it.r; it.vx = -Math.abs(it.vx); }
          if (it.y > H + 60 && it.vy > 0) {
            items.splice(i, 1);
            if (!it.bomb) { loseLife('You missed a fruit!'); if (state !== 'running') return; }
          }
        }
        for (i = particles.length - 1; i >= 0; i--) {
          var p = particles[i]; p.life -= dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        for (i = trail.length - 1; i >= 0; i--) { trail[i].life -= dt * 4; if (trail[i].life <= 0) trail.splice(i, 1); }
      }
      function draw() {
        var g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#1a2a4a'); g.addColorStop(1, '#0d1526');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        items.forEach(function (it) {
          ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
          ctx.beginPath(); ctx.arc(0, 0, it.r, 0, 6.283);
          ctx.fillStyle = it.bomb ? '#37474f' : 'rgba(255,255,255,0.12)'; ctx.fill();
          ctx.font = (it.r * 1.55) + 'px serif'; ctx.fillText(it.e, 0, 2); ctx.restore();
        });
        particles.forEach(function (p) {
          ctx.globalAlpha = Math.max(0, p.life * 1.8); ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.283); ctx.fill();
        });
        ctx.globalAlpha = 1;
        if (trail.length > 1) {
          ctx.strokeStyle = 'rgba(180,240,255,0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(trail[0].x, trail[0].y);
          for (var i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('Score: ' + score, 14, 24);
        ctx.textAlign = 'right';
        ctx.fillText('❤'.repeat(Math.max(0, lives)) + '  ⏱ ' + Math.ceil(timeLeft) + 's', W - 14, 24);
        ctx.textAlign = 'center';
        if (state === 'idle') overlay('🍉 Fruit Slice', 'Swipe / drag to slice fruit.\nAvoid bombs, don\'t drop fruit!\nPress Start.');
        else if (state === 'paused') overlay('Paused', 'Press Resume to continue.');
        else if (state === 'over') overlay('Game Over', 'Final score: ' + score + '\nPress Restart to play again.');
      }
      function overlay(title, body) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 36px sans-serif'; ctx.fillText(title, W / 2, H / 2 - 50);
        ctx.font = '19px sans-serif';
        body.split('\n').forEach(function (line, i) { ctx.fillText(line, W / 2, H / 2 + i * 28); });
      }
      function loop(ts) {
        if (destroyed) return;
        raf = requestAnimationFrame(loop);
        var dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016); last = ts;
        if (state === 'running') update(dt);
        draw();
      }
      function pos(e) {
        var r = env.canvas.getBoundingClientRect();
        var cx = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        var cy = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
        return { x: (cx - r.left) * W / r.width, y: (cy - r.top) * H / r.height };
      }
      function onDown(e) { e.preventDefault(); pointerDown = true; lastPt = pos(e); trail = [{ x: lastPt.x, y: lastPt.y, life: 1 }]; }
      function onMove(e) {
        if (!pointerDown) return; e.preventDefault();
        var p = pos(e);
        if (lastPt) sliceSegment(lastPt.x, lastPt.y, p.x, p.y);
        trail.push({ x: p.x, y: p.y, life: 1 }); if (trail.length > 18) trail.shift();
        lastPt = p;
      }
      function onUp() { pointerDown = false; lastPt = null; }
      function onKey(e) {
        if (e.code === 'Space') { e.preventDefault(); if (state === 'running') api.pause(); else if (state === 'paused') api.resume(); else api.start(); }
      }
      env.canvas.addEventListener('pointerdown', onDown);
      env.canvas.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('keydown', onKey);
      reset(); draw(); raf = requestAnimationFrame(loop);

      var api = {
        start: function () { if (state === 'over' || state === 'idle') reset(); state = 'running'; env.setStatus('Slice the fruit! Avoid bombs 💣'); },
        pause: function () { if (state === 'running') { state = 'paused'; env.setStatus('Paused'); draw(); } },
        resume: function () { if (state === 'paused') { state = 'running'; env.setStatus('Slice the fruit!'); } },
        restart: function () { reset(); state = 'running'; },
        setDifficulty: function (d) { difficulty = d; if (state === 'idle' || state === 'over') reset(); draw(); },
        destroy: function () {
          destroyed = true; cancelAnimationFrame(raf);
          env.canvas.removeEventListener('pointerdown', onDown);
          env.canvas.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('keydown', onKey);
        }
      };
      return api;
    }
  };
})();
