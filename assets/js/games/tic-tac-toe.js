window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['tic-tac-toe'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var difficulty = env.difficulty || 'medium';
    var board, score = 0, started = false, paused = false, over = false, destroyed = false;
    var cursor = 4, aiTimer = null, winLine = null;
    var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

    function status(t) { if (env.setStatus) env.setStatus(t); }
    function beep(f, d) { if (env.beep) try { env.beep(f, d); } catch (e) {} }
    function setScore(n) { score = n; if (env.setScore) env.setScore(score); }
    function addScore(n) { score += n; if (env.addScore) env.addScore(n); else if (env.setScore) env.setScore(score); }

    function winner(b) {
      for (var i = 0; i < LINES.length; i++) {
        var L = LINES[i];
        if (b[L[0]] && b[L[0]] === b[L[1]] && b[L[1]] === b[L[2]]) return { who: b[L[0]], line: L };
      }
      return b.every(function (v) { return v; }) ? { who: 'draw', line: null } : null;
    }
    function emptyCells(b) { var out = []; for (var i = 0; i < 9; i++) if (!b[i]) out.push(i); return out; }

    function minimax(b, isMax) {
      var w = winner(b);
      if (w) return w.who === 'O' ? 10 : w.who === 'X' ? -10 : 0;
      var cells = emptyCells(b), best = isMax ? -Infinity : Infinity, i, s;
      for (i = 0; i < cells.length; i++) {
        b[cells[i]] = isMax ? 'O' : 'X';
        s = minimax(b, !isMax);
        b[cells[i]] = '';
        best = isMax ? Math.max(best, s) : Math.min(best, s);
      }
      return best;
    }
    function findWinningMove(who) {
      var cells = emptyCells(board);
      for (var i = 0; i < cells.length; i++) {
        board[cells[i]] = who;
        var w = winner(board);
        board[cells[i]] = '';
        if (w && w.who === who) return cells[i];
      }
      return -1;
    }
    function chooseAiMove() {
      var cells = emptyCells(board);
      if (!cells.length) return -1;
      if (difficulty === 'easy') return cells[Math.floor(Math.random() * cells.length)];
      if (difficulty === 'medium') {
        var win = findWinningMove('O'); if (win >= 0) return win;
        var block = findWinningMove('X'); if (block >= 0) return block;
        if (!board[4]) return 4;
        return cells[Math.floor(Math.random() * cells.length)];
      }
      var bestScore = -Infinity, best = cells[0];
      for (var i = 0; i < cells.length; i++) {
        board[cells[i]] = 'O';
        var s = minimax(board, false);
        board[cells[i]] = '';
        if (s > bestScore) { bestScore = s; best = cells[i]; }
      }
      return best;
    }

    function draw() {
      if (destroyed) return;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, W, H);
      var pad = 40, size = (W - pad * 2) / 3;
      ctx.lineCap = 'round';
      for (var i = 0; i < 9; i++) {
        var x = pad + (i % 3) * size, y = pad + Math.floor(i / 3) * size;
        ctx.fillStyle = (winLine && winLine.indexOf(i) >= 0) ? '#14532d' : '#334155';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x + 5, y + 5, size - 10, size - 10, 14); else ctx.rect(x + 5, y + 5, size - 10, size - 10);
        ctx.fill();
        if (started && !over && i === cursor) {
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x + 8, y + 8, size - 16, size - 16, 12); else ctx.rect(x + 8, y + 8, size - 16, size - 16);
          ctx.stroke();
        }
        var cx = x + size / 2, cy = y + size / 2, r = size * 0.28;
        if (board[i] === 'X') {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
          ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
          ctx.stroke();
        } else if (board[i] === 'O') {
          ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 12;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        }
      }
      if (!started || paused) {
        ctx.fillStyle = 'rgba(15,23,42,0.72)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold 38px Arial, sans-serif';
        ctx.fillText(paused ? 'Paused' : 'Tic Tac Toe', W / 2, H / 2 - 22);
        ctx.font = '19px Arial, sans-serif';
        ctx.fillText(paused ? 'Press Resume to continue' : 'Press Start — you are X', W / 2, H / 2 + 24);
      }
    }

    function finish(w) {
      over = true; winLine = w.line; draw();
      var msg;
      if (w.who === 'X') { addScore(100); msg = 'You win! +100 points'; beep(880, 180); }
      else if (w.who === 'O') { msg = 'AI wins this round'; beep(180, 220); }
      else { addScore(30); msg = "It's a draw! +30 points"; beep(440, 140); }
      status(msg + ' — total score: ' + score);
      if (env.gameOver) env.gameOver(msg + '. Total score: ' + score);
    }

    function scheduleAi() {
      clearTimeout(aiTimer);
      aiTimer = setTimeout(function () {
        aiTimer = null;
        if (destroyed || paused || over || !started) return;
        var m = chooseAiMove();
        if (m >= 0) { board[m] = 'O'; beep(300, 70); }
        var w = winner(board);
        if (w) finish(w); else { draw(); status('Your turn (X) — score: ' + score); }
      }, 420);
    }

    function playerMove(i) {
      if (!started || paused || over || destroyed || board[i]) return;
      if (aiTimer) return; // AI is thinking
      board[i] = 'X'; cursor = i; beep(600, 70);
      var w = winner(board);
      if (w) { finish(w); return; }
      draw(); status('AI is thinking…');
      scheduleAi();
    }

    function resetBoard() {
      clearTimeout(aiTimer); aiTimer = null;
      board = ['','','','','','','','','']; over = false; winLine = null; cursor = 4; paused = false;
    }

    function cellFromEvent(e) {
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * W / rect.width;
      var y = (e.clientY - rect.top) * H / rect.height;
      var pad = 40, size = (W - pad * 2) / 3;
      var c = Math.floor((x - pad) / size), r = Math.floor((y - pad) / size);
      if (c < 0 || c > 2 || r < 0 || r > 2) return -1;
      return r * 3 + c;
    }
    function onPointer(e) {
      e.preventDefault();
      var i = cellFromEvent(e);
      if (i >= 0) playerMove(i);
    }
    function onKey(e) {
      var k = e.key;
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].indexOf(k) >= 0) e.preventDefault();
      if (!started || paused || over) return;
      if (k === 'ArrowLeft') cursor = cursor % 3 === 0 ? cursor + 2 : cursor - 1;
      else if (k === 'ArrowRight') cursor = cursor % 3 === 2 ? cursor - 2 : cursor + 1;
      else if (k === 'ArrowUp') cursor = cursor < 3 ? cursor + 6 : cursor - 3;
      else if (k === 'ArrowDown') cursor = cursor > 5 ? cursor - 6 : cursor + 3;
      else if (k === 'Enter' || k === ' ') { playerMove(cursor); return; }
      else return;
      draw();
    }

    resetBoard(); setScore(0);
    status('Press Start — you are X, AI is O (' + difficulty + ')');
    draw();
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.style.touchAction = 'none';

    return {
      start: function () {
        if (destroyed) return;
        if (!started || over) resetBoard();
        started = true; paused = false; draw();
        status('Your turn (X) — score: ' + score);
      },
      pause: function () {
        if (!started || over) return;
        paused = true; clearTimeout(aiTimer); aiTimer = null; draw(); status('Paused');
      },
      resume: function () {
        if (!started || over) return;
        paused = false; draw();
        var xs = board.filter(function (v) { return v === 'X'; }).length;
        var os = board.filter(function (v) { return v === 'O'; }).length;
        if (xs > os) { status('AI is thinking…'); scheduleAi(); }
        else status('Your turn (X) — score: ' + score);
      },
      restart: function () {
        if (destroyed) return;
        resetBoard(); started = true; draw();
        status('New round — your turn (X), score: ' + score);
      },
      setDifficulty: function (d) { difficulty = d; status('AI difficulty: ' + d); },
      destroy: function () {
        destroyed = true; clearTimeout(aiTimer); aiTimer = null;
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointer);
      }
    };
  }
};
