(() => {
  "use strict";

  const DATA = window.GAME_DATA;
  const SAVE_KEY = "last-frontier-save-v1";
  const TILE_TYPES = Object.keys(DATA.tiles);
  const BOARD_SIZE = DATA.balance.boardSize;
  const MAX_ADS = DATA.balance.rewardedAdsPerDay;
  const MAX_BONUS_ADS = DATA.balance.bonusAdsPerDay || 3;
  const PLAY_GOALS = [
    { seconds: 180, label: "3 минуты", reward: { coins: 50 } },
    { seconds: 300, label: "5 минут", reward: { scrap: 40 } },
    { seconds: 600, label: "10 минут", reward: { alloy: 30, coins: 80 } }
  ];
  const MAX_DAILY_RAIDS = 0;
  const MAX_ARCADE_RUNS = DATA.balance.arcadeDailyRuns || 3;
  const MAX_CASCADES = DATA.balance.maxCascadesPerMove || 10;
  const $ = (selector, root = document) => root.querySelector(selector);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const number = (n) => Math.max(0, Math.floor(Number(n) || 0));
  const fmt = (n) => number(n).toLocaleString("ru-RU");
  const sfx = (name) => { if (window.SFX) window.SFX.play(name); };

  let state = null;
  let activeTab = "base";
  let selectedLevel = 1;
  let selectedBooster = null;
  let battle = null;
  let toastTimer = null;
  let bridgeInitialized = false;
  let bannerAttempted = false;
  let busy = false;
  let lastWinReward = null;

  function todayKey() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  }

  function dayKeyOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  }

  function updateLoginStreak() {
    const today = todayKey();
    if (state.loginStreak.lastDay === today) return;
    state.loginStreak.count = state.loginStreak.lastDay === dayKeyOffset(-1) ? state.loginStreak.count + 1 : 1;
    state.loginStreak.lastDay = today;
  }

  function offlineGains() {
    const now = Date.now();
    let energy = 0;
    const cap = energyCap();
    if (state.energy.value < cap) {
      const elapsed = Math.max(0, now - state.energy.updatedAt);
      energy = Math.min(cap - state.energy.value, Math.floor(elapsed / DATA.balance.energyRegenMs));
    }
    let food = 0;
    const hydroLevel = number(state.buildings.hydro);
    const hydroResident = residentMultiplier("hydro");
    const elapsed = Math.max(0, now - state.productionAt);
    const cycles = Math.min(24, Math.floor(elapsed / DATA.balance.hydroProductionMs));
    if (cycles > 0) food = Math.floor(cycles * DATA.balance.hydroProductionFood * hydroLevel * hydroResident);
    return { energy, food };
  }

  function createDailyState() {
    return {
      date: todayKey(), adClaims: 0, bonusAdClaims: 0, loginClaimed: false, chestProgress: 0, chestClaimed: false, playSeconds: 0, playClaimed: [],
      quests: Object.fromEntries(DATA.missions.map((mission) => [mission.id, 0])),
      claimed: [], raidsPlayed: 0, arcadeRuns: 0
    };
  }

  function createSpecialGrid() {
    return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
  }

  function createLocks(level) {
    const grid = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(false));
    if (!level) return grid;
    const base = level >= 6 ? Math.min(5, Math.ceil((level - 5) / 5)) : 0;
    const bossBonus = level % 5 === 0 ? 2 : 0;
    let placed = 0;
    const target = Math.min(8, base + bossBonus);
    while (placed < target) {
      const r = Math.floor(Math.random() * BOARD_SIZE);
      const c = Math.floor(Math.random() * BOARD_SIZE);
      if (!grid[r][c]) { grid[r][c] = true; placed += 1; }
    }
    return grid;
  }

  function isLocked(r, c) {
    return !!(battle && battle.locks && battle.locks[r] && battle.locks[r][c]);
  }

  function wait(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }

  function createDefaultSave() {
    const now = Date.now();
    return {
      version: DATA.version,
      updatedAt: now,
      settings: { sound: true },
      loginStreak: { count: 0, lastDay: "" },
      resources: { ...DATA.balance.startingResources },
      raidPasses: 0,
      energy: { value: DATA.balance.energyCap, updatedAt: now },
      campaign: { unlocked: 1, wins: 0, totalMatches: 0, completed: false, stars: {} },
      buildings: { hq: 1, workshop: 1, hydro: 1, depot: 1 },
      heroes: {
        rhea: { unlocked: true, level: 1 },
        mika: { unlocked: false, level: 0 },
        sana: { unlocked: false, level: 0 },
        tara: { unlocked: false, level: 0 }
      },
      activeHero: "rhea",
      daily: createDailyState(),
      arcade: { best: 0, totalWaves: 0, xp: 0 },
      achievements: { claimed: [] },
      armory: { owned: [], equipped: {}, crafting: null, copies: {}, levels: {} }, expeditions: { claimed: [], active: null }, residents: { owned: ["engineer"], assigned: { workshop: "engineer" } }, world: { claimed: [], shelters: [] }, defense: { active: null, wins: 0, lastAt: 0 }, radio: { lastAt: 0, active: null, history: [] }, heroSkills: { rhea: 0, mika: 0, sana: 0 }, prestige: { level: 0 }, globalOperation: { week: "", progress: 0, claimed: false },
      chronicle: { firstSeenAt: now, lastVisitAt: now, sessions: 0, onboardingStep: 0, onboardingCompleted: false },
      caravan: { date: todayKey(), claimed: [] }, story: { seen: [], decisions: [] }, shelter: { specialization: "" },
      collection: { blueprints: 0, artifacts: 0 }, event: { week: "", bossDamage: 0, claimed: false }, season: { claimed: [] },
      productionAt: now,
      firstLaunch: true
    };
  }

  function normalizeSave(raw) {
    const base = createDefaultSave();
    if (!raw || typeof raw !== "object") return base;
    const out = { ...base, ...raw };
    out.version = DATA.version;
    out.updatedAt = number(raw.updatedAt) || Date.now();
    out.resources = { ...base.resources, ...(raw.resources || {}) };
    Object.keys(base.resources).forEach((key) => { out.resources[key] = number(out.resources[key]); });
    out.campaign = { ...base.campaign, ...(raw.campaign || {}) };
    out.campaign.unlocked = clamp(number(out.campaign.unlocked) || 1, 1, 30);
    out.campaign.wins = number(out.campaign.wins);
    out.campaign.totalMatches = number(out.campaign.totalMatches);
    out.campaign.completed = !!(raw.campaign && raw.campaign.completed) || (out.campaign.unlocked >= 30 && out.campaign.wins >= 30);
    out.campaign.stars = { ...((raw.campaign && raw.campaign.stars) || {}) };
    for (let level = 1; level <= 30; level += 1) out.campaign.stars[level] = clamp(number(out.campaign.stars[level]), 0, 3);
    out.buildings = { ...base.buildings, ...(raw.buildings || {}) };
    Object.keys(base.buildings).forEach((key) => { out.buildings[key] = clamp(number(out.buildings[key]) || 1, 1, 8); });
    out.energy = { ...base.energy, ...(raw.energy || {}) };
    out.energy.value = clamp(number(out.energy.value), 0, energyCap(out));
    out.energy.updatedAt = number(out.energy.updatedAt) || Date.now();
    out.heroes = { ...base.heroes, ...(raw.heroes || {}) };
    Object.keys(base.heroes).forEach((key) => {
      const current = raw.heroes && raw.heroes[key] ? raw.heroes[key] : base.heroes[key];
      out.heroes[key] = { unlocked: !!current.unlocked, level: clamp(number(current.level), 0, 10) };
      if (out.heroes[key].unlocked && out.heroes[key].level === 0) out.heroes[key].level = 1;
    });
    if (!out.heroes[out.activeHero] || !out.heroes[out.activeHero].unlocked) out.activeHero = "rhea";
    out.daily = { ...base.daily, ...(raw.daily || {}) };
    out.daily.quests = { ...base.daily.quests, ...((raw.daily && raw.daily.quests) || {}) };
    out.daily.claimed = Array.isArray(out.daily.claimed) ? out.daily.claimed : [];
    out.daily.raidsPlayed = number(out.daily.raidsPlayed);
    out.daily.arcadeRuns = number(out.daily.arcadeRuns);
    out.arcade = { best: number(raw.arcade && raw.arcade.best), totalWaves: number(raw.arcade && raw.arcade.totalWaves), xp: number(raw.arcade && raw.arcade.xp) };
    out.achievements = { claimed: Array.isArray(raw.achievements && raw.achievements.claimed) ? raw.achievements.claimed.filter((id) => DATA.achievements.some((item) => item.id === id)) : [] };
    out.armory = { owned: Array.isArray(raw.armory && raw.armory.owned) ? raw.armory.owned.filter(id => DATA.equipment.some(x => x.id === id)) : [], equipped: { ...((raw.armory && raw.armory.equipped) || {}) }, crafting: raw.armory && raw.armory.crafting && DATA.equipment.some(x => x.id === raw.armory.crafting.id) ? raw.armory.crafting : null, copies: { ...((raw.armory && raw.armory.copies) || {}) }, levels: { ...((raw.armory && raw.armory.levels) || {}) } };
    DATA.equipment.forEach(x => { out.armory.copies[x.id] = Math.max(out.armory.owned.includes(x.id) ? 1 : 0, number(out.armory.copies[x.id])); out.armory.levels[x.id] = clamp(number(out.armory.levels[x.id]), 0, 5); });
    out.residents = { owned: Array.isArray(raw.residents && raw.residents.owned) ? raw.residents.owned.filter(id => DATA.residents.some(x => x.id === id)) : ["engineer"], assigned: { ...((raw.residents && raw.residents.assigned) || { workshop: "engineer" }) } };
    if (!out.residents.owned.length) out.residents.owned = ["engineer"];
    Object.keys(out.residents.assigned).forEach(k => { if (!out.residents.owned.includes(out.residents.assigned[k])) delete out.residents.assigned[k]; });
    out.world = { claimed: Array.isArray(raw.world && raw.world.claimed) ? raw.world.claimed.filter(id => DATA.regions.some(x => x.id === id)) : [], shelters: Array.isArray(raw.world && raw.world.shelters) ? raw.world.shelters.filter(id => DATA.secretShelters.some(x => x.id === id)) : [] };
    out.defense = { active: raw.defense && raw.defense.active && number(raw.defense.active.endsAt) ? raw.defense.active : null, wins: number(raw.defense && raw.defense.wins), lastAt: number(raw.defense && raw.defense.lastAt) };
    out.radio = { lastAt: number(raw.radio && raw.radio.lastAt), active: raw.radio && raw.radio.active && DATA.radioSignals.some(x => x.id === raw.radio.active.id) ? raw.radio.active : null, history: Array.isArray(raw.radio && raw.radio.history) ? raw.radio.history.slice(-10) : [] };
    out.heroSkills = { rhea: clamp(number(raw.heroSkills && raw.heroSkills.rhea),0,3), mika: clamp(number(raw.heroSkills && raw.heroSkills.mika),0,3), sana: clamp(number(raw.heroSkills && raw.heroSkills.sana),0,3) };
    out.prestige = { level: number(raw.prestige && raw.prestige.level) };
    out.globalOperation = { week: String(raw.globalOperation && raw.globalOperation.week || ""), progress: number(raw.globalOperation && raw.globalOperation.progress), claimed: !!(raw.globalOperation && raw.globalOperation.claimed) };
    out.expeditions = { claimed: Array.isArray(raw.expeditions && raw.expeditions.claimed) ? raw.expeditions.claimed : [], active: raw.expeditions && raw.expeditions.active && DATA.expeditions.some(x => x.id === raw.expeditions.active.id) ? raw.expeditions.active : null };
    out.raidPasses = number(raw.raidPasses !== undefined ? raw.raidPasses : raw.daily && raw.daily.raidPasses);
    out.collection = { blueprints: number(raw.collection && raw.collection.blueprints), artifacts: number(raw.collection && raw.collection.artifacts) };
    out.chronicle = { firstSeenAt: number(raw.chronicle && raw.chronicle.firstSeenAt) || out.updatedAt, lastVisitAt: number(raw.chronicle && raw.chronicle.lastVisitAt), sessions: number(raw.chronicle && raw.chronicle.sessions), onboardingStep: clamp(number(raw.chronicle && raw.chronicle.onboardingStep), 0, 2), onboardingCompleted: !!(raw.chronicle && raw.chronicle.onboardingCompleted) };
    out.event = { week: String(raw.event && raw.event.week || ""), bossDamage: number(raw.event && raw.event.bossDamage), claimed: !!(raw.event && raw.event.claimed) };
    out.season = { claimed: Array.isArray(raw.season && raw.season.claimed) ? raw.season.claimed : [] };
    out.caravan = { date: String(raw.caravan && raw.caravan.date || todayKey()), claimed: Array.isArray(raw.caravan && raw.caravan.claimed) ? raw.caravan.claimed.filter(id => DATA.caravanOffers.some(x => x.id === id)) : [] };
    if (out.caravan.date !== todayKey()) out.caravan = { date: todayKey(), claimed: [] };
    out.story = { seen: Array.isArray(raw.story && raw.story.seen) ? raw.story.seen.filter(id => DATA.storyEvents.some(x => x.id === id)) : [], decisions: Array.isArray(raw.story && raw.story.decisions) ? raw.story.decisions.filter(x => DATA.storyEvents.some(e => e.id === x.eventId)).slice(-20) : [] };
    out.shelter = { specialization: DATA.shelterSpecializations.some(x => x.id === (raw.shelter && raw.shelter.specialization)) ? raw.shelter.specialization : "" };
    out.daily.adClaims = number(out.daily.adClaims);
    out.daily.bonusAdClaims = number(out.daily.bonusAdClaims);
    out.daily.chestProgress = number(out.daily.chestProgress);
    out.daily.chestClaimed = !!out.daily.chestClaimed;
    out.daily.playSeconds = number(out.daily.playSeconds);
    out.daily.playClaimed = Array.isArray(out.daily.playClaimed) ? out.daily.playClaimed : [];
    out.daily.loginClaimed = !!out.daily.loginClaimed;
    out.productionAt = number(raw.productionAt) || Date.now();
    out.firstLaunch = !!raw.firstLaunch;
    out.settings = { sound: !(raw.settings && raw.settings.sound === false) };
    out.loginStreak = { count: number(raw.loginStreak && raw.loginStreak.count), lastDay: String((raw.loginStreak && raw.loginStreak.lastDay) || "") };
    if (out.daily.date !== todayKey()) out.daily = createDailyState();
    return out;
  }

  function energyCap(source = state) {
    if (!source) return DATA.balance.energyCap;
    return DATA.balance.energyCap + Math.max(0, number(source.buildings && source.buildings.hq) - 1);
  }

  function syncEnergy() {
    const cap = energyCap();
    if (state.energy.value >= cap) {
      state.energy.value = cap;
      state.energy.updatedAt = Date.now();
      return;
    }
    const now = Date.now();
    const elapsed = Math.max(0, now - state.energy.updatedAt);
    const gained = Math.floor(elapsed / DATA.balance.energyRegenMs);
    if (gained > 0) {
      state.energy.value = Math.min(cap, state.energy.value + gained);
      state.energy.updatedAt += gained * DATA.balance.energyRegenMs;
    }
    if (state.energy.value >= cap) state.energy.updatedAt = now;
  }

  function syncProduction() {
    const now = Date.now();
    const hydroLevel = number(state.buildings.hydro);
    const hydroResident = residentMultiplier("hydro");
    const interval = DATA.balance.hydroProductionMs;
    const elapsed = Math.max(0, now - state.productionAt);
    const elapsedCycles = Math.floor(elapsed / interval);
    const cycles = Math.min(24, elapsedCycles);
    if (cycles > 0) {
      state.resources.food += Math.floor(cycles * DATA.balance.hydroProductionFood * hydroLevel * hydroResident);
      state.productionAt = elapsedCycles > 24
        ? now - (elapsed % interval)
        : state.productionAt + cycles * interval;
      return true;
    }
    return false;
  }

  function readLocalSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? normalizeSave(JSON.parse(raw)) : null;
    } catch (error) {
      console.warn("Local save could not be read", error);
      return null;
    }
  }

  async function readVKSave() {
    const bridge = window.vkBridge;
    if (!bridge || typeof bridge.send !== "function" || !bridgeInitialized) return null;
    try {
      const response = await withTimeout(
        bridge.send("VKWebAppStorageGet", { keys: [SAVE_KEY] }),
        1500,
        null
      );
      if (!response) return null;
      const entry = Array.isArray(response.keys) ? response.keys.find((item) => item.key === SAVE_KEY) : null;
      if (!entry || !entry.value) return null;
      return normalizeSave(JSON.parse(entry.value));
    } catch (error) {
      console.info("VK cloud storage is not available; local save will be used.", error);
      return null;
    }
  }

  function persistLocal() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Local save could not be written", error);
      showToast("Не удалось сохранить данные на устройстве");
    }
  }

  function persistCloud() {
    const bridge = window.vkBridge;
    if (!bridge || typeof bridge.send !== "function" || !bridgeInitialized) return;
    bridge.send("VKWebAppStorageSet", { key: SAVE_KEY, value: JSON.stringify(state) })
      .catch((error) => { console.info("VK cloud save failed; local save is safe.", error); });
  }

  function saveGame() {
    if (!state) return;
    state.updatedAt = Date.now();
    persistLocal();
    persistCloud();
  }

  function withTimeout(promise, milliseconds, fallbackValue) {
    let timeoutId;
    const timeout = new Promise((resolve) => {
      timeoutId = setTimeout(() => resolve(fallbackValue), milliseconds);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
  }

  async function initializeBridge() {
    const bridge = window.vkBridge;
    if (!bridge || typeof bridge.send !== "function") return;
    try {
      const result = await withTimeout(
        bridge.send("VKWebAppInit", {}),
        1500,
        null
      );
      if (!result) {
        console.info("VK Bridge did not respond; starting in standalone mode.");
        return;
      }
      bridgeInitialized = true;
      showBanner();
      if (typeof bridge.subscribe === "function") {
        bridge.subscribe("VKWebAppViewHide", () => { if (window.SFX) window.SFX.suspend(); });
        bridge.subscribe("VKWebAppViewShow", () => { if (window.SFX) window.SFX.resume(); });
      }
    } catch (error) {
      console.info("The game is running outside the VK client.", error);
    }
  }

  async function showBanner() {
    if (bannerAttempted) return;
    bannerAttempted = true;
    const bridge = window.vkBridge;
    if (!bridge || !bridgeInitialized) return;
    try {
      const check = await bridge.send("VKWebAppCheckBannerAd");
      if (check && check.result === true) {
        await bridge.send("VKWebAppShowBannerAd", {
          banner_location: "bottom",
          layout_type: "resize",
          height_type: "compact",
          can_close: true
        });
      }
    } catch (error) {
      console.info("Sticky banner is unavailable in this client.", error);
    }
  }

  async function showRewardedAd() {
    if (busy) return;
    if (state.daily.adClaims >= MAX_ADS) {
      showToast("На сегодня доступно не больше " + MAX_ADS + " рекламных поставок.");
      return;
    }
    const bridge = window.vkBridge;
    if (!bridge || !bridgeInitialized) {
      showToast("Бонусная реклама доступна при запуске игры внутри ВКонтакте.");
      return;
    }
    busy = true;
    render();
    try {
      const availability = await bridge.send("VKWebAppCheckNativeAds", { ad_format: "reward" });
      if (!availability || availability.result !== true) {
        showToast("Сейчас нет доступного видео. Попробуйте позже.");
        return;
      }
      const result = await bridge.send("VKWebAppShowNativeAds", { ad_format: "reward" });
      if (!result || result.result !== true) {
        showToast("Видео не завершено — награда не начислена.");
        return;
      }
      state.daily.adClaims += 1;
      state.resources.scrap += DATA.balance.rewardedAdScrap;
      state.raidPasses += DATA.balance.raidPassesPerAd || 1;
      sfx("reward");
      saveGame(true);
      showToast("Поставка получена: +" + DATA.balance.rewardedAdScrap + " деталей и +1 проходка в рейд.");
    } catch (error) {
      console.warn("Rewarded ad was not completed", error);
      showToast("Не удалось показать рекламу. Награда не начислена.");
    } finally {
      busy = false;
      render();
    }
  }

  async function showBonusRewarded(type) {
    if (busy) return;
    const reward = (type === "double" && lastWinReward) ? { ...lastWinReward } : null;
    const isContinue = type === "continue";
    const isBooster = type === "booster";
    if (!reward && !isContinue && !isBooster) return;
    if (state.daily.bonusAdClaims >= MAX_BONUS_ADS) {
      showToast("Лимит бонусных видео на сегодня исчерпан.");
      if (isContinue) confirmLose();
      return;
    }
    const bridge = window.vkBridge;
    if (!bridge || !bridgeInitialized) {
      if (isContinue) confirmLose();
      else showToast("Бонусное видео доступно при запуске игры внутри ВКонтакте.");
      return;
    }
    busy = true;
    render();
    try {
      const availability = await bridge.send("VKWebAppCheckNativeAds", { ad_format: "reward" });
      if (!availability || availability.result !== true) {
        if (isContinue) confirmLose();
        else showToast("Сейчас нет доступного видео. Попробуйте позже.");
        return;
      }
      const result = await bridge.send("VKWebAppShowNativeAds", { ad_format: "reward" });
      if (!result || result.result !== true) {
        if (isContinue) confirmLose();
        else showToast("Видео не завершено — бонус не начислен.");
        return;
      }
      state.daily.bonusAdClaims += 1;
      if (type === "double" && reward) {
        Object.keys(reward).forEach((key) => {
          state.resources[key] = number(state.resources[key]) + reward[key];
        });
        sfx("reward");
        showToast("Награда за рейд удвоена!");
      } else if (type === "continue" && battle) {
        battle.moves = 5;
        battle.resolving = false;
        battle.selected = null;
        sfx("reward");
        showToast("Отряд вернулся в бой: +5 ходов!");
      } else if (type === "booster") {
        selectedBooster = "bomb";
        sfx("reward");
        showToast("Бомба будет доступна в начале рейда!");
      }
      saveGame(true);
    } catch (error) {
      console.warn("Bonus rewarded ad was not completed", error);
      if (isContinue) confirmLose();
      else showToast("Не удалось показать рекламу. Бонус не начислен.");
    } finally {
      busy = false;
      render();
    }
  }

  function arcadeRank(xp) {
    const ranks = [{name:"Новобранец",xp:0},{name:"Разведчик",xp:100},{name:"Ветеран",xp:300},{name:"Элита",xp:600},{name:"Легенда",xp:1000}];
    return ranks.slice().reverse().find(rank => xp >= rank.xp) || ranks[0];
  }

  function hero() {
    return DATA.heroes.find((item) => item.id === state.activeHero) || DATA.heroes[0];
  }

  function heroLevel() {
    const item = state.heroes[state.activeHero];
    return item && item.unlocked ? item.level : 1;
  }

  function buildingCost(building) {
    const level = number(state.buildings[building.id]) || 1;
    const scale = Math.pow(building.costScale, level - 1);
    const cost = {};
    Object.keys(building.baseCost).forEach((key) => { cost[key] = Math.floor(building.baseCost[key] * scale); });
    return cost;
  }

  function canAfford(cost) {
    return Object.keys(cost).every((key) => number(state.resources[key]) >= cost[key]);
  }

  function spend(cost) {
    if (!canAfford(cost)) return false;
    Object.keys(cost).forEach((key) => { state.resources[key] -= cost[key]; });
    return true;
  }

  function costMarkup(cost) {
    const labels = { scrap: "дет.", food: "пров.", alloy: "спл." };
    return Object.keys(cost).map((key) => fmt(cost[key]) + " " + labels[key]).join(" · ");
  }

  function renderHeader() {
    const cap = energyCap();
    return `
      <header class="topbar">
        <div class="brand">
          <div class="brand-mark">ЛР</div>
          <div class="brand-copy">
            <div class="brand-name">ПОСЛЕДНИЙ РУБЕЖ</div>
            <div class="brand-sub">СЕКТОР 07 · УБЕЖИЩЕ</div>
          </div>
        </div>
        <div class="top-actions">
          <button class="icon-btn" data-action="toggle-sound" aria-label="${state.settings.sound ? "Выключить звук" : "Включить звук"}" aria-pressed="${state.settings.sound}">${state.settings.sound ? "🔊" : "🔇"}</button>
          <button class="icon-btn" data-action="show-rules" aria-label="Правила">?</button>
        </div>
      </header>
      <section class="resources" aria-label="Ресурсы">
        <div class="resource energy"><div class="resource-top"><i class="resource-icon">ϟ</i> Энерг.</div><div class="resource-value">${fmt(state.energy.value)} / ${fmt(cap)}</div><div class="resource-hint">${state.energy.value<cap?"Следующая через "+Math.ceil(Math.max(0,DATA.balance.energyRegenMs-(Date.now()-state.energy.updatedAt))/60000)+" мин.":"Полный запас"}</div></div>
        <div class="resource scrap"><div class="resource-top"><i class="resource-icon">⚙</i> Дет.</div><div class="resource-value">${fmt(state.resources.scrap)}</div></div>
        <div class="resource food"><div class="resource-top"><i class="resource-icon">✚</i> Пров.</div><div class="resource-value">${fmt(state.resources.food)}</div></div>
        <div class="resource alloy"><div class="resource-top"><i class="resource-icon">⬡</i> Сплав</div><div class="resource-value">${fmt(state.resources.alloy)}</div></div>
        <div class="resource coins"><div class="resource-top"><i class="resource-icon">◆</i> Жет.</div><div class="resource-value">${fmt(state.resources.coins)}</div></div>
      </section>`;
  }

  const SECONDARY_TABS = ["defense", "missions", "chronicle", "expeditions", "events", "collection"];
  const MORE_TAB_META = {
    defense: { icon: "▣", name: "Оборона" },
    missions: { icon: "☷", name: "Задачи" },
    chronicle: { icon: "▤", name: "Хроника" },
    expeditions: { icon: "⌖", name: "Карта" },
    events: { icon: "✦", name: "События" },
    collection: { icon: "▤", name: "Коллекция" }
  };

  function renderNav() {
    const primary = [
      { id: "base", icon: "⌂", name: "Убежище" },
      { id: "campaign", icon: "⚑", name: "Рейды" },
      { id: "heroes", icon: "◈", name: "Отряд" },
      { id: "command", icon: "⌁", name: "Штаб" },
      { id: "world", icon: "◎", name: "Мир" }
    ];
    const moreActive = SECONDARY_TABS.includes(activeTab);
    const buttons = primary.map((tab) => `
      <button class="nav-btn ${activeTab === tab.id ? "active" : ""}" data-tab="${tab.id}">
        <span class="nav-icon">${tab.icon}</span><span>${tab.name}</span>
      </button>`).join("");
    return `<nav class="nav" aria-label="Основное меню">${buttons}
      <button class="nav-btn ${moreActive ? "active" : ""}" data-action="open-more">
        <span class="nav-icon">⋯</span><span>Ещё</span>
      </button></nav>`;
  }

  function openMore() {
    let root = $("#modal-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "modal-root";
      document.body.appendChild(root);
    }
    root.innerHTML = `
      <div class="more-sheet-backdrop" data-action="modal-backdrop">
        <section class="more-sheet" role="dialog" aria-modal="true" aria-label="Все разделы">
          <button class="modal-close" data-action="close-modal" aria-label="Закрыть меню">×</button>
          <div class="eyebrow">ВСЕ РАЗДЕЛЫ</div>
          <div class="more-grid">${SECONDARY_TABS.map((tab) => `
            <button class="more-item ${activeTab === tab ? "active" : ""}" data-action="more-tab" data-tab="${tab}">
              <span class="more-icon">${MORE_TAB_META[tab].icon}</span><span>${MORE_TAB_META[tab].name}</span>
            </button>`).join("")}</div>
        </section>
      </div>`;
  }

  function getMainGoal() {
    const residents = state.residents.owned.length;
    if (state.campaign.wins < 1) return { title: "Первый выход за периметр", text: "Завершите первый рейд и принесите убежищу припасы.", progress: 0, target: 1, tab: "campaign", action: "Открыть карту рейдов" };
    if (state.buildings.hq < 2) return { title: "Укрепить штаб", text: "Улучшите штаб до второго уровня, чтобы расширить возможности убежища.", progress: state.buildings.hq, target: 2, tab: "base", action: "К инфраструктуре" };
    if (state.campaign.unlocked < 6) return { title: "Закрепиться в городе", text: "Продвиньтесь до шестого сектора и откройте следующий регион.", progress: state.campaign.unlocked, target: 6, tab: "campaign", action: "Продолжить рейды" };
    if (residents < 2) return { title: "Увеличить команду убежища", text: "Найдите и пригласите ещё одного специалиста.", progress: residents, target: 2, tab: "command", action: "Открыть штаб" };
    if (!state.campaign.completed) return { title: "Путь к последнему сектору", text: "Продвигайтесь по кампании, открывайте регионы и готовьтесь к финальному боссу.", progress: state.campaign.unlocked, target: 30, tab: "campaign", action: "Открыть карту рейдов" };
    if (state.world.claimed.length < DATA.regions.length) return { title: "Исследовать все регионы", text: "Проверьте доступные области мира и заберите награды за разведку.", progress: state.world.claimed.length, target: DATA.regions.length, tab: "world", action: "Открыть карту мира" };
    return { title: "Новая история начинается", text: "Развивайте убежище, собирайте редкие находки и готовьтесь к следующему циклу.", progress: state.prestige.level, target: Math.max(1, state.prestige.level + 1), tab: "command", action: "Открыть командный центр" };
  }

  function renderMainGoal() {
    const goal = getMainGoal();
    const percent = Math.min(100, Math.round(goal.progress / Math.max(1, goal.target) * 100));
    return `<section class="main-goal">
      <div class="goal-top"><span class="eyebrow">ВАША СЛЕДУЮЩАЯ ЦЕЛЬ</span><span class="goal-progress-label">${fmt(goal.progress)} / ${fmt(goal.target)}</span></div>
      <h2>${goal.title}</h2><p>${goal.text}</p>
      <div class="goal-track"><span style="width:${percent}%"></span></div>
      <button class="btn btn-small btn-primary" data-action="goal-open" data-target-tab="${goal.tab}">${goal.action}</button>
    </section>`;
  }


  function baseStage(){const level=number(state.buildings.hq);if(level<=2)return{name:"Полевой лагерь",css:"stage-camp"};if(level<=4)return{name:"Укреплённая база",css:"stage-fortified"};if(level<=6)return{name:"Посёлок выживших",css:"stage-settlement"};return{name:"Последний оплот",css:"stage-citadel"};}
  function renderShelterSpecialization(){
    const chosen=state.shelter.specialization;
    if(chosen){const item=DATA.shelterSpecializations.find(x=>x.id===chosen);return '<section class="panel panel-pad specialization-panel"><div class="eyebrow">ПРОФИЛЬ УБЕЖИЩА</div><h2>'+item.name+'</h2><p class="subtle">'+item.description+'</p><span class="level-pill">Постоянная специализация · '+item.bonus+'</span></section>';}
    const options=DATA.shelterSpecializations.map(item=>'<article class="specialization-card"><div class="specialization-icon">'+item.icon+'</div><strong>'+item.name+'</strong><p>'+item.description+'</p><button class="btn btn-small btn-primary" data-action="choose-specialization" data-id="'+item.id+'" '+(state.buildings.hq<4?'disabled':'')+'>Выбрать</button></article>').join('');
    return '<section class="panel panel-pad specialization-panel"><div class="eyebrow">РАЗВИТИЕ ШТАБА</div><h2>Специализация убежища</h2><p class="subtle">'+(state.buildings.hq>=4?'Выберите направление развития. Решение постоянное и меняет сильную сторону убежища.':'Откроется после улучшения штаба до 4 уровня.')+'</p><div class="specialization-grid">'+options+'</div></section>';
  }
  function chooseShelterSpecialization(id){const option=DATA.shelterSpecializations.find(x=>x.id===id);if(!option||state.buildings.hq<4||state.shelter.specialization)return;state.shelter.specialization=id;saveGame(true);render();showToast("Специализация убежища выбрана: "+option.name+". Изменить решение нельзя.");}
  function renderArcadeAccess(){const unlocked=!!state.campaign.completed,full=state.daily.arcadeRuns>=MAX_ARCADE_RUNS;return '<section class="arcade-unlock '+(unlocked?'':'arcade-locked')+'"><div class="eyebrow">ДОПОЛНИТЕЛЬНЫЙ РЕЖИМ</div><h2>Аркада · Бесконечная оборона</h2><p class="subtle">'+(unlocked?'Волны становятся сильнее. Цель — продержаться как можно дольше и побить рекорд.':'Завершите все 30 секторов кампании, чтобы открыть бесконечную оборону.')+'</p><div class="subtle">Рекорд: '+state.arcade.best+' волн · Сегодня: '+state.daily.arcadeRuns+'/'+MAX_ARCADE_RUNS+' запусков · Бесплатно</div><div class="subtle">Ранг: '+arcadeRank(state.arcade.xp||0).name+' · '+(state.arcade.xp||0)+' опыта</div><button class="btn btn-primary btn-block" data-action="start-arcade" '+(!unlocked||full?'disabled':'')+'>'+(!unlocked?'Аркада откроется после кампании':full?'Лимит на сегодня исчерпан':'Начать бесплатно')+'</button></section>';}

  function renderBase() {
    const login = state.daily.loginClaimed;
    const stage = baseStage();
    return `
      <main class="screen">
        <section class="hero-card ${stage.css}">
          <div class="hero-kicker"><span class="status-dot"></span> СИГНАЛ СТАБИЛЕН · ${stage.name.toUpperCase()}</div>
          <div>
            <div class="hero-title">Здесь начинается<br>новая жизнь.</div>
            <div class="hero-desc">Убежище держится. Отряду нужны припасы, а за стенами всё ещё опасно.</div>
          </div>
          <div class="hero-art" aria-hidden="true">
            <div class="tree one"></div><div class="tree two"></div><div class="wall left"></div><div class="wall right"></div>
            <div class="tower"></div><div class="tower-light"></div>
          </div>
          <div class="hero-stats">
            <div class="hero-stat"><strong>${state.campaign.unlocked} / 30</strong><span>сектор открыт</span></div>
            <div class="hero-stat"><strong>${state.campaign.wins}</strong><span>побед в рейдах</span></div>
            <div class="hero-stat"><strong>${hero().name}</strong><span>командир отряда</span></div>
          </div>
        </section>

        ${renderMainGoal()}

        <section class="daily-strip">
          <div class="daily-symbol">${login ? "✓" : "✦"}</div>
          <div class="daily-copy"><strong>${login ? "Ежедневный паёк получен" : "Ежедневный паёк"}</strong><span>${login ? "До следующего пополнения осталось немного времени." : "+100 жетонов и +25 деталей за вход."} · Серия входов: ${state.loginStreak.count} дн.</span></div>
          <button class="btn btn-small ${login ? "btn-secondary" : "btn-primary"}" data-action="daily-login" ${login ? "disabled" : ""}>${login ? "Получено" : "Забрать"}</button>
        </section>
        <section class="daily-chest">
          <div class="chest-icon">🧰</div>
          <div class="chest-copy"><strong>Сундук дня</strong><span>${state.daily.chestProgress}/${DATA.balance.dailyChest.wins} побед сегодня · ${state.daily.chestClaimed ? "Открыт" : "Награда: " + formatBundle(DATA.balance.dailyChest.reward)}</span></div>
          <button class="btn btn-small ${!state.daily.chestClaimed && state.daily.chestProgress >= DATA.balance.dailyChest.wins ? "btn-primary" : "btn-secondary"}" data-action="claim-chest" ${state.daily.chestClaimed || state.daily.chestProgress < DATA.balance.dailyChest.wins ? "disabled" : ""}>${state.daily.chestClaimed ? "Получено" : "Открыть"}</button>
        </section>

        <div class="building-head"><div><div class="eyebrow">Инфраструктура</div><h2>Развитие убежища</h2></div><div class="subtle">Уровень штаба ${state.buildings.hq}/8</div></div>
        <section class="building-grid">${DATA.buildings.map((item) => renderBuilding(item)).join("")}</section>
        ${renderShelterSpecialization()}

        <section class="reward-ad-card">
          <div class="ad-icon">▶</div>
          <div class="ad-copy"><strong>Поставка с воздуха · ${MAX_ADS - state.daily.adClaims}/${MAX_ADS}</strong><span>Видео даст +25 деталей и 1 дополнительный вход в рейд. Проходок: ${state.raidPasses}.</span></div>
          <button class="btn btn-small btn-secondary" data-action="reward-ad" ${busy || state.daily.adClaims >= MAX_ADS ? "disabled" : ""}>Смотреть</button>
        </section>
        <p class="footer-note">Гидропоника производит провизию, пока вас нет. Энергия восстанавливается со временем. Время сегодня: ${Math.floor(state.daily.playSeconds / 60)} мин. Прогресс синхронизируется с VK.</p>
      </main>`;
  }

  function renderBuilding(building) {
    const level = state.buildings[building.id] || 1;
    const cost = buildingCost(building);
    const maxed = level >= 8;
    const afford = canAfford(cost);
    return `
      <article class="building">
        <div class="building-top"><div class="building-icon"><img src="assets/buildings/${building.id}-${level}.svg" alt="${building.name}, уровень ${level}" loading="lazy" decoding="async" width="40" height="40"></div><span class="level-pill">УР. ${level}/8</span></div>
        <div class="building-name">${building.name}</div>
        <div class="building-desc">${building.description}</div>
        <div class="building-cost">${maxed ? "Максимальный уровень" : "Цена: " + costMarkup(cost)}</div>
        <button class="btn btn-small ${afford && !maxed ? "btn-primary" : "btn-secondary"}" data-action="upgrade-building" data-id="${building.id}" ${maxed || !afford ? "disabled" : ""}>${maxed ? "Улучшено" : "Улучшить"}</button>
      </article>`;
  }

  function renderCampaign() {
    const level = selectedLevel;
    const unlocked = state.campaign.unlocked;
    const enemy = DATA.enemies[(level - 1) % DATA.enemies.length];
    const hp = enemyHP(level);
    return `
      <main class="screen">
        <div class="section-head"><div><div class="eyebrow">Внешний периметр</div><h1>Карта рейдов</h1></div><div class="subtle">Сектор ${String(level).padStart(2, "0")} / 30</div></div>
        <section class="campaign-hero">
          <div class="campaign-chapter">ГЛАВА 01 · ЗАРОСШИЙ ГОРОД</div>
          <h2>За стенами убежища</h2>
          <p>Каждый рейд открывает следующий участок города. Собирайте боеприпасы, добывайте материалы и возвращайтесь с припасами.</p>
        </section>
        <div class="level-track" aria-label="Уровни кампании">
          ${Array.from({ length: 30 }, (_, index) => {
            const n = index + 1;
            const isUnlocked = n <= unlocked;
            const stars = number(state.campaign.stars[n]);
            return `<button class="level-node ${isUnlocked ? "unlocked" : ""} ${selectedLevel === n ? "current" : ""}" data-action="select-level" data-level="${n}" ${isUnlocked ? "" : "disabled"}><span>${isUnlocked ? n : "•"}</span><small>${n % 5 === 0 ? "БОСС" : "РЕЙД"} · ${stars ? "★".repeat(stars) : "—"}</small></button>`;
          }).join("")}
        </div>
        <section class="panel panel-pad">
          <div class="eyebrow">Цель рейда</div>
          <div class="level-info">
            <div class="enemy-row">
              <div class="enemy-avatar">${enemy.icon}</div>
              <div><h2>${enemy.name}</h2><div class="subtle">${enemy.subtitle}</div><div class="subtle">Прочность цели: ${fmt(hp)} ед.</div></div>
            </div>
            <span class="level-pill">${level % 5 === 0 ? "БОСС" : "УГРОЗА"}</span>
          </div>
          <div class="subtle">Победа приносит детали, провизию, сплав и жетоны. За поражение энергия не возвращается.</div>
          <div class="action-row">
            <button class="btn btn-primary btn-block" data-action="start-battle" ${state.energy.value < 1 && state.raidPasses < 1 ? "disabled" : ""}>Начать рейд · ${state.energy.value>0?"1 энергия":state.raidPasses+" проходка"}</button>
          </div>
          <div class="booster-row">
            <span class="eyebrow">БУСТЕР НА РЕЙД</span>
            <div class="booster-options">
              <button class="btn btn-small ${selectedBooster === "bomb" ? "btn-primary" : "btn-secondary"}" data-action="buy-booster" ${selectedBooster === "bomb" || state.resources.coins < 60 ? "disabled" : ""}>${selectedBooster === "bomb" ? "Бомба готова" : "Бомба · 60 жет."}</button>
              <button class="btn btn-small btn-secondary" data-action="ad-booster" ${selectedBooster === "bomb" || state.daily.bonusAdClaims >= MAX_BONUS_ADS ? "disabled" : ""}>${selectedBooster === "bomb" ? "Активировано" : "Бомба · видео"}</button>
            </div>
          </div>
          <p class="footer-note">Открыто секторов: ${unlocked}/30 · Рейдов сегодня: ${state.daily.raidsPlayed} · Дополнительных проходок: ${state.raidPasses}. Энергия восстанавливается за 60 минут.</p>
        ${renderArcadeAccess()}
        </section>
      </main>`;
  }


  function renderHeroSkillsSection(){return '<section class="panel panel-pad hero-skills-panel"><div class="eyebrow">РАЗВИТИЕ БОЙЦОВ</div><h2>Навыки отряда</h2>'+DATA.heroes.map(heroItem=>{const level=number(state.heroSkills[heroItem.id]),next=DATA.heroSkillTrees[heroItem.id][Math.min(level,2)],cost={coins:90+level*110,alloy:12+level*8};return '<article class="skill-card"><div class="resident-icon">'+heroItem.icon+'</div><div class="resident-copy"><strong>'+heroItem.name+' · '+level+'/3</strong><span>'+next.description+'</span><small>Следующий уровень: '+cost.coins+' жет. · '+cost.alloy+' сплава</small></div><button class="btn btn-small btn-primary" data-action="upgrade-skill" data-id="'+heroItem.id+'" '+(level>=3||!canAfford(cost)?'disabled':'')+'>'+(level>=3?'Максимум':'Улучшить')+'</button></article>';}).join('')+'</section>';}
  function renderArmoryContent(){
    const job=state.armory.crafting,item=job&&DATA.equipment.find(x=>x.id===job.id),ready=job&&Date.now()>=job.endsAt;
    let html='<section class="panel panel-pad armory-summary"><div class="eyebrow">АРСЕНАЛ · ЭКИПИРОВАНО</div><div class="equipped-list">';
    html+=['Оружие','Броня','Модуль'].map(slot=>{const x=DATA.equipment.find(i=>i.id===state.armory.equipped[slot]);return '<div><span>'+slot+'</span><strong>'+(x?x.name+' · ур. '+(state.armory.levels[x.id]||0):'Пусто')+'</strong></div>';}).join('');
    html+='</div><div class="eyebrow" style="margin-top:14px">Чертежи: '+state.collection.blueprints+'</div>'+(job?'<p class="subtle">Изготовление: '+item.name+' · '+remainingLabel(job.endsAt)+'</p><button class="btn btn-primary btn-block" data-action="collect-craft" '+(ready?'':'disabled')+'>Забрать снаряжение</button>':'<p class="subtle">Создавайте экипировку, улучшайте её и разбирайте лишние экземпляры.</p>')+'</section><section class="equipment-grid">';
    html+=DATA.equipment.map(x=>{const own=state.armory.owned.includes(x.id),copies=number(state.armory.copies[x.id]),level=number(state.armory.levels[x.id]),eq=state.armory.equipped[x.slot]===x.id;const rank=({"Обычное":0,"Редкое":1,"Эпическое":2,"Легендарное":3}[x.rarity]||0)+Math.floor(level/2),rarity=["Обычное","Редкое","Эпическое","Легендарное"][Math.min(3,rank)];const canCraft=!job&&canAfford(x.cost)&&state.collection.blueprints>=x.blueprintCost,label=job?'Мастерская занята':!canAfford(x.cost)?'Не хватает ресурсов':state.collection.blueprints<x.blueprintCost?'Не хватает чертежей':own?'Создать дубликат':'Начать производство';return '<article class="equipment-card"><div class="equipment-icon">'+x.icon+'</div><span class="rarity">'+rarity+' · ур. '+level+'/5</span><strong>'+x.name+'</strong><small>'+x.slot+' · '+x.description+'</small><div class="building-cost">Экземпляров: '+copies+' · '+(own?'Бонус усилен до +'+Math.round(x.bonus*(1+level*.25)*100)+'%':costMarkup(x.cost)+' · '+x.blueprintCost+' черт.')+'</div><small>Производство: '+Math.round(x.craftMs/360000)/10+' ч</small><button class="btn btn-small '+(eq?'btn-secondary':'btn-primary')+'" data-action="'+(own?'equip-equipment':'start-craft')+'" data-id="'+x.id+'" '+(eq||(!own&&!canCraft)?'disabled':'')+'>'+(eq?'Экипировано':own?'Надеть':label)+'</button>'+(own?(canCraft?'<button class="btn btn-small btn-ghost" data-action="start-craft" data-id="'+x.id+'">Создать дубликат</button>':'')+'<button class="btn btn-small btn-secondary" data-action="upgrade-equipment" data-id="'+x.id+'" '+(level>=5||!canAfford({scrap:70+level*55,alloy:18+level*14})?'disabled':'')+'>Улучшить · ур. '+(level+1)+'</button>'+(copies>1&&!eq?'<button class="btn btn-small btn-ghost" data-action="dismantle-equipment" data-id="'+x.id+'">Разобрать дубликат</button>':''):'')+'</article>';}).join('');
    return html+'</section>';
  }
  function renderHeroes(){return '<main class="screen"><div class="section-head"><div><div class="eyebrow">КОМАНДИР И БОЙЦЫ</div><h1>Отряд</h1></div><div class="subtle">'+DATA.heroes.filter(h=>state.heroes[h.id].unlocked).length+' / '+DATA.heroes.length+'</div></div><p class="subtle" style="margin:0 2px 13px">Выбирайте бойца для рейдов, развивайте навыки и собирайте экипировку в одном месте.</p><section class="hero-list">'+DATA.heroes.map(item=>renderHero(item)).join('')+'</section><p class="footer-note">Уровень героя повышает эффективность пассивного бонуса. Особый навык можно применить один раз за рейд.</p>'+renderHeroSkillsSection()+renderArmoryContent()+'</main>';}


  function renderHero(item) {
    const owned = state.heroes[item.id];
    const isActive = state.activeHero === item.id;
    const unlock = !owned.unlocked;
    const nextCost = unlock ? item.unlockCost : 160 + owned.level * 120;
    const affordable = state.resources.coins >= nextCost;
    const actionText = unlock ? "Открыть" : owned.level >= 10 ? "Максимум" : "Улучшить";
    return `
      <article class="hero-item">
        <div class="hero-portrait">${item.icon}</div>
        <div class="hero-meta">
          <strong>${item.name} · ${item.role}</strong>
          <span>${item.rarity} ${owned.unlocked ? "· уровень " + owned.level : "· пока не в отряде"}</span>
          <small>${item.passive}</small>
        </div>
        <div class="hero-actions">
          ${owned.unlocked ? `<button class="btn btn-small ${isActive ? "btn-primary" : "btn-secondary"}" data-action="select-hero" data-id="${item.id}">${isActive ? "Выбран" : "Выбрать"}</button>` : ""}
          <button class="btn btn-small ${affordable && (!unlock || owned.level < 10) ? "btn-ghost" : "btn-secondary"}" data-action="hero-upgrade" data-id="${item.id}" ${(!affordable || (!unlock && owned.level >= 10)) ? "disabled" : ""}>${actionText}${unlock ? " · " + fmt(nextCost) : owned.level >= 10 ? "" : " · " + fmt(nextCost)}</button>
        </div>
      </article>`;
  }

  function renderChronicle() {
    const totalStars = Object.values(state.campaign.stars).reduce((sum, value) => sum + number(value), 0);
    const bosses = Object.keys(state.campaign.stars).filter(level => Number(level) % 5 === 0 && number(state.campaign.stars[level]) > 0).length;
    const rescued = Math.max(0, state.residents.owned.length - 1);
    const days = Math.max(1, Math.floor((Date.now() - state.chronicle.firstSeenAt) / 86400000) + 1);
    const milestones = [
      { title: "Первый рейд", done: state.campaign.wins >= 1, detail: state.campaign.wins >= 1 ? "Вы доказали, что убежище может отбиваться." : "Первый выход ещё впереди." },
      { title: "Команда выживших", done: rescued >= 1, detail: rescued ? "К убежищу присоединился новый специалист." : "Найдите первого дополнительного жителя." },
      { title: "Первый босс", done: bosses >= 1, detail: bosses ? "Отряд одолел опасного противника." : "Боссы ждут на каждом пятом секторе." },
      { title: "Исследователь", done: state.world.claimed.length >= 3, detail: state.world.claimed.length + " из " + DATA.regions.length + " регионов обследовано." },
      { title: "Последняя стена", done: state.campaign.completed, detail: state.campaign.completed ? "Кампания завершена." : "До финала кампании ещё есть путь." },
      { title: "Новый цикл", done: state.prestige.level > 0, detail: state.prestige.level + " циклов престижа пройдено." }
    ];
    return `<main class="screen">
      <div class="section-head"><div><div class="eyebrow">ВАША ИСТОРИЯ</div><h1>Хроника выживших</h1></div><div class="level-pill">ЛИЧНОЕ ДЕЛО</div></div>
      <section class="chronicle-hero"><div class="eyebrow">ИСТОРИЯ УБЕЖИЩА</div><h2>Вы продолжаете держаться.</h2><p>Каждый рейд, найденный регион и спасённый житель становится частью вашей истории. Здесь собраны главные вехи пути.</p><div class="chronicle-stats">
        <div><strong>${fmt(state.campaign.wins)}</strong><span>побед в рейдах</span></div>
        <div><strong>${fmt(totalStars)}</strong><span>звёзд кампании</span></div>
        <div><strong>${fmt(bosses)}</strong><span>побеждённых боссов</span></div>
        <div><strong>${fmt(rescued)}</strong><span>новых жителей</span></div>
        <div><strong>${fmt(state.expeditions.claimed.length)}</strong><span>экспедиций</span></div>
        <div><strong>${fmt(state.defense.wins)}</strong><span>успешных оборон</span></div>
      </div></section>
      <section class="panel panel-pad chronicle-meta"><div class="eyebrow">ПРОФИЛЬ КОМАНДИРА</div><div class="equipped-list">
        <div><span>Дней с начала истории</span><strong>${days}</strong></div>
        <div><span>Запусков игры</span><strong>${fmt(state.chronicle.sessions)}</strong></div>
        <div><span>Найдено чертежей</span><strong>${fmt(state.collection.blueprints)}</strong></div>
        <div><span>Собрано артефактов</span><strong>${fmt(state.collection.artifacts)}</strong></div>
        <div><span>Предметов в арсенале</span><strong>${fmt(state.armory.owned.length)}</strong></div>
      </div></section>
      <div class="building-head"><div><div class="eyebrow">ВАШИ ДОСТИЖЕНИЯ</div><h2>Вехи хроники</h2></div><div class="subtle">${milestones.filter(x=>x.done).length}/${milestones.length}</div></div>
      <section class="chronicle-timeline">${milestones.map((item,index)=>`<article class="chronicle-milestone ${item.done ? "done" : ""}"><span class="chronicle-marker">${item.done ? "✓" : String(index+1).padStart(2,"0")}</span><div><strong>${item.title}</strong><p>${item.detail}</p></div><span class="chronicle-state">${item.done ? "Завершено" : "Впереди"}</span></article>`).join("")}</section>
      <section class="panel panel-pad" style="margin-top:12px"><div class="eyebrow">СЛЕДУЮЩИЙ ШАГ</div><h2 style="margin:5px 0">${getMainGoal().title}</h2><p class="subtle">${getMainGoal().text}</p><button class="btn btn-primary btn-block" data-action="goal-open" data-target-tab="${getMainGoal().tab}">${getMainGoal().action}</button></section>
    </main>`;
  }

  function renderMissions() {
    return `
      <main class="screen">
        <div class="section-head"><div><div class="eyebrow">План на сегодня</div><h1>Задачи убежища</h1></div><div class="level-pill">СЕГОДНЯ</div></div>
        <section class="daily-strip" style="margin:0 0 12px">
          <div class="daily-symbol">✦</div><div class="daily-copy"><strong>Ежедневная цель</strong><span>Выполняйте задачи, чтобы получать жетоны и материалы.</span></div>
        </section>
        <section class="mission-list">${DATA.missions.map((mission) => renderMission(mission)).join("")}</section>
        <div class="building-head achievement-heading"><div><div class="eyebrow">Долгосрочный прогресс</div><h2>Достижения</h2></div><div class="subtle">${state.achievements.claimed.length}/${DATA.achievements.length} получено</div></div>
        <section class="mission-list achievement-list">${DATA.achievements.map((achievement) => renderAchievement(achievement)).join("")}</section>
        <section class="panel panel-pad" style="margin-top:12px">
          <div class="eyebrow">Поддержка с воздуха</div>
          <h2 style="margin:5px 0">Рекламная поставка</h2>
          <p class="subtle">За просмотр видео можно получить дополнительные детали и одну проходку в рейд. Не больше ${MAX_ADS} успешных просмотров в сутки.</p>
          <div class="action-row"><button class="btn btn-secondary btn-block" data-action="reward-ad" ${busy || state.daily.adClaims >= MAX_ADS ? "disabled" : ""}>▶ Получить поставку · ${state.daily.adClaims}/${MAX_ADS}</button></div>
        </section>
      </main>`;
  }

  function renderMission(mission) {
    const progress = clamp(number(state.daily.quests[mission.id]), 0, mission.target);
    const claimed = state.daily.claimed.includes(mission.id);
    const done = progress >= mission.target;
    return `
      <article class="mission">
        <div class="mission-head"><div class="mission-name">${mission.title}</div><div class="mission-reward">${mission.rewardText}</div></div>
        <p class="subtle" style="margin-top:4px">${mission.description}</p>
        <div class="mission-progress"><div class="progress-track"><span style="width:${Math.round(progress / mission.target * 100)}%"></span></div><small>${progress}/${mission.target}</small></div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="btn btn-small ${done && !claimed ? "btn-primary" : "btn-secondary"}" data-action="claim-mission" data-id="${mission.id}" ${!done || claimed ? "disabled" : ""}>${claimed ? "Получено" : "Забрать"}</button></div>
      </article>`;
  }

  function achievementProgress(achievement) {
    if (achievement.id === "first_blood") return Math.min(1, state.campaign.wins);
    if (achievement.id === "salvager") return state.campaign.totalMatches;
    if (achievement.id === "sector_30") return state.campaign.completed ? 1 : 0;
    if (achievement.id === "star_hunter") return Object.values(state.campaign.stars).reduce((sum, value) => sum + number(value), 0);
    if (achievement.id === "arcade_veteran") return state.arcade.best;
    return 0;
  }

  function renderAchievement(achievement) {
    const progress = clamp(achievementProgress(achievement), 0, achievement.target);
    const claimed = state.achievements.claimed.includes(achievement.id);
    const done = progress >= achievement.target;
    return `
      <article class="mission achievement ${done ? "achievement-ready" : ""}">
        <div class="mission-head"><div class="mission-name">${achievement.title}</div><div class="mission-reward">${achievement.rewardText}</div></div>
        <p class="subtle" style="margin-top:4px">${achievement.description}</p>
        <div class="mission-progress"><div class="progress-track"><span style="width:${Math.round(progress / achievement.target * 100)}%"></span></div><small>${fmt(progress)}/${fmt(achievement.target)}</small></div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="btn btn-small ${done && !claimed ? "btn-primary" : "btn-secondary"}" data-action="claim-achievement" data-id="${achievement.id}" ${!done || claimed ? "disabled" : ""}>${claimed ? "Получено" : done ? "Забрать" : "В процессе"}</button></div>
      </article>`;
  }

  function enemyHP(level, arcade = false) {
    const boss = level % 5 === 0;
    const base = arcade ? 1200 + (level - 1) * 340 : 2200 + (level - 1) * 500;
    return Math.floor(base * (boss ? 2.0 : 1));
  }

  function specialLabel(type) {
    return ({ row: "Горизонтальный заряд", column: "Вертикальный заряд", bomb: "Осколочная бомба", nova: "Энергетический импульс" })[type] || "";
  }

  function specialIcon(type) {
    return ({ row: "↔", column: "↕", bomb: "✹", nova: "✦" })[type] || "";
  }

  function blastCells(type, row, col) {
    const cells = [];
    if (type === "row" || type === "nova") {
      for (let c = 0; c < BOARD_SIZE; c += 1) cells.push([row, c]);
    }
    if (type === "column" || type === "nova") {
      for (let r = 0; r < BOARD_SIZE; r += 1) cells.push([r, col]);
    }
    if (type === "bomb") {
      for (let r = Math.max(0, row - 1); r <= Math.min(BOARD_SIZE - 1, row + 1); r += 1) {
        for (let c = Math.max(0, col - 1); c <= Math.min(BOARD_SIZE - 1, col + 1); c += 1) cells.push([r, c]);
      }
    }
    return cells;
  }

  function createTile() {
    return TILE_TYPES[Math.floor(Math.random() * TILE_TYPES.length)];
  }

  function hasMatchAt(board, row, col) {
    const value = board[row][col];
    return (col >= 2 && board[row][col - 1] === value && board[row][col - 2] === value) ||
      (row >= 2 && board[row - 1][col] === value && board[row - 2][col] === value);
  }

  function createBoard() {
    const board = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        let candidate = createTile();
        let tries = 0;
        while (tries < 20) {
          board[r][c] = candidate;
          if (!hasMatchAt(board, r, c)) break;
          candidate = createTile();
          tries += 1;
        }
        board[r][c] = candidate;
        if (hasMatchAt(board, r, c)) {
          const safeType = TILE_TYPES.find((type) => {
            board[r][c] = type;
            return !hasMatchAt(board, r, c);
          });
          if (safeType) board[r][c] = safeType;
        }
      }
    }
    return board;
  }

  function createPlayableBoard() {
    let board = createBoard();
    let attempts = 0;
    while ((!hasAnyMove(board) || scanMatches(board).matches.size > 0) && attempts < 40) {
      board = createBoard();
      attempts += 1;
    }
    if (!hasAnyMove(board) || scanMatches(board).matches.size > 0) {
      board = Array.from({ length: BOARD_SIZE }, (_, r) =>
        Array.from({ length: BOARD_SIZE }, (_, c) => TILE_TYPES[(r + 2 * c) % TILE_TYPES.length])
      );
      board[0][0] = "ammo"; board[0][1] = "scrap"; board[0][2] = "ammo";
      board[1][0] = "alloy"; board[1][1] = "ammo"; board[1][2] = "food";
      board[2][0] = "scrap"; board[2][1] = "alloy"; board[2][2] = "energy";
    }
    return board;
  }

  function scanMatches(board) {
    const matches = new Set();
    const lines = [];
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      let start = 0;
      while (start < BOARD_SIZE) {
        let end = start + 1;
        while (end < BOARD_SIZE && board[r][end] === board[r][start]) end += 1;
        if (board[r][start] && end - start >= 3) {
          const line = [];
          for (let c = start; c < end; c += 1) {
            const key = r + "," + c;
            matches.add(key);
            line.push([r, c]);
          }
          lines.push(line);
        }
        start = end;
      }
    }
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      let start = 0;
      while (start < BOARD_SIZE) {
        let end = start + 1;
        while (end < BOARD_SIZE && board[end][c] === board[start][c]) end += 1;
        if (board[start][c] && end - start >= 3) {
          const line = [];
          for (let r = start; r < end; r += 1) {
            const key = r + "," + c;
            matches.add(key);
            line.push([r, c]);
          }
          lines.push(line);
        }
        start = end;
      }
    }
    return { matches, lines };
  }

  function hasAnyMove(board, specials = null, locks = null) {
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        if (c + 1 < BOARD_SIZE && !(locks && (locks[r][c] || locks[r][c + 1]))) {
          if (specials && (specials[r][c] || specials[r][c + 1])) return true;
          [board[r][c], board[r][c + 1]] = [board[r][c + 1], board[r][c]];
          const found = scanMatches(board).matches.size > 0;
          [board[r][c], board[r][c + 1]] = [board[r][c + 1], board[r][c]];
          if (found) return true;
        }
        if (r + 1 < BOARD_SIZE && !(locks && (locks[r][c] || locks[r + 1][c]))) {
          if (specials && (specials[r][c] || specials[r + 1][c])) return true;
          [board[r][c], board[r + 1][c]] = [board[r + 1][c], board[r][c]];
          const found = scanMatches(board).matches.size > 0;
          [board[r][c], board[r + 1][c]] = [board[r + 1][c], board[r][c]];
          if (found) return true;
        }
      }
    }
    return false;
  }

  function startArcade() {
    if (!state.campaign.completed) return showToast("Сначала завершите все 30 миссий кампании.");
    if (state.daily.arcadeRuns >= MAX_ARCADE_RUNS) return showToast("На сегодня доступно не больше " + MAX_ARCADE_RUNS + " запусков аркады.");
    state.daily.arcadeRuns += 1;
    const enemy = DATA.enemies[0];
    const hp = enemyHP(1, true);
    battle = { level: 1, enemy: enemy.name, enemyIcon: enemy.icon, hp, maxHp: hp, moves: DATA.balance.movesPerBattle + (state.activeHero === "sana" && state.heroSkills.sana >= 1 ? 1 : 0) + (state.activeHero === "rhea" && state.heroSkills.rhea >= 3 ? 1 : 0) + (state.activeHero === "tara" && state.heroSkills.tara >= 3 ? 1 : 0), board: createPlayableBoard(), specials: createSpecialGrid(), selected: null, resolving: false, skillCharge: 0, comboCount: 0, frenzy: { progress: 0, target: 5, active: 0 }, frenzyBoost: 1, locks: createLocks(0), arcade: true, bossPhaseTriggered: false };
    saveGame(true);
    render();
  }

  function startBattle(level = selectedLevel) {
    if (busy) return;
    syncEnergy();
    if (level > state.campaign.unlocked) {
      showToast("Сначала завершите предыдущий рейд.");
      return;
    }
    if (state.energy.value < 1 && state.raidPasses < 1) {
      showToast("Нет энергии и проходок. Энергия восстанавливается по 1 единице в час или посмотрите видео.");
      return;
    }
    state.daily.raidsPlayed += 1;
    if (state.energy.value > 0) {
      state.energy.value -= 1;
      if (state.energy.value < energyCap()) state.energy.updatedAt = Date.now();
    } else {
      state.raidPasses -= 1;
    }
    const enemy = DATA.enemies[(level - 1) % DATA.enemies.length];
    const modifier = DATA.modifiers[(level - 1) % DATA.modifiers.length];
    const modifiedHp = Math.floor(enemyHP(level) * modifier.hp);
    const board = createPlayableBoard();
    const specials = createSpecialGrid();
    const locks = createLocks(level);
    if (selectedBooster === "bomb") {
      specials[Math.floor(Math.random() * BOARD_SIZE)][Math.floor(Math.random() * BOARD_SIZE)] = "bomb";
      selectedBooster = null;
    }
    battle = {
      level,
      enemy: enemy.name,
      enemyIcon: enemy.icon,
      modifier,
      rewardMultiplier: modifier.reward,
      hp: modifiedHp,
      maxHp: modifiedHp,
      moves: Math.max(12, DATA.balance.movesPerBattle + modifier.moves + (state.activeHero === "sana" && state.heroSkills.sana >= 1 ? 1 : 0) + (state.activeHero === "rhea" && state.heroSkills.rhea >= 3 ? 1 : 0) + (state.activeHero === "tara" && state.heroSkills.tara >= 3 ? 1 : 0)),
      board,
      specials,
      locks,
      selected: null,
      resolving: false,
      skillCharge: 0,
      comboCount: 0, frenzy: { progress: 0, target: 5, active: 0 }, frenzyBoost: 1,
      bossPhaseTriggered: false,
      arcade: false
    };
    saveGame(true);
    activeTab = "campaign";
    render();
  }

  function renderBattleBoardMarkup() {
    return battle.board.map((row, r) => row.map((type, c) => {
      const data = DATA.tiles[type];
      const isSelected = battle.selected && battle.selected[0] === r && battle.selected[1] === c;
      const special = battle.specials && battle.specials[r] && battle.specials[r][c];
      const locked = battle.locks && battle.locks[r] && battle.locks[r][c];
      const clearing = battle.clearing && battle.clearing.includes(r + "," + c);
      return `<button class="tile tile-${data.css} ${isSelected ? "selected" : ""} ${special ? "tile-special tile-special-" + special : ""} ${locked ? "locked" : ""} ${clearing ? "tile-clearing" : ""}" data-cell data-type="${type}" data-special="${special || ""}" data-row="${r}" data-col="${c}" aria-label="${data.name}${locked ? ", заблокировано" : ""}${special ? ", " + specialLabel(special) : ""}, ряд ${r + 1}, колонка ${c + 1}"><span class="tile-icon">${data.icon}</span>${locked ? `<span class="lock-mark" aria-hidden="true">🔒</span>` : ""}${special ? `<span class="special-mark" aria-hidden="true">${specialIcon(special)}</span>` : ""}</button>`;
    }).join("")).join("");
  }

  function renderBattle() {
    if (!battle) return "";
    const hpPercent = clamp(Math.round(battle.hp / battle.maxHp * 100), 0, 100);
    const currentHero = hero();
    const skillLabel = currentHero.id === "rhea" ? "Прицельный удар" : currentHero.id === "mika" ? "Полевой разбор" : "Тактическая передышка";
    const phaseLabel = battle.level % 5 === 0 ? (battle.bossPhaseTriggered ? "БОСС · ЯРОСТЬ" : "БОСС") : "ЦЕЛЬ";
    return `
      <main class="screen battle-screen">
        <div class="battle-top"><button class="battle-back" data-action="leave-battle">← Выйти из боя</button><div class="battle-count" id="battle-moves">ХОДЫ: ${battle.moves}</div></div>
        <section class="battle-objective">
          <div class="enemy-row"><div class="enemy-avatar">${battle.enemyIcon}</div><div><div class="eyebrow" id="battle-enemy-label">${battle.arcade ? "АРКАДА · ВОЛНА " + battle.level : "Противник · рейд " + battle.level}</div><strong style="font-size:12px">${battle.enemy}</strong><div class="healthbar"><span id="battle-health-bar" style="width:${hpPercent}%"></span></div><div class="subtle" id="battle-health-text">${fmt(battle.hp)} / ${fmt(battle.maxHp)} прочности</div></div></div>
          <span class="level-pill" id="battle-phase">${phaseLabel}</span>
        </section>
        <div class="board-wrap"><div class="board" id="battle-board" aria-label="Игровое поле">${renderBattleBoardMarkup()}</div>
          <div class="battle-combo"><span>Цепочка совпадений: <strong id="battle-chain-depth">×${Math.max(0, number(battle.chainDepth))}</strong></span><span>Особые фишки: ↔ линия · ↕ колонна · ✹ бомба · ✦ импульс</span></div>
          <div class="board-legend">
            <span class="legend-item"><i class="legend-dot" style="--dot:#bd7b68"></i> Урон</span>
            <span class="legend-item"><i class="legend-dot" style="--dot:#8ca99a"></i> Детали</span>
            <span class="legend-item"><i class="legend-dot" style="--dot:#9cbd77"></i> Провизия</span>
            <span class="legend-item"><i class="legend-dot" style="--dot:#7caec7"></i> Сплав</span>
            <span class="legend-item"><i class="legend-dot" style="--dot:#c8a86a"></i> Энергия</span>
          </div>
        </div>
        <div class="frenzy-bar ${battle.frenzy.active > 0 ? "active" : ""}" id="frenzy-bar">
          <span>${battle.frenzy.active > 0 ? "ЯРОСТЬ ×2 · " + battle.frenzy.active + " хода" : "Ярость"}</span>
          <div class="frenzy-track"><span style="width:${battle.frenzy.active > 0 ? 100 : Math.min(100, Math.round(battle.frenzy.progress / battle.frenzy.target * 100))}%"></span></div>
        </div>
        <div class="battle-controls">
          <button class="btn btn-secondary" data-action="hero-skill" id="battle-skill" ${battle.skillCharge < 100 ? "disabled" : ""}>${battle.skillCharge < 100 ? skillLabel + " · " + Math.floor(battle.skillCharge) + "%" : skillLabel + " · готов"}</button>
          <button class="btn btn-ghost" data-action="reward-ad" ${busy || state.daily.adClaims >= MAX_ADS ? "disabled" : ""}>▶ Поставка</button>
        </div>
        <p class="battle-tip"><strong>${battle.modifier ? battle.modifier.name + ": " + battle.modifier.description + ". " : ""}</strong>Свайпайте соседние фишки или нажимайте по очереди. Четыре в ряд создают заряд, пять — импульс, а T- и L-комбинации создают бомбу.</p>
      </main>`;
  }


  function heroSkill(heroId) {
    const level = heroLevel();
    if (heroId === "rhea") return { damage: 52 + (level - 1) * 9 };
    if (heroId === "mika") return { scrap: 55 + (level - 1) * 8, alloy: 25 + (level - 1) * 4 };
    if (heroId === "tara") return { damage: 46 + (level - 1) * 8 };
    return { moves: 3 + (level - 1) };
  }

  function useHeroSkill() {
    if (!battle || battle.resolving || battle.skillCharge < 100) return;
    battle.skillCharge = 0;
    sfx("skill");
    const skill = heroSkill(state.activeHero);
    if (skill.damage) {
      battle.hp = Math.max(0, battle.hp - skill.damage);
      showToast("Прицельный удар: -" + skill.damage + " прочности.");
      if (battle.hp <= 0) return winBattle();
    } else if (skill.scrap) {
      state.resources.scrap += skill.scrap;
      state.resources.alloy += skill.alloy;
      showToast("Полевой разбор: детали и сплав собраны.");
    } else {
      battle.moves += skill.moves;
      showToast("Медик поддержала отряд: +" + skill.moves + " хода.");
    }
    saveGame(true);
    render();
  }

  function tileRewards(type, count, multiplier) {
    const reward = DATA.tiles[type].reward;
    if (!reward) return;
    const value = Math.max(1, Math.floor(count * multiplier * (reward === "food" && state.activeHero === "sana" && state.heroSkills.sana >= 2 ? 1.05 : 1)));
    if (reward === "energy") {
      const cap = energyCap();
      const before = state.energy.value;
      state.energy.value = Math.min(cap, state.energy.value + value);
      if (state.energy.value > before && state.energy.value < cap) {
        state.energy.updatedAt = Date.now();
      }
      return;
    }
    state.resources[reward] = number(state.resources[reward]) + value;
  }

  async function resolveMatches(forcedSpecials = []) {
    let cascades = 0;
    let totalCleared = 0;
    while (cascades < MAX_CASCADES && battle && battle.hp > 0) {
      const scanned = scanMatches(battle.board);
      const clearSet = new Set(scanned.matches);
      forcedSpecials.forEach((key) => clearSet.add(key));
      forcedSpecials = [];
      if (clearSet.size === 0) break;

      const lineCounts = new Map();
      scanned.lines.forEach((line) => line.forEach(([r, c]) => {
        const key = r + "," + c;
        lineCounts.set(key, (lineCounts.get(key) || 0) + 1);
      }));
      let spawn = null;
      const crossing = Array.from(lineCounts.entries()).find(([key, count]) => count > 1 && !battle.specials[Number(key.split(",")[0])][Number(key.split(",")[1])]);
      if (crossing) {
        spawn = { key: crossing[0], type: "bomb" };
      } else {
        const longest = scanned.lines.filter((line) => line.length >= 4).sort((x, y) => y.length - x.length)[0];
        if (longest) {
          const point = longest[Math.floor((longest.length - 1) / 2)];
          const key = point[0] + "," + point[1];
          if (!battle.specials[point[0]][point[1]]) {
            spawn = { key, type: longest.length >= 5 ? "nova" : (longest[0][0] === longest[longest.length - 1][0] ? "row" : "column") };
          }
        }
      }

      const queue = Array.from(clearSet);
      const triggered = new Set();
      while (queue.length) {
        const key = queue.pop();
        if (triggered.has(key) || (spawn && key === spawn.key)) continue;
        const [r, c] = key.split(",").map(Number);
        const special = battle.specials[r] && battle.specials[r][c];
        if (!special) continue;
        triggered.add(key);
        battle.specials[r][c] = null;
        blastCells(special, r, c).forEach(([br, bc]) => {
          const blastKey = br + "," + bc;
          if (!clearSet.has(blastKey)) clearSet.add(blastKey);
          if (battle.specials[br][bc] && !triggered.has(blastKey)) queue.push(blastKey);
        });
      }
      if (spawn) {
        const [sr, sc] = spawn.key.split(",").map(Number);
        battle.specials[sr][sc] = spawn.type;
        clearSet.delete(spawn.key);
      }

      battle.clearing = Array.from(clearSet);
      battle.chainDepth = cascades + 1;
      sfx(triggered.size ? "special" : (cascades > 0 ? "cascade" : "clear"));
      updateBattleFrame(false);
      spawnClearParticles(clearSet);
      await wait(135);
      if (!battle) return totalCleared;

      const counts = Object.fromEntries(TILE_TYPES.map((type) => [type, 0]));
      clearSet.forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        const type = battle.board[r][c];
        if (type) counts[type] += 1;
      });
      const cleared = clearSet.size;
      totalCleared += cleared;
      const depotMultiplier = 1 + (state.buildings.depot - 1) * 0.07;
      const lootMultiplier = (1 + (state.activeHero === "mika" ? 0.15 + (heroLevel() - 1) * 0.025 : 0)) * equippedBonus("Броня") * residentMultiplier("depot") * (1 + (state.activeHero === "mika" && state.heroSkills.mika >= 1 ? 0.04 : 0)) * (1 + (state.prestige.level || 0) * 0.02) * (state.shelter.specialization === "quartermaster" ? 1.08 : 1);
      TILE_TYPES.forEach((type) => tileRewards(type, counts[type], depotMultiplier * lootMultiplier));

      const longLineCount = scanned.lines.filter((line) => line.length >= 4).length;
      const baseDamage = cleared * 6;
      const ammoDamage = counts.ammo * 12 * (1 + (state.buildings.workshop - 1) * 0.08) * residentMultiplier("workshop");
      const hqMultiplier = 1 + (state.buildings.hq - 1) * 0.06;
      let skillDamage = 0;
      if (state.activeHero === "rhea") skillDamage += (state.heroSkills.rhea >= 1 ? 0.03 : 0) + (state.heroSkills.rhea >= 2 && battle.level % 5 === 0 ? 0.05 : 0);
      if (state.activeHero === "sana" && state.heroSkills.sana >= 3) skillDamage += 0.03;
      if (state.activeHero === "tara" && state.heroSkills.tara >= 2) skillDamage += 0.04;
      const heroMultiplier = (state.activeHero === "rhea" ? 1.12 + (heroLevel() - 1) * 0.02 : 1) * (1 + skillDamage) * (1 + (state.prestige.level || 0) * 0.02) * (state.shelter.specialization === "bastion" ? 1.05 : 1);
      const weaponMultiplier = equippedBonus("Оружие");
      const specialDamage = triggered.size * 40 * equippedBonus("Модуль") * (state.activeHero === "tara" ? 1.15 + (state.heroSkills.tara >= 1 ? 0.05 : 0) : 1);
      const chainDamage = cascades * 10;
      const rawDamage = Math.max(1, Math.floor((baseDamage + ammoDamage + longLineCount * 20 + specialDamage + chainDamage) * hqMultiplier * heroMultiplier * weaponMultiplier * (battle.frenzyBoost || 1)));
      const damage = Math.min(rawDamage, Math.max(1, Math.floor(battle.maxHp * (battle.arcade ? 0.22 : DATA.balance.raidDamageCap || 0.15))));
      battle.hp = Math.max(0, battle.hp - damage);
      battle.lastDamage = damage;
      battle.comboCount += 1;
      if (triggered.size) updateQuest("special", triggered.size);
      state.campaign.totalMatches += 1;
      state.event.bossDamage += damage;
      state.globalOperation.progress += damage;
      updateQuest("match", 1);

      clearSet.forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        battle.board[r][c] = null;
        battle.specials[r][c] = null;
        battle.locks[r][c] = false;
      });
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        const remaining = [];
        for (let r = BOARD_SIZE - 1; r >= 0; r -= 1) {
          if (battle.board[r][c]) remaining.push({ type: battle.board[r][c], special: battle.specials[r][c] || null, lock: !!(battle.locks && battle.locks[r][c]) });
        }
        for (let r = BOARD_SIZE - 1; r >= 0; r -= 1) {
          const tile = remaining[BOARD_SIZE - 1 - r];
          battle.board[r][c] = tile ? tile.type : createTile();
          battle.specials[r][c] = tile ? tile.special : null;
          battle.locks[r][c] = tile ? !!tile.lock : false;
        }
      }

      cascades += 1;
      const isBoss = battle.level % 5 === 0;
      const threshold = DATA.balance.bossPhaseThreshold || 0.5;
      if (isBoss && !battle.bossPhaseTriggered && battle.hp > 0 && battle.hp <= battle.maxHp * threshold) {
        battle.bossPhaseTriggered = true;
        battle.moves = Math.max(0, battle.moves - 2);
        showToast("Босс вошёл в ярость: отряд потерял 2 хода!");
      }

      battle.clearing = [];
      updateBattleFrame(true);
      await wait(245);
    }

    if (battle && totalCleared > 0) {
      battle.skillCharge = Math.min(100, (battle.skillCharge || 0) + totalCleared * 3);
    }
    if (battle && cascades > 0) {
      battle.frenzy.progress += cascades;
      if (battle.frenzy.progress >= battle.frenzy.target) {
        battle.frenzy.progress = 0;
        battle.frenzy.active = 3;
        sfx("special");
        showToast("Режим ярости: двойной урон в течение 3 ходов!");
      }
    }
    if (battle && battle.hp > 0 && !hasAnyMove(battle.board, battle.specials, battle.locks)) {
      battle.board = createPlayableBoard();
      battle.specials = createSpecialGrid();
      battle.locks = createLocks(battle.level);
      showToast("Поле перестроено: доступных комбинаций больше не было.");
      updateBattleFrame(true);
    }
    if (battle && cascades >= MAX_CASCADES && scanMatches(battle.board).matches.size) {
      battle.board = createPlayableBoard();
      battle.specials = createSpecialGrid();
      battle.locks = createLocks(battle.level);
      showToast("Цепочка стабилизирована после предельного числа каскадов.");
      updateBattleFrame(true);
    }
    if (battle && cascades >= 2) updateQuest("combo", 1);
    return totalCleared;
  }

  async function tapTile(row, col) {
    if (!battle || battle.resolving || row < 0 || col < 0 || row >= BOARD_SIZE || col >= BOARD_SIZE) return;
    if (isLocked(row, col)) return;
    if (!battle.selected) {
      battle.selected = [row, col];
      updateBattleSelection();
      return;
    }
    const [oldRow, oldCol] = battle.selected;
    if (oldRow === row && oldCol === col) {
      battle.selected = null;
      updateBattleSelection();
      return;
    }
    if (Math.abs(oldRow - row) + Math.abs(oldCol - col) !== 1) {
      battle.selected = [row, col];
      updateBattleSelection();
      return;
    }

    const oldValue = battle.board[oldRow][oldCol];
    const oldSpecial = battle.specials[oldRow][oldCol];
    const newValue = battle.board[row][col];
    const newSpecial = battle.specials[row][col];
    battle.board[oldRow][oldCol] = newValue;
    battle.board[row][col] = oldValue;
    battle.specials[oldRow][oldCol] = newSpecial;
    battle.specials[row][col] = oldSpecial;

    updateBattleFrame(true);
    await wait(155);
    if (!battle) return;
    const matches = scanMatches(battle.board).matches;
    const forcedSpecials = [];
    if (oldSpecial) forcedSpecials.push(row + "," + col);
    if (newSpecial) forcedSpecials.push(oldRow + "," + oldCol);
    if (matches.size === 0 && forcedSpecials.length === 0) {
      battle.board[row][col] = newValue;
      battle.board[oldRow][oldCol] = oldValue;
      battle.specials[oldRow][oldCol] = oldSpecial;
      battle.specials[row][col] = newSpecial;
      battle.selected = null;
      updateBattleFrame(true);
      sfx("invalid");
      showToast("Такой ход не создаёт комбинацию.");
      return;
    }

    battle.selected = null;
    battle.frenzyBoost = battle.frenzy.active > 0 ? 2 : 1;
    if (battle.frenzy.active > 0) battle.frenzy.active -= 1;
    battle.moves -= 1;
    battle.resolving = true;
    sfx("swap");
    try {
      await resolveMatches(forcedSpecials);
      if (!battle) return;
      if (battle.hp <= 0) return winBattle();
      if (battle.moves <= 0) return loseBattle();
      battle.resolving = false;
      battle.clearing = [];
      saveGame(true);
      updateBattleFrame(false);
    } catch (error) {
      console.error("Could not resolve the board move", error);
      if (battle) {
        battle.resolving = false;
        battle.clearing = [];
        saveGame(true);
        updateBattleFrame(false);
      }
      showToast("Не удалось завершить ход. Поле сохранено.");
    }
  }


  function updateQuest(id, amount = 1) {
    const mission = DATA.missions.find((item) => item.id === id);
    if (!mission || state.daily.claimed.includes(id)) return;
    state.daily.quests[id] = Math.min(mission.target, number(state.daily.quests[id]) + amount);
  }

  function upgradeBuilding(id) {
    const building = DATA.buildings.find((item) => item.id === id);
    if (!building) return;
    const level = state.buildings[id] || 1;
    if (level >= 8) return showToast("Это здание уже полностью улучшено.");
    const cost = buildingCost(building);
    if (!spend(cost)) return showToast("Не хватает ресурсов для улучшения.");
    state.buildings[id] = level + 1;
    updateQuest("upgrade", 1);
    if (id === "hq") { syncEnergy(); maybeCelebrate("hq", level + 1); }
    saveGame(true);
    render();
    showToast(building.name + " улучшен до уровня " + (level + 1) + ".");
  }

  function upgradeHero(id) {
    const heroData = DATA.heroes.find((item) => item.id === id);
    const owned = state.heroes[id];
    if (!heroData || !owned) return;
    if (!owned.unlocked) {
      if (state.resources.coins < heroData.unlockCost) return showToast("Не хватает жетонов.");
      state.resources.coins -= heroData.unlockCost;
      owned.unlocked = true;
      owned.level = 1;
      saveGame(true);
      render();
      showToast(heroData.name + " присоединилась к отряду.");
      return;
    }
    if (owned.level >= 10) return;
    const cost = 160 + owned.level * 120;
    if (state.resources.coins < cost) return showToast("Не хватает жетонов.");
    state.resources.coins -= cost;
    owned.level += 1;
    saveGame(true);
    render();
    showToast(heroData.name + " повышает уровень.");
  }

  function selectHero(id) {
    if (!state.heroes[id] || !state.heroes[id].unlocked) return;
    state.activeHero = id;
    saveGame(true);
    render();
    showToast("В отряде теперь " + hero().name + ".");
  }

  function buyBooster() {
    if (selectedBooster === "bomb") return;
    if (state.resources.coins < 60) return showToast("Нужно 60 жетонов.");
    state.resources.coins -= 60;
    selectedBooster = "bomb";
    saveGame(true);
    render();
    showToast("Бомба подготовлена к рейду.");
  }

  function grantPlayGoals() {
    let granted = false;
    PLAY_GOALS.forEach((goal) => {
      if (!state.daily.playClaimed.includes(goal.label) && state.daily.playSeconds >= goal.seconds) {
        state.daily.playClaimed.push(goal.label);
        applyRewardBundle(goal.reward);
        showToast("Награда за " + goal.label + " в игре: " + formatBundle(goal.reward) + ".");
        granted = true;
      }
    });
    return granted;
  }

  function claimChest() {
    const chest = DATA.balance.dailyChest;
    if (state.daily.chestClaimed || state.daily.chestProgress < chest.wins) return;
    state.daily.chestClaimed = true;
    applyRewardBundle(chest.reward);
    sfx("reward");
    saveGame(true);
    render();
    showToast("Сундук открыт: " + formatBundle(chest.reward) + ".");
  }

  function claimLoginReward() {
    if (state.daily.loginClaimed) return;
    state.daily.loginClaimed = true;
    const streakBonus = Math.min(Math.max(0, state.loginStreak.count - 1) * 20, 100);
    state.resources.coins += DATA.balance.dailyLogin.coins + streakBonus;
    state.resources.scrap += DATA.balance.dailyLogin.scrap;
    saveGame(true);
    render();
    showToast("Паёк получен: +" + (DATA.balance.dailyLogin.coins + streakBonus) + " жетонов и +" + DATA.balance.dailyLogin.scrap + " деталей." + (streakBonus ? " Серия " + state.loginStreak.count + " дн." : ""));
  }

  function claimMission(id) {
    const mission = DATA.missions.find((item) => item.id === id);
    if (!mission || state.daily.claimed.includes(id)) return;
    if (number(state.daily.quests[id]) < mission.target) return;
    Object.keys(mission.reward).forEach((key) => {
      if (key === "coins") state.resources.coins += mission.reward[key];
      else state.resources[key] = number(state.resources[key]) + mission.reward[key];
    });
    state.daily.claimed.push(id);
    saveGame(true);
    render();
    showToast("Награда за задачу получена.");
  }

  function claimAchievement(id) {
    const achievement = DATA.achievements.find((item) => item.id === id);
    if (!achievement || state.achievements.claimed.includes(id)) return;
    if (achievementProgress(achievement) < achievement.target) return;
    Object.keys(achievement.reward).forEach((key) => {
      if (key === "coins") state.resources.coins += achievement.reward[key];
      else state.resources[key] = number(state.resources[key]) + achievement.reward[key];
    });
    state.achievements.claimed.push(id);
    saveGame(true);
    render();
    showToast("Достижение получено: " + achievement.title + ".");
  }

  function winBattle() {
    if (!battle) return;
    sfx("win");
    const level = battle.level;
    if (battle.arcade) {
      const factor = DATA.balance.arcadeRewardMultiplier || 0.3;
      const reward = { scrap: Math.floor((35 + level * 4) * factor), food: Math.floor((20 + level * 2) * factor), alloy: Math.floor((12 + level) * factor), coins: Math.floor((25 + level * 4) * factor) };
      Object.keys(reward).forEach((key) => { state.resources[key] += reward[key]; });
      state.arcade.best = Math.max(state.arcade.best, level);
      state.arcade.totalWaves += 1;
      state.arcade.xp = number(state.arcade.xp) + 15 + level * 3;
      const next = level + 1;
      const enemy = DATA.enemies[(next - 1) % DATA.enemies.length];
      const hp = enemyHP(next, true);
      battle = { level: next, enemy: enemy.name, enemyIcon: enemy.icon, hp, maxHp: hp, moves: Math.max(12, DATA.balance.movesPerBattle - Math.floor(next / 4)), board: createPlayableBoard(), specials: createSpecialGrid(), selected: null, resolving: false, skillCharge: 0, comboCount: 0, frenzy: { progress: 0, target: 5, active: 0 }, frenzyBoost: 1, locks: createLocks(0), arcade: true, bossPhaseTriggered: false };
      saveGame(true);
      render();
      showToast("Волна " + level + " пройдена. Следующая сильнее!");
      return;
    }

    const stars = battle.moves >= 8 ? 3 : battle.moves >= 4 ? 2 : 1;
    const previousStars = number(state.campaign.stars[level]);
    const improvedStars = stars > previousStars;
    state.campaign.stars[level] = Math.max(previousStars, stars);
    const starBonus = improvedStars ? (stars - previousStars) * 10 : 0;
    const reward = {
      scrap: Math.floor((55 + level * 7) * (battle.rewardMultiplier || 1)),
      food: Math.floor((35 + level * 5) * (battle.rewardMultiplier || 1)),
      alloy: Math.floor((20 + level * 3) * (battle.rewardMultiplier || 1)),
      coins: Math.floor((45 + level * 8 + starBonus) * (battle.rewardMultiplier || 1) * residentMultiplier("hq"))
    };
    const grantedCoins = Math.floor(reward.coins * (state.activeHero === "mika" && state.heroSkills.mika >= 2 ? 1.05 : 1));
    lastWinReward = { scrap: reward.scrap, food: reward.food, alloy: reward.alloy, coins: grantedCoins };
    state.resources.scrap += reward.scrap;
    state.resources.food += reward.food;
    state.resources.alloy += reward.alloy;
    state.resources.coins += grantedCoins;
    state.campaign.wins += 1;
    state.daily.chestProgress = Math.min(DATA.balance.dailyChest.wins, state.daily.chestProgress + 1);
    maybeCelebrate("wins", state.campaign.wins);
    state.globalOperation.progress += 80;
    state.campaign.unlocked = Math.min(30, Math.max(state.campaign.unlocked, level + 1));
    if (level >= 30) state.campaign.completed = true;
    state.collection.blueprints += Math.max(1, Math.floor(level / 8) + (level % 5 === 0 ? 2 : 0));
    if (level % 5 === 0) state.collection.artifacts += 1;
    updateQuest("win", 1);
    battle = null;
    selectedLevel = Math.min(30, Math.max(level + 1, state.campaign.unlocked));
    saveGame(true);
    render();
    const winActions = [
      ...(state.daily.bonusAdClaims < MAX_BONUS_ADS ? [{ text: "Удвоить награду · видео", action: "double-reward" }] : []),
      { text: level >= 30 ? "К карте рейдов" : "Следующий рейд", action: "next-level", primary: true },
      { text: "В убежище", action: "close-modal" }
    ];
    showModal("Победа!", "Отряд вернулся с припасами. Оценка рейда: " + "★".repeat(stars) + "☆".repeat(3 - stars) + (starBonus ? ". Новый рекорд принёс +" + starBonus + " жетонов." : "."), "✦",
      [["+" + fmt(reward.scrap), "детали"], ["+" + fmt(reward.food), "провизия"], ["+" + fmt(reward.alloy), "сплав"], ["+" + fmt(reward.coins), "жетоны"]],
      winActions);
  }


  function loseBattle() {
    if (!battle) return;
    sfx("lose");
    battle.resolving = false;
    battle.clearing = [];
    battle.selected = null;
    const level = battle.level;
    const wasArcade = !!battle.arcade;
    if (wasArcade) {
      state.arcade.best = Math.max(state.arcade.best, level - 1);
      battle = null;
      saveGame(true);
      render();
      showModal("Оборона завершена", "Вы продержались до волны " + level + ". Попробуйте побить рекорд.", "↻",
        [[String(Math.max(0, level - 1)), "волн пройдено"], ["0", "энергии · бесплатно"]],
        [{ text: "Ещё попытка", action: "start-arcade", primary: true }, { text: "Вернуться к карте", action: "close-modal" }]);
      return;
    }
    if (state.daily.bonusAdClaims < MAX_BONUS_ADS) {
      showModal("Ходы закончились", "Посмотрите короткое видео, чтобы вернуть 5 ходов и продолжить рейд без расхода энергии.", "↻",
        [["5", "доп. ходов"], ["0", "энергии"]],
        [
          { text: "Продолжить за видео", action: "continue-for-ad", primary: true },
          { text: "Отступить", action: "confirm-lose" }
        ]);
      return;
    }
    confirmLose();
  }

  function confirmLose() {
    if (!battle) return;
    const level = battle.level;
    battle = null;
    saveGame(true);
    render();
    showModal("Отряд отступил", "Ходы закончились. Пополните энергию и попробуйте ещё раз.", "↻",
      [["0", "награда"], ["1", "энергия за попытку"]],
      [{ text: "Повторить рейд", action: "retry-level", primary: true, level }, { text: "Вернуться к карте", action: "close-modal" }]);
  }

  function leaveBattle() {
    if (!battle) return;
    const level = battle.level;
    const wasArcade = !!battle.arcade;
    if (wasArcade) state.arcade.best = Math.max(state.arcade.best, level - 1);
    battle = null;
    saveGame(true);
    selectedLevel = level;
    render();
    showToast(wasArcade ? "Аркада завершена. Результат сохранён." : "Рейд прерван. Энергия за попытку не возвращается.");
  }

  function showModal(title, message, emblem, rewards, actions) {
    let root = $("#modal-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "modal-root";
      document.body.appendChild(root);
    }
    root.innerHTML = `
      <div class="modal-backdrop" data-action="modal-backdrop">
        <section class="modal" role="dialog" aria-modal="true" aria-label="${title}">
          <button class="modal-close" data-action="close-modal" aria-label="Закрыть сводку">×</button>
          <div class="modal-emblem">${emblem}</div>
          <h2>${title}</h2>
          <p>${message}</p>
          <div class="modal-rewards">${rewards.map((item) => `<div><strong>${item[0]}</strong><br><span style="font-size:9px;color:#a8baad">${item[1]}</span></div>`).join("")}</div>
          <div class="modal-actions">${actions.map((action) => `<button class="btn ${action.primary ? "btn-primary" : "btn-secondary"} btn-block" data-action="${action.action}" ${action.level ? 'data-level="' + action.level + '"' : ""}>${action.text}</button>`).join("")}</div>
        </section>
      </div>`;
  }

  function closeModal() {
    const root = $("#modal-root");
    if (root) root.innerHTML = "";
  }

  function showOfflineModal(gains) {
    const items = [];
    if (gains.energy > 0) items.push(["+" + gains.energy, "энергии"]);
    if (gains.food > 0) items.push(["+" + fmt(gains.food), "провизии"]);
    showModal("Пока вас не было", "Убежище продолжало работать, пока вы отсутствовали. Запасы пополнены.", "☀",
      items,
      [{ text: "Отлично", action: "close-modal", primary: true }]);
  }

  const ONBOARDING_STEPS = [
    { title: "Добро пожаловать в убежище", text: "Город пал, но люди ещё держатся. Вы — командир небольшого убежища. Добывайте припасы, укрепляйте базу и возвращайте контроль над городом.", art: "⌂", hint: "30 секторов кампании · 4 героя · ваше убежище" },
    { title: "Собирайте три в ряд", text: "Свайпните фишку к соседней или нажмите две соседние клетки. Три одинаковых фишки дают урон и ресурсы, четыре и больше создают особые заряды.", art: "⚑", demo: true },
    { title: "Развивайте убежище", text: "Улучшайте здания на главном экране, открывайте жителей и героев, отправляйте экспедиции. Следующая цель всегда видна на главном экране.", art: "✦", hint: "База · Мир · Следующая цель" }
  ];

  function onboardDemo() {
    const layout = [
      ["ammo", "scrap", "food", "alloy", "energy"],
      ["food", "food", "food", "scrap", "ammo"],
      ["alloy", "energy", "scrap", "food", "ammo"]
    ];
    return layout.map((row, r) => row.map((type, c) => {
      const cls = (r === 1 && c >= 1 && c <= 3) ? " match" : "";
      return `<span class="onboard-tile${cls}">${DATA.tiles[type].icon}</span>`;
    }).join("")).join("");
  }

  function showOnboardingStep() {
    const step = clamp(state.chronicle.onboardingStep, 0, ONBOARDING_STEPS.length - 1);
    const item = ONBOARDING_STEPS[step];
    let root = $("#modal-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "modal-root";
      document.body.appendChild(root);
    }
    const demo = item.demo
      ? `<div class="onboard-demo"><div class="onboard-board">${onboardDemo()}</div><div class="onboard-swipe" aria-hidden="true"><span>👆</span></div></div>`
      : (item.hint ? `<div class="onboard-hint">${item.hint}</div>` : "");
    root.innerHTML = `
      <div class="onboard-backdrop">
        <section class="onboard-card" role="dialog" aria-modal="true" aria-label="${item.title}">
          <div class="onboard-art" aria-hidden="true">${item.art}</div>
          <h2>${item.title}</h2>
          <p>${item.text}</p>
          ${demo}
          <div class="onboard-dots">${ONBOARDING_STEPS.map((_, index) => `<span class="onboard-dot ${index === step ? "active" : ""}"></span>`).join("")}</div>
          <div class="onboard-actions">
            <button class="btn btn-secondary" data-action="onboarding-skip">Пропустить</button>
            <button class="btn btn-primary" data-action="onboarding-next">${step === ONBOARDING_STEPS.length - 1 ? "Начать игру" : "Далее"}</button>
          </div>
        </section>
      </div>`;
  }

  function advanceOnboarding() {
    if (state.chronicle.onboardingStep >= ONBOARDING_STEPS.length - 1) {
      state.chronicle.onboardingCompleted = true;
      state.chronicle.onboardingStep = 0;
      activeTab = "campaign";
      saveGame(true);
      closeModal();
      render();
      showToast("Обучение завершено. Удачи за периметром!");
      return;
    }
    state.chronicle.onboardingStep += 1;
    saveGame(true);
    showOnboardingStep();
  }

  function showRules() {
    showModal("Как играть", "Меняйте соседние элементы свайпом или нажатием. Три одинаковых элемента дают урон и ресурсы. Четыре создают линейный заряд, пять — импульс, а T- и L-комбинации создают бомбу. Боссы на каждом пятом секторе переходят в ярость на половине здоровья и отнимают два хода.", "⌘",
      [["7×7", "размер поля"], [String(DATA.balance.movesPerBattle), "ходов в рейде"], [String(DATA.heroes.length), "героя"]],
      [{ text: "Пройти обучение", action: "replay-onboarding" }, { text: "Понятно", action: "close-modal", primary: true }]);
  }

  function toggleSound() {
    state.settings.sound = !state.settings.sound;
    if (window.SFX) window.SFX.setEnabled(state.settings.sound);
    saveGame(true);
    render();
    if (state.settings.sound) sfx("click");
  }

  function showToast(message) {
    const element = $("#toast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove("show"), 2600);
  }

  function maybeCelebrate(type, value) {
    const milestones = { wins: [1, 5, 10, 25, 50, 100], hq: [4, 8] };
    if (!(milestones[type] || []).includes(value)) return;
    const label = type === "wins" ? "Победа №" + value + "!" : "Штаб уровня " + value + "!";
    sfx("win");
    showToast("🎉 " + label + " Убежище растёт.");
  }

  function spawnClearParticles(clearSet) {
    const board = $("#battle-board");
    if (!board) return;
    clearSet.forEach((key) => {
      const [r, c] = key.split(",").map(Number);
      const tile = board.querySelector('.tile[data-row="' + r + '"][data-col="' + c + '"]');
      if (!tile) return;
      const rect = tile.getBoundingClientRect();
      const boardRect = board.getBoundingClientRect();
      const x = rect.left - boardRect.left + rect.width / 2;
      const y = rect.top - boardRect.top + rect.height / 2;
      for (let i = 0; i < 4; i += 1) {
        const p = document.createElement("span");
        p.className = "clear-particle";
        p.style.left = x + "px";
        p.style.top = y + "px";
        p.style.setProperty("--dx", (Math.random() * 44 - 22) + "px");
        p.style.setProperty("--dy", (Math.random() * -40 - 10) + "px");
        board.appendChild(p);
        setTimeout(() => { if (p.parentNode) p.remove(); }, 650);
      }
    });
  }

  function captureBoardCells(board) {
    return Array.from(board.querySelectorAll(".tile")).filter((node) => !node.classList.contains("tile-clearing")).map((node) => ({
      node,
      col: number(node.dataset.col),
      type: node.dataset.type,
      rect: node.getBoundingClientRect()
    }));
  }

  function animateBoardTransitions(board, previousCells) {
    const nextCells = Array.from(board.querySelectorAll(".tile"));
    const used = new Set();
    nextCells.forEach((node) => {
      const col = number(node.dataset.col);
      const type = node.dataset.type;
      const rect = node.getBoundingClientRect();
      let best = null;
      let bestDistance = Infinity;
      previousCells.forEach((old) => {
        if (used.has(old.node) || old.type !== type) return;
        const dx = old.rect.left - rect.left, dy = old.rect.top - rect.top;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < bestDistance) { bestDistance = distance; best = old; }
      });
      if (best) {
        used.add(best.node);
        const deltaX = best.rect.left - rect.left, deltaY = best.rect.top - rect.top;
        if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
          node.style.transition = "none"; node.style.transform = "translate(" + deltaX + "px," + deltaY + "px) scale(.96)"; node.style.zIndex = "4";
          requestAnimationFrame(() => { node.style.transition = "transform 260ms cubic-bezier(.2,.75,.25,1)"; node.style.transform = ""; setTimeout(() => { node.style.zIndex = ""; node.style.transition = ""; }, 280); });
        }
      } else {
        node.classList.add("tile-fall");
      }
    });
  }

  function updateBattleHud() {
    if (!battle) return;
    const moves = $("#battle-moves");
    if (moves) moves.textContent = "ХОДЫ: " + battle.moves;
    const health = $("#battle-health-bar");
    if (health) health.style.width = clamp(Math.round(battle.hp / battle.maxHp * 100), 0, 100) + "%";
    const healthText = $("#battle-health-text");
    if (healthText) healthText.textContent = fmt(battle.hp) + " / " + fmt(battle.maxHp) + " прочности";
    const phase = $("#battle-phase");
    if (phase) phase.textContent = battle.level % 5 === 0 ? (battle.bossPhaseTriggered ? "БОСС · ЯРОСТЬ" : "БОСС") : "ЦЕЛЬ";
    const enemyAvatar = $(".battle-objective .enemy-avatar");
    if (enemyAvatar && battle.hitFlash) {
      enemyAvatar.classList.remove("enemy-hit");
      void enemyAvatar.offsetWidth;
      enemyAvatar.classList.add("enemy-hit");
      battle.hitFlash = false;
      setTimeout(() => enemyAvatar.classList.remove("enemy-hit"), 320);
    }
    const chain = $("#battle-chain-depth");
    if (chain) chain.textContent = "×" + Math.max(0, number(battle.chainDepth));
    const frenzyBar = $("#frenzy-bar");
    if (frenzyBar && battle.frenzy) {
      const active = battle.frenzy.active > 0;
      const pct = active ? 100 : Math.min(100, Math.round(battle.frenzy.progress / battle.frenzy.target * 100));
      frenzyBar.classList.toggle("active", active);
      const frenzyLabel = frenzyBar.querySelector("span");
      if (frenzyLabel) frenzyLabel.textContent = active ? "ЯРОСТЬ ×2 · " + battle.frenzy.active + " хода" : "Ярость";
      const frenzyFill = frenzyBar.querySelector(".frenzy-track span");
      if (frenzyFill) frenzyFill.style.width = pct + "%";
    }
    const skill = $("#battle-skill");
    if (skill) {
      const activeHero = hero();
      const label = activeHero.id === "rhea" ? "Прицельный удар" : activeHero.id === "mika" ? "Полевой разбор" : activeHero.id === "tara" ? "Осколочный заряд" : "Тактическая передышка";
      skill.disabled = battle.skillCharge < 100 || !!battle.resolving;
      skill.textContent = battle.skillCharge < 100 ? label + " · " + Math.floor(battle.skillCharge) + "%" : label + " · готов";
    }
    const headerValues = {
      energy: fmt(state.energy.value) + " / " + fmt(energyCap()),
      scrap: fmt(state.resources.scrap),
      food: fmt(state.resources.food),
      alloy: fmt(state.resources.alloy),
      coins: fmt(state.resources.coins)
    };
    Object.keys(headerValues).forEach((key) => {
      const value = $(".resource." + key + " .resource-value");
      if (value) value.textContent = headerValues[key];
    });
  }

  function updateBattleFrame(animate = false) {
    if (!battle) return;
    const board = $("#battle-board");
    if (!board) return;
    const previousCells = animate ? captureBoardCells(board) : [];
    board.innerHTML = renderBattleBoardMarkup();
    if (animate) animateBoardTransitions(board, previousCells);
    updateBattleHud();
  }

  function updateBattleSelection() {
    if (!battle) return;
    const selected = battle.selected;
    document.querySelectorAll("#battle-board .tile").forEach((node) => {
      const isSelected = selected &&
        number(node.dataset.row) === selected[0] &&
        number(node.dataset.col) === selected[1];
      node.classList.toggle("selected", !!isSelected);
    });
  }



  function currentWeekKey(){const d=new Date(),y=new Date(d.getFullYear(),0,1);return d.getFullYear()+"-W"+Math.ceil((((d-y)/86400000)+y.getDay()+1)/7);}
  function ensureEventWeek(){const k=currentWeekKey();if(state.event.week!==k)state.event={week:k,bossDamage:0,claimed:false};}
  function equippedBonus(slot){const x=DATA.equipment.find(i=>i.id===state.armory.equipped[slot]);return x?1+x.bonus*(1+(state.armory.levels[x.id]||0)*0.25):1;}
  function remainingLabel(endsAt) {
    const ms = Math.max(0, number(endsAt) - Date.now());
    if (!ms) return 'Готово к получению';
    const hours = Math.floor(ms / 3600000), minutes = Math.ceil((ms % 3600000) / 60000);
    return hours ? hours + ' ч ' + minutes + ' мин' : minutes + ' мин';
  }
  function startExpedition(id) {
    const item = DATA.expeditions.find(x => x.id === id);
    if (!item || state.expeditions.active || state.expeditions.claimed.includes(id) || state.campaign.unlocked < item.requirement) return;
    const now = Date.now(); state.expeditions.active = {id:id,startedAt:now,endsAt:now+item.durationMs};
    saveGame(true); render(); showToast('Отряд отправлен. Вернитесь позже за добычей.');
  }
  function claimExpedition(id) {
    const item = DATA.expeditions.find(x => x.id === id), active = state.expeditions.active;
    if (!item || !active || active.id !== id || Date.now() < active.endsAt || state.expeditions.claimed.includes(id)) return;
    const expeditionBonus = (state.activeHero === "mika" && state.heroSkills.mika >= 3 ? 1.1 : 1) * (state.shelter.specialization === "rangers" ? 1.1 : 1);
    Object.entries(item.reward).forEach(([key,value]) => { state.resources[key] += Math.floor(value * expeditionBonus); });
    state.collection.blueprints += number(item.blueprints); state.collection.artifacts += number(item.artifacts);
    state.expeditions.claimed.push(id); state.expeditions.active = null;
    saveGame(true); render(); showToast('Экспедиция завершена: добыча доставлена.');
  }
  function renderExpeditions() {
    const active = state.expeditions.active;
    let html = '<main class="screen"><div class="section-head"><div><div class="eyebrow">За пределами периметра</div><h1>Карта экспедиций</h1></div></div>';
    html += '<section class="panel panel-pad"><div class="eyebrow">Экспедиционный отряд</div><strong>' + (active ? DATA.expeditions.find(x=>x.id===active.id).name : 'Свободен') + '</strong><p class="subtle">' + (active ? remainingLabel(active.endsAt) : 'Можно отправить отряд на одно задание. Добыча выдаётся после возвращения.') + '</p></section><section class="expedition-map">';
    html += DATA.expeditions.map((x,i) => {
      const open = state.campaign.unlocked >= x.requirement, done = state.expeditions.claimed.includes(x.id), isActive = active && active.id === x.id, ready = isActive && Date.now() >= active.endsAt;
      const loot = Object.entries(x.reward).map(([k,v]) => v + ' ' + ({scrap:'дет.',food:'пров.',alloy:'спл.',coins:'жет.'}[k])).join(' · ');
      const extra = [x.blueprints ? x.blueprints+' черт.' : '', x.artifacts ? x.artifacts+' арт.' : ''].filter(Boolean).join(' · ');
      const action = isActive ? 'claim-expedition' : 'start-expedition';
      const label = done ? 'Пройдено' : isActive ? (ready ? 'Забрать добычу' : remainingLabel(active.endsAt)) : open ? (active ? 'Отряд занят' : 'Отправить · '+Math.round(x.durationMs/3600000)+' ч') : 'Закрыто';
      const disabled = !open || done || (active && !isActive) || (isActive && !ready);
      return '<article class="expedition-node '+(open?'open':'locked')+'"><div class="expedition-icon">'+['⌖','▤','✚','ϟ','☣'][i]+'</div><div class="expedition-copy"><strong>'+x.name+'</strong><span>'+x.danger+' опасность · сектор '+x.requirement+'+</span><p>'+x.description+'</p><small>'+loot+(extra?' · '+extra:'')+'</small></div><button class="btn btn-small '+(ready?'btn-primary':'btn-secondary')+'" data-action="'+action+'" data-id="'+x.id+'" '+(disabled?'disabled':'')+'>'+label+'</button></article>';
    }).join('');
    return html + '</section></main>';
  }

  function startCraft(id) {
    const x=DATA.equipment.find(item=>item.id===id);
    if(!x||state.armory.crafting||state.collection.blueprints<x.blueprintCost||!spend(x.cost)) return showToast('Не хватает ресурсов, чертежей или мастерская занята.');
    state.collection.blueprints-=x.blueprintCost; const now=Date.now(); state.armory.crafting={id:id,startedAt:now,endsAt:now+x.craftMs};
    saveGame(true); render(); showToast('Производство запущено. Снаряжение будет готово позже.');
  }
  function collectCraft() {
    const job=state.armory.crafting; if(!job||Date.now()<job.endsAt) return;
    const x=DATA.equipment.find(item=>item.id===job.id); if(!x) return;
    if(!state.armory.owned.includes(x.id))state.armory.owned.push(x.id);state.armory.copies[x.id]=number(state.armory.copies[x.id])+1;state.armory.crafting=null; saveGame(true); render(); showToast(x.name+' готово. Теперь его можно экипировать.');
  }

  function equipEquipment(id) {
    const x=DATA.equipment.find(item=>item.id===id);
    if(!x||!state.armory.owned.includes(id)) return;
    state.armory.equipped[x.slot]=id; saveGame(true); render(); showToast('Снаряжение обновлено.');
  }

  function renderEvents() {
    ensureEventWeek(); ensureOperationWeek();
    const total = 1200, progress = Math.min(total, state.event.bossDamage);
    const op = DATA.globalOperation, opProgress = Math.min(op.target, state.globalOperation.progress);
    return '<main class="screen"><div class="section-head"><div><div class="eyebrow">Ограниченные операции</div><h1>События</h1></div><div class="level-pill">НЕДЕЛЯ</div></div>' +
      '<section class="event-boss"><div class="boss-art">☣</div><div class="eyebrow">ЕЖЕНЕДЕЛЬНЫЙ БОСС</div><h2>Титан заражённых</h2><p>Наносите урон в рейдах. Вклад обновляется каждую неделю.</p><div class="mission-progress"><div class="progress-track"><span style="width:' + Math.round(progress / total * 100) + '%"></span></div><small>' + fmt(progress) + ' / ' + fmt(total) + '</small></div><div class="building-cost">Награда: 120 жетонов · 70 сплава · 2 артефакта</div><button class="btn btn-primary btn-block" data-action="claim-event" ' + (progress < total || state.event.claimed ? 'disabled' : '') + '>' + (state.event.claimed ? 'Получено' : 'Забрать награду') + '</button></section>' +
      '<section class="panel panel-pad" style="margin-top:12px"><div class="eyebrow">Операция недели</div><h2>' + op.title + '</h2><p class="subtle">Вносите вклад, нанося урон в рейдах. В текущей версии вклад хранится локально на устройстве; общий серверный счётчик игроков потребует отдельного сервера.</p><div class="mission-progress"><div class="progress-track"><span style="width:' + Math.round(opProgress / op.target * 100) + '%"></span></div><small>' + fmt(opProgress) + ' / ' + fmt(op.target) + '</small></div><div class="building-cost">Награда: ' + op.reward.coins + ' жетонов · ' + op.reward.alloy + ' сплава · ' + op.reward.artifacts + ' артефакта</div><button class="btn btn-primary btn-block" data-action="claim-global-operation" ' + (opProgress < op.target || state.globalOperation.claimed ? 'disabled' : '') + '>' + (state.globalOperation.claimed ? 'Получено' : 'Забрать награду') + '</button></section>' +
      '<section class="panel panel-pad" style="margin-top:12px"><div class="eyebrow">Сезонная операция</div><h2>Возвращение к источнику</h2><p class="subtle">Выполняйте этапы кампании, собирайте припасы и пополняйте архив находок.</p><div class="mission-list">' +
      DATA.seasonGoals.map(g => { const done = state.campaign.wins >= g.target, claimed = state.season.claimed.includes(g.id); return '<article class="mission"><div class="mission-head"><div class="mission-name">' + g.target + ' побед в кампании</div><div class="mission-reward">' + Object.entries(g.reward).map(([k,v]) => v + ' ' + ({ coins:'жет.', scrap:'дет.', alloy:'спл.' }[k])).join(' · ') + '</div></div><div class="mission-progress"><div class="progress-track"><span style="width:' + Math.min(100, Math.round(state.campaign.wins / g.target * 100)) + '%"></span></div><small>' + Math.min(g.target, state.campaign.wins) + '/' + g.target + '</small></div><button class="btn btn-small ' + (done && !claimed ? 'btn-primary' : 'btn-secondary') + '" data-action="claim-season" data-id="' + g.id + '" ' + (!done || claimed ? 'disabled' : '') + '>' + (claimed ? 'Получено' : 'Забрать') + '</button></article>'; }).join('') +
      '</div><div class="hero-stats"><div class="hero-stat"><strong>' + state.collection.blueprints + '</strong><span>чертежей</span></div><div class="hero-stat"><strong>' + state.collection.artifacts + '</strong><span>артефактов</span></div><div class="hero-stat"><strong>' + state.campaign.wins + '</strong><span>побед</span></div></div></section></main>';
  }
  function claimEvent(){ensureEventWeek();if(state.event.bossDamage<1200||state.event.claimed)return;state.resources.coins+=120;state.resources.alloy+=70;state.collection.artifacts+=2;state.event.claimed=true;saveGame(true);render();showToast("Еженедельная награда получена!");}
  function claimSeason(id){const g=DATA.seasonGoals.find(x=>x.id===id);if(!g||state.campaign.wins<g.target||state.season.claimed.includes(id))return;Object.entries(g.reward).forEach(([k,v])=>state.resources[k]+=v);state.season.claimed.push(id);saveGame(true);render();showToast("Этап сезонной операции завершён!");}
  function renderCollection(){return `<main class="screen"><div class="section-head"><div><div class="eyebrow">Найденное за стенами</div><h1>Коллекция</h1></div></div><section class="collection-grid"><article class="collection-card"><div>▤</div><strong>${state.collection.blueprints}</strong><span>Чертежи</span><small>Находки для будущих улучшений убежища.</small></article><article class="collection-card"><div>✧</div><strong>${state.collection.artifacts}</strong><span>Артефакты</span><small>Редкие трофеи за боссов и экспедиции.</small></article></section><section class="panel panel-pad" style="margin-top:12px"><div class="equipped-list"><div><span>Секторов открыто</span><strong>${state.campaign.unlocked}/30</strong></div><div><span>Экспедиций пройдено</span><strong>${state.expeditions.claimed.length}/5</strong></div></div></section></main>`;}
  function claimBlueprint(){state.collection.blueprints++;saveGame(true);render();}

  function residentMultiplier(building) {
    const id = state.residents.assigned[building];
    if (!id) return 1;
    return ({ engineer: 1.05, farmer: 1.1, quartermaster: 1.06, scout: 1.05 })[id] || 1;
  }
  function ensureOperationWeek() {
    const key = currentWeekKey();
    if (state.globalOperation.week !== key) state.globalOperation = { week: key, progress: 0, claimed: false };
  }
  function ensureRadioSignal() {
    if (state.radio.active) return;
    if (!state.radio.lastAt || Date.now() - state.radio.lastAt >= 6 * 60 * 60 * 1000) {
      const item = DATA.radioSignals[Math.floor(Math.random() * DATA.radioSignals.length)];
      state.radio.active = { id: item.id, createdAt: Date.now() };
      saveGame(true);
    }
  }
  function residentRecruit(id) {
    const item = DATA.residents.find(x => x.id === id);
    if (!item || state.residents.owned.includes(id)) return;
    if (state.resources.coins < item.cost) return showToast("Не хватает жетонов.");
    state.resources.coins -= item.cost;
    state.residents.owned.push(id);
    saveGame(true); render(); showToast(item.name + " присоединился к убежищу.");
  }
  function residentAssign(id) {
    const item = DATA.residents.find(x => x.id === id);
    if (!item || !state.residents.owned.includes(id)) return;
    Object.keys(state.residents.assigned).forEach(key => { if (state.residents.assigned[key] === id) delete state.residents.assigned[key]; });
    state.residents.assigned[item.building] = id;
    saveGame(true); render(); showToast(item.name + " назначен специалистом.");
  }
  function claimRegion(id) {
    const item = DATA.regions.find(x => x.id === id);
    if (!item || state.campaign.unlocked < item.sector || state.world.claimed.includes(id)) return;
    Object.entries(item.reward).forEach(([key, value]) => { state.resources[key] += value; });
    state.world.claimed.push(id); saveGame(true); render(); showToast("Регион обследован. Добыча доставлена.");
  }
  function startDefense(sectorId) {
    if (state.defense.active) return showToast("Оборона уже проводится.");
    const defenseCooldown = 24 * 60 * 60 * 1000;
    if (state.defense.lastAt && Date.now() - state.defense.lastAt < defenseCooldown) return showToast("Следующая тревога будет доступна через " + remainingLabel(state.defense.lastAt + defenseCooldown) + ".");
    if (state.resources.food < 25) return showToast("Для подготовки нужно 25 провизии.");
    const sector = DATA.defenseSectors.find((s) => s.id === sectorId) || DATA.defenseSectors[0];
    state.resources.food -= 25;
    const guard = state.activeHero;
    const chance = clamp(55 + state.buildings.hq * 4 + state.heroes[guard].level * 3 + state.heroSkills.sana * 4 + (state.shelter.specialization === "bastion" ? 8 : 0) + sector.risk, 40, 92);
    const success = Math.random() * 100 < chance;
    const now = Date.now();
    state.defense.active = { startedAt: now, endsAt: now + 2 * 60 * 60 * 1000, guard, success, sector: sector.id, rewardMult: sector.rewardMult };
    state.defense.lastAt = now;
    saveGame(true); render(); showToast("Отряд выдвинулся: " + sector.name + ". Результат через 2 часа.");
  }
  function claimDefense() {
    const active = state.defense.active;
    if (!active || Date.now() < active.endsAt) return;
    state.defense.active = null;
    if (active.success) {
      state.defense.wins += 1;
      const m = number(active.rewardMult) || 1;
      state.resources.scrap += Math.floor(90 * m); state.resources.alloy += Math.floor(25 * m); state.resources.coins += Math.floor(65 * m);
      state.collection.blueprints += 1;
      showToast("Атака отражена! Получены припасы и чертёж.");
    } else {
      state.resources.scrap += 20;
      showToast("Убежище устояло, но часть запасов потеряна.");
    }
    saveGame(true); render();
  }
  function resolveRadio(choiceId) {
    const active = state.radio.active;
    const item = active && DATA.radioSignals.find(x => x.id === active.id);
    const choice = item && item.choices.find(x => x.id === choiceId);
    if (!choice) return;
    if (choice.cost && !canAfford(choice.cost)) return showToast("Не хватает ресурсов для этого решения.");
    if (choice.cost) spend(choice.cost);
    Object.entries(choice.reward || {}).forEach(([key, value]) => {
      if (key === "artifacts") state.collection.artifacts += value;
      else state.resources[key] += value;
    });
    state.radio.history.push({ id: item.id, at: Date.now(), choice: choiceId });
    state.radio.history = state.radio.history.slice(-10);
    state.radio.active = null; state.radio.lastAt = Date.now();
    saveGame(true); render(); showToast(choice.text);
  }
  function upgradeHeroSkill(id) {
    if (!state.heroes[id] || !state.heroes[id].unlocked) return showToast("Сначала откройте этого героя.");
    const level = number(state.heroSkills[id]);
    if (level >= 3) return;
    const cost = { coins: 90 + level * 110, alloy: 12 + level * 8 };
    if (!canAfford(cost)) return showToast("Не хватает ресурсов для навыка.");
    spend(cost); state.heroSkills[id] = level + 1;
    saveGame(true); render(); showToast("Навык героя улучшен.");
  }
  function claimGlobalOperation() {
    ensureOperationWeek();
    const op = DATA.globalOperation;
    if (state.globalOperation.progress < op.target || state.globalOperation.claimed) return;
    state.resources.coins += op.reward.coins; state.resources.alloy += op.reward.alloy;
    state.collection.artifacts += op.reward.artifacts; state.globalOperation.claimed = true;
    saveGame(true); render(); showToast("Награда операции получена.");
  }
  function hardReset() {
    showModal("Сбросить прогресс?", "Будет удалено всё: кампания, ресурсы, герои, здания и настройки. Это действие необратимо.", "⚠",
      [],
      [
        { text: "Отмена", action: "close-modal" },
        { text: "Да, продолжить", action: "hard-reset-confirm", primary: true }
      ]);
  }

  function confirmHardReset() {
    showModal("Точно удалить всё?", "Прогресс нельзя будет восстановить. Начнётся новое убежище с нуля.", "⚠",
      [],
      [
        { text: "Отмена", action: "close-modal" },
        { text: "Сбросить всё", action: "hard-reset-final", primary: true }
      ]);
  }

  function performHardReset() {
    state = createDefaultSave();
    persistLocal();
    persistCloud();
    closeModal();
    activeTab = "base";
    render();
    showToast("Прогресс полностью сброшен.");
  }

  function performPrestige() {
    if (!state.campaign.completed || state.buildings.hq < 8 || state.campaign.wins < 45) return showToast("Нужны завершённая кампания, штаб 8 уровня и 45 побед.");
    showModal("Начать новый цикл?", "Сбросятся кампания, уровни зданий, базовые ресурсы, экспедиции и открытие регионов. Герои, навыки, жители, экипировка и коллекция сохранятся. Продолжить?", "↻", [], [
      { text: "Отмена", action: "close-modal" },
      { text: "Подтвердить престиж", action: "confirm-prestige", primary: true }
    ]);
  }
  function confirmPrestige() {
    if (!state.campaign.completed || state.buildings.hq < 8 || state.campaign.wins < 45) return showToast("Условия престижа больше не выполнены.");
    state.prestige.level += 1;
    state.resources = { ...DATA.balance.startingResources };
    state.campaign = { unlocked: 1, wins: 0, totalMatches: 0, completed: false, stars: {} };
    state.buildings = { hq: 1, workshop: 1, hydro: 1, depot: 1 };
    state.energy = { value: DATA.balance.energyCap, updatedAt: Date.now() };
    const dailyDefaults = createDailyState();
    state.daily = { ...state.daily, quests: dailyDefaults.quests, raidsPlayed: 0 };
    state.expeditions = { claimed: [], active: null }; state.world.claimed = []; state.world.shelters = [];
    state.defense.active = null; state.radio.active = null;
    state.globalOperation = { week: currentWeekKey(), progress: 0, claimed: false };
    state.collection.artifacts += 1;
    saveGame(true); activeTab = "base"; render();
    showModal("Новый рубеж", "Убежище начинает новый цикл. Герои, навыки, экипировка и редкие находки сохранены. Постоянный бонус к урону и добыче: +" + (state.prestige.level * 2) + "%.", "✦",
      [[String(state.prestige.level), "престиж"], ["+" + (state.prestige.level * 2) + "%", "постоянный бонус"], ["1", "артефакт"]],
      [{ text: "Продолжить", action: "close-modal", primary: true }]);
  }
  function upgradeEquipment(id) {
    const item = DATA.equipment.find(x => x.id === id);
    if (!item || !state.armory.owned.includes(id)) return;
    const level = number(state.armory.levels[id]);
    if (level >= 5) return;
    const cost = { scrap: 70 + level * 55, alloy: 18 + level * 14 };
    if (!canAfford(cost)) return showToast("Не хватает материалов для улучшения.");
    spend(cost); state.armory.levels[id] = level + 1;
    saveGame(true); render(); showToast("Уровень экипировки повышен.");
  }
  function dismantleEquipment(id) {
    const item = DATA.equipment.find(x => x.id === id);
    if (!item || !state.armory.owned.includes(id) || state.armory.equipped[item.slot] === id) return showToast("Сначала снимите предмет.");
    if (number(state.armory.copies[id]) <= 1) return showToast("Последний экземпляр нельзя разобрать.");
    state.armory.copies[id] -= 1; state.resources.scrap += 45; state.resources.alloy += 12;
    saveGame(true); render(); showToast("Дубликат разобран на материалы.");
  }

  function renderResidentsSection(){return renderResidents().replace('<main class="screen">','').replace('</main>','');}
  function claimSecretShelter(id){const item=DATA.secretShelters.find(x=>x.id===id);if(!item||state.campaign.unlocked<item.sector||state.world.shelters.includes(id))return;applyRewardBundle(item.reward);state.collection.blueprints+=number(item.blueprints);state.collection.artifacts+=number(item.artifacts);state.world.shelters.push(id);saveGame(true);render();showToast('Секретное убежище обследовано. Припасы и записи доставлены.');}
  function applyRewardBundle(bundle){Object.entries(bundle||{}).forEach(([key,value])=>{if(key==='blueprints')state.collection.blueprints+=number(value);else if(key==='artifacts')state.collection.artifacts+=number(value);else if(Object.prototype.hasOwnProperty.call(state.resources,key))state.resources[key]+=number(value);});}
  function formatBundle(bundle){const labels={scrap:'дет.',food:'пров.',alloy:'спл.',coins:'жет.',blueprints:'черт.',artifacts:'арт.'};return Object.entries(bundle||{}).filter(([,value])=>number(value)>0).map(([key,value])=>number(value)+' '+(labels[key]||key)).join(' · ');}
  function ensureCaravanDate(){if(!state.caravan||state.caravan.date!==todayKey())state.caravan={date:todayKey(),claimed:[]};}
  function caravanOffersForToday(){const day=Math.floor(new Date(todayKey()+'T00:00:00').getTime()/86400000),count=DATA.caravanOffers.length;return [0,1,2].map(offset=>DATA.caravanOffers[(day+offset)%count]);}
  function claimCaravanOffer(id){ensureCaravanDate();const offer=caravanOffersForToday().find(x=>x.id===id);if(!offer||state.caravan.claimed.includes(id))return;if(!canAfford(offer.cost))return showToast('Не хватает ресурсов для обмена.');if(!spend(offer.cost))return;applyRewardBundle(offer.reward);state.caravan.claimed.push(id);saveGame(true);render();showToast('Караван: получено '+formatBundle(offer.reward)+'.');}
  function renderCaravan(){ensureCaravanDate();return '<section class="panel panel-pad caravan-panel"><div class="eyebrow">СТРАНСТВУЮЩИЙ ТОРГОВЕЦ</div><div class="section-head"><div><h2>Караван у периметра</h2><p class="subtle">Ассортимент меняется каждый местный день. Каждый обмен доступен один раз.</p></div><span class="level-pill">3 ПРЕДЛОЖЕНИЯ</span></div><div class="caravan-grid">'+caravanOffersForToday().map(offer=>{const claimed=state.caravan.claimed.includes(offer.id),afford=canAfford(offer.cost);return '<article class="caravan-offer"><strong>'+offer.name+'</strong><p>'+offer.description+'</p><div class="caravan-trade"><span>Отдаёте<br><b>'+formatBundle(offer.cost)+'</b></span><i>→</i><span>Получаете<br><b>'+formatBundle(offer.reward)+'</b></span></div><button class="btn btn-small '+(claimed?'btn-secondary':'btn-primary')+'" data-action="claim-caravan" data-id="'+offer.id+'" '+(claimed||!afford?'disabled':'')+'>'+(claimed?'Обмен совершён':afford?'Обменять':'Не хватает ресурсов')+'</button></article>';}).join('')+'</div></section>';}
  function availableStoryEvent(){return DATA.storyEvents.find(event=>state.campaign.unlocked>=event.sector&&!state.story.seen.includes(event.id))||null;}
  function resolveStoryChoice(eventId,choiceId){const event=DATA.storyEvents.find(x=>x.id===eventId);if(!event||state.story.seen.includes(eventId)||state.campaign.unlocked<event.sector)return;const choice=event.choices.find(x=>x.id===choiceId);if(!choice)return;if(choice.cost&&!canAfford(choice.cost))return showToast('Не хватает ресурсов для этого решения.');if(choice.cost&&!spend(choice.cost))return;applyRewardBundle(choice.reward);state.story.seen.push(eventId);state.story.decisions.push({eventId,choiceId,at:Date.now()});state.story.decisions=state.story.decisions.slice(-20);saveGame(true);render();showToast(choice.text);}
  function renderStoryEncounter(){const event=availableStoryEvent();if(!event)return '<section class="panel panel-pad story-panel"><div class="eyebrow">ХРОНИКИ ГОРОДА</div><h2>История продолжается</h2><p class="subtle">Пройдено сюжетных решений: '+state.story.seen.length+'/'+DATA.storyEvents.length+'. Новые эпизоды открываются по мере продвижения по секторам.</p><div class="equipped-list">'+state.story.decisions.slice(-4).reverse().map(d=>{const e=DATA.storyEvents.find(x=>x.id===d.eventId),c=e&&e.choices.find(x=>x.id===d.choiceId);return '<div><span>'+(e?e.title:'Эпизод')+'</span><strong>'+(c?c.label:'Решение принято')+'</strong></div>';}).join('')+'</div></section>';return '<section class="panel panel-pad story-panel"><div class="eyebrow">СЮЖЕТНЫЙ ЭПИЗОД · СЕКТОР '+event.sector+'</div><h2>'+event.title+'</h2><p class="subtle">'+event.text+'</p><div class="story-choices">'+event.choices.map(choice=>{const afford=!choice.cost||canAfford(choice.cost);return '<article class="story-choice"><strong>'+choice.label+'</strong><span>'+(choice.cost?'Цена: '+formatBundle(choice.cost):'Без затрат')+'</span><small>Награда: '+formatBundle(choice.reward)+'</small><button class="btn btn-small btn-primary" data-action="story-choice" data-event="'+event.id+'" data-choice="'+choice.id+'" '+(!afford?'disabled':'')+'>Выбрать</button></article>';}).join('')+'</div></section>';}

  function renderResidents() {
    return '<main class="screen"><div class="section-head"><div><div class="eyebrow">Люди — главный ресурс</div><h1>Жители убежища</h1></div><div class="level-pill">' + state.residents.owned.length + '/4 В КОМАНДЕ</div></div><p class="subtle">Нанимайте выживших и назначайте их в здания. Каждый специалист усиливает свою область.</p><section class="resident-grid">' +
      DATA.residents.map(item => {
        const owned = state.residents.owned.includes(item.id);
        const assigned = state.residents.assigned[item.building] === item.id;
        const buildingName = ({ workshop: "Мастерская", hydro: "Гидропоника", depot: "Склад", hq: "Штаб" })[item.building];
        return '<article class="resident-card"><div class="resident-icon">' + item.icon + '</div><div class="resident-copy"><strong>' + item.name + ' · ' + item.role + '</strong><span>' + item.effect + '</span><small>' + buildingName + '</small></div><button class="btn btn-small ' + (assigned ? 'btn-secondary' : 'btn-primary') + '" data-action="' + (owned ? 'resident-assign' : 'resident-recruit') + '" data-id="' + item.id + '" ' + (!owned && state.resources.coins < item.cost ? 'disabled' : '') + '>' + (assigned ? 'Назначен' : owned ? 'Назначить' : 'Нанять · ' + item.cost) + '</button></article>';
      }).join('') + '</section><section class="panel panel-pad"><div class="eyebrow">Назначения</div><div class="equipped-list">' +
      Object.entries({ workshop: "Мастерская", hydro: "Гидропоника", depot: "Склад", hq: "Штаб" }).map(([key, name]) => '<div><span>' + name + '</span><strong>' + (DATA.residents.find(x => x.id === state.residents.assigned[key])?.name || 'Нет специалиста') + '</strong></div>').join('') +
      '</div></section></main>';
  }

  function renderWorld(){
    const regions=DATA.regions.map(item=>{const open=state.campaign.unlocked>=item.sector,claimed=state.world.claimed.includes(item.id);return '<article class="world-region '+(open?'open':'locked')+'"><div class="world-icon">'+item.icon+'</div><span class="level-pill">СЕКТОР '+item.sector+'</span><strong>'+item.name+'</strong><p>'+item.description+'</p><small>Добыча: '+formatBundle(item.reward)+'</small><button class="btn btn-small '+(claimed?'btn-secondary':'btn-primary')+'" data-action="claim-region" data-id="'+item.id+'" '+(!open||claimed?'disabled':'')+'>'+(claimed?'Обследовано':open?'Исследовать':'Закрыто')+'</button></article>';}).join('');
    const shelters=DATA.secretShelters.map(item=>{const open=state.campaign.unlocked>=item.sector,claimed=state.world.shelters.includes(item.id),loot=formatBundle({...item.reward,blueprints:item.blueprints||0,artifacts:item.artifacts||0});return '<article class="shelter-node '+(open?'open':'locked')+'"><div class="world-icon">'+item.icon+'</div><div class="shelter-copy"><strong>'+item.name+'</strong><span>Сектор '+item.sector+' · секретный объект</span><p>'+item.description+'</p><small>Находки: '+loot+'</small><button class="btn btn-small '+(claimed?'btn-secondary':'btn-primary')+'" data-action="claim-shelter" data-id="'+item.id+'" '+(!open||claimed?'disabled':'')+'>'+(claimed?'Обследовано':open?'Открыть убежище':'Закрыто')+'</button></div></article>';}).join('');
    return '<main class="screen"><div class="section-head"><div><div class="eyebrow">КАРТА ЗАРАЖЁННОЙ ТЕРРИТОРИИ</div><h1>Мир за стенами</h1></div><div class="subtle">'+state.campaign.unlocked+'/30 секторов</div></div><section class="world-route">'+regions+'</section><div class="building-head"><div><div class="eyebrow">НЕОТМЕЧЕННЫЕ ТОЧКИ</div><h2>Секретные убежища</h2></div><div class="subtle">'+state.world.shelters.length+'/'+DATA.secretShelters.length+' найдено</div></div><section class="shelter-list">'+shelters+'</section><p class="footer-note">Секретные объекты открываются по мере продвижения по кампании. Каждое убежище можно обследовать один раз.</p></main>';
  }


  function renderDefense() {
    const active = state.defense.active;
    const ready = active && Date.now() >= active.endsAt;
    const cooldown = !active && state.defense.lastAt && Date.now() < state.defense.lastAt + 24 * 60 * 60 * 1000;
    const heroName = active ? DATA.heroes.find(x => x.id === active.guard).name : '';
    const sectorName = active ? ((DATA.defenseSectors.find(s => s.id === active.sector) || {}).name || '') : '';
    let actions;
    if (active) {
      actions = '<button class="btn btn-primary btn-block" data-action="claim-defense" ' + (ready ? '' : 'disabled') + '>' + (ready ? 'Получить результат' : 'Оборона продолжается · ' + remainingLabel(active.endsAt)) + '</button>';
    } else if (cooldown) {
      actions = '<button class="btn btn-secondary btn-block" disabled>Следующая тревога · ' + remainingLabel(state.defense.lastAt + 24 * 60 * 60 * 1000) + '</button>';
    } else {
      const baseChance = 55 + state.buildings.hq * 4 + state.heroes[state.activeHero].level * 3 + state.heroSkills.sana * 4 + (state.shelter.specialization === "bastion" ? 8 : 0);
      actions = '<div class="defense-sectors">' + DATA.defenseSectors.map((s) => {
        const chance = clamp(baseChance + s.risk, 40, 92);
        return '<article class="defense-sector"><div class="sector-icon">' + s.icon + '</div><div class="sector-copy"><strong>' + s.name + '</strong><p>' + s.desc + '</p><small>Шанс: ' + chance + '% · Награда ×' + s.rewardMult + '</small></div><button class="btn btn-small ' + (state.resources.food < 25 ? 'btn-secondary' : 'btn-primary') + '" data-action="start-defense" data-id="' + s.id + '" ' + (state.resources.food < 25 ? 'disabled' : '') + '>Выбрать</button></article>';
      }).join('') + '</div>';
    }
    return '<main class="screen"><div class="section-head"><div><div class="eyebrow">Угроза у внешней стены</div><h1>Оборона убежища</h1></div><div class="level-pill">АТАКИ</div></div><section class="defense-hero"><div class="defense-art">🛡</div><div class="eyebrow">ПЕРИМЕТР СЕКТОРА 07</div><h2>' + (active ? 'Отряд удерживает позиции' : 'Тревога пока не объявлена') + '</h2><p>' + (active ? 'Защитники под командованием ' + heroName + ' удерживают ' + sectorName + '.' : 'Выберите сектор атаки и отправьте героя на двухчасовое дежурство. Чем опаснее сектор, тем больше награда.') + '</p><div class="mission-progress"><div class="progress-track"><span style="width:' + (active ? (ready ? 100 : Math.max(4, Math.round((Date.now() - active.startedAt) / (active.endsAt - active.startedAt) * 100))) : 0) + '%"></span></div><small>' + (active ? remainingLabel(active.endsAt) : 'Готовность') + '</small></div>' + actions + '</section><section class="panel panel-pad"><div class="eyebrow">История обороны</div><div class="hero-stats"><div class="hero-stat"><strong>' + state.defense.wins + '</strong><span>успешных защит</span></div><div class="hero-stat"><strong>2 ч</strong><span>длительность</span></div><div class="hero-stat"><strong>25</strong><span>провизии</span></div></div></section></main>';
  }

  function renderCommand(){
    ensureRadioSignal();ensureCaravanDate();
    const active=state.radio.active,item=active&&DATA.radioSignals.find(x=>x.id===active.id);
    const radioHtml=item?'<h2>'+item.icon+' '+item.title+'</h2><p class="subtle">'+item.text+'</p><div class="mission-list">'+item.choices.map(choice=>{const cost=choice.cost?formatBundle(choice.cost):'Без затрат';return '<article class="mission"><div class="mission-name">'+choice.label+'</div><div class="mission-reward">'+cost+'</div><button class="btn btn-small btn-primary" data-action="radio-choice" data-id="'+choice.id+'" '+(choice.cost&&!canAfford(choice.cost)?'disabled':'')+'>Выбрать</button></article>';}).join('')+'</div>':'<h2>Тишина в эфире</h2><p class="subtle">Следующий сигнал появится через '+Math.max(1,Math.ceil((6*60*60*1000-(Date.now()-state.radio.lastAt))/60000))+' мин.</p>';
    return '<main class="screen"><div class="section-head"><div><div class="eyebrow">УПРАВЛЕНИЕ И РАЗВИТИЕ</div><h1>Штаб</h1></div><div class="level-pill">КОМАНДОВАНИЕ</div></div>'+renderResidentsSection()+'<section class="panel panel-pad"><div class="eyebrow">РАДИОПЕРЕХВАТ</div>'+radioHtml+'</section>'+renderCaravan()+renderStoryEncounter()+'<section class="panel panel-pad" style="margin-top:12px"><div class="eyebrow">ПРЕСТИЖ</div><h2>Новый цикл развития</h2><p class="subtle">После завершения кампании, штаба 8 уровня и 45 побед можно начать заново. Сохраняются герои, навыки, экипировка и редкие находки. Каждый престиж даёт постоянные +2% к урону и добыче.</p><div class="hero-stats"><div class="hero-stat"><strong>'+state.prestige.level+'</strong><span>циклов престижа</span></div><div class="hero-stat"><strong>+'+(state.prestige.level*2)+'%</strong><span>постоянный бонус</span></div><div class="hero-stat"><strong>'+(state.campaign.completed?'Готово':'В процессе')+'</strong><span>кампания</span></div></div><button class="btn btn-primary btn-block" data-action="prestige" '+(!state.campaign.completed||state.buildings.hq<8||state.campaign.wins<45?'disabled':'')+'>Начать новый цикл</button></section><section class="panel panel-pad" style="margin-top:12px"><div class="eyebrow" style="color:#d98a7a">ОПАСНАЯ ЗОНА</div><h2>Сброс прогресса</h2><p class="subtle">Полностью удалить всё сохранение и начать заново. Действие необратимо.</p><button class="btn btn-secondary btn-block" data-action="hard-reset">Сбросить прогресс</button></section></main>';
  }


  function render() {
    if (!state) return;
    ensureEventWeek();
    ensureOperationWeek();
    syncEnergy();
    const produced = syncProduction();
    if (produced) saveGame();
    const app = $("#app");
    if (battle) {
      app.innerHTML = renderHeader() + renderBattle();
      return;
    }
    let body = "";
    if (activeTab === "base") body = renderBase();
    else if (activeTab === "campaign") body = renderCampaign();
    else if (activeTab === "heroes") body = renderHeroes();
    else if (activeTab === "world") body = renderWorld();
    else if (activeTab === "defense") body = renderDefense();
    else if (activeTab === "command") body = renderCommand();
    else if (activeTab === "expeditions") body = renderExpeditions();
    else if (activeTab === "events") body = renderEvents();
    else if (activeTab === "collection") body = renderCollection();
    else if (activeTab === "chronicle") body = renderChronicle();
    else body = renderMissions();
    app.innerHTML = renderHeader() + body + renderNav();
  }

  function setTab(tab) {
    if (tab === "residents") tab = "command";
    if (tab === "armory") tab = "heroes";
    if (!["base", "campaign", "heroes", "missions", "chronicle", "expeditions", "events", "collection", "world", "defense", "command"].includes(tab)) return;
    activeTab = tab;
    render();
  }

  let suppressedSwipeClick = null;
  function installSwipeControls() {
    let start = null;
    document.addEventListener("pointerdown", (event) => {
      const cell = event.target.closest("[data-cell]");
      if (!cell || !battle || battle.resolving) return;
      start = { x: event.clientX, y: event.clientY, row: number(cell.dataset.row), col: number(cell.dataset.col), pointerId: event.pointerId };
    }, { passive: true });
    document.addEventListener("pointerup", (event) => {
      if (!start || !battle || (start.pointerId !== undefined && event.pointerId !== start.pointerId)) { start = null; return; }
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) { start = null; return; }
      const vertical = Math.abs(dy) > Math.abs(dx);
      const row = start.row + (vertical ? (dy > 0 ? 1 : -1) : 0);
      const col = start.col + (vertical ? 0 : (dx > 0 ? 1 : -1));
      if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE && !isLocked(start.row, start.col) && !isLocked(row, col)) {
        suppressedSwipeClick = { row: start.row, col: start.col, expiresAt: Date.now() + 400 };
        if (event.cancelable) event.preventDefault();
        tapTile(start.row, start.col);
        tapTile(row, col);
      }
      start = null;
    }, { passive: false });
    document.addEventListener("pointercancel", () => { start = null; }, { passive: true });
  }

  function onClick(event) {
    const clickedCell = event.target.closest("[data-cell]");
    if (suppressedSwipeClick) {
      const suppress = clickedCell && Date.now() <= suppressedSwipeClick.expiresAt &&
        number(clickedCell.dataset.row) === suppressedSwipeClick.row &&
        number(clickedCell.dataset.col) === suppressedSwipeClick.col;
      suppressedSwipeClick = null;
      if (suppress) {
        event.preventDefault();
        return;
      }
    }
    const cell = clickedCell;
    if (cell) {
      tapTile(number(cell.dataset.row), number(cell.dataset.col));
      return;
    }
    const tab = event.target.closest("[data-tab]");
    if (tab && !battle) {
      setTab(tab.dataset.tab);
      return;
    }
    const actionNode = event.target.closest("[data-action]");
    if (!actionNode) return;
    const action = actionNode.dataset.action;
    if (action === "modal-backdrop" && event.target === actionNode) return closeModal();
    if (battle && battle.resolving && action !== "show-rules") return;
    switch (action) {
      case "show-rules": showRules(); break;
      case "replay-onboarding": closeModal(); state.chronicle.onboardingStep = 0; showOnboardingStep(); break;
      case "toggle-sound": toggleSound(); break;
      case "open-more": openMore(); break;
      case "more-tab": closeModal(); setTab(actionNode.dataset.tab); break;
      case "goal-open": setTab(actionNode.dataset.targetTab); break;
      case "onboarding-next": advanceOnboarding(); break;
      case "onboarding-skip": state.chronicle.onboardingCompleted = true; saveGame(true); closeModal(); break;
      case "daily-login": claimLoginReward(); break;
      case "claim-chest": claimChest(); break;
      case "reward-ad": showRewardedAd(); break;
      case "buy-booster": buyBooster(); break;
      case "ad-booster": showBonusRewarded("booster"); break;
      case "double-reward": closeModal(); showBonusRewarded("double"); break;
      case "continue-for-ad": closeModal(); showBonusRewarded("continue"); break;
      case "confirm-lose": closeModal(); confirmLose(); break;
      case "upgrade-building": upgradeBuilding(actionNode.dataset.id); break;
      case "select-level": selectedLevel = number(actionNode.dataset.level); render(); break;
      case "start-battle": startBattle(selectedLevel); break;
      case "start-arcade": closeModal(); startArcade(); break;
      case "leave-battle": leaveBattle(); break;
      case "hero-skill": useHeroSkill(); break;
      case "hero-upgrade": upgradeHero(actionNode.dataset.id); break;
      case "start-craft": startCraft(actionNode.dataset.id); break;
      case "collect-craft": collectCraft(); break;
      case "equip-equipment": equipEquipment(actionNode.dataset.id); break;
      case "start-expedition": startExpedition(actionNode.dataset.id); break;
      case "claim-expedition": claimExpedition(actionNode.dataset.id); break;
      case "claim-event": claimEvent(); break;
      case "resident-recruit": residentRecruit(actionNode.dataset.id); break;
      case "resident-assign": residentAssign(actionNode.dataset.id); break;
      case "claim-region": claimRegion(actionNode.dataset.id); break;
      case "claim-shelter": claimSecretShelter(actionNode.dataset.id); break;
      case "claim-caravan": claimCaravanOffer(actionNode.dataset.id); break;
      case "story-choice": resolveStoryChoice(actionNode.dataset.event, actionNode.dataset.choice); break;
      case "choose-specialization": chooseShelterSpecialization(actionNode.dataset.id); break;
      case "start-defense": startDefense(actionNode.dataset.id); break;
      case "claim-defense": claimDefense(); break;
      case "radio-choice": resolveRadio(actionNode.dataset.id); break;
      case "upgrade-skill": upgradeHeroSkill(actionNode.dataset.id); break;
      case "claim-global-operation": claimGlobalOperation(); break;
      case "prestige": performPrestige(); break;
      case "hard-reset": hardReset(); break;
      case "hard-reset-confirm": confirmHardReset(); break;
      case "hard-reset-final": performHardReset(); break;
      case "confirm-prestige": closeModal(); confirmPrestige(); break;
      case "upgrade-equipment": upgradeEquipment(actionNode.dataset.id); break;
      case "dismantle-equipment": dismantleEquipment(actionNode.dataset.id); break;
      case "claim-season": claimSeason(actionNode.dataset.id); break;
      case "select-hero": selectHero(actionNode.dataset.id); break;
      case "claim-mission": claimMission(actionNode.dataset.id); break;
      case "claim-achievement": claimAchievement(actionNode.dataset.id); break;
      case "close-modal": closeModal(); break;
      case "next-level":
        closeModal();
        activeTab = "campaign";
        selectedLevel = Math.min(state.campaign.unlocked, 30);
        render();
        break;
      case "retry-level": {
        const level = number(actionNode.dataset.level);
        closeModal();
        activeTab = "campaign";
        selectedLevel = level;
        render();
        startBattle(level);
        break;
      }
      default: break;
    }
  }

  async function initialize() {
    const local = readLocalSave();
    await initializeBridge();
    const cloud = await readVKSave();
    state = cloud && (!local || cloud.updatedAt > local.updatedAt)
      ? cloud
      : (local || createDefaultSave());
    state = normalizeSave(state);
    if (window.SFX) window.SFX.setEnabled(state.settings.sound);
    updateLoginStreak();
    const offline = offlineGains();
    syncEnergy();
    syncProduction();
    saveGame(true);
    document.addEventListener("click", onClick);
    installSwipeControls();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") saveGame(true);
      else {
        syncEnergy();
        syncProduction();
        render();
      }
    });
    window.addEventListener("pagehide", () => saveGame(true));
    render();
    if (offline.energy > 0 || offline.food > 0) showOfflineModal(offline);
    setInterval(() => {
      const before = state.energy.value;
      state.daily.playSeconds += 30;
      const playGranted = grantPlayGoals();
      syncEnergy();
      const produced = syncProduction();
      if (before !== state.energy.value || produced || playGranted || (!battle && (state.energy.value < energyCap() || state.expeditions.active || state.armory.crafting || state.defense.active || (activeTab === "defense" && state.defense.lastAt) || (activeTab === "command" && !state.radio.active && Date.now() - state.radio.lastAt >= 6 * 60 * 60 * 1000)))) {
        saveGame();
        if (!battle) render();
      }
    }, 30000);
    state.chronicle.sessions += 1;
    state.chronicle.lastVisitAt = Date.now();
    saveGame(true);
    if (state.firstLaunch) {
      state.firstLaunch = false;
      state.chronicle.onboardingStep = 0;
      saveGame(true);
      showOnboardingStep();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();