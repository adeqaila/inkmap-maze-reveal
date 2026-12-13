// INKMAP MAZE — 16 parchment mazes. Every step inks the map toward 100% revealed;
// the exit beacon is always marked; each maze is a timed, counted run against par.
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const W = 1280, H = 800;
const MAZE_X = 24, MAZE_Y = 92, MAZE_W = 884, MAZE_H = 612;
const PANEL_X = 928, PANEL_W = 328;

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// 16 mazes: growing grids, named chapters, par times in seconds.
const LEVELS = [
  ['First Strokes', 17, 11, 45], ['Inkwell Lane', 19, 11, 50], ['Parchment Turns', 19, 13, 55],
  ['The Cartographer', 21, 13, 60], ['Sepia Corners', 21, 13, 65], ['Quill & Compass', 23, 13, 70],
  ['Margin Notes', 23, 15, 75], ['The Folded Map', 25, 15, 80], ['Ink Rivers', 25, 15, 85],
  ['Atlas Deep', 27, 15, 90], ['The Long Margin', 27, 17, 95], ['Vellum Vault', 29, 17, 100],
  ['Scriptorium', 29, 17, 105], ['The Unwritten Wing', 31, 17, 112], ['Final Folio', 31, 19, 120],
  ['The Hundred Percent', 33, 19, 130],
];

function genMaze(cols, rows, seed) {
  const rand = rng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: [1, 1, 1, 1], seen: false }); // N E S W
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, 0)]; at(0, 0).seen = true;
  const DIRS = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const opts = DIRS.filter(([dx, dy]) => {
      const nx = cur.x + dx, ny = cur.y + dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !at(nx, ny).seen;
    });
    if (!opts.length) { stack.pop(); continue; }
    const [dx, dy, w, ow] = opts[(rand() * opts.length) | 0];
    const nxt = at(cur.x + dx, cur.y + dy);
    cur.walls[w] = 0; nxt.walls[ow] = 0; nxt.seen = true; stack.push(nxt);
  }
  // Braid: knock out ~14% of remaining inner walls so routes loop and ink choices matter.
  for (const c of cells) for (const [dx, dy, w, ow] of DIRS) {
    const nx = c.x + dx, ny = c.y + dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (c.walls[w] && rand() < 0.14) { c.walls[w] = 0; at(nx, ny).walls[ow] = 0; }
  }
  return { cols, rows, cells, at };
}

function bfs(maze, sx, sy, tx, ty) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map([[key(sx, sy), null]]);
  const q = [[sx, sy]];
  const DIRS = [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    const c = maze.at(x, y);
    for (const [dx, dy, w] of DIRS) {
      if (c.walls[w]) continue;
      const nx = x + dx, ny = y + dy;
      if (!prev.has(key(nx, ny))) { prev.set(key(nx, ny), [x, y]); q.push([nx, ny]); }
    }
  }
  if (!prev.has(key(tx, ty))) return [];
  const path = []; let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}

const S = {
  level: 0, maze: null, px: 0, py: 0, ex: 0, ey: 0,
  inked: new Set(), trail: [], steps: 0, score: 0, totalScore: 0,
  time: 0, par: 35, running: true, paused: false, won: false, allDone: false,
  hintUntil: 0, bursts: 3, hints: 3, msg: '', msgUntil: 0, walkQueue: [],
  done: new Array(16).fill(null), bestInk: 0,
};

function inkPct() { return Math.round(100 * S.inked.size / (S.maze.cols * S.maze.rows)); }

function loadLevel(i, keepScore) {
  const [name, cols, rows, par] = LEVELS[i];
  S.level = i; S.par = par; S.maze = genMaze(cols, rows, 1234567 + i * 987654);
  S.px = 0; S.py = rows - 1; S.ex = cols - 1; S.ey = 0;
  S.inked = new Set(); S.trail = [[S.px, S.py]]; S.steps = 0; S.time = 0;
  S.score = keepScore ? S.score : 0; S.running = true; S.paused = false; S.won = false;
  S.bursts = 3; S.hints = 3; S.walkQueue = []; S.hintUntil = 0;
  inkAround(S.px, S.py, 2);
  S.msg = `Maze ${i + 1}/16 — ${name}: ink the map, beat par ${par}s, reach EXIT`;
  S.msgUntil = performance.now() + 4200;
}

