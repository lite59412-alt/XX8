export type RoadVariant =
  | 'classic'
  | 'road2'
  | 'ice'
  | 'bonus'
  | 'road2_bonus'
  | 'zombies'
  | 'vegas'
  | 'gold'
  | 'race'
  | 'rabbit';

export type LaneHazardPhase = 'safe' | 'warning' | 'danger';

export interface RoadTrafficEntity {
  laneIdx: number;
  y: number;
  prevY?: number;
  speed: number;
  baseSpeed: number;
  kind:
    | 'icecream'
    | 'sedan'
    | 'taxi'
    | 'van'
    | 'green_truck'
    | 'limo'
    | 'vintage_red'
    | 'f1_red'
    | 'f1_blue';
  crashed?: boolean;
  stoppedAtBarrier?: boolean;
  skidStartY?: number;
}

export function getVehicleHalfLen(kind: RoadTrafficEntity['kind']): number {
  switch (kind) {
    case 'limo':
      return 72;
    case 'f1_red':
    case 'f1_blue':
      return 58;
    case 'green_truck':
      return 56;
    case 'icecream':
      return 54;
    case 'vintage_red':
      return 52;
    default:
      return 48;
  }
}

export function drawAccidentBurstAndStars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsed: number,
  accidentAge: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Brief high-energy comic impact starburst right on collision
  if (accidentAge >= 0 && accidentAge < 0.72) {
    const p = accidentAge / 0.72;
    const scale = p < 0.2 ? 0.4 + (p / 0.2) * 0.85 : 1.25 - (p - 0.2) * 0.35;
    const alpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.scale(scale, scale);

    // Outer crimson-orange jagged comic burst
    ctx.beginPath();
    const spikes = 12;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 58 : 28;
      const a = (i * Math.PI) / spikes + elapsed * 1.2;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Inner bright yellow starburst
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 40 : 20;
      const a = (i * Math.PI) / spikes + elapsed * 1.2 + 0.14;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = '#fde047';
    ctx.fill();

    // Crisp comic impact label
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.font = '900 17px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('CRASH!', 0, 1);
    ctx.fillText('CRASH!', 0, 1);
    ctx.restore();
  }

  // Orbiting dizzy golden stars above flattened hero while crashed
  for (let s = 0; s < 3; s++) {
    const a = elapsed * 5.2 + (s * Math.PI * 2) / 3;
    const ox = Math.cos(a) * 28;
    const oy = -38 + Math.sin(a) * 8;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(elapsed * 4 + s);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 7.5 : 3.2;
      const sa = (k * Math.PI) / 5 - Math.PI / 2;
      if (k === 0) ctx.moveTo(Math.cos(sa) * r, Math.sin(sa) * r);
      else ctx.lineTo(Math.cos(sa) * r, Math.sin(sa) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export interface RoadSceneParams {
  ctx: CanvasRenderingContext2D;
  variant: RoadVariant;
  width: number;
  height: number;
  camX: number;
  elapsed: number;
  dt: number;
  mults: number[];
  activeStep: number;
  cStep: number | null;
  curPhase: 'idle' | 'playing' | 'crashed' | 'cashed';
  heroX: number;
  hopArc: number;
  landSquash: number;
  barrierDrops: Map<number, number>;
  cars: RoadTrafficEntity[];
  laneWidth: number;
  startWidth: number;
  laneCenterX: (laneIdx: number) => number;
  bonusActive: boolean;
  getLaneHazard: (laneIdx: number) => LaneHazardPhase;
  isNextLaneCarDanger: boolean;
  accidentAge: number;
}

function rRect(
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

function fmtMult(m: number, upperX = false): string {
  const s = m >= 100 ? `${Math.round(m)}` : m.toFixed(2);
  return upperX ? `${s}X` : `${s}x`;
}

// ============================================================================
// COSTUMED HERO DRAWERS (Chicken variants + White Cartoon Rabbit)
// ============================================================================
function drawCostumedChicken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  costume: 'classic' | 'zombies' | 'vegas' | 'gold' | 'race',
  bob: number,
  hopArc: number,
  crashed: boolean,
  scaleX: number,
  scaleY: number
) {
  ctx.save();
  const shadowScale = Math.max(0.45, 1 - hopArc / 95);
  ctx.fillStyle = costume === 'vegas' ? 'rgba(244,63,94,0.34)' : 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 32, 32 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - hopArc + bob);
  ctx.scale(scaleX, scaleY);
  if (crashed && costume !== 'classic') {
    ctx.rotate(0.38);
    ctx.scale(1.1, 0.76);
  }

  // Feet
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

  // Fluffy chicken body
  const bodyGrad = ctx.createRadialGradient(-8, -10, 6, 0, 2, 38);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.75, '#f8fafc');
  bodyGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-30, 4);
  ctx.bezierCurveTo(-34, -16, -20, -32, 0, -32);
  ctx.bezierCurveTo(22, -32, 33, -16, 31, 4);
  ctx.bezierCurveTo(29, 22, 17, 29, 0, 29);
  ctx.bezierCurveTo(-18, 29, -28, 22, -30, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Costume Outfits (Torso)
  if (costume === 'zombies') {
    // Red Farmer Overalls with Yellow Buttons (Screenshot Chicken vs Zombies)
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-25, 8);
    ctx.lineTo(25, 8);
    ctx.bezierCurveTo(24, 25, 13, 30, 0, 30);
    ctx.bezierCurveTo(-14, 30, -24, 25, -25, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Straps + gold buttons
    ctx.fillRect(-18, -2, 6, 12);
    ctx.fillRect(12, -2, 6, 12);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-15, 10, 3, 0, Math.PI * 2);
    ctx.arc(15, 10, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (costume === 'vegas') {
    // White Elvis Jeweled Jumpsuit with Gold Belt & Eagle Crest
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.lineTo(26, 6);
    ctx.bezierCurveTo(24, 24, 14, 29, 0, 29);
    ctx.bezierCurveTo(-14, 29, -24, 24, -26, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold belt + crimson jewel
    rRect(ctx, -23, 14, 46, 7, 3);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-10, 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (costume === 'gold') {
    // Red Victorian Gentleman Coat + Gold Buttons + Walking Cane
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-27, 6);
    ctx.lineTo(27, 6);
    ctx.bezierCurveTo(25, 25, 14, 29, 0, 29);
    ctx.bezierCurveTo(-14, 29, -25, 25, -27, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold lapels
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-20, 14, 40, 4);
    // Walking cane in right wing
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(26, 26);
    ctx.lineTo(35, -10);
    ctx.quadraticCurveTo(40, -18, 46, -10);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(38, -14, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (costume === 'race') {
    // White & Red Racing Suit stripes
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-24, 12, 48, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-20, 16, 40, 3);
  }

  // Wing flap
  ctx.save();
  ctx.translate(-25, 2);
  ctx.rotate(hopArc > 4 ? -0.52 : Math.sin(bob * 2.5) * 0.08);
  ctx.fillStyle = costume === 'gold' ? '#dc2626' : '#f1f5f9';
  ctx.strokeStyle = costume === 'gold' ? '#7f1d1d' : '#94a3b8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 4, 10, 14, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Headgear per costume!
  if (costume === 'classic') {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -28);
    ctx.bezierCurveTo(-22, -43, -8, -44, -4, -34);
    ctx.bezierCurveTo(2, -46, 16, -43, 14, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (costume === 'zombies') {
    // Yellow/Orange Flower Bonnet + Glowing Antennae (Screenshot Chicken vs Zombies!)
    const petals = [
      { x: -18, y: -24, r: -0.45, c: '#f59e0b' },
      { x: 18, y: -24, r: 0.45, c: '#f59e0b' },
      { x: -8, y: -32, r: -0.18, c: '#facc15' },
      { x: 8, y: -32, r: 0.18, c: '#facc15' },
      { x: 0, y: -34, r: 0, c: '#fb923c' },
    ];
    petals.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    // Pink curly antennae with glowing yellow bulbs
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.quadraticCurveTo(-18, -48, -24, -42);
    ctx.moveTo(8, -34);
    ctx.quadraticCurveTo(18, -48, 24, -42);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-24, -42, 4, 0, Math.PI * 2);
    ctx.arc(24, -42, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (costume === 'vegas') {
    // Elvis Black Pompadour Wig
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, -14);
    ctx.bezierCurveTo(-32, -38, -8, -50, 18, -42);
    ctx.bezierCurveTo(32, -36, 30, -18, 16, -20);
    ctx.bezierCurveTo(4, -24, -14, -18, -26, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glossy hair highlight
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -34);
    ctx.quadraticCurveTo(2, -41, 14, -34);
    ctx.stroke();
  } else if (costume === 'gold') {
    // Tall Black Victorian Top Hat with Red Ribbon
    rRect(ctx, -28, -32, 56, 8, 4);
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    rRect(ctx, -18, -58, 36, 28, 5);
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-18, -39, 36, 7);
  } else if (costume === 'race') {
    // Full Red/Blue F1 Racing Helmet with "INOUT" badge!
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -10, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blue helmet brow stripe
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(0, -10, 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.closePath();
    ctx.fill();

    // Visor cutout showing chicken eyes & beak
    rRect(ctx, -22, -16, 44, 18, 8);
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Tiny white "INOUT" racing decal on forehead
    ctx.fillStyle = '#fde047';
    ctx.font = '900 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INOUT', 0, -24);
  }

  // Eyes & Shades
  if (costume === 'vegas') {
    // Oversized Pink/Gold Elvis Aviator Sunglasses
    const g1 = ctx.createLinearGradient(-22, -15, 0, 2);
    g1.addColorStop(0, '#fde047');
    g1.addColorStop(0.55, '#f472b6');
    g1.addColorStop(1, '#a855f7');
    ctx.fillStyle = g1;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    rRect(ctx, -22, -16, 22, 17, 6);
    ctx.fill();
    ctx.stroke();
    rRect(ctx, 4, -16, 22, 17, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(4, -10);
    ctx.stroke();
  } else {
    const drawEye = (ex: number, ey: number, er: number) => {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = costume === 'gold' ? '#eab308' : '#a16207';
      ctx.lineWidth = costume === 'gold' ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (crashed) {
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
        ctx.arc(ex + 2, ey, er * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 0.5, ey - 2, er * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const rLeft = costume === 'race' ? 7.5 : 11.5;
    const rRight = costume === 'race' ? 7 : 10.5;
    drawEye(-8, -8, rLeft);
    drawEye(13, -9, rRight);
  }

  // Wattle & Beak
  if (costume !== 'race') {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(8, 7, 4.5, 6.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(22, 1);
  ctx.lineTo(5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawCartoonRabbit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bob: number,
  hopArc: number,
  crashed: boolean,
  elapsed: number,
  scaleX: number,
  scaleY: number
) {
  ctx.save();
  const shadowScale = Math.max(0.45, 1 - hopArc / 95);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 36, 30 * shadowScale, 8.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - hopArc + bob);
  ctx.scale(scaleX, scaleY);

  // Flopping white bunny ears
  const earFlop = crashed ? 0 : Math.sin(elapsed * 5) * 0.12 + (hopArc > 4 ? -0.35 : 0);
  const drawEar = (ex: number, ey: number, rot: number) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(rot);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -24, 9.5, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(0, -22, 4.8, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawEar(-10, -26, crashed ? -0.06 : -0.22 + earFlop);
  drawEar(12, -26, crashed ? 0.08 : 0.72 + earFlop);

  // Plump white rabbit body
  const bg = ctx.createRadialGradient(-8, -8, 6, 0, 6, 40);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.8, '#f1f5f9');
  bg.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-28, 22);
  ctx.bezierCurveTo(-32, -8, -22, -28, 0, -28);
  ctx.bezierCurveTo(22, -28, 32, -8, 28, 22);
  ctx.bezierCurveTo(25, 36, 15, 38, 10, 34);
  ctx.lineTo(0, 28);
  ctx.lineTo(-10, 34);
  ctx.bezierCurveTo(-15, 38, -25, 36, -28, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute pink belly triangle
  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.quadraticCurveTo(16, 14, 15, 25);
  ctx.quadraticCurveTo(0, 30, -15, 25);
  ctx.quadraticCurveTo(-16, 14, 0, -2);
  ctx.closePath();
  ctx.fill();

  // Eyes (smug when safe, startled/squeezed when grabbed by farmer hand!)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-9, -12, 7.5, 6.5, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -12, 7.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-8, -11, 2.8, 0, Math.PI * 2);
  ctx.arc(8, -11, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Pink nose & buck teeth
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.ellipse(0, -5, 4.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-3.5, -1, 3.5, 5.5);
  ctx.strokeRect(-3.5, -1, 3.5, 5.5);
  ctx.fillRect(0, -1, 3.5, 5.5);
  ctx.strokeRect(0, -1, 3.5, 5.5);

  if (!crashed) {
    // Holding an orange carrot triumphantly in left paw!
    ctx.save();
    ctx.translate(-29, -4);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(7, -14);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-6, -24);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -26);
    ctx.moveTo(0, -14);
    ctx.lineTo(6, -24);
    ctx.stroke();
    ctx.restore();
  } else {
    // Giant Farmer Hand grabbing the rabbit's ears from above + dropped carrot + puff clouds! (Exact Screenshot 114521!)
    ctx.save();
    // Dropped carrot at feet
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 42);
    ctx.lineTo(8, 36);
    ctx.lineTo(8, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dirt burrow behind hand
    ctx.fillStyle = '#3b1d0a';
    ctx.beginPath();
    ctx.ellipse(-26, -42, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Farmer forearm & clenched fingers gripping rabbit ears
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-24, -44);
    ctx.quadraticCurveTo(-8, -74, 16, -44);
    ctx.lineTo(12, -22);
    ctx.lineTo(-14, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Knuckles wrapping ears
    for (let f = 0; f < 4; f++) {
      rRect(ctx, -10, -44 + f * 6.5, 28, 6, 3);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.stroke();
    }

    // White cartoon impact puff clouds
    const puffs = [
      [-34, -8, 10],
      [34, -4, 11],
      [-28, 14, 9],
      [32, 16, 10],
      [-14, -26, 7],
      [24, -24, 8],
    ];
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(px + Math.sin(elapsed * 8 + px) * 2, py, pr, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// SPECIALIZED VEHICLES FOR ROAD2 BONUS, VEGAS, GOLD, AND F1 RACE
// ============================================================================
function drawSpecialVehicle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: RoadTrafficEntity['kind'],
  elapsed: number,
  stoppedAtBarrier = false,
  crashed = false,
  skidStartY?: number
) {
  const halfLen = getVehicleHalfLen(kind);

  // Dark dual tire skid marks behind a crashed vehicle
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

  // Soft glowing headlight cone projected ahead of moving/approaching vehicle
  if (!stoppedAtBarrier) {
    const beamGrad = ctx.createLinearGradient(0, halfLen - 6, 0, halfLen + 62);
    beamGrad.addColorStop(0, crashed ? 'rgba(248,113,113,0.42)' : 'rgba(254,240,138,0.34)');
    beamGrad.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-26, halfLen - 6);
    ctx.lineTo(26, halfLen - 6);
    ctx.lineTo(44, halfLen + 62);
    ctx.lineTo(-44, halfLen + 62);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  rRect(ctx, -35, -halfLen, 70, halfLen * 2 + 6, 14);
  ctx.fill();

  if (kind === 'green_truck') {
    // Iconic White Cargo Trailer + Lime Green Cab (Screenshot Chicken Road 2 Bonus!)
    rRect(ctx, -33, -64, 66, 74, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    // Trailer roof ribs
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let rx = -22; rx <= 22; rx += 11) {
      ctx.beginPath();
      ctx.moveTo(rx, -56);
      ctx.lineTo(rx, 2);
      ctx.stroke();
    }
    // Bright green truck cab
    rRect(ctx, -30, 4, 60, 48, 11);
    ctx.fillStyle = '#65a30d';
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    // Windshield
    rRect(ctx, -23, 12, 46, 17, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.stroke();
    // Headlights & grill
    ctx.fillStyle = '#1e293b';
    rRect(ctx, -16, 40, 32, 7, 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-22, 44, 4.5, 0, Math.PI * 2);
    ctx.arc(22, 44, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'limo') {
    // Sleek White Stretch Limousine (Screenshot Chicken Road Vegas!)
    rRect(ctx, -32, -88, 64, 152, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    // Tinted limo windows & sunroof
    rRect(ctx, -23, -64, 46, 44, 5);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.fill();
    ctx.stroke();
    rRect(ctx, -24, 12, 48, 22, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    // Chrome Rolls-style front grille & headlights
    rRect(ctx, -16, 52, 32, 9, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    rRect(ctx, -28, 52, 10, 7, 2);
    ctx.fill();
    rRect(ctx, 18, 52, 10, 7, 2);
    ctx.fill();
  } else if (kind === 'vintage_red') {
    // Classic Red Vintage London Car (Screenshot Chicken Road Gold!)
    rRect(ctx, -31, -56, 62, 110, 22);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    // Vintage curved hood & roof
    rRect(ctx, -22, -22, 44, 34, 8);
    ctx.fillStyle = '#b91c1c';
    ctx.fill();
    ctx.stroke();
    // Teal vintage windshield
    rRect(ctx, -22, 12, 44, 15, 4);
    ctx.fillStyle = '#67e8f9';
    ctx.fill();
    ctx.stroke();
    // Chrome bumper & round headlights
    rRect(ctx, -24, 48, 48, 6, 3);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-20, 44, 5.5, 0, Math.PI * 2);
    ctx.arc(20, 44, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'f1_red' || kind === 'f1_blue') {
    // Top-Down Formula 1 Race Car with Helmeted Driver (Screenshot Chicken Road Race!)
    const main = kind === 'f1_red' ? '#ef4444' : '#3b82f6';
    const dark = kind === 'f1_red' ? '#991b1b' : '#1e3a8a';
    const visor = kind === 'f1_red' ? '#38bdf8' : '#a855f7';

    // Rear spoiler wing
    rRect(ctx, -36, -64, 72, 16, 4);
    ctx.fillStyle = main;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.6;
    ctx.fill();
    ctx.stroke();

    // 4 Wide F1 slick tires
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    rRect(ctx, -40, -44, 15, 28, 5);
    ctx.fill();
    ctx.stroke();
    rRect(ctx, 25, -44, 15, 28, 5);
    ctx.fill();
    ctx.stroke();
    rRect(ctx, -38, 16, 14, 24, 5);
    ctx.fill();
    ctx.stroke();
    rRect(ctx, 24, 16, 14, 24, 5);
    ctx.fill();
    ctx.stroke();

    // Tapered aerodynamic chassis
    ctx.fillStyle = main;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-20, -48);
    ctx.lineTo(20, -48);
    ctx.lineTo(24, 10);
    ctx.lineTo(10, 56);
    ctx.lineTo(-10, 56);
    ctx.lineTo(-24, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front aero wing
    rRect(ctx, -34, 44, 68, 14, 4);
    ctx.fillStyle = main;
    ctx.fill();
    ctx.stroke();

    // Cockpit & Helmeted Driver
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, -4, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kind === 'f1_red' ? '#f59e0b' : '#60a5fa';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Helmet visor
    ctx.fillStyle = visor;
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 5, 0, 0, Math.PI);
    ctx.fill();
  }

  // Glowing crimson brake lights when stopped cleanly at a barrier
  if (stoppedAtBarrier) {
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10;
    rRect(ctx, -26, -halfLen - 2, 12, 6, 2);
    ctx.fill();
    rRect(ctx, 14, -halfLen - 2, 12, 6, 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Flashing hazard lights on crashed vehicle
  if (crashed && Math.floor(elapsed * 8) % 2 === 0) {
    ctx.fillStyle = '#fb923c';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(-26, halfLen - 6, 6, 0, Math.PI * 2);
    ctx.arc(26, halfLen - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

// ============================================================================
// MASTER RENDER DISPATCHER FOR ALL 7 NEW SCREENSHOT VARIANTS
// ============================================================================
export function renderSpecialRoadVariant(p: RoadSceneParams): void {
  const {
    ctx,
    variant,
    width,
    height,
    camX,
    elapsed,
    mults,
    activeStep,
    cStep,
    curPhase,
    heroX,
    hopArc,
    landSquash,
    barrierDrops,
    cars,
    laneWidth,
    startWidth,
    laneCenterX,
    bonusActive,
    getLaneHazard,
    isNextLaneCarDanger,
    accidentAge,
  } = p;

  // --------------------------------------------------------------------------
  // 0. CHICKEN ROAD CLASSIC (Warm Torchlit Castle Stone Corridor, Iron Furnace Grates, Gold Coins & Golden Egg!)
  // --------------------------------------------------------------------------
  if (variant === 'classic') {
    const wallH = height * 0.3;
    // Warm medieval stone brick wall at top + warm dark slate-brown floor
    const wallGrad = ctx.createLinearGradient(0, 0, 0, wallH);
    wallGrad.addColorStop(0, '#271e1b');
    wallGrad.addColorStop(1, '#3d2f29');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, wallH);

    const floorGrad = ctx.createLinearGradient(0, wallH, 0, height);
    floorGrad.addColorStop(0, '#4a3d36');
    floorGrad.addColorStop(1, '#302723');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, wallH, width, height - wallH);

    ctx.save();
    ctx.translate(-camX, 0);

    const worldEnd = startWidth + (mults.length + 2) * laneWidth;

    // Brick masonry lines along the top castle wall
    ctx.strokeStyle = 'rgba(20,14,12,0.45)';
    ctx.lineWidth = 2;
    for (let wy = 18; wy < wallH; wy += 22) {
      ctx.beginPath();
      ctx.moveTo(0, wy);
      ctx.lineTo(worldEnd, wy);
      ctx.stroke();
    }
    // Stone baseboard ledge separating wall & floor
    ctx.fillStyle = '#5c4b41';
    ctx.fillRect(0, wallH - 7, worldEnd, 9);
    ctx.fillStyle = '#241c18';
    ctx.fillRect(0, wallH + 2, worldEnd, 3);

    // Starting Safe Castle Courtyard Porch (Warm Wooden Planks + Lantern)
    ctx.fillStyle = '#573c2a';
    ctx.fillRect(0, wallH + 4, startWidth - 8, height - wallH);
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(startWidth - 10, wallH + 4, 10, height - wallH);
    ctx.strokeStyle = 'rgba(28,16,8,0.45)';
    ctx.lineWidth = 2;
    for (let py = wallH + 26; py < height; py += 30) {
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(startWidth - 10, py);
      ctx.stroke();
    }

    // Castle doorway arch at start zone
    ctx.fillStyle = '#1b1411';
    ctx.strokeStyle = '#6b5548';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(startWidth * 0.45, wallH + 2, 42, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Classic Dungeon Lanes: Arched Wall Alcoves + Flickering Torches + Square Iron Grates + Gold Coins
    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      const multVal = mults[i];
      const isExtremeTier = multVal >= 10;
      const isHardTier = multVal > 2 && multVal < 10;

      // Subtle alternating warm stone floor flagstones
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,205,0.03)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(lx, wallH + 4, laneWidth, height - wallH);

      // Subtle heat floor border glow for > 2x and >= 10x danger zones
      if (isExtremeTier) {
        ctx.fillStyle = 'rgba(220,38,38,0.12)';
        ctx.fillRect(lx + 2, wallH + 4, laneWidth - 4, height - wallH);
      } else if (isHardTier) {
        ctx.fillStyle = 'rgba(245,158,11,0.07)';
        ctx.fillRect(lx + 2, wallH + 4, laneWidth - 4, height - wallH);
      }

      // Stone floor divider seams
      ctx.fillStyle = 'rgba(245,222,179,0.22)';
      for (let dy = wallH + 16; dy < height - 10; dy += 34) {
        ctx.fillRect(lx + laneWidth - 2, dy, 4, 16);
      }

      // Arched Wall Torch Niche every 2 lanes
      if (i % 2 === 0) {
        ctx.fillStyle = '#1e1613';
        ctx.strokeStyle = '#665246';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, wallH - 12, 22, Math.PI, 0);
        ctx.lineTo(cx + 22, wallH - 6);
        ctx.lineTo(cx - 22, wallH - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Flickering medieval wall torch
        const tFlicker = Math.sin(elapsed * 18 + i * 1.7) * 2.5;
        const tGlow = ctx.createRadialGradient(cx, wallH - 28, 2, cx, wallH - 28, 34);
        tGlow.addColorStop(0, 'rgba(251,191,36,0.55)');
        tGlow.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = tGlow;
        ctx.beginPath();
        ctx.arc(cx, wallH - 28, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#78350f';
        ctx.fillRect(cx - 3, wallH - 24, 6, 16);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(cx + tFlicker * 0.3, wallH - 30, 6.5, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(cx, wallH - 28, 3.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isCrashedHere = cStep === i;
      const isNextTarget = curPhase === 'playing' && i === activeStep + 1;
      const hazard: LaneHazardPhase =
        isPassed || isCurrentSafe ? 'safe' : isCrashedHere ? 'danger' : getLaneHazard(i);

      // Rectangular Iron Furnace Floor Grate directly underneath chicken's path!
      const grateY = height * 0.86;
      rRect(ctx, cx - 44, grateY - 18, 88, 32, 8);
      ctx.fillStyle = hazard === 'danger' ? '#991b1b' : hazard === 'warning' ? '#7c2d12' : '#1f1917';
      ctx.strokeStyle =
        hazard === 'danger' ? '#fb923c' : hazard === 'warning' ? '#f59e0b' : '#574a42';
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();

      // Iron furnace grate bars + glowing ember underside on warning
      ctx.strokeStyle = hazard === 'warning' ? '#fb923c' : '#110d0b';
      ctx.lineWidth = 3;
      for (let gx = -30; gx <= 30; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(cx + gx, grateY - 14);
        ctx.lineTo(cx + gx, grateY + 10);
        ctx.stroke();
      }

      if (hazard === 'warning') {
        const wGrad = ctx.createLinearGradient(cx, grateY, cx, wallH);
        wGrad.addColorStop(0, `rgba(251,146,60,${0.55 + Math.sin(elapsed * 26) * 0.18})`);
        wGrad.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = wGrad;
        ctx.fillRect(cx - 42, wallH + 6, 84, grateY - wallH);
      }

      // Classic Multiplier Medallion (Warm Bronze/Gold Shield -> Flips to Gleaming Gold Coin when cleared!)
      const medalY = height * 0.48;
      ctx.save();
      ctx.translate(cx, medalY);

      if (isPassed || isCurrentSafe) {
        // Gleaming Golden Chicken Coin (Classic Chicken Road hallmark!)
        ctx.shadowColor = 'rgba(250,204,21,0.65)';
        ctx.shadowBlur = 16;
        const coinGrad = ctx.createRadialGradient(-10, -10, 4, 0, 0, 42);
        coinGrad.addColorStop(0, '#fef9c3');
        coinGrad.addColorStop(0.55, '#f59e0b');
        coinGrad.addColorStop(1, '#b45309');
        ctx.fillStyle = coinGrad;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = 'rgba(146,64,14,0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#451a03';
        ctx.font = '900 18px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtMult(mults[i]), 0, 1);
      } else {
        // Warm Bronze/Steel Octagonal Castle Medallion
        const rOuter = 42;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4 + Math.PI / 8;
          const px = Math.cos(a) * rOuter;
          const py = Math.sin(a) * rOuter;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle =
          hazard === 'danger' || isCrashedHere
            ? '#991b1b'
            : hazard === 'warning'
            ? '#b45309'
            : isExtremeTier
            ? '#451a1a'
            : isNextTarget
            ? '#4c3a2d'
            : '#3a2f28';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle =
          hazard === 'danger' || isCrashedHere
            ? '#fb923c'
            : hazard === 'warning'
            ? '#fde047'
            : isExtremeTier
            ? '#f87171'
            : isHardTier
            ? '#fbbf24'
            : isNextTarget
            ? '#4ade80'
            : '#8c7260';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtMult(mults[i]), 0, 1);
      }
      ctx.restore();

      // Erupting Furnace Fire Jet on danger OR crash!
      if (hazard === 'danger' || isCrashedHere) {
        ctx.save();
        ctx.translate(cx, grateY + 6);
        const flicker = Math.sin(elapsed * 28 + i * 2.1) * 7;
        const flameH = isCrashedHere ? grateY - 12 : (grateY - wallH) * 0.92;
        const fGrad = ctx.createLinearGradient(0, -flameH, 0, 0);
        fGrad.addColorStop(0, '#fef08a');
        fGrad.addColorStop(0.4, '#f97316');
        fGrad.addColorStop(1, '#dc2626');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(-40, 0);
        ctx.bezierCurveTo(-48, -flameH * 0.38, -28 + flicker, -flameH * 0.72, -8, -flameH);
        ctx.lineTo(20, -flameH);
        ctx.bezierCurveTo(34 + flicker, -flameH * 0.62, 46, -flameH * 0.28, 40, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.bezierCurveTo(-24 - flicker * 0.4, -flameH * 0.4, -8, -flameH * 0.78, 5, -flameH);
        ctx.lineTo(15, -flameH);
        ctx.bezierCurveTo(18, -flameH * 0.5, 22, -flameH * 0.2, 18, 0);
        ctx.closePath();
        ctx.fill();

        if (isCrashedHere) {
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(4, -height * 0.22, 20, 14, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-16, -height * 0.29, 15, 6);
        }
        ctx.restore();
      }
    }

    // Golden Egg Treasure Pedestal at the end of the Castle Corridor
    const finishX = startWidth + mults.length * laneWidth + 68;
    if (finishX > camX - 100 && finishX < camX + width + 140) {
      ctx.save();
      ctx.translate(finishX, height * 0.66);
      const eggGlow = ctx.createRadialGradient(0, -18, 6, 0, -18, 62);
      eggGlow.addColorStop(0, 'rgba(250,204,21,0.55)');
      eggGlow.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = eggGlow;
      ctx.beginPath();
      ctx.arc(0, -18, 62, 0, Math.PI * 2);
      ctx.fill();

      // Stone pedestal
      rRect(ctx, -34, 16, 68, 22, 6);
      ctx.fillStyle = '#78716c';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();

      // Giant Golden Egg
      const eggGrad = ctx.createRadialGradient(-8, -24, 5, 0, -14, 34);
      eggGrad.addColorStop(0, '#fef9c3');
      eggGrad.addColorStop(0.5, '#facc15');
      eggGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = eggGrad;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, -14, 24, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hero Chicken on Classic Corridor
    if (curPhase !== 'crashed') {
      drawCostumedChicken(
        ctx,
        heroX,
        height * 0.73,
        'classic',
        Math.sin(elapsed * 4.2) * 2.2,
        hopArc,
        false,
        1 + landSquash,
        1 - landSquash
      );
    } else {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.7, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 1. CHICKEN ROAD BONUS (Dark Navy Dungeon, Glowing Green/Indigo Discs, Oven Flames)
  // --------------------------------------------------------------------------
  if (variant === 'bonus') {
    ctx.fillStyle = '#363d55';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, 0);

    // Start dungeon stone curb
    ctx.fillStyle = '#2c3247';
    ctx.fillRect(0, 0, startWidth, height);
    ctx.fillStyle = '#47506d';
    ctx.fillRect(startWidth - 6, 0, 6, height);

    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      ctx.fillStyle = i % 2 === 0 ? '#363d55' : '#31384f';
      ctx.fillRect(lx, 0, laneWidth, height);

      // Dashed vertical divider
      ctx.fillStyle = 'rgba(203,213,225,0.42)';
      for (let dy = 14; dy < height - 10; dy += 34) {
        ctx.fillRect(lx + laneWidth - 2.5, dy, 5, 16);
      }

      // Subtle dark brick patches on floor
      ctx.fillStyle = 'rgba(22,26,40,0.28)';
      rRect(ctx, lx + 16, height * 0.14 + (i % 2) * 32, 34, 20, 6);
      ctx.fill();
      rRect(ctx, lx + 74, height * 0.62, 38, 22, 6);
      ctx.fill();

      // Arched metallic oven vent grate at bottom of every lane (exact Screenshot 113937!)
      ctx.fillStyle = '#252b3d';
      ctx.strokeStyle = '#535e7e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, height - 4, 42, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#181c29';
      ctx.lineWidth = 3.5;
      for (let gx = -26; gx <= 26; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(cx + gx, height - 6);
        ctx.lineTo(cx + gx, height - 34 + Math.abs(gx) * 0.45);
        ctx.stroke();
      }

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isCrashedHere = cStep === i;
      const isNextTarget = curPhase === 'playing' && i === activeStep + 1;
      const isShielded = bonusActive && i < 2 && !isCrashedHere;
      const hazard: LaneHazardPhase =
        isPassed || isCurrentSafe || isShielded
          ? 'safe'
          : isCrashedHere
          ? 'danger'
          : getLaneHazard(i);

      // Warning ember glow rising from bottom oven grate right before flame blast!
      if (hazard === 'warning') {
        const wGrad = ctx.createLinearGradient(cx, height, cx, height * 0.45);
        wGrad.addColorStop(0, `rgba(249,115,22,${0.48 + Math.sin(elapsed * 22) * 0.16})`);
        wGrad.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = wGrad;
        ctx.fillRect(lx + 10, height * 0.45, laneWidth - 20, height * 0.55);
      }

      // Big Circular Glossy Stepping Disc (Green when cleared, Warning amber, Danger fiery, Shielded gold!)
      const discY = height * 0.4;
      ctx.save();
      ctx.translate(cx, discY);

      if (isCurrentSafe || isPassed) {
        ctx.shadowColor = 'rgba(34,197,94,0.65)';
        ctx.shadowBlur = 18;
      } else if (hazard === 'danger') {
        ctx.shadowColor = 'rgba(249,115,22,0.85)';
        ctx.shadowBlur = 20;
      } else if (isShielded) {
        ctx.shadowColor = 'rgba(250,204,21,0.7)';
        ctx.shadowBlur = 16;
      }
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fillStyle = isCrashedHere || hazard === 'danger'
        ? '#9f1239'
        : isCurrentSafe || isPassed
        ? '#15803d'
        : hazard === 'warning'
        ? '#b45309'
        : isShielded
        ? '#a16207'
        : isNextTarget
        ? '#475585'
        : '#3d476c';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isCrashedHere || hazard === 'danger'
        ? '#fb923c'
        : isCurrentSafe || isPassed
        ? '#4ade80'
        : hazard === 'warning'
        ? '#fde047'
        : isShielded
        ? '#fde047'
        : isNextTarget
        ? '#93c5fd'
        : '#5a6691';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner bevel ring
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fillStyle = isCrashedHere || hazard === 'danger'
        ? '#be123c'
        : isCurrentSafe || isPassed
        ? '#22c55e'
        : hazard === 'warning'
        ? '#d97706'
        : '#4c5782';
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 19px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtMult(mults[i]), 0, 1);
      ctx.restore();

      // Live Roaring Oven Flame Column when hazard === 'danger' OR crashed!
      if (hazard === 'danger' || isCrashedHere) {
        ctx.save();
        ctx.translate(cx, height);
        const flicker = Math.sin(elapsed * 26 + i * 2) * 8;
        const flameH = isCrashedHere ? height : height * 0.72;
        const fGrad = ctx.createLinearGradient(0, -flameH, 0, 0);
        fGrad.addColorStop(0, '#fde047');
        fGrad.addColorStop(0.45, '#f97316');
        fGrad.addColorStop(1, '#dc2626');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(-44, 0);
        ctx.bezierCurveTo(-52, -flameH * 0.35, -34 + flicker, -flameH * 0.72, -10, -flameH);
        ctx.lineTo(28, -flameH);
        ctx.bezierCurveTo(40 + flicker, -flameH * 0.6, 52, -flameH * 0.25, 44, 0);
        ctx.closePath();
        ctx.fill();

        // White-hot inner tongue
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.bezierCurveTo(-26 - flicker * 0.5, -flameH * 0.4, -10, -flameH * 0.78, 6, -flameH);
        ctx.lineTo(18, -flameH);
        ctx.bezierCurveTo(20, -flameH * 0.5, 24, -flameH * 0.2, 20, 0);
        ctx.closePath();
        ctx.fill();

        // Roasted Chicken Drumstick inside flames on crash
        if (isCrashedHere) {
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(4, -height * 0.26, 20, 15, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-16, -height * 0.34, 16, 6);
        }
        ctx.restore();
      }
    }

    // Draw chicken (hide intact chicken if roasted inside oven flame)
    if (curPhase !== 'crashed') {
      drawCostumedChicken(
        ctx,
        heroX,
        height * 0.74,
        'classic',
        Math.sin(elapsed * 4) * 2.2,
        hopArc,
        false,
        1 + landSquash,
        1 - landSquash
      );
    } else {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.7, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 2. CHICKEN ROAD 2 BONUS (Asphalt + Green Cargo Trucks + 3-Bulb Traffic Lights)
  // --------------------------------------------------------------------------
  if (variant === 'road2_bonus') {
    ctx.fillStyle = '#686866';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, 0);

    // Sidewalk
    ctx.fillStyle = '#7b7c7a';
    ctx.fillRect(0, 0, startWidth, height);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(startWidth - 10, 0, 10, height);

    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      ctx.fillStyle = i % 2 === 0 ? '#686866' : '#636361';
      ctx.fillRect(lx, 0, laneWidth, height);

      ctx.fillStyle = '#e5e7eb';
      for (let dy = 10; dy < height; dy += 38) {
        ctx.fillRect(lx + laneWidth - 3, dy, 6, 20);
      }

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isNextTarget = curPhase === 'playing' && i === activeStep + 1;

      // Subtle danger shimmer on next lane when a truck is actively entering crossing band
      if (isNextTarget && isNextLaneCarDanger) {
        ctx.fillStyle = 'rgba(239,68,68,0.18)';
        ctx.fillRect(lx + 4, 0, laneWidth - 8, height);
      }

      // Manhole cover
      if (!isPassed && !isCurrentSafe) {
        ctx.save();
        ctx.translate(cx, height * 0.56);
        ctx.fillStyle = isNextTarget ? (isNextLaneCarDanger ? '#7f1d1d' : '#1e3a5f') : '#3d4147';
        ctx.strokeStyle = isNextTarget ? (isNextLaneCarDanger ? '#f87171' : '#4ade80') : '#26292e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isNextTarget && isNextLaneCarDanger ? '#991b1b' : '#525760';
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtMult(mults[i]), 0, 1);
        ctx.restore();
      }

      // Overhead hanging 3-bulb traffic signal on every 2nd lane (Screenshot 114027!)
      if (i % 2 === 1 && !isPassed && !isCurrentSafe) {
        ctx.save();
        ctx.translate(cx, height * 0.2);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -height * 0.22);
        ctx.lineTo(0, -34);
        ctx.stroke();
        rRect(ctx, -18, -36, 36, 76, 14);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.fill();
        ctx.stroke();
        const litIdx = Math.floor(elapsed * 1.4 + i) % 3;
        const colors = ['#ef4444', '#facc15', '#22c55e'];
        for (let b = 0; b < 3; b++) {
          ctx.beginPath();
          ctx.arc(0, -18 + b * 20, 8, 0, Math.PI * 2);
          ctx.fillStyle = b === litIdx ? colors[b] : '#1e293b';
          ctx.fill();
        }
        ctx.restore();
      }

      // Cleared lane barrier + blue pointer badge
      if (isPassed || isCurrentSafe) {
        const dropP = barrierDrops.get(i) ?? 1;
        const yOff = (1 - Math.min(1, dropP)) * -55;
        ctx.save();
        ctx.translate(cx, height * 0.31 + yOff);
        rRect(ctx, -46, -14, 92, 26, 5);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#334155';
        for (let sx = -40; sx < 44; sx += 22) {
          ctx.beginPath();
          ctx.moveTo(sx, -13);
          ctx.lineTo(sx + 10, -13);
          ctx.lineTo(sx, 12);
          ctx.lineTo(sx - 10, 12);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        const badgeY = height * 0.78;
        ctx.fillStyle = '#3b5998';
        ctx.beginPath();
        ctx.moveTo(cx, badgeY - 24);
        ctx.lineTo(cx - 10, badgeY - 14);
        ctx.lineTo(cx + 10, badgeY - 14);
        ctx.closePath();
        ctx.fill();
        rRect(ctx, cx - 44, badgeY - 15, 88, 34, 8);
        ctx.fillStyle = isCurrentSafe ? '#3b5998' : '#2d4475';
        ctx.fill();
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtMult(mults[i]), cx, badgeY + 2);
      }
    }

    // Draw live green cargo trucks (physics updated centrally in ChickenRoadCanvasGame)
    for (const car of cars) {
      const cx = laneCenterX(car.laneIdx);
      if (cx > camX - 120 && cx < camX + width + 120 && car.y > -150 && car.y < height + 150) {
        drawSpecialVehicle(
          ctx,
          cx,
          car.y,
          'green_truck',
          elapsed,
          car.stoppedAtBarrier,
          car.crashed,
          car.skidStartY
        );
      }
    }

    drawCostumedChicken(
      ctx,
      heroX,
      height * 0.56,
      'classic',
      Math.sin(elapsed * 4.2) * 2.2,
      hopArc,
      curPhase === 'crashed',
      1 + landSquash,
      1 - landSquash
    );

    if (curPhase === 'crashed') {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.56, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 3. CHICKEN VS ZOMBIES (Midnight Graveyard, Sunflower, Glowing Tombstones & Green Zombies)
  // --------------------------------------------------------------------------
  if (variant === 'zombies') {
    // Deep starry night sky
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#071b4a');
    sky.addColorStop(0.55, '#133172');
    sky.addColorStop(0.62, '#104954');
    sky.addColorStop(1, '#082936');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Twinkling stars
    for (let s = 0; s < 24; s++) {
      const sx = ((s * 97) % width);
      const sy = ((s * 43) % (height * 0.45));
      const tw = 0.35 + 0.65 * Math.sin(elapsed * 2.4 + s);
      ctx.fillStyle = `rgba(255,255,255,${tw * 0.85})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(-camX, 0);

    const worldEnd = startWidth + (mults.length + 2) * laneWidth;

    // Silhouetted spooky graveyard hills + wooden crooked fence posts
    ctx.fillStyle = '#0c2344';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.56);
    for (let hx = 0; hx <= worldEnd; hx += 120) {
      ctx.quadraticCurveTo(hx + 60, height * 0.46 + (hx % 240 === 0 ? -14 : 10), hx + 120, height * 0.56);
    }
    ctx.lineTo(worldEnd, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Crooked graveyard stone fence posts
    for (let fx = 20; fx < worldEnd; fx += 58) {
      if (fx < camX - 70 || fx > camX + width + 70) continue;
      ctx.save();
      ctx.translate(fx, height * 0.55);
      ctx.rotate(Math.sin(fx) * 0.08);
      ctx.fillStyle = '#476478';
      ctx.strokeStyle = '#1e3547';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, 20);
      ctx.lineTo(-10, -18);
      ctx.lineTo(0, -26);
      ctx.lineTo(10, -18);
      ctx.lineTo(11, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Grassy graveyard lawn + dirt walkway path
    ctx.fillStyle = '#115862';
    ctx.fillRect(0, height * 0.57, worldEnd, height * 0.43);
    ctx.fillStyle = '#3c4d63';
    ctx.fillRect(0, height * 0.72, worldEnd, height * 0.16);

    // Smiling Sunflower at Start Zone (Exact Screenshot 114115!)
    ctx.save();
    ctx.translate(startWidth * 0.34, height * 0.64);
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(0, -4);
    ctx.stroke();
    for (let a = 0; a < 10; a++) {
      ctx.save();
      ctx.rotate((a / 10) * Math.PI * 2 + Math.sin(elapsed * 2) * 0.05);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -20, 7, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#a16207';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(-5, -3, 2.5, 0, Math.PI * 2);
    ctx.arc(5, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 6, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.restore();

    // Tombstone lanes + Lurking Green Zombies
    for (let i = 0; i < mults.length; i++) {
      const cx = laneCenterX(i);
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isCrashedHere = cStep === i;
      const zHazard: LaneHazardPhase =
        isPassed || isCurrentSafe ? 'safe' : isCrashedHere ? 'danger' : getLaneHazard(i);

      // Glowing eerie emerald aura behind cleared/active gravestone (or crimson warning during zombie lunge!)
      if (isCurrentSafe || isPassed || zHazard === 'danger') {
        const aura = ctx.createRadialGradient(cx, height * 0.65, 8, cx, height * 0.65, 68);
        if (zHazard === 'danger') {
          aura.addColorStop(0, 'rgba(239,68,68,0.58)');
          aura.addColorStop(1, 'rgba(239,68,68,0)');
        } else {
          aura.addColorStop(0, 'rgba(74,222,128,0.65)');
          aura.addColorStop(1, 'rgba(74,222,128,0)');
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, height * 0.65, 68, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mossy Stone Tombstone
      ctx.save();
      ctx.translate(cx, height * 0.68);
      ctx.fillStyle = isCurrentSafe || isPassed ? '#3f7d76' : zHazard === 'danger' ? '#7f1d1d' : '#586d7e';
      ctx.strokeStyle =
        isCurrentSafe || isPassed
          ? '#86efac'
          : zHazard === 'danger'
          ? '#f87171'
          : zHazard === 'warning'
          ? '#fde047'
          : '#324454';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-42, 34);
      ctx.lineTo(-42, -32);
      ctx.arc(0, -32, 42, Math.PI, 0);
      ctx.lineTo(42, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Slime drip on tombstone
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(24, -46, 5, 0, Math.PI * 2);
      ctx.arc(30, -36, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Multiplier label on tombstone
      ctx.fillStyle = isCurrentSafe || isPassed || zHazard === 'danger' ? '#ffffff' : '#0f172a';
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtMult(mults[i]), 0, -28);
      ctx.restore();

      // Lurking Green Zombie on upcoming & crashed tombstones (telegraphed safe -> warning -> lunging!)
      if ((!isPassed && !isCurrentSafe) || isCrashedHere) {
        const zBob = Math.sin(elapsed * (zHazard === 'danger' ? 14 : 4.5) + i) * 3;
        const lungeX = isCrashedHere || zHazard === 'danger' ? -22 : zHazard === 'warning' ? -6 : 16;
        const lungeScale = zHazard === 'danger' || isCrashedHere ? 1.12 : 0.94;
        ctx.save();
        ctx.translate(cx + lungeX, height * 0.77 + zBob);
        ctx.scale(lungeScale, lungeScale);
        // Torn brown pants & legs
        ctx.fillStyle = '#854d0e';
        ctx.strokeStyle = '#3f2e05';
        ctx.lineWidth = 2;
        rRect(ctx, -14, 14, 11, 18, 3);
        ctx.fill();
        ctx.stroke();
        rRect(ctx, 4, 14, 11, 18, 3);
        ctx.fill();
        ctx.stroke();
        // Torn light-blue shirt
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0c4a6e';
        rRect(ctx, -17, -6, 34, 24, 6);
        ctx.fill();
        ctx.stroke();
        // Reaching zombie arms (shoot forward when lunging!)
        ctx.strokeStyle = '#65a30d';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, 2);
        const armReach = zHazard === 'danger' || isCrashedHere ? -42 : zHazard === 'warning' ? -30 : -22;
        ctx.lineTo(armReach, (zHazard === 'warning' ? -12 : -2) + Math.sin(elapsed * 8 + i) * 4);
        ctx.stroke();
        // Big cartoon green zombie head
        ctx.fillStyle = '#84cc16';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, -24, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glowing yellow/crimson eyes
        ctx.fillStyle = zHazard === 'danger' ? '#ef4444' : zHazard === 'warning' ? '#fb923c' : '#fef08a';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-8, -26, 7.5, 0, Math.PI * 2);
        ctx.arc(9, -26, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-9, -26, 2.5, 0, Math.PI * 2);
        ctx.arc(8, -26, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Crooked toothy mouth
        rRect(ctx, -11, -13, 22, zHazard === 'danger' ? 12 : 9, 3);
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-7, -13, 5, 4);
        ctx.fillRect(2, -13, 5, 4);
        ctx.restore();
      }
    }

    // Purple spotted foreground mushroom
    ctx.save();
    ctx.translate(startWidth + 40, height * 0.92);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-5, 0, 10, 14);
    ctx.fillStyle = '#9333ea';
    ctx.beginPath();
    ctx.arc(0, 2, 14, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.arc(-5, -4, 2.5, 0, Math.PI * 2);
    ctx.arc(4, -6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Flower-Bonnet Overalls Hero Chicken
    drawCostumedChicken(
      ctx,
      heroX,
      height * 0.77,
      'zombies',
      Math.sin(elapsed * 4) * 2.2,
      hopArc,
      curPhase === 'crashed',
      1 + landSquash,
      1 - landSquash
    );

    if (curPhase === 'crashed') {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.77, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 4. CHICKEN ROAD VEGAS (Midnight Strip, Red Carpet, Gold Stars, Limos & Elvis Chicken!)
  // --------------------------------------------------------------------------
  if (variant === 'vegas') {
    ctx.fillStyle = '#2f3257';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, 0);

    const worldEnd = startWidth + (mults.length + 2) * laneWidth;

    // Left Vegas Boulevard Sidewalk + Palm Trees + Pink Neon "GO TO ->" Sign
    ctx.fillStyle = '#4e4c78';
    ctx.fillRect(0, 0, startWidth, height);
    ctx.fillStyle = '#6d6b99';
    ctx.fillRect(startWidth - 12, 0, 12, height);

    // Horizontal VIP Red Carpet Runway across entire road (Exact Screenshot 114246!)
    const carpetY = height * 0.54;
    const carpetH = 98;
    ctx.fillStyle = '#be123c';
    ctx.fillRect(0, carpetY - carpetH / 2, worldEnd, carpetH);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, carpetY - carpetH / 2, worldEnd, 5);
    ctx.fillRect(0, carpetY + carpetH / 2 - 5, worldEnd, 5);

    // Palm tree fronds on left sidewalk
    const drawPalm = (px: number, py: number) => {
      ctx.save();
      ctx.translate(px, py);
      for (let f = 0; f < 6; f++) {
        ctx.save();
        ctx.rotate((f / 6) * Math.PI * 2 + Math.sin(elapsed * 1.4) * 0.04);
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(24, 0, 26, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    drawPalm(42, height * 0.32);
    drawPalm(48, height * 0.85);

    // Pink Neon "GO TO ->" sign
    ctx.save();
    ctx.translate(46, height * 0.44);
    rRect(ctx, -28, -28, 56, 56, 12);
    ctx.fillStyle = '#9d174d';
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO', 0, -6);
    ctx.fillText('TO →', 0, 12);
    ctx.restore();

    // Lanes, Gold Star Multiplier Badges, Velvet Rope Barriers & Spotlights
    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      // Dashed white lane divider
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let dy = 12; dy < height; dy += 36) {
        ctx.fillRect(lx + laneWidth - 3, dy, 6, 18);
      }

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isNextTarget = curPhase === 'playing' && i === activeStep + 1;

      // Danger shimmer on next lane when limo is approaching crossing zone
      if (isNextTarget && isNextLaneCarDanger) {
        ctx.fillStyle = 'rgba(239,68,68,0.2)';
        ctx.fillRect(lx + 4, 0, laneWidth - 8, height);
      }

      // Spotlight beam + Gold Stanchion Velvet Rope on cleared lanes!
      if (isPassed || isCurrentSafe) {
        const beam = ctx.createLinearGradient(cx, 0, cx, carpetY);
        beam.addColorStop(0, 'rgba(125,211,252,0.34)');
        beam.addColorStop(1, 'rgba(125,211,252,0.06)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(cx - 26, 0);
        ctx.lineTo(cx + 26, 0);
        ctx.lineTo(cx + 52, carpetY);
        ctx.lineTo(cx - 52, carpetY);
        ctx.closePath();
        ctx.fill();

        const dropP = barrierDrops.get(i) ?? 1;
        const yOff = (1 - Math.min(1, dropP)) * -50;
        ctx.save();
        ctx.translate(cx, carpetY - 62 + yOff);
        // Red velvet rope dipping between two golden posts
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-40, -6);
        ctx.quadraticCurveTo(0, 12, 40, -6);
        ctx.stroke();
        // Gold stanchion posts
        [-40, 40].forEach((px) => {
          ctx.fillStyle = '#ca8a04';
          ctx.fillRect(px - 4, -10, 8, 28);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(px, -12, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px, 19, 10, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // Crisp white multiplier text above carpet
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fmtMult(mults[i]), cx, carpetY - 26);
      } else {
        // Golden 5-Point Hollywood Star Multiplier Badge on upcoming carpet lanes!
        ctx.save();
        ctx.translate(cx, carpetY);
        const sGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, 48);
        if (isNextTarget && isNextLaneCarDanger) {
          sGrad.addColorStop(0, '#fecaca');
          sGrad.addColorStop(0.55, '#ef4444');
          sGrad.addColorStop(1, '#991b1b');
        } else {
          sGrad.addColorStop(0, '#fef08a');
          sGrad.addColorStop(0.55, '#f59e0b');
          sGrad.addColorStop(1, '#c2410c');
        }
        ctx.fillStyle = sGrad;
        ctx.strokeStyle = isNextTarget ? (isNextLaneCarDanger ? '#fca5a5' : '#4ade80') : '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? 48 : 24;
          const a = (k * Math.PI) / 5 - Math.PI / 2;
          const sx = Math.cos(a) * r;
          const sy = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 3;
        ctx.font = '900 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText(fmtMult(mults[i]), 0, 2);
        ctx.fillText(fmtMult(mults[i]), 0, 2);
        ctx.restore();
      }
    }

    // White Stretch Limousines cruising Vegas Strip (physics owned by ChickenRoadCanvasGame)
    for (const car of cars) {
      const cx = laneCenterX(car.laneIdx);
      if (cx > camX - 120 && cx < camX + width + 120 && car.y > -180 && car.y < height + 180) {
        drawSpecialVehicle(
          ctx,
          cx,
          car.y,
          'limo',
          elapsed,
          car.stoppedAtBarrier,
          car.crashed,
          car.skidStartY
        );
      }
    }

    // Elvis Chicken Hero!
    drawCostumedChicken(
      ctx,
      heroX,
      carpetY,
      'vegas',
      Math.sin(elapsed * 4.4) * 2.4,
      hopArc,
      curPhase === 'crashed',
      1 + landSquash,
      1 - landSquash
    );

    if (curPhase === 'crashed') {
      drawAccidentBurstAndStars(ctx, heroX, carpetY, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 5. CHICKEN ROAD GOLD (Sepia London Cobblestone, Red Phone Booth, Gold Coin Manholes, Vintage Car)
  // --------------------------------------------------------------------------
  if (variant === 'gold') {
    ctx.fillStyle = '#6d5e4d';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, 0);

    const worldEnd = startWidth + (mults.length + 2) * laneWidth;

    // Subtle cobblestone ellipses across road
    ctx.fillStyle = 'rgba(54,43,33,0.34)';
    for (let cx0 = startWidth; cx0 < worldEnd; cx0 += 32) {
      if (cx0 < camX - 40 || cx0 > camX + width + 40) continue;
      for (let cy0 = 10; cy0 < height; cy0 += 26) {
        const ox = (Math.floor(cy0 / 26) % 2) * 14;
        ctx.beginPath();
        ctx.ellipse(cx0 + ox, cy0, 11, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Vintage Brick Sidewalk + Glowing Streetlamp + Red British Phone Booth (Exact Screenshot 114332!)
    ctx.fillStyle = '#b49876';
    ctx.fillRect(0, 0, startWidth, height);
    ctx.fillStyle = '#d1b99a';
    ctx.fillRect(startWidth - 12, 0, 12, height);
    ctx.strokeStyle = 'rgba(110,88,63,0.35)';
    ctx.lineWidth = 1.6;
    for (let by = 20; by < height; by += 24) {
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(startWidth - 12, by);
      ctx.stroke();
    }
    // Red Telephone Booth
    rRect(ctx, 8, height * 0.34, 62, 132, 10);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(18, height * 0.34 + 18, 42, 68);
    // Warm Streetlamp above booth
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(20, height * 0.22);
    ctx.lineTo(78, height * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(78, height * 0.25, 11, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      ctx.fillStyle = 'rgba(245,234,218,0.75)';
      for (let dy = 12; dy < height; dy += 36) {
        ctx.fillRect(lx + laneWidth - 3, dy, 6, 18);
      }

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isNextTarget = curPhase === 'playing' && i === activeStep + 1;

      if (isNextTarget && isNextLaneCarDanger) {
        ctx.fillStyle = 'rgba(239,68,68,0.18)';
        ctx.fillRect(lx + 4, 0, laneWidth - 8, height);
      }

      if (!isPassed && !isCurrentSafe) {
        // Ornate Gold Coin Manhole Cover (Exact Screenshot 114332!)
        ctx.save();
        ctx.translate(cx, height * 0.56);
        const cg = ctx.createRadialGradient(-10, -10, 6, 0, 0, 48);
        if (isNextTarget && isNextLaneCarDanger) {
          cg.addColorStop(0, '#fca5a5');
          cg.addColorStop(0.55, '#b91c1c');
          cg.addColorStop(1, '#450a0a');
        } else {
          cg.addColorStop(0, '#fde68a');
          cg.addColorStop(0.55, '#a17436');
          cg.addColorStop(1, '#5c411d');
        }
        ctx.fillStyle = cg;
        ctx.strokeStyle = isNextTarget ? (isNextLaneCarDanger ? '#f87171' : '#4ade80') : '#451a03';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtMult(mults[i]), 0, 1);
        ctx.restore();
      } else {
        // Sepia Gold Striped Wooden Barrier + Gold Pointer Multiplier Badge
        const dropP = barrierDrops.get(i) ?? 1;
        const yOff = (1 - Math.min(1, dropP)) * -55;
        ctx.save();
        ctx.translate(cx, height * 0.34 + yOff);
        rRect(ctx, -46, -14, 92, 26, 5);
        ctx.fillStyle = '#ca8a04';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 3;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5c411d';
        for (let sx = -40; sx < 44; sx += 22) {
          ctx.beginPath();
          ctx.moveTo(sx, -13);
          ctx.lineTo(sx + 10, -13);
          ctx.lineTo(sx, 12);
          ctx.lineTo(sx - 10, 12);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        const badgeY = height * 0.78;
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(cx, badgeY - 24);
        ctx.lineTo(cx - 10, badgeY - 14);
        ctx.lineTo(cx + 10, badgeY - 14);
        ctx.closePath();
        ctx.fill();
        rRect(ctx, cx - 44, badgeY - 15, 88, 34, 8);
        ctx.fillStyle = '#a16207';
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 17px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtMult(mults[i]), cx, badgeY + 2);
      }
    }

    // Vintage Red London Cars (physics owned by ChickenRoadCanvasGame)
    for (const car of cars) {
      const cx = laneCenterX(car.laneIdx);
      if (cx > camX - 120 && cx < camX + width + 120 && car.y > -150 && car.y < height + 150) {
        drawSpecialVehicle(
          ctx,
          cx,
          car.y,
          'vintage_red',
          elapsed,
          car.stoppedAtBarrier,
          car.crashed,
          car.skidStartY
        );
      }
    }

    // Gentleman Top-Hat Cane Chicken!
    drawCostumedChicken(
      ctx,
      heroX,
      height * 0.56,
      'gold',
      Math.sin(elapsed * 4) * 2.2,
      hopArc,
      curPhase === 'crashed',
      1 + landSquash,
      1 - landSquash
    );

    if (curPhase === 'crashed') {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.56, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 6. CHICKEN ROAD RACE (F1 Circuit, Overhead Red Start Gantry, LED Pit-Boards, Tires & F1 Cars!)
  // --------------------------------------------------------------------------
  if (variant === 'race') {
    ctx.fillStyle = '#7c7e85';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, 0);

    // Pit lane on left with yellow directional arrows & Red/White/Blue F1 Track Curbs!
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, startWidth, height);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(startWidth - 42, 40, 8, height - 80);
    for (let cy = 0; cy < height; cy += 36) {
      ctx.fillStyle = cy % 108 === 0 ? '#ef4444' : cy % 108 === 36 ? '#ffffff' : '#2563eb';
      ctx.fillRect(startWidth - 16, cy, 16, 36);
    }

    // Track lanes, digital LED boards, grid brackets & stacked racing tires
    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      ctx.fillStyle = i % 2 === 0 ? '#7c7e85' : '#75777e';
      ctx.fillRect(lx, 0, laneWidth, height);

      // Tire rubber skid streaks down center of lane
      ctx.fillStyle = 'rgba(0,0,0,0.09)';
      ctx.fillRect(cx - 26, 0, 14, height);
      ctx.fillRect(cx + 12, 0, 14, height);

      // Crisp solid white track lane line
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillRect(lx + laneWidth - 2, 0, 3, height);

      // White painted F1 starting grid U-bracket
      const gridY = height * 0.68;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 42, gridY - 14);
      ctx.lineTo(cx - 42, gridY + 12);
      ctx.lineTo(cx + 42, gridY + 12);
      ctx.lineTo(cx + 42, gridY - 14);
      ctx.stroke();

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isNextTarget = curPhase === 'playing' && i === activeStep + 1;

      if (isNextTarget && isNextLaneCarDanger) {
        ctx.fillStyle = 'rgba(239,68,68,0.2)';
        ctx.fillRect(lx + 4, 0, laneWidth - 8, height);
      }

      // Overhead F1 Starting Gantry Light Pods on lane 0 & 1 (Exact Screenshot 114403!)
      if (i === 0) {
        ctx.save();
        ctx.fillStyle = '#334155';
        rRect(ctx, lx - 10, height * 0.14, laneWidth * 1.85, 22, 5);
        ctx.fill();
        for (let pod = 0; pod < 5; pod++) {
          const px = lx + 12 + pod * 44;
          rRect(ctx, px, height * 0.18, 32, 46, 6);
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
          // Glowing red F1 start lights
          ctx.fillStyle = pod >= 2 ? '#ef4444' : '#334155';
          ctx.beginPath();
          ctx.arc(px + 16, height * 0.18 + 14, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(px + 16, height * 0.18 + 34, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Stacked Red & Silver Racing Tire Barrier protecting cleared lanes!
      if (isPassed || isCurrentSafe) {
        const dropP = barrierDrops.get(i) ?? 1;
        const yOff = (1 - Math.min(1, dropP)) * -48;
        ctx.save();
        ctx.translate(cx, height * 0.48 + yOff);
        // Left red tire stack
        for (let t = 2; t >= 0; t--) {
          ctx.fillStyle = '#b91c1c';
          ctx.strokeStyle = '#450a0a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(-22, t * 7, 22, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Right gray tire stack
        for (let t = 2; t >= 0; t--) {
          ctx.fillStyle = '#94a3b8';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(22, t * 7, 22, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Sleek Digital LED Multiplier Board above every lane (Lime-Green cleared, Red warning, Cyan ahead!)
      const ledY = height * 0.35;
      rRect(ctx, cx - 48, ledY - 19, 96, 38, 7);
      ctx.fillStyle = '#0b141c';
      ctx.strokeStyle =
        isPassed || isCurrentSafe
          ? '#a3e635'
          : isNextTarget && isNextLaneCarDanger
          ? '#f87171'
          : isNextTarget
          ? '#4ade80'
          : '#cbd5e1';
      ctx.lineWidth = 2.8;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle =
        isPassed || isCurrentSafe
          ? '#a3e635'
          : isNextTarget && isNextLaneCarDanger
          ? '#f87171'
          : '#38bdf8';
      ctx.font = '900 19px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtMult(mults[i], true), cx, ledY + 1);
    }

    // Speeding Formula 1 Cars (physics owned by ChickenRoadCanvasGame)
    for (const car of cars) {
      const cx = laneCenterX(car.laneIdx);
      if (cx > camX - 120 && cx < camX + width + 120 && car.y > -160 && car.y < height + 160) {
        drawSpecialVehicle(
          ctx,
          cx,
          car.y,
          car.laneIdx % 2 === 0 ? 'f1_red' : 'f1_blue',
          elapsed,
          car.stoppedAtBarrier,
          car.crashed,
          car.skidStartY
        );
      }
    }

    // F1 Helmet Chicken Hero!
    drawCostumedChicken(
      ctx,
      heroX,
      height * 0.63,
      'race',
      Math.sin(elapsed * 5) * 2,
      hopArc,
      curPhase === 'crashed',
      1 + landSquash,
      1 - landSquash
    );

    if (curPhase === 'crashed') {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.63, elapsed, accidentAge);
    }

    ctx.restore();
    return;
  }

  // --------------------------------------------------------------------------
  // 7. RABBIT ROAD (Golden Carrot Farm, Soil Beds, WR BET Signs, Carrots -> Gold Coins & Farmer Hand!)
  // --------------------------------------------------------------------------
  if (variant === 'rabbit') {
    const farmGrad = ctx.createLinearGradient(0, 0, 0, height);
    farmGrad.addColorStop(0, '#c67d0b');
    farmGrad.addColorStop(1, '#9a5b05');
    ctx.fillStyle = farmGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, 0);

    // Start grass & soil ledge
    rRect(ctx, 14, 18, startWidth - 28, height - 30, 26);
    ctx.fillStyle = '#7c3f16';
    ctx.strokeStyle = '#a15b12';
    ctx.lineWidth = 4;
    ctx.fill();
    ctx.stroke();

    // Soil beds per lane
    for (let i = 0; i < mults.length; i++) {
      const lx = startWidth + i * laneWidth;
      const cx = lx + laneWidth * 0.5;
      if (cx < camX - laneWidth || cx > camX + width + laneWidth) continue;

      // Rich brown rounded soil bed
      rRect(ctx, lx + 9, 18, laneWidth - 18, height - 30, 24);
      ctx.fillStyle = '#7a3d15';
      ctx.strokeStyle = '#a86512';
      ctx.lineWidth = 4;
      ctx.fill();
      ctx.stroke();

      // Dark dirt pebbles & green carrot tufts
      ctx.fillStyle = 'rgba(69,26,3,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 24, height * 0.24, 11, 6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, height * 0.34, 9, 5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx - 18, height * 0.88, 12, 6, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Decorative leafy sprout top of bed
      ctx.fillStyle = '#4d7c0f';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.16);
      ctx.lineTo(cx - 12, height * 0.11);
      ctx.lineTo(cx - 4, height * 0.14);
      ctx.lineTo(cx, height * 0.09);
      ctx.lineTo(cx + 4, height * 0.14);
      ctx.lineTo(cx + 12, height * 0.11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wooden "WR BET" farm signpost across middle of bed (Exact Screenshot 114456!)
      const signY = height * 0.44;
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      rRect(ctx, cx - 50, signY - 14, 10, 34, 4);
      ctx.fill();
      ctx.stroke();
      rRect(ctx, cx + 40, signY - 14, 10, 34, 4);
      ctx.fill();
      ctx.stroke();
      rRect(ctx, cx - 44, signY - 10, 88, 24, 5);
      ctx.fillStyle = '#b4692c';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SUPPER', cx, signY + 2);

      const isPassed = activeStep > i && cStep !== i;
      const isCurrentSafe = activeStep === i && cStep !== i;
      const isCrashedHere = cStep === i;
      const rHazard: LaneHazardPhase =
        isPassed || isCurrentSafe ? 'safe' : isCrashedHere ? 'danger' : getLaneHazard(i);
      const itemY = height * 0.62;

      // Live farmer burrow shake warning / hand ambush preview on upcoming rabbit lanes!
      if (!isPassed && !isCurrentSafe && !isCrashedHere && (rHazard === 'warning' || rHazard === 'danger')) {
        ctx.save();
        ctx.translate(cx, itemY - 40);
        // Dark dirt burrow hole opening up
        ctx.fillStyle = '#3b1d0a';
        ctx.beginPath();
        ctx.ellipse(0, 0, rHazard === 'danger' ? 28 : 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        if (rHazard === 'warning') {
          // Trembling warning dirt puffs
          ctx.fillStyle = 'rgba(253,224,71,0.75)';
          const jitter = Math.sin(elapsed * 28 + i) * 4;
          ctx.beginPath();
          ctx.arc(-14 + jitter, -6, 6, 0, Math.PI * 2);
          ctx.arc(14 - jitter, -8, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Active farmer hand grabbing out of burrow!
          ctx.fillStyle = '#ea580c';
          ctx.strokeStyle = '#7c2d12';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-16, -2);
          ctx.quadraticCurveTo(-4, -34, 18, -2);
          ctx.lineTo(14, 24);
          ctx.lineTo(-12, 24);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      if (isPassed) {
        // Gleaming Golden Carrot Coin once harvested! (Exact Screenshot 114456!)
        ctx.save();
        ctx.translate(cx, itemY);
        const cg = ctx.createRadialGradient(-10, -10, 5, 0, 0, 38);
        cg.addColorStop(0, '#fef9c3');
        cg.addColorStop(0.55, '#facc15');
        cg.addColorStop(1, '#ca8a04');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Embossed carrot inside gold coin
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-10, 14);
        ctx.lineTo(14, -4);
        ctx.lineTo(4, -14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (!isCurrentSafe && cStep !== i) {
        // Plump Orange Carrot sprouting from garden soil!
        ctx.save();
        ctx.translate(cx, itemY + Math.sin(elapsed * 2.5 + i) * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 22, 22, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Green leafy carrot stalks
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2;
        [-12, 0, 12].forEach((ox, idx) => {
          ctx.beginPath();
          ctx.ellipse(ox, -16 - (idx === 1 ? 4 : 0), 7, 17, ox * 0.03, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        // Plump orange carrot top peeking out of soil
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 2.6;
        rRect(ctx, -20, -4, 40, 26, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Wooden Multiplier Stake Sign below every lane (Exact Screenshot 114456!)
      const stakeY = height * 0.81;
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 7, stakeY + 12, 14, 18);
      ctx.strokeRect(cx - 7, stakeY + 12, 14, 18);
      rRect(ctx, cx - 44, stakeY - 15, 88, 30, 6);
      ctx.fillStyle = isCurrentSafe || isPassed ? '#d97706' : rHazard === 'danger' ? '#b91c1c' : '#b45309';
      ctx.fill();
      ctx.strokeStyle = isCurrentSafe ? '#fef08a' : rHazard === 'danger' ? '#fca5a5' : '#451a03';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtMult(mults[i]), cx, stakeY);
    }

    // White Cartoon Rabbit Hero!
    drawCartoonRabbit(
      ctx,
      heroX,
      height * 0.59,
      Math.sin(elapsed * 4.2) * 2.4,
      hopArc,
      curPhase === 'crashed',
      elapsed,
      1 + landSquash,
      1 - landSquash
    );

    if (curPhase === 'crashed') {
      drawAccidentBurstAndStars(ctx, heroX, height * 0.59, elapsed, accidentAge);
    }

    ctx.restore();
  }
}
