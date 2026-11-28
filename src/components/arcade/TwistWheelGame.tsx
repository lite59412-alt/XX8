import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Menu, Play, Square, X } from 'lucide-react';
import { WalletSummary } from '../../types';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl } from './BetAmountControl';
import { SmoothWinNumber } from './SmoothSlotReel';

export type TwistWheelTheme = 'classic' | 'squid' | 'xmas';

interface TwistWheelGameProps {
  gameId: string;
  gameName: string;
  theme?: TwistWheelTheme;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

type RingKey = 'fire' | 'leaf' | 'water';
type SpinOutcome = 'fire' | 'leaf' | 'water' | 'skull';

interface RingConfig {
  key: RingKey;
  radius: number;
  strokeWidth: number;
  segments: string[];
  mults: number[]; // index 0 = uncharged (0), index 1..N = cumulative ring multiplier
}

// Exact concentric rings, multipliers, and segment labels matching Twist / Squid Gamebler / Twist X-mas
const RINGS: RingConfig[] = [
  {
    key: 'fire',
    radius: 138,
    strokeWidth: 27,
    segments: ['3.9X', '12.5X', '28X', '52X', '85X', '133X', '200X', 'BONUS'],
    mults: [0, 3.9, 12.5, 28, 52, 85, 133, 200, 300],
  },
  {
    key: 'leaf',
    radius: 106,
    strokeWidth: 26,
    segments: ['2.5X', '7.7X', '16X', '27.5X', '44X', '+20.5X'],
    mults: [0, 2.5, 7.7, 16, 27.5, 44, 64.5],
  },
  {
    key: 'water',
    radius: 75,
    strokeWidth: 25,
    segments: ['1.55X', '4.85X', '10X', '+7X'],
    mults: [0, 1.55, 4.85, 10, 17],
  },
];

const RING_MAP: Record<RingKey, RingConfig> = {
  fire: RINGS[0],
  leaf: RINGS[1],
  water: RINGS[2],
};

const OUTCOME_POOL: SpinOutcome[] = ['water', 'leaf', 'fire', 'skull'];

interface ThemePalette {
  bgClass: string;
  wheelInnerStop: string;
  wheelMidStop: string;
  wheelOuterStop: string;
  wheelBorder: string;
  grooveStroke: string;
  trackStroke: string;
  apertureBg: string;
  apertureBorder: string;
  labelUnlit: string;
  ringColors: Record<RingKey, { start: string; end: string; pulse: string; badgeRing: string }>;
  rulesTitle: string;
  outerLabel: string;
  midLabel: string;
  innerLabel: string;
  hazardLabel: string;
  cardBg: string;
}

const THEME_PALETTES: Record<TwistWheelTheme, ThemePalette> = {
  classic: {
    bgClass: 'bg-[radial-gradient(ellipse_at_top,#2a343d_0%,#1c2329_48%,#13181d_100%)]',
    wheelInnerStop: '#262f37',
    wheelMidStop: '#1b2228',
    wheelOuterStop: '#11161b',
    wheelBorder: '#323d47',
    grooveStroke: '#0b0f13',
    trackStroke: '#182026',
    apertureBg: '#0c1116',
    apertureBorder: '#29343e',
    labelUnlit: '#7b8794',
    ringColors: {
      fire: { start: '#f43fd6', end: '#c026d3', pulse: '#f43fd6', badgeRing: 'border-fuchsia-400 shadow-fuchsia-500/50' },
      leaf: { start: '#22c55e', end: '#4ade80', pulse: '#22c55e', badgeRing: 'border-emerald-400 shadow-emerald-500/50' },
      water: { start: '#38bdf8', end: '#0284c7', pulse: '#38bdf8', badgeRing: 'border-sky-400 shadow-sky-500/50' },
    },
    rulesTitle: 'How to Play Twist',
    outerLabel: 'Fire',
    midLabel: 'Clover',
    innerLabel: 'Water',
    hazardLabel: 'Skull',
    cardBg: 'bg-[#181f26]/95 border-white/10',
  },
  squid: {
    bgClass: 'bg-[radial-gradient(ellipse_at_top,#1c1f24_0%,#13151a_52%,#0a0b0e_100%)]',
    wheelInnerStop: '#242933',
    wheelMidStop: '#181c23',
    wheelOuterStop: '#0f1217',
    wheelBorder: '#3b4252',
    grooveStroke: '#08090c',
    trackStroke: '#151920',
    apertureBg: '#090b0f',
    apertureBorder: '#333a47',
    labelUnlit: '#8b95a5',
    ringColors: {
      fire: { start: '#facc15', end: '#f59e0b', pulse: '#facc15', badgeRing: 'border-amber-400 shadow-amber-400/55' },
      leaf: { start: '#f43f8e', end: '#db2777', pulse: '#f43f8e', badgeRing: 'border-pink-400 shadow-pink-500/55' },
      water: { start: '#38bdf8', end: '#2563eb', pulse: '#38bdf8', badgeRing: 'border-sky-400 shadow-sky-500/55' },
    },
    rulesTitle: 'How to Play Squid$$$Game',
    outerLabel: 'Square Guard (□)',
    midLabel: 'Triangle Guard (△)',
    innerLabel: 'Circle Guard (○)',
    hazardLabel: 'Frontman (✕)',
    cardBg: 'bg-[#15181e]/95 border-white/10',
  },
  xmas: {
    bgClass: 'bg-[linear-gradient(180deg,#1a2c42_0%,#243f5c_45%,#355a7a_80%,#4c7394_100%)]',
    wheelInnerStop: '#32516b',
    wheelMidStop: '#223b52',
    wheelOuterStop: '#162839',
    wheelBorder: '#5b84a6',
    grooveStroke: '#122231',
    trackStroke: '#1d3448',
    apertureBg: '#101f2d',
    apertureBorder: '#4c7292',
    labelUnlit: '#8fb4d1',
    ringColors: {
      fire: { start: '#fb923c', end: '#ea580c', pulse: '#fb923c', badgeRing: 'border-amber-400 shadow-amber-400/60' },
      leaf: { start: '#22c55e', end: '#4ade80', pulse: '#22c55e', badgeRing: 'border-emerald-400 shadow-emerald-400/60' },
      water: { start: '#7dd3fc', end: '#0284c7', pulse: '#7dd3fc', badgeRing: 'border-sky-300 shadow-sky-400/60' },
    },
    rulesTitle: 'How to Play Twist X-mas',
    outerLabel: 'Gingerbread',
    midLabel: 'X-Mas Tree',
    innerLabel: 'Snowman',
    hazardLabel: 'Krampus Monster',
    cardBg: 'bg-[#0e1724]/92 border-sky-200/15',
  },
};

// ============================================================================
// 60FPS HTML5 CANVAS AMBIENT BACKDROP (Snowy Pine Forest for Xmas / Embossed Shapes for Squid)
// ============================================================================
const TwistAmbientCanvas: React.FC<{ theme: TwistWheelTheme }> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (theme === 'classic') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 400;
    let height = 700;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(260, rect.width);
      height = Math.max(400, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const flakes = Array.from({ length: theme === 'xmas' ? 58 : 26 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: theme === 'xmas' ? 1.2 + Math.random() * 2.8 : 1.5 + Math.random() * 2.2,
      vy: theme === 'xmas' ? 16 + Math.random() * 34 : -(8 + Math.random() * 14),
      vx: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.22 + Math.random() * 0.55,
      pink: Math.random() > 0.4,
    }));

