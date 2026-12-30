import React from 'react';
import { Crosshair, Repeat2 } from 'lucide-react';
import {
  BOARD_SIZE,
  BoardEffect,
  COL_LABELS,
  Coord,
  GameState,
  LegalMove,
  PIECE_META,
  PlayerColor,
  ROW_LABELS,
} from '../game/types';
import { getPieceAt, getSnareRow } from '../game/engine';
import { PieceToken } from './PieceGlyph';

interface BoardViewProps {
  state: GameState;
  viewer: PlayerColor;
  flipped: boolean;
  selectedCoord: Coord | null;
  legalMoves: LegalMove[];
  shroudMode: boolean;
  shroudSelection: string[];
  setupSwapCoord: Coord | null;
  effects: BoardEffect[];
  recentlyRevealedId: string | null;
  interactive: boolean;
  onSquareClick: (coord: Coord) => void;
}

export const BoardView: React.FC<BoardViewProps> = ({
  state,
  viewer,
  flipped,
  selectedCoord,
  legalMoves,
  shroudMode,
  shroudSelection,
  setupSwapCoord,
  effects,
  recentlyRevealedId,
  interactive,
  onSquareClick,
}) => {
  const isSetup = state.phase === 'SETUP';
  const setupPlayer = state.setupPlayer;
  const setupSnareRow = getSnareRow(setupPlayer);

  const displayRows = flipped ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5];
  const displayCols = flipped ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5];

  const moveByKey = new Map<string, LegalMove>();
  for (const m of legalMoves) {
    moveByKey.set(`${m.to.row}-${m.to.col}`, m);
  }

  const activeEffectsAt = (row: number, col: number) =>
    effects.filter((ef) =>
      ef.coords.some((c) => c.row === row && c.col === col),
    );

  return (
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      {/* Heirloom walnut & brushed brass outer frame */}
      <div className="relative rounded-xl p-3 sm:p-4 bg-gradient-to-br from-[#3B2E24] via-[#2A2018] to-[#1B140F] border border-[#7E6340]/45 shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,228,180,0.16)]">
        {/* Inner brass hairline + column labels */}
        <div className="grid grid-cols-[18px_1fr] gap-y-1.5 gap-x-1.5 items-center">
          {/* Top-left spacer */}
          <div />
          {/* Top coordinate files (subtle) */}
          <div className="grid grid-cols-6 text-center text-[10px] font-mono tabular-nums tracking-wider text-[#B6A58B]/70">
            {displayCols.map((col) => (
              <span key={`top-${col}`}>{COL_LABELS[col]}</span>
            ))}
          </div>

          {/* Left coordinate ranks */}
          <div className="grid grid-rows-6 h-full items-center text-center text-[11px] font-mono tabular-nums text-[#B6A58B]/80">
            {displayRows.map((row) => (
              <span key={`left-${row}`}>{ROW_LABELS[row]}</span>
            ))}
          </div>

          {/* 6x6 Interactive Board Grid */}
          <div className="relative aspect-square w-full grid grid-cols-6 grid-rows-6 rounded-sm overflow-hidden border border-[#C6A25E]/55 shadow-[inset_0_2px_10px_rgba(0,0,0,0.45)]">
            {displayRows.map((row) =>
              displayCols.map((col) => {
                const isLight = (row + col) % 2 === 0;
                const piece = getPieceAt(state.pieces, row, col);
                const move = moveByKey.get(`${row}-${col}`);
                const isSelected =
                  selectedCoord?.row === row && selectedCoord?.col === col;
                const isSetupSelected =
                  setupSwapCoord?.row === row && setupSwapCoord?.col === col;
                const isLastMoveFrom =
                  state.lastMove?.from.row === row &&
                  state.lastMove?.from.col === col;
                const isLastMoveTo =
                  state.lastMove?.to.row === row &&
                  state.lastMove?.to.col === col;

                // Snare visible ONLY to its owner (unless already triggered)
                const ownSnare = state.snares.find(
                  (s) =>
                    s.owner === viewer &&
                    !s.triggered &&
                    s.row === row &&
                    s.col === col,
                );
                const isSetupSnareRow = isSetup && row === setupSnareRow;

                const isCrownChecked =
                  piece &&
                  piece.type === 'crown' &&
                  state.checkPlayers[piece.owner];

                const isShroudCandidate =
                  shroudMode &&
                  piece &&
                  piece.owner === state.turn &&
                  piece.type !== 'crown' &&
                  piece.stunnedTurns === 0;
                const isShroudPicked = Boolean(
                  piece && shroudSelection.includes(piece.id),
                );

                const isSetupSwappable =
                  isSetup &&
                  piece &&
                  piece.owner === setupPlayer &&
                  piece.type !== 'crown';

                const sqEffects = activeEffectsAt(row, col);

                const baseBg = isLight
                  ? 'bg-[#E5DEC9]'
                  : 'bg-[#64756B]';

                const highlightOverlay = isCrownChecked
                  ? 'bg-[#C44536]/40'
                  : isLastMoveFrom || isLastMoveTo
                    ? isLight
                      ? 'bg-[#D4A24C]/28'
                      : 'bg-[#D4A24C]/30'
                    : isSetupSnareRow
                      ? 'bg-[#C44536]/12'
                      : '';

                const canClick =
                  interactive &&
                  (isSetup
                    ? Boolean(isSetupSwappable || isSetupSnareRow)
                    : shroudMode
                      ? Boolean(isShroudCandidate)
                      : Boolean(move) ||
                        Boolean(piece && piece.owner === viewer));

                const visibleToViewer = piece
                  ? piece.owner === viewer || piece.revealed || piece.type === 'crown'
                  : false;

                const ariaLabel = piece
                  ? `${COL_LABELS[col]}${ROW_LABELS[row]} ${piece.owner} ${
                      visibleToViewer ? PIECE_META[piece.type].name : 'Veiled stone'
                    }`
                  : `${COL_LABELS[col]}${ROW_LABELS[row]} empty${
                      ownSnare ? ' with your hidden snare' : ''
                    }`;

                return (
                  <button
                    key={`${row}-${col}`}
                    type="button"
                    aria-label={ariaLabel}
                    disabled={!canClick}
                    onClick={() => onSquareClick({ row, col })}
                    className={`relative w-full h-full flex items-center justify-center transition-colors duration-150 ${baseBg} ${
                      canClick ? 'cursor-pointer hover:brightness-105' : 'cursor-default'
                    }`}
                  >
                    {/* Subtle bevel inner line */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 pointer-events-none ${highlightOverlay} ${
                        isSelected || isSetupSelected
                          ? 'ring-2 ring-inset ring-[#D4A24C]'
                          : isShroudPicked
                            ? 'ring-2 ring-inset ring-[#4BA3A3]'
                            : ''
                      }`}
                    />

                    {/* Subtle setup snare row guide */}
                    {isSetupSnareRow && !ownSnare && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-1.5 rounded-sm border border-dashed border-[#A63A2E]/40 pointer-events-none"
                      />
                    )}

                    {/* Owner's hidden Snare indicator */}
                    {ownSnare && (
                      <span
                        title="Your hidden Snare"
                        className="absolute inset-1 flex items-center justify-center pointer-events-none"
                      >
                        <span className="w-[74%] h-[74%] rounded-full border-[1.5px] border-dashed border-[#B23A2E]/85 flex items-center justify-center bg-[#B23A2E]/10">
                          {!piece && (
                            <Crosshair
                              className="w-5 h-5 text-[#9C2E23]/80"
                              strokeWidth={2}
                            />
                          )}
                        </span>
                      </span>
                    )}

                    {/* Mirage swap target halo */}
                    {move?.kind === 'swap' && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-1 rounded-full border-2 border-[#3C8E8E] bg-[#3C8E8E]/15 pointer-events-none flex items-center justify-center"
                      >
                        <Repeat2
                          className="absolute top-0.5 right-0.5 w-3.5 h-3.5 text-[#1E5F5F] bg-[#E5DEC9]/90 rounded-full p-0.5"
                          strokeWidth={2.4}
                        />
                      </span>
                    )}

                    {/* Shroud selectable ring */}
                    {isShroudCandidate && !isShroudPicked && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-1.5 rounded-full border border-dashed border-[#3C8E8E]/80 pointer-events-none"
                      />
                    )}

                    {/* Piece token */}
                    {piece && (
                      <PieceToken
                        owner={piece.owner}
                        type={piece.type}
                        revealed={piece.revealed}
                        visibleToViewer={visibleToViewer}
                        stunned={piece.stunnedTurns > 0}
                        isSelected={isSelected || isSetupSelected}
                        isShroudSelected={isShroudPicked}
                        justRevealed={recentlyRevealedId === piece.id}
                        justMoved={Boolean(isLastMoveTo)}
                      />
                    )}

                    {/* Legal move indicator overlay */}
                    {move && move.kind !== 'swap' && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center pointer-events-none"
                      >
                        {move.isCapture ? (
                          <span
                            className={`w-[88%] h-[88%] rounded-full border-[3px] ${
                              move.kind === 'reveal'
                                ? 'border-[#D4A24C] shadow-[0_0_0_2px_rgba(196,69,54,0.85)]'
                                : 'border-[#C44536]/90'
                            }`}
                          />
                        ) : move.kind === 'reveal' ? (
                          <span className="w-5 h-5 rotate-45 border-[2.5px] border-[#D4A24C] bg-[#1E2226]/35 shadow-sm" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full bg-[#1E2226]/45 ring-2 ring-[#F9F5EB]/55" />
                        )}
                      </span>
                    )}

                    {/* Transient visual effects: Reveal flash, Snare snap, Smoke shroud */}
                    {sqEffects.map((ef) => {
                      if (ef.type === 'reveal') {
                        return (
                          <span
                            key={ef.id}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full border-4 border-[#E5B85D] anim-reveal-ring pointer-events-none"
                          />
                        );
                      }
                      if (ef.type === 'snare') {
                        return (
                          <span
                            key={ef.id}
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center bg-[#B23A2E]/65 anim-snare-snap pointer-events-none"
                          >
                            <Crosshair
                              className="w-10 h-10 text-[#FBE9E7]"
                              strokeWidth={2.2}
                            />
                          </span>
                        );
                      }
                      if (ef.type === 'smoke') {
                        return (
                          <span
                            key={ef.id}
                            aria-hidden="true"
                            className="absolute -inset-1 rounded-full bg-[radial-gradient(circle,rgba(90,148,148,0.88)_0%,rgba(28,38,42,0.82)_60%,transparent_80%)] anim-smoke-burst pointer-events-none"
                          />
                        );
                      }
                      return (
                        <span
                          key={ef.id}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full border-2 border-[#C44536] anim-capture pointer-events-none"
                        />
                      );
                    })}
                  </button>
                );
              }),
            )}
          </div>

          {/* Bottom spacer + files */}
          <div />
          <div className="grid grid-cols-6 text-center text-[11px] font-mono tabular-nums tracking-wider text-[#B6A58B]/85">
            {displayCols.map((col) => (
              <span key={`bot-${col}`}>{COL_LABELS[col]}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Subtle board-edge move key */}
      {!isSetup && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-[#B8B0A0]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EFE8D6]/55 inline-block" />
            Silent step (stays veiled)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rotate-45 border border-[#D4A24C] inline-block" />
            True move (reveals piece)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[#C44536] inline-block" />
            Your hidden snare
          </span>
        </div>
      )}
    </div>
  );
};
