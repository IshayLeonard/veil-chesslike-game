import React from 'react';
import { EyeOff, Sparkles, X } from 'lucide-react';
import {
  FORMATION_PRESETS,
  FormationPreset,
  GameState,
  Piece,
  PIECE_META,
  PlayerColor,
} from '../game/types';
import {
  getOpponentRosterStatus,
  getSnareRow,
  otherPlayer,
} from '../game/engine';
import { PieceIcon } from './PieceGlyph';

interface GameSidebarProps {
  state: GameState;
  viewer: PlayerColor;
  selectedPiece: Piece | null;
  activePreset: FormationPreset;
  shroudMode: boolean;
  shroudSelection: string[];
  hasNoLegalMoves: boolean;
  aiThinking: boolean;
  onSelectPreset: (preset: FormationPreset) => void;
  onConfirmSetup: () => void;
  onToggleShroud: () => void;
  onExecuteShroud: (doSwap: boolean) => void;
  onPassTurn: () => void;
}

export const GameSidebar: React.FC<GameSidebarProps> = ({
  state,
  viewer,
  selectedPiece,
  activePreset,
  shroudMode,
  shroudSelection,
  hasNoLegalMoves,
  aiThinking,
  onSelectPreset,
  onConfirmSetup,
  onToggleShroud,
  onExecuteShroud,
  onPassTurn,
}) => {
  const isSetup = state.phase === 'SETUP';
  const isMyTurn = state.phase === 'PLAYING' && state.turn === viewer && !aiThinking;
  const opponent = otherPlayer(viewer);
  const viewerName = viewer === 'white' ? 'White' : 'Black';

  if (isSetup) {
    const snareRankLabel = state.setupPlayer === 'white' ? '3' : '4';
    const snare = state.snares.find(
      (s) => s.owner === state.setupPlayer && !s.triggered,
    );
    const snareRow = getSnareRow(state.setupPlayer);

    return (
      <aside className="flex flex-col gap-6 rounded-xl bg-[#181C20]/92 border border-[#EFEAE0]/10 p-5 sm:p-6">
        <div>
          <p className="text-xs text-[#D4A24C] font-medium mb-1">
            {state.setupPlayer === 'white' ? 'White Setup' : 'Black Setup'} · Step{' '}
            {state.mode === 'local' && state.setupPlayer === 'white'
              ? '1 of 2'
              : state.mode === 'local'
                ? '2 of 2'
                : 'Ready'}
          </p>
          <h2
            className="text-xl font-semibold text-[#F4EFE4]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Hide your formation
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#B5AEA1]">
            Click any two of your veiled pieces to swap them. Tap any square on
            rank {snareRankLabel} to place your hidden Snare.
          </p>
        </div>

        {/* Preset buttons */}
        <div className="flex flex-col gap-2">
          <span className="text-xs text-[#9E978A]">Quick formations</span>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(FORMATION_PRESETS) as FormationPreset[]).map((key) => {
              const preset = FORMATION_PRESETS[key];
              const active = activePreset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectPreset(key)}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#282D32] border-[#D4A24C]/70 text-[#F4EFE4]'
                      : 'bg-[#131619]/70 border-[#EFEAE0]/10 text-[#C2BAB0] hover:border-[#EFEAE0]/25 hover:text-[#F4EFE4]'
                  }`}
                >
                  <p className="text-xs font-semibold leading-tight">
                    {preset.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9A9387] leading-snug">
                    {preset.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hidden snare summary */}
        <div className="pt-4 border-t border-[#EFEAE0]/10 flex items-center justify-between text-xs">
          <span className="text-[#AEA79A]">Hidden Snare placed</span>
          <span className="font-mono tabular-nums text-[#E06D5E] font-medium">
            {snare && snare.row === snareRow
              ? `${String.fromCharCode(65 + snare.col)}${snareRankLabel}`
              : `Rank ${snareRankLabel}`}
          </span>
        </div>

        <button
          type="button"
          onClick={onConfirmSetup}
          className="w-full py-3 px-4 rounded-md bg-[#D4A24C] hover:bg-[#E1B462] active:scale-[0.99] text-[#15181B] text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
        >
          {state.mode === 'local' && state.setupPlayer === 'white'
            ? 'Lock White & Pass'
            : 'Begin Match'}
        </button>
      </aside>
    );
  }

  const roster = getOpponentRosterStatus(
    state.pieces,
    state.captured[viewer],
    opponent,
  );
  const mySnare = state.snares.find((s) => s.owner === viewer);
  const enemySnare = state.snares.find((s) => s.owner === opponent);
  const shroudReady = state.resources[viewer].shroudAvailable;
  const recentHistory = [...state.history].reverse().slice(0, 12);

  return (
    <aside className="flex flex-col gap-5 rounded-xl bg-[#181C20]/92 border border-[#EFEAE0]/10 p-5">
      {/* Turn status header */}
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFEAE0]/10">
        <div>
          <p className="text-[11px] text-[#9E978A] tabular-nums font-mono">
            Turn {state.turnNumber} · {viewerName} view
          </p>
          <p
            className="text-lg font-semibold text-[#F4EFE4] leading-tight mt-0.5"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {state.phase === 'GAME_OVER'
              ? state.isDraw
                ? 'Draw'
                : state.winner === 'white'
                ? 'White wins'
                : 'Black wins'
              : aiThinking
                ? 'Black is thinking…'
                : state.turn === 'white'
                  ? 'White to move'
                  : 'Black to move'}
          </p>
        </div>
        <span
          className={`w-8 h-8 rounded-full border shrink-0 ${
            state.turn === 'white'
              ? 'bg-gradient-to-b from-[#F9F5EB] to-[#D9CEB5] border-[#B4A383]'
              : 'bg-gradient-to-b from-[#3A4046] to-[#131618] border-[#6A6355]'
          }`}
          aria-hidden="true"
        />
      </div>

      {/* Selected piece brief */}
      {selectedPiece && (
        <div className="flex items-start gap-3 py-3 border-b border-[#EFEAE0]/10">
          <div
            className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center border ${
              selectedPiece.owner === 'white'
                ? 'bg-[#EFE8D6] text-[#1E2226] border-[#B4A383]'
                : 'bg-[#22262A] text-[#F2E6CE] border-[#595347]'
            }`}
          >
            {selectedPiece.owner === viewer ||
            selectedPiece.revealed ||
            selectedPiece.type === 'crown' ? (
              <PieceIcon type={selectedPiece.type} className="w-5 h-5" />
            ) : (
              <EyeOff className="w-4 h-4 text-[#C89D50]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#F4EFE4]">
                {selectedPiece.owner === viewer ||
                selectedPiece.revealed ||
                selectedPiece.type === 'crown'
                  ? PIECE_META[selectedPiece.type].name
                  : 'Veiled stone'}
              </span>
              <span className="text-[#9E978A]">·</span>
              <span
                className={
                  selectedPiece.stunnedTurns > 0
                    ? 'text-[#E06D5E]'
                    : !selectedPiece.revealed && selectedPiece.type !== 'crown'
                      ? 'text-[#D4A24C]'
                      : 'text-[#A6A093]'
                }
              >
                {selectedPiece.stunnedTurns > 0
                  ? 'Stunned (1 turn)'
                  : !selectedPiece.revealed && selectedPiece.type !== 'crown'
                    ? selectedPiece.owner === viewer
                      ? 'Hidden from foe'
                      : 'Identity unknown'
                    : 'Revealed'}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#B5AEA1]">
              {selectedPiece.owner === viewer ||
              selectedPiece.revealed ||
              selectedPiece.type === 'crown'
                ? PIECE_META[selectedPiece.type].movementRule
                : 'Can step 1 square forward/sideways or capture diagonally forward — or suddenly reveal a hidden role.'}
            </p>
          </div>
        </div>
      )}

      {/* Tactical gambit controls: Shroud (Swap or Bluff) */}
      <div className="flex flex-col gap-2.5 pb-4 border-b border-[#EFEAE0]/10">
        <div className="flex items-center justify-between text-xs text-[#AEA79A]">
          <span>Hidden snare</span>
          <span className="font-mono text-[#CFC8BA]">
            Yours: {mySnare?.triggered ? 'Sprung' : 'Armed'} · Foe:{' '}
            {enemySnare?.triggered ? 'Sprung' : 'Unknown'}
          </span>
        </div>

        {shroudMode ? (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#7CC4C4] font-medium">
                {shroudSelection.length < 2
                  ? `Select ${2 - shroudSelection.length} non-Crown piece${
                      shroudSelection.length === 1 ? '' : 's'
                    }`
                  : 'Choose your play'}
              </span>
              <button
                type="button"
                onClick={onToggleShroud}
                className="inline-flex items-center gap-1 text-[#A6A093] hover:text-[#F4EFE4] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>
            {shroudSelection.length === 2 && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onExecuteShroud(true)}
                  className="py-2 px-3 rounded-md bg-[#3C8E8E] hover:bg-[#49A3A3] text-[#0E1616] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Swap &amp; Veil
                </button>
                <button
                  type="button"
                  onClick={() => onExecuteShroud(false)}
                  className="py-2 px-3 rounded-md bg-[#2A3035] hover:bg-[#353C42] text-[#F4EFE4] text-xs font-medium border border-[#EFEAE0]/15 transition-colors cursor-pointer"
                >
                  Bluff (Stay Put)
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={!isMyTurn || !shroudReady}
            onClick={onToggleShroud}
            className={`w-full py-2.5 px-3 rounded-md flex items-center justify-between text-xs font-medium border transition-colors ${
              isMyTurn && shroudReady
                ? 'bg-[#1D2829] hover:bg-[#243435] border-[#4BA3A3]/45 text-[#CFE8E8] cursor-pointer'
                : 'bg-[#14171A] border-[#EFEAE0]/8 text-[#6E695F] cursor-not-allowed'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              Use Shroud (Swap or Bluff)
            </span>
            <span className="font-mono text-[11px]">
              {shroudReady ? '1 left' : 'Used'}
            </span>
          </button>
        )}

        {isMyTurn && hasNoLegalMoves && (
          <button
            type="button"
            onClick={onPassTurn}
            className="w-full py-2 px-3 rounded-md bg-[#C44536] hover:bg-[#D15141] text-[#FDF2F0] text-xs font-semibold cursor-pointer"
          >
            Pass Turn (All Pieces Stunned)
          </button>
        )}
      </div>

      {/* Opponent deduction tracker */}
      <div>
        <div className="flex items-center justify-between text-xs text-[#9E978A] mb-2">
          <span>
            {opponent === 'white' ? 'White' : 'Black'} forces left
          </span>
          <span className="font-mono text-[11px]">Hidden / Seen</span>
        </div>
        <div className="divide-y divide-[#EFEAE0]/6">
          {roster.map((row) => {
            const eliminated = row.stillHidden === 0 && row.revealedOnBoard === 0;
            return (
              <div
                key={row.type}
                className={`flex items-center justify-between py-1.5 text-xs ${
                  eliminated ? 'opacity-40 line-through' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2 text-[#DCD4C6]">
                  <PieceIcon type={row.type} className="w-3.5 h-3.5 text-[#C6A25E]" />
                  {row.label}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-[#A8A092]">
                  {row.stillHidden > 0 ? `${row.stillHidden} veiled` : '—'}
                  {row.revealedOnBoard > 0 ? ` · ${row.revealedOnBoard} out` : ''}
                  {row.captured > 0 && eliminated ? 'Captured' : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact move history */}
      <div className="pt-3 border-t border-[#EFEAE0]/10">
        <p className="text-xs text-[#9E978A] mb-2">Recent moves</p>
        {recentHistory.length === 0 ? (
          <p className="text-xs text-[#706B61]">
            Opening move waiting. Break the veil carefully.
          </p>
        ) : (
          <div className="max-h-[140px] overflow-y-auto pr-1 flex flex-col gap-1.5">
            {recentHistory.map((item, idx) => (
              <div
                key={`${item.turn}-${item.player}-${idx}`}
                className="flex items-baseline justify-between gap-2 text-[11px]"
              >
                <span className="text-[#CFC7B8] leading-snug truncate">
                  <span className="font-mono tabular-nums text-[#837C70] mr-1.5">
                    {item.turn}.
                  </span>
                  <span
                    className={
                      item.snareTriggered
                        ? 'text-[#E06D5E]'
                        : item.kind === 'shroud'
                          ? 'text-[#7CC4C4]'
                          : item.revealedType
                            ? 'text-[#E3B866]'
                            : ''
                    }
                  >
                    {item.summary}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-[#8F887B] shrink-0">
                  {item.notation}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
