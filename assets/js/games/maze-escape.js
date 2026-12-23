(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  var CONFIG = {
    easy:   { size: 11, coins: 5 },
    medium: { size: 15, coins: 8 },
    hard:   { size: 19, coins: 12 }
  };
  // direction index: 0=N 1=E 2=S 3=W
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], OPP = [2, 3, 0, 1];

  window.PlayArcadeGames['maze-escape'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = CONFIG[env.difficulty] ? env.difficulty : 'easy';
      var state = 'idle'; // idle | playing | paused | over
      var cells = [], n = CONFIG[difficulty].size;
      var player = { x: 0, y: 0 }, exit = { x: 0, y: 0 };
      var coins = {}, coinsGot = 0, coinsTotal = 0;
      var steps = 0, score = 0, elapsed = 0;
      var timerId = null, rafId = null, destroyed = false;
      // smooth render position (in cell units)
      var renderPos = { x: 0, y: 0 }, animating = false;
      var touchStart = null;
      var OX = 20, OY = 52, BOARD = 408; // board box; footer below

      if (canvas.style) canvas.style.touchAction = 'none';

      function cellSize() { return BOARD / n; }
      function key(x, y) { return x + ',' + y; }

      function generate() {
        n = CONFIG[difficulty].size;
        cells = [];
        var x, y;
        for (y = 0; y < n; y++) {
          cells.push([]);
          for (x = 0; x < n; x++)
            cells[y].push({ visited: false, walls: [true, true, true, true] });
        }
        // Iterative recursive-backtracker.
        var stack = [{ x: 0, y: 0 }];
        cells[0][0].visited = true;
        while (stack.length) {
          var cur = stack[stack.length - 1];
          var options = [];
          for (var d = 0; d < 4; d++) {
            var nx = cur.x + DX[d], ny = cur.y + DY[d];
            if (nx >= 0 && ny >= 0 && nx < n && ny < n && !cells[ny][nx].visited)
              options.push(d);
          }
          if (!options.length) { stack.pop(); continue; }
          var dir = options[Math.floor(Math.random() * options.length)];
          var tx = cur.x + DX[dir], ty = cur.y + DY[dir];
          cells[cur.y][cur.x].walls[dir] = false;
          cells[ty][tx].walls[OPP[dir]] = false;
          cells[ty][tx].visited = true;
          stack.push({ x: tx, y: ty });
        }
        player = { x: 0, y: 0 };
        exit = { x: n - 1, y: n - 1 };
        renderPos = { x: 0, y: 0 };
        steps = 0; score = 0; elapsed = 0; coinsGot = 0;
        coins = {}; coinsTotal = CONFIG[difficulty].coins;
        var placed = 0, guard = 0;
        while (placed < coinsTotal && guard++ < 500) {
          var cx = Math.floor(Math.random() * n), cy = Math.floor(Math.random() * n);
          if ((cx === 0 && cy === 0) || (cx === exit.x && cy === exit.y)) continue;
          if (coins[key(cx, cy)]) continue;
          coins[key(cx, cy)] = true; placed++;
        }
        coinsTotal = placed;
        env.setScore(0);
      }

      function fmtTime(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

      function draw() {
        if (destroyed) return;
        var cs = cellSize(), x, y;
        ctx.clearRect(0, 0, W, H);
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#052e16'); bg.addColorStop(1, '#14532d');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#f0fdf4'; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('Maze Escape', 18, 26);
        ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#fde68a'; ctx.textAlign = 'right';
        ctx.fillText(fmtTime(elapsed) + '  ·  Steps ' + steps + '  ·  Coins ' + coinsGot + '/' + coinsTotal, W - 18, 26);

        // floor
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(OX, OY, BOARD, BOARD);
        // subtle checker
        ctx.fillStyle = 'rgba(0,0,0,0.05)';
        for (y = 0; y < n; y++) for (x = 0; x < n; x++)
          if ((x + y) % 2 === 0) ctx.fillRect(OX + x * cs, OY + y * cs, cs, cs);

        // exit
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(OX + exit.x * cs + 2, OY + exit.y * cs + 2, cs - 4, cs - 4);
        ctx.fillStyle = '#052e16'; ctx.textAlign = 'center';
        ctx.font = 'bold ' + Math.max(11, Math.floor(cs * 0.42)) + 'px system-ui, sans-serif';
        ctx.fillText('EXIT', OX + exit.x * cs + cs / 2, OY + exit.y * cs + cs / 2);
        // start marker
        ctx.fillStyle = 'rgba(37,99,235,0.25)';
        ctx.fillRect(OX + 2, OY + 2, cs - 4, cs - 4);

        // coins
        for (var k in coins) {
          var p = k.split(','), cx = +p[0], cy = +p[1];
          var ccx = OX + cx * cs + cs / 2, ccy = OY + cy * cs + cs / 2, r = cs * 0.26;
          ctx.beginPath(); ctx.arc(ccx, ccy, r, 0, Math.PI * 2);
          ctx.fillStyle = '#f59e0b'; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = '#b45309'; ctx.stroke();
          ctx.fillStyle = '#78350f'; ctx.font = 'bold ' + Math.floor(r * 1.2) + 'px system-ui, sans-serif';
          ctx.fillText('$', ccx, ccy + 1);
        }

        // walls
        ctx.strokeStyle = '#166534'; ctx.lineWidth = Math.max(3, cs * 0.14); ctx.lineCap = 'round';
        ctx.beginPath();
        for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
          var w = cells[y][x].walls;
          var x0 = OX + x * cs, y0 = OY + y * cs, x1 = x0 + cs, y1 = y0 + cs;
          if (w[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
          if (w[1]) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
          if (w[2]) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
          if (w[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
        }
        ctx.stroke();

        // player
        var px = OX + renderPos.x * cs + cs / 2, py = OY + renderPos.y * cs + cs / 2, pr = cs * 0.34;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fillStyle = '#2563eb'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#1e3a8a'; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(px - pr * 0.35, py - pr * 0.2, pr * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(px + pr * 0.35, py - pr * 0.2, pr * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py + pr * 0.15, pr * 0.45, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

        ctx.fillStyle = '#bbf7d0'; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
        var foot = state === 'idle' ? 'Press Start — reach the EXIT, grab coins on the way!' :
                   state === 'paused' ? 'Paused — press Resume.' :
                   state === 'over' ? 'You escaped!' :
                   'Arrow keys / WASD, swipe, or tap a direction.';
        ctx.fillText(foot, W / 2, H - 12);
      }

      function animate() {
        if (destroyed || state === 'paused') { animating = false; return; }
        var dx = player.x - renderPos.x, dy = player.y - renderPos.y;
        if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) {
          renderPos.x = player.x; renderPos.y = player.y;
          animating = false; draw(); return;
        }
        renderPos.x += dx * 0.35; renderPos.y += dy * 0.35;
        draw();
        rafId = requestAnimationFrame(animate);
      }
      function kickAnim() {
        if (!animating) { animating = true; rafId = requestAnimationFrame(animate); }
      }

      function tryMove(dir) {
        if (state !== 'playing') return;
        if (cells[player.y][player.x].walls[dir]) { env.beep(160, 60); return; }
        player.x += DX[dir]; player.y += DY[dir]; steps++;
        kickAnim();
        var k = key(player.x, player.y);
        if (coins[k]) {
          delete coins[k]; coinsGot++;
          score += 50; env.addScore(50); env.beep(990, 90);
          env.setStatus('Coin! +50  (' + coinsGot + '/' + coinsTotal + ')');
        }
        if (player.x === exit.x && player.y === exit.y) {
          var bonus = Math.max(100, 1000 - elapsed * 5 - steps * 2);
          score += bonus; env.addScore(bonus);
          state = 'over'; stopTimer(); renderPos = { x: player.x, y: player.y }; draw();
          env.beep(1175, 250);
          env.gameOver('You escaped in ' + fmtTime(elapsed) + ' with ' + steps + ' steps and ' +
            coinsGot + '/' + coinsTotal + ' coins! Score: ' + score + ' (exit bonus +' + bonus + ')');
          return;
        }
        draw();
      }

      function onKeyDown(e) {
        if (state !== 'playing') return;
        var k = e.key, dir = -1;
        if (k === 'ArrowUp' || k === 'w' || k === 'W') dir = 0;
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') dir = 1;
        else if (k === 'ArrowDown' || k === 's' || k === 'S') dir = 2;
        else if (k === 'ArrowLeft' || k === 'a' || k === 'A') dir = 3;
        else if (k === ' ') { e.preventDefault(); return; }
        else return;
        e.preventDefault();
        tryMove(dir);
      }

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
        touchStart = canvasPos(e);
      }
      function onPointerUp(e) {
        if (state !== 'playing' || !touchStart) return;
        e.preventDefault();
        var p = canvasPos(e);
        var dx = p.x - touchStart.x, dy = p.y - touchStart.y;
        touchStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) >= 24) {
          // swipe
          tryMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
        } else {
          // tap: move toward the tapped point relative to the player
          var cs = cellSize();
          var pcx = OX + player.x * cs + cs / 2, pcy = OY + player.y * cs + cs / 2;
          var tx = p.x - pcx, ty = p.y - pcy;
          if (Math.max(Math.abs(tx), Math.abs(ty)) < 6) return;
          tryMove(Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 1 : 3) : (ty > 0 ? 2 : 0));
        }
      }
      function onPointerCancel() { touchStart = null; }

      function startTimer() {
        stopTimer();
        timerId = setInterval(function () { elapsed++; draw(); }, 1000);
      }
      function stopTimer() { if (timerId !== null) { clearInterval(timerId); timerId = null; } }

      function begin(fresh) {
        if (fresh) generate();
        state = 'playing';
        env.setStatus('Reach the EXIT! Coins are worth +50.');
        startTimer(); draw();
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('keydown', onKeyDown);

      generate();
      env.setStatus('Maze Escape ready — press Start.');
      draw();

      return {
        start: function () {
          if (destroyed) return;
          if (state === 'paused') { state = 'playing'; startTimer(); kickAnim(); env.setStatus('Resumed.'); draw(); }
          else if (state === 'over') begin(true);
          else if (state === 'idle') begin(false);
        },
        pause: function () {
          if (state !== 'playing') return;
          state = 'paused'; stopTimer();
          if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
          animating = false;
          env.setStatus('Paused.'); draw();
        },
        resume: function () {
          if (state !== 'paused') return;
          state = 'playing'; startTimer(); kickAnim(); env.setStatus('Resumed.'); draw();
        },
        restart: function () { if (!destroyed) begin(true); },
        setDifficulty: function (d) {
          if (!CONFIG[d] || destroyed) return;
          difficulty = d; state = 'idle'; stopTimer();
          if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
          animating = false;
          generate();
          env.setStatus('Maze Escape (' + d + ') ready — press Start.');
          draw();
        },
        destroy: function () {
          destroyed = true; stopTimer();
          if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
          canvas.removeEventListener('pointerdown', onPointerDown);
          canvas.removeEventListener('pointerup', onPointerUp);
          canvas.removeEventListener('pointercancel', onPointerCancel);
          window.removeEventListener('keydown', onKeyDown);
        }
      };
    }
  };
})();
