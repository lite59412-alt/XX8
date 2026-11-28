import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import {
  GlossyCardLetter,
  PragmaticBetSheet,
  PragmaticBottomFooter,
  PragmaticRulesModal,
  PragmaticSpinCluster,
  PragmaticWinBanner,
  formatInr,
  getPpCellMotion,
} from './PragmaticSharedUi';

export interface PragmaticGameProps {
  gameId: string;
  gameName: string;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

// ============================================================================
// 1. 777 RUSH (Fat Panda / Pragmatic Play — Exact Screenshots 014800 & 014818)
// ============================================================================
type Rush777Sym = 'SEVEN' | 'DIAMOND' | 'BAR3' | 'BAR2' | 'BAR1' | 'BELL';

const RUSH_PAYLINES: { id: number; coords: [number, number][]; sevenMult: number; badgeColor: string }[] = [
  { id: 1, coords: [[1, 0], [1, 1], [1, 2]], sevenMult: 200, badgeColor: 'bg-red-600' },
  { id: 2, coords: [[0, 0], [0, 1], [0, 2]], sevenMult: 400, badgeColor: 'bg-orange-500' },
  { id: 3, coords: [[2, 0], [2, 1], [2, 2]], sevenMult: 600, badgeColor: 'bg-amber-500' },
  { id: 4, coords: [[0, 0], [1, 1], [2, 2]], sevenMult: 1200, badgeColor: 'bg-fuchsia-600' },
  { id: 5, coords: [[2, 0], [1, 1], [0, 2]], sevenMult: 800, badgeColor: 'bg-purple-600' },
];

const RUSH_SYM_MULT: Record<Exclude<Rush777Sym, 'SEVEN'>, number> = {
  DIAMOND: 40,
  BAR3: 10,
  BAR2: 5,
  BAR1: 3,
  BELL: 2,
};

const RUSH_POOL: Rush777Sym[] = [
  'BELL', 'BELL', 'BELL', 'BELL', 'BELL',
  'BAR1', 'BAR1', 'BAR1', 'BAR1',
  'BAR2', 'BAR2', 'BAR2',
  'BAR3', 'BAR3',
  'DIAMOND',
  'SEVEN',
];

const Rush777SymbolArt: React.FC<{ sym: Rush777Sym; compact?: boolean }> = ({ sym, compact = false }) => {
  const sz = compact ? 'scale-75' : '';
  if (sym === 'SEVEN') {
    return (
      <div className={`relative flex items-center justify-center ${sz}`}>
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]">
          <defs>
            <linearGradient id="r7g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff4d4d" />
              <stop offset="55%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
          </defs>
          <path
            d="M12 10 H52 L31 56 H17 L36 20 H12 Z"
            fill="url(#r7g)"
            stroke="#fde047"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M16 14 H45" stroke="#fecaca" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </svg>
      </div>
    );
  }
  if (sym === 'DIAMOND') {
    return (
      <div className={`flex items-center justify-center ${sz}`}>
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_3px_6px_rgba(56,189,248,0.6)]">
          <polygon points="18,12 46,12 58,26 32,54 6,26" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="2.5" />
          <polygon points="18,12 32,26 6,26" fill="#bae6fd" />
          <polygon points="46,12 58,26 32,26" fill="#7dd3fc" />
          <polygon points="18,12 46,12 32,26" fill="#ffffff" />
          <polygon points="6,26 32,26 32,54" fill="#38bdf8" />
          <polygon points="58,26 32,26 32,54" fill="#0284c7" />
        </svg>
      </div>
    );
  }
  if (sym === 'BELL') {
    return (
      <div className={`flex items-center justify-center ${sz}`}>
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id="bellGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="11" r="4.5" fill="#fde047" stroke="#78350f" strokeWidth="1.5" />
          <path
            d="M32 14 C20 14 15 24 14 38 L8 46 H56 L50 38 C49 24 44 14 32 14 Z"
            fill="url(#bellGold)"
            stroke="#78350f"
            strokeWidth="2"
          />
          <ellipse cx="32" cy="48" rx="7" ry="4" fill="#b45309" />
          <circle cx="32" cy="52" r="4.5" fill="#fde047" stroke="#78350f" strokeWidth="1.5" />
          <path d="M22 24 C20 30 19 36 18 40" stroke="#fef9c3" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
        </svg>
      </div>
    );
  }
  const bars = sym === 'BAR3' ? 3 : sym === 'BAR2' ? 2 : 1;
  return (
    <div className={`flex flex-col items-center justify-center gap-0.5 ${sz}`}>
      {Array.from({ length: bars }).map((_, idx) => (
        <div
          key={idx}
          className="px-2.5 py-[1px] rounded-full bg-gradient-to-b from-[#dc2626] via-[#b91c1c] to-[#7f1d1d] border-[1.5px] border-amber-300 shadow-[0_2px_4px_rgba(0,0,0,0.55)] flex items-center justify-center"
        >
          <span className="text-[11px] font-black tracking-widest text-amber-200 leading-tight drop-shadow">
            BAR
          </span>
        </div>
      ))}
    </div>
  );
};

