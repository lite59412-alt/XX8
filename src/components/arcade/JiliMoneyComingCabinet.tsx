import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Coins,
  Info,
  Lock,
  Play,
  RotateCw,
  Settings,
  Sparkles,
  Square,
  X,
  Zap,
} from 'lucide-react';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import {
  ArcadeShell,
  arcadePayout,
  arcadeWager,
  type ArcadeGameCommonProps,
} from './ArcadeShell';
import { BetAmountControl, clampBet } from './BetAmountControl';
import { SmoothSlotReel, SmoothWinNumber } from './SmoothSlotReel';

export type MoneyComingVariant = 'classic' | 'expanded' | 'mc2';

interface JiliMoneyComingCabinetProps extends ArcadeGameCommonProps {
  variant: MoneyComingVariant;
}

type DigitToken = '' | '0' | '00' | '1' | '5' | '10' | 'SCATTER';
type SpecialToken = 'NONE' | '2X' | '5X' | '10X' | 'RESPIN' | 'WHEEL';

interface WheelSlice {
  label: string;
  mult: number; // multiplier of bet
  color: 'green' | 'gold' | 'red';
}

// Clockwise starting at 12 o'clock (exact JILI wheel arrangement)
const CLASSIC_SLICES: WheelSlice[] = [
  { label: '50', mult: 5, color: 'green' },
  { label: '200', mult: 20, color: 'gold' },
  { label: '2,000', mult: 200, color: 'red' },
  { label: '500', mult: 50, color: 'gold' },
  { label: '100', mult: 10, color: 'green' },
  { label: '300', mult: 30, color: 'gold' },
  { label: '150', mult: 15, color: 'green' },
  { label: '1,000', mult: 100, color: 'gold' },
];

const EXPANDED_SLICES: WheelSlice[] = [
  { label: '25', mult: 5, color: 'green' },
  { label: '100', mult: 20, color: 'gold' },
  { label: '1,000', mult: 200, color: 'red' },
  { label: '250', mult: 50, color: 'gold' },
  { label: '50', mult: 10, color: 'green' },
  { label: '150', mult: 30, color: 'gold' },
  { label: '75', mult: 15, color: 'green' },
  { label: '500', mult: 100, color: 'gold' },
];

const QUICK_BETS = [1, 3, 5, 10, 20, 50, 100, 500, 1000, 5000];
const SPIN_POOL: DigitToken[] = ['1', '5', '10', '0', '00', ''];
const SPECIAL_POOL: SpecialToken[] = ['2X', '5X', '10X', 'RESPIN', 'WHEEL', 'NONE'];

function formatWheelValue(val: number): string {
  if (val >= 100000) return `${Math.round(val / 1000)}K`;
  return Math.round(val).toLocaleString('en-IN');
}

function renderSpecialBadge(token: SpecialToken, size: 'sm' | 'md' = 'md') {
  if (token === 'NONE') return null;

  const sizeCls =
    size === 'sm'
      ? 'w-12 h-12 text-xs'
      : 'w-[66px] h-[66px] sm:w-[74px] sm:h-[74px] text-xl';

  if (token === '2X') {
    return (
      <div
        className={`${sizeCls} rounded-full flex flex-col items-center justify-center border-[3px] border-amber-300 shadow-[0_4px_14px_rgba(0,0,0,0.6),inset_0_2px_6px_rgba(255,255,255,0.45)]`}
        style={{ background: 'radial-gradient(circle at 35% 30%, #4ade80, #15803d 65%, #052e16 100%)' }}
      >
        <span className="font-black leading-none text-amber-200 drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
          2x
        </span>
        <span className="text-[8px] font-black tracking-wider text-white/95 uppercase mt-0.5">
          WIN
        </span>
      </div>
    );
  }
  if (token === '5X') {
    return (
      <div
        className={`${sizeCls} rounded-full flex flex-col items-center justify-center border-[3px] border-amber-300 shadow-[0_4px_14px_rgba(0,0,0,0.6),inset_0_2px_6px_rgba(255,255,255,0.45)]`}
        style={{ background: 'radial-gradient(circle at 35% 30%, #c084fc, #7e22ce 65%, #3b0764 100%)' }}
      >
        <span className="font-black leading-none text-amber-200 drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
          5x
        </span>
        <span className="text-[8px] font-black tracking-wider text-white/95 uppercase mt-0.5">
          WIN
        </span>
      </div>
    );
  }
  if (token === '10X') {
    return (
      <div
        className={`${sizeCls} rounded-full flex flex-col items-center justify-center border-[3px] border-yellow-200 shadow-[0_4px_16px_rgba(220,38,38,0.65),inset_0_2px_6px_rgba(255,255,255,0.5)]`}
        style={{ background: 'radial-gradient(circle at 35% 30%, #f87171, #dc2626 60%, #7f1d1d 100%)' }}
      >
        <span className="font-black leading-none text-yellow-200 drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
          10x
        </span>
        <span className="text-[8px] font-black tracking-wider text-amber-100 uppercase mt-0.5">
          WIN
        </span>
      </div>
    );
  }
  if (token === 'RESPIN') {
    return (
      <div
        className={`${sizeCls} rounded-full flex flex-col items-center justify-center border-[3px] border-sky-200 shadow-[0_4px_14px_rgba(14,165,233,0.6),inset_0_2px_6px_rgba(255,255,255,0.5)]`}
        style={{ background: 'radial-gradient(circle at 35% 30%, #38bdf8, #0284c7 65%, #0c4a6e 100%)' }}
      >
        <RotateCw className="w-4 h-4 text-yellow-200 mb-0.5 drop-shadow" />
        <span className="text-[9px] font-black tracking-tight text-white drop-shadow">
          RESPIN
        </span>
      </div>
    );
  }
  return (
    <div
      className={`${sizeCls} rounded-full flex flex-col items-center justify-center border-[3px] border-yellow-200 shadow-[0_4px_16px_rgba(250,204,21,0.7),inset_0_2px_8px_rgba(255,255,255,0.6)]`}
      style={{
        background:
          'conic-gradient(from 0deg, #16a34a, #facc15, #dc2626, #facc15, #16a34a, #facc15, #16a34a)',
      }}
    >
      <div className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border border-yellow-100 flex flex-col items-center justify-center shadow-inner">
        <span className="text-[9px] font-black text-red-950 leading-none">LUCKY</span>
        <span className="text-[8px] font-black text-red-900 leading-none mt-0.5">WHEEL</span>
      </div>
    </div>
  );
}

