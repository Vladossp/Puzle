const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = {};
require("../game-data.js");

const data = window.GAME_DATA;
assert.ok(data, "window.GAME_DATA must be defined");
assert.equal(data.balance.boardSize, 7, "board size must be 7");
assert.equal(data.balance.movesPerBattle, 22, "campaign battles should have a fair move limit");
assert.equal(data.balance.campaignDailyLimit, 0, "campaign should not have a separate daily entry cap");
assert.equal(data.balance.arcadeDailyRuns, 3, "arcade daily run cap must be 3");
assert.equal(data.balance.maxCascadesPerMove, 10, "cascade loop must have a finite cap");
assert.equal(data.balance.bossPhaseThreshold, 0.5, "boss phase should trigger at half health");
assert.equal(data.balance.rewardedAdsPerDay, 2, "rewarded ad cap must match the current release balance");
assert.equal(data.balance.energyCap, 5, "base energy cap must be 5");
assert.equal(data.balance.energyRegenMs, 60 * 60 * 1000, "energy must regenerate every 60 minutes");
assert.equal(data.balance.hydroProductionMs, 45 * 60 * 1000, "hydroponics production interval must be 45 minutes");
assert.equal(Object.keys(data.tiles).length, 5, "five tile types are expected");
assert.equal(data.tiles.energy.reward, "energy", "energy cells must restore the energy meter");
assert.equal(data.buildings.length, 4, "four buildings are expected");
assert.equal(data.heroes.length, 4, "four heroes are expected");
assert.equal(data.missions.length, 5, "five daily missions are expected");
assert.equal(data.achievements.length, 5, "five long-term achievements are expected");
assert.equal(data.equipment.length, 4, "four equipment items are expected");
assert.equal(data.residents.length, 4, "four recruitable residents are expected");
assert.equal(data.regions.length, 6, "six world regions are expected");
assert.equal(data.radioSignals.length, 4, "four radio events are expected");
assert.equal(data.secretShelters.length, 5, "five secret shelters are expected");
assert.equal(data.caravanOffers.length, 5, "five caravan offers are expected");
assert.equal(data.storyEvents.length, 5, "five story events are expected");
assert.equal(data.shelterSpecializations.length, 3, "three shelter specializations are expected");
assert.equal(Object.keys(data.heroSkillTrees).length, 4, "all heroes need skill trees");
assert.equal(data.globalOperation.target, 2500, "weekly operation target must be configured");
assert.equal(data.expeditions.length, 5, "five expedition locations are expected");
assert.equal(data.modifiers.length, 3, "three tactical raid modifiers are expected");
assert.equal(data.seasonGoals.length, 3, "three seasonal milestones are expected");
assert.deepEqual(data.achievements.map((achievement) => achievement.id), ["first_blood", "salvager", "sector_30", "star_hunter", "arcade_veteran"]);
assert.deepEqual(data.missions.map((mission) => mission.id), ["win", "match", "upgrade", "special", "combo"]);
assert.equal(data.balance.hydroProductionFood, 7, "hydroponics must produce seven food per level");
assert.equal(data.balance.rewardedAdScrap, 25, "rewarded ad must grant 25 scrap");
assert.equal(data.balance.bonusAdsPerDay, 3, "bonus rewarded ad budget must be configured");
assert.equal(data.balance.dailyChest.wins, 3, "daily chest must require 3 wins");
assert.equal(data.defenseSectors.length, 3, "defense must offer three sectors");
assert.equal(data.balance.raidPassesPerAd, 1, "rewarded ad must grant one raid pass");
assert.equal(data.balance.arcadeRewardMultiplier, 0.3, "arcade rewards must be reduced");
assert.equal(data.balance.raidDamageCap, 0.10, "raid damage must be capped at 10% per move");

