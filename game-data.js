/* Единая конфигурация контента и баланса. Игровая логика находится в app.js. */
window.GAME_DATA = Object.freeze({
  version: 1,
  tiles: {
    ammo: { name: "Боеприпасы", icon: "✦", css: "ammo", damage: 8, reward: null },
    scrap: { name: "Металлолом", icon: "⚙", css: "scrap", damage: 2, reward: "scrap" },
    food: { name: "Провизия", icon: "✚", css: "food", damage: 2, reward: "food" },
    alloy: { name: "Сплав", icon: "⬡", css: "alloy", damage: 2, reward: "alloy" },
    energy: { name: "Энергоячейки", icon: "ϟ", css: "energy", damage: 2, reward: "alloy" }
  },
  buildings: [
    { id: "hq", name: "Штаб", icon: "⌂", description: "Координирует вылазки и укрепляет весь отряд.", effect: "Увеличивает общий урон и запас энергии.", baseCost: { scrap: 80, food: 40, alloy: 20 }, costScale: 1.65, bonus: "Урон +6% за уровень" },
    { id: "workshop", name: "Мастерская", icon: "⚒", description: "Настраивает экипировку и боеприпасы.", effect: "Повышает урон от совпадений боеприпасов.", baseCost: { scrap: 110, food: 25, alloy: 30 }, costScale: 1.7, bonus: "Урон боеприпасов +8% за уровень" },
    { id: "hydro", name: "Гидропоника", icon: "❋", description: "Выращивает пищу в замкнутом цикле.", effect: "Периодически пополняет запас провизии.", baseCost: { scrap: 65, food: 20, alloy: 15 }, costScale: 1.7, bonus: "+18 провизии каждые 4 часа за уровень" },
    { id: "depot", name: "Склад", icon: "▣", description: "Сортирует и бережёт найденные запасы.", effect: "Увеличивает ресурсы за комбинации.", baseCost: { scrap: 90, food: 35, alloy: 24 }, costScale: 1.68, bonus: "Добыча ресурсов +7% за уровень" }
  ],
  heroes: [
    { id: "rhea", name: "Рея", role: "Разведчица", icon: "◈", rarity: "Редкая", story: "Знает безопасные маршруты через заражённые кварталы.", passive: "Урон отряда +12% в бою.", unlockCost: 0, power: "damage" },
    { id: "mika", name: "Мика", role: "Инженер", icon: "⚒", rarity: "Особая", story: "Находит детали даже в самых пустых руинах.", passive: "Ресурсы за комбинации +15%.", unlockCost: 480, power: "loot" },
    { id: "sana", name: "Сана", role: "Медик", icon: "✚", rarity: "Особая", story: "Поддерживает отряд, когда силы на исходе.", passive: "Один раз за бой добавляет ходы.", unlockCost: 620, power: "extraMoves" }
  ],
  enemies: [
    { name: "Бродячий заражённый", icon: "☣", subtitle: "Одиночная угроза" },
    { name: "Громила", icon: "♟", subtitle: "Бронированная цель" },
    { name: "Стая у ворот", icon: "☣", subtitle: "Группа заражённых" },
    { name: "Сборщик", icon: "✦", subtitle: "Опасный мародёр" },
    { name: "Альфа заражённых", icon: "☣", subtitle: "Командир сектора" }
  ],
  missions: [
    { id: "win", title: "Первая линия обороны", description: "Завершите один рейд.", target: 1, reward: { coins: 120 }, rewardText: "+120 жетонов" },
    { id: "match", title: "Собрать припасы", description: "Соберите 12 комбинаций на поле.", target: 12, reward: { alloy: 35 }, rewardText: "+35 сплава" },
    { id: "upgrade", title: "Восстановление базы", description: "Улучшите любое здание.", target: 1, reward: { coins: 90 }, rewardText: "+90 жетонов" }
  ],
  balance: {
    boardSize: 7,
    energyCap: 10,
    energyRegenMs: 300000,
    movesPerBattle: 22,
    startingResources: { scrap: 170, food: 130, alloy: 75, coins: 260 },
    rewardedAdsPerDay: 3,
    rewardedAdEnergy: 2,
    rewardedAdScrap: 45,
    dailyLogin: { coins: 100, scrap: 25 },
    hydroProductionMs: 14400000,
    hydroProductionFood: 18
  }
});