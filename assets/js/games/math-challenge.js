(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  var CONFIG = {
    easy:   { seconds: 60, label: 'Easy' },
    medium: { seconds: 60, label: 'Medium' },
    hard:   { seconds: 45, label: 'Hard' }
  };

  function rand(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  window.PlayArcadeGames['math-challenge'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = CONFIG[env.difficulty] ? env.difficulty : 'easy';
      var state = 'idle'; // idle | playing | paused | over
      var score = 0, streak = 0, bestStreak = 0, correct = 0, answered = 0;
      var timeLeft = CONFIG[difficulty].seconds, totalTime = timeLeft;
      var question = null, input = '', feedback = '', feedbackGood = true;
      var timerId = null, lastTick = 0, destroyed = false;
      var choiceRects = [];

      if (canvas.style) canvas.style.touchAction = 'none';

      function makeQuestion() {
        var a, b, text, answer, op;
        if (difficulty === 'easy') {
          op = ['+', '-', '×'][rand(0, 2)];
          if (op === '+') { a = rand(2, 20); b = rand(2, 20); answer = a + b; }
          else if (op === '-') { a = rand(5, 25); b = rand(1, a); answer = a - b; }
          else { a = rand(2, 6); b = rand(2, 9); answer = a * b; }
          text = a + ' ' + op + ' ' + b;
        } else if (difficulty === 'medium') {
          op = ['+', '-', '×', '÷'][rand(0, 3)];
          if (op === '+') { a = rand(15, 99); b = rand(15, 99); answer = a + b; }
          else if (op === '-') { a = rand(30, 120); b = rand(10, a); answer = a - b; }
          else if (op === '×') { a = rand(3, 12); b = rand(3, 12); answer = a * b; }
          else { b = rand(2, 12); answer = rand(2, 12); a = b * answer; }
          text = a + ' ' + op + ' ' + b;
        } else {
          var kind = rand(0, 4);
          if (kind === 0) { a = rand(120, 499); b = rand(120, 499); text = a + ' + ' + b; answer = a + b; }
          else if (kind === 1) { a = rand(200, 600); b = rand(50, a - 1); text = a + ' - ' + b; answer = a - b; }
          else if (kind === 2) { a = rand(12, 39); b = rand(3, 9); text = a + ' × ' + b; answer = a * b; }
          else if (kind === 3) { b = rand(3, 15); answer = rand(6, 25); a = b * answer; text = a + ' ÷ ' + b; }
          else { a = rand(4, 15); b = rand(3, 12); var c = rand(2, 9); text = '(' + a + ' + ' + b + ') × ' + c; answer = (a + b) * c; }
        }
        // Build 3 plausible wrong choices.
        var choices = [answer], guard = 0;
        while (choices.length < 4 && guard++ < 100) {
          var delta = [1, -1, 2, -2, 10, -10, rand(3, 12), -rand(3, 12)][rand(0, 7)];
          var cand = answer + delta;
          if (cand >= 0 && choices.indexOf(cand) === -1) choices.push(cand);
        }
        while (choices.length < 4) choices.push(answer + choices.length * 7);
        question = { text: text, answer: answer, choices: shuffle(choices) };
        input = '';
      }

      function reset() {
        score = 0; streak = 0; bestStreak = 0; correct = 0; answered = 0;
        totalTime = CONFIG[difficulty].seconds; timeLeft = totalTime;
        feedback = ''; env.setScore(0);
        makeQuestion();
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

      function draw() {
        if (destroyed) return;
        ctx.clearRect(0, 0, W, H);
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#111827'); bg.addColorStop(1, '#312e81');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('Math Challenge', 18, 28);
        ctx.textAlign = 'right'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#a5b4fc';
        ctx.fillText(CONFIG[difficulty].label, W - 18, 28);

        // stats row
        ctx.textAlign = 'left'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = '#fbbf24';
        ctx.fillText('Score ' + score, 18, 62);
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('Streak ' + streak + (streak >= 3 ? ' 🔥' : ''), 150, 62);
        ctx.fillStyle = '#6ee7b7'; ctx.textAlign = 'right';
        ctx.fillText(correct + '/' + answered + ' correct', W - 18, 62);

        // timer bar
        var frac = Math.max(0, timeLeft / totalTime);
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        roundRect(18, 80, W - 36, 14, 7); ctx.fill();
        ctx.fillStyle = timeLeft <= 10 ? '#ef4444' : '#22c55e';
        if (frac > 0) { roundRect(18, 80, (W - 36) * frac, 14, 7); ctx.fill(); }
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(Math.ceil(timeLeft) + 's', W / 2, 87);

        if (!question) makeQuestion();

        // question card
        ctx.fillStyle = '#f8fafc';
        roundRect(60, 112, W - 120, 104, 16); ctx.fill();
        ctx.fillStyle = '#1e1b4b'; ctx.font = 'bold 46px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(question.text + ' = ?', W / 2, 156);
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.fillStyle = input ? '#2563eb' : '#94a3b8';
        ctx.fillText(input ? input : 'type answer + Enter', W / 2, 196);

        // feedback
        ctx.font = 'bold 17px system-ui, sans-serif';
        ctx.fillStyle = feedbackGood ? '#4ade80' : '#f87171';
        ctx.fillText(feedback, W / 2, 238);

        // choice buttons (2 x 2)
        choiceRects = [];
        var bw = 196, bh = 62, gap = 16, x0 = (W - bw * 2 - gap) / 2, y0 = 262;
        question.choices.forEach(function (choice, i) {
          var x = x0 + (i % 2) * (bw + gap), y = y0 + Math.floor(i / 2) * (bh + gap);
          choiceRects.push({ x: x, y: y, w: bw, h: bh, value: choice });
          ctx.fillStyle = state === 'playing' ? '#4338ca' : '#3730a3';
          roundRect(x, y, bw, bh, 14); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
          roundRect(x, y, bw, bh, 14); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(String(choice), x + bw / 2, y + bh / 2 + 1);
        });

        ctx.fillStyle = '#c7d2fe'; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
        var foot = state === 'idle' ? 'Press Start — answer as many as you can!' :
                   state === 'paused' ? 'Paused — press Resume.' :
                   state === 'over' ? 'Time up!' :
                   'Click an answer, or type it and press Enter. Wrong = -3s.';
        ctx.fillText(foot, W / 2, H - 18);
      }

      function submit(value) {
        if (state !== 'playing' || value === null || value === undefined || value === '') return;
        var num = Number(value);
        if (isNaN(num)) return;
        answered++;
        if (num === question.answer) {
          correct++; streak++; bestStreak = Math.max(bestStreak, streak);
          var pts = 10 + Math.min(streak - 1, 5) * 2;
          score += pts; env.addScore(pts);
          feedback = 'Correct! +' + pts; feedbackGood = true;
          env.beep(880, 90);
          env.setStatus('Correct! Streak ' + streak + ' · Score ' + score);
        } else {
          streak = 0;
          timeLeft = Math.max(0, timeLeft - 3);
          feedback = 'Wrong — answer was ' + question.answer + ' (-3s)'; feedbackGood = false;
          env.beep(200, 140);
          env.setStatus('Wrong. Answer was ' + question.answer + '.');
          if (timeLeft <= 0) { draw(); finish(); return; }
        }
        makeQuestion();
        draw();
      }

      function finish() {
        if (state === 'over') return;
        state = 'over'; stopTimer(); draw();
        env.beep(520, 250);
        env.gameOver('Time up! Score: ' + score + ' · ' + correct + '/' + answered +
          ' correct · Best streak: ' + bestStreak);
      }

      function tick() {
        var now = Date.now();
        var dt = (now - lastTick) / 1000;
        lastTick = now;
        if (state !== 'playing') return;
        timeLeft -= dt;
        if (timeLeft <= 0) { timeLeft = 0; draw(); finish(); return; }
        draw();
      }
      function startTimer() { stopTimer(); lastTick = Date.now(); timerId = setInterval(tick, 100); }
      function stopTimer() { if (timerId !== null) { clearInterval(timerId); timerId = null; } }

      function canvasPos(e) {
        var rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) * (W / rect.width),
          y: (e.clientY - rect.top) * (H / rect.height)
        };
      }
      function onPointerDown(e) {
        if (state !== 'playing') return;
        e.preventDefault();
        var p = canvasPos(e);
        for (var i = 0; i < choiceRects.length; i++) {
          var r = choiceRects[i];
          if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
            submit(r.value); return;
          }
        }
      }

      function onKeyDown(e) {
        if (state !== 'playing') return;
        var k = e.key;
        if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') {
          e.preventDefault();
          if (k === ' ' && input) submit(input);
          return;
        }
        if (/^[0-9]$/.test(k)) { if (input.length < 8) input += k; draw(); }
        else if (k === '-' && input === '') { input = '-'; draw(); }
        else if (k === 'Backspace') { e.preventDefault(); input = input.slice(0, -1); draw(); }
        else if (k === 'Enter') { e.preventDefault(); if (input && input !== '-') submit(input); }
        else if (k === 'Escape') { input = ''; draw(); }
      }

      function begin() {
        reset(); state = 'playing';
        env.setStatus('Go! ' + totalTime + ' seconds on the clock.');
        startTimer(); draw();
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);

      reset();
      env.setStatus('Math Challenge ready — press Start.');
      draw();

      return {
        start: function () {
          if (destroyed) return;
          if (state === 'paused') { state = 'playing'; startTimer(); env.setStatus('Resumed.'); draw(); }
          else if (state !== 'playing') begin();
        },
        pause: function () {
          if (state !== 'playing') return;
          state = 'paused'; stopTimer(); env.setStatus('Paused.'); draw();
        },
        resume: function () {
          if (state !== 'paused') return;
          state = 'playing'; startTimer(); env.setStatus('Resumed.'); draw();
        },
        restart: function () { if (!destroyed) begin(); },
        setDifficulty: function (d) {
          if (!CONFIG[d] || destroyed) return;
          difficulty = d; state = 'idle'; stopTimer(); reset();
          env.setStatus('Math Challenge (' + d + ') ready — press Start.');
          draw();
        },
        destroy: function () {
          destroyed = true; stopTimer();
          canvas.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('keydown', onKeyDown);
        }
      };
    }
  };
})();
