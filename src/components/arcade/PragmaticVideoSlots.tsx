import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import type { PragmaticGameProps } from './PragmaticClassicCabinets';
import {
  GlossyCardLetter,
  PragmaticBetSheet,
  PragmaticBottomFooter,
  PragmaticRulesModal,
  PragmaticSpinCluster,
  PragmaticWinBanner,
  formatInr,
  getPpCellMotion,
} from './PragmaticSharedUi';

// ============================================================================
// 4. GENIE'S GEM BONANZA (6×5 Pay-Anywhere + Golden "?" Mystery Transform!)
// Exact Screenshots 014719 & 014728
// ============================================================================
type GenieGem =
  | 'RUBY'
  | 'AMETHYST'
  | 'EMERALD'
  | 'CITRINE'
  | 'SAPPHIRE'
  | 'SPADE'
  | 'HEART'
  | 'CLUB'
  | 'DIAMOND_G'
  | 'MYSTERY'
  | 'COIN';

interface GenieCell {
  sym: GenieGem;
  coinMult?: number;
}

const GENIE_PAY_GEMS: Exclude<GenieGem, 'MYSTERY' | 'COIN'>[] = [
  'RUBY',
  'AMETHYST',
  'EMERALD',
  'CITRINE',
  'SAPPHIRE',
  'SPADE',
  'HEART',
  'CLUB',
  'DIAMOND_G',
];

const GENIE_PAY_MULT: Record<Exclude<GenieGem, 'MYSTERY' | 'COIN'>, number> = {
  RUBY: 8,
  AMETHYST: 6,
  EMERALD: 4.5,
  CITRINE: 3.5,
  SAPPHIRE: 2.5,
  HEART: 1.6,
  SPADE: 1.2,
  CLUB: 1.0,
  DIAMOND_G: 0.8,
};

const GenieGemArt: React.FC<{ cell: GenieCell; bet: number }> = ({ cell, bet }) => {
  const { sym } = cell;
  if (sym === 'MYSTERY') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#6b21a8] via-[#4c1d95] to-[#2e1065] border-2 border-yellow-300 shadow-[0_0_12px_rgba(250,204,21,0.75)] flex items-center justify-center animate-pulse">
        <span
          className="text-2xl font-black text-yellow-300 leading-none"
          style={{ WebkitTextStroke: '1px #92400e', filter: 'drop-shadow(0 0 6px #facc15)' }}
        >
          ?
        </span>
      </div>
    );
  }
  if (sym === 'COIN') {
    return (
      <div className="w-full h-full rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600 border-2 border-yellow-100 shadow-[0_0_12px_rgba(251,191,36,0.85)] flex flex-col items-center justify-center leading-none">
        <span className="text-[9px] font-black text-amber-950 font-mono-num">
          {formatInr(bet * (cell.coinMult ?? 2))}
        </span>
      </div>
    );
  }
  const gemMap: Record<Exclude<GenieGem, 'MYSTERY' | 'COIN'>, { bg: string; border: string; svg: React.ReactNode }> = {
    RUBY: {
      bg: 'from-rose-500 via-red-600 to-rose-900',
      border: 'border-amber-300',
      svg: (
        <svg viewBox="0 0 40 40" className="w-7 h-7">
          <polygon points="10,4 30,4 37,20 30,36 10,36 3,20" fill="#ef4444" stroke="#fde047" strokeWidth="2.5" />
          <polygon points="14,10 26,10 30,20 26,30 14,30 10,20" fill="#fca5a5" opacity="0.65" />
        </svg>
      ),
    },
    AMETHYST: {
      bg: 'from-fuchsia-400 via-purple-600 to-purple-950',
      border: 'border-amber-300',
      svg: (
        <svg viewBox="0 0 40 40" className="w-7 h-7">
          <circle cx="20" cy="20" r="15" fill="#c026d3" stroke="#fde047" strokeWidth="2.5" />
          <polygon points="20,9 29,15 26,28 14,28 11,15" fill="#f5d0fe" opacity="0.65" />
        </svg>
      ),
    },
    EMERALD: {
      bg: 'from-emerald-400 via-green-600 to-emerald-950',
      border: 'border-amber-300',
      svg: (
        <svg viewBox="0 0 40 40" className="w-7 h-7">
          <polygon points="20,3 35,12 35,28 20,37 5,28 5,12" fill="#10b981" stroke="#fde047" strokeWidth="2.5" />
          <polygon points="20,10 28,15 28,25 20,30 12,25 12,15" fill="#a7f3d0" opacity="0.65" />
        </svg>
      ),
    },
    CITRINE: {
      bg: 'from-yellow-300 via-amber-500 to-orange-700',
      border: 'border-yellow-200',
      svg: (
        <svg viewBox="0 0 40 40" className="w-7 h-7">
          <polygon points="20,5 36,32 4,32" fill="#f59e0b" stroke="#fef08a" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="20,12 28,27 12,27" fill="#fef08a" opacity="0.7" />
        </svg>
      ),
    },
    SAPPHIRE: {
      bg: 'from-sky-300 via-blue-500 to-blue-900',
      border: 'border-amber-200',
      svg: (
        <svg viewBox="0 0 40 40" className="w-7 h-7">
          <polygon points="6,12 34,12 20,36" fill="#0ea5e9" stroke="#fde047" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="12,15 28,15 20,29" fill="#bae6fd" opacity="0.75" />
        </svg>
      ),
    },
    SPADE: {
      bg: 'from-purple-900/70 to-indigo-950/90',
      border: 'border-fuchsia-400/50',
      svg: <span className="text-xl text-fuchsia-300 drop-shadow-[0_0_5px_#e879f9]">♠</span>,
    },
    HEART: {
      bg: 'from-rose-900/70 to-indigo-950/90',
      border: 'border-rose-400/50',
      svg: <span className="text-xl text-rose-400 drop-shadow-[0_0_5px_#fb7185]">♥</span>,
    },
    CLUB: {
      bg: 'from-amber-900/60 to-indigo-950/90',
      border: 'border-amber-400/50',
      svg: <span className="text-xl text-amber-300 drop-shadow-[0_0_5px_#fbbf24]">♣</span>,
    },
    DIAMOND_G: {
      bg: 'from-emerald-900/60 to-indigo-950/90',
      border: 'border-emerald-400/50',
      svg: <span className="text-xl text-emerald-400 drop-shadow-[0_0_5px_#34d399]">♦</span>,
    },
  };
  const cfg = gemMap[sym];
  return (
    <div className={`w-full h-full rounded-md bg-gradient-to-b ${cfg.bg} border ${cfg.border} flex items-center justify-center shadow-inner`}>
      {cfg.svg}
    </div>
  );
};

function makeGenieGrid(withMysteryChance: boolean): GenieCell[][] {
  return Array.from({ length: 5 }, () =>
    Array.from({ length: 6 }, () => {
      if (withMysteryChance && Math.random() < 0.08) return { sym: 'MYSTERY' };
      const g = GENIE_PAY_GEMS[Math.floor(Math.random() * GENIE_PAY_GEMS.length)];
      return { sym: g };
    })
  );
}

