/* =========================================================================
 * Bloodline Chronicle — main.js
 * Boot, input (virtual joystick / tap-to-move / keyboard), lifecycle autosave
 * ========================================================================= */
(function () {
  'use strict';
  var BC = (window.BC = window.BC || {});
  var D = BC.DATA;
  var canvas = document.getElementById('game');
  BC.canvas = canvas;
  BC.ctx = canvas.getContext('2d');
  var G = BC.G, UI = BC.UI;

  function joyCenter() {
    var base = document.getElementById('joy-base');
    var r = base.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.max(r.width, 100) };
  }

  function setKnob(dx, dy) {
    var knob = document.getElementById('joy-knob');
    knob.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px))';
  }

  /* ---------------- joystick ---------------- */
  var joyId = null, joyMax = 44;
  function joyStart(e) {
    joyId = e.pointerId;
    var c = joyCenter();
    joyMax = c.r * 0.36;
    G.input.joyActive = true;
    G.input.joyId = joyId;
    joyMove(e);
  }
  function joyMove(e) {
    if (!G.input.joyActive || e.pointerId !== joyId) return;
    var c = joyCenter();
    var dx = e.clientX - c.x, dy = e.clientY - c.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > joyMax) { dx = dx / len * joyMax; dy = dy / len * joyMax; }
    setKnob(dx, dy);
    G.input.joyX = dx / joyMax; G.input.joyY = dy / joyMax;
  }
  function joyEnd(e) {
    if (e.pointerId !== joyId) return;
    joyId = null;
    G.input.joyActive = false; G.input.joyX = 0; G.input.joyY = 0;
    setKnob(0, 0);
  }

  window.addEventListener('pointerdown', function (e) {
    BC.Audio.unlock();
    if (G.screen !== 'game' || G.paused) return;
    var c = joyCenter();
    var d = Math.sqrt((e.clientX - c.x) * (e.clientX - c.x) + (e.clientY - c.y) * (e.clientY - c.y));
    if (d < c.r * 1.05) {
      e.preventDefault();
      joyStart(e);
    }
  }, { passive: false });
  window.addEventListener('pointermove', function (e) {
    if (G.input.joyActive) { e.preventDefault(); joyMove(e); }
  }, { passive: false });
  window.addEventListener('pointerup', function (e) { if (G.input.joyActive) joyEnd(e); });
  window.addEventListener('pointercancel', function (e) { if (G.input.joyActive) joyEnd(e); });

  /* ---------------- tap-to-move / target ---------------- */
  var tap = null;
  canvas.addEventListener('pointerdown', function (e) {
    BC.Audio.unlock();
    if (G.screen !== 'game' || G.paused) return;
    var c = joyCenter();
    var d = Math.sqrt((e.clientX - c.x) * (e.clientX - c.x) + (e.clientY - c.y) * (e.clientY - c.y));
    if (d < c.r * 1.05) return; // joystick handles it
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!tap || e.pointerId !== tap.id) return;
    if (Math.abs(e.clientX - tap.x) > 14 || Math.abs(e.clientY - tap.y) > 14) tap.moved = true;
  });
  canvas.addEventListener('pointerup', function (e) {
    if (!tap || e.pointerId !== tap.id) return;
    var t = tap; tap = null;
    if (t.moved) return;
    if (performance.now() - t.t > 500) return;
    G.handleTap(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', function () { tap = null; });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------- keyboard (desktop) ---------------- */
  var keys = {};
  function computeKeys() {
    var x = 0, y = 0;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    if (keys['w'] || keys['arrowup']) y -= 1;
    if (keys['s'] || keys['arrowdown']) y += 1;
    if (x !== 0 && y !== 0) { var l = Math.sqrt(2); x /= l; y /= l; }
    G.input.keysX = x; G.input.keysY = y;
  }
  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    keys[k] = true; computeKeys();
    if (G.screen === 'game' && G.state && !G.paused) {
      var sk = D.CLASSES[G.state.cls].skills;
      if (k === '1') G.castSkill(sk[0]);
      if (k === '2') G.castSkill(sk[1]);
      if (k === 'q') G.usePotion(false);
      if (k === 'f') G.toggleAuto();
    }
    if (k === 'escape') { BC.handleBack(); }
    if (k === ' ' && G.screen === 'game') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; computeKeys(); });
  window.addEventListener('blur', function () { keys = {}; computeKeys(); });

  /* ---------------- lifecycle ---------------- */
  window.addEventListener('resize', function () { G.resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { G.resize(); }, 150); });
  window.addEventListener('pagehide', function () { if (G.state) G.save(); });
  window.addEventListener('beforeunload', function () { if (G.state) G.save(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { if (G.state) G.save(); }
  });

  /* ---------------- boot ---------------- */
  G.resize();
  UI.init();
  UI.showTitle();
  G.lastTs = 0;
  requestAnimationFrame(G.frame);

  // Override the continue button label refresh when returning to title
})();
