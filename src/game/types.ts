export type PlayerColor = 'white' | 'black';

export type PieceType =
  | 'crown'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'general'
  | 'mirage'
  | 'pawn';

export type GameMode = 'ai' | 'local';

export type AIDifficulty = 'clever' | 'master';

export type GamePhase =
  | 'TITLE_MENU'
  | 'SETUP'
  | 'PASS_CURTAIN'
  | 'PLAYING'
  | 'GAME_OVER';

export interface Coord {
  row: number; // 0 (top / black back) .. 5 (bottom / white back)
  col: number; // 0 (A) .. 5 (F)
}

export interface Piece {
  id: string;
  owner: PlayerColor;
  type: PieceType;
  row: number;
  col: number;
  revealed: boolean;
  /** Number of own turns this piece remains locked by a Snare */
  stunnedTurns: number;
  /** Has this piece ever been seen moving silently (still veiled) */
  hasMoved: boolean;
}

export interface Snare {
  owner: PlayerColor;
  row: number;
  col: number;
  triggered: boolean;
}

export type MoveKind = 'silent' | 'reveal' | 'swap';

export interface LegalMove {
  from: Coord;
  to: Coord;
  kind: MoveKind;
  isCapture: boolean;
  swapTargetId?: string;
}

export interface MoveRecord {
  turn: number;
  player: PlayerColor;
  kind: MoveKind | 'shroud';
  notation: string;
  summary: string;
  revealedType?: PieceType;
  capturedType?: PieceType;
  capturedWasHidden?: boolean;
  snareTriggered?: boolean;
  isSurprise?: boolean;
}

export interface BoardEffect {
  id: number;
  type: 'reveal' | 'snare' | 'smoke' | 'capture';
  coords: Coord[];
}

export interface PlayerResources {
  shroudAvailable: boolean;
}

export interface GameState {
  phase: GamePhase;
  mode: GameMode;
  difficulty: AIDifficulty;
  turn: PlayerColor;
  turnNumber: number;
  pieces: Piece[];
  snares: Snare[];
  resources: Record<PlayerColor, PlayerResources>;
  captured: Record<PlayerColor, Piece[]>; // pieces captured BY that player
  history: MoveRecord[];
  lastMove: { from: Coord; to: Coord } | null;
  winner: PlayerColor | null;
  winReason: string | null;
  /** True when the match ended without a winner (repetition or no progress). */
  isDraw: boolean;
  /** How many times each position has occurred (see positionKey in engine). */
  positionCounts: Record<string, number>;
  /** Plies in a row with no capture, reveal, snare or Shroud. */
  quietPlies: number;
  surpriseBanner: {
    id: number;
    tone: 'reveal' | 'snare' | 'shroud' | 'check' | 'win' | 'draw';
    title: string;
    detail: string;
  } | null;
  /** For pass & play privacy screen */
  nextPhaseAfterCurtain: 'SETUP' | 'PLAYING';
  setupPlayer: PlayerColor;
  checkPlayers: Record<PlayerColor, boolean>;
}

export interface StoredStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  fastestWinTurns: number | null;
  surpriseReveals: number;
  snaresSprung: number;
}

export interface PieceMeta {
  type: PieceType;
  name: string;
  shortLabel: string;
  movementRule: string;
  surpriseTip: string;
  value: number;
}

export const BOARD_SIZE = 6;
export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const ROW_LABELS = ['6', '5', '4', '3', '2', '1'] as const;

export const PIECE_META: Record<PieceType, PieceMeta> = {
  crown: {
    type: 'crown',
    name: 'Crown',
    shortLabel: 'K',
    movementRule: '1 square in any direction. Always visible.',
    surpriseTip: 'Capture the enemy Crown to win immediately.',
    value: 1000,
  },
  rook: {
    type: 'rook',
    name: 'Rook',
    shortLabel: 'R',
    movementRule: 'Slides any distance straight (horizontal or vertical).',
    surpriseTip: 'Walk it forward silently, then snipe down an open lane.',
    value: 52,
  },
  bishop: {
    type: 'bishop',
    name: 'Bishop',
    shortLabel: 'B',
    movementRule: 'Slides any distance diagonally.',
    surpriseTip: 'Hide on the front row to ambush the diagonal center.',
    value: 46,
  },
  knight: {
    type: 'knight',
    name: 'Knight',
    shortLabel: 'N',
    movementRule: 'Leaps in an L-shape (2 + 1), jumping over pieces and snares.',
    surpriseTip: 'Leaps safely past snares for sudden Crown attacks.',
    value: 48,
  },
  general: {
    type: 'general',
    name: 'General',
    shortLabel: 'G',
    movementRule: 'Moves 1 or 2 squares in any direction (straight or diagonal).',
    surpriseTip: 'A compact powerhouse that controls the whole center.',
    value: 56,
  },
  mirage: {
    type: 'mirage',
    name: 'Mirage',
    shortLabel: 'M',
    movementRule: 'Steps 1 square any direction, or swaps with any friendly piece.',
    surpriseTip: 'Rescue your Crown out of danger with an instant swap.',
    value: 44,
  },
  pawn: {
    type: 'pawn',
    name: 'Pawn',
    shortLabel: 'P',
    movementRule: 'Steps 1 square forward or sideways; captures 1 diagonal forward.',
    surpriseTip: 'Looks identical to hidden elites to bait enemy mistakes.',
    value: 16,
  },
};

export const INITIAL_COURT_ORDER: PieceType[] = [
  'rook',
  'knight',
  'general',
  'bishop',
  'mirage',
];

export type FormationPreset = 'classic' | 'vanguard' | 'ambush' | 'fortress';

export const FORMATION_PRESETS: Record<
  FormationPreset,
  { name: string; subtitle: string; slots: PieceType[] }
> = {
  // slots map to: [back0, back1, back3, back4, back5, front2, front3]
  // Crown is fixed at back col 2 for white (or can be swapped only among veiled slots)
  classic: {
    name: 'Classic',
    subtitle: 'Pawns lead, power behind',
    slots: ['rook', 'knight', 'general', 'bishop', 'mirage', 'pawn', 'pawn'],
  },
  vanguard: {
    name: 'False Front',
    subtitle: 'Knight & Bishop disguised up front',
    slots: ['rook', 'pawn', 'general', 'pawn', 'mirage', 'knight', 'bishop'],
  },
  ambush: {
    name: 'Center Strike',
    subtitle: 'General & Rook lead the charge',
    slots: ['pawn', 'knight', 'mirage', 'bishop', 'pawn', 'rook', 'general'],
  },
  fortress: {
    name: 'Shell Guard',
    subtitle: 'Mirage poised beside the Crown',
    slots: ['rook', 'mirage', 'bishop', 'knight', 'pawn', 'pawn', 'general'],
  },
};
