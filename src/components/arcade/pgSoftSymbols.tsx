import React from 'react';
import mahjongBackdropImg from '../../assets/images/pg_mahjong_ways_icon_1795595008617.jpg';
import prosperityTreeBackdropImg from '../../assets/images/pg_prosperity_tree_icon_1795595009442.jpg';
import aztecBackdropImg from '../../assets/images/pg_treasures_aztec_icon_1795595011645.jpg';
import ganeshaFortuneBackdropImg from '../../assets/images/pg_ganesha_fortune_icon_1795595018798.jpg';
import luckyNekoBackdropImg from '../../assets/images/pg_lucky_neko_icon_1795595019046.jpg';
import ganeshaGoldBackdropImg from '../../assets/images/pg_ganesha_gold_icon_1795595019081.jpg';

export type PgGameVariant =
  | 'mahjong_ways'
  | 'prosperity_tree'
  | 'treasures_aztec'
  | 'ganesha_fortune'
  | 'lucky_neko'
  | 'ganesha_gold';

export interface PgSymbolDef {
  id: string;
  label: string;
  payouts: [number, number, number]; // [3-of-kind, 4-of-kind, 5+-of-kind] display scale
  weight: number;
  isWild?: boolean;
  isCatMultiplier?: boolean;
}

export interface PgGameConfig {
  variant: PgGameVariant;
  title: string;
  subtitle: string;
  cols: number;
  rows: number;
  hasTopReel: boolean;
  waysLabel: string;
  baseWays: number;
  maxWays: number;
  multiplierTrack: number[];
  backdropImg: string;
  promoText: string;
  accentHex: string;
  cabinetBgClass: string;
  consoleBgClass: string;
  rulesBullets: string[];
  symbols: PgSymbolDef[];
}

