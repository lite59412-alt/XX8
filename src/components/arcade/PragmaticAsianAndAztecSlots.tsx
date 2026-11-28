import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome, type SpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import type { PragmaticGameProps } from './PragmaticClassicCabinets';
import {
  PragmaticBetSheet,
  PragmaticBottomFooter,
  PragmaticRulesModal,
  PragmaticSpinCluster,
  PragmaticWinBanner,
  formatInr,
  getPpCellMotion,
} from './PragmaticSharedUi';

const getPlayable = (w: WalletSummary) =>
  Math.round((w.availableBalance + w.bonusBalance) * 100) / 100;

async function safeWager(gameId: string, gameName: string, amount: number): Promise<WalletSummary | null> {
  try {
    return await arcadeWager(gameId, gameName, amount);
  } catch {
    return null;
  }
}

async function safePayout(
  gameId: string,
  gameName: string,
  betAmount: number,
  winAmount: number,
  detail: string
): Promise<WalletSummary | null> {
  try {
    return await arcadePayout(gameId, gameName, betAmount, winAmount, detail, {
      returnStakeOnWin: true,
    });
  } catch {
    return null;
  }
}

const playWinSfx = (big: boolean) => {
  if (big) casinoAudio.playWinFanfare();
  else casinoAudio.playCashout();
};

// ============================================================================
// 1. LUCKY PHOENIX (Fat Panda / Pragmatic Play — Screenshots 111514 & 111519)
// ============================================================================
type PhoenixSym = 'WILD' | 'INGOT' | 'RING' | 'FAN' | 'A' | 'K' | 'Q';

