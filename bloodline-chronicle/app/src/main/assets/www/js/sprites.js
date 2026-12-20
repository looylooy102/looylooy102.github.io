/* =========================================================================
 * Bloodline Chronicle — sprites.js
 * 100% procedural Canvas 2.5D quarter-view art (tiles, props, heroes, monsters)
 * ========================================================================= */
(function () {
  'use strict';
  var BC = (window.BC = window.BC || {});
  var HW = 48, HH = 24;

  function hash2(i, j) {
    var n = (i * 374761393 + j * 668265263) ^ 0x5bd1e995;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ============================== TILES ============================== */
  var TILE_PAL = {
    grass: ['#2c4226', '#293d23'],
    grass_d: ['#24381f', '#21331d'],
    dirt: ['#57442f', '#4d3b29'],
    path: ['#6b5b45', '#61523e'],
    cobble: ['#4f4a57', '#474350'],
    cobble_d: ['#413d4a', '#3a3642'],
    stone: ['#3d3a4c', '#363345'],
    ruin: ['#4a4238', '#423b32'],
    ruin_d: ['#3a342d', '#332e28'],
    dungeon: ['#2a2838', '#252334'],
    dungeon_d: ['#211f2e', '#1d1b29'],
    dungeon_path: ['#343049', '#2f2b42'],
    water: ['#1d4a66', '#1a425c'],
    lava: ['#7a2a12', '#63200d'],
    void: ['#090810', '#07060d'],
    snow: ['#5a6470', '#525b66']
  };

  function drawTile(ctx, type, i, j, sx, sy, time) {
    var pal = TILE_PAL[type] || TILE_PAL.grass;
    var h = hash2(i, j);
    ctx.fillStyle = pal[h > 0.5 ? 0 : 1];
    ctx.beginPath();
    ctx.moveTo(sx, sy - HH); ctx.lineTo(sx + HW, sy); ctx.lineTo(sx, sy + HH); ctx.lineTo(sx - HW, sy); ctx.closePath();
    ctx.fill();
    // subtle tile edge
    ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1; ctx.stroke();

    if (type === 'water') {
      var w = Math.sin(time * 2 + i * 0.8 + j * 0.6) * 0.5 + 0.5;
      ctx.fillStyle = 'rgba(120,200,255,' + (0.05 + w * 0.09) + ')';
      ctx.beginPath(); ctx.ellipse(sx, sy, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'lava') {
      var l = Math.sin(time * 3 + i + j) * 0.5 + 0.5;
      ctx.fillStyle = 'rgba(255,' + Math.round(120 + l * 80) + ',30,' + (0.25 + l * 0.25) + ')';
      ctx.beginPath(); ctx.ellipse(sx, sy, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'grass' || type === 'grass_d') {
      if (h > 0.72) {
        ctx.strokeStyle = type === 'grass' ? '#3c5a31' : '#2f4a28'; ctx.lineWidth = 1.5;
        var bx = sx + (h - 0.85) * 40, by = sy + (hash2(j, i) - 0.5) * 12;
        ctx.beginPath(); ctx.moveTo(bx - 3, by); ctx.lineTo(bx - 4, by - 6); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 8); ctx.moveTo(bx + 3, by); ctx.lineTo(bx + 4, by - 6); ctx.stroke();
      } else if (h < 0.05) {
        ctx.fillStyle = '#d9c26a';
        ctx.beginPath(); ctx.arc(sx + 6, sy - 2, 1.5, 0, Math.PI * 2); ctx.arc(sx - 8, sy + 3, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'cobble' || type === 'cobble_d' || type === 'dungeon' || type === 'dungeon_d' || type === 'dungeon_path' || type === 'stone') {
      if (h > 0.45) {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx - 18, sy - 3); ctx.lineTo(sx + 18, sy + 3); ctx.moveTo(sx - 4, sy - 11); ctx.lineTo(sx + 4, sy + 11); ctx.stroke();
      }
      if (h < 0.1) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.beginPath(); ctx.ellipse(sx, sy, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'ruin' || type === 'ruin_d' || type === 'dirt' || type === 'path') {
      if (h > 0.8) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(sx + 8, sy + 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  /* ============================== PROPS ============================== */
  function shadow(ctx, x, y, rx, ry, a) {
    ctx.fillStyle = 'rgba(0,0,0,' + (a == null ? 0.38 : a) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawTree(ctx, sx, sy, p, time) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 2, 20 * s, 9 * s, 0.35);
    ctx.fillStyle = '#3b2a1c';
    ctx.beginPath(); ctx.moveTo(sx - 5 * s, sy); ctx.lineTo(sx - 3 * s, sy - 30 * s); ctx.lineTo(sx + 3 * s, sy - 30 * s); ctx.lineTo(sx + 5 * s, sy); ctx.closePath(); ctx.fill();
    var sway = Math.sin(time * 1.2 + (p.x || 0)) * 2;
    var blobs = [[0, -52, 26], [-16, -42, 19], [17, -44, 20], [-6, -66, 18], [10, -62, 16]];
    for (var k = 0; k < blobs.length; k++) {
      var b = blobs[k];
      ctx.fillStyle = k === 4 ? '#3f6b34' : (k === 0 ? '#2f5529' : '#35602d');
      ctx.beginPath(); ctx.arc(sx + b[0] * s + sway * (k > 1 ? 1 : 0.5), sy + b[1] * s, b[2] * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(150,210,120,0.22)';
    ctx.beginPath(); ctx.arc(sx - 8 * s + sway, sy - 62 * s, 12 * s, 0, Math.PI * 2); ctx.fill();
  }

  function drawPine(ctx, sx, sy, p, time) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 2, 18 * s, 8 * s, 0.35);
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(sx - 3 * s, sy - 22 * s, 6 * s, 22 * s);
    var sway = Math.sin(time * 1.1 + (p.x || 0) * 0.7) * 1.5;
    var layers = [[-20, 34, 22, 34], [-32, 46, 28, 30], [-48, 60, 34, 28]];
    for (var k = 0; k < layers.length; k++) {
      var l = layers[k];
      ctx.fillStyle = k === 2 ? '#2b5a3c' : (k === 1 ? '#25503a' : '#1f4632');
      ctx.beginPath();
      ctx.moveTo(sx + sway * (k + 1) * 0.5, sy + l[0] * s - l[3] * s * 0.5);
      ctx.lineTo(sx + l[1] * s, sy + l[0] * s + l[3] * s * 0.1);
      ctx.lineTo(sx - l[1] * s, sy + l[0] * s + l[3] * s * 0.1);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawDeadTree(ctx, sx, sy, p) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 2, 16 * s, 7 * s, 0.35);
    ctx.strokeStyle = '#2e2a2c'; ctx.lineCap = 'round';
    ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 2 * s, sy - 40 * s); ctx.stroke();
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath(); ctx.moveTo(sx + 1 * s, sy - 26 * s); ctx.lineTo(sx - 16 * s, sy - 44 * s); ctx.moveTo(sx + 2 * s, sy - 34 * s); ctx.lineTo(sx + 18 * s, sy - 52 * s); ctx.moveTo(sx + 2 * s, sy - 40 * s); ctx.lineTo(sx - 6 * s, sy - 60 * s); ctx.stroke();
  }

  function drawRock(ctx, sx, sy, p) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 2, 20 * s, 8 * s, 0.35);
    ctx.fillStyle = '#565264';
    ctx.beginPath(); ctx.moveTo(sx - 20 * s, sy); ctx.lineTo(sx - 14 * s, sy - 20 * s); ctx.lineTo(sx - 2 * s, sy - 28 * s); ctx.lineTo(sx + 14 * s, sy - 20 * s); ctx.lineTo(sx + 20 * s, sy); ctx.lineTo(sx + 6 * s, sy + 7 * s); ctx.lineTo(sx - 8 * s, sy + 6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(sx - 14 * s, sy - 20 * s); ctx.lineTo(sx - 2 * s, sy - 28 * s); ctx.lineTo(sx + 4 * s, sy - 18 * s); ctx.lineTo(sx - 8 * s, sy - 12 * s); ctx.closePath(); ctx.fill();
  }

  function drawBush(ctx, sx, sy, p) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 1, 14 * s, 6 * s, 0.3);
    ctx.fillStyle = '#2c5527';
    ctx.beginPath(); ctx.arc(sx - 8 * s, sy - 8 * s, 10 * s, 0, Math.PI * 2); ctx.arc(sx + 8 * s, sy - 8 * s, 10 * s, 0, Math.PI * 2); ctx.arc(sx, sy - 14 * s, 12 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(140,200,110,0.22)';
    ctx.beginPath(); ctx.arc(sx - 3 * s, sy - 17 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
  }

  function drawPillar(ctx, sx, sy, p) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 2, 22 * s, 9 * s, 0.4);
    ctx.fillStyle = '#4a4658';
    ctx.fillRect(sx - 14 * s, sy - 8 * s, 28 * s, 10 * s);
    ctx.fillStyle = '#5a566a';
    ctx.fillRect(sx - 9 * s, sy - 62 * s, 18 * s, 56 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(sx + 3 * s, sy - 62 * s, 6 * s, 56 * s);
    ctx.fillStyle = '#6a6680';
    ctx.fillRect(sx - 13 * s, sy - 70 * s, 26 * s, 9 * s);
    if (p.broken) { ctx.fillStyle = '#151320'; ctx.beginPath(); ctx.moveTo(sx - 9 * s, sy - 62 * s); ctx.lineTo(sx + 2 * s, sy - 56 * s); ctx.lineTo(sx + 9 * s, sy - 64 * s); ctx.closePath(); ctx.fill(); }
  }

  function drawRuinWall(ctx, sx, sy, p) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 3, 36 * s, 13 * s, 0.38);
    var w = 26 * s, h = (p.h || 34) * s;
    ctx.fillStyle = '#57525f';
    ctx.beginPath(); ctx.moveTo(sx - w, sy); ctx.lineTo(sx, sy + w * 0.5); ctx.lineTo(sx, sy + w * 0.5 - h); ctx.lineTo(sx - w, sy - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#494450';
    ctx.beginPath(); ctx.moveTo(sx, sy + w * 0.5); ctx.lineTo(sx + w, sy); ctx.lineTo(sx + w, sy - h); ctx.lineTo(sx, sy + w * 0.5 - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (var k = 0; k < 3; k++) ctx.fillRect(sx - w, sy - h + k * (h / 3), w * 2, 1.5);
  }

  function drawTomb(ctx, sx, sy, p) {
    shadow(ctx, sx, sy + 1, 13 * s(p), 5 * s(p), 0.35);
    var sc = p.s || 1;
    ctx.fillStyle = '#6c6a7a';
    ctx.beginPath(); ctx.moveTo(sx - 9 * sc, sy); ctx.lineTo(sx - 9 * sc, sy - 20 * sc); ctx.arc(sx, sy - 20 * sc, 9 * sc, Math.PI, 0); ctx.lineTo(sx + 9 * sc, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(sx - 1.5 * sc, sy - 24 * sc, 3 * sc, 14 * sc); ctx.fillRect(sx - 6 * sc, sy - 19 * sc, 12 * sc, 3 * sc);
  }
  function s(p) { return p.s || 1; }

  function drawBrazier(ctx, sx, sy, p, time) {
    shadow(ctx, sx, sy + 2, 14, 6, 0.4);
    ctx.fillStyle = '#2d2a36';
    ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx - 10, sy - 22); ctx.lineTo(sx + 10, sy - 22); ctx.lineTo(sx + 4, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a3644';
    ctx.beginPath(); ctx.ellipse(sx, sy - 24, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    var f = Math.sin(time * 9 + (p.x || 0)) * 2;
    var g = ctx.createRadialGradient(sx, sy - 34, 2, sx, sy - 34, 34);
    g.addColorStop(0, 'rgba(255,190,80,0.55)'); g.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy - 34, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.moveTo(sx - 8, sy - 24); ctx.quadraticCurveTo(sx - 4 + f, sy - 42, sx, sy - 48 - f); ctx.quadraticCurveTo(sx + 5, sy - 38, sx + 8, sy - 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.moveTo(sx - 4, sy - 24); ctx.quadraticCurveTo(sx - 1, sy - 34, sx, sy - 38 + f); ctx.quadraticCurveTo(sx + 3, sy - 30, sx + 4, sy - 24); ctx.closePath(); ctx.fill();
  }

  function drawCrystal(ctx, sx, sy, p, time) {
    var s = p.s || 1;
    shadow(ctx, sx, sy + 2, 16 * s, 7 * s, 0.35);
    var glow = 0.35 + Math.sin(time * 2 + (p.x || 0)) * 0.15;
    var g = ctx.createRadialGradient(sx, sy - 20 * s, 2, sx, sy - 20 * s, 46 * s);
    g.addColorStop(0, 'rgba(160,110,255,' + glow + ')'); g.addColorStop(1, 'rgba(120,60,220,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy - 20 * s, 46 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5fe0'; ctx.beginPath(); ctx.moveTo(sx - 8 * s, sy); ctx.lineTo(sx - 4 * s, sy - 34 * s); ctx.lineTo(sx + 6 * s, sy - 26 * s); ctx.lineTo(sx + 8 * s, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b794ff'; ctx.beginPath(); ctx.moveTo(sx + 2 * s, sy); ctx.lineTo(sx + 10 * s, sy - 22 * s); ctx.lineTo(sx + 16 * s, sy); ctx.closePath(); ctx.fill();
  }

  function drawLamp(ctx, sx, sy) {
    shadow(ctx, sx, sy + 1, 8, 4, 0.35);
    ctx.fillStyle = '#2a2634'; ctx.fillRect(sx - 3, sy - 46, 6, 46);
    ctx.fillStyle = '#3a3548'; ctx.fillRect(sx - 10, sy - 48, 20, 4);
    var g = ctx.createRadialGradient(sx, sy - 56, 1, sx, sy - 56, 40);
    g.addColorStop(0, 'rgba(255,220,130,0.55)'); g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy - 56, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(sx, sy - 58, 6, 0, Math.PI * 2); ctx.fill();
  }

  function drawHouse(ctx, sx, sy, p, time) {
    var fw = 50 * (p.s || 1), fh = fw / 2, wallH = 58 * (p.s || 1), roofH = 40 * (p.s || 1);
    shadow(ctx, sx, sy + 4, fw + 12, fh + 2, 0.45);
    var wallL = p.wallL || '#5a5248', wallR = p.wallR || '#494238', roofL = p.roofL || '#6b2c2c', roofR = p.roofR || '#8a3a36';
    // left wall
    ctx.fillStyle = wallL;
    ctx.beginPath(); ctx.moveTo(sx - fw, sy); ctx.lineTo(sx, sy + fh); ctx.lineTo(sx, sy + fh - wallH); ctx.lineTo(sx - fw, sy - wallH); ctx.closePath(); ctx.fill();
    // right wall
    ctx.fillStyle = wallR;
    ctx.beginPath(); ctx.moveTo(sx, sy + fh); ctx.lineTo(sx + fw, sy); ctx.lineTo(sx + fw, sy - wallH); ctx.lineTo(sx, sy + fh - wallH); ctx.closePath(); ctx.fill();
    // timber lines
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - fw, sy - wallH * 0.45); ctx.lineTo(sx, sy + fh - wallH * 0.45); ctx.lineTo(sx + fw, sy - wallH * 0.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + fh); ctx.lineTo(sx, sy + fh - wallH); ctx.stroke();
    // door on right wall
    var dx = lerp(sx + 4, sx + fw - 10, 0.42), dy = lerp(sy + fh - 4, sy - 4, 0.42);
    ctx.fillStyle = '#2a1c10';
    ctx.beginPath(); ctx.moveTo(dx - 11, dy + 5); ctx.lineTo(dx - 11, dy - 20); ctx.quadraticCurveTo(dx, dy - 30, dx + 11, dy - 20); ctx.lineTo(dx + 11, dy + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,80,' + (0.55 + Math.sin(time * 3 + sx) * 0.08) + ')';
    ctx.beginPath(); ctx.moveTo(dx - 7, dy); ctx.lineTo(dx - 7, dy - 17); ctx.quadraticCurveTo(dx, dy - 24, dx + 7, dy - 17); ctx.lineTo(dx + 7, dy); ctx.closePath(); ctx.fill();
    // window on left wall
    var wx = sx - fw * 0.55, wy = sy - wallH * 0.62;
    ctx.fillStyle = 'rgba(255,205,110,0.9)'; ctx.beginPath(); ctx.moveTo(wx - 7, wy); ctx.lineTo(wx, wy + 4); ctx.lineTo(wx, wy - 10); ctx.lineTo(wx - 7, wy - 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#221a12'; ctx.lineWidth = 1.5; ctx.stroke();
    // roof
    var ax = sx, ay = sy - wallH - roofH;
    ctx.fillStyle = roofL;
    ctx.beginPath(); ctx.moveTo(sx - fw - 8, sy - wallH); ctx.lineTo(sx, sy + fh + 4 - wallH); ctx.lineTo(ax, ay); ctx.closePath(); ctx.fill();
    ctx.fillStyle = roofR;
    ctx.beginPath(); ctx.moveTo(sx, sy + fh + 4 - wallH); ctx.lineTo(sx + fw + 8, sy - wallH); ctx.lineTo(ax, ay); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(sx, sy + fh + 4 - wallH); ctx.stroke();
    // emblem
    if (p.emblem) {
      ctx.fillStyle = p.emblem;
      ctx.beginPath(); ctx.arc(ax, ay + roofH * 0.42, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffe6ad'; ctx.lineWidth = 2; ctx.stroke();
    }
    if (p.chimney) {
      var cx = sx + fw * 0.35, cy = sy - wallH - roofH * 0.55;
      ctx.fillStyle = '#4a3f3a'; ctx.fillRect(cx - 5, cy - 18, 10, 24);
      var sm = (time * 0.6 + cx * 0.01) % 1;
      ctx.fillStyle = 'rgba(200,200,220,' + (0.25 * (1 - sm)) + ')';
      ctx.beginPath(); ctx.arc(cx + Math.sin(time * 2 + cx) * 6, cy - 24 - sm * 26, 5 + sm * 8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawStall(ctx, sx, sy, p) {
    shadow(ctx, sx, sy + 4, 44, 16, 0.4);
    // posts
    ctx.fillStyle = '#3a2a1c';
    [[-34, 0], [34, 0], [-34, -22], [34, -22]].forEach(function (q) { ctx.fillRect(sx + q[0] - 2, sy + q[1] - 40, 4, 42); });
    // counter
    ctx.fillStyle = '#5b4126';
    ctx.beginPath(); ctx.moveTo(sx - 34, sy - 18); ctx.lineTo(sx, sy - 2); ctx.lineTo(sx + 34, sy - 18); ctx.lineTo(sx + 34, sy - 30); ctx.lineTo(sx, sy - 14); ctx.lineTo(sx - 34, sy - 30); ctx.closePath(); ctx.fill();
    // goods
    ctx.fillStyle = p.accent || '#d65a4a'; ctx.beginPath(); ctx.arc(sx - 14, sy - 28, 5, 0, Math.PI * 2); ctx.arc(sx - 2, sy - 22, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6d49a'; ctx.beginPath(); ctx.arc(sx + 12, sy - 27, 5, 0, Math.PI * 2); ctx.fill();
    // awning
    var c1 = p.awn || '#8a2f2f', c2 = p.awn2 || '#e6d5a8';
    for (var k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? c2 : c1;
      var x0 = sx - 40 + k * 13.5;
      ctx.beginPath(); ctx.moveTo(x0, sy - 40); ctx.lineTo(x0 + 13.5, sy - 40); ctx.lineTo(x0 + 13.5 + 6, sy - 54); ctx.lineTo(x0 + 6, sy - 54); ctx.closePath(); ctx.fill();
    }
  }

  function drawFountain(ctx, sx, sy, time) {
    shadow(ctx, sx, sy + 4, 56, 24, 0.42);
    ctx.fillStyle = '#57536a'; ctx.beginPath(); ctx.ellipse(sx, sy, 52, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d3a52'; ctx.beginPath(); ctx.ellipse(sx, sy - 3, 46, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d557a'; ctx.beginPath(); ctx.ellipse(sx, sy - 4, 40, 16, 0, 0, Math.PI * 2); ctx.fill();
    for (var k = 0; k < 3; k++) {
      var r = (time * 0.5 + k / 3) % 1;
      ctx.strokeStyle = 'rgba(150,220,255,' + (0.5 * (1 - r)) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(sx, sy - 4, 8 + r * 30, (8 + r * 30) / 2.4, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#6c6884'; ctx.fillRect(sx - 6, sy - 46, 12, 42);
    ctx.fillStyle = '#8a86a6'; ctx.beginPath(); ctx.ellipse(sx, sy - 48, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    // jet
    for (var j = -2; j <= 2; j++) {
      var jx = sx + j * 12, jy = sy - 52 - Math.sin(time * 5 + j) * 4;
      ctx.strokeStyle = 'rgba(150,220,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 52); ctx.quadraticCurveTo(sx + j * 6, sy - 78, jx, sy - 30); ctx.stroke();
    }
  }

  function drawPortal(ctx, sx, sy, p, time) {
    var col = p.color || '#6fb4ff';
    shadow(ctx, sx, sy + 4, 44, 18, 0.4);
    var g = ctx.createRadialGradient(sx, sy - 10, 2, sx, sy - 10, 62);
    g.addColorStop(0, col); g.addColorStop(0.35, 'rgba(80,120,255,0.35)'); g.addColorStop(1, 'rgba(40,40,120,0)');
    ctx.globalAlpha = 0.6 + Math.sin(time * 3 + (p.x || 0)) * 0.12;
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy - 6, 56, 40, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // arch stones
    ctx.fillStyle = '#4a4660';
    ctx.beginPath(); ctx.ellipse(sx, sy - 2, 40, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c2a3e';
    ctx.beginPath(); ctx.ellipse(sx, sy - 4, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
    // swirl
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    for (var k = 0; k < 3; k++) {
      var a = time * 1.6 + k * Math.PI / 1.5;
      ctx.beginPath(); ctx.ellipse(sx, sy - 6, 16 + Math.cos(a) * 6, 7 + Math.sin(a) * 3, a, 0, Math.PI * 1.4); ctx.stroke();
    }
    // pillars
    ctx.fillStyle = '#5c5878';
    ctx.fillRect(sx - 36, sy - 46, 9, 44); ctx.fillRect(sx + 27, sy - 46, 9, 44);
    ctx.fillStyle = '#7a76a0';
    ctx.beginPath(); ctx.arc(sx - 31.5, sy - 48, 7, 0, Math.PI * 2); ctx.arc(sx + 31.5, sy - 48, 7, 0, Math.PI * 2); ctx.fill();
  }

  function drawBones(ctx, sx, sy) {
    shadow(ctx, sx, sy + 1, 14, 5, 0.35);
    ctx.fillStyle = '#c9c3b2'; ctx.beginPath(); ctx.arc(sx - 4, sy - 6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2634'; ctx.beginPath(); ctx.arc(sx - 6, sy - 7, 1.5, 0, Math.PI * 2); ctx.arc(sx - 2, sy - 7, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8b2a0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx + 4, sy); ctx.lineTo(sx + 14, sy - 6); ctx.moveTo(sx + 6, sy - 4); ctx.lineTo(sx + 15, sy + 1); ctx.stroke();
  }

  function drawGate(ctx, sx, sy, p) {
    drawPortal(ctx, sx, sy, p, 0);
  }

  function drawProp(ctx, p, sx, sy, time) {
    switch (p.type) {
      case 'tree': drawTree(ctx, sx, sy, p, time); break;
      case 'pine': drawPine(ctx, sx, sy, p, time); break;
      case 'deadtree': drawDeadTree(ctx, sx, sy, p); break;
      case 'rock': drawRock(ctx, sx, sy, p); break;
      case 'bush': drawBush(ctx, sx, sy, p); break;
      case 'pillar': drawPillar(ctx, sx, sy, p); break;
      case 'ruinwall': drawRuinWall(ctx, sx, sy, p); break;
      case 'tomb': drawTomb(ctx, sx, sy, p); break;
      case 'brazier': drawBrazier(ctx, sx, sy, p, time); break;
      case 'crystal': drawCrystal(ctx, sx, sy, p, time); break;
      case 'lamp': drawLamp(ctx, sx, sy, p); break;
      case 'house': drawHouse(ctx, sx, sy, p, time); break;
      case 'stall': drawStall(ctx, sx, sy, p); break;
      case 'fountain': drawFountain(ctx, sx, sy, time); break;
      case 'portal': drawPortal(ctx, sx, sy, p, time); break;
      case 'bones': drawBones(ctx, sx, sy); break;
      default: break;
    }
  }

  /* ============================== HEROES ============================== */
  function heroPalette(cls, card) {
    var base = {
      warrior: { primary: '#b53030', armor: '#8a94a3', trim: '#e6b85c', skin: '#f0c49a', hair: '#2c2118', cape: '#6b1c1c' },
      elf: { primary: '#2f7d4f', armor: '#3d6b4a', trim: '#d7e6a8', skin: '#f3cfa6', hair: '#e2c56a', cape: '#1f4a33' },
      mage: { primary: '#4a3aa8', armor: '#3a2f7a', trim: '#8fd0ff', skin: '#efc6a2', hair: '#d7d2ea', cape: '#2a2066' }
    }[cls] || {};
    if (card) {
      base = Object.assign({}, base, { primary: card.c1, armor: card.c1, trim: card.c2, cape: card.c1, hair: card.c2 });
    }
    return base;
  }

  /**
   * drawHero — anchor at feet (sx, sy). Returns approximate top y.
   * o: { cls, time, moving, face (1/-1), atk (0..1 or -1), card, enh, hit (0..1), dead }
   */
  function drawHero(ctx, sx, sy, o) {
    var pal = heroPalette(o.cls, o.card);
    var t = o.time || 0;
    var moving = !!o.moving;
    var bob = moving ? Math.abs(Math.sin(t * 9)) * 2.2 : Math.sin(t * 2.2) * 1.0;
    var stride = moving ? Math.sin(t * 9) * 5 : 0;
    var face = o.face || 1;
    var hi = o.hit ? 1 : 0;

    // transformation aura ring under feet
    if (o.card) {
      var au = o.card.aura || '#ffb03a';
      var g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 40);
      g.addColorStop(0, hexA(au, 0.55)); g.addColorStop(1, hexA(au, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, 40, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexA(au, 0.75); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy, 24 + Math.sin(t * 4) * 3, 10 + Math.sin(t * 4) * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
      for (var k = 0; k < 3; k++) {
        var a = t * 2.2 + k * Math.PI * 2 / 3;
        ctx.fillStyle = hexA(au, 0.8);
        ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 26, sy - 26 + Math.sin(a * 1.3) * 14 + Math.sin(t * 5 + k) * 3, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }

    shadow(ctx, sx, sy + 2, 15, 6.5, 0.42);
    var y0 = sy - bob;

    // cape
    ctx.fillStyle = hi ? '#ffffff' : pal.cape;
    ctx.beginPath(); ctx.moveTo(sx - 9, y0 - 38); ctx.quadraticCurveTo(sx - 20 * face * 0.4 - 12, y0 - 16, sx - 13 * face + stride * 0.3, y0 - 2); ctx.lineTo(sx + 2 * face, y0 - 6); ctx.lineTo(sx + 6, y0 - 36); ctx.closePath(); ctx.fill();

    // legs
    ctx.fillStyle = hi ? '#ffffff' : '#3a3346';
    ctx.fillRect(sx - 7 + stride * 0.5, y0 - 16, 5, 15);
    ctx.fillRect(sx + 2 - stride * 0.5, y0 - 16, 5, 15);
    ctx.fillStyle = hi ? '#ffffff' : '#221c2b';
    ctx.fillRect(sx - 8 + stride * 0.5, y0 - 4, 7, 4);
    ctx.fillRect(sx + 1 - stride * 0.5, y0 - 4, 7, 4);

    // torso
    ctx.fillStyle = hi ? '#ffffff' : pal.armor;
    roundRect(ctx, sx - 9, y0 - 37, 18, 23, 5); ctx.fill();
    ctx.fillStyle = hi ? '#ffffff' : pal.primary;
    ctx.beginPath(); ctx.moveTo(sx - 8, y0 - 36); ctx.lineTo(sx + 8, y0 - 36); ctx.lineTo(sx + 5, y0 - 18); ctx.lineTo(sx, y0 - 14); ctx.lineTo(sx - 5, y0 - 18); ctx.closePath(); ctx.fill();
    // belt
    ctx.fillStyle = '#2a1e12'; ctx.fillRect(sx - 9, y0 - 20, 18, 3);
    ctx.fillStyle = hi ? '#ffffff' : pal.trim; ctx.fillRect(sx - 2.5, y0 - 21, 5, 5);

    // shoulders
    ctx.fillStyle = hi ? '#ffffff' : pal.armor;
    ctx.beginPath(); ctx.arc(sx - 10, y0 - 34, 5.5, 0, Math.PI * 2); ctx.arc(sx + 10, y0 - 34, 5.5, 0, Math.PI * 2); ctx.fill();

    // head
    var hx = sx + face * 1.5, hy = y0 - 47;
    ctx.fillStyle = hi ? '#ffffff' : pal.skin;
    ctx.beginPath(); ctx.arc(hx, hy, 8.5, 0, Math.PI * 2); ctx.fill();
    // hair / hood
    ctx.fillStyle = hi ? '#ffffff' : pal.hair;
    if (o.cls === 'warrior' && !o.card) {
      ctx.beginPath(); ctx.arc(hx, hy - 2, 9, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hi ? '#fff' : '#9aa4b3'; // helm band
      ctx.beginPath(); ctx.arc(hx, hy - 3, 9.2, Math.PI * 1.08, Math.PI * 1.92); ctx.lineTo(hx + 7, hy - 6); ctx.lineTo(hx - 7, hy - 6); ctx.closePath(); ctx.fill();
    } else if (o.cls === 'elf' && !o.card) {
      ctx.beginPath(); ctx.arc(hx, hy - 2, 9.2, Math.PI * 1.0, Math.PI * 2.0); ctx.lineTo(hx + 8, hy + 8); ctx.lineTo(hx + 4, hy - 2); ctx.lineTo(hx - 4, hy - 2); ctx.lineTo(hx - 8, hy + 8); ctx.closePath(); ctx.fill();
    } else {
      // hood / transformed crest
      ctx.beginPath(); ctx.arc(hx, hy - 1.5, 9.6, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(hx + 8, hy + 4); ctx.lineTo(hx - 8, hy + 4); ctx.closePath(); ctx.fill();
    }
    if (o.card) { // crown horns
      ctx.fillStyle = o.card.c2;
      ctx.beginPath(); ctx.moveTo(hx - 9, hy - 7); ctx.lineTo(hx - 12, hy - 19); ctx.lineTo(hx - 4, hy - 10); ctx.lineTo(hx, hy - 17); ctx.lineTo(hx + 4, hy - 10); ctx.lineTo(hx + 12, hy - 19); ctx.lineTo(hx + 9, hy - 7); ctx.closePath(); ctx.fill();
    }
    // eyes
    if (!hi) {
      ctx.fillStyle = '#1b1524';
      ctx.beginPath(); ctx.arc(hx + 3 * face, hy, 1.5, 0, Math.PI * 2); ctx.arc(hx + 6.2 * face, hy + 0.2, 1.3, 0, Math.PI * 2); ctx.fill();
    }

    // weapon
    var atk = o.atk == null ? -1 : o.atk;
    var enhGlow = o.enh >= 7 ? (o.enh >= 10 ? '#ff5a3a' : '#ffb03a') : null;
    if (o.cls === 'warrior') {
      var ang = atk >= 0 ? lerp(-1.1, 1.5, easeOut(atk)) * face : (-0.5 * face);
      ctx.save(); ctx.translate(sx + 9 * face, y0 - 28); ctx.rotate(ang);
      ctx.fillStyle = enhGlow || '#d7dde6';
      if (enhGlow) { ctx.shadowColor = enhGlow; ctx.shadowBlur = 12; }
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.lineTo(3, -34); ctx.lineTo(0, -40); ctx.lineTo(-3, -34); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = pal.trim; ctx.fillRect(-7, -1, 14, 4);
      ctx.fillStyle = '#4a3520'; ctx.fillRect(-2, 3, 4, 8);
      ctx.restore();
      if (atk >= 0) drawSlash(ctx, sx + 6 * face, y0 - 26, atk, face, enhGlow || '#ffffff');
    } else if (o.cls === 'elf') {
      var bx = sx + 10 * face, by = y0 - 28;
      ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, 15, Math.PI * 0.5 + (face > 0 ? 0.5 : -0.2), Math.PI * 1.5 + (face > 0 ? 0.1 : -0.6), face < 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1;
      var pull = atk >= 0 ? lerp(0, 7, Math.sin(atk * Math.PI)) : 0;
      ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.lineTo(bx - pull * face, by); ctx.lineTo(bx, by + 14); ctx.stroke();
      if (atk >= 0 && atk < 0.4) { // arrow nocked flash
        ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - pull * face, by); ctx.lineTo(bx + 24 * face, by); ctx.stroke();
      }
    } else {
      var stx = sx + 12 * face, sty = y0 - 2;
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(stx - 2 * face, sty); ctx.lineTo(stx + 3 * face, sty - 44); ctx.stroke();
      var orbC = o.card ? o.card.c2 : '#8fd0ff';
      var pulse = 0.75 + Math.sin(t * 5) * 0.2 + (atk >= 0 ? 0.5 : 0);
      ctx.shadowColor = enhGlow || orbC; ctx.shadowBlur = 16 * pulse;
      ctx.fillStyle = enhGlow || orbC;
      ctx.beginPath(); ctx.arc(stx + 3 * face, sty - 48, 6.5 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(stx + 1.5 * face, sty - 50, 2, 0, Math.PI * 2); ctx.fill();
    }
    return y0 - 58;
  }

  function drawSlash(ctx, x, y, p, face, color) {
    var a0 = -1.2 * face, a1 = lerp(a0, 1.3 * face, Math.min(1, p * 1.4));
    var alpha = 1 - p;
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.shadowColor = color; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(x, y, 30, face > 0 ? a0 : Math.min(a0, a1), face > 0 ? Math.max(a0, a1) : a0, face < 0); ctx.stroke();
    ctx.restore();
  }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ============================== MONSTERS ============================== */
  function drawMonster(ctx, sx, sy, m, time) {
    var d = m.def;
    var s = d.scale || 1;
    var bob = m.moving ? Math.abs(Math.sin(m.anim * 8)) * 2 : Math.sin(time * 2 + (m.seed || 0)) * 1.0;
    var stride = m.moving ? Math.sin(m.anim * 8) * 4 : 0;
    var hit = m.hitFlash > 0;
    var lunge = m.atkAnim > 0 ? Math.sin(m.atkAnim * Math.PI) * 8 : 0;
    var c1 = hit ? '#ffffff' : d.col, c2 = hit ? '#ffffff' : d.col2;

    shadow(ctx, sx, sy + 2, 16 * s, 7 * s, 0.4);

    if (d.boss) { // boss aura
      var g = ctx.createRadialGradient(sx, sy, 4, sx, sy, 56 * s);
      g.addColorStop(0, d.id === 'skeleton_lord' ? 'rgba(220,40,40,0.35)' : 'rgba(90,200,60,0.3)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, 56 * s, 24 * s, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.translate(sx + lunge * (m.faceX || 1), sy - bob);
    ctx.scale(s, s);

    if (d.kind === 'beast') {
      // four-legged beast
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.ellipse(0, -16, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
      // tail
      ctx.strokeStyle = c2; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, -18); ctx.quadraticCurveTo(-30, -26 + stride, -34, -14); ctx.stroke();
      // legs
      ctx.fillStyle = c2;
      ctx.fillRect(-15 + stride * 0.6, -10, 5, 12); ctx.fillRect(-6 - stride * 0.6, -10, 5, 12);
      ctx.fillRect(8 + stride * 0.6, -10, 5, 12); ctx.fillRect(15 - stride * 0.6, -10, 5, 12);
      // head
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(24, -28, 11, 0, Math.PI * 2); ctx.fill();
      // snout
      ctx.beginPath(); ctx.ellipse(33, -24, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
      // ears
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.moveTo(20, -37); ctx.lineTo(18, -48); ctx.lineTo(27, -39); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(29, -37); ctx.lineTo(31, -48); ctx.lineTo(36, -37); ctx.closePath(); ctx.fill();
      // eye
      if (!hit) { ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.arc(27, -30, 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#221'; ctx.beginPath(); ctx.arc(38, -24, 2, 0, Math.PI * 2); ctx.fill(); }
      if (d.id === 'boar') {
        ctx.fillStyle = '#f1e6cf'; ctx.beginPath(); ctx.moveTo(36, -21); ctx.lineTo(44, -27); ctx.lineTo(39, -19); ctx.closePath(); ctx.fill();
        ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(16, -36); ctx.lineTo(20, -46); ctx.lineTo(24, -36); ctx.closePath(); ctx.fill();
      }
    } else if (d.kind === 'goblin') {
      // legs
      ctx.fillStyle = c2; ctx.fillRect(-9 + stride * 0.5, -14, 6, 14); ctx.fillRect(3 - stride * 0.5, -14, 6, 14);
      // torso
      ctx.fillStyle = c1; roundRect(ctx, -12, -36, 24, 24, 6); ctx.fill();
      ctx.fillStyle = c2; ctx.fillRect(-12, -26, 24, 4);
      // arms + club
      ctx.strokeStyle = c1; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-11, -32); ctx.lineTo(-20, -22); ctx.moveTo(11, -32); ctx.lineTo(22, -28 - lunge); ctx.stroke();
      ctx.fillStyle = '#6b4a2a'; ctx.save(); ctx.translate(24, -30 - lunge); ctx.rotate(0.5); ctx.fillRect(-3, -20, 6, 26); ctx.fillStyle = '#8a6a44'; ctx.fillRect(-5, -24, 10, 8); ctx.restore();
      // head
      ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(0, -45, 12, 0, Math.PI * 2); ctx.fill();
      // ears
      ctx.beginPath(); ctx.moveTo(-10, -48); ctx.lineTo(-24, -54); ctx.lineTo(-11, -42); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -48); ctx.lineTo(24, -54); ctx.lineTo(11, -42); ctx.closePath(); ctx.fill();
      if (!hit) { ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(-4, -46, 2.4, 0, Math.PI * 2); ctx.arc(4, -46, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2a1a12'; ctx.fillRect(-3, -39, 6, 2); }
      if (d.boss) {
        // horned helmet + cape
        ctx.fillStyle = '#d8c27a';
        ctx.beginPath(); ctx.moveTo(-12, -52); ctx.lineTo(-18, -66); ctx.lineTo(-6, -55); ctx.lineTo(0, -62); ctx.lineTo(6, -55); ctx.lineTo(18, -66); ctx.lineTo(12, -52); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a1a1a'; ctx.beginPath(); ctx.moveTo(-10, -34); ctx.lineTo(-22, -6); ctx.lineTo(-6, -12); ctx.lineTo(4, -36); ctx.closePath(); ctx.fill();
      }
    } else if (d.kind === 'skeleton' || d.kind === 'archer') {
      // bones
      ctx.strokeStyle = c1; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, -14); ctx.lineTo(-6 + stride * 0.5, 0); ctx.moveTo(5, -14); ctx.lineTo(6 - stride * 0.5, 0); ctx.stroke();
      // ribcage
      ctx.fillStyle = c1; roundRect(ctx, -9, -36, 18, 22, 5); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 1.5;
      for (var r = 0; r < 3; r++) { ctx.beginPath(); ctx.moveTo(-7, -32 + r * 6); ctx.lineTo(7, -32 + r * 6); ctx.stroke(); }
      // skull
      ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(0, -46, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-5, -40, 10, 6);
      if (!hit) { ctx.fillStyle = '#16121f'; ctx.beginPath(); ctx.arc(-4, -47, 2.6, 0, Math.PI * 2); ctx.arc(4, -47, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(-4, -47, 1.1, 0, Math.PI * 2); ctx.arc(4, -47, 1.1, 0, Math.PI * 2); ctx.fill(); }
      if (d.kind === 'skeleton') {
        // sword + shield
        ctx.strokeStyle = '#c6ccd6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(14, -30); ctx.lineTo(22 + lunge, -52 - lunge); ctx.stroke();
        ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(-15, -26, 8, 11, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d8c27a'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.strokeStyle = '#b78d4c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(14, -32, 14, -1.2, 1.2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(17, -46); ctx.lineTo(11, -32); ctx.lineTo(17, -18); ctx.stroke();
      }
    } else if (d.kind === 'shaman') {
      // robed caster
      ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-8, -38); ctx.lineTo(8, -38); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(-10, -36); ctx.arc(0, -44, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(10, -34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hit ? '#fff' : '#1a1524'; ctx.beginPath(); ctx.arc(0, -44, 8, 0, Math.PI * 2); ctx.fill();
      if (!hit) { ctx.fillStyle = c2 === '#ffffff' ? '#8fd0ff' : c2; ctx.beginPath(); ctx.arc(-3, -45, 2, 0, Math.PI * 2); ctx.arc(3, -45, 2, 0, Math.PI * 2); ctx.fill(); }
      // staff
      ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(20, -48); ctx.stroke();
      var glow = 0.7 + Math.sin(time * 6) * 0.25;
      ctx.shadowColor = c2; ctx.shadowBlur = 16 * glow; ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(20, -52, 6.5 * glow, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    } else if (d.kind === 'lord') {
      // armored skeleton king
      ctx.fillStyle = c2; // cape
      ctx.beginPath(); ctx.moveTo(-12, -36); ctx.lineTo(-26, 0); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(26, 0); ctx.lineTo(12, -36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c1; roundRect(ctx, -13, -40, 26, 28, 6); ctx.fill();
      ctx.strokeStyle = '#7a2020'; ctx.lineWidth = 2; for (var q = 0; q < 3; q++) { ctx.beginPath(); ctx.moveTo(-9, -34 + q * 7); ctx.lineTo(9, -34 + q * 7); ctx.stroke(); }
      // skull
      ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(0, -52, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-5, -45, 10, 6);
      if (!hit) { ctx.fillStyle = '#0c0a12'; ctx.beginPath(); ctx.arc(-4.5, -53, 3, 0, Math.PI * 2); ctx.arc(4.5, -53, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.arc(-4.5, -53, 1.5, 0, Math.PI * 2); ctx.arc(4.5, -53, 1.5, 0, Math.PI * 2); ctx.fill(); }
      // crown
      ctx.fillStyle = '#e6b85c'; ctx.beginPath(); ctx.moveTo(-12, -61); ctx.lineTo(-14, -74); ctx.lineTo(-5, -66); ctx.lineTo(0, -76); ctx.lineTo(5, -66); ctx.lineTo(14, -74); ctx.lineTo(12, -61); ctx.closePath(); ctx.fill();
      // greatsword
      ctx.save(); ctx.translate(16, -34); ctx.rotate(-0.5 + lunge * 0.03);
      ctx.fillStyle = '#b8c0cc'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.lineTo(4, -50); ctx.lineTo(0, -58); ctx.lineTo(-4, -50); ctx.closePath(); ctx.fill();
      ctx.shadowColor = '#ff4a3a'; ctx.shadowBlur = 12; ctx.fillStyle = 'rgba(255,80,60,0.45)'; ctx.fillRect(-2, -50, 4, 48); ctx.shadowBlur = 0;
      ctx.fillStyle = '#e6b85c'; ctx.fillRect(-9, -2, 18, 5); ctx.restore();
    }
    ctx.restore();

    // name & hp bar
    var topY = sy - bob - (d.boss ? 100 : (d.kind === 'beast' ? 46 : 66)) * s;
    if (m.hp < m.maxHp || m.targeted || d.boss) {
      var bw = Math.max(30, 30 * s);
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(sx - bw / 2, topY - 4, bw, 5);
      ctx.fillStyle = d.boss ? '#e04a3a' : '#d63b3b'; ctx.fillRect(sx - bw / 2 + 1, topY - 3, (bw - 2) * Math.max(0, m.hp / m.maxHp), 3);
    }
    if (m.targeted || d.boss) {
      ctx.font = '700 ' + (d.boss ? 13 : 10) + 'px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(d.name, sx + 1, topY - 8);
      ctx.fillStyle = d.boss ? '#ffd7a1' : '#f0e6d2'; ctx.fillText(d.name, sx, topY - 9);
    }
  }

  /* ============================== DROPS ============================== */
  function drawDrop(ctx, sx, sy, drop, time) {
    var bob = Math.sin(time * 3.2 + (drop.seed || 0) * 10) * 3;
    var col = drop.color || '#ffd77a';
    var rare = drop.rarity === 'rare' || drop.rarity === 'epic';
    // beam
    if (rare) {
      var g = ctx.createLinearGradient(sx, sy - 70, sx, sy + 4);
      g.addColorStop(0, hexA(col, 0)); g.addColorStop(1, hexA(col, 0.42));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 5, sy - 70); ctx.lineTo(sx + 5, sy - 70); ctx.lineTo(sx + 12, sy + 2); ctx.lineTo(sx - 12, sy + 2); ctx.closePath(); ctx.fill();
    }
    var pulse = 0.55 + Math.sin(time * 4 + (drop.seed || 0) * 8) * 0.2;
    var rg = ctx.createRadialGradient(sx, sy - 8, 1, sx, sy - 8, 24);
    rg.addColorStop(0, hexA(col, 0.55 * pulse + 0.2)); rg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sx, sy - 8, 24, 0, Math.PI * 2); ctx.fill();
    shadow(ctx, sx, sy + 2, 10, 4.5, 0.35);
    ctx.save(); ctx.translate(sx, sy - 10 - bob);
    switch (drop.type) {
      case 'gold': {
        ctx.fillStyle = '#c9962f'; ctx.beginPath(); ctx.ellipse(0, 4, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd45e'; ctx.beginPath(); ctx.ellipse(-1, 1, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff1a8'; ctx.beginPath(); ctx.ellipse(-1, 1, 4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e6b85c'; ctx.beginPath(); ctx.ellipse(4, -3, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.font = '700 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('A', 4, -0.5);
        break;
      }
      case 'potion': {
        ctx.fillStyle = '#d9e6ee'; ctx.fillRect(-3, -13, 6, 4);
        ctx.fillStyle = drop.id === 'potion_l' ? '#ff3b3b' : (drop.id === 'potion_m' ? '#ff6b5b' : '#ff8a7a');
        roundRect(ctx, -7, -9, 14, 16, 4); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-5, -6, 3, 10);
        ctx.strokeStyle = '#f0d9a8'; ctx.lineWidth = 1.4; roundRect(ctx, -7, -9, 14, 16, 4); ctx.stroke();
        break;
      }
      case 'scroll': {
        ctx.fillStyle = '#e8d7a8'; roundRect(ctx, -10, -8, 20, 14, 3); ctx.fill();
        ctx.fillStyle = '#c9b27a'; ctx.fillRect(-10, -8, 20, 3); ctx.fillRect(-10, 3, 20, 3);
        ctx.fillStyle = col; ctx.fillRect(-2, -9, 4, 16);
        ctx.fillStyle = '#2a1a12'; ctx.fillRect(-7, -4, 4, 1.5); ctx.fillRect(-7, -1, 7, 1.5);
        break;
      }
      case 'equip': {
        if (drop.kind === 'weapon') drawWeaponIcon(ctx, drop.defId, -12, -20, 24, 24);
        else drawArmorIcon(ctx, -12, -20, 24, 24);
        break;
      }
      default: break;
    }
    if (drop.type !== 'gold') {
      ctx.font = '700 9px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(drop.label || '', 1, -22);
      ctx.fillStyle = col; ctx.fillText(drop.label || '', 0, -23);
    }
    ctx.restore();
  }

  /* ============================== PROJECTILES ============================== */
  function drawProjectile(ctx, sx, sy, p, time) {
    ctx.save();
    if (p.type === 'arrow') {
      var ang = Math.atan2(p.vy, p.vx);
      ctx.translate(sx, sy); ctx.rotate(ang);
      ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = '#d7dde6'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(2, -3.5); ctx.lineTo(2, 3.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.color || '#8fd0ff'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-11, -3.5); ctx.lineTo(-8, 0); ctx.lineTo(-11, 3.5); ctx.closePath(); ctx.fill();
    } else {
      var r = p.type === 'fireball' ? 11 : (p.type === 'enemy' ? 7 : 6);
      var col = p.type === 'fireball' ? '#ff8a2a' : (p.type === 'enemy' ? (p.color || '#c27bff') : (p.color || '#8fd0ff'));
      var g = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, col); g.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ============================== ICONS ============================== */
  function drawWeaponIcon(ctx, defId, x, y, w, h) {
    var d = BC.DATA.EQUIP[defId]; if (!d) return;
    var style = d.style || 'sword';
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    var s = Math.min(w, h) / 36;
    ctx.scale(s, s);
    if (style === 'sword') {
      ctx.fillStyle = '#d7dde6'; ctx.beginPath(); ctx.moveTo(-3, 4); ctx.lineTo(3, 4); ctx.lineTo(3, -14); ctx.lineTo(0, -17); ctx.lineTo(-3, -14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e6b85c'; ctx.fillRect(-7, 4, 14, 3.5);
      ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-2, 7, 4, 8);
      ctx.fillStyle = '#e6b85c'; ctx.beginPath(); ctx.arc(0, 16, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'bow') {
      ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, 0, 13, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0.7, -12.2); ctx.lineTo(0.7, 12.2); ctx.stroke();
      ctx.strokeStyle = '#d7dde6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(14, 0); ctx.stroke();
    } else {
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, 16); ctx.lineTo(4, -8); ctx.stroke();
      ctx.fillStyle = '#8fd0ff'; ctx.shadowColor = '#8fd0ff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(5, -11, 5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
  function drawArmorIcon(ctx, x, y, w, h) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    var s = Math.min(w, h) / 36; ctx.scale(s, s);
    ctx.fillStyle = '#8a94a3';
    ctx.beginPath(); ctx.moveTo(-11, -12); ctx.lineTo(-4, -15); ctx.lineTo(0, -10); ctx.lineTo(4, -15); ctx.lineTo(11, -12); ctx.lineTo(9, 2); ctx.lineTo(6, 14); ctx.lineTo(-6, 14); ctx.lineTo(-9, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(-6, -9, 4, 16);
    ctx.fillStyle = '#e6b85c'; ctx.fillRect(-8, -2, 16, 2.5);
    ctx.restore();
  }
  function drawPotionIcon(ctx, id, x, y, w, h) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    var s = Math.min(w, h) / 36; ctx.scale(s, s);
    ctx.fillStyle = '#d9e6ee'; ctx.fillRect(-4, -16, 8, 5);
    ctx.fillStyle = id === 'potion_l' ? '#ff3b3b' : (id === 'potion_m' ? '#ff6b5b' : '#ff8a7a');
    roundRect(ctx, -9, -12, 18, 26, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-6, -8, 3, 16);
    ctx.strokeStyle = '#f0d9a8'; ctx.lineWidth = 1.6; roundRect(ctx, -9, -12, 18, 26, 6); ctx.stroke();
    ctx.restore();
  }
  function drawScrollIcon(ctx, id, x, y, w, h) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    var s = Math.min(w, h) / 36; ctx.scale(s, s);
    var band = id === 'scroll_w' ? '#e04a3a' : (id === 'scroll_a' ? '#4a8ae0' : '#ffcf4a');
    ctx.fillStyle = '#e8d7a8'; roundRect(ctx, -14, -11, 28, 22, 4); ctx.fill();
    ctx.fillStyle = '#c9b27a'; ctx.fillRect(-14, -11, 28, 4); ctx.fillRect(-14, 7, 28, 4);
    ctx.fillStyle = band; ctx.fillRect(-3, -13, 6, 26);
    if (id === 'scroll_b') { ctx.shadowColor = '#ffcf4a'; ctx.shadowBlur = 8; ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(8, 0, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(-10, -4, 5, 2); ctx.fillRect(-10, 0, 8, 2);
    ctx.restore();
  }
  function drawItemIcon(ctx, item, size) {
    ctx.clearRect(0, 0, size, size);
    var d = BC.DATA.EQUIP[item.id];
    if (item.kind === 'weapon' || (d && d.kind === 'weapon')) drawWeaponIcon(ctx, item.id, 0, 0, size, size);
    else if (item.kind === 'armor') drawArmorIcon(ctx, 0, 0, size, size);
    else if (d && d.kind === 'potion') drawPotionIcon(ctx, item.id, 0, 0, size, size);
    else if (d && d.kind === 'scroll') drawScrollIcon(ctx, item.id, 0, 0, size, size);
    else if (item.kind === 'potion') drawPotionIcon(ctx, item.id, 0, 0, size, size);
    else if (item.kind === 'scroll') drawScrollIcon(ctx, item.id, 0, 0, size, size);
  }

  /* ============================== PORTRAIT / CREST / CARD ART ============================== */
  function drawPortrait(canvas, cls) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W / 2, H * 0.4, 4, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, '#3b3358'); g.addColorStop(1, '#13101f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H * 1.02); ctx.scale(2.05, 2.05);
    drawHero(ctx, 0, 0, { cls: cls, time: 0, moving: false, face: 1, atk: -1, enh: 0 });
    ctx.restore();
  }

  function drawCrest(canvas) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2);
    var s = W / 220; ctx.scale(s, s);
    // glow
    var g = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
    g.addColorStop(0, 'rgba(255,170,60,0.35)'); g.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 110, 0, Math.PI * 2); ctx.fill();
    // shield
    ctx.fillStyle = '#1c1830'; ctx.strokeStyle = '#e6b85c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(62, -52); ctx.lineTo(58, 10); ctx.quadraticCurveTo(44, 60, 0, 84); ctx.quadraticCurveTo(-44, 60, -58, 10); ctx.lineTo(-62, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,184,92,0.4)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(54, -48); ctx.lineTo(50, 8); ctx.quadraticCurveTo(38, 54, 0, 74); ctx.quadraticCurveTo(-38, 54, -50, 8); ctx.lineTo(-54, -48); ctx.closePath(); ctx.stroke();
    // sword
    ctx.fillStyle = '#e9edf4';
    ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-6, -46); ctx.lineTo(0, -64); ctx.lineTo(6, -46); ctx.lineTo(6, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(-2, -46); ctx.lineTo(0, -58); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e6b85c'; ctx.fillRect(-24, 4, 48, 8);
    ctx.fillStyle = '#7a4f1c'; ctx.fillRect(-4, 12, 8, 30);
    ctx.beginPath(); ctx.arc(0, 46, 7, 0, Math.PI * 2); ctx.fill();
    // flame accents
    ctx.fillStyle = '#ff8a2e';
    ctx.beginPath(); ctx.moveTo(-40, -20); ctx.quadraticCurveTo(-52, -44, -36, -40); ctx.quadraticCurveTo(-32, -52, -24, -34); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(40, -20); ctx.quadraticCurveTo(52, -44, 36, -40); ctx.quadraticCurveTo(32, -52, 24, -34); ctx.closePath(); ctx.fill();
    // crown
    ctx.fillStyle = '#e6b85c';
    ctx.beginPath(); ctx.moveTo(-20, -56); ctx.lineTo(-24, -76); ctx.lineTo(-10, -64); ctx.lineTo(0, -80); ctx.lineTo(10, -64); ctx.lineTo(24, -76); ctx.lineTo(20, -56); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawCardArt(canvas, card, cls) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W / 2, H * 0.45, 4, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, hexA(card.aura, 0.55)); g.addColorStop(1, 'rgba(10,8,18,0.95)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H * 0.98); ctx.scale(W / 80, W / 80);
    drawHero(ctx, 0, 0, { cls: cls || 'warrior', time: 0, moving: false, face: 1, atk: -1, card: card, enh: 0 });
    ctx.restore();
  }

  function drawClassCardArt(canvas, cls) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    var c = BC.DATA.CLASSES[cls];
    var g = ctx.createRadialGradient(W / 2, H * 0.5, 4, W / 2, H / 2, W * 0.65);
    g.addColorStop(0, hexA(c.accent, 0.35)); g.addColorStop(1, 'rgba(10,8,18,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H * 0.97); ctx.scale(W / 78, W / 78);
    drawHero(ctx, 0, 0, { cls: cls, time: 0, moving: false, face: 1, atk: -1, enh: 0 });
    ctx.restore();
  }

  BC.Sprites = {
    hash2: hash2, drawTile: drawTile, drawProp: drawProp, drawHero: drawHero, drawMonster: drawMonster,
    drawDrop: drawDrop, drawProjectile: drawProjectile, drawItemIcon: drawItemIcon,
    drawWeaponIcon: drawWeaponIcon, drawArmorIcon: drawArmorIcon, drawPotionIcon: drawPotionIcon, drawScrollIcon: drawScrollIcon,
    drawPortrait: drawPortrait, drawCrest: drawCrest, drawCardArt: drawCardArt, drawClassCardArt: drawClassCardArt,
    hexA: hexA, drawSlash: drawSlash
  };
})();
