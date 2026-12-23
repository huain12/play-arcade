(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};
  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  var GLYPH = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  };
  var PST_P = [0,0,0,0,0,0,0,0, 5,10,10,-20,-20,10,10,5, 5,-5,-10,0,0,-10,-5,5,
    0,0,0,20,20,0,0,0, 5,5,10,25,25,10,5,5, 10,10,20,30,30,20,10,10,
    50,50,50,50,50,50,50,50, 0,0,0,0,0,0,0,0];
  var PST_N = [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,5,5,0,-20,-40,
    -30,5,10,15,15,10,5,-30, -30,0,15,20,20,15,0,-30, -30,5,15,20,20,15,5,-30,
    -30,0,10,15,15,10,0,-30, -40,-20,0,0,0,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50];
  function opp(c) { return c === 'w' ? 'b' : 'w'; }
  function inside(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

  function initialState() {
    var back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'], board = [], r, c;
    for (r = 0; r < 8; r++) { board.push([]); for (c = 0; c < 8; c++) board[r].push(null); }
    for (c = 0; c < 8; c++) {
      board[0][c] = { t: back[c], c: 'b' }; board[1][c] = { t: 'p', c: 'b' };
      board[6][c] = { t: 'p', c: 'w' }; board[7][c] = { t: back[c], c: 'w' };
    }
    return { board: board, turn: 'w', castling: { wK: true, wQ: true, bK: true, bQ: true }, ep: null, half: 0 };
  }
  function cloneState(s) {
    return {
      board: s.board.map(function (row) { return row.slice(); }),
      turn: s.turn, ep: s.ep, half: s.half,
      castling: { wK: s.castling.wK, wQ: s.castling.wQ, bK: s.castling.bK, bQ: s.castling.bQ }
    };
  }
  function kingPos(board, color) {
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = board[r][c]; if (p && p.t === 'k' && p.c === color) return { r: r, c: c };
    }
    return null;
  }
  function isAttacked(board, r, c, by) {
    var dr, dc, nr, nc, p, i;
    // pawns: a pawn of colour `by` attacks from the row behind its direction
    var pr = by === 'w' ? r + 1 : r - 1;
    for (dc = -1; dc <= 1; dc += 2) {
      if (inside(pr, c + dc)) { p = board[pr][c + dc]; if (p && p.c === by && p.t === 'p') return true; }
    }
    var kn = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (i = 0; i < 8; i++) {
      nr = r + kn[i][0]; nc = c + kn[i][1];
      if (inside(nr, nc)) { p = board[nr][nc]; if (p && p.c === by && p.t === 'n') return true; }
    }
    for (dr = -1; dr <= 1; dr++) for (dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      if (inside(r + dr, c + dc)) { p = board[r + dr][c + dc]; if (p && p.c === by && p.t === 'k') return true; }
    }
    var dirs = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    for (i = 0; i < 8; i++) {
      dr = dirs[i][0]; dc = dirs[i][1]; nr = r + dr; nc = c + dc;
      while (inside(nr, nc)) {
        p = board[nr][nc];
        if (p) {
          if (p.c === by && (p.t === 'q' || (i < 4 && p.t === 'r') || (i >= 4 && p.t === 'b'))) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    return false;
  }
  function pseudoMoves(s, color) {
    var board = s.board, moves = [], r, c;
    function add(fr, fc, tr, tc, extra) {
      var m = { fr: fr, fc: fc, tr: tr, tc: tc, captured: board[tr][tc] || null };
      if (extra) for (var k in extra) m[k] = extra[k];
      moves.push(m);
    }
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      var p = board[r][c]; if (!p || p.c !== color) continue;
      var dr, dc, nr, nc, q, i;
      if (p.t === 'p') {
        var dir = color === 'w' ? -1 : 1, startRow = color === 'w' ? 6 : 1, promoRow = color === 'w' ? 0 : 7;
        if (inside(r + dir, c) && !board[r + dir][c]) {
          add(r, c, r + dir, c, r + dir === promoRow ? { promo: true } : null);
          if (r === startRow && !board[r + 2 * dir][c]) add(r, c, r + 2 * dir, c, { double: true });
        }
        for (dc = -1; dc <= 1; dc += 2) {
          nr = r + dir; nc = c + dc; if (!inside(nr, nc)) continue;
          q = board[nr][nc];
          if (q && q.c !== color) add(r, c, nr, nc, nr === promoRow ? { promo: true } : null);
          else if (!q && s.ep && s.ep.r === nr && s.ep.c === nc) {
            var capPawn = board[r][nc];
            if (capPawn && capPawn.t === 'p' && capPawn.c !== color) add(r, c, nr, nc, { ep: true, captured: capPawn });
          }
        }
      } else if (p.t === 'n' || p.t === 'k') {
        var offs = p.t === 'n'
          ? [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
          : [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for (i = 0; i < offs.length; i++) {
          nr = r + offs[i][0]; nc = c + offs[i][1]; if (!inside(nr, nc)) continue;
          q = board[nr][nc]; if (!q || q.c !== color) add(r, c, nr, nc);
        }
      } else {
        var dirs = p.t === 'r' ? [[-1,0],[1,0],[0,-1],[0,1]]
          : p.t === 'b' ? [[-1,-1],[-1,1],[1,-1],[1,1]]
          : [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
        for (i = 0; i < dirs.length; i++) {
          nr = r + dirs[i][0]; nc = c + dirs[i][1];
          while (inside(nr, nc)) {
            q = board[nr][nc];
            if (!q) add(r, c, nr, nc);
            else { if (q.c !== color) add(r, c, nr, nc); break; }
            nr += dirs[i][0]; nc += dirs[i][1];
          }
        }
      }
    }
    return moves;
  }
  function applyMove(s, m) {
    var ns = cloneState(s), board = ns.board, p = board[m.fr][m.fc];
    board[m.fr][m.fc] = null;
    if (m.ep) board[m.fr][m.tc] = null;
    board[m.tr][m.tc] = m.promo ? { t: 'q', c: p.c } : p; // auto-queen
    if (m.castle) {
      var row = m.tr;
      if (m.tc === 6) { board[row][5] = board[row][7]; board[row][7] = null; }
      else { board[row][3] = board[row][0]; board[row][0] = null; }
    }
    // castling rights
    if (p.t === 'k') { if (p.c === 'w') { ns.castling.wK = ns.castling.wQ = false; } else { ns.castling.bK = ns.castling.bQ = false; } }
    function rookHome(r, c, key) { if ((m.fr === r && m.fc === c) || (m.tr === r && m.tc === c)) ns.castling[key] = false; }
    rookHome(7, 7, 'wK'); rookHome(7, 0, 'wQ'); rookHome(0, 7, 'bK'); rookHome(0, 0, 'bQ');
    ns.ep = m.double ? { r: (m.fr + m.tr) / 2, c: m.fc } : null;
    ns.half = (p.t === 'p' || m.captured) ? 0 : s.half + 1;
    ns.turn = opp(s.turn);
    return ns;
  }
  function legalMoves(s, color) {
    color = color || s.turn;
    var moves = pseudoMoves(s, color).filter(function (m) {
      var ns = applyMove(s, m), kp = kingPos(ns.board, color);
      return kp && !isAttacked(ns.board, kp.r, kp.c, opp(color));
    });
    // castling: rights, empty squares, king not in / passing through check
    var row = color === 'w' ? 7 : 0, enemy = opp(color), board = s.board;
    var king = board[row][4];
    if (king && king.t === 'k' && king.c === color && !isAttacked(board, row, 4, enemy)) {
      var kSide = color === 'w' ? s.castling.wK : s.castling.bK;
      var qSide = color === 'w' ? s.castling.wQ : s.castling.bQ;
      var rookK = board[row][7], rookQ = board[row][0];
      if (kSide && rookK && rookK.t === 'r' && rookK.c === color &&
          !board[row][5] && !board[row][6] &&
          !isAttacked(board, row, 5, enemy) && !isAttacked(board, row, 6, enemy)) {
        moves.push({ fr: row, fc: 4, tr: row, tc: 6, castle: 'K', captured: null });
      }
      if (qSide && rookQ && rookQ.t === 'r' && rookQ.c === color &&
          !board[row][1] && !board[row][2] && !board[row][3] &&
          !isAttacked(board, row, 3, enemy) && !isAttacked(board, row, 2, enemy)) {
        moves.push({ fr: row, fc: 4, tr: row, tc: 2, castle: 'Q', captured: null });
      }
    }
    return moves;
  }
  function evaluate(s) { // from White's perspective
    var score = 0;
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c]; if (!p) continue;
      var v = VAL[p.t];
      if (p.t === 'p') v += p.c === 'w' ? PST_P[r * 8 + c] : PST_P[(7 - r) * 8 + c];
      if (p.t === 'n') v += p.c === 'w' ? PST_N[r * 8 + c] : PST_N[(7 - r) * 8 + c];
      score += p.c === 'w' ? v : -v;
    }
    return score;
  }
  function search(s, depth, alpha, beta) {
    var moves = legalMoves(s, s.turn);
    if (moves.length === 0) {
      var kp = kingPos(s.board, s.turn);
      if (kp && isAttacked(s.board, kp.r, kp.c, opp(s.turn))) return s.turn === 'w' ? -100000 - depth : 100000 + depth;
      return 0; // stalemate
    }
    if (depth === 0 || s.half >= 100) return evaluate(s);
    moves.sort(function (a, b) { return (b.captured ? VAL[b.captured.t] : 0) - (a.captured ? VAL[a.captured.t] : 0); });
    var i, v;
    if (s.turn === 'w') {
      var bestW = -Infinity;
      for (i = 0; i < moves.length; i++) {
        v = search(applyMove(s, moves[i]), depth - 1, alpha, beta);
        bestW = Math.max(bestW, v); alpha = Math.max(alpha, v);
        if (beta <= alpha) break;
      }
      return bestW;
    }
    var bestB = Infinity;
    for (i = 0; i < moves.length; i++) {
      v = search(applyMove(s, moves[i]), depth - 1, alpha, beta);
      bestB = Math.min(bestB, v); beta = Math.min(beta, v);
      if (beta <= alpha) break;
    }
    return bestB;
  }
  function pickAiMove(s, difficulty) {
    var moves = legalMoves(s, s.turn);
    if (!moves.length) return null;
    if (difficulty === 'easy' && Math.random() < 0.35) return moves[(Math.random() * moves.length) | 0];
    var depth = difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 1;
    var noise = difficulty === 'easy' ? 90 : difficulty === 'medium' ? 25 : 4;
    var best = null, bestVal = Infinity; // AI plays Black: minimise White score
    moves.sort(function () { return Math.random() - 0.5; });
    moves.forEach(function (m) {
      var v = search(applyMove(s, m), depth - 1, -Infinity, Infinity) + Math.random() * noise;
      if (v < bestVal) { bestVal = v; best = m; }
    });
    return best;
  }

  window.PlayArcadeGames['chess'] = {
    init: function (env) {
      var ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'easy';
      var SQ = 55, OX = (W - SQ * 8) / 2, OY = 40;
      var state = 'idle', game = initialState(), history = [];
      var selected = null, legal = [], lastMove = null, twoPlayer = false;
      var cursor = { r: 6, c: 4 }, aiTimer = 0, destroyed = false, capturedByWhite = 0;
      var btn = { x: W - 118, y: 6, w: 108, h: 28 };

      function humanTurn() { return state === 'running' && (twoPlayer || game.turn === 'w'); }
      function reset() {
        game = initialState(); history = []; selected = null; lastMove = null;
        capturedByWhite = 0; legal = legalMoves(game, 'w');
        env.setScore(0);
        env.setStatus(twoPlayer ? 'White to move (2P). Key T toggles AI.' : 'You are White. Click a piece, then a highlighted square.');
      }
      function statusAfterMove() {
        var moves = legalMoves(game, game.turn);
        var kp = kingPos(game.board, game.turn);
        var inCheck = kp && isAttacked(game.board, kp.r, kp.c, opp(game.turn));
        var who = game.turn === 'w' ? 'White' : 'Black';
        if (moves.length === 0) {
          state = 'over';
          var msg = inCheck ? 'Checkmate! ' + (game.turn === 'w' ? 'Black' : 'White') + ' wins.'
                            : 'Stalemate — draw.';
          env.setStatus(msg); env.gameOver(msg); env.beep(inCheck ? 300 : 500, 300);
          return moves;
        }
        if (game.half >= 100) {
          state = 'over'; env.setStatus('Draw (50-move rule).'); env.gameOver('Draw (50-move rule).');
          return moves;
        }
        env.setStatus(who + ' to move' + (inCheck ? ' — check!' : '') +
          (!twoPlayer && game.turn === 'b' ? ' (AI thinking…)' : ''));
        if (inCheck) env.beep(950, 120);
        return moves;
      }
      function doMove(m) {
        history.push(cloneState(game));
        if (m.captured && game.turn === 'w') { capturedByWhite += VAL[m.captured.t] / 10; env.setScore(capturedByWhite); }
        game = applyMove(game, m); lastMove = m; selected = null;
        env.beep(m.captured ? 420 : 640, 60);
        legal = statusAfterMove(); draw();
        maybeAi();
      }
      function maybeAi() {
        if (twoPlayer || state !== 'running' || game.turn !== 'b') return;
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () {
          if (destroyed || twoPlayer || state !== 'running' || game.turn !== 'b') return;
          var m = pickAiMove(game, difficulty);
          if (m) doMove(m);
        }, 420);
      }
      function selectOrMove(r, c) {
        if (!humanTurn()) return;
        if (selected) {
          for (var i = 0; i < legal.length; i++) {
            var m = legal[i];
            if (m.fr === selected.r && m.fc === selected.c && m.tr === r && m.tc === c) { doMove(m); return; }
          }
        }
        var p = game.board[r][c];
        if (p && p.c === game.turn) { selected = { r: r, c: c }; cursor = { r: r, c: c }; env.beep(760, 40); }
        else selected = null;
        draw();
      }
      function draw() {
        ctx.fillStyle = '#20242e'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        // header + 2P toggle button
        ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(state === 'over' ? 'Game over' : (game.turn === 'w' ? '♔ White to move' : '♚ Black to move'), 12, 20);
        ctx.fillStyle = twoPlayer ? '#2e7d32' : '#37474f';
        ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
        ctx.strokeStyle = '#90a4ae'; ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(twoPlayer ? '2P: ON (T)' : '2P: OFF (T)', btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
        var kp = kingPos(game.board, game.turn);
        var inCheck = kp && state !== 'idle' && isAttacked(game.board, kp.r, kp.c, opp(game.turn));
        for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
          var x = OX + c * SQ, y = OY + r * SQ;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ecdcb9' : '#a5714f';
          ctx.fillRect(x, y, SQ, SQ);
          if (lastMove && ((lastMove.fr === r && lastMove.fc === c) || (lastMove.tr === r && lastMove.tc === c))) {
            ctx.fillStyle = 'rgba(255,235,59,0.45)'; ctx.fillRect(x, y, SQ, SQ);
          }
          if (inCheck && kp.r === r && kp.c === c) { ctx.fillStyle = 'rgba(229,57,53,0.65)'; ctx.fillRect(x, y, SQ, SQ); }
          if (selected && selected.r === r && selected.c === c) {
            ctx.strokeStyle = '#1e88e5'; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, SQ - 4, SQ - 4);
          }
          if (cursor.r === r && cursor.c === c && state === 'running') {
            ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.strokeRect(x + 5, y + 5, SQ - 10, SQ - 10);
          }
          if (c === 0) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.font = '11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(String(8 - r), x + 3, y + 9); }
          if (r === 7) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.font = '11px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('abcdefgh'[c], x + SQ - 3, y + SQ - 9); }
          var p = game.board[r][c];
          if (p) {
            ctx.font = '42px serif'; ctx.textAlign = 'center';
            ctx.fillStyle = p.c === 'w' ? '#ffffff' : '#111111';
            ctx.strokeStyle = p.c === 'w' ? '#333' : '#ccc'; ctx.lineWidth = 1;
            ctx.fillText(GLYPH[p.c][p.t], x + SQ / 2, y + SQ / 2 + 2);
            ctx.strokeText(GLYPH[p.c][p.t], x + SQ / 2, y + SQ / 2 + 2);
          }
        }
        if (selected && humanTurn()) {
          legal.forEach(function (m) {
            if (m.fr !== selected.r || m.fc !== selected.c) return;
            var x = OX + m.tc * SQ + SQ / 2, y = OY + m.tr * SQ + SQ / 2;
            ctx.beginPath(); ctx.arc(x, y, m.captured ? 24 : 9, 0, 6.283);
            if (m.captured) { ctx.strokeStyle = 'rgba(30,136,229,0.9)'; ctx.lineWidth = 4; ctx.stroke(); }
            else { ctx.fillStyle = 'rgba(30,136,229,0.75)'; ctx.fill(); }
          });
        }
        if (state === 'idle') overlay('♞ Chess', 'You play White vs the AI.\nClick a piece to see legal moves.\nT = 2-player toggle · U = undo\nPromotion auto-queens. Press Start.');
        else if (state === 'paused') overlay('Paused', 'Press Resume to continue.');
        else if (state === 'over') overlay('Game Over', 'Press Restart for a new game.');
      }
      function overlay(title, body) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, OY, W, SQ * 8);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(title, W / 2, H / 2 - 60);
        ctx.font = '17px sans-serif';
        body.split('\n').forEach(function (line, i) { ctx.fillText(line, W / 2, H / 2 - 12 + i * 26); });
      }
      function toggle2P() {
        twoPlayer = !twoPlayer; selected = null;
        env.setStatus(twoPlayer ? '2-player mode ON. ' + (game.turn === 'w' ? 'White' : 'Black') + ' to move.'
                                : 'AI mode ON. You are White.');
        draw(); maybeAi();
      }
      function undo() {
        if (!history.length || state === 'idle') return;
        clearTimeout(aiTimer);
        var steps = (!twoPlayer && history.length >= 2 && game.turn === 'w') ? 2 : 1;
        for (var i = 0; i < steps; i++) game = history.pop();
        state = 'running'; selected = null; lastMove = null;
        legal = legalMoves(game, game.turn);
        env.setStatus('Undone. ' + (game.turn === 'w' ? 'White' : 'Black') + ' to move.');
        draw(); maybeAi();
      }
      function onPointer(e) {
        e.preventDefault();
        var rect = env.canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) * W / rect.width, y = (e.clientY - rect.top) * H / rect.height;
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) { toggle2P(); return; }
        if (state === 'idle' || state === 'over') return;
        var c = Math.floor((x - OX) / SQ), r = Math.floor((y - OY) / SQ);
        if (inside(r, c)) selectOrMove(r, c);
      }
      function onKey(e) {
        if (e.code === 'KeyT') { toggle2P(); return; }
        if (e.code === 'KeyU') { undo(); return; }
        if (state !== 'running') return;
        var moved = true;
        if (e.code === 'ArrowUp') cursor.r = Math.max(0, cursor.r - 1);
        else if (e.code === 'ArrowDown') cursor.r = Math.min(7, cursor.r + 1);
        else if (e.code === 'ArrowLeft') cursor.c = Math.max(0, cursor.c - 1);
        else if (e.code === 'ArrowRight') cursor.c = Math.min(7, cursor.c + 1);
        else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); selectOrMove(cursor.r, cursor.c); return; }
        else moved = false;
        if (moved) { e.preventDefault(); draw(); }
      }
      env.canvas.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey);
      reset(); draw();

      var api = {
        start: function () {
          if (state === 'over' || state === 'idle') reset();
          state = 'running'; draw(); maybeAi();
        },
        pause: function () { if (state === 'running') { state = 'paused'; clearTimeout(aiTimer); env.setStatus('Paused'); draw(); } },
        resume: function () { if (state === 'paused') { state = 'running'; env.setStatus((game.turn === 'w' ? 'White' : 'Black') + ' to move.'); draw(); maybeAi(); } },
        restart: function () { clearTimeout(aiTimer); reset(); state = 'running'; draw(); },
        setDifficulty: function (d) { difficulty = d; env.setStatus('AI difficulty: ' + d); draw(); },
        destroy: function () {
          destroyed = true; clearTimeout(aiTimer);
          env.canvas.removeEventListener('pointerdown', onPointer);
          window.removeEventListener('keydown', onKey);
        }
      };
      return api;
    }
  };
})();
