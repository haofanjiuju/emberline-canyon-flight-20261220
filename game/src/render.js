// Renderer: a hand-rolled perspective projection over a heightfield canyon.
// Sky, sun and far mesas are parallax layers; terrain, river, strip, rings,
// fires and camp are real projected geometry, painter-sorted far to near.

import { VIEW, PALETTE } from './config.js';
import {
  terrainHeight, centreX, riverX, hash2, RINGS, FIRES, CAMP, RUNWAY, MESA_ALT,
} from './world.js';
import { drawPlane, drawCockpit } from './plane.js';
import { drawHud, drawOverlay } from './hud.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
const STRATA_RGB = PALETTE.strata.map(hexRgb);
const FLOOR_RGB = hexRgb(PALETTE.floor);
const SHADOW_RGB = hexRgb(PALETTE.shadowRock);

function shadeColour(base, light, dist) {
  const hazeT = clamp((dist - 700) / 2100, 0, 0.78);
  const r = mix(base[0] * light, PALETTE.haze[0], hazeT);
  const g = mix(base[1] * light, PALETTE.haze[1], hazeT);
  const b = mix(base[2] * light, PALETTE.haze[2], hazeT);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = VIEW.width; this.h = VIEW.height;
    canvas.width = this.w; canvas.height = this.h;
  }

  camera(s, cockpit) {
    const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
    const sh = Math.sin(s.heading), ch = Math.cos(s.heading);
    const f = [sh * cp, sp, ch * cp];
    const r0 = [ch, 0, -sh];
    const u0 = [f[1] * r0[2] - f[2] * r0[1], f[2] * r0[0] - f[0] * r0[2], f[0] * r0[1] - f[1] * r0[0]];
    const roll = s.roll * (cockpit ? 0.92 : 0.5);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const right = r0.map((v, i) => v * cr + u0[i] * sr);
    const up = u0.map((v, i) => v * cr - r0[i] * sr);
    const back = cockpit ? -3 : 44, lift = cockpit ? 2.4 : 13.5;
    const pos = [
      s.x - f[0] * back + u0[0] * lift,
      s.y - f[1] * back + u0[1] * lift,
      s.z - f[2] * back + u0[2] * lift,
    ];
    return { f, right, up, pos };
  }

  project(cam, x, y, z) {
    const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
    const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
    if (cz < 3) return null;
    const cxv = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
    const cyv = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
    return {
      x: this.w / 2 + (cxv / cz) * VIEW.focal,
      y: this.h / 2 - (cyv / cz) * VIEW.focal,
      z: cz, scale: VIEW.focal / cz,
    };
  }

  poly(points, fill) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  draw(s, opts) {
    const { cockpit, time, target, best, muted } = opts;
    const ctx = this.ctx, w = this.w, h = this.h;
    const cam = this.camera(s, cockpit);
    this.drawSky(s, cam, time);
    this.drawTerrain(s, cam);
    this.drawRiver(s, cam, time);
    this.drawRunway(s, cam, time);
    this.drawScatter(s, cam);
    this.drawCamp(s, cam, time);
    for (const fire of FIRES) this.drawFire(s, cam, fire, time);
    for (const ring of RINGS) this.drawRing(cam, ring, time, s);
    this.drawDrops(s, cam, time);
    this.drawBirds(s, time);
    if (cockpit) drawCockpit(ctx, w, h, s, time);
    else {
      const p = this.project(cam, s.x, s.y, s.z);
      if (p) drawPlane(ctx, p.x, p.y + 16, s, time, clamp(p.scale / 14.5, 0.8, 1.12));
    }
    // Warm grade + vignette.
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.98);
    vg.addColorStop(0, 'rgba(255,150,70,0.05)');
    vg.addColorStop(1, 'rgba(30,8,24,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

    let targetScreen = null;
    if (target) {
      const p = this.project(cam, target.x, target.y, target.z);
      targetScreen = p ? { x: p.x, y: p.y, behind: false }
        : { x: w / 2 + (Math.sin(s.heading) > 0 ? -w : w) * 0.3, y: h * 0.4, behind: true };
    }
    drawHud(ctx, w, h, s, target, targetScreen, time);
    drawOverlay(ctx, w, h, s, best, muted);
  }

  drawSky(s, cam, time) {
    const ctx = this.ctx, w = this.w, h = this.h;
    const horizonY = h / 2 + Math.sin(s.pitch) * VIEW.focal * 0.92;
    const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.45, PALETTE.skyMid);
    grad.addColorStop(0.78, PALETTE.skyLow);
    grad.addColorStop(1, PALETTE.horizon);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

    // The sun, low in the west-northwest: a real direction, projected.
    const sunDir = [Math.sin(-0.72) * 0.99, 0.13, Math.cos(-0.72) * 0.99];
    const cz = sunDir[0] * cam.f[0] + sunDir[1] * cam.f[1] + sunDir[2] * cam.f[2];
    if (cz > 0.08) {
      const cxv = sunDir[0] * cam.right[0] + sunDir[1] * cam.right[1] + sunDir[2] * cam.right[2];
      const cyv = sunDir[0] * cam.up[0] + sunDir[1] * cam.up[1] + sunDir[2] * cam.up[2];
      const sx = w / 2 + (cxv / cz) * VIEW.focal;
      const sy = h / 2 - (cyv / cz) * VIEW.focal;
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 330);
      glow.addColorStop(0, 'rgba(255,243,196,0.95)');
      glow.addColorStop(0.14, 'rgba(255,196,110,0.55)');
      glow.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = glow; ctx.fillRect(sx - 340, sy - 340, 680, 680);
      ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.sun; ctx.fill();
    }

    // Lit clouds drifting on heading parallax.
    for (let i = 0; i < 14; i++) {
      const seed = hash2(i * 3.7, 11.1);
      const az = seed * Math.PI * 2;
      let rel = az - s.heading;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(rel) > 1.25) continue;
      const cx = w / 2 + Math.tan(rel) * VIEW.focal * 0.92;
      const cy = horizonY - 70 - hash2(i, 4.2) * 300 + Math.sin(time * 0.05 + i) * 3;
      const cw = 130 + seed * 230;
      for (let puff = 0; puff < 5; puff++) {
        const px = cx + (puff - 2) * cw * 0.2;
        const py = cy + Math.sin(puff * 1.7 + i) * 9;
        const pr = cw * (0.16 + 0.05 * Math.sin(puff * 2.3 + i * 2));
        const g = ctx.createRadialGradient(px, py - pr * 0.4, 2, px, py, pr);
        g.addColorStop(0, 'rgba(255,214,190,0.5)');
        g.addColorStop(0.6, 'rgba(233,140,140,0.26)');
        g.addColorStop(1, 'rgba(160,90,130,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Two far mesa ridges, flat-topped silhouettes in haze.
    for (const [lift, colour, freq] of [[64, 'rgba(122,58,74,0.55)', 0.004], [34, 'rgba(96,42,58,0.72)', 0.007]]) {
      ctx.beginPath(); ctx.moveTo(-40, horizonY + 6);
      for (let x = -40; x <= w + 40; x += 46) {
        const a = s.heading + (x - w / 2) / VIEW.focal;
        const ridge = Math.pow(Math.abs(Math.sin(a * 3.1 + freq * 900)), 0.6) * lift
          + Math.sin(a * 9 + freq * 400) * 9;
        ctx.lineTo(x, horizonY - 8 - ridge);
      }
      ctx.lineTo(w + 40, horizonY + 6); ctx.closePath();
      ctx.fillStyle = colour; ctx.fill();
    }
  }

  drawTerrain(s, cam) {
    const ctx = this.ctx;
    const step = 86, radius = 2950;
    const gx0 = Math.floor((s.x - radius) / step), gx1 = Math.ceil((s.x + radius) / step);
    const gz0 = Math.floor((s.z - radius) / step), gz1 = Math.ceil((s.z + radius) / step);
    const nx = gx1 - gx0 + 1, nz = gz1 - gz0 + 1;
    const heights = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++)
        heights[j * nx + i] = terrainHeight((gx0 + i) * step, (gz0 + j) * step);

    const quads = [];
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const x = (gx0 + i) * step, z = (gz0 + j) * step;
        const cxm = x + step / 2, czm = z + step / 2;
        const dist = Math.hypot(cxm - s.x, czm - s.z);
        if (dist > radius) continue;
        const h00 = heights[j * nx + i], h10 = heights[j * nx + i + 1];
        const h01 = heights[(j + 1) * nx + i], h11 = heights[(j + 1) * nx + i + 1];
        const hm = (h00 + h10 + h01 + h11) / 4;
        const ahead = (cxm - cam.pos[0]) * cam.f[0] + (hm - cam.pos[1]) * cam.f[1]
          + (czm - cam.pos[2]) * cam.f[2];
        if (ahead < 24) continue;
        quads.push({ x, z, h00, h10, h01, h11, hm, dist });
      }
    }
    quads.sort((a, b) => b.dist - a.dist);
    for (const q of quads) {
      const pts = [
        this.project(cam, q.x, q.h00, q.z),
        this.project(cam, q.x + step, q.h10, q.z),
        this.project(cam, q.x + step, q.h11, q.z + step),
        this.project(cam, q.x, q.h01, q.z + step),
      ];
      if (pts.some((p) => !p)) continue;
      if (pts.every((p) => p.x < -160 || p.x > this.w + 160 || p.y < -160 || p.y > this.h + 200)) continue;
      const slopeX = (q.h10 + q.h11 - q.h00 - q.h01) / (2 * step);
      const slopeZ = (q.h01 + q.h11 - q.h00 - q.h10) / (2 * step);
      const steep = clamp(Math.hypot(slopeX, slopeZ), 0, 1.6);
      let base;
      if ((q.hm < 26 || (q.hm > 268 && q.hm < 332)) && steep < 0.22) base = FLOOR_RGB;
      else {
        const band = Math.abs(Math.floor(q.hm / 46)) % STRATA_RGB.length;
        base = STRATA_RGB[band];
        if (slopeX > 0.32) base = SHADOW_RGB;            // east faces in shade
      }
      // Low sun from the west: west-facing slopes catch the light.
      const light = clamp(0.82 - slopeX * 0.55 + slopeZ * 0.12, 0.42, 1.28);
      this.poly(pts, shadeColour(base, light, q.dist));
      if (steep > 0.55 && q.dist < 1500) {
        ctx.strokeStyle = 'rgba(70,28,34,0.20)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke();
      }
    }
    // Cloud shadows crawling over the floor.
    ctx.fillStyle = 'rgba(64,30,54,0.16)';
    for (let i = 0; i < 5; i++) {
      const cxm = centreX(s.z + 300 + i * 430) + Math.sin(i * 2.4) * 190;
      const czm = s.z + 260 + i * 430;
      const p = this.project(cam, cxm, terrainHeight(cxm, czm) + 3, czm);
      if (!p) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 190 * p.scale * 0.14, 42 * p.scale * 0.14, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRiver(s, cam, time) {
    const ctx = this.ctx;
    for (let z = Math.max(0, s.z - 500); z < Math.min(6050, s.z + 2350); z += 86) {
      const x0 = riverX(z), x1 = riverX(z + 86);
      const pts = [
        this.project(cam, x0 - 34, 2.5, z), this.project(cam, x0 + 34, 2.5, z),
        this.project(cam, x1 + 34, 2.5, z + 86), this.project(cam, x1 - 34, 2.5, z + 86),
      ];
      if (pts.some((p) => !p)) continue;
      const glint = 0.5 + 0.5 * Math.sin(z * 0.045 - time * 2.6);
      const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      g.addColorStop(0, '#174f6e');
      g.addColorStop(0.44 + glint * 0.14, '#4fa8c8');
      g.addColorStop(0.55 + glint * 0.16, PALETTE.riverGlint);
      g.addColorStop(1, '#1d5f7e');
      this.poly(pts, g);
    }
  }

  drawRunway(s, cam, time) {
    if (s.z < 4600) return;
    const ctx = this.ctx;
    const { x, z0, z1, alt, halfWidth } = RUNWAY;
    const slab = [
      this.project(cam, x - halfWidth, alt + 0.6, z0), this.project(cam, x + halfWidth, alt + 0.6, z0),
      this.project(cam, x + halfWidth, alt + 0.6, z1), this.project(cam, x - halfWidth, alt + 0.6, z1),
    ];
    if (slab.some((p) => !p)) return;
    this.poly(slab, '#4a3f42');
    // Threshold piano keys + centreline dashes.
    ctx.fillStyle = '#f6ecd8';
    for (let i = -2; i <= 2; i++) {
      const a = this.project(cam, x + i * 9 - 2.4, alt + 0.9, z0 + 14);
      const b = this.project(cam, x + i * 9 + 2.4, alt + 0.9, z0 + 14);
      const c = this.project(cam, x + i * 9 + 2.4, alt + 0.9, z0 + 58);
      const d = this.project(cam, x + i * 9 - 2.4, alt + 0.9, z0 + 58);
      if (a && b && c && d) this.poly([a, b, c, d], '#f6ecd8');
    }
    for (let z = z0 + 110; z < z1 - 40; z += 92) {
      const a = this.project(cam, x - 1.6, alt + 0.9, z);
      const b = this.project(cam, x + 1.6, alt + 0.9, z);
      const c = this.project(cam, x + 1.6, alt + 0.9, z + 42);
      const d = this.project(cam, x - 1.6, alt + 0.9, z + 42);
      if (a && b && c && d) this.poly([a, b, c, d], 'rgba(246,236,216,0.92)');
    }
    // Edge lights, already lit for dusk.
    for (let z = z0 - 30; z <= z1 + 30; z += 88) {
      for (const f of [-1, 1]) {
        const p = this.project(cam, x + f * (halfWidth + 5), alt + 2.4, z);
        if (!p) continue;
        const r = clamp(p.scale * 0.85, 1.6, 7);
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
        glow.addColorStop(0, 'rgba(255,214,130,0.95)');
        glow.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#fff2cf'; ctx.fill();
      }
    }
    // Approach path lights leading in.
    for (let i = 1; i <= 5; i++) {
      const p = this.project(cam, x, alt + 2 + i * 1.2, z0 - i * 95);
      if (!p) continue;
      const on = Math.floor(time * 2.4 - i * 0.55) % 2 === 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale, 2, 6), 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffffff' : 'rgba(255,220,170,0.45)'; ctx.fill();
    }
    const num = this.project(cam, x, alt + 1, z0 + 96);
    if (num && num.scale > 0.35) {
      ctx.save(); ctx.translate(num.x, num.y); ctx.scale(1, 0.42);
      ctx.fillStyle = 'rgba(246,236,216,0.95)';
      ctx.font = `900 ${Math.round(15 * num.scale)}px ${'system-ui, sans-serif'}`;
      ctx.textAlign = 'center'; ctx.fillText('07', 0, 0); ctx.restore();
    }
  }

  drawScatter(s, cam) {
    const ctx = this.ctx, cell = 150;
    const gx0 = Math.floor((s.x - 1150) / cell), gx1 = Math.ceil((s.x + 1150) / cell);
    const gz0 = Math.floor((s.z - 200) / cell), gz1 = Math.ceil((s.z + 1750) / cell);
    const items = [];
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const r = hash2(gx * 1.31, gz * 2.17);
      if (r > 0.42) continue;
      const x = gx * cell + r * 120, z = gz * cell + hash2(gz, gx) * 120;
      const y = terrainHeight(x, z);
      if (y > 120 && Math.abs(y - MESA_ALT) > 26) continue;
      if (Math.abs(x - RUNWAY.x) < 60 && z > RUNWAY.z0 - 220) continue;
      const p = this.project(cam, x, y, z);
      if (p && p.z > 40 && p.z < 1750) items.push({ p, r, y });
    }
    items.sort((a, b) => b.p.z - a.p.z);
    for (const { p, r } of items) {
      const u = p.scale;
      if (r < 0.2) {                                     // saguaro
        ctx.strokeStyle = '#2f5d3a'; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, u * 1.5);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - u * 11); ctx.stroke();
        ctx.lineWidth = Math.max(1.6, u * 1.1);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - u * 7); ctx.lineTo(p.x - u * 3.4, p.y - u * 7);
        ctx.lineTo(p.x - u * 3.4, p.y - u * 10);
        ctx.moveTo(p.x, p.y - u * 8.4); ctx.lineTo(p.x + u * 3.4, p.y - u * 8.4);
        ctx.lineTo(p.x + u * 3.4, p.y - u * 11.4);
        ctx.stroke();
      } else if (r < 0.32) {                             // boulder
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - u * 1.6, u * 4.6, u * 2.6, 0, Math.PI, Math.PI * 2);
        ctx.fillStyle = '#8a5138'; ctx.fill();
        ctx.beginPath();
        ctx.ellipse(p.x - u * 1.2, p.y - u * 2.4, u * 2.6, u * 1.5, -0.3, Math.PI, Math.PI * 2);
        ctx.fillStyle = '#c07a45'; ctx.fill();
      } else {                                           // scrub tuft
        ctx.strokeStyle = 'rgba(84,94,44,0.9)'; ctx.lineWidth = Math.max(1.2, u * 0.55);
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(p.x, p.y);
          ctx.quadraticCurveTo(p.x + i * u * 1.1, p.y - u * 2.4, p.x + i * u * 1.9, p.y - u * 3.6);
          ctx.stroke();
        }
      }
    }
  }

  drawRing(cam, ring, time, s) {
    const ctx = this.ctx;
    const active = s.mission === 0 && RINGS[s.sub] === ring;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const p = this.project(cam, ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
      if (!p) return;
      pts.push(p);
    }
    const centre = this.project(cam, ring.x, ring.y, ring.z);
    if (!centre || centre.z > 2600) return;
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = ring.passed ? 'rgba(143,227,136,0.10)'
      : active ? `rgba(127,227,255,${0.10 + Math.sin(time * 3) * 0.035})` : 'rgba(255,200,130,0.07)';
    ctx.fill();
    ctx.strokeStyle = ring.passed ? 'rgba(143,227,136,0.75)'
      : active ? '#7fe3ff' : 'rgba(255,205,140,0.85)';
    ctx.lineWidth = clamp(centre.scale * 1.5, 2.4, 11);
    ctx.shadowColor = active ? 'rgba(127,227,255,0.9)' : 'transparent';
    ctx.shadowBlur = active ? 18 : 0;
    ctx.stroke(); ctx.shadowBlur = 0;
    // Chevrons on the active ring point the way through.
    if (active && centre.scale > 0.5) {
      ctx.fillStyle = '#dff6ff';
      for (const f of [-1, 1]) {
        const x = centre.x + f * ring.r * centre.scale * 0.62;
        ctx.beginPath();
        ctx.moveTo(x - 9, centre.y - 13); ctx.lineTo(x + 9, centre.y); ctx.lineTo(x - 9, centre.y + 13);
        ctx.lineTo(x - 3, centre.y); ctx.closePath(); ctx.fill();
      }
    }
  }

  drawFire(s, cam, fire, time) {
    const ctx = this.ctx;
    const gy = terrainHeight(fire.x, fire.z);
    const base = this.project(cam, fire.x, gy, fire.z);
    if (!base || base.z > 2800) return;
    const u = base.scale;
    if (fire.out) {
      ctx.fillStyle = 'rgba(40,28,30,0.55)';
      ctx.beginPath(); ctx.ellipse(base.x, base.y, 44 * u, 11 * u, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 7; i++) {
        const ph = (time * 0.06 + i / 7) % 1;
        const p = this.project(cam, fire.x + ph * 26, gy + 8 + ph * 74, fire.z);
        if (!p) continue;
        ctx.fillStyle = `rgba(220,220,225,${0.34 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, (5 + ph * 17) * u, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    // Smoke column leaning with the canyon wind.
    for (let i = 0; i < 30; i++) {
      const ph = (time * 0.045 + i / 30) % 1;
      const sway = Math.sin(time * 0.7 + i * 1.7) * 9 * ph;
      const p = this.project(cam,
        fire.x + ph * ph * 150 + sway, gy + 14 + ph * 265, fire.z - ph * 26);
      if (!p) continue;
      const r = (9 + ph * 52) * u;
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r);
      const dark = ph < 0.35;
      g.addColorStop(0, dark ? `rgba(52,38,44,${0.52 * (1 - ph)})` : `rgba(112,84,92,${0.4 * (1 - ph)})`);
      g.addColorStop(1, 'rgba(90,64,76,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Scorched ground + glow.
    ctx.fillStyle = 'rgba(38,24,26,0.66)';
    ctx.beginPath(); ctx.ellipse(base.x, base.y, 52 * u, 13 * u, 0, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(base.x, base.y - 12 * u, 2, base.x, base.y - 12 * u, 120 * u);
    glow.addColorStop(0, 'rgba(255,170,70,0.55)');
    glow.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(base.x, base.y - 12 * u, 120 * u, 0, Math.PI * 2); ctx.fill();
    // Flame tongues.
    for (let i = 0; i < 17; i++) {
      const fx = fire.x + (hash2(i, fire.z) - 0.5) * 76;
      const fz = fire.z + (hash2(fire.z, i) - 0.5) * 56;
      const p = this.project(cam, fx, terrainHeight(fx, fz), fz);
      if (!p) continue;
      const fh = (20 + hash2(i, 9) * 30) * u * (1 + Math.sin(time * 9 + i * 2.4) * 0.22);
      const fw = fh * 0.34;
      const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y - fh);
      g.addColorStop(0, 'rgba(255,92,32,0.92)');
      g.addColorStop(0.55, 'rgba(255,166,48,0.9)');
      g.addColorStop(1, 'rgba(255,232,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x - fw, p.y);
      ctx.quadraticCurveTo(p.x - fw * 0.4, p.y - fh * 0.6, p.x + Math.sin(time * 7 + i) * fw * 0.5, p.y - fh);
      ctx.quadraticCurveTo(p.x + fw * 0.5, p.y - fh * 0.55, p.x + fw, p.y);
      ctx.closePath(); ctx.fill();
    }
    // Embers.
    ctx.fillStyle = 'rgba(255,205,110,0.9)';
    for (let i = 0; i < 22; i++) {
      const ph = (time * (0.24 + hash2(i, 3) * 0.3) + hash2(i, 7)) % 1;
      const p = this.project(cam,
        fire.x + (hash2(i, 5) - 0.5) * 70 + ph * 44,
        gy + 6 + ph * 96, fire.z + (hash2(i, 6) - 0.5) * 50);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.1, 2.2 * u * (1 - ph)), 0, Math.PI * 2); ctx.fill();
    }
  }

  drawCamp(s, cam, time) {
    const ctx = this.ctx;
    const gy = terrainHeight(CAMP.x, CAMP.z);
    const centre = this.project(cam, CAMP.x, gy, CAMP.z);
    if (!centre || centre.z > 2700) return;
    const u = centre.scale;
    // Drop circle.
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const x = CAMP.x + Math.cos(a) * CAMP.r, z = CAMP.z + Math.sin(a) * CAMP.r;
      const p = this.project(cam, x, terrainHeight(x, z) + 1.2, z);
      if (!p) return;
      pts.push(p);
    }
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = 'rgba(127,227,255,0.10)'; ctx.fill();
    ctx.strokeStyle = s.mission === 3 ? '#7fe3ff' : 'rgba(255,220,170,0.75)';
    ctx.lineWidth = clamp(u * 1.1, 2, 7);
    ctx.setLineDash([14, 9]); ctx.lineDashOffset = -time * 26;
    ctx.stroke(); ctx.setLineDash([]);
    // Tents with lamplit doors, a water tower, string lights.
    const tents = [[-52, -34, '#d9c9a3'], [46, -48, '#b7c4a8'], [-14, 52, '#e0b48f'], [58, 30, '#d9c9a3']];
    for (const [ox, oz, colour] of tents) {
      const x = CAMP.x + ox, z = CAMP.z + oz, y = terrainHeight(x, z);
      const a = this.project(cam, x - 11, y, z), b = this.project(cam, x + 11, y, z);
      const top = this.project(cam, x, y + 10.5, z);
      if (!a || !b || !top) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(top.x, top.y); ctx.lineTo(b.x, b.y);
      ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,34,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      const door = this.project(cam, x, y + 4.6, z);
      if (door) {
        ctx.beginPath();
        ctx.moveTo(door.x - 3.4 * u, door.y + 4.6 * u);
        ctx.lineTo(door.x, door.y - 4.6 * u);
        ctx.lineTo(door.x + 3.4 * u, door.y + 4.6 * u);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,196,100,0.95)'; ctx.fill();
      }
    }
    // Campfire + string-light catenary between two poles.
    const fireP = this.project(cam, CAMP.x - 30, gy + 2, CAMP.z + 6);
    if (fireP) {
      const glow = ctx.createRadialGradient(fireP.x, fireP.y, 1, fireP.x, fireP.y, 46 * u);
      glow.addColorStop(0, 'rgba(255,190,100,0.8)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(fireP.x, fireP.y, 46 * u, 0, Math.PI * 2); ctx.fill();
    }
    const poleA = this.project(cam, CAMP.x - 44, gy + 15, CAMP.z - 22);
    const poleB = this.project(cam, CAMP.x + 40, gy + 15, CAMP.z + 16);
    if (poleA && poleB) {
      ctx.strokeStyle = 'rgba(60,38,34,0.85)'; ctx.lineWidth = Math.max(1.4, u);
      ctx.beginPath(); ctx.moveTo(poleA.x, poleA.y + 15 * u); ctx.lineTo(poleA.x, poleA.y);
      ctx.moveTo(poleB.x, poleB.y + 15 * u); ctx.lineTo(poleB.x, poleB.y); ctx.stroke();
      for (let i = 0; i <= 11; i++) {
        const t = i / 11;
        const x = mix(poleA.x, poleB.x, t);
        const y = mix(poleA.y, poleB.y, t) + Math.sin(t * Math.PI) * 17 * u;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, 2.3 * u), 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? '#ffd98a' : '#ffb37a'; ctx.fill();
      }
    }
  }

  drawDrops(s, cam, time) {
    const ctx = this.ctx;
    for (const d of s.drops) {
      const p = this.project(cam, d.x, d.y, d.z);
      if (!p) continue;
      const u = p.scale;
      if (d.kind === 'water') {
        // A falling curtain: droplets strung along the arc behind the tank.
        for (let i = 0; i < 34; i++) {
          const back = i * 0.034;
          const x = d.x - d.vx * back + (hash2(i, 1) - 0.5) * (4 + i * 0.55);
          const y = d.y - d.vy * back - 4.9 * back * back + (hash2(i, 2) - 0.5) * 3;
          const z = d.z - d.vz * back + (hash2(i, 3) - 0.5) * (4 + i * 0.55);
          const q = this.project(cam, x, y, z);
          if (!q) continue;
          ctx.fillStyle = i % 3 ? 'rgba(168,226,255,0.82)' : 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.arc(q.x, q.y, clamp(q.scale * (1.05 + i * 0.07), 1.4, 8), 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const open = clamp((d.t - 0.55) / 0.5, 0, 1);
        if (open > 0) {
          const cw = 17 * u * open, chh = 7 * u * open;
          ctx.beginPath();
          ctx.moveTo(p.x - cw, p.y - 15 * u);
          ctx.quadraticCurveTo(p.x, p.y - 15 * u - chh * 2.1, p.x + cw, p.y - 15 * u);
          ctx.quadraticCurveTo(p.x, p.y - 15 * u - chh * 0.5, p.x - cw, p.y - 15 * u);
          ctx.closePath();
          ctx.fillStyle = '#e8e2d2'; ctx.fill();
          ctx.save(); ctx.clip();
          ctx.fillStyle = PALETTE.red;
          for (const f of [-0.62, 0, 0.62]) ctx.fillRect(p.x + f * cw - cw * 0.16, p.y - 15 * u - chh * 2.2, cw * 0.32, chh * 2.4);
          ctx.restore();
          ctx.strokeStyle = 'rgba(50,34,30,0.8)'; ctx.lineWidth = Math.max(1, u * 0.4);
          for (const f of [-1, -0.4, 0.4, 1]) {
            ctx.beginPath(); ctx.moveTo(p.x + f * cw, p.y - 15 * u);
            ctx.lineTo(p.x + f * 3.4 * u, p.y - 3 * u); ctx.stroke();
          }
        }
        ctx.fillStyle = '#8a6238';
        ctx.fillRect(p.x - 4.4 * u, p.y - 3.4 * u, 8.8 * u, 7.4 * u);
        ctx.strokeStyle = '#5d3f22'; ctx.lineWidth = Math.max(1, u * 0.5);
        ctx.strokeRect(p.x - 4.4 * u, p.y - 3.4 * u, 8.8 * u, 7.4 * u);
        ctx.beginPath();
        ctx.moveTo(p.x - 4.4 * u, p.y - 3.4 * u); ctx.lineTo(p.x + 4.4 * u, p.y + 4 * u);
        ctx.moveTo(p.x + 4.4 * u, p.y - 3.4 * u); ctx.lineTo(p.x - 4.4 * u, p.y + 4 * u);
        ctx.stroke();
      }
    }
    for (const sp of s.splashes) {
      const p = this.project(cam, sp.x, sp.y, sp.z);
      if (!p) continue;
      const u = p.scale, t = sp.t;
      if (sp.kind === 'water') {
        ctx.strokeStyle = `rgba(190,236,255,${0.85 * (1 - t / 2.6)})`;
        ctx.lineWidth = clamp(u * 1.2, 1.6, 6);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, (16 + t * 44) * u, (4.5 + t * 12) * u, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 26; i++) {
          const a = hash2(i, 8) * Math.PI * 2;
          const r = (8 + hash2(i, 9) * 30) * t;
          ctx.fillStyle = 'rgba(210,242,255,0.85)';
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(a) * r * u, p.y - Math.abs(Math.sin(t * 2.4 + i)) * 15 * u * (1 - t / 2.6),
            clamp(u * 1.1, 1, 4), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = `rgba(220,190,150,${0.5 * (1 - t / 2.6)})`;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, (12 + t * 22) * u, (4 + t * 7) * u, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawBirds(s, time) {
    const ctx = this.ctx;
    const baseA = 0.7 + Math.sin(time * 0.03) * 0.5;
    let rel = baseA - s.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) > 1.1) return;
    const cx = this.w / 2 + Math.tan(rel) * VIEW.focal * 0.9;
    const cy = 150 + Math.sin(time * 0.11) * 26 - s.pitch * 300;
    ctx.strokeStyle = 'rgba(46,28,44,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
      const x = cx + side * rank * 30, y = cy + rank * 13;
      const flap = Math.sin(time * 6 + i * 0.9) * 5;
      ctx.beginPath();
      ctx.moveTo(x - 11, y + flap);
      ctx.quadraticCurveTo(x - 4, y - 4 - flap, x, y);
      ctx.quadraticCurveTo(x + 4, y - 4 - flap, x + 11, y + flap);
      ctx.stroke();
    }
  }
}