export const PragmaticGeniesGemGame: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [doubleChance, setDoubleChance] = useState(false);
  const [grid, setGrid] = useState<GenieCell[][]>(() => makeGenieGrid(false));
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState(0);
  const [spinNonce, setSpinNonce] = useState(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  const effectiveBet = doubleChance ? Math.round(bet * 1.5 * 100) / 100 : bet;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const spin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    const wagerNow = effectiveBet;
    if (playable < wagerNow) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setBannerText('TUMBLING GEMS...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, wagerNow);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const ticks = turbo ? 4 : 7;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, turbo ? 70 : 90));
      if (!mountedRef.current) return;
      setGrid(makeGenieGrid(true));
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.1 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    let nextGrid: GenieCell[][];
    const mysterySpots: [number, number][] = [];

    if (outcome.isWin) {
      nextGrid = makeGenieGrid(false);
      const useMystery = outcome.tier === 'five_x_plus' || Math.random() < 0.45;
      if (useMystery) {
        const mCount = outcome.tier === 'five_x_plus' ? 6 : 4;
        for (let i = 0; i < mCount; i++) {
          const r = Math.floor(Math.random() * 5);
          const c = Math.floor(Math.random() * 6);
          nextGrid[r][c] = { sym: 'MYSTERY' };
          mysterySpots.push([r, c]);
        }
      } else {
        const gemPick = GENIE_PAY_GEMS[Math.floor(Math.random() * GENIE_PAY_GEMS.length)];
        let placed = 0;
        while (placed < 8) {
          const r = Math.floor(Math.random() * 5);
          const c = Math.floor(Math.random() * 6);
          if (nextGrid[r][c].sym !== gemPick) {
            nextGrid[r][c] = { sym: gemPick };
            placed++;
          }
        }
      }
    } else {
      // Deterministic losing spread (max 4 of any gem so <8 anywhere)
      nextGrid = Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 6 }, (_, c) => ({
          sym: GENIE_PAY_GEMS[(r * 6 + c) % GENIE_PAY_GEMS.length],
        }))
      );
    }

    setGrid(nextGrid);
    setSpinNonce((n) => n + 1);

    let rawTotalMult = 0;
    const hits = new Set<string>();

    if (mysterySpots.length > 0) {
      setBannerText('MYSTERY SYMBOLS TRANSFORMING!');
      if (!muted) casinoAudio.playPegTick(1.45);
      await new Promise<void>((r) => window.setTimeout(r, turbo ? 260 : 520));
      if (!mountedRef.current) return;

      const revealCoins = Math.random() < 0.55;
      const transformed = nextGrid.map((row) => row.map((cell) => ({ ...cell })));
      if (revealCoins) {
        const coinVals = [0.25, 0.4, 0.5];
        mysterySpots.forEach(([r, c]) => {
          transformed[r][c] = { sym: 'COIN', coinMult: coinVals[Math.floor(Math.random() * coinVals.length)] };
        });
      } else {
        const gemPick = GENIE_PAY_GEMS[Math.floor(Math.random() * GENIE_PAY_GEMS.length)];
        mysterySpots.forEach(([r, c]) => {
          transformed[r][c] = { sym: gemPick };
        });
      }
      setGrid(transformed);
      setSpinNonce((n) => n + 1);
      const counts = new Map<string, [number, number][]>();
      transformed.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.sym === 'COIN') {
            rawTotalMult += cell.coinMult ?? 0.5;
            hits.add(`${r}-${c}`);
          } else if (cell.sym !== 'MYSTERY') {
            const list = counts.get(cell.sym) ?? [];
            list.push([r, c]);
            counts.set(cell.sym, list);
          }
        })
      );
      counts.forEach((coords, sym) => {
        if (coords.length >= 8) {
          const base = GENIE_PAY_MULT[sym as Exclude<GenieGem, 'MYSTERY' | 'COIN'>] ?? 1;
          rawTotalMult += base;
          coords.forEach(([r, c]) => hits.add(`${r}-${c}`));
        }
      });
    } else if (outcome.isWin) {
      const counts = new Map<string, [number, number][]>();
      nextGrid.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.sym !== 'MYSTERY' && cell.sym !== 'COIN') {
            const list = counts.get(cell.sym) ?? [];
            list.push([r, c]);
            counts.set(cell.sym, list);
          }
        })
      );
      counts.forEach((coords, sym) => {
        if (coords.length >= 8) {
          const base = GENIE_PAY_MULT[sym as Exclude<GenieGem, 'MYSTERY' | 'COIN'>] ?? 1;
          rawTotalMult += base;
          coords.forEach(([r, c]) => hits.add(`${r}-${c}`));
        }
      });
    }

    const rawPayout = Math.round(wagerNow * rawTotalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, wagerNow, outcome);
    const displayMult = wagerNow > 0 ? Math.round((payout / wagerNow) * 100) / 100 : 0;

    setWinCells(payout > 0 ? hits : new Set());
    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        wagerNow,
        payout,
        `Genie's Gem ${displayMult}x`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (mountedRef.current) {
      if (payout > 0) {
        setLastWin(payout);
        setBannerText(
          mysterySpots.length > 0
            ? `MYSTERY WIN ${formatInr(payout)} (${displayMult}×)`
            : `BONANZA WIN ${formatInr(payout)} (${displayMult}×)`
        );
        if (!muted) {
          if (displayMult >= 5) casinoAudio.playWinFanfare();
          else casinoAudio.playCashout();
        }
      } else {
        setBannerText('PLACE YOUR BETS!');
      }
    }

    setSpinning(false);
    spinningRef.current = false;
  }, [effectiveBet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (spinning || !autoPlay) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void spin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, spin, spinning, turbo]);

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#6d28d9] via-[#3b1278] to-[#1e063a]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_10%,rgba(232,121,249,0.28),transparent_50%),radial-gradient(circle_at_50%_62%,rgba(56,189,248,0.18),transparent_60%)]" />

        {/* Twilight Palace Header */}
        <div className="relative z-10 shrink-0 px-2.5 pt-1.5 pb-1 flex items-center justify-between gap-1">
          <div className="text-4xl leading-none drop-shadow-[0_3px_12px_rgba(56,189,248,0.85)]">🧞‍♂️</div>
          <div className="rounded-xl bg-gradient-to-b from-[#581c87] via-[#3b0764] to-[#230642] border-2 border-amber-300 px-3.5 py-1 text-center shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
            <div className="text-xs font-black tracking-wide bg-gradient-to-b from-amber-100 via-yellow-300 to-amber-500 bg-clip-text text-transparent leading-tight">
              Genie&apos;s Gem Bonanza
            </div>
          </div>
          <div className="text-3xl leading-none drop-shadow-[0_3px_12px_rgba(251,191,36,0.85)]">🪔</div>
        </div>

        {/* 6×5 DARK-BLUE FACETED GEM GRID */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-2 py-0.5 min-h-0">
          <div className="relative rounded-2xl bg-gradient-to-b from-[#fef08a] via-[#d97706] to-[#78350f] p-[3px] shadow-[0_14px_34px_rgba(0,0,0,0.7)]">
            <div className="relative rounded-[13px] bg-gradient-to-b from-[#0b1542] via-[#080f30] to-[#050a22] p-1 grid grid-cols-6 gap-1 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/10 to-transparent z-10" />
              {grid.map((rowArr, r) =>
                rowArr.map((cell, c) => {
                  const isWin = winCells.has(`${r}-${c}`);
                  const motion = getPpCellMotion(spinning, isWin, c, r, spinNonce, 'tumble');
                  return (
                    <div
                      key={spinning ? `spin-${r}-${c}` : `settle-${r}-${c}-${spinNonce}`}
                      style={motion.style}
                      className={`aspect-square ${motion.className} ${
                        isWin ? 'ring-2 ring-yellow-300 rounded-md shadow-[0_0_14px_rgba(250,204,21,0.75)]' : ''
                      }`}
                    >
                      <GenieGemArt cell={cell} bet={bet} />
                    </div>
                  );
                })
              )}
              <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
            </div>
          </div>
        </div>

        {/* Status Text */}
        <div className="relative z-10 shrink-0 text-center py-0.5">
          <span className={`px-3 py-0.5 rounded-full bg-black/45 border border-amber-300/35 text-xs font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
            {bannerText}
          </span>
        </div>

        {/* Palace Carpet Console: Double Chance | Spin */}
        <div className="shrink-0 px-2.5 pb-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setDoubleChance((d) => !d);
            }}
            className={`w-[88px] shrink-0 rounded-xl border-2 px-1.5 py-1.5 text-center leading-tight transition active:scale-95 ${
              doubleChance
                ? 'bg-emerald-700/90 border-amber-300 text-white'
                : 'bg-[#3b0764]/90 border-amber-300/75 text-purple-100'
            }`}
          >
            <div className="text-[10px] font-black text-amber-300 font-mono-num">{formatInr(effectiveBet)}</div>
            <div className="text-[8px] font-bold uppercase mt-0.5">BET BOOST</div>
            <div className="mt-0.5 inline-block px-2 py-[1px] rounded-full bg-black/45 text-[8px] font-black">
              {doubleChance ? 'ON' : 'OFF'}
            </div>
          </button>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => void spin()}
            onChangeBet={setBet}
            ringColorClass="from-[#3b0764] to-[#0f0324] border-amber-300"
          />

          <div className="w-[88px] shrink-0 text-center">
            <span className="text-2xl drop-shadow">💎✨</span>
          </div>
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={effectiveBet}
          studioLabel="PRAGMATIC PLAY · GENIE'S GEM BONANZA"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="Pay Anywhere 6×5 Grid: Match 8 or more identical jewels anywhere on screen to win!"
          columns={3}
          paytable={[
            { symbol: <GenieGemArt cell={{ sym: 'RUBY' }} bet={bet} />, lines: [`8+ - ${formatInr(bet * 8)}`] },
            { symbol: <GenieGemArt cell={{ sym: 'AMETHYST' }} bet={bet} />, lines: [`8+ - ${formatInr(bet * 6)}`] },
            { symbol: <GenieGemArt cell={{ sym: 'EMERALD' }} bet={bet} />, lines: [`8+ - ${formatInr(bet * 4.5)}`] },
            { symbol: <GenieGemArt cell={{ sym: 'CITRINE' }} bet={bet} />, lines: [`8+ - ${formatInr(bet * 3.5)}`] },
            { symbol: <GenieGemArt cell={{ sym: 'SAPPHIRE' }} bet={bet} />, lines: [`8+ - ${formatInr(bet * 2.5)}`] },
            { symbol: <GenieGemArt cell={{ sym: 'HEART' }} bet={bet} />, lines: [`8+ - ${formatInr(bet * 1.6)}`] },
          ]}
          specials={[
            {
              symbol: <GenieGemArt cell={{ sym: 'MYSTERY' }} bet={bet} />,
              text: 'MYSTERY SYMBOLS transform simultaneously into matching paying gems OR instant Cash Coins paying up to 5× per coin!',
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 5. LOBSTER HOUSE (Pragmatic Play — Exact Screenshots 014839 & 014850!)
// ============================================================================
type LobsterSym =
  | 'BOSS'
  | 'LADY'
  | 'PIPE'
  | 'BURGER'
  | 'COCKTAIL'
  | 'POPSICLE'
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | '10'
  | 'WILD'
  | 'PEARL';

interface LobsterCell {
  sym: LobsterSym;
  wildMult?: 2 | 3;
}

const LOBSTER_PAY: Record<Exclude<LobsterSym, 'WILD' | 'PEARL'>, [number, number, number]> = {
  BOSS: [2.5, 7.5, 37.5],
  LADY: [1.75, 5, 25],
  PIPE: [1.25, 3, 15],
  BURGER: [1, 2, 10],
  COCKTAIL: [0.6, 1.25, 7.5],
  POPSICLE: [0.4, 1, 5],
  A: [0.25, 0.5, 2.5],
  K: [0.25, 0.5, 2.5],
  Q: [0.1, 0.25, 1.25],
  J: [0.1, 0.25, 1.25],
  '10': [0.1, 0.25, 1.25],
};

const LOBSTER_BASE_POOL: Exclude<LobsterSym, 'WILD' | 'PEARL'>[] = [
  '10', '10', 'J', 'J', 'Q', 'Q', 'K', 'K', 'A', 'A',
  'POPSICLE', 'COCKTAIL', 'BURGER', 'PIPE', 'LADY', 'BOSS',
];

const LobsterSymbolArt: React.FC<{ cell: LobsterCell }> = ({ cell }) => {
  const { sym, wildMult } = cell;
  if (sym === 'WILD') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-emerald-500 to-green-800 border-2 border-yellow-300 flex flex-col items-center justify-center relative shadow">
        <span className="text-2xl leading-none">🥥</span>
        <span className="text-[8.5px] font-black text-yellow-200 uppercase leading-none mt-0.5">
          WILD {wildMult ? `${wildMult}×` : ''}
        </span>
      </div>
    );
  }
  if (sym === 'PEARL') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-amber-300 via-orange-400 to-rose-500 border-2 border-white flex flex-col items-center justify-center shadow">
        <span className="text-2xl leading-none">🦪</span>
        <span className="text-[7.5px] font-black text-white uppercase drop-shadow">BONUS</span>
      </div>
    );
  }
  const badgeMap: Partial<Record<LobsterSym, { bg: string; icon: string; tag?: string }>> = {
    BOSS: { bg: 'from-yellow-300 via-amber-400 to-orange-600', icon: '🦞', tag: '🕶️' },
    LADY: { bg: 'from-fuchsia-400 via-purple-500 to-indigo-700', icon: '🦞', tag: '🌺' },
    PIPE: { bg: 'from-emerald-400 via-green-500 to-teal-700', icon: '🦞', tag: '🍀' },
    BURGER: { bg: 'from-sky-400 via-blue-500 to-indigo-700', icon: '🦞', tag: '🍔' },
    COCKTAIL: { bg: 'from-orange-300/60 to-amber-500/40', icon: '🍹' },
    POPSICLE: { bg: 'from-pink-300/60 to-fuchsia-500/40', icon: '🍧' },
  };
  const b = badgeMap[sym];
  if (b) {
    return (
      <div className={`w-full h-full rounded-lg bg-gradient-to-b ${b.bg} border border-amber-200/80 flex items-center justify-center relative shadow-sm`}>
        <span className="text-[26px] leading-none drop-shadow">{b.icon}</span>
        {b.tag && (
          <span className="absolute -top-0.5 right-0.5 text-xs leading-none drop-shadow">
            {b.tag}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="scale-[0.86]">
      <GlossyCardLetter letter={sym as 'A' | 'K' | 'Q' | 'J' | '10'} palette="lobster" />
    </div>
  );
};

function makeLobsterGrid(): LobsterCell[][] {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 5 }, (_, c) => {
      // Exact rule: WILD appears ONLY on reels 2, 3, and 4 (indices 1, 2, 3)
      if (c >= 1 && c <= 3 && Math.random() < 0.08) {
        return { sym: 'WILD', wildMult: Math.random() < 0.65 ? 2 : 3 };
      }
      if ((c === 0 || c === 2 || c === 4) && Math.random() < 0.06) {
        return { sym: 'PEARL' };
      }
      return { sym: LOBSTER_BASE_POOL[Math.floor(Math.random() * LOBSTER_BASE_POOL.length)] };
    })
  );
}

const FIVE_REEL_PAYLINES: [number, number][][] = [
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]],
  [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]],
  [[0, 0], [1, 1], [2, 2], [1, 3], [0, 4]],
  [[2, 0], [1, 1], [0, 2], [1, 3], [2, 4]],
  [[0, 0], [0, 1], [1, 2], [2, 3], [2, 4]],
  [[2, 0], [2, 1], [1, 2], [0, 3], [0, 4]],
];

export const PragmaticLobsterHouseGame: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [grid, setGrid] = useState<LobsterCell[][]>(() => [
    [{ sym: 'COCKTAIL' }, { sym: 'BOSS' }, { sym: 'A' }, { sym: 'Q' }, { sym: 'POPSICLE' }],
    [{ sym: 'PIPE' }, { sym: 'J' }, { sym: 'BOSS' }, { sym: 'COCKTAIL' }, { sym: 'LADY' }],
    [{ sym: 'Q' }, { sym: 'A' }, { sym: 'K' }, { sym: 'BOSS' }, { sym: 'J' }],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState(0);
  const [spinNonce, setSpinNonce] = useState(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const spin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    const wagerNow = bet;
    if (playable < wagerNow) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setBannerText('BEACH SPINNING...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, wagerNow);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const ticks = turbo ? 4 : 7;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, turbo ? 70 : 95));
      if (!mountedRef.current) return;
      setGrid(makeLobsterGrid());
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.05 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    let nextGrid: LobsterCell[][];

    if (outcome.isWin) {
      nextGrid = makeLobsterGrid();
      const line = FIVE_REEL_PAYLINES[Math.floor(Math.random() * 5)];
      const symPick = LOBSTER_BASE_POOL[Math.floor(Math.random() * LOBSTER_BASE_POOL.length)];
      const len = outcome.tier === 'five_x_plus' ? 4 : 3;
      for (let i = 0; i < len; i++) {
        const [r, c] = line[i];
        if (i === 1 && outcome.tier === 'five_x_plus') {
          nextGrid[r][c] = { sym: 'WILD', wildMult: 3 };
        } else {
          nextGrid[r][c] = { sym: symPick };
        }
      }
    } else {
      nextGrid = [
        [{ sym: 'COCKTAIL' }, { sym: 'BOSS' }, { sym: 'A' }, { sym: 'Q' }, { sym: 'POPSICLE' }],
        [{ sym: 'PIPE' }, { sym: 'J' }, { sym: 'LADY' }, { sym: 'COCKTAIL' }, { sym: 'BURGER' }],
        [{ sym: 'Q' }, { sym: 'A' }, { sym: 'K' }, { sym: 'BOSS' }, { sym: 'J' }],
      ];
    }

    let totalMult = 0;
    const hits = new Set<string>();
    for (const line of FIVE_REEL_PAYLINES) {
      const cells = line.map(([r, c]) => nextGrid[r][c]);
      const first = cells[0].sym;
      if (first === 'PEARL' || first === 'WILD') continue;
      let matchLen = 1;
      let wildBoost = 1;
      for (let i = 1; i < 5; i++) {
        if (cells[i].sym === first) matchLen++;
        else if (cells[i].sym === 'WILD') {
          matchLen++;
          wildBoost *= cells[i].wildMult ?? 2;
        } else break;
      }
      if (matchLen >= 3) {
        const pay = LOBSTER_PAY[first][matchLen - 3] * wildBoost;
        totalMult += pay;
        for (let i = 0; i < matchLen; i++) hits.add(`${line[i][0]}-${line[i][1]}`);
      }
    }

    const rawPayout = Math.round(wagerNow * totalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, wagerNow, outcome);
    const displayMult = wagerNow > 0 ? Math.round((payout / wagerNow) * 100) / 100 : 0;

    setGrid(nextGrid);
    setSpinNonce((n) => n + 1);
    setWinCells(payout > 0 ? hits : new Set());

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        wagerNow,
        payout,
        `Lobster House ${displayMult}x`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (!mountedRef.current) return;
    if (payout > 0) {
      setLastWin(payout);
      setBannerText(`WIN ${formatInr(payout)} (${displayMult}×)`);
      if (!muted) {
        if (displayMult >= 5) casinoAudio.playWinFanfare();
        else casinoAudio.playCashout();
      }
    } else {
      setBannerText('PLACE YOUR BETS!');
    }

    setSpinning(false);
    spinningRef.current = false;
  }, [bet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (spinning || !autoPlay) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void spin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, spin, spinning, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <LobsterSymbolArt cell={{ sym: 'BOSS' }} />, lines: [`5 - ${formatInr(bet * 37.5)}`, `4 - ${formatInr(bet * 7.5)}`, `3 - ${formatInr(bet * 2.5)}`] },
      { symbol: <LobsterSymbolArt cell={{ sym: 'LADY' }} />, lines: [`5 - ${formatInr(bet * 25)}`, `4 - ${formatInr(bet * 5)}`, `3 - ${formatInr(bet * 1.75)}`] },
      { symbol: <LobsterSymbolArt cell={{ sym: 'PIPE' }} />, lines: [`5 - ${formatInr(bet * 15)}`, `4 - ${formatInr(bet * 3)}`, `3 - ${formatInr(bet * 1.25)}`] },
      { symbol: <LobsterSymbolArt cell={{ sym: 'BURGER' }} />, lines: [`5 - ${formatInr(bet * 10)}`, `4 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 1)}`] },
      { symbol: <LobsterSymbolArt cell={{ sym: 'COCKTAIL' }} />, lines: [`5 - ${formatInr(bet * 7.5)}`, `4 - ${formatInr(bet * 1.25)}`, `3 - ${formatInr(bet * 0.6)}`] },
      { symbol: <LobsterSymbolArt cell={{ sym: 'POPSICLE' }} />, lines: [`5 - ${formatInr(bet * 5)}`, `4 - ${formatInr(bet * 1)}`, `3 - ${formatInr(bet * 0.4)}`] },
      { symbol: <GlossyCardLetter letter="A" palette="lobster" />, lines: [`5 - ${formatInr(bet * 2.5)}`, `3 - ${formatInr(bet * 0.25)}`] },
      { symbol: <GlossyCardLetter letter="Q" palette="lobster" />, lines: [`5 - ${formatInr(bet * 1.25)}`, `3 - ${formatInr(bet * 0.1)}`] },
    ],
    [bet]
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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#0ea5e9] via-[#38bdf8] to-[#0369a1]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_8%,rgba(254,240,138,0.45),transparent_48%),linear-gradient(180deg,transparent_64%,rgba(120,53,15,0.65)_100%)]" />

        {/* Sunny Tropical Beach Header + Wooden Signboard */}
        <div className="relative z-10 shrink-0 px-3 pt-2 pb-1 flex items-center justify-between">
          <span className="text-3xl leading-none drop-shadow">🌴</span>
          <div className="rounded-xl bg-gradient-to-b from-[#9a3412] via-[#7c2d12] to-[#431407] border-2 border-amber-300 px-4 py-1 text-center shadow-[0_6px_16px_rgba(0,0,0,0.4)]">
            <div className="text-sm font-black tracking-wide text-amber-300 leading-none drop-shadow-[0_2px_0_#450a0a]">
              LOBSTER HOUSE
            </div>
          </div>
          <span className="text-3xl leading-none drop-shadow">🌴</span>
        </div>

        {/* 5×3 GOLDEN SAND REEL BOX */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-2 py-1 min-h-0">
          <div className="rounded-2xl bg-gradient-to-b from-[#fef08a] via-[#eab308] to-[#92400e] p-[4px] shadow-[0_14px_30px_rgba(0,0,0,0.48)]">
            <div className="relative rounded-xl bg-gradient-to-b from-[#fef3c7] via-[#f5d08a] to-[#dfa957] p-1 grid grid-cols-5 gap-1 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/35 to-transparent z-10" />
              {[0, 1, 2, 3, 4].map((c) => (
                <div
                  key={c}
                  className="rounded-lg bg-[#f3d193]/90 border border-amber-800/25 grid grid-rows-3 gap-1 p-0.5 shadow-inner overflow-hidden"
                >
                  {[0, 1, 2].map((r) => {
                    const cell = grid[r][c];
                    const isWin = winCells.has(`${r}-${c}`);
                    const motion = getPpCellMotion(spinning, isWin, c, r, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${r}` : `settle-${r}-${spinNonce}`}
                        style={motion.style}
                        className={`h-[58px] flex items-center justify-center rounded-lg ${motion.className} ${
                          isWin ? 'ring-2 ring-rose-500 bg-yellow-200/80 shadow-[0_0_14px_rgba(244,63,94,0.45)]' : ''
                        }`}
                      >
                        <LobsterSymbolArt cell={cell} />
                      </div>
                    );
                  })}
                </div>
              ))}
              <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && lastWin > 0} />
            </div>
          </div>
        </div>

        {/* Beach Banner */}
        <div className="relative z-10 shrink-0 text-center py-0.5">
          <span className={`px-3.5 py-0.5 rounded-full bg-black/55 border border-amber-200/40 text-xs font-black tracking-wide uppercase shadow ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
            {bannerText}
          </span>
        </div>

        {/* Beach Sand Console: SPIN */}
        <div className="shrink-0 px-2.5 pb-1.5 pt-1 flex items-center justify-center gap-2 bg-gradient-to-t from-[#b45309]/90 via-[#d97706]/55 to-transparent">
          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => void spin()}
            onChangeBet={setBet}
            ringColorClass="from-[#0284c7] to-[#0c4a6e] border-white/80"
          />
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={bet}
          studioLabel="PRAGMATIC PLAY · LOBSTER HOUSE"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="All symbols pay from left to right on adjacent reels starting from the leftmost reel."
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <LobsterSymbolArt cell={{ sym: 'WILD', wildMult: 3 }} />,
              text: 'Coconut Cocktail is WILD and substitutes for all symbols except Pearl BONUS. Present ONLY on reels 2, 3 and 4 with random 2× or 3× win multipliers!',
            },
            {
              symbol: <LobsterSymbolArt cell={{ sym: 'PEARL' }} />,
              text: 'Golden Pearl BONUS symbols appear on reels 1, 3 and 5 for special instant line combos!',
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 6. WOLF GOLD 4 PACK (Pragmatic Play — Exact Screenshots 014912 & 014919!)
// Includes REAL Interactive Spinning Bonus Jackpot Wheel above the 5×3 Reels!
// ============================================================================
type WolfSym = 'BUFFALO' | 'EAGLE' | 'HORSE' | 'COUGAR' | 'A' | 'K' | 'Q' | 'J' | 'WOLF_WILD' | 'SCATTER';

const WOLF_PAY: Record<Exclude<WolfSym, 'WOLF_WILD' | 'SCATTER'>, [number, number, number]> = {
  BUFFALO: [1, 10, 20],
  EAGLE: [0.8, 6, 16],
  HORSE: [0.6, 4, 12],
  COUGAR: [0.4, 2, 8],
  A: [0.4, 0.8, 2],
  K: [0.2, 0.8, 2],
  Q: [0.2, 0.8, 2],
  J: [0.2, 0.8, 2],
};

const WOLF_POOL: Exclude<WolfSym, 'WOLF_WILD' | 'SCATTER'>[] = [
  'J', 'J', 'Q', 'Q', 'K', 'K', 'A', 'A', 'COUGAR', 'HORSE', 'EAGLE', 'BUFFALO',
];

const WHEEL_SEGMENTS: { label: string; mult: number; color: string }[] = [
  { label: 'MINI', mult: 10, color: '#16a34a' },
  { label: 'MIDI', mult: 25, color: '#3730a3' },
  { label: 'MINOR', mult: 100, color: '#0284c7' },
  { label: 'MAJOR', mult: 500, color: '#c026d3' },
  { label: 'GRAND', mult: 5000, color: '#dc2626' },
  { label: 'BONUS', mult: 15, color: '#ea580c' },
  { label: 'SUPER', mult: 50, color: '#eab308' },
  { label: 'MINI', mult: 10, color: '#16a34a' },
  { label: 'MIDI', mult: 25, color: '#3730a3' },
  { label: 'MINOR', mult: 100, color: '#0284c7' },
  { label: 'MAJOR', mult: 500, color: '#c026d3' },
  { label: 'BONUS', mult: 20, color: '#ea580c' },
];

const WolfSymbolArt: React.FC<{ sym: WolfSym }> = ({ sym }) => {
  if (sym === 'WOLF_WILD') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-amber-500 via-orange-600 to-red-900 border-2 border-yellow-200 flex flex-col items-center justify-center shadow">
        <span className="text-2xl leading-none">🐺</span>
        <span className="text-[8px] font-black text-yellow-200 uppercase leading-none mt-0.5">WILD</span>
      </div>
    );
  }
  if (sym === 'SCATTER') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-orange-400 via-red-600 to-purple-900 border-2 border-amber-300 flex flex-col items-center justify-center shadow">
        <span className="text-xl leading-none">🏜️</span>
        <span className="text-[7.5px] font-black text-amber-200 uppercase leading-none mt-0.5">SCATTER</span>
      </div>
    );
  }
  const animalMap: Partial<Record<WolfSym, { bg: string; icon: string }>> = {
    BUFFALO: { bg: 'from-amber-400 via-orange-600 to-rose-900', icon: '🦬' },
    EAGLE: { bg: 'from-sky-400 via-blue-600 to-indigo-900', icon: '🦅' },
    HORSE: { bg: 'from-emerald-500 via-green-700 to-emerald-950', icon: '🐴' },
    COUGAR: { bg: 'from-purple-500 via-fuchsia-700 to-purple-950', icon: '🐆' },
  };
  const a = animalMap[sym];
  if (a) {
    return (
      <div className={`w-full h-full rounded-lg bg-gradient-to-b ${a.bg} border border-amber-300/80 flex items-center justify-center shadow-sm`}>
        <span className="text-[26px] leading-none drop-shadow">{a.icon}</span>
      </div>
    );
  }
  return (
    <div className="scale-[0.86]">
      <GlossyCardLetter letter={sym as 'A' | 'K' | 'Q' | 'J'} palette="wolf" crown />
    </div>
  );
};

function makeWolfGrid(): WolfSym[][] {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 5 }, (_, c) => {
      if ((c === 0 || c === 2 || c === 4) && Math.random() < 0.08) return 'SCATTER';
      if (Math.random() < 0.06) return 'WOLF_WILD';
      return WOLF_POOL[Math.floor(Math.random() * WOLF_POOL.length)];
    })
  );
}

export const PragmaticWolfGold4Game: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [grid, setGrid] = useState<WolfSym[][]>(() => [
    ['Q', 'EAGLE', 'BUFFALO', 'A', 'BUFFALO'],
    ['HORSE', 'EAGLE', 'HORSE', 'J', 'COUGAR'],
    ['EAGLE', 'A', 'K', 'A', 'HORSE'],
  ]);
  const [wheelAngle, setWheelAngle] = useState<number>(0);
  const [wheelSpinning, setWheelSpinning] = useState<boolean>(false);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState(0);
  const [spinNonce, setSpinNonce] = useState(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const spin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    if (playable < bet) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setBannerText('CANYON SPINNING...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const ticks = turbo ? 4 : 7;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, turbo ? 70 : 90));
      if (!mountedRef.current) return;
      setGrid(makeWolfGrid());
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.0 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    let nextGrid: WolfSym[][];

    if (outcome.isWin) {
      nextGrid = makeWolfGrid();
      const line = FIVE_REEL_PAYLINES[Math.floor(Math.random() * 5)];
      const symPick = WOLF_POOL[Math.floor(Math.random() * WOLF_POOL.length)];
      const len = outcome.tier === 'five_x_plus' ? 4 : 3;
      for (let i = 0; i < len; i++) {
        const [r, c] = line[i];
        nextGrid[r][c] = i === 2 && outcome.tier === 'five_x_plus' ? 'WOLF_WILD' : symPick;
      }
    } else {
      nextGrid = [
        ['Q', 'EAGLE', 'BUFFALO', 'A', 'HORSE'],
        ['HORSE', 'J', 'COUGAR', 'K', 'EAGLE'],
        ['EAGLE', 'A', 'K', 'Q', 'BUFFALO'],
      ];
    }

    let totalMult = 0;
    const hits = new Set<string>();
    for (const line of FIVE_REEL_PAYLINES) {
      const syms = line.map(([r, c]) => nextGrid[r][c]);
      const firstReal = syms.find((s) => s !== 'WOLF_WILD' && s !== 'SCATTER');
      if (!firstReal) continue;
      let matchLen = 0;
      for (let i = 0; i < 5; i++) {
        if (syms[i] === firstReal || syms[i] === 'WOLF_WILD') matchLen++;
        else break;
      }
      if (matchLen >= 3) {
        totalMult += WOLF_PAY[firstReal][matchLen - 3];
        for (let i = 0; i < matchLen; i++) hits.add(`${line[i][0]}-${line[i][1]}`);
      }
    }

    const rawPayout = Math.round(bet * totalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, bet, outcome);
    const displayMult = bet > 0 ? Math.round((payout / bet) * 100) / 100 : 0;

    setGrid(nextGrid);
    setSpinNonce((n) => n + 1);
    setWinCells(payout > 0 ? hits : new Set());

    if (outcome.tier === 'five_x_plus' && payout > 0) {
      setWheelSpinning(true);
      setWheelAngle((prev) => prev + 360 * 3 + 45);
      await new Promise<void>((r) => window.setTimeout(r, 900));
      if (mountedRef.current) setWheelSpinning(false);
    }

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        bet,
        payout,
        `Wolf Gold 4 Pack ${displayMult}x`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (!mountedRef.current) return;
    if (payout > 0) {
      setLastWin(payout);
      setBannerText(
        outcome.tier === 'five_x_plus'
          ? `WOLF BONUS WIN · ${formatInr(payout)} (${displayMult}×)!`
          : `WIN ${formatInr(payout)} (${displayMult}×)`
      );
      if (!muted) {
        if (displayMult >= 5) casinoAudio.playWinFanfare();
        else casinoAudio.playCashout();
      }
    } else {
      setBannerText('PLACE YOUR BETS!');
    }

    setSpinning(false);
    spinningRef.current = false;
  }, [bet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning || wheelSpinning) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void spin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, spin, spinning, turbo, wheelSpinning]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <WolfSymbolArt sym="BUFFALO" />, lines: [`5 - ${formatInr(bet * 20)}`, `4 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 1)}`] },
      { symbol: <WolfSymbolArt sym="EAGLE" />, lines: [`5 - ${formatInr(bet * 16)}`, `4 - ${formatInr(bet * 6)}`, `3 - ${formatInr(bet * 0.8)}`] },
      { symbol: <WolfSymbolArt sym="HORSE" />, lines: [`5 - ${formatInr(bet * 12)}`, `4 - ${formatInr(bet * 4)}`, `3 - ${formatInr(bet * 0.6)}`] },
      { symbol: <WolfSymbolArt sym="COUGAR" />, lines: [`5 - ${formatInr(bet * 8)}`, `4 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 0.4)}`] },
      { symbol: <GlossyCardLetter letter="A" palette="wolf" crown />, lines: [`5 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 0.4)}`] },
      { symbol: <GlossyCardLetter letter="K" palette="wolf" crown />, lines: [`5 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 0.2)}`] },
      { symbol: <GlossyCardLetter letter="Q" palette="wolf" crown />, lines: [`5 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 0.2)}`] },
      { symbol: <GlossyCardLetter letter="J" palette="wolf" crown />, lines: [`5 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 0.2)}`] },
    ],
    [bet]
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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#ea580c] via-[#9a3412] to-[#3b0d14]">
        {/* BONUS JACKPOT WHEEL + FLANKING JACKPOT METERS (Exact Screenshot 014912!) */}
        <div className="relative shrink-0 px-2 pt-1.5 pb-1 flex items-center justify-between gap-1">
          {/* Left: GRAND & MAJOR */}
          <div className="w-[104px] shrink-0 space-y-1 z-10">
            <div className="rounded-lg bg-gradient-to-b from-red-600 to-red-900 border-2 border-amber-300 px-1.5 py-0.5 text-center shadow-lg">
              <div className="text-[9px] font-black text-amber-300 leading-none">GRAND</div>
              <div className="text-[11px] font-black text-white font-mono-num leading-tight">{formatInr(bet * 5000)}</div>
            </div>
            <div className="rounded-lg bg-gradient-to-b from-fuchsia-600 to-purple-900 border-2 border-amber-300 px-1.5 py-0.5 text-center shadow-lg">
              <div className="text-[9px] font-black text-amber-300 leading-none">MAJOR</div>
              <div className="text-[11px] font-black text-white font-mono-num leading-tight">{formatInr(bet * 500)}</div>
            </div>
          </div>

          {/* Center: Interactive Spinning Wolf Gold Bonus Wheel */}
          <div className="relative w-[134px] h-[134px] shrink-0 flex items-center justify-center">
            <div
              className="w-full h-full rounded-full border-[4px] border-amber-300 shadow-[0_6px_22px_rgba(0,0,0,0.65)] overflow-hidden relative"
              style={{
                transform: `rotate(${wheelAngle}deg)`,
                transition: wheelSpinning ? 'transform 2.45s cubic-bezier(0.14, 0.85, 0.2, 1)' : 'none',
              }}
            >
              <svg viewBox="0 0 200 200" className="w-full h-full">
                {WHEEL_SEGMENTS.map((seg, i) => {
                  const a1 = (i * 30 - 90) * (Math.PI / 180);
                  const a2 = ((i + 1) * 30 - 90) * (Math.PI / 180);
                  const x1 = 100 + 100 * Math.cos(a1);
                  const y1 = 100 + 100 * Math.sin(a1);
                  const x2 = 100 + 100 * Math.cos(a2);
                  const y2 = 100 + 100 * Math.sin(a2);
                  const midAngle = i * 30 + 15;
                  return (
                    <g key={i}>
                      <path
                        d={`M100,100 L${x1},${y1} A100,100 0 0,1 ${x2},${y2} Z`}
                        fill={seg.color}
                        stroke="#fde047"
                        strokeWidth="1.8"
                      />
                      <text
                        x="100"
                        y="26"
                        textAnchor="middle"
                        fill="#fef08a"
                        fontSize="11"
                        fontWeight="900"
                        transform={`rotate(${midAngle} 100 100)`}
                      >
                        {seg.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            {/* Golden Wolf Hub */}
            <div className="pointer-events-none absolute w-11 h-11 rounded-full bg-gradient-to-b from-yellow-300 via-amber-500 to-orange-700 border-2 border-yellow-100 shadow-lg flex items-center justify-center text-2xl">
              🐺
            </div>
            {/* Bottom Golden Pointer Triangle */}
            <div className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[9px] border-r-[9px] border-b-[13px] border-l-transparent border-r-transparent border-b-amber-300 drop-shadow" />
          </div>

          {/* Right: MINOR, MIDI, MINI */}
          <div className="w-[104px] shrink-0 space-y-1 z-10">
            <div className="rounded-md bg-gradient-to-b from-sky-600 to-blue-900 border border-amber-300 px-1.5 py-[2px] text-center">
              <div className="text-[8px] font-black text-amber-300 leading-none">MINOR</div>
              <div className="text-[10px] font-black text-white font-mono-num leading-tight">{formatInr(bet * 100)}</div>
            </div>
            <div className="rounded-md bg-gradient-to-b from-indigo-600 to-indigo-950 border border-amber-300 px-1.5 py-[2px] text-center">
              <div className="text-[8px] font-black text-amber-300 leading-none">MIDI</div>
              <div className="text-[10px] font-black text-white font-mono-num leading-tight">{formatInr(bet * 25)}</div>
            </div>
            <div className="rounded-md bg-gradient-to-b from-emerald-600 to-green-900 border border-amber-300 px-1.5 py-[2px] text-center">
              <div className="text-[8px] font-black text-amber-300 leading-none">MINI</div>
              <div className="text-[10px] font-black text-white font-mono-num leading-tight">{formatInr(bet * 10)}</div>
            </div>
          </div>
        </div>

        {/* 5×3 GOLDEN SANDSTONE REELS */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-2 py-0.5 min-h-0">
          <div className="rounded-2xl bg-gradient-to-b from-[#fef08a] via-[#d97706] to-[#78350f] p-[3.5px] shadow-[0_14px_32px_rgba(0,0,0,0.68)]">
            <div className="relative rounded-xl bg-gradient-to-b from-[#fef3c7] via-[#fde68a] to-[#d6b26f] p-1 grid grid-cols-5 gap-1 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/30 to-transparent z-10" />
              {[0, 1, 2, 3, 4].map((c) => (
                <div key={c} className="rounded-lg bg-[#f6dfa7]/95 border border-amber-800/30 grid grid-rows-3 gap-1 p-0.5 overflow-hidden shadow-inner">
                  {[0, 1, 2].map((r) => {
                    const sym = grid[r][c];
                    const isWin = winCells.has(`${r}-${c}`);
                    const motion = getPpCellMotion(spinning && !wheelSpinning, isWin, c, r, spinNonce);
                    return (
                      <div
                        key={spinning && !wheelSpinning ? `spin-${r}` : `settle-${r}-${spinNonce}`}
                        style={motion.style}
                        className={`h-[56px] flex items-center justify-center rounded-lg ${motion.className} ${
                          isWin ? 'ring-2 ring-amber-500 bg-yellow-200/90 shadow-[0_0_14px_rgba(245,158,11,0.65)]' : ''
                        }`}
                      >
                        <WolfSymbolArt sym={sym} />
                      </div>
                    );
                  })}
                </div>
              ))}
              <PragmaticWinBanner amount={lastWin} bet={bet} visible={!spinning && !wheelSpinning && lastWin > 0} />
            </div>
          </div>
        </div>

        {/* Banner */}
        <div className="relative z-10 shrink-0 text-center py-0.5">
          <span className="px-3.5 py-0.5 rounded-full bg-black/50 border border-amber-300/35 text-xs font-black tracking-wide text-amber-200 uppercase shadow">
            {bannerText}
          </span>
        </div>

        {/* Desert Console: SPIN */}
        <div className="shrink-0 px-3 pb-1.5 flex items-center justify-center gap-2">
          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => void spin()}
            onChangeBet={setBet}
            ringColorClass="from-[#451a03] to-[#1c0a02] border-amber-300"
          />
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={bet}
          studioLabel="PRAGMATIC PLAY · WOLF GOLD 4 PACK"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning || wheelSpinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="All symbols pay from left to right on adjacent reels starting from the leftmost reel."
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <WolfSymbolArt sym="SCATTER" />,
              text: 'Canyon SCATTER appears on reels 1, 3 and 5. Landing 3 SCATTER symbols spins the Wolf Gold Bonus Wheel for MINI (10×), MIDI (25×), MINOR (100×), MAJOR (500×), or GRAND (5000×)!',
            },
            {
              symbol: <WolfSymbolArt sym="WOLF_WILD" />,
              text: 'Golden Wolf is WILD and substitutes for all paying symbols.',
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 7. YOU CAN PIGGY BANK ON IT (Reel Kingdom / Pragmatic Play — 014944 & 014949!)
// ============================================================================
type PiggySym = 'BANK' | 'VAULT' | 'BAGS' | 'GOLD' | 'DIAMOND' | 'A' | 'K' | 'Q' | 'J' | '10' | 'TNT' | 'SCATTER';

const PIGGY_PAY: Record<Exclude<PiggySym, 'TNT' | 'SCATTER'>, { two?: number; three: number; four: number; five: number }> = {
  BANK: { two: 0.5, three: 5, four: 20, five: 200 },
  VAULT: { three: 3, four: 15, five: 100 },
  BAGS: { three: 2, four: 10, five: 50 },
  GOLD: { three: 2, four: 10, five: 50 },
  DIAMOND: { three: 1, four: 5, five: 20 },
  A: { three: 0.5, four: 2.5, five: 10 },
  K: { three: 0.5, four: 2.5, five: 10 },
  Q: { three: 0.5, four: 2.5, five: 10 },
  J: { three: 0.5, four: 2.5, five: 10 },
  '10': { three: 0.5, four: 2.5, five: 10 },
};

const PIGGY_POOL: Exclude<PiggySym, 'TNT' | 'SCATTER'>[] = [
  '10', '10', 'J', 'J', 'Q', 'Q', 'K', 'K', 'A', 'A',
  'DIAMOND', 'GOLD', 'BAGS', 'VAULT', 'BANK',
];

const PiggySymbolArt: React.FC<{ sym: PiggySym }> = ({ sym }) => {
  if (sym === 'TNT') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-red-600 via-red-700 to-rose-950 border-2 border-yellow-300 flex flex-col items-center justify-center shadow-[0_0_12px_rgba(239,68,68,0.6)]">
        <span className="text-2xl leading-none">🧨</span>
        <span className="text-[8px] font-black text-yellow-200 uppercase leading-none mt-0.5">WILD TNT</span>
      </div>
    );
  }
  if (sym === 'SCATTER') {
    return (
      <div className="w-full h-full rounded-lg bg-gradient-to-b from-emerald-500 via-teal-600 to-slate-900 border-2 border-amber-300 flex flex-col items-center justify-center shadow">
        <span className="text-xl leading-none">🐷🐷</span>
        <span className="text-[7.5px] font-black text-amber-200 uppercase leading-none mt-0.5">SCATTER</span>
      </div>
    );
  }
  const hiMap: Partial<Record<PiggySym, { bg: string; icon: string; label?: string }>> = {
    BANK: { bg: 'from-amber-400 via-yellow-500 to-amber-800', icon: '🏛️', label: 'BANK' },
    VAULT: { bg: 'from-emerald-500 via-teal-700 to-slate-900', icon: '🔐' },
    BAGS: { bg: 'from-lime-500/80 via-emerald-700 to-slate-900', icon: '💰' },
    GOLD: { bg: 'from-yellow-300 via-amber-500 to-orange-800', icon: '🪙' },
    DIAMOND: { bg: 'from-fuchsia-500 via-purple-700 to-indigo-950', icon: '💎' },
  };
  const h = hiMap[sym];
  if (h) {
    return (
      <div className={`w-full h-full rounded-lg bg-gradient-to-b ${h.bg} border border-amber-300/75 flex flex-col items-center justify-center shadow-sm`}>
        <span className="text-[24px] leading-none drop-shadow">{h.icon}</span>
        {h.label && <span className="text-[7px] font-black text-amber-100 leading-none">{h.label}</span>}
      </div>
    );
  }
  return (
    <div className="scale-[0.86]">
      <GlossyCardLetter letter={sym as 'A' | 'K' | 'Q' | 'J' | '10'} palette="piggy" />
    </div>
  );
};

function makePiggyGrid(): PiggySym[][] {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 5 }, (_, c) => {
      if (Math.random() < 0.06) return 'TNT';
      if ((c === 0 || c === 2 || c === 4) && Math.random() < 0.05) return 'SCATTER';
      return PIGGY_POOL[Math.floor(Math.random() * PIGGY_POOL.length)];
    })
  );
}

export const PragmaticPiggyBankOnItGame: React.FC<PragmaticGameProps> = ({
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
  const [bet, setBet] = useState<number>(10);
  const [higherChance, setHigherChance] = useState(false);
  const [grid, setGrid] = useState<PiggySym[][]>(() => [
    ['VAULT', 'J', 'Q', 'A', 'GOLD'],
    ['10', 'BANK', 'K', '10', 'BANK'],
    ['A', 'BAGS', 'J', 'Q', 'J'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showBet, setShowBet] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [bannerText, setBannerText] = useState('PLACE YOUR BETS!');
  const [lastWin, setLastWin] = useState(0);
  const [spinNonce, setSpinNonce] = useState(0);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  const effectiveBet = higherChance ? Math.round(bet * 1.5 * 100) / 100 : bet;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const spin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    const wagerNow = effectiveBet;
    if (playable < wagerNow) {
      setAutoPlay(false);
      setBannerText('INSUFFICIENT BALANCE — TAP DEPOSIT');
      if (!muted) casinoAudio.playLossThud();
      return;
    }

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setBannerText('CRACKING THE VAULT...');
    if (!muted) casinoAudio.playButtonClick();

    try {
      const updated = await arcadeWager(gameId, gameName, wagerNow);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setBannerText(err instanceof Error ? err.message : 'Bet failed');
        setSpinning(false);
        spinningRef.current = false;
      }
      return;
    }

    const ticks = turbo ? 4 : 7;
    for (let t = 0; t < ticks; t++) {
      await new Promise<void>((r) => window.setTimeout(r, turbo ? 70 : 90));
      if (!mountedRef.current) return;
      setGrid(makePiggyGrid());
      if (!muted && t % 2 === 0) casinoAudio.playPegTick(1.0 + t * 0.04);
    }

    const outcome = rollSpinCasinoOutcome(winRatio);
    let nextGrid: PiggySym[][];

    if (outcome.isWin) {
      nextGrid = makePiggyGrid();
      const line = FIVE_REEL_PAYLINES[Math.floor(Math.random() * 5)];
      const symPick = PIGGY_POOL[Math.floor(Math.random() * PIGGY_POOL.length)];
      const len = outcome.tier === 'five_x_plus' ? 4 : 3;
      for (let i = 0; i < len; i++) {
        const [r, c] = line[i];
        nextGrid[r][c] = i === 2 && outcome.tier === 'five_x_plus' ? 'TNT' : symPick;
      }
    } else {
      nextGrid = [
        ['VAULT', 'J', 'Q', 'A', 'GOLD'],
        ['10', 'K', 'BAGS', '10', 'DIAMOND'],
        ['A', 'BAGS', 'J', 'Q', 'K'],
      ];
    }

    let totalMult = 0;
    const hits = new Set<string>();
    for (const line of FIVE_REEL_PAYLINES) {
      const syms = line.map(([r, c]) => nextGrid[r][c]);
      const firstReal = syms.find((s) => s !== 'TNT' && s !== 'SCATTER');
      if (!firstReal) continue;
      let matchLen = 0;
      for (let i = 0; i < 5; i++) {
        if (syms[i] === firstReal || syms[i] === 'TNT') matchLen++;
        else break;
      }
      const table = PIGGY_PAY[firstReal];
      if (matchLen === 2 && table.two) {
        totalMult += table.two;
        for (let i = 0; i < 2; i++) hits.add(`${line[i][0]}-${line[i][1]}`);
      } else if (matchLen >= 3) {
        totalMult += matchLen === 3 ? table.three : matchLen === 4 ? table.four : table.five;
        for (let i = 0; i < matchLen; i++) hits.add(`${line[i][0]}-${line[i][1]}`);
      }
    }

    const rawPayout = Math.round(wagerNow * totalMult * 100) / 100;
    const payout = calibrateSpinWin(rawPayout, wagerNow, outcome);
    const displayMult = wagerNow > 0 ? Math.round((payout / wagerNow) * 100) / 100 : 0;

    setGrid(nextGrid);
    setSpinNonce((n) => n + 1);
    setWinCells(payout > 0 ? hits : new Set());

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        wagerNow,
        payout,
        `Piggy Bank On It ${displayMult}x`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // ignore
    }

    if (!mountedRef.current) return;
    if (payout > 0) {
      setLastWin(payout);
      setBannerText(`VAULT WIN ${formatInr(payout)} (${displayMult}×)`);
      if (!muted) {
        if (displayMult >= 5) casinoAudio.playWinFanfare();
        else casinoAudio.playCashout();
      }
    } else {
      setBannerText('PLACE YOUR BETS!');
    }

    setSpinning(false);
    spinningRef.current = false;
  }, [effectiveBet, gameId, gameName, muted, onWalletUpdated, playable, turbo, winRatio]);

  useEffect(() => {
    if (spinning || !autoPlay) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) void spin();
    }, turbo ? 450 : 900);
    return () => window.clearTimeout(id);
  }, [autoPlay, spin, spinning, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <PiggySymbolArt sym="BANK" />, lines: [`5 - ${formatInr(bet * 200)}`, `4 - ${formatInr(bet * 20)}`, `3 - ${formatInr(bet * 5)}`, `2 - ${formatInr(bet * 0.5)}`] },
      { symbol: <PiggySymbolArt sym="VAULT" />, lines: [`5 - ${formatInr(bet * 100)}`, `4 - ${formatInr(bet * 15)}`, `3 - ${formatInr(bet * 3)}`] },
      { symbol: <PiggySymbolArt sym="BAGS" />, lines: [`5 - ${formatInr(bet * 50)}`, `4 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 2)}`] },
      { symbol: <PiggySymbolArt sym="GOLD" />, lines: [`5 - ${formatInr(bet * 50)}`, `4 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 2)}`] },
      { symbol: <PiggySymbolArt sym="DIAMOND" />, lines: [`5 - ${formatInr(bet * 20)}`, `4 - ${formatInr(bet * 5)}`, `3 - ${formatInr(bet * 1)}`] },
      { symbol: <GlossyCardLetter letter="A" palette="piggy" />, lines: [`5 - ${formatInr(bet * 10)}`, `4 - ${formatInr(bet * 2.5)}`, `3 - ${formatInr(bet * 0.5)}`] },
      { symbol: <GlossyCardLetter letter="K" palette="piggy" />, lines: [`5 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 0.5)}`] },
      { symbol: <GlossyCardLetter letter="10" palette="piggy" />, lines: [`5 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 0.5)}`] },
    ],
    [bet]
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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#78350f] via-[#271b0d] to-[#0f0a06]">
        {/* Bank Marble Atrium + Steel Vault Safe flanked by 2 Piggy Robbers (Exact Screenshot 014944!) */}
        <div className="shrink-0 px-2 pt-1.5 pb-1 bg-gradient-to-b from-[#fef3c7]/30 via-[#92400e]/30 to-transparent">
          <div className="text-center mb-1">
            <span className="text-[10px] font-black tracking-wider text-amber-200 uppercase">YOU CAN </span>
            <span className="text-sm font-black tracking-wide text-amber-400 drop-shadow-[0_2px_0_#451a03]">
              PIGGY BANK ON IT
            </span>
          </div>
          <div className="flex items-end justify-between gap-1.5 px-1">
            <div className="flex flex-col items-center leading-none">
              <span className="text-3xl drop-shadow">🐷</span>
              <span className="text-[10px]">💵🪙</span>
            </div>
            {/* Green Steel Bank Vault Door */}
            <div className="flex-1 max-w-[190px] h-[54px] rounded-xl bg-gradient-to-b from-[#1e4d40] via-[#13352c] to-[#0b211b] border-[3px] border-amber-400 shadow-lg flex items-center justify-between px-3 relative">
              <div className="px-1.5 py-0.5 rounded bg-red-600 border border-white/80 text-[7px] font-black text-white leading-tight -rotate-6">
                NO PIGGYS
              </div>
              <div className="w-9 h-9 rounded-full border-[3px] border-amber-300 bg-emerald-950/80 flex items-center justify-center shadow-inner">
                <span className={`text-amber-300 font-black text-base inline-block ${spinning ? 'pp-spin-orbit' : ''}`}>☸</span>
              </div>
              <div className="w-5 h-5 rounded-full border-2 border-slate-300 bg-slate-900" />
            </div>
            <div className="flex flex-col items-center leading-none">
              <span className="text-3xl drop-shadow">🐷</span>
              <span className="text-[10px]">🪙🪙</span>
            </div>
          </div>
        </div>

        {/* 5×3 DARK STEEL REEL BOX */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-2 py-0.5 min-h-0">
          <div className="rounded-2xl bg-gradient-to-b from-[#fef08a] via-[#d97706] to-[#78350f] p-[3.5px] shadow-[0_14px_34px_rgba(0,0,0,0.78)]">
            <div className="relative rounded-xl bg-[#070b12] p-1 grid grid-cols-5 gap-1 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/10 to-transparent z-10" />
              {[0, 1, 2, 3, 4].map((c) => (
                <div key={c} className="rounded-lg bg-gradient-to-b from-[#111827] via-[#151e31] to-[#0d1320] border border-amber-400/20 grid grid-rows-3 gap-1 p-0.5 overflow-hidden shadow-inner">
                  {[0, 1, 2].map((r) => {
                    const sym = grid[r][c];
                    const isWin = winCells.has(`${r}-${c}`);
                    const motion = getPpCellMotion(spinning, isWin, c, r, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${r}` : `settle-${r}-${spinNonce}`}
                        style={motion.style}
                        className={`h-[56px] flex items-center justify-center rounded-lg ${motion.className} ${
                          isWin ? 'ring-2 ring-amber-300 bg-amber-400/25 shadow-[0_0_16px_rgba(251,191,36,0.55)]' : ''
                        }`}
                      >
                        <PiggySymbolArt sym={sym} />
                      </div>
                    );
                  })}
                </div>
              ))}
              <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
            </div>
          </div>
        </div>

        {/* Status Banner */}
        <div className="relative z-10 shrink-0 text-center py-0.5">
          <span className="px-3.5 py-0.5 rounded-full bg-black/55 border border-amber-300/35 text-xs font-black tracking-wide text-amber-300 uppercase shadow">
            {bannerText}
          </span>
        </div>

        {/* Checkered Bank Floor Console: SPIN | BET BOOST */}
        <div className="shrink-0 px-2.5 pb-1.5 flex items-center justify-between gap-2">
          <div className="w-[92px] shrink-0 text-center">
            <span className="text-2xl drop-shadow">🏦💰</span>
          </div>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => void spin()}
            onChangeBet={setBet}
            ringColorClass="from-[#1e293b] to-[#020617] border-amber-300"
            centerBadge={<span className="text-lg">🐷</span>}
          />

          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setHigherChance((h) => !h);
            }}
            className={`w-[92px] shrink-0 rounded-xl border-2 px-1.5 py-1.5 text-center leading-tight transition active:scale-95 ${
              higherChance
                ? 'bg-emerald-700 border-amber-300 text-white'
                : 'bg-[#1e293b]/95 border-amber-300/80 text-amber-100'
            }`}
          >
            <div className="text-[10px] font-black text-amber-300 font-mono-num">{formatInr(effectiveBet)}</div>
            <div className="text-[7.5px] font-bold uppercase">BET BOOST</div>
            <div className="mt-0.5 inline-block px-2 py-[1px] rounded-full bg-black/45 text-[8px] font-black">
              {higherChance ? 'ON' : 'OFF'}
            </div>
          </button>
        </div>

        <PragmaticBottomFooter
          credit={playable}
          bet={effectiveBet}
          studioLabel="REEL KINGDOM · YOU CAN PIGGY BANK ON IT"
          autoPlay={autoPlay}
          turbo={turbo}
          muted={muted}
          disabled={spinning}
          onOpenRules={() => setShowRules(true)}
          onToggleAuto={() => setAutoPlay((a) => !a)}
          onToggleTurbo={() => setTurbo((t) => !t)}
          onOpenBet={() => setShowBet(true)}
          onToggleMute={() => setMuted((m) => !m)}
        />

        <PragmaticRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          subtitle="All symbols pay from left to right on adjacent reels starting from the leftmost reel."
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <PiggySymbolArt sym="TNT" />,
              text: 'WILD TNT appears on all reels and substitutes for all paying symbols to complete vault line wins.',
            },
            {
              symbol: <PiggySymbolArt sym="SCATTER" />,
              text: 'Twin Piggy Robbers appear across the reels for special vault bonus combos.',
            },
          ]}
        />

        <PragmaticBetSheet open={showBet} bet={bet} onSelectBet={setBet} onClose={() => setShowBet(false)} />
      </div>
    </ArcadeShell>
  );
};
