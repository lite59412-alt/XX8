import templeBackdropImg from '../assets/images/fg_temple_backdrop_1795405989753.jpg';
import cricketHeroImg from '../assets/images/fg_cricket_hero_backdrop_1795405984817.jpg';
import garudaWildImg from '../assets/images/fg_garuda_wild_mask_1795405979306.jpg';
import garudaWarriorImg from '../assets/images/fg_garuda_warrior_hero_1795407936897.jpg';
import crystal777HeroImg from '../assets/images/crystal_777_hero_1795407936255.jpg';
import iconMoneyComingImg from '../assets/images/icon_money_coming_1795407936504.jpg';
import iconSuperAceImg from '../assets/images/icon_super_ace_1795407934824.jpg';
import iconCrazy777Img from '../assets/images/icon_crazy_777_1795407936318.jpg';
import iconColorGameImg from '../assets/images/icon_color_game_1795407939194.jpg';
import iconJiliMoneyComingExpImg from '../assets/images/jili_money_coming_exp_1795807370132.jpg';
import iconJiliMoneyComing2Img from '../assets/images/jili_money_coming_2_1795807373710.jpg';
import iconJiliFortuneGems3Img from '../assets/images/jili_fortune_gems_3_1795807375020.jpg';
import iconJiliFortuneGems500Img from '../assets/images/jili_fortune_gems_500_1795807373940.jpg';
import iconJiliFortuneGaruda1000Img from '../assets/images/jili_fortune_garuda_1000_1795807374524.jpg';
import iconJiliSuperAce2Img from '../assets/images/casino_lucky_cards_1795010267201.jpg';
import iconJiliSuperAceDeluxeImg from '../assets/images/jili_super_ace_deluxe_1795807377415.jpg';
import iconJiliCrazy7772Img from '../assets/images/casino_slot_777_1795010268434.jpg';
import iconJiliCoinFlipImg from '../assets/images/casino_coin_flip_1795010266946.jpg';
import iconGoRushImg from '../assets/images/icon_go_rush.svg';
import iconMinesImg from '../assets/images/icon_mines.svg';
import iconChickenRoad2Img from '../assets/images/chicken_road_2_icon_1795551714032.jpg';
import iconChickenRoadClassicImg from '../assets/images/chicken_road_classic_icon_1795551701522.jpg';
import iconChickenRoadIceImg from '../assets/images/chicken_road_ice_icon_1795551728950.jpg';
import iconSquidGameblerImg from '../assets/images/icon_squid_gamebler.svg';
import iconTwistXmasImg from '../assets/images/icon_twist_xmas.svg';
import iconChickenRoadBonusImg from '../assets/images/chicken_road_bonus_icon_1795551712270.jpg';
import iconChickenRoad2BonusImg from '../assets/images/chicken_road_2_bonus_icon_1795551702544.jpg';
import iconChickenVsZombiesImg from '../assets/images/chicken_vs_zombies_icon_1795551703534.jpg';
import iconChickenRoadVegasImg from '../assets/images/chicken_road_vegas_icon_1795551703079.jpg';
import iconChickenRoadGoldImg from '../assets/images/chicken_road_gold_icon_1795551700817.jpg';
import iconChickenRoadRaceImg from '../assets/images/chicken_road_race_icon_1795551702907.jpg';
import iconRabbitRoadImg from '../assets/images/icon_rabbit_road.svg';
import iconCricketRoadImg from '../assets/images/cricket_road_icon_1795590997464.jpg';
import iconPgMahjongWaysImg from '../assets/images/pg_mahjong_ways_icon_1795595008617.jpg';
import iconPgProsperityTreeImg from '../assets/images/pg_prosperity_tree_icon_1795595009442.jpg';
import iconPgTreasuresAztecImg from '../assets/images/pg_treasures_aztec_icon_1795595011645.jpg';
import iconPgGaneshaFortuneImg from '../assets/images/pg_ganesha_fortune_icon_1795595018798.jpg';
import iconPgLuckyNekoImg from '../assets/images/pg_lucky_neko_icon_1795595019046.jpg';
import iconPgGaneshaGoldImg from '../assets/images/pg_ganesha_gold_icon_1795595019081.jpg';
import iconSpribeHiLoImg from '../assets/images/spribe_hilo_icon_1795636029908.jpg';
import iconSpribeGoalImg from '../assets/images/spribe_goal_icon_1795636031377.jpg';
import iconSpribeHotlineImg from '../assets/images/spribe_hotline_icon_1795636033809.jpg';
import iconSpribeKenoImg from '../assets/images/spribe_keno_icon_1795636038371.jpg';
import iconSpribeMiniRouletteImg from '../assets/images/spribe_mini_roulette_icon_1795636039373.jpg';
import iconPpMysticWishesImg from '../assets/images/pp_mystic_wishes_icon_1795638356443.jpg';
import iconPpBeeKeeperImg from '../assets/images/pp_bee_keeper_icon_1795638355305.jpg';
import iconPpGeniesGemImg from '../assets/images/pp_genies_gem_icon_1795638357929.jpg';
import iconPp777RushImg from '../assets/images/pp_777_rush_icon_1795638376409.jpg';
import iconPpLobsterHouseImg from '../assets/images/pp_lobster_house_icon_1795638355010.jpg';
import iconPpWolfGold4Img from '../assets/images/pp_wolf_gold_4_icon_1795638356737.jpg';
import iconPpPiggyBankImg from '../assets/images/pp_piggy_bank_icon_1795638358226.jpg';
import iconPpSweetBonanzaImg from '../assets/images/pp_sweet_bonanza_icon_1795674073643.jpg';
import iconPpBigBassBoxingImg from '../assets/images/pp_big_bass_boxing_icon_1795674076077.jpg';
import iconPpLuckyPhoenixImg from '../assets/images/pp_lucky_phoenix_icon_1795674074296.jpg';
import iconPpLuckyTiger1000Img from '../assets/images/pp_lucky_tiger_1000_icon_1795674078971.jpg';
import iconPpGreedyFortunePigImg from '../assets/images/pp_greedy_fortune_pig_icon_1795674078971.jpg';
import iconPpAztecGemsMwImg from '../assets/images/pp_aztec_gems_mw_icon_1795674079031.jpg';
import iconPpAztecSmashImg from '../assets/images/pp_aztec_smash_icon_1795674080620.jpg';
import iconPpBigBass3Img from '../assets/images/pp_big_bass_3_icon_1795674081203.jpg';

