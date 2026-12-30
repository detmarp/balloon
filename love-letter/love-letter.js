// Pure Love Letter game logic — zero DOM, zero UI, zero framework imports.
//
// Command Generator Pattern:
// Outer UX sends commands into game.command(cmd), which returns a generator.
// Every state change inside core is applied first, then yielded as a plain
// JSON-serializable action object. UX consumes actions at its own pace to
// drive animations (possibly overlapping), and saves the game blob after
// the generator is exhausted. Core treats all players identically.

export const LOVE_LETTER_CARDS = Object.freeze({
  1: { value: 1, suit: 'guard', name: 'Guard', count: 5 },
  2: { value: 2, suit: 'priest', name: 'Priest', count: 2 },
  3: { value: 3, suit: 'baron', name: 'Baron', count: 2 },
  4: { value: 4, suit: 'handmaid', name: 'Handmaid', count: 2 },
  5: { value: 5, suit: 'prince', name: 'Prince', count: 2 },
  6: { value: 6, suit: 'king', name: 'King', count: 1 },
  7: { value: 7, suit: 'countess', name: 'Countess', count: 1 },
  8: { value: 8, suit: 'princess', name: 'Princess', count: 1 },
});

export const DECK_SIZE = 16;

export function createCardDefs() {
  const cards = [];
  for (const key of Object.keys(LOVE_LETTER_CARDS)) {
    const def = LOVE_LETTER_CARDS[key];
    for (let i = 0; i < def.count; i++) {
      cards.push({ suit: def.suit, rank: def.value });
    }
  }
  return cards;
}

export function createDeckState(cardDefs = createCardDefs()) {
  const source = cardDefs.map((card) => ({
    suit: String(card.suit).toLowerCase(),
    rank: Number(card.rank),
  }));
  const cards = source.map((_, index) => ({
    index,
    owner: 'deck',
    visibility: 'facedown', // 'faceup' | 'facedown' | 'private'
  }));
  const order = cards.map((c) => c.index);
  return { source, cards, order };
}

function normalizeSeed(seed) {
  const n = Number(seed);
  if (Number.isFinite(n)) return (n >>> 0) || 1;
  return ((Date.now() ^ (Math.random() * 0x100000000)) >>> 0) || 1;
}

function createRng(seed, state = null) {
  let s = (state !== null && Number.isFinite(Number(state))) ? (Number(state) >>> 0) : normalizeSeed(seed);
  const initialSeed = normalizeSeed(seed);

  return {
    get seed() {
      return initialSeed;
    },
    get state() {
      return s;
    },
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    nextInt(max) {
      return Math.floor(this.next() * max);
    },
  };
}

