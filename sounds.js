// Процедурный звук через Web Audio API. Ноль внешних файлов — сборка не тяжелеет.
(() => {
  "use strict";

  let ctx = null;
  let enabled = true;

  function ensureContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(frequency, duration, type = "sine", gain = 0.04, when = 0) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  function noise(duration, gain = 0.05, when = 0) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const buffer = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * duration)), ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(g).connect(ac.destination);
    src.start(t0);
  }

  const sounds = {
    click: () => tone(520, 0.06, "square", 0.03),
    swap: () => { tone(340, 0.05, "sine", 0.04); tone(430, 0.05, "sine", 0.04, 0.04); },
    invalid: () => tone(160, 0.12, "sawtooth", 0.035),
    clear: () => { tone(520, 0.07, "triangle", 0.05); tone(660, 0.07, "triangle", 0.04, 0.05); },
    cascade: () => tone(880, 0.08, "triangle", 0.045),
    special: () => { tone(600, 0.09, "square", 0.045); tone(900, 0.09, "square", 0.04, 0.07); },
    skill: () => tone(440, 0.15, "sine", 0.05),
    reward: () => { tone(660, 0.08, "triangle", 0.05); tone(880, 0.1, "triangle", 0.045, 0.08); },
    win: () => { tone(523, 0.1, "triangle", 0.05); tone(659, 0.1, "triangle", 0.05, 0.1); tone(784, 0.18, "triangle", 0.05, 0.2); },
    lose: () => { tone(392, 0.14, "sawtooth", 0.04); tone(311, 0.16, "sawtooth", 0.04, 0.12); tone(233, 0.22, "sawtooth", 0.04, 0.26); }
  };

  window.SFX = {
    setEnabled(value) { enabled = !!value; },
    isEnabled() { return enabled; },
    play(name) { if (enabled && sounds[name]) sounds[name](); },
    suspend() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); },
    resume() { if (enabled) ensureContext(); }
  };

  // Autoplay policy: создаём/разблокируем AudioContext на первом жесте пользователя.
  window.addEventListener("pointerdown", () => { ensureContext(); }, { once: true, passive: true });
})();
