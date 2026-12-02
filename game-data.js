window.LAST_OUTPOST_DATA = {
  version: 1,
  tiles: {
    food: { label: "Пайки", short: "Еда", symbol: "🥫", resource: "food", className: "tile-food" },
    scrap: { label: "Металлолом", short: "Лом", symbol: "🔩", resource: "scrap", className: "tile-scrap" },
    parts: { label: "Детали", short: "Дет.", symbol: "⚙️", resource: "parts", className: "tile-parts" },
    medicine: { label: "Медикаменты", short: "Мед.", symbol: "🧪", resource: "medicine", className: "tile-medicine" }
  },
  resources: {
    food: { label: "Пайки", symbol: "🥫" },
    scrap: { label: "Лом", symbol: "🔩" },
    parts: { label: "Детали", symbol: "⚙️" },
    medicine: { label: "Мед.", symbol: "🧪" }
  },
  levels: [
    { id: 1, title: "Тихий переулок", zone: "Окраина", turns: 18, goals: { food: 8, scrap: 8 }, reward: { food: 48, scrap: 42, parts: 8, medicine: 3, xp: 45 }, briefing: "Разберите завал и соберите припасы. Это первая вылазка — не спешите." },
    { id: 2, title: "Старый склад", zone: "Окраина", turns: 19, goals: { food: 10, parts: 8 }, reward: { food: 55, scrap: 35, parts: 14, medicine: 4, xp: 55 }, briefing: "На складе ещё могут остаться полезные детали." },
    { id: 3, title: "Ржавая остановка", zone: "Окраина", turns: 20, goals: { scrap: 12, medicine: 7 }, reward: { food: 42, scrap: 62, parts: 13, medicine: 8, xp: 65 }, briefing: "Соберите металл и медикаменты. Они пригодятся поселению." },
    { id: 4, title: "Радиовышка", zone: "Старый город", turns: 20, goals: { parts: 12, food: 10 }, reward: { food: 62, scrap: 48, parts: 18, medicine: 5, xp: 75 }, briefing: "Старая вышка может снова выйти на связь." },
    { id: 5, title: "Медицинский блок", zone: "Старый город", turns: 21, goals: { medicine: 13, scrap: 11 }, reward: { food: 58, scrap: 55, parts: 17, medicine: 12, xp: 85 }, briefing: "Внутри могли сохраниться аптечки и инструменты." },
    { id: 6, title: "Мост через реку", zone: "Старый город", turns: 22, goals: { food: 13, parts: 13 }, reward: { food: 72, scrap: 62, parts: 21, medicine: 8, xp: 95 }, briefing: "Путь к северному району завален. Нужны припасы и детали." },
    { id: 7, title: "Зелёный квартал", zone: "Северный район", turns: 22, goals: { scrap: 15, medicine: 12 }, reward: { food: 70, scrap: 82, parts: 23, medicine: 13, xp: 105 }, briefing: "Там, где раньше был парк, теперь можно найти ресурсы." },
    { id: 8, title: "Подземный переход", zone: "Северный район", turns: 23, goals: { food: 15, parts: 15 }, reward: { food: 88, scrap: 68, parts: 27, medicine: 10, xp: 115 }, briefing: "Переход ведёт к закрытому техническому тоннелю." },
    { id: 9, title: "Станция связи", zone: "Северный район", turns: 24, goals: { medicine: 15, parts: 15 }, reward: { food: 82, scrap: 75, parts: 31, medicine: 16, xp: 125 }, briefing: "Сигнал становится сильнее. Осталось восстановить передатчик." },
    { id: 10, title: "Промышленная зона", zone: "Промзона", turns: 24, goals: { scrap: 18, food: 16 }, reward: { food: 100, scrap: 96, parts: 30, medicine: 12, xp: 140 }, briefing: "В цехах можно найти всё для серьёзного расширения базы." },
    { id: 11, title: "Северный блокпост", zone: "Промзона", turns: 25, goals: { parts: 18, medicine: 17 }, reward: { food: 110, scrap: 92, parts: 38, medicine: 19, xp: 155 }, briefing: "На блокпосте остались запасы и следы других выживших." },
    { id: 12, title: "Дальний сигнал", zone: "За рекой", turns: 26, goals: { food: 18, scrap: 18, parts: 12 }, reward: { food: 125, scrap: 118, parts: 42, medicine: 20, xp: 175 }, briefing: "Источник сигнала совсем близко. Это только начало большой дороги." }
  ],
  buildings: [
    { id: "command", title: "Штаб", icon: "⌂", description: "Координирует развитие поселения и открывает новые возможности.", effect: "Каждый уровень даёт +2% ко всем наградам вылазок.", costs: [{ food: 45, scrap: 65, parts: 18 }, { food: 70, scrap: 90, parts: 25 }, { food: 105, scrap: 135, parts: 34 }, { food: 150, scrap: 190, parts: 48 }] },
    { id: "farm", title: "Теплица", icon: "♧", description: "Небольшая теплица даёт стабильные запасы еды.", effect: "Каждый уровень даёт +5% к пайкам за вылазки.", costs: [{ food: 30, scrap: 55, parts: 10 }, { food: 55, scrap: 78, parts: 16 }, { food: 80, scrap: 115, parts: 23 }, { food: 115, scrap: 155, parts: 34 }] },
    { id: "workshop", title: "Мастерская", icon: "⚒", description: "Здесь чинят инструменты и разбирают найденные механизмы.", effect: "Каждый уровень даёт +5% к металлолому и деталям.", costs: [{ food: 25, scrap: 65, parts: 12 }, { food: 48, scrap: 88, parts: 18 }, { food: 72, scrap: 125, parts: 27 }, { food: 100, scrap: 170, parts: 38 }] },
    { id: "infirmary", title: "Медпункт", icon: "✚", description: "Помогает команде быстрее восстанавливаться после вылазок.", effect: "Каждый уровень увеличивает запас энергии на 1.", costs: [{ food: 55, scrap: 30, parts: 12, medicine: 8 }, { food: 78, scrap: 45, parts: 18, medicine: 12 }, { food: 112, scrap: 65, parts: 27, medicine: 18 }, { food: 155, scrap: 90, parts: 38, medicine: 25 }] }
  ],
  heroes: [
    { id: "mara", name: "Мара", role: "Разведчица", symbol: "🧭", description: "Знает безопасные маршруты и помогает возвращаться с большим количеством припасов.", skill: "+3% к наградам за каждый уровень героя.", startLevel: 1, unlocked: true },
    { id: "nikolai", name: "Николай", role: "Механик", symbol: "🛠️", description: "Может найти применение даже самым бесполезным обломкам.", skill: "Бонус к деталям и металлолому.", unlockAt: 4 },
    { id: "taya", name: "Тая", role: "Медик", symbol: "🩺", description: "Следит за здоровьем команды и запасами аптечек.", skill: "Бонус к медикаментам и восстановлению.", unlockAt: 8 }
  ],
  dailyTasks: [
    { id: "wins", title: "На разведку", description: "Завершите 2 вылазки.", icon: "🧭", target: 2, reward: { food: 35, scrap: 20 } },
    { id: "tiles", title: "Сбор припасов", description: "Соберите 45 любых ресурсов на поле.", icon: "📦", target: 45, reward: { food: 45, parts: 8 } },
    { id: "upgrades", title: "Работа над базой", description: "Улучшите любое здание 1 раз.", icon: "🔧", target: 1, reward: { scrap: 40, medicine: 8 } }
  ],
  energy: { max: 5, regenMinutes: 18, rewardedRestore: 2, rewardedDailyLimit: 3, supplyDailyLimit: 2 }
};