import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  RotateCcw,
  Settings,
  Sparkles,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import carnivalBgImg from '../../assets/images/color_game_carnival_bg_1795407936011.jpg';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import {
  ArcadeShell,
  arcadePayout,
  arcadeWager,
  type ArcadeGameCommonProps,
} from './ArcadeShell';
import { SmoothWinNumber } from './SmoothSlotReel';

type ColorKey = 'yellow' | 'white' | 'pink' | 'blue' | 'red' | 'green';
type RoundPhase = 'betting' | 'rolling' | 'result';

interface ColorDef {
  key: ColorKey;
  label: string;
  faceTop: string;
  faceLeft: string;
  faceRight: string;
  tileTop: string;
  tileBottom: string;
  tileDepth: string;
  tileBorder: string;
  glow: string;
  labelColor: string;
}

interface TablePlayer {
  id: string;
  name: string;
  initials: string;
  avatarBg: string;
  balance: number;
  lastBetText: string | null;
  lastBetColor: ColorKey | null;
  lastWinPopup: number | null;
}

interface PlacedChip {
  id: number;
  color: ColorKey;
  amount: number;
  ownerId: string; // 'me' | 'p1' | 'p2' | 'p3' | 'crowd'
  ownerLabel: string;
  xPct: number;
  yPct: number;
  rot: number;
}

interface FlyingChip {
  id: number;
  amount: number;
  isMe: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  ownerTag?: string;
  returning?: boolean;
}

const BETTING_SECONDS = 15;

const COLORS: ColorDef[] = [
  {
    key: 'yellow',
    label: 'YELLOW',
    faceTop: '#facc15',
    faceLeft: '#eab308',
    faceRight: '#ca8a04',
    tileTop: '#fef08a',
    tileBottom: '#eab308',
    tileDepth: '#854d0e',
    tileBorder: '#fef9c3',
    glow: 'rgba(250, 204, 21, 0.95)',
    labelColor: 'text-amber-950/70',
  },
  {
    key: 'white',
    label: 'WHITE',
    faceTop: '#f8fafc',
    faceLeft: '#cbd5e1',
    faceRight: '#94a3b8',
    tileTop: '#f1f5f9',
    tileBottom: '#94a3b8',
    tileDepth: '#475569',
    tileBorder: '#ffffff',
    glow: 'rgba(248, 250, 252, 0.95)',
    labelColor: 'text-slate-700/75',
  },
  {
    key: 'pink',
    label: 'PINK',
    faceTop: '#f472b6',
    faceLeft: '#db2777',
    faceRight: '#be185d',
    tileTop: '#f472b6',
    tileBottom: '#be185d',
    tileDepth: '#831843',
    tileBorder: '#fbcfe8',
    glow: 'rgba(244, 114, 182, 0.95)',
    labelColor: 'text-pink-100/80',
  },
  {
    key: 'blue',
    label: 'BLUE',
    faceTop: '#38bdf8',
    faceLeft: '#0284c7',
    faceRight: '#0369a1',
    tileTop: '#38bdf8',
    tileBottom: '#0369a1',
    tileDepth: '#0c4a6e',
    tileBorder: '#bae6fd',
    glow: 'rgba(56, 189, 248, 0.95)',
    labelColor: 'text-sky-100/80',
  },
  {
    key: 'red',
    label: 'RED',
    faceTop: '#ef4444',
    faceLeft: '#dc2626',
    faceRight: '#991b1b',
    tileTop: '#f87171',
    tileBottom: '#b91c1c',
    tileDepth: '#7f1d1d',
    tileBorder: '#fecaca',
    glow: 'rgba(239, 68, 68, 0.95)',
    labelColor: 'text-red-100/80',
  },
  {
    key: 'green',
    label: 'GREEN',
    faceTop: '#4ade80',
    faceLeft: '#16a34a',
    faceRight: '#15803d',
    tileTop: '#4ade80',
    tileBottom: '#15803d',
    tileDepth: '#14532d',
    tileBorder: '#bbf7d0',
    glow: 'rgba(74, 222, 128, 0.95)',
    labelColor: 'text-emerald-950/70',
  },
];

const COLOR_MAP: Record<ColorKey, ColorDef> = COLORS.reduce(
  (acc, item) => ({ ...acc, [item.key]: item }),
  {} as Record<ColorKey, ColorDef>
);

const INITIAL_PLAYERS: TablePlayer[] = [
  {
    id: 'p1',
    name: '****317',
    initials: 'RK',
    avatarBg: 'linear-gradient(135deg, #10b981, #047857)',
    balance: 3146.94,
    lastBetText: null,
    lastBetColor: null,
    lastWinPopup: null,
  },
  {
    id: 'p2',
    name: '****980',
    initials: 'AM',
    avatarBg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
    balance: 7170.76,
    lastBetText: null,
    lastBetColor: null,
    lastWinPopup: null,
  },
  {
    id: 'p3',
    name: '****182',
    initials: 'PS',
    avatarBg: 'linear-gradient(135deg, #ec4899, #9d174d)',
    balance: 1354.74,
    lastBetText: null,
    lastBetColor: null,
    lastWinPopup: null,
  },
];

const CHIP_VALUES = [10, 50, 100, 500, 1000];
const CHIP_STYLE: Record<number, { ring: string; bg: string; center: string }> = {
  10: { ring: '#4ade80', bg: '#14532d', center: '#166534' },
  50: { ring: '#38bdf8', bg: '#0c4a6e', center: '#075985' },
  100: { ring: '#fbbf24', bg: '#78350f', center: '#92400e' },
  500: { ring: '#f472b6', bg: '#831843', center: '#9d174d' },
  1000: { ring: '#c084fc', bg: '#3b0764', center: '#581c87' },
};

const EMPTY_BETS: Record<ColorKey, number> = {
  yellow: 0,
  white: 0,
  pink: 0,
  blue: 0,
  red: 0,
  green: 0,
};

let chipUid = 1;

function getChipPalette(amount: number) {
  if (amount >= 1000) return CHIP_STYLE[1000];
  if (amount >= 500) return CHIP_STYLE[500];
  if (amount >= 100) return CHIP_STYLE[100];
  if (amount >= 50) return CHIP_STYLE[50];
  return CHIP_STYLE[10];
}