for (const tile of Object.values(data.tiles)) {
  assert.ok(tile.name && tile.icon && tile.css, "each tile needs a name, icon and css class");
  if (tile.reward && tile.reward !== "energy") {
    assert.ok(Object.hasOwn(data.balance.startingResources, tile.reward), "tile reward must map to a resource: " + tile.reward);
  }
}

const root = path.resolve(__dirname, "..");
for (const file of ["index.html", "styles.css", "game-data.js", "sounds.js", "app.js", "assets/mark.svg", "vendor/vk-bridge.min.js", "PROJECT_PROMPT.md", "docs/RELEASE_CHECKLIST.md"]) {
  assert.ok(fs.existsSync(path.join(root, file)), "missing required file: " + file);
}

for (const building of ["hq", "workshop", "hydro", "depot"]) {
  for (let level = 1; level <= 8; level += 1) {
    assert.ok(fs.existsSync(path.join(root, "assets/buildings/" + building + "-" + level + ".svg")), "missing building artwork: " + building + "-" + level);
  }
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");

// Moderation rule: no browser alert/confirm/prompt anywhere.
for (const [name, src] of [
  ["app.js", app],
  ["game-data.js", fs.readFileSync(path.join(root, "game-data.js"), "utf8")],
  ["sounds.js", fs.readFileSync(path.join(root, "sounds.js"), "utf8")]
]) {
  assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(src), name + " must not use browser dialog APIs");
}

