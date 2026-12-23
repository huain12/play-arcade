(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};

  var CONFIG = {
    easy:   { speed: 135, width: 205 },
    medium: { speed: 195, width: 175 },
    hard:   { speed: 260, width: 145 }
  };
  var BLOCK_H = 28;
  var GROUND_Y = 448;         // top of the ground strip
  var TOP_TARGET = 196;       // keep the tower top near here once it grows

  window.PlayArcadeGames['stack-tower'] = {
    init: function (env) {
      var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = CONFIG[env.difficulty] ? env.difficulty : 'easy';
      var state = 'idle'; // idle | playing | paused | over
      var blocks = [];    // settled blocks, bottom first: {x, w, hue}
      var moving = null;  // {x, w, dir, hue}
      var falling = null; // trimmed-off / missed piece: {x, y, w, vy, hue, miss}
      var dropping = null;// block falling onto the tower: {x, y, w, hue}
      var score = 0, perfects = 0, cameraY = 0, cameraTarget = 0;
      var rafId = null, lastTs = 0, destroyed = false;
      var message = 'Tap or press Space to drop the block!';

      if (canvas.style) canvas.style.touchAction = 'none';

      function cfg() { return CONFIG[difficulty]; }
      function hueFor(level) { return (level * 37 + 200) % 360; }
      function speed() { return cfg().speed + Math.min(160, blocks.length * 6); }

      // World Y (top edge) of a settled block at index i, before camera.
      function blockTopY(i) { return GROUND_Y - (i + 1) * BLOCK_H; }
      function movingY() { return blockTopY(blocks.length) - BLOCK_H - 6; }

      function spawnMoving() {
        var w = blocks[blocks.length - 1].w;
        var fromLeft = blocks.length % 2 === 1;
        moving = {
          x: fromLeft ? 0 : W - w,
          w: w,
          dir: fromLeft ? 1 : -1,
          hue: hueFor(blocks.length)
        };
        dropping = null;
      }

      function reset() {
        var w = cfg().width;
        blocks = [{ x: (W - w) / 2, w: w, hue: hueFor(0) }];
        falling = null; dropping = null;
        score = 0; perfects = 0; cameraY = 0; cameraTarget = 0;
        message = 'Tap or press Space to drop the block!';
        env.setScore(0);
        spawnMoving();
      }

      function updateCamera() {
        var topY = blockTopY(blocks.length - 1);
        cameraTarget = Math.max(0, TOP_TARGET - topY);
      }

      function drop() {
        if (state !== 'playing' || !moving || dropping) return;
        dropping = { x: moving.x, y: movingY(), w: moving.w, hue: moving.hue, vy: 0 };
        moving = null;
        env.beep(330, 50);
      }

      function landBlock() {
        var below = blocks[blocks.length - 1];
        var left = Math.max(dropping.x, below.x);
        var right = Math.min(dropping.x + dropping.w, below.x + below.w);
        var overlap = right - left;

        if (overlap <= 0) {
          // Complete miss: whole block falls, game over once it drops away.
          falling = { x: dropping.x, y: dropping.y, w: dropping.w, vy: 60, hue: dropping.hue, miss: true };
          dropping = null;
          message = 'Missed the tower!';
          env.setStatus(message);
          env.beep(160, 220);
          return;
        }

        var perfect = Math.abs(dropping.x - below.x) <= 4;
        var newBlock;
        if (perfect) {
          perfects++;
          var grown = Math.min(cfg().width, below.w + 6);
          var cx = below.x + below.w / 2;
          newBlock = { x: cx - grown / 2, w: grown, hue: dropping.hue };
          score += 25; env.addScore(25);
          message = 'PERFECT! +25';
          env.beep(1175, 140);
        } else {
          newBlock = { x: left, w: overlap, hue: dropping.hue };
          // trimmed piece tumbles away
          var cutW = dropping.w - overlap;
          var cutX = dropping.x < below.x ? dropping.x : right;
          falling = { x: cutX, y: dropping.y, w: cutW, vy: 40, hue: dropping.hue, miss: false };
          score += 10; env.addScore(10);
          message = 'Stacked! Height ' + blocks.length + ' · +10';
          env.beep(660, 80);
        }
        blocks.push(newBlock);
        dropping = null;
        env.setStatus(message + '  Score ' + score);
        updateCamera();
        spawnMoving();
      }

      function finish() {
        if (state === 'over') return;
        state = 'over'; stopLoop(); draw();
        env.gameOver('Tower toppled at height ' + (blocks.length - 1) +
          '! Score: ' + score + ' · Perfect drops: ' + perfects);
      }

      function update(dt) {
        // camera easing runs in every state so the scroll looks smooth
        cameraY += (cameraTarget - cameraY) * Math.min(1, dt * 6);
        if (Math.abs(cameraTarget - cameraY) < 0.5) cameraY = cameraTarget;

        if (falling) {
          falling.vy += 1400 * dt;
          falling.y += falling.vy * dt;
          if (falling.y - cameraY > H + 40) {
            var wasMiss = falling.miss;
            falling = null;
            if (wasMiss && state === 'playing') { finish(); return; }
          }
        }
        if (state !== 'playing') return;

        if (moving) {
          moving.x += moving.dir * speed() * dt;
          if (moving.x <= 0) { moving.x = 0; moving.dir = 1; }
          if (moving.x + moving.w >= W) { moving.x = W - moving.w; moving.dir = -1; }
        }
        if (dropping) {
          dropping.vy += 2200 * dt;
          dropping.y += dropping.vy * dt;
          var landY = blockTopY(blocks.length) ;
          if (dropping.y >= landY) { dropping.y = landY; landBlock(); }
        }
      }

      function loop(ts) {
        if (destroyed || state === 'paused' || state === 'idle') { rafId = null; return; }
        var dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
        lastTs = ts;
        update(dt);
        draw();
        if (!destroyed && (state === 'playing' || falling || cameraY !== cameraTarget))
          rafId = requestAnimationFrame(loop);
        else rafId = null;
      }
      function startLoop() {
        if (rafId === null) { lastTs = 0; rafId = requestAnimationFrame(loop); }
      }
      function stopLoop() {
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      }

      function drawBlock(x, y, w, hue, alpha) {
        ctx.save();
        if (alpha !== undefined) ctx.globalAlpha = alpha;
        var grad = ctx.createLinearGradient(x, y, x, y + BLOCK_H);
        grad.addColorStop(0, 'hsl(' + hue + ',75%,62%)');
        grad.addColorStop(1, 'hsl(' + hue + ',75%,45%)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        var r = 5;
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + BLOCK_H, r);
        ctx.arcTo(x + w, y + BLOCK_H, x, y + BLOCK_H, r);
        ctx.arcTo(x, y + BLOCK_H, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'hsla(' + hue + ',80%,30%,0.65)'; ctx.lineWidth = 2; ctx.stroke();
        // windows
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        var cols = Math.max(1, Math.floor(w / 34));
        for (var i = 0; i < cols; i++) {
          var wx = x + (w / cols) * i + (w / cols) / 2 - 5;
          ctx.fillRect(wx, y + 8, 10, 12);
        }
        ctx.restore();
      }

      function draw() {
        if (destroyed) return;
        ctx.clearRect(0, 0, W, H);
        var sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(0.7, '#bae6fd'); sky.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = 'middle';

        // clouds (drift with camera for parallax)
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        [[70, 70], [330, 46], [210, 120], [420, 140]].forEach(function (c) {
          var cy = ((c[1] + cameraY * 0.35) % (H + 80)) - 40;
          ctx.beginPath();
          ctx.arc(c[0], cy, 20, 0, Math.PI * 2);
          ctx.arc(c[0] + 24, cy + 4, 15, 0, Math.PI * 2);
          ctx.arc(c[0] - 24, cy + 5, 14, 0, Math.PI * 2);
          ctx.fill();
        });

        // ground (scrolls away as tower grows)
        var groundScreenY = GROUND_Y + cameraY;
        if (groundScreenY < H) {
          ctx.fillStyle = '#65a30d';
          ctx.fillRect(0, groundScreenY, W, H - groundScreenY);
          ctx.fillStyle = '#4d7c0f';
          ctx.fillRect(0, groundScreenY, W, 6);
        }

        // settled tower
        for (var i = 0; i < blocks.length; i++) {
          var y = blockTopY(i) + cameraY;
          if (y > H + BLOCK_H || y < -BLOCK_H * 2) continue;
          drawBlock(blocks[i].x, y, blocks[i].w, blocks[i].hue);
        }
        // guide line under moving block
        if (moving && state === 'playing') {
          var top = blocks[blocks.length - 1];
          ctx.strokeStyle = 'rgba(15,23,42,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.moveTo(top.x, movingY() + BLOCK_H + cameraY);
          ctx.lineTo(top.x, blockTopY(blocks.length - 1) + cameraY);
          ctx.moveTo(top.x + top.w, movingY() + BLOCK_H + cameraY);
          ctx.lineTo(top.x + top.w, blockTopY(blocks.length - 1) + cameraY);
          ctx.stroke(); ctx.setLineDash([]);
        }
        if (moving) drawBlock(moving.x, movingY() + cameraY, moving.w, moving.hue);
        if (dropping) drawBlock(dropping.x, dropping.y + cameraY, dropping.w, dropping.hue);
        if (falling) drawBlock(falling.x, falling.y + cameraY, falling.w, falling.hue, 0.9);

        // HUD
        ctx.fillStyle = '#0c4a6e'; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('Stack Tower', 16, 26);
        ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'right';
        ctx.fillText('Height ' + (blocks.length - 1) + '  ·  Perfect ' + perfects, W - 16, 26);

        ctx.fillStyle = '#075985'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
        var foot = state === 'idle' ? 'Press Start — drop blocks to build the tallest tower!' :
                   state === 'paused' ? 'Paused — press Resume.' :
                   state === 'over' ? 'Game over!' : message;
        // translucent strip so text stays readable over the tower
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(0, H - 30, W, 30);
        ctx.fillStyle = '#075985';
        ctx.fillText(foot, W / 2, H - 15);
      }

      function onPointerDown(e) {
        if (state !== 'playing') return;
        e.preventDefault();
        drop();
      }
      function onKeyDown(e) {
        if (state !== 'playing') return;
        var k = e.key;
        if (k === ' ' || k === 'Enter' || k === 'ArrowDown') {
          e.preventDefault(); drop();
        } else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'ArrowRight') {
          e.preventDefault();
        }
      }

      function begin() {
        reset(); state = 'playing';
        env.setStatus('Drop the block squarely on the tower!');
        startLoop(); draw();
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);

      reset();
      env.setStatus('Stack Tower ready — press Start.');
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
          env.setStatus('Stack Tower (' + d + ') ready — press Start.');
          draw();
        },
        destroy: function () {
          destroyed = true; stopLoop();
          canvas.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('keydown', onKeyDown);
        }
      };
    }
  };
})();
