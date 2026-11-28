import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, Menu, X } from 'lucide-react';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { MAX_BET, MIN_BET, clampBet } from './BetAmountControl';
import { SmoothWinNumber } from './SmoothSlotReel';

interface CricketRoadCanvasGameProps {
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

type DifficultyKey = 'easy' | 'medium' | 'hard' | 'hardcore';
type GamePhase = 'idle' | 'playing' | 'crashed' | 'cashed';
type CannonPhase = 'safe' | 'warning' | 'danger';

interface DifficultyConfig {
  key: DifficultyKey;
  label: string;
  multipliers: number[];
}

const DIFFICULTY_ORDER: DifficultyKey[] = ['easy', 'medium', 'hard', 'hardcore'];

const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  easy: {
    key: 'easy',
    label: 'EASY',
    multipliers: [
      1.03, 1.07, 1.12, 1.18, 1.25, 1.33, 1.42, 1.53, 1.66, 1.82, 2.04, 2.38, 2.86, 3.55, 4.6,
      6.4, 9.8, 15.5, 25.0,
    ],
  },
  medium: {
    key: 'medium',
    label: 'MEDIUM',
    // Matches exact multipliers visible in Cricket Road Medium screenshots (1.08x, 1.21x, 1.37x, 1.56x, 1.78x...)
    multipliers: [
      1.08, 1.21, 1.37, 1.56, 1.78, 2.08, 2.48, 3.04, 3.85, 5.1, 7.2, 10.8, 16.8, 28.0, 52.0, 100.0,
    ],
  },
  hard: {
    key: 'hard',
    label: 'HARD',
    multipliers: [1.28, 1.66, 2.24, 3.18, 4.75, 7.6, 12.8, 23.5, 48.0, 110.0, 260.0],
  },
  hardcore: {
    key: 'hardcore',
    label: 'HARDCORE',
    multipliers: [1.65, 2.95, 5.8, 12.5, 30.0, 82.0, 240.0, 750.0],
  },
};

