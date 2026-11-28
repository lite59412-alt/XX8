import React, { useMemo, useState } from 'react';
import { ChevronLeft, Flame, Gamepad2, Search, X } from 'lucide-react';
import {
  PROVIDER_GAMES_CATALOG,
  PROVIDERS,
  type CatalogGame,
  type ProviderId,
} from '../data/providerGamesCatalog';
import { JILI_COVER_ART } from '../data/jiliCoverArt';

interface GamesLobbyTabProps {
  recentGameIds: string[];
  onLaunchGame: (game: CatalogGame) => void;
  onBackHome?: () => void;
}

type LobbySubTab = 'all' | 'hot' | 'recent';

const HOT_GAME_ORDER: string[] = [
  'jili-gorush',
  'jili-mines',
  'jili-money-coming',
  'jili-coin-flip',
  'jili-color-game',
  'inout-squid-game',
  'inout-twist-xmas',
  'inout-cricket-road',
  'inout-chicken-road-2',
  'spribe-hilo',
  'spribe-goal',
  'spribe-hotline',
  'spribe-keno',
  'spribe-mini-roulette',
];

export const GamesLobbyTab: React.FC<GamesLobbyTabProps> = ({
  recentGameIds,
  onLaunchGame,
  onBackHome,
}) => {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('JILI');
  const [subTab, setSubTab] = useState<LobbySubTab>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const activeProviderMeta = useMemo(
    () => PROVIDERS.find((p) => p.id === selectedProvider) || PROVIDERS[0],
    [selectedProvider]
  );

  const displayedGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    // When searching, search across ALL providers so user always finds any game instantly
    let list =
      q.length > 0 || selectedProvider === 'ALL'
        ? PROVIDER_GAMES_CATALOG
        : PROVIDER_GAMES_CATALOG.filter((g) => g.provider === selectedProvider);

    if (subTab === 'hot') {
      const hotOrderMap = new Map(HOT_GAME_ORDER.map((id, idx) => [id, idx]));
      list = list
        .filter((g) => g.isHot)
        .sort((a, b) => (hotOrderMap.get(a.id) ?? 999) - (hotOrderMap.get(b.id) ?? 999));
    } else if (subTab === 'recent') {
      const orderMap = new Map(recentGameIds.map((id, idx) => [id, idx]));
      list = list
        .filter((g) => orderMap.has(g.id))
        .sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));
    }

    if (q.length > 0) {
      list = list.filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.provider.toLowerCase().includes(q) ||
          g.providerBadge.toLowerCase().includes(q) ||
          g.tagline.toLowerCase().includes(q)
      );
    }

    return list;
  }, [recentGameIds, searchQuery, selectedProvider, subTab]);

  return (
    <div className="space-y-3.5">
      {/* Top Provider Title Bar (Matches screenshot header in our Deep Royal Blue theme) */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Back to Home"
              className="w-9 h-9 rounded-xl bg-[#0D1B38] hover:bg-[#152B58] border border-blue-900/60 flex items-center justify-center text-blue-200 shrink-0 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-wide uppercase truncate">
              {searchQuery.trim()
                ? 'SEARCH RESULTS'
                : subTab === 'hot' && selectedProvider === 'ALL'
                ? 'HOT GAMES'
                : activeProviderMeta.label}
            </h1>
          </div>
        </div>
        <span className="text-xs font-mono-num text-blue-300/80 whitespace-nowrap shrink-0">
          {displayedGames.length} games
        </span>
      </div>

      {/* Rounded Search Bar (Matches screenshot design in Royal Blue) */}
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search games or providers (Chicken Road, Fortune Gems, Aviator...)"
          className="w-full min-h-[46px] pl-4 pr-11 rounded-full bg-[#0D1B38] border border-blue-800/70 focus:border-sky-400 focus:outline-none text-sm text-white placeholder:text-slate-400 shadow-inner"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-blue-900/60 hover:bg-blue-800 text-blue-200 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <Search className="w-5 h-5 text-sky-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
      </div>

      {/* 3-Tab Segmented Bar: All | Hot | Recent */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0B1730] border border-blue-900/60">
        {(
          [
            ['all', 'All'],
            ['hot', 'Hot'],
            ['recent', 'Recent'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setSubTab(key);
              if (key === 'hot') {
                setSelectedProvider('ALL');
              }
            }}
            className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              subTab === key
                ? 'bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 text-white shadow-lg shadow-blue-600/30'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Split Lobby: Left Provider Sidebar + Right 3-Column Game Grid */}
      <div className="flex items-start gap-2.5 sm:gap-3.5">
        {/* Left Scrollable Provider Sidebar (Exact layout from screenshots, Royal Blue styled) */}
        <aside
          aria-label="Game providers"
          className="w-[82px] sm:w-[104px] shrink-0 sticky top-[72px] max-h-[calc(100vh-190px)] overflow-y-auto pr-0.5 space-y-2 pb-6"
        >
          {PROVIDERS.map((provider) => {
            const isActive = selectedProvider === provider.id && !searchQuery.trim();
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  setSelectedProvider(provider.id);
                  setSearchQuery('');
                  if (
                    subTab === 'hot' &&
                    provider.id !== 'ALL' &&
                    !PROVIDER_GAMES_CATALOG.some((g) => g.provider === provider.id && g.isHot)
                  ) {
                    setSubTab('all');
                  }
                }}
                className={`w-full min-h-[58px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-center transition-all active:scale-[0.97] ${
                  isActive
                    ? 'bg-gradient-to-br from-blue-600 via-sky-500 to-indigo-700 border-sky-300 text-white shadow-[0_0_20px_rgba(37,99,235,0.55)]'
                    : 'bg-[#0D1B38] hover:bg-[#13264F] border-blue-900/60 text-blue-200/80 hover:text-white'
                }`}
              >
                <span
                  className={`text-[12px] sm:text-[13px] font-black tracking-tight leading-none ${
                    isActive ? 'text-white drop-shadow' : 'text-sky-200'
                  }`}
                >
                  {provider.shortBadge}
                </span>
                <span
                  className={`text-[9px] font-bold uppercase tracking-wide leading-tight line-clamp-1 mt-0.5 ${
                    isActive ? 'text-blue-50' : 'text-slate-400'
                  }`}
                >
                  {provider.label}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right 3-Column Game Poster Grid */}
        <div className="flex-1 min-w-0">
          {displayedGames.length === 0 ? (
            <div className="rounded-3xl bg-[#0D1B38] border border-blue-900/60 p-8 text-center space-y-2.5">
              <Gamepad2 className="w-8 h-8 text-blue-400 mx-auto" />
              <p className="text-sm font-bold text-white">
                {subTab === 'recent'
                  ? 'No recently played games yet'
                  : 'No matching games found'}
              </p>
              <p className="text-xs text-slate-400">
                {subTab === 'recent'
                  ? 'Tap any game under All or Hot to start playing — your recent games appear here.'
                  : 'Try searching a different title or switch to All Games.'}
              </p>
              {subTab === 'recent' && (
                <button
                  type="button"
                  onClick={() => setSubTab('all')}
                  className="mt-1 min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  Browse All Games
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3">
              {displayedGames.map((game) => {
                const customCover = JILI_COVER_ART[game.id];
                return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onLaunchGame(game)}
                  className="group relative aspect-[4/4.5] rounded-2xl overflow-hidden border border-blue-800/60 hover:border-sky-400/80 shadow-lg active:scale-[0.96] transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{
                    background: `radial-gradient(circle at 50% 28%, ${game.theme.bgVia}, ${game.theme.bgFrom} 58%, ${game.theme.bgTo} 100%)`,
                  }}
                >
                  {customCover ? (
                    /* Bespoke Full-Bleed Illustrated Game Cover Icon */
                    <img
                      src={customCover.image}
                      alt={game.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-cover ${
                        customCover.objectPos || 'object-center'
                      } ${
                        customCover.zoom
                          ? 'scale-[1.14] group-hover:scale-[1.2]'
                          : 'group-hover:scale-105'
                      } transition-transform duration-300 pointer-events-none`}
                    />
                  ) : (
                    <>
                      {/* Subtle lighting rings inside poster */}
                      <div
                        className="absolute inset-0 opacity-35 pointer-events-none"
                        style={{
                          background: `radial-gradient(circle at 75% 15%, ${game.theme.accent}55, transparent 55%)`,
                        }}
                      />
                      {/* Center Emblem */}
                      <div className="absolute inset-x-0 top-5 bottom-10 flex items-center justify-center pointer-events-none">
                        <div className="relative flex items-center justify-center group-hover:scale-110 transition-transform duration-200">
                          <span
                            className="text-4xl sm:text-5xl drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] select-none"
                            aria-hidden="true"
                          >
                            {game.theme.emblem}
                          </span>
                          <span
                            className="absolute -bottom-1 -right-3 text-lg sm:text-xl drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)] select-none"
                            aria-hidden="true"
                          >
                            {game.theme.secondaryIcon}
                          </span>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Top-left Edition / Max Multiplier Ribbon or Hot Indicator */}
                  {customCover?.ribbon ? (
                    <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 border border-yellow-200/70 text-[8.5px] font-black font-mono-num text-white shadow">
                      {customCover.ribbon}
                    </span>
                  ) : game.maxMultBadge ? (
                    <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-600 text-[9px] font-black font-mono-num text-white shadow">
                      {game.maxMultBadge}
                    </span>
                  ) : game.isHot ? (
                    <span className="absolute top-1.5 left-1.5 z-10 w-5 h-5 rounded-md bg-rose-600/90 text-amber-200 flex items-center justify-center shadow">
                      <Flame className="w-3 h-3" />
                    </span>
                  ) : null}

                  {/* Top-right Provider Studio Watermark Badge */}
                  <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-md bg-[#071126]/85 border border-blue-400/35 text-[8.5px] font-black tracking-wide text-sky-200">
                    {game.providerBadge}
                  </span>

                  {/* Measured Bottom Scrim + Crisp Poster Title */}
                  <div className="absolute inset-x-0 bottom-0 pt-7 pb-2 px-1.5 bg-gradient-to-t from-[#050C1D] via-[#050C1D]/90 to-transparent">
                    <p className="text-[11px] sm:text-xs font-extrabold text-white leading-tight text-center line-clamp-2 drop-shadow">
                      {game.name}
                    </p>
                  </div>
                </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
