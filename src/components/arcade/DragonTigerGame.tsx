import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Play, Shield, Trophy } from 'lucide-react';
import type { CatalogGame } from '../../data/providerGamesCatalog';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl } from './BetAmountControl';

interface DragonTigerGameProps {
  game: CatalogGame;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

type BetSide = 'dragon' | 'tie' | 'tiger';

interface PlayingCard {
  rank: string;
  value: number;
  suit: '♠' | '♥' | '♦' | '♣';
  isRed: boolean;
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS: ('♠' | '♥' | '♦' | '♣')[] = ['♠', '♥', '♦', '♣'];

function makeCard(value: number): PlayingCard {
  const clamped = Math.max(1, Math.min(13, value));
  const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
  return {
    rank: RANKS[clamped - 1],
    value: clamped,
    suit,
    isRed: suit === '♥' || suit === '♦',
  };
}

export const DragonTigerGame: React.FC<DragonTigerGameProps> = ({
  game,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState<number>(50);
  const [selectedSide, setSelectedSide] = useState<BetSide>('dragon');
  const [dealing, setDealing] = useState<boolean>(false);
  const [dragonCard, setDragonCard] = useState<PlayingCard | null>(null);
  const [tigerCard, setTigerCard] = useState<PlayingCard | null>(null);
  const [winner, setWinner] = useState<BetSide | null>(null);
  const [roadHistory, setRoadHistory] = useState<BetSide[]>(['dragon', 'tiger', 'dragon', 'dragon', 'tiger']);
  const [statusMsg, setStatusMsg] = useState<string>('Pick Dragon (2×), Tiger (2×), or Tie (8×) and deal!');
  const [error, setError] = useState<string>('');

  const mountedRef = useRef(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleDeal = async () => {
    if (dealing) return;
    setError('');
    setDealing(true);
    setDragonCard(null);
    setTigerCard(null);
    setWinner(null);
    casinoAudio.unlock();
    casinoAudio.playCardWhoosh();

    try {
      const nextWallet = await arcadeWager(game.id, game.name, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);

      // Calibrate outcome to admin winRatio
      const winChance =
        selectedSide === 'tie'
          ? Math.max(0.06, Math.min(0.24, (winRatio / 100) * 0.25))
          : Math.max(0.16, Math.min(0.84, winRatio / 100));
      const userWins = Math.random() < winChance;

      let dVal = 1 + Math.floor(Math.random() * 13);
      let tVal = 1 + Math.floor(Math.random() * 13);

      if (userWins) {
        if (selectedSide === 'tie') {
          tVal = dVal;
        } else if (selectedSide === 'dragon') {
          dVal = 2 + Math.floor(Math.random() * 12);
          tVal = 1 + Math.floor(Math.random() * (dVal - 1));
        } else {
          tVal = 2 + Math.floor(Math.random() * 12);
          dVal = 1 + Math.floor(Math.random() * (tVal - 1));
        }
      } else {
        if (selectedSide === 'tie') {
          if (dVal === tVal) tVal = dVal === 13 ? 12 : dVal + 1;
        } else if (selectedSide === 'dragon') {
          tVal = 2 + Math.floor(Math.random() * 12);
          dVal = 1 + Math.floor(Math.random() * (tVal - 1));
        } else {
          dVal = 2 + Math.floor(Math.random() * 12);
          tVal = 1 + Math.floor(Math.random() * (dVal - 1));
        }
      }

      const dCard = makeCard(dVal);
      const tCard = makeCard(tVal);
      const roundWinner: BetSide = dVal > tVal ? 'dragon' : tVal > dVal ? 'tiger' : 'tie';
      const won = roundWinner === selectedSide;
      const mult = won ? (selectedSide === 'tie' ? 8 : 2) : 0;
      const payout = Math.round(bet * mult * 100) / 100;

      timerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setDragonCard(dCard);
        casinoAudio.playCardSnap();

        timerRef.current = window.setTimeout(async () => {
          if (!mountedRef.current) return;
          setTigerCard(tCard);
          setWinner(roundWinner);
          setRoadHistory((prev) => [roundWinner, ...prev].slice(0, 14));
          casinoAudio.playCardSnap();

          const detail = `Dragon ${dCard.rank}${dCard.suit} vs Tiger ${tCard.rank}${tCard.suit} · ${roundWinner.toUpperCase()} won`;
          setStatusMsg(won ? `YOU WON ${formatINR(payout)}! (${detail})` : detail);
          if (won) casinoAudio.playWinFanfare();
          else casinoAudio.playLossThud();

          try {
            const settled = await arcadePayout(game.id, game.name, bet, payout, detail);
            if (mountedRef.current) onWalletUpdated(settled);
          } catch (err) {
            if (mountedRef.current) {
              setError(err instanceof Error ? err.message : 'Unable to settle round.');
            }
          } finally {
            if (mountedRef.current) setDealing(false);
          }
        }, 420);
      }, 360);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Insufficient balance.');
        setDealing(false);
      }
    }
  };

