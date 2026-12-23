(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  var CONFIG = {
    easy:   { seconds: 75, rimY: 200, rimW: 54 },
    medium: { seconds: 60, rimY: 185, rimW: 48 },
    hard:   { seconds: 45, rimY: 168, rimW: 42 }
  };
  var GRAVITY = 900;          // px / s^2
  var FLOOR_Y = 432;
  var BALL_R = 14;
  var BOARD_X = 424;          // backboard left edge
  var BOARD_TOP = 104, BOARD_H = 84;

  window.PlayArcadeGames['basketball-shooting'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = CONFIG[env.difficulty] ? env.difficulty : 'easy';
      var state = 'idle'; // idle | playing | paused | over
      var score = 0, made = 0, shots = 0;
      var timeLeft = CONFIG[difficulty].seconds, totalTime = timeLeft;
      var angle = 55, power = 68; // degrees, percent
      var ball = null, phase = 'aim'; // aim | flying | scored-wait handled by timer below
      var shotTimer = 0, resetTimer = 0, touchedRimOrBoard = false, scoredThisShot = false;
      var aiming = false, aimStart = null, aimNow = null;
      var rafId = null, lastTs = 0, destroyed = false;
      var message = 'Drag up-right and release to shoot!';

      if (canvas.style) canvas.style.touchAction = 'none';

      function cfg() { return CONFIG[difficulty]; }
      function rim() {
        var w = cfg().rimW;
        return { x1: BOARD_X - w, x2: BOARD_X, y: cfg().rimY, cx: BOARD_X - w / 2 };
      }
      function shootSpot() { return { x: 74 + (shots % 4) * 14, y: FLOOR_Y - BALL_R }; }

      function resetBall() {
        var s = shootSpot();
        ball = { x: s.x, y: s.y, vx: 0, vy: 0 };
        phase = 'aim'; shotTimer = 0; resetTimer = 0;
        touchedRimOrBoard = false; scoredThisShot = false;
        aiming = false; aimStart = aimNow = null;
      }
      function reset() {
        score = 0; made = 0; shots = 0;
        totalTime = cfg().seconds; timeLeft = totalTime;
        angle = 55; power = 68;
        message = 'Drag up-right and release to shoot!';
        env.setScore(0);
        resetBall();
      }

      function launchVelocity() {
        var speed = 330 + (power / 100) * 600; // 330..930 px/s
        var rad = angle * Math.PI / 180;
        return { vx: Math.cos(rad) * speed, vy: -Math.sin(rad) * speed };
      }

      function shoot() {
        if (state !== 'playing' || phase !== 'aim') return;
        var v = launchVelocity();
        ball.vx = v.vx; ball.vy = v.vy;
        phase = 'flying'; shots++; shotTimer = 0;
        touchedRimOrBoard = false; scoredThisShot = false;
        env.beep(440, 60);
        env.setStatus('Shot ' + shots + ' away…');
        draw();
      }

      function endShot(scored) {
        if (!scored && phase === 'flying') {
          message = 'Miss! ' + made + '/' + shots + ' made.';
          env.setStatus(message);
        }
        resetBall();
        draw();
      }

      function stepPhysics(dt) {
        // sub-step so fast balls don't tunnel through the rim/board
        var steps = Math.max(1, Math.ceil(dt / (1 / 240)));
        var h = dt / steps, r = rim();
        for (var i = 0; i < steps; i++) {
          var prevY = ball.y, prevX = ball.x;
          ball.vy += GRAVITY * h;
          ball.x += ball.vx * h;
          ball.y += ball.vy * h;

          // scoring: centre crosses rim plane downward, inside the rim span
          if (!scoredThisShot && ball.vy > 0 && prevY < r.y && ball.y >= r.y &&
              ball.x > r.x1 + 6 && ball.x < r.x2 - 4) {
            scoredThisShot = true; made++;
            var pts = touchedRimOrBoard ? 2 : 3;
            score += pts; env.addScore(pts);
            message = (pts === 3 ? 'SWISH! +3' : 'Bucket! +2') + '  ' + made + '/' + shots + ' made.';
            env.setStatus(message);
            env.beep(990, 160);
            // funnel the ball through the net
            ball.x = r.cx; ball.vx *= 0.15; ball.vy = Math.max(ball.vy, 140);
          }

          // backboard collision (rect)
          if (ball.x + BALL_R > BOARD_X && ball.x - BALL_R < BOARD_X + 8 &&
              ball.y + BALL_R > BOARD_TOP && ball.y - BALL_R < BOARD_TOP + BOARD_H) {
            touchedRimOrBoard = true;
            if (prevX + BALL_R <= BOARD_X + 1 && ball.vx > 0) {
              ball.x = BOARD_X - BALL_R; ball.vx = -ball.vx * 0.55;
            } else if (ball.vy > 0 && prevY + BALL_R <= BOARD_TOP + 1) {
              ball.y = BOARD_TOP - BALL_R; ball.vy = -ball.vy * 0.55;
            } else if (ball.vy < 0 && prevY - BALL_R >= BOARD_TOP + BOARD_H - 1) {
              ball.y = BOARD_TOP + BOARD_H + BALL_R; ball.vy = -ball.vy * 0.55;
            }
          }
          // rim endpoints (small circles)
          [[r.x1, r.y], [r.x2, r.y]].forEach(function (p) {
            var dx = ball.x - p[0], dy = ball.y - p[1];
            var dist = Math.sqrt(dx * dx + dy * dy), min = BALL_R + 4;
            if (dist > 0.001 && dist < min) {
              touchedRimOrBoard = true;
              var nx = dx / dist, ny = dy / dist;
              ball.x = p[0] + nx * min; ball.y = p[1] + ny * min;
              var dot = ball.vx * nx + ball.vy * ny;
              if (dot < 0) {
                ball.vx = (ball.vx - 2 * dot * nx) * 0.62;
                ball.vy = (ball.vy - 2 * dot * ny) * 0.62;
              }
            }
          });
          // pole
          if (ball.x + BALL_R > BOARD_X + 22 && ball.x - BALL_R < BOARD_X + 32 &&
              ball.y > BOARD_TOP && ball.vx > 0) {
            ball.x = BOARD_X + 22 - BALL_R; ball.vx = -ball.vx * 0.5;
            touchedRimOrBoard = true;
          }
          // walls
          if (ball.x - BALL_R < 0) { ball.x = BALL_R; ball.vx = -ball.vx * 0.6; }
          if (ball.x + BALL_R > W) { ball.x = W - BALL_R; ball.vx = -ball.vx * 0.6; }
          if (ball.y - BALL_R < 0) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy) * 0.6; }
          // floor
          if (ball.y + BALL_R > FLOOR_Y) {
            ball.y = FLOOR_Y - BALL_R;
            if (Math.abs(ball.vy) > 90) { ball.vy = -ball.vy * 0.58; ball.vx *= 0.82; }
            else { ball.vy = 0; ball.vx *= 0.9; }
          }
        }
      }

      function update(dt) {
        if (state !== 'playing') return;
        timeLeft -= dt;
        if (timeLeft <= 0) { timeLeft = 0; draw(); finish(); return; }
        if (phase === 'flying') {
          shotTimer += dt;
          stepPhysics(dt);
          var settled = ball.y + BALL_R >= FLOOR_Y - 1 && Math.abs(ball.vy) < 5 && Math.abs(ball.vx) < 25;
          if (scoredThisShot) {
            resetTimer += dt;
            if (ball.y > rim().y + 90 || resetTimer > 1.1) { endShot(true); return; }
          } else if (settled || shotTimer > 4.5) {
            endShot(false); return;
          }
        }
        draw();
      }

      function loop(ts) {
        if (destroyed || state !== 'playing') { rafId = null; return; }
        var dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
        lastTs = ts;
        update(dt);
        if (state === 'playing' && !destroyed) rafId = requestAnimationFrame(loop);
        else rafId = null;
      }
      function startLoop() {
        if (rafId === null) { lastTs = 0; rafId = requestAnimationFrame(loop); }
      }
      function stopLoop() {
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      }

      function finish() {
        if (state === 'over') return;
        state = 'over'; stopLoop(); draw();
        env.beep(520, 250);
        env.gameOver('Time up! Score: ' + score + ' · Made ' + made + ' of ' + shots + ' shots.');
      }

      function draw() {
        if (destroyed) return;
        var r = rim();
        ctx.clearRect(0, 0, W, H);
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c4a6e'); bg.addColorStop(0.72, '#0369a1'); bg.addColorStop(0.73, '#b45309'); bg.addColorStop(1, '#92400e');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#f0f9ff'; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('Basketball Shooting', 16, 26);
        ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#fde68a'; ctx.textAlign = 'right';
        ctx.fillText(Math.ceil(timeLeft) + 's  ·  ' + made + '/' + shots + ' made', W - 16, 26);

        // court lines
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(W, FLOOR_Y); ctx.stroke();
        ctx.beginPath(); ctx.arc(W / 2, FLOOR_Y, 58, Math.PI, 0); ctx.stroke();
        ctx.strokeRect(BOARD_X - 118, FLOOR_Y - 0, 118, 0.1);
        ctx.beginPath();
        ctx.moveTo(BOARD_X - 118, FLOOR_Y); ctx.lineTo(BOARD_X - 118, FLOOR_Y - 96);
        ctx.lineTo(W, FLOOR_Y - 96); ctx.stroke();

        // pole + backboard
        ctx.fillStyle = '#334155';
        ctx.fillRect(BOARD_X + 22, BOARD_TOP, 10, FLOOR_Y - BOARD_TOP);
        ctx.fillRect(BOARD_X + 8, BOARD_TOP + 18, 16, 8);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(BOARD_X, BOARD_TOP, 8, BOARD_H);
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
        ctx.strokeRect(BOARD_X - 1, r.y - 34, 10, 36);

        // net
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
        var netBottom = r.y + 42, inset = 9;
        for (var i = 0; i <= 4; i++) {
          var tx = r.x1 + (r.x2 - r.x1) * (i / 4);
          var bx = r.x1 + inset + (r.x2 - r.x1 - inset * 2) * (i / 4);
          ctx.beginPath(); ctx.moveTo(tx, r.y); ctx.lineTo(bx, netBottom); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(tx, r.y); ctx.lineTo(r.x1 + inset + (r.x2 - r.x1 - inset * 2) * ((4 - i) / 4), netBottom); ctx.stroke();
        }
        // rim
        ctx.strokeStyle = '#ea580c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(r.x1, r.y); ctx.lineTo(r.x2, r.y); ctx.stroke();

        // predicted arc while aiming
        if (state === 'playing' && phase === 'aim') {
          var v = launchVelocity(), px = ball.x, py = ball.y, vx = v.vx, vy = v.vy, dt = 1 / 30;
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          for (var s = 0; s < 34; s++) {
            vy += GRAVITY * dt; px += vx * dt; py += vy * dt;
            if (py > FLOOR_Y || px > W) break;
            if (s % 2 === 0) { ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill(); }
          }
          // power meter
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(16, FLOOR_Y - 118, 16, 104);
          ctx.fillStyle = power > 85 ? '#ef4444' : '#22c55e';
          ctx.fillRect(16, FLOOR_Y - 14 - power * 1.04, 16, power * 1.04);
          ctx.fillStyle = '#f0f9ff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(angle + '°', 38, FLOOR_Y - 104);
          ctx.fillText(power + '%', 38, FLOOR_Y - 86);
        }

        // ball
        ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
        ctx.fillStyle = '#f97316'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#7c2d12'; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ball.x - BALL_R, ball.y); ctx.lineTo(ball.x + BALL_R, ball.y);
        ctx.moveTo(ball.x, ball.y - BALL_R); ctx.lineTo(ball.x, ball.y + BALL_R);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R * 0.62, 0, Math.PI * 2); ctx.stroke();

        ctx.fillStyle = '#e0f2fe'; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
        var foot = state === 'idle' ? 'Press Start — drag up-right, release to shoot. Swish = 3 pts!' :
                   state === 'paused' ? 'Paused — press Resume.' :
                   state === 'over' ? 'Game over!' : message;
        ctx.fillText(foot, W / 2, H - 30);
        ctx.fillStyle = 'rgba(224,242,254,0.75)'; ctx.font = '12px system-ui, sans-serif';
        ctx.fillText('Arrows adjust angle/power · Space shoots', W / 2, H - 12);
      }

      function canvasPos(e) {
        var rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) * (W / rect.width),
          y: (e.clientY - rect.top) * (H / rect.height)
        };
      }
      function applyDrag() {
        if (!aimStart || !aimNow) return;
        var dx = aimNow.x - aimStart.x, dy = aimStart.y - aimNow.y; // up = positive
        if (dx < 4 && dy < 4) return;
        var dist = Math.sqrt(dx * dx + dy * dy);
        angle = Math.round(Math.max(25, Math.min(82, Math.atan2(Math.max(dy, 1), Math.max(dx, 1)) * 180 / Math.PI)));
        power = Math.round(Math.max(15, Math.min(100, dist / 2.6)));
      }
      function onPointerDown(e) {
        if (state !== 'playing' || phase !== 'aim') return;
        e.preventDefault();
        aiming = true; aimStart = canvasPos(e); aimNow = aimStart;
        if (canvas.setPointerCapture && e.pointerId !== undefined) {
          try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        }
      }
      function onPointerMove(e) {
        if (!aiming || state !== 'playing') return;
        e.preventDefault();
        aimNow = canvasPos(e); applyDrag(); draw();
      }
      function onPointerUp(e) {
        if (!aiming || state !== 'playing') return;
        e.preventDefault();
        aimNow = canvasPos(e); applyDrag();
        var dx = aimNow.x - aimStart.x, dy = aimStart.y - aimNow.y;
        aiming = false; aimStart = aimNow = null;
        if (Math.sqrt(dx * dx + dy * dy) >= 18) shoot();
        else draw();
      }
      function onPointerCancel() { aiming = false; aimStart = aimNow = null; draw(); }

      function onKeyDown(e) {
        if (state !== 'playing') return;
        var k = e.key, handled = true;
        if (k === 'ArrowUp') angle = Math.min(82, angle + 2);
        else if (k === 'ArrowDown') angle = Math.max(25, angle - 2);
        else if (k === 'ArrowRight') power = Math.min(100, power + 3);
        else if (k === 'ArrowLeft') power = Math.max(10, power - 3);
        else if (k === ' ' || k === 'Enter') shoot();
        else handled = false;
        if (handled) { e.preventDefault(); draw(); }
      }

      function begin() {
        reset(); state = 'playing';
        env.setStatus('Shoot! Swish = 3 pts, bucket = 2 pts.');
        startLoop(); draw();
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('keydown', onKeyDown);

      reset();
      env.setStatus('Basketball Shooting ready — press Start.');
      draw();

      return {
        start: function () {
          if (destroyed) return;
          if (state === 'paused') { state = 'playing'; startLoop(); env.setStatus('Resumed.'); draw(); }
          else if (state !== 'playing') begin();
        },
        pause: function () {
          if (state !== 'playing') return;
          state = 'paused'; stopLoop(); env.setStatus('Paused.'); draw();
        },
        resume: function () {
          if (state !== 'paused') return;
          state = 'playing'; startLoop(); env.setStatus('Resumed.'); draw();
        },
        restart: function () { if (!destroyed) begin(); },
        setDifficulty: function (d) {
          if (!CONFIG[d] || destroyed) return;
          difficulty = d; state = 'idle'; stopLoop(); reset();
          env.setStatus('Basketball Shooting (' + d + ') ready — press Start.');
          draw();
        },
        destroy: function () {
          destroyed = true; stopLoop();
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
