window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['bubble-shooter'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var PARAMS = {
      easy:   { colors: 4, rows: 5, shotsPerRow: 9 },
      medium: { colors: 5, rows: 6, shotsPerRow: 7 },
      hard:   { colors: 6, rows: 7, shotsPerRow: 5 }
    };
    var PALETTE = ['#e63946', '#3a86ff', '#ffd93b', '#2ec44f', '#8338ec', '#ff8c42'];
    var difficulty = PARAMS[env.difficulty] ? env.difficulty : 'medium';
    var COLS = 10, R = 21, D = R * 2, ROW_H = 36, TOP = 26, LEFT = 19;
    var SHOOT_X = W / 2, SHOOT_Y = H - 42, DEADLINE = SHOOT_Y - 64;
    var grid, parity, current, next, angle, projectile, score, shotsSinceRow;
    var state = 'idle'; // idle|playing|paused|over
    var rafId = null, lastTime = 0, destroyed = false, aiming = false;

    function isOffset(row) { return ((row + parity) % 2) === 1; }
    function cellX(row, col) { return LEFT + col * D + (isOffset(row) ? R : 0) + R; }
    function cellY(row) { return TOP + row * ROW_H; }
    function key(r, c) { return r + ',' + c; }
    function presentColors() {
      var seen = {}, out = [];
      Object.keys(grid).forEach(function (k) {
        if (!seen[grid[k]]) { seen[grid[k]] = 1; out.push(grid[k]); }
      });
      return out.length ? out : [0];
    }
    function pickColor() {
      var opts = presentColors().filter(function (c) { return c < PARAMS[difficulty].colors; });
      if (!opts.length) opts = presentColors();
      return opts[Math.floor(Math.random() * opts.length)];
    }
    function reset() {
      grid = {}; parity = 0; score = 0; shotsSinceRow = 0; projectile = null;
      angle = -Math.PI / 2;
      var rows = PARAMS[difficulty].rows, cols = PARAMS[difficulty].colors;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < COLS; c++) {
          if (isOffset(r) && c === COLS - 1) continue;
          // Bias toward the left neighbour's colour so matches are reachable.
          var left = grid[key(r, c - 1)];
          grid[key(r, c)] = (left !== undefined && Math.random() < 0.35)
            ? left : Math.floor(Math.random() * cols);
        }
      }
      current = pickColor(); next = pickColor();
      env.setScore(0);
    }
    function drawBubble(x, y, colorIdx, r) {
      r = r || R - 1;
      ctx.fillStyle = PALETTE[colorIdx];
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
    function draw() {
      ctx.fillStyle = '#171233'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,80,80,0.65)'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, DEADLINE); ctx.lineTo(W, DEADLINE); ctx.stroke();
      ctx.setLineDash([]);
      Object.keys(grid).forEach(function (k) {
        var p = k.split(','), r = +p[0], c = +p[1];
        drawBubble(cellX(r, c), cellY(r), grid[k]);
      });
      // aim guide
      if (state === 'playing' && !projectile) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        var gx = SHOOT_X, gy = SHOOT_Y, gdx = Math.cos(angle), gdy = Math.sin(angle);
        for (var i = 0; i < 26; i++) {
          gx += gdx * 14; gy += gdy * 14;
          if (gx < R) { gx = R; gdx = -gdx; }
          if (gx > W - R) { gx = W - R; gdx = -gdx; }
          if (gy < TOP) break;
          if (i % 2 === 0) { ctx.beginPath(); ctx.arc(gx, gy, 3, 0, Math.PI * 2); ctx.fill(); }
        }
      }
      // shooter base
      ctx.fillStyle = '#3b2d6e';
      ctx.beginPath(); ctx.arc(SHOOT_X, SHOOT_Y + 14, 34, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#cfc6ff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(SHOOT_X, SHOOT_Y);
      ctx.lineTo(SHOOT_X + Math.cos(angle) * 40, SHOOT_Y + Math.sin(angle) * 40); ctx.stroke();
      if (!projectile) drawBubble(SHOOT_X, SHOOT_Y, current);
      drawBubble(SHOOT_X + 74, SHOOT_Y + 8, next, 14);
      ctx.fillStyle = '#cfc6ff'; ctx.font = '13px Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('NEXT', SHOOT_X + 74, SHOOT_Y + 38);
      if (projectile) drawBubble(projectile.x, projectile.y, projectile.color);
      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(0,0,0,0.58)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = 'bold 36px Arial, sans-serif';
        ctx.fillText(state === 'paused' ? 'Paused' : (state === 'over' ? 'Game Over' : 'Bubble Shooter'), W / 2, H / 2 - 58);
        ctx.font = '17px Arial, sans-serif';
        var lines = state === 'paused' ? ['Press Resume or P to continue']
          : state === 'over' ? ['Score: ' + score, 'Press Start / Restart to play again']
          : ['Aim with mouse / touch / arrow keys.', 'Click, release or press Space to shoot.', 'Match 3+ of a colour to pop them.', 'Clear the board before it crosses the line!'];
        lines.forEach(function (t, i) { ctx.fillText(t, W / 2, H / 2 - 16 + i * 27); });
      }
    }
    function neighbors(r, c) {
      var diag = isOffset(r) ? [0, 1] : [-1, 0];
      return [[r, c - 1], [r, c + 1],
              [r - 1, c + diag[0]], [r - 1, c + diag[1]],
              [r + 1, c + diag[0]], [r + 1, c + diag[1]]]
        .filter(function (p) { return p[0] >= 0 && p[1] >= 0 && p[1] < COLS; });
    }
    function flood(startR, startC, color) {
      var seen = {}, stack = [[startR, startC]], out = [];
      while (stack.length) {
        var p = stack.pop(), k = key(p[0], p[1]);
        if (seen[k] || grid[k] !== color) continue;
        seen[k] = 1; out.push(p);
        neighbors(p[0], p[1]).forEach(function (n) { stack.push(n); });
      }
      return out;
    }
    function dropFloating() {
      var anchored = {}, stack = [];
      Object.keys(grid).forEach(function (k) {
        var p = k.split(',');
        if (+p[0] === 0) stack.push([0, +p[1]]);
      });
      while (stack.length) {
        var p = stack.pop(), k = key(p[0], p[1]);
        if (anchored[k] || grid[k] === undefined) continue;
        anchored[k] = 1;
        neighbors(p[0], p[1]).forEach(function (n) { stack.push(n); });
      }
      var dropped = 0;
      Object.keys(grid).forEach(function (k) {
        if (!anchored[k]) { delete grid[k]; dropped++; }
      });
      return dropped;
    }
    function endGame(msg, won) {
      state = 'over'; projectile = null; stopLoop(); draw();
      env.beep(won ? 1046 : 150, won ? 220 : 340);
      env.setStatus(msg); env.gameOver(msg + ' Final score: ' + score);
    }
    function checkEnd() {
      if (!Object.keys(grid).length) { endGame('Board cleared — you win!', true); return true; }
      var lost = Object.keys(grid).some(function (k) {
        return cellY(+k.split(',')[0]) + R > DEADLINE;
      });
      if (lost) { endGame('Bubbles crossed the line!', false); return true; }
      return false;
    }
    function pushRow() {
      var moved = {};
      Object.keys(grid).forEach(function (k) {
        var p = k.split(',');
        moved[key(+p[0] + 1, +p[1])] = grid[k];
      });
      grid = moved; parity = 1 - parity; // keeps existing bubbles at the same x
      for (var c = 0; c < COLS; c++) {
        if (isOffset(0) && c === COLS - 1) continue;
        grid[key(0, c)] = Math.floor(Math.random() * PARAMS[difficulty].colors);
      }
      env.setStatus('A new row pushed down!');
    }
    function snap() {
      var best = null, bestDist = Infinity;
      var maxRow = 0;
      Object.keys(grid).forEach(function (k) { maxRow = Math.max(maxRow, +k.split(',')[0]); });
      for (var r = 0; r <= maxRow + 1; r++) {
        for (var c = 0; c < COLS; c++) {
          if (grid[key(r, c)] !== undefined) continue;
          if (isOffset(r) && c === COLS - 1) continue;
          var dx = cellX(r, c) - projectile.x, dy = cellY(r) - projectile.y;
          var d = dx * dx + dy * dy;
          if (d < bestDist) { bestDist = d; best = { r: r, c: c }; }
        }
      }
      var color = projectile.color;
      projectile = null;
      if (!best) { checkEnd(); return; }
      grid[key(best.r, best.c)] = color;
      var group = flood(best.r, best.c, color);
      if (group.length >= 3) {
        group.forEach(function (p) { delete grid[key(p[0], p[1])]; });
        var dropped = dropFloating();
        var gained = group.length * 10 + dropped * 20;
        score += gained; env.setScore(score); env.beep(880, 90);
        env.setStatus('Popped ' + group.length + (dropped ? ', dropped ' + dropped : '') + ' (+' + gained + ')');
      } else {
        env.beep(330, 60);
        shotsSinceRow++;
        if (shotsSinceRow >= PARAMS[difficulty].shotsPerRow) { shotsSinceRow = 0; pushRow(); }
      }
      current = next; next = pickColor();
      checkEnd();
    }
    function update(dt) {
      if (!projectile) return;
      var steps = 4, sdt = dt / steps;
      for (var i = 0; i < steps && projectile; i++) {
        projectile.x += projectile.vx * sdt;
        projectile.y += projectile.vy * sdt;
        if (projectile.x < R) { projectile.x = R; projectile.vx = Math.abs(projectile.vx); }
        if (projectile.x > W - R) { projectile.x = W - R; projectile.vx = -Math.abs(projectile.vx); }
        var hit = projectile.y <= TOP;
        if (!hit) {
          var keys = Object.keys(grid);
          for (var j = 0; j < keys.length; j++) {
            var p = keys[j].split(',');
            var dx = cellX(+p[0], +p[1]) - projectile.x, dy = cellY(+p[0]) - projectile.y;
            if (dx * dx + dy * dy < (D - 5) * (D - 5)) { hit = true; break; }
          }
        }
        if (hit) snap();
      }
    }
    function loop(ts) {
      if (destroyed || state !== 'playing') return;
      if (!lastTime) lastTime = ts;
      var dt = Math.min(0.033, (ts - lastTime) / 1000); lastTime = ts;
      update(dt);
      if (state === 'playing') { draw(); rafId = requestAnimationFrame(loop); }
    }
    function startLoop() { stopLoop(); lastTime = 0; rafId = requestAnimationFrame(loop); }
    function stopLoop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
    function shoot() {
      if (state !== 'playing' || projectile) return;
      var speed = 620;
      projectile = { x: SHOOT_X, y: SHOOT_Y, color: current,
                     vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
      env.beep(520, 45);
    }
    function aimAt(clientX, clientY) {
      var r = canvas.getBoundingClientRect();
      var x = (clientX - r.left) * (W / (r.width || W));
      var y = (clientY - r.top) * (H / (r.height || H));
      var a = Math.atan2(y - SHOOT_Y, x - SHOOT_X);
      var min = -Math.PI + 0.22, max = -0.22;
      angle = Math.max(min, Math.min(max, a));
    }
    function onKey(e) {
      var k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(k) !== -1) e.preventDefault();
      if (state === 'playing') {
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') angle = Math.max(-Math.PI + 0.22, angle - 0.07);
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') angle = Math.min(-0.22, angle + 0.07);
        else if (k === ' ' || k === 'ArrowUp') shoot();
      }
      if (k === 'p' || k === 'P') { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    }
    function onPointerDown(e) { e.preventDefault(); aiming = true; aimAt(e.clientX, e.clientY); }
    function onPointerMove(e) { if (aiming || e.pointerType === 'mouse') { aimAt(e.clientX, e.clientY); } }
    function onPointerUp(e) {
      e.preventDefault();
      if (aiming) { aimAt(e.clientX, e.clientY); shoot(); }
      aiming = false;
    }
    function start() {
      if (destroyed) return;
      if (state === 'paused') { resume(); return; }
      reset(); state = 'playing';
      env.setStatus('Bubble Shooter — match 3 to pop!'); draw(); startLoop();
    }
    function pause() { if (state !== 'playing') return; state = 'paused'; stopLoop(); draw(); env.setStatus('Paused'); }
    function resume() {
      if (destroyed || state !== 'paused') return;
      state = 'playing'; env.setStatus('Bubble Shooter — match 3 to pop!'); startLoop();
    }
    function restart() { if (!destroyed) start(); }
    function setDifficulty(d) { if (PARAMS[d]) difficulty = d; }
    function destroy() {
      destroyed = true; stopLoop();
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    }
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    reset(); state = 'idle'; draw(); env.setStatus('Bubble Shooter — press Start');
    return { start: start, pause: pause, resume: resume, restart: restart, destroy: destroy, setDifficulty: setDifficulty };
  }
};