    const drawPineTree = (
      baseX: number,
      baseY: number,
      treeH: number,
      treeW: number,
      t: number,
      side: 'left' | 'right'
    ) => {
      const tiers = 5;
      for (let i = 0; i < tiers; i++) {
        const frac = i / tiers;
        const yTop = baseY - treeH + frac * treeH * 0.72;
        const yBot = yTop + treeH * 0.34;
        const halfW = treeW * (0.24 + frac * 0.52);

        // Evergreen dark silhouette
        ctx.fillStyle = side === 'right' ? '#1c3a40' : '#1f3b49';
        ctx.beginPath();
        ctx.moveTo(baseX, yTop);
        ctx.lineTo(baseX + halfW, yBot);
        ctx.lineTo(baseX - halfW, yBot);
        ctx.closePath();
        ctx.fill();

        // Snow cap drift along branches
        ctx.fillStyle = 'rgba(205, 228, 245, 0.42)';
        ctx.beginPath();
        ctx.moveTo(baseX, yTop);
        ctx.lineTo(baseX + halfW * 0.85, yBot - (yBot - yTop) * 0.28);
        ctx.quadraticCurveTo(baseX, yTop + (yBot - yTop) * 0.45, baseX - halfW * 0.85, yBot - (yBot - yTop) * 0.28);
        ctx.closePath();
        ctx.fill();

        // Twinkling warm fairy-light dots draped across pine tiers
        for (let b = -2; b <= 2; b++) {
          const lx = baseX + b * (halfW * 0.34);
          const ly = yBot - (yBot - yTop) * 0.22 + Math.abs(b) * 2.5;
          const twinkle = 0.45 + 0.55 * Math.sin(t * 2.4 + i * 1.7 + b * 1.3);
          ctx.fillStyle = `rgba(254, 240, 178, ${twinkle * 0.85})`;
          ctx.beginPath();
          ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    let lastTs = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;

      ctx.clearRect(0, 0, width, height);

      if (theme === 'xmas') {
        // Snowy twilight pine trees framing left and right
        drawPineTree(width * 0.04, height * 0.78, height * 0.55, width * 0.34, t, 'left');
        drawPineTree(width * 0.94, height * 0.84, height * 0.66, width * 0.44, t + 1.1, 'right');

        // Soft snow bank at bottom
        const snowGrad = ctx.createLinearGradient(0, height * 0.74, 0, height);
        snowGrad.addColorStop(0, 'rgba(186, 214, 236, 0.24)');
        snowGrad.addColorStop(0.5, 'rgba(147, 185, 215, 0.35)');
        snowGrad.addColorStop(1, 'rgba(110, 152, 186, 0.45)');
        ctx.fillStyle = snowGrad;
        ctx.beginPath();
        ctx.moveTo(0, height * 0.78);
        ctx.quadraticCurveTo(width * 0.35, height * 0.73, width * 0.68, height * 0.8);
        ctx.quadraticCurveTo(width * 0.86, height * 0.83, width, height * 0.77);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();

        // Falling snowflakes
        for (const f of flakes) {
          f.y += f.vy * dt;
          f.x += (f.vx + Math.sin(t * 1.4 + f.phase) * 10) * dt;
          if (f.y > height + 6) {
            f.y = -6;
            f.x = Math.random() * width;
          }
          if (f.x < -8) f.x = width + 8;
          if (f.x > width + 8) f.x = -8;

          ctx.fillStyle = `rgba(241, 248, 255, ${f.alpha})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === 'squid') {
        // Subtle embossed ○ △ □ rows matching Squid Gamebler background
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.lineWidth = 5;
        const rows = [height * 0.14, height * 0.34, height * 0.72];
        rows.forEach((ry, ri) => {
          const offsetX = ri === 0 ? width * 0.56 : ri === 1 ? width * 0.16 : width * 0.2;
          const gap = 58;
          const r = 17;

          // Circle ○
          ctx.beginPath();
          ctx.arc(offsetX, ry, r, 0, Math.PI * 2);
          ctx.stroke();

          // Triangle △
          const tx = offsetX + gap;
          ctx.beginPath();
          ctx.moveTo(tx, ry - r);
          ctx.lineTo(tx + r * 1.1, ry + r);
          ctx.lineTo(tx - r * 1.1, ry + r);
          ctx.closePath();
          ctx.stroke();

          // Square □
          const sx = offsetX + gap * 2;
          ctx.strokeRect(sx - r, ry - r, r * 2, r * 2);
        });
        ctx.restore();

        // Soft floating neon pink / cyan sparks
        for (const f of flakes) {
          f.y += f.vy * dt;
          f.x += Math.sin(t + f.phase) * 6 * dt;
          if (f.y < -8) {
            f.y = height + 8;
            f.x = Math.random() * width;
          }
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + f.phase);
          ctx.fillStyle = f.pink
            ? `rgba(244, 63, 142, ${f.alpha * 0.35 * pulse})`
            : `rgba(56, 189, 248, ${f.alpha * 0.28 * pulse})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [theme]);

  if (theme === 'classic') return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
      aria-hidden="true"
    />
  );
};

// ============================================================================
// CLASSIC TWIST EMBLEMS
// ============================================================================
const FireEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <path
      d="M16.8 3.5C17.2 8.2 13.4 10.6 12.2 13.6C11.4 15.6 12 17.8 13.4 19.1C12.7 17.4 13.4 15.5 14.8 14.3C14.7 16.9 17.3 18 17.6 20.8C17.8 22.8 16.5 24.7 14.7 25.4C18.9 25.6 23.4 22.6 23.8 17.3C24.2 12.2 20.5 7.4 16.8 3.5Z"
      fill="url(#fireGradOuter)"
    />
    <path
      d="M12.2 13.6C9.5 15.2 8.1 18.2 8.6 21.1C9.2 24.4 12.1 26.8 15.6 27C12.8 25.9 11.4 23.2 12.1 20.4C12.5 18.9 13.6 17.6 14.5 16.5C13.1 15.9 12.4 14.8 12.2 13.6Z"
      fill="url(#fireGradInner)"
    />
    <path
      d="M16.1 18.5C14.8 20.2 14.4 22.1 15.3 23.8C16.2 25.4 18.6 25.3 19.6 23.6C20.5 22.1 19.8 19.9 16.1 18.5Z"
      fill="#fef08a"
    />
    <defs>
      <linearGradient id="fireGradOuter" x1="16" y1="3.5" x2="16" y2="26.5" gradientUnits="userSpaceOnUse">
        <stop stopColor="#fde047" />
        <stop offset="0.55" stopColor="#f97316" />
        <stop offset="1" stopColor="#e11d48" />
      </linearGradient>
      <linearGradient id="fireGradInner" x1="11" y1="13.5" x2="14" y2="27" gradientUnits="userSpaceOnUse">
        <stop stopColor="#fb923c" />
        <stop offset="1" stopColor="#dc2626" />
      </linearGradient>
    </defs>
  </svg>
);

const LeafEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <path d="M16 14.5C16 10.5 13 6.5 9.2 7.2C6.8 7.6 6.8 11.2 9.2 13.2C11 14.7 13.6 15.1 16 14.5Z" fill="#4ade80" stroke="#bbf7d0" strokeWidth="1.1" />
    <path d="M16 14.5C16 10.5 19 6.5 22.8 7.2C25.2 7.6 25.2 11.2 22.8 13.2C21 14.7 18.4 15.1 16 14.5Z" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.1" />
    <path d="M16 17.5C16 21.5 13 25.5 9.2 24.8C6.8 24.4 6.8 20.8 9.2 18.8C11 17.3 13.6 16.9 16 17.5Z" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.1" />
    <path d="M16 17.5C16 21.5 19 25.5 22.8 24.8C25.2 24.4 25.2 20.8 22.8 18.8C21 17.3 18.4 16.9 16 17.5Z" fill="#4ade80" stroke="#bbf7d0" strokeWidth="1.1" />
    <circle cx="16" cy="16" r="2.2" fill="#dcfce7" />
  </svg>
);

const WaterEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <path d="M16 4.2C16 4.2 8 13.1 8 19C8 23.5 11.6 27.2 16 27.2C20.4 27.2 24 23.5 24 19C24 13.1 16 4.2 16 4.2Z" fill="url(#waterDropGrad)" stroke="#bae6fd" strokeWidth="1.2" />
    <path d="M10.5 19.6C11.8 17.5 14.6 17.2 16.2 19.1C17.4 20.5 19.4 20.7 21 19.4C20.6 22.6 18.2 24.7 15.4 24.7C12.7 24.7 10.7 22.6 10.5 19.6Z" fill="#0284c7" opacity="0.72" />
    <circle cx="13.5" cy="14.2" r="1.4" fill="#e0f2fe" />
    <defs>
      <linearGradient id="waterDropGrad" x1="16" y1="4.2" x2="16" y2="27.2" gradientUnits="userSpaceOnUse">
        <stop stopColor="#7dd3fc" />
        <stop offset="0.55" stopColor="#38bdf8" />
        <stop offset="1" stopColor="#0284c7" />
      </linearGradient>
    </defs>
  </svg>
);

const SkullEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <path d="M16 5C10.5 5 6.8 8.9 6.8 14.1C6.8 17.2 8.2 19.6 10.4 21V24.2C10.4 25.3 11.3 26.2 12.4 26.2H19.6C20.7 26.2 21.6 25.3 21.6 24.2V21C23.8 19.6 25.2 17.2 25.2 14.1C25.2 8.9 21.5 5 16 5Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
    <circle cx="12.5" cy="14.5" r="2.4" fill="#0f172a" />
    <circle cx="19.5" cy="14.5" r="2.4" fill="#0f172a" />
    <path d="M16 17.4L14.8 19.8H17.2L16 17.4Z" fill="#0f172a" />
    <path d="M13.5 23V26M16 23V26M18.5 23V26" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// ============================================================================
// SQUID GAMEBLER EMBLEMS & CENTER GUARD PORTRAITS (Matching Screenshot 4)
// ============================================================================
const SquidShapeEmblem: React.FC<{ shape: 'square' | 'triangle' | 'circle'; className?: string }> = ({
  shape,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    {shape === 'square' && (
      <rect x="6.5" y="6.5" width="15" height="15" rx="1.6" stroke="#f8fafc" strokeWidth="2.6" />
    )}
    {shape === 'triangle' && (
      <path d="M14 5.5L22.5 21H5.5L14 5.5Z" stroke="#f8fafc" strokeWidth="2.6" strokeLinejoin="round" />
    )}
    {shape === 'circle' && (
      <circle cx="14" cy="14" r="7.5" stroke="#f8fafc" strokeWidth="2.6" />
    )}
  </svg>
);

const SquidGuardPortrait: React.FC<{ symbol: 'square' | 'triangle' | 'circle' | 'frontman' }> = ({ symbol }) => {
  if (symbol === 'frontman') {
    return (
      <svg viewBox="0 0 80 80" className="w-full h-full" fill="none">
        {/* Dark hood */}
        <path d="M14 78C16 58 24 48 40 48C56 48 64 58 66 78Z" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
        <path d="M22 36C22 20 29 12 40 12C51 12 58 20 58 36C58 49 50 56 40 56C30 56 22 49 22 36Z" fill="#111216" stroke="#52525b" strokeWidth="1.5" />
        {/* Faceted geometric Frontman mask */}
        <path d="M28 24L40 18L52 24L54 41L40 53L26 41Z" fill="#27272a" stroke="#71717a" strokeWidth="1.4" />
        <path d="M40 18V53M28 24L40 35L52 24M26 41L40 35L54 41" stroke="#3f3f46" strokeWidth="1" />
        {/* Glowing red X eyes */}
        <path d="M31 30L37 36M37 30L31 36" stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M43 30L49 36M49 30L43 36" stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 80 80" className="w-full h-full" fill="none">
      {/* Red jumpsuit shoulders */}
      <path d="M14 78C17 59 24 52 40 52C56 52 63 59 66 78Z" fill="url(#squidSuit)" />
      <path d="M36 53L40 69L44 53" stroke="#18181b" strokeWidth="2" />
      {/* Red hood */}
      <path d="M20 39C20 20 28 11 40 11C52 11 60 20 60 39C60 51 52 57 40 57C28 57 20 51 20 39Z" fill="url(#squidHood)" stroke="#991b1b" strokeWidth="1.5" />
      {/* Black fencing mask */}
      <ellipse cx="40" cy="36" rx="14.5" ry="17" fill="#141418" stroke="#27272a" strokeWidth="1.5" />
      {/* Crisp white mask symbol */}
      {symbol === 'square' && (
        <rect x="33" y="29" width="14" height="14" rx="1.2" stroke="#f8fafc" strokeWidth="2.5" />
      )}
      {symbol === 'triangle' && (
        <path d="M40 27L48.5 42.5H31.5L40 27Z" stroke="#f8fafc" strokeWidth="2.5" strokeLinejoin="round" />
      )}
      {symbol === 'circle' && (
        <circle cx="40" cy="36" r="7.2" stroke="#f8fafc" strokeWidth="2.5" />
      )}
      {/* Square Guard holds an open black rulebook matching the screenshot! */}
      {symbol === 'square' && (
        <g>
          <path d="M42 57L53 53L63 57L53 66L42 62Z" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M53 53V66" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="43.5" cy="61" r="3" fill="#18181b" />
          <circle cx="58.5" cy="61" r="2.8" fill="#18181b" />
        </g>
      )}
      <defs>
        <linearGradient id="squidHood" x1="40" y1="11" x2="40" y2="57" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f43f5e" />
          <stop offset="1" stopColor="#b91c1c" />
        </linearGradient>
        <linearGradient id="squidSuit" x1="40" y1="52" x2="40" y2="78" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ef4444" />
          <stop offset="1" stopColor="#991b1b" />
        </linearGradient>
      </defs>
    </svg>
  );
};

// ============================================================================
// TWIST X-MAS EMBLEMS & KRAMPUS MONSTER (Matching Screenshot 6)
// ============================================================================
const GingerbreadEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 36" className={className} fill="none">
    <circle cx="18" cy="10.5" r="5.5" fill="#c26b2a" stroke="#7c2d12" strokeWidth="1.2" />
    <path
      d="M11 16.5C8.5 16.5 7 18.2 8.2 20C9.2 21.4 12.2 20.6 13.5 20.6V25L10.8 29.8C10 31.2 12 32.8 13.8 31.5L18 27.6L22.2 31.5C24 32.8 26 31.2 25.2 29.8L22.5 25V20.6C23.8 20.6 26.8 21.4 27.8 20C29 18.2 27.5 16.5 25 16.5H11Z"
      fill="#c26b2a"
      stroke="#7c2d12"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Eyes & smile */}
    <circle cx="16" cy="9.6" r="1.1" fill="#ffffff" />
    <circle cx="20" cy="9.6" r="1.1" fill="#ffffff" />
    <path d="M15.8 12.4C16.8 13.6 19.2 13.6 20.2 12.4" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
    {/* Candy buttons */}
    <circle cx="18" cy="19.5" r="1.4" fill="#ef4444" />
    <circle cx="18" cy="23.5" r="1.4" fill="#22c55e" />
    {/* Frosting cuffs */}
    <path d="M9.6 18.2L10.5 19.8M26.4 18.2L25.5 19.8" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

const XmasTreeEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 36" className={className} fill="none">
    <rect x="15.5" y="27" width="5" height="4.5" rx="1" fill="#78350f" />
    <path d="M18 17L28.5 28.5H7.5L18 17Z" fill="#15803d" stroke="#14532d" strokeWidth="1" strokeLinejoin="round" />
    <path d="M18 12L26.5 22.5H9.5L18 12Z" fill="#22c55e" stroke="#14532d" strokeWidth="1" strokeLinejoin="round" />
    <path d="M18 8L24 16H12L18 8Z" fill="#4ade80" stroke="#15803d" strokeWidth="1" strokeLinejoin="round" />
    {/* Glowing gold star */}
    <path
      d="M18 2.8L19.6 6.2L23.2 6.7L20.6 9.2L21.2 12.8L18 11L14.8 12.8L15.4 9.2L12.8 6.7L16.4 6.2L18 2.8Z"
      fill="#facc15"
      stroke="#ca8a04"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Tiny baubles */}
    <circle cx="15" cy="19.5" r="1.3" fill="#ef4444" />
    <circle cx="21" cy="21" r="1.3" fill="#facc15" />
    <circle cx="18" cy="25" r="1.3" fill="#38bdf8" />
  </svg>
);

const SnowmanEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 36" className={className} fill="none">
    <circle cx="18" cy="24.5" r="7.2" fill="#f0f9ff" stroke="#7dd3fc" strokeWidth="1.2" />
    <circle cx="18" cy="15.2" r="5.4" fill="#ffffff" stroke="#7dd3fc" strokeWidth="1.2" />
    {/* Red scarf */}
    <path d="M13 19.2C15.5 20.6 20.5 20.6 23 19.2" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M21 19.8L22.5 24" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
    {/* Santa hat */}
    <path d="M12.5 11.8C13.5 6.8 18.5 5 23.2 7.5L25.5 10.5L12.5 11.8Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1" />
    <rect x="11.5" y="10.4" width="13" height="2.6" rx="1.3" fill="#ffffff" />
    <circle cx="25.5" cy="10.4" r="1.9" fill="#ffffff" />
    {/* Face & carrot nose */}
    <circle cx="16.1" cy="14.5" r="1" fill="#0f172a" />
    <circle cx="19.9" cy="14.5" r="1" fill="#0f172a" />
    <path d="M18 15.6L22.5 16.5L18 17.4Z" fill="#f97316" />
    <circle cx="18" cy="23.5" r="1.1" fill="#0f172a" />
    <circle cx="18" cy="27" r="1.1" fill="#0f172a" />
  </svg>
);

const KrampusMonsterPortrait: React.FC = () => (
  <svg viewBox="0 0 80 80" className="w-full h-full" fill="none">
    {/* Curved Demon Horns */}
    <path d="M26 24C20 15 21 8 28 7C25 13 27 17 31 21Z" fill="url(#krampusHorn)" stroke="#451a03" strokeWidth="1.4" />
    <path d="M54 24C60 15 59 8 52 7C55 13 53 17 49 21Z" fill="url(#krampusHorn)" stroke="#451a03" strokeWidth="1.4" />
    {/* Pointed Goblin Ears */}
    <path d="M20 35L9 27L16 44Z" fill="#a21caf" stroke="#4a044e" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M60 35L71 27L64 44Z" fill="#a21caf" stroke="#4a044e" strokeWidth="1.4" strokeLinejoin="round" />
    {/* Fuzzy Purple Demon Head */}
    <path
      d="M40 18C27 18 19 27 19 39C19 49 24 57 31 61L35 58L40 64L45 58L49 61C56 57 61 49 61 39C61 27 53 18 40 18Z"
      fill="url(#krampusFace)"
      stroke="#4a044e"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Angry Brows & Glowing Yellow Eyes */}
    <path d="M26 32L36 36M54 32L44 36" stroke="#3b0764" strokeWidth="3.2" strokeLinecap="round" />
    <ellipse cx="32" cy="38.5" rx="4.2" ry="3.2" fill="#facc15" stroke="#4a044e" strokeWidth="1.2" />
    <ellipse cx="48" cy="38.5" rx="4.2" ry="3.2" fill="#facc15" stroke="#4a044e" strokeWidth="1.2" />
    <circle cx="32.5" cy="38.5" r="1.5" fill="#1e1b4b" />
    <circle cx="47.5" cy="38.5" r="1.5" fill="#1e1b4b" />
    {/* Snarling Mouth, Fangs & Long Red Tongue */}
    <path d="M29 48C33 55 47 55 51 48C46 50 34 50 29 48Z" fill="#2e052b" stroke="#4a044e" strokeWidth="1.3" />
    <path d="M32 49L34 54L36.5 49.5Z" fill="#ffffff" />
    <path d="M48 49L46 54L43.5 49.5Z" fill="#ffffff" />
    <path
      d="M35.5 51.5C35 61 36.5 68.5 40 71C43.5 68.5 45 61 44.5 51.5Z"
      fill="url(#krampusTongue)"
      stroke="#881337"
      strokeWidth="1.2"
    />
    <path d="M40 53V65" stroke="#9f1239" strokeWidth="1.3" strokeLinecap="round" />
    <defs>
      <linearGradient id="krampusHorn" x1="40" y1="7" x2="40" y2="24" gradientUnits="userSpaceOnUse">
        <stop stopColor="#b45309" />
        <stop offset="1" stopColor="#78350f" />
      </linearGradient>
      <radialGradient id="krampusFace" cx="50%" cy="35%" r="60%">
        <stop stopColor="#c026d3" />
        <stop offset="0.7" stopColor="#86198f" />
        <stop offset="1" stopColor="#581c87" />
      </radialGradient>
      <linearGradient id="krampusTongue" x1="40" y1="51" x2="40" y2="71" gradientUnits="userSpaceOnUse">
        <stop stopColor="#fb7185" />
        <stop offset="0.5" stopColor="#ef4444" />
        <stop offset="1" stopColor="#be123c" />
      </linearGradient>
    </defs>
  </svg>
);

// ============================================================================
// THEME-AWARE RING BADGE & CENTER DISC RENDERERS
// ============================================================================
const RingBadgeIcon: React.FC<{ theme: TwistWheelTheme; ring: RingKey }> = ({ theme, ring }) => {
  if (theme === 'squid') {
    const shape = ring === 'fire' ? 'square' : ring === 'leaf' ? 'triangle' : 'circle';
    return <SquidShapeEmblem shape={shape} className="w-3.5 h-3.5" />;
  }
  if (theme === 'xmas') {
    if (ring === 'fire') return <GingerbreadEmblem className="w-4 h-4" />;
    if (ring === 'leaf') return <XmasTreeEmblem className="w-4 h-4" />;
    return <SnowmanEmblem className="w-4 h-4" />;
  }
  if (ring === 'fire') return <FireEmblem className="w-4 h-4" />;
  if (ring === 'leaf') return <LeafEmblem className="w-4 h-4" />;
  return <WaterEmblem className="w-4 h-4" />;
};

