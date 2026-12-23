window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['connect-four'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var difficulty = env.difficulty || 'medium';
    var COLS = 7, ROWS = 6;
    var board, score = 0, started = false, paused = false, over = false, destroyed = false;
    var hoverCol = 3, aiTimer = null, winCells = null, lastMove = null;

    function status(t) { if (env.setStatus) env.setStatus(t); }
    function beep(f, d) { if (env.beep) try { env.beep(f, d); } catch (e) {} }
    function addScore(n) { score += n; if (env.addScore) env.addScore(n); else if (env.setScore) env.setScore(score); }
    function emptyBoard() {
      var b = [];
      for (var r = 0; r < ROWS; r++) b.push([0,0,0,0,0,0,0]);
      return b;
    }
    function dropRow(b, col) {
      for (var r = ROWS - 1; r >= 0; r--) if (!b[r][col]) return r;
      return -1;
    }
    function legalCols(b) {
      var out = [];
      for (var c = 0; c < COLS; c++) if (dropRow(b, c) >= 0) out.push(c);
      return out;
    }
    function checkWin(b, who) {
      var dirs = [[0,1],[1,0],[1,1],[1,-1]], r, c, d, i, cells, ok;
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
        if (b[r][c] !== who) continue;
        for (d = 0; d < dirs.length; d++) {
          cells = []; ok = true;
          for (i = 0; i < 4; i++) {
            var rr = r + dirs[d][0] * i, cc = c + dirs[d][1] * i;
            if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || b[rr][cc] !== who) { ok = false; break; }
            cells.push([rr, cc]);
          }
          if (ok) return cells;
        }
      }
      return null;
    }
    function boardFull(b) { return legalCols(b).length === 0; }

    function scoreWindow(win, who) {
      var opp = who === 2 ? 1 : 2, mine = 0, theirs = 0, empty = 0, i;
      for (i = 0; i < 4; i++) {
        if (win[i] === who) mine++;
        else if (win[i] === opp) theirs++;
        else empty++;
      }
      if (mine === 4) return 100000;
      if (mine === 3 && empty === 1) return 120;
      if (mine === 2 && empty === 2) return 12;
      if (theirs === 3 && empty === 1) return -140;
      if (theirs === 2 && empty === 2) return -10;
      return 0;
    }
    function evaluate(b) {
      var s = 0, r, c, i, win;
      for (r = 0; r < ROWS; r++) if (b[r][3] === 2) s += 6; else if (b[r][3] === 1) s -= 6;
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
        if (c + 3 < COLS) { win = [b[r][c], b[r][c+1], b[r][c+2], b[r][c+3]]; s += scoreWindow(win, 2); }
        if (r + 3 < ROWS) { win = [b[r][c], b[r+1][c], b[r+2][c], b[r+3][c]]; s += scoreWindow(win, 2); }
        if (r + 3 < ROWS && c + 3 < COLS) { win = [b[r][c], b[r+1][c+1], b[r+2][c+2], b[r+3][c+3]]; s += scoreWindow(win, 2); }
        if (r - 3 >= 0 && c + 3 < COLS) { win = [b[r][c], b[r-1][c+1], b[r-2][c+2], b[r-3][c+3]]; s += scoreWindow(win, 2); }
      }
      return s;
    }
    function minimax(b, depth, alpha, beta, maximizing) {
      if (checkWin(b, 2)) return 1000000 + depth;
      if (checkWin(b, 1)) return -1000000 - depth;
      var cols = legalCols(b);
      if (!cols.length) return 0;
      if (depth === 0) return evaluate(b);
      var i, col, row, val;
      // Centre-first ordering improves alpha-beta pruning.
      cols.sort(function (a, z) { return Math.abs(a - 3) - Math.abs(z - 3); });
      if (maximizing) {
        val = -Infinity;
        for (i = 0; i < cols.length; i++) {
          col = cols[i]; row = dropRow(b, col); b[row][col] = 2;
          val = Math.max(val, minimax(b, depth - 1, alpha, beta, false));
          b[row][col] = 0;
          alpha = Math.max(alpha, val);
          if (beta <= alpha) break;
        }
        return val;
      }
      val = Infinity;
      for (i = 0; i < cols.length; i++) {
        col = cols[i]; row = dropRow(b, col); b[row][col] = 1;
        val = Math.min(val, minimax(b, depth - 1, alpha, beta, true));
        b[row][col] = 0;
        beta = Math.min(beta, val);
        if (beta <= alpha) break;
      }
      return val;
    }
    function chooseAiCol() {
      var cols = legalCols(board);
      if (!cols.length) return -1;
      if (difficulty === 'easy' && Math.random() < 0.45) {
        return cols[Math.floor(Math.random() * cols.length)];
      }
      var depth = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 5 : 3;
      var best = -Infinity, bestCols = [], i;
      for (i = 0; i < cols.length; i++) {
        var col = cols[i], row = dropRow(board, col);
        board[row][col] = 2;
        var s = minimax(board, depth - 1, -Infinity, Infinity, false);
        board[row][col] = 0;
        if (s > best) { best = s; bestCols = [col]; }
        else if (s === best) bestCols.push(col);
      }
      return bestCols[Math.floor(Math.random() * bestCols.length)];
    }

    function geometry() {
      var pad = 24, top = 56;
      var cw = (W - pad * 2) / COLS, ch = (H - top - pad) / ROWS;
      return { pad: pad, top: top, cw: cw, ch: ch, cell: Math.min(cw, ch) };
    }
    function draw() {
      if (destroyed) return;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
      var g = geometry(), r, c;
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('You: red    AI: yellow    Score: ' + score, W / 2, 26);
      // Hover indicator
      if (started && !paused && !over && !aiTimer) {
        var hx = g.pad + hoverCol * g.cw + g.cw / 2;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(hx - 12, 40); ctx.lineTo(hx + 12, 40); ctx.lineTo(hx, 54);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(g.pad - 8, g.top - 4, W - g.pad * 2 + 16, H - g.top - g.pad + 14, 14);
      else ctx.rect(g.pad - 8, g.top - 4, W - g.pad * 2 + 16, H - g.top - g.pad + 14);
      ctx.fill();
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
        var cx = g.pad + c * g.cw + g.cw / 2, cy = g.top + r * g.ch + g.ch / 2, rad = g.cell * 0.4;
        var v = board[r][c];
        ctx.fillStyle = v === 1 ? '#ef4444' : v === 2 ? '#facc15' : '#e2e8f0';
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
        var isWin = winCells && winCells.some(function (p) { return p[0] === r && p[1] === c; });
        if (isWin || (lastMove && lastMove[0] === r && lastMove[1] === c)) {
          ctx.strokeStyle = isWin ? '#22c55e' : '#ffffff'; ctx.lineWidth = isWin ? 5 : 3;
          ctx.beginPath(); ctx.arc(cx, cy, rad - 2, 0, Math.PI * 2); ctx.stroke();
        }
      }
      if (!started || paused) {
        ctx.fillStyle = 'rgba(15,23,42,0.72)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 36px Arial, sans-serif';
        ctx.fillText(paused ? 'Paused' : 'Connect Four', W / 2, H / 2 - 24);
        ctx.font = '18px Arial, sans-serif';
        ctx.fillText(paused ? 'Press Resume to continue' : 'Press Start — tap a column to drop', W / 2, H / 2 + 22);
      }
    }

    function finish(msg, points) {
      over = true; draw();
      if (points) addScore(points);
      status(msg + ' — total score: ' + score);
      if (env.gameOver) env.gameOver(msg + '. Total score: ' + score);
    }
    function afterMove(who) {
      var win = checkWin(board, who);
      if (win) {
        winCells = win;
        if (who === 1) { beep(880, 180); finish('You connect four and win! +100 points', 100); }
        else { beep(180, 220); finish('AI connects four and wins', 0); }
        return true;
      }
      if (boardFull(board)) { beep(440, 140); finish("It's a draw! +30 points", 30); return true; }
      return false;
    }
    function scheduleAi() {
      clearTimeout(aiTimer);
      aiTimer = setTimeout(function () {
        aiTimer = null;
        if (destroyed || paused || over || !started) return;
        var col = chooseAiCol();
        if (col < 0) return;
        var row = dropRow(board, col);
        board[row][col] = 2; lastMove = [row, col]; beep(300, 70);
        if (!afterMove(2)) { draw(); status('Your turn — tap a column. Score: ' + score); }
      }, 450);
    }
    function playerDrop(col) {
      if (!started || paused || over || destroyed || aiTimer) return;
      var row = dropRow(board, col);
      if (row < 0) { beep(140, 80); status('That column is full — pick another'); return; }
      board[row][col] = 1; lastMove = [row, col]; hoverCol = col; beep(560, 70);
      if (afterMove(1)) return;
      draw(); status('AI is thinking…');
      scheduleAi();
    }
    function resetBoard() {
      clearTimeout(aiTimer); aiTimer = null;
      board = emptyBoard(); over = false; paused = false; winCells = null; lastMove = null; hoverCol = 3;
    }
    function colFromEvent(e) {
      var rect = canvas.getBoundingClientRect(), g = geometry();
      var x = (e.clientX - rect.left) * W / rect.width;
      var c = Math.floor((x - g.pad) / g.cw);
      return Math.max(0, Math.min(COLS - 1, c));
    }
    function onPointerDown(e) { e.preventDefault(); hoverCol = colFromEvent(e); playerDrop(hoverCol); }
    function onPointerMove(e) {
      if (!started || paused || over) return;
      var c = colFromEvent(e);
      if (c !== hoverCol) { hoverCol = c; draw(); }
    }
    function onKey(e) {
      var k = e.key;
      if (['ArrowLeft','ArrowRight','ArrowDown',' '].indexOf(k) >= 0) e.preventDefault();
      if (!started || paused || over) return;
      if (k === 'ArrowLeft') { hoverCol = (hoverCol + COLS - 1) % COLS; draw(); }
      else if (k === 'ArrowRight') { hoverCol = (hoverCol + 1) % COLS; draw(); }
      else if (k === 'ArrowDown' || k === 'Enter' || k === ' ') playerDrop(hoverCol);
      else if (/^[1-7]$/.test(k)) playerDrop(parseInt(k, 10) - 1);
    }

    resetBoard();
    if (env.setScore) env.setScore(0);
    status('Press Start — you are red, AI is yellow (' + difficulty + ')');
    draw();
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.style.touchAction = 'none';

    return {
      start: function () {
        if (destroyed) return;
        if (!started || over) resetBoard();
        started = true; paused = false; draw();
        status('Your turn — tap a column. Score: ' + score);
      },
      pause: function () {
        if (!started || over) return;
        paused = true; clearTimeout(aiTimer); aiTimer = null; draw(); status('Paused');
      },
      resume: function () {
        if (!started || over) return;
        paused = false; draw();
        var reds = 0, yellows = 0, r, c;
        for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
          if (board[r][c] === 1) reds++; else if (board[r][c] === 2) yellows++;
        }
        if (reds > yellows) { status('AI is thinking…'); scheduleAi(); }
        else status('Your turn — tap a column. Score: ' + score);
      },
      restart: function () {
        if (destroyed) return;
        resetBoard(); started = true; draw();
        status('New game — your turn. Score: ' + score);
      },
      setDifficulty: function (d) { difficulty = d; status('AI difficulty: ' + d); },
      destroy: function () {
        destroyed = true; clearTimeout(aiTimer); aiTimer = null;
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
      }
    };
  }
};
