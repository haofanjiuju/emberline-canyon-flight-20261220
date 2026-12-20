// Heads-up display: compass tape, altitude / speed / heading readouts,
// throttle-fuel-water-damage bars, mission card and the target marker.

import { PALETTE, FONT, MONO, MISSIONS } from './config.js';
import { knots, feet, headingDeg } from './physics.js';
import { terrainHeight } from './world.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
}

function bar(ctx, x, y, w, frac, colour, label, value) {
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `600 11px ${MONO}`; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.hud;
  ctx.fillText(value, x + w, y - 4);
  ctx.fillStyle = 'rgba(255,233,201,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4.5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(9, w * Math.max(0, Math.min(1, frac))), 9, 4.5); ctx.fill();
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function drawHud(ctx, w, h, s, target, targetScreen, time) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // --- compass tape ------------------------------------------------------
  const tapeW = 430, tapeX = w / 2 - tapeW / 2, tapeY = 16;
  panel(ctx, tapeX, tapeY, tapeW, 40, 10);
  const hdg = headingDeg(s.heading);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX + 4, tapeY + 3, tapeW - 8, 34, 8); ctx.clip();
  ctx.textAlign = 'center';
  for (let abs = Math.floor((hdg - 72) / 5) * 5; abs <= hdg + 72; abs += 5) {
    const deg = ((abs % 360) + 360) % 360;
    const x = w / 2 + (abs - hdg) * 3.0;
    if (deg % 45 === 0) {
      ctx.fillStyle = deg === 0 ? PALETTE.amber : PALETTE.hud;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(CARDINALS[deg / 45], x, tapeY + 27);
    } else if (deg % 15 === 0) {
      ctx.fillStyle = PALETTE.hudDim; ctx.font = `600 11px ${MONO}`;
      ctx.fillText(String(deg).padStart(3, '0'), x, tapeY + 26);
    } else {
      ctx.fillStyle = 'rgba(255,233,201,0.4)';
      ctx.fillRect(x - 0.75, tapeY + 24, 1.5, 7);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, tapeY + 42); ctx.lineTo(w / 2 + 8, tapeY + 42); ctx.lineTo(w / 2, tapeY + 54);
  ctx.closePath(); ctx.fill();
  ctx.font = `700 15px ${MONO}`; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.hud;
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, w / 2, tapeY + 72);

  // --- mission card --------------------------------------------------------
  const mission = MISSIONS[Math.min(s.mission, MISSIONS.length - 1)];
  panel(ctx, 18, 16, 322, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 12px ${MONO}`;
  ctx.fillText(`PATROL ${Math.min(s.mission + 1, 6)}/6`, 34, 40);
  ctx.fillStyle = PALETTE.hud; ctx.font = `800 21px ${FONT}`;
  ctx.fillText(s.mode === 'done' ? 'PATROL COMPLETE' : mission.title, 34, 66);
  ctx.fillStyle = PALETTE.hudDim; ctx.font = `500 13.5px ${FONT}`;
  ctx.fillText(s.mode === 'done' ? 'Every fire out, camp fed, home for supper.' : mission.brief, 34, 88);
  if (target && s.mode !== 'done') {
    const dist = Math.hypot(target.x - s.x, target.z - s.z);
    ctx.fillStyle = PALETTE.cyan; ctx.font = `700 12.5px ${MONO}`;
    ctx.fillText(`◆ ${target.label}  ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`, 34, 106);
  }

  // --- score / clock -------------------------------------------------------
  panel(ctx, w - 196, 16, 178, 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hud; ctx.font = `800 24px ${MONO}`;
  ctx.fillText(String(s.score).padStart(5, '0'), w - 34, 48);
  ctx.fillStyle = PALETTE.hudDim; ctx.font = `600 12px ${MONO}`;
  const mm = String(Math.floor(s.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  ctx.fillText(`SCORE   ${mm}:${ss}`, w - 34, 68);

  // --- speed / altitude tapes ---------------------------------------------
  const agl = Math.max(0, s.y - terrainHeight(s.x, s.z));
  panel(ctx, 18, h - 196, 148, 178);
  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.hudDim; ctx.font = `700 11px ${MONO}`;
  ctx.fillText('SPEED', 34, h - 168);
  ctx.fillStyle = s.stalled ? PALETTE.danger : PALETTE.hud;
  ctx.font = `800 40px ${MONO}`;
  ctx.fillText(String(knots(s.speed)), 32, h - 128);
  ctx.font = `600 12px ${MONO}`; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('KNOTS', 34, h - 108);
  ctx.fillText('ALTITUDE', 34, h - 80);
  ctx.fillStyle = PALETTE.hud; ctx.font = `800 31px ${MONO}`;
  ctx.fillText(feet(s.y).toLocaleString('en-US'), 32, h - 46);
  ctx.font = `600 12px ${MONO}`; ctx.fillStyle = agl < 45 ? PALETTE.danger : PALETTE.hudDim;
  ctx.fillText(`FT · ${feet(agl)} AGL`, 34, h - 28);

  // --- systems bars ---------------------------------------------------------
  panel(ctx, w - 236, h - 196, 218, 178);
  const bx = w - 218, bw = 182;
  bar(ctx, bx, h - 158, bw, s.throttle, PALETTE.amber, 'THROTTLE', `${Math.round(s.throttle * 100)}%`);
  bar(ctx, bx, h - 118, bw, s.fuel / 100, s.fuel < 20 ? PALETTE.danger : PALETTE.green, 'FUEL', `${Math.round(s.fuel)}%`);
  bar(ctx, bx, h - 78, bw, s.water / 100, PALETTE.cyan, 'WATER TANK', `${Math.round(s.water)}%`);
  bar(ctx, bx, h - 38, bw, s.damage / 100, s.damage > 55 ? PALETTE.danger : '#e8a13a', 'DAMAGE', `${Math.round(s.damage)}%`);

  // --- target marker ---------------------------------------------------------
  if (targetScreen && s.mode === 'flying') {
    const { x, y, behind } = targetScreen;
    const mx = Math.max(46, Math.min(w - 46, x));
    const my = Math.max(96, Math.min(h - 70, y));
    const pulse = 1 + Math.sin(time * 4) * 0.12;
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4); ctx.scale(pulse, pulse);
    ctx.strokeStyle = PALETTE.cyan; ctx.lineWidth = 2.6;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.cyan; ctx.fill();
    if (behind) {
      ctx.fillStyle = PALETTE.cyan; ctx.font = `700 12px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillText('TURN', mx, my + 32);
    }
  }

  // --- warnings + messages ----------------------------------------------------
  ctx.textAlign = 'center';
  if (s.stalled && Math.floor(time * 3) % 2 === 0) {
    ctx.fillStyle = PALETTE.danger; ctx.font = `800 30px ${FONT}`;
    ctx.fillText('⚠ STALL — NOSE DOWN, POWER UP', w / 2, 128);
  } else if (s.scooping) {
    ctx.fillStyle = PALETTE.cyan; ctx.font = `800 24px ${FONT}`;
    ctx.fillText('SCOOPING… HOLD HER LOW', w / 2, 128);
  } else if (s.fuel < 15 && s.mode === 'flying') {
    ctx.fillStyle = PALETTE.amber; ctx.font = `800 22px ${FONT}`;
    ctx.fillText('FUEL LOW', w / 2, 128);
  }
  if (s.messageT > 0 && s.message) {
    ctx.globalAlpha = Math.min(1, s.messageT);
    ctx.font = `800 25px ${FONT}`;
    const tw = ctx.measureText(s.message).width;
    panel(ctx, w / 2 - tw / 2 - 22, h - 118, tw + 44, 46, 23);
    ctx.fillStyle = PALETTE.hud;
    ctx.fillText(s.message, w / 2, h - 87);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawOverlay(ctx, w, h, s, best, muted) {
  ctx.save(); ctx.textAlign = 'center';
  if (s.mode === 'ready') {
    const grad = ctx.createLinearGradient(0, h * 0.52, 0, h);
    grad.addColorStop(0, 'rgba(24,10,20,0)'); grad.addColorStop(1, 'rgba(24,10,20,0.72)');
    ctx.fillStyle = grad; ctx.fillRect(0, h * 0.52, w, h * 0.48);
    ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${MONO}`;
    ctx.fillText('C A N Y O N   F I R E   P A T R O L', w / 2, h - 196);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 76px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
    ctx.fillText('EMBERLINE', w / 2, h - 128);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = PALETTE.hud; ctx.font = `600 17px ${FONT}`;
    ctx.fillText('One biplane, one river, two fires and a camp to feed before dark.', w / 2, h - 94);
    ctx.font = `600 14.5px ${MONO}`; ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('ARROWS fly · A/D bank · W/S throttle · SPACE drop · C cockpit · P pause · R restart', w / 2, h - 60);
    ctx.fillStyle = PALETTE.amber; ctx.font = `800 20px ${FONT}`;
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', w / 2, h - 26);
  } else if (s.mode === 'paused') {
    ctx.fillStyle = 'rgba(20,10,18,0.55)'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 54px ${FONT}`;
    ctx.fillText('PAUSED', w / 2, h / 2 - 8);
    ctx.fillStyle = PALETTE.hudDim; ctx.font = `600 16px ${MONO}`;
    ctx.fillText('P resume · R restart · C cockpit · M mute', w / 2, h / 2 + 30);
  } else if (s.mode === 'crashed') {
    ctx.fillStyle = `rgba(120,26,18,${0.24 + Math.sin(performance.now() / 90) * 0.08})`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 46px ${FONT}`;
    ctx.fillText(s.message || 'DOWN', w / 2, h / 2);
  } else if (s.mode === 'done') {
    ctx.fillStyle = 'rgba(20,10,18,0.45)'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${MONO}`;
    ctx.fillText('S U N S E T   P A T R O L   C O M P L E T E', w / 2, h / 2 - 92);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 62px ${FONT}`;
    ctx.fillText('HOME FOR SUPPER', w / 2, h / 2 - 30);
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
    ctx.fillStyle = PALETTE.hud; ctx.font = `700 22px ${MONO}`;
    ctx.fillText(`SCORE ${s.score} · TIME ${mm}:${String(ss).padStart(2, '0')} · FUEL ${Math.round(s.fuel)}% · DAMAGE ${Math.round(s.damage)}%`, w / 2, h / 2 + 22);
    if (best) {
      ctx.fillStyle = PALETTE.hudDim; ctx.font = `600 15px ${MONO}`;
      ctx.fillText(`BEST PATROL ${Math.floor(best / 60)}:${String(Math.floor(best % 60)).padStart(2, '0')}`, w / 2, h / 2 + 52);
    }
    ctx.fillStyle = PALETTE.amber; ctx.font = `800 19px ${FONT}`;
    ctx.fillText('PRESS R TO FLY IT AGAIN', w / 2, h / 2 + 96);
  }
  if (muted) {
    ctx.fillStyle = PALETTE.hudDim; ctx.font = `700 13px ${MONO}`; ctx.textAlign = 'right';
    ctx.fillText('MUTED', w - 24, h - 210);
  }
  ctx.restore();
}
