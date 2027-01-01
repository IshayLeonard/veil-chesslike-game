import {
  AIDifficulty,
  BOARD_SIZE,
  COL_LABELS,
  Coord,
  FORMATION_PRESETS,
  FormationPreset,
  GameMode,
  GameState,
  LegalMove,
  MoveRecord,
  Piece,
  PieceType,
  PIECE_META,
  PlayerColor,
  ROW_LABELS,
  Snare,
} from './types';

let bannerSeq = 1;

/** A position that repeats this many times (same player to move) is a draw. */
export const REPETITION_LIMIT = 3;
/** Plies with no capture, reveal, snare or Shroud before the match is drawn (30 full turns). */
export const QUIET_PLY_LIMIT = 60;

/**
 * Identifies a position for the repetition rule: whose turn it is, every
 * piece's square and veil state, which snares have fired and who still has
 * a Shroud. Stun counters are left out on purpose, so the AI can compute the
 * same key from public information.
 */
export function positionKey(
  pieces: Piece[],
  turn: PlayerColor,
  snares: Snare[],
  resources: GameState['resources'],
): string {
  const ps = pieces
    .map((p) => `${p.id}@${p.row}${p.col}${p.revealed ? 'r' : 'v'}`)
    .sort()
    .join(',');
  const sn = snares.map((s) => (s.triggered ? 1 : 0)).join('');
  const sh = `${resources.white.shroudAvailable ? 1 : 0}${resources.black.shroudAvailable ? 1 : 0}`;
  return `${turn}|${ps}|${sn}|${sh}`;
}

/**
 * Records the new position and ends the match as a draw if it has now
 * repeated REPETITION_LIMIT times, or if QUIET_PLY_LIMIT plies passed with
 * no progress. Call this on every state produced by a turn.
 */
export function applyDrawRules(next: GameState, progress: boolean): GameState {
  if (next.phase === 'GAME_OVER') return next;
  const key = positionKey(next.pieces, next.turn, next.snares, next.resources);
  const count = (next.positionCounts[key] ?? 0) + 1;
  const positionCounts = { ...next.positionCounts, [key]: count };
  const quietPlies = progress ? 0 : next.quietPlies + 1;

  let winReason: string | null = null;
  if (count >= REPETITION_LIMIT) {
    winReason = 'Draw: the same position came up three times.';
  } else if (quietPlies >= QUIET_PLY_LIMIT) {
    winReason = `Draw: ${QUIET_PLY_LIMIT / 2} turns passed with no capture, reveal or snare.`;
  }

  if (!winReason) return { ...next, positionCounts, quietPlies };
  return {
    ...next,
    positionCounts,
    quietPlies,
    phase: 'GAME_OVER',
    isDraw: true,
    winner: null,
    winReason,
    surpriseBanner: {
      id: ++bannerSeq,
      tone: 'draw',
      title: 'Draw',
      detail: winReason,
    },
  };
}

