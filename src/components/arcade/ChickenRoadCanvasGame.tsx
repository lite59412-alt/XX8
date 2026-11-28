import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, Play, Sparkles, X } from 'lucide-react';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl, MAX_BET, MIN_BET, clampBet } from './BetAmountControl';
import { SmoothWinNumber } from './SmoothSlotReel';
import {
  drawAccidentBurstAndStars,
  getVehicleHalfLen,
  renderSpecialRoadVariant,
  type LaneHazardPhase,
  type RoadTrafficEntity,
  type RoadVariant,
} from './roadThemeDrawers';

export type ChickenRoadVariant = RoadVariant;

interface ChickenRoadCanvasGameProps {
  gameId: string;
  gameName: string;
  variant: ChickenRoadVariant;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

type DifficultyKey = 'easy' | 'medium' | 'hard' | 'hardcore';
type GamePhase = 'idle' | 'playing' | 'crashed' | 'cashed';

interface DifficultyConfig {
  label: string;
  baseCrashChance: number;
  multipliers: number[];
}

const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  easy: {
    label: 'Easy',
    baseCrashChance: 0.11,
    multipliers: [
      1.01, 1.03, 1.06, 1.1, 1.15, 1.22, 1.3, 1.4, 1.52, 1.68, 1.88, 2.15, 2.5, 3.0, 3.8, 5.0,
      7.2, 11.5, 20.0,
    ],
  },
  medium: {
    label: 'Medium',
    baseCrashChance: 0.19,
    multipliers: [
      1.09, 1.24, 1.43, 1.68, 2.02, 2.48, 3.12, 4.02, 5.35, 7.4, 10.6, 16.0, 26.0, 46.0, 90.0,
    ],
  },
  hard: {
    label: 'Hard',
    baseCrashChance: 0.31,
    multipliers: [1.32, 1.86, 2.75, 4.25, 6.8, 11.4, 20.5, 39.0, 82.0, 185.0, 450.0],
  },
  hardcore: {
    label: 'Hardcore',
    baseCrashChance: 0.45,
    multipliers: [1.75, 3.4, 7.1, 16.0, 39.0, 105.0, 310.0, 1000.0],
  },
};

const QUICK_CHIPS = [1, 10, 50, 100];

const LIVE_TICKER_NAMES = [
  'yono777atm10...',
  'yygames12372...',
  '777mp333973...',
  'rajesh_win88...',
  'priya_lucky9...',
  'vikram_pro77...',
  'arjun_king24...',
  'neha_star91...',
];

type TrafficCar = RoadTrafficEntity;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vrot: number;
  shape: 'feather' | 'snow' | 'spark' | 'droplet';
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
}

const LANE_WIDTH = 136;
const START_WIDTH = 152;

