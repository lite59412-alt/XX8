import React, { useCallback, useRef, useState } from 'react';
import { RotateCcw, Undo2, X } from 'lucide-react';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import {
  SpribeBottomBar,
  SpribeMenuModal,
  SpribeRulesModal,
  type SpribeHistoryEntry,
} from './SpribeSharedUi';

interface SpribeMiniRouletteGameProps {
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

// Exact 12-number Spribe Mini Roulette Wheel Order & Colors (Matches Screenshots 010530 & 010533!)
const WHEEL_POCKETS: { num: number; color: 'red' | 'black' }[] = [
  { num: 7, color: 'black' },
  { num: 3, color: 'red' },
  { num: 11, color: 'black' },
  { num: 1, color: 'red' },
  { num: 9, color: 'black' },
  { num: 5, color: 'red' },
  { num: 4, color: 'black' },
  { num: 10, color: 'red' },
  { num: 6, color: 'black' },
  { num: 12, color: 'red' },
  { num: 2, color: 'black' },
  { num: 8, color: 'red' },
];

const RED_SET = new Set([1, 3, 5, 8, 10, 12]);

const CHIPS = [
  { value: 10, label: '10', bg: 'bg-[#6b7280]', ring: 'border-[#d1d5db]' },
  { value: 100, label: '100', bg: 'bg-[#dc2626]', ring: 'border-[#fca5a5]' },
  { value: 200, label: '200', bg: 'bg-[#2563eb]', ring: 'border-[#93c5fd]' },
  { value: 500, label: '500', bg: 'bg-[#16a34a]', ring: 'border-[#86efac]' },
  { value: 1000, label: '1K', bg: 'bg-[#1f2937]', ring: 'border-[#9ca3af]' },
];

type BetSpotId =
  | `n_${number}`
  | 'low'
  | 'even'
  | 'black'
  | 'red'
  | 'odd'
  | 'high';

interface PlacedChip {
  spot: BetSpotId;
  amount: number;
}

function doesSpotWin(spot: BetSpotId, landed: number): { won: boolean; mult: number } {
  if (spot.startsWith('n_')) {
    const n = Number(spot.slice(2));
    return { won: n === landed, mult: 11.64 };
  }
  switch (spot) {
    case 'low':
      return { won: landed >= 1 && landed <= 6, mult: 1.94 };
    case 'high':
      return { won: landed >= 7 && landed <= 12, mult: 1.94 };
    case 'even':
      return { won: landed % 2 === 0, mult: 1.94 };
    case 'odd':
      return { won: landed % 2 === 1, mult: 1.94 };
    case 'red':
      return { won: RED_SET.has(landed), mult: 1.94 };
    case 'black':
      return { won: !RED_SET.has(landed), mult: 1.94 };
    default:
      return { won: false, mult: 0 };
  }
}

function formatChipValue(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}K`;
  return String(v);
}

export const SpribeMiniRouletteGame: React.FC<SpribeMiniRouletteGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [selectedChip, setSelectedChip] = useState<number>(10);
  const [chipStack, setChipStack] = useState<PlacedChip[]>([]);
  const [lastRoundChips, setLastRoundChips] = useState<PlacedChip[]>([]);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [wheelDeg, setWheelDeg] = useState<number>(0);
  const [ballDeg, setBallDeg] = useState<number>(285);
  const [landedNumber, setLandedNumber] = useState<number | null>(null);
  const [showPaytable, setShowPaytable] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [winToast, setWinToast] = useState<number | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [history, setHistory] = useState<SpribeHistoryEntry[]>([]);

  const wheelDegRef = useRef(0);
  const ballDegRef = useRef(285);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  const playSfx = useCallback(
    (fn: () => void) => {
      if (!muted) fn();
    },
    [muted]
  );

  // Aggregate bet totals per spot
  const spotTotals = chipStack.reduce<Record<string, number>>((acc, c) => {
    acc[c.spot] = (acc[c.spot] ?? 0) + c.amount;
    return acc;
  }, {});
  const totalBet = chipStack.reduce((sum, c) => sum + c.amount, 0);

  const placeChipOn = (spot: BetSpotId) => {
    if (spinning) return;
    setErrorMsg(null);
    if (totalBet + selectedChip > playable) {
      setErrorMsg('Not enough balance for this chip.');
      playSfx(() => casinoAudio.playLossThud());
      return;
    }
    playSfx(() => casinoAudio.playPegTick(1.25));
    setChipStack((prev) => [...prev, { spot, amount: selectedChip }]);
  };

  const handleBackUndo = () => {
    if (spinning || chipStack.length === 0) return;
    playSfx(() => casinoAudio.playButtonClick());
    setChipStack((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (spinning || chipStack.length === 0) return;
    playSfx(() => casinoAudio.playButtonClick());
    setChipStack([]);
  };

  const handleRebet = () => {
    if (spinning || lastRoundChips.length === 0) return;
    const sum = lastRoundChips.reduce((s, c) => s + c.amount, 0);
    if (sum > playable) {
      setErrorMsg('Insufficient balance to Rebet.');
      return;
    }
    playSfx(() => casinoAudio.playButtonClick());
    setChipStack([...lastRoundChips]);
  };

  const handleSpin = async () => {
    if (spinning) return;
    if (totalBet <= 0) {
      setErrorMsg('Tap any number or outside bet to place a chip first.');
      return;
    }
    if (playable < totalBet) {
      setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
      playSfx(() => casinoAudio.playLossThud());
      return;
    }

    casinoAudio.unlock();
    setErrorMsg(null);
    setWinToast(null);
    setLandedNumber(null);
    setSpinning(true);
    setLastRoundChips([...chipStack]);
    playSfx(() => casinoAudio.playButtonClick());

    try {
      const updated = await arcadeWager(gameId, gameName, totalBet);
      onWalletUpdated(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place bet.');
      setSpinning(false);
      return;
    }

    // Choose winning pocket index 0..11
    const winPocketIdx = Math.floor(Math.random() * 12);
    const winner = WHEEL_POCKETS[winPocketIdx];

    // Rotate wheel forward by ~3 full turns + subtle random stop angle
    const extraWheel = 360 * 3 + Math.floor(Math.random() * 360);
    const nextWheelDeg = wheelDegRef.current + extraWheel;
    wheelDegRef.current = nextWheelDeg;

    // Position golden ball inside exact center of winPocketIdx (each wedge = 30 deg, idx 0 centered at 0 deg top)
    const pocketWorldAngle = (nextWheelDeg + winPocketIdx * 30) % 360;
    const currentBallMod = ((ballDegRef.current % 360) + 360) % 360;
    const deltaToTarget = ((pocketWorldAngle - currentBallMod) % 360 + 360) % 360;
    const nextBallDeg = ballDegRef.current - 360 * 4 + deltaToTarget;
    ballDegRef.current = nextBallDeg;

    setWheelDeg(nextWheelDeg);
    setBallDeg(nextBallDeg);

    // Wheel tick audio cues
    for (let i = 0; i < 9; i++) {
      window.setTimeout(() => {
        playSfx(() => casinoAudio.playPegTick(1.0 + i * 0.04));
      }, i * 210);
    }

    await new Promise<void>((r) => window.setTimeout(r, 2350));

    setLandedNumber(winner.num);

    // Compute total payout across all placed chips
    let totalPayout = 0;
    for (const [spotKey, amt] of Object.entries(spotTotals)) {
      const res = doesSpotWin(spotKey as BetSpotId, winner.num);
      if (res.won) {
        totalPayout += amt * res.mult;
      }
    }
    totalPayout = Math.round(totalPayout * 100) / 100;

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        totalBet,
        totalPayout,
        `Mini Roulette · Landed ${winner.num} (${winner.color})`
      );
      onWalletUpdated(updated);
    } catch {
      // non-fatal
    }

    setHistory((prev) => [
      {
        id: Date.now(),
        time: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        bet: totalBet,
        win: totalPayout,
        detail: `Mini Roulette · #${winner.num} (${winner.color.toUpperCase()})`,
      },
      ...prev.slice(0, 19),
    ]);

    if (totalPayout > 0) {
      setWinToast(totalPayout);
      playSfx(() => (totalPayout >= totalBet * 5 ? casinoAudio.playWinFanfare() : casinoAudio.playCashout()));
      window.setTimeout(() => setWinToast(null), 2600);
    } else {
      playSfx(() => casinoAudio.playLossThud());
    }

    setSpinning(false);
  };

  const renderSpotChip = (spot: BetSpotId) => {
    const amt = spotTotals[spot];
    if (!amt) return null;
    return (
      <span className="pointer-events-none absolute inset-0 m-auto w-7 h-7 rounded-full bg-[#6b7280] border-2 border-dashed border-white text-white text-[9px] font-black font-mono-num flex items-center justify-center shadow-lg z-20">
        {formatChipValue(amt)}
      </span>
    );
  };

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#065222] via-[#076e2e] to-[#044d20]">
        {/* TOP: ROTATING 12-POCKET MINI ROULETTE WHEEL (Exact Screenshots 010530 & 010533) */}
        <div className="flex-1 flex flex-col items-center justify-center px-3 pt-2 pb-1">
          <div className="relative w-[224px] h-[224px] sm:w-[244px] sm:h-[244px] flex items-center justify-center">
            {/* Subtle outer shadow rim */}
            <div className="absolute inset-0 rounded-full shadow-[0_10px_28px_rgba(0,0,0,0.45)]" />

            {/* Rotating Wheel SVG */}
            <svg
              viewBox="0 0 240 240"
              className="w-full h-full will-change-transform"
              style={{
                transform: `rotate(${wheelDeg}deg)`,
                transition: spinning ? 'transform 2.25s cubic-bezier(0.14, 0.86, 0.22, 1)' : 'none',
              }}
            >
              <circle cx="120" cy="120" r="116" fill="#043f1a" />
              {WHEEL_POCKETS.map((p, idx) => {
                // Pocket idx centered at idx * 30 deg from 12 o'clock (-90 deg in math)
                const startRad = ((idx * 30 - 15 - 90) * Math.PI) / 180;
                const endRad = ((idx * 30 + 15 - 90) * Math.PI) / 180;
                const rOuter = 112;
                const rInner = 46;
                const x1 = 120 + rOuter * Math.cos(startRad);
                const y1 = 120 + rOuter * Math.sin(startRad);
                const x2 = 120 + rOuter * Math.cos(endRad);
                const y2 = 120 + rOuter * Math.sin(endRad);
                const x3 = 120 + rInner * Math.cos(endRad);
                const y3 = 120 + rInner * Math.sin(endRad);
                const x4 = 120 + rInner * Math.cos(startRad);
                const y4 = 120 + rInner * Math.sin(startRad);

                const isWinner = !spinning && landedNumber === p.num;
                const fillOuter = isWinner
                  ? '#f59e0b'
                  : p.color === 'red'
                  ? '#e11d2a'
                  : '#0b0d10';
                const fillInner = isWinner
                  ? '#d97706'
                  : p.color === 'red'
                  ? '#9e111b'
                  : '#040507';

                return (
                  <g key={p.num}>
                    <path
                      d={`M${x1},${y1} A${rOuter},${rOuter} 0 0,1 ${x2},${y2} L${x3},${y3} A${rInner},${rInner} 0 0,0 ${x4},${y4} Z`}
                      fill={fillOuter}
                    />
                    <path
                      d={`M${120 + 76 * Math.cos(startRad)},${120 + 76 * Math.sin(startRad)} A76,76 0 0,1 ${120 + 76 * Math.cos(endRad)},${120 + 76 * Math.sin(endRad)} L${x3},${y3} A${rInner},${rInner} 0 0,0 ${x4},${y4} Z`}
                      fill={fillInner}
                    />
                    <g transform={`rotate(${idx * 30} 120 120)`}>
                      <text
                        x="120"
                        y="29"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#ffffff"
                        fontSize="15"
                        fontWeight="900"
                      >
                        {p.num}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>

            {/* Orbiting Golden Roulette Ball */}
            <div
              className="pointer-events-none absolute inset-0 will-change-transform"
              style={{
                transform: `rotate(${ballDeg}deg)`,
                transition: spinning ? 'transform 2.25s cubic-bezier(0.16, 0.88, 0.24, 1)' : 'none',
              }}
            >
              <span className="absolute left-1/2 top-[26%] -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-600 shadow-[0_0_10px_#fde047]" />
            </div>

            {/* White Spribe 4-Spoke Center Hub */}
            <div className="pointer-events-none absolute w-[88px] h-[88px] rounded-full bg-[#f5edf2] shadow-[0_4px_14px_rgba(0,0,0,0.45)] flex items-center justify-center">
              <svg viewBox="0 0 64 64" className="w-11 h-11 text-black">
                <circle cx="32" cy="32" r="5.5" fill="currentColor" />
                <line x1="32" y1="14" x2="32" y2="50" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <line x1="14" y1="32" x2="50" y2="32" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <circle cx="32" cy="12" r="3.5" fill="currentColor" />
                <circle cx="32" cy="52" r="3.5" fill="currentColor" />
                <circle cx="12" cy="32" r="3.5" fill="currentColor" />
                <circle cx="52" cy="32" r="3.5" fill="currentColor" />
              </svg>
            </div>
          </div>
        </div>

        {/* MIDDLE: EXACT 3-ROW MINI ROULETTE BETTING TABLE (Exact Screenshot 010530) */}
        <div className="shrink-0 px-4 pb-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-white/90 px-0.5">
            <span>
              Bet:{' '}
              <span className="font-mono-num font-black text-white">{totalBet.toFixed(2)} INR</span>
            </span>
            <button
              type="button"
              onClick={() => setShowPaytable(true)}
              className="underline text-emerald-100 hover:text-white font-semibold"
            >
              Paytable
            </button>
          </div>

          <div className="rounded-lg border border-white/80 overflow-hidden bg-[#066329]">
            {/* Row 1: 2(B), 4(B), 6(B), 8(R), 10(R), 12(R) */}
            <div className="grid grid-cols-6 border-b border-white/75">
              {[2, 4, 6, 8, 10, 12].map((n) => {
                const isRed = RED_SET.has(n);
                const isWinNum = !spinning && landedNumber === n;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={spinning}
                    onClick={() => placeChipOn(`n_${n}`)}
                    className={`relative h-10 border-r last:border-r-0 border-white/75 flex items-center justify-center transition ${
                      isWinNum ? 'bg-white' : 'hover:bg-white/10'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-white shadow ${
                        isRed ? 'bg-[#dc2626]' : 'bg-[#090b0f]'
                      }`}
                    >
                      {n}
                    </span>
                    {renderSpotChip(`n_${n}`)}
                  </button>
                );
              })}
            </div>

            {/* Row 2: 1(R), 3(R), 5(R), 7(B), 9(B), 11(B) */}
            <div className="grid grid-cols-6 border-b border-white/75">
              {[1, 3, 5, 7, 9, 11].map((n) => {
                const isRed = RED_SET.has(n);
                const isWinNum = !spinning && landedNumber === n;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={spinning}
                    onClick={() => placeChipOn(`n_${n}`)}
                    className={`relative h-10 border-r last:border-r-0 border-white/75 flex items-center justify-center transition ${
                      isWinNum ? 'bg-white' : 'hover:bg-white/10'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-white shadow ${
                        isRed ? 'bg-[#dc2626]' : 'bg-[#090b0f]'
                      }`}
                    >
                      {n}
                    </span>
                    {renderSpotChip(`n_${n}`)}
                  </button>
                );
              })}
            </div>

            {/* Row 3: 1-6 | Even | Black | Red | Odd | 7-12 */}
            <div className="grid grid-cols-6">
              {(
                [
                  { id: 'low', label: '1-6' },
                  { id: 'even', label: 'Even' },
                  { id: 'black', label: 'black' },
                  { id: 'red', label: 'red' },
                  { id: 'odd', label: 'Odd' },
                  { id: 'high', label: '7-12' },
                ] as { id: BetSpotId; label: string }[]
              ).map((cell) => (
                <button
                  key={cell.id}
                  type="button"
                  disabled={spinning}
                  onClick={() => placeChipOn(cell.id)}
                  className="relative h-10 border-r last:border-r-0 border-white/75 flex items-center justify-center text-[11px] font-bold text-white hover:bg-white/10 transition"
                >
                  {cell.id === 'black' ? (
                    <span className="w-6 h-6 rounded-full bg-[#090b0f] border border-white/30 shadow" />
                  ) : cell.id === 'red' ? (
                    <span className="w-6 h-6 rounded-full bg-[#dc2626] border border-white/30 shadow" />
                  ) : (
                    <span>{cell.label}</span>
                  )}
                  {renderSpotChip(cell.id)}
                </button>
              ))}
            </div>
          </div>

          {/* Back / Clear / Rebet Action Pills */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={spinning || chipStack.length === 0}
                onClick={handleBackUndo}
                className="px-2.5 py-1 rounded-full bg-black/25 hover:bg-black/40 border border-white/25 text-[11px] font-bold text-white flex items-center gap-1 disabled:opacity-40"
              >
                <Undo2 className="w-3 h-3" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={spinning || chipStack.length === 0}
                onClick={handleClear}
                className="px-2.5 py-1 rounded-full bg-black/25 hover:bg-black/40 border border-white/25 text-[11px] font-bold text-white flex items-center gap-1 disabled:opacity-40"
              >
                <X className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>

            <button
              type="button"
              disabled={spinning || lastRoundChips.length === 0}
              onClick={handleRebet}
              className="px-3 py-1 rounded-full bg-black/25 hover:bg-black/40 border border-white/25 text-[11px] font-bold text-white flex items-center gap-1 disabled:opacity-40"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Rebet</span>
            </button>
          </div>
        </div>

        {/* BOTTOM: CHIPS SELECTOR (10, 100, 200, 500, 1K) + GREEN SPIN BUTTON */}
        <div className="shrink-0 px-3 py-2.5 bg-black/25 border-t border-white/15 space-y-1.5">
          {errorMsg && (
            <div className="rounded-lg bg-rose-950/85 border border-rose-400/60 px-2.5 py-1 text-[11px] font-bold text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-end gap-1.5">
                {CHIPS.map((c) => {
                  const active = selectedChip === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      disabled={spinning}
                      onClick={() => {
                        playSfx(() => casinoAudio.playPegTick(1.15));
                        setSelectedChip(c.value);
                      }}
                      className={`rounded-full border-2 border-dashed flex items-center justify-center font-black font-mono-num text-white shadow-md transition-all ${c.bg} ${c.ring} ${
                        active
                          ? 'w-11 h-11 text-xs -translate-y-1 ring-2 ring-white shadow-xl'
                          : 'w-9 h-9 text-[10px] opacity-85 hover:opacity-100'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] font-semibold text-emerald-200/75">1 = 1.00 INR</span>
            </div>

            {/* Glossy Green Circular Spin Button (Exact Screenshot 010530) */}
            <button
              type="button"
              disabled={spinning || totalBet <= 0}
              onClick={() => void handleSpin()}
              aria-label="Spin Roulette Wheel"
              className="w-14 h-14 shrink-0 rounded-full bg-gradient-to-b from-[#4da300] to-[#286100] border-2 border-black/75 shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_2px_2px_rgba(255,255,255,0.35)] flex items-center justify-center text-white active:scale-92 disabled:opacity-45 transition"
            >
              <RotateCcw className={`w-7 h-7 ${spinning ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <SpribeBottomBar
          gameLabel="MINI ROULETTE"
          balance={playable}
          lastWinToast={winToast}
          pillBgClass="bg-[#08632a]"
          onOpenRules={() => setShowRules(true)}
          onOpenMenu={() => setShowMenu(true)}
        />

        {/* Paytable Modal */}
        {showPaytable && (
          <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-2xl bg-[#202227] border border-white/15 shadow-2xl overflow-hidden text-white">
              <div className="px-4 py-3 bg-[#262930] border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider">PAYTABLE</span>
                <button
                  type="button"
                  onClick={() => setShowPaytable(false)}
                  className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                  <span className="text-slate-300">Single Number (1–12)</span>
                  <span className="font-black font-mono-num text-emerald-400">11.64x</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                  <span className="text-slate-300">Red / Black</span>
                  <span className="font-black font-mono-num text-emerald-400">1.94x</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                  <span className="text-slate-300">Even / Odd</span>
                  <span className="font-black font-mono-num text-emerald-400">1.94x</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-300">1–6 / 7–12</span>
                  <span className="font-black font-mono-num text-emerald-400">1.94x</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <SpribeRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          spec={{
            title: 'MINI ROULETTE',
            accentColor: '#22c55e',
            icon: <span className="text-xl">🎡</span>,
            introBullets: [
              'Mini Roulette is a game of chance with a rotating wheel of 12 numbers, each with red or black background;',
              'Player can make a bet on a single number (11.64x), group of numbers (1-6, 7-12), Even/Odd, or Red/Black (1.94x);',
              'Select a chip denomination (10, 100, 200, 500, 1K), place bets on the table, and tap the green spin button to start the round;',
              'Player wins if any selected number or combination matches the number hit by the golden ball.',
            ],
          }}
        />

        <SpribeMenuModal
          open={showMenu}
          muted={muted}
          history={history}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenRules={() => setShowRules(true)}
          onClose={() => setShowMenu(false)}
        />
      </div>
    </ArcadeShell>
  );
};