export function otherPlayer(p: PlayerColor): PlayerColor {
  return p === 'white' ? 'black' : 'white';
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function coordToAlgebraic(c: Coord): string {
  return `${COL_LABELS[c.col]}${ROW_LABELS[c.row]}`;
}

export function getForwardDir(owner: PlayerColor): number {
  return owner === 'white' ? -1 : 1;
}

export function getSnareRow(owner: PlayerColor): number {
  // White guards rank 3 (row index 3); Black guards rank 4 (row index 2)
  return owner === 'white' ? 3 : 2;
}

/**
 * The 7 veiled slot coordinates for a player (excluding Crown).
 * Slot indices align with FORMATION_PRESETS[preset].slots.
 */
export function getVeiledSlotCoords(owner: PlayerColor): Coord[] {
  if (owner === 'white') {
    return [
      { row: 5, col: 0 },
      { row: 5, col: 1 },
      // Crown sits at (5, 2)
      { row: 5, col: 3 },
      { row: 5, col: 4 },
      { row: 5, col: 5 },
      { row: 4, col: 2 },
      { row: 4, col: 3 },
    ];
  }
  return [
    { row: 0, col: 5 },
    { row: 0, col: 4 },
    // Crown sits at (0, 3)
    { row: 0, col: 2 },
    { row: 0, col: 1 },
    { row: 0, col: 0 },
    { row: 1, col: 3 },
    { row: 1, col: 2 },
  ];
}

export function getCrownStartCoord(owner: PlayerColor): Coord {
  return owner === 'white' ? { row: 5, col: 2 } : { row: 0, col: 3 };
}

export function createTeamPieces(
  owner: PlayerColor,
  preset: FormationPreset = 'classic',
): Piece[] {
  const crownPos = getCrownStartCoord(owner);
  const slotCoords = getVeiledSlotCoords(owner);
  const slotTypes = FORMATION_PRESETS[preset].slots;

  const pieces: Piece[] = [
    {
      id: `${owner}-crown`,
      owner,
      type: 'crown',
      row: crownPos.row,
      col: crownPos.col,
      revealed: true,
      stunnedTurns: 0,
      hasMoved: false,
    },
  ];

  slotTypes.forEach((type, idx) => {
    const pos = slotCoords[idx];
    pieces.push({
      id: `${owner}-${idx}-${type}`,
      owner,
      type,
      row: pos.row,
      col: pos.col,
      revealed: false,
      stunnedTurns: 0,
      hasMoved: false,
    });
  });

  return pieces;
}

export function applyPresetToTeam(
  pieces: Piece[],
  owner: PlayerColor,
  preset: FormationPreset,
): Piece[] {
  const others = pieces.filter((p) => p.owner !== owner);
  const fresh = createTeamPieces(owner, preset);
  return [...others, ...fresh];
}

export function createInitialGame(
  mode: GameMode,
  difficulty: AIDifficulty,
  whitePreset: FormationPreset = 'classic',
  blackPreset: FormationPreset = 'vanguard',
): GameState {
  const pieces = [
    ...createTeamPieces('white', whitePreset),
    ...createTeamPieces('black', blackPreset),
  ];

  const snares: Snare[] = [
    { owner: 'white', row: getSnareRow('white'), col: 3, triggered: false },
    { owner: 'black', row: getSnareRow('black'), col: 2, triggered: false },
  ];

  return {
    phase: 'SETUP',
    mode,
    difficulty,
    turn: 'white',
    turnNumber: 1,
    pieces,
    snares,
    resources: {
      white: { shroudAvailable: true },
      black: { shroudAvailable: true },
    },
    captured: {
      white: [],
      black: [],
    },
    history: [],
    lastMove: null,
    winner: null,
    winReason: null,
    isDraw: false,
    positionCounts: {},
    quietPlies: 0,
    surpriseBanner: null,
    nextPhaseAfterCurtain: 'SETUP',
    setupPlayer: 'white',
    checkPlayers: {
      white: false,
      black: false,
    },
  };
}

export function getPieceAt(
  pieces: Piece[],
  row: number,
  col: number,
): Piece | undefined {
  return pieces.find((p) => p.row === row && p.col === col);
}

/**
 * Compute all legal moves for a piece.
 * While Veiled, every non-Crown piece has access to universal Silent Moves:
 *   - Step 1 forward, left, or right onto an empty square (stays veiled)
 *   - Capture 1 diagonally forward (stays veiled)
 * Plus all of its TRUE signature moves (which reveal it permanently).
 */
export function getLegalMovesForPiece(
  piece: Piece,
  pieces: Piece[],
): LegalMove[] {
  if (piece.stunnedTurns > 0) return [];

  const moves: LegalMove[] = [];
  const moveMap = new Map<string, LegalMove>();
  const f = getForwardDir(piece.owner);

  const registerMove = (move: LegalMove) => {
    const key = `${move.kind === 'swap' ? 'swap' : 'mv'}-${move.to.row}-${move.to.col}`;
    const existing = moveMap.get(key);
    // Prefer keeping piece veiled (silent) when the same destination qualifies for both
    if (!existing || (existing.kind === 'reveal' && move.kind === 'silent')) {
      moveMap.set(key, move);
    }
  };

  const from: Coord = { row: piece.row, col: piece.col };

  // 1) Universal Silent Moves for veiled pieces (and standard Pawn rules)
  if (!piece.revealed || piece.type === 'pawn') {
    const stepDirs: Array<[number, number]> = [
      [f, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of stepDirs) {
      const nr = piece.row + dr;
      const nc = piece.col + dc;
      if (!inBounds(nr, nc)) continue;
      if (!getPieceAt(pieces, nr, nc)) {
        registerMove({
          from,
          to: { row: nr, col: nc },
          kind: 'silent',
          isCapture: false,
        });
      }
    }

    const capDirs: Array<[number, number]> = [
      [f, -1],
      [f, 1],
    ];
    for (const [dr, dc] of capDirs) {
      const nr = piece.row + dr;
      const nc = piece.col + dc;
      if (!inBounds(nr, nc)) continue;
      const target = getPieceAt(pieces, nr, nc);
      if (target && target.owner !== piece.owner) {
        registerMove({
          from,
          to: { row: nr, col: nc },
          kind: 'silent',
          isCapture: true,
        });
      }
    }
  }

  // If Pawn, no extra signature moves beyond above
  if (piece.type === 'pawn') {
    moveMap.forEach((m) => moves.push(m));
    return moves;
  }

  const moveKind: 'silent' | 'reveal' = piece.revealed ? 'silent' : 'reveal';

  const trySlide = (dirs: Array<[number, number]>, maxDist = BOARD_SIZE) => {
    for (const [dr, dc] of dirs) {
      for (let dist = 1; dist <= maxDist; dist++) {
        const nr = piece.row + dr * dist;
        const nc = piece.col + dc * dist;
        if (!inBounds(nr, nc)) break;
        const target = getPieceAt(pieces, nr, nc);
        if (!target) {
          registerMove({
            from,
            to: { row: nr, col: nc },
            kind: moveKind,
            isCapture: false,
          });
        } else {
          if (target.owner !== piece.owner) {
            registerMove({
              from,
              to: { row: nr, col: nc },
              kind: moveKind,
              isCapture: true,
            });
          }
          break;
        }
      }
    }
  };

  const ORTHO: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const DIAG: Array<[number, number]> = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  const ALL_8: Array<[number, number]> = [...ORTHO, ...DIAG];

  switch (piece.type) {
    case 'crown':
      trySlide(ALL_8, 1);
      break;
    case 'rook':
      trySlide(ORTHO, BOARD_SIZE);
      break;
    case 'bishop':
      trySlide(DIAG, BOARD_SIZE);
      break;
    case 'general':
      trySlide(ALL_8, 2);
      break;
    case 'knight': {
      const jumps: Array<[number, number]> = [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ];
      for (const [dr, dc] of jumps) {
        const nr = piece.row + dr;
        const nc = piece.col + dc;
        if (!inBounds(nr, nc)) continue;
        const target = getPieceAt(pieces, nr, nc);
        if (!target || target.owner !== piece.owner) {
          registerMove({
            from,
            to: { row: nr, col: nc },
            kind: moveKind,
            isCapture: Boolean(target && target.owner !== piece.owner),
          });
        }
      }
      break;
    }
    case 'mirage': {
      // Standard 1-square step/capture any direction
      trySlide(ALL_8, 1);
      // Signature swap with any un-stunned friendly piece (including Crown!)
      for (const ally of pieces) {
        if (
          ally.owner === piece.owner &&
          ally.id !== piece.id &&
          ally.stunnedTurns === 0
        ) {
          registerMove({
            from,
            to: { row: ally.row, col: ally.col },
            kind: 'swap',
            isCapture: false,
            swapTargetId: ally.id,
          });
        }
      }
      break;
    }
  }

  moveMap.forEach((m) => moves.push(m));
  return moves;
}

export function getAllLegalMoves(
  pieces: Piece[],
  player: PlayerColor,
): LegalMove[] {
  const result: LegalMove[] = [];
  for (const p of pieces) {
    if (p.owner === player && p.stunnedTurns === 0) {
      result.push(...getLegalMovesForPiece(p, pieces));
    }
  }
  return result;
}

/**
 * Checks whether `defender`'s Crown is under threat by any threat the defender
 * can legitimately know about (revealed attackers, enemy Crown, or adjacent
 * veiled diagonal forward attackers). Long-range veiled ambushes stay secret!
 */
export function isCrownVisiblyChecked(
  pieces: Piece[],
  defender: PlayerColor,
): boolean {
  const crown = pieces.find((p) => p.owner === defender && p.type === 'crown');
  if (!crown) return false;
  const attacker = otherPlayer(defender);
  const attackerForward = getForwardDir(attacker);

  for (const enemy of pieces) {
    if (enemy.owner !== attacker || enemy.stunnedTurns > 0) continue;

    if (enemy.revealed || enemy.type === 'crown') {
      const enemyMoves = getLegalMovesForPiece(enemy, pieces);
      if (
        enemyMoves.some(
          (m) =>
            m.kind !== 'swap' && m.to.row === crown.row && m.to.col === crown.col,
        )
      ) {
        return true;
      }
    } else {
      // Veiled enemy can visibly threaten the Crown only via universal forward-diagonal strike
      if (
        enemy.row + attackerForward === crown.row &&
        Math.abs(enemy.col - crown.col) === 1
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * True check (used internally by AI only for its own safety checks on revealed pieces).
 */
export function isSquareAttackedByRevealed(
  pieces: Piece[],
  row: number,
  col: number,
  byPlayer: PlayerColor,
): boolean {
  const f = getForwardDir(byPlayer);
  for (const enemy of pieces) {
    if (enemy.owner !== byPlayer || enemy.stunnedTurns > 0) continue;
    if (enemy.revealed || enemy.type === 'crown') {
      const ms = getLegalMovesForPiece(enemy, pieces);
      if (ms.some((m) => m.kind !== 'swap' && m.to.row === row && m.to.col === col)) {
        return true;
      }
    } else if (enemy.row + f === row && Math.abs(enemy.col - col) === 1) {
      return true;
    }
  }
  return false;
}

export interface MoveExecutionResult {
  state: GameState;
  record: MoveRecord;
  revealedNow: boolean;
  snaredNow: boolean;
  capturedNow: boolean;
  isSwap: boolean;
  effectCoords: {
    reveal?: Coord;
    snare?: Coord;
    capture?: Coord;
    swap?: Coord[];
  };
}

export function executeMove(
  state: GameState,
  move: LegalMove,
): MoveExecutionResult {
  const active = state.turn;
  const opponent = otherPlayer(active);
  const nextPieces: Piece[] = state.pieces.map((p) => ({ ...p }));
  const nextSnares: Snare[] = state.snares.map((s) => ({ ...s }));
  const nextCaptured: Record<PlayerColor, Piece[]> = {
    white: [...state.captured.white],
    black: [...state.captured.black],
  };

  const mover = nextPieces.find(
    (p) => p.row === move.from.row && p.col === move.from.col && p.owner === active,
  );
  if (!mover) {
    throw new Error('Mover piece not found');
  }

  let revealedNow = false;
  let snaredNow = false;
  let capturedPiece: Piece | undefined;
  let isSwap = false;
  const effectCoords: MoveExecutionResult['effectCoords'] = {};

  if (move.kind === 'swap' && move.swapTargetId) {
    const partner = nextPieces.find((p) => p.id === move.swapTargetId);
    if (!partner) {
      throw new Error('Swap partner not found');
    }
    isSwap = true;
    const origRow = mover.row;
    const origCol = mover.col;
    mover.row = partner.row;
    mover.col = partner.col;
    mover.hasMoved = true;
    partner.row = origRow;
    partner.col = origCol;
    partner.hasMoved = true;

    if (!mover.revealed) {
      mover.revealed = true;
      revealedNow = true;
      effectCoords.reveal = { row: mover.row, col: mover.col };
    }
    effectCoords.swap = [
      { row: mover.row, col: mover.col },
      { row: partner.row, col: partner.col },
    ];
  } else {
    // Normal / reveal move
    const targetIdx = nextPieces.findIndex(
      (p) => p.row === move.to.row && p.col === move.to.col && p.owner !== active,
    );
    if (targetIdx !== -1) {
      capturedPiece = nextPieces[targetIdx];
      nextCaptured[active].push({ ...capturedPiece });
      nextPieces.splice(targetIdx, 1);
      effectCoords.capture = { row: move.to.row, col: move.to.col };
    }

    mover.row = move.to.row;
    mover.col = move.to.col;
    mover.hasMoved = true;

    if (move.kind === 'reveal' && !mover.revealed) {
      mover.revealed = true;
      revealedNow = true;
      effectCoords.reveal = { row: mover.row, col: mover.col };
    }

    // Check if landed on an enemy untriggered Snare
    const snare = nextSnares.find(
      (s) =>
        s.owner === opponent &&
        !s.triggered &&
        s.row === mover.row &&
        s.col === mover.col,
    );
    if (snare && !(capturedPiece && capturedPiece.type === 'crown')) {
      snare.triggered = true;
      snaredNow = true;
      mover.stunnedTurns = 1;
      if (!mover.revealed) {
        mover.revealed = true;
        revealedNow = true;
        effectCoords.reveal = { row: mover.row, col: mover.col };
      }
      effectCoords.snare = { row: snare.row, col: snare.col };
    }
  }

  // Outgoing player's stunned pieces recover at the end of their turn
  // (but NOT the piece that just got snared this very move!)
  for (const p of nextPieces) {
    if (p.owner === active && p.id !== mover.id && p.stunnedTurns > 0) {
      p.stunnedTurns = Math.max(0, p.stunnedTurns - 1);
    }
  }

  const fromAlg = coordToAlgebraic(move.from);
  const toAlg = coordToAlgebraic(move.to);
  const playerName = active === 'white' ? 'White' : 'Black';
  const pieceLabel = mover.revealed ? PIECE_META[mover.type].name : 'Veiled stone';
  const capturedName = capturedPiece
    ? capturedPiece.revealed || capturedPiece.type === 'crown'
      ? PIECE_META[capturedPiece.type].name
      : `Veiled ${PIECE_META[capturedPiece.type].name}`
    : '';

  let notation = `${fromAlg}–${toAlg}`;
  if (isSwap) notation = `M ${fromAlg}⇄${toAlg}`;
  else if (capturedPiece) notation = `${mover.revealed ? PIECE_META[mover.type].shortLabel : '?'}${fromAlg}×${toAlg}`;
  else if (mover.revealed && mover.type !== 'pawn')
    notation = `${PIECE_META[mover.type].shortLabel}${fromAlg}–${toAlg}`;
  if (snaredNow) notation += '!';

  let summary = '';
  if (isSwap) {
    summary = `${playerName} Mirage swapped ${fromAlg} and ${toAlg}`;
  } else if (capturedPiece && revealedNow) {
    summary = `${playerName} revealed ${pieceLabel} to capture ${capturedName}`;
  } else if (capturedPiece) {
    summary = `${playerName} ${pieceLabel} captured ${capturedName}`;
  } else if (revealedNow) {
    summary = `${playerName} revealed ${pieceLabel} at ${toAlg}`;
  } else {
    summary = `${playerName} moved ${pieceLabel} ${fromAlg} to ${toAlg}`;
  }
  if (snaredNow) {
    summary += ` — caught in a Snare!`;
  }

  const record: MoveRecord = {
    turn: state.turnNumber,
    player: active,
    kind: move.kind,
    notation,
    summary,
    revealedType: revealedNow ? mover.type : undefined,
    capturedType: capturedPiece?.type,
    capturedWasHidden: capturedPiece ? !capturedPiece.revealed : undefined,
    snareTriggered: snaredNow,
    isSurprise: revealedNow || snaredNow || isSwap,
  };

  // Victory check: enemy Crown captured!
  const crownCaptured = capturedPiece?.type === 'crown';
  const nextTurn = opponent;
  const nextTurnNumber = active === 'black' ? state.turnNumber + 1 : state.turnNumber;

  const checkPlayers: Record<PlayerColor, boolean> = {
    white: isCrownVisiblyChecked(nextPieces, 'white'),
    black: isCrownVisiblyChecked(nextPieces, 'black'),
  };

  let winner: PlayerColor | null = null;
  let winReason: string | null = null;
  let phase = state.phase;
  let surpriseBanner: GameState['surpriseBanner'] = null;

  if (crownCaptured) {
    winner = active;
    phase = 'GAME_OVER';
    if (revealedNow) {
      winReason = `Ambushed the ${opponent === 'white' ? 'White' : 'Black'} Crown with a hidden ${PIECE_META[mover.type].name}!`;
    } else if (!mover.revealed) {
      winReason = `Captured the Crown with a silent veiled strike!`;
    } else {
      winReason = `Captured the ${opponent === 'white' ? 'White' : 'Black'} Crown with ${PIECE_META[mover.type].name}.`;
    }
    surpriseBanner = {
      id: ++bannerSeq,
      tone: 'win',
      title: `${playerName} wins`,
      detail: winReason,
    };
  } else if (snaredNow) {
    surpriseBanner = {
      id: ++bannerSeq,
      tone: 'snare',
      title: 'Snare sprung',
      detail: `${playerName}'s ${PIECE_META[mover.type].name} is revealed and stunned for 1 turn.`,
    };
  } else if (isSwap) {
    surpriseBanner = {
      id: ++bannerSeq,
      tone: 'shroud',
      title: 'Mirage swap',
      detail: `${playerName} swapped two pieces in an instant.`,
    };
  } else if (revealedNow) {
    surpriseBanner = {
      id: ++bannerSeq,
      tone: 'reveal',
      title: `${PIECE_META[mover.type].name} revealed`,
      detail: capturedPiece
        ? `Ambush capture of ${capturedName} at ${toAlg}.`
        : `${playerName} broke the veil at ${toAlg}.`,
    };
  } else if (checkPlayers[opponent]) {
    surpriseBanner = {
      id: ++bannerSeq,
      tone: 'check',
      title: 'Check',
      detail: `${opponent === 'white' ? 'White' : 'Black'} Crown is threatened!`,
    };
  }

  const nextState: GameState = {
      ...state,
      phase,
      turn: crownCaptured ? active : nextTurn,
      turnNumber: crownCaptured ? state.turnNumber : nextTurnNumber,
      pieces: nextPieces,
      snares: nextSnares,
      captured: nextCaptured,
      history: [...state.history, record],
      lastMove: { from: move.from, to: move.to },
      winner,
      winReason,
      surpriseBanner,
      checkPlayers,
  };

  return {
    state: applyDrawRules(
      nextState,
      Boolean(capturedPiece) || revealedNow || snaredNow,
    ),
    record,
    revealedNow,
    snaredNow,
    capturedNow: Boolean(capturedPiece),
    isSwap,
    effectCoords,
  };
}

/**
 * Execute the 1-time Shroud gambit: pick 2 un-stunned non-Crown friendly pieces.
 * Both become Veiled again. If `doSwap` is true, they secretly trade squares.
 * The opponent only sees a smoke swirl on both squares!
 */
export function executeShroud(
  state: GameState,
  pieceAId: string,
  pieceBId: string,
  doSwap: boolean,
): { state: GameState; coords: Coord[] } {
  const active = state.turn;
  const opponent = otherPlayer(active);
  const nextPieces = state.pieces.map((p) => ({ ...p }));

  const a = nextPieces.find((p) => p.id === pieceAId && p.owner === active);
  const b = nextPieces.find((p) => p.id === pieceBId && p.owner === active);
  if (!a || !b || a.id === b.id || a.type === 'crown' || b.type === 'crown') {
    throw new Error('Invalid shroud targets');
  }

  const posA: Coord = { row: a.row, col: a.col };
  const posB: Coord = { row: b.row, col: b.col };

  if (doSwap) {
    a.row = posB.row;
    a.col = posB.col;
    b.row = posA.row;
    b.col = posA.col;
  }

  a.revealed = false;
  b.revealed = false;

  // Outgoing player's stunned pieces recover
  for (const p of nextPieces) {
    if (p.owner === active && p.stunnedTurns > 0) {
      p.stunnedTurns = Math.max(0, p.stunnedTurns - 1);
    }
  }

  const playerName = active === 'white' ? 'White' : 'Black';
  const algA = coordToAlgebraic(posA);
  const algB = coordToAlgebraic(posB);

  const record: MoveRecord = {
    turn: state.turnNumber,
    player: active,
    kind: 'shroud',
    notation: `SH ${algA}·${algB}`,
    summary: `${playerName} cast Shroud on ${algA} and ${algB}`,
    isSurprise: true,
  };

  const checkPlayers: Record<PlayerColor, boolean> = {
    white: isCrownVisiblyChecked(nextPieces, 'white'),
    black: isCrownVisiblyChecked(nextPieces, 'black'),
  };

  const nextResources = {
    white: { ...state.resources.white },
    black: { ...state.resources.black },
  };
  nextResources[active].shroudAvailable = false;

  return {
    state: applyDrawRules({
      ...state,
      turn: opponent,
      turnNumber: active === 'black' ? state.turnNumber + 1 : state.turnNumber,
      pieces: nextPieces,
      resources: nextResources,
      history: [...state.history, record],
      lastMove: { from: posA, to: posB },
      surpriseBanner: {
        id: ++bannerSeq,
        tone: 'shroud',
        title: 'Shroud cast',
        detail: `${playerName} veiled ${algA} and ${algB}. Did they swap or bluff?`,
      },
      checkPlayers,
    }, true),
    coords: [posA, posB],
  };
}

/**
 * Pass turn if every remaining piece is stunned (failsafe against soft-lock).
 */
export function passTurnStunned(state: GameState): GameState {
  const active = state.turn;
  const opponent = otherPlayer(active);
  const nextPieces = state.pieces.map((p) =>
    p.owner === active && p.stunnedTurns > 0
      ? { ...p, stunnedTurns: Math.max(0, p.stunnedTurns - 1) }
      : { ...p },
  );

  return applyDrawRules({
    ...state,
    turn: opponent,
    turnNumber: active === 'black' ? state.turnNumber + 1 : state.turnNumber,
    pieces: nextPieces,
    history: [
      ...state.history,
      {
        turn: state.turnNumber,
        player: active,
        kind: 'silent',
        notation: 'PASS',
        summary: `${active === 'white' ? 'White' : 'Black'} recovered from Snare`,
      },
    ],
    checkPlayers: {
      white: isCrownVisiblyChecked(nextPieces, 'white'),
      black: isCrownVisiblyChecked(nextPieces, 'black'),
    },
  }, false);
}

/**
 * Utility: remaining piece counts by visibility for the opponent deduction tracker.
 */
export function getOpponentRosterStatus(
  pieces: Piece[],
  capturedByViewer: Piece[],
  opponent: PlayerColor,
): Array<{
  type: PieceType;
  label: string;
  total: number;
  revealedOnBoard: number;
  captured: number;
  stillHidden: number;
}> {
  const order: PieceType[] = ['rook', 'general', 'bishop', 'knight', 'mirage', 'pawn'];
  return order.map((type) => {
    const total = type === 'pawn' ? 2 : 1;
    const revealedOnBoard = pieces.filter(
      (p) => p.owner === opponent && p.type === type && p.revealed,
    ).length;
    const captured = capturedByViewer.filter((p) => p.type === type).length;
    const stillHidden = Math.max(0, total - revealedOnBoard - captured);
    return {
      type,
      label: PIECE_META[type].name,
      total,
      revealedOnBoard,
      captured,
      stillHidden,
    };
  });
}
