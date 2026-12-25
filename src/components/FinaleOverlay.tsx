interface FinaleOverlayProps {
  titleOpacity: number;
  subtitleOpacity: number;
  reelMode: boolean;
}

export function FinaleOverlay({ titleOpacity, subtitleOpacity, reelMode }: FinaleOverlayProps) {
  if (titleOpacity <= 0.01 && subtitleOpacity <= 0.01) {
    return null;
  }

  const scrimAlpha = Math.max(titleOpacity, subtitleOpacity);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-end pb-[24vh] sm:pb-[21vh] px-6 text-center"
      aria-live="polite"
    >
      <div
        className="flex flex-col items-center gap-2.5 px-20 py-14 sm:px-28 sm:py-16"
        style={{
          background: `radial-gradient(ellipse 56% 52% at 50% 50%, rgba(4, 8, 22, ${(scrimAlpha * 0.62).toFixed(3)}) 0%, rgba(4, 8, 22, ${(scrimAlpha * 0.28).toFixed(3)}) 45%, rgba(4, 8, 22, 0) 72%)`,
          transform: `translateY(${(1 - titleOpacity) * 14}px)`,
        }}
      >
        <h2
          className={`font-semibold tracking-[0.22em] text-amber-100 christmas-title-glow leading-tight ${
            reelMode ? 'text-2xl sm:text-3xl max-w-[300px]' : 'text-3xl sm:text-5xl md:text-6xl'
          }`}
          style={{
            fontFamily: 'var(--font-display)',
            opacity: titleOpacity,
            textWrap: 'balance',
          }}
        >
          MERRY CHRISTMAS
        </h2>
        <p
          className={`tracking-[0.08em] text-amber-50/95 christmas-subtitle-glow ${
            reelMode ? 'text-sm' : 'text-base sm:text-lg'
          }`}
          style={{
            opacity: subtitleOpacity,
            transform: `translateY(${(1 - subtitleOpacity) * 10}px)`,
          }}
        >
          Made with Three.js ❤️
        </p>
      </div>
    </div>
  );
}
