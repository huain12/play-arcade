/* Rock Paper Scissors — PlayArcadeGames module. Vanilla JS, canvas only.
   First to 5 round wins. Difficulty: easy = forgiving AI, medium = random,
   hard = AI that learns your favourite move and counters it. */
(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  window.PlayArcadeGames['rock-paper-scissors'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx;
      var W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'medium';
      var TARGET = 5;

      var CHOICES = [
        { id: 'rock',     label: 'Rock',     icon: '✊', beats: 'scissors' },
        { id: 'paper',    label: 'Paper',    icon: '✋', beats: 'rock' },
        { id: 'scissors', label: 'Scissors', icon: '✌️', beats: 'paper' }
      ];
      // Choice buttons along the bottom.
      var BUTTONS = CHOICES.map(function (c, i) {
        return { choice: c, x: 24 + i * 152, y: 352, w: 136, h: 104 };
      });

      var state = 'idle'; // idle | choosing | reveal | over
      var running = false, paused = false, destroyed = false;
      var playerWins = 0, cpuWins = 0, draws = 0, round = 0, score = 0;
      var playerPick = null, cpuPick = null, resultText = '';
      var history = []; // player's past picks, for the hard AI

      // Single pausable timer for the reveal pause.
      var timerId = null, timerFn = null, timerDeadline = 0, timerRemaining = 0;

      function beep(f, d) { if (env.beep) env.beep(f, d); }
      function setStatus(t) { if (env.setStatus) env.setStatus(t); }
      function byId(id) {
        for (var i = 0; i < CHOICES.length; i++) if (CHOICES[i].id === id) return CHOICES[i];
        return CHOICES[0];
      }
      function counterOf(id) { // the choice that beats id
        for (var i = 0; i < CHOICES.length; i++) if (CHOICES[i].beats === id) return CHOICES[i];
        return CHOICES[0];
      }
      function victimOf(id) { return byId(byId(id).beats); } // the choice id beats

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

      function cpuChoose() {
        var roll = Math.random();
        if (difficulty === 'easy') {
          // Forgiving: often plays the move your pick beats.
          if (roll < 0.45) return victimOf(playerPick.id);
          return CHOICES[Math.floor(Math.random() * 3)];
        }
        if (difficulty === 'hard' && history.length >= 2 && roll < 0.78) {
          // Predict your next move: your most frequent pick so far
          // (ties broken towards your most recent pick), then counter it.
          var counts = { rock: 0, paper: 0, scissors: 0 };
          history.forEach(function (id) { counts[id]++; });
          var predicted = history[history.length - 1];
          CHOICES.forEach(function (c) {
            if (counts[c.id] > counts[predicted]) predicted = c.id;
          });
          return counterOf(predicted);
        }
        return CHOICES[Math.floor(Math.random() * 3)];
      }

      function draw() {
        var grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#312e81');
        grad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.fillText('Rock · Paper · Scissors', W / 2, 40);
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillStyle = '#c7d2fe';
        ctx.fillText('First to ' + TARGET + ' wins' +
          (round ? ' · Round ' + round : '') +
          (draws ? ' · Draws ' + draws : ''), W / 2, 64);

        drawSide(W * 0.27, 'You', playerWins, '#22c55e',
          state === 'choosing' ? '?' : playerPick ? playerPick.icon : '·');
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.fillText('VS', W / 2, 190);
        drawSide(W * 0.73, 'Computer', cpuWins, '#ef4444',
          state === 'choosing' ? '?' : cpuPick ? cpuPick.icon : '·');

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 22px system-ui, sans-serif';
        var mid = state === 'idle' ? 'Press Start to play'
          : state === 'choosing' ? 'Pick your move!'
          : resultText;
        ctx.fillText(mid, W / 2, 322);

        // Buttons
        BUTTONS.forEach(function (b) {
          var active = state === 'choosing' && !paused;
          var picked = playerPick && playerPick.id === b.choice.id &&
            (state === 'reveal' || state === 'over');
          ctx.fillStyle = picked ? '#facc15' : active ? '#4338ca' : '#3730a3';
          roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill();
          ctx.strokeStyle = picked ? '#fff' : 'rgba(255,255,255,0.35)';
          ctx.lineWidth = picked ? 3 : 1.5;
          roundRect(b.x, b.y, b.w, b.h, 14); ctx.stroke();
          ctx.globalAlpha = active || picked ? 1 : 0.55;
          ctx.font = '44px system-ui, sans-serif';
          ctx.fillText(b.choice.icon, b.x + b.w / 2, b.y + 52);
          ctx.fillStyle = picked ? '#1e1b4b' : '#fff';
          ctx.font = 'bold 17px system-ui, sans-serif';
          ctx.fillText(b.choice.label, b.x + b.w / 2, b.y + 84);
          ctx.globalAlpha = 1;
        });

        if (state === 'over') {
          ctx.fillStyle = 'rgba(15,23,42,0.45)';
          ctx.fillRect(0, 0, W, 340);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 40px system-ui, sans-serif';
          ctx.fillText(playerWins >= TARGET ? '🏆 You win!' : 'Computer wins', W / 2, 160);
          ctx.font = '19px system-ui, sans-serif';
          ctx.fillText(playerWins + ' – ' + cpuWins + ' · Score ' + score, W / 2, 196);
          ctx.font = '16px system-ui, sans-serif';
          ctx.fillText('Press Restart for a rematch.', W / 2, 226);
        }
        if (paused) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 40px system-ui, sans-serif';
          ctx.fillText('Paused', W / 2, H / 2);
        }
      }

      function drawSide(cx, label, wins, color, icon) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath(); ctx.arc(cx, 172, 62, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, 172, 62, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '58px system-ui, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(icon, cx, 194);
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.fillText(label, cx, 262);
        // Win pips
        for (var i = 0; i < TARGET; i++) {
          ctx.beginPath();
          ctx.arc(cx - (TARGET - 1) * 13 + i * 26, 284, 8, 0, Math.PI * 2);
          ctx.fillStyle = i < wins ? color : 'rgba(255,255,255,0.22)';
          ctx.fill();
        }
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

      function updateScore() {
        score = playerWins * 100 + draws * 10;
        if (env.setScore) env.setScore(score);
      }

      function choose(choice) {
        if (!running || paused || state !== 'choosing') return;
        playerPick = choice;
        cpuPick = cpuChoose(); // uses history before this pick is recorded
        history.push(choice.id);
        round++;
        state = 'reveal';

        if (playerPick.id === cpuPick.id) {
          draws++;
          resultText = 'Draw! Both picked ' + playerPick.label + '.';
          beep(440, 120);
        } else if (playerPick.beats === cpuPick.id) {
          playerWins++;
          resultText = playerPick.label + ' beats ' + cpuPick.label + ' — you win the round!';
          beep(880, 130);
        } else {
          cpuWins++;
          resultText = cpuPick.label + ' beats ' + playerPick.label + ' — computer takes it.';
          beep(220, 180);
        }
        updateScore();
        setStatus(resultText + ' (' + playerWins + '–' + cpuWins + ')');
        draw();

        schedule(function () {
          if (playerWins >= TARGET || cpuWins >= TARGET) endGame();
          else {
            state = 'choosing';
            playerPick = null; cpuPick = null;
            setStatus('Round ' + (round + 1) + ' — pick your move.');
            draw();
          }
        }, 1500);
      }

      function endGame() {
        state = 'over';
        running = false;
        var won = playerWins >= TARGET;
        setStatus(won ? 'You win the match ' + playerWins + '–' + cpuWins + '!'
                      : 'Computer wins the match ' + cpuWins + '–' + playerWins + '.');
        draw();
        if (env.gameOver) env.gameOver(won
          ? 'You won Rock Paper Scissors ' + playerWins + '–' + cpuWins + '! Score ' + score + '.'
          : 'Computer won Rock Paper Scissors ' + cpuWins + '–' + playerWins + '. Score ' + score + '.');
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
        if (state !== 'choosing' || paused) return;
        var p = pointerPos(e);
        for (var i = 0; i < BUTTONS.length; i++) {
          var b = BUTTONS[i];
          if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
            choose(b.choice);
            return;
          }
        }
      }
      function onKeyDown(e) {
        if (e.code === 'Space' || e.key === ' ' ||
            e.key.indexOf('Arrow') === 0) e.preventDefault();
        if (e.repeat) return;
        var k = e.key.toLowerCase();
        if (k === '1' || k === 'r') choose(CHOICES[0]);
        else if (k === '2' || k === 'p') choose(CHOICES[1]);
        else if (k === '3' || k === 's') choose(CHOICES[2]);
        else if ((e.code === 'Space' || e.key === ' ') &&
                 (state === 'idle' || state === 'over')) start();
      }

      if (canvas.style) canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);

      function reset() {
        playerWins = 0; cpuWins = 0; draws = 0; round = 0; score = 0;
        playerPick = null; cpuPick = null; resultText = '';
        history = [];
        if (env.setScore) env.setScore(0);
      }
      function start() {
        if (destroyed) return;
        if (running && paused) { resume(); return; }
        if (running) return;
        clearTimer(); timerFn = null;
        reset();
        state = 'choosing';
        running = true; paused = false;
        setStatus('First to ' + TARGET + ' — pick Rock, Paper or Scissors.');
        draw();
      }
      function pause() {
        if (!running || paused) return;
        paused = true;
        if (timerId !== null) {
          timerRemaining = Math.max(0, timerDeadline - Date.now());
          clearTimer();
        }
        setStatus('Paused');
        draw();
      }
      function resume() {
        if (!running || !paused) return;
        paused = false;
        if (timerFn) schedule(timerFn, timerRemaining);
        setStatus(state === 'choosing' ? 'Pick your move!' : resultText);
        draw();
      }
      function restart() {
        if (destroyed) return;
        clearTimer(); timerFn = null;
        running = false; paused = false;
        start();
      }
      function setDifficulty(d) {
        if (d === 'easy' || d === 'medium' || d === 'hard') difficulty = d;
        if (!running) draw();
      }
      function destroy() {
        destroyed = true;
        running = false; paused = false;
        clearTimer(); timerFn = null;
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
      }

      reset();
      draw(); // idle screen, no auto-start
      setStatus('Rock Paper Scissors — press Start. First to ' + TARGET + ' wins.');

      return {
        start: start, pause: pause, resume: resume,
        restart: restart, destroy: destroy, setDifficulty: setDifficulty
      };
    }
  };
})();
