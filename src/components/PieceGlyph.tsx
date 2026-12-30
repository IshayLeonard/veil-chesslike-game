import React from 'react';
import { EyeOff, Lock } from 'lucide-react';
import { PieceType, PlayerColor } from '../game/types';

interface GlyphProps {
  type: PieceType;
  className?: string;
}

/**
 * Clean, high-contrast minimalist heraldic glyphs for every Veil piece.
 * Designed to read instantaneously at both board scale and compact roster scale.
 */
export const PieceIcon: React.FC<GlyphProps> = ({ type, className = 'w-6 h-6' }) => {
  switch (type) {
    case 'crown':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 24L3.5 11L11.5 17L18 7.5L24.5 17L32.5 11L31 24H5Z"
            fill="currentColor"
          />
          <rect x="6" y="26" width="24" height="3.2" rx="1.2" fill="currentColor" />
          <circle cx="18" cy="6.2" r="2.1" fill="currentColor" />
        </svg>
      );
    case 'rook':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M7 6H12V10.5H15.5V6H20.5V10.5H24V6H29V13.5L25.5 16.5V25H28V29.5H8V25H10.5V16.5L7 13.5V6Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'bishop':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="6.5" r="2.5" fill="currentColor" />
          <path
            d="M18 9.5C12.5 12.5 10.2 18.2 11.8 23.2H24.2C25.8 18.2 23.5 12.5 18 9.5ZM18 14L20.5 18.5L18 20L15.5 18.5L18 14Z"
            fill="currentColor"
          />
          <rect x="9" y="25.2" width="18" height="4" rx="1.2" fill="currentColor" />
        </svg>
      );
    case 'knight':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M10.5 29.5V26C10.5 23.5 12.2 21.5 13 19.5C13.8 17.5 12.5 16.2 10.2 17.5L7.5 15.2C8.5 11 11.2 8.2 15.2 7.5L16.5 5L19.5 7.4C24.5 8.5 27.5 13 27.2 19.5L26 26H27.8V29.5H10.5Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'general':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 4.5L21.6 13.4L31.5 14.2L23.9 20.6L26.2 30.2L18 25L9.8 30.2L12.1 20.6L4.5 14.2L14.4 13.4L18 4.5Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'mirage':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M7 13.5H23.5L19 9L21.5 6.5L30.5 15.5L21.5 24.5L19 22L23.5 17.5H7V13.5Z"
            fill="currentColor"
          />
          <path
            d="M29 22.5H12.5L17 27L14.5 29.5L5.5 20.5L14.5 11.5L17 14L12.5 18.5H29V22.5Z"
            fill="currentColor"
            opacity="0.78"
          />
        </svg>
      );
    case 'pawn':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="11.5" r="5" fill="currentColor" />
          <path
            d="M13 18.2H23L25.5 25.5H28V29.5H8V25.5H10.5L13 18.2Z"
            fill="currentColor"
          />
        </svg>
      );
  }
};

export const VeiledSeal: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path
      d="M18 5.5L29 18L18 30.5L7 18L18 5.5Z"
      stroke="currentColor"
      strokeWidth="2.2"
    />
    <path
      d="M18 11.5L23.5 18L18 24.5L12.5 18L18 11.5Z"
      fill="currentColor"
      opacity="0.72"
    />
  </svg>
);

interface PieceTokenProps {
  owner: PlayerColor;
  type: PieceType;
  revealed: boolean;
  /** Whether the current viewer is allowed to know this piece's identity */
  visibleToViewer: boolean;
  stunned?: boolean;
  isSelected?: boolean;
  isShroudSelected?: boolean;
  justRevealed?: boolean;
  justMoved?: boolean;
  size?: 'board' | 'sm';
}

