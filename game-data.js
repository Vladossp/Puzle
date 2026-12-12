window.GAME_DATA = {
  version: 2,
  balance: {
    boardSize: 7,
    movesPerBattle: 22,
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
    bonusAdsPerDay: 3,
    rewardedAdScrap: 25,
    dailyLogin: { coins: 100, scrap: 25 },
    dailyChest: { wins: 3, reward: { alloy: 40, coins: 90, blueprints: 1 } },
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
    { id: "sana", name: "Сана", role: "Медик", icon: "🩺", rarity: "РЕДКИЙ БОЕЦ", passive: "Продлевает вылазку. Навык: +3 хода, бонус растёт с уровнем.", unlockCost: 420 },
    { id: "tara", name: "Тара", role: "Техник", icon: "🔧", rarity: "ЭПИЧЕСКИЙ БОЕЦ", passive: "Особые фишки наносят на 15% больше урона. Навык: осколочный заряд.", unlockCost: 360 }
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
    {id:"rifle",name:"Карабин «Страж»",slot:"Оружие",rarity:"Редкое",icon:"⌁",bonus:0.08,cost:{scrap:180,alloy:35},blueprintCost:2,craftMs:3600000,description:"+8% урона в рейдах"},
    {id:"vest",name:"Бронежилет дозорного",slot:"Броня",rarity:"Обычное",icon:"▣",bonus:0.04,cost:{scrap:130,food:45},blueprintCost:1,craftMs:2700000,description:"Защитное снаряжение"},
    {id:"scope",name:"Оптический прицел",slot:"Модуль",rarity:"Эпическое",icon:"◎",bonus:0.12,cost:{scrap:260,alloy:70},blueprintCost:4,craftMs:21600000,description:"+12% урона особых комбинаций"},
    {id:"medkit",name:"Тактическая аптечка",slot:"Модуль",rarity:"Редкое",icon:"+",bonus:0.06,cost:{food:200,alloy:30},blueprintCost:3,craftMs:10800000,description:"Медицинский комплект"}
  ],
  modifiers: [
    {id:"fog",name:"Густой туман",description:"На 1 ход меньше",moves:-1,hp:1,reward:1.12},
    {id:"armored",name:"Бронированная цель",description:"Противник прочнее на 18%",moves:0,hp:1.18,reward:1.2},
    {id:"supply",name:"Окно снабжения",description:"Дополнительные припасы за рейд",moves:0,hp:1,reward:1.25}
  ],
  defenseSectors: [
    { id: "north", name: "Северные ворота", icon: "⌖", risk: 0, rewardMult: 1.0, desc: "Обычная угроза." },
    { id: "east", name: "Восточный периметр", icon: "⚠", risk: -12, rewardMult: 1.6, desc: "Сложнее, но добыча богаче." },
    { id: "west", name: "Западные склады", icon: "✦", risk: -20, rewardMult: 2.4, desc: "Опасно: крупный приз." }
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
  secretShelters: [{"id":"metro-hideout","name":"Тихая станция","sector":4,"icon":"⌖","description":"За аварийной дверью сохранился небольшой склад и следы прежнего дозора.","reward":{"scrap":75,"food":35,"coins":35},"blueprints":1},{"id":"clinic-basement","name":"Подвал клиники","sector":10,"icon":"✚","description":"Медики успели спрятать инструменты и часть документации.","reward":{"food":85,"alloy":25,"coins":40},"blueprints":1},{"id":"factory-bunker","name":"Цеховой бункер","sector":16,"icon":"⚒","description":"Рабочие укрепили подземное помещение перед последней сменой.","reward":{"scrap":110,"alloy":45,"coins":50},"blueprints":2},{"id":"water-station","name":"Водный пункт","sector":22,"icon":"♧","description":"В старом насосном узле осталось оборудование для выживших.","reward":{"food":130,"alloy":55,"coins":60},"artifacts":1},{"id":"zero-shelter","name":"Убежище «Ноль»","sector":28,"icon":"✦","description":"Запечатанный объект хранит записи о первых днях катастрофы.","reward":{"scrap":160,"food":120,"alloy":70,"coins":90},"blueprints":2,"artifacts":1}],
  caravanOffers: [{"id":"scrap-for-food","name":"Детали за провизию","description":"Отдайте 65 провизии — получите 95 деталей.","cost":{"food":65},"reward":{"scrap":95}},{"id":"food-for-parts","name":"Полевой паёк","description":"Отдайте 70 деталей — получите 100 провизии.","cost":{"scrap":70},"reward":{"food":100}},{"id":"alloy-trade","name":"Редкий сплав","description":"Небольшая партия сплава для мастерской.","cost":{"scrap":100},"reward":{"alloy":32}},{"id":"blueprint-roll","name":"Техническая документация","description":"Папка чертежей из старого архива.","cost":{"coins":115},"reward":{"blueprints":1}},{"id":"artifact-trade","name":"Карта артефакта","description":"Координаты тайника с редкой находкой.","cost":{"coins":165,"alloy":25},"reward":{"artifacts":1}}],
  storyEvents: [{"id":"story-first-evacuation","sector":3,"title":"Последний автобус","text":"У разрушенного перекрёстка вы находите автобус с несколькими выжившими. Топлива мало, а дорога к убежищу опасна.","choices":[{"id":"escort","label":"Сопроводить автобус","cost":{"food":25},"reward":{"coins":70,"scrap":35},"text":"Автобус добрался до периметра. Несколько семей получили шанс начать заново."},{"id":"mark-route","label":"Оставить безопасный маршрут","reward":{"scrap":55},"text":"Вы отметили путь для следующего отряда. Люди пока остаются в укрытии."}]},{"id":"story-clinic","sector":9,"title":"Запертая клиника","text":"В клинике ещё работает аварийный генератор. За дверью слышны голоса, но коридоры заполнены заражёнными.","choices":[{"id":"save-medics","label":"Вывести медиков","cost":{"food":35,"scrap":20},"reward":{"food":75,"blueprints":1},"text":"Медики добрались до убежища и передали чертежи оборудования."},{"id":"secure-supplies","label":"Забрать медикаменты","reward":{"food":115},"text":"Вы не стали рисковать отрядом и вынесли всё, что удалось найти."}]},{"id":"story-workshop","sector":15,"title":"Мастерская на окраине","text":"Старая мастерская может помочь восстановить связь. Но её оборудование понадобится и самому убежищу.","choices":[{"id":"repair-radio","label":"Восстановить передатчик","cost":{"alloy":18},"reward":{"blueprints":2,"coins":45},"text":"Передатчик снова работает. В эфире появились новые координаты."},{"id":"take-machines","label":"Забрать оборудование","reward":{"scrap":105,"alloy":20},"text":"Оборудование отправлено в мастерскую убежища."}]},{"id":"story-settlement","sector":21,"title":"Посёлок у водонапорной башни","text":"Небольшая группа выживших просит помочь укрепить посёлок. Взамен они готовы поделиться запасами.","choices":[{"id":"fortify","label":"Помочь укрепить стены","cost":{"scrap":55},"reward":{"food":90,"coins":85},"text":"Посёлок стал безопаснее, а жители передали часть припасов."},{"id":"trade","label":"Обменяться припасами","cost":{"food":25},"reward":{"scrap":90,"alloy":18},"text":"Вы обменяли провизию на материалы без долгих обязательств."}]},{"id":"story-origin","sector":27,"title":"Архив нулевого сектора","text":"В глубине заражённой зоны найден архив. В записях может быть ответ о происхождении катастрофы.","choices":[{"id":"preserve","label":"Сохранить архив","cost":{"food":60,"alloy":25},"reward":{"artifacts":1,"coins":120},"text":"Архив доставлен в убежище. Теперь у вас есть важная часть истории катастрофы."},{"id":"extract","label":"Забрать только оборудование","reward":{"scrap":150,"alloy":45},"text":"Вы не стали задерживаться и вынесли наиболее ценные материалы."}]}],
  shelterSpecializations: [{"id":"bastion","name":"Крепость","icon":"▣","description":"+5% урона в рейдах и +8 пунктов к шансу успешной обороны.","bonus":"+5% урона · +8% оборона"},{"id":"quartermaster","name":"Снабженческий узел","icon":"⚒","description":"+8% к ресурсам за совпадения.","bonus":"+8% добыча ресурсов"},{"id":"rangers","name":"Разведцентр","icon":"⌖","description":"+10% к наградам завершённых экспедиций.","bonus":"+10% экспедиции"}],
  globalOperation: {id:"signal-restoration",title:"Восстановление дальней связи",target:2500,reward:{coins:250,alloy:100,artifacts:2}},
  heroSkillTrees: {
    rhea:[{name:"Меткий выстрел",description:"+3% урона за уровень"},{name:"Тактический прицел",description:"+5% урона боссам"},{name:"Последний патрон",description:"+1 ход в рейде"}],
    mika:[{name:"Быстрый разбор",description:"+4% добычи ресурсов"},{name:"Ценные находки",description:"+5% жетонов"},{name:"Запасливость",description:"+10% наград экспедиций"}],
    sana:[{name:"Первая помощь",description:"+1 дополнительный ход"},{name:"Полевой набор",description:"+5% провизии"},{name:"Боевой стимулятор",description:"+3% урона отряду"}],
    tara:[{name:"Взрывная волна",description:"+5% урона особых фишек"},{name:"Капкан",description:"+4% урона отряду"},{name:"Перегрузка",description:"+1 ход в рейде"}]
  },
  achievements: [
    { id: "first_blood", title: "Первый успех", description: "Одержите первую победу в кампании.", target: 1, rewardText: "50 жетонов", reward: { coins: 50 } },
    { id: "salvager", title: "Мастер разбора", description: "Соберите 100 комбинаций за всё время.", target: 100, rewardText: "40 сплава · 80 жетонов", reward: { alloy: 40, coins: 80 } },
    { id: "sector_30", title: "За последней стеной", description: "Завершите все 30 секторов кампании.", target: 1, rewardText: "200 жетонов · 50 деталей", reward: { coins: 200, scrap: 50 } },
    { id: "star_hunter", title: "Охотник за звёздами", description: "Заработайте 25 звёзд в кампании.", target: 25, rewardText: "100 жетонов · 40 сплава", reward: { coins: 100, alloy: 40 } },
    { id: "arcade_veteran", title: "Последний защитник", description: "Продержитесь не меньше 10 волн в аркаде.", target: 10, rewardText: "150 жетонов · 50 сплава", reward: { coins: 150, alloy: 50 } }
  ]
};