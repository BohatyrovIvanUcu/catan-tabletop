import {
  BANK_INITIAL_COUNT,
  BUILDING_COSTS,
  PIECE_LIMITS,
  SEAFARERS_PIECE_LIMITS,
  VP_TO_WIN,
  WONDER_STAGE_COSTS,
  type DevCardType,
  type ResourceBundle,
  type SeafarersScenarioId,
  type TerrainType,
  type WonderId,
} from '../../engine/types.ts';
import type { Locale } from '../../i18n/index.ts';

export const RULES_CHAPTER_IDS = [
  'overview',
  'resources',
  'turn',
  'trade',
  'building',
  'devCards',
  'victory',
  'expansion56',
  'seafarers',
] as const;

export type RulesChapterId = (typeof RULES_CHAPTER_IDS)[number];

export type RulesModelId =
  | 'settlement'
  | 'city'
  | 'road'
  | 'ship'
  | 'robber'
  | 'pirate'
  | 'hex_forest'
  | 'hex_hills'
  | 'hex_pasture'
  | 'hex_fields'
  | 'hex_mountains'
  | 'hex_desert'
  | 'hex_gold'
  | 'hex_fog'
  | 'harbor_pier';

export interface DiceProbabilityInfo {
  sum: number;
  ways: number;
  percent: number;
  pips: number;
  pairs: readonly (readonly [number, number])[];
}

export function getDiceProbability(sum: number): DiceProbabilityInfo {
  const rounded = Math.round(sum);
  if (rounded < 2 || rounded > 12) {
    return { sum: rounded, ways: 0, percent: 0, pips: 0, pairs: [] };
  }
  const pairs: (readonly [number, number])[] = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    const d2 = rounded - d1;
    if (d2 >= 1 && d2 <= 6) {
      pairs.push([d1, d2]);
    }
  }
  const ways = pairs.length;
  const percent = Math.round((ways / 36) * 1000) / 10;
  return { sum: rounded, ways, percent, pips: ways, pairs };
}

export function getDiscardAmount(cardCount: number): number {
  const n = Math.floor(cardCount);
  return n > 7 ? Math.floor(n / 2) : 0;
}

export interface RulesChapterNavItem {
  id: RulesChapterId;
  shortTitle: string;
  title: string;
  subtitle: string;
}

export interface RulesTerrainEntry {
  terrain: TerrainType;
  modelId: RulesModelId;
  name: string;
  resourceName: string | null;
  tileCount: number;
  bankCount: number;
  description: string;
}

export interface RulesBuildEntry {
  id: 'road' | 'ship' | 'settlement' | 'city' | 'dev_card';
  title: string;
  cost: ResourceBundle;
  vpLabel: string;
  stockCount: number | null;
  summary: string;
  rules: readonly string[];
}

export interface RulesDevCardEntry {
  type: DevCardType;
  name: string;
  count: number;
  timingBadge: string;
  timingTone: 'anyTime' | 'main' | 'passive';
  effect: string;
  tip: string;
}

export interface RulesAwardEntry {
  id: 'longest_road' | 'largest_army';
  title: string;
  requirement: string;
  vpBadge: string;
  description: string;
}

export interface RulesBookContent {
  title: string;
  prevChapter: string;
  nextChapter: string;
  noteLabel: string;
  chapters: readonly RulesChapterNavItem[];
  overview: {
    welcomeTitle: string;
    welcomeBody: string;
    goalTitle: string;
    goalBody: string;
    stats: readonly { value: string; label: string }[];
    setupTitle: string;
    setupSteps: readonly {
      step: string;
      title: string;
      body: string;
    }[];
    setupHintCards: string;
    setupOrderTitle: string;
    setupOrderBody: string;
    setupRound1Title: string;
    setupRound1Body: string;
    setupRound2Title: string;
    setupRound2Body: string;
    mapsTitle: string;
    classicTitle: string;
    classicBody: string;
    randomTitle: string;
    randomBody: string;
  };
  resources: {
    intro: string;
    tileLabel: string;
    bankLabel: string;
    noResourceBadge: string;
    diceTitle: string;
    diceIntro: string;
    diceWaysLabel: string;
    dicePairsLabel: string;
    terrains: readonly RulesTerrainEntry[];
  };
  turn: {
    intro: string;
    overviewTitle: string;
    phase1Title: string;
    phase1Body: string;
    phase2Title: string;
    phase2Body: string;
    knightNote: string;
    simTitle: string;
    simIntro: string;
    simMoveRobberHint: string;
    simRollRandom: string;
    simLastRoll: string;
    simBlocked: string;
    simNoPayout: string;
    simSettlementLabel: string;
    simCityLabel: string;
    simSevenTriggered: string;
    discardTitle: string;
    discardBadge: string;
    discardBody: string;
    discardKeptLabel: string;
    discardDroppedLabel: string;
    robberTitle: string;
    robberPoints: readonly string[];
    shortageTitle: string;
    shortageBody: string;
  };
  trade: {
    intro: string;
    domesticTitle: string;
    domesticBody: string;
    bankTitle: string;
    bankRatio: string;
    bankBody: string;
    harborTitle: string;
    harborRatios: string;
    harborBody: string;
    calcTitle: string;
    calcGiveLabel: string;
    calcGetLabel: string;
    calcBankLabel: string;
    calcGenericLabel: string;
    calcPort2Label: string;
    harborNote: string;
  };
  building: {
    intro: string;
    stockUnit: string;
    stockLabel: string;
    costsTitle: string;
    items: readonly RulesBuildEntry[];
    distanceTitle: string;
    distanceBody: string;
    distanceLegendFree: string;
    distanceLegendBlocked: string;
    roadConnectNote: string;
  };
  devCards: {
    intro: string;
    deckCountLabel: string;
    costTitle: string;
    timingTitle: string;
    timingNote: string;
    onePerTurnNote: string;
    cards: readonly RulesDevCardEntry[];
  };
  victory: {
    intro: string;
    awardsTitle: string;
    awards: readonly RulesAwardEntry[];
    longestRoadDiagramTitle: string;
    longestRoadDiagramCaption: string;
    longestRoadWinnerBadge: string;
    longestRoadBrokenBadge: string;
    scoringTitle: string;
    scoringItems: readonly { value: string; label: string }[];
    endGameNote: string;
  };
  expansion56: {
    intro: string;
    stats: readonly { value: string; label: string }[];
    componentsTitle: string;
    componentsNote: string;
    robberNote: string;
    seatingTitle: string;
    seatingBody: string;
    actionsTitle: string;
    firstPlayerTitle: string;
    firstPlayerActions: readonly string[];
    secondPlayerTitle: string;
    secondPlayerActions: readonly string[];
    victoryTitle: string;
    victoryBody: string;
    devDeckTitle: string;
    devDeckItems: readonly { type: DevCardType; label: string; count: number }[];
  };
  seafarers: RulesSeafarersContent;
}

export interface SeafarersScenarioRuleEntry {
  id: SeafarersScenarioId;
  shortName: string;
  name: string;
  name56?: string;
  vp: string;
  playersNote: string;
  playersNote56?: string;
  has3p4pVariant: boolean;
  note: string;
  paragraphs: readonly string[];
  highlights: readonly string[];
}

export interface RulesSeafarersFeatureEntry {
  modelId: 'pirate' | 'hex_gold' | 'hex_fog';
  title: string;
  badge: string;
  summary: string;
  rules: readonly string[];
}

export interface RulesWonderEntry {
  id: WonderId;
  name: string;
  prerequisite: string;
  cost: ResourceBundle;
  description: string;
  extension56Only?: boolean;
}

export interface RulesSeafarersContent {
  intro: string;
  overviewSubLabel: string;
  mapPreviewLabel: string;
  keyRulesLabel: string;
  players3Label: string;
  players4Label: string;
  players34Label: string;
  players56Label: string;
  extension56Badge: string;
  extension56Overview: {
    title: string;
    body: string;
    bullets: readonly string[];
  };
  openScenarioHint: string;
  stats: readonly { value: string; label: string }[];
  piecesSectionTitle: string;
  modelLabels: Record<'ship' | 'pirate' | 'hex_gold' | 'hex_fog', string>;
  shipBuildTitle: string;
  shipBuild: RulesBuildEntry;
  featureCards: readonly RulesSeafarersFeatureEntry[];
  wondersSection: {
    title: string;
    subtitle: string;
    prerequisiteLabel: string;
    stageCostLabel: string;
    stagesBadge: string;
    items: readonly RulesWonderEntry[];
  };
  scenariosTitle: string;
  scenarios: readonly SeafarersScenarioRuleEntry[];
}