export const PG_GAME_CONFIGS: Record<PgGameVariant, PgGameConfig> = {
  mahjong_ways: {
    variant: 'mahjong_ways',
    title: 'Mahjong Ways',
    subtitle: 'Imperial Mahjong Parlor',
    cols: 5,
    rows: 4,
    hasTopReel: false,
    waysLabel: '1,024 WAYS',
    baseWays: 1024,
    maxWays: 1024,
    multiplierTrack: [1, 2, 5],
    backdropImg: mahjongBackdropImg,
    promoText: 'GOLD PLATED TILES TURN WILD ON CASCADE!',
    accentHex: '#f59e0b',
    cabinetBgClass: 'bg-[#2c1509]',
    consoleBgClass: 'bg-gradient-to-b from-[#4d2410] via-[#341709] to-[#200d05]',
    rulesBullets: [
      'Mahjong Ways is a 5-reel, 4-row video slot with 1,024 fixed ways from leftmost reel to right.',
      'Winning tiles explode and cascade while the win multiplier climbs ×1 → ×2 → ×5 (rare jackpot hit).',
      'Gold Plated tiles appear on reels 2, 3, and 4 — winning gold tiles transform into WILD ingots on the next cascade.',
      'Direct instant-play rounds with no Free Spins interruption — every spin settles straight to your cash wallet.',
    ],
    symbols: [
      { id: 'mj_green', label: 'Green Dragon', payouts: [15, 40, 100], weight: 8 },
      { id: 'mj_red', label: 'Red Dragon', payouts: [12, 32, 80], weight: 9 },
      { id: 'mj_white', label: 'White Dragon', payouts: [10, 26, 60], weight: 10 },
      { id: 'mj_wan', label: '8 Wan', payouts: [8, 20, 45], weight: 12 },
      { id: 'mj_dot5', label: '5 Dots', payouts: [6, 15, 32], weight: 14 },
      { id: 'mj_bam5', label: '5 Bamboo', payouts: [6, 15, 32], weight: 14 },
      { id: 'mj_dot2', label: '2 Dots', payouts: [4, 10, 22], weight: 16 },
      { id: 'mj_bam2', label: '2 Bamboo', payouts: [4, 10, 22], weight: 16 },
      { id: 'mj_wild', label: 'Gold Ingot WILD', payouts: [0, 0, 0], weight: 4, isWild: true },
    ],
  },
  prosperity_tree: {
    variant: 'prosperity_tree',
    title: 'Prosperity Fortune Tree',
    subtitle: 'Sunlit Jade Courtyard',
    cols: 6,
    rows: 4,
    hasTopReel: false,
    waysLabel: '4,096 WAYS',
    baseWays: 4096,
    maxWays: 4096,
    multiplierTrack: [1, 2, 5],
    backdropImg: prosperityTreeBackdropImg,
    promoText: 'CASCADING FORTUNE LEAVES BOOST UP TO ×5!',
    accentHex: '#10b981',
    cabinetBgClass: 'bg-[#0f3829]',
    consoleBgClass: 'bg-gradient-to-b from-[#0d4a35] via-[#093426] to-[#062219]',
    rulesBullets: [
      'Prosperity Fortune Tree is a 6-reel, 4-row video slot featuring 4,096 ways to win and cascading multipliers.',
      'Consecutive cascade wins light up the hanging golden tree charms from ×1 → ×2 up to rare ×5 hits.',
      'Golden Coin WILD appears on reels 2, 3, 4, and 5 and substitutes for all paying symbols.',
      'Every spin pays directly into your wallet with crisp cascade action and no Free Spins lock-in.',
    ],
    symbols: [
      { id: 'pt_bowl', label: 'Gold Bowl', payouts: [18, 42, 95], weight: 8 },
      { id: 'pt_ingot', label: 'Jade Ingot', payouts: [14, 34, 75], weight: 9 },
      { id: 'pt_lantern', label: 'Silk Lantern', payouts: [12, 26, 60], weight: 10 },
      { id: 'pt_pouch', label: 'Fortune Pouch', payouts: [10, 22, 48], weight: 12 },
      { id: 'pt_knot', label: 'Mystic Knot', payouts: [8, 18, 38], weight: 13 },
      { id: 'pt_jade', label: 'Jade Bi-Ring', payouts: [8, 18, 38], weight: 13 },
      { id: 'pt_a', label: 'A', payouts: [5, 12, 24], weight: 16 },
      { id: 'pt_k', label: 'K', payouts: [5, 12, 24], weight: 16 },
      { id: 'pt_q', label: 'Q', payouts: [4, 10, 20], weight: 17 },
      { id: 'pt_j', label: 'J', payouts: [4, 10, 20], weight: 17 },
      { id: 'pt_9', label: '9', payouts: [3, 8, 16], weight: 18 },
      { id: 'pt_wild', label: 'Golden Coin WILD', payouts: [0, 0, 0], weight: 5, isWild: true },
    ],
  },
  treasures_aztec: {
    variant: 'treasures_aztec',
    title: 'Treasures of Aztec',
    subtitle: 'Mayan Sun Pyramid',
    cols: 6,
    rows: 5,
    hasTopReel: true,
    waysLabel: '10,800 WAYS',
    baseWays: 10800,
    maxWays: 32400,
    multiplierTrack: [1, 2, 5],
    backdropImg: aztecBackdropImg,
    promoText: 'SILVER & GOLD STONE FRAMES UPGRADE TO WILD!',
    accentHex: '#14b8a6',
    cabinetBgClass: 'bg-[#121f22]',
    consoleBgClass: 'bg-gradient-to-b from-[#1e3136] via-[#152428] to-[#0d171a]',
    rulesBullets: [
      'Treasures of Aztec is a 6-reel, 5-row stone temple slot with an extra 4-slot lintel reel above reels 2–5.',
      'Wilds-on-the-Way: Silver-bordered tablets upgrade to Gold on win, and Gold tablets transform into Aztec WILD.',
      'Every cascading win turns the Sun-Stone Multiplier Dial from ×1 → ×2 up to rare ×5 hits.',
      'Pure fast-paced base-game cascades with instant wallet settlement and zero Free Spin interruptions.',
    ],
    symbols: [
      { id: 'az_gold', label: 'Sun Deity Mask', payouts: [22, 50, 110], weight: 8 },
      { id: 'az_red', label: 'Fire Mask', payouts: [16, 38, 85], weight: 9 },
      { id: 'az_pink', label: 'Jaguar Mask', payouts: [14, 30, 68], weight: 10 },
      { id: 'az_purple', label: 'Obsidian Totem', payouts: [10, 24, 52], weight: 12 },
      { id: 'az_blue', label: 'Sun Compass', payouts: [8, 18, 40], weight: 13 },
      { id: 'az_green', label: 'Jade Serpent', payouts: [8, 18, 40], weight: 13 },
      { id: 'az_a', label: 'A', payouts: [5, 12, 24], weight: 16 },
      { id: 'az_k', label: 'K', payouts: [5, 12, 24], weight: 16 },
      { id: 'az_q', label: 'Q', payouts: [4, 10, 20], weight: 17 },
      { id: 'az_j', label: 'J', payouts: [4, 10, 20], weight: 17 },
      { id: 'az_10', label: '10', payouts: [3, 8, 16], weight: 18 },
      { id: 'az_wild', label: 'Aztec Gold WILD', payouts: [0, 0, 0], weight: 5, isWild: true },
    ],
  },
  ganesha_fortune: {
    variant: 'ganesha_fortune',
    title: 'Ganesha Fortune',
    subtitle: 'Royal Marble Palace',
    cols: 6,
    rows: 5,
    hasTopReel: true,
    waysLabel: '10,800 WAYS',
    baseWays: 10800,
    maxWays: 32400,
    multiplierTrack: [1, 2, 5],
    backdropImg: ganeshaFortuneBackdropImg,
    promoText: 'ROYAL MARBLE REELS & WILDS-ON-THE-WAY!',
    accentHex: '#d946ef',
    cabinetBgClass: 'bg-[#3d1332]',
    consoleBgClass: 'bg-gradient-to-b from-[#5c1946] via-[#411031] to-[#29091f]',
    rulesBullets: [
      'Ganesha Fortune is a 6-reel, 5-row royal palace slot with a 4-symbol marble arch top reel (up to 32,400 ways).',
      'Wilds-on-the-Way: Silver-framed palace tiles upgrade to Gold, and winning Gold tiles turn into Ganesha WILD.',
      'Consecutive wins ignite the jeweled lotus crest from ×1 → ×2 up to rare ×5 rewards.',
      'Streamlined single-spin cash payouts with no Free Spins mode.',
    ],
    symbols: [
      { id: 'gf_cow', label: 'Sacred Cow', payouts: [22, 50, 110], weight: 8 },
      { id: 'gf_prince', label: 'Maharaja Crown', payouts: [16, 38, 82], weight: 9 },
      { id: 'gf_princess', label: 'Royal Lotus', payouts: [14, 30, 68], weight: 10 },
      { id: 'gf_diya', label: 'Brass Diya', payouts: [10, 24, 52], weight: 12 },
      { id: 'gf_garland', label: 'Marigold Mala', payouts: [8, 18, 40], weight: 13 },
      { id: 'gf_turmeric', label: 'Haldi Bowl', payouts: [8, 18, 40], weight: 13 },
      { id: 'gf_a', label: 'A', payouts: [5, 12, 24], weight: 16 },
      { id: 'gf_k', label: 'K', payouts: [5, 12, 24], weight: 16 },
      { id: 'gf_q', label: 'Q', payouts: [4, 10, 20], weight: 17 },
      { id: 'gf_j', label: 'J', payouts: [4, 10, 20], weight: 17 },
      { id: 'gf_10', label: '10', payouts: [3, 8, 16], weight: 18 },
      { id: 'gf_wild', label: 'Ganesha WILD', payouts: [0, 0, 0], weight: 5, isWild: true },
    ],
  },
  lucky_neko: {
    variant: 'lucky_neko',
    title: 'Lucky Neko',
    subtitle: 'Kyoto Sakura Shrine',
    cols: 6,
    rows: 5,
    hasTopReel: true,
    waysLabel: '3,600 WAYS',
    baseWays: 3600,
    maxWays: 32400,
    multiplierTrack: [1, 2, 5],
    backdropImg: luckyNekoBackdropImg,
    promoText: 'GOLDEN MANEKI-NEKO BOOSTS CASCADE MULTIPLIERS!',
    accentHex: '#ef4444',
    cabinetBgClass: 'bg-[#2a1715]',
    consoleBgClass: 'bg-gradient-to-b from-[#1e2948] via-[#151d36] to-[#0e1426]',
    rulesBullets: [
      'Lucky Neko is a 6-reel, 5-row Kyoto shrine slot with a 4-slot cedar wood top reel offering up to 32,400 ways.',
      'Golden Maneki-Neko Cat symbols chime and elevate cascade multipliers up to ×2 and rare ×5 hits.',
      'Wilds-on-the-Way Silver & Gold washi tiles upgrade into Torii Gate WILD symbols on cascade.',
      'Instant-settle cash rounds with zero Free Spins delays.',
    ],
    symbols: [
      { id: 'ln_cat', label: 'Golden Neko', payouts: [24, 52, 115], weight: 8, isCatMultiplier: true },
      { id: 'ln_drum', label: 'Taiko Drum', payouts: [16, 36, 80], weight: 9 },
      { id: 'ln_lantern', label: 'Chochin Lantern', payouts: [14, 30, 64], weight: 10 },
      { id: 'ln_fan', label: 'Sakura Fan', payouts: [10, 24, 50], weight: 12 },
      { id: 'ln_nigiri', label: 'Salmon Sushi', payouts: [8, 18, 38], weight: 13 },
      { id: 'ln_maki', label: 'Maki Roll', payouts: [8, 18, 38], weight: 13 },
      { id: 'ln_a', label: 'A', payouts: [5, 12, 24], weight: 16 },
      { id: 'ln_k', label: 'K', payouts: [5, 12, 24], weight: 16 },
      { id: 'ln_q', label: 'Q', payouts: [4, 10, 20], weight: 17 },
      { id: 'ln_j', label: 'J', payouts: [4, 10, 20], weight: 17 },
      { id: 'ln_10', label: '10', payouts: [3, 8, 16], weight: 18 },
      { id: 'ln_wild', label: 'Torii Gate WILD', payouts: [0, 0, 0], weight: 5, isWild: true },
    ],
  },
  ganesha_gold: {
    variant: 'ganesha_gold',
    title: 'Ganesha Gold',
    subtitle: 'Candlelit Sanctum 243',
    cols: 5,
    rows: 3,
    hasTopReel: false,
    waysLabel: '243 WAYS',
    baseWays: 243,
    maxWays: 243,
    multiplierTrack: [1, 2, 5],
    backdropImg: ganeshaGoldBackdropImg,
    promoText: 'CLASSIC 5×3 SANCTUM · 243 WAYS UP TO ×5!',
    accentHex: '#eab308',
    cabinetBgClass: 'bg-[#1a0a21]',
    consoleBgClass: 'bg-gradient-to-b from-[#2b180c] via-[#1c0f07] to-[#120904]',
    rulesBullets: [
      'Ganesha Gold is a classic bold 5-reel, 3-row sanctum slot with 243 direct ways to win.',
      'Match 3, 4, or 5 symbols from leftmost reel to right — payouts scale up to ×2 and rare ×5 jackpots.',
      'Golden Lotus WILD appears on reels 2, 3, and 4 and substitutes for all symbols.',
      'Fast single-hit temple spins with instant wallet settlement and no Free Spins.',
    ],
    symbols: [
      { id: 'gg_princess', label: 'Royal Crown', payouts: [25, 60, 150], weight: 9 },
      { id: 'gg_garland', label: 'Marigold Urn', payouts: [18, 45, 110], weight: 10 },
      { id: 'gg_diya', label: 'Temple Diya', payouts: [15, 36, 85], weight: 12 },
      { id: 'gg_turmeric', label: 'Saffron Bowl', payouts: [12, 28, 65], weight: 13 },
      { id: 'gg_a', label: 'A', payouts: [8, 18, 42], weight: 16 },
      { id: 'gg_k', label: 'K', payouts: [8, 18, 42], weight: 16 },
      { id: 'gg_q', label: 'Q', payouts: [6, 14, 32], weight: 18 },
      { id: 'gg_j', label: 'J', payouts: [6, 14, 32], weight: 18 },
      { id: 'gg_wild', label: 'Sacred Lotus WILD', payouts: [0, 0, 0], weight: 6, isWild: true },
    ],
  },
};

