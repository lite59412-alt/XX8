import React, { useState } from 'react';
import { Coins, History, Menu, Minus, Plus, Volume2, VolumeX, X } from 'lucide-react';
import { casinoAudio } from '../../lib/casinoAudio';
import { MAX_BET, MIN_BET, clampBet } from './BetAmountControl';

export const SPRIBE_BET_PRESETS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

export interface SpribeHistoryEntry {
  id: number;
  time: string;
  bet: number;
  win: number;
  detail: string;
}

export interface SpribeRuleSpec {
  title: string;
  accentColor: string;
  icon: React.ReactNode;
  introBullets: string[];
  hasAutoPlay?: boolean;
}

export const SpribeBetPill: React.FC<{
  bet: number;
  disabled?: boolean;
  themeBgClass: string;
  themeBorderClass: string;
  onChangeBet: (next: number) => void;
  muted?: boolean;
}> = ({ bet, disabled = false, themeBgClass, themeBorderClass, onChangeBet, muted = false }) => {
  const [openPresets, setOpenPresets] = useState(false);

  const clickSfx = () => {
    if (!muted) casinoAudio.playButtonClick();
  };

  const stepBet = (dir: 1 | -1) => {
    if (disabled) return;
    clickSfx();
    if (dir === 1) {
      const next = SPRIBE_BET_PRESETS.find((p) => p > bet);
      onChangeBet(clampBet(next ?? Math.min(MAX_BET, bet + 500)));
    } else {
      const prev = [...SPRIBE_BET_PRESETS].reverse().find((p) => p < bet);
      onChangeBet(clampBet(prev ?? MIN_BET));
    }
  };

  return (
    <div className="relative w-full max-w-[270px] mx-auto">
      {openPresets && !disabled && (
        <div className="absolute bottom-full left-0 right-0 mb-2 z-30 p-2 rounded-2xl bg-[#181b22]/95 border border-white/15 shadow-2xl grid grid-cols-5 gap-1.5">
          {SPRIBE_BET_PRESETS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => {
                clickSfx();
                onChangeBet(amt);
                setOpenPresets(false);
              }}
              className={`py-1.5 rounded-lg text-[11px] font-black font-mono-num transition ${
                bet === amt
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {amt}
            </button>
          ))}
        </div>
      )}

      <div
        className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-full border ${themeBgClass} ${themeBorderClass} shadow-inner`}
      >
        <div className="flex-1 flex flex-col items-center">
          <span className="text-[10px] font-semibold text-white/85 leading-none mb-0.5">
            Bet INR
          </span>
          <div className="w-full py-0.5 px-2.5 rounded-full bg-black/30 border border-white/15 text-center text-xs font-black font-mono-num text-white">
            {bet.toFixed(2)}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={() => stepBet(-1)}
            aria-label="Decrease Bet"
            className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 border border-white/25 flex items-center justify-center text-white disabled:opacity-45 active:scale-95 transition"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              clickSfx();
              setOpenPresets((v) => !v);
            }}
            aria-label="Preset Bets"
            className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 border border-white/25 flex items-center justify-center text-white disabled:opacity-45 active:scale-95 transition"
          >
            <Coins className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => stepBet(1)}
            aria-label="Increase Bet"
            className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 border border-white/25 flex items-center justify-center text-white disabled:opacity-45 active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const SpribeBottomBar: React.FC<{
  gameLabel: string;
  balance: number;
  lastWinToast: number | null;
  pillBgClass: string;
  onOpenRules: () => void;
  onOpenMenu: () => void;
}> = ({ gameLabel, balance, lastWinToast, pillBgClass, onOpenRules, onOpenMenu }) => {
  return (
    <div className="shrink-0 px-2.5 py-1.5 bg-black/25 border-t border-white/15 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <span
          className={`px-3.5 py-1 rounded-full border border-white/25 text-[11px] font-black tracking-wide text-white uppercase shadow-sm ${pillBgClass}`}
        >
          {gameLabel}
        </span>
        <button
          type="button"
          onClick={onOpenRules}
          aria-label="Game Rules"
          className="w-6 h-6 rounded-full bg-amber-500 hover:bg-amber-400 border border-black/35 text-slate-950 text-xs font-black flex items-center justify-center shadow active:scale-95 transition"
        >
          ?
        </button>
      </div>

      <div className="flex items-center gap-2 min-w-0">
        {lastWinToast !== null && lastWinToast > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black font-mono-num shadow animate-pulse whitespace-nowrap">
            +{lastWinToast.toFixed(2)} INR
          </span>
        )}
        <div className="text-right leading-none whitespace-nowrap">
          <span className="text-xs font-black font-mono-num text-white">
            {balance.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
          <span className="text-[10px] font-semibold text-white/65 ml-1">INR</span>
        </div>
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Menu"
          className="w-7 h-7 rounded-full bg-black/30 hover:bg-black/50 border border-white/20 flex items-center justify-center text-white active:scale-95 transition shrink-0"
        >
          <Menu className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const SpribeRulesModal: React.FC<{
  open: boolean;
  spec: SpribeRuleSpec;
  onClose: () => void;
}> = ({ open, spec, onClose }) => {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="w-full max-h-[86%] rounded-2xl bg-[#202227] border border-white/15 shadow-2xl flex flex-col overflow-hidden text-slate-200">
        <div className="shrink-0 px-4 py-3 bg-[#262930] border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-black tracking-wider uppercase text-white">GAME RULES</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rules"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs leading-relaxed">
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <span className="inline-flex items-center justify-center" style={{ color: spec.accentColor }}>
              {spec.icon}
            </span>
            <h3 className="text-base font-black tracking-wide text-white uppercase">{spec.title}</h3>
          </div>

          <ul className="space-y-1.5 text-slate-300">
            {spec.introBullets.map((line, i) => (
              <li key={i}>- {line}</li>
            ))}
          </ul>

          <div className="border-t border-white/10 pt-3 space-y-1.5">
            <div className="text-[11px] font-black tracking-wider text-white uppercase">
              GAME INTERFACE
            </div>
            <ul className="space-y-1 text-slate-300">
              <li>- Bets can be made from the bet panel using predefined amounts or (-) / (+) controls;</li>
              <li>- Player balance shows available funds to play;</li>
              <li>- Sound and Bet History can be accessed from the game menu;</li>
              <li>- Game information and rules can be accessed anytime from the (?) button.</li>
            </ul>
          </div>

          {spec.hasAutoPlay && (
            <div className="border-t border-white/10 pt-3 space-y-1.5">
              <div className="text-[11px] font-black tracking-wider text-white uppercase">
                AUTO PLAY
              </div>
              <ul className="space-y-1 text-slate-300">
                <li>- Auto Play is toggled using the circular Auto Play button on the bet panel;</li>
                <li>- You can stop Auto Play at any moment by tapping the button again.</li>
              </ul>
            </div>
          )}

          <div className="border-t border-white/10 pt-3 space-y-1.5">
            <div className="text-[11px] font-black tracking-wider text-white uppercase">
              ADDITIONAL INFORMATION
            </div>
            <ul className="space-y-1 text-slate-300">
              <li>- All wins are calculated in INR and credited directly to your wallet balance.</li>
              <li>- In the event of connection loss during an active round, active winnings settle safely.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SpribeMenuModal: React.FC<{
  open: boolean;
  muted: boolean;
  history: SpribeHistoryEntry[];
  onToggleMute: () => void;
  onOpenRules: () => void;
  onClose: () => void;
}> = ({ open, muted, history, onToggleMute, onOpenRules, onClose }) => {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-h-[82%] rounded-2xl bg-[#202227] border border-white/15 shadow-2xl flex flex-col overflow-hidden text-slate-200">
        <div className="shrink-0 px-4 py-3 bg-[#262930] border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-black tracking-wider uppercase text-white">GAME MENU</span>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 space-y-3 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center gap-2 text-xs font-bold text-white"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              <span>Sound: {muted ? 'Off' : 'On'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRules();
              }}
              className="py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center gap-2 text-xs font-bold text-white"
            >
              <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black inline-flex items-center justify-center">
                ?
              </span>
              <span>Game Rules</span>
            </button>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2">
              <History className="w-3.5 h-3.5" />
              <span>Recent Bet History</span>
            </div>
            {history.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 rounded-xl bg-black/25">
                No rounds played yet this session.
              </div>
            ) : (
              <div className="space-y-1.5">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between text-[11px]"
                  >
                    <div>
                      <div className="font-bold text-white">{h.detail}</div>
                      <div className="text-[10px] text-slate-400">
                        {h.time} · Bet ₹{h.bet.toFixed(2)}
                      </div>
                    </div>
                    <div
                      className={`font-black font-mono-num ${
                        h.win > 0 ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {h.win > 0 ? `+₹${h.win.toFixed(2)}` : '₹0.00'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
