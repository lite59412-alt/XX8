import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUp,
  Coins,
  Info,
  Play,
  RotateCw,
  Settings,
  Sparkles,
  Square,
  X,
  Zap,
} from 'lucide-react';
import templeBackdropImg from '../../assets/images/fg_temple_backdrop_1795405989753.jpg';
import cricketHeroImg from '../../assets/images/fg_cricket_hero_backdrop_1795405984817.jpg';
import garudaWildImg from '../../assets/images/fg_garuda_wild_mask_1795405979306.jpg';
import garudaWarriorImg from '../../assets/images/fg_garuda_warrior_hero_1795407936897.jpg';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import {
  ArcadeShell,
  arcadePayout,
  arcadeWager,
  type ArcadeGameCommonProps,
} from './ArcadeShell';
import { BetAmountControl, clampBet } from './BetAmountControl';
import { SmoothSlotReel, SmoothWinNumber } from './SmoothSlotReel';

export type FortuneGemsVariant =
  | 'fg1'
  | 'fg2'
  | 'fg3'
  | 'mr360'
  | 'fg500'
  | 'garuda500'
  | 'garuda1000';

interface JiliFortuneGemsCabinetProps extends ArcadeGameCommonProps {
  variant: FortuneGemsVariant;
}

type GemSymbolId = 'WILD' | 'SUPER_WILD' | 'RUBY' | 'SAPPHIRE' | 'EMERALD' | 'A' | 'K' | 'Q' | 'J';

interface GridCell {
  sym: GemSymbolId;
  split: 1 | 2 | 3;
  nudgeTag?: string;
}

type MultToken =
  | { kind: 'mult'; value: number; label: string }
  | { kind: 'wheel'; label: 'WHEEL' }
  | { kind: 'nudge'; label: string; sub: string };

const SYMBOL_PAYOUT: Record<GemSymbolId, number> = {
  SUPER_WILD: 8.0,
  WILD: 5.0,
  RUBY: 4.0,
  SAPPHIRE: 3.0,
  EMERALD: 2.4,
  A: 1.6,
  K: 1.2,
  Q: 0.9,
  J: 0.6,
};

const ALL_SYMBOLS: GemSymbolId[] = ['WILD', 'RUBY', 'SAPPHIRE', 'EMERALD', 'A', 'K', 'Q', 'J'];

const PAYLINES: { id: number; coords: [number, number, number] }[] = [
  { id: 1, coords: [1, 1, 1] },
  { id: 2, coords: [0, 0, 0] },
  { id: 3, coords: [2, 2, 2] },
  { id: 4, coords: [0, 1, 2] },
  { id: 5, coords: [2, 1, 0] },
];

const QUICK_BETS = [1, 3, 5, 10, 20, 50, 100, 500, 1000, 5000];

const FG2_WHEEL_SLICES = [
  { mult: 2, color: '#059669' },
  { mult: 8, color: '#2563eb' },
  { mult: 15, color: '#9333ea' },
  { mult: 20, color: '#d97706' },
  { mult: 100, color: '#dc2626' },
  { mult: 300, color: '#b45309' },
  { mult: 6, color: '#0f766e' },
  { mult: 40, color: '#be185d' },
];