export const PieceToken: React.FC<PieceTokenProps> = ({
  owner,
  type,
  revealed,
  visibleToViewer,
  stunned = false,
  isSelected = false,
  isShroudSelected = false,
  justRevealed = false,
  justMoved = false,
  size = 'board',
}) => {
  const isWhite = owner === 'white';
  const showFace = visibleToViewer || revealed || type === 'crown';
  const isCrown = type === 'crown';

  // Tactile carved stone token styling
  const surfaceClass = isWhite
    ? showFace
      ? 'bg-gradient-to-b from-[#F9F5EB] via-[#EFE8D6] to-[#D9CEB5] text-[#1E2226] border-[#B4A383] shadow-[0_5px_10px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.85)]'
      : 'bg-gradient-to-b from-[#F0E9D8] via-[#E1D7BE] to-[#C8BA9C] text-[#7D6A4A] border-[#A69473] shadow-[0_5px_10px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.65)]'
    : showFace
      ? 'bg-gradient-to-b from-[#3A4046] via-[#22262A] to-[#131618] text-[#F2E6CE] border-[#595347] shadow-[0_5px_12px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.14)]'
      : 'bg-gradient-to-b from-[#2F343A] via-[#1C1F23] to-[#111315] text-[#C89D50] border-[#4B463D] shadow-[0_5px_12px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.1)]';

  const ringClass = isShroudSelected
    ? 'ring-3 ring-[#4BA3A3] ring-offset-2 ring-offset-transparent scale-[1.06]'
    : isSelected
      ? 'ring-3 ring-[#D4A24C] ring-offset-1 ring-offset-transparent -translate-y-0.5 scale-[1.05]'
      : '';

  const animClass = justRevealed
    ? 'anim-reveal-flip'
    : justMoved
      ? 'anim-piece-pop'
      : '';

  const dims =
    size === 'sm' ? 'w-9 h-9 border' : 'w-[80%] h-[80%] max-w-[68px] max-h-[68px] border-[1.5px]';

  const iconSize = size === 'sm' ? 'w-5 h-5' : 'w-[58%] h-[58%]';

  return (
    <div
      className={`relative rounded-full flex items-center justify-center transition-transform duration-150 ease-out select-none ${dims} ${surfaceClass} ${ringClass} ${animClass}`}
    >
      {/* Inner rim signaling Revealed (solid) vs Veiled-to-Opponent (dashed) */}
      {showFace && !isCrown && (
        <span
          aria-hidden="true"
          className={`absolute inset-[10%] rounded-full pointer-events-none ${
            revealed
              ? isWhite
                ? 'border border-[#1E2226]/20'
                : 'border border-[#D4A24C]/45'
              : isWhite
                ? 'border border-dashed border-[#8A6D3B]/55'
                : 'border border-dashed border-[#D4A24C]/55'
          }`}
        />
      )}

      {/* Crown brass halo */}
      {isCrown && (
        <span
          aria-hidden="true"
          className="absolute inset-[7%] rounded-full border border-[#D4A24C]/80 pointer-events-none"
        />
      )}

      {/* Primary glyph or hidden diamond seal */}
      {showFace ? (
        <PieceIcon
          type={type}
          className={`${iconSize} ${
            isCrown ? (isWhite ? 'text-[#9C6F1E]' : 'text-[#E3B866]') : ''
          }`}
        />
      ) : (
        <VeiledSeal className={iconSize} />
      )}

      {/* Quiet owner-only badge indicating opponent CANNOT see this piece's role */}
      {visibleToViewer && !revealed && !isCrown && size === 'board' && (
        <span
          title="Hidden from opponent"
          className={`absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border ${
            isWhite
              ? 'bg-[#2A2620] text-[#E6C27A] border-[#E6C27A]/60'
              : 'bg-[#171A1D] text-[#E6C27A] border-[#D4A24C]/70'
          }`}
        >
          <EyeOff className="w-2.5 h-2.5" strokeWidth={2.4} />
        </span>
      )}

      {/* Stunned (Snared) overlay */}
      {stunned && (
        <span
          title="Stunned by Snare"
          className="absolute inset-0 rounded-full flex items-center justify-center bg-[#8B2C24]/55 border-2 border-[#E06D5E] pointer-events-none"
        >
          <Lock className="w-5 h-5 text-[#FCEAE6] drop-shadow" strokeWidth={2.2} />
        </span>
      )}
    </div>
  );
};
