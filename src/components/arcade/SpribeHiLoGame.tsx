import React, { useCallback, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Play, RefreshCw } from 'lucide-react';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import {
  SpribeBetPill,
  SpribeBottomBar,
  SpribeMenuModal,
  SpribeRulesModal,
  type SpribeHistoryEntry,
} from './SpribeSharedUi';

interface SpribeHiLoGameProps {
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

type Suit = '♠' | '♥' | '♦' | '♣';

interface PlayingCard {
  id: number;
  rankIndex: number; // 0 = '2' ... 12 = 'A'
  rankLabel: string;
  suit: Suit;
  isRed: boolean;
  guessDir?: 'high' | 'low';
}

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
let cardCounter = 1;

function drawRandomCard(biasRankRange?: { min: number; max: number }): PlayingCard {
  const min = biasRankRange ? Math.max(0, biasRankRange.min) : 0;
  const max = biasRankRange ? Math.min(12, biasRankRange.max) : 12;
  const rankIndex = min + Math.floor(Math.random() * (max - min + 1));
  const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
  return {
    id: cardCounter++,
    rankIndex,
    rankLabel: RANKS[rankIndex],
    suit,
    isRed: suit === '♥' || suit === '♦',
  };
}

function getChoiceMultipliers(rankIndex: number): {
  lowLabel: string;
  highLabel: string;
  lowMult: number;
  highMult: number;
} {
  // Exact 13-rank Spribe Hi Lo odds (97% RTP):
  // If rank is 2 (idx 0): Low = Same only (1/13), High = Higher (12/13)
  // If rank is A (idx 12): High = Same only (1/13), Low = Lower (12/13)
  // Otherwise: Low or same = (rankIndex + 1)/13, High or same = (13 - rankIndex)/13
  if (rankIndex === 0) {
    return {
      lowLabel: 'Same',
      highLabel: 'Higher',
      lowMult: 12.61,
      highMult: 1.05,
    };
  }
  if (rankIndex === 12) {
    return {
      lowLabel: 'Lower',
      highLabel: 'Same',
      lowMult: 1.05,
      highMult: 12.61,
    };
  }
  const lowProb = (rankIndex + 1) / 13;
  const highProb = (13 - rankIndex) / 13;
  return {
    lowLabel: 'Low or same',
    highLabel: 'High or same',
    lowMult: Math.max(1.04, Math.round((0.97 / lowProb) * 100) / 100),
    highMult: Math.max(1.04, Math.round((0.97 / highProb) * 100) / 100),
  };
}

const CardFaceSvg: React.FC<{ card: PlayingCard; small?: boolean }> = ({ card, small = false }) => {
  const colorCls = card.isRed ? 'text-[#e11d48]' : 'text-[#1e293b]';
  const isCourt = card.rankIndex >= 9 && card.rankIndex <= 11;

  if (small) {
    return (
      <div className="relative w-11 h-14 rounded-md bg-white border border-black/15 shadow-sm flex flex-col justify-between p-1 shrink-0 overflow-hidden">
        <div className={`leading-none font-black text-xs ${colorCls}`}>
          <div>{card.rankLabel}</div>
          <div className="text-[11px] -mt-0.5">{card.suit}</div>
        </div>
        <div className={`self-end text-xl leading-none font-black ${colorCls} opacity-90`}>
          {card.suit}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-[106px] h-[146px] rounded-xl bg-white border border-black/15 shadow-[0_10px_24px_rgba(0,0,0,0.3)] flex flex-col justify-between p-2.5 overflow-hidden select-none">
      <div className={`leading-none font-black ${colorCls}`}>
        <div className="text-3xl tracking-tight">{card.rankLabel}</div>
        <div className="text-2xl -mt-0.5">{card.suit}</div>
      </div>

      {isCourt ? (
        <div className="self-end flex flex-col items-end">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center border-2 ${
              card.isRed
                ? 'bg-rose-50 border-rose-300 text-rose-600'
                : 'bg-indigo-50 border-indigo-300 text-indigo-800'
            }`}
          >
            <span className="text-2xl font-serif font-black">
              {card.rankLabel === 'K' ? '♔' : card.rankLabel === 'Q' ? '♕' : '♗'}
            </span>
          </div>
        </div>
      ) : (
        <div className={`self-end text-6xl leading-none ${colorCls} translate-y-1 translate-x-0.5`}>
          {card.suit}
        </div>
      )}
    </div>
  );
};

const BlueCardBack: React.FC<{ className?: string }> = ({ className = 'w-[106px] h-[146px]' }) => (
  <div
    className={`rounded-xl bg-white p-2 border border-black/15 shadow-[0_10px_24px_rgba(0,0,0,0.3)] select-none ${className}`}
  >
    <div
      className="w-full h-full rounded-lg bg-[#0d54e0] border border-blue-300/45"
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 4px, transparent 4px 10px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0 4px, transparent 4px 10px)',
      }}
    />
  </div>
);

export const SpribeHiLoGame: React.FC<SpribeHiLoGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState<number>(10);
  const [currentCard, setCurrentCard] = useState<PlayingCard>(() => drawRandomCard({ min: 4, max: 10 }));
  const [trail, setTrail] = useState<PlayingCard[]>([]);
  const [roundActive, setRoundActive] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [streak, setStreak] = useState<number>(0);
  const [multiplier, setMultiplier] = useState<number>(0);
  const [dealingCard, setDealingCard] = useState<PlayingCard | null>(null);
  const [outgoingCard, setOutgoingCard] = useState<PlayingCard | null>(null);
  const [dealSeq, setDealSeq] = useState<number>(0);
  const [resultFlash, setResultFlash] = useState<'win' | 'loss' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [winToast, setWinToast] = useState<number | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [history, setHistory] = useState<SpribeHistoryEntry[]>([]);

  const activeBetRef = useRef<number>(10);
  const mountedRef = useRef<boolean>(true);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;
  const odds = getChoiceMultipliers(currentCard.rankIndex);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const playSfx = useCallback(
    (fn: () => void) => {
      if (!muted) fn();
    },
    [muted]
  );

  const animateDealFromDeck = useCallback(
    async (prevCard: PlayingCard, nextCard: PlayingCard) => {
      setOutgoingCard(prevCard);
      setDealingCard(nextCard);
      setDealSeq((n) => n + 1);
      playSfx(() => casinoAudio.playPegTick(1.15));

      await new Promise<void>((r) => window.setTimeout(r, 470));
      if (!mountedRef.current) return;

      setCurrentCard(nextCard);
      setDealingCard(null);
      setOutgoingCard(null);
    },
    [playSfx]
  );

  const skipStartingCard = async () => {
    if (roundActive || busy) return;
    setBusy(true);
    setResultFlash(null);
    const nextCard = drawRandomCard();
    await animateDealFromDeck(currentCard, nextCard);
    if (mountedRef.current) {
      setBusy(false);
    }
  };

  const startRound = async () => {
    if (roundActive || busy) return;
    casinoAudio.unlock();
    setErrorMsg(null);
    setResultFlash(null);
    setWinToast(null);

    if (playable < bet) {
      setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
      playSfx(() => casinoAudio.playLossThud());
      return;
    }

    setBusy(true);
    playSfx(() => casinoAudio.playButtonClick());
    try {
      const updated = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
      activeBetRef.current = bet;
      setTrail([]);
      setStreak(0);
      setMultiplier(1.0);
      setRoundActive(true);
    } catch (err) {
      if (mountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to start round.');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleGuess = async (dir: 'low' | 'high') => {
    if (!roundActive || busy) return;
    setBusy(true);
    setResultFlash(null);

    const prevCard = currentCard;
    const nextCard = drawRandomCard();

    await animateDealFromDeck(prevCard, nextCard);
    if (!mountedRef.current) return;

    let won = false;
    if (prevCard.rankIndex === 0) {
      won = dir === 'low' ? nextCard.rankIndex === 0 : nextCard.rankIndex > 0;
    } else if (prevCard.rankIndex === 12) {
      won = dir === 'high' ? nextCard.rankIndex === 12 : nextCard.rankIndex < 12;
    } else {
      won = dir === 'low' ? nextCard.rankIndex <= prevCard.rankIndex : nextCard.rankIndex >= prevCard.rankIndex;
    }

    const chosenMult = dir === 'low' ? odds.lowMult : odds.highMult;
    setTrail((prev) => [...prev.slice(-6), { ...prevCard, guessDir: dir }]);

    if (won) {
      const nextMult = Math.round((streak === 0 ? chosenMult : multiplier * chosenMult) * 100) / 100;
      setStreak((s) => s + 1);
      setMultiplier(nextMult);
      setResultFlash('win');
      playSfx(() => casinoAudio.playPegTick(1.45));
      window.setTimeout(() => {
        if (mountedRef.current) setResultFlash(null);
      }, 360);
      setBusy(false);
    } else {
      // Loss — settle 0 payout
      setResultFlash('loss');
      playSfx(() => casinoAudio.playLossThud());
      const stake = activeBetRef.current;
      try {
        const updated = await arcadePayout(gameId, gameName, stake, 0, `Hi Lo bust on ${nextCard.rankLabel}${nextCard.suit}`);
        if (mountedRef.current) onWalletUpdated(updated);
      } catch {
        // non-fatal
      }
      if (!mountedRef.current) return;
      setHistory((prev) => [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          bet: stake,
          win: 0,
          detail: `Hi Lo · Bust (${nextCard.rankLabel}${nextCard.suit})`,
        },
        ...prev.slice(0, 19),
      ]);
      setRoundActive(false);
      setStreak(0);
      setMultiplier(0);
      setBusy(false);
    }
  };

  const handleCashOut = async () => {
    if (!roundActive || busy || streak === 0) return;
    setBusy(true);
    const stake = activeBetRef.current;
    const payout = Math.round(stake * multiplier * 100) / 100;
    playSfx(() => casinoAudio.playCashout());

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        stake,
        payout,
        `Hi Lo Cashout · ${streak} cards · ${multiplier.toFixed(2)}x`
      );
      onWalletUpdated(updated);
    } catch {
      // non-fatal
    }

    setWinToast(payout);
    window.setTimeout(() => setWinToast(null), 2600);
    setHistory((prev) => [
      {
        id: Date.now(),
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        bet: stake,
        win: payout,
        detail: `Hi Lo · ${streak} cards (${multiplier.toFixed(2)}x)`,
      },
      ...prev.slice(0, 19),
    ]);
    setRoundActive(false);
    setStreak(0);
    setMultiplier(0);
    setBusy(false);
  };

  const cashOutAmount = Math.round(activeBetRef.current * multiplier * 100) / 100;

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#b77000] via-[#c98b00] to-[#cfa300]">
        {/* TOP STRIP: Card History Tray + Streak & Multiplier Badge (Exact Screenshot 010006) */}
        <div className="shrink-0 p-2.5 flex items-stretch gap-2">
          <div className="flex-1 min-h-[64px] rounded-xl bg-black/25 border border-black/15 px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto">
            {trail.length === 0 ? (
              <span className="text-[11px] font-semibold text-amber-100/50 pl-1">
                Drawn cards appear here
              </span>
            ) : (
              trail.map((c) => (
                <div key={c.id} className="relative shrink-0">
                  <CardFaceSvg card={c} small />
                  {c.guessDir && (
                    <span
                      className={`absolute -left-1.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full flex items-center justify-center text-white shadow ${
                        c.guessDir === 'high' ? 'bg-orange-500' : 'bg-blue-600'
                      }`}
                    >
                      {c.guessDir === 'high' ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="w-[74px] shrink-0 rounded-xl bg-black/25 border border-black/15 px-1.5 py-2 flex flex-col items-center justify-center gap-1">
            <div className="flex items-center gap-1 text-white font-black text-sm leading-none">
              <span className="text-amber-200 text-xs">🂠</span>
              <span className="font-mono-num">{streak}</span>
            </div>
            <span className="w-full py-0.5 rounded-full bg-[#1db900] text-slate-950 text-[11px] font-black font-mono-num text-center leading-tight">
              {streak > 0 ? `${multiplier.toFixed(2)}x` : '0.00x'}
            </span>
          </div>
        </div>

        {/* CENTER PLAY STAGE: A > 2 Scale + Active Card + Blue Deck Stack */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 gap-5 overflow-visible">
          <div className="flex items-center justify-center gap-4 overflow-visible">
            {/* Vertical A > 2 Rank Guide */}
            <div className="flex flex-col items-center gap-1 text-amber-200/75 font-black text-xs select-none">
              <span className="px-1.5 py-0.5 rounded border border-amber-200/50 leading-none">
                A ♠
              </span>
              <ChevronDown className="w-4 h-4 text-amber-200/70" />
              <span className="px-1.5 py-0.5 rounded border border-amber-200/50 leading-none">
                2 ♠
              </span>
            </div>

            {/* Active Face-Up Card Slot with 3D Deal-From-Deck Animation */}
            <div className="relative w-[106px] h-[146px] perspective-800 overflow-visible z-20">
              {/* Resting Active Card (shown when not mid-deal) */}
              {!dealingCard && (
                <div
                  className={`rounded-xl transition-shadow duration-200 ${
                    resultFlash === 'win'
                      ? 'ring-4 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.7)]'
                      : resultFlash === 'loss'
                      ? 'ring-4 ring-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.7)]'
                      : ''
                  }`}
                >
                  <CardFaceSvg card={currentCard} />
                </div>
              )}

              {/* Previous Card gently sliding off to the left as the new card lands */}
              {outgoingCard && (
                <div
                  key={`out-${dealSeq}`}
                  className="pointer-events-none absolute inset-0 z-10 animate-spribe-discard"
                >
                  <CardFaceSvg card={outgoingCard} />
                </div>
              )}

              {/* New Card physically lifting off the adjacent blue deck & flipping face-up */}
              {dealingCard && (
                <div
                  key={`deal-${dealSeq}`}
                  className="pointer-events-none absolute inset-0 z-30 preserve-3d animate-spribe-deal"
                >
                  <div className="absolute inset-0 backface-hidden">
                    <CardFaceSvg card={dealingCard} />
                  </div>
                  <div className="absolute inset-0 backface-hidden rotate-y-180">
                    <BlueCardBack />
                  </div>
                </div>
              )}
            </div>

            {/* Classic Spribe Blue Patterned Deck Stack (recoils subtly as top card lifts off) */}
            <div
              key={dealSeq > 0 ? `deck-${dealSeq}` : 'deck-idle'}
              className={`relative z-10 w-[84px] h-[116px] rounded-xl bg-white p-1.5 shadow-[0_5px_0_#cbd5e1,0_9px_0_#94a3b8,0_14px_22px_rgba(0,0,0,0.34)] border border-black/10 ${
                dealSeq > 0 ? 'animate-spribe-deck-recoil' : ''
              }`}
            >
              <div
                className="w-full h-full rounded-lg bg-[#0d54e0] border border-blue-300/40"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 4px, transparent 4px 10px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0 4px, transparent 4px 10px)',
                }}
              />
            </div>
          </div>

          {/* Idle: Skip Card Pill | Active: Low / High Glossy Choice Buttons */}
          {!roundActive ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void skipStartingCard()}
              className="px-5 py-1.5 rounded-full border-2 border-white/80 bg-white/10 hover:bg-white/20 text-white text-xs font-black flex items-center gap-1.5 active:scale-95 disabled:opacity-55 transition shadow"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Skip Card</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-3 w-full max-w-[300px]">
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGuess('low')}
                  className="w-full py-2.5 px-3 rounded-full bg-gradient-to-b from-[#1e88ff] to-[#004ec2] border-2 border-black/60 shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_2px_2px_rgba(255,255,255,0.35)] text-white active:scale-95 disabled:opacity-55 transition flex flex-col items-center leading-tight"
                >
                  <ChevronDown className="w-4 h-4 -mb-0.5" />
                  <span className="text-xs font-black">{odds.lowLabel}</span>
                </button>
                <span className="px-3 py-0.5 rounded-full bg-black/25 text-white text-[11px] font-black font-mono-num">
                  {odds.lowMult.toFixed(2)}x
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGuess('high')}
                  className="w-full py-2.5 px-3 rounded-full bg-gradient-to-b from-[#f59e0b] to-[#c25e00] border-2 border-black/60 shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_2px_2px_rgba(255,255,255,0.35)] text-white active:scale-95 disabled:opacity-55 transition flex flex-col items-center leading-tight"
                >
                  <ChevronUp className="w-4 h-4 -mb-0.5" />
                  <span className="text-xs font-black">{odds.highLabel}</span>
                </button>
                <span className="px-3 py-0.5 rounded-full bg-black/25 text-white text-[11px] font-black font-mono-num">
                  {odds.highMult.toFixed(2)}x
                </span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM BET / CASHOUT CONSOLE */}
        <div className="shrink-0 px-3 pt-2.5 pb-2 bg-black/20 border-t border-white/15 space-y-2">
          {errorMsg && (
            <div className="rounded-lg bg-rose-950/80 border border-rose-400/60 px-2.5 py-1 text-[11px] font-bold text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          <div className="max-w-[270px] mx-auto">
            {!roundActive ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void startRound()}
                className="w-full h-11 rounded-full bg-gradient-to-b from-[#499b00] to-[#2d6900] border-2 border-black/75 shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.35)] text-white font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-55 transition"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>BET</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || streak === 0}
                onClick={() => void handleCashOut()}
                className="w-full h-11 rounded-full bg-gradient-to-b from-[#d19a52] to-[#9c6927] border-2 border-black/75 shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.35)] text-white font-black text-xs tracking-wider uppercase flex flex-col items-center justify-center leading-tight active:scale-[0.98] disabled:opacity-55 transition"
              >
                <span>CASH OUT</span>
                <span className="px-2.5 py-[1px] mt-0.5 rounded-full bg-black/35 font-mono-num text-[11px]">
                  {streak > 0 ? `${cashOutAmount.toFixed(2)} INR` : 'PICK LOW OR HIGH'}
                </span>
              </button>
            )}
          </div>

          <SpribeBetPill
            bet={bet}
            disabled={roundActive || busy}
            themeBgClass="bg-[#c97e00]/85"
            themeBorderClass="border-black/25"
            onChangeBet={setBet}
            muted={muted}
          />
        </div>

        <SpribeBottomBar
          gameLabel="HI LO"
          balance={playable}
          lastWinToast={winToast}
          pillBgClass="bg-[#b57200]"
          onOpenRules={() => setShowRules(true)}
          onOpenMenu={() => setShowMenu(true)}
        />

        <SpribeRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          spec={{
            title: 'HI LO',
            accentColor: '#f59e0b',
            icon: <span className="text-xl font-black">🂠</span>,
            introBullets: [
              'In Hi Lo player is guessing whether the next card will be higher (or same) or lower (or same) than the current one;',
              'Multiplier of each choice is shown beneath the corresponding button;',
              'With each correctly guessed card overall bet multiplier increases;',
              'Player can cash out winnings at any time by clicking the "Cash Out" button.',
            ],
          }}
        />

        <SpribeMenuModal
          open={showMenu}
          muted={muted}
          history={history}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenRules={() => setShowRules(true)}
          onClose={() => setShowMenu(false)}
        />
      </div>
    </ArcadeShell>
  );
};