export interface PgCellVisualProps {
  symbolId: string;
  frame?: 'none' | 'silver' | 'gold';
  isWinning?: boolean;
  isTransforming?: boolean;
  compact?: boolean;
}

// Handcrafted crisp SVG emblems so every PG Soft game has unmistakably distinct art (zero generic emojis!)
function renderCustomSymbolSvg(symbolId: string, compact: boolean): React.ReactNode {
  const cls = compact ? 'w-7 h-7' : 'w-9 h-9';

  switch (symbolId) {
    // ── PROSPERITY FORTUNE TREE ──
    case 'pt_bowl':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <ellipse cx="24" cy="18" rx="14" ry="5" fill="#fef08a" stroke="#b45309" strokeWidth="2" />
          <path d="M9 18 C10 34, 38 34, 39 18 Z" fill="#dc2626" stroke="#f59e0b" strokeWidth="2.5" />
          <rect x="17" y="33" width="14" height="5" rx="2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="20" cy="15" r="4" fill="#facc15" stroke="#92400e" strokeWidth="1.2" />
          <circle cx="28" cy="15" r="4" fill="#fde047" stroke="#92400e" strokeWidth="1.2" />
        </svg>
      );
    case 'pt_ingot':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M7 22 C13 33, 35 33, 41 22 L38 35 C32 40, 16 40, 10 35 Z" fill="#10b981" stroke="#fef08a" strokeWidth="2.2" />
          <ellipse cx="24" cy="21" rx="10" ry="6" fill="#6ee7b7" stroke="#065f46" strokeWidth="2" />
        </svg>
      );
    case 'pt_lantern':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <line x1="24" y1="4" x2="24" y2="10" stroke="#f59e0b" strokeWidth="2.5" />
          <rect x="17" y="9" width="14" height="4" rx="1.5" fill="#f59e0b" />
          <ellipse cx="24" cy="24" rx="13" ry="12" fill="#dc2626" stroke="#fde047" strokeWidth="2" />
          <path d="M24 12 C18 18, 18 30, 24 36 M24 12 C30 18, 30 30, 24 36" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
          <rect x="18" y="35" width="12" height="3.5" rx="1" fill="#f59e0b" />
          <line x1="24" y1="38.5" x2="24" y2="44" stroke="#fde047" strokeWidth="2.5" />
        </svg>
      );
    case 'pt_pouch':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M18 11 L30 11 L27 17 L21 17 Z" fill="#f59e0b" />
          <path d="M13 21 C10 34, 16 40, 24 40 C32 40, 38 34, 35 21 C33 16, 15 16, 13 21 Z" fill="#b91c1c" stroke="#facc15" strokeWidth="2" />
          <circle cx="24" cy="28" r="5" fill="#fde047" />
          <rect x="22" y="26" width="4" height="4" fill="#b91c1c" />
        </svg>
      );
    case 'pt_knot':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <rect x="14" y="14" width="20" height="20" rx="4" transform="rotate(45 24 24)" fill="#dc2626" stroke="#fde047" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="4.5" fill="#fef08a" />
          <line x1="24" y1="38" x2="24" y2="45" stroke="#dc2626" strokeWidth="3" />
        </svg>
      );
    case 'pt_jade':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <circle cx="24" cy="24" r="15" fill="none" stroke="#10b981" strokeWidth="7" />
          <circle cx="24" cy="24" r="15" fill="none" stroke="#a7f3d0" strokeWidth="1.5" strokeDasharray="5 4" />
          <circle cx="24" cy="10" r="3" fill="#facc15" />
        </svg>
      );
    case 'pt_wild':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <circle cx="24" cy="24" r="16" fill="#facc15" stroke="#78350f" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="12" fill="none" stroke="#fef9c3" strokeWidth="1.5" />
          <rect x="19" y="19" width="10" height="10" rx="1" fill="#065f46" stroke="#fef08a" strokeWidth="1.5" />
        </svg>
      );

    // ── TREASURES OF AZTEC (Chiseled Mayan Reliefs) ──
    case 'az_gold':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <polygon points="24,4 38,14 35,38 24,44 13,38 10,14" fill="#f59e0b" stroke="#fef08a" strokeWidth="2" />
          <polygon points="15,21 21,18 21,24" fill="#064e3b" />
          <polygon points="33,21 27,18 27,24" fill="#064e3b" />
          <rect x="18" y="30" width="12" height="5" rx="1" fill="#78350f" />
          <circle cx="24" cy="11" r="3.2" fill="#2dd4bf" />
        </svg>
      );
    case 'az_red':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M10 12 L24 6 L38 12 L35 37 L24 43 L13 37 Z" fill="#dc2626" stroke="#fca5a5" strokeWidth="2" />
          <rect x="15" y="18" width="6" height="4" fill="#fef08a" />
          <rect x="27" y="18" width="6" height="4" fill="#fef08a" />
          <path d="M16 31 L24 35 L32 31" fill="none" stroke="#fef08a" strokeWidth="2.5" />
        </svg>
      );
    case 'az_pink':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M11 16 L16 8 L32 8 L37 16 L34 39 L14 39 Z" fill="#c026d3" stroke="#f5d0fe" strokeWidth="2" />
          <circle cx="18" cy="22" r="3" fill="#fde047" />
          <circle cx="30" cy="22" r="3" fill="#fde047" />
          <polygon points="24,25 21,31 27,31" fill="#facc15" />
        </svg>
      );
    case 'az_purple':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <rect x="13" y="8" width="22" height="32" rx="3" fill="#6d28d9" stroke="#ddd6fe" strokeWidth="2" />
          <line x1="17" y1="18" x2="31" y2="18" stroke="#fde047" strokeWidth="2.5" />
          <circle cx="20" cy="26" r="2.5" fill="#2dd4bf" />
          <circle cx="28" cy="26" r="2.5" fill="#2dd4bf" />
          <line x1="19" y1="34" x2="29" y2="34" stroke="#fde047" strokeWidth="2" />
        </svg>
      );
    case 'az_blue':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <circle cx="24" cy="24" r="15" fill="#0284c7" stroke="#bae6fd" strokeWidth="2.2" />
          <polygon points="24,11 28,24 24,37 20,24" fill="#fde047" />
          <polygon points="11,24 24,20 37,24 24,28" fill="#fef08a" />
        </svg>
      );
    case 'az_green':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M12 34 C12 20, 36 28, 36 14 C36 10, 28 8, 22 12" fill="none" stroke="#34d399" strokeWidth="6" strokeLinecap="round" />
          <circle cx="21" cy="12" r="4" fill="#fde047" />
          <circle cx="20" cy="11" r="1.5" fill="#064e3b" />
        </svg>
      );
    case 'az_wild':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <polygon points="24,5 30,17 43,19 33,28 36,41 24,34 12,41 15,28 5,19 18,17" fill="#facc15" stroke="#9a3412" strokeWidth="2" />
          <circle cx="24" cy="23" r="6" fill="#14b8a6" stroke="#fef9c3" strokeWidth="1.5" />
        </svg>
      );

    // ── GANESHA FORTUNE (Royal Indian Palace Miniatures) ──
    case 'gf_cow':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M13 15 C8 12, 10 8, 15 11 M35 15 C40 12, 38 8, 33 11" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="24" cy="24" rx="11" ry="13" fill="#fffbeb" stroke="#d97706" strokeWidth="2" />
          <ellipse cx="24" cy="31" rx="7" ry="5" fill="#fbcfe8" />
          <circle cx="20" cy="21" r="2" fill="#4c1d95" />
          <circle cx="28" cy="21" r="2" fill="#4c1d95" />
          <circle cx="24" cy="16" r="2" fill="#dc2626" />
        </svg>
      );
    case 'gf_prince':
    case 'gg_princess':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M8 34 L12 16 L20 24 L24 10 L28 24 L36 16 L40 34 Z" fill="#facc15" stroke="#92400e" strokeWidth="2" />
          <rect x="9" y="34" width="30" height="5" rx="2" fill="#be185d" stroke="#fde047" strokeWidth="1.5" />
          <circle cx="24" cy="22" r="3" fill="#e11d48" />
          <circle cx="15" cy="27" r="2" fill="#10b981" />
          <circle cx="33" cy="27" r="2" fill="#10b981" />
        </svg>
      );
    case 'gf_princess':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M24 10 C18 20, 18 32, 24 36 C30 32, 30 20, 24 10 Z" fill="#f472b6" stroke="#fdf2f8" strokeWidth="1.5" />
          <path d="M12 20 C14 31, 20 35, 24 36 C21 27, 17 22, 12 20 Z" fill="#ec4899" stroke="#fdf2f8" strokeWidth="1.5" />
          <path d="M36 20 C34 31, 28 35, 24 36 C27 27, 31 22, 36 20 Z" fill="#ec4899" stroke="#fdf2f8" strokeWidth="1.5" />
          <circle cx="24" cy="25" r="3.5" fill="#fde047" />
        </svg>
      );
    case 'gf_diya':
    case 'gg_diya':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M24 8 C29 15, 29 21, 24 24 C19 21, 19 15, 24 8 Z" fill="#fef08a" stroke="#f97316" strokeWidth="1.8" />
          <path d="M8 26 C12 39, 36 39, 40 26 C32 30, 16 30, 8 26 Z" fill="#d97706" stroke="#fde047" strokeWidth="2" />
        </svg>
      );
    case 'gf_garland':
    case 'gg_garland':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M10 14 C12 38, 36 38, 38 14" fill="none" stroke="#f97316" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 7" />
          <path d="M12 15 C15 35, 33 35, 36 15" fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 7" />
          <circle cx="24" cy="36" r="4" fill="#dc2626" stroke="#fde047" strokeWidth="1.5" />
        </svg>
      );
    case 'gf_turmeric':
    case 'gg_turmeric':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M13 24 C16 14, 32 14, 35 24 Z" fill="#f59e0b" />
          <path d="M10 24 C11 36, 37 36, 38 24 Z" fill="#b45309" stroke="#fde047" strokeWidth="2" />
          <circle cx="24" cy="19" r="3" fill="#dc2626" />
        </svg>
      );
    case 'gf_wild':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <circle cx="24" cy="24" r="16" fill="#fde047" stroke="#9d174d" strokeWidth="2.5" />
          <path d="M18 19 C14 23, 18 32, 24 31 C27 30, 29 33, 27 36" fill="none" stroke="#7e22ce" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="24" cy="18" r="6" fill="#f472b6" stroke="#7e22ce" strokeWidth="1.8" />
        </svg>
      );

    // ── LUCKY NEKO (Kyoto Japanese Shrine Art) ──
    case 'ln_cat':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <polygon points="13,18 15,8 22,14" fill="#facc15" stroke="#92400e" strokeWidth="1.8" />
          <polygon points="35,18 33,8 26,14" fill="#facc15" stroke="#92400e" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="13" fill="#fde047" stroke="#b45309" strokeWidth="2" />
          <path d="M17 22 Q19 19 21 22 M27 22 Q29 19 31 22" fill="none" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="24" cy="34" rx="8" ry="3" fill="#dc2626" />
          <circle cx="24" cy="35" r="3" fill="#fef08a" stroke="#92400e" strokeWidth="1.2" />
        </svg>
      );
    case 'ln_drum':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <circle cx="24" cy="24" r="14" fill="#fef3c7" stroke="#b91c1c" strokeWidth="4" />
          <circle cx="24" cy="24" r="7" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3" />
          <line x1="12" y1="36" x2="36" y2="12" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'ln_lantern':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <rect x="17" y="7" width="14" height="4" fill="#1e293b" />
          <rect x="13" y="11" width="22" height="25" rx="9" fill="#ef4444" stroke="#fef3c7" strokeWidth="2" />
          <line x1="13" y1="19" x2="35" y2="19" stroke="#7f1d1d" strokeWidth="1.5" />
          <line x1="13" y1="28" x2="35" y2="28" stroke="#7f1d1d" strokeWidth="1.5" />
          <rect x="17" y="36" width="14" height="4" fill="#1e293b" />
        </svg>
      );
    case 'ln_fan':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M24 38 L8 18 A22 22 0 0 1 40 18 Z" fill="#f472b6" stroke="#9d174d" strokeWidth="2" />
          <line x1="24" y1="38" x2="17" y2="14" stroke="#fdf2f8" strokeWidth="1.3" />
          <line x1="24" y1="38" x2="24" y2="12" stroke="#fdf2f8" strokeWidth="1.3" />
          <line x1="24" y1="38" x2="31" y2="14" stroke="#fdf2f8" strokeWidth="1.3" />
        </svg>
      );
    case 'ln_nigiri':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <rect x="10" y="24" width="28" height="11" rx="5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <path d="M8 25 C12 13, 36 13, 40 25 Z" fill="#fb923c" stroke="#c2410c" strokeWidth="1.8" />
          <line x1="16" y1="18" x2="20" y2="24" stroke="#ffedd5" strokeWidth="1.6" />
          <line x1="25" y1="17" x2="29" y2="24" stroke="#ffedd5" strokeWidth="1.6" />
        </svg>
      );
    case 'ln_maki':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <rect x="10" y="14" width="28" height="20" rx="8" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="10" ry="7" fill="#ffffff" />
          <circle cx="21" cy="24" r="3" fill="#ef4444" />
          <circle cx="27" cy="24" r="2.5" fill="#22c55e" />
        </svg>
      );
    case 'ln_wild':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <path d="M6 13 Q24 18 42 13" fill="none" stroke="#dc2626" strokeWidth="5" strokeLinecap="round" />
          <line x1="11" y1="21" x2="37" y2="21" stroke="#dc2626" strokeWidth="3.5" />
          <line x1="15" y1="15" x2="15" y2="40" stroke="#b91c1c" strokeWidth="4" />
          <line x1="33" y1="15" x2="33" y2="40" stroke="#b91c1c" strokeWidth="4" />
        </svg>
      );

    // ── GANESHA GOLD WILD ──
    case 'gg_wild':
      return (
        <svg viewBox="0 0 48 48" className={cls}>
          <circle cx="24" cy="24" r="15" fill="#facc15" stroke="#fef9c3" strokeWidth="2" />
          <path d="M24 11 C20 19, 20 29, 24 35 C28 29, 28 19, 24 11 Z" fill="#9333ea" />
          <path d="M13 21 C16 29, 20 33, 24 35 C20 27, 17 23, 13 21 Z" fill="#c026d3" />
          <path d="M35 21 C32 29, 28 33, 24 35 C28 27, 31 23, 35 21 Z" fill="#c026d3" />
        </svg>
      );
    default:
      return null;
  }
}