function evaluate777Rush(grid: Rush777Sym[][]): { totalMult: number; winLineIds: number[]; winCells: Set<string> } {
  let totalMult = 0;
  const winLineIds: number[] = [];
  const winCells = new Set<string>();

  for (const line of RUSH_PAYLINES) {
    const syms = line.coords.map(([r, c]) => grid[r][c]);
    const nonWilds = syms.filter((s) => s !== 'SEVEN');
    let lineMult = 0;

    if (nonWilds.length === 0) {
      // Triple 777!
      lineMult = line.sevenMult;
    } else if (nonWilds.every((s) => s === nonWilds[0])) {
      lineMult = RUSH_SYM_MULT[nonWilds[0] as Exclude<Rush777Sym, 'SEVEN'>];
    } else if (syms.every((s) => s === 'SEVEN' || s === 'BAR1' || s === 'BAR2' || s === 'BAR3')) {
      // ANY BAR combination
      lineMult = 1.6;
    }

    if (lineMult > 0) {
      totalMult += lineMult;
      winLineIds.push(line.id);
      line.coords.forEach(([r, c]) => winCells.add(`${r}-${c}`));
    }
  }

  return { totalMult: Math.round(totalMult * 100) / 100, winLineIds, winCells };
}

function build777RushGrid(forceWin: boolean): Rush777Sym[][] {
  const g: Rush777Sym[][] = Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => RUSH_POOL[Math.floor(Math.random() * RUSH_POOL.length)])
  );
  if (forceWin) {
    const line = RUSH_PAYLINES[Math.floor(Math.random() * 3)]; // horizontal lines most common
    const r = Math.random();
    const sym: Rush777Sym =
      r < 0.34 ? 'BELL' : r < 0.6 ? 'BAR1' : r < 0.8 ? 'BAR2' : r < 0.93 ? 'BAR3' : r < 0.985 ? 'DIAMOND' : 'SEVEN';
    line.coords.forEach(([row, col]) => {
      g[row][col] = sym;
    });
  }
  return g;
}

