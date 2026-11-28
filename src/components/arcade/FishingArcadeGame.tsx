import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Fish, Trophy } from 'lucide-react';
import type { CatalogGame } from '../../data/providerGamesCatalog';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';

interface FishingArcadeGameProps {
  game: CatalogGame;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

interface FishSpec {
  name: string;
  emoji: string;
  mult: number;
  radius: number;
  speed: number;
  baseCatchRate: number;
  color: string;
}

interface ActiveFish {
  id: number;
  spec: FishSpec;
  x: number;
  y: number;
  dir: 1 | -1;
  wobblePhase: number;
  hitFlash: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stake: number;
}

interface FloatingPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const FISH_SPECS: FishSpec[] = [
  { name: 'Clownfish', emoji: '🐠', mult: 2, radius: 22, speed: 1.5, baseCatchRate: 0.44, color: '#FB923C' },
  { name: 'Blue Tang', emoji: '🐟', mult: 4, radius: 24, speed: 1.85, baseCatchRate: 0.28, color: '#38BDF8' },
  { name: 'Pufferfish', emoji: '🐡', mult: 6, radius: 25, speed: 1.25, baseCatchRate: 0.21, color: '#FACC15' },
  { name: 'Sea Turtle', emoji: '🐢', mult: 10, radius: 28, speed: 1.0, baseCatchRate: 0.14, color: '#4ADE80' },
  { name: 'Octopus', emoji: '🐙', mult: 15, radius: 29, speed: 1.4, baseCatchRate: 0.1, color: '#F472B6' },
  { name: 'Golden Tuna', emoji: '🐋', mult: 25, radius: 34, speed: 1.3, baseCatchRate: 0.065, color: '#FDE047' },
  { name: 'King Shark', emoji: '🦈', mult: 50, radius: 38, speed: 1.65, baseCatchRate: 0.035, color: '#60A5FA' },
];

const BULLET_STAKES = [5, 10, 20, 50, 100, 250, 500];

export const FishingArcadeGame: React.FC<FishingArcadeGameProps> = ({
  game,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bulletStake, setBulletStake] = useState<number>(10);
  const [sessionWon, setSessionWon] = useState<number>(0);
  const [lastCatchText, setLastCatchText] = useState<string>('Tap anywhere in the ocean to fire plasma nets!');
  const [error, setError] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fishesRef = useRef<ActiveFish[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const popsRef = useRef<FloatingPop[]>([]);
  const turretAngleRef = useRef<number>(-Math.PI / 2);
  const nextFishIdRef = useRef<number>(1);
  const firingLockRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const winRatioRef = useRef<number>(winRatio);
  const walletUpdatedRef = useRef(onWalletUpdated);

  useEffect(() => {
    winRatioRef.current = winRatio;
  }, [winRatio]);

  useEffect(() => {
    walletUpdatedRef.current = onWalletUpdated;
  }, [onWalletUpdated]);

  const spawnFish = useCallback((width: number, height: number, randomX = false): ActiveFish => {
    const roll = Math.random();
    const spec =
      roll < 0.34
        ? FISH_SPECS[0]
        : roll < 0.58
        ? FISH_SPECS[1]
        : roll < 0.74
        ? FISH_SPECS[2]
        : roll < 0.85
        ? FISH_SPECS[3]
        : roll < 0.92
        ? FISH_SPECS[4]
        : roll < 0.97
        ? FISH_SPECS[5]
        : FISH_SPECS[6];
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const x = randomX ? 40 + Math.random() * (width - 80) : dir === 1 ? -45 : width + 45;
    const y = 52 + Math.random() * Math.max(120, height - 155);
    return {
      id: nextFishIdRef.current++,
      spec,
      x,
      y,
      dir,
      wobblePhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 680;
    const H = 410;
    canvas.width = W;
    canvas.height = H;

    // Seed initial school of fish
    fishesRef.current = Array.from({ length: 13 }, () => spawnFish(W, H, true));

    let rafId = 0;
    let tick = 0;

    const loop = () => {
      if (!mountedRef.current) return;
      tick += 1;

      // Deep ocean blue gradient background
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#072247');
      grad.addColorStop(0.55, '#093463');
      grad.addColorStop(1, '#041229');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Soft sun rays from water surface
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const rayX = 95 + i * 165 + Math.sin(tick * 0.015 + i) * 18;
        const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 40, H * 0.78);
        rayGrad.addColorStop(0, 'rgba(56, 189, 248, 0.13)');
        rayGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(rayX - 24, 0);
        ctx.lineTo(rayX + 26, 0);
        ctx.lineTo(rayX + 90, H * 0.8);
        ctx.lineTo(rayX - 55, H * 0.8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Rising ambient bubbles
      ctx.fillStyle = 'rgba(186, 230, 253, 0.18)';
      for (let b = 0; b < 12; b++) {
        const bx = ((b * 61 + tick * 0.35) % W);
        const by = H - ((b * 43 + tick * 1.1) % H);
        ctx.beginPath();
        ctx.arc(bx, by, 2 + (b % 3), 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw fish
      const fishes = fishesRef.current;
      for (let i = fishes.length - 1; i >= 0; i--) {
        const f = fishes[i];
        f.x += f.dir * f.spec.speed;
        f.wobblePhase += 0.06;
        f.y += Math.sin(f.wobblePhase) * 0.45;
        if (f.hitFlash > 0) f.hitFlash -= 1;

        if ((f.dir === 1 && f.x > W + 70) || (f.dir === -1 && f.x < -70)) {
          fishes[i] = spawnFish(W, H, false);
          continue;
        }

        ctx.save();
        ctx.translate(f.x, f.y);
        // Subtle glow halo for rare fish
        if (f.spec.mult >= 15 || f.hitFlash > 0) {
          ctx.beginPath();
          ctx.arc(0, 0, f.spec.radius + 6, 0, Math.PI * 2);
          ctx.fillStyle =
            f.hitFlash > 0 ? 'rgba(251, 191, 36, 0.38)' : 'rgba(56, 189, 248, 0.16)';
          ctx.fill();
        }
        ctx.scale(f.dir === 1 ? -1 : 1, 1);
        ctx.font = `${Math.round(f.spec.radius * 1.45)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.spec.emoji, 0, 0);
        ctx.restore();

        // Multiplier tag beneath fish
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.spec.color;
        ctx.fillText(`${f.spec.mult}×`, f.x, f.y + f.spec.radius + 8);
      }

      // Update & draw plasma bullets
      const bullets = bulletsRef.current;
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;

        // Draw glowing plasma net shot
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#38BDF8';
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.restore();

        // Out of bounds
        if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
          bullets.splice(i, 1);
          continue;
        }

        // Check collision with fish
        let hitIdx = -1;
        for (let fi = 0; fi < fishes.length; fi++) {
          const f = fishes[fi];
          const dx = b.x - f.x;
          const dy = b.y - f.y;
          if (dx * dx + dy * dy <= (f.spec.radius + 8) * (f.spec.radius + 8)) {
            hitIdx = fi;
            break;
          }
        }

        if (hitIdx >= 0) {
          const hitFish = fishes[hitIdx];
          bullets.splice(i, 1);

          // Evaluate catch calibrated to admin winRatio
          const ratioBoost = Math.max(0.55, Math.min(1.5, winRatioRef.current / 50));
          const catchProb = Math.min(0.88, hitFish.spec.baseCatchRate * ratioBoost);
          const caught = Math.random() < catchProb;

          if (caught) {
            const payout = Math.round(b.stake * hitFish.spec.mult * 100) / 100;
            popsRef.current.push({
              x: hitFish.x,
              y: hitFish.y,
              text: `+${formatINR(payout)} (${hitFish.spec.mult}×)`,
              color: '#FDE047',
              life: 48,
            });
            fishes[hitIdx] = spawnFish(W, H, false);
            casinoAudio.playCoinRing();
            if (hitFish.spec.mult >= 10) casinoAudio.playWinFanfare();
            setSessionWon((prev) => Math.round((prev + payout) * 100) / 100);
            setLastCatchText(`Caught ${hitFish.spec.name} (${hitFish.spec.mult}×) · +${formatINR(payout)}!`);

            void arcadePayout(
              game.id,
              game.name,
              b.stake,
              payout,
              `Caught ${hitFish.spec.name} (${hitFish.spec.mult}×)`
            )
              .then((nextW) => {
                if (mountedRef.current) walletUpdatedRef.current(nextW);
              })
              .catch(() => {});
          } else {
            hitFish.hitFlash = 10;
            popsRef.current.push({
              x: hitFish.x,
              y: hitFish.y - 8,
              text: 'ESCAPED',
              color: '#94A3B8',
              life: 24,
            });
            casinoAudio.playPegTick(0.8);
          }
        }
      }

      // Floating catch popups
      const pops = popsRef.current;
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.y -= 1.05;
        p.life -= 1;
        if (p.life <= 0) {
          pops.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 20);
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      // Draw bottom center dual-plasma cannon turret
      const cx = W / 2;
      const cy = H - 14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(turretAngleRef.current + Math.PI / 2);
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-10, -40, 20, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, 24, Math.PI, 0);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      mountedRef.current = false;
      window.cancelAnimationFrame(rafId);
    };
  }, [game.id, game.name, spawnFish]);

  const handleCanvasFire = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (firingLockRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const tx = (e.clientX - rect.left) * scaleX;
    const ty = (e.clientY - rect.top) * scaleY;

    const cx = canvas.width / 2;
    const cy = canvas.height - 14;
    const angle = Math.atan2(ty - cy, tx - cx);
    turretAngleRef.current = Math.min(-0.18, Math.max(-Math.PI + 0.18, angle));

    firingLockRef.current = true;
    setError('');
    casinoAudio.unlock();
    casinoAudio.playCoinLaunch();

    try {
      const nextWallet = await arcadeWager(game.id, game.name, bulletStake);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      const speed = 10.5;
      bulletsRef.current.push({
        x: cx + Math.cos(turretAngleRef.current) * 34,
        y: cy + Math.sin(turretAngleRef.current) * 34,
        vx: Math.cos(turretAngleRef.current) * speed,
        vy: Math.sin(turretAngleRef.current) * speed,
        stake: bulletStake,
      });
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Insufficient balance to fire.');
      }
    } finally {
      window.setTimeout(() => {
        firingLockRef.current = false;
      }, 170);
    }
  };

  return (
    <ArcadeShell
      gameId={game.id}
      title={game.name}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-4 pt-3 pb-6 space-y-3.5">
        {/* Ocean Arena Canvas */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-800/60 overflow-hidden shadow-2xl">
          <div className="px-4 py-2.5 bg-[#081733] border-b border-blue-900/60 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Fish className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="font-bold text-white truncate">{lastCatchText}</span>
            </div>
            <span className="font-mono-num font-black text-amber-300 shrink-0 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              {formatINR(sessionWon)}
            </span>
          </div>

          <div className="relative select-none touch-none">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => void handleCanvasFire(e)}
              className="w-full h-auto block cursor-crosshair"
            />
            <div className="pointer-events-none absolute top-2.5 left-3 px-2.5 py-1 rounded-lg bg-[#071126]/80 border border-sky-500/35 text-[11px] font-bold text-sky-200 flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5" />
              <span>Tap Fish to Fire ({formatINR(bulletStake)}/shot)</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* Cannon Power Selector */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-900/60 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white">Cannon Bet Per Shot</span>
            <span className="font-mono-num text-sky-300 font-bold">
              Shark Jackpot: {formatINR(bulletStake * 50)}
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {BULLET_STAKES.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setBulletStake(amt);
                }}
                className={`min-h-[42px] rounded-xl font-mono-num text-xs font-black transition ${
                  bulletStake === amt
                    ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-lg shadow-blue-600/30'
                    : 'bg-[#071126] border border-blue-900/60 text-slate-300 hover:text-white'
                }`}
              >
                ₹{amt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </ArcadeShell>
  );
};
