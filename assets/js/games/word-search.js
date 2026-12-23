(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  var POOL = [
    'APPLE', 'BANANA', 'ORANGE', 'GRAPE', 'LEMON', 'MANGO', 'PEACH', 'MELON',
    'TIGER', 'LION', 'ZEBRA', 'PANDA', 'KOALA', 'HORSE', 'SHEEP', 'GOOSE',
    'OCEAN', 'RIVER', 'LAKE', 'BEACH', 'ISLAND', 'FOREST', 'DESERT', 'MOUNT',
    'PIANO', 'GUITAR', 'VIOLIN', 'DRUMS', 'FLUTE', 'TRUMPET', 'BANJO',
    'ROCKET', 'PLANET', 'COMET', 'ASTRO', 'ORBIT', 'LUNAR', 'SOLAR', 'STAR',
    'CASTLE', 'BRIDGE', 'TOWER', 'GARDEN', 'MARKET', 'SCHOOL', 'MUSEUM',
    'WINTER', 'SUMMER', 'SPRING', 'AUTUMN', 'RAINY', 'SUNNY', 'CLOUD', 'STORM',
    'PURPLE', 'YELLOW', 'SILVER', 'GOLDEN', 'CRIMSON', 'AZURE', 'IVORY',
    'PUZZLE', 'CANDLE', 'MIRROR', 'WINDOW', 'BASKET', 'HAMMER', 'NEEDLE'
  ];
  var COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316', '#84cc16'];
  var CONFIG = {
    easy:   { size: 8,  count: 5, dirs: [[1, 0], [0, 1]] },
    medium: { size: 10, count: 7, dirs: [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]] },
    hard:   { size: 12, count: 9, dirs: [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, 1], [1, -1], [-1, -1]] }
  };

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function key(x, y) { return x + ',' + y; }

  window.PlayArcadeGames['word-search'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = CONFIG[env.difficulty] ? env.difficulty : 'easy';
      var state = 'idle'; // idle | playing | paused | over
      var grid = [], words = [], found = {}, foundCells = {};
      var score = 0, elapsed = 0, timerId = null, destroyed = false;
      var selStart = null, selEnd = null, dragging = false, pendingAnchor = null;
      var cursor = { x: 0, y: 0 }, message = 'Press Start, then drag across a word.';
      var GX = 14, GY = 58, GSIZE = 336; // grid box; word list sits to the right

      if (canvas.style) canvas.style.touchAction = 'none';

      function cfg() { return CONFIG[difficulty]; }
      function cellSize() { return GSIZE / cfg().size; }

      function generate() {
        var c = cfg(), n = c.size, i, j;
        grid = []; words = []; found = {}; foundCells = {};
        for (i = 0; i < n; i++) { grid.push([]); for (j = 0; j < n; j++) grid[i].push(''); }
        var candidates = shuffle(POOL.filter(function (w) { return w.length <= n; }).slice());
        for (var ci = 0; ci < candidates.length && words.length < c.count; ci++) {
          var word = candidates[ci], placed = false;
          for (var attempt = 0; attempt < 300 && !placed; attempt++) {
            var d = c.dirs[Math.floor(Math.random() * c.dirs.length)];
            var sx = Math.floor(Math.random() * n), sy = Math.floor(Math.random() * n);
            var ex = sx + d[0] * (word.length - 1), ey = sy + d[1] * (word.length - 1);
            if (ex < 0 || ey < 0 || ex >= n || ey >= n) continue;
            var ok = true;
            for (i = 0; i < word.length; i++) {
              var ch = grid[sy + d[1] * i][sx + d[0] * i];
              if (ch && ch !== word[i]) { ok = false; break; }
            }
            if (!ok) continue;
            for (i = 0; i < word.length; i++) grid[sy + d[1] * i][sx + d[0] * i] = word[i];
            words.push(word); placed = true;
          }
        }
        var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        for (i = 0; i < n; i++) for (j = 0; j < n; j++)
          if (!grid[i][j]) grid[i][j] = letters[Math.floor(Math.random() * 26)];
        selStart = selEnd = pendingAnchor = null; dragging = false;
        cursor = { x: 0, y: 0 }; elapsed = 0; score = 0;
        env.setScore(0);
      }

      function foundCount() { return Object.keys(found).length; }
      function fmtTime(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

      function draw() {
        if (destroyed) return;
        var n = cfg().size, cs = cellSize(), i, j;
        ctx.clearRect(0, 0, W, H);
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('Word Search', 14, 26);
        ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#fbbf24'; ctx.textAlign = 'right';
        ctx.fillText(fmtTime(elapsed) + '   ' + foundCount() + '/' + words.length, W - 14, 26);

        // grid background
        ctx.fillStyle = '#f8fafc';
        roundRect(GX - 4, GY - 4, GSIZE + 8, GSIZE + 8, 10); ctx.fill();

        // found highlights
        for (var k in foundCells) {
          var p = k.split(','), fx = +p[0], fy = +p[1];
          ctx.fillStyle = foundCells[k];
          roundRect(GX + fx * cs + 1.5, GY + fy * cs + 1.5, cs - 3, cs - 3, 5); ctx.fill();
        }
        // current selection
        var sel = selectionCells();
        ctx.fillStyle = 'rgba(59,130,246,0.45)';
        sel.forEach(function (c) {
          roundRect(GX + c.x * cs + 1.5, GY + c.y * cs + 1.5, cs - 3, cs - 3, 5); ctx.fill();
        });
        // keyboard cursor
        if (state === 'playing') {
          ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.5;
          roundRect(GX + cursor.x * cs + 1, GY + cursor.y * cs + 1, cs - 2, cs - 2, 5); ctx.stroke();
        }
        // letters
        ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center';
        ctx.font = 'bold ' + Math.floor(cs * 0.52) + 'px system-ui, sans-serif';
        for (i = 0; i < n; i++) for (j = 0; j < n; j++)
          ctx.fillText(grid[i][j], GX + j * cs + cs / 2, GY + i * cs + cs / 2 + 1);

        // word list
        var lx = GX + GSIZE + 18;
        ctx.textAlign = 'left'; ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText('FIND:', lx, GY + 6);
        words.forEach(function (w, idx) {
          var y = GY + 34 + idx * 34;
          ctx.font = 'bold 15px system-ui, sans-serif';
          ctx.fillStyle = found[w] ? '#475569' : '#f1f5f9';
          ctx.fillText(w, lx, y);
          if (found[w]) {
            ctx.strokeStyle = COLORS[idx % COLORS.length]; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(lx - 2, y); ctx.lineTo(lx + ctx.measureText(w).width + 2, y); ctx.stroke();
          }
        });

        // footer message
        ctx.fillStyle = '#cbd5e1'; ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center';
        var foot = state === 'idle' ? 'Press Start to play.' :
                   state === 'paused' ? 'Paused — press Resume.' :
                   state === 'over' ? 'All words found!' : message;
        ctx.fillText(foot, W / 2, H - 34);
        ctx.fillStyle = '#64748b'; ctx.font = '12px system-ui, sans-serif';
        ctx.fillText('Drag / click-click / arrows + Space to select a straight line', W / 2, H - 14);
      }

      function roundRect(x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }

      // Snap selEnd to the nearest of 8 straight directions from selStart.
      function snappedEnd() {
        if (!selStart || !selEnd) return null;
        var dx = selEnd.x - selStart.x, dy = selEnd.y - selStart.y;
        if (dx === 0 && dy === 0) return { x: selStart.x, y: selStart.y };
        var angle = Math.atan2(dy, dx);
        var step = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
        var ux = Math.round(Math.cos(step)), uy = Math.round(Math.sin(step));
        var len = Math.round(dx * ux + dy * uy);
        var n = cfg().size;
        // Clamp length so the end cell stays inside the grid on both axes.
        var maxLen = n - 1;
        if (ux > 0) maxLen = Math.min(maxLen, n - 1 - selStart.x);
        if (ux < 0) maxLen = Math.min(maxLen, selStart.x);
        if (uy > 0) maxLen = Math.min(maxLen, n - 1 - selStart.y);
        if (uy < 0) maxLen = Math.min(maxLen, selStart.y);
        len = Math.max(0, Math.min(len, maxLen));
        return { x: selStart.x + ux * len, y: selStart.y + uy * len, ux: ux, uy: uy, len: len };
      }

      function selectionCells() {
        var e = snappedEnd();
        if (!e) return [];
        var cells = [], ux = e.ux || 0, uy = e.uy || 0, len = e.len || 0;
        for (var i = 0; i <= len; i++) cells.push({ x: selStart.x + ux * i, y: selStart.y + uy * i });
        return cells;
      }

      function evaluateSelection() {
        var cells = selectionCells();
        if (cells.length < 2) return false;
        var text = cells.map(function (c) { return grid[c.y][c.x]; }).join('');
        var reversed = text.split('').reverse().join('');
        var hit = null;
        words.forEach(function (w) { if (!found[w] && (w === text || w === reversed)) hit = w; });
        if (hit) {
          found[hit] = true;
          var color = COLORS[words.indexOf(hit) % COLORS.length];
          cells.forEach(function (c) { foundCells[key(c.x, c.y)] = color; });
          var pts = hit.length * 10;
          score += pts; env.addScore(pts);
          message = 'Found ' + hit + '! +' + pts;
          env.setStatus(message + '  (' + foundCount() + '/' + words.length + ')');
          env.beep(880, 120);
          if (foundCount() === words.length) {
            var bonus = Math.max(0, 300 - elapsed * 2);
            if (bonus > 0) { score += bonus; env.addScore(bonus); }
            state = 'over'; stopTimer(); draw();
            env.beep(1175, 250);
            env.gameOver('You found all ' + words.length + ' words in ' + fmtTime(elapsed) +
              '! Score: ' + score + (bonus ? ' (incl. +' + bonus + ' time bonus)' : ''));
            return true;
          }
        } else {
          message = '"' + text + '" is not in the list — try again.';
          env.setStatus(message);
          env.beep(220, 90);
        }
        return !!hit;
      }

      function posToCell(e) {
        var rect = canvas.getBoundingClientRect();
        var px = (e.clientX - rect.left) * (W / rect.width);
        var py = (e.clientY - rect.top) * (H / rect.height);
        var cs = cellSize();
        var cx = Math.floor((px - GX) / cs), cy = Math.floor((py - GY) / cs);
        var n = cfg().size;
        if (cx < 0 || cy < 0 || cx >= n || cy >= n) return null;
        return { x: cx, y: cy };
      }

      function onPointerDown(e) {
        if (state !== 'playing') return;
        e.preventDefault();
        var cell = posToCell(e);
        if (!cell) return;
        cursor = { x: cell.x, y: cell.y };
        if (pendingAnchor && (pendingAnchor.x !== cell.x || pendingAnchor.y !== cell.y)) {
          selStart = pendingAnchor; selEnd = cell; pendingAnchor = null;
          evaluateSelection(); selStart = selEnd = null; draw(); return;
        }
        selStart = cell; selEnd = cell; dragging = true;
        if (canvas.setPointerCapture && e.pointerId !== undefined) {
          try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        }
        draw();
      }
      function onPointerMove(e) {
        if (state !== 'playing' || !dragging) return;
        e.preventDefault();
        var cell = posToCell(e);
        if (cell) { selEnd = cell; cursor = { x: cell.x, y: cell.y }; draw(); }
      }
      function onPointerUp(e) {
        if (state !== 'playing' || !dragging) return;
        e.preventDefault();
        dragging = false;
        var cell = posToCell(e);
        if (cell) selEnd = cell;
        if (selStart && selEnd && selStart.x === selEnd.x && selStart.y === selEnd.y) {
          // Single click: keep as anchor for click-click selection.
          pendingAnchor = selStart; message = 'Now click the last letter of the word.';
          env.setStatus(message);
        } else {
          evaluateSelection(); pendingAnchor = null; selStart = selEnd = null;
        }
        draw();
      }
      function onPointerCancel() { dragging = false; selStart = selEnd = null; draw(); }

      function onKeyDown(e) {
        if (state !== 'playing') return;
        var k = e.key, n = cfg().size, handled = true;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') cursor.x = Math.max(0, cursor.x - 1);
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') cursor.x = Math.min(n - 1, cursor.x + 1);
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') cursor.y = Math.max(0, cursor.y - 1);
        else if (k === 'ArrowDown' || k === 's' || k === 'S') cursor.y = Math.min(n - 1, cursor.y + 1);
        else if (k === ' ' || k === 'Enter') {
          if (!pendingAnchor) {
            pendingAnchor = { x: cursor.x, y: cursor.y };
            selStart = pendingAnchor; selEnd = { x: cursor.x, y: cursor.y };
            message = 'Move to the last letter, press Space again.';
            env.setStatus(message);
          } else {
            selStart = pendingAnchor; selEnd = { x: cursor.x, y: cursor.y };
            pendingAnchor = null; evaluateSelection(); selStart = selEnd = null;
          }
        } else if (k === 'Escape') { pendingAnchor = null; selStart = selEnd = null; }
        else handled = false;
        if (handled) {
          e.preventDefault();
          if (pendingAnchor) { selStart = pendingAnchor; selEnd = { x: cursor.x, y: cursor.y }; }
          draw();
        }
      }

      function startTimer() {
        stopTimer();
        timerId = setInterval(function () { elapsed++; draw(); }, 1000);
      }
      function stopTimer() { if (timerId !== null) { clearInterval(timerId); timerId = null; } }

      function begin(fresh) {
        if (fresh) generate();
        state = 'playing';
        message = 'Drag across a word in the list.';
        env.setStatus('Find ' + words.length + ' words. Drag across a word to select it.');
        startTimer(); draw();
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('keydown', onKeyDown);

      generate();
      env.setStatus('Word Search ready — press Start.');
      draw();

      return {
        start: function () {
          if (destroyed) return;
          if (state === 'paused') { state = 'playing'; startTimer(); env.setStatus('Resumed.'); draw(); }
          else if (state === 'over') begin(true);
          else if (state === 'idle') begin(false);
        },
        pause: function () {
          if (state !== 'playing') return;
          state = 'paused'; stopTimer(); env.setStatus('Paused.'); draw();
        },
        resume: function () {
          if (state !== 'paused') return;
          state = 'playing'; startTimer(); env.setStatus('Resumed.'); draw();
        },
        restart: function () { if (!destroyed) begin(true); },
        setDifficulty: function (d) {
          if (!CONFIG[d] || destroyed) return;
          difficulty = d; state = 'idle'; stopTimer(); generate();
          env.setStatus('Word Search (' + d + ') ready — press Start.');
          draw();
        },
        destroy: function () {
          destroyed = true; stopTimer();
          canvas.removeEventListener('pointerdown', onPointerDown);
          canvas.removeEventListener('pointermove', onPointerMove);
          canvas.removeEventListener('pointerup', onPointerUp);
          canvas.removeEventListener('pointercancel', onPointerCancel);
          window.removeEventListener('keydown', onKeyDown);
        }
      };
    }
  };
})();
