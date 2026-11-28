import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Crown,
  Flame,
  History,
  Info,
  Minus,
  Plus,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import {
  ArcadeShell,
  arcadePayout,
  arcadeWager,
  type ArcadeGameCommonProps,
} from './ArcadeShell';
import { SmoothWinNumber } from './SmoothSlotReel';

type CoinSide = 'heads' | 'tails';

interface FlipRecord {
  id: number;
  time: string;
  pick: CoinSide;
  result: CoinSide;
  bet: number;
  payout: number;
  won: boolean;
}

interface CoinTransformState {
  rotX: number;
  rotY: number;
  rotZ: number;
  liftY: number;
  scale: number;
  shadowScale: number;
  shadowOpacity: number;
  shadowBlur: number;
  sheenOffset: number;
}

interface GlintParticle {
  id: number;
  angle: number;
  distance: number;
  size: number;
  color: string;
}

const PAYOUT_MULTIPLIER = 1.96;
const QUICK_BETS = [10, 20, 50, 100, 500, 1000] as const;
const EDGE_LAYERS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const;

const INITIAL_HISTORY: CoinSide[] = [
  'heads',
  'tails',
  'heads',
  'heads',
  'tails',
  'heads',
  'tails',
  'tails',
  'heads',
  'tails',
  'heads',
  'heads',
];

const INITIAL_TRANSFORM: CoinTransformState = {
  rotX: 0,
  rotY: 0,
  rotZ: 0,
  liftY: 0,
  scale: 1,
  shadowScale: 1,
  shadowOpacity: 0.62,
  shadowBlur: 12,
  sheenOffset: 25,
};

/** Detailed SVG Crest for HEADS (Imperial Gold Crown) */
const HeadsMedallionFace: React.FC<{ sheenOffset: number; activeGlow: boolean }> = ({
  sheenOffset,
  activeGlow,
}) => (
  <div
    className="absolute inset-0 rounded-full overflow-hidden flex items-center justify-center"
    style={{
      transform: 'translateZ(6px)',
      backfaceVisibility: 'hidden',
      WebkitBackfaceVisibility: 'hidden',
      background:
        'radial-gradient(circle at 32% 24%, #FFF6C8 0%, #FACC15 26%, #D97706 68%, #78350F 100%)',
      boxShadow: activeGlow
        ? 'inset 0 0 0 4px #FEF08A, inset 0 0 24px rgba(254, 240, 138, 0.7), 0 0 38px rgba(250, 204, 21, 0.65)'
        : 'inset 0 0 0 4px #FDE047, inset 0 0 18px rgba(120, 53, 15, 0.55)',
    }}
  >
    {/* Beaded Outer Mint Rim */}
    <svg
      viewBox="0 0 200 200"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="headsInnerGold" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="35%" stopColor="#F59E0B" />
          <stop offset="80%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#713F12" />
        </radialGradient>
        <linearGradient id="crownGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="45%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      {/* Outer milled ring */}
      <circle
        cx="100"
        cy="100"
        r="92"
        fill="none"
        stroke="#FEF08A"
        strokeWidth="2.5"
        strokeDasharray="4 4"
        opacity="0.9"
      />
      {/* Recessed inner coin field */}
      <circle
        cx="100"
        cy="100"
        r="82"
        fill="url(#headsInnerGold)"
        stroke="#78350F"
        strokeWidth="2"
      />
      <circle
        cx="100"
        cy="100"
        r="76"
        fill="none"
        stroke="#FEF08A"
        strokeWidth="1.2"
        opacity="0.7"
      />

      {/* Sunburst rays etched in coin background */}
      {Array.from({ length: 16 }).map((_, idx) => {
        const angle = (idx * 360) / 16;
        return (
          <line
            key={idx}
            x1="100"
            y1="100"
            x2={100 + Math.cos((angle * Math.PI) / 180) * 72}
            y2={100 + Math.sin((angle * Math.PI) / 180) * 72}
            stroke="#FEF9C3"
            strokeWidth="1.2"
            opacity="0.16"
          />
        );
      })}

      {/* Embossed Imperial Crown Emblem */}
      <g transform="translate(100, 93)">
        {/* Shadow for emboss depth */}
        <path
          d="M-36 18 L-42 -16 L-18 0 L0 -28 L18 0 L42 -16 L36 18 Z"
          fill="#451A03"
          opacity="0.45"
          transform="translate(2, 3)"
        />
        <path
          d="M-36 18 L-42 -16 L-18 0 L0 -28 L18 0 L42 -16 L36 18 Z"
          fill="url(#crownGold)"
          stroke="#78350F"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Crown base band */}
        <rect
          x="-36"
          y="18"
          width="72"
          height="11"
          rx="4"
          fill="url(#crownGold)"
          stroke="#78350F"
          strokeWidth="2.2"
        />
        {/* Crown jewels */}
        <circle cx="0" cy="-31" r="4.5" fill="#FFFBEB" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="-42" cy="-19" r="3.6" fill="#FEF08A" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="42" cy="-19" r="3.6" fill="#FEF08A" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="0" cy="23.5" r="2.6" fill="#DC2626" />
        <circle cx="-18" cy="23.5" r="2.2" fill="#0284C7" />
        <circle cx="18" cy="23.5" r="2.2" fill="#0284C7" />
      </g>

      {/* Mint Curved Typography */}
      <text
        x="100"
        y="46"
        textAnchor="middle"
        fill="#451A03"
        fontSize="12"
        fontWeight="900"
        letterSpacing="3.5"
        opacity="0.72"
      >
        IMPERIAL
      </text>
      <text
        x="100"
        y="153"
        textAnchor="middle"
        fill="#FFFBEB"
        fontSize="16"
        fontWeight="900"
        letterSpacing="3"
        style={{ filter: 'drop-shadow(0px 1.5px 1px rgba(69,26,3,0.75))' }}
      >
        HEADS
      </text>
    </svg>

    {/* Dynamic Metallic Specular Sheen */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        background: `linear-gradient(125deg, transparent ${sheenOffset - 26}%, rgba(255,255,255,0.52) ${sheenOffset}%, transparent ${sheenOffset + 24}%)`,
      }}
    />
  </div>
);

