import { roundRect, hitTest } from '../core/ui.js';

const GRID = 8;
const CELLS = GRID * GRID;

const HEADER_H = 84;
const BACK_BTN = { x: 24, y: 14, w: 66, h: 54 };
const ACTION_BTN = { x: 260, y: 724, w: 280, h: 58 };
const PLAY_BTN = { x: 250, y: 416, w: 300, h: 96 };

const BOARD_X = 96;
const BOARD_Y = 100;
const BOARD_SIZE = 608;
const CELL = BOARD_SIZE / GRID;

const DEMO_BOARD_X = 24;
const DEMO_BOARD_Y = 24;
const DEMO_BOARD_SIZE = 752;
const DEMO_CELL = DEMO_BOARD_SIZE / GRID;

const DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0],           [1, 0],
  [-1, 1],  [0, 1],  [1, 1],
];

// Positional weights favoring corners and penalizing squares adjacent to open corners
const POS_WEIGHTS = [
  100, -20, 10,  5,  5, 10, -20, 100,
  -20, -45, -2, -2, -2, -2, -45, -20,
   10,  -2,  4,  2,  2,  4,  -2,  10,
    5,  -2,  2,  1,  1,  2,  -2,   5,
    5,  -2,  2,  1,  1,  2,  -2,   5,
   10,  -2,  4,  2,  2,  4,  -2,  10,
  -20, -45, -2, -2, -2, -2, -45, -20,
  100, -20, 10,  5,  5, 10, -20, 100,
];

const AI_DELAY = 0.42;
const PLACE_ANIM_DURATION = 0.22;
const FLIP_ANIM_DURATION = 0.44;
const PASS_DURATION = 0.8;

