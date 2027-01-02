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

export const TOKENS_TO_WIN = Object.freeze({
  2: 7,
  3: 5,
  4: 4,
});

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
  return raw.endGameAtOne ? { players, endGameAtOne: true } : { players };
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
    if (cmd.type === 'draw') {
      yield* this._cmdDraw();
      return;
    }
    if (cmd.type === 'play') {
      yield* this._cmdPlay(cmd);
      return;
    }
    if (cmd.type === 'next_round') {
      yield* this._cmdNextRound();
      return;
    }
    throw new Error(`Unknown command: ${cmd.type}`);
  }

  *_moveCard(cardIndex, toOwner, visibility) {
    const prev = this.deck.getCard(cardIndex);
    const from = prev ? prev.owner : null;
    this.deck.setCardState(cardIndex, { owner: toOwner, visibility });
    yield {
      type: 'move',
      cardIndex,
      from,
      to: toOwner,
      visibility,
    };
  }

  getEligibleTargets(playerIndex, includeSelf = false) {
    const targets = [];
    for (let i = 0; i < this.core.players.length; i++) {
      if (!includeSelf && i === playerIndex) continue;
      const p = this.core.players[i];
      if (!p.eliminated && !p.protected) {
        targets.push(i);
      }
    }
    return targets;
  }

  _activePlayerIndexes() {
    const active = [];
    for (let i = 0; i < this.core.players.length; i++) {
      if (!this.core.players[i].eliminated) active.push(i);
    }
    return active;
  }

  getTokensToWin() {
    if (this.setup.endGameAtOne) return 1;
    return TOKENS_TO_WIN[this.setup.players] ?? 4;
  }

  getPlayableCards(playerIndex) {
    const held = this.deck.cardsByOwner(`player${playerIndex}`);
    const hasCountess = held.some((c) => c.suit === 'countess');
    const hasKingOrPrince = held.some((c) => c.suit === 'king' || c.suit === 'prince');
    if (hasCountess && hasKingOrPrince) {
      return held.filter((c) => c.suit === 'countess');
    }
    return held;
  }

  *_cmdPlay(cmd) {
    if (this.core.phase !== 'playing') {
      return;
    }
    const playerIndex = this.core.turnIndex;
    const owner = `player${playerIndex}`;
    const card = this.deck.getCard(cmd.cardIndex);
    if (!card || card.owner !== owner) {
      return;
    }
    const playable = this.getPlayableCards(playerIndex);
    if (!playable.some((c) => c.index === card.index)) {
      return;
    }

    const playAction = {
      type: 'play_card',
      cardIndex: cmd.cardIndex,
      playerIndex,
    };
    if (
      (card.suit === 'guard' ||
        card.suit === 'priest' ||
        card.suit === 'baron' ||
        card.suit === 'prince' ||
        card.suit === 'king') &&
      cmd.targetIndex !== undefined &&
      cmd.targetIndex !== null
    ) {
      const eligForMeta = this.getEligibleTargets(playerIndex, card.suit === 'prince');
      if (eligForMeta.includes(cmd.targetIndex)) {
        playAction.targetIndex = cmd.targetIndex;
        if (card.suit === 'guard') {
          const gr = Number(cmd.guessRank);
          if (Number.isInteger(gr) && gr >= 2 && gr <= 8) {
            playAction.guessRank = gr;
          }
        }
      }
    }

    if (card.suit === 'handmaid') {
      yield playAction;
      yield* this._moveCard(cmd.cardIndex, `shown${playerIndex}`, 'faceup');
      this.core.players[playerIndex].protected = true;
      yield {
        type: 'protect',
        playerIndex,
      };
    } else {
      yield playAction;
      const discardOwner = `discard${playerIndex}`;
      yield* this._moveCard(cmd.cardIndex, discardOwner, 'faceup');
    }

    // Guard effect: target an eligible opponent and guess a non-Guard rank (2-8)
    if (card.suit === 'guard') {
      const eligible = this.getEligibleTargets(playerIndex);
      if (eligible.length > 0 && eligible.includes(cmd.targetIndex)) {
        const guessRank = Number(cmd.guessRank);
        if (Number.isInteger(guessRank) && guessRank >= 2 && guessRank <= 8) {
          const targetHeld = this.deck.cardsByOwner(`player${cmd.targetIndex}`);
          const match = targetHeld.find((c) => c.rank === guessRank);
          if (match) {
            yield* this._moveCard(match.index, `discard${cmd.targetIndex}`, 'faceup');
            this.core.players[cmd.targetIndex].eliminated = true;
            yield {
              type: 'knocked_out',
              playerIndex: cmd.targetIndex,
              fromPlayer: playerIndex,
              toPlayer: cmd.targetIndex,
              guessRank,
              reason: 'guard',
            };
          } else {
            yield {
              type: 'no',
              fromPlayer: playerIndex,
              toPlayer: cmd.targetIndex,
              guessRank,
            };
          }
        }
      }
    }

    // Priest effect: placeholder reveal action (does NOT change card visibility in core)
    if (card.suit === 'priest') {
      const eligible = this.getEligibleTargets(playerIndex);
      if (eligible.length > 0 && eligible.includes(cmd.targetIndex)) {
        const targetHeld = this.deck.cardsByOwner(`player${cmd.targetIndex}`);
        yield {
          type: 'reveal',
          fromPlayer: playerIndex,
          toPlayer: cmd.targetIndex,
          cardIndex: targetHeld[0] ? targetHeld[0].index : null,
        };
      }
    }

    // Baron effect: reveal target card, compare remaining hands; lower is knocked out, tie emits continue
    if (card.suit === 'baron') {
      const eligible = this.getEligibleTargets(playerIndex);
      if (eligible.length > 0 && eligible.includes(cmd.targetIndex)) {
        const myHeld = this.deck.cardsByOwner(`player${playerIndex}`);
        const targetHeld = this.deck.cardsByOwner(`player${cmd.targetIndex}`);
        const myCard = myHeld[0] || null;
        const targetCard = targetHeld[0] || null;

        yield {
          type: 'reveal',
          fromPlayer: playerIndex,
          toPlayer: cmd.targetIndex,
          cardIndex: targetCard ? targetCard.index : null,
        };

        if (myCard && targetCard) {
          if (myCard.rank < targetCard.rank) {
            yield* this._moveCard(myCard.index, `discard${playerIndex}`, 'faceup');
            this.core.players[playerIndex].eliminated = true;
            yield {
              type: 'knocked_out',
              playerIndex,
              fromPlayer: playerIndex,
              toPlayer: cmd.targetIndex,
              reason: 'baron',
            };
          } else if (targetCard.rank < myCard.rank) {
            yield* this._moveCard(targetCard.index, `discard${cmd.targetIndex}`, 'faceup');
            this.core.players[cmd.targetIndex].eliminated = true;
            yield {
              type: 'knocked_out',
              playerIndex: cmd.targetIndex,
              fromPlayer: playerIndex,
              toPlayer: cmd.targetIndex,
              reason: 'baron',
            };
          } else {
            yield {
              type: 'continue',
              fromPlayer: playerIndex,
              toPlayer: cmd.targetIndex,
              reason: 'baron',
            };
          }
        }
      }
    }

    // Prince effect: target any non-eliminated, unprotected player (including self);
    // target discards hand and draws a replacement (from dealer 'discard' if deck is empty).
    // If Princess is discarded, target is knocked out instead of drawing.
    if (card.suit === 'prince') {
      const eligible = this.getEligibleTargets(playerIndex, true);
      if (eligible.length > 0 && eligible.includes(cmd.targetIndex)) {
        const targetOwner = `player${cmd.targetIndex}`;
        const targetHeld = this.deck.cardsByOwner(targetOwner);
        let knockedOut = false;
        for (const h of targetHeld) {
          yield* this._moveCard(h.index, `discard${cmd.targetIndex}`, 'faceup');
          if (h.suit === 'princess') {
            this.core.players[cmd.targetIndex].eliminated = true;
            knockedOut = true;
            yield {
              type: 'knocked_out',
              playerIndex: cmd.targetIndex,
              fromPlayer: playerIndex,
              toPlayer: cmd.targetIndex,
              reason: 'prince',
            };
          }
        }

        if (!knockedOut) {
          let drawIndex = null;
          if (this.deck.order.length > 0) {
            drawIndex = this.deck.order.pop();
          } else {
            const dealerDiscards = this.deck.cardsByOwner('discard');
            const faceDownBurn = dealerDiscards.find((c) => c.visibility === 'facedown');
            const fallback = faceDownBurn || dealerDiscards[dealerDiscards.length - 1] || null;
            if (fallback) drawIndex = fallback.index;
          }

          if (drawIndex !== null) {
            yield* this._moveCard(drawIndex, targetOwner, 'private');
            yield {
              type: 'draw_card',
              cardIndex: drawIndex,
              playerIndex: cmd.targetIndex,
            };
          }
        }
      }
    }

    // King effect: trade remaining held card with an eligible opponent
    if (card.suit === 'king') {
      const eligible = this.getEligibleTargets(playerIndex);
      if (eligible.length > 0 && eligible.includes(cmd.targetIndex)) {
        const myOwner = `player${playerIndex}`;
        const targetOwner = `player${cmd.targetIndex}`;
        const myCard = this.deck.cardsByOwner(myOwner)[0] || null;
        const targetCard = this.deck.cardsByOwner(targetOwner)[0] || null;
        if (myCard && targetCard) {
          yield* this._moveCard(myCard.index, targetOwner, 'private');
          yield* this._moveCard(targetCard.index, myOwner, 'private');
        }
      }
    }

    // Princess effect: discarding/playing Princess immediately knocks out the player
    if (card.suit === 'princess') {
      this.core.players[playerIndex].eliminated = true;
      yield {
        type: 'knocked_out',
        playerIndex,
        reason: 'princess',
      };
    }

    const active = this._activePlayerIndexes();

    // End of round when deck is exhausted OR only 1 active player remains
    if (this.deck.order.length === 0 || active.length <= 1) {
      this.core.phase = 'round_over';
      yield {
        type: 'round_over',
        round: this.core.round,
      };

      const count = this.setup.players;
      for (let p = 0; p < count; p++) {
        const held = this.deck.cardsByOwner(`player${p}`);
        for (const h of held) {
          this.deck.setCardState(h.index, { visibility: 'faceup' });
          yield {
            type: 'reveal_card',
            cardIndex: h.index,
            playerIndex: p,
            visibility: 'faceup',
          };
        }
      }

      // Winner(s): last standing player, else highest held card rank among active players;
      // tie-breaker is sum of cards played (discard + shown). Still tied => all tied get tokens.
      const playedSum = (p) => {
        const discards = this.deck.cardsByOwner(`discard${p}`);
        const shown = this.deck.cardsByOwner(`shown${p}`);
        return [...discards, ...shown].reduce((sum, c) => sum + c.rank, 0);
      };
      const handRankOf = (p) => {
        const held = this.deck.cardsByOwner(`player${p}`);
        return held.reduce((best, c) => Math.max(best, c.rank), 0);
      };

      let roundWinners = [];
      if (active.length === 1) {
        roundWinners = [active[0]];
      } else if (active.length > 1) {
        const scored = active.map((p) => ({
          playerIndex: p,
          handRank: handRankOf(p),
          discardSum: playedSum(p),
        }));
        const bestHand = Math.max(...scored.map((s) => s.handRank));
        const topHand = scored.filter((s) => s.handRank === bestHand);
        const bestDiscard = Math.max(...topHand.map((s) => s.discardSum));
        roundWinners = topHand
          .filter((s) => s.discardSum === bestDiscard)
          .map((s) => s.playerIndex);
      }

      if (roundWinners.length > 0) {
        this.core.turnIndex = roundWinners[0];
        for (const wi of roundWinners) {
          const winner = this.core.players[wi];
          winner.tokens += 1;
          yield {
            type: 'award_token',
            playerIndex: wi,
            tokens: winner.tokens,
            handRank: handRankOf(wi),
            discardSum: playedSum(wi),
          };
        }
      }

      const tokensToWin = this.getTokensToWin();
      const maxTokens = Math.max(...this.core.players.map((p) => p.tokens));
      if (maxTokens >= tokensToWin) {
        this.core.phase = 'game_over';
        const gameWinners = this.core.players
          .filter((p) => p.tokens === maxTokens)
          .map((p) => p.index);
        for (const wi of gameWinners) {
          yield {
            type: 'winner',
            playerIndex: wi,
            tokens: this.core.players[wi].tokens,
          };
        }
        yield {
          type: 'game_over',
          winners: gameWinners,
          tokensToWin,
        };
      }
      return;
    }

    const count = this.setup.players;
    let nextPlayer = (playerIndex + 1) % count;
    while (this.core.players[nextPlayer].eliminated) {
      nextPlayer = (nextPlayer + 1) % count;
    }

    // Clear Handmaid protection before the protected player's next turn starts
    const shownCards = this.deck.cardsByOwner(`shown${nextPlayer}`);
    for (const sc of shownCards) {
      yield* this._moveCard(sc.index, `discard${nextPlayer}`, 'faceup');
    }
    this.core.players[nextPlayer].protected = false;

    this.core.turnIndex = nextPlayer;
    yield {
      type: 'turn_start',
      playerIndex: nextPlayer,
    };
  }

  *_cmdDraw() {
    if (this.core.phase !== 'playing') {
      return;
    }
    const order = this.deck.order;
    if (order.length === 0) {
      return;
    }
    const playerIndex = this.core.turnIndex;
    const cardIndex = order.pop();
    const owner = `player${playerIndex}`;
    yield* this._moveCard(cardIndex, owner, 'private');
    yield {
      type: 'draw_card',
      cardIndex,
      playerIndex,
    };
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

    // Dealer discard after shuffle, before deal:
    // 2-player games burn 3 cards faceup; all games burn 1 card facedown.
    const count = this.setup.players;
    if (count === 2) {
      for (let b = 0; b < 3 && order.length > 0; b++) {
        const cardIndex = order.pop();
        yield* this._moveCard(cardIndex, 'discard', 'faceup');
      }
    }
    if (order.length > 0) {
      const cardIndex = order.pop();
      yield* this._moveCard(cardIndex, 'discard', 'facedown');
    }

    // Deal 1 private card to each player, starting with turnIndex
    for (let k = 0; k < count; k++) {
      const playerIndex = (this.core.turnIndex + k) % count;
      const cardIndex = order.pop();
      const owner = `player${playerIndex}`;
      yield* this._moveCard(cardIndex, owner, 'private');
      yield {
        type: 'deal_card',
        cardIndex,
        playerIndex,
      };
    }

    this.core.round += 1;
    this.core.phase = 'playing';
    yield {
      type: 'turn_start',
      playerIndex: this.core.turnIndex,
    };
  }

  *_cmdNextRound() {
    if (this.core.phase !== 'round_over') {
      return;
    }

    for (const p of this.core.players) {
      p.eliminated = false;
      p.protected = false;
    }

    // Gather every card outside the deck back into deck (facedown)
    for (const slot of this.deck.cards) {
      if (slot.owner !== 'deck') {
        yield* this._moveCard(slot.index, 'deck', 'facedown');
        if (!this.deck.order.includes(slot.index)) {
          this.deck.order.push(slot.index);
        }
      }
    }

    this.core.phase = 'ready';
    yield* this._cmdDeal();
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