function laneCenterX(laneIdx: number): number {
  if (laneIdx < 0) return START_WIDTH * 0.56;
  return START_WIDTH + laneIdx * LANE_WIDTH + LANE_WIDTH * 0.5;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCartoonChicken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isIce: boolean,
  bob: number,
  hopArc: number,
  crashed: boolean,
  scaleX = 1,
  scaleY = 1
) {
  ctx.save();
  // Ground shadow shrinks as chicken hops higher
  const shadowScale = Math.max(0.45, 1 - hopArc / 95);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 32, 30 * shadowScale, 8.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - hopArc + bob);
  ctx.scale(scaleX, scaleY);
  if (crashed) {
    ctx.rotate(0.42);
    ctx.scale(1.12, 0.72);
  }

  // Orange webbed feet
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 24);
  ctx.lineTo(-20, 34);
  ctx.lineTo(-6, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(14, 24);
  ctx.lineTo(20, 34);
  ctx.lineTo(6, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fluffy white chicken body
  const bodyGrad = ctx.createRadialGradient(-8, -10, 6, 0, 2, 38);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.75, '#f8fafc');
  bodyGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-31, 4);
  ctx.bezierCurveTo(-36, -16, -20, -34, 0, -34);
  ctx.bezierCurveTo(22, -34, 34, -18, 32, 4);
  ctx.bezierCurveTo(30, 22, 18, 29, 0, 29);
  ctx.bezierCurveTo(-18, 29, -28, 22, -31, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left wing (flaps during jump!)
  ctx.save();
  ctx.translate(-26, 2);
  ctx.rotate(hopArc > 4 ? -0.55 : Math.sin(bob * 2.5) * 0.08);
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 4, 11, 15, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (isIce) {
    // Cozy red Santa hat with white trim & fluffy pom-pom (exact Screenshot 2 & 5!)
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-24, -22);
    ctx.quadraticCurveTo(-8, -56, 22, -32);
    ctx.lineTo(24, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hanging tail + white pom-pom
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-28, -16, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White hat fur cuff
    drawRoundedRect(ctx, -26, -28, 52, 10, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic bright red chicken comb (exact Screenshot 1 & 3!)
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -30);
    ctx.bezierCurveTo(-22, -45, -8, -46, -4, -36);
    ctx.bezierCurveTo(2, -48, 16, -45, 14, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Huge expressive googly yellow eyes
  const drawEye = (ex: number, ey: number, er: number) => {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (crashed) {
      // Dizzy X eyes
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex - 4, ey - 4);
      ctx.lineTo(ex + 4, ey + 4);
      ctx.moveTo(ex + 4, ey - 4);
      ctx.lineTo(ex - 4, ey + 4);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + 2, ey, er * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 0.5, ey - 2.2, er * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawEye(-8, -9, 12.5);
  drawEye(16, -10, 11);

  // Red wattle
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(9, 8, 5, 7.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden beak
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(5, -5);
  ctx.lineTo(25, 2);
  ctx.lineTo(6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Winter red scarf with snowflake badge for Chicken Road Ice
  if (isIce) {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.quadraticCurveTo(0, 23, 26, 12);
    ctx.lineTo(24, 22);
    ctx.quadraticCurveTo(0, 32, -24, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Scarf hanging tail
    drawRoundedRect(ctx, 2, 18, 16, 20, 4);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.stroke();

    // Crisp snowflake emblem on scarf
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10, 23);
    ctx.lineTo(10, 33);
    ctx.moveTo(5, 28);
    ctx.lineTo(15, 28);
    ctx.moveTo(6.5, 24.5);
    ctx.lineTo(13.5, 31.5);
    ctx.moveTo(13.5, 24.5);
    ctx.lineTo(6.5, 31.5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTrafficBarrier(ctx: CanvasRenderingContext2D, x: number, y: number, dropProgress: number) {
  ctx.save();
  // Springy bounce drop from above
  const ease = Math.min(1, dropProgress);
  const yOffset = (1 - ease) * -65;
  const bounce = ease >= 0.85 ? Math.sin(((ease - 0.85) / 0.15) * Math.PI) * -5 : 0;
  ctx.translate(x, y + yOffset + bounce);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  drawRoundedRect(ctx, -46, -10, 92, 34, 6);
  ctx.fill();

  // Steel barrier posts
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.4;
  drawRoundedRect(ctx, -38, -20, 12, 42, 3);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 26, -20, 12, 42, 3);
  ctx.fill();
  ctx.stroke();

  // Yellow striped board
  drawRoundedRect(ctx, -48, -15, 96, 28, 5);
  ctx.save();
  ctx.clip();
  const barGrad = ctx.createLinearGradient(0, -15, 0, 13);
  barGrad.addColorStop(0, '#fde047');
  barGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = barGrad;
  ctx.fillRect(-48, -15, 96, 28);

  // Diagonal dark slate warning stripes
  ctx.fillStyle = '#334155';
  for (let sx = -60; sx < 65; sx += 24) {
    ctx.beginPath();
    ctx.moveTo(sx, -16);
    ctx.lineTo(sx + 11, -16);
    ctx.lineTo(sx - 1, 16);
    ctx.lineTo(sx - 12, 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawRoundedRect(ctx, -48, -15, 96, 28, 5);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

function drawManholeCover(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mult: number,
  highlighted: boolean,
  inDanger = false
) {
  ctx.save();
  ctx.translate(x, y);

  // Outer cast-iron ring
  ctx.fillStyle = highlighted ? (inDanger ? '#7f1d1d' : '#1e3a5f') : '#3d4147';
  ctx.strokeStyle = highlighted ? (inDanger ? '#f87171' : '#4ade80') : '#26292e';
  ctx.lineWidth = highlighted ? 4.2 : 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner metallic ring
  ctx.fillStyle = highlighted && inDanger ? '#991b1b' : '#525760';
  ctx.strokeStyle = '#26292e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Drain grate vertical slots
  ctx.strokeStyle = '#26292e';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let gx = -20; gx <= 20; gx += 10) {
    const h = Math.sqrt(Math.max(100, 32 * 32 - gx * gx)) * 0.85;
    ctx.beginPath();
    ctx.moveTo(gx, -h);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }

  // Center multiplier badge band
  drawRoundedRect(ctx, -35, -14, 70, 28, 8);
  ctx.fillStyle = highlighted ? (inDanger ? '#b91c1c' : '#1d4ed8') : '#3a3e44';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = mult >= 100 ? `${Math.round(mult)}x` : `${mult.toFixed(2)}x`;
  ctx.fillText(label, 0, 1);

  ctx.restore();
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: TrafficCar['kind'],
  elapsed: number,
  stoppedAtBarrier = false,
  crashed = false,
  skidStartY?: number
) {
  const halfLen = getVehicleHalfLen(kind);

  // Dark tire skid marks behind crashed car
  if (crashed && skidStartY !== undefined) {
    const skidLen = Math.max(46, Math.min(140, y - skidStartY + 50));
    ctx.save();
    ctx.fillStyle = 'rgba(15,23,42,0.42)';
    ctx.fillRect(x - 24, y - halfLen - skidLen, 9, skidLen);
    ctx.fillRect(x + 15, y - halfLen - skidLen, 9, skidLen);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);

  // Forward glowing headlight beams for approaching vehicles
  if (!stoppedAtBarrier) {
    const beamGrad = ctx.createLinearGradient(0, halfLen - 6, 0, halfLen + 62);
    beamGrad.addColorStop(0, crashed ? 'rgba(248,113,113,0.42)' : 'rgba(254,240,138,0.34)');
    beamGrad.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-25, halfLen - 6);
    ctx.lineTo(25, halfLen - 6);
    ctx.lineTo(44, halfLen + 62);
    ctx.lineTo(-44, halfLen + 62);
    ctx.closePath();
    ctx.fill();
  }

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  drawRoundedRect(ctx, -36, -halfLen, 72, halfLen * 2 + 8, 14);
  ctx.fill();

  if (kind === 'icecream') {
    // Iconic Pink Ice-Cream Truck
    drawRoundedRect(ctx, -34, -56, 68, 108, 11);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Striped pink side awning
    drawRoundedRect(ctx, -40, -34, 8, 52, 3);
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.fill();
    ctx.stroke();

    // Blue truck cab front (facing downward)
    drawRoundedRect(ctx, -30, 16, 60, 40, 9);
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.6;
    ctx.fill();
    ctx.stroke();

    // Windshield
    drawRoundedRect(ctx, -24, 22, 48, 17, 4);
    ctx.fillStyle = '#7dd3fc';
    ctx.fill();
    ctx.stroke();

    // Headlights
    ctx.fillStyle = '#fef08a';
    drawRoundedRect(ctx, -26, 46, 12, 7, 2);
    ctx.fill();
    drawRoundedRect(ctx, 14, 46, 12, 7, 2);
    ctx.fill();

    // Giant Pink Ice-Cream Cone on Roof
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(-18, -16);
    ctx.lineTo(18, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -10, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(-4, -14, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const bodyColor =
      kind === 'taxi' ? '#facc15' : kind === 'van' ? '#ef4444' : '#38bdf8';
    const roofColor =
      kind === 'taxi' ? '#fde047' : kind === 'van' ? '#f87171' : '#7dd3fc';
    const strokeColor =
      kind === 'taxi' ? '#854d0e' : kind === 'van' ? '#7f1d1d' : '#0369a1';

    drawRoundedRect(ctx, -31, -48, 62, 98, 15);
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Rear & front windshields
    drawRoundedRect(ctx, -23, -30, 46, 14, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    drawRoundedRect(ctx, -23, 12, 46, 18, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    // Roof
    drawRoundedRect(ctx, -21, -14, 42, 24, 6);
    ctx.fillStyle = roofColor;
    ctx.fill();

    // Headlight lenses
    ctx.fillStyle = '#fef08a';
    drawRoundedRect(ctx, -24, 41, 11, 6, 2);
    ctx.fill();
    drawRoundedRect(ctx, 13, 41, 11, 6, 2);
    ctx.fill();

    if (kind === 'taxi') {
      drawRoundedRect(ctx, -12, -6, 24, 10, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
    }
  }

  // Red brake lights when stopped cleanly behind a barrier
  if (stoppedAtBarrier) {
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10;
    drawRoundedRect(ctx, -25, -halfLen - 2, 12, 6, 2);
    ctx.fill();
    drawRoundedRect(ctx, 13, -halfLen - 2, 12, 6, 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Flashing orange hazard lights on crashed vehicle
  if (crashed && Math.floor(elapsed * 8) % 2 === 0) {
    ctx.fillStyle = '#fb923c';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(-25, halfLen - 6, 6, 0, Math.PI * 2);
    ctx.arc(25, halfLen - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

function drawIceBauble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mult: number,
  isGolden: boolean,
  highlighted: boolean,
  bob: number
) {
  ctx.save();
  ctx.translate(x, y + bob);

  // Metal ornament cap + ring
  ctx.strokeStyle = isGolden ? '#b45309' : '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -50, 6.5, 0, Math.PI * 2);
  ctx.stroke();

  drawRoundedRect(ctx, -11, -46, 22, 11, 3);
  ctx.fillStyle = isGolden ? '#f59e0b' : '#64748b';
  ctx.strokeStyle = isGolden ? '#78350f' : '#1e293b';
  ctx.lineWidth = 2.2;
  ctx.fill();
  ctx.stroke();

  // Main glossy spherical ornament
  const grad = ctx.createRadialGradient(-13, -15, 5, 0, 0, 42);
  if (isGolden) {
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#b45309');
  } else if (highlighted) {
    grad.addColorStop(0, '#bae6fd');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(1, '#0369a1');
  } else {
    grad.addColorStop(0, '#93c5fd');
    grad.addColorStop(0.55, '#3b82f6');
    grad.addColorStop(1, '#1d4ed8');
  }

  ctx.fillStyle = grad;
  ctx.strokeStyle = isGolden ? '#92400e' : '#0c4a6e';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 39, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.ellipse(-14, -14, 11, 6, -0.6, 0, Math.PI * 2);
  ctx.fill();

  if (isGolden) {
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('$', 0, 3);
    ctx.fillText('$', 0, 3);
  } else {
    const label = mult >= 100 ? `${Math.round(mult)}x` : `${mult.toFixed(2)}x`;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 3.5;
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(label, 0, 2);
    ctx.fillText(label, 0, 2);
  }

  ctx.restore();
}

function drawIcePad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hazard: LaneHazardPhase,
  active: boolean,
  elapsed: number
) {
  ctx.save();
  const tremorX = hazard === 'warning' ? Math.sin(elapsed * 42) * 2.5 : 0;
  ctx.translate(x + tremorX, y);

  // Water ripple ring
  ctx.strokeStyle =
    hazard === 'danger'
      ? 'rgba(248,113,113,0.65)'
      : hazard === 'warning'
      ? 'rgba(253,224,71,0.7)'
      : 'rgba(186,230,253,0.45)';
  ctx.lineWidth = hazard === 'safe' ? 2 : 3;
  ctx.beginPath();
  ctx.ellipse(0, 12, hazard === 'danger' ? 56 : 52, 14, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (hazard === 'danger') {
    // Cracked open freezing water hole + sunken ice shards
    ctx.fillStyle = '#0f2557';
    ctx.beginPath();
    ctx.ellipse(0, 4, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(125,211,252,0.48)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, 4);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.lineTo(38, 6);
    ctx.lineTo(14, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 3D cylindrical ice floe side wall
  ctx.fillStyle = active ? '#0284c7' : '#0369a1';
  ctx.beginPath();
  ctx.ellipse(0, 9, 44, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-44, 0, 88, 9);

  // Top snowy surface
  ctx.fillStyle = hazard === 'warning' ? '#fef08a' : active ? '#bae6fd' : '#7dd3fc';
  ctx.strokeStyle = hazard === 'warning' ? '#f59e0b' : '#e0f2fe';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Jagged warning cracks right before ice breaks open
  if (hazard === 'warning') {
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-20, -4);
    ctx.lineTo(-4, 2);
    ctx.lineTo(8, -5);
    ctx.lineTo(22, 4);
    ctx.moveTo(-4, 2);
    ctx.lineTo(-10, 9);
    ctx.stroke();
  }

  ctx.restore();
}

function drawIgloo(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);

  // Snowy ground ledge
  ctx.fillStyle = '#e0f2fe';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(14, 54, 108, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blue ice-brick dome
  ctx.fillStyle = '#3b6cb7';
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-8, 48, 84, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ice brick grid lines
  ctx.strokeStyle = 'rgba(147,197,253,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-88, 22);
  ctx.lineTo(72, 22);
  ctx.moveTo(-76, -4);
  ctx.lineTo(60, -4);
  ctx.moveTo(-24, -4);
  ctx.lineTo(-24, 22);
  ctx.moveTo(22, -4);
  ctx.lineTo(22, 22);
  ctx.stroke();

  // Thick snowy cap dripping over dome
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(-8, 48, 86, Math.PI * 1.12, Math.PI * 1.88);
  ctx.quadraticCurveTo(46, 0, 26, -6);
  ctx.quadraticCurveTo(4, 10, -20, -6);
  ctx.quadraticCurveTo(-50, 8, -80, -4);
  ctx.closePath();
  ctx.fill();

  // Arched dark doorway
  ctx.fillStyle = '#0f2557';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-6, 48, 28, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function getHeroBaseY(variant: ChickenRoadVariant, height: number): number {
  switch (variant) {
    case 'ice':
      return height * 0.72;
    case 'classic':
      return height * 0.73;
    case 'bonus':
      return height * 0.74;
    case 'zombies':
      return height * 0.77;
    case 'vegas':
      return height * 0.54;
    case 'gold':
    case 'road2_bonus':
      return height * 0.56;
    case 'race':
      return height * 0.63;
    case 'rabbit':
      return height * 0.59;
    default:
      return height * 0.54;
  }
}

function getBarrierLineY(variant: ChickenRoadVariant, height: number): number {
  switch (variant) {
    case 'vegas':
      return height * 0.54 - 64;
    case 'gold':
      return height * 0.34;
    case 'race':
      return height * 0.45;
    case 'road2_bonus':
    default:
      return height * 0.31;
  }
}

interface LaneTrafficProfile {
  speed: number;
  carCount: number;
  minGap: number;
  respawnJitter: number;
}

// Progressive multiplier difficulty curve:
// <= 2.0x  : gradual smooth ramp (fair, readable timing)
// 2x - 10x : sharp spike to Very Hard (fast dual-vehicle lanes, tight windows)
// >= 10.0x : near-impossible (blistering hyper-speed 3-vehicle convoys, razor-thin gaps)
function getLaneTrafficProfile(
  mult: number,
  difficulty: DifficultyKey,
  variant: ChickenRoadVariant,
  halfLen: number
): LaneTrafficProfile {
  const diffScale =
    difficulty === 'easy'
      ? 1.0
      : difficulty === 'medium'
      ? 1.18
      : difficulty === 'hard'
      ? 1.38
      : 1.56;
  const variantBoost = variant === 'race' ? 1.18 : variant === 'vegas' ? 1.04 : 1.0;

  if (mult <= 2.0) {
    const t = Math.max(0, Math.min(1, (mult - 1.0) / 1.0));
    return {
      speed: Math.round((132 + t * 92) * diffScale * variantBoost),
      carCount: 1,
      minGap: Math.max(halfLen * 2 + 195, Math.round(310 - t * 65)),
      respawnJitter: Math.round(165 - t * 55),
    };
  }

  if (mult < 10.0) {
    const t = Math.max(0, Math.min(1, (mult - 2.0) / 8.0));
    return {
      speed: Math.round((295 + t * 185) * diffScale * variantBoost),
      carCount: 2,
      minGap: Math.max(halfLen * 2 + 108, Math.round(230 - t * 48)),
      respawnJitter: Math.round(80 - t * 28),
    };
  }

  // 10x to 20x+: blistering near-impossible convoy
  const t = Math.max(0, Math.min(1, (mult - 10.0) / 10.0));
  return {
    speed: Math.round((560 + t * 260) * diffScale * variantBoost),
    carCount: 3,
    minGap: halfLen * 2 + Math.max(58, Math.round(86 - t * 24)),
    respawnJitter: 24,
  };
}

function buildTrafficForAllLanes(
  variant: ChickenRoadVariant,
  difficulty: DifficultyKey,
  multipliers: number[]
): TrafficCar[] {
  const kinds: TrafficCar['kind'][] =
    variant === 'road2_bonus'
      ? ['green_truck']
      : variant === 'vegas'
      ? ['limo']
      : variant === 'gold'
      ? ['vintage_red']
      : variant === 'race'
      ? ['f1_red', 'f1_blue']
      : ['icecream', 'sedan', 'taxi', 'van'];

  const totalLanes = Math.max(20, multipliers.length);
  const cars: TrafficCar[] = [];

  for (let idx = 0; idx < totalLanes; idx++) {
    const kind = kinds[idx % kinds.length];
    const halfLen = getVehicleHalfLen(kind);
    const mult = multipliers[idx] ?? 20;
    const profile = getLaneTrafficProfile(mult, difficulty, variant, halfLen);
    // Mild per-lane speed variance so adjacent lanes feel alive and un-synced
    const laneSpeed = Math.round(profile.speed * (0.94 + ((idx * 29) % 13) * 0.01));
    // Start lane 0 slightly higher so the player sees oncoming traffic enter smoothly
    const startY = idx === 0 ? -halfLen - 95 : -halfLen - 35 - ((idx * 137) % 340);

    for (let k = 0; k < profile.carCount; k++) {
      const yPos = startY - k * (profile.minGap + (k > 0 ? (idx * 23) % 34 : 0));
      cars.push({
        laneIdx: idx,
        y: yPos,
        prevY: yPos,
        speed: laneSpeed,
        baseSpeed: laneSpeed,
        kind: kinds[(idx + k) % kinds.length],
        crashed: false,
        stoppedAtBarrier: false,
      });
    }
  }

  return cars;
}

interface PendingHop {
  targetStep: number;
  resolved: boolean;
}

export const ChickenRoadCanvasGame: React.FC<ChickenRoadCanvasGameProps> = ({
  gameId,
  gameName,
  variant,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const isIce = variant === 'ice';
  const isVehicleVariant =
    variant === 'road2' ||
    variant === 'road2_bonus' ||
    variant === 'vegas' ||
    variant === 'gold' ||
    variant === 'race';
  const [bet, setBet] = useState<number>(50);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [crashedStep, setCrashedStep] = useState<number | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [isHopping, setIsHopping] = useState<boolean>(false);
  const [lastWin, setLastWin] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [tickerIdx, setTickerIdx] = useState<number>(0);
  const [tickerWin, setTickerWin] = useState<number>(5.4);
  const [bonusEggOn, setBonusEggOn] = useState<boolean>(false);
  const bonusEggRef = useRef<boolean>(false);
  bonusEggRef.current = bonusEggOn;

  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  const diffCfg = DIFFICULTIES[difficulty];

  const currentMultiplier = useMemo(() => {
    if (currentStep < 0) return 1.0;
    return diffCfg.multipliers[Math.min(currentStep, diffCfg.multipliers.length - 1)] || 1.0;
  }, [currentStep, diffCfg.multipliers]);

  const potentialCashout = Math.round(bet * currentMultiplier * 100) / 100;

  // Refs synced into the 60fps HTML5 Canvas loop (zero React re-render lag & zero stale closures)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const phaseRef = useRef<GamePhase>('idle');
  const stepRef = useRef<number>(-1);
  const crashedStepRef = useRef<number | null>(null);
  const difficultyRef = useRef<DifficultyKey>(difficulty);
  const multipliersRef = useRef<number[]>(diffCfg.multipliers);
  const busyRef = useRef<boolean>(false);
  const barrierDropRef = useRef<Map<number, number>>(new Map());

  // Strict hop mutex, smart 1-step input buffer & live collision resolution refs
  const hopLockRef = useRef<boolean>(false);
  const bufferedHopRef = useRef<boolean>(false);
  const lastPointerJumpTsRef = useRef<number>(0);
  const pendingHopRef = useRef<PendingHop | null>(null);
  const accidentTimerRef = useRef<number>(-1);
  const lanePhaseOffsetsRef = useRef<number[]>(
    Array.from({ length: 24 }, (_, idx) => (idx * 0.73 + 0.35) % 3.2)
  );

  // Smooth spring physics state for hero & camera inside canvas loop
  const chickenXRef = useRef<number>(laneCenterX(-1));
  const hopFromXRef = useRef<number>(laneCenterX(-1));
  const hopToXRef = useRef<number>(laneCenterX(-1));
  const hopProgressRef = useRef<number>(1);
  const cameraXRef = useRef<number>(0);
  const shakeAmpRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);
  const carsRef = useRef<TrafficCar[]>([]);
  const snowflakesRef = useRef<SnowFlake[]>([]);

  // Latest settlement callbacks stored in refs for zero-latency 60fps loop calls
  const onHopSafeRef = useRef<(stepIdx: number) => void>(() => {});
  const onHopCrashRef = useRef<(stepIdx: number) => void>(() => {});

  phaseRef.current = phase;
  stepRef.current = currentStep;
  crashedStepRef.current = crashedStep;
  difficultyRef.current = difficulty;
  multipliersRef.current = diffCfg.multipliers;
  busyRef.current = busy;

  // Live social wins ticker rotation
  useEffect(() => {
    const id = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % LIVE_TICKER_NAMES.length);
      setTickerWin(Math.round((2.4 + Math.random() * 115) * 100) / 100);
    }, 3400);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Deterministic live hazard phase for non-vehicle variants (classic, bonus, ice, zombies, rabbit)
  // Progressive curve: <= 2.0x gradual ramp -> 2x-10x very hard -> 10x-20x+ near-impossible
  const getLiveLaneHazard = useCallback(
    (laneIdx: number, elapsedSec: number): LaneHazardPhase => {
      if (variant === 'bonus' && bonusEggRef.current && laneIdx < 2) {
        return 'safe';
      }
      const d = difficultyRef.current;
      const laneMult = multipliersRef.current[laneIdx] ?? 20;
      const diffFactor =
        d === 'easy' ? 1.0 : d === 'medium' ? 1.12 : d === 'hard' ? 1.24 : 1.36;
      const ratioBias = Math.max(-0.04, Math.min(0.06, (50 - winRatio) / 600));

      let cycleSec: number;
      let dangerFrac: number;
      let warnFrac: number;

      if (laneMult <= 2.0) {
        const t = Math.max(0, Math.min(1, (laneMult - 1.0) / 1.0));
        cycleSec = (3.6 - t * 1.12) / diffFactor;
        dangerFrac = Math.min(0.46, 0.22 + t * 0.14 + ratioBias);
        warnFrac = 0.16;
      } else if (laneMult < 10.0) {
        const t = Math.max(0, Math.min(1, (laneMult - 2.0) / 8.0));
        cycleSec = Math.max(0.84, (1.84 - t * 0.62) / diffFactor);
        dangerFrac = Math.min(0.74, 0.5 + t * 0.17 + ratioBias);
        warnFrac = 0.13;
      } else {
        // 10x to 20x+: rapid-fire hazards with split-second safe windows
        const t = Math.max(0, Math.min(1, (laneMult - 10.0) / 10.0));
        cycleSec = Math.max(0.56, (0.94 - t * 0.24) / diffFactor);
        dangerFrac = Math.min(0.89, 0.78 + t * 0.09 + Math.max(0, ratioBias));
        warnFrac = 0.08;
      }

      const offset = lanePhaseOffsetsRef.current[laneIdx % lanePhaseOffsetsRef.current.length] ?? 0;
      const laneRate = 1 + ((laneIdx * 17) % 5) * 0.055;
      const norm =
        ((((elapsedSec * laneRate + offset) % cycleSec) + cycleSec) % cycleSec) / cycleSec;

      if (norm >= 1 - dangerFrac) return 'danger';
      if (norm >= 1 - dangerFrac - warnFrac) return 'warning';
      return 'safe';
    },
    [variant, winRatio]
  );

  // Spawn burst particles (feathers on crash, snow/sparkles on safe hop)
  const spawnBurst = useCallback(
    (worldX: number, worldY: number, kind: 'safe' | 'crash') => {
      const list = particlesRef.current;
      const count = kind === 'crash' ? 32 : 14;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (kind === 'crash' ? 95 : 52) + Math.random() * (kind === 'crash' ? 185 : 85);
        list.push({
          x: worldX,
          y: worldY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'crash' ? 85 : 48),
          size: kind === 'crash' ? 5.5 + Math.random() * 6.5 : 3.5 + Math.random() * 4,
          life: 0,
          maxLife: kind === 'crash' ? 0.8 + Math.random() * 0.5 : 0.45 + Math.random() * 0.3,
          color:
            kind === 'crash'
              ? isIce
                ? i % 2 === 0
                  ? '#bae6fd'
                  : '#ffffff'
                : i % 3 === 0
                ? '#f97316'
                : i % 3 === 1
                ? '#fef08a'
                : '#ffffff'
              : isIce
              ? '#7dd3fc'
              : '#fde047',
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          shape: kind === 'crash' ? (isIce ? 'droplet' : 'feather') : isIce ? 'snow' : 'spark',
        });
      }
    },
    [isIce]
  );

  // Rebuild continuous traffic across ALL lanes whenever variant or difficulty changes
  useEffect(() => {
    hopLockRef.current = false;
    bufferedHopRef.current = false;
    pendingHopRef.current = null;
    accidentTimerRef.current = -1;
    setIsHopping(false);

    if (isVehicleVariant) {
      carsRef.current = buildTrafficForAllLanes(variant, difficulty, diffCfg.multipliers);
    } else if (isIce) {
      carsRef.current = [];
      snowflakesRef.current = Array.from({ length: 48 }, () => ({
        x: Math.random() * 600,
        y: Math.random() * 420,
        r: 1.5 + Math.random() * 3.2,
        vy: 18 + Math.random() * 34,
        vx: -10 + Math.random() * 20,
        alpha: 0.35 + Math.random() * 0.55,
      }));
    } else {
      carsRef.current = [];
    }
  }, [difficulty, diffCfg.multipliers, isIce, isVehicleVariant, variant]);

  // Settlement handlers triggered directly when a live hop lands safe or collides
  const handleResolvedSafeHop = useCallback(
    async (targetStep: number) => {
      if (!hopLockRef.current) {
        setIsHopping(false);
      }
      setCurrentStep(targetStep);

      // Auto-cashout if reached the very last multiplier lane
      if (targetStep >= diffCfg.multipliers.length - 1) {
        bufferedHopRef.current = false;
        const topMult = diffCfg.multipliers[targetStep];
        const payout = Math.round(bet * topMult * 100) / 100;
        setBusy(true);
        setLastWin(payout);
        setPhase('cashed');
        casinoAudio.playWinFanfare();
        try {
          const updated = await arcadePayout(
            gameId,
            gameName,
            bet,
            payout,
            `${diffCfg.label} · Cleared all lanes at ${topMult.toFixed(2)}×`
          );
          if (mountedRef.current) onWalletUpdated(updated);
        } catch (err) {
          if (mountedRef.current) {
            setErrorMsg(err instanceof Error ? err.message : 'Payout sync error.');
          }
        } finally {
          if (mountedRef.current) setBusy(false);
        }
      }
    },
    [bet, diffCfg.label, diffCfg.multipliers, gameId, gameName, onWalletUpdated]
  );

  const handleResolvedCrashHop = useCallback(
    async (targetStep: number) => {
      bufferedHopRef.current = false;
      setIsHopping(false);
      setCrashedStep(targetStep);
      setCurrentStep(targetStep);
      setPhase('crashed');

      const crashReason =
        variant === 'classic'
          ? 'Roasted by furnace fire'
          : variant === 'bonus'
          ? 'Roasted by oven flame'
          : variant === 'zombies'
          ? 'Caught by graveyard zombie'
          : variant === 'vegas'
          ? 'Accident with Vegas limo'
          : variant === 'gold'
          ? 'Accident with vintage car'
          : variant === 'race'
          ? 'Accident on F1 track'
          : variant === 'rabbit'
          ? 'Caught by farmer hand'
          : isIce
          ? 'Fell through cracked ice'
          : 'Accident with oncoming car';

      // Non-blocking zero-payout log so PLAY AGAIN responds instantly without lockups
      try {
        const updated = await arcadePayout(
          gameId,
          gameName,
          bet,
          0,
          `${diffCfg.label} · ${crashReason} at lane ${targetStep + 1}`
        );
        if (mountedRef.current) onWalletUpdated(updated);
      } catch {
        // ignore network error on zero payout
      }
    },
    [bet, diffCfg.label, gameId, gameName, isIce, onWalletUpdated, variant]
  );

  onHopSafeRef.current = (stepIdx) => {
    void handleResolvedSafeHop(stepIdx);
  };
  onHopCrashRef.current = (stepIdx) => {
    void handleResolvedCrashHop(stepIdx);
  };

  // 60fps HTML5 Canvas Engine + Unified Real-Time Collision Physics Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = stageWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(300, wrap.clientWidth);
    let height = Math.max(260, wrap.clientHeight);

    const resize = () => {
      if (!wrap || !canvas) return;
      width = Math.max(300, wrap.clientWidth);
      height = Math.max(260, wrap.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      const mults = multipliersRef.current;
      let activeStep = stepRef.current;
      let cStep = crashedStepRef.current;
      let curPhase = phaseRef.current;

      const heroBaseY = getHeroBaseY(variant, height);
      const barrierLineY = getBarrierLineY(variant, height);

      if (accidentTimerRef.current >= 0) {
        accidentTimerRef.current += dt;
      }

      // 1) Advance crisp, snappy parabolic chicken jump (~132ms instant arcade response)
      if (hopProgressRef.current < 1) {
        hopProgressRef.current = Math.min(1, hopProgressRef.current + dt * 7.6);
      }
      const hp = hopProgressRef.current;
      const easeX = 1 - Math.pow(1 - hp, 3);
      chickenXRef.current = hopFromXRef.current + (hopToXRef.current - hopFromXRef.current) * easeX;
      const hopArc = hp < 1 ? Math.sin(hp * Math.PI) * 44 : 0;
      const landSquash = hp > 0.84 && hp < 1 ? Math.sin(((hp - 0.84) / 0.16) * Math.PI) * 0.14 : 0;

      // 2) Unified Real-Time Traffic Movement Physics (runs BEFORE collision check & rendering!)
      if (isVehicleVariant) {
        const cars = carsRef.current;
        for (const car of cars) {
          car.prevY = car.y;
          if (car.crashed) continue;

          const halfLen = getVehicleHalfLen(car.kind);
          const isLaneBlocked = car.laneIdx <= activeStep && cStep !== car.laneIdx;

          if (isLaneBlocked) {
            // Front bumper stops cleanly behind the safety barrier; cars already past hero clear offscreen
            const maxBarrierCarY = barrierLineY - halfLen - 8;
            if (car.y <= maxBarrierCarY + 26) {
              if (car.y < maxBarrierCarY) {
                car.y = Math.min(maxBarrierCarY, car.y + car.speed * 0.55 * dt);
              }
              car.stoppedAtBarrier = car.y >= maxBarrierCarY - 12 && car.y > -halfLen;
            } else {
              car.stoppedAtBarrier = false;
              car.y += car.speed * dt;
              if (car.y - halfLen > height + 90) {
                // Park neatly offscreen above top edge while lane stays blocked
                car.y = -halfLen - 170;
                car.prevY = car.y;
              }
            }
          } else {
            car.stoppedAtBarrier = false;
            car.y += car.speed * dt;
            if (car.y - halfLen > height + 95) {
              // Respawn cleanly above the top edge matching the lane's multiplier difficulty tier
              const laneMult = mults[car.laneIdx] ?? 20;
              const profile = getLaneTrafficProfile(
                laneMult,
                difficultyRef.current,
                variant,
                halfLen
              );
              const baseGap = Math.max(46, profile.minGap - halfLen * 2);
              let newY = -halfLen - baseGap - Math.random() * profile.respawnJitter;
              for (const other of cars) {
                if (other !== car && other.laneIdx === car.laneIdx) {
                  if (Math.abs(newY - other.y) < profile.minGap) {
                    newY = Math.min(newY, other.y - profile.minGap);
                  }
                }
              }
              car.y = newY;
              car.prevY = newY;
            }
          }
        }
      }

      // 3) Frame-Accurate Swept Collision & Accident Check while Jumping! (Zero high-speed tunneling!)
      const pending = pendingHopRef.current;
      if (pending && !pending.resolved && curPhase === 'playing') {
        const target = pending.targetStep;

        if (isVehicleVariant) {
          // Once chicken enters target lane crossing zone (hp >= 0.44), check swept bumper-to-chicken collision
          if (hp >= 0.44) {
            const chickenTop = heroBaseY - 24;
            const chickenBottom = heroBaseY + 24;
            let hitCar: TrafficCar | null = null;

            for (const car of carsRef.current) {
              if (car.laneIdx !== target) continue;
              const halfLen = getVehicleHalfLen(car.kind);
              const sweptRear = Math.min(car.prevY ?? car.y, car.y) - halfLen;
              const sweptFront = Math.max(car.prevY ?? car.y, car.y) + halfLen;
              if (sweptFront >= chickenTop && sweptRear <= chickenBottom) {
                hitCar = car;
                break;
              }
            }

            if (hitCar) {
              // ACCIDENT! Car hit chicken right on jump!
              pending.resolved = true;
              pendingHopRef.current = null;
              hopLockRef.current = false;
              bufferedHopRef.current = false;

              hitCar.crashed = true;
              hitCar.speed = 0;
              hitCar.skidStartY = hitCar.y - 72;
              const halfLen = getVehicleHalfLen(hitCar.kind);
              if (hitCar.y < heroBaseY - halfLen + 14) {
                hitCar.y = heroBaseY - halfLen + 14;
              }

              phaseRef.current = 'crashed';
              stepRef.current = target;
              crashedStepRef.current = target;
              activeStep = target;
              cStep = target;
              curPhase = 'crashed';
              hopProgressRef.current = 1;
              chickenXRef.current = laneCenterX(target);
              accidentTimerRef.current = 0;
              shakeAmpRef.current = 17;

              casinoAudio.playLossThud();
              spawnBurst(laneCenterX(target), heroBaseY, 'crash');
              onHopCrashRef.current(target);
            } else if (hp >= 1) {
              // SAFE LANDING! Slam safety barrier down immediately so lane traffic stops above hero!
              pending.resolved = true;
              pendingHopRef.current = null;
              hopLockRef.current = false;

              stepRef.current = target;
              activeStep = target;
              barrierDropRef.current.set(target, 0);

              // Ensure any approaching car in this newly cleared lane stops cleanly above barrier
              for (const car of carsRef.current) {
                if (car.laneIdx !== target) continue;
                const halfLen = getVehicleHalfLen(car.kind);
                const maxBarrierCarY = barrierLineY - halfLen - 8;
                if (car.y < heroBaseY - 24 && car.y > maxBarrierCarY) {
                  car.y = maxBarrierCarY;
                  car.stoppedAtBarrier = true;
                }
              }

              casinoAudio.playPegTick(1 + target * 0.07);
              spawnBurst(laneCenterX(target), heroBaseY + 8, 'safe');

              // Zero-lag chain jump if player tapped GO right before landing
              if (bufferedHopRef.current && target + 1 < mults.length) {
                bufferedHopRef.current = false;
                const nextStep = target + 1;
                hopLockRef.current = true;
                pendingHopRef.current = { targetStep: nextStep, resolved: false };
                hopFromXRef.current = laneCenterX(target);
                hopToXRef.current = laneCenterX(nextStep);
                hopProgressRef.current = 0;
                casinoAudio.playButtonClick();
              } else {
                bufferedHopRef.current = false;
              }

              onHopSafeRef.current(target);
            }
          }
        } else {
          // Non-vehicle real-time hazard timing (Furnace Fire, Oven Flames, Cracked Ice, Zombies, Farmer Hand)
          if (hp >= 0.65) {
            const hz = getLiveLaneHazard(target, elapsed);
            if (hz === 'danger') {
              pending.resolved = true;
              pendingHopRef.current = null;
              hopLockRef.current = false;
              bufferedHopRef.current = false;

              phaseRef.current = 'crashed';
              stepRef.current = target;
              crashedStepRef.current = target;
              activeStep = target;
              cStep = target;
              curPhase = 'crashed';
              hopProgressRef.current = 1;
              chickenXRef.current = laneCenterX(target);
              accidentTimerRef.current = 0;
              shakeAmpRef.current = 16;

              casinoAudio.playLossThud();
              spawnBurst(laneCenterX(target), heroBaseY, 'crash');
              onHopCrashRef.current(target);
            } else if (hp >= 1) {
              pending.resolved = true;
              pendingHopRef.current = null;
              hopLockRef.current = false;

              stepRef.current = target;
              activeStep = target;
              barrierDropRef.current.set(target, 0);

              casinoAudio.playPegTick(1 + target * 0.07);
              spawnBurst(laneCenterX(target), heroBaseY + 8, 'safe');

              // Zero-lag chain jump if player tapped GO right before landing
              if (bufferedHopRef.current && target + 1 < mults.length) {
                bufferedHopRef.current = false;
                const nextStep = target + 1;
                hopLockRef.current = true;
                pendingHopRef.current = { targetStep: nextStep, resolved: false };
                hopFromXRef.current = laneCenterX(target);
                hopToXRef.current = laneCenterX(nextStep);
                hopProgressRef.current = 0;
                casinoAudio.playButtonClick();
              } else {
                bufferedHopRef.current = false;
              }

              onHopSafeRef.current(target);
            }
          }
        }
      }

      // Compute whether a vehicle is currently in the danger approach zone on the next lane (activeStep + 1)
      let isNextLaneCarDanger = false;
      if (isVehicleVariant && curPhase === 'playing') {
        const nextLane = activeStep + 1;
        for (const car of carsRef.current) {
          if (car.laneIdx !== nextLane) continue;
          const halfLen = getVehicleHalfLen(car.kind);
          const carFront = car.y + halfLen;
          const carRear = car.y - halfLen;
          // Scale warning lead distance slightly with vehicle speed so fast lanes telegraph clearly
          const warnLead = Math.min(185, Math.max(115, car.speed * 0.28));
          if (carFront >= heroBaseY - warnLead && carRear <= heroBaseY + 26) {
            isNextLaneCarDanger = true;
            break;
          }
        }
      }

      // Responsive damped camera tracking so rapid hops stay centered with zero lag
      const targetCamX = Math.max(0, chickenXRef.current - Math.min(width * 0.34, 130));
      cameraXRef.current += (targetCamX - cameraXRef.current) * Math.min(1, dt * 13.0);

      // Decay screen shake
      shakeAmpRef.current = Math.max(0, shakeAmpRef.current - dt * 32);
      const sx = shakeAmpRef.current > 0 ? (Math.random() - 0.5) * shakeAmpRef.current : 0;
      const sy = shakeAmpRef.current > 0 ? (Math.random() - 0.5) * shakeAmpRef.current : 0;

      // Advance barrier drop animations
      barrierDropRef.current.forEach((val, key) => {
        if (val < 1) {
          barrierDropRef.current.set(key, Math.min(1, val + dt * 5.8));
        }
      });

      const camX = cameraXRef.current;

      ctx.save();
      ctx.translate(sx, sy);

      if (variant !== 'road2' && variant !== 'ice') {
        renderSpecialRoadVariant({
          ctx,
          variant,
          width,
          height,
          camX,
          elapsed,
          dt,
          mults,
          activeStep,
          cStep,
          curPhase,
          heroX: chickenXRef.current,
          hopArc,
          landSquash,
          barrierDrops: barrierDropRef.current,
          cars: carsRef.current,
          laneWidth: LANE_WIDTH,
          startWidth: START_WIDTH,
          laneCenterX,
          bonusActive: bonusEggRef.current,
          getLaneHazard: (laneIdx) => getLiveLaneHazard(laneIdx, elapsed),
          isNextLaneCarDanger,
          accidentAge: accidentTimerRef.current,
        });
      } else if (isIce) {
        // =================================================================
        // CHICKEN ROAD ICE — ARCTIC SKY, WATER BAND, IGLOO, BAUBLES & LIVE CRACKING PADS
        // =================================================================
        const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
        skyGrad.addColorStop(0, '#7299cc');
        skyGrad.addColorStop(0.66, '#90b3dc');
        skyGrad.addColorStop(0.68, '#d0ebff');
        skyGrad.addColorStop(0.7, '#3c68b8');
        skyGrad.addColorStop(1, '#294c96');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, height);

        // Subtle shimmering horizontal horizon line
        ctx.fillStyle = 'rgba(224,242,254,0.6)';
        ctx.fillRect(0, height * 0.67, width, 5);

        ctx.save();
        ctx.translate(-camX, 0);

        // Starting Snowy Igloo Zone
        drawIgloo(ctx, START_WIDTH * 0.48, height * 0.66);

        // Lanes: Dashed vertical icy lines + Live Cracking Ice Pads + Glass Ornament Baubles
        for (let i = 0; i < mults.length; i++) {
          const lx = START_WIDTH + i * LANE_WIDTH;
          const cx = lx + LANE_WIDTH * 0.5;
          if (cx < camX - LANE_WIDTH || cx > camX + width + LANE_WIDTH) continue;

          // Vertical dashed ice divider
          ctx.fillStyle = 'rgba(224,242,254,0.72)';
          for (let dy = 12; dy < height - 10; dy += 28) {
            ctx.fillRect(lx - 2.5, dy, 5, 14);
          }

          const isPassed = activeStep > i && cStep !== i;
          const isCurrentSafe = activeStep === i && cStep !== i;
          const isCrackedCrash = cStep === i;
          const isNextTarget = curPhase === 'playing' && i === activeStep + 1;
          const iceHazard: LaneHazardPhase =
            isPassed || isCurrentSafe
              ? 'safe'
              : isCrackedCrash
              ? 'danger'
              : getLiveLaneHazard(i, elapsed);

          // Ice pad platform at water level
          drawIcePad(ctx, cx, height * 0.81, iceHazard, isCurrentSafe || isNextTarget, elapsed);

          // Hanging Bauble Ornament above lane
          const baubleBob = Math.sin(elapsed * 2.4 + i * 0.8) * 3.5;
          drawIceBauble(
            ctx,
            cx,
            height * 0.36,
            mults[i],
            isPassed || isCurrentSafe,
            isNextTarget && iceHazard === 'safe',
            baubleBob
          );
        }

        // Draw Winter Santa Chicken
        drawCartoonChicken(
          ctx,
          chickenXRef.current,
          heroBaseY,
          true,
          Math.sin(elapsed * 3.8) * 2.2,
          hopArc,
          curPhase === 'crashed',
          1 + landSquash,
          1 - landSquash
        );

        if (curPhase === 'crashed') {
          drawAccidentBurstAndStars(ctx, chickenXRef.current, heroBaseY, elapsed, accidentTimerRef.current);
        }

        ctx.restore();

        // Ambient 60fps Drifting Snowflakes across Viewport
        for (const sf of snowflakesRef.current) {
          sf.y += sf.vy * dt;
          sf.x += (sf.vx + Math.sin(elapsed + sf.r) * 8) * dt;
          if (sf.y > height + 10) {
            sf.y = -8;
            sf.x = Math.random() * width;
          }
          if (sf.x < -10) sf.x = width + 8;
          if (sf.x > width + 10) sf.x = -8;
          ctx.fillStyle = `rgba(255,255,255,${sf.alpha})`;
          ctx.beginPath();
          ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // =================================================================
        // CHICKEN ROAD 2.0 — ASPHALT HIGHWAY, MANHOLES, LIVE TRAFFIC & BARRIERS
        // =================================================================
        ctx.fillStyle = '#686866';
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(-camX, 0);

        // Left Concrete Sidewalk Start Zone
        ctx.fillStyle = '#7b7c7a';
        ctx.fillRect(0, 0, START_WIDTH, height);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(START_WIDTH - 10, 0, 10, height);
        // Sidewalk expansion joints
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 2;
        for (let sy2 = 40; sy2 < height; sy2 += 72) {
          ctx.beginPath();
          ctx.moveTo(0, sy2);
          ctx.lineTo(START_WIDTH - 10, sy2);
          ctx.stroke();
        }

        // Road Lanes + Dashed Dividers + Manhole Covers + Barriers
        for (let i = 0; i < mults.length; i++) {
          const lx = START_WIDTH + i * LANE_WIDTH;
          const cx = lx + LANE_WIDTH * 0.5;
          if (cx < camX - LANE_WIDTH || cx > camX + width + LANE_WIDTH) continue;

          // Alternating subtle asphalt shade + subtle heat tint on >2x and >=10x high-risk lanes
          const laneMult = mults[i] ?? 1;
          ctx.fillStyle = i % 2 === 0 ? '#686866' : '#636361';
          ctx.fillRect(lx, 0, LANE_WIDTH, height);
          if (laneMult >= 10) {
            ctx.fillStyle = 'rgba(220,38,38,0.14)';
            ctx.fillRect(lx, 0, LANE_WIDTH, height);
          } else if (laneMult > 2) {
            ctx.fillStyle = 'rgba(245,158,11,0.08)';
            ctx.fillRect(lx, 0, LANE_WIDTH, height);
          }

          // Crisp vertical dashed lane divider on right edge of each lane
          ctx.fillStyle = laneMult >= 10 ? '#fca5a5' : laneMult > 2 ? '#fde68a' : '#e5e7eb';
          for (let dy = 10; dy < height; dy += 38) {
            ctx.fillRect(lx + LANE_WIDTH - 3, dy, 6, 20);
          }

          const isPassed = activeStep > i && cStep !== i;
          const isCurrentSafe = activeStep === i && cStep !== i;
          const isNextTarget = curPhase === 'playing' && i === activeStep + 1;

          // Subtle crimson danger band when oncoming car is in crossing window of next lane
          if (isNextTarget && isNextLaneCarDanger) {
            ctx.fillStyle = 'rgba(239,68,68,0.20)';
            ctx.fillRect(lx + 4, 0, LANE_WIDTH - 8, height);
          }

          // Manhole cover with multiplier in center of lane
          if (!isPassed && !isCurrentSafe) {
            drawManholeCover(
              ctx,
              cx,
              heroBaseY,
              mults[i],
              isNextTarget,
              isNextTarget && isNextLaneCarDanger
            );
          }

          // Traffic Barrier guarding safe crossed lanes
          if (isPassed || isCurrentSafe) {
            const dropP = barrierDropRef.current.get(i) ?? 1;
            drawTrafficBarrier(ctx, cx, barrierLineY, dropP);

            // Blue Speech-Pointer Multiplier Badge under the active/safe lane
            const badgeY = height * 0.78;
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            drawRoundedRect(ctx, cx - 44, badgeY - 12, 88, 34, 8);
            ctx.fill();

            ctx.fillStyle = '#3b5998';
            ctx.beginPath();
            ctx.moveTo(cx, badgeY - 24);
            ctx.lineTo(cx - 10, badgeY - 14);
            ctx.lineTo(cx + 10, badgeY - 14);
            ctx.closePath();
            ctx.fill();

            drawRoundedRect(ctx, cx - 44, badgeY - 15, 88, 34, 8);
            ctx.fillStyle = isCurrentSafe ? '#3b5998' : '#2d4475';
            ctx.fill();
            ctx.strokeStyle = isCurrentSafe ? '#93c5fd' : '#64748b';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 17px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const label =
              mults[i] >= 100 ? `${Math.round(mults[i])}x` : `${mults[i].toFixed(2)}x`;
            ctx.fillText(label, cx, badgeY + 2);
          }
        }

        // Draw Live Top-Down Traffic Vehicles (already physics-updated above)
        for (const car of carsRef.current) {
          const cx = laneCenterX(car.laneIdx);
          if (cx > camX - 120 && cx < camX + width + 120 && car.y > -160 && car.y < height + 160) {
            drawVehicle(
              ctx,
              cx,
              car.y,
              car.kind,
              elapsed,
              car.stoppedAtBarrier,
              car.crashed,
              car.skidStartY
            );
          }
        }

        // Draw Cartoon Hero Chicken
        drawCartoonChicken(
          ctx,
          chickenXRef.current,
          heroBaseY,
          false,
          Math.sin(elapsed * 4.2) * 2.2,
          hopArc,
          curPhase === 'crashed',
          1 + landSquash,
          1 - landSquash
        );

        if (curPhase === 'crashed') {
          drawAccidentBurstAndStars(ctx, chickenXRef.current, heroBaseY, elapsed, accidentTimerRef.current);
        }

        ctx.restore();
      }

      // Draw Burst Particles (World Space)
      ctx.save();
      ctx.translate(-camX, 0);
      const pList = particlesRef.current;
      for (let i = pList.length - 1; i >= 0; i--) {
        const p = pList[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          pList.splice(i, 1);
          continue;
        }
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === 'feather') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      ctx.restore();
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [getLiveLaneHazard, isIce, isVehicleVariant, spawnBurst, variant]);

  const triggerLiveHop = useCallback(() => {
    if (phaseRef.current !== 'playing' || busyRef.current) {
      return;
    }

    // Smart 1-step input buffer if tapped near the end of the current ~132ms jump
    if (hopLockRef.current) {
      const currentTarget = pendingHopRef.current?.targetStep ?? stepRef.current;
      if (hopProgressRef.current >= 0.5 && currentTarget + 1 < multipliersRef.current.length) {
        bufferedHopRef.current = true;
      }
      return;
    }

    if (stepRef.current + 1 >= multipliersRef.current.length) {
      return;
    }

    const targetStep = stepRef.current + 1;
    hopLockRef.current = true;
    bufferedHopRef.current = false;
    setIsHopping(true);
    pendingHopRef.current = { targetStep, resolved: false };

    hopFromXRef.current = laneCenterX(stepRef.current);
    hopToXRef.current = laneCenterX(targetStep);
    hopProgressRef.current = 0;
    casinoAudio.playButtonClick();
  }, []);

  const handleStartOrGo = useCallback(async () => {
    if (busyRef.current) return;
    casinoAudio.unlock();
    setErrorMsg(null);

    if (phaseRef.current === 'playing') {
      triggerLiveHop();
      return;
    }

    if (playable < bet) {
      setErrorMsg('Insufficient balance. Tap Add Money to deposit.');
      casinoAudio.playLossThud();
      return;
    }

    setBusy(true);
    casinoAudio.playButtonClick();

    // Cleanly reset stage, traffic cars, barriers & hero position back to safe sidewalk
    if (isVehicleVariant) {
      carsRef.current = buildTrafficForAllLanes(variant, difficulty, diffCfg.multipliers);
    }
    lanePhaseOffsetsRef.current = Array.from(
      { length: 24 },
      (_, idx) => (idx * 0.79 + Math.random() * 1.2) % 3.4
    );
    barrierDropRef.current.clear();
    pendingHopRef.current = null;
    hopLockRef.current = false;
    bufferedHopRef.current = false;
    accidentTimerRef.current = -1;
    stepRef.current = -1;
    crashedStepRef.current = null;
    hopFromXRef.current = laneCenterX(-1);
    hopToXRef.current = laneCenterX(-1);
    chickenXRef.current = laneCenterX(-1);
    hopProgressRef.current = 1;
    cameraXRef.current = 0;

    try {
      const nextWallet = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      setCurrentStep(-1);
      setCrashedStep(null);
      setLastWin(0);
      setIsHopping(false);
      phaseRef.current = 'playing';
      setPhase('playing');
    } catch (err) {
      if (mountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to start round.');
        setPhase('idle');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }, [
    bet,
    diffCfg.multipliers,
    difficulty,
    gameId,
    gameName,
    isVehicleVariant,
    onWalletUpdated,
    playable,
    triggerLiveHop,
    variant,
  ]);

  const handleCashout = useCallback(async () => {
    bufferedHopRef.current = false;
    if (busyRef.current || hopLockRef.current || phaseRef.current !== 'playing' || stepRef.current < 0) {
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    casinoAudio.playCashout();
    const payout = potentialCashout;
    const stepNow = stepRef.current;
    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        bet,
        payout,
        `${diffCfg.label} · Cashed out at lane ${stepNow + 1} (${currentMultiplier.toFixed(2)}×)`
      );
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
      setLastWin(payout);
      setPhase('cashed');
    } catch (err) {
      if (mountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to settle cashout.');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }, [bet, currentMultiplier, diffCfg.label, gameId, gameName, onWalletUpdated, potentialCashout]);

  // Instant keyboard support (Space / ArrowRight to jump cleanly without key-repeat spam)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showRules || e.repeat) return;
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        if (phaseRef.current === 'playing' && !busyRef.current) {
          e.preventDefault();
          casinoAudio.unlock();
          triggerLiveHop();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, triggerLiveHop]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (showRules || phaseRef.current !== 'playing' || busyRef.current) return;
    e.preventDefault();
    casinoAudio.unlock();
    triggerLiveHop();
  };

  const handleGoPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phaseRef.current !== 'playing' || busyRef.current) return;
    e.preventDefault();
    lastPointerJumpTsRef.current = performance.now();
    casinoAudio.unlock();
    triggerLiveHop();
  };

  const handleGoClick = () => {
    // Skip synthetic click immediately after pointer-down jump to prevent any double-fire
    if (performance.now() - lastPointerJumpTsRef.current < 450) return;
    void handleStartOrGo();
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
      <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto bg-[#262830] overflow-y-auto">
        {/* Top In-Game Brand Bar matching each Screenshot */}
        <div className="shrink-0 px-3 py-2 bg-[#1c1e26] border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {variant === 'ice' ? (
              <div className="flex items-center gap-1">
                <span className="text-sm sm:text-base font-black tracking-tight text-amber-300 drop-shadow">
                  CHICKEN <span className="text-rose-400">ROAD</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-gradient-to-b from-sky-300 to-blue-600 border border-white/60 text-[10px] font-black text-white shadow">
                  ICE
                </span>
              </div>
            ) : variant === 'classic' ? (
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-gradient-to-b from-amber-400 via-orange-500 to-red-700 border border-amber-200/70 shadow inline-flex items-center justify-center text-[10px] font-black text-amber-100">
                  I
                </span>
                <span className="text-sm sm:text-base font-black tracking-tight text-amber-200 drop-shadow">
                  CHICKEN <span className="text-orange-400">ROAD</span>
                </span>
              </div>
            ) : variant === 'bonus' ? (
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-6 rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600 border border-yellow-100/80 shadow inline-block" />
                <span className="text-sm sm:text-base font-black tracking-tight text-white">
                  CHICKEN <span className="text-amber-300">ROAD</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/60 text-[9px] font-black text-amber-200">
                  BONUS
                </span>
              </div>
            ) : variant === 'zombies' ? (
              <span className="text-sm sm:text-base font-black tracking-tight text-lime-400 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                CHICKEN <span className="text-amber-300 text-xs">VS</span> ZOMBIES
              </span>
            ) : variant === 'vegas' ? (
              <div className="flex items-center gap-1">
                <span className="text-sm sm:text-base font-black tracking-tight text-amber-300">
                  CHICKEN ROAD
                </span>
                <span className="text-xs font-black italic text-pink-400 drop-shadow">Vegas</span>
              </div>
            ) : variant === 'gold' ? (
              <div className="flex items-center gap-1">
                <span className="text-sm sm:text-base font-black tracking-tight text-amber-300">
                  CHICKEN ROAD
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-300/60 text-[10px] font-black text-amber-200">
                  GOLD
                </span>
              </div>
            ) : variant === 'race' ? (
              <div className="flex items-center gap-1">
                <span className="text-sm sm:text-base font-black tracking-tight text-yellow-300">
                  CHICKEN ROAD
                </span>
                <span className="px-1.5 py-0.5 rounded bg-red-600 border border-white/70 text-[10px] font-black italic text-white">
                  RACE
                </span>
              </div>
            ) : variant === 'rabbit' ? (
              <span className="text-sm sm:text-base font-black tracking-tight text-orange-400 drop-shadow">
                RABBIT <span className="text-amber-200">ROAD</span>
              </span>
            ) : (
              <div className="flex items-center gap-0.5">
                <span className="text-sm sm:text-base font-black tracking-tight text-white">
                  CHICKEN
                </span>
                <span className="text-lg font-black text-rose-500 -mx-0.5 leading-none">2</span>
                <span className="text-sm sm:text-base font-black tracking-tight text-white">
                  ROAD
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-[#2e323d] border border-white/10 text-xs font-black font-mono-num text-white flex items-center gap-1.5">
              <span>{playable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
              <span className="w-4 h-4 rounded-full bg-white text-[#1c1e26] text-[10px] font-black inline-flex items-center justify-center">
                ₹
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                casinoAudio.playButtonClick();
                setShowRules((r) => !r);
              }}
              aria-label="Game Rules"
              className="w-8 h-8 rounded-lg bg-[#2e323d] hover:bg-[#3a3f4d] border border-white/10 flex items-center justify-center text-slate-200 transition"
            >
              {showRules ? <X className="w-4 h-4" /> : <HelpCircle className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 60fps HTML5 CANVAS PLAYABLE STAGE */}
        <div
          ref={stageWrapRef}
          onPointerDown={handleStagePointerDown}
          className={`relative flex-1 min-h-[290px] sm:min-h-[340px] w-full overflow-hidden select-none touch-manipulation ${
            phase === 'playing' ? 'cursor-pointer' : ''
          }`}
        >
          <canvas ref={canvasRef} className="block w-full h-full" />

          {/* Live Wins & Online Floating Strip (Top-Left of Stage) */}
          <div className="pointer-events-none absolute top-2 left-2.5 z-10 flex flex-col gap-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/50 text-[10px] font-bold text-slate-200 border border-white/10">
              <span>Live wins</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="font-mono-num">
                Online: {Math.max(420, onlinePlayers * 5 + (isIce ? 210 : 120))}
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/45 text-[10.5px] font-bold text-white border border-white/10">
              <span className="w-4 h-4 rounded-full bg-sky-500/80 text-[9px] font-black inline-flex items-center justify-center">
                {LIVE_TICKER_NAMES[tickerIdx].slice(0, 1).toUpperCase()}
              </span>
              <span className="opacity-90">{LIVE_TICKER_NAMES[tickerIdx]}</span>
              <span className="text-emerald-400 font-mono-num font-black">
                +₹{tickerWin.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Subtle Timing Guidance Banner when Ready on Start Sidewalk */}
          {phase === 'playing' && currentStep === -1 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10">
              <div className="px-3.5 py-1.5 rounded-xl bg-black/70 border border-emerald-400/50 text-[11px] font-extrabold text-emerald-200 whitespace-nowrap shadow-lg">
                {isVehicleVariant
                  ? 'Watch oncoming cars — Tap GO when the lane is clear!'
                  : variant === 'classic'
                  ? 'Wait for furnace fire to clear — Tap GO to jump!'
                  : variant === 'bonus'
                  ? 'Wait for oven flames to clear — Tap GO to jump!'
                  : variant === 'ice'
                  ? 'Jump while the ice pad is solid — Avoid cracks!'
                  : variant === 'zombies'
                  ? 'Jump before the zombie lunges forward!'
                  : 'Jump while the garden bed is calm — Avoid the hand!'}
              </div>
            </div>
          )}

          {/* Outcome Toast Banner on Win or Accident Game Over */}
          {(phase === 'cashed' || phase === 'crashed') && (
            <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
              <div
                className={`px-5 py-3 rounded-2xl border-2 shadow-2xl text-center ${
                  phase === 'cashed'
                    ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                    : 'bg-rose-950/95 border-rose-400 text-rose-100'
                }`}
              >
                <p className="text-[11px] font-black uppercase tracking-widest opacity-85">
                  {phase === 'cashed' ? `CASHED OUT @ ${currentMultiplier.toFixed(2)}×` : 'GAME OVER · ACCIDENT'}
                </p>
                <p className="text-base font-black tracking-tight mt-0.5">
                  {phase === 'cashed' ? (
                    <span className="text-xl font-mono-num text-amber-300">+{formatINR(lastWin)}</span>
                  ) : variant === 'classic' ? (
                    'ROASTED BY FURNACE!'
                  ) : variant === 'bonus' ? (
                    'ROASTED BY OVEN FLAME!'
                  ) : variant === 'zombies' ? (
                    'CAUGHT BY ZOMBIE!'
                  ) : variant === 'vegas' ? (
                    'HIT BY VEGAS LIMO!'
                  ) : variant === 'gold' ? (
                    'HIT BY VINTAGE CAR!'
                  ) : variant === 'race' ? (
                    'CRASHED ON F1 TRACK!'
                  ) : variant === 'rabbit' ? (
                    'CAUGHT BY FARMER!'
                  ) : isIce ? (
                    'FELL THROUGH CRACKED ICE!'
                  ) : (
                    'HIT BY ONCOMING CAR!'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Optional Compact Rules Overlay */}
          {showRules && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-3 z-30 rounded-2xl bg-[#111827]/95 border border-sky-400/40 p-4 text-xs text-slate-200 flex flex-col justify-between shadow-2xl"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-black text-amber-300 text-sm">{gameName} Rules</span>
                  <button
                    type="button"
                    onClick={() => setShowRules(false)}
                    className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p>
                  • Choose your stake and difficulty, then press{' '}
                  <strong className="text-emerald-400">PLAY</strong> to step up to the starting curb.
                </p>
                <p>
                  •{' '}
                  {isVehicleVariant
                    ? 'Cars drive continuously down every lane. Watch for a clear gap and tap GO (or tap the road) to jump instantly!'
                    : variant === 'classic'
                    ? 'Watch the castle floor grates ignite with furnace fire. Tap GO while the next grate is cool!'
                    : variant === 'bonus'
                    ? 'Watch the oven grates glow and erupt with flames. Tap GO while the next lane is safe!'
                    : variant === 'ice'
                    ? 'Watch the icy floes tremble before cracking open. Tap GO while the next ice pad is solid!'
                    : variant === 'zombies'
                    ? 'Watch each graveyard zombie before it lunges. Tap GO while the lane is clear!'
                    : 'Watch the carrot beds for shaking burrows and farmer hands. Tap GO when clear!'}
                </p>
                <p>
                  • Lanes gradually get faster up to <strong className="text-amber-300">2.0×</strong>, become very hard after <strong className="text-orange-400">2.0×</strong>, and reach extreme speed at <strong className="text-rose-400">10×–20×+</strong>. Tap <strong className="text-amber-300">CASH OUT</strong> anytime!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-full min-h-[38px] rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
              >
                Back to Game
              </button>
            </div>
          )}
        </div>

        {/* Buy Bonus Golden Egg Progress Bar for Chicken Road Bonus (Exact Screenshot 113937!) */}
        {variant === 'bonus' && (
          <div className="shrink-0 px-3 py-2 bg-[#232738] border-t border-white/10 flex items-center justify-between gap-2.5">
            <button
              type="button"
              disabled={phase === 'playing' || busy}
              onClick={() => {
                casinoAudio.playButtonClick();
                setBonusEggOn((b) => !b);
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-2 text-xs font-black transition disabled:opacity-50 ${
                bonusEggOn
                  ? 'bg-amber-500/30 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                  : 'bg-[#3b3324] border-amber-500/45 text-amber-100/85 hover:bg-[#493e29]'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-gradient-to-b from-yellow-200 to-amber-600 border border-yellow-100 inline-block shadow" />
              <span>{bonusEggOn ? 'Bonus Active' : 'Buy bonus'}</span>
            </button>
            <div className="flex items-center gap-3">
              {[0, 1, 2].map((eggIdx) => {
                const lit = currentStep >= eggIdx && phase === 'playing';
                return (
                  <span
                    key={eggIdx}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${
                      lit
                        ? 'bg-gradient-to-b from-yellow-300 to-amber-500 border-yellow-100 shadow-[0_0_10px_rgba(250,204,21,0.7)] scale-110'
                        : 'bg-[#171b28] border-[#4b5678]'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* BOTTOM CONTROL DECK (Exact Screenshot Layout + App's BetAmountControl) */}
        <div className="shrink-0 p-3 bg-[#24262e] border-t border-white/10">
          <div className="rounded-2xl bg-[#30333e] border border-white/10 p-3 space-y-2.5 shadow-inner">
            {errorMsg && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-1.5 text-xs font-bold text-rose-200 text-center">
                {errorMsg}
              </div>
            )}

            {/* Difficulty Mode Pills */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#22252e] border border-white/10">
              {(Object.keys(DIFFICULTIES) as DifficultyKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={phase === 'playing' || busy}
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setDifficulty(key);
                    setCurrentStep(-1);
                    setCrashedStep(null);
                    setPhase('idle');
                    barrierDropRef.current.clear();
                    hopFromXRef.current = laneCenterX(-1);
                    hopToXRef.current = laneCenterX(-1);
                    chickenXRef.current = laneCenterX(-1);
                    cameraXRef.current = 0;
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-extrabold transition disabled:opacity-50 ${
                    difficulty === key
                      ? isIce
                        ? 'bg-sky-500 text-slate-950 shadow'
                        : 'bg-amber-400 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {DIFFICULTIES[key].label}
                </button>
              ))}
            </div>

            {/* BetAmountControl + MIN / MAX Quick Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={phase === 'playing' || busy}
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setBet(MIN_BET);
                }}
                className="h-12 px-2.5 rounded-xl bg-[#404452] hover:bg-[#4b5060] text-[11px] font-black text-slate-200 disabled:opacity-40 transition shrink-0"
              >
                MIN
              </button>
              <BetAmountControl
                value={bet}
                onChange={setBet}
                disabled={phase === 'playing' || busy}
                compact
                className="flex-1 min-w-0"
              />
              <button
                type="button"
                disabled={phase === 'playing' || busy}
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setBet(clampBet(Math.min(MAX_BET, Math.floor(playable) || 100)));
                }}
                className="h-12 px-2.5 rounded-xl bg-[#404452] hover:bg-[#4b5060] text-[11px] font-black text-slate-200 disabled:opacity-40 transition shrink-0"
              >
                MAX
              </button>
            </div>

            {/* Quick Rupee Preset Chips matching Screenshot 1 & 2 */}
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_CHIPS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={phase === 'playing' || busy}
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setBet(amt);
                  }}
                  className={`py-2 rounded-xl text-xs font-black font-mono-num border transition flex items-center justify-center gap-1 disabled:opacity-45 ${
                    bet === amt
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'bg-[#3b3e4b] border-white/10 text-slate-200 hover:bg-[#464a59]'
                  }`}
                >
                  <span>{amt}</span>
                  <span className="w-3.5 h-3.5 rounded-full bg-white/80 text-[#262830] text-[9px] font-black inline-flex items-center justify-center">
                    ₹
                  </span>
                </button>
              ))}
            </div>

            {/* Large Tactile CASH OUT (Yellow) & GO / PLAY (Green) Twin Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <button
                type="button"
                disabled={phase !== 'playing' || currentStep < 0 || busy || isHopping}
                onClick={() => void handleCashout()}
                className={`min-h-[68px] rounded-2xl font-black flex flex-col items-center justify-center leading-tight px-2 transition active:scale-[0.97] ${
                  phase === 'playing' && currentStep >= 0 && !busy && !isHopping
                    ? 'bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-slate-950 shadow-[0_6px_18px_rgba(250,204,21,0.38)]'
                    : 'bg-[#736738] text-slate-900/60 cursor-not-allowed opacity-70'
                }`}
              >
                <span className="text-sm font-black tracking-wide uppercase">CASH OUT</span>
                <span className="text-base font-black font-mono-num mt-0.5">
                  {phase === 'playing' && currentStep >= 0 ? (
                    <SmoothWinNumber
                      value={potentialCashout}
                      formatter={(v) => `${v.toFixed(2)} INR`}
                      durationMs={260}
                    />
                  ) : (
                    `${bet.toFixed(0)} INR`
                  )}
                </span>
              </button>

              <button
                type="button"
                disabled={busy}
                onPointerDown={handleGoPointerDown}
                onClick={handleGoClick}
                className="min-h-[68px] rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] hover:brightness-105 active:scale-[0.96] disabled:opacity-60 text-white font-black text-2xl tracking-wide flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(34,197,94,0.42)] transition-transform duration-75 select-none touch-manipulation"
              >
                {phase === 'playing' ? (
                  <span>GO</span>
                ) : (
                  <>
                    {phase === 'cashed' ? (
                      <Sparkles className="w-5 h-5" />
                    ) : (
                      <Play className="w-5 h-5 fill-current" />
                    )}
                    <span className="text-xl">
                      {busy ? '...' : phase === 'crashed' ? 'PLAY AGAIN' : 'PLAY'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </ArcadeShell>
  );
};
