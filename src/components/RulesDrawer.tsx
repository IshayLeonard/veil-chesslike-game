import React from 'react';
import { X } from 'lucide-react';
import { PIECE_META, PieceType } from '../game/types';
import { PieceToken } from './PieceGlyph';

interface RulesDrawerProps {
  open: boolean;
  onClose: () => void;
}

const PIECE_ORDER: PieceType[] = [
  'crown',
  'rook',
  'general',
  'bishop',
  'knight',
  'mirage',
  'pawn',
];

export const RulesDrawer: React.FC<RulesDrawerProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="veil-rules-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-xl bg-[#181C20] border border-[#C6A25E]/35 shadow-2xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFEAE0]/10">
          <div>
            <h2
              id="veil-rules-title"
              className="text-2xl font-semibold text-[#F4EFE4]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              How to play Veil
            </h2>
            <p className="mt-1 text-xs text-[#AEA79A]">
              Capture the enemy Crown on a 6×6 board. The weapon stays secret until it strikes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="p-2 rounded-md text-[#B5AEA1] hover:text-[#F4EFE4] hover:bg-[#262B30] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Three surprise pillars */}
        <div className="py-5 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-[#EFEAE0]/10">
          <div>
            <p className="text-xs font-semibold text-[#D4A24C]">
              1. Silent vs. True moves
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#C2BAB0]">
              While veiled, any piece can step 1 square forward/sideways or capture
              1 diagonal forward without exposing its role. Use its true power move
              to spring a surprise and reveal it permanently.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#E06D5E]">
              2. Hidden Snare
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#C2BAB0]">
              Each player hides one Snare on their center rank during setup. Any
              enemy piece that lands on it snaps revealed and is stunned for 1 turn.
              Knights leap safely over snares.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#7CC4C4]">
              3. Shroud Bluff (1×)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#C2BAB0]">
              Once per game, spend a turn to hide two non-Crown pieces back under
              the veil. Secretly choose to swap their squares or leave them put.
            </p>
          </div>
        </div>

        {/* Piece directory */}
        <div className="pt-5">
          <p className="text-xs font-semibold text-[#EFEAE0] mb-3">
            The 8 pieces per side
          </p>
          <div className="divide-y divide-[#EFEAE0]/8">
            {PIECE_ORDER.map((type) => {
              const meta = PIECE_META[type];
              return (
                <div key={type} className="py-2.5 flex items-center gap-3.5">
                  <PieceToken
                    owner="white"
                    type={type}
                    revealed={true}
                    visibleToViewer={true}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-[#F4EFE4]">
                        {meta.name}
                      </span>
                      <span className="text-[11px] font-mono text-[#9A9387]">
                        ×{type === 'pawn' ? 2 : 1}
                      </span>
                    </div>
                    <p className="text-xs text-[#BFB7A8] leading-snug">
                      {meta.movementRule}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#EFEAE0]/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-md bg-[#D4A24C] hover:bg-[#E1B462] text-[#15181B] text-xs font-semibold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