export const JiliMoneyComingCabinet: React.FC<JiliMoneyComingCabinetProps> = ({
  gameId,
  gameName,
  variant,
  wallet,
  onlinePlayers,
  winRatio = 45,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const defaultBet = variant === 'expanded' ? 3 : variant === 'mc2' ? 10 : 5;
  const [bet, setBet] = useState<number>(defaultBet);
  const [reels, setReels] = useState<[DigitToken, DigitToken, DigitToken]>(
    variant === 'expanded' ? ['1', '5', ''] : variant === 'mc2' ? ['10', '0', ''] : ['5', '0', '']
  );
  const [specialReel, setSpecialReel] = useState<SpecialToken>(
    variant === 'expanded' ? '5X' : '2X'
  );
  const [spinningCols, setSpinningCols] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinId, setSpinId] = useState(0);
  const [isWheelSpinning, setIsWheelSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [flapperTick, setFlapperTick] = useState(0);
  const [highlightedSliceIdx, setHighlightedSliceIdx] = useState<number | null>(null);
  const [lastWin, setLastWin] = useState<number>(0);
  const [bannerText, setBannerText] = useState<string>('');
  const [autoSpin, setAutoSpin] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [showBetModal, setShowBetModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const autoSpinRef = useRef(false);
  const betRef = useRef(bet);
  const turboRef = useRef(turbo);
  const wheelAngleRef = useRef(wheelAngle);

  betRef.current = bet;
  turboRef.current = turbo;
  autoSpinRef.current = autoSpin;
  wheelAngleRef.current = wheelAngle;

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const playableBalance = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  // Unlock logic matching exact screenshots
  const wheelUnlocked = variant === 'mc2' ? true : bet >= 5;
  const unlock2xRespin = bet >= 1;
  const unlock5x = bet >= 1;
  const unlock10x = bet >= 10;
  const unlockMc2Scatter = variant === 'mc2' && bet >= 50;

  const prevWheelUnlockedRef = useRef(wheelUnlocked);
  useEffect(() => {
    if (wheelUnlocked && !prevWheelUnlockedRef.current) {
      casinoAudio.playWheelUnlock();
      setBannerText('LUCKY WHEEL UNLOCKED!');
      schedule(() => setBannerText(''), 1800);
    }
    prevWheelUnlockedRef.current = wheelUnlocked;
  }, [wheelUnlocked, schedule]);

  const slices = useMemo(() => {
    const base = variant === 'expanded' ? EXPANDED_SLICES : CLASSIC_SLICES;
    const scaleRef = variant === 'expanded' ? 5 : 10;
    const effectiveBet = Math.max(bet, variant === 'mc2' ? 1 : 5);
    return base.map((s) => {
      const displayVal = Math.max(5, Math.round((s.mult * effectiveBet * scaleRef) / scaleRef));
      return {
        ...s,
        displayVal,
        formatted: formatWheelValue(displayVal),
      };
    });
  }, [variant, bet]);

  // Calibrated spin outcome engine (No free respins; normal wins up to 2x; >5x rare ~1 in 30 spins)
  const computeRoundOutcome = useCallback(
    (wager: number) => {
      const rolled = rollSpinCasinoOutcome(winRatio);

      if (!rolled.isWin) {
        const missPatterns: [DigitToken, DigitToken, DigitToken][] = [
          ['', '', ''],
          ['', '0', ''],
          ['0', '', ''],
          ['', '', '0'],
          ['0', '0', ''],
        ];
        const digits = missPatterns[Math.floor(Math.random() * missPatterns.length)];
        return {
          digits,
          special: 'NONE' as SpecialToken,
          finalWin: 0,
          specialMult: 1,
          triggerWheel: false,
        };
      }

      const finalWin = Math.round(wager * rolled.targetMult * 100) / 100;

      if (rolled.tier === 'five_x_plus') {
        const canWheel = variant === 'mc2' ? unlockMc2Scatter : wager >= 5;
        if (canWheel && Math.random() < 0.45) {
          return {
            digits: (variant === 'mc2' ? ['10', '0', 'SCATTER'] : ['5', '0', '']) as [
              DigitToken,
              DigitToken,
              DigitToken,
            ],
            special: 'WHEEL' as SpecialToken,
            finalWin,
            specialMult: 1,
            triggerWheel: true,
          };
        }
        return {
          digits: ['1', '0', ''] as [DigitToken, DigitToken, DigitToken],
          special: (unlock5x ? '5X' : '2X') as SpecialToken,
          finalWin,
          specialMult: unlock5x ? 5 : 2,
          triggerWheel: false,
        };
      }

      if (rolled.tier === 'two_x') {
        return {
          digits: ['1', '0', ''] as [DigitToken, DigitToken, DigitToken],
          special: (unlock2xRespin ? '2X' : 'NONE') as SpecialToken,
          finalWin,
          specialMult: unlock2xRespin ? 2 : 1,
          triggerWheel: false,
        };
      }

      return {
        digits: (rolled.targetMult >= 1 ? ['1', '0', ''] : ['', '5', '']) as [
          DigitToken,
          DigitToken,
          DigitToken,
        ],
        special: 'NONE' as SpecialToken,
        finalWin,
        specialMult: 1,
        triggerWheel: false,
      };
    },
    [winRatio, variant, unlock2xRespin, unlock5x, unlockMc2Scatter]
  );

  const runSpinRef = useRef<() => void>(() => {});

  const triggerLuckyWheelBonus = useCallback(
    (wager: number, reelWin: number) => {
      setIsWheelSpinning(true);
      setBannerText('LUCKY WHEEL BONUS!');
      casinoAudio.playWheelUnlock();

      // Weighted slice selection (favor realistic 5x–50x, rare 100x–200x)
      const weights = [26, 16, 3, 9, 20, 12, 11, 3];
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalWeight;
      let pickedIdx = 0;
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pickedIdx = i;
          break;
        }
      }

      // Slice i center is at i * 45 deg clockwise from 12 o'clock; to align under top pointer (0 deg),
      // rotate wheel to targetMod = (360 - pickedIdx * 45) % 360
      const targetMod = (360 - pickedIdx * 45) % 360;
      const currentAngle = wheelAngleRef.current;
      const currentMod = ((currentAngle % 360) + 360) % 360;
      const deltaMod = (targetMod - currentMod + 360) % 360;
      const extraSpins = 5 * 360;
      const finalAngle = currentAngle + extraSpins + deltaMod;

      setWheelAngle(finalAngle);

      // Peg ticks + physical flapper pointer bounce during smooth deceleration
      const tickCount = 26;
      for (let i = 0; i < tickCount; i++) {
        const progress = i / tickCount;
        const delayMs = Math.round(100 + Math.pow(progress, 2.25) * 3250);
        schedule(() => {
          setFlapperTick((t) => t + 1);
          casinoAudio.playPegTick(1.18 - progress * 0.3);
        }, delayMs);
      }

      schedule(async () => {
        const chosen = slices[pickedIdx];
        const grandTotal = Math.round(reelWin * 100) / 100;
        setHighlightedSliceIdx(pickedIdx);
        setLastWin(grandTotal);
        setBannerText(`WHEEL HIT ${formatINR(grandTotal)}!`);
        casinoAudio.playWinFanfare();
        try {
          const updated = await arcadePayout(
            gameId,
            gameName,
            wager,
            grandTotal,
            `Money Coming Wheel (${chosen.formatted})`,
            { returnStakeOnWin: true }
          );
          if (mountedRef.current) onWalletUpdated(updated);
        } catch {
          // ignore network hiccup
        }

        schedule(() => {
          setIsWheelSpinning(false);
          setIsSpinning(false);
          spinningRef.current = false;
          setHighlightedSliceIdx(null);
          if (autoSpinRef.current) {
            schedule(() => runSpinRef.current(), 650);
          }
        }, 1250);
      }, 3450);
    },
    [gameId, gameName, onWalletUpdated, schedule, slices]
  );

  const runSpin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();

    const wager = betRef.current;
    if (playableBalance < wager) {
      setAutoSpin(false);
      setErrorMsg('Insufficient balance. Tap Add to deposit.');
      casinoAudio.playLossThud();
      return;
    }

    setErrorMsg(null);
    setBannerText('');
    setLastWin(0);
    setHighlightedSliceIdx(null);
    spinningRef.current = true;
    setIsSpinning(true);
    setSpinId((id) => id + 1);
    setSpinningCols([true, true, true, true]);
    casinoAudio.playLeverPull();

    try {
      const afterWager = await arcadeWager(gameId, gameName, wager);
      if (!mountedRef.current) return;
      onWalletUpdated(afterWager);
    } catch (err) {
      spinningRef.current = false;
      setIsSpinning(false);
      setSpinningCols([false, false, false, false]);
      setAutoSpin(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place bet');
      return;
    }

    const outcome = computeRoundOutcome(wager);
    const fast = turboRef.current;
    const stopTimes = fast ? [300, 470, 640, 820] : [580, 900, 1220, 1580];

    // Pre-commit target symbols so each cylindrical drum lands seamlessly onto its exact outcome
    setReels(outcome.digits);
    setSpecialReel(outcome.special);

    // Stop cylindrical drums sequentially with staggered physical lock-in
    schedule(() => {
      casinoAudio.playReelStop(0);
      setSpinningCols((s) => [false, s[1], s[2], s[3]]);
    }, stopTimes[0]);

    schedule(() => {
      casinoAudio.playReelStop(1);
      setSpinningCols((s) => [s[0], false, s[2], s[3]]);
    }, stopTimes[1]);

    schedule(() => {
      casinoAudio.playReelStop(2);
      setSpinningCols((s) => [s[0], s[1], false, s[3]]);
    }, stopTimes[2]);

    schedule(async () => {
      casinoAudio.playReelStop(3);
      setSpinningCols([false, false, false, false]);

      const initialWin = outcome.finalWin;

      // Case 1: Rare >5x Lucky Wheel visual
      if (outcome.triggerWheel) {
        setLastWin(initialWin);
        triggerLuckyWheelBonus(wager, initialWin);
        return;
      }

      // Case 2: Standard payout / loss (No free respins)
      setLastWin(initialWin);
      if (initialWin > 0) {
        setBannerText(
          outcome.specialMult > 1
            ? `${outcome.specialMult}× BOOST • WIN ${formatINR(initialWin)}`
            : `WIN ${formatINR(initialWin)}`
        );
        casinoAudio.playWinFanfare();
      } else {
        casinoAudio.playLossThud();
      }

      try {
        const updated = await arcadePayout(
          gameId,
          gameName,
          wager,
          initialWin,
          initialWin > 0
            ? `Money Coming ${outcome.digits.filter(Boolean).join('')} × ${outcome.specialMult}x`
            : 'Money Coming Spin',
          { returnStakeOnWin: true }
        );
        if (mountedRef.current) onWalletUpdated(updated);
      } catch {
        // ignore
      }

      setIsSpinning(false);
      spinningRef.current = false;

      if (autoSpinRef.current) {
        schedule(() => runSpinRef.current(), fast ? 450 : 920);
      }
    }, stopTimes[3]);
  }, [
    computeRoundOutcome,
    gameId,
    gameName,
    onWalletUpdated,
    playableBalance,
    schedule,
    triggerLuckyWheelBonus,
  ]);

  useEffect(() => {
    runSpinRef.current = () => {
      void runSpin();
    };
  }, [runSpin]);

  const toggleAutoSpin = () => {
    casinoAudio.playButtonClick();
    setAutoSpin((prev) => {
      const next = !prev;
      if (next && !spinningRef.current) {
        schedule(() => runSpinRef.current(), 120);
      }
      return next;
    });
  };

  // Build SVG wedge paths for 8 slices (45 deg each, slice 0 centered at 12 o'clock = -90 deg)
  const wheelWedges = useMemo(() => {
    const cx = 150;
    const cy = 150;
    const r = 128;
    return slices.map((slice, idx) => {
      const startDeg = -90 - 22.5 + idx * 45;
      const endDeg = startDeg + 45;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const midDeg = idx * 45; // clockwise from 12 o'clock
      const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(
        2
      )} ${y2.toFixed(2)} Z`;

      const fillId =
        slice.color === 'red'
          ? 'url(#mcWedgeRed)'
          : slice.color === 'gold'
          ? 'url(#mcWedgeGold)'
          : 'url(#mcWedgeGreen)';
      const textColor = slice.color === 'gold' ? '#0b3b1e' : '#ffffff';
      const strokeColor = slice.color === 'gold' ? '#fef08a' : '#052e16';

      return { ...slice, idx, d, midDeg, fillId, textColor, strokeColor };
    });
  }, [slices]);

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
      {/* Checkered Crimson LED Mosaic Cabinet Backdrop */}
      <div
        className="flex-1 flex flex-col justify-between relative overflow-hidden px-2.5 pt-2 pb-3"
        style={{
          backgroundColor: '#3B0C07',
          backgroundImage: `
            radial-gradient(circle at 50% 28%, rgba(245, 158, 11, 0.2), transparent 62%),
            linear-gradient(90deg, rgba(145, 38, 18, 0.42) 50%, transparent 50%),
            linear-gradient(rgba(145, 38, 18, 0.42) 50%, transparent 50%)
          `,
          backgroundSize: '100% 100%, 10px 10px, 10px 10px',
        }}
      >
        {/* Left Floating JILI Side Tab */}
        <div
          className="absolute left-0 top-14 z-20 px-1 py-2.5 rounded-r-lg border-y border-r border-amber-400/70 bg-gradient-to-b from-[#5c2c0e] via-[#3a1608] to-[#5c2c0e] shadow-lg"
          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
        >
          <span className="text-[10px] font-black tracking-[0.2em] text-amber-300 drop-shadow">
            JILI
          </span>
        </div>

        {/* ============================================================
            1. TOP ARCHED GOLDEN CABINET + GIANT LUCKY WHEEL
           ============================================================ */}
        <div className="relative mx-auto w-full max-w-[390px] pt-1">
          {/* Outer Arched Gold Cabinet Frame */}
          <div
            className="relative rounded-t-[135px] rounded-b-xl p-[5px] shadow-[0_12px_30px_rgba(0,0,0,0.75)]"
            style={{
              background:
                'linear-gradient(180deg, #fef08a 0%, #f59e0b 28%, #92400e 65%, #fde047 100%)',
            }}
          >
            {/* Diamond-Tufted Emerald Quilted Leather Backing */}
            <div
              className="relative rounded-t-[130px] rounded-b-lg pt-3 pb-5 px-3 flex flex-col items-center overflow-hidden"
              style={{
                backgroundColor: '#054a1f',
                backgroundImage: `
                  repeating-linear-gradient(45deg, rgba(22, 163, 74, 0.42) 0px, rgba(22, 163, 74, 0.42) 1px, transparent 1px, transparent 22px),
                  repeating-linear-gradient(-45deg, rgba(3, 35, 14, 0.55) 0px, rgba(3, 35, 14, 0.55) 2px, transparent 2px, transparent 22px),
                  radial-gradient(circle at 50% 45%, #16a34a 0%, #064e23 68%, #022410 100%)
                `,
              }}
            >
              {/* Top 12-o'clock Emerald & Gold $ Pointer with physical peg-bounce */}
              <div className="absolute top-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
                <div
                  key={`mc-flap-${flapperTick}`}
                  className={`w-10 h-9 flex items-start justify-center pt-1 shadow-[0_4px_10px_rgba(0,0,0,0.65)] ${
                    flapperTick > 0 ? 'animate-flapper-kick' : ''
                  }`}
                  style={{
                    clipPath: 'polygon(50% 100%, 0% 18%, 22% 0%, 78% 0%, 100% 18%)',
                    background: 'linear-gradient(180deg, #fde047 0%, #ca8a04 100%)',
                  }}
                >
                  <div
                    className="w-7 h-6 flex items-center justify-center"
                    style={{
                      clipPath: 'polygon(50% 100%, 0% 14%, 20% 0%, 80% 0%, 100% 14%)',
                      background: 'linear-gradient(180deg, #4ade80, #15803d)',
                    }}
                  >
                    <span className="text-[12px] font-black text-emerald-950 -mt-1">$</span>
                  </div>
                </div>
              </div>

              {/* Rotating 8-Wedge SVG Lucky Wheel */}
              <div className="relative w-[228px] h-[228px] sm:w-[254px] sm:h-[254px] mt-1">
                {/* Outer Static Beveled Dark-Green + Gold Stud Rim */}
                <div
                  className="absolute inset-0 rounded-full p-[6px] shadow-[0_8px_22px_rgba(0,0,0,0.75)]"
                  style={{
                    background:
                      'linear-gradient(145deg, #fef08a 0%, #b45309 45%, #facc15 75%, #78350f 100%)',
                  }}
                >
                  <div className="w-full h-full rounded-full bg-[#093616] p-[5px] relative shadow-inner">
                    {/* 8 Golden Rivet Studs */}
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                      <div
                        key={deg}
                        className="absolute w-2 h-2 bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-700 rotate-45 z-20 shadow"
                        style={{
                          top: '50%',
                          left: '50%',
                          transform: `translate(-50%, -50%) rotate(${deg}deg) translateY(-104px)`,
                        }}
                      />
                    ))}

                    {/* Rotating Wheel SVG with realistic weighted inertia */}
                    <motion.div
                      className="w-full h-full rounded-full overflow-hidden will-change-transform"
                      animate={{ rotate: wheelAngle }}
                      transition={{
                        duration: isWheelSpinning ? 3.55 : 0.45,
                        ease: isWheelSpinning ? [0.07, 0.88, 0.14, 1] : [0.22, 1, 0.36, 1],
                      }}
                    >
                      <svg viewBox="0 0 300 300" className="w-full h-full">
                        <defs>
                          <radialGradient id="mcWedgeGreen" cx="50%" cy="50%" r="55%">
                            <stop offset="0%" stopColor="#4ade80" />
                            <stop offset="65%" stopColor="#15803d" />
                            <stop offset="100%" stopColor="#053816" />
                          </radialGradient>
                          <radialGradient id="mcWedgeGold" cx="50%" cy="50%" r="55%">
                            <stop offset="0%" stopColor="#fef9c3" />
                            <stop offset="55%" stopColor="#facc15" />
                            <stop offset="100%" stopColor="#ca8a04" />
                          </radialGradient>
                          <radialGradient id="mcWedgeRed" cx="50%" cy="50%" r="55%">
                            <stop offset="0%" stopColor="#ef4444" />
                            <stop offset="60%" stopColor="#b91c1c" />
                            <stop offset="100%" stopColor="#450a0a" />
                          </radialGradient>
                        </defs>

                        {wheelWedges.map((w) => (
                          <g key={w.idx}>
                            <path
                              d={w.d}
                              fill={w.fillId}
                              stroke="#fef08a"
                              strokeWidth="2.2"
                              opacity={
                                highlightedSliceIdx !== null && highlightedSliceIdx !== w.idx
                                  ? 0.55
                                  : 1
                              }
                            />
                            <g transform={`rotate(${w.midDeg} 150 150)`}>
                              <text
                                x="150"
                                y="64"
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fill={w.textColor}
                                stroke={w.strokeColor}
                                strokeWidth="1"
                                paintOrder="stroke"
                                fontSize={w.formatted.length > 4 ? '18' : '21'}
                                fontWeight="900"
                                fontFamily="ui-sans-serif, system-ui, sans-serif"
                              >
                                {w.formatted}
                              </text>
                            </g>
                          </g>
                        ))}
                      </svg>
                    </motion.div>

                    {/* Center Metallic Gold $ Medallion */}
                    <div
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[3px] shadow-[0_4px_16px_rgba(0,0,0,0.8)] z-20"
                      style={{
                        background:
                          'linear-gradient(145deg, #fef9c3 0%, #f59e0b 50%, #78350f 100%)',
                      }}
                    >
                      <div
                        className="w-full h-full rounded-full flex items-center justify-center border-2 border-yellow-200/80"
                        style={{
                          background:
                            'radial-gradient(circle at 35% 30%, #fef08a, #d97706 70%, #78350f 100%)',
                        }}
                      >
                        <span className="text-3xl font-black text-amber-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]">
                          $
                        </span>
                      </div>
                    </div>

                    {/* Golden Crossed Chains Lock Overlay (when bet < 5 in classic / expanded) */}
                    <AnimatePresence>
                      {!wheelUnlocked && (
                        <motion.button
                          type="button"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, scale: 1.08 }}
                          onClick={() => {
                            if (isSpinning) return;
                            casinoAudio.playButtonClick();
                            setBet(5);
                          }}
                          className="absolute inset-0 z-30 rounded-full flex flex-col items-center justify-center overflow-hidden cursor-pointer group"
                        >
                          {/* Crossed Golden Chains SVG */}
                          <svg
                            viewBox="0 0 220 220"
                            className="absolute inset-0 w-full h-full pointer-events-none"
                          >
                            <defs>
                              <linearGradient id="goldChainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#fef08a" />
                                <stop offset="50%" stopColor="#f59e0b" />
                                <stop offset="100%" stopColor="#92400e" />
                              </linearGradient>
                            </defs>
                            {/* Diagonal chain 1 */}
                            <line
                              x1="28"
                              y1="28"
                              x2="192"
                              y2="192"
                              stroke="#451a03"
                              strokeWidth="12"
                              strokeLinecap="round"
                            />
                            <line
                              x1="28"
                              y1="28"
                              x2="192"
                              y2="192"
                              stroke="url(#goldChainGrad)"
                              strokeWidth="7"
                              strokeDasharray="10 6"
                              strokeLinecap="round"
                            />
                            {/* Diagonal chain 2 */}
                            <line
                              x1="192"
                              y1="28"
                              x2="28"
                              y2="192"
                              stroke="#451a03"
                              strokeWidth="12"
                              strokeLinecap="round"
                            />
                            <line
                              x1="192"
                              y1="28"
                              x2="28"
                              y2="192"
                              stroke="url(#goldChainGrad)"
                              strokeWidth="7"
                              strokeDasharray="10 6"
                              strokeLinecap="round"
                            />
                          </svg>

                          {/* Dark Translucent Frosted Unlock Plate */}
                          <div className="relative z-10 w-[96%] py-1.5 px-2 bg-gradient-to-r from-black/30 via-black/80 to-black/30 border-y border-amber-300/75 text-center backdrop-blur-[1px] group-hover:via-black/90 transition">
                            <div className="flex items-center justify-center gap-1 text-[13px] sm:text-sm font-black text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
                              <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              <span>Bet 5 Up Game</span>
                            </div>
                            <div className="text-[11px] sm:text-xs font-extrabold text-amber-200 drop-shadow">
                              To unlock Lucky Wheel
                            </div>
                          </div>
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Edition Logo Overlay at Bottom of Wheel Arch */}
              <div className="relative z-30 -mt-3 flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <span
                    className="text-xl sm:text-2xl font-black italic tracking-tight text-transparent bg-clip-text drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]"
                    style={{
                      backgroundImage:
                        'linear-gradient(180deg, #fff7ad 0%, #f59e0b 45%, #dc2626 100%)',
                      WebkitTextStroke: '0.8px #fef08a',
                    }}
                  >
                    Money Coming
                  </span>
                  {variant === 'mc2' && (
                    <span
                      className="text-2xl sm:text-3xl font-black italic text-yellow-300 drop-shadow-[0_2px_4px_rgba(180,83,9,0.95)]"
                      style={{ WebkitTextStroke: '1px #78350f' }}
                    >
                      2
                    </span>
                  )}
                </div>

                {variant === 'expanded' && (
                  <div className="mt-0.5 px-3 py-0.5 rounded-full bg-gradient-to-b from-fuchsia-500 via-purple-600 to-indigo-800 border border-pink-200/80 shadow-md">
                    <span className="text-[9px] font-black tracking-[0.14em] text-white uppercase">
                      EXPANDED BETS
                    </span>
                  </div>
                )}
              </div>

              {/* Right-Side Gold (i) Info Button */}
              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setShowInfoModal(true);
                }}
                aria-label="Game Rules & Paytable"
                className="absolute bottom-2 right-2 z-30 w-7 h-7 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border-2 border-yellow-100 text-amber-950 flex items-center justify-center shadow-md active:scale-95"
              >
                <Info className="w-4 h-4 stroke-[2.6]" />
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================
            2. MIDDLE FEATURE UNLOCK BANNER STRIP
           ============================================================ */}
        <div className="mx-auto w-full max-w-[390px] mt-1.5 rounded-lg p-[2px] bg-gradient-to-b from-amber-300 via-amber-600 to-yellow-300 shadow-lg">
          <div className="rounded-[6px] bg-gradient-to-b from-[#6e120d] via-[#4a0b07] to-[#2e0604] px-2 py-1.5 flex items-center gap-2">
            <div className="flex-1 space-y-1">
              {variant === 'classic' && (
                <>
                  <div
                    className={`flex items-center justify-between px-2 py-1 rounded border transition ${
                      unlock2xRespin
                        ? 'bg-gradient-to-r from-[#522706] via-[#7c3d0c] to-[#522706] border-amber-400/80'
                        : 'bg-black/45 border-white/10 opacity-60'
                    }`}
                  >
                    <span className="text-[11px] font-black text-white">
                      Bet <span className="text-amber-300">1</span> unlock
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 border border-amber-300 text-[9px] font-black text-amber-100">
                        2x
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-purple-600 border border-amber-300 text-[9px] font-black text-amber-100">
                        5x
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-600 border border-sky-200 text-[8px] font-black text-white">
                        RESPIN
                      </span>
                    </div>
                  </div>
                  <div
                    className={`flex items-center justify-between px-2 py-1 rounded border transition ${
                      unlock10x
                        ? 'bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#78350f] border-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.35)]'
                        : 'bg-black/45 border-white/10 opacity-65'
                    }`}
                  >
                    <span className="text-[11px] font-black text-white">
                      Bet <span className="text-yellow-300">10</span> unlock
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-red-600 border border-yellow-200 text-[9px] font-black text-yellow-200">
                      10x
                    </span>
                  </div>
                </>
              )}

              {variant === 'expanded' && (
                <>
                  <div
                    className={`flex items-center justify-between px-2 py-1 rounded border transition ${
                      unlock5x
                        ? 'bg-gradient-to-r from-[#522706] via-[#7c3d0c] to-[#522706] border-amber-400/80'
                        : 'bg-black/45 border-white/10 opacity-60'
                    }`}
                  >
                    <span className="text-[11px] font-black text-white">
                      Bet <span className="text-amber-300">1</span> unlock
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-600 border border-amber-300 text-[9px] font-black text-amber-100">
                      5x
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1 rounded border bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#78350f] border-yellow-300 shadow-[0_0_8px_rgba(250,204,21,0.28)]">
                    <span className="text-[11px] font-black text-white">
                      Bet <span className="text-yellow-200">0.1</span> unlock
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 border border-amber-300 text-[9px] font-black text-amber-100">
                        2x
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-600 border border-sky-200 text-[8px] font-black text-white">
                        RESPIN
                      </span>
                    </div>
                  </div>
                </>
              )}

              {variant === 'mc2' && (
                <>
                  <div
                    className={`flex items-center justify-between px-2 py-1 rounded border transition ${
                      unlockMc2Scatter
                        ? 'bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#78350f] border-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.35)]'
                        : 'bg-black/45 border-amber-500/35 opacity-80'
                    }`}
                  >
                    <span className="text-[11px] font-black text-white">
                      Bet <span className="text-yellow-300">50</span> unlock
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 border border-yellow-200 text-[8px] font-black text-white tracking-wider">
                      SCATTER
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between px-2 py-1 rounded border transition ${
                      unlock10x
                        ? 'bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#78350f] border-yellow-300'
                        : 'bg-black/45 border-white/10 opacity-65'
                    }`}
                  >
                    <span className="text-[11px] font-black text-white">
                      Bet <span className="text-yellow-300">10</span> unlock
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-700 border border-yellow-300 text-[9px] font-black text-yellow-200">
                      10x
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* MC2 Right-Side UP WIN Badge */}
            {variant === 'mc2' && (
              <div className="shrink-0 w-[68px] h-[54px] rounded-xl bg-gradient-to-b from-fuchsia-600 via-purple-700 to-indigo-900 border-2 border-amber-300 flex flex-col items-center justify-center shadow-[0_0_14px_rgba(192,38,211,0.55)]">
                <span className="text-[11px] font-black leading-none text-yellow-300 drop-shadow">
                  ▲ UP
                </span>
                <span className="text-[12px] font-black leading-none text-white drop-shadow mt-0.5">
                  WIN
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ============================================================
            3. 3 METALLIC EMERALD DIGIT REELS + 4TH CHAMPAGNE GOLD REEL
           ============================================================ */}
        <div className="mx-auto w-full max-w-[390px] mt-1.5 relative">
          {/* Ornate Gold Frame around Reels */}
          <div
            className="rounded-xl p-[4px] shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
            style={{
              background:
                'linear-gradient(180deg, #fef08a 0%, #d97706 48%, #78350f 65%, #facc15 100%)',
            }}
          >
            <div className="grid grid-cols-4 gap-[3px] bg-[#2a1404] rounded-[8px] overflow-hidden h-[112px] sm:h-[124px] relative">
              {/* Center Payline Subtle Laser */}
              <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-yellow-300/20 z-10" />

              {/* 3 Emerald-Green Cylindrical Digit Drums — 60fps Continuous Smooth Scrolling */}
              {reels.map((digit, colIdx) => {
                const isColSpin = spinningCols[colIdx];
                return (
                  <div
                    key={colIdx}
                    className="relative overflow-hidden border-r border-amber-400/50 h-full"
                    style={{
                      background:
                        'linear-gradient(180deg, #03220f 0%, #0d6832 16%, #22c55e 43%, #4ade80 50%, #16a34a 60%, #094a22 86%, #021a0b 100%)',
                    }}
                  >
                    <SmoothSlotReel
                      items={[digit]}
                      pool={SPIN_POOL}
                      spinning={isColSpin}
                      spinId={spinId}
                      visibleRows={1}
                      peekNeighbors
                      cellsPerSecond={turbo ? 24 : 17.5 + colIdx * 1.1}
                      className="w-full h-full"
                      renderCell={(tok) =>
                        tok === 'SCATTER' ? (
                          <div className="px-2 py-1 rounded-full bg-gradient-to-b from-fuchsia-500 to-purple-800 border-2 border-yellow-300 shadow-lg">
                            <span className="text-[11px] font-black text-yellow-200 tracking-wide">
                              WIN
                            </span>
                          </div>
                        ) : tok === '' ? (
                          <div className="w-7 h-1.5 rounded-full bg-emerald-950/35 shadow-inner" />
                        ) : (
                          <span
                            className="font-black font-mono-num tracking-tighter leading-none select-none"
                            style={{
                              fontSize: tok.length >= 2 ? '2.25rem' : '2.95rem',
                              background:
                                'linear-gradient(180deg, #fffbeb 0%, #fde047 38%, #f59e0b 70%, #92400e 100%)',
                              WebkitBackgroundClip: 'text',
                              WebkitTextFillColor: 'transparent',
                              filter: 'drop-shadow(0px 3px 2px rgba(0, 0, 0, 0.78))',
                            }}
                          >
                            {tok}
                          </span>
                        )
                      }
                    />

                    {/* Cylindrical Glossy Top/Bottom Curved Drum Shadow */}
                    <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_18px_18px_rgba(0,0,0,0.6),inset_0_-18px_18px_rgba(0,0,0,0.65)]" />
                  </div>
                );
              })}

              {/* 4th Champagne-Gold Special Multiplier / Wheel Drum — 60fps Continuous Smooth Scrolling */}
              <div
                className="relative overflow-hidden border-l-[3px] border-amber-300 h-full"
                style={{
                  background:
                    'linear-gradient(180deg, #543a08 0%, #b4831f 18%, #fef08a 46%, #fffbeb 52%, #d97706 76%, #452f06 100%)',
                }}
              >
                <SmoothSlotReel
                  items={[specialReel]}
                  pool={SPECIAL_POOL}
                  spinning={spinningCols[3]}
                  spinId={spinId}
                  visibleRows={1}
                  peekNeighbors
                  cellsPerSecond={turbo ? 25 : 19}
                  className="w-full h-full"
                  renderCell={(tok) => renderSpecialBadge(tok, 'md')}
                />
                <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_18px_18px_rgba(0,0,0,0.48),inset_0_-18px_18px_rgba(0,0,0,0.58)]" />
              </div>
            </div>
          </div>

          {/* Floating Status / Big Win Ribbon */}
          <AnimatePresence>
            {(bannerText || errorMsg) && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-1.5 text-center"
              >
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-black tracking-wide shadow ${
                    errorMsg
                      ? 'bg-red-950/90 border border-red-400/60 text-red-200'
                      : 'bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-600 text-red-950 border border-yellow-100'
                  }`}
                >
                  {!errorMsg && <Sparkles className="w-3.5 h-3.5" />}
                  {errorMsg || bannerText}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ============================================================
            4. AUTHENTIC JILI BOTTOM CONTROL DECK
           ============================================================ */}
        <div className="mx-auto w-full max-w-[390px] pt-1.5">
          {/* WIN Display */}
          <div className="flex items-center justify-center gap-3 mb-2">
            <span className="text-sm font-black tracking-wider text-amber-400 drop-shadow">
              WIN
            </span>
            <SmoothWinNumber
              value={lastWin}
              formatter={formatINR}
              className="text-lg font-black font-mono-num text-white drop-shadow"
            />
          </div>

          {/* 5 Tactile Circular Controls */}
          <div className="flex items-center justify-between px-2">
            {/* 1. Settings / Paytable */}
            <button
              type="button"
              onClick={() => {
                casinoAudio.playButtonClick();
                setShowInfoModal(true);
              }}
              aria-label="Paytable & Settings"
              className="w-11 h-11 rounded-full bg-gradient-to-b from-[#a86a24] via-[#7c4814] to-[#4a2809] border-2 border-amber-300/70 shadow-[0_4px_10px_rgba(0,0,0,0.65)] flex items-center justify-center text-amber-100 active:scale-95 transition"
            >
              <Settings className="w-5 h-5" />
            </button>

            {/* 2. Bet Coins Selector */}
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => {
                casinoAudio.playButtonClick();
                setShowBetModal(true);
              }}
              className="flex flex-col items-center active:scale-95 transition disabled:opacity-55"
            >
              <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#a86a24] via-[#7c4814] to-[#4a2809] border-2 border-amber-300/80 shadow-[0_4px_10px_rgba(0,0,0,0.65)] flex items-center justify-center text-amber-200">
                <Coins className="w-5 h-5" />
              </div>
              <span className="mt-0.5 text-[11px] font-black font-mono-num text-amber-100 drop-shadow">
                Bet ₹{bet}
              </span>
            </button>

            {/* 3. Large Center Glossy 3D Emerald JILI Spin Button */}
            <button
              type="button"
              disabled={isSpinning || isWheelSpinning}
              onClick={() => void runSpin()}
              aria-label="Spin"
              className="relative w-[78px] h-[78px] rounded-full p-[4px] shadow-[0_8px_22px_rgba(0,0,0,0.85),0_0_20px_rgba(34,197,94,0.45)] active:scale-95 transition disabled:opacity-75"
              style={{
                background:
                  'linear-gradient(180deg, #fef08a 0%, #ca8a04 55%, #713f12 100%)',
              }}
            >
              <div
                className="w-full h-full rounded-full flex flex-col items-center justify-center relative overflow-hidden border-2 border-emerald-200/80"
                style={{
                  background:
                    'radial-gradient(circle at 35% 25%, #86efac 0%, #22c55e 42%, #15803d 80%, #052e16 100%)',
                }}
              >
                {/* Glossy top sheen */}
                <div className="absolute top-1 left-3 right-3 h-4 rounded-full bg-white/30 blur-[1px] pointer-events-none" />
                <RotateCw
                  className={`w-11 h-11 text-lime-200/50 absolute ${
                    isSpinning ? 'animate-spin' : ''
                  }`}
                />
                <span className="relative z-10 text-base font-black tracking-wider text-yellow-300 drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
                  JILI
                </span>
              </div>
            </button>

            {/* 4. Auto-Spin */}
            <button
              type="button"
              onClick={toggleAutoSpin}
              aria-label="Auto Spin"
              className={`w-11 h-11 rounded-full border-2 shadow-[0_4px_10px_rgba(0,0,0,0.65)] flex items-center justify-center active:scale-95 transition ${
                autoSpin
                  ? 'bg-gradient-to-b from-emerald-400 to-emerald-700 border-yellow-200 text-white shadow-[0_0_14px_rgba(52,211,153,0.75)]'
                  : 'bg-gradient-to-b from-[#a86a24] via-[#7c4814] to-[#4a2809] border-amber-300/70 text-amber-100'
              }`}
            >
              {autoSpin ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            {/* 5. Turbo Lightning */}
            <button
              type="button"
              onClick={() => {
                casinoAudio.playButtonClick();
                setTurbo((t) => !t);
              }}
              aria-label="Turbo Spin"
              className={`w-11 h-11 rounded-full border-2 shadow-[0_4px_10px_rgba(0,0,0,0.65)] flex items-center justify-center active:scale-95 transition ${
                turbo
                  ? 'bg-gradient-to-b from-yellow-300 to-amber-600 border-white text-red-950 shadow-[0_0_14px_rgba(250,204,21,0.85)]'
                  : 'bg-gradient-to-b from-[#a86a24] via-[#7c4814] to-[#4a2809] border-amber-300/70 text-amber-200'
              }`}
            >
              <Zap className="w-5 h-5 fill-current" />
            </button>
          </div>

          {/* Bottom Balance Line */}
          <div className="mt-2 flex items-center justify-center gap-2 text-xs font-black font-mono-num">
            <span className="text-amber-300">Balance</span>
            <span className="text-white">{formatINR(playableBalance)}</span>
          </div>
        </div>

        {/* ============================================================
            BET SELECTOR MODAL
           ============================================================ */}
        <AnimatePresence>
          {showBetModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
              onClick={() => setShowBetModal(false)}
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[420px] rounded-2xl bg-gradient-to-b from-[#3d1208] to-[#1a0704] border-2 border-amber-400/70 p-4 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-amber-300">Select Bet Amount</h3>
                  <button
                    type="button"
                    onClick={() => setShowBetModal(false)}
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <BetAmountControl
                  value={bet}
                  onChange={(v) => setBet(clampBet(v))}
                  label="Custom Stake"
                />

                <div className="grid grid-cols-5 gap-1.5">
                  {QUICK_BETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        casinoAudio.playButtonClick();
                        setBet(amt);
                      }}
                      className={`min-h-[38px] rounded-xl text-xs font-black font-mono-num border transition ${
                        bet === amt
                          ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-red-950 border-yellow-100 shadow'
                          : 'bg-white/10 text-amber-100 border-white/15 hover:bg-white/15'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl bg-black/35 border border-amber-400/25 p-2.5 text-[11px] text-amber-100/90 space-y-1">
                  <div className="flex justify-between">
                    <span>Lucky Wheel Status:</span>
                    <span className={wheelUnlocked ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                      {wheelUnlocked ? 'UNLOCKED' : 'Locked (Bet ≥ ₹5)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>10× Special Reel:</span>
                    <span className={unlock10x ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                      {unlock10x ? 'UNLOCKED' : 'Locked (Bet ≥ ₹10)'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowBetModal(false)}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 font-black text-sm shadow-lg"
                >
                  Confirm Bet ₹{bet}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ============================================================
            INFO / PAYTABLE MODAL
           ============================================================ */}
        <AnimatePresence>
          {showInfoModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowInfoModal(false)}
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[400px] rounded-2xl bg-gradient-to-b from-[#3d1208] to-[#170603] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-amber-400/25 pb-2">
                  <h3 className="text-base font-black text-amber-300">{gameName} Paytable</h3>
                  <button
                    type="button"
                    onClick={() => setShowInfoModal(false)}
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 text-xs text-amber-100/90 leading-relaxed">
                  <p>
                    <strong className="text-amber-300">3 Emerald Digit Reels:</strong> Winning digits
                    form direct instant cash payouts scaled to your active stake.
                  </p>
                  <p>
                    <strong className="text-amber-300">4th Champagne Special Reel:</strong> Multiplies
                    your spin win by <strong>2×</strong>, <strong>5×</strong>, or <strong>10×</strong>,
                    boosts wins with multipliers or launches the <strong>Lucky Wheel</strong>.
                  </p>
                  <p>
                    <strong className="text-amber-300">Lucky Wheel Jackpot:</strong>{' '}
                    {variant === 'mc2'
                      ? 'Always unlocked! Bet ₹50+ unlocks high-frequency SCATTER triggers up to 200×.'
                      : 'Bet ₹5 or more to break the golden chains and unlock the 8-wedge Lucky Wheel (up to 200× stake).'}
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {(['2X', '5X', '10X', 'WHEEL'] as SpecialToken[]).map((tok) => (
                    <div
                      key={tok}
                      className="rounded-xl bg-black/35 border border-amber-400/25 py-2 flex flex-col items-center gap-1"
                    >
                      {renderSpecialBadge(tok, 'sm')}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowInfoModal(false)}
                  className="w-full min-h-[42px] rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-red-950 font-black text-sm"
                >
                  Back to Game
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ArcadeShell>
  );
};
