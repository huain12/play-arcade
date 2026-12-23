window.PlayArcadeGames = window.PlayArcadeGames || {};
window.PlayArcadeGames['memory-cards'] = {
  init(env) {
    var canvas = env.canvas, ctx = env.ctx, W = env.W || 480, H = env.H || 480;
    var difficulty = env.difficulty || 'medium';
    var SYMBOLS = ['★','♥','◆','●','▲','■','✿','☀','☾','♞','⚑','✈'];
    var COLORS = ['#f59e0b','#ef4444','#8b5cf6','#06b6d4','#22c55e','#ec4899','#f97316','#eab308','#6366f1','#14b8a6','#a855f7','#3b82f6'];
    var cards = [], cols = 4, rows = 4, flipped = [], matched = 0, moves = 0, seconds = 0, score = 0;
    var started = false, paused = false, over = false, destroyed = false, lock = false, cursor = 0;
    var timer = null, flipTimer = null;

    function status(t) { if (env.setStatus) env.setStatus(t); }
    function beep(f, d) { if (env.beep) try { env.beep(f, d); } catch (e) {} }
    function setScore(n) { score = Math.max(0, n); if (env.setScore) env.setScore(score); }
    function fmtTime(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

    function layout() {
      if (difficulty === 'easy') { cols = 4; rows = 3; }
      else if (difficulty === 'hard') { cols = 6; rows = 4; }
      else { cols = 4; rows = 4; }
    }
    function buildDeck() {
      layout();
      var pairs = cols * rows / 2, deck = [], i;
      for (i = 0; i < pairs; i++) { deck.push(i); deck.push(i); }
      for (i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t;
      }
      cards = deck.map(function (sym) { return { sym: sym, faceUp: false, matched: false }; });
    }
    function reset() {
      stopTimer(); clearTimeout(flipTimer); flipTimer = null;
      buildDeck();
      flipped = []; matched = 0; moves = 0; seconds = 0; over = false; paused = false; lock = false; cursor = 0;
      setScore(0);
    }
    function startTimer() {
      stopTimer();
      timer = setInterval(function () {
        if (paused || over || destroyed) return;
        seconds++;
        status('Moves: ' + moves + ' · Time: ' + fmtTime(seconds) + ' · Pairs: ' + matched + '/' + (cards.length / 2));
        draw();
      }, 1000);
    }
    function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

    function cardRect(i) {
      var pad = 18, gap = 10, top = 52;
      var cw = (W - pad * 2 - gap * (cols - 1)) / cols;
      var ch = (H - top - pad - gap * (rows - 1)) / rows;
      return { x: pad + (i % cols) * (cw + gap), y: top + Math.floor(i / cols) * (ch + gap), w: cw, h: ch };
    }
    function draw() {
      if (destroyed) return;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('Moves: ' + moves + '    Time: ' + fmtTime(seconds) + '    Pairs: ' + matched + '/' + (cards.length / 2), W / 2, 26);
      for (var i = 0; i < cards.length; i++) {
        var r = cardRect(i), card = cards[i];
        ctx.fillStyle = card.matched ? '#14532d' : card.faceUp ? '#f8fafc' : '#2563eb';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.w, r.h, 10); else ctx.rect(r.x, r.y, r.w, r.h);
        ctx.fill();
        if (started && !over && i === cursor) {
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 8); else ctx.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
          ctx.stroke();
        }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (card.faceUp || card.matched) {
          ctx.fillStyle = COLORS[card.sym % COLORS.length];
          ctx.font = 'bold ' + Math.min(r.w, r.h) * 0.52 + 'px Arial, sans-serif';
          ctx.fillText(SYMBOLS[card.sym % SYMBOLS.length], r.x + r.w / 2, r.y + r.h / 2 + 2);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = 'bold ' + Math.min(r.w, r.h) * 0.42 + 'px Arial, sans-serif';
          ctx.fillText('?', r.x + r.w / 2, r.y + r.h / 2 + 2);
        }
      }
      if (!started || paused || over) {
        ctx.fillStyle = 'rgba(15,23,42,0.74)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 36px Arial, sans-serif';
        ctx.fillText(over ? 'You Win!' : paused ? 'Paused' : 'Memory Cards', W / 2, H / 2 - 24);
        ctx.font = '18px Arial, sans-serif';
        ctx.fillText(over ? moves + ' moves in ' + fmtTime(seconds) : paused ? 'Press Resume to continue' : 'Press Start — match all the pairs', W / 2, H / 2 + 22);
      }
    }

    function scheduleFlipBack() {
      clearTimeout(flipTimer);
      flipTimer = setTimeout(function () {
        flipTimer = null;
        if (destroyed || paused) return;
        flipped.forEach(function (idx) { if (!cards[idx].matched) cards[idx].faceUp = false; });
        flipped = []; lock = false; draw();
      }, 750);
    }

    function flip(i) {
      if (!started || paused || over || destroyed || lock) return;
      var card = cards[i];
      if (!card || card.faceUp || card.matched) return;
      cursor = i;
      card.faceUp = true; flipped.push(i); beep(520, 60); draw();
      if (flipped.length < 2) return;
      moves++;
      var a = cards[flipped[0]], b = cards[flipped[1]];
      if (a.sym === b.sym) {
        a.matched = true; b.matched = true; matched++;
        flipped = [];
        setScore(score + 100);
        beep(880, 130); draw();
        if (matched === cards.length / 2) {
          over = true; stopTimer();
          var bonus = Math.max(0, 300 - moves * 5 - seconds * 2);
          setScore(score + bonus);
          draw();
          var msg = 'All pairs matched in ' + moves + ' moves and ' + fmtTime(seconds) + '! Score: ' + score;
          status(msg);
          if (env.gameOver) env.gameOver(msg);
        } else {
          status('Match! Moves: ' + moves + ' · Time: ' + fmtTime(seconds) + ' · Pairs: ' + matched + '/' + (cards.length / 2));
        }
      } else {
        setScore(score - 5);
        beep(220, 110);
        lock = true;
        status('No match. Moves: ' + moves + ' · Time: ' + fmtTime(seconds));
        scheduleFlipBack();
      }
    }

    function onPointer(e) {
      e.preventDefault();
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * W / rect.width;
      var y = (e.clientY - rect.top) * H / rect.height;
      for (var i = 0; i < cards.length; i++) {
        var r = cardRect(i);
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { flip(i); return; }
      }
    }
    function onKey(e) {
      var k = e.key;
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].indexOf(k) >= 0) e.preventDefault();
      if (!started || paused || over) return;
      if (k === 'ArrowLeft') cursor = cursor % cols === 0 ? cursor + cols - 1 : cursor - 1;
      else if (k === 'ArrowRight') cursor = cursor % cols === cols - 1 ? cursor - cols + 1 : cursor + 1;
      else if (k === 'ArrowUp') cursor = cursor < cols ? cursor + cols * (rows - 1) : cursor - cols;
      else if (k === 'ArrowDown') cursor = cursor >= cols * (rows - 1) ? cursor - cols * (rows - 1) : cursor + cols;
      else if (k === 'Enter' || k === ' ') { flip(cursor); return; }
      else return;
      draw();
    }

    reset(); started = false; setScore(0);
    status('Press Start — match all ' + (cards.length / 2) + ' pairs (' + difficulty + ')');
    draw();
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.style.touchAction = 'none';

    return {
      start: function () {
        if (destroyed) return;
        if (!started || over) reset();
        started = true; paused = false;
        startTimer(); draw();
        status('Find the pairs! Moves: ' + moves + ' · Time: ' + fmtTime(seconds));
      },
      pause: function () {
        if (!started || over) return;
        paused = true; stopTimer();
        clearTimeout(flipTimer); flipTimer = null;
        draw(); status('Paused at ' + fmtTime(seconds));
      },
      resume: function () {
        if (!started || over) return;
        paused = false; startTimer();
        if (lock && flipped.length === 2) scheduleFlipBack();
        draw(); status('Moves: ' + moves + ' · Time: ' + fmtTime(seconds));
      },
      restart: function () {
        if (destroyed) return;
        reset(); started = true; startTimer(); draw();
        status('New game — match all ' + (cards.length / 2) + ' pairs');
      },
      setDifficulty: function (d) {
        difficulty = d;
        if (!started || over) { reset(); started = false; draw(); }
        status('Difficulty: ' + d + ' — grid applies on next game');
      },
      destroy: function () {
        destroyed = true; stopTimer();
        clearTimeout(flipTimer); flipTimer = null;
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointer);
      }
    };
  }
};