const CenterDisc: React.FC<{ outcome: SpinOutcome; theme: TwistWheelTheme }> = ({ outcome, theme }) => {
  if (theme === 'squid') {
    if (outcome === 'fire') {
      return (
        <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#fde047] via-[#eab308] to-[#a16207] border-[3px] border-amber-200/90 shadow-[inset_0_3px_12px_rgba(255,255,255,0.55),0_0_24px_rgba(250,204,21,0.55)] overflow-hidden flex items-center justify-center">
          <SquidGuardPortrait symbol="square" />
        </div>
      );
    }
    if (outcome === 'leaf') {
      return (
        <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#fb7185] via-[#e11d48] to-[#881337] border-[3px] border-pink-300/90 shadow-[inset_0_3px_12px_rgba(255,255,255,0.45),0_0_24px_rgba(244,63,142,0.55)] overflow-hidden flex items-center justify-center">
          <SquidGuardPortrait symbol="triangle" />
        </div>
      );
    }
    if (outcome === 'water') {
      return (
        <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0c4a6e] border-[3px] border-sky-300/90 shadow-[inset_0_3px_12px_rgba(255,255,255,0.45),0_0_24px_rgba(56,189,248,0.55)] overflow-hidden flex items-center justify-center">
          <SquidGuardPortrait symbol="circle" />
        </div>
      );
    }
    return (
      <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#3f3f46] via-[#18181b] to-[#09090b] border-[3px] border-rose-500/80 shadow-[inset_0_2px_10px_rgba(255,255,255,0.2),0_0_24px_rgba(244,63,94,0.55)] overflow-hidden flex items-center justify-center">
        <SquidGuardPortrait symbol="frontman" />
      </div>
    );
  }

  if (theme === 'xmas') {
    if (outcome === 'fire') {
      return (
        <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#fdba74] via-[#ea580c] to-[#7c2d12] border-[3px] border-amber-200/85 shadow-[inset_0_2px_10px_rgba(255,255,255,0.5),0_0_22px_rgba(251,146,60,0.55)] flex items-center justify-center">
          <GingerbreadEmblem className="w-14 h-14 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" />
        </div>
      );
    }
    if (outcome === 'leaf') {
      return (
        <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#4ade80] via-[#16a34a] to-[#14532d] border-[3px] border-emerald-200/85 shadow-[inset_0_2px_10px_rgba(255,255,255,0.5),0_0_22px_rgba(34,197,94,0.55)] flex items-center justify-center">
          <XmasTreeEmblem className="w-14 h-14 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" />
        </div>
      );
    }
    if (outcome === 'water') {
      return (
        <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#7dd3fc] via-[#0284c7] to-[#0c4a6e] border-[3px] border-sky-200/90 shadow-[inset_0_2px_10px_rgba(255,255,255,0.55),0_0_22px_rgba(125,211,252,0.6)] flex items-center justify-center">
          <SnowmanEmblem className="w-14 h-14 drop-shadow-[0_3px_6px_rgba(0,0,0,0.4)]" />
        </div>
      );
    }
    return (
      <div className="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full bg-gradient-to-b from-[#6b21a8] via-[#4c1d95] to-[#2e1065] border-[3px] border-purple-400/85 shadow-[inset_0_3px_12px_rgba(255,255,255,0.28),0_0_24px_rgba(168,85,247,0.6)] overflow-hidden flex items-center justify-center">
        <KrampusMonsterPortrait />
      </div>
    );
  }

  // Classic Twist discs
  if (outcome === 'water') {
    return (
      <div className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full bg-gradient-to-b from-[#0ea5e9] via-[#0369a1] to-[#0c4a6e] border-[3px] border-sky-300/80 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45),0_0_22px_rgba(56,189,248,0.55)] flex items-center justify-center">
        <WaterEmblem className="w-11 h-11 drop-shadow-[0_2px_8px_rgba(125,211,252,0.85)]" />
      </div>
    );
  }
  if (outcome === 'leaf') {
    return (
      <div className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full bg-gradient-to-b from-[#22c55e] via-[#15803d] to-[#14532d] border-[3px] border-emerald-300/80 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45),0_0_22px_rgba(34,197,94,0.55)] flex items-center justify-center">
        <LeafEmblem className="w-11 h-11 drop-shadow-[0_2px_8px_rgba(134,239,172,0.85)]" />
      </div>
    );
  }
  if (outcome === 'fire') {
    return (
      <div className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#581c87] border-[3px] border-fuchsia-300/80 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45),0_0_22px_rgba(232,121,249,0.55)] flex items-center justify-center">
        <FireEmblem className="w-11 h-11 drop-shadow-[0_2px_8px_rgba(253,224,71,0.85)]" />
      </div>
    );
  }
  return (
    <div className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full bg-gradient-to-b from-[#334155] via-[#1e293b] to-[#0f172a] border-[3px] border-rose-400/80 shadow-[inset_0_2px_10px_rgba(255,255,255,0.2),0_0_22px_rgba(244,63,94,0.55)] flex items-center justify-center">
      <SkullEmblem className="w-10 h-10 drop-shadow-[0_2px_8px_rgba(244,63,94,0.7)]" />
    </div>
  );
};

const DISC_STEP = 96;

function buildDiscStrip(prev: SpinOutcome, target: SpinOutcome): SpinOutcome[] {
  const arr: SpinOutcome[] = ['fire', prev];
  for (let i = 0; i < 9; i++) {
    arr.push(OUTCOME_POOL[Math.floor(Math.random() * OUTCOME_POOL.length)]);
  }
  arr.push(target);
  const peekBottom: SpinOutcome = target === 'leaf' ? 'water' : 'leaf';
  arr.push(peekBottom);
  return arr;
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const startRad = ((startDeg - 90) * Math.PI) / 180;
  const endRad = ((endDeg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

export const TwistWheelGame: React.FC<TwistWheelGameProps> = ({
  gameId,
  gameName,
  theme = 'classic',
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const palette = THEME_PALETTES[theme];
  const initialCenterOutcome: SpinOutcome =
    theme === 'squid' ? 'fire' : theme === 'xmas' ? 'skull' : 'water';
  const initialBottomPeek: SpinOutcome =
    theme === 'squid' ? 'water' : theme === 'xmas' ? 'leaf' : 'leaf';

  const [bet, setBet] = useState<number>(50);
  const [lockedBet, setLockedBet] = useState<number>(50);
  const [levels, setLevels] = useState<Record<RingKey, number>>({ fire: 0, leaf: 0, water: 0 });
  const [spinning, setSpinning] = useState(false);
  const [discStrip, setDiscStrip] = useState<SpinOutcome[]>([
    'leaf',
    initialCenterOutcome,
    initialBottomPeek,
  ]);
  const [spinKey, setSpinKey] = useState<number>(0);
  const [lastRingCharged, setLastRingCharged] = useState<RingKey | null>(null);
  const [chargePulseKey, setChargePulseKey] = useState<number>(0);
  const [skullHit, setSkullHit] = useState(false);
  const [autoplay, setAutoplay] = useState(false);
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const cashoutBusyRef = useRef(false);
  const autoRef = useRef(false);
  const didLongPressRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const levelsRef = useRef<Record<RingKey, number>>(levels);
  const lockedBetRef = useRef<number>(lockedBet);
  const betRef = useRef<number>(bet);
  betRef.current = bet;
  const playableRef = useRef<number>(playable);
  playableRef.current = playable;
  const winRatioRef = useRef<number>(winRatio);
  winRatioRef.current = winRatio;
  const lastOutcomeRef = useRef<SpinOutcome>(initialCenterOutcome);
  const onWalletUpdatedRef = useRef(onWalletUpdated);
  onWalletUpdatedRef.current = onWalletUpdated;

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      autoRef.current = false;
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    autoRef.current = autoplay;
  }, [autoplay]);

  const computeTotalMult = (lv: Record<RingKey, number>) =>
    Math.round(
      (RING_MAP.fire.mults[lv.fire] +
        RING_MAP.leaf.mults[lv.leaf] +
        RING_MAP.water.mults[lv.water]) *
        100
    ) / 100;

  const totalMult = computeTotalMult(levels);
  const cashoutAmount = Math.round(lockedBet * totalMult * 100) / 100;
  const hasProgress = levels.fire > 0 || levels.leaf > 0 || levels.water > 0;
  const canPartCashout = hasProgress && levels.fire + levels.leaf + levels.water >= 2;

  const handleSpinRef = useRef<() => Promise<void>>(async () => {});

  const handleSpin = useCallback(async () => {
    if (spinningRef.current || cashoutBusyRef.current) return;
    casinoAudio.unlock();
    setErrorMsg(null);

    const curLevels = levelsRef.current;
    const currentlyHasProgress = curLevels.fire > 0 || curLevels.leaf > 0 || curLevels.water > 0;
    const wagerAmt = currentlyHasProgress ? lockedBetRef.current : betRef.current;

    if (playableRef.current < wagerAmt) {
      setErrorMsg('Insufficient balance. Please Add Money to continue playing.');
      setAutoplay(false);
      autoRef.current = false;
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setSkullHit(false);

    if (!currentlyHasProgress) {
      lockedBetRef.current = wagerAmt;
      setLockedBet(wagerAmt);
    }

    try {
      const wAfter = await arcadeWager(gameId, gameName, wagerAmt);
      if (!mountedRef.current) return;
      onWalletUpdatedRef.current(wAfter);
    } catch (err) {
      spinningRef.current = false;
      if (mountedRef.current) {
        setSpinning(false);
        setAutoplay(false);
        autoRef.current = false;
        setErrorMsg(err instanceof Error ? err.message : 'Spin failed.');
      }
      return;
    }

    casinoAudio.playLeverPull();

    const totalProgress = curLevels.fire + curLevels.leaf + curLevels.water;
    const safeChance = Math.max(46, Math.min(84, winRatioRef.current + 18 - totalProgress * 3.5));
    const isSafe = Math.random() * 100 < safeChance;

    let outcome: SpinOutcome;
    if (!isSafe) {
      outcome = 'skull';
    } else {
      const r = Math.random();
      if (r < 0.48) outcome = 'water';
      else if (r < 0.8) outcome = 'leaf';
      else outcome = 'fire';
    }

    setDiscStrip(buildDiscStrip(lastOutcomeRef.current, outcome));
    lastOutcomeRef.current = outcome;
    setSpinKey((k) => k + 1);

    schedule(async () => {
      if (outcome === 'skull') {
        casinoAudio.playTwistReset();
        const zeroed: Record<RingKey, number> = { fire: 0, leaf: 0, water: 0 };
        levelsRef.current = zeroed;
        setLevels(zeroed);
        setLastRingCharged(null);
        setSkullHit(true);
        try {
          const w = await arcadePayout(
            gameId,
            gameName,
            wagerAmt,
            0,
            `${gameName} ${palette.hazardLabel} reset`
          );
          if (mountedRef.current) onWalletUpdatedRef.current(w);
        } catch {
          // ignore
        }
      } else {
        const ring = RING_MAP[outcome];
        const maxLv = ring.mults.length - 1;
        const nextLevel = Math.min(maxLv, curLevels[outcome] + 1);
        const nextLevels: Record<RingKey, number> = { ...curLevels, [outcome]: nextLevel };
        levelsRef.current = nextLevels;
        setLevels(nextLevels);
        setLastRingCharged(outcome);
        setChargePulseKey((k) => k + 1);
        const ringIdx = outcome === 'water' ? 0 : outcome === 'leaf' ? 1 : 2;
        casinoAudio.playTwistStep(ringIdx);
      }

      spinningRef.current = false;
      if (!mountedRef.current) return;
      setSpinning(false);

      if (autoRef.current) {
        schedule(() => {
          if (autoRef.current && !spinningRef.current && !cashoutBusyRef.current) {
            void handleSpinRef.current();
          }
        }, 720);
      }
    }, 820);
  }, [gameId, gameName, palette.hazardLabel, schedule]);

  handleSpinRef.current = handleSpin;

  const handleCashout = async (partial = false) => {
    const curLv = levelsRef.current;
    const curMult = computeTotalMult(curLv);
    if (spinningRef.current || cashoutBusyRef.current || curMult <= 0) return;

    cashoutBusyRef.current = true;
    setAutoplay(false);
    autoRef.current = false;
    casinoAudio.playCashout();

    const stake = lockedBetRef.current;
    let payout = 0;

    if (partial) {
      const stepped: Record<RingKey, number> = {
        fire: Math.max(0, curLv.fire - 1),
        leaf: Math.max(0, curLv.leaf - 1),
        water: Math.max(0, curLv.water - 1),
      };
      const remainingMult = computeTotalMult(stepped);
      const cashedMult = Math.max(0.1, Math.round((curMult - remainingMult) * 100) / 100);
      payout = Math.round(stake * cashedMult * 100) / 100;
      levelsRef.current = stepped;
      setLevels(stepped);
    } else {
      payout = Math.round(stake * curMult * 100) / 100;
      const zeroed: Record<RingKey, number> = { fire: 0, leaf: 0, water: 0 };
      levelsRef.current = zeroed;
      setLevels(zeroed);
      setLastRingCharged(null);
    }

    setLastWin(payout);

    try {
      const w = await arcadePayout(
        gameId,
        gameName,
        stake,
        payout,
        partial
          ? `${gameName} Part Cashout (${formatINR(payout)})`
          : `${gameName} Cashout at ${curMult}x`
      );
      if (mountedRef.current) onWalletUpdatedRef.current(w);
    } catch (err) {
      if (mountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Cashout failed.');
      }
    } finally {
      cashoutBusyRef.current = false;
    }
  };

  const clearHoldTimer = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHold = () => {
    didLongPressRef.current = false;
    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      didLongPressRef.current = true;
      casinoAudio.playButtonClick();
      setAutoplay((a) => {
        const next = !a;
        autoRef.current = next;
        if (next && !spinningRef.current) {
          void handleSpinRef.current();
        }
        return next;
      });
    }, 520);
  };

  const centerIndex = spinKey === 0 ? 1 : discStrip.length - 2;
  const apertureH = 124;
  const centerTopPad = (apertureH - DISC_STEP) / 2;
  const initialY = -(1 * DISC_STEP);
  const targetY = -(centerIndex * DISC_STEP);

  const gradPrefix = `tw-${theme}`;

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
      <div
        className={`relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto px-3 py-2 overflow-y-auto overflow-x-hidden ${palette.bgClass}`}
      >
        {/* 60fps HTML5 Canvas Ambient Scene (Snowfall + Pine Trees / Embossed Squid Shapes) */}
        <TwistAmbientCanvas theme={theme} />

        {/* In-Game Top Header: Branded Logo + Menu Button */}
        <div className="relative z-10 flex items-center justify-between pt-0.5 px-1">
          {theme === 'squid' ? (
            <div className="flex flex-col leading-none select-none">
              <div className="flex items-center gap-1">
                <span className="text-[17px] font-black tracking-[0.14em] text-white drop-shadow-[0_0_8px_rgba(244,63,142,0.7)]">
                  SQU<span className="text-[#f43f8e]">I</span>D
                </span>
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-[13px] font-black tracking-[0.12em] text-slate-100">
                  GAMEBLER
                </span>
                <span className="h-[2px] w-4 rounded-full bg-[#f43f8e]" />
              </div>
            </div>
          ) : theme === 'xmas' ? (
            <div className="flex items-center gap-2 select-none">
              {/* Red/Gold Striped Christmas Bauble */}
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 via-amber-400 to-red-700 border border-amber-200/70 shadow-[0_0_12px_rgba(251,191,36,0.45)] flex items-center justify-center relative">
                <span className="absolute -top-1.5 w-3 h-1.5 rounded-t bg-amber-300 border border-amber-600/60" />
                <span className="w-full h-2 bg-amber-300/75 -rotate-12" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-[18px] font-black tracking-[0.07em] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">
                  TW<span className="text-sky-200">I</span>ST
                </span>
                <span className="text-[11px] font-black tracking-[0.16em] text-sky-100/90 mt-0.5">
                  X-MAS
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#1a2229] border border-white/15 flex items-center justify-center shadow-md">
                <FireEmblem className="w-6 h-6" />
              </div>
              <span className="text-xl font-black tracking-[0.06em] text-slate-100 leading-none">
                TWIST
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              casinoAudio.playButtonClick();
              setShowRules((r) => !r);
            }}
            aria-label="Game rules"
            className="w-9 h-9 rounded-full bg-[#121922]/85 hover:bg-[#1e2938] border border-white/15 flex items-center justify-center text-slate-200 transition shadow-md"
          >
            {showRules ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Optional Rules Drawer */}
        {showRules && (
          <div className="relative z-20 mt-1.5 rounded-2xl bg-[#111722]/95 border border-white/15 p-3 text-[11px] text-slate-300 space-y-1.5 shadow-xl backdrop-blur-md">
            <p className="font-extrabold text-white text-xs">{palette.rulesTitle}</p>
            <p>
              • Tap <strong className="text-emerald-400">Play</strong> to spin the center medallion.
              Landing on <strong className="text-sky-300">{palette.innerLabel}</strong>,{' '}
              <strong className="text-emerald-400">{palette.midLabel}</strong>, or{' '}
              <strong className="text-amber-300">{palette.outerLabel}</strong> charges that ring&apos;s multiplier!
            </p>
            <p>
              • Tap <strong className="text-amber-300">CASHOUT</strong> anytime to collect your total
              multiplier, or <strong className="text-slate-100">PART CASHOUT</strong> to step rings down and lock profit.
            </p>
            <p>
              • Avoid the <strong className="text-rose-400">{palette.hazardLabel}</strong> — it resets charged rings to zero.
            </p>
          </div>
        )}

        {/* CENTERPIECE: Exact 3 Concentric Multiplier Rings + 12-O'Clock Emblems + Center Reel Aperture */}
        <div className="relative z-10 flex-1 flex items-center justify-center py-1.5 min-h-[316px]">
          <div
            className={`relative w-[320px] h-[320px] sm:w-[348px] sm:h-[348px] flex items-center justify-center ${
              skullHit ? 'animate-board-shake' : ''
            }`}
          >
            {/* Glowing Shockwave Pulse when a ring charges */}
            {chargePulseKey > 0 && lastRingCharged && (
              <span
                key={chargePulseKey}
                className="pointer-events-none absolute inset-4 rounded-full border-2 animate-ring-charge"
                style={{ borderColor: palette.ringColors[lastRingCharged].pulse }}
              />
            )}

            <svg
              viewBox="0 0 340 340"
              className="w-full h-full drop-shadow-[0_18px_36px_rgba(0,0,0,0.72)]"
            >
              <defs>
                <radialGradient id={`${gradPrefix}-body`} cx="50%" cy="45%" r="54%">
                  <stop offset="0%" stopColor={palette.wheelInnerStop} />
                  <stop offset="68%" stopColor={palette.wheelMidStop} />
                  <stop offset="100%" stopColor={palette.wheelOuterStop} />
                </radialGradient>
                <linearGradient id={`${gradPrefix}-fire`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={palette.ringColors.fire.start} />
                  <stop offset="100%" stopColor={palette.ringColors.fire.end} />
                </linearGradient>
                <linearGradient id={`${gradPrefix}-leaf`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={palette.ringColors.leaf.start} />
                  <stop offset="100%" stopColor={palette.ringColors.leaf.end} />
                </linearGradient>
                <linearGradient id={`${gradPrefix}-water`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={palette.ringColors.water.start} />
                  <stop offset="100%" stopColor={palette.ringColors.water.end} />
                </linearGradient>
                <filter id={`${gradPrefix}-glow`} x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Outer Raised Wheel Housing */}
              <circle
                cx="170"
                cy="170"
                r="160"
                fill={`url(#${gradPrefix}-body)`}
                stroke={palette.wheelBorder}
                strokeWidth="2.8"
              />

              {/* Festive outer fairy-light dots on Twist X-mas wheel rim */}
              {theme === 'xmas' &&
                Array.from({ length: 16 }).map((_, idx) => {
                  const deg = idx * 22.5;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const bx = 170 + 157 * Math.cos(rad);
                  const by = 170 + 157 * Math.sin(rad);
                  return (
                    <circle
                      key={idx}
                      cx={bx}
                      cy={by}
                      r="2.1"
                      fill={idx % 2 === 0 ? '#fef08a' : '#bae6fd'}
                      opacity="0.72"
                    />
                  );
                })}

              {/* Ring Channel Grooves */}
              <circle cx="170" cy="170" r="153" fill="none" stroke={palette.grooveStroke} strokeWidth="2.5" />
              <circle cx="170" cy="170" r="122" fill="none" stroke={palette.grooveStroke} strokeWidth="3.5" />
              <circle cx="170" cy="170" r="90" fill="none" stroke={palette.grooveStroke} strokeWidth="3.5" />
              <circle cx="170" cy="170" r="60" fill={palette.apertureBg} stroke={palette.apertureBorder} strokeWidth="2" />

              {/* Render Each of the 3 Concentric Rings */}
              {RINGS.map((ring) => {
                const segCount = ring.segments.length;
                const stepDeg = 360 / segCount;
                const lv = levels[ring.key];
                const circumference = 2 * Math.PI * ring.radius;
                const progressRatio = Math.min(1, lv / segCount);
                const dashOffset = circumference * (1 - progressRatio);
                const gradUrl = `url(#${gradPrefix}-${ring.key})`;

                return (
                  <g key={ring.key}>
                    <circle
                      cx="170"
                      cy="170"
                      r={ring.radius}
                      fill="none"
                      stroke={palette.trackStroke}
                      strokeWidth={ring.strokeWidth}
                    />

                    {/* Smooth Glowing Progress Arc */}
                    <circle
                      cx="170"
                      cy="170"
                      r={ring.radius}
                      fill="none"
                      stroke={gradUrl}
                      strokeWidth={ring.strokeWidth - 4}
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 170 170)"
                      filter={lv > 0 ? `url(#${gradPrefix}-glow)` : undefined}
                      style={{
                        transition: 'stroke-dashoffset 0.56s cubic-bezier(0.22, 1, 0.36, 1)',
                        opacity: lv > 0 ? 1 : 0,
                      }}
                    />

                    {/* Segment Dividers & Multiplier Labels */}
                    {ring.segments.map((label, idx) => {
                      const dividerDeg = idx * stepDeg;
                      const divRad = ((dividerDeg - 90) * Math.PI) / 180;
                      const innerR = ring.radius - ring.strokeWidth * 0.34;
                      const outerR = ring.radius + ring.strokeWidth * 0.34;
                      const x1 = 170 + innerR * Math.cos(divRad);
                      const y1 = 170 + innerR * Math.sin(divRad);
                      const x2 = 170 + outerR * Math.cos(divRad);
                      const y2 = 170 + outerR * Math.sin(divRad);

                      const midDeg = idx * stepDeg + stepDeg * 0.5;
                      const midRad = ((midDeg - 90) * Math.PI) / 180;
                      const tx = 170 + ring.radius * Math.cos(midRad);
                      const ty = 170 + ring.radius * Math.sin(midRad);

                      const textRot = midDeg > 105 && midDeg < 255 ? midDeg + 180 : midDeg;
                      const isLit = idx < lv;

                      return (
                        <g key={`${ring.key}-${label}`}>
                          {idx > 0 && (
                            <line
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke={isLit ? 'rgba(15,23,42,0.5)' : 'rgba(186,214,236,0.22)'}
                              strokeWidth="1.8"
                              strokeLinecap="round"
                            />
                          )}
                          <text
                            x={tx}
                            y={ty}
                            textAnchor="middle"
                            dominantBaseline="central"
                            transform={`rotate(${textRot}, ${tx}, ${ty})`}
                            fill={isLit ? '#0f172a' : palette.labelUnlit}
                            fontSize={ring.key === 'fire' ? '12.5' : ring.key === 'leaf' ? '12' : '11.8'}
                            fontWeight="900"
                            style={{
                              letterSpacing: '0.02em',
                              transition: 'fill 0.35s ease',
                            }}
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}

                    {lv > 0 && lv < segCount && (
                      <path
                        d={describeArc(170, 170, ring.radius, 0, Math.max(4, lv * stepDeg - 2))}
                        fill="none"
                        stroke="rgba(255,255,255,0.24)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* 3 Vertically Stacked Theme Emblems at 12 O'Clock */}
            <div className="pointer-events-none absolute top-[11px] sm:top-[14px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-[5px] sm:gap-[6px] z-20">
              {(['fire', 'leaf', 'water'] as RingKey[]).map((rk) => {
                const active = levels[rk] > 0;
                const badgeBase =
                  theme === 'squid'
                    ? 'bg-[#17111a] border-[#ec4899]'
                    : theme === 'xmas'
                    ? 'bg-[#172b3d] border-sky-200/75'
                    : 'bg-[#1c242c] border-slate-500/70';

                return (
                  <div
                    key={rk}
                    className={`w-[26px] h-[26px] sm:w-[28px] sm:h-[28px] rounded-full border-2 flex items-center justify-center shadow-lg transition-all duration-300 ${
                      active
                        ? `${palette.ringColors[rk].badgeRing} scale-110 bg-[#18212b]`
                        : badgeBase
                    }`}
                  >
                    <RingBadgeIcon theme={theme} ring={rk} />
                  </div>
                );
              })}
            </div>

            {/* Center Recessed Circular Reel Aperture with Smooth Vertical Physics */}
            <div
              style={{
                width: apertureH,
                height: apertureH,
                backgroundColor: palette.apertureBg,
                borderColor: palette.apertureBorder,
              }}
              className="absolute rounded-full border-[3px] shadow-[inset_0_10px_24px_rgba(0,0,0,0.92)] overflow-hidden z-10 flex items-start justify-center"
            >
              <motion.div
                key={spinKey}
                initial={{ y: initialY + centerTopPad }}
                animate={{ y: targetY + centerTopPad }}
                transition={
                  spinKey === 0
                    ? { duration: 0 }
                    : { duration: 0.78, ease: [0.14, 0.88, 0.22, 1.04] }
                }
                className="w-full flex flex-col items-center will-change-transform"
              >
                {discStrip.map((item, idx) => (
                  <div
                    key={idx}
                    style={{ height: DISC_STEP }}
                    className="w-full shrink-0 flex items-center justify-center"
                  >
                    <CenterDisc outcome={item} theme={theme} />
                  </div>
                ))}
              </motion.div>

              <div className="pointer-events-none absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-black/80 via-black/35 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
            </div>
          </div>
        </div>

        {/* Error Strip */}
        {errorMsg && (
          <div className="relative z-10 mb-2 rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-1.5 text-xs text-rose-100 font-semibold text-center backdrop-blur-sm">
            {errorMsg}
          </div>
        )}

        {/* BOTTOM CONTROL DECK (Exact Screenshot Layout + Shared BetAmountControl) */}
        <div className="relative z-10 space-y-2 pb-1">
          {/* Row 1: BALANCE Card + PART CASHOUT Button */}
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`h-10 rounded-xl border px-3 flex items-center justify-between backdrop-blur-md ${palette.cardBg}`}
            >
              <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                BALANCE
              </span>
              <span className="text-sm font-extrabold font-mono-num text-white flex items-center gap-1">
                <SmoothWinNumber
                  value={playable}
                  formatter={(v) => v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                />
                <span className="w-4 h-4 rounded-full bg-white text-[#13181d] text-[10px] font-black inline-flex items-center justify-center">
                  ₹
                </span>
              </span>
            </div>

            <button
              type="button"
              disabled={!canPartCashout || spinning}
              onClick={() => void handleCashout(true)}
              className={`h-10 rounded-xl border text-[11px] font-extrabold tracking-wider uppercase transition-all backdrop-blur-md ${
                canPartCashout && !spinning
                  ? 'bg-[#24303b]/95 hover:bg-[#2c3a47] border-amber-400/55 text-amber-200 active:scale-[0.98]'
                  : `${palette.cardBg} text-slate-500 cursor-not-allowed`
              }`}
            >
              PART CASHOUT
            </button>
          </div>

          {/* Row 2: Shared BetAmountControl (compact) */}
          <BetAmountControl
            value={hasProgress ? lockedBet : bet}
            onChange={(next) => {
              if (!spinning && !hasProgress && !autoplay) {
                setBet(next);
              }
            }}
            disabled={spinning || hasProgress || autoplay}
            compact
          />

          {/* Row 3: Quick Stake Pill + Glossy Green HOLD-TO-AUTOPLAY Circle + Golden CASHOUT */}
          <div className="relative grid grid-cols-12 items-center gap-0">
            {/* Left Quick Stake & Active Multiplier Readout */}
            <div
              className={`col-span-5 h-[60px] rounded-l-2xl rounded-r-lg border pl-2.5 pr-5 flex flex-col justify-center backdrop-blur-md ${palette.cardBg}`}
            >
              <span className="text-[9px] font-bold tracking-wider text-slate-400 uppercase leading-none">
                {hasProgress ? 'CHARGED MULT' : 'QUICK STAKE'}
              </span>
              {hasProgress ? (
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-base font-black font-mono-num text-amber-300">
                    {totalMult.toFixed(2)}×
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    @ ₹{lockedBet}
                  </span>
                </div>
              ) : (
                <div className="mt-1 flex items-center gap-1">
                  {[10, 50, 100].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={spinning || autoplay}
                      onClick={() => {
                        casinoAudio.playButtonClick();
                        setBet(chip);
                      }}
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black font-mono-num border transition ${
                        bet === chip
                          ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      ₹{chip}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Center Overlapping Glossy Green HOLD-TO-AUTOPLAY Circular Play Button */}
            <div className="col-span-2 flex items-center justify-center relative z-20">
              <button
                type="button"
                disabled={spinning && !autoplay}
                onPointerDown={startHold}
                onPointerUp={clearHoldTimer}
                onPointerLeave={clearHoldTimer}
                onPointerCancel={clearHoldTimer}
                onClick={() => {
                  if (didLongPressRef.current) {
                    didLongPressRef.current = false;
                    return;
                  }
                  if (autoplay) {
                    setAutoplay(false);
                    autoRef.current = false;
                  } else {
                    void handleSpin();
                  }
                }}
                aria-label={autoplay ? 'Stop Autoplay' : 'Spin Wheel'}
                className={`relative w-[82px] h-[82px] -my-3 rounded-full flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.68)] active:scale-95 transition-all select-none ${
                  autoplay
                    ? 'bg-[radial-gradient(circle_at_35%_30%,#fb7185_0%,#e11d48_65%,#881337_100%)] border-[3px] border-rose-300/85 shadow-rose-600/40'
                    : 'bg-[radial-gradient(circle_at_35%_30%,#4ade80_0%,#16a34a_68%,#14532d_100%)] border-[3px] border-emerald-300/85 shadow-emerald-500/45'
                }`}
              >
                <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 w-full h-full">
                  <defs>
                    <path id={`${gradPrefix}-topArc`} d="M 20,50 A 30,30 0 0,1 80,50" />
                    <path id={`${gradPrefix}-botArc`} d="M 16,52 A 34,34 0 0,0 84,52" />
                  </defs>
                  <text fill="#ecfdf5" fontSize="9.2" fontWeight="800" letterSpacing="1.2">
                    <textPath href={`#${gradPrefix}-topArc`} startOffset="50%" textAnchor="middle">
                      {autoplay ? 'AUTO' : 'HOLD'}
                    </textPath>
                  </text>
                  <text fill="#ecfdf5" fontSize="8.2" fontWeight="800" letterSpacing="0.8">
                    <textPath href={`#${gradPrefix}-botArc`} startOffset="50%" textAnchor="middle">
                      {autoplay ? 'TAP TO STOP' : 'TO AUTOPLAY'}
                    </textPath>
                  </text>
                </svg>

                {autoplay ? (
                  <Square className="w-6 h-6 text-white fill-white" />
                ) : (
                  <Play
                    className={`w-7 h-7 text-white fill-white ml-0.5 transition-transform ${
                      spinning ? 'scale-90 opacity-75' : ''
                    }`}
                  />
                )}
              </button>
            </div>

            {/* Right Vibrant Golden CASHOUT Button */}
            <button
              type="button"
              disabled={!hasProgress || spinning}
              onClick={() => void handleCashout(false)}
              className={`col-span-5 h-[60px] rounded-r-2xl rounded-l-lg pl-5 pr-3 flex flex-col items-center justify-center transition-all backdrop-blur-md ${
                hasProgress && !spinning
                  ? 'bg-gradient-to-b from-[#facc15] to-[#eab308] hover:brightness-105 active:scale-[0.98] text-slate-950 shadow-lg shadow-amber-500/30'
                  : `${palette.cardBg} border text-slate-400 cursor-not-allowed`
              }`}
            >
              <span className="text-[11px] font-black tracking-wider uppercase leading-tight">
                CASHOUT
              </span>
              <span className="text-sm font-black font-mono-num flex items-center gap-1 leading-tight mt-0.5">
                {hasProgress ? (
                  <SmoothWinNumber value={cashoutAmount} formatter={(v) => v.toFixed(2)} />
                ) : (
                  '0.00'
                )}
                <span
                  className={`w-4 h-4 rounded-full text-[10px] font-black inline-flex items-center justify-center ${
                    hasProgress && !spinning
                      ? 'bg-slate-950 text-amber-300'
                      : 'bg-white/10 text-slate-400'
                  }`}
                >
                  ₹
                </span>
              </span>
            </button>
          </div>

          {/* Bottom Footer Strip: LAST WIN */}
          <div className="pt-0.5 text-center text-[11px] font-bold tracking-wider text-slate-200 uppercase font-mono-num drop-shadow">
            LAST WIN:{' '}
            <span className={lastWin && lastWin > 0 ? 'text-emerald-300' : 'text-slate-400'}>
              {lastWin && lastWin > 0 ? formatINR(lastWin) : '-'}
            </span>
          </div>
        </div>
      </div>
    </ArcadeShell>
  );
};