const PHOENIX_LINES: [number, number][][] = [
  [[1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [0, 2]],
  [[2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[2, 0], [1, 1], [0, 2]],
];

// Exact paytable ratios from screenshot 111519 (bet 0.25 -> multiply by 4)
const PHOENIX_MULT: Record<PhoenixSym, number> = {
  WILD: 50,
  INGOT: 10,
  RING: 3,
  FAN: 2,
  A: 1.2,
  K: 0.8,
  Q: 0.6,
};

const PHOENIX_POOL: PhoenixSym[] = [
  'Q', 'Q', 'Q', 'Q', 'Q', 'Q',
  'K', 'K', 'K', 'K', 'K',
  'A', 'A', 'A', 'A',
  'FAN', 'FAN', 'FAN',
  'RING', 'RING', 'RING',
  'INGOT', 'INGOT',
  'WILD',
];

const PhoenixSymbolArt: React.FC<{ sym: PhoenixSym; compact?: boolean }> = ({ sym, compact = false }) => {
  const s = compact ? 'scale-[0.82]' : '';
  if (sym === 'WILD') {
    return (
      <div className={`relative flex flex-col items-center justify-center ${s}`}>
        <div className="w-14 h-14 rounded-xl bg-gradient-to-b from-amber-500/35 via-orange-600/30 to-red-900/50 border-2 border-amber-300 shadow-[0_0_16px_rgba(251,146,60,0.6)] flex items-center justify-center relative overflow-hidden">
          <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]">
            <defs>
              <linearGradient id="phxFlame" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="45%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#b91c1c" />
              </linearGradient>
            </defs>
            {/* Fiery crest feathers */}
            <path d="M12 36 C8 20, 18 10, 26 16 C28 6, 36 6, 38 16 C46 10, 56 20, 52 36 C46 28, 38 26, 32 30 C26 26, 18 28, 12 36 Z" fill="url(#phxFlame)" stroke="#fef08a" strokeWidth="1.5" />
            {/* Phoenix head */}
            <ellipse cx="32" cy="30" rx="11" ry="12" fill="#4c1d95" stroke="#fbbf24" strokeWidth="1.5" />
            <circle cx="27" cy="28" r="2.2" fill="#fde047" />
            <circle cx="37" cy="28" r="2.2" fill="#fde047" />
            {/* Golden beak */}
            <polygon points="32,29 27,36 32,42 37,36" fill="#facc15" stroke="#92400e" strokeWidth="1.2" />
          </svg>
          <span
            className="absolute bottom-0 inset-x-0 text-center text-[12px] font-black tracking-wider bg-gradient-to-b from-yellow-200 via-amber-400 to-red-600 bg-clip-text text-transparent"
            style={{ WebkitTextStroke: '0.8px #450a0a' }}
          >
            WILD
          </span>
        </div>
      </div>
    );
  }
  if (sym === 'INGOT') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_5px_rgba(0,0,0,0.55)] ${s}`}>
        <defs>
          <linearGradient id="phxGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="45%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        {/* Coin base */}
        <ellipse cx="22" cy="52" rx="10" ry="4" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
        <ellipse cx="42" cy="52" rx="10" ry="4" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
        <ellipse cx="32" cy="54" rx="11" ry="4.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" />
        {/* Sycee Ingot */}
        <path d="M8 22 C12 36, 18 46, 32 46 C46 46, 52 36, 56 22 C46 28, 38 28, 32 28 C26 28, 18 28, 8 22 Z" fill="url(#phxGold)" stroke="#92400e" strokeWidth="2" />
        <ellipse cx="32" cy="24" rx="13" ry="9" fill="url(#phxGold)" stroke="#b45309" strokeWidth="1.5" />
        <ellipse cx="32" cy="21" rx="7" ry="4" fill="#fef9c3" opacity="0.7" />
        {/* Ruby gem */}
        <polygon points="32,33 28,37 32,41 36,37" fill="#ef4444" stroke="#fef08a" strokeWidth="1" />
      </svg>
    );
  }
  if (sym === 'RING') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_5px_rgba(0,0,0,0.55)] ${s}`}>
        <defs>
          <linearGradient id="jadeRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#86efac" />
            <stop offset="50%" stopColor="#16a34a" />
            <stop offset="100%" stopColor="#052e16" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="34" r="20" fill="none" stroke="url(#jadeRing)" strokeWidth="10" />
        <circle cx="32" cy="34" r="20" fill="none" stroke="#facc15" strokeWidth="2" strokeDasharray="16 8" />
        {/* Jade phoenix bird head */}
        <path d="M16 28 C20 14, 38 10, 46 20 C40 24, 34 26, 26 28 Z" fill="#22c55e" stroke="#fef08a" strokeWidth="1.6" />
        <polygon points="16,28 11,33 19,33" fill="#facc15" />
        <circle cx="24" cy="23" r="2" fill="#ef4444" />
      </svg>
    );
  }
  if (sym === 'FAN') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_5px_rgba(0,0,0,0.55)] ${s}`}>
        <path d="M32 48 L10 24 C18 10, 46 10, 54 24 Z" fill="#fef3c7" stroke="#dc2626" strokeWidth="2.5" />
        <path d="M32 48 L17 17 M32 48 L26 14 M32 48 L38 14 M32 48 L47 17" stroke="#ea580c" strokeWidth="1.6" />
        <path d="M15 24 C23 16, 41 16, 49 24" fill="none" stroke="#dc2626" strokeWidth="3" />
        <circle cx="32" cy="48" r="4" fill="#facc15" stroke="#92400e" strokeWidth="1.5" />
        {/* Green jade tassels */}
        <path d="M34 50 C40 52, 44 56, 46 60" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M30 50 C34 55, 36 58, 37 61" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  // Glossy Chinese calligraphy letters A (red), K (green), Q (blue)
  const styles: Record<'A' | 'K' | 'Q', { fill: string; stroke: string }> = {
    A: { fill: 'from-red-400 via-red-600 to-rose-800', stroke: '#fde047' },
    K: { fill: 'from-lime-300 via-green-500 to-emerald-800', stroke: '#fde047' },
    Q: { fill: 'from-sky-300 via-blue-500 to-indigo-700', stroke: '#fde047' },
  };
  const st = styles[sym];
  return (
    <div className={`flex items-center justify-center select-none ${s}`}>
      <span
        className={`bg-gradient-to-b ${st.fill} bg-clip-text text-transparent font-black text-[42px] leading-none italic`}
        style={{
          WebkitTextStroke: `2px ${st.stroke}`,
          filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.65))',
        }}
      >
        {sym}
      </span>
    </div>
  );
};

function rollPhoenixGrid(outcome: SpinCasinoOutcome): PhoenixSym[][] {
  if (!outcome.isWin) {
    return [
      ['FAN', 'K', 'Q'],
      ['A', 'INGOT', 'RING'],
      ['RING', 'Q', 'A'],
    ];
  }
  const grid: PhoenixSym[][] = Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => PHOENIX_POOL[Math.floor(Math.random() * PHOENIX_POOL.length)])
  );
  const line = PHOENIX_LINES[Math.floor(Math.random() * PHOENIX_LINES.length)];
  const pool: PhoenixSym[] =
    outcome.tier === 'five_x_plus' ? ['RING', 'INGOT'] : ['Q', 'K', 'A', 'FAN'];
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  for (const [r, c] of line) {
    grid[r][c] = outcome.tier === 'five_x_plus' && Math.random() < 0.25 ? 'WILD' : chosen;
  }
  return grid;
}

function evalPhoenixGrid(grid: PhoenixSym[][], bet: number, mult: number) {
  let total = 0;
  const winCells = new Set<string>();
  for (const line of PHOENIX_LINES) {
    const syms = line.map(([r, c]) => grid[r][c]);
    const nonWild = syms.find((s) => s !== 'WILD');
    const target: PhoenixSym = nonWild ?? 'WILD';
    if (syms.every((s) => s === target || s === 'WILD')) {
      total += bet * PHOENIX_MULT[target] * mult;
      line.forEach(([r, c]) => winCells.add(`${r}-${c}`));
    }
  }
  const hasWild = grid.some((row) => row.includes('WILD'));
  return { totalWin: Math.round(total * 100) / 100, winCells, hasWild };
}

export const PragmaticLuckyPhoenixGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [grid, setGrid] = useState<PhoenixSym[][]>([
    ['FAN', 'K', 'K'],
    ['A', 'INGOT', 'Q'],
    ['RING', 'K', 'RING'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [potPulse, setPotPulse] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const autoTimerRef = useRef<number | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const handleSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, bet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setStatusText('GOOD LUCK!');

    const duration = turbo ? 260 : 620;
    spinTimerRef.current = window.setTimeout(async () => {
      const outcome = rollSpinCasinoOutcome(winRatio);
      const nextGrid = rollPhoenixGrid(outcome);
      const { totalWin: rawWin, winCells: cells } = evalPhoenixGrid(nextGrid, bet, 1);
      const payout = calibrateSpinWin(rawWin, bet, outcome);
      const mult = bet > 0 ? Math.round((payout / bet) * 100) / 100 : 0;

      setGrid(nextGrid);
      setSpinNonce((n) => n + 1);
      setWinCells(payout > 0 ? cells : new Set());
      setSpinning(false);

      if (payout > 0) {
        if (outcome.tier === 'five_x_plus') {
          setPotPulse(true);
          window.setTimeout(() => setPotPulse(false), 1100);
        }
        if (!muted) playWinSfx(mult >= 5);
        setLastWin(payout);
        const pw = await safePayout(gameId, gameName, bet, payout, `${gameName} ${mult}x win`);
        if (pw) onWalletUpdated(pw);
        setStatusText(`WIN ${formatInr(payout)} (${mult}×)`);
      } else {
        setStatusText('PLACE YOUR BETS!');
      }
    }, duration);
  }, [spinning, bet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    autoTimerRef.current = window.setTimeout(() => {
      handleSpin();
    }, turbo ? 360 : 880);
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, [autoPlay, spinning, handleSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <PhoenixSymbolArt sym="INGOT" compact />, lines: [`3 - ${formatInr(bet * 10)}`] },
      { symbol: <PhoenixSymbolArt sym="RING" compact />, lines: [`3 - ${formatInr(bet * 3)}`] },
      { symbol: <PhoenixSymbolArt sym="FAN" compact />, lines: [`3 - ${formatInr(bet * 2)}`] },
      { symbol: <PhoenixSymbolArt sym="A" compact />, lines: [`3 - ${formatInr(bet * 1.2)}`] },
      { symbol: <PhoenixSymbolArt sym="K" compact />, lines: [`3 - ${formatInr(bet * 0.8)}`] },
      { symbol: <PhoenixSymbolArt sym="Q" compact />, lines: [`3 - ${formatInr(bet * 0.6)}`] },
    ],
    [bet]
  );

  return (
    <ArcadeShell
      gameId={gameId}
      title={gameName}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#3b7ea1] via-[#67a5c5] to-[#1e405e] select-none">
        {/* Misty blue mountain aura & gold embers */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(254,240,138,0.3),transparent_52%),linear-gradient(180deg,transparent_60%,rgba(15,35,58,0.85)_100%)]" />

        {/* TOP WINGED RED & GOLD TREASURE POT + WIN UP TO 2000 BANNER */}
        <div className="relative z-10 flex flex-col items-center pt-1.5 px-3">
          <div className={`relative flex items-center justify-center transition-transform duration-300 ${potPulse ? 'scale-110' : ''}`}>
            {/* Left & Right Golden Wings */}
            <svg viewBox="0 0 220 76" className="w-[210px] h-[72px] drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]">
              <defs>
                <linearGradient id="potRed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" />
                  <stop offset="55%" stopColor="#b91c1c" />
                  <stop offset="100%" stopColor="#7f1d1d" />
                </linearGradient>
                <linearGradient id="wingGold" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="50%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>
              {/* Left wing feathers */}
              <path d="M74 44 L14 26 C26 36, 40 42, 72 48 Z" fill="url(#wingGold)" stroke="#b45309" strokeWidth="1" />
              <path d="M76 50 L24 38 C36 46, 48 52, 76 54 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1" />
              <path d="M78 55 L38 50 C48 56, 60 58, 78 59 Z" fill="url(#wingGold)" stroke="#b45309" strokeWidth="1" />
              {/* Right wing feathers */}
              <path d="M146 44 L206 26 C194 36, 180 42, 148 48 Z" fill="url(#wingGold)" stroke="#b45309" strokeWidth="1" />
              <path d="M144 50 L196 38 C184 46, 172 52, 144 54 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1" />
              <path d="M142 55 L182 50 C172 56, 160 58, 142 59 Z" fill="url(#wingGold)" stroke="#b45309" strokeWidth="1" />
              {/* Red treasure pot */}
              <ellipse cx="110" cy="44" rx="36" ry="24" fill="url(#potRed)" stroke="#facc15" strokeWidth="2.5" />
              <ellipse cx="110" cy="24" rx="28" ry="11" fill="#78350f" stroke="#fde047" strokeWidth="3" />
              {/* Gold coins mound */}
              <circle cx="102" cy="24" r="5" fill="#facc15" stroke="#92400e" />
              <circle cx="112" cy="22" r="5.5" fill="#fde047" stroke="#92400e" />
              <circle cx="120" cy="25" r="5" fill="#f59e0b" stroke="#92400e" />
              {/* Pot gold handles */}
              <path d="M76 26 C68 26, 68 38, 76 38" fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
              <path d="M144 26 C152 26, 152 38, 144 38" fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>

          {/* Jade-green ornate header plaque */}
          <div className="-mt-2.5 w-full max-w-[330px] rounded-xl bg-gradient-to-b from-[#064e3b] to-[#022c22] border-[3px] border-[#34d399] shadow-[0_4px_14px_rgba(0,0,0,0.45)] px-3 py-1 flex items-center justify-between">
            <div className="w-full text-center text-sm font-black tracking-wider bg-gradient-to-b from-amber-100 via-yellow-300 to-amber-500 bg-clip-text text-transparent">
              LUCKY PHOENIX TREASURE
            </div>
          </div>
        </div>

        {/* CENTER 3×3 CELADON SILK REEL CABINET WITH RED/GOLD LACQUER PILLARS */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 py-1.5 min-h-0">
          <div className="w-full max-w-[350px] rounded-2xl p-[5px] bg-gradient-to-b from-amber-200 via-red-700 to-amber-500 shadow-[0_14px_34px_rgba(0,0,0,0.62)]">
            <div className="relative rounded-xl overflow-hidden bg-gradient-to-b from-[#9bbcd2] via-[#bcd7e8] to-[#87aec7] border-2 border-amber-300/85">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/30 to-transparent z-10" />
              <div className="relative grid grid-cols-3 divide-x-2 divide-[#5e859e]/65">
                {[0, 1, 2].map((col) => (
                  <div key={col} className="flex flex-col divide-y divide-white/30 overflow-hidden">
                    {[0, 1, 2].map((row) => {
                      const sym = grid[row][col];
                      const isWin = winCells.has(`${row}-${col}`);
                      const motion = getPpCellMotion(spinning, isWin, col, row, spinNonce);
                      return (
                        <div
                          key={spinning ? `spin-${row}` : `settle-${row}-${spinNonce}`}
                          style={motion.style}
                          className={`h-[76px] sm:h-[82px] flex items-center justify-center ${motion.className} ${
                            isWin ? 'bg-amber-300/50 ring-2 ring-inset ring-amber-300 shadow-[inset_0_0_16px_rgba(250,204,21,0.5)]' : ''
                          }`}
                        >
                          <PhoenixSymbolArt sym={sym} />
                        </div>
                      );
                    })}
                  </div>
                ))}
                <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
              </div>
              {/* Dark jade status bar */}
              <div className="bg-gradient-to-b from-[#064e3b] to-[#022c22] border-t-2 border-amber-400/80 py-1.5 px-3 text-center">
                <span className={`text-xs font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
                  {statusText}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SPIN CLUSTER */}
        <div className="relative z-10 py-1.5">
          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={handleSpin}
            onChangeBet={setBet}
          />
        </div>

        {/* BOTTOM FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={bet}
            studioLabel="FAT PANDA • LUCKY PHOENIX"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="All symbols pay from left to right on adjacent reels starting from the leftmost reel (5 paylines)."
          columns={3}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <PhoenixSymbolArt sym="WILD" compact />,
              text: 'Phoenix WILD substitutes for all symbols on all 5 paylines to complete instant treasure line wins!',
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 2. LUCKY TIGER 1000 (Fat Panda / Pragmatic Play — Screenshots 111535 & 111539)
// ============================================================================
type TigerSym = 'WILD' | 'CAT' | 'FROG' | 'INGOT' | 'DRUM' | 'SCROLL' | 'GOURD';

// Exact paytable ratios from screenshot 111539 (bet 0.25 -> multiply by 4)
const TIGER_MULT: Record<TigerSym, number> = {
  WILD: 50,
  CAT: 20,
  FROG: 5,
  INGOT: 2,
  DRUM: 1.6,
  SCROLL: 1,
  GOURD: 0.6,
};

const TIGER_POOL: TigerSym[] = [
  'GOURD', 'GOURD', 'GOURD', 'GOURD', 'GOURD',
  'SCROLL', 'SCROLL', 'SCROLL', 'SCROLL',
  'DRUM', 'DRUM', 'DRUM', 'DRUM',
  'INGOT', 'INGOT', 'INGOT',
  'FROG', 'FROG',
  'CAT', 'CAT',
  'WILD',
];

const TIGER_FULLSCREEN_MULTS = [5, 10, 15, 25, 1000];

const TigerSymbolArt: React.FC<{ sym: TigerSym; compact?: boolean }> = ({ sym, compact = false }) => {
  const s = compact ? 'scale-[0.82]' : '';
  if (sym === 'WILD') {
    return (
      <div className={`relative w-14 h-14 rounded-xl bg-gradient-to-b from-red-600 via-red-700 to-amber-900 border-2 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.55)] flex items-center justify-center overflow-hidden ${s}`}>
        <svg viewBox="0 0 64 64" className="w-12 h-12">
          {/* Smiling Tiger face */}
          <circle cx="18" cy="18" r="7" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
          <circle cx="46" cy="18" r="7" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
          <ellipse cx="32" cy="30" rx="18" ry="15" fill="#fb923c" stroke="#9a3412" strokeWidth="1.8" />
          <ellipse cx="32" cy="35" rx="12" ry="9" fill="#fff7ed" />
          <path d="M27 17 L32 22 L37 17" fill="none" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="25" cy="27" r="2.3" fill="#1c1917" />
          <circle cx="39" cy="27" r="2.3" fill="#1c1917" />
          <polygon points="32,30 28,34 36,34" fill="#ef4444" />
          <path d="M26 37 Q32 42 38 37" fill="none" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span
          className="absolute bottom-0 inset-x-0 text-center text-[12px] font-black bg-gradient-to-b from-yellow-200 via-amber-400 to-red-600 bg-clip-text text-transparent"
          style={{ WebkitTextStroke: '0.7px #450a0a' }}
        >
          WILD
        </span>
      </div>
    );
  }
  if (sym === 'CAT') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] ${s}`}>
        {/* Maneki-Neko Lucky Cat */}
        <polygon points="18,12 25,22 15,24" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
        <polygon points="46,12 39,22 49,24" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
        <ellipse cx="32" cy="42" rx="16" ry="16" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.8" />
        <ellipse cx="32" cy="24" rx="14" ry="12" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.8" />
        {/* Raised beckoning paw */}
        <ellipse cx="16" cy="28" rx="5" ry="9" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4" transform="rotate(-18 16 28)" />
        {/* Red collar + gold bell */}
        <path d="M20 35 Q32 40 44 35" stroke="#dc2626" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="32" cy="40" r="4.5" fill="#facc15" stroke="#92400e" strokeWidth="1.4" />
        <path d="M24 23 Q27 20 29 23 M35 23 Q37 20 40 23" stroke="#1c1917" strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="32" cy="27" r="1.8" fill="#fb7185" />
      </svg>
    );
  }
  if (sym === 'FROG') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] ${s}`}>
        <ellipse cx="32" cy="52" rx="22" ry="6" fill="#f59e0b" stroke="#92400e" strokeWidth="1.4" />
        <ellipse cx="32" cy="36" rx="17" ry="14" fill="#facc15" stroke="#92400e" strokeWidth="1.8" />
        <ellipse cx="32" cy="41" rx="10" ry="8" fill="#fef9c3" />
        <circle cx="24" cy="24" r="5" fill="#fde047" stroke="#92400e" strokeWidth="1.5" />
        <circle cx="40" cy="24" r="5" fill="#fde047" stroke="#92400e" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="2.2" fill="#dc2626" />
        <circle cx="40" cy="24" r="2.2" fill="#dc2626" />
        {/* Gold coin in mouth */}
        <ellipse cx="26" cy="31" rx="7" ry="2.5" fill="#ef4444" stroke="#fef08a" strokeWidth="1" />
      </svg>
    );
  }
  if (sym === 'INGOT') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] ${s}`}>
        {/* Purple silk cushion */}
        <path d="M8 44 Q32 34 56 44 Q32 58 8 44 Z" fill="#9333ea" stroke="#facc15" strokeWidth="2" />
        {/* Golden ingot with red ribbon */}
        <path d="M14 24 C18 36, 22 42, 32 42 C42 42, 46 36, 50 24 C42 28, 22 28, 14 24 Z" fill="#facc15" stroke="#92400e" strokeWidth="1.8" />
        <ellipse cx="32" cy="25" rx="11" ry="7" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
        <path d="M24 22 L30 42 L36 42 L30 22 Z" fill="#dc2626" stroke="#fde047" strokeWidth="1" />
      </svg>
    );
  }
  if (sym === 'DRUM') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] ${s}`}>
        <rect x="20" y="46" width="24" height="8" rx="2" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="32" cy="30" r="19" fill="#dc2626" stroke="#facc15" strokeWidth="3" />
        <circle cx="32" cy="30" r="14" fill="#fef3c7" stroke="#10b981" strokeWidth="2" />
        <circle cx="32" cy="30" r="5" fill="#10b981" opacity="0.65" />
        {/* Two drumsticks */}
        <line x1="16" y1="42" x2="29" y2="30" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        <circle cx="29" cy="30" r="3.5" fill="#ef4444" />
        <line x1="48" y1="42" x2="35" y2="30" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        <circle cx="35" cy="30" r="3.5" fill="#ef4444" />
      </svg>
    );
  }
  if (sym === 'SCROLL') {
    return (
      <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] ${s}`}>
        <rect x="16" y="14" width="32" height="36" rx="4" fill="#fef3c7" stroke="#d97706" strokeWidth="2" transform="rotate(-12 32 32)" />
        <rect x="12" y="12" width="40" height="6" rx="3" fill="#dc2626" stroke="#facc15" strokeWidth="1.4" transform="rotate(-12 32 15)" />
        <rect x="12" y="46" width="40" height="6" rx="3" fill="#dc2626" stroke="#facc15" strokeWidth="1.4" transform="rotate(-12 32 49)" />
        <path d="M27 25 L37 25 M32 22 L32 40 M27 33 Q32 30 37 35" stroke="#047857" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  // GOURD (red & gold lucky gourd)
  return (
    <svg viewBox="0 0 64 64" className={`w-14 h-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] ${s}`}>
      <circle cx="24" cy="22" r="10" fill="#dc2626" stroke="#facc15" strokeWidth="2" />
      <circle cx="36" cy="38" r="16" fill="#dc2626" stroke="#facc15" strokeWidth="2.2" />
      <circle cx="36" cy="38" r="9" fill="none" stroke="#fde047" strokeWidth="2" />
      <path d="M31 38 H41 M36 33 V43" stroke="#fde047" strokeWidth="2" />
      <path d="M22 12 L19 8" stroke="#92400e" strokeWidth="3" strokeLinecap="round" />
      <path d="M27 28 Q20 30 16 36" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
};

export const PragmaticLuckyTiger1000Game: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [grid, setGrid] = useState<TigerSym[][]>([
    ['FROG', 'FROG', 'GOURD'],
    ['INGOT', 'INGOT', 'SCROLL'],
    ['FROG', 'FROG', 'GOURD'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [lastWin, setLastWin] = useState(0);
  const [orbMult, setOrbMult] = useState<number>(10);
  const [fullScreenBonus, setFullScreenBonus] = useState(false);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const autoTimerRef = useRef<number | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const handleSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, bet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setFullScreenBonus(false);
    setStatusText('GOOD LUCK!');

    const duration = turbo ? 260 : 620;
    spinTimerRef.current = window.setTimeout(async () => {
      const outcome = rollSpinCasinoOutcome(winRatio);
      const triggerFullScreen = outcome.tier === 'five_x_plus';
      let nextGrid: TigerSym[][];
      if (triggerFullScreen) {
        const fsSymPool: TigerSym[] = ['GOURD', 'SCROLL', 'DRUM', 'INGOT'];
        const chosen = fsSymPool[Math.floor(Math.random() * fsSymPool.length)];
        nextGrid = Array.from({ length: 3 }, () =>
          Array.from({ length: 3 }, () => (Math.random() < 0.2 ? 'WILD' : chosen))
        );
      } else if (outcome.isWin) {
        nextGrid = Array.from({ length: 3 }, () =>
          Array.from({ length: 3 }, () => TIGER_POOL[Math.floor(Math.random() * TIGER_POOL.length)])
        );
        const line = PHOENIX_LINES[Math.floor(Math.random() * PHOENIX_LINES.length)];
        const pool: TigerSym[] = ['GOURD', 'SCROLL', 'DRUM', 'INGOT'];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        for (const [r, c] of line) {
          nextGrid[r][c] = chosen;
        }
      } else {
        nextGrid = [
          ['FROG', 'GOURD', 'SCROLL'],
          ['INGOT', 'DRUM', 'CAT'],
          ['SCROLL', 'CAT', 'FROG'],
        ];
      }

      const appliedMult = triggerFullScreen ? 5 : 1;
      if (triggerFullScreen) {
        setOrbMult(5);
        setFullScreenBonus(true);
      } else {
        setOrbMult(TIGER_FULLSCREEN_MULTS[Math.floor(Math.random() * 4)]);
      }

      let baseWin = 0;
      const cells = new Set<string>();
      for (const line of PHOENIX_LINES) {
        const syms = line.map(([r, c]) => nextGrid[r][c]);
        const target = syms.find((s) => s !== 'WILD') ?? 'WILD';
        if (syms.every((s) => s === target || s === 'WILD')) {
          baseWin += bet * TIGER_MULT[target];
          line.forEach(([r, c]) => cells.add(`${r}-${c}`));
        }
      }
      const rawTotalWin = Math.round(baseWin * appliedMult * 100) / 100;
      const totalWin = calibrateSpinWin(rawTotalWin, bet, outcome);
      const displayMult = bet > 0 ? Math.round((totalWin / bet) * 100) / 100 : 0;

      setGrid(nextGrid);
      setSpinNonce((n) => n + 1);
      setWinCells(totalWin > 0 ? cells : new Set());
      setSpinning(false);

      if (totalWin > 0) {
        if (!muted) playWinSfx(displayMult >= 5);
        setLastWin(totalWin);
        setStatusText(
          triggerFullScreen
            ? `TIGER BONUS! WIN ${formatInr(totalWin)} (${displayMult}×)`
            : `WIN ${formatInr(totalWin)} (${displayMult}×)`
        );
        const pw = await safePayout(gameId, gameName, bet, totalWin, `${gameName} ${displayMult}x win`);
        if (pw) onWalletUpdated(pw);
      } else {
        setStatusText('PLACE YOUR BETS!');
      }
    }, duration);
  }, [spinning, bet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    autoTimerRef.current = window.setTimeout(() => {
      handleSpin();
    }, turbo ? 360 : 880);
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, [autoPlay, spinning, handleSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <TigerSymbolArt sym="CAT" compact />, lines: [`3 - ${formatInr(bet * 20)}`] },
      { symbol: <TigerSymbolArt sym="FROG" compact />, lines: [`3 - ${formatInr(bet * 5)}`] },
      { symbol: <TigerSymbolArt sym="INGOT" compact />, lines: [`3 - ${formatInr(bet * 2)}`] },
      { symbol: <TigerSymbolArt sym="DRUM" compact />, lines: [`3 - ${formatInr(bet * 1.6)}`] },
      { symbol: <TigerSymbolArt sym="SCROLL" compact />, lines: [`3 - ${formatInr(bet * 1)}`] },
      { symbol: <TigerSymbolArt sym="GOURD" compact />, lines: [`3 - ${formatInr(bet * 0.6)}`] },
    ],
    [bet]
  );

  return (
    <ArcadeShell
      gameId={gameId}
      title={gameName}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#6d4c91] via-[#7f1d1d] to-[#450a0a] select-none">
        {/* JADE PAGODA ROOF + CHEERFUL LUCKY TIGER HOLDING MULTIPLIER ORB */}
        <div className="relative z-10 flex flex-col items-center pt-1 px-2">
          {/* Curved Jade Pagoda Roof */}
          <div className="w-full max-w-[360px] h-7 rounded-t-[100%] bg-gradient-to-b from-emerald-400 via-teal-600 to-emerald-900 border-t-[3px] border-amber-300 shadow-lg flex items-center justify-center relative">
            <div className="absolute -top-1.5 w-16 h-3 rounded-t-full bg-gradient-to-b from-amber-300 to-amber-600 border border-yellow-200" />
          </div>

          {/* Lucky Tiger Mascot holding glowing Multiplier Orb */}
          <div className="-mt-3 relative flex items-center justify-center gap-2 bg-gradient-to-b from-red-700 via-red-800 to-red-950 border-x-4 border-t-2 border-amber-400 rounded-t-2xl px-6 py-1 shadow-xl">
            <svg viewBox="0 0 80 58" className="w-[74px] h-[52px] drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]">
              <circle cx="22" cy="14" r="7" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
              <circle cx="58" cy="14" r="7" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
              <ellipse cx="40" cy="26" rx="20" ry="16" fill="#fb923c" stroke="#9a3412" strokeWidth="2" />
              <ellipse cx="40" cy="31" rx="13" ry="9" fill="#fff7ed" />
              <circle cx="32" cy="23" r="2.4" fill="#1c1917" />
              <circle cx="48" cy="23" r="2.4" fill="#1c1917" />
              <polygon points="40,26 36,30 44,30" fill="#ef4444" />
              <path d="M33 33 Q40 38 47 33" fill="none" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
              {/* Red Chinese vest */}
              <path d="M22 42 L58 42 L62 56 L18 56 Z" fill="#dc2626" stroke="#facc15" strokeWidth="2" />
            </svg>
            <div
              className={`w-12 h-12 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-600 border-2 border-yellow-100 shadow-[0_0_20px_rgba(250,204,21,0.8)] flex items-center justify-center transition-transform ${
                fullScreenBonus ? 'scale-125 animate-bounce' : ''
              }`}
            >
              <span className="text-sm font-black text-red-700 drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]">
                ×{orbMult}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER 3×3 WARM PARCHMENT REEL CABINET WITH RED/GOLD TEMPLE COLUMNS */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 py-1 min-h-0">
          <div className="w-full max-w-[350px] rounded-2xl p-[5px] bg-gradient-to-b from-amber-200 via-amber-500 to-amber-800 shadow-[0_14px_36px_rgba(0,0,0,0.68)]">
            <div className="relative rounded-xl overflow-hidden bg-gradient-to-b from-[#efe0c8] via-[#e6cba9] to-[#d9b68c] border-2 border-red-800">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/30 to-transparent z-10" />
              <div className="relative grid grid-cols-3 divide-x-2 divide-amber-800/40">
                {[0, 1, 2].map((col) => (
                  <div key={col} className="flex flex-col divide-y divide-amber-900/15 overflow-hidden">
                    {[0, 1, 2].map((row) => {
                      const sym = grid[row][col];
                      const isWin = winCells.has(`${row}-${col}`);
                      const motion = getPpCellMotion(spinning, isWin, col, row, spinNonce);
                      return (
                        <div
                          key={spinning ? `spin-${row}` : `settle-${row}-${spinNonce}`}
                          style={motion.style}
                          className={`h-[76px] sm:h-[82px] flex items-center justify-center ${motion.className} ${
                            isWin ? 'bg-amber-300/65 ring-2 ring-inset ring-red-600 shadow-[inset_0_0_16px_rgba(220,38,38,0.3)]' : ''
                          }`}
                        >
                          <TigerSymbolArt sym={sym} />
                        </div>
                      );
                    })}
                  </div>
                ))}
                <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
              </div>
              <div className="bg-gradient-to-b from-[#7f1d1d] to-[#450a0a] border-t-2 border-amber-400 py-1.5 px-3 text-center">
                <span className={`text-xs font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
                  {statusText}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SPIN CLUSTER */}
        <div className="relative z-10 py-1.5">
          <PragmaticSpinCluster spinning={spinning} bet={bet} onSpin={handleSpin} onChangeBet={setBet} />
        </div>

        {/* BOTTOM FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={bet}
            studioLabel="FAT PANDA • LUCKY TIGER 1000"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="All symbols pay from left to right on adjacent reels starting from the leftmost reel (5 paylines)."
          columns={3}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <TigerSymbolArt sym="WILD" compact />,
              text: `WILD pays 3 - ${formatInr(bet * 50)} and substitutes for all symbols on all reels. Whenever a full screen of the same symbol hits, ALL wins are multiplied by a random ×5, ×10, ×15, ×25 or ×1000 multiplier!`,
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 3. AZTEC GEMS MEGAWAYS (Pragmatic Play — Exact Screenshots 113835 & 113842)
// ============================================================================
type AztecGemSym = 'WILD' | 'RED_TRI' | 'PURPLE_HEX' | 'GREEN_ROUND' | 'RED_SQ' | 'BLUE_PENT' | 'YELLOW_TRI' | 'CYAN_DIA';

// Exact paytable ratios from screenshot 113842 (bet 0.25 -> multiply by 4)
const AZTEC_GEM_MULT: Record<AztecGemSym, number> = {
  WILD: 3,
  RED_TRI: 2,
  PURPLE_HEX: 1.6,
  GREEN_ROUND: 1,
  RED_SQ: 0.8,
  BLUE_PENT: 0.6,
  YELLOW_TRI: 0.4,
  CYAN_DIA: 0.2,
};

const AZTEC_GEM_POOL: AztecGemSym[] = [
  'CYAN_DIA', 'CYAN_DIA', 'CYAN_DIA', 'CYAN_DIA',
  'YELLOW_TRI', 'YELLOW_TRI', 'YELLOW_TRI', 'YELLOW_TRI',
  'BLUE_PENT', 'BLUE_PENT', 'BLUE_PENT',
  'RED_SQ', 'RED_SQ', 'RED_SQ',
  'GREEN_ROUND', 'GREEN_ROUND',
  'PURPLE_HEX', 'PURPLE_HEX',
  'RED_TRI', 'RED_TRI',
  'WILD',
];

const AZTEC_MW_MULTS = [1, 2, 3, 5, 10, 15, 20, 25, 50, 100];

const AztecGemArt: React.FC<{ sym: AztecGemSym; compact?: boolean }> = ({ sym, compact = false }) => {
  const cls = compact ? 'w-11 h-9' : 'w-full h-full';
  if (sym === 'WILD') {
    return (
      <div className={`${cls} rounded-md bg-gradient-to-b from-purple-700 via-fuchsia-800 to-indigo-950 border border-amber-300 flex items-center justify-center p-0.5`}>
        <svg viewBox="0 0 64 56" className="w-full h-full max-h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
          {/* Golden Aztec Sun Totem Mask */}
          <path d="M10 14 L22 6 L32 2 L42 6 L54 14 L58 28 L52 44 L32 52 L12 44 L6 28 Z" fill="#facc15" stroke="#92400e" strokeWidth="2" />
          <path d="M18 14 L32 8 L46 14 L44 38 L32 45 L20 38 Z" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
          {/* Turquoise headdress & eyes */}
          <rect x="26" y="7" width="12" height="5" rx="2" fill="#06b6d4" stroke="#155e75" strokeWidth="1" />
          <circle cx="25" cy="24" r="3" fill="#06b6d4" stroke="#1c1917" strokeWidth="1.2" />
          <circle cx="39" cy="24" r="3" fill="#06b6d4" stroke="#1c1917" strokeWidth="1.2" />
          <path d="M25 35 H39" stroke="#92400e" strokeWidth="3" strokeLinecap="round" />
          <rect x="28" y="34" width="8" height="4" fill="#ef4444" />
        </svg>
      </div>
    );
  }

  const gemSvg: Record<Exclude<AztecGemSym, 'WILD'>, React.ReactNode> = {
    RED_TRI: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <polygon points="8,10 56,10 32,50" fill="#ef4444" stroke="#991b1b" strokeWidth="3" />
        <polygon points="16,15 48,15 32,42" fill="#fb7185" opacity="0.6" />
      </svg>
    ),
    PURPLE_HEX: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <polygon points="18,8 46,8 58,28 46,48 18,48 6,28" fill="#a855f7" stroke="#581c87" strokeWidth="3" />
        <polygon points="23,14 41,14 49,28 41,42 23,42 15,28" fill="#e879f9" opacity="0.65" />
      </svg>
    ),
    GREEN_ROUND: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <circle cx="32" cy="28" r="20" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
        <polygon points="32,14 44,21 44,35 32,42 20,35 20,21" fill="#86efac" opacity="0.65" />
      </svg>
    ),
    RED_SQ: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <rect x="13" y="8" width="38" height="40" rx="4" fill="#dc2626" stroke="#7f1d1d" strokeWidth="3" />
        <rect x="21" y="16" width="22" height="24" rx="2" fill="#f87171" opacity="0.65" />
      </svg>
    ),
    BLUE_PENT: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <polygon points="32,6 54,22 46,48 18,48 10,22" fill="#2563eb" stroke="#1e3a8a" strokeWidth="3" />
        <polygon points="32,14 45,25 40,41 24,41 19,25" fill="#60a5fa" opacity="0.65" />
      </svg>
    ),
    YELLOW_TRI: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <polygon points="32,6 56,48 8,48" fill="#eab308" stroke="#854d0e" strokeWidth="3" />
        <polygon points="32,16 46,42 18,42" fill="#fef08a" opacity="0.7" />
      </svg>
    ),
    CYAN_DIA: (
      <svg viewBox="0 0 64 56" className="w-full h-full max-h-12">
        <polygon points="32,5 54,28 32,51 10,28" fill="#06b6d4" stroke="#164e63" strokeWidth="3" />
        <polygon points="32,14 44,28 32,42 20,28" fill="#67e8f9" opacity="0.7" />
      </svg>
    ),
  };

  return (
    <div className={`${cls} rounded-md bg-gradient-to-b from-[#facc15] via-[#eab308] to-[#b45309] border border-[#fef08a] shadow-[inset_0_0_8px_rgba(120,53,15,0.65)] flex items-center justify-center p-1`}>
      {gemSvg[sym]}
    </div>
  );
};

export const PragmaticAztecGemsMegawaysGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  // 3 Megaways columns of variable heights (2..5 visible nicely on mobile, up to 8 theoretically)
  const [reels, setReels] = useState<AztecGemSym[][]>([
    ['RED_SQ', 'CYAN_DIA', 'GREEN_ROUND', 'GREEN_ROUND'],
    ['CYAN_DIA', 'RED_SQ', 'RED_SQ'],
    ['RED_TRI', 'BLUE_PENT', 'BLUE_PENT'],
  ]);
  const [multWheel, setMultWheel] = useState<[number, number, number]>([10, 5, 100]);
  const [spinning, setSpinning] = useState(false);
  const [winSyms, setWinSyms] = useState<Set<AztecGemSym>>(new Set());
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const autoTimerRef = useRef<number | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const waysCount = reels[0].length * reels[1].length * reels[2].length;

  const handleSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, bet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinSyms(new Set());
    setLastWin(0);
    setStatusText('SPINNING MEGAWAYS...');

    const duration = turbo ? 260 : 620;
    spinTimerRef.current = window.setTimeout(async () => {
      const outcome = rollSpinCasinoOutcome(winRatio);
      const heights = [0, 1, 2].map(() => 2 + Math.floor(Math.random() * 4));
      let nextReels: AztecGemSym[][];

      if (outcome.isWin) {
        nextReels = heights.map((h) =>
          Array.from({ length: h }, () => AZTEC_GEM_POOL[Math.floor(Math.random() * AZTEC_GEM_POOL.length)])
        );
        const symPool: AztecGemSym[] = ['CYAN_DIA', 'YELLOW_TRI', 'BLUE_PENT', 'RED_SQ', 'GREEN_ROUND'];
        const chosen = symPool[Math.floor(Math.random() * symPool.length)];
        for (let c = 0; c < 3; c++) {
          const r = Math.floor(Math.random() * nextReels[c].length);
          nextReels[c][r] = c === 1 && outcome.tier === 'five_x_plus' ? 'WILD' : chosen;
        }
      } else {
        // Ensure reel 1 and reel 2 share no symbols and contain no WILD
        nextReels = [
          ['CYAN_DIA', 'YELLOW_TRI', 'CYAN_DIA'],
          ['BLUE_PENT', 'RED_SQ', 'BLUE_PENT'],
          ['GREEN_ROUND', 'PURPLE_HEX', 'RED_TRI'],
        ];
      }

      const centerMult = outcome.tier === 'five_x_plus' ? 5 : outcome.tier === 'two_x' ? 2 : 1;
      const topM = AZTEC_MW_MULTS[Math.floor(Math.random() * 5)];
      const botM = AZTEC_MW_MULTS[Math.floor(Math.random() * 5)];

      // Evaluate left-to-right adjacent Ways to Win across all 3 reels
      const allRegulars: AztecGemSym[] = ['RED_TRI', 'PURPLE_HEX', 'GREEN_ROUND', 'RED_SQ', 'BLUE_PENT', 'YELLOW_TRI', 'CYAN_DIA', 'WILD'];
      let baseWin = 0;
      const winners = new Set<AztecGemSym>();
      for (const sym of allRegulars) {
        if (sym === 'WILD') {
          const c0 = nextReels[0].filter((x) => x === 'WILD').length;
          const c1 = nextReels[1].filter((x) => x === 'WILD').length;
          const c2 = nextReels[2].filter((x) => x === 'WILD').length;
          if (c0 > 0 && c1 > 0 && c2 > 0) {
            baseWin += bet * AZTEC_GEM_MULT.WILD * c0 * c1 * c2;
            winners.add('WILD');
          }
        } else {
          const c0 = nextReels[0].filter((x) => x === sym || x === 'WILD').length;
          const c1 = nextReels[1].filter((x) => x === sym || x === 'WILD').length;
          const c2 = nextReels[2].filter((x) => x === sym || x === 'WILD').length;
          if (c0 > 0 && c1 > 0 && c2 > 0) {
            const pureWild =
              nextReels[0].every((x) => x !== sym) &&
              nextReels[1].every((x) => x !== sym) &&
              nextReels[2].every((x) => x !== sym);
            if (!pureWild) {
              baseWin += bet * AZTEC_GEM_MULT[sym] * c0 * c1 * c2;
              winners.add(sym);
              winners.add('WILD');
            }
          }
        }
      }

      const rawTotalWin = Math.round(baseWin * centerMult * 100) / 100;
      const totalWin = calibrateSpinWin(rawTotalWin, bet, outcome);
      const displayMult = bet > 0 ? Math.round((totalWin / bet) * 100) / 100 : 0;

      setReels(nextReels);
      setSpinNonce((n) => n + 1);
      setMultWheel([topM, centerMult, botM]);
      setWinSyms(totalWin > 0 ? winners : new Set());
      setSpinning(false);

      if (totalWin > 0) {
        if (!muted) playWinSfx(displayMult >= 5);
        setLastWin(totalWin);
        setStatusText(`WIN ${formatInr(totalWin)} (${displayMult}×)`);
        const pw = await safePayout(gameId, gameName, bet, totalWin, `${gameName} ${displayMult}x win`);
        if (pw) onWalletUpdated(pw);
      } else {
        setStatusText('PLACE YOUR BETS!');
      }
    }, duration);
  }, [spinning, bet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    autoTimerRef.current = window.setTimeout(() => {
      handleSpin();
    }, turbo ? 360 : 880);
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, [autoPlay, spinning, handleSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <AztecGemArt sym="RED_TRI" compact />, lines: [`3 - ${formatInr(bet * 2)}`] },
      { symbol: <AztecGemArt sym="PURPLE_HEX" compact />, lines: [`3 - ${formatInr(bet * 1.6)}`] },
      { symbol: <AztecGemArt sym="GREEN_ROUND" compact />, lines: [`3 - ${formatInr(bet * 1)}`] },
      { symbol: <AztecGemArt sym="RED_SQ" compact />, lines: [`3 - ${formatInr(bet * 0.8)}`] },
      { symbol: <AztecGemArt sym="BLUE_PENT" compact />, lines: [`3 - ${formatInr(bet * 0.6)}`] },
      { symbol: <AztecGemArt sym="YELLOW_TRI" compact />, lines: [`3 - ${formatInr(bet * 0.4)}`] },
      { symbol: <AztecGemArt sym="CYAN_DIA" compact />, lines: [`3 - ${formatInr(bet * 0.2)}`] },
    ],
    [bet]
  );

  return (
    <ArcadeShell
      gameId={gameId}
      title={gameName}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#0b4a6f] via-[#0d3b54] to-[#063230] select-none">
        {/* Jungle waterfall top glow & turquoise pond bottom */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(56,189,248,0.4),transparent_40%),radial-gradient(circle_at_85%_10%,rgba(56,189,248,0.35),transparent_40%),linear-gradient(180deg,transparent_62%,rgba(4,47,46,0.92)_100%)]" />

        {/* TOP HEADER: AZTEC GEMS MEGAWAYS LOGO + MEGAWAYS WAYS COUNTER */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 pt-2 pb-1">
          <div className="px-2.5 py-1 rounded-xl bg-gradient-to-b from-purple-700 via-purple-900 to-indigo-950 border-2 border-amber-300 shadow-lg">
            <div className="text-[13px] font-black leading-none tracking-tight bg-gradient-to-b from-yellow-200 via-lime-300 to-emerald-400 bg-clip-text text-transparent">
              AZTEC GEMS
            </div>
            <div className="text-[9px] font-black tracking-widest text-amber-200 leading-tight">
              MEGAWAYS™
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="px-2.5 py-1 rounded-lg bg-gradient-to-b from-purple-800 to-purple-950 border-2 border-amber-400 text-center shadow">
              <div className="text-[8px] font-black text-amber-300 tracking-wider leading-none">MEGAWAYS™</div>
              <div className="text-sm font-black text-white font-mono-num leading-tight">{waysCount}</div>
            </div>
            <div className="px-2 py-1 rounded-lg bg-gradient-to-b from-blue-600 to-indigo-900 border-2 border-amber-300 text-center shadow">
              <div className="text-[8px] font-black text-amber-300 leading-tight">WIN</div>
              <div className="text-[8px] font-black text-amber-200 leading-tight">MULTIPLIER</div>
            </div>
          </div>
        </div>

        {/* CENTER 3 MEGAWAYS REELS + JADE DIVIDER + 4TH WIN MULTIPLIER REEL */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2.5 py-1 min-h-0">
          <div className="relative w-full max-w-[380px] rounded-2xl p-1.5 bg-gradient-to-b from-[#d97706] via-[#92400e] to-[#5c2608] border-2 border-amber-300 shadow-[0_14px_34px_rgba(0,0,0,0.68)]">
            <div className="relative grid grid-cols-[1fr_1fr_1fr_14px_76px] gap-1 h-[240px] sm:h-[256px] overflow-hidden">
              {/* Reels 1-3 variable height Megaways */}
              {reels.map((colSyms, colIdx) => (
                <div
                  key={colIdx}
                  className="flex flex-col gap-1 h-full bg-[#321707]/85 rounded-lg p-0.5 overflow-hidden shadow-inner"
                >
                  {colSyms.map((sym, rowIdx) => {
                    const isWin = winSyms.has(sym) && lastWin > 0;
                    const motion = getPpCellMotion(spinning, isWin, colIdx, rowIdx, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${rowIdx}` : `settle-${rowIdx}-${spinNonce}`}
                        style={motion.style}
                        className={`flex-1 min-h-0 ${motion.className} ${
                          isWin ? 'ring-2 ring-cyan-300 rounded-md brightness-125 shadow-[0_0_14px_rgba(34,211,238,0.6)]' : ''
                        }`}
                      >
                        <AztecGemArt sym={sym} />
                      </div>
                    );
                  })}
                </div>
              ))}

              {/* Jade & stone Aztec pillar divider */}
              <div className="flex flex-col justify-between py-1 px-0.5 bg-amber-800/80 rounded">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="w-full h-7 rounded-sm bg-gradient-to-b from-cyan-300 via-teal-500 to-teal-800 border border-cyan-200/70" />
                ))}
              </div>

              {/* 4th WIN MULTIPLIER REEL */}
              <div className="flex flex-col justify-between gap-1 bg-[#221006] rounded-lg p-1 relative overflow-hidden shadow-inner">
                {multWheel.map((m, idx) => {
                  const isCenter = idx === 1;
                  const ringColors =
                    m >= 50
                      ? 'from-purple-500 via-fuchsia-600 to-purple-900'
                      : m >= 10
                      ? 'from-emerald-400 via-green-600 to-emerald-900'
                      : 'from-sky-400 via-blue-600 to-indigo-900';
                  const motion = getPpCellMotion(spinning, isCenter && lastWin > 0, 3, idx, spinNonce);
                  return (
                    <div
                      key={spinning ? `mspin-${idx}` : `msettle-${idx}-${spinNonce}`}
                      style={motion.style}
                      className={`flex-1 flex items-center justify-center rounded-lg ${motion.className} ${
                        isCenter
                          ? 'ring-[3px] ring-cyan-300 bg-cyan-400/20 shadow-[0_0_16px_rgba(34,211,238,0.65)]'
                          : 'opacity-75 scale-90'
                      }`}
                    >
                      <div
                        className={`w-[58px] h-[58px] rounded-full bg-gradient-to-b ${ringColors} border-[3px] border-amber-300 shadow-[inset_0_2px_4px_rgba(255,255,255,0.45)] flex items-center justify-center`}
                      >
                        <span
                          className="text-base font-black text-white font-mono-num"
                          style={{ WebkitTextStroke: '0.8px #451a03' }}
                        >
                          {m}×
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
            </div>

            <div className="mt-1.5 text-center">
              <span className={`text-xs font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
                {statusText}
              </span>
            </div>
          </div>
        </div>

        {/* SPIN CLUSTER */}
        <div className="relative z-10 py-1.5">
          <PragmaticSpinCluster spinning={spinning} bet={bet} onSpin={handleSpin} onChangeBet={setBet} />
        </div>

        {/* BOTTOM FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={bet}
            studioLabel="PRAGMATIC PLAY • AZTEC GEMS MEGAWAYS"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="Wins awarded for left to right adjacent Megaways symbol combinations of any size across reels 1–3, multiplied by the 4th Win Multiplier Reel!"
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <AztecGemArt sym="WILD" compact />,
              text: `WILD pays 3 - ${formatInr(bet * 3)} and substitutes for all symbols. The 4th reel randomly selects a Win Multiplier of 1×, 2×, 3×, 5×, 10×, 15×, 20×, 25×, 50× or 100× on every spin!`,
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 4. AZTEC SMASH (Pragmatic Play — Exact Screenshots 113903 & 113906)
// ============================================================================
type SmashSym = 'SCATTER' | 'GOLD_MASK' | 'RED_MASK' | 'PURPLE_MASK' | 'RED_GEM' | 'BLUE_GEM' | 'GREEN_GEM' | 'YELLOW_GEM';

const SMASH_POOL: SmashSym[] = [
  'YELLOW_GEM', 'YELLOW_GEM', 'YELLOW_GEM', 'YELLOW_GEM', 'YELLOW_GEM',
  'GREEN_GEM', 'GREEN_GEM', 'GREEN_GEM', 'GREEN_GEM',
  'BLUE_GEM', 'BLUE_GEM', 'BLUE_GEM', 'BLUE_GEM',
  'RED_GEM', 'RED_GEM', 'RED_GEM',
  'PURPLE_MASK', 'PURPLE_MASK', 'PURPLE_MASK',
  'RED_MASK', 'RED_MASK',
  'GOLD_MASK', 'GOLD_MASK',
  'SCATTER',
];

// Exact 5..15+ cluster paytable from screenshot 113906 (bet 1.00 ₹)
function getSmashClusterMult(sym: Exclude<SmashSym, 'SCATTER'>, size: number): number {
  const table: Record<Exclude<SmashSym, 'SCATTER'>, number[]> = {
    // index 0 = 5, 1 = 6, 2 = 7, 3 = 8, 4 = 9, 5 = 10, 6 = 11, 7 = 12, 8 = 13, 9 = 14, 10 = 15+
    GOLD_MASK: [1, 1.5, 1.75, 2, 2.5, 5, 7.5, 15, 35, 70, 150],
    RED_MASK: [0.75, 1, 1.25, 1.5, 2, 4, 6, 12.5, 30, 60, 100],
    PURPLE_MASK: [0.5, 0.75, 1, 1.25, 1.5, 3, 4.5, 10, 20, 40, 60],
    RED_GEM: [0.4, 0.5, 0.75, 1, 1.25, 2, 3, 5, 10, 20, 40],
    BLUE_GEM: [0.3, 0.4, 0.5, 0.75, 1, 1.5, 2.5, 3.5, 8, 15, 30],
    GREEN_GEM: [0.25, 0.3, 0.4, 0.5, 0.75, 1.25, 2, 3, 6, 12, 25],
    YELLOW_GEM: [0.2, 0.25, 0.3, 0.4, 0.5, 1, 1.5, 2.5, 5, 10, 20],
  };
  const idx = Math.max(0, Math.min(10, size - 5));
  return table[sym][idx];
}

const SmashSymbolArt: React.FC<{ sym: SmashSym; marked?: boolean; compact?: boolean }> = ({
  sym,
  marked = false,
  compact = false,
}) => {
  const sz = compact ? 'w-10 h-10' : 'w-full h-full';
  const wrapCls = marked
    ? 'ring-2 ring-amber-300 bg-amber-400/25 shadow-[0_0_10px_rgba(250,204,21,0.85)] rounded-md'
    : '';

  if (sym === 'SCATTER') {
    return (
      <div className={`${sz} flex flex-col items-center justify-center relative`}>
        <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]">
          <polygon points="24,2 28,11 38,6 35,16 46,18 37,24 46,30 35,32 38,42 28,37 24,46 20,37 10,42 13,32 2,30 11,24 2,18 13,16 10,6 20,11" fill="#facc15" stroke="#854d0e" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="10" fill="#16a34a" stroke="#fef08a" strokeWidth="2" />
          <circle cx="24" cy="24" r="5" fill="#86efac" opacity="0.7" />
        </svg>
        <span className="absolute -bottom-0.5 text-[7px] font-black text-amber-300 bg-black/75 px-1 rounded leading-tight">
          SCATTER
        </span>
      </div>
    );
  }
  if (sym === 'GOLD_MASK' || sym === 'RED_MASK' || sym === 'PURPLE_MASK') {
    const palette =
      sym === 'GOLD_MASK'
        ? { bg: '#d97706', trim: '#fef08a', eye: '#22c55e', mouth: '#ef4444' }
        : sym === 'RED_MASK'
        ? { bg: '#dc2626', trim: '#34d399', eye: '#facc15', mouth: '#fef3c7' }
        : { bg: '#a21caf', trim: '#f472b6', eye: '#fef08a', mouth: '#ffffff' };
    return (
      <div className={`${sz} flex items-center justify-center p-0.5 ${wrapCls}`}>
        <svg viewBox="0 0 48 48" className="w-full h-full max-w-[38px] max-h-[38px] drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]">
          <rect x="8" y="6" width="32" height="36" rx="8" fill={palette.bg} stroke={palette.trim} strokeWidth="2.5" />
          {/* Crown notches */}
          <path d="M14 6 V12 M24 4 V12 M34 6 V12" stroke={palette.trim} strokeWidth="3" strokeLinecap="round" />
          {/* Eyes */}
          <rect x="13" y="16" width="8" height="6" rx="2" fill={palette.eye} stroke="#1c1917" strokeWidth="1.2" />
          <rect x="27" y="16" width="8" height="6" rx="2" fill={palette.eye} stroke="#1c1917" strokeWidth="1.2" />
          {/* Tribal mouth */}
          <rect x="14" y="28" width="20" height="8" rx="3" fill={palette.mouth} stroke="#1c1917" strokeWidth="1.3" />
          <path d="M19 28 V36 M24 28 V36 M29 28 V36" stroke="#1c1917" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  const gemColor: Record<'RED_GEM' | 'BLUE_GEM' | 'GREEN_GEM' | 'YELLOW_GEM', React.ReactNode> = {
    RED_GEM: (
      <svg viewBox="0 0 48 48" className="w-full h-full max-w-[34px] max-h-[34px]">
        <rect x="8" y="8" width="32" height="32" rx="4" fill="#dc2626" stroke="#fde047" strokeWidth="2.5" />
        <rect x="15" y="15" width="18" height="18" rx="2" fill="#f87171" opacity="0.65" />
      </svg>
    ),
    BLUE_GEM: (
      <svg viewBox="0 0 48 48" className="w-full h-full max-w-[34px] max-h-[34px]">
        <polygon points="24,4 44,24 24,44 4,24" fill="#2563eb" stroke="#fde047" strokeWidth="2.5" />
        <polygon points="24,12 36,24 24,36 12,24" fill="#60a5fa" opacity="0.7" />
      </svg>
    ),
    GREEN_GEM: (
      <svg viewBox="0 0 48 48" className="w-full h-full max-w-[34px] max-h-[34px]">
        <polygon points="15,6 33,6 42,24 33,42 15,42 6,24" fill="#16a34a" stroke="#fde047" strokeWidth="2.5" />
        <polygon points="18,13 30,13 35,24 30,35 18,35 13,24" fill="#86efac" opacity="0.7" />
      </svg>
    ),
    YELLOW_GEM: (
      <svg viewBox="0 0 48 48" className="w-full h-full max-w-[34px] max-h-[34px]">
        <polygon points="24,6 44,40 4,40" fill="#eab308" stroke="#fef08a" strokeWidth="2.5" />
        <polygon points="24,15 36,35 12,35" fill="#fef9c3" opacity="0.75" />
      </svg>
    ),
  };

  return <div className={`${sz} flex items-center justify-center p-0.5 ${wrapCls}`}>{gemColor[sym]}</div>;
};

function createSmashBoard(shouldWin: boolean): SmashSym[][] {
  const syms: Exclude<SmashSym, 'SCATTER'>[] = [
    'YELLOW_GEM',
    'GREEN_GEM',
    'BLUE_GEM',
    'RED_GEM',
    'PURPLE_MASK',
    'RED_MASK',
    'GOLD_MASK',
  ];
  // Build deterministic non-clustering base grid first (no 5-connected cluster)
  const offset = Math.floor(Math.random() * syms.length);
  const board: SmashSym[][] = Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => syms[(r * 3 + c + offset) % syms.length])
  );
  if (shouldWin) {
    const target = syms[Math.floor(Math.random() * syms.length)];
    const r0 = 1 + Math.floor(Math.random() * 4);
    const c0 = 1 + Math.floor(Math.random() * 4);
    const coords: [number, number][] = [
      [r0, c0], [r0, c0 + 1], [r0 + 1, c0], [r0 + 1, c0 + 1], [r0, c0 + 2],
    ];
    for (const [r, c] of coords) {
      if (r < 7 && c < 7) board[r][c] = target;
    }
  }
  return board;
}

function findSmashClusters(board: SmashSym[][]) {
  const visited = Array.from({ length: 7 }, () => Array(7).fill(false));
  const clusters: { sym: Exclude<SmashSym, 'SCATTER'>; cells: [number, number][] }[] = [];

  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const sym = board[r][c];
      if (visited[r][c] || sym === 'SCATTER') continue;
      const queue: [number, number][] = [[r, c]];
      const cells: [number, number][] = [];
      visited[r][c] = true;
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        cells.push([cr, cc]);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < 7 && nc >= 0 && nc < 7 && !visited[nr][nc] && board[nr][nc] === sym) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }
      if (cells.length >= 5) {
        clusters.push({ sym, cells });
      }
    }
  }
  return clusters;
}

export const PragmaticAztecSmashGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [board, setBoard] = useState<SmashSym[][]>(() => createSmashBoard(false));
  const [markedCells, setMarkedCells] = useState<Set<string>>(new Set());
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [smashMult, setSmashMult] = useState(2);
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };
  useEffect(() => clearAllTimers, []);

  const runSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, bet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setStatusText('SMASHING REELS...');

    const stepDelay = turbo ? 240 : 520;
    const t0 = window.setTimeout(async () => {
      const outcome = rollSpinCasinoOutcome(winRatio);
      let curBoard = createSmashBoard(outcome.isWin);
      const marks = new Set<string>();
      const markCount = 4 + Math.floor(Math.random() * 3);
      while (marks.size < markCount) {
        marks.add(`${Math.floor(Math.random() * 7)}-${Math.floor(Math.random() * 7)}`);
      }
      setBoard(curBoard);
      setSpinNonce((n) => n + 1);
      setMarkedCells(marks);

      let rawSpinTotal = 0;
      const currentSmash = outcome.tier === 'five_x_plus' ? 5 : 2;
      setSmashMult(currentSmash);

      const runCascade = async (depth: number) => {
        const clusters = outcome.isWin ? findSmashClusters(curBoard) : [];
        if (clusters.length === 0 || depth >= 2) {
          const finalPayout = calibrateSpinWin(rawSpinTotal, bet, outcome);
          const displayMult = bet > 0 ? Math.round((finalPayout / bet) * 100) / 100 : 0;
          if (finalPayout > 0) {
            if (!muted) playWinSfx(displayMult >= 5);
            setLastWin(finalPayout);
            const pw = await safePayout(gameId, gameName, bet, finalPayout, `${gameName} ${displayMult}x win`);
            if (pw) onWalletUpdated(pw);
            setStatusText(`WIN ${formatInr(finalPayout)} (${displayMult}×)`);
          } else {
            setStatusText('PLACE YOUR BETS!');
          }
          setSpinning(false);
          return;
        }

        const hitSet = new Set<string>();
        let stepWin = 0;
        for (const cl of clusters) {
          for (const [r, c] of cl.cells) {
            hitSet.add(`${r}-${c}`);
          }
          stepWin += bet * getSmashClusterMult(cl.sym, cl.cells.length);
        }
        rawSpinTotal = Math.round((rawSpinTotal + stepWin) * 100) / 100;
        setWinCells(hitSet);
        setStatusText('CLUSTER SMASH!');
        if (!muted) playWinSfx(false);

        const tDrop = window.setTimeout(() => {
          const nextB = createSmashBoard(false);
          curBoard = nextB;
          setBoard(curBoard);
          setSpinNonce((n) => n + 1);
          setWinCells(new Set());
          runCascade(depth + 1);
        }, stepDelay);
        timersRef.current.push(tDrop);
      };

      runCascade(0);
    }, stepDelay);
    timersRef.current.push(t0);
  }, [spinning, bet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const t = window.setTimeout(() => runSpin(), turbo ? 400 : 900);
    return () => window.clearTimeout(t);
  }, [autoPlay, spinning, runSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <SmashSymbolArt sym="GOLD_MASK" compact />, lines: [`15+ ${formatInr(bet * 150)}`, `5 ${formatInr(bet * 1)}`] },
      { symbol: <SmashSymbolArt sym="RED_MASK" compact />, lines: [`15+ ${formatInr(bet * 100)}`, `5 ${formatInr(bet * 0.75)}`] },
      { symbol: <SmashSymbolArt sym="PURPLE_MASK" compact />, lines: [`15+ ${formatInr(bet * 60)}`, `5 ${formatInr(bet * 0.5)}`] },
      { symbol: <SmashSymbolArt sym="RED_GEM" compact />, lines: [`15+ ${formatInr(bet * 40)}`, `5 ${formatInr(bet * 0.4)}`] },
      { symbol: <SmashSymbolArt sym="BLUE_GEM" compact />, lines: [`15+ ${formatInr(bet * 30)}`, `5 ${formatInr(bet * 0.3)}`] },
      { symbol: <SmashSymbolArt sym="GREEN_GEM" compact />, lines: [`15+ ${formatInr(bet * 25)}`, `5 ${formatInr(bet * 0.25)}`] },
      { symbol: <SmashSymbolArt sym="YELLOW_GEM" compact />, lines: [`15+ ${formatInr(bet * 20)}`, `5 ${formatInr(bet * 0.2)}`] },
    ],
    [bet]
  );

  return (
    <ArcadeShell
      gameId={gameId}
      title={gameName}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#3d3423] via-[#2b2113] to-[#172815] select-none">
        {/* TOP GIANT GOLDEN AZTEC STATUE IDOL GRIPPING FRAME */}
        <div className="relative z-10 flex flex-col items-center pt-1 px-2">
          <svg viewBox="0 0 260 66" className="w-[240px] h-[58px] drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]">
            {/* Stone moss hands gripping left & right */}
            <path d="M12 64 C16 40, 38 30, 56 44 L48 64 Z" fill="#8c8a6b" stroke="#365314" strokeWidth="2" />
            <path d="M248 64 C244 40, 222 30, 204 44 L212 64 Z" fill="#8c8a6b" stroke="#365314" strokeWidth="2" />
            {/* Central Golden Aztec Idol */}
            <rect x="86" y="4" width="88" height="58" rx="10" fill="#ca8a04" stroke="#fef08a" strokeWidth="2.5" />
            <rect x="96" y="10" width="68" height="12" rx="3" fill="#eab308" stroke="#713f12" strokeWidth="1.5" />
            {/* Glowing red eyes with turquoise mask */}
            <rect x="102" y="26" width="20" height="9" rx="3" fill="#06b6d4" stroke="#1c1917" strokeWidth="1.5" />
            <circle cx="112" cy="30.5" r="3.5" fill="#ef4444" />
            <rect x="138" y="26" width="20" height="9" rx="3" fill="#06b6d4" stroke="#1c1917" strokeWidth="1.5" />
            <circle cx="148" cy="30.5" r="3.5" fill="#ef4444" />
            {/* Stern stone mouth */}
            <rect x="112" y="44" width="36" height="10" rx="3" fill="#451a03" stroke="#fde047" strokeWidth="1.5" />
          </svg>
        </div>

        {/* CENTER 7×7 AZTEC CLUSTER GRID */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 min-h-0">
          <div className="relative w-full max-w-[376px] rounded-2xl p-1.5 bg-gradient-to-b from-[#ca8a04] via-[#713f12] to-[#3f1d05] border-2 border-amber-300/85 shadow-[0_14px_34px_rgba(0,0,0,0.72)]">
            <div className="relative grid grid-cols-7 gap-0.5 bg-[#291306]/95 rounded-xl p-1 overflow-hidden">
              {board.map((row, rIdx) =>
                row.map((sym, cIdx) => {
                  const key = `${rIdx}-${cIdx}`;
                  const isWin = winCells.has(key);
                  const isMarked = markedCells.has(key);
                  const motion = getPpCellMotion(spinning && winCells.size === 0, isWin, cIdx, rIdx, spinNonce, 'tumble');
                  return (
                    <div
                      key={spinning && winCells.size === 0 ? `spin-${key}` : `settle-${key}-${spinNonce}`}
                      style={motion.style}
                      className={`aspect-square flex items-center justify-center rounded ${motion.className} ${
                        isWin ? 'bg-amber-300/65 ring-2 ring-yellow-200 shadow-[0_0_12px_rgba(250,204,21,0.75)]' : 'bg-[#45240d]/60'
                      }`}
                    >
                      <SmashSymbolArt sym={sym} marked={isMarked} />
                    </div>
                  );
                })
              )}
              <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
            </div>
            <div className="mt-1 text-center">
              <span className={`text-[11px] font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
                {statusText}
              </span>
            </div>
          </div>
        </div>

        {/* BOTTOM ACTION STRIP: SMASH MULTIPLIER | SPIN */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="w-[96px] rounded-lg bg-[#3b1c0a]/90 border-2 border-lime-500/80 px-2 py-1.5 text-center shadow-lg">
            <div className="text-[8px] font-black text-lime-200 leading-none uppercase">SMASH MULT</div>
            <div className="text-lg font-black text-amber-300 font-mono-num leading-tight">{smashMult}×</div>
          </div>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => runSpin()}
            onChangeBet={setBet}
          />

          <div className="w-[96px] text-center">
            <span className="text-2xl drop-shadow">🗿💎</span>
          </div>
        </div>

        {/* FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={bet}
            studioLabel="PRAGMATIC PLAY • AZTEC SMASH"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="All symbols pay in blocks of minimum 5 symbols connected horizontally or vertically on the 7×7 grid. Winning clusters explode and tumble!"
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <SmashSymbolArt sym="SCATTER" compact />,
              text: 'Winning clusters containing glowing Marked Aztec symbols get boosted by the active Smash Multiplier on instant cluster wins!',
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};
