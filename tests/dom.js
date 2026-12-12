// DOM boot + board-invariant checks.
// Loads the real index.html scripts in jsdom and verifies that the game
// actually boots and that a fresh battle board satisfies the invariants
// required by PROJECT_PROMPT.md (no ready matches, at least one valid move).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8")
  .replace(/<script src="https:\/\/unpkg\.com[^>]*><\/script>/, "")
  .replace(/<script src="game-data\.js"><\/script>/, "")
  .replace(/<script src="app\.js"><\/script>/, "");

const errors = [];
const dom = new JSDOM(html, { url: "https://localhost/", runScripts: "dangerously", pretendToBeVisual: true });
const w = dom.window;
w.addEventListener("error", (e) => errors.push("window error: " + ((e.error && e.error.stack) || e.message)));
const origError = w.console.error;
w.console.error = (...args) => { errors.push("console.error: " + args.join(" ")); origError.apply(w.console, args); };

w.eval(fs.readFileSync(path.join(root, "game-data.js"), "utf8"));
w.eval(fs.readFileSync(path.join(root, "sounds.js"), "utf8"));
w.eval(fs.readFileSync(path.join(root, "app.js"), "utf8"));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const q = (sel) => w.document.querySelector(sel);
const qa = (sel) => Array.from(w.document.querySelectorAll(sel));

function tileTypes() {
  return qa("#battle-board .tile").map((node) => node.dataset.type);
}

function hasLine3(types, size = 7) {
  const at = (r, c) => types[r * size + c];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (c + 2 < size && at(r, c) && at(r, c) === at(r, c + 1) && at(r, c) === at(r, c + 2)) return true;
      if (r + 2 < size && at(r, c) && at(r, c) === at(r + 1, c) && at(r, c) === at(r + 2, c)) return true;
    }
  }
  return false;
}

function hasAnyMove(types, size = 7) {
  const at = (r, c) => types[r * size + c];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (c + 1 < size) {
        const t = types.slice();
        const i = r * size + c;
        const j = r * size + c + 1;
        [t[i], t[j]] = [t[j], t[i]];
        if (hasLine3(t, size)) return true;
      }
      if (r + 1 < size) {
        const t = types.slice();
        const i = r * size + c;
        const j = (r + 1) * size + c;
        [t[i], t[j]] = [t[j], t[i]];
        if (hasLine3(t, size)) return true;
      }
    }
  }
  return false;
}

function invalidSwapPair(types, size = 7) {
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (c + 1 < size) {
        const t = types.slice();
        const i = r * size + c;
        const j = r * size + c + 1;
        [t[i], t[j]] = [t[j], t[i]];
        if (!hasLine3(t, size)) return [r, c, r, c + 1];
      }
      if (r + 1 < size) {
        const t = types.slice();
        const i = r * size + c;
        const j = (r + 1) * size + c;
        [t[i], t[j]] = [t[j], t[i]];
        if (!hasLine3(t, size)) return [r, c, r + 1, c];
      }
    }
  }
  return null;
}

function click(el) {
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
}

(async () => {
  try {
    await sleep(50);
    if (q("#app .boot-screen")) w.document.dispatchEvent(new w.Event("DOMContentLoaded"));
    await sleep(140);

    assert.ok(!q("#app .boot-screen"), "boot screen must be removed after initialization");

    assert.ok(q(".onboard-card"), "first launch must show the animated onboarding");
    for (let step = 0; step < 3; step += 1) {
      click(q('[data-action="onboarding-next"]'));
      await sleep(10);
    }
    assert.ok(!q(".onboard-card"), "onboarding must close after the last step");

    const soundBtn = q('[data-action="toggle-sound"]');
    assert.ok(soundBtn, "sound toggle button must be present");
    click(soundBtn);
    await sleep(10);
    assert.equal(q('[data-action="toggle-sound"]').getAttribute("aria-pressed"), "false", "sound must toggle off");
    click(q('[data-action="toggle-sound"]'));
    await sleep(10);
    assert.equal(q('[data-action="toggle-sound"]').getAttribute("aria-pressed"), "true", "sound must toggle back on");

    assert.equal(qa(".nav-btn").length, 6, "5 primary tabs plus the Ещё button expected");

    const primary = ["base", "campaign", "heroes", "command", "world"];
    for (const tab of primary) {
      const btn = q('.nav-btn[data-tab="' + tab + '"]');
      assert.ok(btn, "primary navigation button must exist for " + tab);
      click(btn);
      await sleep(10);
      assert.ok(qa(".screen, main").length > 0, "tab " + tab + " must render a screen");
    }

    // Secondary sections live behind the Ещё sheet.
    const secondary = ["defense", "missions", "chronicle", "expeditions", "events", "collection"];
    click(q('[data-action="open-more"]'));
    await sleep(10);
    assert.equal(qa(".more-item").length, secondary.length, "Ещё sheet must list every secondary section");
    for (const tab of secondary) {
      const item = q('.more-item[data-tab="' + tab + '"]');
      assert.ok(item, "more sheet must contain " + tab);
      click(item);
      await sleep(10);
      assert.ok(qa(".screen, main").length > 0, "secondary tab " + tab + " must render a screen");
      click(q('[data-action="open-more"]'));
      await sleep(10);
    }
    click(q('[data-action="modal-backdrop"]'));
    await sleep(10);

    // Open campaign, pick sector 1, start a raid.
    click(q('.nav-btn[data-tab="campaign"]'));
    await sleep(10);
    click(q('[data-action="select-level"][data-level="1"]'));
    await sleep(10);
    click(q('[data-action="start-battle"]'));
    await sleep(140);

    const types = tileTypes();
    assert.equal(types.length, 49, "7x7 board must render 49 tiles");
    assert.ok(!hasLine3(types), "initial board must not contain ready matches");
    assert.ok(hasAnyMove(types), "initial board must have at least one valid move");

    const pair = invalidSwapPair(types);
    assert.ok(pair, "board must contain an invalid swap to test the revert");
    const [ar, ac, br, bc] = pair;
    const movesBefore = q("#battle-moves").textContent;
    click(q('.tile[data-row="' + ar + '"][data-col="' + ac + '"]'));
    await sleep(30);
    click(q('.tile[data-row="' + br + '"][data-col="' + bc + '"]'));
    await sleep(320);
    const reverted = tileTypes();
    assert.equal(reverted[ar * 7 + ac], types[ar * 7 + ac], "invalid swap must revert the first tile");
    assert.equal(reverted[br * 7 + bc], types[br * 7 + bc], "invalid swap must revert the second tile");
    assert.equal(q("#battle-moves").textContent, movesBefore, "invalid swap must not consume a move");

    assert.ok(q("#battle-health-text").textContent.includes("прочности"), "enemy health must be visible");
    assert.equal(errors.length, 0, "no console/global errors during boot: " + errors.join(" | "));

    console.log("DOM checks passed: boot, 5 primary tabs + Ещё sheet, all sections render, 7x7 board, no initial matches, valid move available.");
    process.exit(0);
  } catch (err) {
    console.error("DOM check failed:", err && err.message);
    if (errors.length) console.error("errors:", errors.slice(0, 5).join(" | "));
    process.exit(1);
  }
})();