// High-craft bespoke visual tile artwork — EVERY PG game has its own unique material & silhouette!
export const PgSymbolTile: React.FC<PgCellVisualProps> = ({
  symbolId,
  frame = 'none',
  isWinning = false,
  isTransforming = false,
  compact = false,
}) => {
  // 1. MAHJONG WAYS — 3D Ivory & 24k Gold-Plated Chinese Mahjong Tiles
  if (symbolId.startsWith('mj_')) {
    const isGoldPlated = frame === 'gold';
    const isWild = symbolId === 'mj_wild';

    if (isWild) {
      return (
        <div
          className={`relative w-full h-full rounded-[9px] flex flex-col items-center justify-center overflow-hidden border-2 border-yellow-200 bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-700 shadow-[inset_0_2px_8px_rgba(255,255,255,0.85),0_4px_0_#78350f] ${
            isWinning ? 'ring-2 ring-white scale-105' : ''
          }`}
        >
          <svg viewBox="0 0 64 40" className="w-10 h-6 drop-shadow">
            <path
              d="M8 14 C14 28, 50 28, 56 14 L52 30 C44 37, 20 37, 12 30 Z"
              fill="#f59e0b"
              stroke="#78350f"
              strokeWidth="2.5"
            />
            <ellipse cx="32" cy="14" rx="14" ry="8" fill="#fef08a" stroke="#b45309" strokeWidth="2" />
          </svg>
          <span className="text-[9px] font-black tracking-wider text-red-950 bg-yellow-100 px-1.5 rounded -mt-0.5 shadow">
            WILD
          </span>
        </div>
      );
    }

    const tileBg = isGoldPlated
      ? 'bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] border-[#fde047] shadow-[inset_0_2px_4px_rgba(255,255,255,0.85),0_4px_0_#92400e,0_6px_10px_rgba(0,0,0,0.45)]'
      : 'bg-gradient-to-b from-[#ffffff] via-[#f8fafc] to-[#e2e8f0] border-[#cbd5e1] shadow-[inset_0_2px_3px_rgba(255,255,255,0.95),0_4px_0_#15803d,0_6px_8px_rgba(0,0,0,0.4)]';

    return (
      <div
        className={`relative w-full h-full rounded-[9px] border-2 flex flex-col items-center justify-center transition-transform duration-150 ${tileBg} ${
          isWinning ? 'ring-2 ring-yellow-300 brightness-110 scale-[1.04]' : ''
        } ${isTransforming ? 'animate-pulse ring-2 ring-amber-200' : ''}`}
      >
        {symbolId === 'mj_green' && (
          <span className="text-[26px] sm:text-[30px] font-black leading-none text-emerald-700">發</span>
        )}
        {symbolId === 'mj_red' && (
          <span className="text-[26px] sm:text-[30px] font-black leading-none text-red-600">中</span>
        )}
        {symbolId === 'mj_white' && (
          <div className="w-[68%] h-[70%] rounded-[4px] border-[3px] border-indigo-700 flex items-center justify-center p-0.5">
            <div className="w-full h-full rounded-[2px] border border-indigo-400" />
          </div>
        )}
        {symbolId === 'mj_wan' && (
          <div className="flex flex-col items-center leading-none">
            <span className="text-[13px] font-black text-indigo-800">八</span>
            <span className="text-[17px] font-black text-red-600 -mt-0.5">萬</span>
          </div>
        )}
        {symbolId === 'mj_dot5' && (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            <circle cx="13" cy="12" r="5.5" fill="#4f46e5" stroke="#eef2ff" strokeWidth="2" />
            <circle cx="35" cy="12" r="5.5" fill="#15803d" stroke="#eef2ff" strokeWidth="2" />
            <circle cx="24" cy="24" r="6" fill="#dc2626" stroke="#fef2f2" strokeWidth="2" />
            <circle cx="13" cy="36" r="5.5" fill="#15803d" stroke="#eef2ff" strokeWidth="2" />
            <circle cx="35" cy="36" r="5.5" fill="#4f46e5" stroke="#eef2ff" strokeWidth="2" />
          </svg>
        )}
        {symbolId === 'mj_dot2' && (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            <circle cx="24" cy="13" r="7.5" fill="#4f46e5" stroke="#e0e7ff" strokeWidth="2.5" />
            <circle cx="24" cy="13" r="2.8" fill="#ffffff" />
            <circle cx="24" cy="35" r="7.5" fill="#15803d" stroke="#dcfce7" strokeWidth="2.5" />
            <circle cx="24" cy="35" r="2.8" fill="#ffffff" />
          </svg>
        )}
        {symbolId === 'mj_bam5' && (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            <rect x="9" y="6" width="5" height="16" rx="2.5" fill="#15803d" />
            <rect x="34" y="6" width="5" height="16" rx="2.5" fill="#15803d" />
            <rect x="21.5" y="16" width="5" height="16" rx="2.5" fill="#dc2626" />
            <rect x="9" y="26" width="5" height="16" rx="2.5" fill="#15803d" />
            <rect x="34" y="26" width="5" height="16" rx="2.5" fill="#15803d" />
          </svg>
        )}
        {symbolId === 'mj_bam2' && (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            <rect x="21" y="6" width="6" height="15" rx="3" fill="#15803d" />
            <rect x="21" y="27" width="6" height="15" rx="3" fill="#15803d" />
          </svg>
        )}
        {isGoldPlated && (
          <span className="absolute bottom-0.5 w-3.5 h-1.5 rounded-full bg-amber-800/80 border border-yellow-200" />
        )}
      </div>
    );
  }

  // Per-game tile geometry & base material so NO TWO PG GAMES LOOK ALIKE
  const prefix = symbolId.slice(0, 3);
  const shapeClass =
    prefix === 'az_'
      ? 'rounded-[4px]' // Chiseled Mayan stone block
      : prefix === 'gf_'
      ? 'rounded-t-[13px] rounded-b-[5px]' // Mughal Palace arched marble tile
      : prefix === 'ln_'
      ? 'rounded-[5px]' // Cedar Japanese wooden ema / shoji tile
      : prefix === 'gg_'
      ? 'rounded-xl' // Chunky temple medallion
      : 'rounded-[10px]'; // Porcelain jade tile (Prosperity Tree)

  const frameBorder =
    frame === 'gold'
      ? 'border-[2.5px] border-amber-300 shadow-[0_0_10px_rgba(250,204,21,0.7),inset_0_0_8px_rgba(253,224,71,0.45)]'
      : frame === 'silver'
      ? 'border-[2.5px] border-slate-100 shadow-[0_0_8px_rgba(226,232,240,0.6),inset_0_0_6px_rgba(255,255,255,0.4)]'
      : prefix === 'pt_'
      ? 'border border-emerald-700/35 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_0_#065f46]'
      : prefix === 'az_'
      ? 'border border-teal-400/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_2px_0_#0f172a]'
      : prefix === 'gf_'
      ? 'border border-amber-400/60 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_4px_rgba(88,28,135,0.28)]'
      : prefix === 'ln_'
      ? 'border border-amber-800/45 shadow-[inset_0_1px_2px_rgba(255,255,255,0.75),0_2px_0_#7c2d12]'
      : 'border-2 border-amber-500/50 shadow-[inset_0_0_10px_rgba(234,179,8,0.18),0_3px_8px_rgba(0,0,0,0.6)]';

  // Letter / Number low-pay tiles stylized distinctly per theme!
  const letterMap: Record<string, { text: string; bg: string; color: string; font?: string }> = {
    // Prosperity Tree: Bright Jade-Porcelain tiles
    pt_a: { text: 'A', bg: 'from-[#f0fdf4] to-[#dcfce7]', color: 'text-emerald-800', font: 'font-serif' },
    pt_k: { text: 'K', bg: 'from-[#ecfeff] to-[#cffafe]', color: 'text-teal-800', font: 'font-serif' },
    pt_q: { text: 'Q', bg: 'from-[#fefce8] to-[#fef08a]', color: 'text-amber-800', font: 'font-serif' },
    pt_j: { text: 'J', bg: 'from-[#fff1f2] to-[#ffe4e6]', color: 'text-rose-800', font: 'font-serif' },
    pt_9: { text: '9', bg: 'from-[#f8fafc] to-[#e2e8f0]', color: 'text-slate-700', font: 'font-serif' },
    // Aztec: Rugged dark carved stone tablets
    az_a: { text: 'A', bg: 'from-[#44372d] to-[#261f1a]', color: 'text-amber-300' },
    az_k: { text: 'K', bg: 'from-[#382d42] to-[#1f1826]', color: 'text-rose-300' },
    az_q: { text: 'Q', bg: 'from-[#283c40] to-[#162326]', color: 'text-teal-300' },
    az_j: { text: 'J', bg: 'from-[#2c3b2e] to-[#172118]', color: 'text-lime-300' },
    az_10: { text: '10', bg: 'from-[#38362e] to-[#1e1d18]', color: 'text-yellow-200' },
    // Ganesha Fortune: Pearlescent cream-marble palace tiles
    gf_a: { text: 'A', bg: 'from-[#fffbeb] to-[#fde68a]', color: 'text-purple-900', font: 'font-serif' },
    gf_k: { text: 'K', bg: 'from-[#fdf2f8] to-[#fbcfe8]', color: 'text-rose-900', font: 'font-serif' },
    gf_q: { text: 'Q', bg: 'from-[#f5f3ff] to-[#ddd6fe]', color: 'text-indigo-900', font: 'font-serif' },
    gf_j: { text: 'J', bg: 'from-[#ecfdf5] to-[#a7f3d0]', color: 'text-emerald-900', font: 'font-serif' },
    gf_10: { text: '10', bg: 'from-[#fff7ed] to-[#fed7aa]', color: 'text-orange-900', font: 'font-serif' },
    // Lucky Neko: Warm Washi rice-paper tiles
    ln_a: { text: 'A', bg: 'from-[#fdf6e9] to-[#f3e3c6]', color: 'text-red-700' },
    ln_k: { text: 'K', bg: 'from-[#fdf6e9] to-[#f3e3c6]', color: 'text-indigo-800' },
    ln_q: { text: 'Q', bg: 'from-[#fdf6e9] to-[#f3e3c6]', color: 'text-pink-700' },
    ln_j: { text: 'J', bg: 'from-[#fdf6e9] to-[#f3e3c6]', color: 'text-emerald-800' },
    ln_10: { text: '10', bg: 'from-[#fdf6e9] to-[#f3e3c6]', color: 'text-amber-800' },
    // Ganesha Gold: Royal Amethyst & Gold Filigree
    gg_a: { text: 'A', bg: 'from-[#3d1247] to-[#1a0621]', color: 'text-amber-300', font: 'font-serif' },
    gg_k: { text: 'K', bg: 'from-[#42133b] to-[#1f061b]', color: 'text-yellow-300', font: 'font-serif' },
    gg_q: { text: 'Q', bg: 'from-[#2e154a] to-[#140724]', color: 'text-amber-200', font: 'font-serif' },
    gg_j: { text: 'J', bg: 'from-[#3b1530] to-[#1a0614]', color: 'text-orange-300', font: 'font-serif' },
  };

  if (letterMap[symbolId]) {
    const L = letterMap[symbolId];
    return (
      <div
        className={`relative w-full h-full ${shapeClass} bg-gradient-to-b ${L.bg} ${frameBorder} flex items-center justify-center transition-transform duration-150 ${
          isWinning ? 'ring-2 ring-yellow-300 scale-105 brightness-110' : ''
        } ${isTransforming ? 'animate-pulse ring-2 ring-white' : ''}`}
      >
        {prefix === 'ln_' && (
          <span className="pointer-events-none absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-red-600/50" />
        )}
        <span
          className={`${compact ? 'text-lg' : 'text-[26px]'} font-black tracking-tight ${L.font ?? ''} ${L.color}`}
        >
          {L.text}
        </span>
      </div>
    );
  }

  // Premium Custom-SVG Tiles
  const premiumSpecs: Record<string, { bg: string; badge?: string; badgeBg?: string; sub?: string }> = {
    // Prosperity Tree (Light Jade & Gold Porcelain)
    pt_bowl: { bg: 'from-[#fef3c7] via-[#fde68a] to-[#f59e0b]', sub: 'BOWL' },
    pt_ingot: { bg: 'from-[#d1fae5] via-[#6ee7b7] to-[#059669]', sub: 'JADE' },
    pt_lantern: { bg: 'from-[#fee2e2] via-[#fca5a5] to-[#dc2626]', sub: 'SILK' },
    pt_pouch: { bg: 'from-[#fef9c3] via-[#fcd34d] to-[#d97706]', sub: 'POUCH' },
    pt_knot: { bg: 'from-[#ffe4e6] via-[#fda4af] to-[#e11d48]', sub: 'KNOT' },
    pt_jade: { bg: 'from-[#ccfbf1] via-[#5eead4] to-[#0d9488]', sub: 'RING' },
    pt_wild: { bg: 'from-[#fef08a] via-[#facc15] to-[#b45309]', badge: 'WILD', badgeBg: 'bg-emerald-950 text-yellow-200' },

    // Treasures of Aztec (Dark Mossy Stone Reliefs)
    az_gold: { bg: 'from-[#78350f] via-[#451a03] to-[#1c0a00]', sub: 'SUN' },
    az_red: { bg: 'from-[#7f1d1d] via-[#450a0a] to-[#1c0404]', sub: 'FIRE' },
    az_pink: { bg: 'from-[#701a75] via-[#4a044e] to-[#240226]', sub: 'JAGUAR' },
    az_purple: { bg: 'from-[#3b0764] via-[#2e1065] to-[#170533]', sub: 'TOTEM' },
    az_blue: { bg: 'from-[#0c4a6e] via-[#082f49] to-[#041826]', sub: 'RELIC' },
    az_green: { bg: 'from-[#064e3b] via-[#022c22] to-[#011712]', sub: 'SERPENT' },
    az_wild: { bg: 'from-[#f59e0b] via-[#b45309] to-[#451a03]', badge: 'WILD', badgeBg: 'bg-teal-950 text-yellow-200' },

    // Ganesha Fortune (Pearlescent Marble & Royal Jewel)
    gf_cow: { bg: 'from-[#fdf4ff] via-[#f0abfc] to-[#a21caf]', sub: 'SACRED' },
    gf_prince: { bg: 'from-[#fffbeb] via-[#fcd34d] to-[#b45309]', sub: 'CROWN' },
    gf_princess: { bg: 'from-[#fdf2f8] via-[#f9a8d4] to-[#be185d]', sub: 'LOTUS' },
    gf_diya: { bg: 'from-[#eff6ff] via-[#93c5fd] to-[#1d4ed8]', sub: 'DIYA' },
    gf_garland: { bg: 'from-[#ecfdf5] via-[#6ee7b7] to-[#047857]', sub: 'MALA' },
    gf_turmeric: { bg: 'from-[#fff7ed] via-[#fdba74] to-[#c2410c]', sub: 'HALDI' },
    gf_wild: { bg: 'from-[#fef08a] via-[#f472b6] to-[#7e22ce]', badge: 'WILD', badgeBg: 'bg-purple-950 text-amber-300' },

    // Lucky Neko (Warm Japanese Washi & Cedar)
    ln_cat: { bg: 'from-[#fef9c3] via-[#fde047] to-[#ca8a04]', badge: 'NEKO', badgeBg: 'bg-red-700 text-yellow-100' },
    ln_drum: { bg: 'from-[#fff7ed] via-[#fed7aa] to-[#ea580c]', sub: 'TAIKO' },
    ln_lantern: { bg: 'from-[#fef2f2] via-[#fecaca] to-[#dc2626]', sub: 'SHRINE' },
    ln_fan: { bg: 'from-[#fdf2f8] via-[#fbcfe8] to-[#db2777]', sub: 'SAKURA' },
    ln_nigiri: { bg: 'from-[#f0f9ff] via-[#bae6fd] to-[#0284c7]', sub: 'SUSHI' },
    ln_maki: { bg: 'from-[#f0fdf4] via-[#bbf7d0] to-[#16a34a]', sub: 'MAKI' },
    ln_wild: { bg: 'from-[#fef2f2] via-[#fca5a5] to-[#b91c1c]', badge: 'WILD', badgeBg: 'bg-amber-300 text-red-950' },

    // Ganesha Gold (Midnight Amethyst & Candlelight Gold)
    gg_princess: { bg: 'from-[#581c87] via-[#3b0764] to-[#1c0430]', sub: 'CROWN' },
    gg_garland: { bg: 'from-[#7c2d12] via-[#431407] to-[#1c0802]', sub: 'MALA' },
    gg_diya: { bg: 'from-[#713f12] via-[#422006] to-[#1c0c02]', sub: 'DIYA' },
    gg_turmeric: { bg: 'from-[#78350f] via-[#451a03] to-[#1c0901]', sub: 'HALDI' },
    gg_wild: { bg: 'from-[#fef08a] via-[#d97706] to-[#581c87]', badge: 'WILD', badgeBg: 'bg-purple-950 text-amber-200' },
  };

  const spec = premiumSpecs[symbolId] ?? { bg: 'from-amber-500 to-amber-800' };
  const isLightTile = prefix === 'pt_' || prefix === 'gf_' || prefix === 'ln_';

  return (
    <div
      className={`relative w-full h-full ${shapeClass} bg-gradient-to-b ${spec.bg} ${frameBorder} flex flex-col items-center justify-center overflow-hidden transition-transform duration-150 ${
        isWinning ? 'ring-2 ring-yellow-300 scale-105 brightness-110' : ''
      } ${isTransforming ? 'animate-pulse ring-2 ring-white' : ''}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-black/25" />
      <div className="relative z-10 drop-shadow-sm">{renderCustomSymbolSvg(symbolId, compact)}</div>
      {spec.badge ? (
        <span
          className={`relative z-10 -mt-0.5 px-1.5 py-[1px] rounded text-[7.5px] font-black tracking-wider uppercase shadow ${spec.badgeBg}`}
        >
          {spec.badge}
        </span>
      ) : (
        spec.sub &&
        !compact && (
          <span
            className={`relative z-10 text-[7px] font-black tracking-wider uppercase ${
              isLightTile ? 'text-slate-900/80' : 'text-amber-100/90'
            }`}
          >
            {spec.sub}
          </span>
        )
      )}
    </div>
  );
};

// 6 Distinct Architectural Spin Buttons (One bespoke design per PG Soft game, zero Free Spins!)
export const PgThemeSpinButton: React.FC<{
  variant: PgGameVariant;
  spinning: boolean;
  disabled: boolean;
  onSpin: () => void;
}> = ({ variant, spinning, disabled, onSpin }) => {
  const arrowStroke = variant === 'lucky_neko' ? '#7c2d12' : '#fef08a';

  const shapeAndStyle =
    variant === 'mahjong_ways'
      ? 'rounded-full bg-gradient-to-b from-[#10b981] via-[#047857] to-[#064e3b] border-[4px] border-[#facc15] shadow-[0_0_20px_rgba(250,204,21,0.45),inset_0_3px_8px_rgba(255,255,255,0.35)]'
      : variant === 'prosperity_tree'
      ? 'rounded-full bg-gradient-to-b from-[#fef08a] via-[#10b981] to-[#065f46] border-[5px] border-[#facc15] shadow-[0_0_22px_rgba(16,185,129,0.55)]'
      : variant === 'treasures_aztec'
      ? 'rounded-2xl rotate-45 bg-gradient-to-br from-[#ea580c] via-[#b91c1c] to-[#450a0a] border-[3.5px] border-[#2dd4bf] shadow-[0_0_22px_rgba(45,212,191,0.45)]'
      : variant === 'ganesha_fortune'
      ? 'rounded-full bg-gradient-to-b from-[#f472b6] via-[#a21caf] to-[#4a044e] border-[4px] border-[#fde047] shadow-[0_0_22px_rgba(244,114,182,0.55)]'
      : variant === 'lucky_neko'
      ? 'rounded-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#b45309] border-[4px] border-[#dc2626] shadow-[0_0_22px_rgba(250,204,21,0.55)]'
      : 'rounded-full bg-gradient-to-b from-[#9333ea] via-[#581c87] to-[#2e1065] border-[4px] border-[#facc15] shadow-[0_0_24px_rgba(250,204,21,0.55)]';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSpin}
      aria-label="Spin"
      className={`relative w-[68px] h-[68px] flex items-center justify-center transition-transform active:scale-92 disabled:opacity-65 select-none touch-manipulation ${shapeAndStyle}`}
    >
      {/* Lucky Neko Braided Red-White Shimenawa Rope */}
      {variant === 'lucky_neko' && (
        <span className="pointer-events-none absolute -inset-1.5 rounded-full border-[4px] border-dashed border-white/90" />
      )}
      {/* Ganesha Gold Lotus Halo */}
      {variant === 'ganesha_gold' && (
        <span className="pointer-events-none absolute -inset-2 rounded-full border-[3px] border-dotted border-amber-300/90" />
      )}
      {/* Prosperity Tree Inner Square Coin Rim */}
      {variant === 'prosperity_tree' && (
        <span className="pointer-events-none absolute inset-2.5 rounded-sm border border-yellow-200/50" />
      )}

      <svg
        viewBox="0 0 64 64"
        className={`w-10 h-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${
          variant === 'treasures_aztec' ? '-rotate-45' : ''
        } ${spinning ? 'animate-spin' : ''}`}
        style={spinning ? { animationDuration: '0.52s' } : undefined}
      >
        <path
          d="M16 32 A16 16 0 0 1 44 21"
          fill="none"
          stroke={arrowStroke}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <polygon points="49,24 38,24 45,14" fill={arrowStroke} />
        <path
          d="M48 32 A16 16 0 0 1 20 43"
          fill="none"
          stroke={arrowStroke}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <polygon points="15,40 26,40 19,50" fill={arrowStroke} />
      </svg>
    </button>
  );
};
