import { Snowflake } from 'lucide-react';

interface LoadingScreenProps {
  visible: boolean;
  progress: number;
}

export function LoadingScreen({ visible, progress }: LoadingScreenProps) {
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060c1b] transition-opacity duration-700 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex flex-col items-center gap-6 px-6 text-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-amber-200/25 bg-[#0c1833]">
          <Snowflake className="h-8 w-8 text-amber-200 snowflake-spin" strokeWidth={1.5} />
        </div>

        <div className="space-y-2">
          <h1
            className="text-2xl sm:text-3xl tracking-[0.18em] text-amber-100"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Christmas Wonderland
          </h1>
          <p className="text-xs tracking-[0.16em] text-slate-400">
            Preparing snowy village &amp; lights
          </p>
        </div>

        <div className="w-56 overflow-hidden rounded-full bg-slate-800/80 h-[3px]">
          <div
            className="h-full bg-amber-300 transition-[width] duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