const GemArtwork: React.FC<{
  sym: GemSymbolId;
  variant: FortuneGemsVariant;
  nudgeTag?: string;
  compact?: boolean;
}> = ({ sym, variant, nudgeTag, compact = false }) => {
  const isCricket = variant === 'mr360';
  const isGaruda = variant === 'garuda500' || variant === 'garuda1000';

  if (sym === 'WILD' || sym === 'SUPER_WILD') {
    if (isCricket) {
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className={compact ? 'w-7 h-7' : 'w-14 h-14 drop-shadow-[0_3px_5px_rgba(0,0,0,0.8)]'}
          >
            <defs>
              <linearGradient id="fgTrophyGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="45%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            <path
              d="M22 14 H58 L53 40 C51 50 45 54 40 54 C35 54 29 50 27 40 Z"
              fill="url(#fgTrophyGold)"
              stroke="#78350f"
              strokeWidth="2.5"
            />
            <path
              d="M22 18 H12 C12 31 17 37 25 38"
              fill="none"
              stroke="#facc15"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M58 18 H68 C68 31 63 37 55 38"
              fill="none"
              stroke="#facc15"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="35" y="53" width="10" height="11" fill="url(#fgTrophyGold)" />
            <rect
              x="24"
              y="63"
              width="32"
              height="8"
              rx="3"
              fill="#92400e"
              stroke="#fde047"
              strokeWidth="1.8"
            />
            <circle cx="40" cy="31" r="8" fill="#dc2626" stroke="#fef08a" strokeWidth="1.5" />
          </svg>
          {!compact && (
            <span className="absolute bottom-0.5 inset-x-1 text-center py-[1px] rounded bg-gradient-to-r from-red-700 via-amber-500 to-red-700 border border-yellow-200 text-[9px] font-black tracking-wider text-yellow-100 shadow">
              WILD
            </span>
          )}
        </div>
      );
    }

    return (
      <div className="relative w-full h-full flex items-center justify-center p-0.5">
        <img
          src={garudaWildImg}
          alt="Garuda Wild"
          referrerPolicy="no-referrer"
          className={`${
            compact ? 'w-7 h-7' : 'w-[92%] h-[92%]'
          } object-cover rounded-lg border-2 ${
            sym === 'SUPER_WILD'
              ? 'border-fuchsia-300 shadow-[0_0_12px_rgba(232,121,249,0.85)]'
              : 'border-amber-300 shadow-[0_2px_10px_rgba(245,158,11,0.65)]'
          }`}
        />
        {!compact && sym === 'SUPER_WILD' && isGaruda ? (
          <>
            <span className="absolute top-0.5 inset-x-1 text-center py-[1px] rounded bg-gradient-to-r from-fuchsia-700 via-purple-600 to-fuchsia-700 border border-yellow-200 text-[8px] font-black tracking-tight text-yellow-200 shadow">
              {nudgeTag || (variant === 'garuda1000' ? 'SUPER WILD' : 'Ex NUDGE')}
            </span>
            <span className="absolute bottom-0.5 px-2 py-[0.5px] rounded-full bg-gradient-to-b from-amber-300 to-orange-600 border border-yellow-100 text-[10px] font-black font-mono-num text-red-950 shadow">
              {variant === 'garuda1000' ? '8' : '50'}
            </span>
          </>
        ) : (
          !compact && (
            <span className="absolute bottom-0.5 inset-x-1 text-center py-[1px] rounded bg-gradient-to-r from-red-800 via-red-600 to-red-800 border border-yellow-300 text-[9px] font-black tracking-[0.14em] text-yellow-200 shadow">
              WILD
            </span>
          )
        )}
      </div>
    );
  }

  if (sym === 'RUBY') {
    return (
      <div className="w-full h-full flex items-center justify-center p-1">
        <div
          className={`${
            compact ? 'w-6 h-6 p-0.5' : 'w-full h-full p-1'
          } rounded-md border-2 border-amber-300 flex items-center justify-center shadow-inner`}
          style={{
            background: 'linear-gradient(145deg, #fde047 0%, #ca8a04 45%, #78350f 100%)',
          }}
        >
          <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
            <defs>
              <radialGradient id="fgRubyV2" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fecaca" />
                <stop offset="35%" stopColor="#ef4444" />
                <stop offset="78%" stopColor="#991b1b" />
                <stop offset="100%" stopColor="#450a0a" />
              </radialGradient>
            </defs>
            <circle cx="40" cy="40" r="33" fill="#78350f" stroke="#fef08a" strokeWidth="3" />
            <circle cx="40" cy="40" r="27" fill="url(#fgRubyV2)" stroke="#fca5a5" strokeWidth="1.5" />
            <polygon points="40,16 58,34 50,58 30,58 22,34" fill="rgba(255,255,255,0.22)" />
            <polygon points="40,22 50,36 40,52 30,36" fill="rgba(255,255,255,0.32)" />
            {isCricket && (
              <text x="40" y="45" textAnchor="middle" fill="#fef08a" fontSize="14" fontWeight="900">
                6!
              </text>
            )}
          </svg>
        </div>
      </div>
    );
  }

  if (sym === 'SAPPHIRE') {
    return (
      <div className="w-full h-full flex items-center justify-center p-1">
        <div
          className={`${
            compact ? 'w-6 h-6 p-0.5' : 'w-full h-full p-1'
          } rounded-md border-2 border-amber-300 flex items-center justify-center shadow-inner`}
          style={{
            background: 'linear-gradient(145deg, #fef08a 0%, #eab308 48%, #92400e 100%)',
          }}
        >
          <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
            <defs>
              <linearGradient id="fgSapphV2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#bae6fd" />
                <stop offset="40%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#1e1b4b" />
              </linearGradient>
            </defs>
            <polygon
              points="24,8 56,8 72,24 72,56 56,72 24,72 8,56 8,24"
              fill="#78350f"
              stroke="#fef08a"
              strokeWidth="3"
            />
            <polygon
              points="26,14 54,14 66,26 66,54 54,66 26,66 14,54 14,26"
              fill="url(#fgSapphV2)"
              stroke="#93c5fd"
              strokeWidth="1.5"
            />
            <polygon points="30,22 50,22 58,30 58,50 50,58 30,58 22,50 22,30" fill="rgba(255,255,255,0.24)" />
            {isCricket && (
              <text x="40" y="44" textAnchor="middle" fill="#fef9c3" fontSize="11" fontWeight="900">
                360
              </text>
            )}
          </svg>
        </div>
      </div>
    );
  }

  if (sym === 'EMERALD') {
    return (
      <div className="w-full h-full flex items-center justify-center p-1">
        <div
          className={`${
            compact ? 'w-6 h-6 p-0.5' : 'w-full h-full p-1'
          } rounded-md border-2 border-amber-300 flex items-center justify-center shadow-inner`}
          style={{
            background: 'linear-gradient(145deg, #fde047 0%, #d97706 50%, #78350f 100%)',
          }}
        >
          <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
            <defs>
              <linearGradient id="fgEmerV2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#bbf7d0" />
                <stop offset="45%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#064e3b" />
              </linearGradient>
            </defs>
            <polygon
              points="40,8 68,24 68,56 40,72 12,56 12,24"
              fill="#78350f"
              stroke="#fef08a"
              strokeWidth="3"
            />
            <polygon
              points="40,14 62,27 62,53 40,66 18,53 18,27"
              fill="url(#fgEmerV2)"
              stroke="#6ee7b7"
              strokeWidth="1.5"
            />
            <polygon points="40,22 53,30 53,50 40,58 27,50 27,30" fill="rgba(255,255,255,0.24)" />
            {isCricket && (
              <text x="40" y="44" textAnchor="middle" fill="#fef08a" fontSize="10" fontWeight="900">
                Mr.360
              </text>
            )}
          </svg>
        </div>
      </div>
    );
  }

  const palette: Record<'A' | 'K' | 'Q' | 'J', { grad: string; gem: string }> = {
    A: { grad: 'linear-gradient(180deg, #fffbeb 0%, #fbbf24 45%, #b45309 100%)', gem: '#22c55e' },
    K: { grad: 'linear-gradient(180deg, #fef3c7 0%, #f59e0b 50%, #92400e 100%)', gem: '#a855f7' },
    Q: { grad: 'linear-gradient(180deg, #ecfeff 0%, #38bdf8 50%, #1d4ed8 100%)', gem: '#22d3ee' },
    J: { grad: 'linear-gradient(180deg, #f0fdf4 0%, #4ade80 50%, #15803d 100%)', gem: '#34d399' },
  };
  const style = palette[sym];

  return (
    <div className="relative flex items-center justify-center select-none">
      <span
        className={`font-black leading-none ${compact ? 'text-xl' : 'text-[2.5rem]'}`}
        style={{
          fontFamily: 'Georgia, Cambria, "Times New Roman", serif',
          background: style.grad,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: 'drop-shadow(0px 3px 2px rgba(0, 0, 0, 0.88))',
        }}
      >
        {sym}
      </span>
      {!compact && (
        <span
          className="absolute -bottom-0.5 w-2.5 h-2.5 rotate-45 border border-yellow-200 shadow"
          style={{ backgroundColor: style.gem }}
        />
      )}
    </div>
  );
};

const MultMedallion: React.FC<{
  token: MultToken;
  active?: boolean;
  dense?: boolean;
}> = ({ token, active, dense = false }) => {
  const boxCls = dense
    ? 'w-[60px] h-[38px]'
    : 'w-[60px] h-[60px] sm:w-[66px] sm:h-[66px]';

  if (token.kind === 'wheel') {
    return (
      <div
        className={`${boxCls} rounded-full flex items-center justify-center border-[3px] border-yellow-200 shadow-[0_0_16px_rgba(250,204,21,0.75)] ${
          active ? 'scale-105' : 'opacity-80 scale-90'
        } transition`}
        style={{
          background:
            'conic-gradient(from 0deg, #dc2626, #facc15, #10b981, #2563eb, #9333ea, #f59e0b, #dc2626)',
        }}
      >
        <div className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700 border border-yellow-100 flex flex-col items-center justify-center">
          <span className="text-[9px] font-black text-red-950 leading-none">LUCKY</span>
          <span className="text-[8px] font-black text-red-900 leading-none mt-0.5">WHEEL</span>
        </div>
      </div>
    );
  }

  if (token.kind === 'nudge') {
    return (
      <div
        className={`${
          dense ? 'w-[64px] h-[44px] rounded-xl' : 'w-[62px] h-[54px] sm:w-[68px] sm:h-[58px] rounded-2xl'
        } flex flex-col items-center justify-center border-2 border-fuchsia-200 shadow-[0_0_14px_rgba(192,38,211,0.8)] ${
          active ? 'scale-105' : 'opacity-85 scale-95'
        } transition`}
        style={{
          background: 'linear-gradient(145deg, #f0abfc 0%, #9333ea 52%, #4c1d95 100%)',
        }}
      >
        <span className="text-[8.5px] font-black text-yellow-200 leading-none tracking-tight">
          {token.label}
        </span>
        <span className="text-[12px] font-black font-mono-num text-white leading-none mt-0.5 drop-shadow">
          {token.sub}
        </span>
      </div>
    );
  }

  const val = token.value;
  let bg = 'radial-gradient(circle at 35% 30%, #fde68a, #b45309 70%, #451a03 100%)';
  let ring = 'border-amber-300';
  if (val >= 500) {
    bg = 'conic-gradient(from 0deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ec4899, #ef4444)';
    ring = 'border-yellow-100';
  } else if (val >= 100) {
    bg = 'radial-gradient(circle at 35% 30%, #fef08a, #d97706 58%, #78350f 100%)';
    ring = 'border-yellow-200';
  } else if (val >= 10) {
    bg = 'radial-gradient(circle at 35% 30%, #f0abfc, #9333ea 65%, #3b0764 100%)';
    ring = 'border-amber-200';
  } else if (val >= 5) {
    bg = 'radial-gradient(circle at 35% 30%, #93c5fd, #2563eb 65%, #1e1b4b 100%)';
    ring = 'border-sky-200';
  } else if (val >= 2) {
    bg = 'radial-gradient(circle at 35% 30%, #86efac, #15803d 65%, #052e16 100%)';
    ring = 'border-emerald-200';
  }

  return (
    <div
      className={`${
        dense
          ? 'w-[60px] h-[36px] rounded-full'
          : 'w-[58px] h-[58px] sm:w-[64px] sm:h-[64px] rounded-full'
      } p-[2.5px] border-2 ${ring} flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.75)] transition ${
        active ? 'scale-105 shadow-[0_0_16px_rgba(250,204,21,0.8)]' : 'opacity-80 scale-95'
      }`}
      style={{ background: bg }}
    >
      <div className="w-full h-full rounded-full border border-white/30 bg-black/25 flex items-center justify-center">
        <span
          className={`font-black font-mono-num text-yellow-100 drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] ${
            val >= 1000
              ? dense
                ? 'text-[11px]'
                : 'text-sm'
              : val >= 100
              ? dense
                ? 'text-xs'
                : 'text-base'
              : dense
              ? 'text-sm'
              : 'text-xl'
          }`}
        >
          {token.label}
        </span>
      </div>
    </div>
  );
};

