/* Whack a Mole — PlayArcadeGames module. Vanilla JS, canvas only, no assets.
   Timed: whack moles for 1 point, golden moles for 5. Keys 1-9 also whack. */
(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  window.PlayArcadeGames['whack-a-mole'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx;
      var W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'medium';

      var CONFIG = {
        easy:   { duration: 40, spawnEvery: 0.95, visibleFor: 1.25, maxMoles: 1 },
        medium: { duration: 30, spawnEvery: 0.65, visibleFor: 0.95, maxMoles: 2 },
        hard:   { duration: 30, spawnEvery: 0.45, visibleFor: 0.7,  maxMoles: 3 }
      };
      var GOLDEN_CHANCE = 0.12;

      // 3x3 hole centres.
      var HOLES = [];
      for (var r = 0; r < 3; r++) {
        for (var c = 0; c < 3; c++) {
          HOLES.push({ x: 100 + c * 140, y: 168 + r * 118 });
        }
      }

      var state = 'idle'; // idle | playing | over
      var running = false, paused = false, destroyed = false;
      var rafId = null, lastTime = 0;
      var elapsed = 0, nextSpawn = 0, score = 0, whacked = 0;
      var moles = [];   // {hole, born, golden, hitAt}
      var popups = [];  // {x, y, text, born}

      function cfg() { return CONFIG[difficulty] || CONFIG.medium; }
      function beep(f, d) { if (env.beep) env.beep(f, d); }
      function setStatus(t) { if (env.setStatus) env.setStatus(t); }
      function timeLeft() { return Math.max(0, cfg().duration - elapsed); }

      function reset() {
        elapsed = 0; nextSpawn = 0.35; score = 0; whacked = 0;
        moles = []; popups = [];
        if (env.setScore) env.setScore(0);
      }

      function moleRise(m) {
        // 0 = hidden in hole, 1 = fully up. Quick rise, hold, quick sink.
        var age = elapsed - m.born;
        var life = cfg().visibleFor;
        if (m.hitAt !== null) return Math.max(0, 1 - (elapsed - m.hitAt) / 0.16);
        if (age < 0.14) return age / 0.14;
        if (age > life - 0.14) return Math.max(0, (life - age) / 0.14);
        return 1;
      }

      function draw() {
        // Grass
        var grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#4ade80');
        grad.addColorStop(1, '#16a34a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        for (var s = 0; s < 3; s++) ctx.fillRect(0, 110 + s * 118, W, 58);

        // Header: score + timer bar
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.fillRect(0, 0, W, 74);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 21px system-ui, sans-serif';
        ctx.fillText('Score: ' + score, 16, 32);
        ctx.textAlign = 'right';
        ctx.fillText('⏱ ' + Math.ceil(timeLeft()) + 's', W - 16, 32);
        var frac = cfg().duration ? timeLeft() / cfg().duration : 0;
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(16, 46, W - 32, 12);
        ctx.fillStyle = frac > 0.25 ? '#22c55e' : '#ef4444';
        ctx.fillRect(16, 46, (W - 32) * frac, 12);

        // Holes + moles (back rows first so front rows overlap naturally)
        for (var i = 0; i < HOLES.length; i++) {
          drawHole(HOLES[i], i);
        }
        for (var m = 0; m < moles.length; m++) {
          drawMole(moles[m]);
        }
        // Re-draw hole rims in front of mole bodies for the "in the hole" look.
        for (var j = 0; j < HOLES.length; j++) drawHoleRim(HOLES[j]);

        // Score popups
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px system-ui, sans-serif';
        for (var p = 0; p < popups.length; p++) {
          var pop = popups[p];
          var age = elapsed - pop.born;
          ctx.globalAlpha = Math.max(0, 1 - age / 0.8);
          ctx.fillStyle = pop.golden ? '#fde047' : '#ffffff';
          ctx.fillText(pop.text, pop.x, pop.y - age * 46);
        }
        ctx.globalAlpha = 1;

        if (state === 'idle') {
          banner('Whack a Mole', 'Tap / click a mole: +1 · Golden mole: +5\nKeys 1–9 whack too. ' +
            cfg().duration + ' seconds on the clock.\nPress Start (or tap) to play.');
        } else if (state === 'over') {
          banner("Time's up!", 'Score: ' + score + ' · Moles whacked: ' + whacked +
            '\nPress Restart to play again.');
        }
        if (paused) banner('Paused', '');
      }

      function banner(title, sub) {
        ctx.fillStyle = 'rgba(15,23,42,0.58)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 42px system-ui, sans-serif';
        ctx.fillText(title, W / 2, H / 2 - 52);
        ctx.font = '17px system-ui, sans-serif';
        var lines = sub.split('\n');
        for (var i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], W / 2, H / 2 - 6 + i * 25);
        }
      }

      function drawHole(hole, idx) {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(hole.x, hole.y, 56, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.ellipse(hole.x, hole.y - 2, 46, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(idx + 1), hole.x, hole.y + 36);
      }

      function drawHoleRim(hole) {
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.ellipse(hole.x, hole.y + 4, 56, 18, 0, 0, Math.PI);
        ctx.fill();
      }

      function drawMole(m) {
        var hole = HOLES[m.hole];
        var rise = moleRise(m);
        if (rise <= 0) return;
        var headR = 30;
        var cy = hole.y - rise * 44; // head centre rises out of the hole
        var body = m.golden ? '#f59e0b' : '#a16207';
        var face = m.golden ? '#fde68a' : '#e7c496';

        // Body
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.ellipse(hole.x, cy + 34, 30, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Ears
        ctx.beginPath(); ctx.arc(hole.x - 24, cy - 20, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hole.x + 24, cy - 20, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f9a8d4';
        ctx.beginPath(); ctx.arc(hole.x - 24, cy - 20, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hole.x + 24, cy - 20, 5, 0, Math.PI * 2); ctx.fill();
        // Head
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(hole.x, cy, headR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = face;
        ctx.beginPath();
        ctx.ellipse(hole.x, cy + 10, 19, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        // Eyes (X X when whacked)
        ctx.strokeStyle = '#111827';
        ctx.fillStyle = '#111827';
        ctx.lineWidth = 2.5;
        if (m.hitAt !== null) {
          [-11, 11].forEach(function (dx) {
            ctx.beginPath();
            ctx.moveTo(hole.x + dx - 5, cy - 12); ctx.lineTo(hole.x + dx + 5, cy - 2);
            ctx.moveTo(hole.x + dx + 5, cy - 12); ctx.lineTo(hole.x + dx - 5, cy - 2);
            ctx.stroke();
          });
        } else {
          ctx.beginPath(); ctx.arc(hole.x - 11, cy - 7, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(hole.x + 11, cy - 7, 3.6, 0, Math.PI * 2); ctx.fill();
        }
        // Nose + teeth
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.ellipse(hole.x, cy + 5, 7, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(hole.x - 7, cy + 15, 6, 9);
        ctx.fillRect(hole.x + 1, cy + 15, 6, 9);
        if (m.golden) {
          ctx.font = '18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', hole.x, cy - 38);
        }
      }

      function spawnMole() {
        var occupied = {};
        moles.forEach(function (m) { occupied[m.hole] = true; });
        var free = [];
        for (var i = 0; i < HOLES.length; i++) if (!occupied[i]) free.push(i);
        if (!free.length) return;
        var hole = free[Math.floor(Math.random() * free.length)];
        moles.push({
          hole: hole, born: elapsed,
          golden: Math.random() < GOLDEN_CHANCE, hitAt: null
        });
      }

      function whackAt(x, y) {
        if (!running || paused || state !== 'playing') return;
        // Topmost (front-most) mole wins: check in reverse draw order.
        for (var i = moles.length - 1; i >= 0; i--) {
          var m = moles[i];
          if (m.hitAt !== null || moleRise(m) < 0.35) continue;
          var hole = HOLES[m.hole];
          var cy = hole.y - moleRise(m) * 44;
          var dx = x - hole.x, dy = y - cy;
          if (dx * dx + dy * dy <= 42 * 42) {
            m.hitAt = elapsed;
            whacked++;
            var pts = m.golden ? 5 : 1;
            score += pts;
            if (env.setScore) env.setScore(score);
            if (env.addScore && !env.setScore) env.addScore(pts);
            popups.push({ x: hole.x, y: cy - 34, text: '+' + pts, born: elapsed, golden: m.golden });
            beep(m.golden ? 1180 : 760, m.golden ? 140 : 70);
            setStatus(m.golden ? 'Golden mole! +5' : 'Whack! +1');
            return;
          }
        }
        beep(220, 50); // swing and a miss
      }

      function update(dtSec) {
        elapsed += dtSec;
        if (elapsed >= cfg().duration) { endGame(); return; }

        if (elapsed >= nextSpawn) {
          var active = moles.filter(function (m) { return m.hitAt === null; }).length;
          if (active < cfg().maxMoles) spawnMole();
          nextSpawn = elapsed + cfg().spawnEvery * (0.75 + Math.random() * 0.5);
        }

        moles = moles.filter(function (m) {
          if (m.hitAt !== null) return elapsed - m.hitAt < 0.18;
          return elapsed - m.born < cfg().visibleFor;
        });
        popups = popups.filter(function (p) { return elapsed - p.born < 0.8; });
      }

      function loop(t) {
        if (destroyed || !running || paused) return;
        var dtSec = Math.min(100, t - lastTime) / 1000;
        if (!(dtSec > 0)) dtSec = 0.016;
        lastTime = t;
        update(dtSec);
        draw();
        if (running && !paused && !destroyed) rafId = requestAnimationFrame(loop);
      }

      function endGame() {
        elapsed = cfg().duration;
        state = 'over';
        running = false;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        beep(520, 160);
        setStatus("Time's up! Score " + score + ', ' + whacked + ' moles whacked.');
        draw();
        if (env.gameOver) env.gameOver("Whack a Mole over — score " + score +
          ' with ' + whacked + ' moles whacked.');
      }

      function pointerPos(e) {
        var rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) * (rect.width ? W / rect.width : 1),
          y: (e.clientY - rect.top) * (rect.height ? H / rect.height : 1)
        };
      }
      function onPointerDown(e) {
        e.preventDefault();
        if (state === 'idle' || state === 'over') { start(); return; }
        var p = pointerPos(e);
        whackAt(p.x, p.y);
      }
      function onKeyDown(e) {
        if (e.code === 'Space' || e.key === ' ' ||
            e.key.indexOf('Arrow') === 0) e.preventDefault();
        if (e.repeat) return;
        if (e.key >= '1' && e.key <= '9') {
          if (state === 'idle' || state === 'over') { start(); return; }
          var hole = HOLES[Number(e.key) - 1];
          whackAt(hole.x, hole.y - 44);
        }
        if ((e.code === 'Space' || e.key === ' ') &&
            (state === 'idle' || state === 'over')) start();
      }

      if (canvas.style) canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);

      function start() {
        if (destroyed) return;
        if (running && paused) { resume(); return; }
        if (running) return;
        reset();
        state = 'playing';
        running = true; paused = false;
        setStatus('Whack the moles! Golden = +5.');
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
        window.removeEventListener('keydown', onKeyDown);
      }

      reset();
      draw(); // idle screen, no auto-start
      setStatus('Whack a Mole — press Start. Golden moles are worth 5.');

      return {
        start: start, pause: pause, resume: resume,
        restart: restart, destroy: destroy, setDifficulty: setDifficulty
      };
    }
  };
})();