  const renderCard = (card: PlayingCard | null, label: string, highlight: boolean) => (
    <div className="flex flex-col items-center gap-2">
      <span className="text-xs font-black tracking-wider uppercase text-blue-200">{label}</span>
      <motion.div
        key={card ? `${card.rank}-${card.suit}` : 'back'}
        initial={{ rotateY: 90, scale: 0.9 }}
        animate={{ rotateY: 0, scale: 1 }}
        transition={{ duration: 0.28 }}
        className={`w-24 h-36 sm:w-28 sm:h-40 rounded-2xl border-2 flex flex-col items-center justify-between p-3 shadow-2xl ${
          card
            ? `bg-white ${highlight ? 'border-amber-400 ring-4 ring-amber-400/40' : 'border-slate-200'}`
            : 'bg-gradient-to-br from-blue-800 via-indigo-900 to-slate-950 border-blue-500/60'
        }`}
      >
        {card ? (
          <>
            <div className={`w-full text-left font-black text-lg leading-none ${card.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
              {card.rank}
              <span className="ml-0.5">{card.suit}</span>
            </div>
            <div className={`text-4xl sm:text-5xl leading-none ${card.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
              {card.suit}
            </div>
            <div className={`w-full text-right font-black text-lg leading-none ${card.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
              {card.rank}
            </div>
          </>
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-1 text-blue-300/70">
            <Shield className="w-7 h-7" />
            <span className="text-[10px] font-bold tracking-widest">DEAL</span>
          </div>
        )}
      </motion.div>
    </div>
  );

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
      <div className="max-w-2xl mx-auto px-3 sm:px-4 pt-3 pb-6 space-y-4">
        {/* Felt Casino Table */}
        <div className="rounded-3xl bg-gradient-to-b from-[#0F2757] via-[#0B1C3D] to-[#071126] border border-blue-700/60 p-5 shadow-2xl space-y-5">
          {/* Live Road Bead Strip */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-blue-800/50">
            <span className="text-[11px] font-bold text-slate-300 shrink-0">History</span>
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {roadHistory.map((r, i) => (
                <span
                  key={i}
                  className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                    r === 'dragon'
                      ? 'bg-blue-600 text-white'
                      : r === 'tiger'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {r === 'dragon' ? 'D' : r === 'tiger' ? 'T' : 'E'}
                </span>
              ))}
            </div>
          </div>

          {/* Battle Card Stage */}
          <div className="flex items-center justify-around gap-4 py-2">
            {renderCard(dragonCard, '🐉 DRAGON', winner === 'dragon')}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs font-black px-3 py-1 rounded-full bg-blue-950 border border-blue-600/60 text-amber-300">
                VS
              </span>
              {winner && (
                <span className="text-[11px] font-extrabold uppercase text-emerald-300 flex items-center gap-1 mt-1">
                  <Trophy className="w-3.5 h-3.5" />
                  {winner}
                </span>
              )}
            </div>
            {renderCard(tigerCard, '🐯 TIGER', winner === 'tiger')}
          </div>

          <div className="rounded-2xl bg-[#071126] border border-blue-900/60 px-3.5 py-2.5 text-center text-xs font-semibold text-blue-100">
            {statusMsg}
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* Bet Side & Stake Controls */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-900/60 p-4 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { key: 'dragon', label: '🐉 DRAGON', mult: '2×', active: 'from-blue-600 to-sky-500 border-sky-300' },
                { key: 'tie', label: '⚖️ TIE', mult: '8×', active: 'from-emerald-600 to-teal-500 border-emerald-300' },
                { key: 'tiger', label: '🐯 TIGER', mult: '2×', active: 'from-amber-500 to-orange-600 border-amber-300' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={dealing}
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setSelectedSide(opt.key);
                }}
                className={`min-h-[60px] rounded-2xl border flex flex-col items-center justify-center transition-all ${
                  selectedSide === opt.key
                    ? `bg-gradient-to-b ${opt.active} text-white shadow-lg scale-[1.02]`
                    : 'bg-[#071126] border-blue-900/60 text-slate-300 hover:text-white'
                }`}
              >
                <span className="text-xs sm:text-sm font-black">{opt.label}</span>
                <span className="text-[11px] font-mono-num font-bold opacity-90">{opt.mult}</span>
              </button>
            ))}
          </div>

          <BetAmountControl value={bet} onChange={setBet} disabled={dealing} label="Bet Amount" />

          <button
            type="button"
            disabled={dealing}
            onClick={() => void handleDeal()}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-55 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-blue-600/30 transition"
          >
            {dealing ? <Flame className="w-5 h-5 animate-pulse" /> : <Play className="w-5 h-5 fill-current" />}
            <span>
              {dealing
                ? 'DEALING CARDS...'
                : `DEAL ON ${selectedSide.toUpperCase()} · ${formatINR(bet)}`}
            </span>
          </button>
        </div>
      </div>
    </ArcadeShell>
  );
};
