(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  function shuffled(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function candidates(grid, idx) {
    var r = (idx / 9) | 0, c = idx % 9, used = {}, i, v;
    for (i = 0; i < 9; i++) { used[grid[r * 9 + i]] = 1; used[grid[i * 9 + c]] = 1; }
    var br = r - r % 3, bc = c - c % 3;
    for (var dr = 0; dr < 3; dr++) for (var dc = 0; dc < 3; dc++) used[grid[(br + dr) * 9 + bc + dc]] = 1;
    var out = [];
    for (v = 1; v <= 9; v++) if (!used[v]) out.push(v);
    return out;
  }
  // Count solutions up to `limit` (MRV backtracking).
  function countSolutions(grid, limit) {
    var best = -1, bestCands = null;
    for (var i = 0; i < 81; i++) {
      if (grid[i]) continue;
      var cands = candidates(grid, i);
      if (!cands.length) return 0;
      if (!bestCands || cands.length < bestCands.length) { best = i; bestCands = cands; if (cands.length === 1) break; }
    }
    if (best === -1) return 1;
    var total = 0;
    for (var k = 0; k < bestCands.length; k++) {
      grid[best] = bestCands[k];
      total += countSolutions(grid, limit - total);
      grid[best] = 0;
      if (total >= limit) break;
    }
    return total;
  }
  function generateSolution() {
    var grid = new Array(81).fill(0);
    (function fill(pos) {
      if (pos === 81) return true;
      if (grid[pos]) return fill(pos + 1);
      var nums = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      for (var i = 0; i < 9; i++) {
        if (candidates(grid, pos).indexOf(nums[i]) !== -1) {
          grid[pos] = nums[i];
          if (fill(pos + 1)) return true;
          grid[pos] = 0;
        }
      }
      return false;
    })(0);
    return grid;
  }
  function generatePuzzle(difficulty) {
    var removeTarget = difficulty === 'hard' ? 54 : difficulty === 'medium' ? 45 : 34;
    var solution = generateSolution();
    var puzzle = solution.slice(), removed = 0;
    var order = shuffled(Array.from({ length: 81 }, function (_, i) { return i; }));
    for (var i = 0; i < order.length && removed < removeTarget; i++) {
      var idx = order[i], backup = puzzle[idx];
      puzzle[idx] = 0;
      // keep the puzzle uniquely solvable
      if (countSolutions(puzzle.slice(), 2) !== 1) puzzle[idx] = backup;
      else removed++;
    }
    return { puzzle: puzzle, solution: solution, blanks: removed };
  }

  window.PlayArcadeGames['sudoku'] = {
    init: function (env) {
      var ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'easy';
      var CELL = 44, OX = (W - CELL * 9) / 2, OY = 8;
      var padY = OY + CELL * 9 + 10, padH = 34, btnY = padY + padH + 8, btnH = 30;
      var state = 'idle', destroyed = false, timer = 0;
      var solution, given, values, wrong, selected, mistakes, hints, score, seconds;
      var MAX_MISTAKES = 3, MAX_HINTS = 3;

      function newPuzzle() {
        var gen = generatePuzzle(difficulty);
        solution = gen.solution;
        given = gen.puzzle.map(function (v) { return v !== 0; });
        values = gen.puzzle.slice();
        wrong = new Array(81).fill(false);
        selected = values.indexOf(0); if (selected < 0) selected = 0;
        mistakes = 0; hints = 0; score = 0; seconds = 0;
        env.setScore(0);
        env.setStatus('Fill every row, column and 3×3 box with 1–9. Mistakes: 0/' + MAX_MISTAKES);
      }
      function fmtTime() {
        var m = (seconds / 60) | 0, s = seconds % 60;
        return m + ':' + (s < 10 ? '0' : '') + s;
      }
      function isComplete() {
        for (var i = 0; i < 81; i++) if (values[i] !== solution[i]) return false;
        return true;
      }
      function win() {
        state = 'over';
        var bonus = Math.max(0, 300 - seconds);
        score += bonus; env.setScore(score); env.beep(880, 200);
        var msg = 'Solved in ' + fmtTime() + '! Mistakes: ' + mistakes + ', hints: ' + hints + '.';
        env.setStatus(msg); env.gameOver('🎉 ' + msg + ' Score: ' + score);
        draw();
      }
      function input(n) {
        if (state !== 'running' || selected < 0 || given[selected]) return;
        if (n === 0) { // erase
          if (values[selected] && !given[selected]) { values[selected] = 0; wrong[selected] = false; draw(); }
          return;
        }
        if (values[selected] === n && !wrong[selected]) return;
        values[selected] = n;
        if (n === solution[selected]) {
          wrong[selected] = false; score += 10; env.setScore(score); env.beep(720, 60);
          env.setStatus('Correct! ⏱ ' + fmtTime() + ' · Mistakes ' + mistakes + '/' + MAX_MISTAKES);
          if (isComplete()) { win(); return; }
          // advance to next empty/wrong cell
          for (var i = 1; i <= 81; i++) {
            var idx = (selected + i) % 81;
            if (!given[idx] && values[idx] !== solution[idx]) { selected = idx; break; }
          }
        } else {
          wrong[selected] = true; mistakes++; env.beep(160, 160);
          env.setStatus('Wrong number! Mistakes: ' + mistakes + '/' + MAX_MISTAKES);
          if (mistakes >= MAX_MISTAKES) {
            state = 'over';
            env.gameOver('Too many mistakes (' + MAX_MISTAKES + '). Score: ' + score);
          }
        }
        draw();
      }
      function hint() {
        if (state !== 'running') return;
        if (hints >= MAX_HINTS) { env.setStatus('No hints left.'); return; }
        var idx = selected;
        if (idx < 0 || given[idx] || values[idx] === solution[idx]) {
          var empties = [];
          for (var i = 0; i < 81; i++) if (!given[i] && values[i] !== solution[i]) empties.push(i);
          if (!empties.length) return;
          idx = empties[(Math.random() * empties.length) | 0];
        }
        values[idx] = solution[idx]; wrong[idx] = false; given[idx] = true; // lock hinted cell
        hints++; selected = idx;
        score = Math.max(0, score - 15); env.setScore(score); env.beep(1040, 90);
        env.setStatus('Hint used (' + hints + '/' + MAX_HINTS + '), −15 points.');
        if (isComplete()) { win(); return; }
        draw();
      }
      function draw() {
        ctx.fillStyle = '#f7f3ea'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var sr = (selected / 9) | 0, sc = selected % 9, selVal = values[selected];
        for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
          var idx = r * 9 + c, x = OX + c * CELL, y = OY + r * CELL;
          var sameBox = ((r / 3) | 0) === ((sr / 3) | 0) && ((c / 3) | 0) === ((sc / 3) | 0);
          if (idx === selected) ctx.fillStyle = '#bbdefb';
          else if (selVal && values[idx] === selVal) ctx.fillStyle = '#ffe082';
          else if (r === sr || c === sc || sameBox) ctx.fillStyle = '#e8eef7';
          else ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, CELL, CELL);
          ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
          if (values[idx] && state !== 'paused') {
            ctx.font = (given[idx] ? 'bold ' : '') + '26px sans-serif';
            ctx.fillStyle = wrong[idx] ? '#d32f2f' : given[idx] ? '#263238' : '#1565c0';
            ctx.fillText(String(values[idx]), x + CELL / 2, y + CELL / 2 + 1);
          }
        }
        // thick box borders
        ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3;
        for (var i = 0; i <= 3; i++) {
          ctx.beginPath(); ctx.moveTo(OX + i * CELL * 3, OY); ctx.lineTo(OX + i * CELL * 3, OY + CELL * 9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(OX, OY + i * CELL * 3); ctx.lineTo(OX + CELL * 9, OY + i * CELL * 3); ctx.stroke();
        }
        // number pad
        var padW = (CELL * 9) / 9;
        for (var n = 1; n <= 9; n++) {
          var px = OX + (n - 1) * padW;
          var remaining = 9 - values.filter(function (v, vi) { return v === n && !wrong[vi]; }).length;
          ctx.fillStyle = remaining <= 0 ? '#cfd8dc' : '#37474f';
          ctx.fillRect(px + 2, padY, padW - 4, padH);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif';
          ctx.fillText(String(n), px + padW / 2, padY + padH / 2 + 1);
        }
        // erase + hint + info row
        ctx.fillStyle = '#78909c'; ctx.fillRect(OX + 2, btnY, 110, btnH);
        ctx.fillStyle = '#6a1b9a'; ctx.fillRect(OX + 122, btnY, 110, btnH);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif';
        ctx.fillText('⌫ Erase', OX + 57, btnY + btnH / 2 + 1);
        ctx.fillText('💡 Hint ' + (MAX_HINTS - hints), OX + 177, btnY + btnH / 2 + 1);
        ctx.fillStyle = '#37474f'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'right';
        ctx.fillText('⏱ ' + fmtTime() + '  ✖ ' + mistakes + '/' + MAX_MISTAKES, OX + CELL * 9 - 4, btnY + btnH / 2 + 1);
        ctx.textAlign = 'center';
        if (state === 'idle') overlay('🔢 Sudoku', difficulty + ' puzzle ready.\nClick a cell, then a number\n(or use keyboard 1–9, arrows).\n' + MAX_MISTAKES + ' mistakes ends the game.\nPress Start.');
        else if (state === 'paused') overlay('Paused', 'Press Resume to continue.');
        else if (state === 'over') overlay(isComplete() ? '🎉 Solved!' : 'Game Over', 'Time ' + fmtTime() + ' · Score ' + score + '\nPress Restart for a new puzzle.');
      }
      function overlay(title, body) {
        ctx.fillStyle = 'rgba(20,26,38,0.72)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif';
        ctx.fillText(title, W / 2, H / 2 - 80);
        ctx.font = '18px sans-serif';
        body.split('\n').forEach(function (line, i) { ctx.fillText(line, W / 2, H / 2 - 30 + i * 28); });
      }
      function onPointer(e) {
        e.preventDefault();
        if (state !== 'running') return;
        var rect = env.canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) * W / rect.width, y = (e.clientY - rect.top) * H / rect.height;
        var c = Math.floor((x - OX) / CELL), r = Math.floor((y - OY) / CELL);
        if (r >= 0 && r < 9 && c >= 0 && c < 9) { selected = r * 9 + c; env.beep(600, 30); draw(); return; }
        if (y >= padY && y <= padY + padH && x >= OX && x <= OX + CELL * 9) {
          input(Math.floor((x - OX) / CELL) + 1); return;
        }
        if (y >= btnY && y <= btnY + btnH) {
          if (x >= OX && x <= OX + 112) input(0);
          else if (x >= OX + 122 && x <= OX + 232) hint();
        }
      }
      function onKey(e) {
        if (state !== 'running') return;
        var r = (selected / 9) | 0, c = selected % 9;
        if (e.key >= '1' && e.key <= '9') { input(parseInt(e.key, 10)); return; }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); input(0); return; }
        if (e.code === 'KeyH') { hint(); return; }
        var moved = true;
        if (e.code === 'ArrowUp') r = Math.max(0, r - 1);
        else if (e.code === 'ArrowDown') r = Math.min(8, r + 1);
        else if (e.code === 'ArrowLeft') c = Math.max(0, c - 1);
        else if (e.code === 'ArrowRight') c = Math.min(8, c + 1);
        else moved = false;
        if (moved) { e.preventDefault(); selected = r * 9 + c; draw(); }
      }
      env.canvas.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey);
      newPuzzle(); draw();
      timer = setInterval(function () {
        if (destroyed) return;
        if (state === 'running') { seconds++; draw(); }
      }, 1000);

      var api = {
        start: function () {
          if (state === 'over') newPuzzle();
          state = 'running';
          env.setStatus('Good luck! Mistakes: ' + mistakes + '/' + MAX_MISTAKES);
          draw();
        },
        pause: function () { if (state === 'running') { state = 'paused'; env.setStatus('Paused'); draw(); } },
        resume: function () { if (state === 'paused') { state = 'running'; env.setStatus('Resumed. ⏱ ' + fmtTime()); draw(); } },
        restart: function () { newPuzzle(); state = 'running'; draw(); },
        setDifficulty: function (d) {
          difficulty = d;
          if (state === 'idle' || state === 'over') newPuzzle();
          else env.setStatus('Difficulty ' + d + ' applies to the next puzzle (Restart).');
          draw();
        },
        destroy: function () {
          destroyed = true; clearInterval(timer);
          env.canvas.removeEventListener('pointerdown', onPointer);
          window.removeEventListener('keydown', onKey);
        }
      };
      return api;
    }
  };
})();