/** Detailed SVG Crest for TAILS (Royal Sapphire & Silver Shield) */
const TailsMedallionFace: React.FC<{ sheenOffset: number; activeGlow: boolean }> = ({
  sheenOffset,
  activeGlow,
}) => (
  <div
    className="absolute inset-0 rounded-full overflow-hidden flex items-center justify-center"
    style={{
      transform: 'rotateX(180deg) translateZ(6px)',
      backfaceVisibility: 'hidden',
      WebkitBackfaceVisibility: 'hidden',
      background:
        'radial-gradient(circle at 32% 24%, #E0F2FE 0%, #38BDF8 24%, #1D4ED8 66%, #0F172A 100%)',
      boxShadow: activeGlow
        ? 'inset 0 0 0 4px #BAE6FD, inset 0 0 24px rgba(125, 211, 252, 0.7), 0 0 38px rgba(56, 189, 248, 0.65)'
        : 'inset 0 0 0 4px #7DD3FC, inset 0 0 18px rgba(15, 23, 42, 0.65)',
    }}
  >
    <svg
      viewBox="0 0 200 200"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="tailsInnerSapphire" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="40%" stopColor="#1E40AF" />
          <stop offset="82%" stopColor="#172554" />
          <stop offset="100%" stopColor="#090F26" />
        </radialGradient>
        <linearGradient id="silverCrest" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
      </defs>

      {/* Outer beaded ring */}
      <circle
        cx="100"
        cy="100"
        r="92"
        fill="none"
        stroke="#E0F2FE"
        strokeWidth="2.5"
        strokeDasharray="4 4"
        opacity="0.9"
      />
      {/* Inner sapphire enamel field */}
      <circle
        cx="100"
        cy="100"
        r="82"
        fill="url(#tailsInnerSapphire)"
        stroke="#0C4A6E"
        strokeWidth="2"
      />
      <circle
        cx="100"
        cy="100"
        r="76"
        fill="none"
        stroke="#7DD3FC"
        strokeWidth="1.2"
        opacity="0.65"
      />

      {/* Geometric compass rays */}
      {Array.from({ length: 12 }).map((_, idx) => {
        const angle = (idx * 360) / 12;
        return (
          <line
            key={idx}
            x1="100"
            y1="100"
            x2={100 + Math.cos((angle * Math.PI) / 180) * 72}
            y2={100 + Math.sin((angle * Math.PI) / 180) * 72}
            stroke="#BAE6FD"
            strokeWidth="1.1"
            opacity="0.16"
          />
        );
      })}

      {/* Embossed Royal Shield & Star Crest */}
      <g transform="translate(100, 95)">
        <path
          d="M0 -34 L32 -20 L28 10 C25 24 12 34 0 40 C-12 34 -25 24 -28 10 L-32 -20 Z"
          fill="#020617"
          opacity="0.5"
          transform="translate(2, 3)"
        />
        <path
          d="M0 -34 L32 -20 L28 10 C25 24 12 34 0 40 C-12 34 -25 24 -28 10 L-32 -20 Z"
          fill="url(#silverCrest)"
          stroke="#0F172A"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M0 -25 L23 -15 L20 7 C18 17 9 25 0 30 C-9 25 -18 17 -20 7 L-23 -15 Z"
          fill="#1D4ED8"
          stroke="#E0F2FE"
          strokeWidth="1.2"
        />
        {/* 8-point radiant star inside shield */}
        <polygon
          points="0,-16 4,-4 16,0 4,4 0,16 -4,4 -16,0 -4,-4"
          fill="#FEF08A"
          stroke="#F59E0B"
          strokeWidth="1"
        />
      </g>

      <text
        x="100"
        y="46"
        textAnchor="middle"
        fill="#BAE6FD"
        fontSize="12"
        fontWeight="900"
        letterSpacing="3.5"
        opacity="0.82"
      >
        ROYAL
      </text>
      <text
        x="100"
        y="156"
        textAnchor="middle"
        fill="#F0F9FF"
        fontSize="16"
        fontWeight="900"
        letterSpacing="3"
        style={{ filter: 'drop-shadow(0px 1.5px 2px rgba(2,6,23,0.85))' }}
      >
        TAILS
      </text>
    </svg>

    {/* Dynamic Specular Sheen */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        background: `linear-gradient(125deg, transparent ${sheenOffset - 26}%, rgba(224,242,254,0.48) ${sheenOffset}%, transparent ${sheenOffset + 24}%)`,
      }}
    />
  </div>
);

