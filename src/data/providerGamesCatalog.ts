export type ProviderId =
  | 'ALL'
  | 'JILI'
  | 'INOUT'
  | 'PG'
  | 'SPRIBE'
  | 'PRAGMATIC';

export type CatalogGameEngine =
  | 'aviator'
  | 'mines_grid'
  | 'twist'
  | 'money_rolling'
  | 'hot_volcano'
  | 'road_cross'
  | 'fortune_reel'
  | 'hold_and_win'
  | 'cascade_slot'
  | 'fishing'
  | 'dragon_tiger';

export type FortuneReelMode = 'fortune_gems' | 'money_coming' | 'classic_777' | 'pg_3x3';
export type RoadCrossTheme =
  | 'chicken'
  | 'chicken_ice'
  | 'chicken_vegas'
  | 'chicken_gold'
  | 'chicken_race'
  | 'chicken_zombie'
  | 'rabbit'
  | 'fish'
  | 'cricket'
  | 'squid'
  | 'hamster';
export type CascadeMode =
  | 'super_ace'
  | 'olympus'
  | 'sweet'
  | 'duel_wild'
  | 'mahjong'
  | 'starburst'
  | 'classic_5x3';
export type HoldWinMode = '5x3' | '3x3';

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  shortBadge: string;
  subtitle: string;
  accentFrom: string;
  accentTo: string;
}

export interface CatalogGameTheme {
  bgFrom: string;
  bgVia: string;
  bgTo: string;
  accent: string;
  emblem: string;
  secondaryIcon: string;
  symbols: [string, string, string, string, string, string, string];
}

export interface CatalogGame {
  id: string;
  name: string;
  provider: Exclude<ProviderId, 'ALL'>;
  providerBadge: string;
  engine: CatalogGameEngine;
  fortuneMode?: FortuneReelMode;
  roadTheme?: RoadCrossTheme;
  cascadeMode?: CascadeMode;
  holdWinMode?: HoldWinMode;
  maxMultBadge?: string;
  isHot?: boolean;
  tagline: string;
  theme: CatalogGameTheme;
}

export const PROVIDERS: ProviderMeta[] = [
  { id: 'ALL', label: 'ALL', shortBadge: 'ALL', subtitle: 'All Studios', accentFrom: '#2563EB', accentTo: '#0EA5E9' },
  { id: 'JILI', label: 'JILI', shortBadge: 'JILI', subtitle: 'JILI Games', accentFrom: '#F59E0B', accentTo: '#EA580C' },
  { id: 'INOUT', label: 'INOUT', shortBadge: 'IN', subtitle: 'InOut Games', accentFrom: '#10B981', accentTo: '#0284C7' },
  { id: 'PG', label: 'PG', shortBadge: 'PG', subtitle: 'PG Soft', accentFrom: '#EC4899', accentTo: '#7C3AED' },
  { id: 'SPRIBE', label: 'SPRIBE', shortBadge: 'SPRIBE', subtitle: 'Spribe Arcade', accentFrom: '#EF4444', accentTo: '#B91C1C' },
  { id: 'PRAGMATIC', label: 'PRAGMATIC PLAY', shortBadge: 'PP', subtitle: 'Pragmatic Play', accentFrom: '#F59E0B', accentTo: '#D97706' },
];