export const Pragmatic777RushGame: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [grid, setGrid] = useState<Rush777Sym[][]>(() => [
    ['BAR3', 'BAR1', 'BAR1'],
    ['BAR3', 'BELL', 'BAR1'],
    ['BAR2', 'BELL', 'BAR1'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [winLineIds, setWinLineIds] = useState<number[]>([]);
  const [bannerText, setBannerText] = useState<string>('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState<number>(0);
  const [spinNonce, setSpinNonce] = useState<number>(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const spin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    if (playable < bet) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setWinLineIds([]);
    setLastWin(0);
    setBannerText('SPINNING...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const duration = turbo ? 360 : 760;
    const ticks = turbo ? 4 : 8;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, duration / ticks));
      if (!mountedRef.current) return;
      setGrid(build777RushGrid(false));
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.0 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    let finalGrid = build777RushGrid(outcome.isWin);
    let res = evaluate777Rush(finalGrid);
    if (!outcome.isWin && res.totalMult > 0) {
      // Ensure non-winning round lands cleanly
      finalGrid = [
        ['BAR1', 'BELL', 'DIAMOND'],
        ['BELL', 'BAR3', 'BAR1'],
        ['BAR2', 'DIAMOND', 'BELL'],
      ];
      res = evaluate777Rush(finalGrid);
    } else if (outcome.isWin && res.totalMult <= 0) {
      finalGrid = [
        ['BAR1', 'BELL', 'DIAMOND'],
        ['BELL', 'BELL', 'BELL'],
        ['BAR2', 'DIAMOND', 'BAR1'],
      ];
      res = evaluate777Rush(finalGrid);
    }

    const rawPayout = Math.round(bet * res.totalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, bet, outcome);
    const displayMult = bet > 0 ? Math.round((payout / bet) * 100) / 100 : 0;

    setGrid(finalGrid);
    setSpinNonce((n) => n + 1);
    setWinCells(payout > 0 ? res.winCells : new Set());
    setWinLineIds(payout > 0 ? res.winLineIds : []);

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        bet,
        payout,
        payout > 0 ? `777 Rush ${displayMult}x win` : '777 Rush spin',
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (!mountedRef.current) return;
    if (payout > 0) {
      setLastWin(payout);
      setBannerText(`WIN ${formatInr(payout)} (${displayMult}×)`);
      if (!muted) {
        if (displayMult >= 5) casinoAudio.playWinFanfare();
        else casinoAudio.playCashout();
      }
    } else {
      setBannerText('PLACE YOUR BETS!');
    }

    setSpinning(false);
    spinningRef.current = false;
  }, [bet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void spin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, spin, spinning, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <Rush777SymbolArt sym="DIAMOND" compact />, lines: [`3 - ${formatInr(bet * 40)}`] },
      { symbol: <Rush777SymbolArt sym="BAR3" compact />, lines: [`3 - ${formatInr(bet * 10)}`] },
      { symbol: <Rush777SymbolArt sym="BAR2" compact />, lines: [`3 - ${formatInr(bet * 5)}`] },
      { symbol: <Rush777SymbolArt sym="BAR1" compact />, lines: [`3 - ${formatInr(bet * 3)}`] },
      { symbol: <Rush777SymbolArt sym="BELL" compact />, lines: [`3 - ${formatInr(bet * 2)}`] },
      { symbol: <span className="text-[11px] font-black text-amber-300">ANY BAR</span>, lines: [`3 - ${formatInr(bet * 1.6)}`] },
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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#2c095e] via-[#170636] to-[#0b031d]">
        {/* Ambient arcade spotlight glow */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_14%,rgba(250,204,21,0.18),transparent_52%),radial-gradient(circle_at_50%_58%,rgba(168,85,247,0.22),transparent_62%)]" />

        {/* Cabinet Body */}
        <div className="relative z-10 flex-1 flex flex-col px-2.5 pt-2 pb-1 gap-1.5 min-h-0">
          {/* TOP ILLUMINATED PAYTABLE MARQUEE */}
          <div className="rounded-t-2xl rounded-b-lg bg-gradient-to-b from-[#fef08a] via-[#eab308] to-[#92400e] p-[3px] shadow-[0_8px_22px_rgba(250,204,21,0.28)]">
            <div className="rounded-t-xl rounded-b-md bg-gradient-to-b from-[#52081e] via-[#340415] to-[#1e020d] px-2.5 py-1.5 grid grid-cols-2 gap-2 border border-amber-200/35 shadow-inner">
              {/* Left: 5 Line Triple 777 Jackpots */}
              <div className="space-y-[3px]">
                {[
                  { id: 4, mult: 1200, bg: 'bg-fuchsia-600' },
                  { id: 2, mult: 400, bg: 'bg-red-600' },
                  { id: 1, mult: 200, bg: 'bg-red-600' },
                  { id: 3, mult: 600, bg: 'bg-orange-600' },
                  { id: 5, mult: 800, bg: 'bg-purple-600' },
                ].map((row) => (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between gap-1 text-[10px] font-black leading-none transition-transform duration-200 ${
                      winLineIds.includes(row.id) ? 'scale-[1.04] text-yellow-200' : 'text-amber-100'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded bg-red-700 border border-amber-300 text-[9px] flex items-center justify-center shrink-0">
                      {row.id}
                    </span>
                    <span className="text-amber-300 tracking-tighter text-[11px] font-black">777</span>
                    <span className={`px-1.5 py-[2px] rounded ${row.bg} border border-amber-300/70 font-mono-num text-[9.5px] text-white shadow-xs`}>
                      {formatInr(bet * row.mult)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Right: Symbol Payouts */}
              <div className="space-y-[3px] border-l border-amber-400/25 pl-2 text-[10px] font-black">
                {[
                  { label: '💎💎💎', val: bet * 40 },
                  { label: '3×BAR', val: bet * 10 },
                  { label: '2×BAR', val: bet * 5 },
                  { label: '1×BAR', val: bet * 3 },
                  { label: '🔔🔔🔔', val: bet * 2 },
                  { label: 'ANY BAR', val: bet * 1.6 },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between leading-none">
                    <span className="text-amber-200 text-[9.5px]">{item.label}</span>
                    <span className="text-amber-300 font-mono-num text-[9.5px]">{formatInr(item.val)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* WIN UP TO 2000X BET Banner */}
          <div className="relative overflow-hidden rounded-full bg-gradient-to-r from-[#3b0764] via-[#6b21a8] to-[#3b0764] border-2 border-amber-300/90 py-0.5 text-center shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            <span className="text-[11px] font-black tracking-[0.14em] text-amber-100 uppercase drop-shadow">
              WIN UP TO 2000× BET
            </span>
          </div>

          {/* GOLD-TRIMMED 3×3 PURPLE REEL CABINET */}
          <div className="relative flex-1 min-h-[205px] rounded-2xl bg-gradient-to-b from-[#fef08a] via-[#eab308] to-[#92400e] p-[5px] shadow-[0_14px_34px_rgba(0,0,0,0.72),0_0_24px_rgba(250,204,21,0.18)] flex flex-col">
            <div className="flex-1 rounded-xl bg-gradient-to-b from-[#230b52] via-[#3f1682] to-[#1d0845] grid grid-cols-3 gap-1.5 p-1.5 shadow-inner relative overflow-hidden">
              {/* Top cabinet glass highlight */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/14 to-transparent z-10" />
              {[0, 1, 2].map((col) => (
                <div
                  key={col}
                  className="rounded-lg bg-gradient-to-b from-[#160738] via-[#32126c] to-[#160738] border border-amber-300/45 grid grid-rows-3 divide-y divide-white/[0.06] overflow-hidden shadow-[inset_0_4px_12px_rgba(0,0,0,0.55)]"
                >
                  {[0, 1, 2].map((row) => {
                    const sym = grid[row][col];
                    const isWin = winCells.has(`${row}-${col}`);
                    const motion = getPpCellMotion(spinning, isWin, col, row, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${row}` : `settle-${row}-${spinNonce}`}
                        style={motion.style}
                        className={`flex items-center justify-center ${motion.className} ${
                          isWin ? 'bg-amber-400/25 ring-2 ring-inset ring-yellow-300 shadow-[inset_0_0_16px_rgba(250,204,21,0.4)]' : ''
                        }`}
                      >
                        <Rush777SymbolArt sym={sym} />
                      </div>
                    );
                  })}
                </div>
              ))}
              <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
            </div>
          </div>

          {/* PLACE YOUR BETS / WIN STRIP */}
          <div className="rounded-full bg-gradient-to-b from-[#3b0764] to-[#1f0338] border border-amber-400/80 py-1 text-center shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            <span className={`text-xs font-black tracking-wider uppercase ${lastWin > 0 ? 'text-yellow-300' : 'text-amber-50/95'}`}>
              {bannerText}
            </span>
          </div>

          {/* RED ARCADE CONSOLE + GIANT PURPLE SPIN BUTTON */}
          <div className="rounded-t-2xl bg-gradient-to-b from-[#991b1b] via-[#7f1d1d] to-[#3f0909] border-t-2 border-x-2 border-amber-300/80 py-2 px-3 shadow-[inset_0_2px_10px_rgba(255,255,255,0.12)]">
            <PragmaticSpinCluster
              spinning={spinning}
              bet={bet}
              onSpin={() => void spin()}
              onChangeBet={setBet}
              ringColorClass="from-[#a855f7] via-[#7e22ce] to-[#4c1d95] border-amber-300"
            />
          </div>
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={bet}
          studioLabel="FAT PANDA · 777 RUSH"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="All symbols pay from left to right on 5 fixed paylines starting from the leftmost reel."
          paytable={rulesPaytable}
          columns={3}
          specials={[
            {
              symbol: <Rush777SymbolArt sym="SEVEN" />,
              text: `7 is WILD and substitutes for all symbols. Triple 777 pays by line: Line 1 = ${formatInr(bet * 200)}, Line 2 = ${formatInr(bet * 400)}, Line 3 = ${formatInr(bet * 600)}, Line 5 = ${formatInr(bet * 800)}, Line 4 = ${formatInr(bet * 1200)}!`,
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 2. MYSTIC WISHES (Fat Panda / Pragmatic Play — Exact Screenshot 014614)
// ============================================================================
type MysticSym = 'WILD' | 'LAMP' | 'PENDANT' | 'RING' | 'A' | 'K' | 'Q' | 'J';

const MYSTIC_LINES: [number, number][][] = [
  [[1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [0, 2]],
  [[2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[2, 0], [1, 1], [0, 2]],
];

const MYSTIC_MULT: Record<MysticSym, number> = {
  WILD: 25,
  LAMP: 15,
  PENDANT: 10,
  RING: 8,
  A: 4,
  K: 3,
  Q: 2,
  J: 1.5,
};

const MYSTIC_POOL: MysticSym[] = [
  'J', 'J', 'J', 'J',
  'Q', 'Q', 'Q', 'Q',
  'K', 'K', 'K',
  'A', 'A', 'A',
  'RING', 'RING',
  'PENDANT', 'PENDANT',
  'LAMP', 'LAMP',
  'WILD',
];

const MysticSymbolTile: React.FC<{ sym: MysticSym }> = ({ sym }) => {
  if (sym === 'WILD') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#1d4ed8] via-[#4338ca] to-[#312e81] border-2 border-amber-300 flex flex-col items-center justify-center relative overflow-hidden shadow-[0_0_16px_rgba(59,130,246,0.65)]">
        <span className="text-3xl leading-none drop-shadow">🧞‍♂️</span>
        <span className="mt-0.5 px-2 py-[1px] rounded bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-[10px] font-black tracking-wider text-purple-950 uppercase shadow">
          WILD
        </span>
      </div>
    );
  }
  if (sym === 'LAMP') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#4c1d95] to-[#2e1065] border border-purple-400/40 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]">
          <defs>
            <linearGradient id="lampG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path d="M10 35 C12 25 22 25 24 30 C30 22 44 26 56 20 C52 30 48 40 34 44 H22 C15 44 10 40 10 35 Z" fill="url(#lampG)" stroke="#78350f" strokeWidth="2" />
          <ellipse cx="29" cy="46" rx="11" ry="3.5" fill="#d97706" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="29" cy="23" r="4" fill="#fde047" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="24" cy="35" r="2.2" fill="#ef4444" />
          <circle cx="34" cy="36" r="2.2" fill="#22c55e" />
        </svg>
      </div>
    );
  }
  if (sym === 'PENDANT') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#1e3a8a] to-[#172554] border border-sky-400/40 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow">
          <circle cx="32" cy="34" r="19" fill="#f59e0b" stroke="#fde047" strokeWidth="3" />
          <circle cx="32" cy="34" r="13" fill="#2563eb" stroke="#93c5fd" strokeWidth="2" />
          <ellipse cx="28" cy="29" rx="5" ry="3.5" fill="#bae6fd" opacity="0.7" />
          <circle cx="32" cy="12" r="4" fill="none" stroke="#fde047" strokeWidth="3" />
        </svg>
      </div>
    );
  }
  if (sym === 'RING') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#065f46] to-[#022c22] border border-emerald-400/40 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow">
          <circle cx="32" cy="37" r="16" fill="none" stroke="#f59e0b" strokeWidth="7" />
          <circle cx="32" cy="37" r="16" fill="none" stroke="#fef08a" strokeWidth="2" />
          <ellipse cx="32" cy="21" rx="9" ry="11" fill="#10b981" stroke="#fde047" strokeWidth="2.5" />
          <ellipse cx="29" cy="18" rx="3" ry="4.5" fill="#a7f3d0" opacity="0.7" />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#4a1d3d] to-[#2e1026] border border-fuchsia-300/20 flex items-center justify-center">
      <GlossyCardLetter letter={sym} palette="arabian" />
    </div>
  );
};

export const PragmaticMysticWishesGame: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [grid, setGrid] = useState<MysticSym[][]>(() => [
    ['PENDANT', 'K', 'PENDANT'],
    ['J', 'A', 'WILD'],
    ['RING', 'LAMP', 'LAMP'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [jackpotHit, setJackpotHit] = useState<'MINI' | 'MAJOR' | 'GRAND' | null>(null);
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState(0);
  const [spinNonce, setSpinNonce] = useState(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const spin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    if (playable < bet) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setJackpotHit(null);
    setLastWin(0);
    setBannerText('SUMMONING GENIE...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const duration = turbo ? 360 : 720;
    const ticks = turbo ? 4 : 7;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, duration / ticks));
      if (!mountedRef.current) return;
      setGrid(
        Array.from({ length: 3 }, () =>
          Array.from({ length: 3 }, () => MYSTIC_POOL[Math.floor(Math.random() * MYSTIC_POOL.length)])
        )
      );
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.05 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    const finalGrid: MysticSym[][] = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => MYSTIC_POOL[Math.floor(Math.random() * MYSTIC_POOL.length)])
    );

    if (outcome.isWin) {
      const line = MYSTIC_LINES[Math.floor(Math.random() * MYSTIC_LINES.length)];
      const chosen: MysticSym =
        outcome.tier === 'five_x_plus'
          ? (Math.random() < 0.5 ? 'RING' : 'PENDANT')
          : (Math.random() < 0.5 ? 'J' : 'Q');
      line.forEach(([row, col], idx) => {
        finalGrid[row][col] = idx === 2 && outcome.tier === 'five_x_plus' ? 'WILD' : chosen;
      });
    } else {
      finalGrid[0] = ['PENDANT', 'K', 'J'];
      finalGrid[1] = ['J', 'A', 'RING'];
      finalGrid[2] = ['RING', 'LAMP', 'Q'];
    }

    let totalMult = 0;
    const cells = new Set<string>();
    for (const line of MYSTIC_LINES) {
      const syms = line.map(([r, c]) => finalGrid[r][c]);
      const nonWilds = syms.filter((s) => s !== 'WILD');
      if (nonWilds.length === 0) {
        totalMult += MYSTIC_MULT.WILD;
        line.forEach(([r, c]) => cells.add(`${r}-${c}`));
      } else if (nonWilds.every((s) => s === nonWilds[0])) {
        totalMult += MYSTIC_MULT[nonWilds[0]];
        line.forEach(([r, c]) => cells.add(`${r}-${c}`));
      }
    }

    const jp: 'MINI' | 'MAJOR' | 'GRAND' | null = outcome.tier === 'five_x_plus' ? 'MINI' : null;
    const rawPayout = Math.round(bet * totalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, bet, outcome);
    const displayMult = bet > 0 ? Math.round((payout / bet) * 100) / 100 : 0;

    setGrid(finalGrid);
    setSpinNonce((n) => n + 1);
    setWinCells(payout > 0 ? cells : new Set());
    setJackpotHit(payout > 0 ? jp : null);

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        bet,
        payout,
        jp ? `Mystic Wishes BIG WIN ${displayMult}x` : `Mystic Wishes ${displayMult}x`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (!mountedRef.current) return;
    if (payout > 0) {
      setLastWin(payout);
      setBannerText(jp ? `WISH BONUS · ${formatInr(payout)} (${displayMult}×)!` : `WIN ${formatInr(payout)} (${displayMult}×)`);
      if (!muted) {
        if (displayMult >= 5) casinoAudio.playWinFanfare();
        else casinoAudio.playCashout();
      }
    } else {
      setBannerText('PLACE YOUR BETS!');
    }
    setSpinning(false);
    spinningRef.current = false;
  }, [bet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void spin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, spin, spinning, turbo]);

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#250b57] via-[#451789] to-[#14052b]">
        {/* Starry Arabian twilight ambient glow */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_10%,rgba(253,224,71,0.22),transparent_42%),radial-gradient(circle_at_82%_14%,rgba(56,189,248,0.24),transparent_46%)]" />

        {/* Arabian Crescent Moon Starry Skyline + Genie Header */}
        <div className="relative z-10 shrink-0 px-3 pt-2 pb-0">
          <div className="flex items-end justify-between px-2">
            <div className="flex items-center gap-2 pb-1">
              <span className="text-2xl drop-shadow-[0_0_12px_rgba(253,224,71,0.9)]">🌙</span>
              <div>
                <div className="text-[10px] font-black tracking-[0.18em] text-amber-200/90 uppercase">Arabian Palace</div>
                <div className="text-sm font-black tracking-wide bg-gradient-to-b from-amber-100 via-yellow-300 to-amber-500 bg-clip-text text-transparent drop-shadow">
                  MYSTIC WISHES
                </div>
              </div>
            </div>
            <div className="text-5xl leading-none -mb-2 drop-shadow-[0_4px_14px_rgba(56,189,248,0.8)]">
              🧞‍♂️
            </div>
          </div>

          {/* 3 JACKPOT TABS: MAJOR | GRAND | MINI */}
          <div className="grid grid-cols-3 items-end gap-1.5 mt-1">
            <div
              className={`rounded-t-xl border-2 border-b-0 border-amber-300/80 px-1.5 py-1 text-center bg-gradient-to-b from-[#065f46] to-[#022c22] shadow-md ${
                jackpotHit === 'MAJOR' ? 'ring-2 ring-yellow-300 pp-win-cell' : ''
              }`}
            >
              <div className="text-[9px] font-black tracking-wider text-emerald-300">MAJOR</div>
              <div className="text-[11px] font-black text-amber-200 font-mono-num">{formatInr(bet * 88)}</div>
            </div>
            <div
              className={`rounded-t-2xl border-2 border-b-0 border-amber-300 px-1.5 py-1.5 text-center bg-gradient-to-b from-[#b91c1c] via-[#991b1b] to-[#450a0a] shadow-[0_-4px_16px_rgba(251,191,36,0.28)] ${
                jackpotHit === 'GRAND' ? 'ring-2 ring-yellow-300 pp-win-cell' : ''
              }`}
            >
              <div className="text-[11px] font-black tracking-wider text-amber-300">GRAND</div>
              <div className="text-xs font-black text-white font-mono-num">{formatInr(bet * 888)}</div>
            </div>
            <div
              className={`rounded-t-xl border-2 border-b-0 border-amber-300/80 px-1.5 py-1 text-center bg-gradient-to-b from-[#0f766e] to-[#042f2e] shadow-md ${
                jackpotHit === 'MINI' ? 'ring-2 ring-yellow-300 pp-win-cell' : ''
              }`}
            >
              <div className="text-[9px] font-black tracking-wider text-cyan-200">MINI</div>
              <div className="text-[11px] font-black text-amber-200 font-mono-num">{formatInr(bet * 38)}</div>
            </div>
          </div>
        </div>

        {/* 3×3 ORNATE GOLDEN FRAME GRID */}
        <div className="relative z-10 flex-1 flex flex-col px-3 pb-1 gap-2 min-h-0">
          <div className="relative flex-1 min-h-[215px] rounded-b-2xl rounded-t-sm bg-gradient-to-b from-[#fef08a] via-[#d97706] to-[#78350f] p-[4px] shadow-[0_14px_34px_rgba(0,0,0,0.7)] flex">
            <div className="relative flex-1 rounded-b-xl bg-gradient-to-b from-[#170830] via-[#220d47] to-[#120624] p-1.5 grid grid-cols-3 grid-rows-3 gap-1.5 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/12 to-transparent z-10" />
              {grid.map((rowArr, r) =>
                rowArr.map((sym, c) => {
                  const isWin = winCells.has(`${r}-${c}`);
                  const motion = getPpCellMotion(spinning, isWin, c, r, spinNonce);
                  return (
                    <div
                      key={spinning ? `spin-${r}-${c}` : `settle-${r}-${c}-${spinNonce}`}
                      style={motion.style}
                      className={`rounded-lg ${motion.className} ${
                        isWin ? 'ring-2 ring-yellow-300 shadow-[0_0_18px_rgba(253,224,71,0.8)]' : ''
                      }`}
                    >
                      <MysticSymbolTile sym={sym} />
                    </div>
                  );
                })
              )}
              <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
            </div>
          </div>

          <div className="rounded-full bg-[#240a42]/95 border border-amber-300/75 py-1 text-center shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            <span className={`text-xs font-black tracking-wider uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
              {bannerText}
            </span>
          </div>

          <div className="py-0.5">
            <PragmaticSpinCluster
              spinning={spinning}
              bet={bet}
              onSpin={() => void spin()}
              onChangeBet={setBet}
              ringColorClass="from-[#7c3aed] via-[#5b21b6] to-[#2e1065] border-amber-300"
            />
          </div>
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={bet}
          studioLabel="FAT PANDA · MYSTIC WISHES"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="All symbols pay left to right across 5 fixed paylines on the 3×3 palace grid."
          columns={3}
          paytable={[
            { symbol: <MysticSymbolTile sym="LAMP" />, lines: [`3 - ${formatInr(bet * 15)}`] },
            { symbol: <MysticSymbolTile sym="PENDANT" />, lines: [`3 - ${formatInr(bet * 10)}`] },
            { symbol: <MysticSymbolTile sym="RING" />, lines: [`3 - ${formatInr(bet * 8)}`] },
            { symbol: <MysticSymbolTile sym="A" />, lines: [`3 - ${formatInr(bet * 4)}`] },
            { symbol: <MysticSymbolTile sym="K" />, lines: [`3 - ${formatInr(bet * 3)}`] },
            { symbol: <MysticSymbolTile sym="Q" />, lines: [`3 - ${formatInr(bet * 2)}`] },
          ]}
          specials={[
            {
              symbol: <MysticSymbolTile sym="WILD" />,
              text: `GENIE WILD substitutes for all symbols and pays ${formatInr(bet * 25)} for 3 on a line. Landing 2+ Genie WILDs can grant a random MINI (${formatInr(bet * 38)}), MAJOR (${formatInr(bet * 88)}), or GRAND (${formatInr(bet * 888)}) Wish Jackpot!`,
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 3. BEE KEEPER (Pragmatic Play — Exact Screenshot 014655 Staggered Hexagons!)
// ============================================================================
type BeeSymKind = 'KEEPER' | 'HONEY' | 'STRAWBERRY' | 'DAISY' | 'A' | 'K' | 'Q' | 'J' | '10';

interface BeeCell {
  kind: BeeSymKind;
  honeyMult?: number;
}

const HONEY_VALS = [2, 2, 5, 5, 10, 20, 50];

function randomBeeCell(): BeeCell {
  const r = Math.random();
  if (r < 0.06) return { kind: 'KEEPER' };
  if (r < 0.24) {
    return { kind: 'HONEY', honeyMult: HONEY_VALS[Math.floor(Math.random() * HONEY_VALS.length)] };
  }
  const pool: BeeSymKind[] = ['10', '10', 'J', 'J', 'Q', 'Q', 'K', 'K', 'A', 'DAISY', 'DAISY', 'STRAWBERRY'];
  return { kind: pool[Math.floor(Math.random() * pool.length)] };
}

const BeeHexCellArt: React.FC<{ cell: BeeCell; bet: number }> = ({ cell, bet }) => {
  if (cell.kind === 'KEEPER') {
    return (
      <div className="flex flex-col items-center justify-center leading-none">
        <span className="text-2xl drop-shadow">🧑‍🌾</span>
        <span className="mt-0.5 px-1.5 py-[1px] rounded bg-emerald-500 text-[8px] font-black text-white uppercase shadow">
          WILD
        </span>
      </div>
    );
  }
  if (cell.kind === 'HONEY') {
    return (
      <div className="flex flex-col items-center justify-center leading-none">
        <span className="text-2xl drop-shadow">🍯</span>
        <span className="mt-0.5 text-[9.5px] font-black text-amber-100 font-mono-num drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
          {formatInr(bet * (cell.honeyMult ?? 2))}
        </span>
      </div>
    );
  }
  if (cell.kind === 'STRAWBERRY') {
    return <span className="text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">🍓</span>;
  }
  if (cell.kind === 'DAISY') {
    return <span className="text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">🌼</span>;
  }
  return (
    <div className="scale-[0.82]">
      <GlossyCardLetter letter={cell.kind} palette="honey" />
    </div>
  );
};

export const PragmaticBeeKeeperGame: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [higherChance, setHigherChance] = useState<boolean>(false);
  const [cols, setCols] = useState<BeeCell[][]>(() => [
    [{ kind: '10' }, { kind: 'HONEY', honeyMult: 2 }, { kind: 'J' }],
    [{ kind: 'DAISY' }, { kind: 'J' }, { kind: 'K' }],
    [{ kind: 'DAISY' }, { kind: '10' }, { kind: 'STRAWBERRY' }],
    [{ kind: 'HONEY', honeyMult: 50 }, { kind: 'Q' }, { kind: 'DAISY' }],
    [{ kind: 'J' }, { kind: 'HONEY', honeyMult: 20 }, { kind: 'HONEY', honeyMult: 20 }],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState(0);
  const [spinNonce, setSpinNonce] = useState(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  const effectiveBet = higherChance ? Math.round(bet * 1.5 * 100) / 100 : bet;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const executeSpin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    const wagerNow = effectiveBet;

    if (playable < wagerNow) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setBannerText('BUZZING REELS...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, wagerNow);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const duration = turbo ? 360 : 720;
    const ticks = turbo ? 4 : 7;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, duration / ticks));
      if (!mountedRef.current) return;
      setCols(Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => randomBeeCell())));
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.05 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    let nextCols: BeeCell[][];

    if (outcome.isWin) {
      nextCols = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => randomBeeCell()));
      if (outcome.tier === 'five_x_plus') {
        nextCols[0][1] = { kind: 'HONEY', honeyMult: 2 };
        nextCols[2][1] = { kind: 'HONEY', honeyMult: 5 };
        nextCols[4][1] = { kind: 'KEEPER' };
      } else {
        const symPool: BeeSymKind[] = ['DAISY', 'A', 'K', 'Q', 'J'];
        const pick = symPool[Math.floor(Math.random() * symPool.length)];
        for (let c = 0; c < 3; c++) nextCols[c][1] = { kind: pick };
      }
    } else {
      nextCols = [
        [{ kind: '10' }, { kind: 'J' }, { kind: 'Q' }],
        [{ kind: 'K' }, { kind: 'A' }, { kind: 'DAISY' }],
        [{ kind: 'Q' }, { kind: '10' }, { kind: 'STRAWBERRY' }],
        [{ kind: 'HONEY', honeyMult: 2 }, { kind: 'J' }, { kind: 'K' }],
        [{ kind: 'A' }, { kind: 'Q' }, { kind: '10' }],
      ];
    }

    // Evaluate 3 horizontal rows left-to-right + Honey Jar Collector
    let totalMult = 0;
    const hitCells = new Set<string>();
    const symPay: Record<BeeSymKind, [number, number, number]> = {
      KEEPER: [5, 15, 50],
      STRAWBERRY: [2, 8, 25],
      DAISY: [1.5, 5, 15],
      A: [1, 3, 10],
      K: [0.8, 2.5, 8],
      Q: [0.6, 2, 6],
      J: [0.5, 1.5, 5],
      '10': [0.4, 1.2, 4],
      HONEY: [0, 0, 0],
    };

    for (let r = 0; r < 3; r++) {
      const rowSyms = [0, 1, 2, 3, 4].map((c) => nextCols[c][r].kind);
      const firstReal = rowSyms.find((k) => k !== 'KEEPER' && k !== 'HONEY');
      if (firstReal) {
        let matchLen = 0;
        for (let c = 0; c < 5; c++) {
          if (rowSyms[c] === firstReal || rowSyms[c] === 'KEEPER') matchLen++;
          else break;
        }
        if (matchLen >= 3) {
          totalMult += symPay[firstReal][matchLen - 3];
          for (let c = 0; c < matchLen; c++) hitCells.add(`${c}-${r}`);
        }
      }
    }

    // Beekeeper Collector collects ALL Honey Jars!
    const hasKeeper = nextCols.some((col) => col.some((cell) => cell.kind === 'KEEPER'));
    if (hasKeeper) {
      let honeySum = 0;
      nextCols.forEach((col, c) =>
        col.forEach((cell, r) => {
          if (cell.kind === 'HONEY') {
            honeySum += cell.honeyMult ?? 2;
            hitCells.add(`${c}-${r}`);
          } else if (cell.kind === 'KEEPER') {
            hitCells.add(`${c}-${r}`);
          }
        })
      );
      if (honeySum > 0) totalMult += honeySum;
    }

    const rawPayout = Math.round(wagerNow * totalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, wagerNow, outcome);
    const displayMult = wagerNow > 0 ? Math.round((payout / wagerNow) * 100) / 100 : 0;

    setCols(nextCols);
    setSpinNonce((n) => n + 1);
    setWinCells(payout > 0 ? hitCells : new Set());

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        wagerNow,
        payout,
        hasKeeper && payout > 0 ? `Bee Keeper Honey Collect ${displayMult}x` : `Bee Keeper ${displayMult}x`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (!mountedRef.current) return;
    if (payout > 0) {
      setLastWin(payout);
      setBannerText(
        hasKeeper
          ? `HONEY COLLECT ${formatInr(payout)} (${displayMult}×)!`
          : `WIN ${formatInr(payout)} (${displayMult}×)`
      );
      if (!muted) {
        if (displayMult >= 5) casinoAudio.playWinFanfare();
        else casinoAudio.playCashout();
      }
    } else {
      setBannerText('PLACE YOUR BETS!');
    }

    setSpinning(false);
    spinningRef.current = false;
  }, [effectiveBet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (spinning || !autoPlay) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void executeSpin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, executeSpin, spinning, turbo]);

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#0ea5e9] via-[#7dd3fc] to-[#3f6212]">
        {/* Warm golden sunbeam vignette */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_12%,rgba(254,240,138,0.45),transparent_50%),linear-gradient(180deg,transparent_62%,rgba(20,40,4,0.68)_100%)]" />

        {/* Meadow Header: Wooden Bee Keeper Sign + Smiling Beekeeper */}
        <div className="relative z-10 shrink-0 px-3 pt-1.5 flex items-end justify-between">
          <div className="rounded-xl bg-gradient-to-b from-[#9a3412] via-[#78350f] to-[#451a03] border-2 border-amber-300 px-3.5 py-1 shadow-[0_6px_16px_rgba(0,0,0,0.4)]">
            <div className="text-base font-black leading-none text-amber-300 drop-shadow-[0_2px_0_#451a03]">
              Bee Keeper
            </div>
          </div>
          <div className="flex items-center gap-1 pr-1">
            <span className="text-4xl leading-none drop-shadow-md">🧑‍🌾</span>
          </div>
        </div>

        {/* STAGGERED 5×3 GOLDEN HEXAGONAL HONEYCOMB GRID */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-2 py-1 min-h-0">
          <div className="relative grid grid-cols-5 gap-0.5 items-start py-2">
            {cols.map((colCells, cIdx) => {
              const isStaggered = cIdx % 2 === 1;
              return (
                <div
                  key={cIdx}
                  className={`flex flex-col gap-1 ${isStaggered ? 'mt-5' : ''}`}
                >
                  {colCells.map((cell, rIdx) => {
                    const isWin = winCells.has(`${cIdx}-${rIdx}`);
                    const isHoney = cell.kind === 'HONEY';
                    const motion = getPpCellMotion(spinning, isWin, cIdx, rIdx, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${rIdx}` : `settle-${rIdx}-${spinNonce}`}
                        style={{
                          clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                          ...motion.style,
                        }}
                        className={`aspect-[1.08/1] p-[2.5px] drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] ${motion.className} ${
                          isWin
                            ? 'bg-gradient-to-b from-yellow-100 via-amber-300 to-orange-500'
                            : 'bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#92400e]'
                        }`}
                      >
                        <div
                          style={{
                            clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                          }}
                          className={`w-full h-full flex items-center justify-center ${
                            isHoney
                              ? 'bg-gradient-to-b from-[#ea580c] via-[#c2410c] to-[#7c2d12]'
                              : 'bg-gradient-to-b from-[#25243c] to-[#151426]'
                          }`}
                        >
                          <BeeHexCellArt cell={cell} bet={bet} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
          </div>
        </div>

        {/* Status Banner */}
        <div className="relative z-10 shrink-0 text-center pb-1">
          <span className="px-3.5 py-0.5 rounded-full bg-black/55 border border-amber-300/40 text-xs font-black tracking-wide text-amber-200 uppercase shadow">
            {bannerText}
          </span>
        </div>

        {/* SUNFLOWER MEADOW CONSOLE: Higher Chance | Spin | Aviator Bee */}
        <div className="shrink-0 px-2.5 pb-1.5 flex items-center justify-between gap-2 bg-gradient-to-t from-[#1a2e05]/95 via-[#365314]/80 to-transparent pt-1">
          <div className="flex flex-col gap-1 w-[94px] shrink-0">
            <button
              type="button"
              disabled={spinning}
              onClick={() => {
                casinoAudio.playButtonClick();
                setHigherChance((h) => !h);
              }}
              className={`rounded-lg border-2 px-1.5 py-1.5 text-center leading-tight transition active:scale-95 ${
                higherChance
                  ? 'bg-emerald-700 border-yellow-300 text-white'
                  : 'bg-[#78350f]/90 border-amber-400 text-amber-100'
              }`}
            >
              <div className="text-[9px] font-black">BET {formatInr(effectiveBet)}</div>
              <div className="text-[8px] font-bold text-amber-200">
                2× BOOST: {higherChance ? 'ON' : 'OFF'}
              </div>
            </button>
          </div>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => void executeSpin()}
            onChangeBet={setBet}
            ringColorClass="from-[#1e293b] to-[#020617] border-amber-300"
            centerBadge={<span className="text-lg">🐝</span>}
          />

          <div className="w-[74px] shrink-0 flex flex-col items-center justify-end">
            <div className="text-4xl leading-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]">🐝</div>
            <div className="text-[10px] font-black text-amber-200 drop-shadow">🌻🍯🌻</div>
          </div>
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={effectiveBet}
          studioLabel="PRAGMATIC PLAY · BEE KEEPER"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="Match 3+ symbols left-to-right across the hexagonal honeycomb rows or collect Honey Jars with the Beekeeper WILD."
          columns={3}
          paytable={[
            { symbol: <span className="text-3xl">🍓</span>, lines: [`5 - ${formatInr(bet * 25)}`, `3 - ${formatInr(bet * 2)}`] },
            { symbol: <span className="text-3xl">🌼</span>, lines: [`5 - ${formatInr(bet * 15)}`, `3 - ${formatInr(bet * 1.5)}`] },
            { symbol: <GlossyCardLetter letter="A" palette="honey" />, lines: [`5 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 1)}`] },
            { symbol: <GlossyCardLetter letter="K" palette="honey" />, lines: [`5 - ${formatInr(bet * 8)}`, `3 - ${formatInr(bet * 0.8)}`] },
            { symbol: <GlossyCardLetter letter="Q" palette="honey" />, lines: [`5 - ${formatInr(bet * 6)}`, `3 - ${formatInr(bet * 0.6)}`] },
            { symbol: <GlossyCardLetter letter="J" palette="honey" />, lines: [`5 - ${formatInr(bet * 5)}`, `3 - ${formatInr(bet * 0.5)}`] },
          ]}
          specials={[
            {
              symbol: <span className="text-4xl">🧑‍🌾</span>,
              text: 'Beekeeper WILD substitutes for paying symbols AND instantly collects the ₹ cash value of every Honey Jar visible on the honeycomb grid!',
            },
            {
              symbol: <span className="text-4xl">🍯</span>,
              text: 'Honey Jar Money Symbols carry random instant prizes from 2× up to 50× your bet.',
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};