function makeInitialGrid(variant: FortuneGemsVariant): GridCell[][] {
  if (variant === 'garuda500' || variant === 'garuda1000') {
    return [
      [
        { sym: 'WILD', split: 1 },
        { sym: 'RUBY', split: 1 },
        { sym: 'SAPPHIRE', split: 1 },
      ],
      [
        {
          sym: 'SUPER_WILD',
          split: 1,
          nudgeTag: variant === 'garuda1000' ? 'SUPER WILD' : 'Ex NUDGE',
        },
        { sym: 'RUBY', split: 1 },
        { sym: 'SAPPHIRE', split: 1 },
      ],
      [
        { sym: 'WILD', split: 1 },
        { sym: 'RUBY', split: 1 },
        { sym: 'SAPPHIRE', split: 1 },
      ],
    ];
  }
  if (variant === 'fg500' || variant === 'mr360') {
    return [
      [
        { sym: 'A', split: 1 },
        { sym: 'RUBY', split: 1 },
        { sym: 'SAPPHIRE', split: 1 },
      ],
      [
        { sym: 'K', split: 1 },
        { sym: 'EMERALD', split: 1 },
        { sym: 'SAPPHIRE', split: 1 },
      ],
      [
        { sym: 'RUBY', split: 1 },
        { sym: 'K', split: 1 },
        { sym: 'SAPPHIRE', split: 1 },
      ],
    ];
  }
  if (variant === 'fg3') {
    return [
      [
        { sym: 'RUBY', split: 2 },
        { sym: 'A', split: 1 },
        { sym: 'SAPPHIRE', split: 2 },
      ],
      [
        { sym: 'WILD', split: 1 },
        { sym: 'WILD', split: 2 },
        { sym: 'EMERALD', split: 3 },
      ],
      [
        { sym: 'K', split: 1 },
        { sym: 'RUBY', split: 2 },
        { sym: 'Q', split: 1 },
      ],
    ];
  }
  return [
    [
      { sym: 'A', split: 1 },
      { sym: 'RUBY', split: 1 },
      { sym: 'K', split: 1 },
    ],
    [
      { sym: 'SAPPHIRE', split: 1 },
      { sym: 'WILD', split: 1 },
      { sym: 'EMERALD', split: 1 },
    ],
    [
      { sym: 'Q', split: 1 },
      { sym: 'J', split: 1 },
      { sym: 'RUBY', split: 1 },
    ],
  ];
}

function makeInitialMultCol(variant: FortuneGemsVariant): MultToken[] {
  if (variant === 'garuda1000') {
    return [
      { kind: 'mult', value: 500, label: '500x' },
      { kind: 'mult', value: 1000, label: '1000x' },
      { kind: 'nudge', label: 'Ex NUDGE', sub: '50' },
      { kind: 'mult', value: 1000, label: '1000x' },
      { kind: 'mult', value: 500, label: '500x' },
    ];
  }
  if (variant === 'garuda500') {
    return [
      { kind: 'mult', value: 100, label: '100x' },
      { kind: 'mult', value: 500, label: '500x' },
      { kind: 'nudge', label: 'Ex NUDGE', sub: '50' },
      { kind: 'mult', value: 500, label: '500x' },
      { kind: 'mult', value: 100, label: '100x' },
    ];
  }
  if (variant === 'fg500') {
    return [
      { kind: 'nudge', label: 'Ex NUDGE', sub: '10' },
      { kind: 'mult', value: 500, label: '500x' },
      { kind: 'mult', value: 100, label: '100x' },
    ];
  }
  if (variant === 'mr360') {
    return [
      { kind: 'nudge', label: 'ABD NUDGE', sub: '8' },
      { kind: 'mult', value: 500, label: '500x' },
      { kind: 'mult', value: 100, label: '100x' },
    ];
  }
  if (variant === 'fg2') {
    return [
      { kind: 'mult', value: 3, label: '3x' },
      { kind: 'wheel', label: 'WHEEL' },
      { kind: 'mult', value: 10, label: '10x' },
    ];
  }
  return [
    { kind: 'mult', value: 2, label: '2x' },
    { kind: 'mult', value: 5, label: '5x' },
    { kind: 'mult', value: 15, label: '15x' },
  ];
}

function getMultPool(variant: FortuneGemsVariant, extraBet: boolean): MultToken[] {
  const base: MultToken[] = extraBet
    ? [
        { kind: 'mult', value: 2, label: '2x' },
        { kind: 'mult', value: 3, label: '3x' },
        { kind: 'mult', value: 5, label: '5x' },
        { kind: 'mult', value: 10, label: '10x' },
        { kind: 'mult', value: 15, label: '15x' },
      ]
    : [
        { kind: 'mult', value: 1, label: '1x' },
        { kind: 'mult', value: 2, label: '2x' },
        { kind: 'mult', value: 3, label: '3x' },
        { kind: 'mult', value: 5, label: '5x' },
        { kind: 'mult', value: 10, label: '10x' },
        { kind: 'mult', value: 15, label: '15x' },
      ];

  if (variant === 'fg2') {
    return [...base, { kind: 'wheel', label: 'WHEEL' }];
  }
  if (variant === 'mr360') {
    return [
      ...base,
      { kind: 'nudge', label: 'ABD NUDGE', sub: '8' },
      { kind: 'mult', value: 100, label: '100x' },
      { kind: 'mult', value: 500, label: '500x' },
    ];
  }
  if (variant === 'fg500') {
    return [
      ...base,
      { kind: 'nudge', label: 'Ex NUDGE', sub: '10' },
      { kind: 'mult', value: 100, label: '100x' },
      { kind: 'mult', value: 500, label: '500x' },
    ];
  }
  if (variant === 'garuda500') {
    return [
      ...base,
      { kind: 'nudge', label: 'Ex NUDGE', sub: '50' },
      { kind: 'mult', value: 100, label: '100x' },
      { kind: 'mult', value: 500, label: '500x' },
    ];
  }
  if (variant === 'garuda1000') {
    return [
      ...base,
      { kind: 'nudge', label: 'Ex NUDGE', sub: '50' },
      { kind: 'mult', value: 500, label: '500x' },
      { kind: 'mult', value: 1000, label: '1000x' },
    ];
  }
  return base;
}