// Curated visual presets for clean, realistic, distinctive game artwork & reel symbols
const P: Record<string, CatalogGameTheme> = {
  goldGem: {
    bgFrom: '#451A03', bgVia: '#92400E', bgTo: '#1E1B4B', accent: '#FBBF24',
    emblem: '🦅', secondaryIcon: '💎', symbols: ['🦅', '💎', '🔴', '🔵', '🟢', '👑', '⭐'],
  },
  cashGreen: {
    bgFrom: '#052E16', bgVia: '#15803D', bgTo: '#0F172A', accent: '#4ADE80',
    emblem: '💵', secondaryIcon: '🪙', symbols: ['💵', '🪙', '💰', '💎', '👑', '7️⃣', '⭐'],
  },
  ruby777: {
    bgFrom: '#4C0519', bgVia: '#BE123C', bgTo: '#1E1B4B', accent: '#FBBF24',
    emblem: '7️⃣', secondaryIcon: '🔥', symbols: ['7️⃣', '💎', '🔔', '🍒', 'BAR', '👑', '⭐'],
  },
  aceGold: {
    bgFrom: '#064E3B', bgVia: '#047857', bgTo: '#0F172A', accent: '#FCD34D',
    emblem: '👑', secondaryIcon: '🃏', symbols: ['👑', '🃏', '♠️', '♥️', '♦️', '♣️', '💎'],
  },
  rocketBlue: {
    bgFrom: '#0C4A6E', bgVia: '#1D4ED8', bgTo: '#090E23', accent: '#38BDF8',
    emblem: '🚀', secondaryIcon: '✨', symbols: ['🚀', '✈️', '⚡', '💎', '🌟', '🔥', '👑'],
  },
  minesBlue: {
    bgFrom: '#1E3A8A', bgVia: '#1D4ED8', bgTo: '#0F172A', accent: '#FACC15',
    emblem: '💣', secondaryIcon: '⭐', symbols: ['⭐', '💣', '💎', '🪙', '👑', '⚡', '🔥'],
  },
  chickenWarm: {
    bgFrom: '#7C2D12', bgVia: '#EA580C', bgTo: '#1C1917', accent: '#FDE047',
    emblem: '🐔', secondaryIcon: '🥚', symbols: ['🐔', '🥚', '🔥', '🪙', '⭐', '👑', '💎'],
  },
  chickenGreen: {
    bgFrom: '#14532D', bgVia: '#16A34A', bgTo: '#052E16', accent: '#FEF08A',
    emblem: '🐔', secondaryIcon: '🚗', symbols: ['🐔', '🥚', '🪙', '⭐', '🔥', '👑', '💎'],
  },
  chickenIce: {
    bgFrom: '#0C4A6E', bgVia: '#0284C7', bgTo: '#082F49', accent: '#7DD3FC',
    emblem: '🐧', secondaryIcon: '❄️', symbols: ['🐧', '❄️', '🦈', '💎', '🪙', '⭐', '👑'],
  },
  chickenVegas: {
    bgFrom: '#3B0764', bgVia: '#9333EA', bgTo: '#0F172A', accent: '#F472B6',
    emblem: '🕶️', secondaryIcon: '🎰', symbols: ['🐔', '🎰', '💎', '🪙', '⭐', '🔥', '👑'],
  },
  squidDark: {
    bgFrom: '#0F172A', bgVia: '#BE185D', bgTo: '#042F2E', accent: '#FB7185',
    emblem: '🔺', secondaryIcon: '⭕', symbols: ['🔺', '⭕', '🟥', '💰', '💎', '👑', '⭐'],
  },
  twistTeal: {
    bgFrom: '#042F2E', bgVia: '#0F766E', bgTo: '#1E1B4B', accent: '#2DD4BF',
    emblem: '🎡', secondaryIcon: '🔥', symbols: ['🔥', '💎', '🍀', '💀', '⭐', '👑', '⚡'],
  },
  cricketGreen: {
    bgFrom: '#064E3B', bgVia: '#059669', bgTo: '#0B1120', accent: '#FACC15',
    emblem: '🏏', secondaryIcon: '🔥', symbols: ['🏏', '🏆', '⚾', '🔥', '🪙', '⭐', '👑'],
  },
  rabbitGold: {
    bgFrom: '#713F12', bgVia: '#D97706', bgTo: '#1E1B4B', accent: '#FDE047',
    emblem: '🐰', secondaryIcon: '🥕', symbols: ['🐰', '🥕', '🪙', '🧧', '🔔', '💰', '👑'],
  },
  fishOcean: {
    bgFrom: '#082F49', bgVia: '#0284C7', bgTo: '#0C4A6E', accent: '#38BDF8',
    emblem: '🐠', secondaryIcon: '🦈', symbols: ['🐠', '🐟', '🐢', '🦈', '🐙', '⚓', '💎'],
  },
  tigerGold: {
    bgFrom: '#7C2D12', bgVia: '#DC2626', bgTo: '#450A0A', accent: '#FBBF24',
    emblem: '🐯', secondaryIcon: '🧧', symbols: ['🐯', '🧧', '🍊', '🧨', '🔔', '💰', '👑'],
  },
  dragonFire: {
    bgFrom: '#7F1D1D', bgVia: '#B91C1C', bgTo: '#1E1B4B', accent: '#F59E0B',
    emblem: '🐉', secondaryIcon: '🔥', symbols: ['🐉', '🔥', '🪙', '💎', '👑', '🏺', '⭐'],
  },
  olympusBlue: {
    bgFrom: '#1E3A8A', bgVia: '#3B82F6', bgTo: '#1E1B4B', accent: '#FDE047',
    emblem: '⚡', secondaryIcon: '👑', symbols: ['⚡', '👑', '⏳', '💍', '🏆', '💎', '🔮'],
  },
  candyPink: {
    bgFrom: '#831843', bgVia: '#EC4899', bgTo: '#312E81', accent: '#F9A8D4',
    emblem: '🍭', secondaryIcon: '🍬', symbols: ['🍭', '🍬', '🍇', '🍉', '🍎', '🍌', '💣'],
  },
  egyptSun: {
    bgFrom: '#78350F', bgVia: '#D97706', bgTo: '#1C1917', accent: '#FDE047',
    emblem: '☀️', secondaryIcon: '🏺', symbols: ['☀️', '🏺', '👁️', '🪲', '👑', '🪙', '💎'],
  },
  aztecEmerald: {
    bgFrom: '#064E3B', bgVia: '#0D9488', bgTo: '#1E1B4B', accent: '#34D399',
    emblem: '🗿', secondaryIcon: '🪙', symbols: ['🗿', '🪙', '🐍', '🦅', '💎', '👑', '🔥'],
  },
  wolfNight: {
    bgFrom: '#1E1B4B', bgVia: '#3730A3', bgTo: '#090D16', accent: '#60A5FA',
    emblem: '🐺', secondaryIcon: '🌕', symbols: ['🐺', '🌕', '🦅', '🦌', '🪙', '💎', '⭐'],
  },
  buffaloSunset: {
    bgFrom: '#7C2D12', bgVia: '#B45309', bgTo: '#1C1917', accent: '#FBBF24',
    emblem: '🦬', secondaryIcon: '🏜️', symbols: ['🦬', '🦅', '🐺', '🦁', '🪙', '💎', '👑'],
  },
  westDuel: {
    bgFrom: '#451A03', bgVia: '#991B1B', bgTo: '#0F172A', accent: '#F59E0B',
    emblem: '🤠', secondaryIcon: '🔫', symbols: ['🤠', '⭐', '💰', '🥃', '🐎', '💎', '🔥'],
  },
  pandaBamboo: {
    bgFrom: '#065F46', bgVia: '#10B981', bgTo: '#0F172A', accent: '#FDE047',
    emblem: '🐼', secondaryIcon: '🎋', symbols: ['🐼', '🎋', '🪙', '🏮', '💰', '👑', '💎'],
  },
  starburstCosmic: {
    bgFrom: '#1E1B4B', bgVia: '#4F46E5', bgTo: '#090D16', accent: '#38BDF8',
    emblem: '✴️', secondaryIcon: '💎', symbols: ['✴️', '💎', '💜', '💙', '💚', '💛', '7️⃣'],
  },
  piggyGold: {
    bgFrom: '#713F12', bgVia: '#EAB308', bgTo: '#312E81', accent: '#FEF08A',
    emblem: '🐷', secondaryIcon: '🪙', symbols: ['🐷', '🪙', '💵', '🔑', '💎', '👑', '⭐'],
  },
  volcanoLava: {
    bgFrom: '#7F1D1D', bgVia: '#EA580C', bgTo: '#18181B', accent: '#FACC15',
    emblem: '🌋', secondaryIcon: '🪙', symbols: ['🌋', '🔥', '🪙', '💎', '👑', '⚡', '⭐'],
  },
  royalDiamond: {
    bgFrom: '#1E3A8A', bgVia: '#6366F1', bgTo: '#0F172A', accent: '#38BDF8',
    emblem: '💎', secondaryIcon: '👑', symbols: ['💎', '👑', '🪙', '🔔', '🍒', '7️⃣', '⭐'],
  },
  soccerBrazil: {
    bgFrom: '#14532D', bgVia: '#EAB308', bgTo: '#1E3A8A', accent: '#FDE047',
    emblem: '⚽', secondaryIcon: '🏆', symbols: ['⚽', '🏆', '👟', '🥇', '⭐', '👑', '💎'],
  },
  mahjongRed: {
    bgFrom: '#7F1D1D', bgVia: '#047857', bgTo: '#0F172A', accent: '#FBBF24',
    emblem: '🀄', secondaryIcon: '🪙', symbols: ['🀄', '🀅', '🀆', '🪙', '🏮', '👑', '💎'],
  },
  dragonTiger: {
    bgFrom: '#1E3A8A', bgVia: '#B91C1C', bgTo: '#0F172A', accent: '#FBBF24',
    emblem: '🐉', secondaryIcon: '🐯', symbols: ['🐉', '🐯', '♠️', '♥️', '♦️', '♣️', '👑'],
  },
  pirateGold: {
    bgFrom: '#0F172A', bgVia: '#1D4ED8', bgTo: '#451A03', accent: '#FBBF24',
    emblem: '🏴‍☠️', secondaryIcon: '💰', symbols: ['🏴‍☠️', '💰', '🧭', '⚓', '💎', '👑', '🪙'],
  },
  phoenixFire: {
    bgFrom: '#7C2D12', bgVia: '#F97316', bgTo: '#1E1B4B', accent: '#FDE047',
    emblem: '🔥', secondaryIcon: '🦅', symbols: ['🔥', '🦅', '💎', '👑', '🪙', '⚡', '⭐'],
  },
  fruitClassic: {
    bgFrom: '#4C1D95', bgVia: '#BE185D', bgTo: '#1E1B4B', accent: '#FDE047',
    emblem: '🍒', secondaryIcon: '🍉', symbols: ['🍒', '🍉', '🍋', '🍇', '🔔', '7️⃣', '⭐'],
  },
  lionGold: {
    bgFrom: '#78350F', bgVia: '#EA580C', bgTo: '#1C1917', accent: '#FDE047',
    emblem: '🦁', secondaryIcon: '👑', symbols: ['🦁', '👑', '💎', '🪙', '🔥', '⭐', '🏆'],
  },
  elephantSafari: {
    bgFrom: '#065F46', bgVia: '#2563EB', bgTo: '#0F172A', accent: '#FBBF24',
    emblem: '🐘', secondaryIcon: '🌴', symbols: ['🐘', '🦒', '🦁', '🪙', '💎', '👑', '⭐'],
  },
};

