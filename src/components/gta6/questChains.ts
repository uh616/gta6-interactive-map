import type { GarageCodeEntry, MapDataPayload, RawMarkerTuple, VehicleEntry, VehiclesCatalogPayload } from './types';

export interface QuestStepSpec {
  markerId?: number;
  curatedId?: string;
  code?: string;
  labelRu?: string;
  labelEn?: string;
  hintRu: string;
  hintEn: string;
}

export interface QuestChainDef {
  id: string;
  color: string;
  badgeRu: string;
  badgeEn: string;
  titleRu: string;
  titleEn: string;
  rewardRu: string;
  rewardEn: string;
  rulesRu?: string;
  rulesEn?: string;
  steps: QuestStepSpec[];
}

export interface ResolvedQuestStep {
  index: number; // 0-based
  storeId: string;
  lat: number;
  lng: number;
  titleRu: string;
  titleEn: string;
  hintRu: string;
  hintEn: string;
  descRu: string;
  descEn: string;
  code?: string;
  marker?: RawMarkerTuple;
  curated?: VehicleEntry;
  codeEntry?: GarageCodeEntry;
}

export const QUEST_CHAINS: QuestChainDef[] = [
  {
    id: 'vice_city_return',
    color: '#ff2a6d',
    badgeRu: 'МЕГА-ПАСХАЛКА · 15 ШАГОВ',
    badgeEn: 'MEGA EASTER EGG · 15 STEPS',
    titleRu: 'Возвращение в Вайс-Сити (LIFEISPASSINGMEBY)',
    titleEn: 'Back to Vice City (LIFEISPASSINGMEBY)',
    rewardRu: 'Гавайская рубашка Томми Версетти + эксклюзивный байк Malibu Zombie Bobber',
    rewardEn: "Tommy Vercetti's Hawaiian shirt + exclusive Malibu Zombie Bobber chopper",
    rulesRu: 'После запуска на башне Ланто-Ки НЕЛЬЗЯ погибать, переключать персонажа и вызывать такси! Портал в Реакторе №2 открыт с 19:00 до 06:00.',
    rulesEn: 'After flipping the Key Lento tower switch: DO NOT die, switch characters, or take a taxi! Reactor 2 portal is open 19:00–06:00.',
    steps: [
      { markerId: 918615, labelRu: 'Старт: Башня Ланто-Ки', labelEn: 'Start: Key Lento Tower', hintRu: 'Залезь на башню и дёрни главный рубильник запуска пасхалки.', hintEn: 'Climb Key Lento tower and flip the trigger switch.' },
      { markerId: 918569, labelRu: 'Подстанция 1 (PRESS D)', labelEn: 'Substation 1 (PRESS D)', hintRu: 'Введи на панели: PRESS D', hintEn: 'Panel input: PRESS D' },
      { markerId: 918577, labelRu: 'Подстанция 2 (PRESS D)', labelEn: 'Substation 2 (PRESS D)', hintRu: 'Введи на панели: PRESS D', hintEn: 'Panel input: PRESS D' },
      { markerId: 918570, labelRu: 'Подстанция 3 (PRESS ·)', labelEn: 'Substation 3 (PRESS ·)', hintRu: 'Введи на панели: PRESS ·', hintEn: 'Panel input: PRESS ·' },
      { markerId: 918571, labelRu: 'Подстанция 4 (PRESS A)', labelEn: 'Substation 4 (PRESS A)', hintRu: 'Введи на панели: PRESS A', hintEn: 'Panel input: PRESS A' },
      { markerId: 918572, labelRu: 'Подстанция 5 (PRESS ·)', labelEn: 'Substation 5 (PRESS ·)', hintRu: 'Введи на панели: PRESS ·', hintEn: 'Panel input: PRESS ·' },
      { markerId: 918573, labelRu: 'Подстанция 6 (PRESS A)', labelEn: 'Substation 6 (PRESS A)', hintRu: 'Введи на панели: PRESS A', hintEn: 'Panel input: PRESS A' },
      { markerId: 918574, labelRu: 'Подстанция 7 (PRESS A)', labelEn: 'Substation 7 (PRESS A)', hintRu: 'Введи на панели: PRESS A', hintEn: 'Panel input: PRESS A' },
      { markerId: 918582, labelRu: 'Подстанция 8 (PRESS A)', labelEn: 'Substation 8 (PRESS A)', hintRu: 'Введи на панели: PRESS A', hintEn: 'Panel input: PRESS A' },
      { markerId: 918583, labelRu: 'Подстанция 9 (PRESS ·)', labelEn: 'Substation 9 (PRESS ·)', hintRu: 'Введи на панели: PRESS ·', hintEn: 'Panel input: PRESS ·' },
      { markerId: 918585, labelRu: 'Подстанция 10 (PRESS W)', labelEn: 'Substation 10 (PRESS W)', hintRu: 'Введи на панели: PRESS W', hintEn: 'Panel input: PRESS W' },
      { markerId: 918587, labelRu: 'Подстанция 11 (PRESS D)', labelEn: 'Substation 11 (PRESS D)', hintRu: 'Введи на панели: PRESS D', hintEn: 'Panel input: PRESS D' },
      { markerId: 918588, labelRu: 'Подстанция 12 (PRESS W)', labelEn: 'Substation 12 (PRESS W)', hintRu: 'Введи на панели: PRESS W', hintEn: 'Panel input: PRESS W' },
      { markerId: 918611, labelRu: 'Финал: Портал (Реактор №2)', labelEn: 'Finale: Reactor 2 Portal', hintRu: 'Приезжай с 19:00 до 06:00 к 2-му реактору электростанции TH и войди в портал.', hintEn: 'Arrive between 19:00–06:00 at TH Power Plant Reactor 2 and enter the portal.' },
      { curatedId: 'malibu_zombie_bobber', labelRu: 'Награда: Malibu Zombie Bobber', labelEn: 'Reward: Malibu Zombie Bobber', hintRu: 'Забери классический чоппер у Malibu Club и гавайскую рубашку.', hintEn: 'Claim the classic chopper at Malibu Club + Tommy’s shirt.' },
    ],
  },
  {
    id: 'no_flusher_thrax',
    color: '#00f0ff',
    badgeRu: 'КВЕСТ НА #1 ГИПЕРКАР · 17 ТОЧЕК',
    badgeEn: '#1 HYPERCAR QUEST · 17 POINTS',
    titleRu: 'Квест «No Flusher» → Andrew Node’s Thrax',
    titleEn: "No Flusher Quest → Andrew Node's Thrax",
    rewardRu: 'Truffade Andrew Node’s Thrax (Bugatti Divo — #1 по скорости, без трекера!)',
    rewardEn: "Truffade Andrew Node's Thrax (Bugatti Divo — #1 top speed, no tracker!)",
    rulesRu: 'Отсканируй через WAiNK минимум 10 из 15 синих тегов NoFlusher в Вайс-Бич → ответь «Да» на SMS → зайди в гараж (код 8554013) → забери Thrax в особняке Старфиш.',
    rulesEn: 'Scan at least 10 of 15 blue NoFlusher tags in Vice Beach via WAiNK → reply "Yes" to SMS → open Washington Beach garage (code 8554013) → claim Thrax on Starfish Island.',
    steps: [
      { markerId: 1098882, hintRu: 'Скан синего тега NoFlusher через WAiNK (1/15 — нужно 10).', hintEn: 'WAiNK scan blue NoFlusher tag (1/15 — need 10).' },
      { markerId: 1098883, hintRu: 'Скан тега NoFlusher через WAiNK (2/15).', hintEn: 'WAiNK scan NoFlusher tag (2/15).' },
      { markerId: 1098884, hintRu: 'Скан тега NoFlusher через WAiNK (3/15).', hintEn: 'WAiNK scan NoFlusher tag (3/15).' },
      { markerId: 1098885, hintRu: 'Скан тега NoFlusher через WAiNK (4/15).', hintEn: 'WAiNK scan NoFlusher tag (4/15).' },
      { markerId: 1098886, hintRu: 'Скан тега NoFlusher через WAiNK (5/15).', hintEn: 'WAiNK scan NoFlusher tag (5/15).' },
      { markerId: 1098887, hintRu: 'Скан тега NoFlusher через WAiNK (6/15).', hintEn: 'WAiNK scan NoFlusher tag (6/15).' },
      { markerId: 1098888, hintRu: 'Скан тега NoFlusher через WAiNK (7/15).', hintEn: 'WAiNK scan NoFlusher tag (7/15).' },
      { markerId: 1098889, hintRu: 'Скан тега NoFlusher через WAiNK (8/15).', hintEn: 'WAiNK scan NoFlusher tag (8/15).' },
      { markerId: 1098890, hintRu: 'Скан тега NoFlusher через WAiNK (9/15).', hintEn: 'WAiNK scan NoFlusher tag (9/15).' },
      { markerId: 1098891, hintRu: 'Скан тега NoFlusher (10/15 — после 10-го придёт SMS, ответь «Да»!).', hintEn: 'WAiNK scan (10/15 — triggers SMS, reply "Yes"!).' },
      { markerId: 1098892, hintRu: 'Запасной тег NoFlusher (11/15).', hintEn: 'Extra NoFlusher tag (11/15).' },
      { markerId: 1098893, hintRu: 'Запасной тег NoFlusher (12/15).', hintEn: 'Extra NoFlusher tag (12/15).' },
      { markerId: 1098894, hintRu: 'Запасной тег NoFlusher (13/15).', hintEn: 'Extra NoFlusher tag (13/15).' },
      { markerId: 1098895, hintRu: 'Запасной тег NoFlusher (14/15).', hintEn: 'Extra NoFlusher tag (14/15).' },
      { markerId: 1098896, hintRu: 'Запасной тег NoFlusher (15/15).', hintEn: 'Extra NoFlusher tag (15/15).' },
      { code: '8554013', labelRu: 'Гараж Вашингтон-Бич (код 8554013)', labelEn: 'Washington Beach Garage (8554013)', hintRu: 'Введи код 8554013 в гараже на Mariposa Ave, чтобы завершить этап квеста.', hintEn: 'Enter code 8554013 at Mariposa Ave garage to advance the quest.' },
      { curatedId: 'thrax', labelRu: 'Награда: Andrew Node’s Thrax', labelEn: "Reward: Andrew Node's Thrax", hintRu: 'Забирай гиперкар без трекера из гаража южного особняка на Острове Старфиш!', hintEn: 'Claim the no-tracker hypercar from the south Starfish Island mansion garage!' },
    ],
  },
  {
    id: 'cheetah_1010',
    color: '#ffb703',
    badgeRu: 'ТАЙНЫЙ КВЕСТ · 6 ШАГОВ · MISSABLE',
    badgeEn: 'SECRET QUEST · 6 STEPS · MISSABLE',
    titleRu: 'Тайный квест «1010» → Grotti Cheetah 1010',
    titleEn: 'Secret "1010" Quest → Grotti Cheetah 1010',
    rewardRu: 'Бесплатный спорткар Grotti Cheetah 1010 (без трекера) + бесплатный гараж Southside Storage',
    rewardEn: 'Free Grotti Cheetah 1010 (no tracker) + free Southside Storage garage',
    rulesRu: 'Доступно с 3-й главы! Сначала открой Snapmatic → Рекомендованное → пост аккаунта 1010 и прочитай комменты, затем сфотографируй все 5 муралов.',
    rulesEn: 'Ch. 3+: First open Snapmatic → Recommended → user 1010 post & comments, then photograph all 5 murals.',
    steps: [
      { markerId: 1091857, hintRu: 'Сфотографируй мурал 1010 №1 («Лазейка в архитектуре»).', hintEn: 'Photograph 1010 mural #1 (Loophole Architecture).' },
      { markerId: 1091858, hintRu: 'Сфотографируй мурал 1010 №2 («Служба экстракции»).', hintEn: 'Photograph 1010 mural #2 (Extraction Service).' },
      { markerId: 1091859, hintRu: 'Сфотографируй мурал 1010 №3 («Театр соответствия»).', hintEn: 'Photograph 1010 mural #3 (Compliance Theater).' },
      { markerId: 1091860, hintRu: 'Сфотографируй мурал 1010 №4 («Приватизированные боли»).', hintEn: 'Photograph 1010 mural #4 (Privatized Pains).' },
      { markerId: 1091861, hintRu: 'Сфотографируй мурал 1010 №5 («Условия использования»).', hintEn: 'Photograph 1010 mural #5 (Terms & Conditions).' },
      { curatedId: 'cheetah_1010', labelRu: 'Финал: Southside Storage (код 1010)', labelEn: 'Finale: Southside Storage (code 1010)', hintRu: 'Введи код 1010 на кейпаде Southside Storage и забери Cheetah 1010 + гараж.', hintEn: 'Enter keypad code 1010 at Southside Storage to claim Cheetah 1010 + garage.' },
    ],
  },
  {
    id: 'ghost_ship',
    color: '#38bdf8',
    badgeRu: 'МИСТИЧЕСКИЙ КВЕСТ · 4 ШАГА',
    badgeEn: 'MYSTERY CHAIN · 4 STEPS',
    titleRu: 'Маяк и Корабль-призрак (Литл-Хардинг)',
    titleEn: 'Lighthouse & Ghost Ship Mystery',
    rewardRu: 'Завершение морской мистической пасхалки + секретная подводная находка',
    rewardEn: 'Full coastal ghost mystery encounter + deep underwater discovery',
    rulesRu: 'Начинать строго после полуночи (00:00+) на острове Литл-Хардинг. Для финала понадобится акваланг.',
    rulesEn: 'Start strictly after midnight (00:00+) on Little Harding Island. Scuba gear is required for the finale.',
    steps: [
      { markerId: 918566, labelRu: '1. Вершина маяка (после 00:00)', labelEn: '1. Top of Lighthouse (after 00:00)', hintRu: 'Поднимись на маяк после полуночи и посмотри сцену с двумя призрачными смотрителями.', hintEn: 'Climb the lighthouse after midnight to witness the two ghostly keepers.' },
      { markerId: 918567, labelRu: '2. Заброшенный дом на островке', labelEn: '2. Abandoned Island House', hintRu: 'Плыви на запад к заброшенному дому на островке и осмотри дымоход.', hintEn: 'Swim west to the abandoned house on the islet and inspect the chimney.' },
      { markerId: 919604, labelRu: '3. Акваланг (жёлтая лодка)', labelEn: '3. Scuba Gear (Yellow Boat)', hintRu: 'Забери снаряжение для дайвинга с жёлтой лодки под флагом США.', hintEn: 'Pick up scuba diving gear from the yellow boat flying a US flag.' },
      { markerId: 918568, labelRu: '4. Корабль-призрак (под водой)', labelEn: '4. Ghost Ship Finale', hintRu: 'Надень акваланг и плыви к восточной точке от маяка — финал загадки.', hintEn: 'Equip scuba gear and head east of the lighthouse for the finale.' },
    ],
  },
  {
    id: 'aliens_max_stats',
    color: '#22c55e',
    badgeRu: 'БОНУС К СТАТАМ · 2 ШАГА',
    badgeEn: 'MAX ALL STATS · 2 STEPS',
    titleRu: 'Пасхалка с пришельцами (+Макс. всех статов)',
    titleEn: 'Alien Conspiracy Easter Egg (+All Max Stats)',
    rewardRu: 'Перманентный буст максимума ВСЕХ характеристик персонажа!',
    rewardEn: 'Permanent boost to ALL character max stats!',
    rulesRu: 'Первая точка активируется только ночью около 02:00. Без активации 1-й точки подземная база на шаге 2 не откроется.',
    rulesEn: 'Step 1 triggers around 02:00 AM. You must trigger Step 1 before the underground base at Step 2 opens.',
    steps: [
      { markerId: 917832, labelRu: '1. Брошенная машина и НЛО (02:00)', labelEn: '1. Abandoned Car & UFO (02:00)', hintRu: 'Около 02:00 ночи найди брошенную машину, иди по дороге к НЛО и поговори с женщиной.', hintEn: 'Around 02:00 AM find the abandoned car, walk down the road to the UFO, and talk to the woman.' },
      { markerId: 917793, labelRu: '2. Секретная подземная база', labelEn: '2. Secret Underground Base', hintRu: 'Проникни на подземную базу и пройди по тоннелю за останками пришельца.', hintEn: 'Infiltrate the secret underground base and follow the tunnel to the alien remains.' },
    ],
  },
  {
    id: 'pet_sematary',
    color: '#a855f7',
    badgeRu: 'СЕКРЕТНОЕ ТАТУ · 3 ШАГА',
    badgeEn: 'SECRET TATTOO · 3 STEPS',
    titleRu: 'Кладбище домашних животных → Тату «Зомби-олень»',
    titleEn: 'Pet Sematary → Zombie Deer Tattoo',
    rewardRu: 'Секретная татуировка «Зомби-олень» + закрытие скрытой точки интереса',
    rewardEn: 'Secret "Zombie Deer" tattoo + hidden POI completion',
    rulesRu: 'Нужно найти чёрную призрачную кошку в ОБЕИХ точках, только после этого откроется дверь запертого здания.',
    rulesEn: 'Find the ghostly black cat at BOTH locations first to unlock the sealed building door.',
    steps: [
      { markerId: 918745, labelRu: '1. Призрачная кошка (точка 1)', labelEn: '1. Ghost Cat (Spot 1)', hintRu: 'Найди чёрную призрачную кошку — она исчезнет, оставив след.', hintEn: 'Find the ghostly black cat at spot 1.' },
      { markerId: 918746, labelRu: '2. Призрачная кошка (точка 2)', labelEn: '2. Ghost Cat (Spot 2)', hintRu: 'Посети вторую точку появления призрачной кошки.', hintEn: 'Visit the second ghost cat apparition spot.' },
      { markerId: 918747, labelRu: '3. Секретное здание (Тату)', labelEn: '3. Unlocked Building (Tattoo)', hintRu: 'Отправляйся к ранее запертому зданию к северо-востоку от лавки наживок и забери тату.', hintEn: 'Enter the newly unlocked building NE of the bait shop to claim the Zombie Deer tattoo.' },
    ],
  },
  {
    id: 'glider_mystery',
    color: '#f97316',
    badgeRu: 'РАССЛЕДОВАНИЕ · 4 ВЫШКИ',
    badgeEn: 'INVESTIGATION · 4 TOWERS',
    titleRu: 'Тайна планера и 4 пожарных вышек',
    titleEn: 'Glider Mystery & 4 Lookout Towers',
    rewardRu: 'Полная история паранормального инцидента в округе Ломоско + журналы смотрителей',
    rewardEn: 'Full paranormal lookout mystery lore + ranger logs',
    steps: [
      { markerId: 920317, labelRu: '1. Вышка Стоун-Маунтин', labelEn: '1. Stone Mountain Lookout', hintRu: 'Изучи журналы смотрителей о паранормальном инциденте.', hintEn: 'Inspect ranger journals mentioning paranormal activity.' },
      { markerId: 920318, labelRu: '2. Вышка Лумо', labelEn: '2. Lumo Lookout Tower', hintRu: 'Осмотри сгоревшую вышку Лумо.', hintEn: 'Inspect the burned Lumo lookout tower.' },
      { markerId: 920436, labelRu: '3. Вышка на развороте', labelEn: '3. Turnaround Lookout Tower', hintRu: 'Проверь третью пожарную сторожевую вышку.', hintEn: 'Check the third fire lookout tower.' },
      { markerId: 920437, labelRu: '4. Башня заброшенного завода', labelEn: '4. Abandoned Factory Tower', hintRu: 'Поднимись к стулу-наблюдателю — отсюда просматриваются все 4 вышки.', hintEn: 'Climb to the observation chair overlooking all four lookout towers.' },
    ],
  },
  {
    id: 'dexter_series',
    color: '#ef4444',
    badgeRu: 'СЕРИЯ ОТСЫЛОК · 3 ТОЧКИ',
    badgeEn: 'EASTER EGG SERIES · 3 SPOTS',
    titleRu: 'Пасхалка «Декстер» (квартира, комната убийств, катер)',
    titleEn: 'Dexter Easter Egg Trilogy',
    rewardRu: 'Все 3 культовые локации из сериала «Декстер» в Вайс-Сити и Кей-Ланто',
    rewardEn: 'All 3 iconic Dexter locations across Vice City & Key Lento',
    steps: [
      { markerId: 917889, labelRu: '1. Квартира Декстера', labelEn: "1. Dexter's Apartment", hintRu: 'Север острова Вашингтон — знаменитый дом у воды.', hintEn: 'North Washington Island — iconic waterfront apartment.' },
      { markerId: 918229, labelRu: '2. Комната убийств (Кей-Ланто)', labelEn: '2. Kill Room (Key Lento)', hintRu: 'Вломись в прибрежный гараж на юге Кей-Ланто, обтянутый плёнкой.', hintEn: 'Break into the plastic-wrapped coastal kill room garage in South Key Lento.' },
      { markerId: 918653, labelRu: '3. Катер «Кусочек жизни»', labelEn: '3. "Slice of Life" Boat', hintRu: 'Осмотри катер в канале к западу от апартаментов «Тринити».', hintEn: 'Spot the "Slice of Life" boat moored west of Trinity Apartments.' },
    ],
  },
  {
    id: 'scarface_manana',
    color: '#ec4899',
    badgeRu: 'РЕДКОЕ АВТО · 2 ШАГА',
    badgeEn: 'RARE CAR · 2 STEPS',
    titleRu: 'Пасхалка «Лицо со шрамом» → Cherry Mañana',
    titleEn: 'Scarface Easter Egg → Cherry Mañana',
    rewardRu: 'Эксклюзивная красная Cherry Mañana + уникальный лут в багажнике',
    rewardEn: 'Exclusive red Cherry Mañana + special trunk loot',
    steps: [
      { markerId: 918906, labelRu: '1. Мотель за отелем Atlantic', labelEn: '1. Motel behind Atlantic Hotel', hintRu: 'Поднимись на 2 пролёта за уличным кафе справа от Atlantic и постучи в первую дверь справа.', hintEn: 'Climb 2 flights behind the cafe right of Atlantic Hotel and interact with the first door on the right.' },
      { markerId: 920235, labelRu: '2. Cherry Mañana у причала', labelEn: '2. Cherry Mañana at Pier', hintRu: 'После сцены в мотеле поезжай к причалу, найди красную Cherry Mañana и взломай багажник.', hintEn: 'Head to the pier after triggering the motel scene, find the red Cherry Mañana and crack its trunk.' },
    ],
  },
  {
    id: 'mutant_crab',
    color: '#fb923c',
    badgeRu: 'СЕКРЕТНЫЙ БОСС + ПУШКА · 2 ШАГА',
    badgeEn: 'SECRET BOSS + WEAPON · 2 STEPS',
    titleRu: 'Эксперимент с крабами → Босс Краб Каркинос',
    titleEn: 'Mutant Crab Lab → Karkinos Crab Boss',
    rewardRu: 'Уникальное оружие, наличные + охота на легендарного краба Каркиноса',
    rewardEn: 'Unique weapon, cash safe + legendary Karkinos Crab hunt',
    steps: [
      { markerId: 917867, labelRu: '1. Лаборатория в Пеликан-Вэлли', labelEn: '1. Pelican Valley Crab Lab', hintRu: 'Включи рубильник снаружи дома, изучи ПК и 4 подсказки в спальне, чтобы открыть сейф.', hintEn: 'Flip the outside breaker, check the PC & 4 bedroom clues to crack the safe & grab the unique weapon.' },
      { markerId: 920298, labelRu: '2. Охота на Краба Каркиноса', labelEn: '2. Hunt Karkinos Crab', hintRu: 'После лаборатории отправляйся на побережье на охоту за мутировавшим боссом-крабом.', hintEn: 'After completing the lab puzzle, hunt the mutated Karkinos Crab on the coast.' },
    ],
  },
  {
    id: 'red_hulk',
    color: '#dc2626',
    badgeRu: '+МАКС. ВЫНОСЛИВОСТЬ · 2 ШАГА',
    badgeEn: '+MAX STAMINA · 2 STEPS',
    titleRu: 'Чудаки и прочие: Красный Халк (Кайл)',
    titleEn: 'Strangers & Freaks: Red Hulk (Kyle)',
    rewardRu: 'Перманентный буст максимума выносливости (+Max Stamina) + секретный финал',
    rewardEn: 'Permanent Max Stamina upgrade + secret finale encounter',
    rulesRu: 'Во 2-м задании съешь мутировавшую клубнику Кайла (+выносливость). Чтобы открыть 3-й шаг — пощади корову и оставь Кайла в живых!',
    rulesEn: 'Eat Kyle’s mutated strawberry in mission 2 for +Max Stamina. Spare the cow & keep Kyle alive to unlock step 2!',
    steps: [
      { markerId: 918038, labelRu: '1. Старт цепочки Кайла', labelEn: '1. Start Kyle Questline', hintRu: 'Найди объявление в 1-й главе и пройди задания с мутировавшей клубникой.', hintEn: 'Find the flyer in Ch. 1 and complete Kyle’s mutated strawberry missions.' },
      { markerId: 919532, labelRu: '2. Финал Красного Халка (Миссия 3)', labelEn: '2. Red Hulk Finale (Mission 3)', hintRu: 'Если оставил Кайла и корову в живых — заезжай посмотреть продолжение истории.', hintEn: 'If you spared Kyle and the cow, visit here for the hilarious follow-up.' },
    ],
  },
  {
    id: 'fireworks_eagle',
    color: '#3b82f6',
    badgeRu: 'СЕКРЕТНАЯ КАТ-СЦЕНА · 2 ШАГА',
    badgeEn: 'SECRET CUTSCENE · 2 STEPS',
    titleRu: 'Пасхалка с флагом, орланом и фейерверком',
    titleEn: 'Flag, Bald Eagle & Fireworks Easter Egg',
    rewardRu: 'Секретная патриотическая кат-сцена с фейерверком над горой',
    rewardEn: 'Secret mountaintop fireworks cutscene',
    steps: [
      { markerId: 920247, labelRu: '1. Забрать флаг у прохожего', labelEn: '1. Take Flag from NPC', hintRu: 'Найди поблизости прохожего с флагом и забери флаг у него.', hintEn: 'Find the nearby pedestrian carrying a flag and take it.' },
      { markerId: 920248, labelRu: '2. Гнездо орлана на вершине', labelEn: '2. Eagle Nest at Summit', hintRu: 'Отнеси флаг на вершину горы и положи в гнездо белоголового орлана.', hintEn: 'Bring the flag to the bald eagle nest at the mountain summit.' },
    ],
  },
];