function inkAround(cx, cy, r) {
  for (let y = Math.max(0, cy - r); y <= Math.min(S.maze.rows - 1, cy + r); y++)
    for (let x = Math.max(0, cx - r); x <= Math.min(S.maze.cols - 1, cx + r); x++)
      if (Math.abs(x - cx) + Math.abs(y - cy) <= r) S.inked.add(y * S.maze.cols + x);
}

function tryMove(dx, dy) {
  if (!S.running || S.paused || S.won) return;
  const wall = dy === -1 ? 0 : dx === 1 ? 1 : dy === 1 ? 2 : 3;
  if (S.maze.at(S.px, S.py).walls[wall]) return;
  S.px += dx; S.py += dy; S.steps++;
  const before = inkPct();
  inkAround(S.px, S.py, 1);
  S.trail.push([S.px, S.py]); if (S.trail.length > 400) S.trail.shift();
  const after = inkPct();
  if (after > before) S.score += (after - before) * 10;
  if (S.px === S.ex && S.py === S.ey) winMaze();
}

function winMaze() {
  S.won = true; S.running = false;
  const ink = inkPct();
  const timeBonus = Math.max(0, Math.round((S.par - S.time) * 15));
  const inkBonus = ink >= 100 ? 500 : ink >= 75 ? 200 : ink >= 50 ? 80 : 0;
  S.score += 300 + timeBonus + inkBonus;
  S.done[S.level] = { ink, time: Math.round(S.time), steps: S.steps };
  S.bestInk = Math.max(S.bestInk, ink);
  if (S.level === 15) { S.allDone = true; S.totalScore = S.score; }
  S.msg = S.allDone ? `ATLAS COMPLETE! Final score ${S.score}` :
    `Maze ${S.level + 1} inked ${ink}% in ${S.time.toFixed(1)}s — press ENTER for maze ${S.level + 2}/16`;
  S.msgUntil = performance.now() + 999999;
}

function useHint() {
  if (S.hints <= 0 || S.won) return;
  S.hints--; S.score = Math.max(0, S.score - 50);
  S.hintUntil = performance.now() + 3500;
}
function useBurst() {
  if (S.bursts <= 0 || S.won) return;
  S.bursts--; S.score = Math.max(0, S.score - 30);
  inkAround(S.px, S.py, 4);
  S.msg = `Ink burst! Map now ${inkPct()}% revealed`;
  S.msgUntil = performance.now() + 2200;
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter' && S.won && !S.allDone) { loadLevel(S.level + 1, true); return; }
  if (k === 'r') { const sc = S.score; loadLevel(S.level, true); S.score = sc; return; }
  if (k === 'p') { S.paused = !S.paused; return; }
  if (k === 'h') return useHint();
  if (k === 'b') return useBurst();
  S.walkQueue = [];
  if (k === 'w' || k === 'arrowup') tryMove(0, -1);
  else if (k === 's' || k === 'arrowdown') tryMove(0, 1);
  else if (k === 'a' || k === 'arrowleft') tryMove(-1, 0);
  else if (k === 'd' || k === 'arrowright') tryMove(1, 0);
});

cv.addEventListener('click', (e) => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  // Tool buttons (bottom bar)
  for (const b of BUTTONS) if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { b.fn(); return; }
  const cw = MAZE_W / S.maze.cols, ch = MAZE_H / S.maze.rows;
  const tx = Math.floor((mx - MAZE_X) / cw), ty = Math.floor((my - MAZE_Y) / ch);
  if (tx < 0 || ty < 0 || tx >= S.maze.cols || ty >= S.maze.rows) return;
  const path = bfs(S.maze, S.px, S.py, tx, ty);
  if (path.length > 1) S.walkQueue = path.slice(1);
});

