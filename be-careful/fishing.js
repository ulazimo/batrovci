// Boat fishing mini-game (2D side view overlay).
// The boat floats on the surface, the claw goes down. Drop the claw, grab a creature, then TAP FAST to reel it in.
import { STAGES, CREATURES, FISHING, clawPower, THEME } from './data.js';

const fmt = n => Math.floor(n).toLocaleString('en-US');
const rand = (a, b) => a + Math.random() * (b - a);

export function openFishing({ boat, clawLevel, freeSlots, onCatch, onClose }) {
  const root = document.createElement('div');
  // the padding is only there to read the notch sizes in resize()
  root.style.cssText = 'position:fixed;inset:0;z-index:20;background:#000;touch-action:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  const back = document.createElement('button'); back.textContent = '✕ BACK';
  back.style.cssText = 'position:absolute;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));font:900 16px system-ui;padding:10px 16px;border-radius:12px;border:0;background:rgba(0,0,0,.6);color:#fff;z-index:2';
  const btn = document.createElement('button');
  btn.style.cssText = 'position:absolute;font:900 24px system-ui;white-space:nowrap;border-radius:20px;border:0;background:#ff7a1a;color:#fff;box-shadow:0 6px 0 #a3470a;z-index:2;touch-action:none';
  root.append(cv, back, btn); document.body.append(root);
  const g = cv.getContext('2d');

  const stage = boat.stage, layers = stage + 1;
  const fish = [];
  const claw = { state: 'idle', y: 0, fish: null, bar: 0, time: 0, msg: '', msgT: 0 };
  const LAND_T = 0.9; let land = null, drops = [], pops = [];
  let W, H, dpr, surfaceY, layerH, seaBottom, topPad, sizeK, short, inset, btnPos;
  function resize() {
    const oldW = W;
    dpr = Math.min(devicePixelRatio || 1, 2); W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
    cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(root); inset = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, left: parseFloat(cs.paddingLeft) || 0 };
    // phone held sideways: little height, so the button goes in the corner and the sea gets (almost) all the room
    short = H < 500;
    btnPos = short ? '' : 'translateX(-50%)';
    Object.assign(btn.style, short ? { left: 'auto', right: 'max(16px,env(safe-area-inset-right))', bottom: 'max(12px,env(safe-area-inset-bottom))', padding: '12px 22px', fontSize: '20px' }
      : { left: '50%', right: 'auto', bottom: 'max(24px,env(safe-area-inset-bottom))', padding: '16px 36px', fontSize: '24px' }, { transform: btnPos });
    surfaceY = short ? 92 : Math.max(150, H * 0.24);
    topPad = short ? 18 : 50; sizeK = short ? Math.max(0.55, H / 560) : 1;
    // the sea gets deeper with better boats
    const avail = H - surfaceY - (short ? 40 : 125), depth = avail * (0.62 + 0.38 * stage / (STAGES.length - 1));
    layerH = (depth - topPad) / layers;
    seaBottom = surfaceY + depth;
    if (oldW && oldW !== W) { for (const f of fish) f.x *= W / oldW; if (claw.x) claw.x *= W / oldW; if (land) land.x0 *= W / oldW; }
  }

  resize(); addEventListener('resize', resize);

  // creatures: 3 per layer swimming left/right
  function spawn(tier, x) {
    const list = CREATURES[tier], d = list[Math.floor(Math.random() * list.length)];
    const dir = Math.random() < 0.5 ? -1 : 1;
    fish.push({ tier, name: d[0], emoji: d[1], value: Math.round(d[2] * THEME.valueMult * rand(0.85, 1.25)), weight: Math.round(d[3] * rand(0.8, 1.2) * 10) / 10,
      x: x ?? rand(0, W), dir, speed: rand(40, 90) * (1 + tier * 0.12), get size() { return (30 + tier * 7) * sizeK; }, off: rand(-0.3, 0.3) });
  }
  const perLayer = Math.max(3, 6 - layers);
  for (let t = 0; t < layers; t++) for (let k = 0; k < perLayer; k++) spawn(t, (k + rand(0, 0.8)) * W / perLayer);
  const fishY = f => surfaceY + topPad + (f.tier + 0.5 + f.off) * layerH;

  let t = 0, boatX = W / 2, last = performance.now(), alive = true;
  const say = (m, s = 2) => { claw.msg = m; claw.msgT = s; };
  say(freeSlots() > 0 ? 'Tap DROP to send the claw down!' : 'Aquarium is FULL! Sell animals first.', 3);

  function setBtn() {
    if (claw.state === 'mash') { btn.textContent = 'TAP! TAP! TAP!'; btn.style.background = '#e53935'; btn.style.boxShadow = '0 6px 0 #8e1b19'; }
    else { btn.textContent = 'DROP 🦾'; btn.style.background = claw.state === 'idle' ? '#ff7a1a' : '#777'; btn.style.boxShadow = '0 6px 0 #444'; }
  }
  setBtn();
  function press(e) {
    e.preventDefault();
    if (claw.state === 'idle') {
      if (freeSlots() <= 0) { say('Aquarium is FULL! Sell animals or upgrade it.'); return; }
      claw.state = 'drop'; claw.x = boatX; claw.y = 0; setBtn();
    } else if (claw.state === 'mash') {
      claw.bar += Math.min(0.34, clawPower(clawLevel) / (claw.fish.weight * 3));
      btn.style.transform = btnPos + ' scale(.94)'; setTimeout(() => btn.style.transform = btnPos, 60);
    }
  }
  btn.addEventListener('pointerdown', press);
  cv.addEventListener('pointerdown', e => { if (claw.state === 'mash') press(e); });
  back.onclick = () => { if (['mash', 'reel', 'land'].includes(claw.state)) return; close(); };
  const onKey = e => {
    if (e.code === 'Escape') back.onclick();
    else if (['Space', 'Enter', 'KeyE'].includes(e.code) && document.activeElement !== back) { e.preventDefault(); if (!e.repeat) press(e); }
  };
  addEventListener('keydown', onKey);
  function close() { alive = false; removeEventListener('resize', resize); removeEventListener('keydown', onKey); root.remove(); onClose && onClose(); }

  function update(dt) {
    t += dt;
    if (claw.state === 'idle') boatX = W / 2 + Math.sin(t * 0.7) * W * (short ? 0.24 : 0.36);
    for (const f of fish) {
      if (f === claw.fish) continue;
      f.x += f.dir * f.speed * dt;
      if (f.x < -60) f.x = W + 60; if (f.x > W + 60) f.x = -60;
    }
    const top = surfaceY + 6;
    if (claw.state === 'drop') {
      claw.y += 280 * dt;
      const cy = top + claw.y;
      for (const f of fish) {
        if (Math.abs(f.x - claw.x) < f.size * 0.55 && Math.abs(fishY(f) - cy) < f.size * 0.5) {
          claw.fish = f;
          const per = clawPower(clawLevel) / (f.weight * 3);
          if (per < FISHING.tooHeavy) { say(`${f.emoji} ${f.name} is TOO HEAVY! Upgrade your claw 🦾`, 2.5); claw.fish = null; claw.state = 'up'; }
          else { claw.state = 'mash'; claw.bar = 0.15; claw.time = FISHING.mashTime; say(`${f.name}! TAP FAST!`, 1.5); }
          setBtn(); break;
        }
      }
      if (claw.state === 'drop' && cy > seaBottom - 10) { claw.state = 'up'; say('Missed! Try again', 1.2); setBtn(); }
    } else if (claw.state === 'mash') {
      claw.time -= dt; claw.bar -= FISHING.decay * dt;
      claw.fish.x = claw.x + Math.sin(t * 25) * 6;
      if (claw.bar >= 1) { claw.state = 'reel'; setBtn(); }
      else if (claw.time <= 0 || claw.bar <= 0) { say(`The ${claw.fish.name} escaped! 💨`); claw.fish.dir *= -1; claw.fish.x += claw.fish.dir * 40; claw.fish = null; claw.state = 'up'; setBtn(); }
    } else if (claw.state === 'reel' || claw.state === 'up') {
      claw.y -= (claw.fish ? 230 : 360) * dt;
      if (claw.fish) claw.fish.x = claw.x;
      if (claw.y <= 0) {
        claw.y = 0;
        if (claw.fish) {
          // creature bursts out of the water and flips into the boat
          const f = claw.fish; fish.splice(fish.indexOf(f), 1); spawn(f.tier, Math.random() < 0.5 ? -50 : W + 50);
          land = { f, t: 0, x0: claw.x, y0: surfaceY };
          for (let i = 0; i < 18; i++) drops.push({ x: claw.x + rand(-10, 10), y: surfaceY, vx: rand(-120, 120), vy: rand(-320, -140), life: rand(0.5, 0.9) });
          claw.fish = null; claw.state = 'land';
        } else { claw.state = 'idle'; setBtn(); }
      }
    } else if (claw.state === 'land') {
      land.t += dt;
      if (land.t >= LAND_T) {
        const f = land.f;
        onCatch({ name: f.name, emoji: f.emoji, value: f.value, weight: f.weight, tier: f.tier });
        claw.msgT = 0;
        pops.push({ text: `${f.emoji} ${f.name} +$${fmt(f.value)}`, x: W / 2, y: Math.max(90, surfaceY - 80), t: 0 });
        for (let i = 0; i < 10; i++) drops.push({ x: boatX + rand(-30, 30), y: surfaceY - 20, vx: rand(-90, 90), vy: rand(-220, -80), life: rand(0.4, 0.7), star: true });
        land = null; claw.state = 'idle'; setBtn();
      }
    }
    for (const d of drops) { d.vy += 700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
    drops = drops.filter(d => d.life > 0);
    for (const pp of pops) pp.t += dt;
    pops = pops.filter(pp => pp.t < 1.4);
    if (claw.msgT > 0) claw.msgT -= dt;
  }

  function draw() {
    // sky + sea
    let gr = g.createLinearGradient(0, 0, 0, surfaceY); gr.addColorStop(0, '#5ec8f2'); gr.addColorStop(1, '#bfeaff');
    g.fillStyle = gr; g.fillRect(0, 0, W, surfaceY);
    gr = g.createLinearGradient(0, surfaceY, 0, seaBottom); gr.addColorStop(0, THEME.seaTop); gr.addColorStop(1, THEME.seaBottom || ['#155f91', '#114f7c', '#0d3f68', '#0a3054', '#072342', '#041630'][stage]);
    g.fillStyle = gr; g.fillRect(0, surfaceY, W, seaBottom - surfaceY);
    g.fillStyle = '#c9b27a'; g.fillRect(0, seaBottom, W, H - seaBottom);
    g.fillStyle = '#a8925e'; for (let x = 0; x < W; x += 40) g.fillRect(x + 10, seaBottom + 8, 16, 4);
    // depth labels
    g.font = 'bold 12px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let i = 0; i < layers; i++) { g.fillStyle = STAGES[i].color; g.globalAlpha = 0.7; g.fillText(STAGES[i].name.toUpperCase(), 8 + inset.left, surfaceY + topPad + (i + 0.5) * layerH); }
    g.globalAlpha = 1;
    // waves
    g.strokeStyle = '#e3f6ff'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x <= W; x += 10) g.lineTo(x, surfaceY + Math.sin(x * 0.04 + t * 2) * 3);
    g.stroke();
    // creatures
    g.textAlign = 'center';
    for (const f of fish) {
      const hooked = f === claw.fish, y = hooked ? surfaceY + 6 + claw.y + 14 + f.size * 0.4 : fishY(f);
      g.save(); g.translate(f.x, y); if (f.dir > 0 && !hooked) g.scale(-1, 1);
      if (hooked) g.rotate(Math.sin(t * (claw.state === 'mash' ? 30 : 14)) * 0.35);
      g.font = `${f.size}px serif`; g.fillText(f.emoji, 0, 0); g.restore();
      g.font = 'bold 11px system-ui'; g.fillStyle = '#ffe082'; g.fillText('$' + fmt(f.value), f.x, y + f.size * 0.55);
    }
    // boat
    const by = surfaceY + Math.sin(t * 2) * 3, bc = STAGES[stage].color;
    g.fillStyle = bc; g.beginPath(); g.moveTo(boatX - 60, by - 22); g.lineTo(boatX + 60, by - 22); g.lineTo(boatX + 42, by + 10); g.lineTo(boatX - 42, by + 10); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.fillRect(boatX - 18, by - 46, 30, 24); g.fillStyle = '#4fc3f7'; g.fillRect(boatX - 12, by - 40, 8, 8); g.fillRect(boatX + 0, by - 40, 8, 8);
    g.font = 'bold 13px system-ui'; g.fillStyle = '#fff'; g.fillText(boat.name, boatX, by - 58);
    // rope + claw
    const cx = claw.state === 'idle' ? boatX : claw.x, cy = surfaceY + 6 + claw.y;
    g.strokeStyle = '#ddd'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx, cy); g.stroke();
    g.strokeStyle = '#cfd8dc'; g.lineWidth = 4; const open = claw.fish ? 4 : 10;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - open, cy + 10); g.lineTo(cx - 3, cy + 18); g.moveTo(cx, cy); g.lineTo(cx + open, cy + 10); g.lineTo(cx + 3, cy + 18); g.stroke();
    // creature flying into the boat
    if (land) {
      const k = Math.min(1, land.t / LAND_T), by2 = surfaceY - 18;
      const x = land.x0 + (boatX - land.x0) * k, y = land.y0 + (by2 - land.y0) * k - Math.sin(k * Math.PI) * 90;
      const sc = 1.25 - 0.45 * k;
      g.save(); g.translate(x, y); g.rotate(k * Math.PI * 2); g.scale(sc, sc);
      g.font = `${land.f.size}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(land.f.emoji, 0, 0); g.restore();
    }
    for (const d of drops) {
      g.globalAlpha = Math.min(1, d.life * 2);
      if (d.star) { g.fillStyle = '#ffe082'; g.font = '16px serif'; g.textAlign = 'center'; g.fillText('✨', d.x, d.y); }
      else { g.fillStyle = '#e1f5fe'; g.beginPath(); g.arc(d.x, d.y, 3.5, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    for (const pp of pops) {
      g.globalAlpha = Math.max(0, 1 - pp.t / 1.4); g.textAlign = 'center'; g.font = '900 24px system-ui';
      g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(pp.text, pp.x, pp.y - pp.t * 30, W - 20);
      g.fillStyle = '#ffd54a'; g.fillText(pp.text, pp.x, pp.y - pp.t * 30, W - 20);
    }
    g.globalAlpha = 1;
    // HUD
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); const hx = W - Math.max(12, inset.right), hy = Math.max(12, inset.top); g.roundRect(hx - 148, hy, 148, 50, 12); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 13px system-ui'; g.textAlign = 'right';
    g.fillText(`🦾 Claw LV ${clawLevel}`, hx - 10, hy + 16); g.fillText(`🐟 Space: ${freeSlots()}`, hx - 10, hy + 36);
    // mash bar
    if (claw.state === 'mash') {
      const bw = Math.min(320, short ? W - 340 - inset.left - inset.right : W - 60), bx = (W - bw) / 2, byy = surfaceY - 60;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(bx - 4, byy - 4, bw + 8, 30);
      g.fillStyle = claw.bar > 0.7 ? '#66bb6a' : claw.bar > 0.35 ? '#ffca28' : '#ef5350'; g.fillRect(bx, byy, bw * Math.max(0, Math.min(1, claw.bar)), 22);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 14px system-ui';
      g.fillText(`${claw.fish.emoji} ${claw.fish.name} ${claw.fish.weight} kg · ${Math.ceil(claw.time)}s`, W / 2, byy + 11, bw - 8);
    }
    // message
    if (claw.msgT > 0 && claw.state !== 'mash') {
      g.textAlign = 'center'; g.font = '900 20px system-ui'; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.7)';
      const my = short ? H - 20 : Math.max(84 + inset.top, surfaceY - 95), mw = short ? W - 360 : W - 20; g.strokeText(claw.msg, W / 2, my, mw); g.fillStyle = '#fff'; g.fillText(claw.msg, W / 2, my, mw);
    }
  }

  function loop(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return { close };
}