export const JiliFortuneGemsCabinet: React.FC<JiliFortuneGemsCabinetProps> = ({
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
  const isFiveRowMult = variant === 'garuda500' || variant === 'garuda1000';
  const hasNudge =
    variant === 'mr360' ||
    variant === 'fg500' ||
    variant === 'garuda500' ||
    variant === 'garuda1000';

  const [bet, setBet] = useState<number>(3);
  const [extraBet, setExtraBet] = useState<boolean>(false);
  const [grid, setGrid] = useState<GridCell[][]>(() => makeInitialGrid(variant));
  const [multCol, setMultCol] = useState<MultToken[]>(() => makeInitialMultCol(variant));
  const [spinningCols, setSpinningCols] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinId, setSpinId] = useState(0);
  const [nudgeKey, setNudgeKey] = useState(0);
  const [isWheelSpinning, setIsWheelSpinning] = useState(false);
  const [fg2WheelAngle, setFg2WheelAngle] = useState(0);
  const [flapperTick, setFlapperTick] = useState(0);
  const [winningLines, setWinningLines] = useState<number[]>([]);
  const [winningCells, setWinningCells] = useState<Set<string>>(new Set());
  const [lastWin, setLastWin] = useState<number>(0);
  const [bannerText, setBannerText] = useState<string>('');
  const [nudgeFlash, setNudgeFlash] = useState(false);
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
  const extraBetRef = useRef(extraBet);
  const turboRef = useRef(turbo);
  const fg2AngleRef = useRef(fg2WheelAngle);

  betRef.current = bet;
  extraBetRef.current = extraBet;
  turboRef.current = turbo;
  autoSpinRef.current = autoSpin;
  fg2AngleRef.current = fg2WheelAngle;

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

  const effectiveStake = useMemo(
    () => (extraBet ? Math.round(bet * 1.5 * 100) / 100 : bet),
    [bet, extraBet]
  );

  const playableBalance = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  const evaluateGrid = useCallback((g: GridCell[][], baseBet: number) => {
    let baseLineSum = 0;
    const hitLines: number[] = [];
    const hitCellKeys = new Set<string>();

    for (const line of PAYLINES) {
      const c0 = g[line.coords[0]][0];
      const c1 = g[line.coords[1]][1];
      const c2 = g[line.coords[2]][2];
      const cells = [c0, c1, c2];

      const isWild = (s: GemSymbolId) => s === 'WILD' || s === 'SUPER_WILD';
      const nonWilds = cells.filter((c) => !isWild(c.sym));
      let matchedSym: GemSymbolId | null = null;
      if (nonWilds.length === 0) {
        matchedSym = cells.some((c) => c.sym === 'SUPER_WILD') ? 'SUPER_WILD' : 'WILD';
      } else if (nonWilds.every((c) => c.sym === nonWilds[0].sym)) {
        matchedSym = nonWilds[0].sym;
      }

      if (matchedSym) {
        const splitFactor =
          c0.split * c1.split * c2.split > 1
            ? Math.min(6, c0.split + c1.split + c2.split - 2)
            : 1;
        const superBoost = cells.some((c) => c.sym === 'SUPER_WILD') ? 1.5 : 1;
        const linePay = (baseBet / 5) * SYMBOL_PAYOUT[matchedSym] * splitFactor * superBoost;
        baseLineSum += linePay;
        hitLines.push(line.id);
        hitCellKeys.add(`${line.coords[0]}-0`);
        hitCellKeys.add(`${line.coords[1]}-1`);
        hitCellKeys.add(`${line.coords[2]}-2`);
      }
    }

    return {
      baseWin: Math.round(baseLineSum * 100) / 100,
      hitLines,
      hitCellKeys,
    };
  }, []);

  const generateSpinOutcome = useCallback(
    (baseBet: number, stake: number, exOn: boolean) => {
      const rolled = rollSpinCasinoOutcome(winRatio);
      const shouldWin = rolled.isWin;

      const randomCell = (): GridCell => {
        const sym = ALL_SYMBOLS[Math.floor(Math.random() * ALL_SYMBOLS.length)];
        return { sym, split: 1 };
      };

      const nextGrid: GridCell[][] = [
        [randomCell(), randomCell(), randomCell()],
        [randomCell(), randomCell(), randomCell()],
        [randomCell(), randomCell(), randomCell()],
      ];

      if (shouldWin) {
        const chosenLine = PAYLINES[Math.floor(Math.random() * PAYLINES.length)];
        const sym: GemSymbolId =
          rolled.tier === 'five_x_plus'
            ? 'RUBY'
            : rolled.tier === 'two_x'
            ? 'EMERALD'
            : (['A', 'K', 'Q', 'J'] as GemSymbolId[])[Math.floor(Math.random() * 4)];

        chosenLine.coords.forEach((rowIdx, colIdx) => {
          const useWild = rolled.tier === 'five_x_plus' && colIdx === 1;
          nextGrid[rowIdx][colIdx] = {
            sym: useWild ? 'WILD' : sym,
            split: 1,
          };
        });
      } else {
        const pool: GemSymbolId[] = ['A', 'K', 'Q', 'J', 'EMERALD', 'SAPPHIRE', 'RUBY'];
        for (let r = 0; r < 3; r++) {
          nextGrid[r][0] = { sym: pool[(r * 2) % pool.length], split: 1 };
          nextGrid[r][1] = { sym: pool[(r * 2 + 1) % pool.length], split: 1 };
          nextGrid[r][2] = { sym: pool[(r * 2 + 2) % pool.length], split: 1 };
        }
      }

      const pool = getMultPool(variant, exOn);
      let centerToken: MultToken;

      if (!shouldWin) {
        centerToken = { kind: 'mult', value: 1, label: '1x' };
      } else if (rolled.tier === 'five_x_plus') {
        if (variant === 'fg2' && Math.random() < 0.45) {
          centerToken = { kind: 'wheel', label: 'WHEEL' };
        } else if (hasNudge && Math.random() < 0.4) {
          centerToken = {
            kind: 'nudge',
            label: variant === 'mr360' ? 'ABD NUDGE' : 'Ex NUDGE',
            sub: '5',
          };
        } else {
          centerToken = { kind: 'mult', value: 5, label: '5x' };
        }
      } else if (rolled.tier === 'two_x') {
        centerToken = { kind: 'mult', value: 2, label: '2x' };
      } else {
        centerToken = { kind: 'mult', value: 1, label: '1x' };
      }

      const pick = () => pool[Math.floor(Math.random() * pool.length)];
      const multColumn: MultToken[] = isFiveRowMult
        ? [pick(), pick(), centerToken, pick(), pick()]
        : [pick(), centerToken, pick()];

      const evalRes = evaluateGrid(nextGrid, baseBet);
      const calibratedWin = shouldWin ? calibrateSpinWin(evalRes.baseWin, stake, rolled) : 0;
      return { grid: nextGrid, multColumn, centerToken, evalRes, calibratedWin };
    },
    [evaluateGrid, hasNudge, isFiveRowMult, variant, winRatio]
  );

  const runSpinRef = useRef<() => void>(() => {});

  const triggerFg2Wheel = useCallback(
    (stake: number, baseBet: number, baseLineWin: number) => {
      setIsWheelSpinning(true);
      setBannerText('SPECIAL WHEEL BONUS!');
      casinoAudio.playWheelUnlock();

      const weights = [26, 20, 14, 14, 4, 2, 14, 6];
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let pickedIdx = 0;
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pickedIdx = i;
          break;
        }
      }

      const targetMod = (360 - pickedIdx * 45) % 360;
      const cur = fg2AngleRef.current;
      const curMod = ((cur % 360) + 360) % 360;
      const delta = (targetMod - curMod + 360) % 360;
      const finalAngle = cur + 4 * 360 + delta;
      setFg2WheelAngle(finalAngle);

      for (let i = 0; i < 24; i++) {
        const p = i / 24;
        schedule(() => {
          setFlapperTick((t) => t + 1);
          casinoAudio.playPegTick(1.15 - p * 0.25);
        }, Math.round(95 + Math.pow(p, 2.2) * 3000));
      }

      schedule(async () => {
        const slice = FG2_WHEEL_SLICES[pickedIdx];
        const grandWin = Math.round(baseLineWin * 100) / 100;
        setLastWin(grandWin);
        setBannerText(`LUCKY WHEEL • ${formatINR(grandWin)}!`);
        casinoAudio.playWinFanfare();

        try {
          const updated = await arcadePayout(
            gameId,
            gameName,
            stake,
            grandWin,
            `Fortune Gems 2 Wheel (${slice.mult}×)`,
            { returnStakeOnWin: true }
          );
          if (mountedRef.current) onWalletUpdated(updated);
        } catch {
          // ignore
        }

        schedule(() => {
          setIsWheelSpinning(false);
          setIsSpinning(false);
          spinningRef.current = false;
          if (autoSpinRef.current) {
            schedule(() => runSpinRef.current(), 650);
          }
        }, 1200);
      }, 3150);
    },
    [gameId, gameName, onWalletUpdated, schedule]
  );

  const runSpin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();

    const baseBet = betRef.current;
    const exOn = extraBetRef.current;
    const stake = exOn ? Math.round(baseBet * 1.5 * 100) / 100 : baseBet;

    if (playableBalance < stake) {
      setAutoSpin(false);
      setErrorMsg('Insufficient balance. Tap Add to deposit.');
      casinoAudio.playLossThud();
      return;
    }

    setErrorMsg(null);
    setBannerText('');
    setLastWin(0);
    setWinningLines([]);
    setWinningCells(new Set());
    setNudgeFlash(false);
    spinningRef.current = true;
    setIsSpinning(true);
    setSpinId((id) => id + 1);
    setSpinningCols([true, true, true, true]);
    casinoAudio.playLeverPull();

    try {
      const afterWager = await arcadeWager(gameId, gameName, stake);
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

    const outcome = generateSpinOutcome(baseBet, stake, exOn);
    const fast = turboRef.current;
    const stopTimes = fast ? [280, 440, 600, 790] : [540, 840, 1140, 1500];

    // Pre-commit outcome so each continuous vertical drum lands seamlessly onto its exact column
    setGrid(outcome.grid);
    setMultCol(outcome.multColumn);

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

      const { hitLines, hitCellKeys } = outcome.evalRes;
      const totalWin = outcome.calibratedWin;
      setWinningLines(hitLines);
      setWinningCells(hitCellKeys);

      if (variant === 'fg2' && outcome.centerToken.kind === 'wheel' && totalWin > 0) {
        setLastWin(totalWin);
        triggerFg2Wheel(stake, baseBet, totalWin);
        return;
      }

      if (hasNudge && outcome.centerToken.kind === 'nudge' && totalWin > 0) {
        setNudgeFlash(true);
        setBannerText(
          variant === 'mr360' ? 'ABD EX-NUDGE BOOST!' : 'EX-NUDGE MEGA BOOST!'
        );
        casinoAudio.playWheelUnlock();

        schedule(async () => {
          const nudgedVal = 5;
          const nudgedToken: MultToken = {
            kind: 'mult',
            value: nudgedVal,
            label: `${nudgedVal}x`,
          };
          const centerIdx = isFiveRowMult ? 2 : 1;
          setMultCol((prev) => {
            const copy = [...prev];
            copy[centerIdx] = nudgedToken;
            return copy;
          });
          setNudgeKey((k) => k + 1);
          setLastWin(totalWin);
          setBannerText(`NUDGED TO ${nudgedVal}× • ${formatINR(totalWin)}!`);
          casinoAudio.playWinFanfare();

          try {
            const updated = await arcadePayout(
              gameId,
              gameName,
              stake,
              totalWin,
              `${gameName} Ex-Nudge ${nudgedVal}×`,
              { returnStakeOnWin: true }
            );
            if (mountedRef.current) onWalletUpdated(updated);
          } catch {
            // ignore
          }

          setIsSpinning(false);
          spinningRef.current = false;
          if (autoSpinRef.current) {
            schedule(() => runSpinRef.current(), fast ? 520 : 950);
          }
        }, 720);
        return;
      }

      const appliedMult = outcome.centerToken.kind === 'mult' ? outcome.centerToken.value : 1;
      setLastWin(totalWin);

      if (totalWin > 0) {
        setBannerText(
          appliedMult > 1
            ? `${hitLines.length} LINE${hitLines.length > 1 ? 'S' : ''} × ${appliedMult}x • ${formatINR(totalWin)}`
            : `WIN ${formatINR(totalWin)}`
        );
        casinoAudio.playWinFanfare();
      } else {
        casinoAudio.playLossThud();
      }

      try {
        const updated = await arcadePayout(
          gameId,
          gameName,
          stake,
          totalWin,
          totalWin > 0 ? `${gameName} ${hitLines.length}L × ${appliedMult}x` : `${gameName} Spin`,
          { returnStakeOnWin: true }
        );
        if (mountedRef.current) onWalletUpdated(updated);
      } catch {
        // ignore
      }

      setIsSpinning(false);
      spinningRef.current = false;

      if (autoSpinRef.current) {
        schedule(() => runSpinRef.current(), fast ? 460 : 920);
      }
    }, stopTimes[3]);
  }, [
    gameId,
    gameName,
    generateSpinOutcome,
    hasNudge,
    isFiveRowMult,
    onWalletUpdated,
    playableBalance,
    schedule,
    triggerFg2Wheel,
    variant,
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

  const fg2Wedges = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const r = 142;
    return FG2_WHEEL_SLICES.map((s, idx) => {
      const startDeg = -90 - 22.5 + idx * 45;
      const endDeg = startDeg + 45;
      const sr = (startDeg * Math.PI) / 180;
      const er = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(sr);
      const y1 = cy + r * Math.sin(sr);
      const x2 = cx + r * Math.cos(er);
      const y2 = cy + r * Math.sin(er);
      const val = Math.round(bet * s.mult);
      return {
        ...s,
        idx,
        midDeg: idx * 45,
        label: val >= 10000 ? `${Math.round(val / 1000)}K` : val.toLocaleString('en-IN'),
        d: `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(
          1
        )} ${y2.toFixed(1)} Z`,
      };
    });
  }, [bet]);

  const headerTitle =
    variant === 'fg2'
      ? 'FORTUNE GEMS 2'
      : variant === 'fg3'
      ? 'FORTUNE GEMS 3'
      : variant === 'mr360'
      ? 'FORTUNE GEMS Mr.360'
      : variant === 'fg500'
      ? 'FORTUNE GEMS 500'
      : variant === 'garuda500'
      ? 'FORTUNE GARUDA 500'
      : variant === 'garuda1000'
      ? 'FORTUNE GARUDA 1000'
      : 'FORTUNE GEMS';

  const rightHeaderLabel =
    variant === 'fg2'
      ? 'SPECIAL WHEEL'
      : hasNudge
      ? 'Ex NUDGE'
      : 'WIN MULTIPLIER';

  const heroImage =
    variant === 'mr360'
      ? cricketHeroImg
      : variant === 'garuda500' || variant === 'garuda1000'
      ? garudaWarriorImg
      : templeBackdropImg;

  const showFloatingHeroLogo = variant === 'fg1' || variant === 'fg2' || variant === 'fg3';
  const centerMultIdx = isFiveRowMult ? 2 : 1;

  const gemStripPool = useMemo<GridCell[]>(
    () => ALL_SYMBOLS.map((sym) => ({ sym, split: 1 })),
    []
  );
  const multStripPool = useMemo<MultToken[]>(
    () => getMultPool(variant, extraBet),
    [variant, extraBet]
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
      {/* Full-Height Temple / Garuda / Stadium Cabinet (Exact Screenshot Proportions) */}
      <div
        className="flex-1 flex flex-col justify-between relative overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #3b1c0a 0%, #2a1408 55%, #160904 100%)',
        }}
      >
        {/* Left Floating JILI Tab */}
        <div
          className="absolute left-0 top-20 z-30 px-1 py-2.5 rounded-r-lg border-y border-r border-amber-400/75 bg-gradient-to-b from-[#6b3c10] via-[#3d1c07] to-[#6b3c10] shadow-lg"
          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
        >
          <span className="text-[10px] font-black tracking-[0.2em] text-amber-200 drop-shadow">
            JILI
          </span>
        </div>

        {/* ============================================================
            1. TOP SCENIC HERO ARTWORK (~44% Viewport Height — Exact Screenshot Scale)
           ============================================================ */}
        <div className="relative w-full flex-1 min-h-[210px] max-h-[300px] overflow-hidden border-b-[3px] border-amber-400/85">
          <img
            src={heroImage}
            alt={gameName}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-top animate-hero-float"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-[#241106]/65" />

          {/* Floating Logo only on FG1 / FG2 / FG3 (FG500, Garuda 500/1000, Mr.360 keep hero unobstructed like screenshots) */}
          {showFloatingHeroLogo && (
            <div className="relative z-20 pt-2.5 flex flex-col items-center pointer-events-none">
              <h2
                className="text-2xl sm:text-[28px] font-black tracking-wide text-center leading-none"
                style={{
                  fontFamily: 'Georgia, Cambria, serif',
                  background:
                    'linear-gradient(180deg, #fffbeb 0%, #fde047 38%, #f59e0b 75%, #92400e 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0px 3px 4px rgba(0, 0, 0, 0.95))',
                }}
              >
                {headerTitle}
              </h2>
            </div>
          )}

          {/* FG2 Half-Emerging Giant Lucky Wheel */}
          {variant === 'fg2' && (
            <div className="absolute bottom-[-118px] left-1/2 -translate-x-1/2 z-10 w-[238px] h-[238px]">
              <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-30">
                <div
                  key={`fg2-flap-${flapperTick}`}
                  className={`w-7 h-7 shadow-lg ${flapperTick > 0 ? 'animate-flapper-kick' : ''}`}
                  style={{
                    clipPath: 'polygon(50% 100%, 0% 0%, 100% 0%)',
                    background: 'linear-gradient(180deg, #fef08a 0%, #dc2626 60%, #7f1d1d 100%)',
                  }}
                />
              </div>

              <div
                className="w-full h-full rounded-full p-[6px] shadow-[0_-6px_28px_rgba(250,204,21,0.5)]"
                style={{
                  background: 'linear-gradient(180deg, #fef08a 0%, #d97706 50%, #78350f 100%)',
                }}
              >
                <motion.div
                  className="w-full h-full rounded-full overflow-hidden bg-amber-950 will-change-transform"
                  animate={{ rotate: fg2WheelAngle }}
                  transition={{
                    duration: isWheelSpinning ? 3.3 : 0.45,
                    ease: isWheelSpinning ? [0.07, 0.88, 0.14, 1] : [0.22, 1, 0.36, 1],
                  }}
                >
                  <svg viewBox="0 0 320 320" className="w-full h-full">
                    {fg2Wedges.map((w) => (
                      <g key={w.idx}>
                        <path d={w.d} fill={w.color} stroke="#fde047" strokeWidth="3" />
                        <g transform={`rotate(${w.midDeg} 160 160)`}>
                          <text
                            x="160"
                            y="58"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#ffffff"
                            stroke="#1c1917"
                            strokeWidth="1.2"
                            paintOrder="stroke"
                            fontSize="18"
                            fontWeight="900"
                          >
                            {w.label}
                          </text>
                        </g>
                      </g>
                    ))}
                    <circle
                      cx="160"
                      cy="160"
                      r="34"
                      fill="#b45309"
                      stroke="#fef08a"
                      strokeWidth="4"
                    />
                  </svg>
                </motion.div>
              </div>
            </div>
          )}

          {/* Authentic Bottom-Left EX↑? Extra Bet Toggle Badge */}
          <button
            type="button"
            disabled={isSpinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setExtraBet((e) => !e);
            }}
            className={`absolute bottom-2 left-2 z-20 flex items-center gap-1 px-2 py-1 rounded-full border-2 shadow-lg transition active:scale-95 disabled:opacity-60 ${
              extraBet
                ? 'bg-gradient-to-b from-yellow-300 via-amber-500 to-orange-600 border-yellow-100 text-red-950 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                : 'bg-gradient-to-b from-amber-500/95 via-orange-600/95 to-red-800/95 border-yellow-300 text-yellow-100'
            }`}
          >
            <span className="text-xs font-black tracking-tight flex items-center">
              EX
              <ArrowUp className="w-3.5 h-3.5 stroke-[3]" />
            </span>
            <span className="px-1.5 py-0.5 rounded-full bg-red-950/85 text-[9px] font-black text-amber-200 border border-amber-300/60">
              {extraBet ? 'ON 1.5×' : 'OFF'}
            </span>
          </button>

          {variant === 'fg3' && (
            <div className="absolute bottom-2 right-2 z-20 px-2.5 py-1 rounded-xl bg-black/65 border border-emerald-400/70">
              <span className="text-[10px] font-black text-emerald-300">2× / 3× SPLIT</span>
            </div>
          )}
        </div>

        {/* ============================================================
            2. CARVED SANDSTONE & GOLD 3×3 + 4TH MULTIPLIER / EX-NUDGE CABINET
           ============================================================ */}
        <div className="shrink-0 w-full bg-gradient-to-b from-[#6e4624] via-[#4a2b13] to-[#2e1809] border-b-2 border-amber-500/40 px-1.5 py-1.5">
          <div className="mx-auto w-full max-w-[420px] rounded-lg border-2 border-amber-400/80 bg-[#2a1509] shadow-[0_10px_25px_rgba(0,0,0,0.85)] overflow-hidden">
            {/* Carved Temple Header Strip */}
            <div className="flex items-center justify-between px-2 py-1 bg-gradient-to-r from-[#5a3518] via-[#7c4920] to-[#4a2910] border-b-2 border-amber-400/75">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setShowInfoModal(true);
                  }}
                  aria-label="Paytable"
                  className="w-6 h-6 shrink-0 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border border-yellow-100 text-amber-950 flex items-center justify-center shadow active:scale-95"
                >
                  <Info className="w-3.5 h-3.5 stroke-[2.8]" />
                </button>
                <span
                  className="text-xs sm:text-sm font-black tracking-wide truncate drop-shadow"
                  style={{
                    fontFamily: 'Georgia, Cambria, serif',
                    background: 'linear-gradient(180deg, #fffbeb 0%, #fde047 50%, #f59e0b 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {headerTitle}
                </span>
              </div>
              <div className="shrink-0 px-2.5 py-0.5 rounded bg-gradient-to-b from-[#6e4624] to-[#3b200c] border border-amber-300/75 shadow-inner">
                <span className="text-[9px] sm:text-[10px] font-black tracking-wider text-amber-200 uppercase">
                  {rightHeaderLabel}
                </span>
              </div>
            </div>

            {/* Reels Body */}
            <div className="flex bg-[#241208] relative">
              {/* Left Carved Stone Payline Markers */}
              <div className="w-5 shrink-0 bg-gradient-to-b from-[#5c3a1e] via-[#3e2410] to-[#5c3a1e] border-r border-amber-400/50 flex flex-col items-center justify-around py-1.5">
                {[4, 2, 1, 3, 5].map((lineId) => {
                  const isHit = winningLines.includes(lineId);
                  return (
                    <span
                      key={lineId}
                      className={`w-3.5 h-3.5 rounded-sm text-[8.5px] font-black flex items-center justify-center border transition ${
                        isHit
                          ? 'bg-amber-400 text-red-950 border-white scale-110 shadow-[0_0_8px_rgba(250,204,21,0.9)]'
                          : 'bg-[#2a160a] text-amber-200/80 border-amber-500/40'
                      }`}
                    >
                      {lineId}
                    </span>
                  );
                })}
              </div>

              {/* 3×3 Main Gemstone Reels — Continuous 60fps Vertical Strip Columns */}
              <div className="flex-1 grid grid-cols-3 gap-[2px] bg-[#8a5520] p-[2px]">
                {[0, 1, 2].map((colIdx) => {
                  const colSpinning = spinningCols[colIdx];
                  const colItems: GridCell[] = [
                    grid[0][colIdx],
                    grid[1][colIdx],
                    grid[2][colIdx],
                  ];
                  return (
                    <div
                      key={colIdx}
                      className="relative h-[208px] sm:h-[226px] overflow-hidden"
                      style={{
                        background:
                          'linear-gradient(180deg, #3a2413 0%, #63442a 50%, #331e0f 100%)',
                      }}
                    >
                      <SmoothSlotReel
                        items={colItems}
                        pool={gemStripPool}
                        spinning={colSpinning}
                        spinId={spinId}
                        visibleRows={3}
                        cellsPerSecond={turbo ? 27 : 19 + colIdx * 1.4}
                        className="w-full h-full"
                        renderCell={(cell, { rowIndex, isSpinning: cellMoving }) => {
                          const isWinCell =
                            !cellMoving &&
                            rowIndex >= 0 &&
                            winningCells.has(`${rowIndex}-${colIdx}`);
                          return (
                            <div
                              className={`relative w-full h-full flex items-center justify-center border-b border-[#8a5520]/65 transition-shadow duration-200 ${
                                isWinCell
                                  ? 'ring-2 ring-inset ring-yellow-300 shadow-[inset_0_0_20px_rgba(250,204,21,0.75)]'
                                  : ''
                              }`}
                              style={{
                                background:
                                  'radial-gradient(circle at 50% 45%, #735133 0%, #4d321c 70%, #2c1a0d 100%)',
                              }}
                            >
                              <div className="pointer-events-none absolute inset-[2px] border border-amber-200/15 rounded-xs" />
                              <div
                                className={`w-full h-full flex flex-col items-center justify-center transition-transform duration-200 ${
                                  isWinCell ? 'animate-symbol-win' : ''
                                }`}
                              >
                                {cell.split === 1 ? (
                                  <GemArtwork
                                    sym={cell.sym}
                                    variant={variant}
                                    nudgeTag={cell.nudgeTag}
                                  />
                                ) : (
                                  <div className="relative w-full h-full flex flex-col items-center justify-center gap-0.5 px-1">
                                    <div className="flex items-center justify-center gap-0.5">
                                      {Array.from({ length: cell.split }).map((_, sIdx) => (
                                        <div
                                          key={sIdx}
                                          className="rounded bg-black/35 border border-amber-300/65 p-0.5 flex items-center justify-center"
                                        >
                                          <GemArtwork sym={cell.sym} variant={variant} compact />
                                        </div>
                                      ))}
                                    </div>
                                    <span className="px-1.5 py-[0.5px] rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 text-[9px] font-black text-red-950 leading-none shadow">
                                      SPLIT {cell.split}×
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        }}
                      />
                      {/* Subtle Top & Bottom Cylindrical Drum Vignette */}
                      <div className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_12px_14px_rgba(0,0,0,0.48),inset_0_-12px_14px_rgba(0,0,0,0.52)]" />
                    </div>
                  );
                })}
              </div>

              {/* 4th Special Multiplier / Wheel / Ex Nudge Column — 60fps Continuous + Physical Ex-Nudge Slide */}
              <div
                className="w-[80px] sm:w-[88px] h-[212px] sm:h-[230px] shrink-0 border-l-[3px] border-amber-400 relative overflow-hidden"
                style={{
                  background: hasNudge
                    ? 'linear-gradient(180deg, #3c0c24 0%, #6e1640 50%, #3c0c24 100%)'
                    : 'linear-gradient(180deg, #3b1708 0%, #6e2d0e 50%, #3b1708 100%)',
                }}
              >
                {/* Highlighted Gold Center Frame */}
                <div
                  className={`pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 ${
                    isFiveRowMult ? 'h-[46px]' : 'h-[70px]'
                  } rounded-lg border-[2.5px] z-20 transition-all duration-300 ${
                    nudgeFlash
                      ? 'border-fuchsia-300 shadow-[0_0_24px_rgba(232,121,249,0.95)] scale-[1.03]'
                      : 'border-yellow-300 shadow-[0_0_16px_rgba(250,204,21,0.7)]'
                  }`}
                />

                <SmoothSlotReel
                  items={multCol}
                  pool={multStripPool}
                  spinning={spinningCols[3]}
                  spinId={spinId}
                  nudgeKey={nudgeKey}
                  visibleRows={isFiveRowMult ? 5 : 3}
                  cellsPerSecond={turbo ? 28 : 20.5}
                  className="w-full h-full px-1"
                  renderCell={(tok, { rowIndex, isSpinning: tokMoving }) => (
                    <MultMedallion
                      token={tok}
                      active={!tokMoving && rowIndex === centerMultIdx}
                      dense={isFiveRowMult}
                    />
                  )}
                />
                <div className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_14px_14px_rgba(0,0,0,0.5),inset_0_-14px_14px_rgba(0,0,0,0.55)]" />
              </div>
            </div>
          </div>

          {/* Floating Win / Error Pill */}
          {(bannerText || errorMsg) && (
            <div className="mt-1 flex items-center justify-center">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-black tracking-wide shadow ${
                  errorMsg
                    ? 'bg-red-950/95 border border-red-400/60 text-red-200'
                    : 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-red-950 border border-yellow-100'
                }`}
              >
                {!errorMsg && <Sparkles className="w-3.5 h-3.5" />}
                {errorMsg || bannerText}
              </span>
            </div>
          )}
        </div>

        {/* ============================================================
            3. CARVED TEMPLE-STEPS JILI BOTTOM CONTROL BAR
           ============================================================ */}
        <div
          className="shrink-0 px-3 pt-1 pb-2.5"
          style={{
            background:
              'repeating-linear-gradient(180deg, #4b2a14 0px, #4b2a14 8px, #2b1609 8px, #2b1609 10px)',
          }}
        >
          <div className="mx-auto w-full max-w-[396px]">
            {/* WIN Display */}
            <div className="flex items-center justify-center gap-3 mb-1.5">
              <span className="text-sm font-black tracking-wider text-amber-400 drop-shadow">
                WIN
              </span>
              <SmoothWinNumber
                value={lastWin}
                formatter={formatINR}
                className="text-lg font-black font-mono-num text-white drop-shadow"
              />
            </div>

            {/* 5 Carved Stone/Gold Controls */}
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setShowInfoModal(true);
                }}
                aria-label="Paytable & Info"
                className="w-11 h-11 rounded-full bg-gradient-to-b from-[#9c6b3b] via-[#6b4622] to-[#3d250f] border-2 border-amber-300/75 shadow-lg flex items-center justify-center text-amber-100 active:scale-95 transition"
              >
                <Settings className="w-5 h-5" />
              </button>

              <button
                type="button"
                disabled={isSpinning}
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setShowBetModal(true);
                }}
                className="flex flex-col items-center active:scale-95 transition disabled:opacity-55"
              >
                <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#9c6b3b] via-[#6b4622] to-[#3d250f] border-2 border-amber-300/80 shadow-lg flex items-center justify-center text-amber-200">
                  <Coins className="w-5 h-5" />
                </div>
                <span className="mt-0.5 text-[11px] font-black font-mono-num text-amber-100">
                  Bet ₹{effectiveStake}
                </span>
              </button>

              {/* Carved Stone & Gold JILI Spin Button */}
              <button
                type="button"
                disabled={isSpinning || isWheelSpinning}
                onClick={() => void runSpin()}
                aria-label="Spin"
                className="relative w-[78px] h-[78px] rounded-full p-[5px] shadow-[0_8px_22px_rgba(0,0,0,0.85)] active:scale-95 transition disabled:opacity-75"
                style={{
                  background:
                    'radial-gradient(circle at 35% 30%, #d4a772 0%, #8b5a2b 60%, #4a2a0f 100%)',
                }}
              >
                <div
                  className="w-full h-full rounded-full flex flex-col items-center justify-center relative overflow-hidden border-2 border-amber-300"
                  style={{
                    background:
                      'radial-gradient(circle at 35% 25%, #b5834d 0%, #7d4f22 65%, #4a2b0d 100%)',
                  }}
                >
                  <RotateCw
                    className={`w-12 h-12 text-yellow-300/90 absolute ${
                      isSpinning ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="relative z-10 text-sm font-black tracking-wide text-yellow-200 drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] leading-none">
                    JILI
                  </span>
                  {variant === 'mr360' && (
                    <span className="relative z-10 text-[9px] font-black text-yellow-100 bg-amber-950/90 px-1.5 py-[0.5px] rounded mt-0.5">
                      × ABD
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={toggleAutoSpin}
                aria-label="Auto Spin"
                className={`w-11 h-11 rounded-full border-2 shadow-lg flex items-center justify-center active:scale-95 transition ${
                  autoSpin
                    ? 'bg-gradient-to-b from-emerald-400 to-emerald-700 border-yellow-200 text-white shadow-[0_0_14px_rgba(52,211,153,0.75)]'
                    : 'bg-gradient-to-b from-[#9c6b3b] via-[#6b4622] to-[#3d250f] border-amber-300/75 text-amber-100'
                }`}
              >
                {autoSpin ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setTurbo((t) => !t);
                }}
                aria-label="Turbo Spin"
                className={`w-11 h-11 rounded-full border-2 shadow-lg flex items-center justify-center active:scale-95 transition ${
                  turbo
                    ? 'bg-gradient-to-b from-yellow-300 to-amber-600 border-white text-red-950 shadow-[0_0_14px_rgba(250,204,21,0.85)]'
                    : 'bg-gradient-to-b from-[#9c6b3b] via-[#6b4622] to-[#3d250f] border-amber-300/75 text-amber-200'
                }`}
              >
                <Zap className="w-5 h-5 fill-current" />
              </button>
            </div>

            <div className="mt-1.5 flex items-center justify-center gap-2 text-xs font-black font-mono-num">
              <span className="text-amber-300">Balance</span>
              <span className="text-white">{formatINR(playableBalance)}</span>
            </div>
          </div>
        </div>

        {/* BET SELECTOR MODAL */}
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
                className="w-full max-w-[420px] rounded-2xl bg-gradient-to-b from-[#3d1f0d] to-[#1a0d05] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-amber-300">Select Base Bet</h3>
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
                  label="Base Stake"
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

                <div className="flex items-center justify-between rounded-xl bg-black/35 border border-amber-400/30 p-2.5 text-xs">
                  <div>
                    <div className="font-black text-amber-200">
                      {hasNudge ? 'Ex Nudge Boost (1.5× Bet)' : 'Extra Bets EX↑ (1.5× Bet)'}
                    </div>
                    <div className="text-[11px] text-amber-100/75">
                      Removes 1× multiplier & boosts high hits
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      casinoAudio.playButtonClick();
                      setExtraBet((e) => !e);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-black text-xs border ${
                      extraBet
                        ? 'bg-amber-400 text-red-950 border-yellow-100'
                        : 'bg-white/10 text-amber-100 border-white/20'
                    }`}
                  >
                    {extraBet ? 'ON' : 'OFF'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowBetModal(false)}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-red-950 font-black text-sm shadow-lg"
                >
                  Confirm Stake ₹{effectiveStake}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* INFO / PAYTABLE MODAL */}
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
                className="w-full max-w-[400px] rounded-2xl bg-gradient-to-b from-[#3d1f0d] to-[#1a0d05] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-amber-400/25 pb-2">
                  <h3 className="text-base font-black text-amber-300">{headerTitle} Paytable</h3>
                  <button
                    type="button"
                    onClick={() => setShowInfoModal(false)}
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {(['WILD', 'RUBY', 'SAPPHIRE', 'EMERALD'] as GemSymbolId[]).map((sym) => (
                    <div
                      key={sym}
                      className="rounded-xl bg-black/35 border border-amber-400/25 p-2 flex flex-col items-center gap-1"
                    >
                      <div className="w-11 h-11 flex items-center justify-center">
                        <GemArtwork sym={sym} variant={variant} />
                      </div>
                      <span className="text-[10px] font-black text-amber-300 font-mono-num">
                        {SYMBOL_PAYOUT[sym]}×
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 text-xs text-amber-100/90 leading-relaxed">
                  <p>
                    <strong className="text-amber-300">5 Paylines + 4th Multiplier Reel:</strong>{' '}
                    Every 3-of-a-kind payline win is multiplied by the center highlighted medallion.
                  </p>
                  {variant === 'garuda1000' && (
                    <p>
                      <strong className="text-amber-300">Super Wild & 1000× Ex Nudge:</strong>{' '}
                      Stacked Golden Garuda SUPER WILD + 5-row Ex Nudge drum up to{' '}
                      <strong>1000×</strong>!
                    </p>
                  )}
                  {variant === 'garuda500' && (
                    <p>
                      <strong className="text-amber-300">Garuda Wild & 500× Ex Nudge:</strong>{' '}
                      Stacked Golden Garuda WILD + 5-row Ex Nudge drum up to <strong>500×</strong>!
                    </p>
                  )}
                  {variant === 'fg500' && (
                    <p>
                      <strong className="text-amber-300">Ex Nudge 500×:</strong> Landing Ex Nudge 10
                      boosts your center multiplier up to <strong>500×</strong>!
                    </p>
                  )}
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
