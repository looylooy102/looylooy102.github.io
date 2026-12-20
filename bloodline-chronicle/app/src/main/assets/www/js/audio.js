/* =========================================================================
 * Bloodline Chronicle — audio.js
 * 100% procedural Web Audio SFX + dark medieval ambient BGM (no audio files)
 * ========================================================================= */
(function () {
  'use strict';
  var BC = (window.BC = window.BC || {});

  var A = {
    ctx: null, master: null, sfxGain: null, bgmGain: null,
    sfxOn: true, musicOn: true, started: false,
    bgmTimer: null, nextBar: 0, barIdx: 0, mood: 'town', noiseBuf: null
  };

  function ensure() {
    if (A.ctx) return A.ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain(); A.master.gain.value = 0.8; A.master.connect(A.ctx.destination);
      A.sfxGain = A.ctx.createGain(); A.sfxGain.gain.value = 0.55; A.sfxGain.connect(A.master);
      A.bgmGain = A.ctx.createGain(); A.bgmGain.gain.value = 0.0; A.bgmGain.connect(A.master);
      // noise buffer
      var len = A.ctx.sampleRate * 1.0;
      A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      var data = A.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { A.ctx = null; }
    return A.ctx;
  }

  A.unlock = function () {
    var c = ensure(); if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    if (!A.started) {
      A.started = true;
      A.startBgm();
    }
  };

  /* ---------- low level builders ---------- */
  function tone(o) {
    var c = A.ctx; if (!c) return;
    var t = c.currentTime + (o.delay || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.freq), t);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t + o.dur);
    var vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    var node = osc;
    if (o.filter) {
      var f = c.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.filterFreq || 1200;
      node.connect(f); node = f;
    }
    node.connect(g); g.connect(o.dest || A.sfxGain);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }

  function noise(o) {
    var c = A.ctx; if (!c) return;
    var t = c.currentTime + (o.delay || 0);
    var src = c.createBufferSource(); src.buffer = A.noiseBuf;
    var g = c.createGain();
    var vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    var node = src;
    if (o.filter) {
      var f = c.createBiquadFilter(); f.type = o.filter; f.frequency.setValueAtTime(o.freq || 1200, t);
      if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
      f.Q.value = o.q || 0.8;
      node.connect(f); node = f;
    }
    node.connect(g); g.connect(o.dest || A.sfxGain);
    src.start(t); src.stop(t + o.dur + 0.05);
  }

  var SFX = {
    click: function () { tone({ type: 'square', freq: 720, freqEnd: 520, dur: 0.06, vol: 0.12 }); },
    swing: function () { noise({ dur: 0.12, vol: 0.22, filter: 'bandpass', freq: 1800, freqEnd: 400, q: 1.2 }); },
    hit: function () { tone({ type: 'triangle', freq: 180, freqEnd: 60, dur: 0.12, vol: 0.42 }); noise({ dur: 0.07, vol: 0.2, filter: 'lowpass', freq: 900 }); },
    crit: function () { tone({ type: 'sawtooth', freq: 520, freqEnd: 110, dur: 0.22, vol: 0.4 }); noise({ dur: 0.16, vol: 0.3, filter: 'bandpass', freq: 2400, freqEnd: 500 }); },
    bow: function () { tone({ type: 'triangle', freq: 880, freqEnd: 260, dur: 0.09, vol: 0.22 }); noise({ dur: 0.05, vol: 0.12, filter: 'highpass', freq: 2500 }); },
    magic: function () { tone({ type: 'sine', freq: 660, freqEnd: 1320, dur: 0.14, vol: 0.22 }); tone({ type: 'triangle', freq: 990, freqEnd: 660, dur: 0.16, vol: 0.12, delay: 0.02 }); },
    magicBig: function () { noise({ dur: 0.4, vol: 0.4, filter: 'lowpass', freq: 2400, freqEnd: 120 }); tone({ type: 'sawtooth', freq: 140, freqEnd: 40, dur: 0.35, vol: 0.4 }); },
    hurt: function () { tone({ type: 'sawtooth', freq: 220, freqEnd: 90, dur: 0.16, vol: 0.3 }); },
    coin: function () { tone({ type: 'square', freq: 1320, dur: 0.06, vol: 0.16 }); tone({ type: 'square', freq: 1760, dur: 0.09, vol: 0.16, delay: 0.05 }); },
    potion: function () { tone({ type: 'sine', freq: 300, freqEnd: 620, dur: 0.16, vol: 0.25 }); tone({ type: 'sine', freq: 480, freqEnd: 900, dur: 0.12, vol: 0.16, delay: 0.09 }); },
    item: function () { tone({ type: 'triangle', freq: 880, dur: 0.08, vol: 0.2 }); tone({ type: 'triangle', freq: 1320, dur: 0.1, vol: 0.2, delay: 0.07 }); },
    rare: function () { [660, 880, 1100, 1320].forEach(function (f, i) { tone({ type: 'triangle', freq: f, dur: 0.18, vol: 0.2, delay: i * 0.07 }); }); },
    levelup: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone({ type: 'triangle', freq: f, dur: 0.28, vol: 0.26, delay: i * 0.09 }); tone({ type: 'sine', freq: f * 2, dur: 0.2, vol: 0.08, delay: i * 0.09 }); }); },
    enhanceSuccess: function () { [440, 660, 880, 1320].forEach(function (f, i) { tone({ type: 'sawtooth', freq: f, dur: 0.2, vol: 0.18, delay: i * 0.06, filter: 'lowpass', filterFreq: 3000 }); }); noise({ dur: 0.3, vol: 0.14, filter: 'highpass', freq: 3000, delay: 0.05 }); },
    enhanceFail: function () { noise({ dur: 0.7, vol: 0.55, filter: 'lowpass', freq: 1800, freqEnd: 60 }); tone({ type: 'sawtooth', freq: 220, freqEnd: 30, dur: 0.6, vol: 0.5 }); tone({ type: 'square', freq: 90, freqEnd: 24, dur: 0.5, vol: 0.3, delay: 0.05 }); },
    gacha: function () { noise({ dur: 0.5, vol: 0.2, filter: 'bandpass', freq: 600, freqEnd: 4000 }); [392, 523, 659, 784].forEach(function (f, i) { tone({ type: 'sine', freq: f, dur: 0.25, vol: 0.16, delay: 0.1 + i * 0.07 }); }); },
    legend: function () { [523, 784, 1046, 1568, 2093].forEach(function (f, i) { tone({ type: 'sawtooth', freq: f, dur: 0.5, vol: 0.16, delay: i * 0.09, filter: 'lowpass', filterFreq: 4000 }); }); noise({ dur: 0.8, vol: 0.2, filter: 'highpass', freq: 2500, delay: 0.1 }); },
    transform: function () { tone({ type: 'sawtooth', freq: 180, freqEnd: 1200, dur: 0.45, vol: 0.3, filter: 'lowpass', filterFreq: 2600 }); noise({ dur: 0.5, vol: 0.25, filter: 'bandpass', freq: 400, freqEnd: 5000 }); },
    portal: function () { tone({ type: 'sine', freq: 300, freqEnd: 900, dur: 0.35, vol: 0.22 }); noise({ dur: 0.35, vol: 0.15, filter: 'bandpass', freq: 500, freqEnd: 2500 }); },
    death: function () { [392, 330, 262, 196].forEach(function (f, i) { tone({ type: 'triangle', freq: f, dur: 0.45, vol: 0.25, delay: i * 0.16 }); }); },
    revive: function () { [262, 392, 523, 784].forEach(function (f, i) { tone({ type: 'sine', freq: f, dur: 0.35, vol: 0.22, delay: i * 0.1 }); }); },
    bossRoar: function () { tone({ type: 'sawtooth', freq: 110, freqEnd: 45, dur: 0.8, vol: 0.5, filter: 'lowpass', filterFreq: 500 }); noise({ dur: 0.8, vol: 0.35, filter: 'lowpass', freq: 700, freqEnd: 90 }); }
  };

  A.play = function (name) {
    if (!A.sfxOn) return;
    var c = A.ctx; if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    var fn = SFX[name];
    if (fn) { try { fn(); } catch (e) {} }
  };

  /* ---------- procedural BGM (scheduled per bar) ---------- */
  var BGM = {
    town: { bpm: 78, root: 146.83, scale: [0, 3, 5, 7, 10, 12], wave: 'triangle', vol: 0.05, arp: [0, 2, 4, 2, 3, 2, 1, 2] },
    field: { bpm: 96, root: 110.0, scale: [0, 2, 3, 7, 8, 10, 12], wave: 'sawtooth', vol: 0.045, arp: [0, 3, 2, 4, 0, 3, 5, 4] },
    dungeon: { bpm: 88, root: 98.0, scale: [0, 1, 3, 5, 7, 8, 10], wave: 'square', vol: 0.035, arp: [0, 2, 1, 4, 3, 2, 5, 3] }
  };

  function scheduleBar() {
    var c = A.ctx; if (!c) return;
    var cfg = BGM[A.mood] || BGM.town;
    var barDur = (60 / cfg.bpm) * 4;
    var t0 = Math.max(A.nextBar, c.currentTime + 0.05);
    var dest = A.bgmGain;
    var steps = 8, stepDur = barDur / steps;
    var roots = [0, 0, 5, 3];
    var r = roots[A.barIdx % 4];
    for (var i = 0; i < steps; i++) {
      var deg = cfg.arp[i] + r;
      var semis = cfg.scale[deg % cfg.scale.length] + 12 * Math.floor(deg / cfg.scale.length);
      var f = cfg.root * Math.pow(2, semis / 12);
      // arp pluck
      var t = t0 + i * stepDur;
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(f, t);
      var v = cfg.vol * (i % 2 === 0 ? 1 : 0.62);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.7);
      var flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = A.mood === 'town' ? 900 : 1500;
      osc.connect(flt); flt.connect(g); g.connect(dest);
      osc.start(t); osc.stop(t + stepDur * 1.8);
    }
    // bass drone on bar start
    var bo = c.createOscillator(), bg = c.createGain();
    bo.type = 'sine';
    bo.frequency.setValueAtTime(cfg.root * Math.pow(2, (r - 12) / 12), t0);
    bg.gain.setValueAtTime(0.0001, t0);
    bg.gain.exponentialRampToValueAtTime(cfg.vol * 1.6, t0 + 0.1);
    bg.gain.exponentialRampToValueAtTime(0.0001, t0 + barDur * 0.95);
    bo.connect(bg); bg.connect(dest);
    bo.start(t0); bo.stop(t0 + barDur);
    A.nextBar = t0 + barDur;
    A.barIdx++;
  }

  A.startBgm = function () {
    var c = ensure(); if (!c) return;
    if (A.bgmTimer) return;
    A.nextBar = c.currentTime + 0.1;
    A.bgmTimer = setInterval(function () {
      if (!A.ctx || !A.musicOn) return;
      if (A.nextBar < A.ctx.currentTime - 0.5) A.nextBar = A.ctx.currentTime + 0.05;
      while (A.nextBar < A.ctx.currentTime + 0.6) scheduleBar();
    }, 180);
    A.setMusic(A.musicOn);
  };

  A.setMusic = function (on) {
    A.musicOn = !!on;
    if (!A.ctx) return;
    try {
      A.bgmGain.gain.cancelScheduledValues(A.ctx.currentTime);
      A.bgmGain.gain.setTargetAtTime(A.musicOn ? 0.9 : 0.0, A.ctx.currentTime, 0.25);
    } catch (e) {}
  };
  A.setSfx = function (on) { A.sfxOn = !!on; if (A.sfxGain && A.ctx) A.sfxGain.gain.value = on ? 0.55 : 0; };
  A.setMood = function (m) { if (A.mood !== m) { A.mood = m; A.barIdx = 0; } };

  BC.Audio = A;
})();