function g(
  id: string,
  name: string,
  provider: Exclude<ProviderId, 'ALL'>,
  engine: CatalogGameEngine,
  theme: CatalogGameTheme,
  tagline: string,
  opts?: Partial<Pick<CatalogGame, 'fortuneMode' | 'roadTheme' | 'cascadeMode' | 'holdWinMode' | 'maxMultBadge' | 'isHot'>>
): CatalogGame {
  const meta = PROVIDERS.find((p) => p.id === provider)!;
  return {
    id,
    name,
    provider,
    providerBadge: meta.shortBadge,
    engine,
    theme,
    tagline,
    ...opts,
  };
}

export const PROVIDER_GAMES_CATALOG: CatalogGame[] = [
  // =========================================================================
  // 1. JILI (Screenshot 10)
  // =========================================================================
  g('jili-gorush', 'Go Rush', 'JILI', 'aviator', P.rocketBlue, 'Rocket crash multiplier — cash out before blast!', { isHot: true, maxMultBadge: '1000X' }),
  g('jili-mines', 'Mines', 'JILI', 'mines_grid', P.minesBlue, '5×5 minesweeper — uncover gold stars & avoid bombs', { isHot: true }),
  g('jili-money-coming', 'Money Coming', 'JILI', 'fortune_reel', P.cashGreen, '3-digit cash reels + 4th Special Multiplier & Wheel', { fortuneMode: 'money_coming', isHot: true, maxMultBadge: '10000X' }),
  g('jili-fortune-gems', 'Fortune Gems', 'JILI', 'fortune_reel', P.goldGem, '3×3 Garuda gems + 4th Multiplier Reel up to 15×', { fortuneMode: 'fortune_gems', maxMultBadge: '375X' }),
  g('jili-money-coming-exp', 'Money Coming Expanded', 'JILI', 'fortune_reel', P.cashGreen, 'Expanded bet tiers with 10× & Lucky Wheel bonus', { fortuneMode: 'money_coming', maxMultBadge: '10000X' }),
  g('jili-money-coming-2', 'Money Coming 2', 'JILI', 'fortune_reel', P.cashGreen, 'Upgraded cash digit drums with free re-spin scatter', { fortuneMode: 'money_coming' }),
  g('jili-fortune-gems-360', 'Fortune Gems Mr.360', 'JILI', 'fortune_reel', P.goldGem, 'Special Ex-Nudge edition with 4th multiplier reel', { fortuneMode: 'fortune_gems' }),
  g('jili-fortune-gems-2', 'Fortune Gems 2', 'JILI', 'fortune_reel', P.goldGem, '3×3 gems with Lucky Wheel & 15× multiplier drum', { fortuneMode: 'fortune_gems', maxMultBadge: '10000X' }),
  g('jili-fortune-gems-3', 'Fortune Gems 3', 'JILI', 'fortune_reel', P.aztecEmerald, 'Temple gem split symbols + multiplier reel', { fortuneMode: 'fortune_gems' }),
  g('jili-fortune-garuda-500', 'Fortune Garuda 500', 'JILI', 'fortune_reel', P.goldGem, 'Ex-Nudge Garuda 3×3 slot with 500× mega boost', { fortuneMode: 'fortune_gems', maxMultBadge: '500X' }),
  g('jili-fortune-gems-500', 'Fortune Gems 500', 'JILI', 'fortune_reel', P.goldGem, 'High-volatility 500× Ex-Nudge 4th reel slot', { fortuneMode: 'fortune_gems', maxMultBadge: '500X' }),
  g('jili-fortune-garuda-1000', 'Fortune Garuda 1000', 'JILI', 'fortune_reel', P.phoenixFire, 'Golden Garuda 1000× multiplier reel action', { fortuneMode: 'fortune_gems', maxMultBadge: '1000X' }),
  g('jili-super-ace', 'Super Ace', 'JILI', 'cascade_slot', P.aceGold, '5×4 golden cards cascade with 1×→5× combo multipliers', { cascadeMode: 'super_ace', maxMultBadge: '1500X' }),
  g('jili-super-ace-2', 'Super Ace 2 Stack', 'JILI', 'cascade_slot', P.aceGold, 'Stacked golden cards & wild joker cascades', { cascadeMode: 'super_ace' }),
  g('jili-crazy-777', 'Crazy 777', 'JILI', 'fortune_reel', P.ruby777, 'Classic flaming 777 + 4th special bonus reel', { fortuneMode: 'classic_777' }),
  g('jili-crazy-777-2', 'Crazy 777 2', 'JILI', 'fortune_reel', P.ruby777, 'Double-fire 777 drums with instant cash boosters', { fortuneMode: 'classic_777' }),
  g('jili-crystal-777', 'Crystal 777 Deluxe', 'JILI', 'fortune_reel', P.royalDiamond, 'Diamond crystal 777 classic multiplier reels', { fortuneMode: 'classic_777' }),
  g('jili-super-ace-deluxe', 'Super Ace Deluxe', 'JILI', 'cascade_slot', P.aceGold, 'Deluxe 5×4 cascading royal card combo multipliers', { cascadeMode: 'super_ace', maxMultBadge: '2000X' }),
  g('jili-color-game', 'Color Game', 'JILI', 'dragon_tiger', P.fruitClassic, '3-dice wooden carnival ramp — match 1, 2 or 3 colors up to 1:9!', { isHot: true, maxMultBadge: '1:9' }),
  g('jili-coin-flip', 'Coin Flip', 'JILI', 'dragon_tiger', P.goldGem, '3D Heads or Tails prediction toss — predict the landing face & win 1.96×!', { isHot: true, maxMultBadge: '1.96X' }),

  // =========================================================================
  // 2. INOUT (Screenshot 3)
  // =========================================================================
  g('inout-chicken-road-2', 'Chicken Road 2.0', 'INOUT', 'road_cross', P.chickenGreen, 'Step lane-by-lane across traffic & cash out big!', { roadTheme: 'chicken', isHot: true, maxMultBadge: '1000X' }),
  g('inout-chicken-road', 'Chicken Road', 'INOUT', 'road_cross', P.chickenWarm, 'Dodge oven flames step-by-step for massive multipliers', { roadTheme: 'chicken', maxMultBadge: '1000X' }),
  g('inout-squid-game', 'Squid$$$Game', 'INOUT', 'twist', P.squidDark, '3-ring Squid Gamebler wheel — charge ○ △ □ rings & cash out up to 300×!', { isHot: true, maxMultBadge: '300X' }),
  g('inout-twist', 'Twist', 'INOUT', 'twist', P.twistTeal, '3-ring elemental wheel — fill rings & cash out', {}),
  g('inout-twist-xmas', 'Twist X-mas', 'INOUT', 'twist', P.chickenIce, 'Snowy 3-ring holiday Twist wheel — dodge Krampus & cash out 300×!', { isHot: true, maxMultBadge: '300X' }),
  g('inout-chicken-ice', 'Chicken Road Ice', 'INOUT', 'road_cross', P.chickenIce, 'Hop across frosty arctic ice pads & collect golden $ baubles!', { roadTheme: 'chicken_ice', maxMultBadge: '1000X' }),
  g('inout-pengu-sport', 'Pengu Sport', 'INOUT', 'aviator', P.chickenIce, 'Launch the penguin far across the arctic & cash out!', {}),
  g('inout-chicken-bonus', 'Chicken Road Bonus', 'INOUT', 'road_cross', P.chickenWarm, 'Golden egg bonus steps with boosted multipliers', { roadTheme: 'chicken_gold' }),
  g('inout-chicken-2-bonus', 'Chicken Road 2 Bonus', 'INOUT', 'road_cross', P.chickenVegas, 'Bonus road edition with high-multiplier lanes', { roadTheme: 'chicken_vegas' }),
  g('inout-chicken-zombies', 'Chicken vs Zombies', 'INOUT', 'road_cross', P.chickenGreen, 'Escape zombie lanes step-by-step & collect cash', { roadTheme: 'chicken_zombie' }),
  g('inout-chicken-vegas', 'Chicken Road Vegas', 'INOUT', 'road_cross', P.chickenVegas, 'Neon Vegas strip crossing with jackpot steps', { roadTheme: 'chicken_vegas' }),
  g('inout-chicken-gold', 'Chicken Road Gold', 'INOUT', 'road_cross', P.goldGem, 'Golden vault stepping stones & royal payouts', { roadTheme: 'chicken_gold' }),
  g('inout-chicken-race', 'Chicken Road Race', 'INOUT', 'road_cross', P.ruby777, 'Turbo racing track lane jumps & nitro cashouts', { roadTheme: 'chicken_race' }),
  g('inout-rabbit-road', 'Rabbit Road', 'INOUT', 'road_cross', P.rabbitGold, 'Hop through carrot gardens & dodge traps for rewards', { roadTheme: 'rabbit' }),
  g('inout-cricket-road', 'Cricket Road', 'INOUT', 'road_cross', P.cricketGreen, 'Smash sixes past bowling cannons & cash out big!', { roadTheme: 'cricket', isHot: true, maxMultBadge: '1000X' }),

  // =========================================================================
  // 3. PG SOFT (6 Featured PG Soft Video Slots)
  // =========================================================================
  g('pg-mahjong-ways', 'Mahjong Ways', 'PG', 'cascade_slot', P.mahjongRed, '5×4 1,024 Ways Gold-Plated Wilds & ×1→×5 cascading Mahjong tiles', { cascadeMode: 'mahjong', maxMultBadge: '5X' }),
  g('pg-prosperity-tree', 'Prosperity Fortune Tree', 'PG', 'cascade_slot', P.pandaBamboo, '6×4 4,096 Ways sunlit jade courtyard cascades & golden coin wilds', { cascadeMode: 'classic_5x3', maxMultBadge: '5X' }),
  g('pg-treasures-aztec', 'Treasures of Aztec', 'PG', 'cascade_slot', P.aztecEmerald, '6×5 + Stone Top Reel Mayan temple cascades & Wilds-on-the-Way', { cascadeMode: 'mahjong', maxMultBadge: '5X' }),
  g('pg-ganesha-fortune', 'Ganesha Fortune', 'PG', 'fortune_reel', P.goldGem, '6×5 + Palace Arch Top Reel royal marble cascades & Ganesha wilds', { fortuneMode: 'pg_3x3', maxMultBadge: '5X' }),
  g('pg-lucky-neko', 'Lucky Neko', 'PG', 'fortune_reel', P.tigerGold, '6×5 + Cedar Shrine Top Reel Maneki-Neko cascades & sakura wilds', { fortuneMode: 'pg_3x3', maxMultBadge: '5X' }),
  g('pg-ganesha-gold', 'Ganesha Gold', 'PG', 'fortune_reel', P.goldGem, '5×3 243 Ways candlelit temple sanctum reels & Lotus Wild payouts', { fortuneMode: 'pg_3x3', maxMultBadge: '5X' }),

  // =========================================================================
  // 4. SPRIBE (5 Exact Featured Arcade Classics)
  // =========================================================================
  g('spribe-hilo', 'Hi Lo', 'SPRIBE', 'dragon_tiger', P.goldGem, 'Guess if the next card is Higher or Lower & cash out anytime', { isHot: true, maxMultBadge: '12.6X' }),
  g('spribe-goal', 'Goal', 'SPRIBE', 'road_cross', P.cricketGreen, 'Cross the football pitch avoiding hidden mines — cash out up to 9.03×', { roadTheme: 'cricket', isHot: true, maxMultBadge: '9.03X' }),
  g('spribe-hotline', 'Hotline', 'SPRIBE', 'aviator', P.minesBlue, 'Pick Red, Black or Hot Flame on the sliding line + High Risk Mode', { isHot: true, maxMultBadge: '64X' }),
  g('spribe-keno', 'Keno', 'SPRIBE', 'mines_grid', P.ruby777, 'Pick up to 10 lucky numbers on the 1–36 Keno board — win up to 100×', { isHot: true, maxMultBadge: '100X' }),
  g('spribe-mini-roulette', 'Mini Roulette', 'SPRIBE', 'fortune_reel', P.cricketGreen, '12-number red & black casino wheel with inside & outside chip bets', { isHot: true, maxMultBadge: '11.6X' }),

  // =========================================================================
  // 5. PRAGMATIC PLAY (15 Complete Redesigned Suite)
  // =========================================================================
  g('pp-mystic-wishes', 'Mystic Wishes', 'PRAGMATIC', 'fortune_reel', P.olympusBlue, '3×3 Arabian Genie palace with MINI, MAJOR & GRAND Wish Jackpots', { fortuneMode: 'pg_3x3', maxMultBadge: '888X' }),
  g('pp-bee-keeper', 'Bee Keeper', 'PRAGMATIC', 'cascade_slot', P.goldGem, 'Staggered hexagonal honeycomb grid with Beekeeper Honey Jar Cash Collect', { cascadeMode: 'classic_5x3', maxMultBadge: '50X' }),
  g('pp-genies-gem', "Genie's Gem Bonanza", 'PRAGMATIC', 'cascade_slot', P.olympusBlue, '6×5 pay-anywhere Arabian gems + Golden "?" Mystery Symbol transforms', { cascadeMode: 'olympus', maxMultBadge: '100X' }),
  g('pp-777-rush', '777 Rush', 'PRAGMATIC', 'fortune_reel', P.ruby777, 'Classic 3×3 5-payline purple cabinet with Wild 777 line jackpots up to 2000×', { fortuneMode: 'classic_777', maxMultBadge: '2000X' }),
  g('pp-lobster-house', 'Lobster House', 'PRAGMATIC', 'cascade_slot', P.fishOcean, 'Sunny beach 5×3 slot with Coconut Multiplier WILDs (2×/3×) & direct cash wins', { cascadeMode: 'classic_5x3', maxMultBadge: '375X' }),
  g('pp-wolf-gold-4', 'Wolf Gold 4 Pack', 'PRAGMATIC', 'hold_and_win', P.wolfNight, 'Desert canyon 5×3 slot with Full-Moon Cash Jackpots & instant payouts', { holdWinMode: '5x3', maxMultBadge: '5000X' }),
  g('pp-piggy-bank-on-it', 'You Can Piggy Bank On It', 'PRAGMATIC', 'hold_and_win', P.piggyGold, 'Bank vault heist 5×3 slot with WILD TNT & instant Vault Cash payouts', { holdWinMode: '5x3', maxMultBadge: '200X' }),
  g('pp-sweet-bonanza', 'Sweet Bonanza Super Scatter', 'PRAGMATIC', 'cascade_slot', P.candyPink, '6×5 candyland pay-anywhere tumbles with Rainbow Multiplier Bombs', { cascadeMode: 'sweet', maxMultBadge: '100X' }),
  g('pp-big-bass-boxing', 'Big Bass Boxing Bonus Round', 'PRAGMATIC', 'cascade_slot', P.fishOcean, '5×3 boxing ring slot with Red & Blue Boxer Collector WILDs & Fish Money tags', { cascadeMode: 'classic_5x3', maxMultBadge: '200X' }),
  g('pp-lucky-phoenix', 'Lucky Phoenix', 'PRAGMATIC', 'fortune_reel', P.phoenixFire, '3×3 winged treasure pot with Flaming Phoenix WILD & instant multipliers', { fortuneMode: 'pg_3x3', maxMultBadge: '2000X' }),
  g('pp-lucky-tiger-1000', 'Lucky Tiger 1000', 'PRAGMATIC', 'fortune_reel', P.tigerGold, '3×3 pagoda cabinet with Tiger WILD & full-screen multiplier wins', { fortuneMode: 'pg_3x3', maxMultBadge: '1000X' }),
  g('pp-greedy-fortune-pig', 'Greedy Fortune Pig', 'PRAGMATIC', 'hold_and_win', P.piggyGold, '5×3 palace slot with Red Money Bags & Expanding Greedy Pig WILD collect', { holdWinMode: '5x3', maxMultBadge: '100X' }),
  g('pp-aztec-gems-mw', 'Aztec Gems Megaways', 'PRAGMATIC', 'fortune_reel', P.aztecEmerald, 'Variable-height Megaways Aztec gems (up to 512 ways) + 4th Multiplier Reel', { fortuneMode: 'fortune_gems', maxMultBadge: '100X' }),
  g('pp-aztec-smash', 'Aztec Smash', 'PRAGMATIC', 'cascade_slot', P.aztecEmerald, '7×7 Mayan idol cluster cascades with Marked Smash Multipliers', { cascadeMode: 'olympus', maxMultBadge: '1000X' }),
  g('pp-big-bass-3', 'Big Bass Bonanza 3 Reeler', 'PRAGMATIC', 'fortune_reel', P.fishOcean, '3×3 underwater Reel Kingdom classic with Fisherman WILD Money Collect', { fortuneMode: 'pg_3x3', maxMultBadge: '100X' }),
];

export function getCatalogGameById(id: string): CatalogGame | undefined {
  return PROVIDER_GAMES_CATALOG.find((item) => item.id === id);
}