function normalizeSetup(setup) {
  const raw = setup && typeof setup === 'object' ? setup : {};
  const players = [2, 3, 4].includes(raw.players) ? raw.players : 2;
  return { players };
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

export class Deck {
  constructor(input) {
    if (Array.isArray(input)) {
      const state = createDeckState(input);
      this.source = state.source;
      this.cards = state.cards;
      this.order = state.order;
    } else if (input && Array.isArray(input.cards)) {
      this.source = Array.isArray(input.source)
        ? cloneJson(input.source)
        : input.cards.map((c) => ({ suit: String(c.suit).toLowerCase(), rank: Number(c.rank) }));
      this.cards = input.cards.map((c) => ({
        index: c.index,
        owner: c.owner,
        visibility: c.visibility,
      }));
      this.order = Array.isArray(input.order)
        ? input.order.slice()
        : this.cards.map((c) => c.index);
    } else {
      const state = createDeckState(createCardDefs());
      this.source = state.source;
      this.cards = state.cards;
      this.order = state.order;
    }
  }

  getCard(index) {
    const slot = this.cards[index];
    if (!slot) return null;
    const src = this.source[slot.index] || {};
    return { ...slot, suit: src.suit, rank: src.rank };
  }

  setCardState(index, { owner, visibility } = {}) {
    const slot = this.cards[index];
    if (!slot) return null;
    if (owner !== undefined) slot.owner = owner;
    if (visibility !== undefined) {
      if (visibility !== 'faceup' && visibility !== 'facedown' && visibility !== 'private') {
        throw new Error(`Invalid visibility: ${visibility}`);
      }
      slot.visibility = visibility;
    }
    return this.getCard(index);
  }

  cardsByOwner(owner) {
    return this.cards.filter((c) => c.owner === owner).map((c) => this.getCard(c.index));
  }

  toJSON() {
    return {
      source: cloneJson(this.source),
      cards: cloneJson(this.cards),
      order: this.order.slice(),
    };
  }
}

export class LoveLetterGame {
  constructor(input = {}) {
    const hasSavedCore = input && typeof input === 'object' && input.core && typeof input.core === 'object';

    if (hasSavedCore) {
      this.setup = normalizeSetup(input.setup);
      const seed = normalizeSeed(input.seed ?? input.core.seed);
      const rngState = input.rngState ?? input.core.rngState ?? seed;
      this.rng = createRng(seed, rngState);
      this.core = cloneJson(input.core);
      this.deck = new Deck(this.core.deck);
      return;
    }

    this.setup = normalizeSetup(input);
    const seed = normalizeSeed(input && input.seed);
    this.rng = createRng(seed);
    const cardDefs = Array.isArray(input.cards) ? input.cards : createCardDefs();
    this.deck = new Deck(cardDefs);
    this.core = this._createInitialCore();
  }

  _createInitialCore() {
    const players = Array.from({ length: this.setup.players }, (_, index) => ({
      index,
      id: `player${index}`,
      eliminated: false,
      protected: false,
      tokens: 0,
    }));

    const turnIndex = this.rng.nextInt(this.setup.players);
    return {
      seed: this.rng.seed,
      rngState: this.rng.state,
      round: 0,
      turnIndex,
      phase: 'ready', // 'ready' | 'playing' | 'round_over' | 'game_over'
      deck: this.deck.toJSON(),
      players,
    };
  }

  *command(cmd) {
    if (!cmd || typeof cmd !== 'object') {
      throw new Error('Invalid command');
    }
    if (cmd.type === 'deal') {
      yield* this._cmdDeal();
      return;
    }
    throw new Error(`Unknown command: ${cmd.type}`);
  }

  *_cmdDeal() {
    if (this.core.phase !== 'ready') {
      return;
    }

    // Fisher-Yates shuffle across all 16 cards in deck.order
    const order = this.deck.order;
    for (let i = order.length - 1; i >= 0; i--) {
      const j = i > 0 ? this.rng.nextInt(i + 1) : 0;
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
      const cardIndex = order[i];
      yield {
        type: 'shuffle_card',
        cardIndex,
        slot: i,
        fromSlot: j,
      };
    }

    yield {
      type: 'shuffle_done',
      order: order.slice(),
    };

    // Deal 1 private card to each player, starting with turnIndex
    const count = this.setup.players;
    for (let k = 0; k < count; k++) {
      const playerIndex = (this.core.turnIndex + k) % count;
      const cardIndex = order.pop();
      const owner = `player${playerIndex}`;
      this.deck.setCardState(cardIndex, { owner, visibility: 'private' });
      yield {
        type: 'deal_card',
        cardIndex,
        playerIndex,
        owner,
        visibility: 'private',
      };
    }

    this.core.round += 1;
    this.core.phase = 'playing';
  }

  toSaveBlob() {
    this.core.seed = this.rng.seed;
    this.core.rngState = this.rng.state;
    this.core.deck = this.deck.toJSON();
    return {
      seed: this.rng.seed,
      rngState: this.rng.state,
      setup: cloneJson(this.setup),
      core: cloneJson(this.core),
    };
  }
}