function formatChipShort(val: number): string {
  if (val >= 1000) {
    const k = val / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(val);
}

const CasinoCoin3D: React.FC<{
  amount: number;
  isMe?: boolean;
  size?: 'xs' | 'sm' | 'md';
}> = ({ amount, isMe = false, size = 'sm' }) => {
  const st = getChipPalette(amount);
  const dim =
    size === 'xs'
      ? 'w-6 h-6 text-[8px]'
      : size === 'sm'
      ? 'w-7 h-7 text-[8.5px]'
      : 'w-9 h-9 text-[10px]';

  return (
    <div
      className={`${dim} rounded-full relative flex items-center justify-center font-black font-mono-num select-none`}
      style={{
        background: `radial-gradient(circle at 35% 30%, ${st.center}, ${st.bg} 85%)`,
        border: `2.5px dashed ${isMe ? '#fef08a' : st.ring}`,
        boxShadow: isMe
          ? '0 3px 0 #78350f, 0 5px 10px rgba(0,0,0,0.75), 0 0 8px rgba(250,204,21,0.85)'
          : '0 3px 0 rgba(0,0,0,0.75), 0 4px 8px rgba(0,0,0,0.6)',
        color: isMe ? '#fef08a' : '#ffffff',
      }}
    >
      <span className="leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
        {formatChipShort(amount)}
      </span>
    </div>
  );
};

const DIE_SIZE = 52;
const DIE_HALF = DIE_SIZE / 2;

const DIE_FACES: {
  key: ColorKey;
  transform: string;
}[] = [
  { key: 'red', transform: `rotateX(90deg) translateZ(${DIE_HALF}px)` },      // Local TOP (-Y)
  { key: 'green', transform: `rotateX(-90deg) translateZ(${DIE_HALF}px)` },   // Local BOTTOM (+Y)
  { key: 'yellow', transform: `rotateY(0deg) translateZ(${DIE_HALF}px)` },    // Local FRONT (+Z)
  { key: 'white', transform: `rotateY(180deg) translateZ(${DIE_HALF}px)` },   // Local BACK (-Z)
  { key: 'pink', transform: `rotateY(90deg) translateZ(${DIE_HALF}px)` },     // Local RIGHT (+X)
  { key: 'blue', transform: `rotateY(-90deg) translateZ(${DIE_HALF}px)` },    // Local LEFT (-X)
];

// Each rotation brings the exact winning color squarely onto the TOP (-Y) face of the 3D cube.
// At most one axis is non-zero (others are 0 / multiples of 360deg), so rotation order is invariant.
const TARGET_TOP_ROTATION: Record<ColorKey, { rx: number; ry: number; rz: number }> = {
  red: { rx: 0, ry: 0, rz: 0 },
  green: { rx: 180, ry: 0, rz: 0 },
  yellow: { rx: 90, ry: 0, rz: 0 },
  white: { rx: -90, ry: 0, rz: 0 },
  pink: { rx: 0, ry: 0, rz: -90 },
  blue: { rx: 0, ry: 0, rz: 90 },
};

// Isometric tabletop camera angles looking down onto the TOP face (hero face) + 2 shaded 3D side walls
const RESTING_CAMERA_ANGLES = [
  { camX: -52, camY: 34 },
  { camX: -54, camY: -28 },
  { camX: -51, camY: -38 },
];

const ColorDie3D: React.FC<{
  color: ColorKey;
  rollKey: number;
  delayIdx: number;
  settled: boolean;
}> = ({ color, rollKey, delayIdx, settled }) => {
  const target = TARGET_TOP_ROTATION[color];
  const cam = RESTING_CAMERA_ANGLES[delayIdx % RESTING_CAMERA_ANGLES.length];

  // Multi-turn 3D spin ending cleanly at exact target (modulo 360deg on each axis)
  const dirX = delayIdx === 1 ? -1 : 1;
  const dirY = delayIdx === 2 ? -1 : 1;
  const dirZ = delayIdx === 0 ? 1 : -1;
  const startRx = target.rx - dirX * (720 + delayIdx * 360);
  const startRy = target.ry - dirY * 720;
  const startRz = target.rz - dirZ * 360;

  const midRx1 = target.rx - dirX * 420;
  const midRy1 = target.ry - dirY * 390;
  const midRz1 = target.rz - dirZ * 200;

  const midRx2 = target.rx - dirX * 130;
  const midRy2 = target.ry - dirY * 110;
  const midRz2 = target.rz - dirZ * 60;

  const startX = delayIdx === 0 ? 12 : delayIdx === 2 ? -12 : 0;
  const bounceX = delayIdx === 0 ? -6 : delayIdx === 2 ? 6 : 3;
  const delay = delayIdx * 0.085;
  const shouldAnimate = rollKey > 0;

  return (
    <div
      className="relative flex flex-col items-center justify-end"
      style={{
        width: DIE_SIZE + 10,
        height: DIE_SIZE + 16,
        perspective: '580px',
      }}
    >
      {/* Dynamic Landing Shadow on Wooden Tray (expands on every bounce impact) */}
      <motion.div
        key={`shadow-${rollKey}`}
        initial={shouldAnimate ? { scale: 0.35, opacity: 0.15 } : false}
        animate={
          shouldAnimate
            ? {
                scale: [0.35, 0.55, 1.08, 0.7, 1.04, 0.88, 1],
                opacity: [0.15, 0.28, 0.62, 0.32, 0.58, 0.45, 0.58],
              }
            : { scale: 1, opacity: 0.58 }
        }
        transition={
          shouldAnimate
            ? {
                duration: 1.32,
                delay,
                times: [0, 0.2, 0.44, 0.62, 0.78, 0.9, 1],
                ease: 'easeOut',
              }
            : { duration: 0.2 }
        }
        className="absolute bottom-0.5 w-12 h-3.5 rounded-full bg-black/75 blur-[4px] pointer-events-none"
      />

      {/* Falling & Bouncing 3D Trajectory Wrapper */}
      <motion.div
        key={`fall-${rollKey}`}
        initial={
          shouldAnimate
            ? {
                y: -102,
                x: startX,
                scale: 0.74,
              }
            : false
        }
        animate={
          shouldAnimate
            ? {
                y: [-102, -52, 4, -30, 3, -11, 0],
                x: [startX, startX * 0.4, bounceX, bounceX * 0.5, -bounceX * 0.25, 0, 0],
                scale: [0.74, 0.88, 1.04, 0.96, 1.02, 0.99, 1],
              }
            : { y: 0, x: 0, scale: 1 }
        }
        transition={
          shouldAnimate
            ? {
                duration: 1.32,
                delay,
                times: [0, 0.2, 0.44, 0.62, 0.78, 0.9, 1],
                ease: ['easeIn', 'easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeOut'],
              }
            : { duration: 0.2 }
        }
        className="relative z-10 mb-2"
        style={{
          width: DIE_SIZE,
          height: DIE_SIZE,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Fixed Isometric 3D Camera Angle Looking Down at the Winning TOP Face */}
        <div
          className="w-full h-full relative"
          style={{
            transformStyle: 'preserve-3d',
            transform: `rotateX(${cam.camX}deg) rotateY(${cam.camY}deg)`,
          }}
        >
          {/* True 6-Face 3D Rotating Cube */}
          <motion.div
            key={`spin-${rollKey}`}
            initial={
              shouldAnimate
                ? { rotateX: startRx, rotateY: startRy, rotateZ: startRz }
                : false
            }
            animate={
              shouldAnimate
                ? {
                    rotateX: [startRx, midRx1, midRx2, target.rx + dirX * 14, target.rx],
                    rotateY: [startRy, midRy1, midRy2, target.ry + dirY * 12, target.ry],
                    rotateZ: [startRz, midRz1, midRz2, target.rz + dirZ * 8, target.rz],
                  }
                : { rotateX: target.rx, rotateY: target.ry, rotateZ: target.rz }
            }
            transition={
              shouldAnimate
                ? {
                    duration: 1.32,
                    delay,
                    times: [0, 0.42, 0.72, 0.88, 1],
                    ease: 'easeOut',
                  }
                : { duration: 0.25 }
            }
            className="w-full h-full relative"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {DIE_FACES.map((face) => {
              const def = COLOR_MAP[face.key];
              const isLandedTop = settled && face.key === color;
              const isSideDimmed = settled && face.key !== color;
              return (
                <div
                  key={face.key}
                  className="absolute inset-0 rounded-[9px] flex items-center justify-center overflow-hidden"
                  style={{
                    transform: face.transform,
                    backfaceVisibility: 'hidden',
                    background: `radial-gradient(circle at 30% 26%, ${def.tileTop} 0%, ${def.faceTop} 48%, ${def.tileBottom} 100%)`,
                    border: isLandedTop
                      ? '3.5px solid #ffffff'
                      : '2.5px solid rgba(255,255,255,0.85)',
                    boxShadow: isLandedTop
                      ? 'inset 0 3px 8px rgba(255,255,255,0.68), inset 0 -4px 6px rgba(0,0,0,0.22)'
                      : 'inset 0 2px 5px rgba(255,255,255,0.35), inset 0 -6px 10px rgba(0,0,0,0.42)',
                    filter: isLandedTop
                      ? 'brightness(1.08) saturate(1.12)'
                      : isSideDimmed
                      ? 'brightness(0.72) saturate(0.88)'
                      : 'brightness(1)',
                  }}
                >
                  {/* Glossy 3D Plastic Specular Highlight */}
                  <div className="absolute top-1 left-1.5 right-2 h-2.5 rounded-full bg-white/38 blur-[0.8px]" />
                  {/* Subtle Carved Center Pip for Clear 3D Spin Depth */}
                  <div
                    className="w-5 h-5 rounded-full border-2 border-white/55 shadow-inner"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 35%, rgba(255,255,255,0.45), rgba(0,0,0,0.12))',
                    }}
                  />
                </div>
              );
            })}
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

export const JiliColorGameCabinet: React.FC<ArcadeGameCommonProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio = 45,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [selectedChip, setSelectedChip] = useState<number>(10);
  const [phase, setPhase] = useState<RoundPhase>('betting');
  const [timeLeft, setTimeLeft] = useState<number>(BETTING_SECONDS);
  const [roundNum, setRoundNum] = useState<number>(1);

  const [myBets, setMyBets] = useState<Record<ColorKey, number>>({ ...EMPTY_BETS });
  const [betHistoryStack, setBetHistoryStack] = useState<
    { chipId: number; color: ColorKey; amount: number }[]
  >([]);
  const [lastRoundBets, setLastRoundBets] = useState<Record<ColorKey, number> | null>(null);

  const [players, setPlayers] = useState<TablePlayer[]>(() => INITIAL_PLAYERS);
  const [playerBetsById, setPlayerBetsById] = useState<
    Record<string, Record<ColorKey, number>>
  >({
    p1: { ...EMPTY_BETS },
    p2: { ...EMPTY_BETS },
    p3: { ...EMPTY_BETS },
    crowd: { ...EMPTY_BETS },
  });

  const [placedChips, setPlacedChips] = useState<PlacedChip[]>([]);
  const [flyingChips, setFlyingChips] = useState<FlyingChip[]>([]);

  const [dice, setDice] = useState<[ColorKey, ColorKey, ColorKey]>(['pink', 'blue', 'yellow']);
  const [rollKey, setRollKey] = useState<number>(0);
  const [history, setHistory] = useState<ColorKey[]>([
    'green',
    'white',
    'yellow',
    'red',
    'pink',
    'blue',
    'red',
    'yellow',
    'green',
    'pink',
    'white',
    'blue',
  ]);
  const [rampOpen, setRampOpen] = useState(false);
  const [jackpot, setJackpot] = useState(845414.53);
  const [lastWin, setLastWin] = useState(0);
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [winningSet, setWinningSet] = useState<Set<ColorKey>>(new Set());

  // Refs for accurate flying chip trajectories & live timer closure safety
  const stageRef = useRef<HTMLDivElement | null>(null);
  const playerAvatarRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const crowdAvatarRef = useRef<HTMLDivElement | null>(null);
  const userChipDockRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Record<ColorKey, HTMLButtonElement | null>>({
    yellow: null,
    white: null,
    pink: null,
    blue: null,
    red: null,
    green: null,
  });

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const phaseRef = useRef<RoundPhase>('betting');
  const timeLeftRef = useRef<number>(BETTING_SECONDS);
  const myBetsRef = useRef<Record<ColorKey, number>>(myBets);
  const playerBetsRef = useRef(playerBetsById);
  const placedChipsRef = useRef<PlacedChip[]>(placedChips);
  const playableBalanceRef = useRef<number>(0);

  const playableBalance = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  phaseRef.current = phase;
  timeLeftRef.current = timeLeft;
  myBetsRef.current = myBets;
  playerBetsRef.current = playerBetsById;
  placedChipsRef.current = placedChips;
  playableBalanceRef.current = playableBalance;

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const getRelativePoint = useCallback((el: HTMLElement | null) => {
    const stage = stageRef.current;
    if (!stage || !el) return null;
    const sRect = stage.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    return {
      cx: eRect.left - sRect.left + eRect.width / 2,
      cy: eRect.top - sRect.top + eRect.height / 2,
      left: eRect.left - sRect.left,
      top: eRect.top - sRect.top,
      width: eRect.width,
      height: eRect.height,
    };
  }, []);

  const tossChipWithAnimation = useCallback(
    (
      ownerId: string,
      ownerLabel: string,
      color: ColorKey,
      amount: number,
      playSound: boolean
    ): number => {
      const id = chipUid++;
      const xPct = 16 + Math.random() * 68;
      const yPct = 24 + Math.random() * 44;
      const rot = Math.round((Math.random() - 0.5) * 28);

      const sourceEl =
        ownerId === 'me'
          ? userChipDockRef.current
          : ownerId === 'crowd'
          ? crowdAvatarRef.current
          : playerAvatarRefs.current[ownerId] || null;
      const targetEl = tileRefs.current[color];

      const srcPt = getRelativePoint(sourceEl);
      const dstBox = getRelativePoint(targetEl);

      if (playSound) {
        casinoAudio.playButtonClick();
      }

      if (srcPt && dstBox) {
        const toX = dstBox.left + (dstBox.width * xPct) / 100;
        const toY = dstBox.top + (dstBox.height * yPct) / 100;

        const flight: FlyingChip = {
          id,
          amount,
          isMe: ownerId === 'me',
          fromX: srcPt.cx,
          fromY: srcPt.cy,
          toX,
          toY,
          ownerTag: ownerId === 'me' ? undefined : ownerLabel,
        };

        setFlyingChips((prev) => [...prev, flight]);

        schedule(() => {
          setFlyingChips((prev) => prev.filter((f) => f.id !== id));
          setPlacedChips((prev) => [
            ...prev.slice(-46),
            { id, color, amount, ownerId, ownerLabel, xPct, yPct, rot },
          ]);
        }, 460);
      } else {
        setPlacedChips((prev) => [
          ...prev.slice(-46),
          { id, color, amount, ownerId, ownerLabel, xPct, yPct, rot },
        ]);
      }

      return id;
    },
    [getRelativePoint, schedule]
  );

  const flyWinningCoinsBack = useCallback(
    (finalDice: [ColorKey, ColorKey, ColorKey]) => {
      const winColors = new Set(finalDice);
      const winners = placedChipsRef.current.filter((c) => winColors.has(c.color)).slice(0, 16);
      const returnFlights: FlyingChip[] = [];

      winners.forEach((chip) => {
        const box = getRelativePoint(tileRefs.current[chip.color]);
        const destEl =
          chip.ownerId === 'me'
            ? userChipDockRef.current
            : chip.ownerId === 'crowd'
            ? crowdAvatarRef.current
            : playerAvatarRefs.current[chip.ownerId] || null;
        const dstPt = getRelativePoint(destEl);
        if (!box || !dstPt) return;

        returnFlights.push({
          id: chipUid++,
          amount: chip.amount,
          isMe: chip.ownerId === 'me',
          fromX: box.left + (box.width * chip.xPct) / 100,
          fromY: box.top + (box.height * chip.yPct) / 100,
          toX: dstPt.cx,
          toY: dstPt.cy,
          returning: true,
        });
      });

      if (returnFlights.length > 0) {
        setFlyingChips((prev) => [...prev, ...returnFlights]);
        schedule(() => {
          const ids = new Set(returnFlights.map((f) => f.id));
          setFlyingChips((prev) => prev.filter((f) => !ids.has(f.id)));
        }, 560);
      }
    },
    [getRelativePoint, schedule]
  );

  // Automatic Round Execution when 15s Betting Timer Hits 0
  const executeRoundResolution = useCallback(async () => {
    if (phaseRef.current !== 'betting') return;
    phaseRef.current = 'rolling';
    setPhase('rolling');
    setRampOpen(true);
    setErrorMsg(null);
    setLastWin(0);
    setWinningSet(new Set());

    const wagerSnapshot = { ...myBetsRef.current };
    const userTotalStake = Object.values(wagerSnapshot).reduce((s, v) => s + v, 0);

    let activeUserStake = 0;
    if (userTotalStake > 0) {
      setLastRoundBets(wagerSnapshot);
      if (playableBalanceRef.current >= userTotalStake) {
        setBannerText(`BET LOCKED ₹${userTotalStake} • ROLLING!`);
        try {
          const updated = await arcadeWager(gameId, gameName, userTotalStake);
          if (!mountedRef.current) return;
          onWalletUpdated(updated);
          activeUserStake = userTotalStake;
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Bet skipped: insufficient balance');
        }
      } else {
        setErrorMsg('Insufficient balance — bet skipped this round');
      }
    } else {
      setBannerText('TIME UP • ROLLING DICE...');
    }

    // Play bouncing wooden dice sounds
    [100, 340, 580, 840, 1100].forEach((ms, i) => {
      schedule(() => casinoAudio.playDiceBounce(1 - i * 0.14), ms);
    });

    // Calibrated outcome respecting winRatio when user participated
    const randColor = () => COLORS[Math.floor(Math.random() * COLORS.length)].key;
    let finalDice: [ColorKey, ColorKey, ColorKey];

    if (activeUserStake > 0) {
      const bettedColors = (Object.keys(wagerSnapshot) as ColorKey[]).filter(
        (k) => wagerSnapshot[k] > 0
      );
      const unbettedColors = COLORS.map((c) => c.key).filter((k) => wagerSnapshot[k] === 0);
      const ratio = Math.max(5, Math.min(95, winRatio)) / 100;
      const shouldFavorWin = Math.random() < ratio;

      if (shouldFavorWin && bettedColors.length > 0) {
        const heroColor = bettedColors[Math.floor(Math.random() * bettedColors.length)];
        const r = Math.random();
        if (r < 0.06) {
          finalDice = [heroColor, heroColor, heroColor];
        } else if (r < 0.34) {
          finalDice = [heroColor, heroColor, randColor()];
        } else {
          const o1 =
            unbettedColors.length > 0
              ? unbettedColors[Math.floor(Math.random() * unbettedColors.length)]
              : randColor();
          const o2 =
            unbettedColors.length > 0
              ? unbettedColors[Math.floor(Math.random() * unbettedColors.length)]
              : randColor();
          finalDice = [heroColor, o1, o2];
        }
      } else if (unbettedColors.length > 0) {
        finalDice = [
          unbettedColors[Math.floor(Math.random() * unbettedColors.length)],
          unbettedColors[Math.floor(Math.random() * unbettedColors.length)],
          unbettedColors[Math.floor(Math.random() * unbettedColors.length)],
        ];
      } else {
        finalDice = [randColor(), randColor(), randColor()];
      }
    } else {
      finalDice = [randColor(), randColor(), randColor()];
    }

    // Launch the 3 big 3D cubes tumbling down from the wooden chute right onto finalDice!
    setDice(finalDice);
    setRollKey((k) => k + 1);
    schedule(() => setRampOpen(false), 900);

    // Reveal Result & Payout right as the 3D cubes finish their final bounce
    schedule(async () => {
      setRampOpen(false);
      phaseRef.current = 'result';
      setPhase('result');
      setWinningSet(new Set(finalDice));
      setHistory((prev) => [...finalDice, ...prev].slice(0, 60));

      // Settle ONLY players who bet!
      const currentBotBets = playerBetsRef.current;
      setPlayers((prev) =>
        prev.map((p) => {
          const pBets = currentBotBets[p.id] || EMPTY_BETS;
          const pTotalStaked = Object.values(pBets).reduce((a, b) => a + b, 0);
          if (pTotalStaked <= 0) {
            return { ...p, lastWinPopup: null, lastBetText: null };
          }
          let pWin = 0;
          (Object.keys(pBets) as ColorKey[]).forEach((cKey) => {
            const st = pBets[cKey];
            if (st <= 0) return;
            const m = finalDice.filter((d) => d === cKey).length;
            if (m === 1) pWin += st * 2;
            else if (m === 2) pWin += st * 3;
            else if (m === 3) pWin += st * 10;
          });
          const nextBal = Math.round((p.balance + pWin) * 100) / 100;
          return {
            ...p,
            balance: nextBal < 300 ? nextBal + 2500 : nextBal,
            lastWinPopup: pWin > 0 ? pWin : null,
            lastBetText: pWin > 0 ? `Won ₹${pWin}` : null,
          };
        })
      );

      // Fly winning chips back to winners
      flyWinningCoinsBack(finalDice);

      // Settle User Prize ONLY if User Placed a Bet AND Their Exact Betted Color Landed on the Dice
      if (activeUserStake > 0) {
        let payout = 0;
        (Object.keys(wagerSnapshot) as ColorKey[]).forEach((cKey) => {
          const st = wagerSnapshot[cKey];
          if (st <= 0) return;
          const matches = finalDice.filter((d) => d === cKey).length;
          if (matches === 1) payout += st * 2;
          else if (matches === 2) payout += st * 3;
          else if (matches === 3) payout += st * 10;
        });
        payout = Math.round(payout * 100) / 100;
        setLastWin(payout);

        if (payout > 0) {
          setBannerText(`YOU WON ${formatINR(payout)}!`);
          casinoAudio.playWinFanfare();
        } else {
          setBannerText('NO COLOR MATCH • NO REWARD');
          casinoAudio.playLossThud();
        }

        try {
          const updated = await arcadePayout(
            gameId,
            gameName,
            activeUserStake,
            payout,
            `Color Game [${finalDice.join(', ')}]`
          );
          if (mountedRef.current) onWalletUpdated(updated);
        } catch {
          // ignore
        }
      } else {
        setLastWin(0);
        setBannerText(
          `RESULT: ${finalDice.map((d) => COLOR_MAP[d].label).join(' • ')} (NO BET)`
        );
      }

      // Hold Result for 3.0 seconds, then AUTOMATICALLY start Next Betting Round!
      schedule(() => {
        setMyBets({ ...EMPTY_BETS });
        setBetHistoryStack([]);
        setPlayerBetsById({
          p1: { ...EMPTY_BETS },
          p2: { ...EMPTY_BETS },
          p3: { ...EMPTY_BETS },
          crowd: { ...EMPTY_BETS },
        });
        setPlacedChips([]);
        setWinningSet(new Set());
        setPlayers((prev) =>
          prev.map((p) => ({
            ...p,
            lastWinPopup: null,
            lastBetText: null,
            lastBetColor: null,
          }))
        );
        setRoundNum((n) => n + 1);
        timeLeftRef.current = BETTING_SECONDS;
        setTimeLeft(BETTING_SECONDS);
        phaseRef.current = 'betting';
        setPhase('betting');
        setBannerText('NEW ROUND — PLACE YOUR BETS!');
      }, 3000);
    }, 1500);
  }, [flyWinningCoinsBack, gameId, gameName, onWalletUpdated, schedule, winRatio]);

  const executeRoundRef = useRef(executeRoundResolution);
  executeRoundRef.current = executeRoundResolution;

  // Master 1-Second Round Countdown Loop + Live Side Player Betting Loop
  useEffect(() => {
    mountedRef.current = true;

    const jpTimer = window.setInterval(() => {
      setJackpot((j) => Math.round((j + Math.random() * 1.4) * 100) / 100);
    }, 1800);

    // 1-second authoritative round timer
    const clockInterval = window.setInterval(() => {
      if (!mountedRef.current || phaseRef.current !== 'betting') return;
      const next = timeLeftRef.current - 1;
      if (next <= 0) {
        timeLeftRef.current = 0;
        setTimeLeft(0);
        void executeRoundRef.current();
      } else {
        timeLeftRef.current = next;
        setTimeLeft(next);
        if (next <= 3) {
          casinoAudio.playPegTick(1.1);
        }
      }
    }, 1000);

    // Side players place live bets during betting phase (only while timer > 1)
    const botChips = [10, 10, 50, 50, 100, 100];
    const placeOneSidePlayerBet = () => {
      if (!mountedRef.current || phaseRef.current !== 'betting' || timeLeftRef.current <= 1) {
        return;
      }
      const botChipCount = placedChipsRef.current.filter((c) => c.ownerId !== 'me').length;
      if (botChipCount >= 22) return;

      const actors = ['p1', 'p2', 'p3', 'crowd'] as const;
      const actorId = actors[Math.floor(Math.random() * actors.length)];
      const chosenColor = COLORS[Math.floor(Math.random() * COLORS.length)].key;
      const amount = botChips[Math.floor(Math.random() * botChips.length)];

      if (actorId === 'crowd') {
        tossChipWithAnimation('crowd', 'VIP', chosenColor, amount, false);
        setPlayerBetsById((prev) => ({
          ...prev,
          crowd: {
            ...prev.crowd,
            [chosenColor]: prev.crowd[chosenColor] + amount,
          },
        }));
      } else {
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id !== actorId || p.balance < amount) return p;
            return {
              ...p,
              balance: Math.round((p.balance - amount) * 100) / 100,
              lastBetText: `₹${amount} ${COLOR_MAP[chosenColor].label}`,
              lastBetColor: chosenColor,
              lastWinPopup: null,
            };
          })
        );
        const pName =
          INITIAL_PLAYERS.find((p) => p.id === actorId)?.name.slice(-3) || 'VIP';
        tossChipWithAnimation(actorId, pName, chosenColor, amount, false);
        setPlayerBetsById((prev) => ({
          ...prev,
          [actorId]: {
            ...prev[actorId],
            [chosenColor]: prev[actorId][chosenColor] + amount,
          },
        }));
      }
    };

    const botLoop = window.setInterval(() => {
      if (phaseRef.current === 'betting' && timeLeftRef.current > 1) {
        placeOneSidePlayerBet();
      }
    }, 1050);

    return () => {
      mountedRef.current = false;
      window.clearInterval(jpTimer);
      window.clearInterval(clockInterval);
      window.clearInterval(botLoop);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [tossChipWithAnimation]);

  const totalMyStake = useMemo(
    () => Object.values(myBets).reduce((sum, v) => sum + v, 0),
    [myBets]
  );

  const totalBoardByColor = useMemo(() => {
    const totals: Record<ColorKey, number> = { ...EMPTY_BETS };
    COLORS.forEach(({ key }) => {
      totals[key] =
        myBets[key] +
        (playerBetsById.p1?.[key] || 0) +
        (playerBetsById.p2?.[key] || 0) +
        (playerBetsById.p3?.[key] || 0) +
        (playerBetsById.crowd?.[key] || 0);
    });
    return totals;
  }, [myBets, playerBetsById]);

  const roadmapStats = useMemo(() => {
    const counts: Record<ColorKey, number> = { ...EMPTY_BETS };
    history.forEach((c) => {
      counts[c]++;
    });
    const total = Math.max(1, history.length);
    return COLORS.map((c) => ({
      ...c,
      pct: ((counts[c.key] / total) * 100).toFixed(1),
    }));
  }, [history]);

  const canBetNow = phase === 'betting' && timeLeft > 0;

  const placeChipOnColor = (color: ColorKey) => {
    if (!canBetNow) {
      setErrorMsg('Betting closed! Wait for the next round timer.');
      return;
    }
    casinoAudio.unlock();
    if (totalMyStake + selectedChip > playableBalance) {
      setErrorMsg('Insufficient balance for this chip.');
      casinoAudio.playLossThud();
      return;
    }
    if (totalMyStake + selectedChip > 50000) {
      setErrorMsg('Maximum round bet is ₹50,000.');
      return;
    }
    setErrorMsg(null);
    const chipId = tossChipWithAnimation('me', 'YOU', color, selectedChip, true);
    setMyBets((prev) => ({ ...prev, [color]: prev[color] + selectedChip }));
    setBetHistoryStack((prev) => [...prev, { chipId, color, amount: selectedChip }]);
  };

  const handleUndo = () => {
    if (!canBetNow || betHistoryStack.length === 0) return;
    casinoAudio.playButtonClick();
    const last = betHistoryStack[betHistoryStack.length - 1];
    setBetHistoryStack((prev) => prev.slice(0, -1));
    setMyBets((prev) => ({
      ...prev,
      [last.color]: Math.max(0, prev[last.color] - last.amount),
    }));
    setPlacedChips((prev) => prev.filter((c) => c.id !== last.chipId));
  };

  const handleClear = () => {
    if (!canBetNow || totalMyStake === 0) return;
    casinoAudio.playButtonClick();
    setMyBets({ ...EMPTY_BETS });
    setBetHistoryStack([]);
    setPlacedChips((prev) => prev.filter((c) => c.ownerId !== 'me'));
  };

  const handleDouble = () => {
    if (!canBetNow || totalMyStake === 0) return;
    if (totalMyStake * 2 > playableBalance) {
      setErrorMsg('Not enough balance to double bets.');
      return;
    }
    casinoAudio.playButtonClick();
    const entries = (Object.keys(myBets) as ColorKey[]).filter((k) => myBets[k] > 0);
    entries.forEach((cKey) => {
      tossChipWithAnimation('me', 'YOU', cKey, myBets[cKey], false);
    });
    setMyBets((prev) => {
      const next = { ...prev };
      entries.forEach((k) => {
        next[k] = next[k] * 2;
      });
      return next;
    });
  };

  const handleAgain = () => {
    if (!canBetNow || !lastRoundBets) return;
    const needed = Object.values(lastRoundBets).reduce((s, v) => s + v, 0);
    if (needed <= 0) return;
    if (needed > playableBalance) {
      setErrorMsg('Not enough balance to repeat last bet.');
      return;
    }
    casinoAudio.playButtonClick();
    (Object.keys(lastRoundBets) as ColorKey[]).forEach((cKey) => {
      if (lastRoundBets[cKey] > 0) {
        tossChipWithAnimation('me', 'YOU', cKey, lastRoundBets[cKey], false);
      }
    });
    setMyBets({ ...lastRoundBets });
    setBetHistoryStack([]);
  };

  const timerUrgent = phase === 'betting' && timeLeft <= 3;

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
      {/* Full-Bleed Night Carnival Plaza Stage */}
      <div
        ref={stageRef}
        className="flex-1 flex flex-col justify-between relative overflow-hidden bg-[#1a1333]"
      >
        <img
          src={carnivalBgImg}
          alt="Carnival Color Game"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-top opacity-95 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/35 via-transparent to-[#241005]/95 pointer-events-none" />

        {/* ============================================================
            LIVE FLYING COINS OVERLAY (Player Account -> Random Box Spot)
           ============================================================ */}
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
          {flyingChips.map((fc) => {
            const midX = (fc.fromX + fc.toX) / 2;
            const midY = Math.min(fc.fromY, fc.toY) - 42;
            return (
              <motion.div
                key={fc.id}
                initial={{
                  x: fc.fromX - 14,
                  y: fc.fromY - 14,
                  scale: 0.72,
                  opacity: 0.95,
                  rotate: 0,
                }}
                animate={{
                  x: [fc.fromX - 14, midX - 14, fc.toX - 14],
                  y: [fc.fromY - 14, midY - 14, fc.toY - 14],
                  scale: fc.returning ? [1, 1.15, 0.55] : [0.72, 1.18, 0.95],
                  rotate: [0, 180, 360],
                  opacity: fc.returning ? [1, 1, 0] : [0.95, 1, 1],
                }}
                transition={{
                  duration: fc.returning ? 0.54 : 0.45,
                  ease: 'easeOut',
                }}
                className="absolute top-0 left-0 flex flex-col items-center"
              >
                <CasinoCoin3D amount={fc.amount} isMe={fc.isMe} size="sm" />
                {fc.ownerTag && !fc.returning && (
                  <span className="mt-0.5 px-1 rounded bg-black/75 text-[7.5px] font-black text-amber-200 leading-tight">
                    ₹{fc.amount}
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Left Floating JILI Tab + Settings */}
        <div className="absolute left-0 top-[42%] z-30 flex flex-col gap-1">
          <div
            className="px-1 py-1.5 rounded-r-lg border-y border-r border-amber-400/75 bg-gradient-to-b from-[#6b3c10] to-[#3a1608] shadow-lg"
            style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
          >
            <span className="text-[9.5px] font-black tracking-[0.2em] text-amber-300">JILI</span>
          </div>
          <button
            type="button"
            onClick={() => {
              casinoAudio.playButtonClick();
              setShowInfoModal(true);
            }}
            aria-label="Rules"
            className="w-6 h-7 rounded-r-lg bg-[#523015]/95 border-y border-r border-amber-400/60 text-amber-200 flex items-center justify-center shadow"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* ============================================================
            1. TOP JACKPOT + LEFT PLAYERS/TIMER + 3D RAMP + RIGHT ROADMAP
           ============================================================ */}
        <div className="relative z-10 flex flex-col px-1.5 pt-1.5">
          {/* Top JACKPOT + Live Round Clock Strip */}
          <div className="flex items-center justify-between gap-2 px-1">
            {/* Live Circular Round Countdown Clock (Matches Screenshot 10 Left Timer!) */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 shadow-lg transition ${
                timerUrgent
                  ? 'bg-red-700/95 border-yellow-300 animate-pulse shadow-[0_0_16px_rgba(239,68,68,0.9)]'
                  : phase === 'betting'
                  ? 'bg-emerald-900/90 border-emerald-400/80'
                  : 'bg-amber-900/90 border-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-yellow-200" />
              <span className="text-xs font-black font-mono-num text-white">
                {phase === 'betting'
                  ? `${timeLeft}s`
                  : phase === 'rolling'
                  ? 'ROLL'
                  : 'WIN'}
              </span>
            </div>

            {/* Center JACKPOT Counter */}
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#2e120a]/95 border-2 border-amber-400/80 shadow-lg">
                <span className="text-[10px] font-black text-amber-300 tracking-wide">JACKPOT</span>
                <span className="text-xs font-black font-mono-num text-yellow-200 tracking-wider">
                  {jackpot.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Round # Pill */}
            <span className="px-2 py-1 rounded-full bg-black/65 border border-amber-400/40 text-[10px] font-black font-mono-num text-amber-200">
              #{roundNum}
            </span>
          </div>

          {/* Middle 3-Column Stage (Expanded Center Wooden Ramp & Large 3D Tumbling Dice) */}
          <div className="flex items-start justify-between gap-1.5 mt-1.5">
            {/* LEFT LIVE PLAYERS */}
            <div className="w-[70px] shrink-0 space-y-1 z-20">
              {players.map((p) => (
                <div
                  key={p.id}
                  ref={(el) => {
                    playerAvatarRefs.current[p.id] = el;
                  }}
                  className="relative rounded-lg bg-black/68 border border-amber-400/50 px-1 py-0.5 flex flex-col items-center shadow-md"
                >
                  <div className="flex items-center gap-1 w-full justify-center">
                    <div
                      className="w-6 h-6 shrink-0 rounded-full border border-amber-300 flex items-center justify-center text-[8.5px] font-black text-white shadow"
                      style={{ background: p.avatarBg }}
                    >
                      {p.initials}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[7px] font-bold text-slate-300 truncate">{p.name}</div>
                      <div className="text-[8px] font-black font-mono-num text-amber-300">
                        ₹{Math.round(p.balance)}
                      </div>
                    </div>
                  </div>

                  {p.lastBetText && (
                    <motion.div
                      key={`${p.id}-${p.lastBetText}`}
                      initial={{ scale: 0.82, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mt-0.5 w-full rounded px-1 py-[0.5px] text-center"
                      style={{
                        backgroundColor: p.lastWinPopup
                          ? '#15803d'
                          : p.lastBetColor
                          ? `${COLOR_MAP[p.lastBetColor].tileBottom}dd`
                          : 'rgba(0,0,0,0.65)',
                      }}
                    >
                      <span className="text-[7px] font-black text-white truncate block">
                        {p.lastBetText}
                      </span>
                    </motion.div>
                  )}

                  <AnimatePresence>
                    {p.lastWinPopup && (
                      <motion.span
                        initial={{ y: 4, opacity: 0 }}
                        animate={{ y: -12, opacity: 1 }}
                        exit={{ y: -20, opacity: 0 }}
                        className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-emerald-500 border border-yellow-200 text-[8.5px] font-black text-white whitespace-nowrap shadow-lg"
                      >
                        +₹{p.lastWinPopup}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              ))}

              <div
                ref={crowdAvatarRef}
                className="rounded-md bg-black/70 border border-amber-400/40 py-0.5 flex items-center justify-center gap-1 text-[9.5px] font-black text-white shadow"
              >
                <Users className="w-3 h-3 text-amber-300" />
                <span>{Math.max(10, Math.min(99, onlinePlayers))}</span>
              </div>
            </div>

            {/* CENTER LARGE 3D OAK WOODEN DICE RAMP & TUMBLING 3D CUBES */}
            <div
              className="flex-1 max-w-[238px] sm:max-w-[260px] mx-auto flex flex-col items-center"
              style={{ perspective: '740px' }}
            >
              <div
                className="w-full rounded-t-2xl border-[4px] border-[#b0763c] shadow-[0_14px_28px_rgba(0,0,0,0.9)] overflow-hidden relative"
                style={{
                  transform: 'rotateX(6deg)',
                  background:
                    'linear-gradient(180deg, #b58047 0%, #deb47f 42%, #c9975d 76%, #9a6532 100%)',
                }}
              >
                {/* Upper Ramp Backboard with Hinged Release Gate */}
                <div className="h-[94px] sm:h-[106px] flex flex-col items-center justify-center relative border-b-2 border-[#7c4d21]/70 px-2 shadow-[inset_0_12px_18px_rgba(64,33,9,0.46)]">
                  <div className="text-center select-none opacity-65 -mt-3">
                    <div
                      className="text-xl sm:text-2xl font-black tracking-tight text-[#6b3d16] leading-none"
                      style={{ fontFamily: 'Georgia, serif' }}
                    >
                      COLOR GAME
                    </div>
                    <div className="text-[8.5px] font-black tracking-[0.22em] text-[#7a471b]/80 mt-0.5">
                      3D DICE CHUTE
                    </div>
                  </div>
                  {/* Hinged Wooden Drop Flap */}
                  <motion.div
                    animate={{ rotateX: rampOpen ? 72 : 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                    style={{ transformOrigin: 'top center' }}
                    className="absolute bottom-0 inset-x-2 h-6 rounded-t bg-gradient-to-b from-[#e4be8b] to-[#c48f55] border-t-2 border-x-2 border-[#7c4d21]/70 flex items-start justify-between px-4 pt-1 shadow-md will-change-transform"
                  >
                    <span className="w-2.5 h-2 rounded-xs bg-slate-200 border border-slate-600" />
                    <span className="w-2.5 h-2 rounded-xs bg-slate-200 border border-slate-600" />
                  </motion.div>
                </div>

                {/* Lower 3D Wooden Landing Tray with 3 Large True-3D Rolling Cubes */}
                <div
                  className="h-[88px] sm:h-[98px] flex items-end justify-center gap-2 sm:gap-3 px-1.5 pb-2 relative overflow-visible"
                  style={{
                    background:
                      'linear-gradient(180deg, #d7a870 0%, #ebd0a7 58%, #b87e42 100%)',
                    boxShadow: 'inset 0 12px 18px rgba(74,40,12,0.52)',
                  }}
                >
                  {dice.map((dieColor, i) => (
                    <ColorDie3D
                      key={i}
                      color={dieColor}
                      rollKey={rollKey}
                      delayIdx={i}
                      settled={phase !== 'rolling'}
                    />
                  ))}
                </div>

                {/* Crisp Exact Landed Top-Color Readout Strip (Always 100% Synced with 3D Dice Top Faces) */}
                <div className="bg-[#3d1e0a]/95 border-t border-amber-400/40 px-2 py-1 flex items-center justify-center gap-1.5">
                  {phase === 'rolling' ? (
                    <span className="text-[8.5px] font-black tracking-widest text-amber-300 animate-pulse">
                      ROLLING 3D DICE...
                    </span>
                  ) : (
                    dice.map((d, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-black/55 border border-white/20 text-[8px] font-black text-white"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs border border-white/80 shrink-0"
                          style={{ backgroundColor: COLOR_MAP[d].faceTop }}
                        />
                        {COLOR_MAP[d].label}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="w-[96%] h-2 rounded-b-lg bg-gradient-to-b from-[#8c5828] to-[#4f2e10] border-x border-b border-[#3a1f09] shadow-xl" />
            </div>

            {/* RIGHT ROADMAP + ODDS */}
            <div className="w-[72px] shrink-0 space-y-1 z-20">
              <div className="rounded-lg bg-[#3b1c14]/92 border-2 border-amber-500/70 p-1 shadow-lg">
                <div className="text-[8.5px] font-black text-amber-200 text-center">ROADMAP</div>
                <div className="flex items-center justify-center gap-1 my-1">
                  {history.slice(0, 3).map((c, idx) => (
                    <span
                      key={idx}
                      className="w-3.5 h-3.5 rounded-xs border border-white/75 shadow"
                      style={{ backgroundColor: COLOR_MAP[c].faceTop }}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-0.5">
                  {roadmapStats.map((s) => (
                    <div
                      key={s.key}
                      className="rounded px-0.5 py-0.5 text-center text-[7.5px] font-black font-mono-num text-slate-950"
                      style={{ backgroundColor: s.faceTop }}
                    >
                      {s.pct}%
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-[#4a2612]/92 border border-amber-400/65 px-1 py-0.5 text-[8.5px] font-black font-mono-num text-amber-200 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span>1×</span>
                  <span>1:1</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>2×</span>
                  <span>1:2</span>
                </div>
                <div className="flex items-center justify-between text-yellow-300">
                  <span>3×</span>
                  <span>1:9</span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Phase Banner */}
          <div className="min-h-[22px] flex items-center justify-center mt-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10.5px] font-black tracking-wide shadow-md ${
                errorMsg
                  ? 'bg-red-950/95 border border-red-400/60 text-red-200'
                  : phase === 'betting'
                  ? 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 text-white border border-emerald-200/70'
                  : phase === 'rolling'
                  ? 'bg-gradient-to-r from-amber-600 via-orange-500 to-amber-600 text-white border border-yellow-200'
                  : 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-red-950 border border-yellow-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {errorMsg || bannerText}
            </span>
          </div>
        </div>

        {/* ============================================================
            2. 3D PERSPECTIVE WOODEN 6-COLOR BETTING BOXES (Positioned Lower & Balanced)
           ============================================================ */}
        <div
          className="relative z-20 mt-auto flex flex-col justify-end px-2.5 pt-1 pb-1.5"
          style={{ perspective: '900px' }}
        >
          <div
            className="w-full rounded-2xl p-2 border-t-[3px] border-x-[4px] border-b-[9px] border-t-[#f5d8a8] border-x-[#a66d36] border-b-[#593310] shadow-[0_14px_28px_rgba(0,0,0,0.88)]"
            style={{
              transform: 'rotateX(11deg)',
              transformOrigin: 'center bottom',
              background:
                'linear-gradient(180deg, #e7c28e 0%, #c68c4c 52%, #996228 100%)',
            }}
          >
            {/* 3×2 Physical 3D Recessed Color Boxes */}
            <div className="grid grid-cols-3 gap-2">
              {COLORS.map((c) => {
                const myAmt = myBets[c.key];
                const totalAmt = totalBoardByColor[c.key];
                const boxChips = placedChips.filter((ch) => ch.color === c.key);
                const isWinner = winningSet.has(c.key);
                const matchCount = isWinner ? dice.filter((d) => d === c.key).length : 0;

                return (
                  <button
                    key={c.key}
                    ref={(el) => {
                      tileRefs.current[c.key] = el;
                    }}
                    type="button"
                    disabled={!canBetNow}
                    onClick={() => placeChipOnColor(c.key)}
                    className={`relative h-[74px] sm:h-[84px] rounded-xl overflow-visible active:translate-y-[3px] transition-all ${
                      isWinner ? 'z-20 scale-[1.03]' : 'z-10'
                    } ${!canBetNow && !isWinner ? 'opacity-85' : ''}`}
                    style={{
                      background: `linear-gradient(180deg, ${c.tileTop} 0%, ${c.tileBottom} 100%)`,
                      borderTop: `2.5px solid ${c.tileBorder}`,
                      borderLeft: `2.5px solid ${c.tileBorder}`,
                      borderRight: `2.5px solid ${c.tileDepth}`,
                      borderBottom: `6px solid ${c.tileDepth}`,
                      boxShadow: isWinner
                        ? `0 0 24px ${c.glow}, inset 0 3px 10px rgba(255,255,255,0.65)`
                        : 'inset 0 3px 8px rgba(255,255,255,0.42), inset 0 -5px 8px rgba(0,0,0,0.34), 0 5px 10px rgba(0,0,0,0.52)',
                    }}
                  >
                    {/* 3D Gloss Bevel Highlight */}
                    <div className="pointer-events-none absolute top-1 inset-x-2 h-2.5 rounded-full bg-white/30 blur-[1px]" />

                    {/* Top-Left Crisp Color Name + Top-Right Table Total */}
                    <div className="pointer-events-none absolute top-1 inset-x-1.5 z-20 flex items-center justify-between">
                      <span
                        className={`text-[8.5px] font-black tracking-wider ${c.labelColor}`}
                      >
                        {c.label}
                      </span>
                      {totalAmt > 0 && (
                        <span className="px-1 py-[1px] rounded bg-black/65 border border-white/25 text-[8px] font-black font-mono-num text-amber-200 leading-none">
                          ₹{formatChipShort(totalAmt)}
                        </span>
                      )}
                    </div>

                    {/* Result / Personal Win Multiplier Badge */}
                    {matchCount > 0 && (
                      <span
                        className={`absolute -top-2.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full border-2 text-[9px] font-black shadow-xl whitespace-nowrap ${
                          myAmt > 0
                            ? 'bg-gradient-to-b from-yellow-200 to-amber-500 border-white text-red-950 animate-bounce'
                            : 'bg-slate-900/90 border-amber-300/70 text-amber-200'
                        }`}
                      >
                        {myAmt > 0
                          ? `YOU WIN ${matchCount === 3 ? '1:9' : matchCount === 2 ? '1:2' : '1:1'}`
                          : `DICE ×${matchCount}`}
                      </span>
                    )}

                    {/* Scattered 3D Coins Landed at Random Coordinates Inside This Color Box */}
                    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
                      {boxChips.map((chip) => (
                        <div
                          key={chip.id}
                          style={{
                            position: 'absolute',
                            left: `${chip.xPct}%`,
                            top: `${chip.yPct}%`,
                            transform: `translate(-50%, -50%) rotate(${chip.rot}deg)`,
                          }}
                        >
                          <CasinoCoin3D
                            amount={chip.amount}
                            isMe={chip.ownerId === 'me'}
                            size="xs"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Bottom User Stake Readout */}
                    <div className="absolute bottom-1 inset-x-1 z-20 flex items-center justify-center">
                      <span
                        className={`px-1.5 py-[1px] rounded-full text-[10px] font-black font-mono-num leading-tight ${
                          myAmt > 0
                            ? 'bg-black/80 border border-yellow-300 text-yellow-200 shadow-md'
                            : 'bg-black/30 text-white/95'
                        }`}
                      >
                        {myAmt > 0 ? `You ₹${myAmt}` : 'Tap to Bet'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Wooden Table Front Rail Info */}
            <div className="mt-1.5 flex items-center justify-between px-1 text-[10.5px] font-black font-mono-num text-[#361705]">
              <span>Balance: {formatINR(playableBalance)}</span>
              <span>Your Bet: {formatINR(totalMyStake)}</span>
            </div>
          </div>
        </div>

        {/* ============================================================
            3. BOTTOM CHIP SELECTOR & TIMER STATUS DECK
           ============================================================ */}
        <div
          className="relative z-20 shrink-0 px-2 pt-1.5 pb-2.5 border-t-2 border-amber-500/60"
          style={{
            background: 'linear-gradient(180deg, #8c5423 0%, #522b0e 100%)',
          }}
        >
          {/* Chip Value Selector (Source Dock for User Flying Coins!) */}
          <div ref={userChipDockRef} className="flex items-center justify-center gap-2 mb-1.5">
            {CHIP_VALUES.map((val) => {
              const active = selectedChip === val;
              const st = CHIP_STYLE[val];
              return (
                <button
                  key={val}
                  type="button"
                  disabled={!canBetNow}
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setSelectedChip(val);
                  }}
                  className={`w-10 h-10 rounded-full border-[3px] border-dashed flex items-center justify-center text-[10px] font-black font-mono-num text-white shadow-[0_3px_0_rgba(0,0,0,0.65)] transition ${
                    active
                      ? 'scale-115 ring-2 ring-yellow-300 shadow-[0_0_14px_rgba(250,204,21,0.95)] -translate-y-0.5'
                      : 'opacity-85 hover:opacity-100'
                  } disabled:opacity-45`}
                  style={{ backgroundColor: st.bg, borderColor: st.ring }}
                >
                  {formatChipShort(val)}
                </button>
              );
            })}
          </div>

          {/* Bottom Controls: Again | Live Countdown Pill | ×2 Double | Undo | Clear */}
          <div className="mx-auto max-w-[404px] flex items-center justify-between gap-1.5">
            <button
              type="button"
              disabled={!canBetNow || !lastRoundBets}
              onClick={handleAgain}
              className="w-12 h-11 rounded-full bg-[#3b1f0c] border-2 border-amber-400/70 flex flex-col items-center justify-center text-amber-100 active:scale-95 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="text-[7.5px] font-black">again</span>
            </button>

            {/* Live Automatic Round Status Bar */}
            <div
              className={`flex-1 min-h-[44px] rounded-full border-2 px-3 flex flex-col items-center justify-center shadow-inner ${
                timerUrgent
                  ? 'bg-red-800/90 border-yellow-300 text-yellow-100'
                  : phase === 'betting'
                  ? 'bg-emerald-950/90 border-emerald-400/75 text-emerald-100'
                  : 'bg-[#2a1207]/95 border-amber-400/80 text-amber-200'
              }`}
            >
              <span className="text-[11px] font-black tracking-wide leading-none">
                {phase === 'betting' ? (
                  `BETTING OPEN • ${timeLeft}s LEFT`
                ) : phase === 'rolling' ? (
                  'BETTING CLOSED • DROPPING DICE'
                ) : lastWin > 0 ? (
                  <>
                    WON <SmoothWinNumber value={lastWin} formatter={formatINR} /> • NEXT SOON
                  </>
                ) : (
                  'RESULT OUT • NEXT ROUND SOON'
                )}
              </span>
              <span className="text-[9px] font-bold opacity-85 mt-0.5 leading-none">
                {phase === 'betting'
                  ? totalMyStake > 0
                    ? `Active Bet ₹${totalMyStake} — Tap colors to add`
                    : 'Tap any 3D color box before 0s!'
                  : 'Auto-timer will restart shortly'}
              </span>
            </div>

            <button
              type="button"
              disabled={!canBetNow || totalMyStake === 0}
              onClick={handleDouble}
              className="w-11 h-11 rounded-full bg-[#3b1f0c] border-2 border-amber-400/70 flex flex-col items-center justify-center text-amber-100 active:scale-95 disabled:opacity-40"
            >
              <span className="text-xs font-black leading-none">×2</span>
              <span className="text-[7px] font-bold">double</span>
            </button>

            <button
              type="button"
              disabled={!canBetNow || betHistoryStack.length === 0}
              onClick={handleUndo}
              className="w-11 h-11 rounded-full bg-[#3b1f0c] border-2 border-amber-400/70 flex flex-col items-center justify-center text-amber-100 active:scale-95 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="text-[7px] font-bold">undo</span>
            </button>

            <button
              type="button"
              disabled={!canBetNow || totalMyStake === 0}
              onClick={handleClear}
              className="w-11 h-11 rounded-full bg-[#3b1f0c] border-2 border-amber-400/70 flex flex-col items-center justify-center text-rose-200 active:scale-95 disabled:opacity-40"
            >
              <X className="w-3.5 h-3.5" />
              <span className="text-[7px] font-bold">clear</span>
            </button>
          </div>
        </div>

        {/* RULES MODAL */}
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
                className="w-full max-w-[390px] rounded-2xl bg-[#2a1509] border-2 border-amber-400 p-4 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-amber-400/25 pb-2">
                  <h3 className="text-base font-black text-amber-300">Live Color Game Rules</h3>
                  <button
                    type="button"
                    onClick={() => setShowInfoModal(false)}
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1.5 text-xs text-amber-100/90 leading-relaxed">
                  <p>
                    1. Every round runs a <strong>15-second live betting timer</strong>. Tap any of
                    the 6 large 3D color boxes before the timer hits <strong>0s</strong>!
                  </p>
                  <p>
                    2. When the timer ends, betting locks automatically and 3 colored dice drop down
                    the wooden ramp. Only players who placed bets receive prizes.
                  </p>
                  <p>
                    3. <strong>1 Match</strong> pays <strong>1:1</strong> (2× return),{' '}
                    <strong>2 Matches</strong> pay <strong>1:2</strong> (3× return), and{' '}
                    <strong>3 Matches</strong> pay <strong>1:9</strong> (10× return)! After result,
                    the next round timer starts automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInfoModal(false)}
                  className="w-full min-h-[42px] rounded-xl bg-amber-400 text-red-950 font-black text-sm"
                >
                  Got It
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ArcadeShell>
  );
};