export const JiliCoinFlipCabinet: React.FC<ArcadeGameCommonProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio = 50,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [selectedSide, setSelectedSide] = useState<CoinSide>('heads');
  const [bet, setBet] = useState<number>(20);
  const [turbo, setTurbo] = useState<boolean>(false);
  const [isFlipping, setIsFlipping] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<{
    result: CoinSide;
    won: boolean;
    payout: number;
    bet: number;
  } | null>(null);
  const [recentResults, setRecentResults] = useState<CoinSide[]>(INITIAL_HISTORY);
  const [betHistory, setBetHistory] = useState<FlipRecord[]>([]);
  const [winStreak, setWinStreak] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [coinTransform, setCoinTransform] = useState<CoinTransformState>(INITIAL_TRANSFORM);
  const [impactPulseId, setImpactPulseId] = useState<number>(0);
  const [particles, setParticles] = useState<GlintParticle[]>([]);

  const mountedRef = useRef<boolean>(true);
  const rafRef = useRef<number | null>(null);
  const currentAngleRef = useRef<number>(0);
  const flippingRef = useRef<boolean>(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const playableBalance = useMemo(
    () => Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100,
    [wallet.availableBalance, wallet.bonusBalance]
  );

  const potentialPayout = useMemo(
    () => Math.round(bet * PAYOUT_MULTIPLIER * 100) / 100,
    [bet]
  );

  const headsPct = useMemo(() => {
    if (recentResults.length === 0) return 50;
    const headsCount = recentResults.filter((r) => r === 'heads').length;
    return Math.round((headsCount / recentResults.length) * 100);
  }, [recentResults]);

  const tailsPct = 100 - headsPct;

  const spawnImpactGlints = useCallback((side: CoinSide) => {
    const palette =
      side === 'heads'
        ? ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF']
        : ['#E0F2FE', '#38BDF8', '#60A5FA', '#FFFFFF'];
    const burst: GlintParticle[] = Array.from({ length: 14 }).map((_, i) => ({
      id: Date.now() + i,
      angle: (i * 360) / 14 + (Math.random() * 14 - 7),
      distance: 62 + Math.random() * 44,
      size: 4 + Math.random() * 4,
      color: palette[i % palette.length],
    }));
    setParticles(burst);
    setImpactPulseId((prev) => prev + 1);
    window.setTimeout(() => {
      if (mountedRef.current) setParticles([]);
    }, 680);
  }, []);

  const handleSelectSide = useCallback(
    (side: CoinSide) => {
      if (flippingRef.current) return;
      casinoAudio.playButtonClick();
      setSelectedSide(side);
      setErrorMsg(null);
      // Subtle tactile 3D tilt feedback when switching prediction side
      setCoinTransform((prev) => ({
        ...prev,
        rotY: side === 'heads' ? -10 : 10,
        sheenOffset: side === 'heads' ? 35 : 65,
      }));
      window.setTimeout(() => {
        if (mountedRef.current && !flippingRef.current) {
          setCoinTransform((prev) => ({ ...prev, rotY: 0 }));
        }
      }, 220);
    },
    []
  );

  const adjustBet = useCallback((nextValue: number) => {
    if (flippingRef.current) return;
    casinoAudio.playButtonClick();
    const clamped = Math.max(10, Math.min(10000, Math.round(nextValue)));
    setBet(clamped);
    setErrorMsg(null);
  }, []);

  const handleFlip = useCallback(async () => {
    if (flippingRef.current) return;
    setErrorMsg(null);
    casinoAudio.unlock();

    if (playableBalance < bet) {
      setErrorMsg('Insufficient balance. Tap Add to deposit funds.');
      casinoAudio.playLossThud();
      return;
    }

    flippingRef.current = true;
    setIsFlipping(true);
    setLastOutcome(null);

    try {
      const updatedWallet = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(updatedWallet);
    } catch (err) {
      if (mountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to place bet.');
        setIsFlipping(false);
        flippingRef.current = false;
      }
      return;
    }

    // Determine result respecting Admin Panel win ratio
    const effectiveRatio = Math.min(
      95,
      Math.max(5, Number.isFinite(winRatio) ? winRatio : 50)
    );
    const playerWins = Math.random() * 100 < effectiveRatio;
    const outcome: CoinSide = playerWins
      ? selectedSide
      : selectedSide === 'heads'
      ? 'tails'
      : 'heads';

    const startAngle = currentAngleRef.current;
    const startMod = ((startAngle % 360) + 360) % 360;
    const desiredMod = outcome === 'heads' ? 0 : 180;
    const deltaMod = (desiredMod - startMod + 360) % 360;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fullSpins = prefersReducedMotion ? 1 : turbo ? 5 : 8;
    const totalRotation = fullSpins * 360 + deltaMod;
    const endAngle = startAngle + totalRotation;
    const durationMs = prefersReducedMotion ? 360 : turbo ? 960 : 1840;
    const peakHeight = prefersReducedMotion ? 26 : turbo ? 105 : 134;

    casinoAudio.playCoinLaunch();

    let lastHalfTurnSound = Math.floor(startAngle / 360);
    let impactTriggered = false;
    const startTs = performance.now();

    const step = (now: number) => {
      if (!mountedRef.current) return;
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);

      if (t < 0.86) {
        // Parabolic launch + smooth decelerating 3D tumble
        const u = t / 0.86;
        const arc = Math.sin(u * Math.PI);
        const liftY = -arc * peakHeight;
        const scale = 1 + arc * (prefersReducedMotion ? 0.08 : 0.34);

        // Smooth ease-out angular deceleration
        const rotEase = 1 - Math.pow(1 - u, 2.28);
        const rotX = startAngle + totalRotation * rotEase;

        // Subtle gyroscopic wobble that settles cleanly before impact
        const wobbleAmp = prefersReducedMotion ? 0 : 1 - u;
        const rotY = Math.sin(u * Math.PI * 3) * 18 * wobbleAmp;
        const rotZ = Math.sin(u * Math.PI * 2) * 9 * wobbleAmp;

        const currentTurn = Math.floor(rotX / 360);
        if (currentTurn > lastHalfTurnSound && u < 0.82) {
          lastHalfTurnSound = currentTurn;
          casinoAudio.playPegTick(1.2 + u * 0.45);
        }

        const sheen = (((rotX % 180) + 180) % 180) / 1.8;

        setCoinTransform({
          rotX,
          rotY,
          rotZ,
          liftY,
          scale,
          shadowScale: Math.max(0.45, 1 - arc * 0.44),
          shadowOpacity: Math.max(0.2, 0.62 - arc * 0.38),
          shadowBlur: 12 + arc * 18,
          sheenOffset: sheen,
        });
      } else {
        // Table landing + 2-bounce damped settle
        if (!impactTriggered) {
          impactTriggered = true;
          casinoAudio.playCoinRing();
          spawnImpactGlints(outcome);
        }
        const v = (t - 0.86) / 0.14;
        const bounce = Math.abs(Math.sin(v * Math.PI * 2)) * (1 - v);
        const settleLift = prefersReducedMotion ? 0 : -bounce * 13;
        const settleScale = 1 + bounce * 0.04;
        const settleTilt = prefersReducedMotion
          ? 0
          : Math.sin(v * Math.PI * 2) * 7.5 * (1 - v);

        setCoinTransform({
          rotX: endAngle + settleTilt,
          rotY: 0,
          rotZ: 0,
          liftY: settleLift,
          scale: settleScale,
          shadowScale: 1 - bounce * 0.06,
          shadowOpacity: 0.64 - bounce * 0.08,
          shadowBlur: 12 + bounce * 3,
          sheenOffset: 28 + v * 28,
        });
      }

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      // Final lock
      currentAngleRef.current = endAngle;
      setCoinTransform({
        rotX: endAngle,
        rotY: 0,
        rotZ: 0,
        liftY: 0,
        scale: 1,
        shadowScale: 1,
        shadowOpacity: 0.64,
        shadowBlur: 12,
        sheenOffset: 50,
      });

      const payout = playerWins
        ? Math.round(bet * PAYOUT_MULTIPLIER * 100) / 100
        : 0;

      setRecentResults((prev) => [outcome, ...prev.slice(0, 15)]);
      setLastOutcome({ result: outcome, won: playerWins, payout, bet });
      setWinStreak((prev) => (playerWins ? prev + 1 : 0));
      setBetHistory((prev) => [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          pick: selectedSide,
          result: outcome,
          bet,
          payout,
          won: playerWins,
        },
        ...prev.slice(0, 24),
      ]);

      if (playerWins) {
        casinoAudio.playWinFanfare();
      } else {
        casinoAudio.playLossThud();
      }

      void (async () => {
        try {
          const settledWallet = await arcadePayout(
            gameId,
            gameName,
            bet,
            payout,
            `Coin Flip · Pick ${selectedSide.toUpperCase()} → ${outcome.toUpperCase()}`
          );
          if (mountedRef.current) onWalletUpdated(settledWallet);
        } catch {
          // non-fatal wallet sync error
        } finally {
          if (mountedRef.current) {
            setIsFlipping(false);
            flippingRef.current = false;
          }
        }
      })();
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [
    bet,
    gameId,
    gameName,
    onWalletUpdated,
    playableBalance,
    selectedSide,
    spawnImpactGlints,
    turbo,
    winRatio,
  ]);

  const activeSideGlow = lastOutcome?.won ? lastOutcome.result : null;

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
      <div className="relative flex-1 flex flex-col overflow-y-auto bg-[#070D1D]">
        {/* Deep Royal Navy & Warm Gold Studio Lighting Backdrop */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 75% 48% at 50% 24%, rgba(30, 64, 175, 0.34), rgba(10, 20, 46, 0.85) 60%, #050914 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-56 pointer-events-none opacity-65"
          style={{
            background:
              selectedSide === 'heads'
                ? 'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.22), transparent 65%)'
                : 'radial-gradient(circle at 50% 18%, rgba(56, 189, 248, 0.22), transparent 65%)',
            transition: 'background 300ms ease',
          }}
        />

        {/* Centered Responsive Cabinet Container */}
        <div className="relative z-10 flex-1 w-full max-w-xl mx-auto px-3.5 sm:px-5 py-3 flex flex-col justify-between gap-3">
          {/* Top Utility Strip: Live Flip History + Inline Telemetry + Rules/History Buttons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                <span className="font-extrabold tracking-wider text-amber-300">JILI</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-mono-num">
                  Heads {headsPct}%
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  /
                </span>
                <span className="font-mono-num">
                  Tails {tailsPct}%
                </span>
                {winStreak >= 2 && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300 font-bold font-mono-num">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      {winStreak} Streak
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setTurbo((v) => !v);
                  }}
                  aria-label="Toggle turbo speed"
                  className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    turbo
                      ? 'bg-amber-400/20 border-amber-400/70 text-amber-200'
                      : 'bg-slate-900/70 border-slate-700/70 text-slate-300 hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Turbo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setShowHistoryModal(true);
                  }}
                  aria-label="Bet history"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-slate-900/70 border border-slate-700/70 hover:border-slate-500 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
                >
                  <History className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setShowInfo(true);
                  }}
                  aria-label="Game rules"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-slate-900/70 border border-slate-700/70 hover:border-slate-500 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Horizontal Recent Flip Tokens Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {recentResults.map((side, idx) => (
                <motion.div
                  key={`${side}-${idx}-${recentResults.length}`}
                  initial={idx === 0 ? { scale: 0.4, opacity: 0 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.2 }}
                  title={side === 'heads' ? 'Heads' : 'Tails'}
                  className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-black border shadow-sm ${
                    side === 'heads'
                      ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 border-yellow-200/80 text-amber-950'
                      : 'bg-gradient-to-br from-sky-300 via-blue-600 to-indigo-900 border-sky-200/80 text-white'
                  } ${idx === 0 ? 'ring-2 ring-white/80 scale-105' : 'opacity-85'}`}
                >
                  {side === 'heads' ? 'H' : 'T'}
                </motion.div>
              ))}
            </div>
          </div>

          {/* CENTERPIECE 3D COIN STAGE */}
          <div className="relative flex-1 min-h-[255px] sm:min-h-[285px] flex flex-col items-center justify-center py-2">
            {/* Velvet Pedestal Table Ring */}
            <div className="relative w-full max-w-[330px] h-[235px] sm:h-[260px] flex flex-col items-center justify-end pb-5">
              {/* Illuminated Pedestal Surface */}
              <div
                className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[264px] sm:w-[292px] h-[76px] rounded-[50%] pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 45%, rgba(30, 58, 138, 0.55) 0%, rgba(15, 23, 42, 0.92) 66%, rgba(5, 10, 24, 0.98) 100%)',
                  boxShadow:
                    selectedSide === 'heads'
                      ? 'inset 0 2px 14px rgba(250, 204, 21, 0.35), 0 12px 32px rgba(0,0,0,0.75)'
                      : 'inset 0 2px 14px rgba(56, 189, 248, 0.35), 0 12px 32px rgba(0,0,0,0.75)',
                  border:
                    selectedSide === 'heads'
                      ? '1px solid rgba(251, 191, 36, 0.38)'
                      : '1px solid rgba(56, 189, 248, 0.38)',
                }}
              />
              {/* Inner Concentric Gold Etched Ring on Table */}
              <div
                className="absolute bottom-[22px] left-1/2 -translate-x-1/2 w-[198px] sm:w-[218px] h-[44px] rounded-[50%] border border-amber-300/20 pointer-events-none"
              />

              {/* Shockwave Ripple on Impact */}
              <AnimatePresence>
                {impactPulseId > 0 && (
                  <motion.div
                    key={impactPulseId}
                    initial={{ scale: 0.45, opacity: 0.9 }}
                    animate={{ scale: 1.6, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.62, ease: 'easeOut' }}
                    className="absolute bottom-[22px] left-1/2 -translate-x-1/2 w-[176px] h-[46px] rounded-[50%] pointer-events-none"
                    style={{
                      border:
                        lastOutcome?.result === 'tails'
                          ? '2px solid rgba(56, 189, 248, 0.9)'
                          : '2px solid rgba(250, 204, 21, 0.9)',
                    }}
                  />
                )}
              </AnimatePresence>

              {/* Radial Glint Sparkles on Coin Touchdown */}
              <div className="absolute bottom-[88px] left-1/2 pointer-events-none">
                {particles.map((p) => {
                  const rad = (p.angle * Math.PI) / 180;
                  const tx = Math.cos(rad) * p.distance;
                  const ty = Math.sin(rad) * p.distance * 0.65;
                  return (
                    <motion.span
                      key={p.id}
                      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                      animate={{ x: tx, y: ty, scale: 0, opacity: 0 }}
                      transition={{ duration: 0.62, ease: 'easeOut' }}
                      className="absolute rounded-full"
                      style={{
                        width: p.size,
                        height: p.size,
                        backgroundColor: p.color,
                        boxShadow: `0 0 8px ${p.color}`,
                      }}
                    />
                  );
                })}
              </div>

              {/* Dynamic Ground Contact Shadow synchronized to Coin Height */}
              <div
                className="absolute bottom-[30px] left-1/2 rounded-[50%] bg-black pointer-events-none"
                style={{
                  width: 132,
                  height: 26,
                  transform: `translateX(-50%) scale(${coinTransform.shadowScale})`,
                  opacity: coinTransform.shadowOpacity,
                  filter: `blur(${coinTransform.shadowBlur}px)`,
                  willChange: 'transform, opacity, filter',
                }}
              />

              {/* TRUE 3D VOLUMETRIC COIN */}
              <div
                onClick={() => {
                  if (!isFlipping) void handleFlip();
                }}
                role="button"
                tabIndex={0}
                aria-label="Tap coin to flip"
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isFlipping) {
                    e.preventDefault();
                    void handleFlip();
                  }
                }}
                className={`relative mb-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-full ${
                  isFlipping ? 'cursor-default' : 'hover:scale-[1.03] active:scale-[0.98]'
                } transition-transform duration-150`}
                style={{
                  width: 164,
                  height: 164,
                  perspective: '1100px',
                }}
              >
                <div
                  className="relative w-full h-full"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: `translate3d(0, ${coinTransform.liftY}px, 0) scale(${coinTransform.scale}) rotateX(${coinTransform.rotX}deg) rotateY(${coinTransform.rotY}deg) rotateZ(${coinTransform.rotZ}deg)`,
                    willChange: 'transform',
                  }}
                >
                  {/* 11-Layer Metallic Milled 3D Edge Thickness */}
                  {EDGE_LAYERS.map((zOffset, idx) => (
                    <div
                      key={zOffset}
                      className="absolute inset-0 rounded-full pointer-events-none"
                      style={{
                        transform: `translateZ(${zOffset}px)`,
                        background:
                          idx % 2 === 0
                            ? 'linear-gradient(90deg, #92400E 0%, #FDE047 22%, #B45309 50%, #FEF08A 78%, #78350F 100%)'
                            : 'linear-gradient(90deg, #78350F 0%, #D97706 25%, #FEF08A 52%, #B45309 80%, #451A03 100%)',
                        border: '1px solid rgba(254, 240, 138, 0.38)',
                      }}
                    />
                  ))}

                  {/* HEADS Front Face (+6px) */}
                  <HeadsMedallionFace
                    sheenOffset={coinTransform.sheenOffset}
                    activeGlow={activeSideGlow === 'heads'}
                  />

                  {/* TAILS Back Face (-6px, rotated 180deg around X) */}
                  <TailsMedallionFace
                    sheenOffset={coinTransform.sheenOffset}
                    activeGlow={activeSideGlow === 'tails'}
                  />
                </div>
              </div>
            </div>

            {/* Live Result / Prompt Readout directly below Stage */}
            <div className="min-h-[38px] flex items-center justify-center">
              <AnimatePresence mode="wait">
                {isFlipping ? (
                  <motion.div
                    key="flipping"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="text-xs sm:text-sm font-bold tracking-wide text-amber-200 flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400 animate-spin" />
                    <span>
                      Flipping for{' '}
                      <strong className="text-white uppercase">{selectedSide}</strong> (
                      {PAYOUT_MULTIPLIER}×)
                    </span>
                  </motion.div>
                ) : lastOutcome ? (
                  <motion.div
                    key={`res-${betHistory[0]?.id ?? 0}`}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className={`px-4 py-1.5 rounded-xl border flex items-center gap-2.5 text-sm font-extrabold ${
                      lastOutcome.won
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="uppercase tracking-wider">
                      {lastOutcome.result}
                    </span>
                    <span aria-hidden="true" className="opacity-50">
                      ·
                    </span>
                    {lastOutcome.won ? (
                      <span className="font-mono-num text-amber-300">
                        +<SmoothWinNumber value={lastOutcome.payout} formatter={formatINR} />
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-400">
                        Missed prediction
                      </span>
                    )}
                  </motion.div>
                ) : (
                  <motion.p
                    key="idle"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-xs sm:text-sm text-slate-300 text-center"
                  >
                    Predict <strong className="text-amber-300">Heads</strong> or{' '}
                    <strong className="text-sky-300">Tails</strong> to win{' '}
                    <strong className="text-white font-mono-num">
                      {PAYOUT_MULTIPLIER}× ({formatINR(potentialPayout)})
                    </strong>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {errorMsg && (
              <p className="mt-1 text-xs font-semibold text-rose-400 text-center">
                {errorMsg}
              </p>
            )}
          </div>

          {/* BOTTOM CONTROL DECK: Prediction Selector + Stake + Primary Flip CTA */}
          <div className="rounded-2xl bg-[#0D162D]/95 border border-blue-900/60 p-3.5 space-y-3 shadow-2xl">
            {/* 1. Prediction Choice Cards: HEADS vs TAILS */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isFlipping}
                onClick={() => handleSelectSide('heads')}
                className={`relative min-h-[68px] rounded-xl px-3 py-2.5 border transition-all duration-150 flex items-center justify-between gap-2 text-left active:scale-[0.98] disabled:opacity-60 ${
                  selectedSide === 'heads'
                    ? 'bg-gradient-to-br from-amber-500/25 via-amber-600/15 to-amber-950/40 border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.28)]'
                    : 'bg-[#091024] border-slate-800 hover:border-amber-500/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                      selectedSide === 'heads'
                        ? 'bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 border-yellow-100 text-amber-950 shadow'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    <Crown className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black tracking-wide text-white leading-tight">
                      HEADS
                    </div>
                    <div className="text-[11px] font-mono-num text-amber-300 font-bold">
                      {PAYOUT_MULTIPLIER}× Win
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                    selectedSide === 'heads' ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {selectedSide === 'heads' ? 'Picked' : 'Select'}
                </span>
              </button>

              <button
                type="button"
                disabled={isFlipping}
                onClick={() => handleSelectSide('tails')}
                className={`relative min-h-[68px] rounded-xl px-3 py-2.5 border transition-all duration-150 flex items-center justify-between gap-2 text-left active:scale-[0.98] disabled:opacity-60 ${
                  selectedSide === 'tails'
                    ? 'bg-gradient-to-br from-sky-500/25 via-blue-600/15 to-indigo-950/40 border-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
                    : 'bg-[#091024] border-slate-800 hover:border-sky-500/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                      selectedSide === 'tails'
                        ? 'bg-gradient-to-br from-sky-200 via-sky-500 to-blue-700 border-sky-100 text-white shadow'
                        : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                    }`}
                  >
                    <Shield className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black tracking-wide text-white leading-tight">
                      TAILS
                    </div>
                    <div className="text-[11px] font-mono-num text-sky-300 font-bold">
                      {PAYOUT_MULTIPLIER}× Win
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                    selectedSide === 'tails' ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {selectedSide === 'tails' ? 'Picked' : 'Select'}
                </span>
              </button>
            </div>

            {/* 2. Stake Selector Row */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    type="button"
                    disabled={isFlipping || bet <= 10}
                    onClick={() => adjustBet(bet - 10)}
                    aria-label="Decrease bet"
                    className="w-10 h-10 rounded-xl bg-[#091024] border border-slate-700/80 hover:border-slate-500 disabled:opacity-40 flex items-center justify-center text-white shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="flex-1 h-10 rounded-xl bg-[#070D1D] border border-blue-900/70 px-3 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 font-semibold">Bet</span>
                    <span className="text-sm font-black font-mono-num text-white">
                      {formatINR(bet)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isFlipping || bet >= 10000}
                    onClick={() => adjustBet(bet + 10)}
                    aria-label="Increase bet"
                    className="w-10 h-10 rounded-xl bg-[#091024] border border-slate-700/80 hover:border-slate-500 disabled:opacity-40 flex items-center justify-center text-white shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isFlipping}
                    onClick={() => adjustBet(Math.max(10, Math.floor(bet / 2)))}
                    className="h-10 px-2.5 rounded-xl bg-[#091024] border border-slate-700/80 hover:border-slate-500 text-xs font-bold text-slate-200 disabled:opacity-40"
                  >
                    ½
                  </button>
                  <button
                    type="button"
                    disabled={isFlipping}
                    onClick={() => adjustBet(Math.min(10000, bet * 2))}
                    className="h-10 px-2.5 rounded-xl bg-[#091024] border border-slate-700/80 hover:border-slate-500 text-xs font-bold text-slate-200 disabled:opacity-40"
                  >
                    2×
                  </button>
                </div>
              </div>

              {/* Quick Stake Presets */}
              <div className="grid grid-cols-6 gap-1.5">
                {QUICK_BETS.map((amt) => {
                  const active = bet === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      disabled={isFlipping}
                      onClick={() => adjustBet(amt)}
                      className={`min-h-[34px] rounded-lg text-[11px] font-bold font-mono-num whitespace-nowrap border transition-colors ${
                        active
                          ? 'bg-blue-600/30 border-sky-400 text-white'
                          : 'bg-[#091024] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Primary 3D Flip Action Button */}
            <button
              type="button"
              disabled={isFlipping}
              onClick={() => void handleFlip()}
              className={`w-full min-h-[52px] rounded-xl font-black text-base tracking-wide flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-65 shadow-lg ${
                selectedSide === 'heads'
                  ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-amber-950 shadow-amber-500/25'
                  : 'bg-gradient-to-b from-sky-300 via-sky-500 to-blue-700 text-white shadow-sky-500/25'
              }`}
            >
              <span>
                {isFlipping
                  ? 'Flipping Coin...'
                  : `Flip Coin · Win ${formatINR(potentialPayout)}`}
              </span>
            </button>
          </div>
        </div>

        {/* Rules / Info Modal */}
        <AnimatePresence>
          {showInfo && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setShowInfo(false)}
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl bg-[#0D1730] border border-blue-800/70 p-5 space-y-4 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-white">
                    Coin Flip — How to Play
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowInfo(false)}
                    aria-label="Close rules"
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <p>
                    1. Choose your prediction: <strong className="text-amber-300">HEADS</strong>{' '}
                    (Imperial Gold Crown) or <strong className="text-sky-300">TAILS</strong> (Royal
                    Sapphire Shield).
                  </p>
                  <p>
                    2. Set your bet amount from ₹10 up to ₹10,000 using quick presets or fine controls.
                  </p>
                  <p>
                    3. Tap <strong className="text-white">Flip Coin</strong> (or tap the 3D coin
                    directly) to toss it into the air.
                  </p>
                  <p>
                    4. If the coin lands on your predicted side, you win{' '}
                    <strong className="text-emerald-300 font-mono-num">
                      {PAYOUT_MULTIPLIER}×
                    </strong>{' '}
                    your stake instantly credited to your wallet.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  className="w-full min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold"
                >
                  Got It
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Session Bet History Modal */}
        <AnimatePresence>
          {showHistoryModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setShowHistoryModal(false)}
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl bg-[#0D1730] border border-blue-800/70 p-5 space-y-3 shadow-2xl max-h-[80vh] flex flex-col"
              >
                <div className="flex items-center justify-between shrink-0">
                  <h2 className="text-base font-extrabold text-white">
                    Recent Flips
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowHistoryModal(false)}
                    aria-label="Close history"
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {betHistory.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No flips placed in this session yet. Place a prediction to see your results here.
                  </p>
                ) : (
                  <div className="overflow-y-auto space-y-2 pr-1">
                    {betHistory.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#081024] border border-blue-900/50 px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white">
                            Pick {item.pick.toUpperCase()} → {item.result.toUpperCase()}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {item.time} · Bet {formatINR(item.bet)}
                          </div>
                        </div>
                        <div
                          className={`text-sm font-extrabold font-mono-num shrink-0 ${
                            item.won ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {item.won ? `+${formatINR(item.payout)}` : `-${formatINR(item.bet)}`}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ArcadeShell>
  );
};
