window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['2048-puzzle'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var difficulty = env.difficulty || 'medium';
    var grid, score = 0, started = false, paused = false, over = false, won = false, destroyed = false;
    var pointerStart = null;

    function emptyGrid() { return [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]]; }
    function setScore(n) { score = n; if (env.setScore) env.setScore(score); }
    function status(t) { if (env.setStatus) env.setStatus(t); }
    function beep(f, d) { if (env.beep) try { env.beep(f, d); } catch (e) {} }

    function spawn() {
      var cells = [];
      for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) if (!grid[r][c]) cells.push([r, c]);
      if (!cells.length) return;
      var cell = cells[Math.floor(Math.random() * cells.length)];
      var fourChance = difficulty === 'easy' ? 0.05 : difficulty === 'hard' ? 0.25 : 0.1;
      grid[cell[0]][cell[1]] = Math.random() < fourChance ? 4 : 2;
    }

    function reset() {
      grid = emptyGrid(); over = false; won = false; paused = false;
      setScore(0); spawn(); spawn();
    }

    var COLORS = {0:'#cdc1b4',2:'#eee4da',4:'#ede0c8',8:'#f2b179',16:'#f59563',32:'#f67c5f',64:'#f65e3b',128:'#edcf72',256:'#edcc61',512:'#edc850',1024:'#edc53f',2048:'#edc22e'};
    function draw() {
      if (destroyed) return;
      ctx.fillStyle = '#bbada0'; ctx.fillRect(0, 0, W, H);
      var pad = 16, gap = 12, size = (W - pad * 2 - gap * 3) / 4;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) {
        var v = grid[r][c], x = pad + c * (size + gap), y = pad + r * (size + gap);
        ctx.fillStyle = COLORS[v] || '#3c3a32';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, size, size, 8); else ctx.rect(x, y, size, size);
        ctx.fill();
        if (v) {
          ctx.fillStyle = v <= 4 ? '#776e65' : '#f9f6f2';
          ctx.font = 'bold ' + (v < 100 ? 44 : v < 1000 ? 36 : 28) + 'px Arial, sans-serif';
          ctx.fillText(String(v), x + size / 2, y + size / 2 + 2);
        }
      }
      if (!started || paused || over) {
        ctx.fillStyle = 'rgba(238,228,218,0.78)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#776e65'; ctx.font = 'bold 40px Arial, sans-serif';
        ctx.fillText(over ? (won ? 'You Win!' : 'Game Over') : paused ? 'Paused' : '2048', W / 2, H / 2 - 24);
        ctx.font = '20px Arial, sans-serif';
        ctx.fillText(over ? 'Press Start to play again' : paused ? 'Press Resume to continue' : 'Press Start — arrows / WASD / swipe', W / 2, H / 2 + 22);
      }
    }

    function slideRow(row) {
      var vals = row.filter(function (v) { return v; }), out = [], gained = 0, mergedWin = false;
      for (var i = 0; i < vals.length; i++) {
        if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
          var nv = vals[i] * 2; out.push(nv); gained += nv;
          if (nv === 2048) mergedWin = true;
          i++;
        } else out.push(vals[i]);
      }
      while (out.length < 4) out.push(0);
      return { row: out, gained: gained, won: mergedWin };
    }

    function canMove() {
      for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) {
        if (!grid[r][c]) return true;
        if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      }
      return false;
    }

    function move(dir) {
      if (!started || paused || over || destroyed) return;
      var before = JSON.stringify(grid), totalGain = 0, hitWin = false, r, c, res, line;
      if (dir === 'left' || dir === 'right') {
        for (r = 0; r < 4; r++) {
          line = dir === 'left' ? grid[r].slice() : grid[r].slice().reverse();
          res = slideRow(line); totalGain += res.gained; hitWin = hitWin || res.won;
          grid[r] = dir === 'left' ? res.row : res.row.reverse();
        }
      } else {
        for (c = 0; c < 4; c++) {
          line = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
          if (dir === 'down') line.reverse();
          res = slideRow(line); totalGain += res.gained; hitWin = hitWin || res.won;
          var col = dir === 'down' ? res.row.reverse() : res.row;
          for (r = 0; r < 4; r++) grid[r][c] = col[r];
        }
      }
      if (JSON.stringify(grid) === before) { beep(140, 60); return; }
      if (totalGain) { setScore(score + totalGain); beep(520, 70); } else beep(330, 50);
      spawn(); draw();
      if (hitWin && !won) {
        won = true; over = true; draw();
        status('You reached 2048! Score: ' + score);
        if (env.gameOver) env.gameOver('You reached 2048! Final score: ' + score);
      } else if (!canMove()) {
        over = true; draw();
        status('No moves left. Score: ' + score);
        if (env.gameOver) env.gameOver('Game over — no moves left. Final score: ' + score);
      } else {
        status('Score: ' + score + ' — merge tiles to reach 2048');
      }
    }

    function onKey(e) {
      var k = e.key;
      var map = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down', a:'left', d:'right', w:'up', s:'down', A:'left', D:'right', W:'up', S:'down' };
      if (map[k] || k === ' ') e.preventDefault();
      if (map[k]) move(map[k]);
    }
    function pos(e) {
      var rect = canvas.getBoundingClientRect();
      var cx = e.clientX != null ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
      var cy = e.clientY != null ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
      return { x: (cx - rect.left) * W / rect.width, y: (cy - rect.top) * H / rect.height };
    }
    function onPointerDown(e) { e.preventDefault(); pointerStart = pos(e); }
    function onPointerUp(e) {
      e.preventDefault();
      if (!pointerStart) return;
      var p = pos(e), dx = p.x - pointerStart.x, dy = p.y - pointerStart.y;
      pointerStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    }

    reset(); started = false; setScore(0);
    status('Press Start — use arrow keys, WASD, or swipe');
    draw();
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.style.touchAction = 'none';

    return {
      start: function () {
        if (destroyed) return;
        if (!started || over) { reset(); started = true; }
        paused = false; draw();
        status('Score: ' + score + ' — merge tiles to reach 2048');
      },
      pause: function () { if (started && !over) { paused = true; draw(); status('Paused'); } },
      resume: function () { if (started && !over) { paused = false; draw(); status('Score: ' + score); } },
      restart: function () { if (destroyed) return; reset(); started = true; draw(); status('Score: 0 — merge tiles to reach 2048'); },
      setDifficulty: function (d) { difficulty = d; status('Difficulty: ' + d + ' (affects new 4-tiles)'); },
      destroy: function () {
        destroyed = true;
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
      }
    };
  }
};
