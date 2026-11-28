/**
 * Shared Spin Casino Payout & Win-Ratio Calibration Engine.
 *
 * Rules enforced across all spin / slot casino games:
 * - No Free Spins / No Free Games anywhere.
 * - Win frequency is strictly controlled by Admin `winRatio` (0%–100%, default 50%).
 * - Normal wins stay up to 2.0× bet (0.5× – 2.0×).
 * - Wins above 5× (5.0× – 8.0×) are very rare: ~1 in 30 spins (~3.33% of spins).
 */

export type SpinOutcomeTier = 'loss' | 'small' | 'two_x' | 'five_x_plus';

export interface SpinCasinoOutcome {
  isWin: boolean;
  tier: SpinOutcomeTier;
  targetMult: number;
  maxMult: number;
}

const SMALL_MULTS = [0.5, 0.65, 0.8, 1.0, 1.2, 1.35, 1.45];
const TWO_X_MULTS = [1.55, 1.7, 1.85, 2.0, 2.0];
const RARE_5X_PLUS_MULTS = [5.2, 5.5, 6.0, 6.5, 7.5, 8.0];

export function clampWinRatio(winRatio?: number): number {
  if (typeof winRatio !== 'number' || !Number.isFinite(winRatio)) return 50;
  return Math.max(0, Math.min(100, Math.round(winRatio)));
}

export function rollSpinCasinoOutcome(winRatio = 50): SpinCasinoOutcome {
  const ratio = clampWinRatio(winRatio);
  if (ratio <= 0) {
    return { isWin: false, tier: 'loss', targetMult: 0, maxMult: 0 };
  }

  const pWin = ratio / 100;
  const u = Math.random();
  if (u >= pWin) {
    return { isWin: false, tier: 'loss', targetMult: 0, maxMult: 0 };
  }

  // Rare >5x chance: ~1 in 30 total spins (3.33%) at >=50% winRatio, scaled down proportionally at lower ratios
  const pRareTotal = Math.min(1 / 30, (1 / 30) * (pWin / 0.5), pWin * 0.12);
  const pRareGivenWin = pRareTotal / pWin;

  const w = Math.random();
  if (w < pRareGivenWin) {
    const mult = RARE_5X_PLUS_MULTS[Math.floor(Math.random() * RARE_5X_PLUS_MULTS.length)];
    return {
      isWin: true,
      tier: 'five_x_plus',
      targetMult: mult,
      maxMult: 8.0,
    };
  }

  if (w < pRareGivenWin + (1 - pRareGivenWin) * 0.62) {
    const mult = SMALL_MULTS[Math.floor(Math.random() * SMALL_MULTS.length)];
    return {
      isWin: true,
      tier: 'small',
      targetMult: mult,
      maxMult: 1.5,
    };
  }

  const mult = TWO_X_MULTS[Math.floor(Math.random() * TWO_X_MULTS.length)];
  return {
    isWin: true,
    tier: 'two_x',
    targetMult: mult,
    maxMult: 2.0,
  };
}

export function roundWin(amount: number): number {
  return Math.round(Math.max(0, amount) * 100) / 100;
}

/**
 * Calibrates any raw calculated slot win to strictly respect the rolled tier:
 * - loss: always 0
 * - small / two_x: strictly capped <= 2.0× bet
 * - five_x_plus: rare ~1 in 30 spins big win between 5.2× and 8.0× bet
 */
export function calibrateSpinWin(rawWin: number, bet: number, outcome: SpinCasinoOutcome): number {
  if (!outcome.isWin || outcome.tier === 'loss' || bet <= 0) return 0;

  if (outcome.tier === 'five_x_plus') {
    const target = roundWin(bet * outcome.targetMult);
    if (rawWin >= bet * 5.0 && rawWin <= bet * 8.5) {
      return roundWin(rawWin);
    }
    return target;
  }

  const ceiling = roundWin(bet * outcome.maxMult);
  const target = roundWin(bet * outcome.targetMult);
  if (rawWin <= 0) return target;
  if (rawWin > ceiling) return target;
  return roundWin(rawWin);
}
