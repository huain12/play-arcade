(function () {
  'use strict';
  window.PlayArcadeGames = window.PlayArcadeGames || {};
  // Board values: 1 = red man (human, bottom, moves up), 2 = red king,
  //              -1 = black man (AI, top, moves down), -2 = black king.
  // American/English rules: men move & capture diagonally forward only,
  // kings move/capture one square in any diagonal direction.
  // Captures are mandatory and multi-jumps must be completed.
  function inside(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function side(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function initialBoard() {
    var b = [], r, c;
    for (r = 0; r < 8; r++) { b.push([]); for (c = 0; c < 8; c++) b[r].push(0); }
    for (r = 0; r < 3; r++) for (c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = -1;
    for (r = 5; r < 8; r++) for (c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = 1;
    return b;
  }
  function clone(b) { return b.map(function (row) { return row.slice(); }); }
  function dirsFor(v) {
    if (Math.abs(v) === 2) return [[-1,-1],[-1,1],[1,-1],[1,1]];
    return v > 0 ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]];
  }
  // Single steps (one move or one jump) for `turn` (+1 red / -1 black).
  // If any capture exists, only captures are returned (mandatory capture).
  // `onlyFrom` restricts to one piece (mid multi-jump).
  function steps(b, turn, onlyFrom) {
    var captures = [], moves = [], r, c;
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      var v = b[r][c]; if (side(v) !== turn) continue;
      if (onlyFrom && (onlyFrom.r !== r || onlyFrom.c !== c)) continue;
      var dirs = dirsFor(v);
      for (var i = 0; i < dirs.length; i++) {
        var dr = dirs[i][0], dc = dirs[i][1];
        var r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
        if (inside(r2, c2) && side(b[r1][c1]) === -turn && b[r2][c2] === 0) {
          captures.push({ fr: r, fc: c, tr: r2, tc: c2, cr: r1, cc: c1, capture: true });
        } else if (!onlyFrom && inside(r1, c1) && b[r1][c1] === 0) {
          moves.push({ fr: r, fc: c, tr: r1, tc: c1, capture: false });
        }
      }
    }
    return captures.length ? captures : moves;
  }
  function applyStep(b, m) {
    var nb = clone(b), v = nb[m.fr][m.fc];
    nb[m.fr][m.fc] = 0;
    if (m.capture) nb[m.cr][m.cc] = 0;
    if (Math.abs(v) === 1 && ((v > 0 && m.tr === 0) || (v < 0 && m.tr === 7))) v = v > 0 ? 2 : -2;
    nb[m.tr][m.tc] = v;
    return nb;
  }
  // Complete turns for search: a capture turn includes the whole multi-jump.
  function fullTurns(b, turn) {
    var s = steps(b, turn, null), out = [];
    if (!s.length) return out;
    if (!s[0].capture) {
      return s.map(function (m) { return { board: applyStep(b, m), path: [m], capture: false }; });
    }
    function dfs(board, from, path) {
      var next = steps(board, turn, from).filter(function (m) { return m.capture; });
      // A man crowned by the jump stops there (American rules).
      var crowned = path.length && Math.abs(board[from.r][from.c]) === 2 &&
        path[path.length - 1].wasMan;
      if (!next.length || crowned) { out.push({ board: board, path: path, capture: true }); return; }
      next.forEach(function (m) {
        m.wasMan = Math.abs(board[m.fr][m.fc]) === 1;
        dfs(applyStep(board, m), { r: m.tr, c: m.tc }, path.concat([m]));
      });
    }
    s.forEach(function (m) {
      m.wasMan = Math.abs(b[m.fr][m.fc]) === 1;
      dfs(applyStep(b, m), { r: m.tr, c: m.tc }, [m]);
    });
    return out;
  }
  function evaluate(b) { // from Red's perspective
    var score = 0;
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var v = b[r][c]; if (!v) continue;
      var val = Math.abs(v) === 2 ? 300 : 100;
      if (Math.abs(v) === 1) val += v > 0 ? (7 - r) * 4 : r * 4; // advancement
      if (c === 0 || c === 7) val += 4; // edge safety
      score += v > 0 ? val : -val;
    }
    return score;
  }
  function search(b, turn, depth, alpha, beta) {
    var turns = fullTurns(b, turn);
    if (!turns.length) return turn > 0 ? -100000 - depth : 100000 + depth;
    if (depth === 0) return evaluate(b);
    var i, v;
    if (turn > 0) {
      var best = -Infinity;
      for (i = 0; i < turns.length; i++) {
        v = search(turns[i].board, -turn, depth - 1, alpha, beta);
        best = Math.max(best, v); alpha = Math.max(alpha, v);
        if (beta <= alpha) break;
      }
      return best;
    }
    var bestB = Infinity;
    for (i = 0; i < turns.length; i++) {
      v = search(turns[i].board, -turn, depth - 1, alpha, beta);
      bestB = Math.min(bestB, v); beta = Math.min(beta, v);
      if (beta <= alpha) break;
    }
    return bestB;
  }
  function pickAiTurn(b, difficulty) {
    var turns = fullTurns(b, -1);
    if (!turns.length) return null;
    if (difficulty === 'easy' && Math.random() < 0.4) return turns[(Math.random() * turns.length) | 0];
    var depth = difficulty === 'hard' ? 6 : difficulty === 'medium' ? 4 : 2;
    var noise = difficulty === 'easy' ? 60 : difficulty === 'medium' ? 12 : 2;
    var best = null, bestVal = Infinity;
    turns.sort(function () { return Math.random() - 0.5; });
    turns.forEach(function (t) {
      var v = search(t.board, 1, depth - 1, -Infinity, Infinity) + Math.random() * noise;
      if (v < bestVal) { bestVal = v; best = t; }
    });
    return best;
  }

  window.PlayArcadeGames['checkers'] = {
    init: function (env) {
      var ctx = env.ctx, W = env.W || 480, H = env.H || 480;
      var difficulty = env.difficulty || 'easy';
      var SQ = 55, OX = (W - SQ * 8) / 2, OY = 40;
      var state = 'idle', board = initialBoard(), turn = 1;
      var selected = null, legal = [], mustContinue = null, twoPlayer = false;
      var cursor = { r: 5, c: 0 }, aiTimer = 0, destroyed = false, aiPlan = [];
      var capturedByRed = 0, quietPlies = 0;
      var btn = { x: W - 118, y: 6, w: 108, h: 28 };

      function humanTurn() { return state === 'running' && (twoPlayer || turn > 0); }
      function reset() {
        board = initialBoard(); turn = 1; selected = null; mustContinue = null;
        capturedByRed = 0; quietPlies = 0; aiPlan = []; legal = steps(board, turn, null);
        env.setScore(0);
        env.setStatus(twoPlayer ? 'Red to move (2P). Captures are mandatory.'
                                : 'You are Red. Click a piece — captures are mandatory!');
      }
      function checkEnd() {
        var next = steps(board, turn, null);
        if (!next.length) {
          state = 'over';
          var msg = (turn > 0 ? 'Black' : 'Red') + ' wins — ' + (turn > 0 ? 'Red' : 'Black') + ' has no moves.';
          env.setStatus(msg); env.gameOver(msg); env.beep(320, 300);
          draw(); return true;
        }
        if (quietPlies >= 80) {
          state = 'over'; env.setStatus('Draw (40 quiet moves each).');
          env.gameOver('Draw (40 quiet moves each).'); draw(); return true;
        }
        legal = next;
        return false;
      }
      function finishTurn() {
        turn = -turn; selected = null; mustContinue = null;
        if (checkEnd()) return;
        env.setStatus((turn > 0 ? 'Red' : 'Black') + ' to move' +
          (legal[0] && legal[0].capture ? ' — capture required!' : '') +
          (!twoPlayer && turn < 0 ? ' (AI thinking…)' : ''));
        draw(); maybeAi();
      }
      function doStep(m) {
        var wasMan = Math.abs(board[m.fr][m.fc]) === 1;
        if (m.capture && turn > 0) { capturedByRed++; env.setScore(capturedByRed * 10); }
        quietPlies = (m.capture || wasMan) ? 0 : quietPlies + 1;
        board = applyStep(board, m);
        env.beep(m.capture ? 420 : 640, 60);
        var crowned = wasMan && Math.abs(board[m.tr][m.tc]) === 2;
        if (m.capture && !crowned) {
          var more = steps(board, turn, { r: m.tr, c: m.tc }).filter(function (x) { return x.capture; });
          if (more.length) {
            mustContinue = { r: m.tr, c: m.tc }; selected = mustContinue; legal = more;
            env.setStatus('Multi-jump! Keep capturing with the same piece.');
            draw();
            if (!twoPlayer && turn < 0) scheduleAiStep();
            return;
          }
        }
        finishTurn();
      }
      function scheduleAiStep() {
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () {
          if (destroyed || twoPlayer || state !== 'running' || turn > 0) return;
          if (mustContinue) {
            // follow the rest of the AI's planned multi-jump path
            var next = aiPlan.shift();
            var valid = next && legal.some(function (m) {
              return m.fr === next.fr && m.fc === next.fc && m.tr === next.tr && m.tc === next.tc;
            });
            doStep(valid ? next : legal[0]);
          } else maybeAi();
        }, 450);
      }
      function maybeAi() {
        if (twoPlayer || state !== 'running' || turn > 0 || mustContinue) return;
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () {
          if (destroyed || twoPlayer || state !== 'running' || turn > 0) return;
          var t = pickAiTurn(board, difficulty);
          if (t && t.path.length) { aiPlan = t.path.slice(1); doStep(t.path[0]); }
        }, 450);
      }
      function selectOrMove(r, c) {
        if (!humanTurn()) return;
        if (selected) {
          for (var i = 0; i < legal.length; i++) {
            var m = legal[i];
            if (m.fr === selected.r && m.fc === selected.c && m.tr === r && m.tc === c) { doStep(m); return; }
          }
        }
        if (mustContinue) { draw(); return; }
        if (side(board[r][c]) === turn && legal.some(function (m) { return m.fr === r && m.fc === c; })) {
          selected = { r: r, c: c }; cursor = { r: r, c: c }; env.beep(760, 40);
        } else if (side(board[r][c]) === turn) {
          env.setStatus(legal[0] && legal[0].capture ? 'A capture is mandatory — that piece cannot move.' : 'That piece has no moves.');
          selected = null;
        } else selected = null;
        draw();
      }
      function draw() {
        ctx.fillStyle = '#20242e'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(state === 'over' ? 'Game over' : (turn > 0 ? '🔴 Red to move' : '⚫ Black to move'), 12, 20);
        ctx.fillStyle = twoPlayer ? '#2e7d32' : '#37474f';
        ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
        ctx.strokeStyle = '#90a4ae'; ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(twoPlayer ? '2P: ON (T)' : '2P: OFF (T)', btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
        for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
          var x = OX + c * SQ, y = OY + r * SQ;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ecdcb9' : '#7a4a2b';
          ctx.fillRect(x, y, SQ, SQ);
          if (selected && selected.r === r && selected.c === c) {
            ctx.strokeStyle = '#1e88e5'; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, SQ - 4, SQ - 4);
          }
          if (cursor.r === r && cursor.c === c && state === 'running') {
            ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x + 5, y + 5, SQ - 10, SQ - 10);
          }
          var v = board[r][c];
          if (v) {
            var cx = x + SQ / 2, cy = y + SQ / 2;
            ctx.beginPath(); ctx.arc(cx, cy, 21, 0, 6.283);
            ctx.fillStyle = v > 0 ? '#d32f2f' : '#212121'; ctx.fill();
            ctx.strokeStyle = v > 0 ? '#ffcdd2' : '#9e9e9e'; ctx.lineWidth = 3; ctx.stroke();
            ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 6.283);
            ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
            if (Math.abs(v) === 2) {
              ctx.fillStyle = '#ffd54f'; ctx.font = '24px serif';
              ctx.fillText('♛', cx, cy + 1);
            }
          }
        }
        if (humanTurn()) {
          // dots on movable pieces / destinations
          if (selected) {
            legal.forEach(function (m) {
              if (m.fr !== selected.r || m.fc !== selected.c) return;
              ctx.beginPath(); ctx.arc(OX + m.tc * SQ + SQ / 2, OY + m.tr * SQ + SQ / 2, m.capture ? 13 : 9, 0, 6.283);
              ctx.fillStyle = m.capture ? 'rgba(255,213,79,0.95)' : 'rgba(30,136,229,0.85)'; ctx.fill();
            });
          } else {
            var seen = {};
            legal.forEach(function (m) {
              var k = m.fr + ',' + m.fc; if (seen[k]) return; seen[k] = 1;
              ctx.beginPath(); ctx.arc(OX + m.fc * SQ + SQ / 2, OY + m.fr * SQ + SQ / 2, 26, 0, 6.283);
              ctx.strokeStyle = 'rgba(255,235,59,0.8)'; ctx.lineWidth = 3; ctx.stroke();
            });
          }
        }
        if (state === 'idle') overlay('⛀ Checkers', 'You play Red vs the AI.\nCaptures are mandatory,\nmulti-jumps must be completed.\nReach the far row to become a King ♛.\nT = 2-player. Press Start.');
        else if (state === 'paused') overlay('Paused', 'Press Resume to continue.');
        else if (state === 'over') overlay('Game Over', 'Press Restart for a new game.');
      }
      function overlay(title, body) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, OY, W, SQ * 8);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(title, W / 2, H / 2 - 75);
        ctx.font = '17px sans-serif';
        body.split('\n').forEach(function (line, i) { ctx.fillText(line, W / 2, H / 2 - 25 + i * 26); });
      }
      function toggle2P() {
        twoPlayer = !twoPlayer;
        if (!mustContinue) selected = null;
        env.setStatus(twoPlayer ? '2-player mode ON. ' + (turn > 0 ? 'Red' : 'Black') + ' to move.' : 'AI mode ON. You are Red.');
        draw(); maybeAi(); if (mustContinue && !twoPlayer && turn < 0) scheduleAiStep();
      }
      function onPointer(e) {
        e.preventDefault();
        var rect = env.canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) * W / rect.width, y = (e.clientY - rect.top) * H / rect.height;
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) { toggle2P(); return; }
        if (state !== 'running') return;
        var c = Math.floor((x - OX) / SQ), r = Math.floor((y - OY) / SQ);
        if (inside(r, c)) selectOrMove(r, c);
      }
      function onKey(e) {
        if (e.code === 'KeyT') { toggle2P(); return; }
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
        resume: function () {
          if (state === 'paused') {
            state = 'running'; env.setStatus((turn > 0 ? 'Red' : 'Black') + ' to move.'); draw();
            if (mustContinue && !twoPlayer && turn < 0) scheduleAiStep(); else maybeAi();
          }
        },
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
