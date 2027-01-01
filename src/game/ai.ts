import {
  AIDifficulty,
  BOARD_SIZE,
  FormationPreset,
  GameState,
  LegalMove,
  Piece,
  PIECE_META,
  PlayerColor,
} from './types';
import {
  getAllLegalMoves,
  getForwardDir,
  getPieceAt,
  isSquareAttackedByRevealed,
  otherPlayer,
  positionKey,
  REPETITION_LIMIT,
} from './engine';

export type AIDecision =
  | { type: 'move'; move: LegalMove }
  | { type: 'shroud'; pieceAId: string; pieceBId: string; doSwap: boolean }
  | { type: 'pass' };

/**
 * Pick a sneaky opening formation & snare column for the AI.
 */
export function pickAISetup(difficulty: AIDifficulty): {
  preset: FormationPreset;
  snareCol: number;
} {
  const presets: FormationPreset[] =
    difficulty === 'master'
      ? ['vanguard', 'ambush', 'fortress', 'vanguard']
      : ['classic', 'vanguard', 'fortress', 'ambush'];
  const preset = presets[Math.floor(Math.random() * presets.length)];
  const cols = difficulty === 'master' ? [1, 2, 3, 4] : [1, 2, 3, 4, 0, 5];
  const snareCol = cols[Math.floor(Math.random() * cols.length)];
  return { preset, snareCol };
}

/**
 * Fair perceived value of an enemy piece (AI never peeks at veiled identities!).
 */
function perceivedEnemyValue(target: Piece): number {
  if (target.type === 'crown') return 10000;
  if (target.revealed) return PIECE_META[target.type].value;
  // Unrevealed enemy stone is valued as average of typical hidden court piece
  return target.hasMoved ? 36 : 32;
}

/**
 * Fair board evaluation from `aiColor`'s point of view.
 * Crucially: does NOT inspect unrevealed enemy piece types!
 */
function evaluateBoard(
  pieces: Piece[],
  aiColor: PlayerColor,
  enemyColor: PlayerColor,
): number {
  let score = 0;
  const f = getForwardDir(aiColor);

  const aiCrown = pieces.find((p) => p.owner === aiColor && p.type === 'crown');
  const enemyCrown = pieces.find(
    (p) => p.owner === enemyColor && p.type === 'crown',
  );
  if (!aiCrown) return -50000;
  if (!enemyCrown) return 50000;

  for (const p of pieces) {
    if (p.owner === aiColor) {
      let val = p.type === 'crown' ? 0 : PIECE_META[p.type].value;
      // Reward keeping high-value pieces hidden for ambush!
      if (!p.revealed && p.type !== 'crown' && p.type !== 'pawn') {
        val += 6;
      }
      // Slight penalty if stunned
      if (p.stunnedTurns > 0) val -= 14;
      // Center control bonus
      const centerDist =
        Math.abs(p.row - (BOARD_SIZE - 1) / 2) +
        Math.abs(p.col - (BOARD_SIZE - 1) / 2);
      if (p.type !== 'crown') {
        val += Math.max(0, 3.5 - centerDist) * 1.8;
        // Encourage advancing slightly toward enemy side
        val += (f > 0 ? p.row : BOARD_SIZE - 1 - p.row) * 1.1;
      } else {
        // Keep Crown safer when enemy pieces remain
        val += (f > 0 ? BOARD_SIZE - 1 - p.row : p.row) * 1.4;
      }

      // Danger penalty: is this piece hanging to a known enemy attack?
      if (isSquareAttackedByRevealed(pieces, p.row, p.col, enemyColor)) {
        val -= p.type === 'crown' ? 120 : PIECE_META[p.type].value * 0.62;
      }

      score += val;
    } else {
      // Enemy piece — ONLY inspect type if revealed or Crown
      let val = perceivedEnemyValue(p);
      if (p.type !== 'crown' && isSquareAttackedByRevealed(pieces, p.row, p.col, aiColor)) {
        val -= 6;
      }
      score -= val;
    }
  }

  return score;
}

