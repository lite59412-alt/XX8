import React from 'react';
import {
  Coins,
  FastForward,
  Info,
  Menu,
  Minus,
  Plus,
  Repeat,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { casinoAudio } from '../../lib/casinoAudio';

export const PP_BET_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];

export function formatInr(amount: number): string {
  return `${amount.toFixed(2)} ₹`;
}

/**
 * Shared smooth GPU-composited motion helper for all Pragmatic Play slot reels.
 * Drives asynchronous vertical reel flow during spin, staggered left-to-right
 * spring overshoot landing when settled, and radiant win glow on winning cells.
 */
export function getPpCellMotion(
  spinning: boolean,
  isWin: boolean,
  col: number,
  row: number,
  spinNonce: number,
  mode: 'reel' | 'tumble' = 'reel'
): { className: string; style?: React.CSSProperties } {
  if (spinning) {
    return {
      className: 'pp-reel-spin',
      style: {
        animationDelay: `${-((col * 37 + row * 19) % 160)}ms`,
      },
    };
  }
  if (isWin) {
    return {
      className: 'pp-win-cell z-10',
      style: {
        animationDelay: `${(col * 35 + row * 20) % 240}ms`,
      },
    };
  }
  if (spinNonce > 0) {
    return {
      className: mode === 'tumble' ? 'pp-tumble-drop' : 'pp-reel-land',
      style: {
        animationDelay: `${col * 48 + row * 18}ms`,
      },
    };
  }
  return { className: '' };
}

/**
 * Non-blocking celebration ribbon displayed over the reel box on winning spins.
 */