function easeOutCubic(t) {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

function otherColor(color) {
  return color === 'B' ? 'W' : 'B';
}

function createStartBoard() {
  const b = Array(CELLS).fill(null);
  b[3 * GRID + 3] = 'W';
  b[3 * GRID + 4] = 'B';
  b[4 * GRID + 3] = 'B';
  b[4 * GRID + 4] = 'W';
  return b;
}

function getFlips(board, index, color) {
  if (board[index] !== null) return [];
  const row = Math.floor(index / GRID);
  const col = index % GRID;
  const opp = otherColor(color);
  const flips = [];

  for (const [dr, dc] of DIRS) {
    const line = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < GRID && c >= 0 && c < GRID) {
      const idx = r * GRID + c;
      const cell = board[idx];
      if (cell === opp) {
        line.push(idx);
      } else if (cell === color) {
        if (line.length > 0) flips.push(...line);
        break;
      } else {
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return flips;
}

function getLegalMoves(board, color) {
  const moves = [];
  for (let i = 0; i < CELLS; i++) {
    if (board[i] !== null) continue;
    const flips = getFlips(board, i, color);
    if (flips.length > 0) moves.push({ index: i, flips });
  }
  return moves;
}

function countDiscs(board) {
  let B = 0;
  let W = 0;
  for (let i = 0; i < CELLS; i++) {
    if (board[i] === 'B') B += 1;
    else if (board[i] === 'W') W += 1;
  }
  return { B, W };
}

function scoreMove(move, noise = 0) {
  const base = POS_WEIGHTS[move.index] + move.flips.length * 1.5;
  return base + (noise > 0 ? (Math.random() - 0.5) * noise : 0);
}

class HumanPlayer {
  constructor(color, { boardX, boardY, boardSize }) {
    this.color = color;
    this.type = 'human';
    this.boardX = boardX;
    this.boardY = boardY;
    this.boardSize = boardSize;
    this.cellSize = boardSize / GRID;
    this.turnAge = 0;
  }

  beginTurn() {
    this.turnAge = 0;
  }

  update(dt, { legalMoves, fingers }) {
    this.turnAge += dt;
    for (const t of fingers.touches) {
      if (!t.down) continue;
      const bx = t.x - this.boardX;
      const by = t.y - this.boardY;
      if (bx >= 0 && bx < this.boardSize && by >= 0 && by < this.boardSize) {
        const col = Math.floor(bx / this.cellSize);
        const row = Math.floor(by / this.cellSize);
        const index = row * GRID + col;
        const found = legalMoves.find((m) => m.index === index);
        if (found) return { index: found.index };
      }
    }
    return null;
  }
}

class ComputerPlayer {
  constructor(color, { delay = AI_DELAY, noise = 0, pickRandomChance = 0 } = {}) {
    this.color = color;
    this.type = 'computer';
    this.delay = delay;
    this.noise = noise;
    this.pickRandomChance = pickRandomChance;
    this.turnAge = 0;
  }

  beginTurn() {
    this.turnAge = 0;
  }

  update(dt, { legalMoves }) {
    this.turnAge += dt;
    if (this.turnAge < this.delay || legalMoves.length === 0) return null;
    if (this.pickRandomChance > 0 && Math.random() < this.pickRandomChance) {
      const m = legalMoves[Math.floor(Math.random() * legalMoves.length)];
      return { index: m.index };
    }
    let best = legalMoves[0];
    let bestScore = scoreMove(best, this.noise);
    for (let i = 1; i < legalMoves.length; i++) {
      const s = scoreMove(legalMoves[i], this.noise);
      if (s > bestScore) {
        bestScore = s;
        best = legalMoves[i];
      }
    }
    return { index: best.index };
  }
}

export class OthelloApp {
  constructor(fw) {
    this.fw = fw;
    this.initialScreen = 'game';
    this.wins = 0;
    this.losses = 0;
    this.draws = 0;
    this.lastHudKey = '';
    this.isDemoMode = false;
    this.demoResetDelay = 1.4;

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">You</span>
          <span class="fw-value"><span class="fw-swatch" data-swatch></span><span data-you>Black</span></span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Discs</span>
          <span class="fw-value" data-discs>2–2</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Score</span>
          <span class="fw-value" data-score>0–0–0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Turn</span>
          <span class="fw-value" data-turn>Black</span>
        </div>
      </div>
    `;
    this.swatchEl = fw.hud.querySelector('[data-swatch]');
    this.youEl = fw.hud.querySelector('[data-you]');
    this.discsEl = fw.hud.querySelector('[data-discs]');
    this.scoreEl = fw.hud.querySelector('[data-score]');
    this.turnEl = fw.hud.querySelector('[data-turn]');

    this.screens = {
      main: {
        draw: (dt, time, fingers) => {
          this.handleMainInput(fingers);
          this.drawMain(this.fw.ctx);
        },
      },
      game: {
        enter: () => {
          if (this.isDemoMode) {
            this.isDemoMode = false;
            this.resetGame();
          }
        },
        draw: (dt, time, fingers) => {
          const handled = this.handleGameChromeInput(fingers);
          if (!handled) {
            this.updateGameState(dt, fingers);
          }
          this.drawGame(this.fw.ctx);
        },
      },
      demo: {
        enter: () => {
          this.isDemoMode = true;
          this.resetDemoGame();
        },
        draw: (dt, time, fingers) => {
          this.updateGameState(dt, fingers);
          if (this.state === 'game_over' && this.stateTime >= this.demoResetDelay) {
            this.resetDemoGame();
          }
          this.drawDemo(this.fw.ctx);
        },
      },
    };

    this.resetGame();
  }

  createPlayers(humanColor) {
    const humanOpts = { boardX: BOARD_X, boardY: BOARD_Y, boardSize: BOARD_SIZE };
    if (humanColor === 'B') {
      return {
        B: new HumanPlayer('B', humanOpts),
        W: new ComputerPlayer('W', { delay: AI_DELAY, noise: 4 }),
      };
    }
    return {
      B: new ComputerPlayer('B', { delay: AI_DELAY, noise: 4 }),
      W: new HumanPlayer('W', humanOpts),
    };
  }

  setState(nextState) {
    this.state = nextState;
    this.stateTime = 0;
  }

  get activePlayer() {
    return this.players[this.turn];
  }

  get isOver() {
    return this.state === 'game_over';
  }

  initBoardState() {
    this.board = createStartBoard();
    this.moves = 0;
    this.placedCell = -1;
    this.placeProgress = 1;
    this.flipCells = [];
    this.flipFromColor = null;
    this.flipToColor = null;
    this.flipProgress = 1;
    this.resigned = false;
    this.lastMoveCell = -1;
    this.passNextColor = null;
    this.legalMoves = getLegalMoves(this.board, 'B');
  }

  resetGame() {
    this.humanColor = 'B';
    this.players = this.createPlayers(this.humanColor);
    this.initBoardState();
    this.enterTurn('B');
  }

  resetDemoGame() {
    this.humanColor = 'B';
    this.demoResetDelay = 1.0 + Math.random() * 1.1;
    this.players = {
      B: new ComputerPlayer('B', { delay: 0.24 + Math.random() * 0.28, noise: 18, pickRandomChance: 0.16 }),
      W: new ComputerPlayer('W', { delay: 0.24 + Math.random() * 0.28, noise: 18, pickRandomChance: 0.16 }),
    };
    this.initBoardState();
    this.enterTurn('B');
  }

  enterTurn(color) {
    this.turn = color;
    this.legalMoves = getLegalMoves(this.board, color);
    const player = this.players[color];
    player.beginTurn();
    this.setState('turn');
    const name = color === 'B' ? 'Black' : 'White';
    if (this.isDemoMode) {
      this.status = `${name}…`;
    } else {
      this.status = player.type === 'human' ? `Your turn (${name})` : `Computer (${name})…`;
    }
    this.updateHud();
  }

  updateHud() {
    const counts = countDiscs(this.board);
    const turnText = this.isOver ? 'Over' : (this.turn === 'B' ? 'Black' : 'White');
    const youText = this.humanColor === 'B' ? 'Black' : 'White';
    const key = `${youText}|${counts.B}-${counts.W}|${this.wins}-${this.losses}-${this.draws}|${turnText}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.swatchEl) this.swatchEl.style.background = this.humanColor === 'B' ? '#111827' : '#f8fafc';
    if (this.youEl) this.youEl.textContent = youText;
    if (this.discsEl) this.discsEl.textContent = `${counts.B}–${counts.W}`;
    if (this.scoreEl) this.scoreEl.textContent = `${this.wins}–${this.losses}–${this.draws}`;
    if (this.turnEl) this.turnEl.textContent = turnText;
  }

  applyMove(index, color) {
    if (this.state !== 'turn') return;
    const flips = getFlips(this.board, index, color);
    if (flips.length === 0) return;

    this.board[index] = color;
    this.placedCell = index;
    this.lastMoveCell = index;
    this.placeProgress = 0;
    this.moves += 1;

    const pRow = Math.floor(index / GRID);
    const pCol = index % GRID;
    this.flipFromColor = otherColor(color);
    this.flipToColor = color;
    this.flipCells = flips.map((idx) => {
      const r = Math.floor(idx / GRID);
      const c = idx % GRID;
      const dist = Math.hypot(r - pRow, c - pCol);
      return { index: idx, delay: Math.min(0.2, dist * 0.035) };
    });
    this.flipProgress = 0;
    this.setState('animating_place');
    this.updateHud();
  }

  finishTurnTransition() {
    const opp = otherColor(this.turn);
    const oppMoves = getLegalMoves(this.board, opp);
    if (oppMoves.length > 0) {
      this.enterTurn(opp);
      return;
    }

    const sameMoves = getLegalMoves(this.board, this.turn);
    if (sameMoves.length > 0) {
      this.passNextColor = this.turn;
      this.status = `${opp === 'B' ? 'Black' : 'White'} passes`;
      this.setState('pass');
      this.updateHud();
      return;
    }

    this.finishGame();
  }

  finishGame() {
    const { B, W } = countDiscs(this.board);
    if (B === W) {
      if (!this.isDemoMode) this.draws += 1;
      this.status = `Draw (${B}–${W})`;
    } else {
      const winner = B > W ? 'B' : 'W';
      const wName = winner === 'B' ? 'Black' : 'White';
      if (this.isDemoMode) {
        this.status = `${wName} wins (${Math.max(B, W)}–${Math.min(B, W)})`;
      } else if (winner === this.humanColor) {
        this.wins += 1;
        this.status = `You win! (${B}–${W})`;
      } else {
        this.losses += 1;
        this.status = `Computer wins (${B}–${W})`;
      }
    }
    this.setState('game_over');
    this.updateHud();
  }

  updateGameState(dt, fingers) {
    this.stateTime += dt;

    if (this.state === 'turn') {
      const cmd = this.activePlayer.update(dt, {
        board: this.board,
        legalMoves: this.legalMoves,
        fingers,
        stateTime: this.stateTime,
      });
      if (cmd && typeof cmd.index === 'number') {
        this.applyMove(cmd.index, this.turn);
      }
      return;
    }

    if (this.state === 'animating_place') {
      this.placeProgress = Math.min(1, this.stateTime / PLACE_ANIM_DURATION);
      if (this.placeProgress >= 1) {
        this.placedCell = -1;
        if (this.flipCells.length > 0) {
          this.setState('animating_flip');
        } else {
          this.finishTurnTransition();
        }
      }
      return;
    }

    if (this.state === 'animating_flip') {
      const maxDelay = this.flipCells.reduce((m, f) => Math.max(m, f.delay), 0);
      const total = FLIP_ANIM_DURATION + maxDelay;
      this.flipProgress = Math.min(1, this.stateTime / total);
      for (const f of this.flipCells) {
        if (this.stateTime >= f.delay + FLIP_ANIM_DURATION * 0.5) {
          this.board[f.index] = this.flipToColor;
        }
      }
      if (this.stateTime >= total) {
        for (const f of this.flipCells) {
          this.board[f.index] = this.flipToColor;
        }
        this.flipCells = [];
        this.finishTurnTransition();
      }
      return;
    }

    if (this.state === 'pass') {
      if (this.stateTime >= PASS_DURATION) {
        this.enterTurn(this.passNextColor || this.turn);
      }
    }
  }

  switchSides() {
    if (this.moves > 0 || this.isOver) return;
    this.humanColor = otherColor(this.humanColor);
    this.players = this.createPlayers(this.humanColor);
    this.enterTurn('B');
  }

  resignGame() {
    if (this.isOver || this.moves === 0) return;
    for (const f of this.flipCells) {
      this.board[f.index] = this.flipToColor;
    }
    this.flipCells = [];
    this.placedCell = -1;
    this.resigned = true;
    this.losses += 1;
    this.status = 'You resigned';
    this.setState('game_over');
    this.updateHud();
  }

  getActionLabel() {
    if (this.isOver) return 'New Game';
    if (this.moves === 0) return 'Switch';
    return 'Resign';
  }

  handleMainInput(fingers) {
    for (const t of fingers.touches) {
      if (t.down && hitTest(PLAY_BTN, t.x, t.y)) {
        this.fw.setScreen('game');
        return;
      }
    }
  }

  handleGameChromeInput(fingers) {
    for (const t of fingers.touches) {
      if (!t.down) continue;
      if (hitTest(BACK_BTN, t.x, t.y)) {
        this.fw.setScreen('main');
        return true;
      }
      if (hitTest(ACTION_BTN, t.x, t.y)) {
        if (this.isOver) this.resetGame();
        else if (this.moves === 0) this.switchSides();
        else this.resignGame();
        return true;
      }
    }
    return false;
  }

  drawDisc(ctx, cx, cy, r, color, scaleX = 1, scaleY = 1) {
    const p = this.fw.palette;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(0.04, scaleX), Math.max(0.04, scaleY));

    // Subtle rim shadow for tactile contrast
    ctx.beginPath();
    ctx.arc(0, 3, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    if (color === 'B') {
      ctx.fillStyle = p.dark;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.rgba('bright', 0.22);
      ctx.stroke();
      // Subtle top sheen
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.25, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
    } else {
      ctx.fillStyle = p.bright;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.rgba('dark', 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.24, r * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
    }
    ctx.restore();
  }

  drawBoard(ctx, bx, by, bSize, showHints) {
    const p = this.fw.palette;
    const cell = bSize / GRID;
    const discR = cell * 0.4;

    // Outer frame
    roundRect(ctx, bx - 6, by - 6, bSize + 12, bSize + 12, 18);
    ctx.fillStyle = p.border;
    ctx.fill();

    // Board felt surface
    roundRect(ctx, bx, by, bSize, bSize, 12);
    ctx.fillStyle = p.surface;
    ctx.fill();

    // Grid lines
    ctx.strokeStyle = p.rgba('border', 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 1; i < GRID; i++) {
      ctx.moveTo(bx + cell * i, by);
      ctx.lineTo(bx + cell * i, by + bSize);
      ctx.moveTo(bx, by + cell * i);
      ctx.lineTo(bx + bSize, by + cell * i);
    }
    ctx.stroke();

    // Classic star dots
    ctx.fillStyle = p.rgba('border', 0.95);
    for (const [r, c] of [[2, 2], [2, 6], [6, 2], [6, 6]]) {
      ctx.beginPath();
      ctx.arc(bx + c * cell, by + r * cell, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Highlight last move square softly
    if (this.lastMoveCell >= 0) {
      const r = Math.floor(this.lastMoveCell / GRID);
      const c = this.lastMoveCell % GRID;
      ctx.fillStyle = p.rgba('secondary', 0.25);
      ctx.fillRect(bx + c * cell + 2, by + r * cell + 2, cell - 4, cell - 4);
    }

    // Legal move hints (human turn only)
    if (showHints && this.state === 'turn' && this.activePlayer.type === 'human') {
      ctx.fillStyle = this.turn === 'B' ? p.rgba('dark', 0.34) : p.rgba('bright', 0.42);
      for (const m of this.legalMoves) {
        const r = Math.floor(m.index / GRID);
        const c = m.index % GRID;
        ctx.beginPath();
        ctx.arc(bx + c * cell + cell / 2, by + r * cell + cell / 2, cell * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Lookup active flip animations
    const flippingMap = this.state === 'animating_flip'
      ? new Map(this.flipCells.map((f) => [f.index, f]))
      : null;

    // Discs
    for (let i = 0; i < CELLS; i++) {
      const cellColor = this.board[i];
      if (!cellColor) continue;
      const r = Math.floor(i / GRID);
      const c = i % GRID;
      const cx = bx + c * cell + cell / 2;
      const cy = by + r * cell + cell / 2;

      if (this.state === 'animating_place' && i === this.placedCell) {
        const s = 0.25 + 0.75 * easeOutCubic(this.placeProgress);
        this.drawDisc(ctx, cx, cy, discR, cellColor, s, s);
        continue;
      }

      if (flippingMap && flippingMap.has(i)) {
        const info = flippingMap.get(i);
        const localP = Math.max(0, Math.min(1, (this.stateTime - info.delay) / FLIP_ANIM_DURATION));
        const cos = Math.cos(localP * Math.PI);
        const drawColor = cos >= 0 ? this.flipFromColor : this.flipToColor;
        const pop = 1 + 0.12 * Math.sin(localP * Math.PI);
        this.drawDisc(ctx, cx, cy, discR, drawColor, Math.abs(cos) * pop, pop);
        continue;
      }

      this.drawDisc(ctx, cx, cy, discR, cellColor, 1, 1);
    }
  }

  drawMain(ctx) {
    const p = this.fw.palette;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, this.fw.width, this.fw.height);

    this.drawDisc(ctx, 325, 195, 42, 'B');
    this.drawDisc(ctx, 475, 195, 42, 'W');

    ctx.fillStyle = p.dark;
    ctx.font = 'bold 72px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Othello', 400, 312);

    roundRect(ctx, PLAY_BTN.x, PLAY_BTN.y, PLAY_BTN.w, PLAY_BTN.h, 24);
    ctx.fillStyle = p.primary;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = p.border;
    ctx.stroke();

    ctx.fillStyle = p.bright;
    ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
    ctx.fillText('Play', PLAY_BTN.x + PLAY_BTN.w / 2, PLAY_BTN.y + PLAY_BTN.h / 2 + 2);
  }

  drawDemo(ctx) {
    this.drawBoard(ctx, DEMO_BOARD_X, DEMO_BOARD_Y, DEMO_BOARD_SIZE, false);
  }

  drawGame(ctx) {
    const p = this.fw.palette;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, this.fw.width, this.fw.height);

    // Header strip
    ctx.fillStyle = p.header;
    ctx.fillRect(0, 0, this.fw.width, HEADER_H);
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HEADER_H);
    ctx.lineTo(this.fw.width, HEADER_H);
    ctx.stroke();

    // "<" back button
    roundRect(ctx, BACK_BTN.x, BACK_BTN.y, BACK_BTN.w, BACK_BTN.h, 14);
    ctx.fillStyle = p.bright;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border;
    ctx.stroke();

    ctx.strokeStyle = p.dark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const bcx = BACK_BTN.x + BACK_BTN.w / 2;
    const bcy = BACK_BTN.y + BACK_BTN.h / 2;
    ctx.beginPath();
    ctx.moveTo(bcx + 8, bcy - 13);
    ctx.lineTo(bcx - 8, bcy);
    ctx.lineTo(bcx + 8, bcy + 13);
    ctx.stroke();

    // Centered status text
    ctx.fillStyle = p.dark;
    ctx.font = '600 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.status, 400, HEADER_H / 2 + 1);

    // Live disc counts on right of header
    const counts = countDiscs(this.board);
    this.drawDisc(ctx, 646, HEADER_H / 2, 14, 'B');
    ctx.fillStyle = p.dark;
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(counts.B), 668, HEADER_H / 2 + 1);

    this.drawDisc(ctx, 728, HEADER_H / 2, 14, 'W');
    ctx.fillText(String(counts.W), 750, HEADER_H / 2 + 1);

    // Main 8x8 board
    this.drawBoard(ctx, BOARD_X, BOARD_Y, BOARD_SIZE, true);

    // Bottom action button ("Switch" | "Resign" | "New Game")
    const label = this.getActionLabel();
    roundRect(ctx, ACTION_BTN.x, ACTION_BTN.y, ACTION_BTN.w, ACTION_BTN.h, 18);
    if (label === 'New Game') {
      ctx.fillStyle = p.primary;
      ctx.strokeStyle = p.border;
    } else if (label === 'Resign') {
      ctx.fillStyle = p.bright;
      ctx.strokeStyle = '#ef4444';
    } else {
      ctx.fillStyle = p.bright;
      ctx.strokeStyle = p.secondary;
    }
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = label === 'New Game' ? p.bright : (label === 'Resign' ? '#dc2626' : p.secondary);
    ctx.font = '600 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ACTION_BTN.x + ACTION_BTN.w / 2, ACTION_BTN.y + ACTION_BTN.h / 2 + 1);
  }
}

export const APP_OPTIONS = {
  title: 'Othello',
  backUrl: '../',
  initialScreen: 'game',
  paletteKey: 'othello',
};