export const RULES_CONTENT: Record<Locale, RulesBookContent> = {
  ua: {
    title: 'Правила гри',
    prevChapter: 'Назад',
    nextChapter: 'Далі',
    noteLabel: 'Зауважте!',
    chapters: [
      {
        id: 'overview',
        shortTitle: 'Огляд і старт',
        title: 'Ласкаво просимо на Катан',
        subtitle: 'Мета гри, підготовка острова та порядок ходів',
      },
      {
        id: 'resources',
        shortTitle: 'Ресурси й кубики',
        title: 'Місцевість, ресурси та ймовірності',
        subtitle: 'Які гекси дають сировину і як працюють номерні жетони',
      },
      {
        id: 'turn',
        shortTitle: 'Хід і Розбійник',
        title: 'Перебіг ходу та число 7',
        subtitle: 'Фази збору сировини, скидання карт і блокування гексів',
      },
      {
        id: 'trade',
        shortTitle: 'Торгівля й порти',
        title: 'Обмін сировиною',
        subtitle: 'Торгівля за столом, із банком та через порти',
      },
      {
        id: 'building',
        shortTitle: 'Будівництво',
        title: 'Будівлі, вартість і правила розміщення',
        subtitle: 'Фішки будівель, ціна будівництва та правило відстані',
      },
      {
        id: 'devCards',
        shortTitle: 'Карти розвитку',
        title: 'Колода розвитку (25 карт)',
        subtitle: 'Лицарі, Прогрес і таємні переможні бали',
      },
      {
        id: 'victory',
        shortTitle: 'Перемога',
        title: 'Особливі нагороди й підрахунок очок',
        subtitle: 'Як набрати 10 ПО та перемогти у партії',
      },
      {
        id: 'expansion56',
        shortTitle: '5–6 гравців',
        title: 'Доповнення для 5–6 гравців',
        subtitle: 'Великий острів, нові кольори та парні ходи',
      },
      {
        id: 'seafarers',
        shortTitle: 'Мореплавці',
        title: 'CATAN: Мореплавці',
        subtitle: 'Кораблі, пірат, золотоносні річки та 9 сценаріїв',
      },
    ],
    overview: {
      welcomeTitle: 'Хвилі принесли вас на безлюдний острів Катан',
      welcomeBody:
        'Збирайте деревину, глину, вівець, пшеницю та руду, обмінюйтесь із суперниками чи через порти, прокладайте дороги та зводьте міста. Кожна партія поєднує вдалий розрахунок, дипломатію та трішки удачі на кубиках.',
      goalTitle: 'Мета гри',
      goalBody: `Першим набрати ${VP_TO_WIN} переможних очок (ПО) у свій хід. Очки дають поселення (1 ПО), міста (2 ПО), «Найдовший шлях» (+2 ПО), «Найбільша армія» (+2 ПО) та приховані карти «Переможний бал» (+1 ПО).`,
      stats: [
        { value: '3–4', label: 'гравці' },
        { value: `${VP_TO_WIN} ПО`, label: 'для перемоги' },
        { value: '19', label: 'гексів острова' },
        { value: '95', label: 'карт ресурсів' },
        { value: '25', label: 'карт розвитку' },
      ],
      setupTitle: 'Початкова розстановка',
      setupSteps: [
        {
          step: '1',
          title: 'Кидок за черговість',
          body: 'Усі гравці кидають два кубики — найбільша сума ходить першою (при нічиїй учасники перекидають між собою).',
        },
        {
          step: '2',
          title: 'Раунд 1 (1 → N)',
          body: 'По черзі поставте 1-ше поселення та прилеглу дорогу, дотримуючись правила відстані.',
        },
        {
          step: '3',
          title: 'Раунд 2 (N → 1)',
          body: 'Зворотний порядок («змійка»): поставте 2-ге поселення й одразу отримайте по 1 карті ресурсу з кожного сусіднього продуктивного гекса.',
        },
      ],
      setupHintCards: 'Стартовий дохід за це поселення:',
      setupOrderTitle: 'Жеребкування першого ходу',
      setupOrderBody:
        'Гравці по черзі кидають два кубики. Наприклад, Червоний викидає 9, Синій — 6, Помаранчевий — 9 (нічия з Червоним, тож вони перекидають).',
      setupRound1Title: 'Перше поселення та дорога',
      setupRound1Body:
        'Перше поселення можна ставити на будь-якому вільному перехресті — сусідні перехрестя не можуть мати чужих чи ваших будівель.',
      setupRound2Title: 'Друге поселення дає стартовий капітал',
      setupRound2Body:
        'Той, хто ставив останнім у 1-му раунді, починає 2-й раунд першим. За кожен сусідній продуктивний гекс навколо 2-го поселення гравець одразу бере по 1 карті сировини.',
      mapsTitle: 'Два режими карти',
      classicTitle: 'Класична карта',
      classicBody:
        'Канонічне збалансоване розташування плиток і номерів для комфортного знайомства з грою. Ідеально для перших партій.',
      randomTitle: 'Збалансована випадкова',
      randomBody:
        '19 плиток місцевості та 9 портів перемішуються, але червоні жетони (6 та 8) гарантовано ніколи не межують один з одним.',
    },
    resources: {
      intro:
        'Острів складається з 19 гексів: 5 типів продуктивної місцевості та 1 пустелі. У банку зберігається по 19 карт кожного ресурсу (разом 95 карт). Натисніть на картку, щоб оглянути відповідну 3D-плитку.',
      tileLabel: 'Плиток',
      bankLabel: 'У банку',
      noResourceBadge: 'Не дає ресурсів',
      diceTitle: 'Шанси номерних жетонів',
      diceIntro:
        'У грі 18 номерних жетонів (на пустелі жетона немає). Крапки під числом показують імовірність випадіння — червоні 6 та 8 випадають найчастіше!',
      diceWaysLabel: 'комбінацій із 36',
      dicePairsLabel: 'Усі комбінації кубиків:',
      terrains: [
        {
          terrain: 'lumber',
          modelId: 'hex_forest',
          name: 'Ліс',
          resourceName: 'Дерево',
          tileCount: 4,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Основа для будівництва доріг та нових поселень.',
        },
        {
          terrain: 'brick',
          modelId: 'hex_hills',
          name: 'Пагорби',
          resourceName: 'Глина',
          tileCount: 3,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Потрібна разом із деревом для кожної дороги та поселення.',
        },
        {
          terrain: 'wool',
          modelId: 'hex_pasture',
          name: 'Пасовище',
          resourceName: 'Вівця',
          tileCount: 4,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Необхідна для поселень і придбання карт розвитку.',
        },
        {
          terrain: 'grain',
          modelId: 'hex_fields',
          name: 'Поля',
          resourceName: 'Пшениця',
          tileCount: 4,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Універсальний ресурс: потрібен для поселень, міст і карт розвитку.',
        },
        {
          terrain: 'ore',
          modelId: 'hex_mountains',
          name: 'Гори',
          resourceName: 'Руда',
          tileCount: 3,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Ключ до пізньої гри: 3 руди для міста та 1 для карти розвитку.',
        },
        {
          terrain: 'desert',
          modelId: 'hex_desert',
          name: 'Пустеля',
          resourceName: null,
          tileCount: 1,
          bankCount: 0,
          description: 'Не має номерного жетона та не приносить ресурсів. Тут стартує Розбійник.',
        },
      ],
    },
    turn: {
      intro: 'Гравці ходять по черзі за годинниковою стрілкою. Кожен хід складається з двох основних фаз:',
      overviewTitle: 'Структура вашого ходу',
      phase1Title: '1. Фаза збирання сировини',
      phase1Body:
        'Киньте два кубики. Кожна плитка з числом суми приносить +1 карту за сусіднє поселення і +2 карти за місто (якщо на ній не стоїть Розбійник). Якщо випала 7 — активується Розбійник!',
      phase2Title: '2. Фаза торгівлі й будівництва',
      phase2Body:
        'Обмінюйтесь сировиною з іншими гравцями, банком або портами, будуйте дороги, поселення й міста та купуйте карти розвитку — у будь-якому порядку і скільки завгодно разів.',
      knightNote:
        'За свій хід ви можете розіграти 1 карту розвитку — зокрема «Лицаря» як до, так і після кидка кубиків (окрім карти, купленої в цей самий хід).',
      simTitle: 'Приклад виплат і Розбійник',
      simIntro:
        'Натисніть на число, щоб побачити виплати для Червоного поселення й Синього міста. Натисніть на будь-який гекс, щоб переставити туди Розбійника.',
      simMoveRobberHint: 'Натисніть на гекс, щоб перемістити Розбійника',
      simRollRandom: 'Кинути кубики',
      simLastRoll: 'Випало',
      simBlocked: 'Заблоковано Розбійником!',
      simNoPayout: 'Жоден із цих чотирьох гексів не спрацював.',
      simSettlementLabel: 'Поселення (+1)',
      simCityLabel: 'Місто (+2)',
      simSevenTriggered: 'Випала 7! Скиньте зайві карти (>7) і переставте Розбійника.',
      discardTitle: 'Скидання карт при «7»',
      discardBadge: '9 карт → −4',
      discardBody:
        'Кожен гравець, який має понад 7 карт ресурсів на руці, скидає до банку половину своїх карт. Непарна кількість округлюється вниз — наприклад, із 9 карт скидаються 4, а 5 лишаються в руці.',
      discardKeptLabel: 'Лишається: 5',
      discardDroppedLabel: 'Скидається: 4',
      robberTitle: 'Переміщення Розбійника та крадіжка',
      robberPoints: [
        'Розбійник обов’язково переміщується на інший гекс (не можна залишити його там само).',
        'Поки Розбійник стоїть на гексі, ця плитка не приносить сировини при випадінні свого номера.',
        'Після переміщення ви тягнете 1 випадкову карту (якщо вони в нього є) в одного з суперників, який має поселення або місто поруч із новим гексом.',
      ],
      shortageTitle: 'Що робити, коли в банку закінчився ресурс?',
      shortageBody:
        'Якщо ресурс потрібен лише одному гравцю — він забирає все, що залишилося в банку. Якщо на дефіцитний ресурс претендують двоє або більше гравців одночасно — цього разу ніхто не отримує цей ресурс.',
    },
    trade: {
      intro:
        'Під час основної фази ви можете обмінювати сировину скільки завгодно разів, комбінуючи три способи торгівлі:',
      domesticTitle: 'Торгівля з іншими гравцями / ботами',
      domesticBody:
        'Оголосіть, що віддаєте й що хочете отримати. Боти відповідають згодою, відмовою або зустрічною пропозицією. Під час вашого ходу інші гравці торгують лише з вами.',
      bankTitle: 'Торгівля з банком',
      bankRatio: '4:1',
      bankBody:
        'Завжди доступна без портів: віддайте 4 однакові карти ресурсу в банк, щоб взяти 1 будь-яку потрібну карту (якщо вона є в резерві).',
      harborTitle: 'Торгівля через порти',
      harborRatios: '3:1 · 2:1',
      harborBody:
        'Побудувавши поселення чи місто на береговому перехресті з пірсом, ви назавжди отримуєте вигідніший курс обміну. На карті є 9 портів: чотири 3:1 і п’ять 2:1 (по одному на кожен ресурс).',
      calcTitle: 'Калькулятор курсу обміну',
      calcGiveLabel: 'Віддаєте',
      calcGetLabel: 'Отримуєте',
      calcBankLabel: 'Банк',
      calcGenericLabel: 'Порт',
      calcPort2Label: 'Порт',
      harborNote:
        'Новий порт починає діяти одразу в той самий хід, коли ви поставили біля нього поселення!',
    },
    building: {
      intro:
        'Витрачайте ресурси на дороги, поселення, міста та карти розвитку.',
      stockUnit: 'шт.',
      stockLabel: 'Запас на гравця',
      costsTitle: 'Вартість будівництва й карт розвитку',
      items: [
        {
          id: 'road',
          title: 'Дорога',
          cost: BUILDING_COSTS.road,
          vpLabel: '0 ПО',
          stockCount: PIECE_LIMITS.road,
          summary: 'З’єднує ваші володіння та відкриває шлях до нових перехресть і портів.',
          rules: [
            'Ставиться на вільне ребро поруч із вашою дорогою, поселенням або містом.',
            'Не можна продовжувати дорогу крізь перехрестя, зайняте будівлею суперника.',
          ],
        },
        {
          id: 'settlement',
          title: 'Поселення',
          cost: BUILDING_COSTS.settlement,
          vpLabel: '+1 ПО',
          stockCount: PIECE_LIMITS.settlement,
          summary: 'Приносить по 1 карті ресурсу з кожного сусіднього гекса та 1 переможне очко.',
          rules: [
            'У основній фазі має прилягати хоча б до однієї вашої дороги.',
            'Підпорядковується правилу відстані (усі сусідні перехрестя мають бути вільні).',
          ],
        },
        {
          id: 'city',
          title: 'Місто',
          cost: BUILDING_COSTS.city,
          vpLabel: '+2 ПО',
          stockCount: PIECE_LIMITS.city,
          summary: 'Покращує наявне поселення: подвоює видобуток (+2 карти) і дає 2 ПО замість 1.',
          rules: [
            'Замінює ваше поселення — фішка поселення повертається у ваш запас і її можна побудувати знову.',
            'Поставити місто одразу на порожнє перехрестя неможливо.',
          ],
        },
        {
          id: 'dev_card',
          title: 'Карта розвитку',
          cost: BUILDING_COSTS.dev_card,
          vpLabel: '0–1 ПО',
          stockCount: null,
          summary: 'Тягнеться всліпу з колоди (25 карт): Лицарі, карти Прогресу або таємні Переможні бали.',
          rules: [
            'Не можна розіграти в той самий хід, коли карту щойно придбано (виняток: Переможний бал зараховується одразу).',
          ],
        },
      ],
      distanceTitle: 'Де можна поставити нове поселення?',
      distanceBody:
        'Між будь-якими двома поселеннями або містами (вашими чи чужими) має бути щонайменше два ребра дороги. Сусідні перехрестя біля поселення завжди заблоковані.',
      distanceLegendFree: 'Вільне місце',
      distanceLegendBlocked: 'Заблоковано',
      roadConnectNote:
        'Нові поселення в основній фазі також обов’язково мають з’єднуватися з вашою дорогою!',
    },
    devCards: {
      intro:
        'У колоді рівно 25 карт розвитку. Після купівлі карта лежить закритою від суперників і може бути зіграна лише починаючи з наступного ходу.',
      deckCountLabel: 'У колоді',
      costTitle: 'Ціна карти розвитку:',
      timingTitle: 'Коли граються карти розвитку?',
      timingNote:
        'Карту «Лицар» можна зіграти у будь-який момент свого ходу (до або після кидка кубиків). Карти Прогресу («Будівництво доріг», «Рік достатку», «Монополія») граються після кидка — в основній фазі.',
      onePerTurnNote: 'За один хід можна розіграти максимум 1 карту розвитку (окрім Переможних балів).',
      cards: [
        {
          type: 'knight',
          name: 'Лицар',
          count: 14,
          timingBadge: 'У будь-який момент ходу',
          timingTone: 'anyTime',
          effect:
            'Перемістіть Розбійника на інший гекс і витягніть 1 випадкову карту (якщо вона є) в сусіднього суперника. Розіграні Лицарі зараховуються до «Найбільшої армії».',
          tip: 'Зручно, щоб зняти Розбійника зі свого гекса до кидка або заблокувати лідера після кидка.',
        },
        {
          type: 'victory_point',
          name: 'Переможний бал',
          count: 5,
          timingBadge: 'Пасивна (+1 ПО автоматично)',
          timingTone: 'passive',
          effect:
            'Дає +1 приховане переможне очко. Карта тримається в таємниці й автоматично зараховується при досягненні 10 ПО.',
          tip: 'Може принести миттєву перемогу в той самий хід, коли ви її купили!',
        },
        {
          type: 'road_building',
          name: 'Будівництво доріг',
          count: 2,
          timingBadge: 'Після кидка (основна фаза)',
          timingTone: 'main',
          effect:
            'Безкоштовно прокладіть до 2 доріг на дошці (дотримуючись правил з’єднання та наявності фішок у запасі).',
          tip: 'Чудовий спосіб раптово перехопити «Найдовший шлях» або першим дістатися цінного порту.',
        },
        {
          type: 'year_of_plenty',
          name: 'Рік достатку',
          count: 2,
          timingBadge: 'Після кидка (основна фаза)',
          timingTone: 'main',
          effect:
            'Візьміть будь-які 2 карти ресурсів із банку (однакові або різні), якщо вони є в наявності.',
          tip: 'Допомагає добрати рівно ті ресурси, яких не вистачає для міста або поселення.',
        },
        {
          type: 'monopoly',
          name: 'Монополія',
          count: 2,
          timingBadge: 'Після кидка (основна фаза)',
          timingTone: 'main',
          effect:
            'Назвіть 1 тип ресурсу — усі суперники зобов’язані віддати вам усі свої карти цього ресурсу.',
          tip: 'Найефективніше після кількох щедрих кидків, коли в усіх накопичилась пшениця або руда.',
        },
      ],
    },
    victory: {
      intro:
        'Партія миттєво завершується перемогою гравця, який у свій хід набирає щонайменше 10 переможних очок (враховуючи таємні карти «Переможний бал»).',
      awardsTitle: 'Дві особливі нагороди',
      awards: [
        {
          id: 'longest_road',
          title: 'Найдовший шлях',
          requirement: 'Від 5 безперервних доріг',
          vpBadge: '+2 ПО',
          description:
            'Отримує гравець, який першим побудує безперервний ланцюг із 5 або більше доріг (відгалуження не додаються). Карта переходить до суперника лише за строго довшого шляху.',
        },
        {
          id: 'largest_army',
          title: 'Найбільша армія',
          requirement: 'Від 3 зіграних Лицарів',
          vpBadge: '+2 ПО',
          description:
            'Отримує гравець, який першим розіграє 3 карти «Лицар». Якщо хтось інший зіграє більше Лицарів — нагорода разом із +2 ПО переходить до нього.',
        },
      ],
      longestRoadDiagramTitle: 'Як рахується «Найдовший шлях»?',
      longestRoadDiagramCaption:
        'Червоний гравець має безперервний ланцюг із 6 доріг і забирає нагороду. 7 доріг Помаранчевого розбиті червоним поселенням на відрізки 4 і 3 — тож вони не рахуються разом!',
      longestRoadWinnerBadge: '6 доріг — Найдовший!',
      longestRoadBrokenBadge: '4 + 3 (розбито поселенням)',
      scoringTitle: 'Звідки беруться переможні очки',
      scoringItems: [
        { value: '1 ПО', label: 'Поселення' },
        { value: '2 ПО', label: 'Місто' },
        { value: '+2 ПО', label: 'Найдовший шлях' },
        { value: '+2 ПО', label: 'Найбільша армія' },
        { value: '+1 ПО', label: 'Карта «Переможний бал»' },
      ],
      endGameNote:
        'Якщо через переривання шляху суперником «Найдовший шлях» переходить до гравця, у якого вже стає 10 ПО, він переможе автоматично на початку свого наступного ходу.',
    },
    expansion56: {
      intro:
        'Режим для компанії з п’яти або шести гравців використовує розширене узбережжя на 30 тайлів, два нові кольори (зелений і фіолетовий), збільшений банк і сучасну механіку парних гравців замість старої фази спецбудівництва.',
      stats: [
        { value: '5–6', label: 'гравців' },
        { value: '30', label: 'тайлів поля' },
        { value: '11', label: 'портів' },
        { value: '120', label: 'карт ресурсів' },
        { value: '34', label: 'карти розвитку' },
      ],
      componentsTitle: 'Що додається на великому острові',
      componentsNote:
        'Усі 30 гексів формують 7 рядів (3–4–5–6–5–4–3): 6 лісів, 6 пасовищ, 6 полів, 5 пагорбів, 5 гір і 2 пустелі. Використовується набір із 28 номерних жетонів (по 2 шт. «2» і «12», по 3 шт. усіх інших). Порти: 11 шт. — додано по одному порту 3:1 та 2:1 (вівця). У банку по 24 карти кожного ресурсу.',
      robberNote:
        'На полі з двома пустелями залишається лише один Розбійник — на старті він стоїть на першій пустелі й може переміщатися на будь-який інший гекс, включно з другою пустелею.',
      seatingTitle: 'Маркери Першого (1) та Другого (2) гравців',
      seatingBody:
        'Після кидка кубиків на черговість перший гравець бере золотий Маркер 1, а третій гравець ліворуч від нього — срібний Маркер 2 (однаково для 5 і 6 гравців). Після завершення пари обидва маркери зсуваються на одне місце ліворуч.',
      actionsTitle: 'Хто і що може робити протягом ходу',
      firstPlayerTitle: 'Перший гравець (Маркер 1)',
      firstPlayerActions: [
        'Обов’язково кидає два кубики для збору сировини (або грає Лицаря до кидка)',
        'Торгує з іншими гравцями, банком та через порти',
        'Будує дороги, поселення, міста та купує карти розвитку',
        'Може розіграти 1 карту розвитку за хід',
      ],
      secondPlayerTitle: 'Другий гравець (Маркер 2 — адаптований хід)',
      secondPlayerActions: [
        'Не кидає кубики — розпочинає одразу у фазі дій після ходу Першого гравця',
        'Торгує лише з банком та через порти (обмін з іншими гравцями заборонено)',
        'Будує дороги, поселення, міста та купує карти розвитку',
        'Може розіграти 1 раніше куплену карту розвитку (включно з Лицарем)',
      ],
      victoryTitle: 'Перемога в парному раунді',
      victoryBody:
        'Правило «у свій хід» діє для обох гравців із маркерами. Якщо Перший гравець набирає 10 ПО, він миттєво перемагає — навіть якщо Другий гравець теж має 10 ПО, Другий гравець ходу вже не отримує.',
      devDeckTitle: 'Склад розширеної колоди розвитку (34 карти)',
      devDeckItems: [
        { type: 'knight', label: 'Лицар', count: 20 },
        { type: 'victory_point', label: 'Переможний бал', count: 5 },
        { type: 'road_building', label: 'Будівництво доріг', count: 3 },
        { type: 'year_of_plenty', label: 'Наукове відкриття', count: 3 },
        { type: 'monopoly', label: 'Монополія', count: 3 },
      ],
    },
    seafarers: {
      intro:
        'Доповнення «Мореплавці» відкриває безкраї океанські простори навколо Катану: будуйте флотилії кораблів, оминайте підступного пірата, відкривайте туманні острови й здобувайте золото на нових землях.',
      overviewSubLabel: 'Огляд і базові правила',
      mapPreviewLabel: 'Схема поля сценарію',
      keyRulesLabel: 'Ключові правила сценарію',
      players3Label: '3 гравці',
      players4Label: '4 гравці',
      players34Label: '3–4 гравці',
      players56Label: '5–6 гравців',
      extension56Badge: '5–6',
      extension56Overview: {
        title: 'Доповнення «Мореплавці» для 5–6 гравців',
        body: 'Оберіть 5 або 6 гравців у меню чи онлайн-лобі для режиму «Мореплавці» — розширення активується автоматично з морськими рамками на 56 або 63 тайли, банком по 24 карти ресурсів і колодою розвитку на 34 карти.',
        bullets: [
          'Парні ходи з морськими маркерами 1 та 2: Другий гравець торгує лише з банком і через порти, будує (зокрема чудеса в сценарії 8), розігрує 1 карту розвитку, переставляє 1 корабель, відкриває туман, забирає дари племені та штурмує власну піратську фортецю в сценарії 7.',
          'У сценарії 2 розкладка для 5–6 гравців перетворюється на «Шість островів» (56 тайлів, 11 портів).',
          'У сценарії 7 («Піратські острови») з’являється безпечна морська зона «!», де піратський флот не грабує, а в сценарії 8 («Чудеса Катану») додаються 2 нові чуда: Велика бібліотека та Маяк.',
        ],
      },
      openScenarioHint: 'Детальніше →',
      stats: [
        { value: '3–6', label: 'гравців' },
        { value: '15', label: 'кораблів на гравця' },
        { value: '35–63', label: 'тайлів поля' },
        { value: '9', label: 'сценаріїв' },
        { value: '10–14 ПО', label: 'ціль сценарію' },
      ],
      piecesSectionTitle: 'Основні елементи та правила',
      modelLabels: {
        ship: 'Корабель',
        pirate: 'Пірат',
        hex_gold: 'Золотоносна річка',
        hex_fog: 'Туман',
      },
      shipBuildTitle: 'Будівництво корабля',
      shipBuild: {
        id: 'ship',
        title: 'Корабель',
        cost: BUILDING_COSTS.ship,
        vpLabel: '0 ПО',
        stockCount: SEAFARERS_PIECE_LIMITS.ship,
        summary: 'Прокладає морські маршрути між островами, відкриває нові узбережжя та подовжує торговий шлях.',
        rules: [
          'Ставиться на вільне морське або берегове ребро, з’єднане з вашим кораблем чи прибережним поселенням/містом.',
          'Раз за хід можна переставити 1 крайній вільний корабель (не збудований цього ходу й не біля Пірата).',
          'Дороги та кораблі поєднуються в «Найдовший шлях» лише через власне поселення чи місто.',
        ],
      },
      featureCards: [
        {
          modelId: 'pirate',
          title: 'Пірат',
          badge: 'Море',
          summary: 'Морський відповідник Розбійника, який блокує морські шляхи навколо свого тайла.',
          rules: [
            'Коли на двох кубиках випадає 7 або розігрується Лицар, пересуньте Розбійника на сушу АБО Пірата на морський тайл (чи за межі узбережжя).',
            'Навколо тайла з Піратом заборонено будувати нові кораблі й переміщувати наявні.',
            'Після переміщення можна забрати 1 випадкову карту ресурсу в суперника, чий корабель прилягає до цього тайла.',
          ],
        },
        {
          modelId: 'hex_gold',
          title: 'Золотоносна річка',
          badge: 'Вибір ресурсу',
          summary: 'Найбагатший тайл моря: дає не фіксовану сировину, а будь-який ресурс на ваш вибір.',
          rules: [
            'Коли на кубиках випадає номер цього тайла, кожне прилегле поселення приносить 1 будь-який ресурс із банку, а місто — 2.',
            'Якщо золото отримують кілька гравців одночасно, усі роблять вибір паралельно.',
            'Золотоносні річки відкривають шлях до рідкісних ресурсів для міст, карт розвитку й чудес.',
          ],
        },
        {
          modelId: 'hex_fog',
          title: 'Незвіданий туман',
          badge: 'Відкриття',
          summary: 'Приховані тайли у сценарії «Туманні острови», які перетворюються на море або нові багаті землі.',
          rules: [
            'Щойно ваш корабель або дорога торкається кута тайла туману, хмари розсіюються.',
            'Під туманом може ховатися відкрите море або новий острів із номерним жетоном.',
            'Першовідкривач одразу отримує 1 ресурс відкритої землі (або обирає будь-який ресурс, якщо це золотоносна річка).',
          ],
        },
      ],
      wondersSection: {
        title: 'Чудеса Катану (5 / 7)',
        subtitle: 'Кожен гравець може забронювати одне чудо після виконання його умови й збудувати 4 етапи. Велика бібліотека та Маяк доступні в режимі для 5–6 гравців.',
        prerequisiteLabel: 'Умова',
        stageCostLabel: 'Вартість етапу',
        stagesBadge: '4 етапи',
        items: [
          {
            id: 'castle',
            name: 'Замок',
            prerequisite: '1 місто та щонайменше 6 ПО',
            cost: WONDER_STAGE_COSTS.castle,
            description: 'Неприступна цитадель із трьох веж і воріт з решіткою. Потребує багато руди для мурів.',
          },
          {
            id: 'great_theater',
            name: 'Великий театр',
            prerequisite: '2 збудовані міста',
            cost: WONDER_STAGE_COSTS.great_theater,
            description: 'Мармуровий амфітеатр із колонадою й червоними кулісами. Головний ресурс — вівця.',
          },
          {
            id: 'monument',
            name: 'Монумент',
            prerequisite: 'Місто біля порту й торговий шлях 5+',
            cost: WONDER_STAGE_COSTS.monument,
            description: 'Високий обеліск із позолоченим навершям на береговій площі, що сяє над бухтою.',
          },
          {
            id: 'great_wall',
            name: 'Великий мур',
            prerequisite: 'Поселення на майданчику муру',
            cost: WONDER_STAGE_COSTS.great_wall,
            description: 'Звивиста кам’яна фортифікація вздовж східного кордону пустелі з сигнальними вежами.',
          },
          {
            id: 'great_bridge',
            name: 'Великий міст',
            prerequisite: 'Поселення на майданчику мосту',
            cost: WONDER_STAGE_COSTS.great_bridge,
            description: 'Триарковий віадук через південну протоку, під яким проходять торгові кораблі.',
          },
          {
            id: 'great_library',
            name: 'Велика бібліотека',
            prerequisite: '2 збудовані міста',
            cost: WONDER_STAGE_COSTS.great_library,
            description: 'Скарбниця сувоїв і знань із високими мармуровими колонами (потрібні 3 вівці на етап).',
            extension56Only: true,
          },
          {
            id: 'lighthouse',
            name: 'Маяк',
            prerequisite: 'Поселення на майданчику маяка біля протоки',
            cost: WONDER_STAGE_COSTS.lighthouse,
            description: 'Висока прибережна вежа з золотим ліхтарем, що вказує шлях кораблям крізь протоку.',
            extension56Only: true,
          },
        ],
      },
      scenariosTitle: 'Усі 9 сценаріїв',
      scenarios: [
        {
          id: 'heading_for_new_shores',
          shortName: '1. До нових берегів',
          name: '1. До нових берегів',
          vp: '14 ПО',
          playersNote: '3–4 гравці • 35 / 42 тайли | 5–6 • 56 тайлів',
          playersNote56: '5–6 гравців • 56 тайлів',
          has3p4pVariant: true,
          note: 'Головний острів і 4 малі острови (+2 ПО за колонізацію).',
          paragraphs: [
            'Це класичний перший сценарій «Мореплавців», який знайомить із кораблями, піратом та золотоносною річкою. На старті всі гравці будують обидва початкові поселення виключно на великому головному острові (прибережні поселення одразу можуть випустити корабель у море).',
            'Навколо головного острова розташовані невеликі острови з покладами руди, інших ресурсів та золотоносними річками. Для 3 гравців використовується компактна мапа на 35 тайлів, а для 4 гравців — розширена на 42 тайли.',
            'За перше поселення на кожному окремому чужому острові ви отримуєте два бонусні жетони (+2 ПО) під фігурку поселення. Перемагає гравець, який у свій хід набирає щонайменше 14 ПО.',
          ],
          highlights: [
            'Стартові поселення дозволено лише на головному острові.',
            '+2 ПО за перше поселення на кожному малому острові.',
            'Діють і Розбійник, і Пірат, а також «Найдовший шлях» і «Найбільше військо».',
            'Умова перемоги: 14 ПО у свій хід.',
          ],
        },
        {
          id: 'four_islands',
          shortName: '2. Чотири острови',
          name: '2. Чотири острови',
          name56: '2. Шість островів (5–6 гравців)',
          vp: '13 ПО',
          playersNote: '3–4 гравці • 35 тайлів | 5–6 • 56 тайлів',
          playersNote56: '5–6 гравців • 56 тайлів (6 островів, 11 портів)',
          has3p4pVariant: true,
          note: 'Чотири рівні острови з бонусними очками за перетин моря.',
          paragraphs: [
            'Архіпелаг складається з чотирьох окремих островів, розділених глибокими морськими протоками. Мапа має окремі офіційні розкладки для 3 та 4 гравців на 35 тайлів.',
            'Обидва стартові поселення можна ставити на будь-яких островах, проте кожне прибережне початкове поселення обов’язково розпочинає морський маршрут кораблем замість дороги. Рідними вважаються ті острови, де ви поставили хоча б одне стартове поселення.',
            'Щойно ви прокладаєте флот до чужого острова (на якому не мали стартового поселення) й зводите там своє перше поселення, ви отримуєте +2 ПО. Перемога настає на позначці 13 ПО.',
          ],
          highlights: [
            'Обов’язковий початковий корабель біля прибережних стартових поселень.',
            'Бонус +2 ПО за перше поселення на кожному нерідному острові.',
            'Різні офіційні розкладки для 3 і 4 гравців.',
            'Умова перемоги: 13 ПО у свій хід.',
          ],
        },
        {
          id: 'fog_islands',
          shortName: '3. Туманні острови',
          name: '3. Туманні острови',
          vp: '12 ПО',
          playersNote: '3–4 гравці • 42 тайли | 5–6 • 56 тайлів',
          playersNote56: '5–6 гравців • 56 тайлів (18 тайлів туману)',
          has3p4pVariant: true,
          note: 'Відкривайте незвіданий туман у центрі моря.',
          paragraphs: [
            'Гравці починають на двох відомих материках, між якими розкинувся пояс таємничого туману. Прибережні стартові поселення одразу виходять у плавання з кораблями.',
            'Щойно ваш корабель або дорога досягає кута нерозкритого тайла туману, хмари розсіюються й відкривається справжня місцевість: море або новий острів із випадковим номерним жетоном. Першовідкривач миттєво отримує 1 ресурс цієї землі, а якщо відкрито золотоносну річку — після короткої анімації відкривається вікно вибору будь-якого ресурсу з банку.',
            'У цьому сценарії бонусні очки за чужі острови відсутні, проте багатства незвіданих земель та золота швидко прискорюють розвиток. Партія триває до 12 ПО.',
          ],
          highlights: [
            'Обов’язкові стартові кораблі біля узбережжя.',
            'Дотик до туману відкриває море або суходіл і одразу дає 1 ресурс (або вибір за золото).',
            'У випадковій розкладці червоні номери (6 і 8) можуть опинятися поряд.',
            'Умова перемоги: 12 ПО у свій хід.',
          ],
        },
        {
          id: 'through_the_desert',
          shortName: '4. Крізь пустелю',
          name: '4. Крізь пустелю',
          vp: '14 ПО',
          playersNote: '3–4 гравці • 35 / 42 тайли | 5–6 • 63 тайли',
          playersNote56: '5–6 гравців • 63 тайли',
          has3p4pVariant: true,
          note: 'Пустельний перешийок і багаті зовнішні землі.',
          paragraphs: [
            'Широка смуга з трьох пустель розрізає головний острів на дві частини: більшу південно-східну та меншу північно-західну. Свої стартові поселення можна ставити лише на великій південно-східній частині, причому зовнішні перехрестя вздовж самої пустелі для старту закриті.',
            'Малий північно-західний куточок із золотоносною річкою за пустелею, а також усі східні острівці вважаються чужими землями. До них можна дістатися або дорогою через пустельні бархани, або морем на кораблях.',
            'Перше поселення на кожній чужій ділянці приносить одразу два бонусні жетони (+2 ПО). Перемагає гравець, який першим досягне 14 ПО у свій хід.',
          ],
          highlights: [
            'Старт дозволено лише на більшій частині головного острова (без країв самої пустелі).',
            '3 тайли за пустелею на північному заході та всі острівці дають +2 ПО.',
            'Окремі мапи на 35 тайлів (3 гравці) та 42 тайли (4 гравці).',
            'Умова перемоги: 14 ПО у свій хід.',
          ],
        },
        {
          id: 'forgotten_tribe',
          shortName: '5. Забуте плем’я',
          name: '5. Забуте плем’я',
          vp: '13 ПО',
          playersNote: '3–4 гравці • 49 тайлів | 5–6 • 63 тайли',
          playersNote56: '5–6 гравців • 63 тайли (10 ПО-жетонів, 6 карт розвитку, 8 портів)',
          has3p4pVariant: false,
          note: 'Шукайте дари племені: порти, карти розвитку й ПО.',
          paragraphs: [
            'Усі гравці засновують стартові поселення на великому центральному острові. Довколишні острівці не мають номерних жетонів, не приносять сировини й на них не можна будувати поселення — там живуть нащадки першопрохідців.',
            'Плем’я щедро винагороджує кожного, чий корабель першим торкнеться берега з дарунком: це може бути жетон +1 ПО, таємна карта розвитку (її не можна розіграти в той самий хід) або подарований порт (3:1 чи 2:1).',
            'Отримавши порт, ви обираєте одне зі своїх прибережних поселень без порту (на полі з’являться сині підказки з курсом обміну), а якщо вільного прибережного поселення ще немає — жетон порту зберігається у вашій картці й автоматично з’явиться на першому новому узбережжі. Розбійник рухається лише по головному острову й не може повернутися на стартову пустелю.',
          ],
          highlights: [
            'Зовнішні острівці не дають ресурсів — на них 8 жетонів +1 ПО, 4 карти розвитку й 6 портів.',
            'Подарований порт ставиться на прибережне поселення без порту (або чекає в запасі).',
            'Розбійник обмежений головним островом і не повертається на стартову пустелю.',
            'Умова перемоги: 13 ПО у свій хід.',
          ],
        },
        {
          id: 'cloth_for_catan',
          shortName: '6. Тканини для Катану',
          name: '6. Тканини для Катану',
          vp: '14 ПО (або кінець тканини)',
          playersNote: '3–4 гравці • 42 тайли | 5–6 • 56 тайлів',
          playersNote56: '5–6 гравців • 56 тайлів (12 сіл, 70 жетонів тканини)',
          has3p4pVariant: false,
          note: 'Сполучайте селища племені та збирайте тканину.',
          paragraphs: [
            'На двох головних островах гравці проходять особливу 3-раундову початкову розстановку: спершу два поселення без стартових ресурсів, а ресурси видаються лише за третє. На 4 центральних острівцях будувати поселення заборонено — там розташовані 8 тубільних сіл із номерними жетонами та по 5 жетонів тканини (плюс 10 у загальному резерві).',
            'Як тільки ваша морська лінія торкається села племені, ви налагоджуєте торгівлю та одразу берете 1 жетон тканини. Надалі кожен кидок кубиків із номером цього села приносить по 1 тканині всім підключеним гравцям. Кожні 2 жетони тканини дають +1 ПО. Кораблі, які вже з’єднали вас із селом, не можна переставляти назад, але від самого села можна будувати нові кораблі далі вздовж узбережжя.',
            'У цьому сценарії немає нагороди «Найдовший торговий шлях», а рухати Пірата може лише гравець, який уже підключився хоча б до одного села (і Пірат здатен вкрасти або карту ресурсу, або 1 тканину). Партія завершується при досягненні 14 ПО або коли тканина залишається лише в 3 селах.',
          ],
          highlights: [
            '3 стартові раунди (початкові ресурси тільки за третє поселення).',
            'Кожні 2 жетони тканини приносять +1 ПО; нагороди «Найдовший шлях» немає.',
            'Кінець гри: 14 ПО у свій хід або коли тканина лишилась тільки у 3 селах (перемагає лідер за ПО, при нічиїй — за кількістю тканини).',
            'Пірат доступний після підключення до села й може красти тканину.',
          ],
        },
        {
          id: 'pirate_islands',
          shortName: '7. Піратські острови',
          name: '7. Піратські острови',
          vp: '10 ПО + фортеця',
          playersNote: '3–4 гравці • 49 тайлів | 5–6 • 63 тайли (фіксована мапа)',
          playersNote56: '5–6 гравців • 63 тайли (фіксована мапа, безпечна зона «!»)',
          has3p4pVariant: false,
          note: 'Військові кораблі, піратський флот і штурм фортеці.',
          paragraphs: [
            'Гра ведеться на фіксованій мапі без Розбійника, «Найдовшого шляху» та «Найбільшого війська». Кожен гравець уже має на східному узбережжі стартове поселення з кораблем, а на західних островах — кольорову позначку та власну піратську фортецю міцністю 3. Додатково ви ставите по 2 стартові поселення лише на східному острові.',
            'На початку кожного кидка двох кубиків спершу рухається піратський флот за годинниковою стрілкою на відстань, що дорівнює меншому значенню кубиків. Зупинившись біля ваших поселень, він чинить набіг і порівнює свою силу (кількість кроків) із кількістю ваших військових кораблів: перемога дає будь-який ресурс із банку, поразка забирає 1 ресурс (+1 за кожне ваше місто). Карта Лицаря перетворює один ваш корабель на військовий (а в партії на 4 гравців такий самий ефект мають і карти ПО).',
            'Доведіть лінію кораблів до власної західної фортеці та штурмуйте її раз за хід: сила ваших військових кораблів порівнюється з кидком одного кубика (поразка або нічия знищують крайні кораблі, а перемога знімає 1 рівень фортеці). Після бою хід одразу завершується. Щоб перемогти, потрібно мати щонайменше 10 ПО та захопити власну піратську фортецю.',
          ],
          highlights: [
            'Перетворюйте кораблі на військові картами Лицаря (у 4p — і картами ПО).',
            'Піратський флот ходить першим перед виробництвом ресурсів на менше число кубиків.',
            'Штурм фортеці потребує 3 перемог і одразу завершує хід.',
            'Умова перемоги: 10 ПО та захоплена власна фортеця.',
          ],
        },
        {
          id: 'wonders_of_catan',
          shortName: '8. Чудеса Катану',
          name: '8. Чудеса Катану',
          vp: '10 ПО + чудо',
          playersNote: '3–4 гравці • 49 тайлів | 5–6 • 63 тайли',
          playersNote56: '5–6 гравців • 63 тайли (7 чудес: + Велика бібліотека й Маяк)',
          has3p4pVariant: false,
          note: 'Збудуйте чудо світу з 4 ярусів.',
          paragraphs: [
            'На великому головному острові гравці розставляють стартові поселення (окрім 4 заборонених місць із позначкою «!» біля протоки та будівельних майданчиків самих чудес). Пірата в цьому сценарії немає, зате колонізація малих чужих островів на півночі й сході приносить по +1 ПО.',
            'У грі доступні 5 чудес світу, і кожен гравець може забронювати лише одне, виконавши його умову: Замок (1 місто та 6 ПО), Великий театр (2 міста), Монумент (місто біля порту й шлях довжиною 5), Великий мур (поселення на майданчику муру) або Великий міст (поселення на майданчику мосту).',
            'Кожне чудо будується у 4 етапи через панель «Чудеса Катану» справа, причому кожен етап коштує 5 ресурсів. Перемогти можна двома способами: першим завершити всі 4 етапи свого чуда або мати у свій хід 10 ПО й більше збудованих етапів, ніж у суперників.',
          ],
          highlights: [
            '5 чудес світу з унікальними умовами бронювання та 4 етапами по 5 ресурсів.',
            'Перехрестя зі знаком «!» та майданчики чудес закриті для старту.',
            'Без Пірата; +1 ПО за перше поселення на кожному малому острові.',
            'Перемога: завершити всі 4 етапи чуда АБО мати 10 ПО і лідерство за етапами.',
          ],
        },
        {
          id: 'new_world',
          shortName: '9. Новий світ',
          name: '9. Новий світ',
          vp: '12 ПО',
          playersNote: '3–4 гравці • 42 тайли | 5–6 • 63 тайли (вільна гра)',
          playersNote56: '5–6 гравців • 63 тайли (вільна гра)',
          has3p4pVariant: false,
          note: 'Вільний архіпелаг із перемикачем золотоносних річок.',
          paragraphs: [
            '«Новий світ» — це режим вільної гри, де щоразу створюється випадковий архіпелаг із кількох островів на 42 тайли. У меню та онлайн-лобі можна увімкнути або вимкнути золотоносні річки (червоні номери 6 і 8 ніколи не ставляться на золото).',
            'Порти випадково розподіляються уздовж берегів. Під час старту гравці вільно обирають будь-які острови для своїх двох початкових поселень — ті острови, де ви стартували, стають вашими рідними.',
            'Перше поселення на кожному іншому (чужому) острові приносить +1 ПО. Перемагає гравець, який у свій хід набирає щонайменше 12 ПО.',
          ],
          highlights: [
            'Випадковий архіпелаг на кожній партії.',
            'Перемикач «Золотоносні річки» в меню та лобі.',
            '+1 ПО за перше поселення на кожному нерідному острові.',
            'Умова перемоги: 12 ПО у свій хід.',
          ],
        },
      ],
    },
  },
  en: {
    title: 'Game Rules',
    prevChapter: 'Previous',
    nextChapter: 'Next',
    noteLabel: 'Note!',
    chapters: [
      {
        id: 'overview',
        shortTitle: 'Overview & Setup',
        title: 'Welcome to Catan',
        subtitle: 'Goal, island setup, and turn order',
      },
      {
        id: 'resources',
        shortTitle: 'Resources & Dice',
        title: 'Terrain, Resources & Probabilities',
        subtitle: 'Which hexes produce resources and how number tokens work',
      },
      {
        id: 'turn',
        shortTitle: 'Turn & Robber',
        title: 'Turn Flow & Rolling a 7',
        subtitle: 'Resource production, discarding excess cards, and blocking hexes',
      },
      {
        id: 'trade',
        shortTitle: 'Trade & Harbors',
        title: 'Trading Resources',
        subtitle: 'Table trades, bank trade, and coastal harbors',
      },
      {
        id: 'building',
        shortTitle: 'Building',
        title: 'Structures, Costs & Placement Rules',
        subtitle: 'Building pieces, costs, and the distance rule',
      },
      {
        id: 'devCards',
        shortTitle: 'Dev Cards',
        title: 'Development Deck (25 Cards)',
        subtitle: 'Knights, Progress cards, and secret Victory Points',
      },
      {
        id: 'victory',
        shortTitle: 'Victory',
        title: 'Special Awards & Scoring',
        subtitle: 'How to reach 10 VP and win the match',
      },
      {
        id: 'expansion56',
        shortTitle: '5–6 Players',
        title: '5–6 Player Extension',
        subtitle: 'Expanded island, new colors, and paired turns',
      },
      {
        id: 'seafarers',
        shortTitle: 'Seafarers',
        title: 'CATAN: Seafarers',
        subtitle: 'Ships, the Pirate, gold fields, and 9 scenarios',
      },
    ],
    overview: {
      welcomeTitle: 'The waves have carried you to the isle of Catan',
      welcomeBody:
        'Harvest lumber, brick, wool, grain, and ore, trade with rivals or coastal harbors, build roads, and grow settlements into cities. Every match blends smart planning, negotiation, and dice luck.',
      goalTitle: 'Objective',
      goalBody: `Be the first player to reach ${VP_TO_WIN} Victory Points (VP) on your turn. Earn VP from Settlements (1 VP), Cities (2 VP), Longest Road (+2 VP), Largest Army (+2 VP), and hidden Victory Point cards (+1 VP).`,
      stats: [
        { value: '3–4', label: 'players' },
        { value: `${VP_TO_WIN} VP`, label: 'to win' },
        { value: '19', label: 'island hexes' },
        { value: '95', label: 'resource cards' },
        { value: '25', label: 'dev cards' },
      ],
      setupTitle: 'Initial Setup',
      setupSteps: [
        {
          step: '1',
          title: 'Roll for Turn Order',
          body: 'Everyone rolls two dice — highest sum goes first (tied players re-roll among themselves).',
        },
        {
          step: '2',
          title: 'Round 1 (1 → N)',
          body: 'In order, place your 1st settlement and 1 adjacent road obeying the distance rule.',
        },
        {
          step: '3',
          title: 'Round 2 (N → 1)',
          body: 'Reverse snake order: place your 2nd settlement and immediately collect 1 starting card from each adjacent productive hex.',
        },
      ],
      setupHintCards: 'Starting income for this settlement:',
      setupOrderTitle: 'Deciding who goes first',
      setupOrderBody:
        'Players take turns rolling two dice. For example, Red rolls 9, Blue rolls 6, and Orange rolls 9 (tie with Red, so they re-roll).',
      setupRound1Title: 'First settlement & road',
      setupRound1Body:
        'Your first settlement may go on any open intersection as long as all adjacent intersections are empty.',
      setupRound2Title: 'Second settlement grants starting hand',
      setupRound2Body:
        'The last player from Round 1 goes first in Round 2. You immediately draw 1 resource card from each adjacent productive hex around your 2nd settlement.',
      mapsTitle: 'Two Map Presets',
      classicTitle: 'Classic Map',
      classicBody:
        'The canonical Kosmos beginner layout with balanced numbers and terrain — ideal for learning the island.',
      randomTitle: 'Balanced Random',
      randomBody:
        'All 19 hexes and 9 harbors are shuffled, while red number tokens (6 and 8) are guaranteed never to touch.',
    },
    resources: {
      intro:
        'The island has 19 hexes: 5 productive terrain types and 1 desert. The bank holds 19 cards of each resource (95 total). Select a card to inspect its 3D hex tile.',
      tileLabel: 'Tiles',
      bankLabel: 'In bank',
      noResourceBadge: 'No resources',
      diceTitle: 'Number Token Odds',
      diceIntro:
        'There are 18 number tokens (the desert has none). Pips beneath each number show probability — red 6 and 8 roll most often!',
      diceWaysLabel: 'outcomes out of 36',
      dicePairsLabel: 'Matching dice pairs:',
      terrains: [
        {
          terrain: 'lumber',
          modelId: 'hex_forest',
          name: 'Forest',
          resourceName: 'Lumber',
          tileCount: 4,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Essential for building roads and new settlements.',
        },
        {
          terrain: 'brick',
          modelId: 'hex_hills',
          name: 'Hills',
          resourceName: 'Brick',
          tileCount: 3,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Paired with lumber to lay roads and found settlements.',
        },
        {
          terrain: 'wool',
          modelId: 'hex_pasture',
          name: 'Pasture',
          resourceName: 'Wool',
          tileCount: 4,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Used for settlements and buying development cards.',
        },
        {
          terrain: 'grain',
          modelId: 'hex_fields',
          name: 'Fields',
          resourceName: 'Grain',
          tileCount: 4,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Versatile staple needed for settlements, cities, and dev cards.',
        },
        {
          terrain: 'ore',
          modelId: 'hex_mountains',
          name: 'Mountains',
          resourceName: 'Ore',
          tileCount: 3,
          bankCount: BANK_INITIAL_COUNT,
          description: 'Late-game powerhouse: 3 ore upgrades a city, 1 buys a dev card.',
        },
        {
          terrain: 'desert',
          modelId: 'hex_desert',
          name: 'Desert',
          resourceName: null,
          tileCount: 1,
          bankCount: 0,
          description: 'Carries no number token and never produces. The Robber starts here.',
        },
      ],
    },
    turn: {
      intro: 'Players take turns clockwise. Each turn consists of two main phases:',
      overviewTitle: 'Turn Overview',
      phase1Title: '1. Resource Production Phase',
      phase1Body:
        'Roll both dice. Every hex matching the sum produces +1 card for each adjacent settlement and +2 for each city (unless blocked by the Robber). Rolling a 7 activates the Robber!',
      phase2Title: '2. Trade & Build Phase',
      phase2Body:
        'Trade with opponents, the bank, or harbors; build roads, settlements, and cities; and buy development cards in any order, as many times as you can afford.',
      knightNote:
        'You may play 1 development card per turn — including a Knight either before or after rolling the dice (except a card bought on the same turn).',
      simTitle: 'Production & Robber Example',
      simIntro:
        'Click a roll button to see payouts for the Red Settlement and Blue City. Click any hex to move the Robber there.',
      simMoveRobberHint: 'Click a hex to move the Robber',
      simRollRandom: 'Roll Dice',
      simLastRoll: 'Rolled',
      simBlocked: 'Blocked by Robber!',
      simNoPayout: 'None of these four hexes matched.',
      simSettlementLabel: 'Settlement (+1)',
      simCityLabel: 'City (+2)',
      simSevenTriggered: '7 rolled! Discard excess cards (>7) and move the Robber.',
      discardTitle: 'Discarding Cards on a 7',
      discardBadge: '9 cards → −4',
      discardBody:
        'Anyone holding more than 7 resource cards must discard half to the bank. Odd totals round down — for example, holding 9 cards means discarding 4 and keeping 5.',
      discardKeptLabel: 'Kept: 5',
      discardDroppedLabel: 'Discarded: 4',
      robberTitle: 'Moving the Robber & Stealing',
      robberPoints: [
        'You must move the Robber to a different hex (it cannot stay put).',
        'While on a hex, that tile produces no resources when its number rolls.',
        'After moving, steal 1 random card (if they have any) from one opponent with an adjacent settlement or city.',
      ],
      shortageTitle: 'What if the bank runs out of a resource?',
      shortageBody:
        'If only one player is owed that resource, they receive whatever remains in the bank. If two or more players are owed more than remains, nobody receives that resource on that roll.',
    },
    trade: {
      intro:
        'During your Main Phase you may trade as many times as you like using three methods:',
      domesticTitle: 'Domestic Trade (Players / Bots)',
      domesticBody:
        'Propose what you give and what you want. Bots respond with accept, reject, or counter-offers. On your turn, opponents may only trade with you.',
      bankTitle: 'Bank Trade',
      bankRatio: '4:1',
      bankBody:
        'Always available without a harbor: return 4 identical resource cards to the bank and take 1 card of any other resource in stock.',
      harborTitle: 'Port Trade',
      harborRatios: '3:1 · 2:1',
      harborBody:
        'Build a settlement or city on a coastal harbor intersection to unlock better rates permanently. There are 9 harbors: four 3:1 generic ports and five 2:1 specific ports.',
      calcTitle: 'Exchange Rate Calculator',
      calcGiveLabel: 'You Give',
      calcGetLabel: 'You Receive',
      calcBankLabel: 'Bank',
      calcGenericLabel: 'Harbor',
      calcPort2Label: 'Harbor',
      harborNote:
        'A newly reached harbor becomes active immediately on the same turn you build there!',
    },
    building: {
      intro:
        'Spend resources on roads, settlements, cities, and development cards.',
      stockUnit: 'pcs',
      stockLabel: 'Supply per player',
      costsTitle: 'Building & Development Costs',
      items: [
        {
          id: 'road',
          title: 'Road',
          cost: BUILDING_COSTS.road,
          vpLabel: '0 VP',
          stockCount: PIECE_LIMITS.road,
          summary: 'Connects your network and opens paths to new intersections and harbors.',
          rules: [
            'Must be placed on an empty edge connected to your road, settlement, or city.',
            'Cannot extend through an intersection occupied by an opponent’s building.',
          ],
        },
        {
          id: 'settlement',
          title: 'Settlement',
          cost: BUILDING_COSTS.settlement,
          vpLabel: '+1 VP',
          stockCount: PIECE_LIMITS.settlement,
          summary: 'Produces 1 card from each adjacent hex and scores 1 Victory Point.',
          rules: [
            'During the Main Phase it must touch at least one of your roads.',
            'Must obey the distance rule (all neighboring intersections empty).',
          ],
        },
        {
          id: 'city',
          title: 'City',
          cost: BUILDING_COSTS.city,
          vpLabel: '+2 VP',
          stockCount: PIECE_LIMITS.city,
          summary: 'Upgrades an existing settlement: doubles output (+2 cards) and scores 2 VP total.',
          rules: [
            'Replaces your settlement — the settlement piece returns to your supply to build again.',
            'Cannot be placed directly on an empty intersection.',
          ],
        },
        {
          id: 'dev_card',
          title: 'Development Card',
          cost: BUILDING_COSTS.dev_card,
          vpLabel: '0–1 VP',
          stockCount: null,
          summary: 'Drawn face-down from the 25-card deck: Knights, Progress cards, or secret VP.',
          rules: [
            'Cannot be played on the same turn it was bought (VP cards count automatically right away).',
          ],
        },
      ],
      distanceTitle: 'Where can you place a new settlement?',
      distanceBody:
        'Any two settlements or cities (yours or opponents’) must be separated by at least two road edges. Intersections directly adjacent to a settlement are always blocked.',
      distanceLegendFree: 'Valid spot',
      distanceLegendBlocked: 'Blocked',
      roadConnectNote:
        'During the Main Phase, new settlements must also connect to your own road!',
    },
    devCards: {
      intro:
        'The deck contains exactly 25 development cards. Purchased cards stay hidden from opponents and may only be played starting on a future turn.',
      deckCountLabel: 'In deck',
      costTitle: 'Development card cost:',
      timingTitle: 'When can you play each card?',
      timingNote:
        'A Knight card can be played at any point on your turn (before or after rolling the dice). Progress cards (Road Building, Year of Plenty, Monopoly) are played after rolling during the Main Phase.',
      onePerTurnNote: 'Max 1 playable development card per turn (VP cards are passive).',
      cards: [
        {
          type: 'knight',
          name: 'Knight',
          count: 14,
          timingBadge: 'Any time on your turn',
          timingTone: 'anyTime',
          effect:
            'Move the Robber to another hex and steal 1 random card (if available) from an adjacent opponent. Played Knights count toward Largest Army.',
          tip: 'Useful to clear the Robber off your hex before rolling or block a leader after rolling.',
        },
        {
          type: 'victory_point',
          name: 'Victory Point',
          count: 5,
          timingBadge: 'Passive (+1 VP automatic)',
          timingTone: 'passive',
          effect:
            'Grants +1 hidden Victory Point. Stays secret and counts automatically toward reaching 10 VP.',
          tip: 'Can win the game immediately on the exact turn you buy it!',
        },
        {
          type: 'road_building',
          name: 'Road Building',
          count: 2,
          timingBadge: 'After rolling (Main Phase)',
          timingTone: 'main',
          effect:
            'Place up to 2 roads for free on legal edges (limited by your remaining road pieces).',
          tip: 'Perfect for stealing Longest Road or racing to a prime harbor.',
        },
        {
          type: 'year_of_plenty',
          name: 'Year of Plenty',
          count: 2,
          timingBadge: 'After rolling (Main Phase)',
          timingTone: 'main',
          effect:
            'Take any 2 resource cards of your choice from the bank (same or different) if available.',
          tip: 'Ideal for grabbing the exact missing cards for a city or settlement.',
        },
        {
          type: 'monopoly',
          name: 'Monopoly',
          count: 2,
          timingBadge: 'After rolling (Main Phase)',
          timingTone: 'main',
          effect:
            'Name 1 resource — every opponent must hand over all of their cards of that type.',
          tip: 'Strongest after several generous rolls when rivals hoard grain or ore.',
        },
      ],
    },
    victory: {
      intro:
        'The game ends immediately when a player reaches at least 10 Victory Points on their turn (including secret Victory Point cards).',
      awardsTitle: 'Two Special Awards',
      awards: [
        {
          id: 'longest_road',
          title: 'Longest Road',
          requirement: '5+ continuous roads',
          vpBadge: '+2 VP',
          description:
            'Claimed by the first player with a continuous chain of 5 or more roads (branches do not stack). Taken by another player only with a strictly longer path.',
        },
        {
          id: 'largest_army',
          title: 'Largest Army',
          requirement: '3+ played Knights',
          vpBadge: '+2 VP',
          description:
            'Claimed by the first player to play 3 Knight cards. Another player must play strictly more Knights to claim this +2 VP award.',
        },
      ],
      longestRoadDiagramTitle: 'How Longest Road is counted',
      longestRoadDiagramCaption:
        'Red holds a continuous chain of 6 roads and wins the award. Orange’s 7 roads are split into segments of 4 and 3 by Red’s settlement, so they do not count together!',
      longestRoadWinnerBadge: '6 roads — Longest!',
      longestRoadBrokenBadge: '4 + 3 (split by settlement)',
      scoringTitle: 'How Victory Points are earned',
      scoringItems: [
        { value: '1 VP', label: 'Settlement' },
        { value: '2 VP', label: 'City' },
        { value: '+2 VP', label: 'Longest Road' },
        { value: '+2 VP', label: 'Largest Army' },
        { value: '+1 VP', label: 'Victory Point Card' },
      ],
      endGameNote:
        'If splitting an opponent’s road hands Longest Road to a player who hits 10 VP, they win automatically at the start of their next turn.',
    },
    expansion56: {
      intro:
        'The 5–6 player extension expands the island to 30 hexes, adds Green and Purple player sets, enlarges the bank and development deck, and uses the modern 2025 Paired Players mechanic instead of the old special build phase.',
      stats: [
        { value: '5–6', label: 'players' },
        { value: '30', label: 'island hexes' },
        { value: '11', label: 'harbors' },
        { value: '120', label: 'resource cards' },
        { value: '34', label: 'dev cards' },
      ],
      componentsTitle: 'Expanded Island Components',
      componentsNote:
        'The 30 hexes form 7 rows (3–4–5–6–5–4–3): 6 forest, 6 pasture, 6 fields, 5 hills, 5 mountains, and 2 deserts. The extension uses 28 number tokens (two each of 2 and 12; three each of 3–6 and 8–11). Eleven harbors include one extra 3:1 generic and one extra 2:1 wool harbor. The bank holds 24 cards of each resource.',
      robberNote:
        'Even with two desert hexes there is still only one Robber — it starts on the first desert and may move to any other hex, including the second desert.',
      seatingTitle: 'First (1) and Second (2) Player Markers',
      seatingBody:
        'After rolling two dice for seat order, the opening player takes the golden Marker 1 and the 3rd player to their left takes the silver Marker 2 (same for both 5 and 6 players). When both finish, both markers shift one seat left.',
      actionsTitle: 'Turn Actions Overview',
      firstPlayerTitle: 'First Player (Marker 1)',
      firstPlayerActions: [
        'Rolls two dice for resource production (may play a Knight before rolling)',
        'Trades with other players, the bank, and coastal harbors',
        'Builds roads, settlements, cities, and buys development cards',
        'May play 1 development card during their turn',
      ],
      secondPlayerTitle: 'Second Player (Marker 2 — Adapted Turn)',
      secondPlayerActions: [
        'Does not roll dice — acts immediately after the First Player ends their turn',
        'May trade with the bank and harbors only (no player-to-player trading)',
        'Builds roads, settlements, cities, and buys development cards',
        'May play 1 previously bought development card (including Knight)',
      ],
      victoryTitle: 'Winning a Paired Turn',
      victoryBody:
        '“On your turn” applies to both marker holders. If both have 10 VP during the same paired turn, the First Player (Marker 1) wins immediately — the Second Player does not get a turn.',
      devDeckTitle: 'Extended Development Deck (34 Cards)',
      devDeckItems: [
        { type: 'knight', label: 'Knight', count: 20 },
        { type: 'victory_point', label: 'Victory Point', count: 5 },
        { type: 'road_building', label: 'Road Building', count: 3 },
        { type: 'year_of_plenty', label: 'Year of Plenty', count: 3 },
        { type: 'monopoly', label: 'Monopoly', count: 3 },
      ],
    },
    seafarers: {
      intro:
        'The Seafarers expansion opens vast ocean routes around Catan: build fleets of ships, outmaneuver the Pirate, chart fog tiles, and prospect gold fields across 9 unique scenarios.',
      overviewSubLabel: 'Overview & Core Rules',
      mapPreviewLabel: 'Scenario Board Layout',
      keyRulesLabel: 'Key Scenario Rules',
      players3Label: '3 Players',
      players4Label: '4 Players',
      players34Label: '3–4 Players',
      players56Label: '5–6 Players',
      extension56Badge: '5–6',
      extension56Overview: {
        title: 'Seafarers 5–6 Player Extension',
        body: 'Choose 5 or 6 players in the menu or online lobby while Seafarers is selected to automatically enable the 5–6 extension with 56- or 63-hex sea frames, a 24-per-resource bank, and a 34-card development deck.',
        bullets: [
          'Paired turns use nautical markers 1 and 2: the Second player trades only with the bank and harbors, builds (including Wonders in scenario 8), plays 1 dev card, moves 1 ship, reveals fog, claims tribe gifts, and may attack their own Pirate Fortress in scenario 7.',
          'Scenario 2 expands into "Six Islands" (56 hexes, 11 harbors) at 5–6 players.',
          'Scenario 7 ("Pirate Islands") adds a safe sea hex marked "!" where the pirate fleet skips raids, and scenario 8 ("Wonders of Catan") adds 2 new Wonders: Great Library and Lighthouse.',
        ],
      },
      openScenarioHint: 'Read rules →',
      stats: [
        { value: '3–6', label: 'players' },
        { value: '15', label: 'ships per player' },
        { value: '35–63', label: 'board hexes' },
        { value: '9', label: 'scenarios' },
        { value: '10–14 VP', label: 'scenario goal' },
      ],
      piecesSectionTitle: 'Key Pieces & Rules',
      modelLabels: {
        ship: 'Ship',
        pirate: 'Pirate',
        hex_gold: 'Gold Field',
        hex_fog: 'Fog Tile',
      },
      shipBuildTitle: 'Building a Ship',
      shipBuild: {
        id: 'ship',
        title: 'Ship',
        cost: BUILDING_COSTS.ship,
        vpLabel: '0 VP',
        stockCount: SEAFARERS_PIECE_LIMITS.ship,
        summary: 'Connects sea routes between islands, reaches distant shores, and extends your trade route.',
        rules: [
          'Must be placed on an empty sea or coastal edge connected to your ship or coastal settlement/city.',
          'Once per turn you may move 1 open-ended ship (not built this turn and not adjacent to the Pirate).',
          'Roads and ships link for Longest Trade Route only through your own settlement or city.',
        ],
      },
      featureCards: [
        {
          modelId: 'pirate',
          title: 'Pirate',
          badge: 'Sea',
          summary: 'The maritime counterpart to the Robber — patrols sea hexes and disrupts shipping lanes.',
          rules: [
            'On a roll of 7 (two dice) or when playing a Knight, move either the Robber on land OR the Pirate onto a sea hex (or off-board frame anchor).',
            'You cannot build or move ships along edges bordering the Pirate’s hex.',
            'After moving the Pirate, steal 1 random resource card from an opponent with an adjacent ship.',
          ],
        },
        {
          modelId: 'hex_gold',
          title: 'Gold Field',
          badge: 'Any Resource',
          summary: 'The richest tile in Seafarers — produces any resource of your choice instead of a fixed card.',
          rules: [
            'When its number rolls on the dice, each adjacent settlement grants 1 resource of your choice from the bank (cities grant 2).',
            'When multiple players receive gold simultaneously, everyone picks in parallel.',
            'Ideal for funding cities, development cards, and costly Wonder stages.',
          ],
        },
        {
          modelId: 'hex_fog',
          title: 'Uncharted Fog',
          badge: 'Exploration',
          summary: 'Hidden sea tiles in Fog Islands that flip into open ocean or rich newly discovered land.',
          rules: [
            'As soon as your ship or road reaches a corner of a fog tile, the clouds clear immediately.',
            'Each fog tile reveals either sea or a new land hex with a number token.',
            'The explorer immediately earns 1 resource of that land (or chooses any resource for a Gold Field).',
          ],
        },
      ],
      wondersSection: {
        title: 'The Wonders of Catan (5 / 7)',
        subtitle: 'Each player may claim one Wonder after meeting its prerequisite and build its 4 stages. Great Library and Lighthouse are added for 5–6 players.',
        prerequisiteLabel: 'Prerequisite',
        stageCostLabel: 'Stage cost',
        stagesBadge: '4 stages',
        items: [
          {
            id: 'castle',
            name: 'Castle',
            prerequisite: '1 city and at least 6 VP',
            cost: WONDER_STAGE_COSTS.castle,
            description: 'An imposing three-tower citadel with a gated keep, built heavily from ore.',
          },
          {
            id: 'great_theater',
            name: 'Great Theater',
            prerequisite: '2 cities built',
            cost: WONDER_STAGE_COSTS.great_theater,
            description: 'A marble amphitheater framed by colonnades and crimson drapes, drawing mainly on wool.',
          },
          {
            id: 'monument',
            name: 'Monument',
            prerequisite: 'Harbor city and trade route 5+',
            cost: WONDER_STAGE_COSTS.monument,
            description: 'A towering gilded obelisk rising over a stepped harbor plaza like a beacon.',
          },
          {
            id: 'great_wall',
            name: 'Great Wall',
            prerequisite: 'Settlement on a wall site',
            cost: WONDER_STAGE_COSTS.great_wall,
            description: 'A winding stone fortification crowning the eastern desert ridge with signal towers.',
          },
          {
            id: 'great_bridge',
            name: 'Great Bridge',
            prerequisite: 'Settlement on a bridge site',
            cost: WONDER_STAGE_COSTS.great_bridge,
            description: 'A monumental three-arch viaduct spanning the southern strait above passing sails.',
          },
          {
            id: 'great_library',
            name: 'Great Library',
            prerequisite: '2 cities built',
            cost: WONDER_STAGE_COSTS.great_library,
            description: 'A grand marble treasury of scrolls and charts requiring 3 wool per stage.',
            extension56Only: true,
          },
          {
            id: 'lighthouse',
            name: 'Lighthouse',
            prerequisite: 'Settlement on a lighthouse strait site',
            cost: WONDER_STAGE_COSTS.lighthouse,
            description: 'A towering coastal beacon guiding merchant fleets through the narrow strait.',
            extension56Only: true,
          },
        ],
      },
      scenariosTitle: 'All 9 Scenarios',
      scenarios: [
        {
          id: 'heading_for_new_shores',
          shortName: '1. New Shores',
          name: '1. Heading for New Shores',
          vp: '14 VP',
          playersNote: '3–4 players • 35 / 42 hexes | 5–6 • 56 hexes',
          playersNote56: '5–6 players • 56 hexes',
          has3p4pVariant: true,
          note: 'Main island and four smaller bonus islands (+2 VP each).',
          paragraphs: [
            'The flagship introductory Seafarers scenario combines ships, the Pirate, and Gold Fields. Every player must place both starting settlements on the large main island; coastal settlements may begin immediately with a ship instead of a road.',
            'Smaller resource-rich islands with gold rivers lie across the sea. Three-player matches use a compact 35-hex board, while four-player matches expand to 42 hexes.',
            'Your first settlement on each foreign island earns two bonus VP tokens (+2 VP) placed beneath the building. Reach 14 VP on your turn to win.',
          ],
          highlights: [
            'Initial placement is restricted to the main island.',
            '+2 VP for your first settlement on each foreign island.',
            'Robber, Pirate, Longest Route, and Largest Army are all active.',
            'Victory goal: 14 VP on your turn.',
          ],
        },
        {
          id: 'four_islands',
          shortName: '2. Four Islands',
          name: '2. Four Islands',
          name56: '2. Six Islands (5–6 players)',
          vp: '13 VP',
          playersNote: '3–4 players • 35 hexes | 5–6 • 56 hexes',
          playersNote56: '5–6 players • 56 hexes (6 islands, 11 harbors)',
          has3p4pVariant: true,
          note: 'Four balanced islands linked across open sea.',
          paragraphs: [
            'Four separate islands sit across open straits on a 35-hex board, with distinct official layouts for 3 and 4 players.',
            'You may place starting settlements on any island, and every coastal starting settlement must launch a ship instead of a road. Islands where you start become your home islands.',
            'Building your first settlement on any non-home island grants +2 bonus VP. The first player to reach 13 VP on their turn wins.',
          ],
          highlights: [
            'Mandatory starting ship on coastal setup settlements.',
            '+2 VP for colonizing each non-home island.',
            'Dedicated official layouts for 3 and 4 players.',
            'Victory goal: 13 VP on your turn.',
          ],
        },
        {
          id: 'fog_islands',
          shortName: '3. Fog Islands',
          name: '3. The Fog Islands',
          vp: '12 VP',
          playersNote: '3–4 players • 42 hexes | 5–6 • 56 hexes',
          playersNote56: '5–6 players • 56 hexes (18 fog tiles)',
          has3p4pVariant: true,
          note: 'Reveal uncharted fog tiles in the central sea.',
          paragraphs: [
            'Players settle two known landmasses separated by a band of uncharted fog tiles. Coastal starting settlements must begin with a ship.',
            'Whenever a ship or road reaches a fog tile corner, the clouds clear to reveal sea or new land with a number token. The explorer immediately receives 1 resource of that terrain (or picks any resource from the bank after the reveal animation on a Gold Field).',
            'There are no foreign-island bonus VP tokens here; instead, rich discoveries fuel rapid expansion to 12 VP.',
          ],
          highlights: [
            'Mandatory coastal setup ships.',
            'Reaching fog flips sea or land and grants 1 instant resource (or gold pick).',
            'In random layouts, red numbers (6 and 8) may be adjacent.',
            'Victory goal: 12 VP on your turn.',
          ],
        },
        {
          id: 'through_the_desert',
          shortName: '4. Through the Desert',
          name: '4. Through the Desert',
          vp: '14 VP',
          playersNote: '3–4 players • 35 / 42 hexes | 5–6 • 63 hexes',
          playersNote56: '5–6 players • 63 hexes',
          has3p4pVariant: true,
          note: 'Cross the desert barrier to wealthy outer islands.',
          paragraphs: [
            'A strip of three desert hexes splits the main island into a larger southeastern region and a smaller northwestern corner. Initial placement is allowed only on the larger southeastern main island, excluding desert-only rim vertices.',
            'Both the northwestern land behind the desert (with gold) and the eastern islets count as foreign islands. Reach them by road across the dunes or by ship across the sea.',
            'Each foreign area awards +2 bonus VP for your first settlement there. The game ends at 14 VP on your turn.',
          ],
          highlights: [
            'Start only on the larger SE main island (desert-only rim is blocked).',
            'NW land behind the desert and eastern islets each award +2 VP.',
            'Separate 35-hex (3p) and 42-hex (4p) board layouts.',
            'Victory goal: 14 VP on your turn.',
          ],
        },
        {
          id: 'forgotten_tribe',
          shortName: '5. Forgotten Tribe',
          name: '5. The Forgotten Tribe',
          vp: '13 VP',
          playersNote: '3–4 players • 49 hexes | 5–6 • 63 hexes',
          playersNote56: '5–6 players • 63 hexes (10 VP chits, 6 dev cards, 8 harbors)',
          has3p4pVariant: false,
          note: 'Discover tribe gifts: harbors, dev cards, and VP.',
          paragraphs: [
            'All players begin on the large central island. The outer islets carry no numbers, produce no resources, and forbid settlements — they belong to descendants of the forgotten tribe.',
            'The first player to reach a gift with a ship claims it: a +1 VP token, a face-down Development Card (playable next turn), or a gifted harbor tile (3:1 or 2:1).',
            'Claimed harbors must be placed on one of your coastal settlements without a harbor (highlighted on the board). If none are free, the harbor stays held in your player card and automatically attaches to your next coastal settlement. The Robber stays on the main island and cannot return to the starting desert.',
          ],
          highlights: [
            'Outer islets hold 8 VP chits (+1), 4 dev cards, and 6 gift harbors.',
            'Gift harbors attach to a coastal settlement without a harbor or wait in reserve.',
            'The Robber stays on the main island and never returns to its starting desert.',
            'Victory goal: 13 VP on your turn.',
          ],
        },
        {
          id: 'cloth_for_catan',
          shortName: '6. Cloth for Catan',
          name: '6. Cloth for Catan',
          vp: '14 VP (or cloth depletion)',
          playersNote: '3–4 players • 42 hexes | 5–6 • 56 hexes',
          playersNote56: '5–6 players • 56 hexes (12 villages, 70 cloth tokens)',
          has3p4pVariant: false,
          note: 'Connect native villages to collect prized cloth.',
          paragraphs: [
            'Initial placement runs for 3 rounds across the two main islands, granting starting resources only for your third settlement. The 4 central islets forbid settlements and host 8 native villages holding 5 cloth tokens each (plus 10 in reserve).',
            'Connecting a ship line to a village immediately awards 1 cloth token, and every matching roll on the two dice gives 1 cloth to each connected player. Every 2 cloth tokens grant +1 VP. Ships anchored to a village cannot move away, though you may continue building new ships onward past the village.',
            'Longest Trade Route is disabled. Only players connected to at least one village may move the Pirate, who may steal either a resource card or 1 cloth. The game ends at 14 VP on your turn or once only 3 villages still have cloth.',
          ],
          highlights: [
            '3-round setup (starting resources only for your 3rd settlement).',
            'Every 2 cloth tokens equal +1 VP; Longest Route is disabled.',
            'Ends at 14 VP or when 3 or fewer villages still hold cloth.',
            'Pirate unlocks after connecting a village and may steal cloth.',
          ],
        },
        {
          id: 'pirate_islands',
          shortName: '7. Pirate Islands',
          name: '7. The Pirate Islands',
          vp: '10 VP + fortress',
          playersNote: '3–4 players • 49 hexes | 5–6 • 63 hexes (fixed map)',
          playersNote56: '5–6 players • 63 hexes (fixed map, "!" safe zone)',
          has3p4pVariant: false,
          note: 'Build warships, survive raids, capture your fortress.',
          paragraphs: [
            'Played on a fixed map without the Robber, Longest Route, or Largest Army. Each player starts with a pre-placed eastern coastal settlement and ship, plus a western color claim and strength-3 Pirate Fortress. Place 2 more starting settlements on the east island.',
            'Before production on every roll of two dice, the Pirate Fleet sails clockwise by the lower die value and raids adjacent settlements. Compare your Warships against the step count: winning earns any resource from the bank; losing discards 1 resource (+1 per city). Play a Knight card (or VP card in 4-player games) to convert one ship into a Warship.',
            'Extend your ship line to your own fortress and attack it once per turn, rolling one die against your Warships (loss or tie removes frontier ships; winning removes 1 fortress strength). Attacking ends your turn immediately. Win with 10 VP and your captured fortress.',
          ],
          highlights: [
            'Knights (and VP cards in 4p) convert ships into Warships.',
            'Pirate Fleet moves first before production by the lower die.',
            'Fortress assault requires 3 wins and ends your turn.',
            'Victory goal: 10 VP plus your captured fortress.',
          ],
        },
        {
          id: 'wonders_of_catan',
          shortName: '8. Wonders of Catan',
          name: '8. The Wonders of Catan',
          vp: '10 VP + wonder',
          playersNote: '3–4 players • 49 hexes | 5–6 • 63 hexes',
          playersNote56: '5–6 players • 63 hexes (7 Wonders: + Great Library & Lighthouse)',
          has3p4pVariant: false,
          note: 'Race to finish a 4-stage Wonder.',
          paragraphs: [
            'Place starting settlements on the main island (4 "!" vertices near the southern strait and wonder construction sites are blocked). There is no Pirate; your first settlement on each northern or eastern foreign island grants +1 VP.',
            'Five Wonders are available, and each player may claim one after meeting its prerequisite: Castle (1 city and 6 VP), Great Theater (2 cities), Monument (harbor city and route length 5), Great Wall (settlement on a wall site), or Great Bridge (settlement on a bridge site).',
            'Each Wonder takes 4 stages of 5 resources built via the right-hand Wonders drawer. Win either by finishing all 4 stages first, or by holding 10 VP on your turn with more completed Wonder stages than every rival.',
          ],
          highlights: [
            '5 Wonders with unique prerequisites and 4 stages of 5 resources each.',
            'Marked "!" vertices and wonder sites are forbidden during setup.',
            'No Pirate; +1 VP on each foreign island.',
            'Win by finishing a Wonder OR holding 10 VP and the most stages.',
          ],
        },
        {
          id: 'new_world',
          shortName: '9. New World',
          name: '9. New World',
          vp: '12 VP',
          playersNote: '3–4 players • 42 hexes | 5–6 • 63 hexes (freeplay)',
          playersNote56: '5–6 players • 63 hexes (freeplay)',
          has3p4pVariant: false,
          note: 'Freeplay archipelago with optional Gold Rivers.',
          paragraphs: [
            'New World generates a fresh 42-hex archipelago every match. Use the Gold Rivers toggle in the menu or online lobby to include or omit Gold Fields (red tokens 6 and 8 are never placed on gold).',
            'Harbors are scattered along coastal edges. Players freely choose starting spots on any island; islands where you place a starting settlement count as home islands.',
            'Your first settlement on each non-home island grants +1 bonus VP. Reach 12 VP on your turn to claim victory.',
          ],
          highlights: [
            'Procedurally generated archipelago every game.',
            'Optional Gold Rivers toggle in menu and lobby.',
            '+1 VP for your first settlement on each foreign island.',
            'Victory goal: 12 VP on your turn.',
          ],
        },
      ],
    },
  },
};
