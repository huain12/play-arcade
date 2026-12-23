/* Reaction Time — PlayArcadeGames module. Vanilla JS, canvas only, no assets. */
(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  window.PlayArcadeGames['reaction-time'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx;
      var W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'medium';
      var TOTAL_ROUNDS = 5;

      var CONFIG = {
        easy:   { minWait: 1500, maxWait: 3500, windowMs: 1600 },
        medium: { minWait: 1200, maxWait: 3000, windowMs: 1100 },
        hard:   { minWait: 800,  maxWait: 2500, windowMs: 750 }
      };

      var state = 'idle'; // idle | waiting | ready | result | tooearly | over
      var running = false, paused = false, destroyed = false;
      var round = 0, results = [], totalScore = 0, lastMs = null, message = '';
      var readyAt = 0, readyElapsedAtPause = 0;

      // Single pausable timer.
      var timerId = null, timerFn = null, timerDeadline = 0, timerRemaining = 0;

      function cfg() { return CONFIG[difficulty] || CONFIG.medium; }
      function beep(f, d) { if (env.beep) env.beep(f, d); }
      function setScore(n) { if (env.setScore) env.setScore(n); }
      function setStatus(t) { if (env.setStatus) env.setStatus(t); }

      function schedule(fn, ms) {
        clearTimer();
        timerFn = fn;
        timerRemaining = ms;
        timerDeadline = Date.now() + ms;
        timerId = setTimeout(function () {
          timerId = null; timerFn = null;
          if (!destroyed && !paused) fn();
        }, ms);
      }
      function clearTimer() {
        if (timerId !== null) { clearTimeout(timerId); timerId = null; }
      }

      function best() {
        return results.length ? Math.min.apply(null, results) : null;
      }
      function average() {
        if (!results.length) return null;
        var s = 0;
        for (var i = 0; i < results.length; i++) s += results[i];
        return Math.round(s / results.length);
      }

      function draw() {
        var bg = '#1e293b', title = 'Reaction Time', sub = 'Press Start, then click / tap / SPACE the moment it turns green.';
        if (state === 'waiting') { bg = '#b91c1c'; title = 'Wait for green…'; sub = 'Do not click yet!'; }
        else if (state === 'ready') { bg = '#16a34a'; title = 'CLICK!'; sub = 'Now!'; }
        else if (state === 'result') { bg = '#2563eb'; title = lastMs === null ? 'Too slow!' : lastMs + ' ms'; sub = message; }
        else if (state === 'tooearly') { bg = '#d97706'; title = 'Too early!'; sub = 'Penalty −50. Click / SPACE to retry this round.'; }
        else if (state === 'over') { bg = '#0f172a'; title = 'Finished!'; sub = message; }

        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 44px system-ui, sans-serif';
        ctx.fillText(title, W / 2, H / 2 - 30);
        ctx.font = '18px system-ui, sans-serif';
        wrapText(sub, W / 2, H / 2 + 14, W - 70, 24);

        ctx.font = 'bold 17px system-ui, sans-serif';
        ctx.fillText('Round ' + Math.min(round + (state === 'idle' ? 0 : 1), TOTAL_ROUNDS) + ' / ' + TOTAL_ROUNDS +
          '    Score: ' + totalScore, W / 2, 44);
        var b = best(), a = average();
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText('Best: ' + (b === null ? '—' : b + ' ms') +
          '    Average: ' + (a === null ? '—' : a + ' ms'), W / 2, H - 36);

        if (paused) overlay('Paused');
      }

      function wrapText(text, x, y, maxWidth, lineHeight) {
        var words = String(text).split(' '), line = '', yy = y;
        for (var i = 0; i < words.length; i++) {
          var test = line ? line + ' ' + words[i] : words[i];
          if (ctx.measureText(test).width > maxWidth && line) {
            ctx.fillText(line, x, yy); line = words[i]; yy += lineHeight;
          } else line = test;
        }
        if (line) ctx.fillText(line, x, yy);
      }

      function overlay(text) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 40px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(text, W / 2, H / 2);
      }

      function beginRound() {
        state = 'waiting';
        lastMs = null;
        setStatus('Round ' + (round + 1) + ' of ' + TOTAL_ROUNDS + ' — wait for green…');
        draw();
        var c = cfg();
        var wait = c.minWait + Math.random() * (c.maxWait - c.minWait);
        schedule(function () {
          state = 'ready';
          readyAt = Date.now();
          beep(880, 90);
          setStatus('CLICK!');
          draw();
          schedule(function () { finishRound(null); }, cfg().windowMs);
        }, wait);
      }

      function finishRound(ms) {
        clearTimer(); timerFn = null;
        lastMs = ms;
        if (ms === null) {
          message = 'No click in time — 0 points this round.';
          beep(180, 200);
        } else {
          results.push(ms);
          var pts = Math.max(10, Math.round(1000 - ms));
          totalScore += pts;
          setScore(totalScore);
          message = '+' + pts + ' points';
          beep(660, 90);
        }
        round++;
        if (round >= TOTAL_ROUNDS) { endGame(); return; }
        state = 'result';
        setStatus(message + ' — next round coming up…');
        draw();
        schedule(beginRound, 1600);
      }

      function endGame() {
        state = 'over';
        running = false;
        var b = best(), a = average();
        message = 'Average ' + (a === null ? '—' : a + ' ms') +
          ' · Best ' + (b === null ? '—' : b + ' ms') + ' · Score ' + totalScore;
        setStatus(message);
        draw();
        if (env.gameOver) env.gameOver('Reaction Time finished! ' + message);
      }

      function press() {
        if (destroyed || paused) return;
        if (state === 'idle' || state === 'over') { start(); return; }
        if (!running) return;
        if (state === 'waiting') {
          clearTimer(); timerFn = null;
          totalScore = Math.max(0, totalScore - 50);
          setScore(totalScore);
          state = 'tooearly';
          beep(160, 220);
          setStatus('Too early! −50 points. Click to retry the round.');
          draw();
        } else if (state === 'ready') {
          finishRound(Math.max(1, Date.now() - readyAt));
        } else if (state === 'tooearly') {
          beginRound();
        } else if (state === 'result') {
          clearTimer(); timerFn = null;
          beginRound();
        }
      }

      function onPointerDown(e) { e.preventDefault(); press(); }
      function onKeyDown(e) {
        if (e.code === 'Space' || e.key === ' ' ||
            e.key === 'ArrowUp' || e.key === 'ArrowDown' ||
            e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
        }
        if ((e.code === 'Space' || e.key === ' ' || e.key === 'Enter') && !e.repeat) press();
      }

      if (canvas.style) canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);

      function start() {
        if (destroyed) return;
        if (running && paused) { resume(); return; }
        if (running) return;
        round = 0; results = []; totalScore = 0; lastMs = null; message = '';
        running = true; paused = false;
        setScore(0);
        beginRound();
      }
      function pause() {
        if (!running || paused) return;
        paused = true;
        if (timerId !== null) {
          timerRemaining = Math.max(0, timerDeadline - Date.now());
          clearTimer();
        }
        if (state === 'ready') readyElapsedAtPause = Date.now() - readyAt;
        setStatus('Paused');
        draw();
      }
      function resume() {
        if (!running || !paused) return;
        paused = false;
        if (state === 'ready') readyAt = Date.now() - readyElapsedAtPause;
        if (timerFn) {
          var fn = timerFn;
          schedule(fn, timerRemaining);
        }
        setStatus(state === 'waiting' ? 'Wait for green…' : 'Go!');
        draw();
      }
      function restart() {
        if (destroyed) return;
        clearTimer(); timerFn = null;
        running = false; paused = false;
        start();
      }
      function setDifficulty(d) {
        if (CONFIG[d]) difficulty = d;
        if (!running) draw();
      }
      function destroy() {
        destroyed = true;
        running = false; paused = false;
        clearTimer(); timerFn = null;
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
      }

      draw(); // idle screen, no auto-start
      setStatus('Reaction Time — press Start. 5 rounds, click when green.');

      return {
        start: start, pause: pause, resume: resume,
        restart: restart, destroy: destroy, setDifficulty: setDifficulty
      };
    }
  };
})();
