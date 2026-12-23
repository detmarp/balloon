import { roundRect, hitTest } from '../core/ui.js';

const HEADER_H = 92;
const BACK_BTN = { x: 24, y: 18, w: 68, h: 56 };
const ACTION_BTN = { x: 260, y: 684, w: 280, h: 80 };
const PLAY_BTN = { x: 250, y: 410, w: 300, h: 96 };

const BOARD_X = 140;
const BOARD_Y = 126;
const BOARD_SIZE = 520;
const CELL = BOARD_SIZE / 3;

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const AI_DELAY = 0.45;
const MARK_ANIM_DURATION = 0.5;
const WIN_ANIM_DURATION = 0.5;
const DEMO_RESET_DELAY = 1.25;

function easeOutCubic(t) {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

function findWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { mark: board[a], line };
    }
  }
  return null;
}

function emptyIndices(board) {
  const out = [];
  for (let i = 0; i < 9; i++) {
    if (!board[i]) out.push(i);
  }
  return out;
}

function chooseComputerMove(board, aiMark, humanMark, blunderChance = 0) {
  const empties = emptyIndices(board);
  if (empties.length === 0) return -1;

  // 1. Win if possible (rarely miss if playing imperfectly)
  const skipWin = blunderChance > 0 && Math.random() < blunderChance * 0.2;
  if (!skipWin) {
    for (const i of empties) {
      board[i] = aiMark;
      const win = findWinner(board);
      board[i] = null;
      if (win) return i;
    }
  }

  // Occasionally make a subtle suboptimal move instead of always blocking/taking center
  if (blunderChance > 0 && Math.random() < blunderChance) {
    const corners = [0, 2, 6, 8].filter((i) => !board[i]);
    if (corners.length > 0 && Math.random() < 0.55) {
      return corners[Math.floor(Math.random() * corners.length)];
    }
    return empties[Math.floor(Math.random() * empties.length)];
  }

  // 2. Block opponent's immediate win
  for (const i of empties) {
    board[i] = humanMark;
    const win = findWinner(board);
    board[i] = null;
    if (win) return i;
  }

  // 3. Center, then random corner, then random side
  if (!board[4]) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !board[i]);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empties[Math.floor(Math.random() * empties.length)];
}

class HumanPlayer {
  constructor(mark, { boardX, boardY, boardSize }) {
    this.mark = mark;
    this.type = 'human';
    this.boardX = boardX;
    this.boardY = boardY;
    this.boardSize = boardSize;
    this.cellSize = boardSize / 3;
    this.turnAge = 0;
  }

  beginTurn() {
    this.turnAge = 0;
  }

  update(dt, { board, fingers }) {
    this.turnAge += dt;
    for (const t of fingers.touches) {
      if (!t.down) continue;
      const bx = t.x - this.boardX;
      const by = t.y - this.boardY;
      if (bx >= 0 && bx < this.boardSize && by >= 0 && by < this.boardSize) {
        const col = Math.floor(bx / this.cellSize);
        const row = Math.floor(by / this.cellSize);
        const index = row * 3 + col;
        if (!board[index]) return { index };
      }
    }
    return null;
  }
}

class ComputerPlayer {
  constructor(mark, { delay = AI_DELAY, openRandom = false, blunderChance = 0 } = {}) {
    this.mark = mark;
    this.type = 'computer';
    this.delay = delay;
    this.openRandom = openRandom;
    this.blunderChance = blunderChance;
    this.turnAge = 0;
  }

  beginTurn() {
    this.turnAge = 0;
  }

  update(dt, { board, opponentMark }) {
    this.turnAge += dt;
    if (this.turnAge < this.delay) return null;
    if (this.openRandom && board.every((cell) => !cell)) {
      return { index: Math.floor(Math.random() * 9) };
    }
    const index = chooseComputerMove(board, this.mark, opponentMark, this.blunderChance);
    return index !== -1 ? { index } : null;
  }
}