/**
 * Shallow simulated board state after applying a move (never triggers hidden enemy snare knowledge).
 */
function simulateMove(pieces: Piece[], move: LegalMove): Piece[] {
  const next = pieces.map((p) => ({ ...p }));
  const mover = next.find(
    (p) => p.row === move.from.row && p.col === move.from.col,
  );
  if (!mover) return next;

  if (move.kind === 'swap' && move.swapTargetId) {
    const partner = next.find((p) => p.id === move.swapTargetId);
    if (partner) {
      const rr = mover.row;
      const cc = mover.col;
      mover.row = partner.row;
      mover.col = partner.col;
      partner.row = rr;
      partner.col = cc;
      mover.revealed = true;
    }
    return next;
  }

  const idx = next.findIndex(
    (p) => p.row === move.to.row && p.col === move.to.col && p.owner !== mover.owner,
  );
  if (idx !== -1) next.splice(idx, 1);

  mover.row = move.to.row;
  mover.col = move.to.col;
  if (move.kind === 'reveal') mover.revealed = true;
  return next;
}

export function chooseAIMove(
  state: GameState,
  aiColor: PlayerColor,
  difficulty: AIDifficulty,
): AIDecision {
  const enemyColor = otherPlayer(aiColor);
  const moves = getAllLegalMoves(state.pieces, aiColor);

  if (moves.length === 0) {
    return { type: 'pass' };
  }

  // Immediate win check: can we capture the enemy Crown right now?
  const enemyCrown = state.pieces.find(
    (p) => p.owner === enemyColor && p.type === 'crown',
  );
  if (enemyCrown) {
    const winningMove = moves.find(
      (m) =>
        m.kind !== 'swap' &&
        m.to.row === enemyCrown.row &&
        m.to.col === enemyCrown.col,
    );
    if (winningMove) {
      return { type: 'move', move: winningMove };
    }
  }

  // Consider a sneaky Shroud bluff mid-game if an elite piece is revealed
  if (
    state.resources[aiColor].shroudAvailable &&
    state.turnNumber >= 4 &&
    !state.checkPlayers[aiColor]
  ) {
    const revealedElites = state.pieces.filter(
      (p) =>
        p.owner === aiColor &&
        p.revealed &&
        p.stunnedTurns === 0 &&
        p.type !== 'crown' &&
        p.type !== 'pawn',
    );
    const otherCandidates = state.pieces.filter(
      (p) =>
        p.owner === aiColor &&
        p.stunnedTurns === 0 &&
        p.type !== 'crown' &&
        revealedElites[0] &&
        p.id !== revealedElites[0].id,
    );

    const shroudChance = difficulty === 'master' ? 0.34 : 0.2;
    if (
      revealedElites.length > 0 &&
      otherCandidates.length > 0 &&
      Math.random() < shroudChance
    ) {
      const targetA = revealedElites[0];
      const targetB =
        otherCandidates[Math.floor(Math.random() * otherCandidates.length)];
      return {
        type: 'shroud',
        pieceAId: targetA.id,
        pieceBId: targetB.id,
        doSwap: Math.random() < 0.65,
      };
    }
  }

  // Score every legal move with tactical + psychological ambush heuristics
  const aiCrown = state.pieces.find(
    (p) => p.owner === aiColor && p.type === 'crown',
  );
  const crownInDanger =
    aiCrown &&
    isSquareAttackedByRevealed(state.pieces, aiCrown.row, aiCrown.col, enemyColor);

  const scored = moves.map((move) => {
    const mover = getPieceAt(state.pieces, move.from.row, move.from.col)!;
    const target =
      move.kind !== 'swap'
        ? getPieceAt(state.pieces, move.to.row, move.to.col)
        : undefined;
    const afterPieces = simulateMove(state.pieces, move);

    let score = evaluateBoard(afterPieces, aiColor, enemyColor);

    // Capture bonus (fairly valued)
    if (target) {
      const tVal = perceivedEnemyValue(target);
      score += tVal * 0.9;
      // Big tactical delight: ambush capture with a veiled elite!
      if (move.kind === 'reveal' && tVal >= 34) {
        score += 18;
      }
      // Don't throw away a Rook/General for a known Pawn unless desperate
      if (target.revealed && target.type === 'pawn' && PIECE_META[mover.type].value > 40) {
        score -= 14;
      }
    }

    // Preserve surprise! Prefer silent moves for non-capturing advances early
    if (move.kind === 'reveal' && !target && state.turnNumber < 5) {
      score -= difficulty === 'master' ? 14 : 7;
    }

    // Mirage rescue bonus when Crown is checked!
    if (
      move.kind === 'swap' &&
      move.swapTargetId &&
      aiCrown &&
      move.swapTargetId === aiCrown.id
    ) {
      score += crownInDanger ? 90 : -18;
    } else if (move.kind === 'swap') {
      // Discourage pointless Mirage swaps
      score -= 10;
    }

    // Check if our own move avoids leaving our Crown attacked
    const nextAiCrown = afterPieces.find(
      (p) => p.owner === aiColor && p.type === 'crown',
    );
    if (
      nextAiCrown &&
      isSquareAttackedByRevealed(
        afterPieces,
        nextAiCrown.row,
        nextAiCrown.col,
        enemyColor,
      )
    ) {
      score -= 180;
    }

    // Threat bonus: reward moving into position to threaten enemy Crown if revealed
    if (enemyCrown && mover.revealed) {
      if (
        isSquareAttackedByRevealed(
          afterPieces,
          enemyCrown.row,
          enemyCrown.col,
          aiColor,
        )
      ) {
        score += 10;
      }
    }

    // Avoid shuffling back into positions already seen: push for progress
    // instead of looping, and never walk into a repetition draw casually.
    // Uses only the AI's own simulated board, so no hidden info leaks in.
    const seen =
      state.positionCounts?.[
        positionKey(afterPieces, enemyColor, state.snares, state.resources)
      ] ?? 0;
    if (seen > 0) {
      score -= 30 * seen;
      if (seen + 1 >= REPETITION_LIMIT) score -= 120;
    }

    // The longer nothing has happened, the more the AI wants action: a
    // capture, a reveal, or a step toward the enemy Crown. This keeps
    // cautious AI-vs-AI (and AI-vs-human) games from drifting into a
    // no-progress draw.
    const urgency = Math.min(1, (state.quietPlies ?? 0) / 30);
    if (urgency > 0) {
      if (target) score += 25 * urgency;
      if (move.kind === 'reveal') score += 10 * urgency;
      if (enemyCrown && move.kind !== 'swap') {
        const before = Math.max(
          Math.abs(move.from.row - enemyCrown.row),
          Math.abs(move.from.col - enemyCrown.col),
        );
        const after = Math.max(
          Math.abs(move.to.row - enemyCrown.row),
          Math.abs(move.to.col - enemyCrown.col),
        );
        score += (before - after) * 6 * urgency;
      }
    }

    // Mild randomness so games always feel fresh and unpredictable
    const jitter = difficulty === 'master' ? 3.5 : 11;
    score += (Math.random() - 0.5) * jitter;

    return { move, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Clever picks from top 3 occasionally; Master almost always picks top move
  const pickPool =
    difficulty === 'master'
      ? Math.min(2, scored.length)
      : Math.min(3, scored.length);
  const chosen =
    difficulty === 'master' && scored[0].score > scored[1]?.score + 12
      ? scored[0]
      : scored[Math.floor(Math.random() * pickPool)];

  return { type: 'move', move: chosen.move };
}