const BET_STEPS = [1, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

const LANE_WIDTH = 150;
const START_WIDTH = 110;

function laneCenterX(laneIdx: number): number {
  if (laneIdx < 0) return START_WIDTH * 0.56;
  return START_WIDTH + laneIdx * LANE_WIDTH + LANE_WIDTH * 0.5;
}

interface FlyingBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'six' | 'wicket';
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface CrowdDot {
  nx: number; // normalized 0..1 across loop tile
  tier: 0 | 1; // upper or lower stand
  ny: number; // normalized 0..1 within tier
  r: number;
  color: string;
  phase: number;
}

interface PendingHop {
  targetStep: number;
  resolved: boolean;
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

function drawStadiumFloodlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsed: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Soft volumetric glow behind stadium light rack
  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 110);
  glow.addColorStop(0, 'rgba(226, 240, 255, 0.34)');
  glow.addColorStop(0.55, 'rgba(148, 197, 255, 0.12)');
  glow.addColorStop(1, 'rgba(17, 28, 61, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();

  // Tilted stadium floodlight panel
  ctx.rotate(0.11);
  drawRoundedRect(ctx, -68, -28, 136, 56, 8);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.25)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4x9 grid of bright stadium LED bulbs
  const shimmer = 0.92 + Math.sin(elapsed * 2.2 + x * 0.01) * 0.08;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 9; col++) {
      const bx = -54 + col * 13.5;
      const by = -18 + row * 12;
      ctx.fillStyle = `rgba(248, 252, 255, ${0.72 * shimmer})`;
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawScoreboardBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mult: number,
  state: 'upcoming' | 'next' | 'active' | 'passed' | 'crashed',
  hazard: CannonPhase,
  elapsed: number
) {
  ctx.save();
  ctx.translate(x, y);

  const w = 112;
  const h = 50;

  // Ambient drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  drawRoundedRect(ctx, -w / 2 + 2, -h / 2 + 5, w, h, 6);
  ctx.fill();

  // Board glow for active/cleared or warning/danger
  if (state === 'active' || state === 'passed') {
    ctx.shadowColor = 'rgba(250, 204, 21, 0.45)';
    ctx.shadowBlur = 14;
  } else if (state === 'crashed') {
    ctx.shadowColor = 'rgba(239, 68, 68, 0.72)';
    ctx.shadowBlur = 18;
  } else if (state === 'next' && hazard === 'danger') {
    ctx.shadowColor = 'rgba(248, 113, 113, 0.65)';
    ctx.shadowBlur = 14;
  } else if (state === 'next' && hazard === 'safe') {
    ctx.shadowColor = 'rgba(45, 212, 191, 0.42)';
    ctx.shadowBlur = 12;
  }

  // Dark LED screen body
  const bgGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  if (state === 'crashed') {
    bgGrad.addColorStop(0, '#3b0d14');
    bgGrad.addColorStop(1, '#1f070a');
  } else if (state === 'active' || state === 'passed') {
    bgGrad.addColorStop(0, '#121d24');
    bgGrad.addColorStop(1, '#091117');
  } else {
    bgGrad.addColorStop(0, '#0f232e');
    bgGrad.addColorStop(1, '#091720');
  }

  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Outer sleek metallic frame
  ctx.lineWidth = state === 'active' || state === 'next' ? 2.6 : 2;
  ctx.strokeStyle =
    state === 'crashed'
      ? '#f87171'
      : state === 'active' || state === 'passed'
      ? '#eab308'
      : state === 'next' && hazard === 'danger'
      ? '#ef4444'
      : state === 'next' && hazard === 'warning'
      ? '#f59e0b'
      : mult >= 10
      ? '#fb7185'
      : mult > 2
      ? '#fbbf24'
      : '#608594';
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner subtle scanline highlight
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.42);

  // Multiplier text matching exact Cricket Road scoreboard typography
  const multStr =
    mult >= 100 ? `${Math.round(mult)}` : mult >= 10 ? mult.toFixed(1) : mult.toFixed(2);
  const pulse =
    state === 'next' && hazard === 'danger' ? 0.8 + Math.sin(elapsed * 22) * 0.2 : 1;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (state === 'crashed') {
    ctx.fillStyle = '#fca5a5';
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('OUT!', 0, 1);
  } else {
    ctx.globalAlpha = pulse;
    const textColor =
      state === 'active' || state === 'passed'
        ? '#facc15'
        : state === 'next' && hazard === 'danger'
        ? '#f87171'
        : state === 'next' && hazard === 'warning'
        ? '#fde047'
        : '#35b9ba';

    ctx.fillStyle = textColor;
    ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    const numW = ctx.measureText(multStr).width;
    ctx.fillText(multStr, -6, 1);
    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    ctx.fillText('x', numW / 2 + 2, 3);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawBallCannon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hazard: CannonPhase,
  elapsed: number,
  alreadyCleared: boolean
) {
  ctx.save();
  const shakeX =
    !alreadyCleared && hazard === 'warning'
      ? Math.sin(elapsed * 48) * 2.2
      : !alreadyCleared && hazard === 'danger'
      ? Math.sin(elapsed * 60) * 1.4
      : 0;
  const recoilY = !alreadyCleared && hazard === 'danger' ? Math.abs(Math.sin(elapsed * 18)) * 4 : 0;
  ctx.translate(x + shakeX, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear / front small dark rubber wheels
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (const wx of [-17, 17]) {
    ctx.beginPath();
    ctx.arc(wx, 18, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(wx, 18, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
  }

  // Dark blue-slate cannon hopper cart
  const cartGrad = ctx.createLinearGradient(-26, -2, 26, 16);
  cartGrad.addColorStop(0, '#334155');
  cartGrad.addColorStop(0.5, '#1e293b');
  cartGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = cartGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -26, 2, 52, 13, 4);
  ctx.fill();
  ctx.stroke();

  // Top rim of ball basket
  drawRoundedRect(ctx, -29, -2, 58, 6, 3);
  ctx.fillStyle = '#475569';
  ctx.fill();
  ctx.stroke();

  // Stacked bright red leather cricket balls in hopper
  const ballCoords: [number, number][] = [
    [-14, -5],
    [0, -5],
    [14, -5],
    [-7, -12],
    [7, -12],
  ];
  for (const [bx, by] of ballCoords) {
    const bGrad = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 6);
    bGrad.addColorStop(0, '#f87171');
    bGrad.addColorStop(0.55, '#dc2626');
    bGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Cannon barrel body rising behind hopper
  ctx.save();
  ctx.translate(0, -18 + recoilY);

  const barrelGrad = ctx.createLinearGradient(-15, -14, 15, 10);
  barrelGrad.addColorStop(0, '#475569');
  barrelGrad.addColorStop(0.5, '#1e293b');
  barrelGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = barrelGrad;
  ctx.beginPath();
  ctx.arc(0, -6, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Chrome outer muzzle ring
  ctx.fillStyle =
    !alreadyCleared && hazard === 'danger'
      ? '#f87171'
      : !alreadyCleared && hazard === 'warning'
      ? '#fbbf24'
      : '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, -10, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Dark inner bore hole
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(0, -10, 8.2, 0, Math.PI * 2);
  ctx.fill();

  // Warning glow inside bore right before firing
  if (!alreadyCleared && hazard === 'warning') {
    const wGlow = ctx.createRadialGradient(0, -10, 1, 0, -10, 16);
    wGlow.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    wGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.55)');
    wGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = wGlow;
    ctx.beginPath();
    ctx.arc(0, -10, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active Danger: fiery muzzle flash + fast red cricket ball launching straight out!
  if (!alreadyCleared && hazard === 'danger') {
    const blastGrad = ctx.createRadialGradient(0, -12, 2, 0, -12, 24);
    blastGrad.addColorStop(0, 'rgba(255, 255, 220, 0.95)');
    blastGrad.addColorStop(0.45, 'rgba(239, 68, 68, 0.72)');
    blastGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = blastGrad;
    ctx.beginPath();
    ctx.arc(0, -12, 24, 0, Math.PI * 2);
    ctx.fill();

    // Animated red cricket ball streaking outward/upward toward batsman zone
    const streakT = (elapsed * 4.5) % 1;
    const ballX = -streakT * 46;
    const ballY = -16 - Math.sin(streakT * Math.PI) * 34 + streakT * 18;

    // Red motion streak tail
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ballX + 14, ballY - 4);
    ctx.lineTo(ballX, ballY);
    ctx.stroke();

    // Red leather cricket ball with white seam
    const flyingGrad = ctx.createRadialGradient(ballX - 2, ballY - 2, 1, ballX, ballY, 7);
    flyingGrad.addColorStop(0, '#fca5a5');
    flyingGrad.addColorStop(0.5, '#dc2626');
    flyingGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = flyingGrad;
    ctx.beginPath();
    ctx.arc(ballX, ballY, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ballX, ballY, 5, -0.8, 1.4);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawCricketerHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bob: number,
  hopArc: number,
  swingProgress: number,
  crashed: boolean,
  scaleX = 1,
  scaleY = 1
) {
  ctx.save();

  // Ground shadow directly on pitch
  const shadowScale = Math.max(0.55, 1 - hopArc / 120);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 66, 36 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - hopArc + bob);
  ctx.scale(scaleX, scaleY);
  if (crashed) {
    ctx.rotate(-0.38);
    ctx.translate(-8, 14);
  }

  // ---- BACK LEG & WHITE BATTING PAD ----
  ctx.save();
  ctx.translate(10, 22);
  // White trouser thigh
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, -9, -12, 18, 28, 7);
  ctx.fill();
  ctx.stroke();

  // Ribbed white leg batting pad
  const padGrad = ctx.createLinearGradient(-10, 6, 12, 42);
  padGrad.addColorStop(0, '#ffffff');
  padGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = padGrad;
  drawRoundedRect(ctx, -10, 8, 20, 34, 6);
  ctx.fill();
  ctx.stroke();
  // Pad vertical ribs
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3, 12);
  ctx.lineTo(-3, 38);
  ctx.moveTo(4, 12);
  ctx.lineTo(4, 38);
  ctx.stroke();

  // Teal & white cricket shoe
  drawRoundedRect(ctx, -6, 39, 24, 10, 5);
  ctx.fillStyle = '#0f766e';
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-5, 45, 22, 4);
  ctx.restore();

  // ---- FRONT LEG & WHITE BATTING PAD ----
  ctx.save();
  ctx.translate(-14, 24);
  ctx.rotate(hopArc > 3 ? 0.16 : 0.04);
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, -10, -14, 20, 30, 7);
  ctx.fill();
  ctx.stroke();

  const fPadGrad = ctx.createLinearGradient(-11, 6, 12, 44);
  fPadGrad.addColorStop(0, '#ffffff');
  fPadGrad.addColorStop(1, '#dbeafe');
  ctx.fillStyle = fPadGrad;
  drawRoundedRect(ctx, -11, 7, 22, 36, 6);
  ctx.fill();
  ctx.stroke();

  // Pad horizontal straps & vertical ribs
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, 11);
  ctx.lineTo(-4, 39);
  ctx.moveTo(4, 11);
  ctx.lineTo(4, 39);
  ctx.moveTo(-10, 21);
  ctx.lineTo(10, 21);
  ctx.stroke();

  // Front cricket shoe
  drawRoundedRect(ctx, -9, 40, 25, 11, 5);
  ctx.fillStyle = '#0d9488';
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-3, 42, 8, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-8, 47, 23, 4);
  ctx.restore();

  // ---- CRICKET JERSEY TORSO (White with Teal & Gold Trim) ----
  const shirtGrad = ctx.createLinearGradient(-22, -26, 22, 22);
  shirtGrad.addColorStop(0, '#ffffff');
  shirtGrad.addColorStop(0.75, '#f1f5f9');
  shirtGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = shirtGrad;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.quadraticCurveTo(0, -28, 20, -20);
  ctx.lineTo(18, 18);
  ctx.quadraticCurveTo(0, 22, -17, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Teal waist stripe & collar trim
  ctx.fillStyle = '#0d9488';
  ctx.fillRect(-16, 12, 33, 5);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.quadraticCurveTo(2, -16, 12, -22);
  ctx.stroke();

  // ---- HEAD, BEARD & RED CRICKET HELMET WITH FACE GRILLE ----
  ctx.save();
  ctx.translate(4, -38);

  // Muscular neck & tanned face
  ctx.fillStyle = '#d98a5b';
  ctx.strokeStyle = '#7c3f1d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(2, 2, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Thick stylized dark beard
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(4, 6, 14, 0.15, Math.PI - 0.15);
  ctx.quadraticCurveTo(18, 14, 15, 2);
  ctx.closePath();
  ctx.fill();

  // Determined eyes (or dizzy X eyes when OUT)
  if (crashed) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(10, 3);
    ctx.moveTo(10, -3);
    ctx.lineTo(4, 3);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(9, -1, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(10.5, -1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy Crimson Red Cricket Helmet Dome
  const helmGrad = ctx.createRadialGradient(-4, -14, 3, 0, -4, 20);
  helmGrad.addColorStop(0, '#f87171');
  helmGrad.addColorStop(0.55, '#dc2626');
  helmGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = helmGrad;
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -4, 17.5, Math.PI * 0.92, Math.PI * 2.04);
  ctx.lineTo(18, -3);
  ctx.quadraticCurveTo(2, -10, -17, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White helmet visor peak
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, -7);
  ctx.quadraticCurveTo(22, -8, 25, -4);
  ctx.lineTo(14, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark steel helmet face grille
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(18, 2);
  ctx.moveTo(1, 5);
  ctx.lineTo(19, 8);
  ctx.moveTo(14, -3);
  ctx.lineTo(15, 11);
  ctx.moveTo(9, -2);
  ctx.lineTo(10, 10);
  ctx.stroke();
  ctx.restore();

  // ---- ARMS, BATTING GLOVES & GOLDEN WOODEN CRICKET BAT ----
  // Swing angle sweeps crisply forward & upward on every hop!
  const swingArc = swingProgress < 1 ? Math.sin(swingProgress * Math.PI) : 0;
  ctx.save();
  ctx.translate(-12, -20);
  ctx.rotate(-0.58 + swingArc * 1.35);

  // Golden motion swoosh arc when swinging for a SIX!
  if (swingArc > 0.25 && !crashed) {
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 * swingArc})`;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -8, 52, -1.6, -0.3);
    ctx.stroke();
    ctx.restore();
  }

  // Bat handle (teal grip)
  drawRoundedRect(ctx, -20, -4, 24, 8, 3);
  ctx.fillStyle = '#0d9488';
  ctx.strokeStyle = '#115e59';
  ctx.lineWidth = 1.6;
  ctx.fill();
  ctx.stroke();

  // Thick polished willow wooden cricket bat blade
  const batGrad = ctx.createLinearGradient(2, -9, 64, 9);
  batGrad.addColorStop(0, '#fde047');
  batGrad.addColorStop(0.5, '#f59e0b');
  batGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = batGrad;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.2;
  drawRoundedRect(ctx, 2, -9, 58, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Wood grain highlight spine down bat center
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(8, -2);
  ctx.lineTo(54, -2);
  ctx.stroke();

  // Muscular forearms + padded white batting gloves gripping handle
  ctx.fillStyle = '#d98a5b';
  ctx.strokeStyle = '#7c3f1d';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, -18, 3, 24, 11, 5);
  ctx.fill();
  ctx.stroke();

  // White padded cricket gloves
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, -18, -8, 14, 15, 5);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, -6, -8, 13, 15, 5);
  ctx.fill();
  ctx.stroke();

  // Teal wristband trim
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(-17, 5, 11, 4);
  ctx.restore();

  ctx.restore();
}

export const CricketRoadCanvasGame: React.FC<CricketRoadCanvasGameProps> = ({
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
  const [bet, setBet] = useState<number>(50);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('medium');
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [crashedStep, setCrashedStep] = useState<number | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [lastWin, setLastWin] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);

  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  const diffCfg = DIFFICULTIES[difficulty];

  const currentMultiplier = useMemo(() => {
    if (currentStep < 0) return 1.0;
    return diffCfg.multipliers[Math.min(currentStep, diffCfg.multipliers.length - 1)] || 1.0;
  }, [currentStep, diffCfg.multipliers]);

  const potentialCashout = Math.round(bet * currentMultiplier * 100) / 100;

  // 60fps Canvas & zero-lag physics refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const phaseRef = useRef<GamePhase>('idle');
  const stepRef = useRef<number>(-1);
  const crashedStepRef = useRef<number | null>(null);
  const difficultyRef = useRef<DifficultyKey>(difficulty);
  const multipliersRef = useRef<number[]>(diffCfg.multipliers);
  const busyRef = useRef<boolean>(false);

  const hopLockRef = useRef<boolean>(false);
  const bufferedHopRef = useRef<boolean>(false);
  const lastPointerJumpTsRef = useRef<number>(0);
  const pendingHopRef = useRef<PendingHop | null>(null);
  const lanePhaseOffsetsRef = useRef<number[]>(
    Array.from({ length: 24 }, (_, idx) => (idx * 0.77 + 0.42) % 3.1)
  );

  const heroXRef = useRef<number>(laneCenterX(-1));
  const hopFromXRef = useRef<number>(laneCenterX(-1));
  const hopToXRef = useRef<number>(laneCenterX(-1));
  const hopProgressRef = useRef<number>(1);
  const swingProgressRef = useRef<number>(1);
  const cameraXRef = useRef<number>(0);
  const shakeAmpRef = useRef<number>(0);
  const flyingBallsRef = useRef<FlyingBall[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);

  // Pre-seeded blurred colorful stadium crowd dots (zero allocation per frame)
  const crowdDotsRef = useRef<CrowdDot[]>(
    Array.from({ length: 180 }, (_, i) => {
      const palette = ['#f59e0b', '#38bdf8', '#ef4444', '#f8fafc', '#22c55e', '#a855f7', '#fb923c'];
      return {
        nx: ((i * 73) % 1000) / 1000,
        tier: (i % 2) as 0 | 1,
        ny: ((i * 37) % 100) / 100,
        r: 2.2 + ((i * 13) % 4) * 0.65,
        color: palette[i % palette.length],
        phase: (i * 0.61) % (Math.PI * 2),
      };
    })
  );

  const onHopSafeRef = useRef<(stepIdx: number) => void>(() => {});
  const onHopCrashRef = useRef<(stepIdx: number) => void>(() => {});

  phaseRef.current = phase;
  stepRef.current = currentStep;
  crashedStepRef.current = crashedStep;
  difficultyRef.current = difficulty;
  multipliersRef.current = diffCfg.multipliers;
  busyRef.current = busy;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Progressive multiplier-based cannon difficulty curve:
  // <= 2.0x  : gradual smooth ramp (readable timing)
  // 2x - 10x : sharp jump to Very Hard (rapid deliveries, short safe gaps)
  // >= 10.0x : near-impossible (blistering rapid-fire cannon bursts)
  const getLiveCannonPhase = useCallback(
    (laneIdx: number, elapsedSec: number): CannonPhase => {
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
        cycleSec = (3.55 - t * 1.1) / diffFactor;
        dangerFrac = Math.min(0.45, 0.22 + t * 0.14 + ratioBias);
        warnFrac = 0.16;
      } else if (laneMult < 10.0) {
        const t = Math.max(0, Math.min(1, (laneMult - 2.0) / 8.0));
        cycleSec = Math.max(0.84, (1.82 - t * 0.6) / diffFactor);
        dangerFrac = Math.min(0.74, 0.5 + t * 0.17 + ratioBias);
        warnFrac = 0.13;
      } else {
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
    [winRatio]
  );

  const spawnShotEffect = useCallback((worldX: number, worldY: number, kind: 'safe' | 'crash') => {
    if (kind === 'safe') {
      // Launch a smashed crimson cricket ball soaring into the night sky!
      flyingBallsRef.current.push({
        x: worldX + 16,
        y: worldY - 22,
        vx: 260 + Math.random() * 110,
        vy: -360 - Math.random() * 90,
        life: 0,
        maxLife: 0.95,
        kind: 'six',
      });
    } else {
      flyingBallsRef.current.push({
        x: worldX + 8,
        y: worldY - 12,
        vx: -140,
        vy: -210,
        life: 0,
        maxLife: 0.7,
        kind: 'wicket',
      });
    }

    const count = kind === 'crash' ? 28 : 16;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (kind === 'crash' ? 110 : 65) + Math.random() * 150;
      sparksRef.current.push({
        x: worldX + 8,
        y: worldY - 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: kind === 'crash' ? 4 + Math.random() * 5 : 3 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color:
          kind === 'crash'
            ? i % 2 === 0
              ? '#ef4444'
              : '#ffffff'
            : i % 2 === 0
            ? '#facc15'
            : '#4ade80',
      });
    }
  }, []);

  const handleResolvedSafeHop = useCallback(
    async (targetStep: number) => {
      setCurrentStep(targetStep);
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
            `${diffCfg.label} · Cleared Cricket Road at ${topMult.toFixed(2)}×`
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
      setCrashedStep(targetStep);
      setCurrentStep(targetStep);
      setPhase('crashed');
      // Non-blocking zero-payout report so PLAY AGAIN works immediately with zero lag
      try {
        const updated = await arcadePayout(
          gameId,
          gameName,
          bet,
          0,
          `${diffCfg.label} · Out by fast cannon ball at lane ${targetStep + 1}`
        );
        if (mountedRef.current) onWalletUpdated(updated);
      } catch {
        // ignore network error on zero payout
      }
    },
    [bet, diffCfg.label, gameId, gameName, onWalletUpdated]
  );

  onHopSafeRef.current = (stepIdx) => {
    void handleResolvedSafeHop(stepIdx);
  };
  onHopCrashRef.current = (stepIdx) => {
    void handleResolvedCrashHop(stepIdx);
  };

  // 60fps HTML5 Stadium Canvas Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = stageWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(300, wrap.clientWidth);
    let height = Math.max(280, wrap.clientHeight);

    const resize = () => {
      if (!wrap || !canvas) return;
      width = Math.max(300, wrap.clientWidth);
      height = Math.max(280, wrap.clientHeight);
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

      const heroBaseY = height * 0.72;
      const cannonY = height * 0.66;
      const scoreboardY = height * 0.43;
      const pitchTopY = height * 0.85;
      const grassTopY = height * 0.67;
      const boardTopY = height * 0.61;

      // 1) Crisp snappy jump & bat swing animation (~132ms)
      if (hopProgressRef.current < 1) {
        hopProgressRef.current = Math.min(1, hopProgressRef.current + dt * 7.6);
      }
      if (swingProgressRef.current < 1) {
        swingProgressRef.current = Math.min(1, swingProgressRef.current + dt * 5.8);
      }
      const hp = hopProgressRef.current;
      const easeX = 1 - Math.pow(1 - hp, 3);
      heroXRef.current = hopFromXRef.current + (hopToXRef.current - hopFromXRef.current) * easeX;
      const hopArc = hp < 1 ? Math.sin(hp * Math.PI) * 32 : 0;
      const landSquash = hp > 0.84 && hp < 1 ? Math.sin(((hp - 0.84) / 0.16) * Math.PI) * 0.11 : 0;

      // 2) Live Ball-Cannon Delivery Collision Resolution
      const pending = pendingHopRef.current;
      if (pending && !pending.resolved && curPhase === 'playing') {
        const target = pending.targetStep;
        if (hp >= 0.65) {
          const hz = getLiveCannonPhase(target, elapsed);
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
            heroXRef.current = laneCenterX(target);
            shakeAmpRef.current = 16;

            casinoAudio.playLossThud();
            spawnShotEffect(laneCenterX(target), heroBaseY, 'crash');
            onHopCrashRef.current(target);
          } else if (hp >= 1) {
            pending.resolved = true;
            pendingHopRef.current = null;
            hopLockRef.current = false;

            stepRef.current = target;
            activeStep = target;
            swingProgressRef.current = 0;

            casinoAudio.playPegTick(1 + target * 0.08);
            spawnShotEffect(laneCenterX(target), heroBaseY, 'safe');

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

      // 3) Smooth fast camera tracking
      const targetCamX = Math.max(0, heroXRef.current - Math.min(width * 0.36, 145));
      cameraXRef.current += (targetCamX - cameraXRef.current) * Math.min(1, dt * 13.0);

      shakeAmpRef.current = Math.max(0, shakeAmpRef.current - dt * 34);
      const sx = shakeAmpRef.current > 0 ? (Math.random() - 0.5) * shakeAmpRef.current : 0;
      const sy = shakeAmpRef.current > 0 ? (Math.random() - 0.5) * shakeAmpRef.current : 0;
      const camX = cameraXRef.current;

      ctx.save();
      ctx.translate(sx, sy);

      // ---- A. DEEP NIGHT STADIUM SKY ----
      const skyGrad = ctx.createLinearGradient(0, 0, 0, boardTopY);
      skyGrad.addColorStop(0, '#101a3b');
      skyGrad.addColorStop(0.55, '#16244f');
      skyGrad.addColorStop(1, '#101b38');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Parallax Floodlight Towers
      const floodSpacing = 390;
      const floodOffset = -(camX * 0.22) % floodSpacing;
      for (let fx = floodOffset + 85; fx < width + 180; fx += floodSpacing) {
        drawStadiumFloodlight(ctx, fx, height * 0.30, elapsed);
      }

      // ---- B. TWO-TIER BLURRED COLORFUL STADIUM STANDS ----
      const upperTop = height * 0.38;
      const upperH = height * 0.105;
      const lowerTop = height * 0.50;
      const lowerH = height * 0.11;

      ctx.fillStyle = '#0f1c3a';
      ctx.fillRect(0, upperTop, width, upperH);
      ctx.fillStyle = '#152748';
      ctx.fillRect(0, upperTop + upperH, width, lowerTop - (upperTop + upperH));
      ctx.fillStyle = '#0d1731';
      ctx.fillRect(0, lowerTop, width, lowerH);

      // Subtle stadium tier deck rim
      ctx.fillStyle = '#253c6b';
      ctx.fillRect(0, upperTop - 3, width, 4);
      ctx.fillRect(0, lowerTop - 3, width, 4);

      const crowdTileW = 360;
      const crowdScroll = -(camX * 0.45) % crowdTileW;
      for (let tile = -1; tile <= Math.ceil(width / crowdTileW) + 1; tile++) {
        const baseX = crowdScroll + tile * crowdTileW;
        for (const dot of crowdDotsRef.current) {
          const dx = baseX + dot.nx * crowdTileW;
          if (dx < -8 || dx > width + 8) continue;
          const dy =
            dot.tier === 0
              ? upperTop + 6 + dot.ny * (upperH - 12)
              : lowerTop + 6 + dot.ny * (lowerH - 12);
          ctx.globalAlpha = 0.34 + Math.sin(elapsed * 2.5 + dot.phase) * 0.1;
          ctx.fillStyle = dot.color;
          ctx.beginPath();
          ctx.arc(dx, dy, dot.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // ---- C. BLUE STADIUM BOUNDARY ADVERTISING HOARDINGS ----
      const hoardGrad = ctx.createLinearGradient(0, boardTopY, 0, grassTopY);
      hoardGrad.addColorStop(0, '#3a558c');
      hoardGrad.addColorStop(0.18, '#284073');
      hoardGrad.addColorStop(1, '#1d315c');
      ctx.fillStyle = hoardGrad;
      ctx.fillRect(0, boardTopY, width, grassTopY - boardTopY);
      ctx.fillStyle = '#6e8ec7';
      ctx.fillRect(0, boardTopY, width, 3);

      // ---- D. VIBRANT STRIPED CRICKET GRASS OUTFIELD ----
      const grassGrad = ctx.createLinearGradient(0, grassTopY, 0, pitchTopY);
      grassGrad.addColorStop(0, '#5a9412');
      grassGrad.addColorStop(0.16, '#7dc01c');
      grassGrad.addColorStop(0.85, '#8acb23');
      grassGrad.addColorStop(1, '#6aa616');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, grassTopY, width, pitchTopY - grassTopY);

      // ---- E. WARM BROWN CLAY CRICKET PITCH STRIP ----
      const pitchGrad = ctx.createLinearGradient(0, pitchTopY, 0, height);
      pitchGrad.addColorStop(0, '#a37136');
      pitchGrad.addColorStop(0.35, '#8c5d29');
      pitchGrad.addColorStop(0.82, '#69431c');
      pitchGrad.addColorStop(1, '#394d18');
      ctx.fillStyle = pitchGrad;
      ctx.fillRect(0, pitchTopY, width, height - pitchTopY);

      // Crisp pitch chalk border line
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, pitchTopY, width, 2);

      // ---- F. WORLD-SPACE LANES, INOUT SIGNAGE, CANNONS, SCOREBOARDS & BATSMAN ----
      ctx.save();
      ctx.translate(-camX, 0);

      for (let i = 0; i < mults.length; i++) {
        const lx = START_WIDTH + i * LANE_WIDTH;
        const cx = lx + LANE_WIDTH * 0.5;
        if (cx < camX - LANE_WIDTH || cx > camX + width + LANE_WIDTH) continue;

        // Alternating subtle mowed turf stripe per lane
        if (i % 2 === 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.045)';
          ctx.fillRect(lx, grassTopY, LANE_WIDTH, pitchTopY - grassTopY);
        }

        // Subtle heat highlight on >2x and >=10x high-risk lanes
        const laneMult = mults[i] ?? 1;
        if (laneMult >= 10) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.09)';
          ctx.fillRect(lx, grassTopY, LANE_WIDTH, height - grassTopY);
        } else if (laneMult > 2) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.05)';
          ctx.fillRect(lx, grassTopY, LANE_WIDTH, height - grassTopY);
        }

        // Crisp INOUT stadium boundary branding per lane (matches all 3 screenshots)
        const signY = boardTopY + (grassTopY - boardTopY) * 0.56;
        ctx.save();
        ctx.font = 'italic 900 17px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#eab308';
        ctx.fillText('IN', cx - 22, signY);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText('OUT', cx + 10, signY);
        ctx.restore();

        // Thin vertical silver-white lane separator lines matching screenshots
        const lineGrad = ctx.createLinearGradient(0, height * 0.16, 0, height);
        lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
        lineGrad.addColorStop(0.22, 'rgba(255,255,255,0.42)');
        lineGrad.addColorStop(0.88, 'rgba(255,255,255,0.42)');
        lineGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lineGrad;
        ctx.fillRect(lx - 0.75, height * 0.16, 1.5, height * 0.84);

        const isPassed = activeStep > i && cStep !== i;
        const isCurrentSafe = activeStep === i && cStep !== i;
        const isCrashedHere = cStep === i;
        const isNextTarget = curPhase === 'playing' && i === activeStep + 1;
        const hazard: CannonPhase =
          isPassed || isCurrentSafe
            ? 'safe'
            : isCrashedHere
            ? 'danger'
            : getLiveCannonPhase(i, elapsed);

        // Draw wheeled bowling ball-cannon behind pitch line on each lane
        drawBallCannon(ctx, cx + 24, cannonY, hazard, elapsed, isPassed || isCurrentSafe);

        // Floating LED multiplier scoreboard box
        const boxState = isCrashedHere
          ? 'crashed'
          : isCurrentSafe
          ? 'active'
          : isPassed
          ? 'passed'
          : isNextTarget
          ? 'next'
          : 'upcoming';
        drawScoreboardBox(ctx, cx, scoreboardY, laneMult, boxState, hazard, elapsed);
      }

      // Draw Hero Cricketer Batsman in Foreground
      drawCricketerHero(
        ctx,
        heroXRef.current,
        heroBaseY,
        Math.sin(elapsed * 4.0) * 1.8,
        hopArc,
        swingProgressRef.current,
        curPhase === 'crashed',
        1 + landSquash,
        1 - landSquash
      );

      // Flying Smashed SIX / Wicket Red Cricket Balls
      const balls = flyingBallsRef.current;
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          balls.splice(i, 1);
          continue;
        }
        b.vy += 420 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const alpha = Math.max(0, 1 - b.life / b.maxLife);

        ctx.save();
        ctx.globalAlpha = alpha;
        // Golden comet trail on clean SIX hit
        ctx.strokeStyle = b.kind === 'six' ? '#facc15' : '#f87171';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0.2, 2.2);
        ctx.stroke();
        ctx.restore();
      }

      // Impact & Celebration Sparks
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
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
  }, [getLiveCannonPhase, spawnShotEffect]);

  const triggerLiveHop = useCallback(() => {
    if (phaseRef.current !== 'playing' || busyRef.current) return;

    if (hopLockRef.current) {
      const currentTarget = pendingHopRef.current?.targetStep ?? stepRef.current;
      if (hopProgressRef.current >= 0.5 && currentTarget + 1 < multipliersRef.current.length) {
        bufferedHopRef.current = true;
      }
      return;
    }

    if (stepRef.current + 1 >= multipliersRef.current.length) return;

    const targetStep = stepRef.current + 1;
    hopLockRef.current = true;
    bufferedHopRef.current = false;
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
      setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
      casinoAudio.playLossThud();
      return;
    }

    setBusy(true);
    casinoAudio.playButtonClick();

    lanePhaseOffsetsRef.current = Array.from(
      { length: 24 },
      (_, idx) => (idx * 0.77 + Math.random() * 1.15) % 3.2
    );
    pendingHopRef.current = null;
    hopLockRef.current = false;
    bufferedHopRef.current = false;
    stepRef.current = -1;
    crashedStepRef.current = null;
    hopFromXRef.current = laneCenterX(-1);
    hopToXRef.current = laneCenterX(-1);
    heroXRef.current = laneCenterX(-1);
    hopProgressRef.current = 1;
    swingProgressRef.current = 1;
    cameraXRef.current = 0;

    try {
      const nextWallet = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      setCurrentStep(-1);
      setCrashedStep(null);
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
  }, [bet, gameId, gameName, onWalletUpdated, playable, triggerLiveHop]);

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
        `${diffCfg.label} · Cricket Road cashout at lane ${stepNow + 1} (${currentMultiplier.toFixed(2)}×)`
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

  const stepBet = (dir: 1 | -1) => {
    if (phase === 'playing' || busy) return;
    casinoAudio.playButtonClick();
    if (dir === 1) {
      const next = BET_STEPS.find((s) => s > bet);
      setBet(clampBet(next ?? Math.min(MAX_BET, bet + 1000)));
    } else {
      const prev = [...BET_STEPS].reverse().find((s) => s < bet);
      setBet(clampBet(prev ?? MIN_BET));
    }
  };

  const stepDifficulty = (dir: 1 | -1) => {
    if (phase === 'playing' || busy) return;
    casinoAudio.playButtonClick();
    const idx = DIFFICULTY_ORDER.indexOf(difficulty);
    const nextIdx = (idx + dir + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length;
    setDifficulty(DIFFICULTY_ORDER[nextIdx]);
    setCurrentStep(-1);
    setCrashedStep(null);
    setPhase('idle');
    hopLockRef.current = false;
    bufferedHopRef.current = false;
    pendingHopRef.current = null;
    heroXRef.current = laneCenterX(-1);
    hopFromXRef.current = laneCenterX(-1);
    hopToXRef.current = laneCenterX(-1);
    cameraXRef.current = 0;
  };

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
    if (performance.now() - lastPointerJumpTsRef.current < 450) return;
    void handleStartOrGo();
  };

  const canCashout = phase === 'playing' && currentStep >= 0 && !busy;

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
      <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto bg-[#0f172a] overflow-hidden">
        {/* 60fps NIGHT STADIUM CRICKET ROAD PLAYABLE STAGE */}
        <div
          ref={stageWrapRef}
          onPointerDown={handleStagePointerDown}
          className={`relative flex-1 min-h-[340px] w-full overflow-hidden select-none touch-manipulation ${
            phase === 'playing' ? 'cursor-pointer' : ''
          }`}
        >
          <canvas ref={canvasRef} className="block w-full h-full" />

          {/* Exact Top-Left CRICKET ROAD Emblem + Top-Right Circular Menu/Rules Button */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-center justify-between">
            <div className="flex items-center gap-1.5 drop-shadow-[0_3px_8px_rgba(0,0,0,0.7)]">
              <div className="leading-[0.88] italic font-black tracking-tight">
                <div className="text-[16px] text-lime-400 [text-shadow:0_2px_0_#1e3a8a,0_0_8px_rgba(132,204,22,0.5)]">
                  CRICKET
                </div>
                <div className="text-[15px] text-white pl-1.5 [text-shadow:0_2px_0_#1e3a8a]">
                  ROAD
                </div>
              </div>
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-red-400 via-red-600 to-red-900 border-2 border-white/80 shadow-md inline-flex items-center justify-center relative overflow-hidden">
                <span className="w-4 h-4 rounded-full border border-dashed border-white/80 -rotate-45 block" />
              </span>
            </div>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                casinoAudio.playButtonClick();
                setShowRules((r) => !r);
              }}
              aria-label="Cricket Road Rules"
              className="pointer-events-auto w-9 h-9 rounded-full bg-[#101c3c]/85 hover:bg-[#1a2b58] border border-white/15 flex items-center justify-center text-slate-200 shadow-lg transition"
            >
              {showRules ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Ready Prompt on Crease */}
          {phase === 'playing' && currentStep === -1 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10">
              <div className="px-3.5 py-1.5 rounded-xl bg-black/70 border border-lime-400/50 text-[11px] font-extrabold text-lime-200 whitespace-nowrap shadow-lg">
                Watch the ball cannon — Tap GO when clear to smash!
              </div>
            </div>
          )}

          {/* Win / Out Toast */}
          {(phase === 'cashed' || phase === 'crashed') && (
            <div className="pointer-events-none absolute top-[28%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
              <div
                className={`px-5 py-3 rounded-2xl border-2 shadow-2xl text-center ${
                  phase === 'cashed'
                    ? 'bg-emerald-950/95 border-amber-400 text-emerald-100'
                    : 'bg-rose-950/95 border-rose-400 text-rose-100'
                }`}
              >
                <p className="text-[11px] font-black uppercase tracking-widest opacity-85">
                  {phase === 'cashed' ? `CASHED OUT @ ${currentMultiplier.toFixed(2)}×` : 'OUT! · GAME OVER'}
                </p>
                <p className="text-base font-black tracking-tight mt-0.5">
                  {phase === 'cashed' ? (
                    <span className="text-xl font-mono-num text-amber-300">+{formatINR(lastWin)}</span>
                  ) : (
                    'CLEAN BOWLED BY CANNON!'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Rules Modal */}
          {showRules && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-3 z-30 rounded-2xl bg-[#0b1329]/95 border border-sky-400/40 p-4 text-xs text-slate-200 flex flex-col justify-between shadow-2xl"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-black text-lime-300 text-sm flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4" />
                    Cricket Road Rules
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRules(false)}
                    className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p>
                  • Choose your <strong className="text-white">BET</strong> and{' '}
                  <strong className="text-amber-300">DIFFICULTY</strong>, then press{' '}
                  <strong className="text-emerald-400">PLAY</strong> to step onto the pitch.
                </p>
                <p>
                  • Each lane has a live bowling ball-cannon. Watch for the muzzle charge warning
                  and tap <strong className="text-emerald-400">GO</strong> (or tap the pitch) when
                  the lane is clear to smash a SIX and lock the golden multiplier!
                </p>
                <p>
                  • Speed ramps gently up to <strong className="text-amber-300">2.0×</strong>,
                  gets very hard past <strong className="text-orange-400">2.0×</strong>, and turns
                  blistering fast at <strong className="text-rose-400">10×–20×+</strong>. Tap{' '}
                  <strong className="text-amber-300">CASHOUT</strong> anytime to collect!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-full min-h-[38px] rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
              >
                Back to Pitch
              </button>
            </div>
          )}
        </div>

        {/* EXACT CRICKET ROAD BOTTOM CONSOLE DECK (Matches All 3 Screenshots!) */}
        <div className="shrink-0 bg-gradient-to-b from-[#172116] via-[#13171b] to-[#0d1014] border-t border-white/10 px-3 pt-2.5 pb-2">
          {errorMsg && (
            <div className="mb-2 rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-1.5 text-xs font-bold text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          {/* Top Row: BALANCE Card + Glowing Golden CASHOUT Button */}
          <div className="grid grid-cols-2 gap-2">
            <div className="h-[46px] px-3 rounded-xl bg-[#181c22]/95 border border-white/10 flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                BALANCE
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black font-mono-num text-white">
                  {playable.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="w-4 h-4 rounded-full bg-white text-[#13171b] text-[10px] font-black inline-flex items-center justify-center">
                  ₹
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={!canCashout}
              onClick={() => void handleCashout()}
              className={`h-[46px] px-3 rounded-xl border flex flex-col items-center justify-center leading-tight transition active:scale-[0.98] ${
                canCashout
                  ? 'bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] border-amber-300 text-slate-950 shadow-[0_4px_16px_rgba(250,204,21,0.45)]'
                  : 'bg-[#181c22]/90 border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span className="text-[11px] font-black tracking-wider uppercase">CASHOUT</span>
              <span className="text-xs font-black font-mono-num flex items-center gap-1 mt-0.5">
                <span
                  className={`w-3.5 h-3.5 rounded-full text-[9px] font-black inline-flex items-center justify-center ${
                    canCashout ? 'bg-slate-950 text-amber-300' : 'bg-slate-600 text-slate-200'
                  }`}
                >
                  ₹
                </span>
                {canCashout ? (
                  <SmoothWinNumber
                    value={potentialCashout}
                    formatter={(v) => v.toFixed(2)}
                    durationMs={220}
                  />
                ) : (
                  <span>—</span>
                )}
              </span>
            </button>
          </div>

          {/* Middle Row: BET + Steppers | Giant Circular Emerald GO Button | Steppers + DIFFICULTY */}
          <div className="relative mt-2.5 flex items-center justify-between gap-2">
            {/* Left BET Module */}
            <div className="flex-1 h-[62px] rounded-xl bg-[#181c22]/95 border border-white/10 px-2.5 pr-7 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                  BET
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-4 h-4 rounded-full bg-slate-500/80 text-slate-950 text-[10px] font-black inline-flex items-center justify-center shrink-0">
                    ₹
                  </span>
                  <span className="text-sm font-black font-mono-num text-white truncate">
                    {bet}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={phase === 'playing' || busy}
                  onClick={() => stepBet(1)}
                  aria-label="Increase Bet"
                  className="w-7 h-5 rounded bg-[#242a33] hover:bg-[#313946] border border-white/10 flex items-center justify-center text-slate-300 disabled:opacity-40 transition"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={phase === 'playing' || busy}
                  onClick={() => stepBet(-1)}
                  aria-label="Decrease Bet"
                  className="w-7 h-5 rounded bg-[#242a33] hover:bg-[#313946] border border-white/10 flex items-center justify-center text-slate-300 disabled:opacity-40 transition"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Center Giant Glowing Circular Emerald GO / PLAY Button */}
            <button
              type="button"
              disabled={busy}
              onPointerDown={handleGoPointerDown}
              onClick={handleGoClick}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[86px] h-[86px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#6ee7b7_0%,#22c55e_45%,#15803d_85%,#0f5132_100%)] border-[4px] border-[#0f172a] shadow-[0_0_0_2px_rgba(74,222,128,0.35),0_8px_22px_rgba(22,163,74,0.55)] hover:brightness-105 active:scale-95 disabled:opacity-60 text-white font-black tracking-wide flex flex-col items-center justify-center leading-none select-none touch-manipulation transition-transform duration-75"
            >
              {phase === 'playing' ? (
                <span className="text-[26px] drop-shadow">GO</span>
              ) : (
                <span className="text-[16px] uppercase drop-shadow text-center px-1">
                  {busy ? '...' : phase === 'crashed' ? 'AGAIN' : 'PLAY'}
                </span>
              )}
            </button>

            {/* Right DIFFICULTY Module */}
            <div className="flex-1 h-[62px] rounded-xl bg-[#181c22]/95 border border-white/10 pl-7 pr-2.5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={phase === 'playing' || busy}
                  onClick={() => stepDifficulty(1)}
                  aria-label="Next Difficulty"
                  className="w-7 h-5 rounded bg-[#242a33] hover:bg-[#313946] border border-white/10 flex items-center justify-center text-slate-300 disabled:opacity-40 transition"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={phase === 'playing' || busy}
                  onClick={() => stepDifficulty(-1)}
                  aria-label="Previous Difficulty"
                  className="w-7 h-5 rounded bg-[#242a33] hover:bg-[#313946] border border-white/10 flex items-center justify-center text-slate-300 disabled:opacity-40 transition"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-right min-w-0">
                <div className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                  DIFFICULTY
                </div>
                <div className="text-sm font-black tracking-wide text-slate-100 mt-0.5 truncate">
                  {diffCfg.label}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom LAST WIN Strip */}
          <div className="mt-3 pt-1.5 border-t border-white/5 flex items-center justify-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-300">
            <span className="text-slate-400">LAST WIN:</span>
            <span className="font-mono-num text-white">{lastWin.toFixed(2)}</span>
            <span className="w-3.5 h-3.5 rounded-full bg-white text-[#0d1014] text-[9px] font-black inline-flex items-center justify-center">
              ₹
            </span>
          </div>
        </div>
      </div>
    </ArcadeShell>
  );
};