assert.ok(html.indexOf("vk-bridge") < html.indexOf("game-data.js"), "VK Bridge must load before game data");
assert.ok(!html.includes("unpkg.com"), "VK Bridge must be self-hosted, not loaded from a CDN");
assert.ok(html.indexOf("game-data.js") < html.indexOf("sounds.js"), "game data must load before sound");
assert.ok(html.indexOf("sounds.js") < html.indexOf("app.js"), "sound must load before app.js");
assert.ok(html.indexOf("game-data.js") < html.indexOf("app.js"), "game data must load before app.js");
assert.ok(app.includes("VKWebAppInit"), "VK Bridge initialization must exist");
assert.ok(app.includes('data-action="toggle-sound"'), "a sound toggle button must exist");
assert.ok(app.includes("state.settings.sound"), "the sound preference must persist in saves");
assert.ok(app.includes("VKWebAppViewHide"), "sound must be suspended when the app is hidden");
assert.ok(app.includes('action: "double-reward"'), "win reward must be doubleable via a rewarded ad");
assert.ok(app.includes("state.daily.bonusAdClaims"), "bonus ad claims must be tracked per day");
assert.ok(app.includes("continue-for-ad"), "a lost raid must be continuable via a rewarded ad");
assert.ok(app.includes("loginStreak"), "daily login streak must be tracked");
assert.ok(app.includes("offlineGains"), "offline gains must be summarized on launch");
assert.ok(app.includes("claim-chest"), "daily chest must be claimable");
assert.ok(app.includes("maybeCelebrate"), "milestone celebrations must exist");
assert.ok(app.includes("clear-particle"), "match clear particles must exist");
assert.ok(app.includes("battle.frenzy"), "combo fury meter must exist");
assert.ok(app.includes("buy-booster"), "raid boosters must be purchasable with coins");
assert.ok(app.includes('selectedBooster === "bomb"'), "booster must be applied to the next raid");
assert.ok(app.includes("createLocks"), "locked obstacle cells must exist");
assert.ok(app.includes("isLocked"), "locked cells must be protected from swaps");
assert.ok(app.includes("persistCloud"), "cloud save must be written immediately");
assert.ok(app.includes("hard-reset"), "hard reset must be available with confirmation");
assert.ok(app.includes("PLAY_GOALS"), "time-based retention rewards must exist");
assert.ok(app.includes("state.daily.playSeconds"), "play time must be tracked");
assert.ok(app.includes("skillCharge"), "hero skill must charge from matches");
assert.ok(app.includes("defense-sectors"), "defense sector selection must exist");
assert.ok(app.includes("VKWebAppShowNativeAds"), "rewarded ads integration must exist");
assert.ok(app.includes("VKWebAppShowBannerAd"), "banner integration must exist");
assert.ok(app.includes("result.result !== true"), "reward must be gated by successful ad result");
assert.ok(app.includes('reward === "energy"'), "energy tile reward must update the energy meter");
assert.ok(app.includes("installSwipeControls()"), "swipe controls must be installed");
assert.ok(app.includes("function startArcade()"), "endless arcade mode must exist");
assert.ok(app.includes("state.raidPasses < 1"), "persistent raid passes must allow ad-funded entries");
assert.ok(app.includes("state.daily.arcadeRuns >= MAX_ARCADE_RUNS"), "arcade daily cap must be enforced");
assert.ok(app.includes("createPlayableBoard()"), "battle board must be guaranteed to have a valid move");
assert.ok(app.includes("function createSpecialGrid()"), "each battle needs a special tile grid");
assert.ok(app.includes("function blastCells(type, row, col)"), "special tile blast rules must exist");
assert.ok(app.includes("async function resolveMatches(forcedSpecials = [])"), "matches must resolve in animated stages");
assert.ok(app.includes("function updateBattleFrame(animate = false)"), "cascade frames must update the board without replacing the full screen");
assert.ok(app.includes('filter((node) => !node.classList.contains("tile-clearing"))'), "fall animation must ignore tiles that are being removed");
assert.ok(app.includes("const starBonus = improvedStars ? (stars - previousStars) * 10 : 0;"), "star improvement rewards must be incremental");
assert.ok(app.includes("battle.specials[oldRow][oldCol] = newSpecial"), "special tiles must move with their tile");
assert.ok(!app.slice(app.indexOf("async function resolveMatches"), app.indexOf("async function tapTile")).includes("render()"), "cascade processing must not rebuild the full screen");
assert.ok(app.includes("battle.bossPhaseTriggered"), "boss second phase must be tracked");
assert.ok(app.includes("state.campaign.stars[level]"), "campaign star scores must be persisted");
assert.ok(app.includes("createDailyState()"), "daily tasks must reset from the configured mission list");
assert.ok(app.includes("function achievementProgress(achievement)"), "achievement progress must be computed from saved statistics");
assert.ok(app.includes("function claimAchievement(id)"), "achievements must have a claim handler");
assert.ok(app.includes("function renderExpeditions()"), "expeditions must render");
assert.ok(app.includes("function renderArmoryContent()"), "armory must render inside the combined squad screen");
assert.ok(app.includes("function startExpedition(id)"), "expeditions must use a timer");
assert.ok(app.includes("function startCraft(id)"), "equipment must be crafted over time");
assert.ok(app.includes("function arcadeRank(xp)"), "arcade must have persistent ranks");
assert.ok(app.includes("modal-close"), "modal summaries must have a close button");
assert.ok(app.includes("Math.min(rawDamage, Math.max(1, Math.floor(battle.maxHp"), "raid damage must be capped");
assert.ok(app.includes("function renderEvents()"), "weekly boss must render");
assert.ok(app.includes("function renderResidentsSection()"), "residents must render inside the combined headquarters screen");
assert.ok(app.includes("function renderCaravan()"), "rotating caravan must render");
assert.ok(app.includes("function renderStoryEncounter()"), "branching story encounters must render");
assert.ok(app.includes("function claimSecretShelter(id)"), "secret shelters must be claimable");
assert.ok(app.includes("function renderShelterSpecialization()"), "shelter specializations must render");
assert.ok(app.includes("function renderArcadeAccess()"), "arcade access card must always render");
assert.ok(app.includes("function renderWorld()"), "world regions must render");
assert.ok(app.includes("function renderDefense()"), "shelter defense must render");
assert.ok(app.includes("function renderCommand()"), "command center must render");
assert.ok(app.includes("function residentRecruit(id)"), "residents must be recruitable");
assert.ok(app.includes("function claimRegion(id)"), "world regions must be claimable");
assert.ok(app.includes("function startDefense(sectorId)"), "defense event must start from a chosen sector");
assert.ok(app.includes("function resolveRadio(choiceId)"), "radio choices must resolve");
assert.ok(app.includes("function upgradeHeroSkill(id)"), "hero skill trees must be upgradeable");
assert.ok(app.includes("function performPrestige()"), "prestige reset must exist");
assert.ok(app.includes("function upgradeEquipment(id)"), "equipment upgrades must exist");
assert.ok(app.includes("function dismantleEquipment(id)"), "duplicate equipment must be dismantleable");
assert.ok(app.includes("function claimGlobalOperation()"), "weekly operation reward must be claimable");
assert.ok(app.includes("function renderCollection()"), "collection must render");
assert.ok(app.includes("function claimSeason(id)"), "seasonal milestones must be claimable");
assert.ok(app.includes("rewardMultiplier: modifier.reward"), "raid modifiers must affect rewards");
assert.ok(app.includes("function equippedBonus(slot)"), "weapon bonuses must affect combat");
assert.ok(app.includes("translate("), "tile transitions must animate both axes");
assert.ok(app.includes("state.achievements.claimed"), "achievement claims must be stored in saves");
assert.ok(app.includes("let suppressedSwipeClick = null"), "swipe click guard must be initialized");
assert.ok(app.includes("number(clickedCell.dataset.col) === suppressedSwipeClick.col"), "swipe guard must suppress only the click on the original cell");
assert.ok(app.includes("Date.now() <= suppressedSwipeClick.expiresAt"), "swipe guard must expire quickly when a browser emits no synthetic click");
assert.ok(app.includes("Math.min(24, elapsedCycles)"), "offline production must be capped at 24 cycles per catch-up");
assert.ok(app.includes("cloud && (!local || cloud.updatedAt > local.updatedAt)"), "cloud save must load when no local save exists");
assert.ok(app.includes('banner_location: "bottom"'), "banner must be requested at the bottom of the screen");
assert.ok(app.includes("can_close: true"), "banner should be dismissible");

