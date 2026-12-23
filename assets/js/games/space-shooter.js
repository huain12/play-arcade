window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['space-shooter'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var difficulty = env.difficulty || 'medium';
    var player, bullets, enemyBullets, enemies, stars, keys = {};
    var score = 0, lives = 3, wave = 1, kills = 0;
    var started = false, paused = false, over = false, destroyed = false;
    var raf = null, lastTime = 0, spawnTimer = 0, fireTimer = 0, invuln = 0, pointerFiring = false, pointerX = null;

    function status(t) { if (env.setStatus) env.setStatus(t); }
    function beep(f, d) { if (env.beep) try { env.beep(f, d); } catch (e) {} }
    function setScore(n) { score = n; if (env.setScore) env.setScore(score); }
    function addScore(n) { score += n; if (env.addScore) env.addScore(n); else if (env.setScore) env.setScore(score); }
    function tuning() {
      if (difficulty === 'easy') return { spawn: 1.15, enemySpeed: 62, enemyFire: 0, bulletSpeed: 430 };
      if (difficulty === 'hard') return { spawn: 0.55, enemySpeed: 118, enemyFire: 0.55, bulletSpeed: 500 };
      return { spawn: 0.82, enemySpeed: 88, enemyFire: 0.28, bulletSpeed: 465 };
    }
    function makeStars() {
      stars = [];
      for (var i = 0; i < 80; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 2 + 0.5, v: 24 + Math.random() * 70 });
    }
    function reset() {
      player = { x: W / 2, y: H - 52, w: 38, h: 34, speed: 330 };
      bullets = []; enemyBullets = []; enemies = [];
      lives = 3; wave = 1; kills = 0; spawnTimer = 0.35; fireTimer = 0; invuln = 0;
      over = false; paused = false; pointerFiring = false; pointerX = null; keys = {};
      makeStars(); setScore(0);
    }
    function hudStatus() {
      status('Wave ' + wave + ' · Lives: ' + lives + ' · Score: ' + score);
    }

    function draw() {
      if (destroyed) return;
      ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, W, H);
      var i;
      ctx.fillStyle = '#e2e8f0';
      for (i = 0; i < stars.length; i++) ctx.fillRect(stars[i].x, stars[i].y, stars[i].s, stars[i].s);
      // Enemies
      for (i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        ctx.fillStyle = e.hp > 1 ? '#a855f7' : '#ef4444';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + e.h / 2);
        ctx.lineTo(e.x - e.w / 2, e.y - e.h / 2);
        ctx.lineTo(e.x - e.w / 6, e.y - e.h / 6);
        ctx.lineTo(e.x + e.w / 6, e.y - e.h / 6);
        ctx.lineTo(e.x + e.w / 2, e.y - e.h / 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, Math.PI * 2); ctx.fill();
      }
      // Bullets
      ctx.fillStyle = '#facc15';
      for (i = 0; i < bullets.length; i++) ctx.fillRect(bullets[i].x - 2, bullets[i].y - 8, 4, 14);
      ctx.fillStyle = '#fb7185';
      for (i = 0; i < enemyBullets.length; i++) {
        ctx.beginPath(); ctx.arc(enemyBullets[i].x, enemyBullets[i].y, 4, 0, Math.PI * 2); ctx.fill();
      }
      // Player (blink while invulnerable)
      if (!(invuln > 0 && Math.floor(invuln * 10) % 2 === 0)) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - player.h / 2);
        ctx.lineTo(player.x - player.w / 2, player.y + player.h / 2);
        ctx.lineTo(player.x - player.w / 6, player.y + player.h / 4);
        ctx.lineTo(player.x + player.w / 6, player.y + player.h / 4);
        ctx.lineTo(player.x + player.w / 2, player.y + player.h / 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(player.x - 6, player.y + player.h / 2);
        ctx.lineTo(player.x, player.y + player.h / 2 + 12 + Math.random() * 6);
        ctx.lineTo(player.x + 6, player.y + player.h / 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(player.x, player.y - 2, 6, 0, Math.PI * 2); ctx.fill();
      }
      // HUD
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.fillText('Score: ' + score, 14, 22);
      ctx.textAlign = 'center';
      ctx.fillText('Wave ' + wave, W / 2, 22);
      ctx.textAlign = 'right';
      var hearts = '';
      for (i = 0; i < lives; i++) hearts += '♥';
      ctx.fillStyle = '#fb7185';
      ctx.fillText(hearts || '—', W - 14, 22);

      if (!started || paused || over) {
        ctx.fillStyle = 'rgba(2,6,23,0.74)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
        ctx.font = 'bold 38px Arial, sans-serif';
        ctx.fillText(over ? 'Game Over' : paused ? 'Paused' : 'Space Shooter', W / 2, H / 2 - 28);
        ctx.font = '18px Arial, sans-serif';
        ctx.fillText(over ? 'Final score: ' + score + ' · Wave ' + wave : paused ? 'Press Resume to continue' : 'Press Start — arrows/A,D move, Space shoots', W / 2, H / 2 + 16);
        if (!started) ctx.fillText('Touch: drag to move, hold to fire', W / 2, H / 2 + 44);
      }
    }

    function spawnEnemy() {
      var t = tuning();
      var tough = wave >= 3 && Math.random() < 0.22;
      enemies.push({
        x: 30 + Math.random() * (W - 60), y: -24,
        w: tough ? 46 : 36, h: tough ? 36 : 30,
        hp: tough ? 3 : 1,
        speed: t.enemySpeed * (0.8 + Math.random() * 0.5) + wave * 5,
        drift: (Math.random() - 0.5) * 46,
        fireIn: 0.8 + Math.random() * 1.8
      });
    }
    function hitPlayer() {
      if (invuln > 0 || over) return;
      lives--; invuln = 1.6; beep(150, 240);
      if (lives <= 0) {
        over = true; stopLoop(); draw();
        var msg = 'Game over! Final score: ' + score + ' on wave ' + wave;
        status(msg);
        if (env.gameOver) env.gameOver(msg);
      } else {
        hudStatus(); draw();
      }
    }
    function overlap(ax, ay, aw, ah, bx, by, bw, bh) {
      return Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;
    }

    function update(dt) {
      var t = tuning(), i, j;
      for (i = 0; i < stars.length; i++) {
        stars[i].y += stars[i].v * dt;
        if (stars[i].y > H) { stars[i].y = -2; stars[i].x = Math.random() * W; }
      }
      if (keys.ArrowLeft || keys.a || keys.A) player.x -= player.speed * dt;
      if (keys.ArrowRight || keys.d || keys.D) player.x += player.speed * dt;
      if (keys.ArrowUp || keys.w || keys.W) player.y -= player.speed * 0.72 * dt;
      if (keys.ArrowDown || keys.s || keys.S) player.y += player.speed * 0.72 * dt;
      if (pointerX != null) player.x += (pointerX - player.x) * Math.min(1, dt * 14);
      player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x));
      player.y = Math.max(H * 0.45, Math.min(H - 30, player.y));
      if (invuln > 0) invuln -= dt;

      fireTimer -= dt;
      if ((keys[' '] || pointerFiring) && fireTimer <= 0) {
        bullets.push({ x: player.x, y: player.y - player.h / 2 });
        fireTimer = 0.19; beep(760, 35);
      }
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer = Math.max(0.28, t.spawn - wave * 0.045) * (0.75 + Math.random() * 0.5);
      }
      for (i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y -= t.bulletSpeed * dt;
        if (bullets[i].y < -16) bullets.splice(i, 1);
      }
      for (i = enemyBullets.length - 1; i >= 0; i--) {
        enemyBullets[i].y += 245 * dt;
        enemyBullets[i].x += (enemyBullets[i].vx || 0) * dt;
        if (enemyBullets[i].y > H + 12) { enemyBullets.splice(i, 1); continue; }
        if (overlap(enemyBullets[i].x, enemyBullets[i].y, 8, 8, player.x, player.y, player.w * 0.72, player.h * 0.8)) {
          enemyBullets.splice(i, 1); hitPlayer();
          if (over) return;
        }
      }
      for (i = enemies.length - 1; i >= 0; i--) {
        var e = enemies[i];
        e.y += e.speed * dt;
        e.x += e.drift * dt;
        if (e.x < 24 || e.x > W - 24) e.drift *= -1;
        e.x = Math.max(20, Math.min(W - 20, e.x));
        if (t.enemyFire > 0 && e.y > 0) {
          e.fireIn -= dt;
          if (e.fireIn <= 0) {
            e.fireIn = (1.4 + Math.random() * 1.8) / t.enemyFire * 0.55;
            enemyBullets.push({ x: e.x, y: e.y + e.h / 2, vx: Math.max(-70, Math.min(70, (player.x - e.x) * 0.35)) });
          }
        }
        if (e.y > H + 30) {
          enemies.splice(i, 1);
          hitPlayer();
          if (over) return;
          continue;
        }
        if (overlap(e.x, e.y, e.w * 0.82, e.h * 0.82, player.x, player.y, player.w * 0.74, player.h * 0.82)) {
          enemies.splice(i, 1);
          hitPlayer();
          if (over) return;
          continue;
        }
        for (j = bullets.length - 1; j >= 0; j--) {
          if (overlap(bullets[j].x, bullets[j].y, 6, 16, e.x, e.y, e.w, e.h)) {
            bullets.splice(j, 1);
            e.hp--;
            if (e.hp <= 0) {
              enemies.splice(i, 1);
              kills++;
              addScore(e.w > 40 ? 50 : 25);
              beep(980, 70);
              var newWave = Math.floor(kills / 10) + 1;
              if (newWave > wave) { wave = newWave; beep(660, 150); }
              hudStatus();
            } else beep(420, 45);
            break;
          }
        }
      }
    }

    function loop(ts) {
      if (destroyed || paused || over || !started) { raf = null; return; }
      if (!lastTime) lastTime = ts;
      var dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      update(dt);
      if (!over) { draw(); raf = requestAnimationFrame(loop); }
    }
    function startLoop() {
      stopLoop(); lastTime = 0;
      raf = requestAnimationFrame(loop);
    }
    function stopLoop() {
      if (raf != null) { cancelAnimationFrame(raf); raf = null; }
    }

    function onKeyDown(e) {
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].indexOf(e.key) >= 0) e.preventDefault();
      keys[e.key] = true;
    }
    function onKeyUp(e) {
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].indexOf(e.key) >= 0) e.preventDefault();
      keys[e.key] = false;
    }
    function pointerPos(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * W / rect.width, y: (e.clientY - rect.top) * H / rect.height };
    }
    function onPointerDown(e) {
      e.preventDefault();
      var p = pointerPos(e); pointerX = p.x; pointerFiring = true;
    }
    function onPointerMove(e) {
      if (!pointerFiring) return;
      e.preventDefault();
      pointerX = pointerPos(e).x;
    }
    function onPointerUp(e) {
      e.preventDefault();
      pointerFiring = false; pointerX = null;
    }

    reset(); started = false; setScore(0);
    status('Press Start — arrows/A,D move, Space shoots');
    draw();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.style.touchAction = 'none';

    return {
      start: function () {
        if (destroyed) return;
        if (!started || over) reset();
        started = true; paused = false;
        draw(); hudStatus(); startLoop();
      },
      pause: function () {
        if (!started || over) return;
        paused = true; stopLoop(); keys = {}; pointerFiring = false;
        draw(); status('Paused — wave ' + wave + ', score ' + score);
      },
      resume: function () {
        if (!started || over) return;
        paused = false; draw(); hudStatus(); startLoop();
      },
      restart: function () {
        if (destroyed) return;
        reset(); started = true; draw(); hudStatus(); startLoop();
      },
      setDifficulty: function (d) { difficulty = d; status('Difficulty: ' + d + ' — enemy speed/spawn updated'); },
      destroy: function () {
        destroyed = true; stopLoop();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
      }
    };
  }
};
