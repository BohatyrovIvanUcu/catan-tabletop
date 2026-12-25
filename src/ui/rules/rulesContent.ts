import {
  BANK_INITIAL_COUNT,
  BUILDING_COSTS,
  PIECE_LIMITS,
  VP_TO_WIN,
  type DevCardType,
  type ResourceBundle,
  type TerrainType,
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
] as const;

export type RulesChapterId = (typeof RULES_CHAPTER_IDS)[number];

export type RulesModelId =
  | 'settlement'
  | 'city'
  | 'road'
  | 'robber'
  | 'hex_forest'
  | 'hex_hills'
  | 'hex_pasture'
  | 'hex_fields'
  | 'hex_mountains'
  | 'hex_desert'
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
  id: 'road' | 'settlement' | 'city' | 'dev_card';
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
  },
};