const BUTTONS = [
  { x: 24, y: 722, w: 190, h: 52, label: () => `HINT PATH (${S.hints})`, fn: useHint },
  { x: 228, y: 722, w: 210, h: 52, label: () => `INK BURST (${S.bursts})`, fn: useBurst },
  { x: 452, y: 722, w: 190, h: 52, label: () => 'RESTART MAZE', fn: () => { const sc = S.score; loadLevel(S.level, true); S.score = sc; } },
  { x: 656, y: 722, w: 170, h: 52, label: () => S.paused ? 'RESUME' : 'PAUSE', fn: () => { S.paused = !S.paused; } },
  { x: 840, y: 722, w: 200, h: 52, label: () => S.won && !S.allDone ? `NEXT MAZE ${S.level + 2}/16` : 'NEXT (WIN FIRST)', fn: () => { if (S.won && !S.allDone) loadLevel(S.level + 1, true); } },
];

function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(t, x, y, size, color, align = 'left', bold = true) {
  ctx.fillStyle = color; ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y);
}

function draw(now) {
  // Parchment background with vignette blotches
  ctx.fillStyle = '#f6ecd2'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(196,158,96,.18)';
  for (const [x, y, r] of [[140, 120, 130], [1150, 90, 110], [640, 760, 160], [80, 700, 100], [1200, 720, 120]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const ink = inkPct();
  const dist = bfs(S.maze, S.px, S.py, S.ex, S.ey).length - 1;

  // ---- Top HUD (dense, numbered) ----
  ctx.fillStyle = '#3d2c17'; rr(16, 12, 1248, 66, 10); ctx.fill();
  text('INKMAP MAZE', 34, 36, 27, '#f3d98b');
  text('Reveal 100% of the Map', 34, 62, 14, '#e8dcc0', 'left', false);
  const hud = [
    [`MAZE ${S.level + 1}/16`, LEVELS[S.level][0]],
    [`TIME ${S.time.toFixed(1)}s`, `PAR ${S.par}s`],
    [`INK ${ink}%`, `${S.inked.size}/${S.maze.cols * S.maze.rows} cells`],
    [`STEPS ${S.steps}`, `EXIT ${dist} away`],
    [`SCORE ${S.score}`, `BEST INK ${Math.max(S.bestInk, ink)}%`],
  ];
  hud.forEach(([a, b], i) => {
    const x = 330 + i * 188;
    ctx.fillStyle = 'rgba(243,217,139,.14)'; rr(x, 20, 176, 50, 8); ctx.fill();
    text(a, x + 88, 36, 19, '#ffffff', 'center');
    text(b, x + 88, 58, 13, '#e8dcc0', 'center', false);
  });

  // ---- Maze board (full maze always visible) ----
  const cw = MAZE_W / S.maze.cols, ch = MAZE_H / S.maze.rows;
  ctx.fillStyle = '#efe0ba'; rr(MAZE_X - 6, MAZE_Y - 6, MAZE_W + 12, MAZE_H + 12, 10); ctx.fill();
  ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = 3; rr(MAZE_X - 6, MAZE_Y - 6, MAZE_W + 12, MAZE_H + 12, 10); ctx.stroke();
  for (const c of S.maze.cells) {
    const x = MAZE_X + c.x * cw, y = MAZE_Y + c.y * ch;
    const inked = S.inked.has(c.y * S.maze.cols + c.x);
    ctx.fillStyle = inked ? '#b7d3c8' : '#f9f1da';
    ctx.fillRect(x, y, cw, ch);
    if (inked) { ctx.fillStyle = 'rgba(31,84,110,.20)'; ctx.fillRect(x, y, cw, ch); }
  }
  // Ink trail
  ctx.strokeStyle = '#1f546e'; ctx.lineWidth = Math.max(3, cw * 0.16); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  S.trail.forEach(([x, y], i) => {
    const cx = MAZE_X + (x + .5) * cw, cy = MAZE_Y + (y + .5) * ch;
    i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
  });
  ctx.stroke();
  // Hint path
  if (now < S.hintUntil) {
    const path = bfs(S.maze, S.px, S.py, S.ex, S.ey);
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = Math.max(3, cw * 0.13); ctx.setLineDash([8, 7]);
    ctx.beginPath();
    path.forEach(([x, y], i) => {
      const cx = MAZE_X + (x + .5) * cw, cy = MAZE_Y + (y + .5) * ch;
      i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Walls
  ctx.strokeStyle = '#4a3519'; ctx.lineWidth = Math.max(3, cw * 0.11); ctx.lineCap = 'square';
  ctx.beginPath();
  for (const c of S.maze.cells) {
    const x = MAZE_X + c.x * cw, y = MAZE_Y + c.y * ch;
    if (c.walls[0]) { ctx.moveTo(x, y); ctx.lineTo(x + cw, y); }
    if (c.walls[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + ch); }
    if (c.x === S.maze.cols - 1 && c.walls[1]) { ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); }
    if (c.y === S.maze.rows - 1 && c.walls[2]) { ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); }
  }
  ctx.stroke();
  // Start marker
  text('START', MAZE_X + .5 * cw, MAZE_Y + (S.maze.rows - .5) * ch, Math.min(13, cw * .34), '#6b4f2a', 'center');
  // Exit beacon (always marked, pulsing)
  const exx = MAZE_X + (S.ex + .5) * cw, eyy = MAZE_Y + (S.ey + .5) * ch;
  const pulse = 1 + 0.12 * Math.sin(now / 220);
  ctx.fillStyle = 'rgba(192,57,43,.22)';
  ctx.beginPath(); ctx.arc(exx, eyy, cw * .62 * pulse, 0, 7); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(exx, eyy, cw * .34, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3d98b';
  ctx.beginPath(); ctx.moveTo(exx, eyy - ch * .42); ctx.lineTo(exx + cw * .34, eyy - ch * .22); ctx.lineTo(exx, eyy - ch * .04); ctx.fill();
  text('EXIT', exx, eyy + ch * .30, Math.min(15, cw * .4), '#ffffff', 'center');
  // Player: cartographer with quill
  const px = MAZE_X + (S.px + .5) * cw, py = MAZE_Y + (S.py + .5) * ch;
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(px, py + ch * .3, cw * .3, ch * .13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#20556e'; ctx.beginPath(); ctx.arc(px, py, cw * .32, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(px, py - ch * .1, cw * .19, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a2f1d'; ctx.beginPath(); ctx.arc(px, py - ch * .24, cw * .2, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + cw * .2, py + ch * .18); ctx.lineTo(px + cw * .42, py - ch * .22); ctx.stroke();
  text('YOU', px, py + ch * .52, Math.min(12, cw * .32), '#20556e', 'center');

  // ---- Right panel: minimap + objective + atlas progress ----
  ctx.fillStyle = '#efe0ba'; rr(PANEL_X, MAZE_Y - 6, PANEL_W, MAZE_H + 12, 10); ctx.fill();
  ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = 3; rr(PANEL_X, MAZE_Y - 6, PANEL_W, MAZE_H + 12, 10); ctx.stroke();
  text('ATLAS MAP', PANEL_X + PANEL_W / 2, MAZE_Y + 22, 20, '#3d2c17', 'center');
  const mmW = PANEL_W - 36, mmH = 148, mmX = PANEL_X + 18, mmY = MAZE_Y + 44;
  const mcw = mmW / S.maze.cols, mch = mmH / S.maze.rows;
  ctx.fillStyle = '#f9f1da'; ctx.fillRect(mmX, mmY, mmW, mmH);
  for (const c of S.maze.cells) {
    if (S.inked.has(c.y * S.maze.cols + c.x)) {
      ctx.fillStyle = '#7fb3a3'; ctx.fillRect(mmX + c.x * mcw, mmY + c.y * mch, mcw, mch);
    }
  }
  ctx.fillStyle = '#c0392b'; ctx.fillRect(mmX + S.ex * mcw - 2, mmY + S.ey * mch - 2, mcw + 4, mch + 4);
  ctx.fillStyle = '#20556e'; ctx.beginPath();
  ctx.arc(mmX + (S.px + .5) * mcw, mmY + (S.py + .5) * mch, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = 2; ctx.strokeRect(mmX, mmY, mmW, mmH);
  // Ink progress bar
  const barY = mmY + mmH + 18;
  text(`MAP REVEALED ${ink}%`, PANEL_X + 18, barY, 17, '#3d2c17');
  text(ink >= 100 ? '100% BONUS +500' : '100% = +500', PANEL_X + PANEL_W - 18, barY, 13, '#8a2f1d', 'right');
  ctx.fillStyle = '#d9c69a'; rr(PANEL_X + 18, barY + 14, PANEL_W - 36, 22, 8); ctx.fill();
  ctx.fillStyle = '#1f7a5c'; if (ink > 0) { rr(PANEL_X + 18, barY + 14, (PANEL_W - 36) * ink / 100, 22, 8); ctx.fill(); }
  text(`${ink}%`, PANEL_X + PANEL_W / 2, barY + 25, 15, '#ffffff', 'center');
  // Objective
  let oy = barY + 62;
  text('OBJECTIVE', PANEL_X + 18, oy, 17, '#3d2c17'); oy += 26;
  const obj = [
    `Reach EXIT (${dist} steps away)`,
    `Beat par ${S.par}s for time bonus`,
    `Ink 75% = +200 · 100% = +500`,
    `Hints left ${S.hints} · Bursts left ${S.bursts}`,
  ];
  for (const o of obj) { text('• ' + o, PANEL_X + 18, oy, 15, '#4a3519', 'left', false); oy += 24; }
  oy += 6;
  text('16 MAZES — ATLAS', PANEL_X + 18, oy, 17, '#3d2c17'); oy += 24;
  for (let i = 0; i < 16; i++) {
    const col = i % 2, row = (i / 2) | 0;
    const x = PANEL_X + 18 + col * 152, y = oy + row * 24;
    const d = S.done[i];
    ctx.fillStyle = i === S.level ? '#c0392b' : d ? '#1f7a5c' : '#d9c69a';
    rr(x, y - 10, 142, 21, 6); ctx.fill();
    text(`${i + 1}. ${d ? d.ink + '% · ' + d.time + 's' : i === S.level ? 'PLAYING' : LEVELS[i][2] + ' rows'}`,
      x + 71, y, 12.5, i === S.level || d ? '#ffffff' : '#6b4f2a', 'center');
  }

  // ---- Bottom tools ----
  for (const b of BUTTONS) {
    ctx.fillStyle = '#3d2c17'; rr(b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; rr(b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(b.label(), b.x + b.w / 2, b.y + b.h / 2, 17, '#f3d98b', 'center');
  }

  // Message ribbon
  if (now < S.msgUntil && S.msg) {
    ctx.fillStyle = 'rgba(61,44,23,.93)'; rr(70, 712 - 52, 800, 40, 10); ctx.fill();
    text(S.msg, 470, 712 - 32, 17, '#f6ecd2', 'center');
  }
  if (S.paused) {
    ctx.fillStyle = 'rgba(43,33,24,.45)'; ctx.fillRect(MAZE_X, MAZE_Y, MAZE_W, MAZE_H);
    text('PAUSED — press P to resume', MAZE_X + MAZE_W / 2, MAZE_Y + MAZE_H / 2, 34, '#ffffff', 'center');
  }
}

let last = performance.now(), walkAcc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.running && !S.paused && !S.won) {
    S.time += dt;
    if (S.walkQueue.length) {
      walkAcc += dt;
      if (walkAcc > 0.09) {
        walkAcc = 0;
        const [nx, ny] = S.walkQueue.shift();
        tryMove(nx - S.px, ny - S.py);
      }
    }
  }
  draw(now);
  requestAnimationFrame(frame);
}

// Frame 1 is live gameplay: pre-walk a short ink trail so the map already reads as played.
const Q = new URLSearchParams(location.search);
loadLevel(Math.min(15, Math.max(0, +(Q.get('level') || 0))), false);
{
  const path = bfs(S.maze, S.px, S.py, S.ex, S.ey);
  const pre = Math.min(+(Q.get('pre') || 9), path.length - 2);
  for (let i = 1; i <= pre; i++) tryMove(path[i][0] - S.px, path[i][1] - S.py);
  S.time = 6.4;
  if (Q.get('hint')) S.hintUntil = performance.now() + 999999;
  if (Q.get('burst')) useBurst();
}
requestAnimationFrame(frame);
