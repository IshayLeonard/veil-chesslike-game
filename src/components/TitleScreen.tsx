import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AIDifficulty, GameMode, StoredStats } from '../game/types';

interface TitleScreenProps {
  mode: GameMode;
  difficulty: AIDifficulty;
  stats: StoredStats;
  muted: boolean;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (difficulty: AIDifficulty) => void;
  onToggleMute: () => void;
  onStart: () => void;
  onOpenRules: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  difficulty,
  stats,
  muted,
  onModeChange,
  onDifficultyChange,
  onToggleMute,
  onStart,
  onOpenRules,
}) => {
  return (
    <div className="relative min-h-full w-full flex flex-col justify-between overflow-x-clip bg-[#121517]">
      {/* Generated top-down walnut & slate table backdrop */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src="/src/assets/images/table_backdrop_walnut_1798412995387.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E1113]/80 via-[#121517]/55 to-[#0D1012]/90" />
      </div>

      {/* Minimal top header (3-zone contract) */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-6 sm:px-10 py-5 border-b border-[#EFEAE0]/10">
        <span
          className="text-xl font-semibold tracking-wider text-[#F4EFE4] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Veil
        </span>
        <nav className="hidden sm:flex items-center gap-6 text-sm text-[#CFC7B8]">
          <button
            type="button"
            onClick={onOpenRules}
            className="hover:text-[#F4EFE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Rules
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 hover:text-[#F4EFE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? 'Muted' : 'Sound'}
          </button>
        </nav>
        <button
          type="button"
          onClick={onStart}
          className="px-4 py-2 text-xs font-semibold text-[#16191D] bg-[#D4A24C] rounded-md hover:bg-[#E0B361] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Start Game
        </button>
      </header>

      {/* Main split hero */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-10">
        <div className="w-full max-w-[1060px] grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-14 items-center">
          {/* Left column: Title, crisp rules pitch, setup selectors & primary CTA */}
          <div className="flex flex-col">
            <p className="text-xs tracking-[0.12em] text-[#D4A24C] font-medium mb-3">
              6×6 Tactical Chess · 3–5 Minutes
            </p>
            <h1
              className="text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.08] text-[#F6F1E6] max-w-lg"
              style={{
                fontFamily: 'var(--font-display)',
                textWrap: 'balance',
              }}
            >
              Outplay what they cannot see
            </h1>
            <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-[#CFC8BA] max-w-[52ch]">
              Every piece except the Crown begins face down. March forward quietly
              like a pawn, hide a snare across the center, and break the veil at
              the exact turn your opponent commits.
            </p>

            {/* Controls block */}
            <div className="mt-8 flex flex-col gap-4 max-w-md">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#1A1E22]/90 border border-[#EFEAE0]/10">
                <button
                  type="button"
                  onClick={() => onModeChange('ai')}
                  className={`py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'ai'
                      ? 'bg-[#2C3238] text-[#F6F1E6] shadow-sm'
                      : 'text-[#A9A295] hover:text-[#EAE3D5]'
                  }`}
                >
                  Play vs AI
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('local')}
                  className={`py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'local'
                      ? 'bg-[#2C3238] text-[#F6F1E6] shadow-sm'
                      : 'text-[#A9A295] hover:text-[#EAE3D5]'
                  }`}
                >
                  Pass &amp; Play
                </button>
              </div>

              {mode === 'ai' && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-[#AEA79A]">Opponent style</span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#1A1E22]/90 border border-[#EFEAE0]/10">
                    <button
                      type="button"
                      onClick={() => onDifficultyChange('clever')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        difficulty === 'clever'
                          ? 'bg-[#2C3238] text-[#F4EFE4]'
                          : 'text-[#9F988B] hover:text-[#EAE3D5]'
                      }`}
                    >
                      Clever
                    </button>
                    <button
                      type="button"
                      onClick={() => onDifficultyChange('master')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        difficulty === 'master'
                          ? 'bg-[#2C3238] text-[#F4EFE4]'
                          : 'text-[#9F988B] hover:text-[#EAE3D5]'
                      }`}
                    >
                      Master
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center gap-4">
                <button
                  type="button"
                  onClick={onStart}
                  className="px-7 py-3 text-sm font-semibold text-[#15181B] bg-[#D4A24C] rounded-md hover:bg-[#E1B462] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start Game
                </button>
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="px-4 py-3 text-sm font-medium text-[#D8D0C2] hover:text-[#F6F1E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  How it works
                </button>
              </div>
            </div>

            {/* Quiet unboxed rules summary */}
            <div className="mt-9 pt-6 border-t border-[#EFEAE0]/10 grid grid-cols-3 gap-5 max-w-lg text-xs">
              <div>
                <p className="font-semibold text-[#EFEAE0]">Hidden roles</p>
                <p className="mt-1 text-[#A7A094] leading-relaxed">
                  Swap pieces before Turn 1. Silent steps stay disguised.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#EFEAE0]">Secret snare</p>
                <p className="mt-1 text-[#A7A094] leading-relaxed">
                  One hidden trap reveals and stuns an invader.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#EFEAE0]">Shroud bluff</p>
                <p className="mt-1 text-[#A7A094] leading-relaxed">
                  Once per game, re-veil two pieces and swap or fake.
                </p>
              </div>
            </div>
          </div>

          {/* Right column: Tactile crest artwork */}
          <div className="flex flex-col items-center">
            <div className="relative w-full max-w-[400px] aspect-square rounded-xl overflow-hidden border border-[#C6A25E]/30 shadow-[0_24px_64px_rgba(0,0,0,0.65)] bg-[#1A1D21]">
              <img
                src="/src/assets/images/veil_title_crest_1798412994997.jpg"
                alt="Ivory crown stone token beside an obsidian veiled stone token on dark slate"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                <p className="text-xs text-[#E5DEC9]">
                  Capture the Crown to win. Every veiled stone keeps its secret until it strikes.
                </p>
              </div>
            </div>

            {stats.gamesPlayed > 0 && (
              <div className="mt-4 flex items-center gap-3 text-xs text-[#B6AEA0] tabular-nums font-mono">
                <span>
                  W/L {stats.wins}–{stats.losses}
                </span>
                <span aria-hidden="true">·</span>
                <span>{stats.surpriseReveals} ambushes</span>
                {stats.fastestWinTurns !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Best {stats.fastestWinTurns}t</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
