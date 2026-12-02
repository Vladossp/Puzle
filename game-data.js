window.GAME_DATA = {
  version: 2,
  balance: {
    boardSize: 7,
    movesPerBattle: 19,
    maxCascadesPerMove: 10,
    campaignDailyLimit: 0,
    arcadeDailyRuns: 3,
    bossPhaseThreshold: 0.5,
    energyCap: 5,
    energyRegenMs: 60 * 60 * 1000,
    raidPassesPerAd: 1,
    arcadeRewardMultiplier: 0.3,
    raidDamageCap: 0.10,
    hydroProductionMs: 45 * 60 * 1000,
    hydroProductionFood: 7,
    rewardedAdsPerDay: 2,
    rewardedAdScrap: 25,
    dailyLogin: { coins: 100, scrap: 25 },
    startingResources: { scrap: 155, food: 130, alloy: 72, coins: 180 }
  },
  tiles: {
    ammo: { name: "Боеприпасы", icon: "🎯", css: "ammo", reward: null },
    scrap: { name: "Детали", icon: "⚙️", css: "scrap", reward: "scrap" },
    food: { name: "Провизия", icon: "🥫", css: "food", reward: "food" },
    alloy: { name: "Сплав", icon: "⬡", css: "alloy", reward: "alloy" },
    energy: { name: "Энергоячейки", icon: "🔋", css: "energy", reward: "energy" }
  },
  buildings: [
    { id: "hq", name: "Штаб", icon: "⌂", description: "Укрепляет командование: расширяет запас энергии и повышает урон отряда на 6% за уровень.", baseCost: { scrap: 95, food: 55, alloy: 22 }, costScale: 1.58 },
    { id: "workshop", name: "Мастерская", icon: "⚒", description: "Совершенствует снаряжение и повышает урон боеприпасов.", baseCost: { scrap: 75, food: 35, alloy: 27 }, costScale: 1.53 },
    { id: "hydro", name: "Гидропоника", icon: "♧", description: "Производит провизию даже пока тебя нет в игре.", baseCost: { scrap: 65, food: 45, alloy: 18 }, costScale: 1.5 },
    { id: "depot", name: "Склад", icon: "▣", description: "Увеличивает количество материалов, получаемых за совпадения, на 7% за уровень.", baseCost: { scrap: 85, food: 40, alloy: 24 }, costScale: 1.55 }
  ],
  heroes: [
    { id: "rhea", name: "Рея", role: "Штурмовик", icon: "🛡️", rarity: "ЭПИЧЕСКИЙ БОЕЦ", passive: "Наносит на 12% больше урона, бонус растёт с уровнем. Навык: прицельный удар.", unlockCost: 0 },
    { id: "mika", name: "Мика", role: "Собиратель", icon: "🧰", rarity: "РЕДКИЙ БОЕЦ", passive: "Получает на 15% больше ресурсов, бонус растёт с уровнем. Навык: полевой разбор.", unlockCost: 320 },
    { id: "sana", name: "Сана", role: "Медик", icon: "🩺", rarity: "РЕДКИЙ БОЕЦ", passive: "Продлевает вылазку. Навык: +3 хода, бонус растёт с уровнем.", unlockCost: 420 }
  ],
  enemies: [
    { name: "Заражённый бродяга", subtitle: "Медленный, но упорный противник", icon: "🧟" },
    { name: "Стая мародёров", subtitle: "Опасность на узких улицах", icon: "☠️" },
    { name: "Потерянный дозор", subtitle: "Бывшие охранники периметра", icon: "🪖" },
    { name: "Тяжёлый заражённый", subtitle: "Крепкая цель, требующая точных ударов", icon: "🧟‍♂️" },
    { name: "Вожак стаи", subtitle: "Особо опасная цель сектора", icon: "👹" },
    { name: "Сборщик металла", subtitle: "Вооружённый мародёр с самодельной бронёй", icon: "🔩" },
    { name: "Ночной охотник", subtitle: "Быстрый противник с неожиданными атаками", icon: "🐺" },
    { name: "Разрушитель", subtitle: "Противник с усиленной защитой", icon: "🦾" },
    { name: "Заражённый громила", subtitle: "Большая угроза для маленького отряда", icon: "🧟" },
    { name: "Смотритель квартала", subtitle: "Командир вражеской группы", icon: "👹" }
  ],
  missions: [
    { id: "win", title: "Разведка периметра", description: "Успешно завершите два рейда.", target: 2, rewardText: "100 жетонов · 35 деталей", reward: { coins: 100, scrap: 35 } },
    { id: "match", title: "Разбор завалов", description: "Соберите 20 комбинаций за рейды.", target: 20, rewardText: "30 сплава · 55 провизии", reward: { alloy: 30, food: 55 } },
    { id: "upgrade", title: "Укрепить периметр", description: "Улучшите любую постройку один раз.", target: 1, rewardText: "110 жетонов · 30 деталей", reward: { coins: 110, scrap: 30 } },
    { id: "special", title: "Тактический заряд", description: "Активируйте три специальные фишки.", target: 3, rewardText: "35 сплава · 75 жетонов", reward: { alloy: 35, coins: 75 } },
    { id: "combo", title: "Цепная реакция", description: "Вызовите две цепочки каскадных совпадений.", target: 2, rewardText: "65 провизии · 90 жетонов", reward: { food: 65, coins: 90 } }
  ],
  equipment: [
    {id:"rifle",name:"Карабин «Страж»",slot:"Оружие",rarity:"Редкое",icon:"⌁",bonus:0.08,cost:{scrap:90,alloy:18},blueprintCost:2,craftMs:3600000,description:"+8% урона в рейдах"},
    {id:"vest",name:"Бронежилет дозорного",slot:"Броня",rarity:"Обычное",icon:"▣",bonus:0.04,cost:{scrap:65,food:25},blueprintCost:1,craftMs:2700000,description:"Защитное снаряжение"},
    {id:"scope",name:"Оптический прицел",slot:"Модуль",rarity:"Эпическое",icon:"◎",bonus:0.12,cost:{scrap:130,alloy:35},blueprintCost:4,craftMs:21600000,description:"+12% урона особых комбинаций"},
    {id:"medkit",name:"Тактическая аптечка",slot:"Модуль",rarity:"Редкое",icon:"+",bonus:0.06,cost:{food:100,alloy:15},blueprintCost:3,craftMs:10800000,description:"Медицинский комплект"}
  ],
  modifiers: [
    {id:"fog",name:"Густой туман",description:"На 2 хода меньше",moves:-2,hp:1,reward:1.12},
    {id:"armored",name:"Бронированная цель",description:"Противник прочнее на 18%",moves:0,hp:1.18,reward:1.2},
    {id:"supply",name:"Окно снабжения",description:"Дополнительные припасы за рейд",moves:0,hp:1,reward:1.25}
  ],
  seasonGoals: [
    {id:"wins5",target:5,reward:{coins:100,scrap:80}},
    {id:"wins10",target:10,reward:{alloy:60,coins:150}},
    {id:"wins20",target:20,reward:{alloy:100,coins:250}}
  ],
  expeditions: [
    {id:"outskirts",name:"Заросшие окраины",danger:"Низкая",requirement:3,durationMs:7200000,blueprints:1,reward:{scrap:75,food:35,coins:30},description:"Осмотрите заброшенные склады."},
    {id:"station",name:"Старая станция",danger:"Средняя",requirement:8,durationMs:14400000,blueprints:2,reward:{scrap:100,alloy:25,coins:55},description:"Обыщите вагоны и тоннели."},
    {id:"hospital",name:"Городская клиника",danger:"Средняя",requirement:14,durationMs:14400000,artifacts:1,reward:{food:110,alloy:35,coins:70},description:"Найдите медикаменты и материалы."},
    {id:"reactor",name:"Энергоблок",danger:"Высокая",requirement:20,durationMs:21600000,blueprints:3,reward:{scrap:150,alloy:55,coins:90},description:"Заберите энергоячейки."},
    {id:"nest",name:"Гнездо заражённых",danger:"Критическая",requirement:27,durationMs:28800000,blueprints:4,artifacts:2,reward:{scrap:220,food:140,alloy:85,coins:130},description:"Уничтожьте логово заражённых."}
  ],
  residents: [
    {id:"engineer",name:"Илья",role:"Инженер",icon:"⚒",cost:0,building:"workshop",effect:"+5% урона от мастерской"},
    {id:"farmer",name:"Вера",role:"Агроном",icon:"♧",cost:260,building:"hydro",effect:"+10% провизии от гидропоники"},
    {id:"quartermaster",name:"Борис",role:"Снабженец",icon:"▣",cost:340,building:"depot",effect:"+6% добычи ресурсов"},
    {id:"scout",name:"Лика",role:"Разведчица",icon:"⌖",cost:420,building:"hq",effect:"+5% жетонов за рейды"}
  ],
  regions: [
    {id:"outskirts",name:"Заросшие окраины",sector:1,icon:"♧",description:"Первые склады и тихие улицы.",reward:{scrap:90,food:55,coins:40}},
    {id:"station",name:"Старая станция",sector:6,icon:"▤",description:"Тоннели, вагоны и банды мародёров.",reward:{scrap:120,alloy:35,coins:65}},
    {id:"clinic",name:"Медицинский квартал",sector:11,icon:"✚",description:"Редкие медикаменты и лабораторные материалы.",reward:{food:150,alloy:45,coins:80}},
    {id:"industrial",name:"Промышленная зона",sector:16,icon:"⚒",description:"Тяжёлые цеха и опасные механизмы.",reward:{scrap:190,alloy:65,coins:100}},
    {id:"reactor",name:"Энергетический узел",sector:21,icon:"ϟ",description:"Нестабильные реакторы и заражённые охранники.",reward:{alloy:90,food:120,coins:130}},
    {id:"nest",name:"Эпицентр заражения",sector:26,icon:"☣",description:"Последний путь к источнику катастрофы.",reward:{scrap:260,alloy:120,coins:180}}
  ],
  radioSignals: [
    {id:"survivors",title:"Сигнал выживших",icon:"⌁",text:"Из разрушенного дома просят о помощи.",choices:[{id:"help",label:"Отправить припасы",cost:{food:25},reward:{coins:95,alloy:12},text:"Выжившие поделились координатами тайника."},{id:"ignore",label:"Не рисковать",reward:{scrap:20},text:"Вы сохранили припасы, но сигнал затих."}]},
    {id:"convoy",title:"Брошенный конвой",icon:"▣",text:"На трассе обнаружен грузовик с запертым контейнером.",choices:[{id:"force",label:"Вскрыть контейнер",cost:{scrap:20},reward:{alloy:35,coins:45},text:"Внутри оказались полезные детали."},{id:"careful",label:"Осмотреть обочину",reward:{food:35},text:"Вы нашли нетронутый ящик с провизией."}]},
    {id:"merchant",title:"Странствующий торговец",icon:"◆",text:"Торговец предлагает обменять детали на редкий сплав.",choices:[{id:"trade",label:"Обменять 45 деталей",cost:{scrap:45},reward:{alloy:45},text:"Сделка прошла успешно."},{id:"decline",label:"Отказаться",reward:{coins:25},text:"Торговец оставил небольшую плату за информацию."}]},
    {id:"ambush",title:"Подозрительная тишина",icon:"⚠",text:"Разведчики заметили движение возле старого склада.",choices:[{id:"scout",label:"Проверить место",cost:{food:15},reward:{scrap:75,coins:35},text:"Засада оказалась ловушкой мародёров — добыча ваша."},{id:"retreat",label:"Отступить",reward:{food:15},text:"Осторожность сохранила отряд."}]}
  ],
  globalOperation: {id:"signal-restoration",title:"Восстановление дальней связи",target:2500,reward:{coins:250,alloy:100,artifacts:2}},
  heroSkillTrees: {
    rhea:[{name:"Меткий выстрел",description:"+3% урона за уровень"},{name:"Тактический прицел",description:"+5% урона боссам"},{name:"Последний патрон",description:"+1 ход в рейде"}],
    mika:[{name:"Быстрый разбор",description:"+4% добычи ресурсов"},{name:"Ценные находки",description:"+5% жетонов"},{name:"Запасливость",description:"+10% наград экспедиций"}],
    sana:[{name:"Первая помощь",description:"+1 дополнительный ход"},{name:"Полевой набор",description:"+5% провизии"},{name:"Боевой стимулятор",description:"+3% урона отряду"}]
  },
  achievements: [
    { id: "first_blood", title: "Первый успех", description: "Одержите первую победу в кампании.", target: 1, rewardText: "50 жетонов", reward: { coins: 50 } },
    { id: "salvager", title: "Мастер разбора", description: "Соберите 100 комбинаций за всё время.", target: 100, rewardText: "40 сплава · 80 жетонов", reward: { alloy: 40, coins: 80 } },
    { id: "sector_30", title: "За последней стеной", description: "Завершите все 30 секторов кампании.", target: 1, rewardText: "200 жетонов · 50 деталей", reward: { coins: 200, scrap: 50 } },
    { id: "star_hunter", title: "Охотник за звёздами", description: "Заработайте 25 звёзд в кампании.", target: 25, rewardText: "100 жетонов · 40 сплава", reward: { coins: 100, alloy: 40 } },
    { id: "arcade_veteran", title: "Последний защитник", description: "Продержитесь не меньше 10 волн в аркаде.", target: 10, rewardText: "150 жетонов · 50 сплава", reward: { coins: 150, alloy: 50 } }
  ]
};