for (const tile of Object.values(data.tiles)) {
  assert.ok(css.includes(".tile-" + tile.css), "missing tile style: " + tile.css);
}

assert.ok(css.includes(".tile-special-bomb"), "special bomb tiles need a visual style");
assert.ok(css.includes(".achievement-ready"), "completed achievements need a distinct state");
assert.ok(css.includes(".tile-clearing"), "matched tiles need a clearing animation");
assert.ok(css.includes("@keyframes tileFall"), "new tiles need a falling animation");
assert.ok(!app.includes('[["22", "хода в рейде"]'), "rules must not show obsolete move count");

assert.ok(app.includes("function renderChronicle()"), "personal player chronicle must render");
assert.ok(app.includes("function getMainGoal()"), "a clear next long-term goal must be available");
assert.ok(app.includes("function showOnboardingStep()"), "guided onboarding must exist");
assert.ok(app.includes("onboard-demo"), "onboarding must include an animated match demo");
assert.ok(app.includes("replay-onboarding"), "the tutorial must be replayable from the rules screen");
assert.ok(css.includes(".onboard-card"), "onboarding needs its own styles");
assert.ok(app.includes("state.chronicle.sessions += 1"), "player session history must be tracked");
assert.ok(app.includes('activeTab === "chronicle"'), "chronicle tab must be reachable");
assert.ok(!app.includes('{ id: "residents", icon:'), "standalone residents navigation tab should be removed");
assert.ok(!app.includes('{id:"armory",icon:'), "standalone armory navigation tab should be removed");
assert.ok(css.includes(".main-goal"), "main goal needs a visual component");
assert.ok(css.includes(".chronicle-timeline"), "chronicle milestones need a visual timeline");

console.log("Smoke checks passed: schema, campaign, arcade, special tiles, animations, saves, ads and required assets.");