export class TicTacToeApp {
  constructor(fw) {
    this.fw = fw;
    this.initialScreen = 'game';
    this.wins = 0;
    this.losses = 0;
    this.draws = 0;
    this.lastHudKey = '';
    this.isDemoMode = false;

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">You</span>
          <span class="fw-value" data-you>X</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Score</span>
          <span class="fw-value" data-score>0–0–0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Turn</span>
          <span class="fw-value" data-turn>X</span>
        </div>
      </div>
    `;
    this.youEl = fw.hud.querySelector('[data-you]');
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
          this.drawGame(this.fw.ctx);
        },
      },
    };

    this.demoResetDelay = DEMO_RESET_DELAY;
    this.resetGame();
  }

  createPlayers(humanMark) {
    const humanOpts = { boardX: BOARD_X, boardY: BOARD_Y, boardSize: BOARD_SIZE };
    if (humanMark === 'X') {
      return {
        X: new HumanPlayer('X', humanOpts),
        O: new ComputerPlayer('O', { delay: AI_DELAY }),
      };
    }
    return {
      X: new ComputerPlayer('X', { delay: AI_DELAY }),
      O: new HumanPlayer('O', humanOpts),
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
    return this.state === 'animating_win' || this.state === 'game_over';
  }

  resetGame() {
    this.board = Array(9).fill(null);
    this.markProgress = Array(9).fill(0);
    this.moves = 0;
    this.humanMark = 'X';
    this.aiMark = 'O';
    this.players = this.createPlayers(this.humanMark);
    this.winLine = null;
    this.winProgress = 0;
    this.animatingCell = -1;
    this.resigned = false;
    this.enterTurn('X');
  }

  resetDemoGame() {
    this.board = Array(9).fill(null);
    this.markProgress = Array(9).fill(0);
    this.moves = 0;
    this.humanMark = 'X';
    this.aiMark = 'O';
    this.demoResetDelay = 0.85 + Math.random() * 0.95;
    this.players = {
      X: new ComputerPlayer('X', { delay: 0.24 + Math.random() * 0.42, openRandom: true, blunderChance: 0.22 }),
      O: new ComputerPlayer('O', { delay: 0.24 + Math.random() * 0.42, blunderChance: 0.22 }),
    };
    this.winLine = null;
    this.winProgress = 0;
    this.animatingCell = -1;
    this.resigned = false;
    this.enterTurn('X');
  }

  enterTurn(mark) {
    this.turn = mark;
    const player = this.players[mark];
    player.beginTurn();
    this.setState('turn');
    if (this.isDemoMode) {
      this.status = `Computer (${mark})…`;
    } else {
      this.status = player.type === 'human'
        ? `Your turn (${mark})`
        : `Computer (${mark})…`;
    }
    this.updateHud();
  }

  updateHud() {
    const turnText = this.isOver ? 'Over' : this.turn;
    const key = `${this.humanMark}|${this.wins}|${this.losses}|${this.draws}|${turnText}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.youEl) this.youEl.textContent = this.humanMark;
    if (this.scoreEl) this.scoreEl.textContent = `${this.wins}–${this.losses}–${this.draws}`;
    if (this.turnEl) this.turnEl.textContent = turnText;
  }

  applyMove(index, mark) {
    if (this.state !== 'turn' || this.board[index]) return;
    this.board[index] = mark;
    this.markProgress[index] = 0;
    this.animatingCell = index;
    this.moves += 1;
    this.setState('animating_mark');
    this.updateHud();
  }

  finishMarkAnimation() {
    if (this.animatingCell >= 0) {
      this.markProgress[this.animatingCell] = 1;
      this.animatingCell = -1;
    }

    const win = findWinner(this.board);
    if (win) {
      this.winLine = win.line;
      this.winProgress = 0;
      if (this.isDemoMode) {
        this.status = `${win.mark} wins!`;
      } else if (win.mark === this.humanMark) {
        this.wins += 1;
        this.status = 'You win!';
      } else {
        this.losses += 1;
        this.status = 'Computer wins!';
      }
      this.setState('animating_win');
      this.updateHud();
      return;
    }

    if (this.moves === 9) {
      if (!this.isDemoMode) this.draws += 1;
      this.status = 'Draw!';
      this.setState('game_over');
      this.updateHud();
      return;
    }

    this.enterTurn(this.turn === 'X' ? 'O' : 'X');
  }

  updateGameState(dt, fingers) {
    this.stateTime += dt;

    if (this.state === 'turn') {
      const opponentMark = this.turn === 'X' ? 'O' : 'X';
      const command = this.activePlayer.update(dt, {
        board: this.board,
        fingers,
        opponentMark,
        stateTime: this.stateTime,
      });
      if (command && typeof command.index === 'number') {
        this.applyMove(command.index, this.turn);
      }
      return;
    }

    if (this.state === 'animating_mark') {
      const p = Math.min(1, this.stateTime / MARK_ANIM_DURATION);
      if (this.animatingCell >= 0) {
        this.markProgress[this.animatingCell] = p;
      }
      if (p >= 1) {
        this.finishMarkAnimation();
      }
      return;
    }

    if (this.state === 'animating_win') {
      this.winProgress = Math.min(1, this.stateTime / WIN_ANIM_DURATION);
      if (this.winProgress >= 1) {
        this.setState('game_over');
        this.updateHud();
      }
    }
  }

  switchSides() {
    if (this.moves > 0 || this.isOver) return;
    if (this.humanMark === 'X') {
      this.humanMark = 'O';
      this.aiMark = 'X';
    } else {
      this.humanMark = 'X';
      this.aiMark = 'O';
    }
    this.players = this.createPlayers(this.humanMark);
    this.enterTurn('X');
  }

  resignGame() {
    if (this.isOver || this.moves === 0) return;
    if (this.animatingCell >= 0) {
      this.markProgress[this.animatingCell] = 1;
      this.animatingCell = -1;
    }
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

      // Header back button -> main menu screen
      if (hitTest(BACK_BTN, t.x, t.y)) {
        this.fw.setScreen('main');
        return true;
      }

      // Bottom center action button
      if (hitTest(ACTION_BTN, t.x, t.y)) {
        if (this.isOver) {
          this.resetGame();
        } else if (this.moves === 0) {
          this.switchSides();
        } else {
          this.resignGame();
        }
        return true;
      }
    }
    return false;
  }

  drawMain(ctx) {
    const p = this.fw.palette;
    // Clean centered main screen inside the 800x800 canvas
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, this.fw.width, this.fw.height);

    ctx.fillStyle = p.dark;
    ctx.font = 'bold 72px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tic Tac Toe', 400, 290);

    // Subtle decorative marks
    this.drawX(ctx, 290, 175, 34, p.rgba('primary', 0.35), 10, 1);
    this.drawO(ctx, 510, 175, 34, p.rgba('secondary', 0.35), 10, 1);

    // Play button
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

  drawX(ctx, cx, cy, r, color, lineWidth = 18, progress = 1) {
    if (progress <= 0) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';

    const p1 = easeOutCubic(Math.min(1, progress * 2));
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo((cx - r) + (2 * r) * p1, (cy - r) + (2 * r) * p1);
    ctx.stroke();

    if (progress > 0.5) {
      const p2 = easeOutCubic(Math.min(1, (progress - 0.5) * 2));
      ctx.beginPath();
      ctx.moveTo(cx + r, cy - r);
      ctx.lineTo((cx + r) - (2 * r) * p2, (cy - r) + (2 * r) * p2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawO(ctx, cx, cy, r, color, lineWidth = 18, progress = 1) {
    if (progress <= 0) return;
    const p = easeOutCubic(Math.min(1, progress));
    const startAngle = -Math.PI / 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, startAngle + Math.PI * 2 * p);
    ctx.stroke();
    ctx.restore();
  }

  drawGame(ctx) {
    const p = this.fw.palette;
    // Full logical background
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

    // "<" back button inside header strip
    roundRect(ctx, BACK_BTN.x, BACK_BTN.y, BACK_BTN.w, BACK_BTN.h, 14);
    ctx.fillStyle = p.surface;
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
    ctx.moveTo(bcx + 8, bcy - 14);
    ctx.lineTo(bcx - 8, bcy);
    ctx.lineTo(bcx + 8, bcy + 14);
    ctx.stroke();

    // Status text centered in header strip
    ctx.fillStyle = p.dark;
    ctx.font = '600 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.status, 400, HEADER_H / 2 + 1);

    // Board card
    roundRect(ctx, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 24);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = p.border;
    ctx.stroke();

    // Grid lines
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 1; i <= 2; i++) {
      ctx.moveTo(BOARD_X + CELL * i, BOARD_Y + 24);
      ctx.lineTo(BOARD_X + CELL * i, BOARD_Y + BOARD_SIZE - 24);
      ctx.moveTo(BOARD_X + 24, BOARD_Y + CELL * i);
      ctx.lineTo(BOARD_X + BOARD_SIZE - 24, BOARD_Y + CELL * i);
    }
    ctx.stroke();

    // Marks
    for (let i = 0; i < 9; i++) {
      const mark = this.board[i];
      if (!mark) continue;
      const progress = this.markProgress[i];
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = BOARD_X + col * CELL + CELL / 2;
      const cy = BOARD_Y + row * CELL + CELL / 2;
      if (mark === 'X') {
        this.drawX(ctx, cx, cy, 48, p.primary, 18, progress);
      } else {
        this.drawO(ctx, cx, cy, 48, p.secondary, 18, progress);
      }
    }

    // Highlight winning line (animated stroke)
    if (this.winLine && this.winProgress > 0) {
      const first = this.winLine[0];
      const last = this.winLine[2];
      const x1 = BOARD_X + (first % 3) * CELL + CELL / 2;
      const y1 = BOARD_Y + Math.floor(first / 3) * CELL + CELL / 2;
      const x2 = BOARD_X + (last % 3) * CELL + CELL / 2;
      const y2 = BOARD_Y + Math.floor(last / 3) * CELL + CELL / 2;
      const prog = easeOutCubic(Math.min(1, this.winProgress));
      ctx.save();
      ctx.strokeStyle = p.rgba('primary', 0.45);
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * prog, y1 + (y2 - y1) * prog);
      ctx.stroke();
      ctx.restore();
    }

    // Bottom center action button ("Switch" | "Resign" | "New Game")
    const label = this.getActionLabel();
    roundRect(ctx, ACTION_BTN.x, ACTION_BTN.y, ACTION_BTN.w, ACTION_BTN.h, 20);
    if (label === 'New Game') {
      ctx.fillStyle = p.primary;
      ctx.strokeStyle = p.border;
    } else if (label === 'Resign') {
      ctx.fillStyle = p.surface;
      ctx.strokeStyle = p.secondary;
    } else {
      ctx.fillStyle = p.surface;
      ctx.strokeStyle = p.primary;
    }
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = label === 'New Game' ? p.bright : (label === 'Resign' ? p.secondary : p.primary);
    ctx.font = '600 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ACTION_BTN.x + ACTION_BTN.w / 2, ACTION_BTN.y + ACTION_BTN.h / 2 + 1);
  }
}

export const APP_OPTIONS = {
  title: 'Tic Tac Toe',
  backUrl: '../',
  initialScreen: 'game',
  paletteKey: 'tictactoe',
};