export function resolveQuestSteps(
  quest: QuestChainDef,
  mapData: MapDataPayload | null,
  vehData: VehiclesCatalogPayload | null
): ResolvedQuestStep[] {
  if (!mapData) return [];
  const markerById = new Map<number, RawMarkerTuple>();
  for (const m of mapData.markers) markerById.set(m[0], m);

  const curatedById = new Map<string, VehicleEntry>();
  const codeByStr = new Map<string, GarageCodeEntry>();
  if (vehData) {
    for (const v of vehData.curated) curatedById.set(v.id, v);
    for (const c of vehData.codes) codeByStr.set(c.code, c);
  }

  const out: ResolvedQuestStep[] = [];
  quest.steps.forEach((s) => {
    if (s.markerId !== undefined) {
      const mk = markerById.get(s.markerId);
      if (!mk) return;
      out.push({
        index: out.length,
        storeId: `m_${mk[0]}`,
        lat: mk[2],
        lng: mk[3],
        titleRu: s.labelRu || mk[5] || mk[4],
        titleEn: s.labelEn || mk[4] || mk[5],
        hintRu: s.hintRu,
        hintEn: s.hintEn,
        descRu: mk[7] || s.hintRu,
        descEn: mk[6] || s.hintEn,
        marker: mk,
      });
    } else if (s.curatedId) {
      const v = curatedById.get(s.curatedId);
      if (!v) return;
      out.push({
        index: out.length,
        storeId: `v_${v.id}`,
        lat: v.lat,
        lng: v.lng,
        titleRu: s.labelRu || v.name,
        titleEn: s.labelEn || v.name,
        hintRu: s.hintRu,
        hintEn: s.hintEn,
        descRu: v.descRu || s.hintRu,
        descEn: v.descEn || s.hintEn,
        code: v.code,
        curated: v,
      });
    } else if (s.code) {
      const c = codeByStr.get(s.code);
      if (!c) return;
      out.push({
        index: out.length,
        storeId: `c_${c.code}`,
        lat: c.lat,
        lng: c.lng,
        titleRu: s.labelRu || c.titleRu,
        titleEn: s.labelEn || c.titleEn,
        hintRu: s.hintRu,
        hintEn: s.hintEn,
        descRu: c.whereRu || s.hintRu,
        descEn: c.whereEn || s.hintEn,
        code: c.code,
        codeEntry: c,
      });
    }
  });
  return out;
}

export function findQuestMatchForStoreId(storeId: string): { quest: QuestChainDef; stepNumber: number } | null {
  for (const q of QUEST_CHAINS) {
    for (let i = 0; i < q.steps.length; i++) {
      const st = q.steps[i];
      const sid =
        st.markerId !== undefined
          ? `m_${st.markerId}`
          : st.curatedId
            ? `v_${st.curatedId}`
            : st.code
              ? `c_${st.code}`
              : '';
      if (sid === storeId) {
        return { quest: q, stepNumber: i + 1 };
      }
    }
  }
  return null;
}
