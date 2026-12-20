// The aeroplane herself: a red-and-cream biplane fire patrol, drawn with
// canvas paths — chase view from behind-above, and the cockpit over the nose.

import { PALETTE, FONT, MONO } from './config.js';

function wing(ctx, x, y, half, chord, droop, colour, stripe) {
  ctx.beginPath();
  ctx.moveTo(x - half, y + droop);
  ctx.quadraticCurveTo(x - half * 0.55, y - chord * 0.55, x, y - chord * 0.34);
  ctx.quadraticCurveTo(x + half * 0.55, y - chord * 0.55, x + half, y + droop);
  ctx.quadraticCurveTo(x + half * 0.5, y + chord * 0.5, x, y + chord * 0.42);
  ctx.quadraticCurveTo(x - half * 0.5, y + chord * 0.5, x - half, y + droop);
  ctx.closePath();
  ctx.fillStyle = colour; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = stripe;
  for (const f of [-0.82, -0.58, 0.58, 0.82]) ctx.fillRect(x + f * half - 9, y - chord, 18, chord * 2.2);
  const shade = ctx.createLinearGradient(x, y - chord, x, y + chord);
  shade.addColorStop(0, 'rgba(255,214,160,0.34)');
  shade.addColorStop(1, 'rgba(70,20,30,0.30)');
  ctx.fillStyle = shade; ctx.fillRect(x - half, y - chord, half * 2, chord * 2.2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,18,22,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}

/** Chase view. (cx, cy) is the fuselage centre; roll/pitch tilt the drawing. */
export function drawPlane(ctx, cx, cy, s, time, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll * 0.82);
  ctx.scale(scale, scale * (1 - Math.abs(s.pitch) * 0.16));
  const bob = Math.sin(time * 2.1) * 2;
  ctx.translate(0, bob + s.pitch * -26);

  // Tail feathers first, behind everything.
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.moveTo(-6, 34); ctx.lineTo(-88, 58); ctx.quadraticCurveTo(-96, 66, -84, 70);
  ctx.lineTo(-8, 58); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 34); ctx.lineTo(88, 58); ctx.quadraticCurveTo(96, 66, 84, 70);
  ctx.lineTo(8, 58); ctx.closePath(); ctx.fill();
  // Fin with the patrol number.
  ctx.beginPath();
  ctx.moveTo(-7, 52); ctx.quadraticCurveTo(-4, -6, 10, -14);
  ctx.quadraticCurveTo(24, -6, 15, 52); ctx.closePath();
  ctx.fillStyle = PALETTE.cream; ctx.fill();
  ctx.strokeStyle = 'rgba(60,18,22,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.red;
  ctx.font = `700 21px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('07', 5, 30);

  // Lower wing, fuselage, then the upper wing on its struts.
  wing(ctx, 0, 30, 168, 30, 15, PALETTE.cream, PALETTE.red);
  const body = ctx.createLinearGradient(-26, 0, 26, 0);
  body.addColorStop(0, '#8e241c'); body.addColorStop(0.42, '#e05240');
  body.addColorStop(0.62, '#ff8a5c'); body.addColorStop(1, '#7c1d18');
  ctx.beginPath();
  ctx.moveTo(-19, 62);
  ctx.quadraticCurveTo(-27, 4, -17, -58);
  ctx.quadraticCurveTo(-8, -84, 0, -86);
  ctx.quadraticCurveTo(8, -84, 17, -58);
  ctx.quadraticCurveTo(27, 4, 19, 62);
  ctx.quadraticCurveTo(0, 72, -19, 62);
  ctx.closePath(); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(60,18,22,0.6)'; ctx.stroke();
  // Cream cheatline + water tank belly.
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(-19, 6, 38, 9);
  ctx.beginPath(); ctx.ellipse(0, 44, 17, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d8e6ea'; ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,70,0.55)'; ctx.stroke();
  ctx.fillStyle = '#2e7f9e';
  const fillH = 34 * (s.water / 100);
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 44, 15, 19, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillRect(-16, 63 - fillH, 32, fillH); ctx.restore();

  // Cockpit opening, pilot, windscreen glint.
  ctx.beginPath(); ctx.ellipse(0, -16, 14, 24, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2a1a20'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -22, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = '#8a5a3b'; ctx.fill();                       // leather helmet
  ctx.beginPath(); ctx.arc(0, -25, 10.5, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#5d3a24'; ctx.fill();
  ctx.fillStyle = '#f2e3c8'; ctx.fillRect(-11, -24, 22, 3.4); // scarf band
  ctx.beginPath(); ctx.ellipse(0, -44, 13, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(170,225,255,0.5)'; ctx.fill();

  // Struts and rigging wires.
  ctx.strokeStyle = 'rgba(46,26,24,0.85)'; ctx.lineWidth = 3.4;
  for (const f of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(f * 46, 24); ctx.lineTo(f * 62, -34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f * 118, 38); ctx.lineTo(f * 128, -22); ctx.stroke();
  }
  ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(40,24,26,0.5)';
  for (const f of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(f * 46, 24); ctx.lineTo(f * 128, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f * 118, 38); ctx.lineTo(f * 62, -34); ctx.stroke();
  }
  wing(ctx, 0, -38, 196, 34, 12, PALETTE.red, PALETTE.cream);
  ctx.fillStyle = 'rgba(255,246,227,0.92)';
  ctx.font = `900 25px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('07', -104, -29); ctx.fillText('07', 104, -29);

  // Fixed gear with spats, and the blurred propeller disc up front.
  ctx.strokeStyle = '#3a2426'; ctx.lineWidth = 5;
  for (const f of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(f * 12, 52); ctx.lineTo(f * 44, 92); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(f * 48, 100, 13, 19, f * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.red; ctx.fill();
    ctx.beginPath(); ctx.ellipse(f * 48, 108, 10, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241a1c'; ctx.fill();
  }
  const blur = ctx.createRadialGradient(0, -86, 4, 0, -86, 58);
  blur.addColorStop(0, 'rgba(255,240,210,0.05)');
  blur.addColorStop(0.75, 'rgba(255,240,210,0.16)');
  blur.addColorStop(1, 'rgba(255,240,210,0)');
  ctx.beginPath(); ctx.ellipse(0, -86, 60, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = blur; ctx.fill();
  ctx.save(); ctx.translate(0, -86); ctx.rotate(time * 47 % (Math.PI * 2));
  ctx.fillStyle = 'rgba(52,32,26,0.75)';
  ctx.beginPath(); ctx.ellipse(0, 0, 56, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -86, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c95d'; ctx.fill();

  // Exhaust wisps when the throttle is up.
  if (s.throttle > 0.45) {
    ctx.fillStyle = 'rgba(255,235,220,0.20)';
    for (let i = 0; i < 3; i++) {
      const t = ((time * 1.7 + i / 3) % 1);
      ctx.beginPath();
      ctx.ellipse(20 + t * 16, -52 + t * 66, 4 + t * 11, 3 + t * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Cockpit: coaming, lit gauges, gunsight ring, nose and prop ahead. */
export function drawCockpit(ctx, w, h, s, time) {
  const cx = w / 2;
  // Nose + prop disc.
  ctx.beginPath();
  ctx.moveTo(cx - 92, h); ctx.quadraticCurveTo(cx - 58, h * 0.60, cx, h * 0.585);
  ctx.quadraticCurveTo(cx + 58, h * 0.60, cx + 92, h); ctx.closePath();
  const nose = ctx.createLinearGradient(cx - 92, 0, cx + 92, 0);
  nose.addColorStop(0, '#7c1d18'); nose.addColorStop(0.5, '#e05240'); nose.addColorStop(1, '#6e1813');
  ctx.fillStyle = nose; ctx.fill();
  ctx.fillStyle = PALETTE.cream; ctx.fillRect(cx - 4, h * 0.60, 8, h * 0.4);
  const blur = ctx.createRadialGradient(cx, h * 0.585, 6, cx, h * 0.585, 190);
  blur.addColorStop(0, 'rgba(255,240,210,0.04)');
  blur.addColorStop(0.8, 'rgba(255,240,210,0.15)');
  blur.addColorStop(1, 'rgba(255,240,210,0)');
  ctx.beginPath(); ctx.ellipse(cx, h * 0.585, 196, 54, 0, 0, Math.PI * 2);
  ctx.fillStyle = blur; ctx.fill();
  ctx.save(); ctx.translate(cx, h * 0.585); ctx.rotate(time * 47 % (Math.PI * 2));
  ctx.fillStyle = 'rgba(52,32,26,0.42)';
  ctx.beginPath(); ctx.ellipse(0, 0, 152, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  // Wing roots sweeping in from the lower corners.
  for (const f of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(f < 0 ? 0 : w, h * 0.86);
    ctx.lineTo(cx + f * 120, h * 0.80);
    ctx.lineTo(cx + f * 96, h);
    ctx.lineTo(f < 0 ? 0 : w, h);
    ctx.closePath();
    ctx.fillStyle = f < 0 ? '#a52c22' : '#93271e'; ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.save(); ctx.clip();
    ctx.fillRect(f < 0 ? 70 : w - 118, h * 0.78, 48, h * 0.24);
    ctx.restore();
  }

  // Instrument coaming.
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, h * 0.845);
  ctx.quadraticCurveTo(cx, h * 0.755, w, h * 0.845);
  ctx.lineTo(w, h); ctx.closePath();
  const panel = ctx.createLinearGradient(0, h * 0.76, 0, h);
  panel.addColorStop(0, '#3d2b26'); panel.addColorStop(1, '#1d1216');
  ctx.fillStyle = panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,0.35)'; ctx.lineWidth = 2; ctx.stroke();

  const gauge = (x, y, r, frac, label, colour) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#140d12'; ctx.fill();
    ctx.strokeStyle = '#c9a25e'; ctx.lineWidth = 2.4; ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 8;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
      ctx.lineTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10));
      ctx.strokeStyle = 'rgba(255,233,201,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#c9a25e'; ctx.fill();
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `600 10px ${MONO}`; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r + 13);
  };
  const gy = h * 0.905;
  gauge(cx - 300, gy, 40, s.speed / 120, 'SPEED', PALETTE.cyan);
  gauge(cx - 196, gy, 40, (s.y % 305) / 305, 'ALT ×1000', PALETTE.amber);
  gauge(cx - 92, gy, 40, 0.5 + s.roll / 2.2, 'BANK', PALETTE.green);
  gauge(cx + 92, gy, 40, s.throttle, 'THROTTLE', PALETTE.amber);
  gauge(cx + 196, gy, 40, s.water / 100, 'WATER', PALETTE.cyan);
  gauge(cx + 300, gy, 40, s.fuel / 100, 'FUEL', s.fuel < 20 ? PALETTE.danger : PALETTE.green);
  // Artificial horizon in the middle.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, gy, 44, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, gy); ctx.rotate(-s.roll); ctx.translate(0, s.pitch * 52);
  ctx.fillStyle = '#3f6d9e'; ctx.fillRect(-60, -70, 120, 70);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-60, 0, 120, 70);
  ctx.fillStyle = '#ffe9c9'; ctx.fillRect(-60, -1, 120, 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, gy, 44, 0, Math.PI * 2);
  ctx.strokeStyle = '#c9a25e'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffe9c9'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 26, gy); ctx.lineTo(cx - 8, gy);
  ctx.moveTo(cx + 8, gy); ctx.lineTo(cx + 26, gy); ctx.stroke();

  // Windscreen frame + sight ring.
  ctx.strokeStyle = 'rgba(36,20,22,0.9)'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(6, h * 0.86); ctx.quadraticCurveTo(w * 0.16, h * 0.30, w * 0.30, 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w - 6, h * 0.86); ctx.quadraticCurveTo(w * 0.84, h * 0.30, w * 0.70, 4); ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(w * 0.30, 4); ctx.quadraticCurveTo(cx, -26, w * 0.70, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, h * 0.44, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 42, h * 0.44); ctx.lineTo(cx + 42, h * 0.44);
  ctx.moveTo(cx, h * 0.44 - 42); ctx.lineTo(cx, h * 0.44 + 42); ctx.stroke();
}
