// Pure business-logic helper & AI move analyzer for Love Letter.
// Zero DOM/UI/framework imports. Can be constructed one-shot (`new LoveBot(game)`)
// whenever a move or analysis is needed, or kept around across turns.

import { LOVE_LETTER_CARDS } from './love-letter.js';

export const BOT_GUESS_RANKS = Object.freeze([2, 3, 4, 5, 6, 7, 8]);

export class LoveBot {
  constructor(game) {
    this.game = game;
  }

  // Returns the input requirements and legal target/guess options for a card in hand.
  getCardRequirements(card, playerIndex = this.game.core.turnIndex) {
    if (!card) {
      return { needsTarget: false, includeSelf: false, needsGuess: false, eligibleTargets: [], guessRanks: [] };
    }
    const suit = card.suit;
    if (suit === 'guard') {
      const eligibleTargets = this.game.getEligibleTargets(playerIndex, false);
      return {
        needsTarget: eligibleTargets.length > 0,
        includeSelf: false,
        needsGuess: eligibleTargets.length > 0,
        eligibleTargets,
        guessRanks: eligibleTargets.length > 0 ? [...BOT_GUESS_RANKS] : [],
      };
    }
    if (suit === 'priest' || suit === 'baron' || suit === 'king') {
      const eligibleTargets = this.game.getEligibleTargets(playerIndex, false);
      return {
        needsTarget: eligibleTargets.length > 0,
        includeSelf: false,
        needsGuess: false,
        eligibleTargets,
        guessRanks: [],
      };
    }
    if (suit === 'prince') {
      const eligibleTargets = this.game.getEligibleTargets(playerIndex, true);
      return {
        needsTarget: eligibleTargets.length > 0,
        includeSelf: true,
        needsGuess: false,
        eligibleTargets,
        guessRanks: [],
      };
    }
    // handmaid, countess, princess
    return { needsTarget: false, includeSelf: false, needsGuess: false, eligibleTargets: [], guessRanks: [] };
  }

  // Builds a plain JSON command object suitable for game.command(cmd).
  buildCommand({ cardIndex, targetIndex = null, guessRank = null }) {
    const cmd = { type: 'play', cardIndex };
    if (targetIndex !== null && targetIndex !== undefined) cmd.targetIndex = targetIndex;
    if (guessRank !== null && guessRank !== undefined) cmd.guessRank = guessRank;
    return cmd;
  }

  // Lightweight state analysis from playerIndex's perspective.
  analyze(playerIndex = this.game.core.turnIndex) {
    const g = this.game;
    const deckRemaining = g.deck.cardsByOwner('deck').length;
    const hand = g.deck.cardsByOwner(`player${playerIndex}`);
    const playableCards = g.getPlayableCards(playerIndex);

    // Publicly visible cards (player discards, shown cards, faceup dealer burns)
    const playedCards = [];
    for (const c of g.deck.cards) {
      if (
        c.owner.startsWith('discard') ||
        c.owner.startsWith('shown') ||
        (c.owner === 'discard' && c.visibility === 'faceup')
      ) {
        playedCards.push({ index: c.index, suit: c.suit, rank: c.rank, owner: c.owner });
      }
    }

    // Count remaining unseen cards by suit
    const remainingCounts = {};
    for (const suit of Object.keys(LOVE_LETTER_CARDS)) {
      remainingCounts[suit] = LOVE_LETTER_CARDS[suit].count;
    }
    for (const c of playedCards) {
      if (remainingCounts[c.suit] > 0) remainingCounts[c.suit] -= 1;
    }
    for (const c of hand) {
      if (remainingCounts[c.suit] > 0) remainingCounts[c.suit] -= 1;
    }

    const requirements = playableCards.map((card) => ({
      cardIndex: card.index,
      suit: card.suit,
      rank: card.rank,
      ...this.getCardRequirements(card, playerIndex),
    }));

    return {
      playerIndex,
      deckRemaining,
      hand: hand.map((c) => ({ index: c.index, suit: c.suit, rank: c.rank })),
      playableCards: playableCards.map((c) => ({ index: c.index, suit: c.suit, rank: c.rank })),
      playedCards,
      remainingCounts,
      requirements,
    };
  }

  // Enumerates all legal moves for playerIndex.
  getValidMoves(playerIndex = this.game.core.turnIndex) {
    const playable = this.game.getPlayableCards(playerIndex);
    const moves = [];

    for (const card of playable) {
      const req = this.getCardRequirements(card, playerIndex);
      if (!req.needsTarget) {
        const m = { cardIndex: card.index, suit: card.suit, rank: card.rank, targetIndex: null, guessRank: null };
        moves.push({ ...m, command: this.buildCommand(m) });
      } else if (req.needsGuess) {
        for (const targetIndex of req.eligibleTargets) {
          for (const guessRank of req.guessRanks) {
            const m = { cardIndex: card.index, suit: card.suit, rank: card.rank, targetIndex, guessRank };
            moves.push({ ...m, command: this.buildCommand(m) });
          }
        }
      } else {
        for (const targetIndex of req.eligibleTargets) {
          const m = { cardIndex: card.index, suit: card.suit, rank: card.rank, targetIndex, guessRank: null };
          moves.push({ ...m, command: this.buildCommand(m) });
        }
      }
    }

    return moves;
  }

  // Chooses a move for playerIndex. Currently picks uniformly at random from valid moves.
  chooseMove(playerIndex = this.game.core.turnIndex, rng = Math.random) {
    const moves = this.getValidMoves(playerIndex);
    if (moves.length === 0) return null;
    const idx = Math.floor(rng() * moves.length) % moves.length;
    return moves[idx];
  }
}