export interface GameCoverSpec {
  image: string;
  ribbon?: string;
  objectPos?: string;
  zoom?: boolean;
}

// Bespoke high-fidelity illustrated lobby cover icons for featured games
export const JILI_COVER_ART: Record<string, GameCoverSpec> = {
  'inout-chicken-road-2': {
    image: iconChickenRoad2Img,
    ribbon: '2.0',
    objectPos: 'object-center',
  },
  'inout-chicken-road': {
    image: iconChickenRoadClassicImg,
    ribbon: 'HOT',
    objectPos: 'object-top',
  },
  'inout-chicken-bonus': {
    image: iconChickenRoadBonusImg,
    ribbon: 'BONUS',
    objectPos: 'object-top',
  },
  'inout-chicken-2-bonus': {
    image: iconChickenRoad2BonusImg,
    ribbon: '2 BONUS',
    objectPos: 'object-center',
  },
  'inout-chicken-zombies': {
    image: iconChickenVsZombiesImg,
    ribbon: 'ZOMBIES',
    objectPos: 'object-top',
  },
  'inout-chicken-vegas': {
    image: iconChickenRoadVegasImg,
    ribbon: 'VEGAS',
    objectPos: 'object-top',
  },
  'inout-chicken-gold': {
    image: iconChickenRoadGoldImg,
    ribbon: 'GOLD',
    objectPos: 'object-top',
  },
  'inout-chicken-race': {
    image: iconChickenRoadRaceImg,
    ribbon: 'F1 RACE',
    objectPos: 'object-top',
  },
  'inout-rabbit-road': {
    image: iconRabbitRoadImg,
    ribbon: 'NEW',
  },
  'inout-cricket-road': {
    image: iconCricketRoadImg,
    ribbon: 'HOT',
    objectPos: 'object-top',
  },
  'pg-mahjong-ways': {
    image: iconPgMahjongWaysImg,
    ribbon: '1024 WAYS',
    objectPos: 'object-center',
  },
  'pg-prosperity-tree': {
    image: iconPgProsperityTreeImg,
    ribbon: '4096 WAYS',
    objectPos: 'object-center',
  },
  'pg-treasures-aztec': {
    image: iconPgTreasuresAztecImg,
    ribbon: '32400 WAYS',
    objectPos: 'object-top',
  },
  'pg-ganesha-fortune': {
    image: iconPgGaneshaFortuneImg,
    ribbon: '32400 WAYS',
    objectPos: 'object-top',
    zoom: true,
  },
  'pg-lucky-neko': {
    image: iconPgLuckyNekoImg,
    ribbon: '+2× CAT',
    objectPos: 'object-center',
  },
  'pg-ganesha-gold': {
    image: iconPgGaneshaGoldImg,
    ribbon: '243 WAYS',
    objectPos: 'object-top',
  },
  'spribe-hilo': {
    image: iconSpribeHiLoImg,
    ribbon: 'HI LO',
    objectPos: 'object-center',
  },
  'spribe-goal': {
    image: iconSpribeGoalImg,
    ribbon: '9.03×',
    objectPos: 'object-center',
  },
  'spribe-hotline': {
    image: iconSpribeHotlineImg,
    ribbon: 'HOT 64×',
    objectPos: 'object-center',
  },
  'spribe-keno': {
    image: iconSpribeKenoImg,
    ribbon: '100×',
    objectPos: 'object-center',
  },
  'spribe-mini-roulette': {
    image: iconSpribeMiniRouletteImg,
    ribbon: '12 NUMS',
    objectPos: 'object-center',
  },
  'pp-mystic-wishes': {
    image: iconPpMysticWishesImg,
    ribbon: '888×',
    objectPos: 'object-top',
  },
  'pp-bee-keeper': {
    image: iconPpBeeKeeperImg,
    ribbon: 'HONEY',
    objectPos: 'object-center',
  },
  'pp-genies-gem': {
    image: iconPpGeniesGemImg,
    ribbon: 'MYSTERY',
    objectPos: 'object-center',
  },
  'pp-777-rush': {
    image: iconPp777RushImg,
    ribbon: '2000×',
    objectPos: 'object-center',
  },
  'pp-lobster-house': {
    image: iconPpLobsterHouseImg,
    ribbon: '3× WILD',
    objectPos: 'object-center',
  },
  'pp-wolf-gold-4': {
    image: iconPpWolfGold4Img,
    ribbon: '5000×',
    objectPos: 'object-center',
  },
  'pp-piggy-bank-on-it': {
    image: iconPpPiggyBankImg,
    ribbon: 'TNT WILD',
    objectPos: 'object-center',
  },
  'pp-sweet-bonanza': {
    image: iconPpSweetBonanzaImg,
    ribbon: 'SUPER 100×',
    objectPos: 'object-center',
  },
  'pp-big-bass-boxing': {
    image: iconPpBigBassBoxingImg,
    ribbon: 'BOXING',
    objectPos: 'object-top',
  },
  'pp-lucky-phoenix': {
    image: iconPpLuckyPhoenixImg,
    ribbon: '2000×',
    objectPos: 'object-center',
  },
  'pp-lucky-tiger-1000': {
    image: iconPpLuckyTiger1000Img,
    ribbon: '1000×',
    objectPos: 'object-top',
  },
  'pp-greedy-fortune-pig': {
    image: iconPpGreedyFortunePigImg,
    ribbon: 'WALK WILD',
    objectPos: 'object-top',
  },
  'pp-aztec-gems-mw': {
    image: iconPpAztecGemsMwImg,
    ribbon: '512 WAYS',
    objectPos: 'object-center',
  },
  'pp-aztec-smash': {
    image: iconPpAztecSmashImg,
    ribbon: 'SMASH 10×',
    objectPos: 'object-top',
  },
  'pp-big-bass-3': {
    image: iconPpBigBass3Img,
    ribbon: '3 REELER',
    objectPos: 'object-top',
  },
  'inout-chicken-ice': {
    image: iconChickenRoadIceImg,
    ribbon: 'ICE',
    objectPos: 'object-center',
  },
  'inout-squid-game': {
    image: iconSquidGameblerImg,
    ribbon: 'HOT',
  },
  'inout-twist-xmas': {
    image: iconTwistXmasImg,
    ribbon: 'X-MAS',
  },
  'jili-gorush': {
    image: iconGoRushImg,
    ribbon: '1000×',
  },
  'jili-mines': {
    image: iconMinesImg,
    ribbon: 'HOT',
  },
  'jili-money-coming': {
    image: iconMoneyComingImg,
    zoom: true,
  },
  'jili-money-coming-exp': {
    image: iconJiliMoneyComingExpImg,
    ribbon: 'EXPANDED',
    objectPos: 'object-center',
  },
  'jili-money-coming-2': {
    image: iconJiliMoneyComing2Img,
    ribbon: 'PART 2',
    zoom: true,
  },
  'jili-fortune-gems': {
    image: garudaWildImg,
  },
  'jili-fortune-gems-2': {
    image: templeBackdropImg,
    ribbon: 'WHEEL 2',
  },
  'jili-fortune-gems-3': {
    image: iconJiliFortuneGems3Img,
    ribbon: 'SPLIT 3',
    objectPos: 'object-center',
  },
  'jili-fortune-gems-360': {
    image: cricketHeroImg,
    ribbon: 'Mr.360',
    objectPos: 'object-top',
  },
  'jili-fortune-gems-500': {
    image: iconJiliFortuneGems500Img,
    ribbon: '500×',
    zoom: true,
  },
  'jili-fortune-garuda-500': {
    image: garudaWarriorImg,
    ribbon: '500×',
    objectPos: 'object-top',
  },
  'jili-fortune-garuda-1000': {
    image: iconJiliFortuneGaruda1000Img,
    ribbon: '1000×',
    objectPos: 'object-top',
  },
  'jili-super-ace': {
    image: iconSuperAceImg,
    zoom: true,
  },
  'jili-super-ace-2': {
    image: iconJiliSuperAce2Img,
    ribbon: 'STACK 2',
    objectPos: 'object-center',
  },
  'jili-super-ace-deluxe': {
    image: iconJiliSuperAceDeluxeImg,
    ribbon: 'DELUXE',
    objectPos: 'object-center',
  },
  'jili-crazy-777': {
    image: iconCrazy777Img,
    zoom: true,
  },
  'jili-crazy-777-2': {
    image: iconJiliCrazy7772Img,
    ribbon: 'PART 2',
    zoom: true,
  },
  'jili-crystal-777': {
    image: crystal777HeroImg,
  },
  'jili-color-game': {
    image: iconColorGameImg,
    ribbon: 'NEW',
    zoom: true,
  },
  'jili-coin-flip': {
    image: iconJiliCoinFlipImg,
    ribbon: '1.96×',
    objectPos: 'object-center',
  },
};