export const PragmaticWinBanner: React.FC<{
  amount: number;
  bet: number;
  visible: boolean;
  label?: string;
}> = ({ amount, bet, visible, label }) => {
  if (!visible || amount <= 0) return null;
  const mult = bet > 0 ? Math.round((amount / bet) * 100) / 100 : 0;
  const totalCredited = Math.round((Math.max(0, bet) + amount) * 100) / 100;
  const isBig = mult >= 5;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-30 flex justify-center px-3">
      <div
        className={`pp-win-banner relative overflow-hidden rounded-2xl px-4 py-1.5 border-2 shadow-[0_12px_32px_rgba(0,0,0,0.75)] flex items-center gap-2 ${
          isBig
            ? 'bg-gradient-to-r from-[#b91c1c] via-[#ea580c] to-[#b91c1c] border-yellow-200'
            : 'bg-gradient-to-r from-[#064e3b]/95 via-[#047857]/95 to-[#064e3b]/95 border-amber-300'
        }`}
      >
        <div className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-metallic-sheen" />
        <Sparkles className={`w-4 h-4 shrink-0 ${isBig ? 'text-yellow-200' : 'text-amber-300'}`} />
        <div className="relative flex flex-col items-start leading-tight">
          <div className="flex items-baseline gap-2 leading-none">
            <span
              className={`text-[11px] font-black uppercase tracking-wider ${
                isBig ? 'text-yellow-100' : 'text-emerald-100'
              }`}
            >
              {label || (isBig ? 'BIG WIN' : 'WIN')}
            </span>
            <span className="text-base font-black text-amber-200 font-mono-num drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              +{formatInr(amount)}
            </span>
            {mult > 0 && (
              <span className="text-[10px] font-black text-white/90 font-mono-num">
                ({mult}×)
              </span>
            )}
          </div>
          {bet > 0 && (
            <span className="text-[9px] font-bold text-emerald-100/90 font-mono-num mt-0.5">
              +{formatInr(totalCredited)} added (Bet + Win)
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export interface PragmaticPaytableRow {
  symbol: React.ReactNode;
  lines: string[];
}

export interface PragmaticSpecialRule {
  symbol: React.ReactNode;
  text: string;
}

export const PragmaticRulesModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle: string;
  paytable: PragmaticPaytableRow[];
  specials: PragmaticSpecialRule[];
  columns?: 3 | 4;
}> = ({
  open,
  onClose,
  title = 'GAME RULES',
  subtitle,
  paytable,
  specials,
  columns = 4,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-3"
      onClick={onClose}
    >
      <div
        className="pp-win-banner w-full max-w-md max-h-[84vh] overflow-y-auto rounded-2xl bg-gradient-to-b from-[#11182c] to-[#080d1a] border border-amber-300/30 shadow-[0_24px_60px_rgba(0,0,0,0.85)] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-[#0e1528]/95 backdrop-blur-md border-b border-amber-300/15">
          <div className="w-8" />
          <h3 className="text-sm font-black tracking-[0.14em] uppercase bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          <p className="text-center text-xs font-semibold text-slate-200 leading-relaxed">
            {subtitle}
          </p>

          <div
            className={`grid ${
              columns === 3 ? 'grid-cols-3' : 'grid-cols-4'
            } gap-2`}
          >
            {paytable.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-col items-center text-center gap-1.5 rounded-xl bg-white/[0.04] border border-white/10 p-2"
              >
                <div className="w-12 h-12 flex items-center justify-center">
                  {item.symbol}
                </div>
                <div className="space-y-0.5">
                  {item.lines.map((line, lIdx) => (
                    <div
                      key={lIdx}
                      className="text-[11px] font-bold text-amber-100 font-mono-num leading-tight"
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {specials.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-white/10">
              {specials.map((sp, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-xl bg-amber-400/[0.07] border border-amber-300/20 p-3"
                >
                  <div className="w-14 h-14 shrink-0 flex items-center justify-center">
                    {sp.symbol}
                  </div>
                  <p className="text-xs font-semibold text-slate-200 leading-relaxed">
                    {sp.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PragmaticBetSheet: React.FC<{
  open: boolean;
  bet: number;
  onSelectBet: (next: number) => void;
  onClose: () => void;
}> = ({ open, bet, onSelectBet, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        className="pp-win-banner w-full max-w-sm rounded-2xl bg-gradient-to-b from-[#141d33] to-[#0b1120] border border-amber-400/40 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-black tracking-[0.14em] uppercase text-amber-300">
              Select Total Bet
            </span>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Choose your stake per spin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bet selector"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {PP_BET_STEPS.map((val) => {
            const active = bet === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  onSelectBet(val);
                  onClose();
                }}
                className={`py-2.5 rounded-xl text-sm font-black font-mono-num border transition-all duration-150 active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-slate-950 border-yellow-100 shadow-[0_6px_16px_rgba(245,158,11,0.45)]'
                    : 'bg-slate-800/85 text-white border-white/15 hover:bg-slate-700/90 hover:border-amber-300/40'
                }`}
              >
                ₹{val}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const PragmaticBottomFooter: React.FC<{
  credit: number;
  bet: number;
  studioLabel: string;
  autoPlay: boolean;
  turbo: boolean;
  muted: boolean;
  disabled?: boolean;
  onOpenRules: () => void;
  onToggleAuto: () => void;
  onToggleTurbo: () => void;
  onOpenBet: () => void;
  onToggleMute: () => void;
}> = ({
  credit,
  bet,
  studioLabel,
  autoPlay,
  turbo,
  muted,
  disabled = false,
  onOpenRules,
  onToggleAuto,
  onToggleTurbo,
  onOpenBet,
  onToggleMute,
}) => (
  <div className="shrink-0 bg-gradient-to-t from-[#05070e] via-[#090d19]/95 to-[#0b1020]/85 backdrop-blur-md border-t border-amber-300/20 pt-2 pb-1.5 px-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
    <div className="flex items-center justify-between gap-1.5 mb-1.5">
      <button
        type="button"
        onClick={onOpenRules}
        aria-label="Game Rules"
        className="w-9 h-9 rounded-full bg-white/[0.08] border border-white/20 text-white flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all duration-150 shadow-inner"
      >
        <Info className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleAuto}
          aria-label="Toggle Autoplay"
          className={`h-8 px-3.5 rounded-full border flex items-center justify-center gap-1 text-[11px] font-black transition-all duration-150 active:scale-90 ${
            autoPlay
              ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-emerald-200 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.55)]'
              : 'bg-white/[0.08] border-white/20 text-white hover:bg-white/15'
          }`}
        >
          <Repeat className={`w-3.5 h-3.5 ${autoPlay ? 'animate-spin' : ''}`} />
          <span>{autoPlay ? 'AUTO ON' : 'AUTO'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTurbo}
          aria-label="Toggle Turbo Spin"
          className={`h-8 px-3 rounded-full border flex items-center justify-center gap-1 text-[11px] font-black transition-all duration-150 active:scale-90 ${
            turbo
              ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-yellow-100 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
              : 'bg-white/[0.08] border-white/20 text-white hover:bg-white/15'
          }`}
        >
          <FastForward className="w-3.5 h-3.5" />
          <span className="hidden xs:inline">TURBO</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onOpenBet}
          aria-label="Select Bet"
          className="h-8 px-3.5 rounded-full bg-white/[0.08] border border-amber-300/35 text-amber-200 flex items-center justify-center gap-1 text-[11px] font-black hover:bg-amber-400/15 active:scale-90 disabled:opacity-45 transition-all duration-150"
        >
          <Coins className="w-3.5 h-3.5" />
          <span className="font-mono-num">₹{bet}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        className="w-9 h-9 rounded-full bg-white/[0.08] border border-white/20 text-white flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all duration-150 shadow-inner"
      >
        {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
      </button>
    </div>

    <div className="flex items-center justify-center gap-2 text-xs font-black tracking-wide leading-none">
      <div className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] border border-white/10 px-2.5 py-1">
        <span className="text-[10px] text-sky-300/90 uppercase">Credit</span>
        <span className="text-amber-300 font-mono-num">{formatInr(credit)}</span>
      </div>
      <div className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] border border-white/10 px-2.5 py-1">
        <span className="text-[10px] text-sky-300/90 uppercase">Bet</span>
        <span className="text-white font-mono-num">{formatInr(bet)}</span>
      </div>
    </div>

    <div className="mt-1 text-center text-[9px] font-bold tracking-[0.18em] text-white/45 uppercase">
      {studioLabel}
    </div>
  </div>
);

export const PragmaticSpinCluster: React.FC<{
  spinning: boolean;
  bet: number;
  onSpin: () => void;
  onChangeBet: (next: number) => void;
  ringColorClass?: string;
  centerBadge?: React.ReactNode;
  disabledBetChange?: boolean;
}> = ({
  spinning,
  bet,
  onSpin,
  onChangeBet,
  ringColorClass = 'from-slate-800 via-slate-900 to-black border-amber-300/90',
  centerBadge,
  disabledBetChange = false,
}) => {
  const stepBet = (dir: -1 | 1) => {
    if (spinning || disabledBetChange) return;
    const idx = PP_BET_STEPS.findIndex((b) => b >= bet);
    const cur = idx === -1 ? PP_BET_STEPS.length - 1 : idx;
    const next = Math.max(0, Math.min(PP_BET_STEPS.length - 1, cur + dir));
    casinoAudio.playButtonClick();
    onChangeBet(PP_BET_STEPS[next]);
  };

  return (
    <div className="flex items-center justify-center gap-3">
      <button
        type="button"
        disabled={spinning || disabledBetChange || bet <= PP_BET_STEPS[0]}
        onClick={() => stepBet(-1)}
        aria-label="Decrease Bet"
        className="w-10 h-10 rounded-full bg-gradient-to-b from-slate-800/95 to-black/95 border-2 border-white/25 text-white flex items-center justify-center hover:border-amber-300/70 active:scale-90 disabled:opacity-35 transition-all duration-150 shadow-[0_6px_14px_rgba(0,0,0,0.55),inset_0_1px_2px_rgba(255,255,255,0.2)]"
      >
        <Minus className="w-4 h-4 stroke-[3]" />
      </button>

      <div className="relative flex items-center justify-center">
        {/* Soft radiant outer ring while spinning */}
        {spinning && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-transparent border-t-amber-300 border-r-yellow-200/70 pp-spin-orbit shadow-[0_0_20px_rgba(251,191,36,0.55)]"
          />
        )}

        <button
          type="button"
          disabled={spinning}
          onClick={onSpin}
          aria-label="Spin Reels"
          className={`group relative w-[72px] h-[72px] rounded-full bg-gradient-to-b ${ringColorClass} border-[3px] shadow-[0_10px_26px_rgba(0,0,0,0.68),0_0_18px_rgba(251,191,36,0.22),inset_0_2px_6px_rgba(255,255,255,0.34)] flex items-center justify-center hover:brightness-110 active:scale-90 disabled:opacity-85 transition-all duration-150 overflow-hidden`}
        >
          {/* Top curved glass specular highlight */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 inset-x-2.5 h-5 rounded-full bg-gradient-to-b from-white/30 to-transparent"
          />
          <svg
            viewBox="0 0 64 64"
            className={`w-12 h-12 text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] transition-transform duration-300 ${
              spinning ? 'pp-spin-orbit' : 'group-hover:rotate-12'
            }`}
            fill="none"
          >
            <path
              d="M49 27A18 18 0 0 0 18 19"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <polygon points="14,13 24,18 15,25" fill="currentColor" />
            <path
              d="M15 37A18 18 0 0 0 46 45"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <polygon points="50,51 40,46 49,39" fill="currentColor" />
          </svg>
          {centerBadge && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {centerBadge}
            </div>
          )}
        </button>
      </div>

      <button
        type="button"
        disabled={spinning || disabledBetChange || bet >= PP_BET_STEPS[PP_BET_STEPS.length - 1]}
        onClick={() => stepBet(1)}
        aria-label="Increase Bet"
        className="w-10 h-10 rounded-full bg-gradient-to-b from-slate-800/95 to-black/95 border-2 border-white/25 text-white flex items-center justify-center hover:border-amber-300/70 active:scale-90 disabled:opacity-35 transition-all duration-150 shadow-[0_6px_14px_rgba(0,0,0,0.55),inset_0_1px_2px_rgba(255,255,255,0.2)]"
      >
        <Plus className="w-4 h-4 stroke-[3]" />
      </button>
    </div>
  );
};

// Reusable glossy royal letters (A, K, Q, J, 10) matching Pragmatic Play vector aesthetic
export const GlossyCardLetter: React.FC<{
  letter: 'A' | 'K' | 'Q' | 'J' | '10';
  palette: 'piggy' | 'lobster' | 'wolf' | 'honey' | 'arabian';
  crown?: boolean;
}> = ({ letter, palette, crown = false }) => {
  const colorMap: Record<typeof palette, Record<'A' | 'K' | 'Q' | 'J' | '10', { fill: string; stroke: string; glow: string }>> = {
    piggy: {
      A: { fill: 'from-yellow-300 via-amber-400 to-orange-500', stroke: '#451a03', glow: '#facc15' },
      K: { fill: 'from-red-400 via-red-600 to-rose-800', stroke: '#450a0a', glow: '#f87171' },
      Q: { fill: 'from-lime-300 via-green-500 to-emerald-700', stroke: '#052e16', glow: '#a3e635' },
      J: { fill: 'from-sky-300 via-cyan-400 to-blue-600', stroke: '#082f49', glow: '#38bdf8' },
      '10': { fill: 'from-pink-300 via-fuchsia-500 to-purple-700', stroke: '#4a044e', glow: '#f472b6' },
    },
    lobster: {
      A: { fill: 'from-lime-300 via-green-500 to-emerald-700', stroke: '#052e16', glow: '#4ade80' },
      K: { fill: 'from-sky-300 via-blue-400 to-indigo-600', stroke: '#172554', glow: '#60a5fa' },
      Q: { fill: 'from-pink-300 via-fuchsia-500 to-purple-700', stroke: '#4a044e', glow: '#e879f9' },
      J: { fill: 'from-yellow-200 via-amber-400 to-orange-500', stroke: '#451a03', glow: '#fbbf24' },
      '10': { fill: 'from-orange-300 via-orange-500 to-red-600', stroke: '#431407', glow: '#fb923c' },
    },
    wolf: {
      A: { fill: 'from-pink-300 via-fuchsia-500 to-rose-700', stroke: '#500724', glow: '#f472b6' },
      K: { fill: 'from-red-400 via-red-600 to-red-800', stroke: '#450a0a', glow: '#f87171' },
      Q: { fill: 'from-yellow-200 via-amber-400 to-orange-600', stroke: '#451a03', glow: '#facc15' },
      J: { fill: 'from-sky-300 via-blue-500 to-indigo-700', stroke: '#1e1b4b', glow: '#38bdf8' },
      '10': { fill: 'from-emerald-300 via-emerald-500 to-teal-700', stroke: '#042f2e', glow: '#34d399' },
    },
    honey: {
      A: { fill: 'from-amber-200 via-yellow-400 to-amber-600', stroke: '#78350f', glow: '#fde047' },
      K: { fill: 'from-yellow-200 via-amber-400 to-orange-500', stroke: '#78350f', glow: '#fbbf24' },
      Q: { fill: 'from-amber-200 via-yellow-400 to-amber-600', stroke: '#78350f', glow: '#fde047' },
      J: { fill: 'from-yellow-200 via-amber-400 to-orange-500', stroke: '#78350f', glow: '#fbbf24' },
      '10': { fill: 'from-amber-200 via-yellow-400 to-amber-600', stroke: '#78350f', glow: '#fde047' },
    },
    arabian: {
      A: { fill: 'from-rose-400 via-red-600 to-red-800', stroke: '#3f0a0a', glow: '#fb7185' },
      K: { fill: 'from-emerald-400 via-green-600 to-emerald-800', stroke: '#052e16', glow: '#34d399' },
      Q: { fill: 'from-purple-400 via-violet-600 to-purple-900', stroke: '#2e1065', glow: '#c084fc' },
      J: { fill: 'from-sky-400 via-blue-500 to-blue-800', stroke: '#172554', glow: '#38bdf8' },
      '10': { fill: 'from-amber-300 via-amber-500 to-orange-700', stroke: '#451a03', glow: '#fbbf24' },
    },
  };

  const c = colorMap[palette][letter];

  return (
    <div className="relative flex items-center justify-center select-none">
      {crown && (
        <span className="absolute -top-2.5 right-0 text-[11px] leading-none drop-shadow">
          👑
        </span>
      )}
      <span
        className={`bg-gradient-to-b ${c.fill} bg-clip-text text-transparent font-black ${
          letter === '10' ? 'text-[26px]' : 'text-[32px]'
        } leading-none tracking-tight`}
        style={{
          WebkitTextStroke: `1.5px ${c.stroke}`,
          filter: `drop-shadow(0 2px 3px rgba(0,0,0,0.65)) drop-shadow(0 0 6px ${c.glow}55)`,
        }}
      >
        {letter}
      </span>
    </div>
  );
};

// Re-export Menu icon for convenience
export { Menu };
