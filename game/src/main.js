// Tideledger — a harbour fishing game about patience, tension and the day's
// ledger. Cast from the pier, read the bobber, strike on the bite, then play
// the fish: reel against its surges without snapping the line or letting it
// shake free. Sell the cooler, upgrade the kit, and chase rarer water as the
// light turns gold. All randomness comes from a seeded RNG and all time from
// accumulated frame deltas, so a seed always replays the same day.
import { Rng, hashSeed } from './rng.js';
import { SPECIES, RARITIES, rarityOf, speciesById, rollSpecies, rollFish, formatKg } from './fish.js';
import { UPGRADES, freshUpgrades, nextTierCost, paramsFromUpgrades, sellCatch, dayGrade } from './econ.js';
import { drawFish } from './render-fish.js';
import { SoundBank } from './audio.js';

const W = 1280, H = 720;
const WATER_Y = 312;            // surface line
const FLOOR_Y = 692;            // harbour floor
const PIER_X = 292;             // pier edge / angler stance
const DAY_START = 5.5 * 60;     // 05:30 in minutes
const DAY_END = 20 * 60;        // 20:00
const DAY_SECONDS = 260;        // real seconds per in-game day
const WEATHERS = [
  { id: 'clear', label: 'Clear', bite: 1.0 },
  { id: 'wind', label: 'Windy', bite: 1.12 },
  { id: 'rain', label: 'Rain', bite: 1.25 },
  { id: 'fog', label: 'Fog', bite: 0.9 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const stage = params.get('stage');
const seed = params.has('seed') ? Number(params.get('seed')) : 20261213;
const sound = new SoundBank();

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function mixColor(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}
function css(c, a = 1) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

class Game {
  constructor() {
    this.rng = new Rng(seed);
    this.day = 1;
    this.coins = 20;
    this.upgrades = freshUpgrades();
    this.discovered = new Set();
    this.bestKg = {};
    this.totalCaught = 0;
    this.resetDay();
    this.state = 'title';
    this.helpOpen = false;
    this.paused = false;
    this.animT = 0;
    this.buttons = [];
    this.pointer = { x: 0, y: 0, down: false };
    this.keys = new Set();
    this.message = '';
    this.messageT = 0;
    this.shadows = [];
    for (let i = 0; i < 15; i++) this.shadows.push(this.newShadow(true));
    this.particles = [];
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: this.rng.range(0, W), y: this.rng.range(24, 130), s: this.rng.range(0.6, 1.6), v: this.rng.range(2, 7) });
    }
    if (stage) this.setupStage(stage);
  }

  get kit() { return paramsFromUpgrades(this.upgrades); }
  get clockMin() { return DAY_START + (this.dayT / DAY_SECONDS) * (DAY_END - DAY_START); }
  get clockLabel() {
    const m = Math.floor(this.clockMin);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  get dusk() { return this.clockMin > 17.2 * 60; }

  resetDay() {
    this.dayT = 0;
    this.weather = WEATHERS[0];
    this.weatherT = 0;
    this.cooler = [];
    this.dayCaught = 0;
    this.dayEarned = 0;
    this.dayBest = null;
    this.streak = 0;
    this.bestStreak = 0;
    this.angle = 42;
    this.power = 0;
    this.chargeDir = 1;
    this.lure = null;
    this.biteT = 0;
    this.nibbleT = 0;
    this.misses = 0;
    this.fight = null;
    this.banner = null;
    this.state = 'aim';
  }

  newShadow(anywhere = false) {
    const sp = this.rng.pick(SPECIES);
    const depth = this.rng.range(sp.depth[0], sp.depth[1]);
    return {
      sp, depth,
      x: anywhere ? this.rng.range(340, 1240) : (this.rng.chance(0.5) ? 330 : 1250),
      dir: this.rng.chance(0.5) ? 1 : -1,
      speed: this.rng.range(9, 26),
      wag: this.rng.range(0, 6),
      size: this.rng.range(20, 48),
    };
  }

  say(text, seconds = 2.4) { this.message = text; this.messageT = seconds; }

  // ---- staged scenes for deterministic screenshots ----
  setupStage(name) {
    this.state = 'aim';
    const addCatch = (id, kg, value, shiny = false) => {
      const sp = speciesById(id);
      const c = { speciesId: id, name: sp.name, rarity: sp.rarity, kg, value, shiny };
      this.cooler.push(c); this.discovered.add(id);
      this.dayCaught++; this.totalCaught++;
      if (!this.dayBest || value > this.dayBest.value) this.dayBest = c;
      return c;
    };
    if (name === 'cover') {
      this.dayT = DAY_SECONDS * 0.9; this.coins = 148; this.streak = 3; this.bestStreak = 3;
      addCatch('perch', 0.82, 9); addCatch('trout', 1.94, 21); addCatch('koi', 2.7, 38);
      addCatch('mackerel', 1.4, 17); addCatch('pike', 3.9, 41);
      this.dayEarned = 64;
      this.state = 'fight';
      this.lure = { x: 672, y: WATER_Y + 30, depthFrac: 0.1, bob: 0 };
      this.fight = { fish: { speciesId: 'marlin', name: 'Dawn Marlin', rarity: 'epic', kg: 14.6, value: 132, shiny: false, surge: 'leap', stamina: 120 },
        dist: 380, depthFrac: 0.08, tension: 0.8, staminaLeft: 58, surgeT: 1.4, surging: true, overT: 0, slackT: 0, leapT: 0.275 };
      // A frozen crown of spray around the leaping marlin: droplets of
      // mixed sizes arcing off its flanks plus a foam collar on the surface.
      for (let i = 0; i < 34; i++) {
        const a = this.rng.range(-0.4, Math.PI + 0.4);
        const r = this.rng.range(18, 105);
        this.particles.push({
          x: 672 + Math.cos(a) * r, y: WATER_Y - 62 + Math.sin(a) * r * 0.62,
          vx: 0, vy: 0, life: 99, grav: 0, kind: 'drop', r: this.rng.range(1.6, 4.4),
        });
      }
      for (let i = 0; i < 10; i++) {
        this.particles.push({ x: 672 + this.rng.range(-70, 70), y: WATER_Y + this.rng.range(0, 5), vx: 0, vy: 0, life: 99, grav: 0, kind: 'foam', r: this.rng.range(4, 11) });
      }
      for (let i = 0; i < 16; i++) {
        this.particles.push({ x: this.rng.range(400, 980), y: this.rng.range(WATER_Y + 50, FLOOR_Y - 40), vx: 0, vy: 0, life: 99, grav: 0, kind: 'bubble', r: this.rng.range(1.6, 3.6) });
      }
      this.animT = 7.3;
    } else if (name === 'cast') {
      this.dayT = DAY_SECONDS * 0.22; this.coins = 36;
      addCatch('sprat', 0.22, 4); addCatch('bream', 1.1, 11);
      this.state = 'fly';
      this.lure = { x: 660, y: 150, vx: 210, vy: -40, depthFrac: 0.4, bob: 0 };
      this.angle = 48; this.animT = 3.1;
    } else if (name === 'catch') {
      this.dayT = DAY_SECONDS * 0.92; this.coins = 176; this.streak = 4; this.bestStreak = 4;
      addCatch('perch', 0.82, 9); addCatch('trout', 1.94, 21); addCatch('eel', 2.3, 34);
      addCatch('sturgeon', 9.8, 58);
      const moon = addCatch('moonfish', 3.42, 264);
      this.dayEarned = 122;
      this.state = 'caught';
      this.banner = { fish: moon, t: 1.2, kind: 'catch' };
      this.lure = { x: 430, y: WATER_Y + 8, depthFrac: 0.2, bob: 0 };
      this.animT = 5.6;
    } else if (name === 'shop') {
      this.dayT = DAY_SECONDS * 0.45; this.coins = 214;
      this.upgrades.rod = 1; this.upgrades.line = 1; this.upgrades.bait = 1;
      addCatch('mullet', 1.2, 10); addCatch('trout', 2.4, 24); addCatch('pike', 4.6, 44);
      addCatch('koi', 3.1, 47); addCatch('catfish', 3.8, 26);
      this.dayEarned = 88;
      this.state = 'shop';
      this.animT = 2.2;
    }
  }

  // ---- core update ----
  update(dt) {
    if (stage) return; // staged scenes stay frozen
    if (this.paused || this.state === 'title' || this.state === 'shop' || this.state === 'dayend') return;
    this.animT += dt;
    if (this.messageT > 0) this.messageT -= dt;
    this.dayT += dt;
    if (this.dayT >= DAY_SECONDS) { this.endDay(); return; }
    this.weatherT -= dt;
    if (this.weatherT <= 0) {
      this.weather = this.rng.weighted(WEATHERS.map((w) => ({ w: w.id === 'clear' ? 4 : 2, ...w })));
      this.weatherT = this.rng.range(28, 48);
    }
    for (const c of this.clouds) { c.x += c.v * dt * (this.weather.id === 'wind' ? 2.4 : 1); if (c.x > W + 160) c.x = -160; }
    for (const s of this.shadows) {
      s.x += s.dir * s.speed * dt; s.wag += dt * 3;
      if (s.x < 320 || s.x > 1260) Object.assign(s, this.newShadow());
    }
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav ?? 0) * dt; }
    if (this.rng.chance(dt * 6)) this.spawnBubble();
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) { this.banner = null; if (this.state === 'caught') this.state = 'aim'; } }

    const holding = this.keys.has(' ') || this.pointer.down;
    switch (this.state) {
      case 'aim': {
        if (this.keys.has('arrowleft') || this.keys.has('a')) this.angle = clamp(this.angle - 55 * dt, 12, 72);
        if (this.keys.has('arrowright') || this.keys.has('d')) this.angle = clamp(this.angle + 55 * dt, 12, 72);
        if (holding) { this.state = 'charge'; this.power = 0; this.chargeDir = 1; }
        break;
      }
      case 'charge': {
        this.power += this.chargeDir * dt * 1.15;
        if (this.power >= 1) { this.power = 1; this.chargeDir = -1; }
        if (this.power <= 0) { this.power = 0; this.chargeDir = 1; }
        if (!holding) this.cast();
        break;
      }
      case 'fly': {
        const l = this.lure;
        l.vy += 620 * dt; l.x += l.vx * dt; l.y += l.vy * dt;
        if (l.y >= WATER_Y) {
          l.y = WATER_Y; this.state = 'wait'; this.misses = 0;
          sound.splash(); this.splash(l.x, 14);
          this.armBite();
        }
        break;
      }
      case 'wait': {
        const l = this.lure;
        l.bob += dt * 2.2;
        l.depthFrac = Math.min(l.targetDepth, l.depthFrac + dt * 0.12);
        this.nibbleT -= dt;
        if (this.nibbleT <= 0) { this.nibbleT = this.rng.range(0.9, 2.4); this.splash(l.x, 3); }
        this.biteT -= dt;
        if (this.biteT <= 0) {
          this.state = 'bite'; this.biteT = this.kit.biteWindow;
          sound.bite(); this.splash(l.x, 8);
        }
        if (this.keys.has('r')) this.reelInEmpty();
        break;
      }
      case 'bite': {
        this.biteT -= dt;
        if (this.biteT <= 0) {
          this.misses++; this.streak = 0;
          if (this.misses >= 2) { this.say('It slipped away… cast again.'); this.reelInEmpty(); }
          else { this.say('Too slow — it is still circling.'); this.state = 'wait'; this.armBite(); }
        }
        break;
      }
      case 'fight': this.updateFight(dt, holding); break;
      case 'caught': break;
    }
  }

  cast() {
    const tip = this.rodTip();
    const speed = (300 + this.power * 430) * this.kit.castPower;
    const rad = (this.angle * Math.PI) / 180;
    this.lure = {
      x: tip.x, y: tip.y,
      vx: Math.cos(rad) * speed, vy: -Math.sin(rad) * speed,
      depthFrac: 0.04, targetDepth: clamp(0.12 + this.power * 0.85, 0.08, this.kit.maxDepth), bob: 0,
    };
    this.state = 'fly';
    sound.cast();
  }

  armBite() {
    const lureBonus = this.kit.biteSpeed;
    const depthFit = 1 - Math.abs((this.lure?.depthFrac ?? 0.3) - 0.4) * 0.5;
    this.biteT = this.rng.range(2.2, 6.5) / (lureBonus * this.weather.bite * Math.max(0.5, depthFit));
    this.nibbleT = this.rng.range(0.6, 1.6);
  }

  strike() {
    if (this.state !== 'bite') return;
    const duskBoost = this.dusk && this.kit.lanternTier > 0 ? 1.5 : 1;
    const species = rollSpecies(this.rng, {
      depthFrac: this.lure.depthFrac, weather: this.weather.id,
      rarityBoost: this.kit.rarityBoost * (1 + (this.day - 1) * 0.12) * duskBoost,
      dusk: this.dusk && this.kit.lanternTier > 0,
    });
    const fish = rollFish(this.rng, species, { shinyChance: this.kit.shinyChance });
    this.fight = {
      fish, dist: Math.max(120, this.lure.x - PIER_X), depthFrac: this.lure.depthFrac,
      tension: 0.3, staminaLeft: fish.stamina, surgeT: this.rng.range(1.2, 2.6),
      surging: false, overT: 0, slackT: 0, leapT: 0,
    };
    this.state = 'fight';
    sound.hook();
    this.say(`Hooked! Something ${rarityOf(fish.rarity).label.toLowerCase()}…`, 1.6);
  }

  updateFight(dt, holding) {
    const f = this.fight;
    const kit = this.kit;
    f.surgeT -= dt;
    if (f.surgeT <= 0) {
      f.surging = !f.surging;
      f.surgeT = f.surging ? this.rng.range(0.7, 1.6) : this.rng.range(1.4, 3.2);
      if (f.surging && (f.fish.surge === 'leap' || f.fish.surge === 'surge') && f.dist < 420) {
        f.leapT = 0.55; this.splash(PIER_X + f.dist, 12);
      }
    }
    if (f.leapT > 0) f.leapT -= dt;
    const surgeMul = f.surging ? 2.15 : 1;
    if (holding) {
      f.tension += dt * 0.34 * surgeMul * kit.tensionRate * (1 + f.fish.kg / 90);
      const drain = (f.tension > 0.25 && f.tension < 0.85) ? 15 : 7;
      f.staminaLeft -= dt * drain;
      f.dist -= dt * (f.staminaLeft > 0 ? 46 : 92) * (f.surging ? 0.35 : 1);
      if (this.rng.chance(dt * 9)) sound.reelTick();
    } else {
      f.tension -= dt * 0.5;
      if (f.surging) f.dist += dt * 34;
      f.staminaLeft = Math.min(f.fish.stamina, f.staminaLeft + dt * 2.2);
    }
    f.tension = clamp(f.tension, 0, 1);
    f.dist = clamp(f.dist, 24, 920);
    f.depthFrac = clamp(f.depthFrac + (f.surging ? dt * 0.05 : -dt * 0.03), 0.03, 0.95);
    if (this.lure) { this.lure.x = PIER_X + f.dist; this.lure.depthFrac = f.depthFrac; }
    if (f.tension >= 0.999) f.overT += dt; else f.overT = Math.max(0, f.overT - dt * 2);
    if (f.tension <= 0.07) f.slackT += dt; else f.slackT = Math.max(0, f.slackT - dt * 2);
    if (f.overT > kit.tensionGrace) {
      sound.snap(); this.streak = 0;
      this.banner = { t: 2.2, kind: 'snap', text: 'The line snapped!' };
      this.fight = null; this.lure = null; this.state = 'caught';
      return;
    }
    if (f.slackT > 2.6) {
      sound.escape(); this.streak = 0;
      this.banner = { t: 2.2, kind: 'escape', text: 'It shook the hook free…' };
      this.fight = null; this.lure = null; this.state = 'caught';
      return;
    }
    if (f.dist <= 30) this.landFish();
  }

  landFish() {
    const fish = this.fight.fish;
    this.fight = null;
    if (this.cooler.length >= this.kit.capacity) {
      this.say('Cooler full! Press S to sell at the shop.', 3);
      this.banner = { fish, t: 2.6, kind: 'catch' };
      this.state = 'caught'; this.lure = null;
      return;
    }
    this.cooler.push(fish);
    this.discovered.add(fish.speciesId);
    this.dayCaught++; this.totalCaught++;
    this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
    if (!this.dayBest || fish.value > this.dayBest.value) this.dayBest = fish;
    this.banner = { fish, t: 3.0, kind: 'catch' };
    this.state = 'caught';
    this.lure = null;
    sound.catchJingle(fish.rarity === 'epic' || fish.rarity === 'legendary' || fish.shiny);
    this.splash(PIER_X + 40, 16);
  }

  reelInEmpty() { this.lure = null; this.state = 'aim'; }

  sellAll() {
    if (this.cooler.length === 0) { sound.denied(); return; }
    const { coins } = sellCatch(this.cooler);
    this.coins += coins; this.dayEarned += coins;
    this.cooler = [];
    sound.coin();
    this.say(`Sold the cooler for ${coins} coins.`, 2.4);
  }

  buy(id) {
    const cost = nextTierCost(this.upgrades, id);
    if (cost === null) { sound.denied(); return; }
    if (this.coins < cost) { sound.denied(); this.say('Not enough coins yet.'); return; }
    this.coins -= cost;
    this.upgrades[id]++;
    sound.buy();
  }

  endDay() {
    this.state = 'dayend';
    sound.dayEnd();
  }

  nextDay() {
    this.day++;
    this.resetDay();
    this.say(`Day ${this.day} — the water looks richer.`, 3);
  }

  splash(x, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + this.rng.range(-8, 8), y: WATER_Y,
        vx: this.rng.range(-70, 70), vy: this.rng.range(-190, -40),
        life: this.rng.range(0.35, 0.85), grav: 420, kind: 'drop',
        r: this.rng.range(1.6, 4.2),
      });
    }
    for (let i = 0; i < Math.ceil(n / 3); i++) {
      this.particles.push({
        x: x + this.rng.range(-26, 26), y: WATER_Y + this.rng.range(0, 4),
        vx: this.rng.range(-14, 14), vy: 0,
        life: this.rng.range(0.5, 1.1), grav: 0, kind: 'foam',
        r: this.rng.range(4, 10),
      });
    }
  }

  spawnBubble() {
    this.particles.push({
      x: this.rng.range(340, 1240), y: FLOOR_Y - this.rng.range(0, 30),
      vx: this.rng.range(-4, 4), vy: this.rng.range(-26, -12),
      life: this.rng.range(2, 4), grav: -6, kind: 'bubble',
    });
  }

  rodTip() {
    const bend = this.state === 'fight' && this.fight ? this.fight.tension * 46 : this.state === 'charge' ? this.power * 14 : 0;
    const rad = ((this.state === 'aim' || this.state === 'charge' ? this.angle : 34) * Math.PI) / 180;
    const hx = PIER_X - 34, hy = WATER_Y - 96;
    return { x: hx + Math.cos(rad) * 128, y: hy - Math.sin(rad) * 128 + bend, hx, hy, bend, rad };
  }
}

// ---- rendering ----
const SKY = {
  dawn: { top: [52, 66, 122], mid: [226, 128, 104], low: [255, 190, 112], sea: [40, 102, 118], deep: [12, 42, 60] },
  day: { top: [74, 148, 216], mid: [146, 200, 236], low: [222, 242, 248], sea: [40, 130, 154], deep: [14, 58, 82] },
  dusk: { top: [36, 34, 94], mid: [198, 82, 106], low: [255, 164, 76], sea: [32, 84, 106], deep: [9, 32, 50] },
};

function skyPalette(clockMin) {
  const h = clockMin / 60;
  if (h < 8) { const t = (h - 5.5) / 2.5; return blendPal(SKY.dawn, SKY.day, clamp(t, 0, 1)); }
  if (h > 16.5) { const t = (h - 16.5) / 3.5; return blendPal(SKY.day, SKY.dusk, clamp(t, 0, 1)); }
  return SKY.day;
}
function blendPal(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) out[k] = mixColor(a[k], b[k], t);
  return out;
}

function panel(x, y, w, h, alpha = 0.86) {
  ctx.fillStyle = `rgba(8,26,36,${alpha})`;
  ctx.strokeStyle = 'rgba(190,220,230,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function text(str, x, y, size = 16, color = '#eef6f8', align = 'left', bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function button(game, x, y, w, h, label, action, opts = {}) {
  const hover = game.pointer.x >= x && game.pointer.x <= x + w && game.pointer.y >= y && game.pointer.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(60,74,82,0.9)' : hover ? 'rgba(242,193,78,0.95)' : 'rgba(24,64,84,0.95)';
  ctx.strokeStyle = 'rgba(240,220,160,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size ?? 17, opts.disabled ? '#9fb2ba' : hover ? '#24303a' : '#f4ecd2', 'center', true);
  if (!opts.disabled) game.buttons.push({ x, y, w, h, action });
}

function render(game) {
  game.buttons = [];
  const pal = skyPalette(game.clockMin);
  const t = game.animT;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, css(pal.top)); sky.addColorStop(0.62, css(pal.mid)); sky.addColorStop(1, css(pal.low));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER_Y);
  // Sun travelling the day arc, with a layered halo.
  const dayFrac = clamp((game.clockMin - DAY_START) / (DAY_END - DAY_START), 0, 1);
  const sunX = lerp(180, 980, dayFrac);
  const sunY = WATER_Y - 26 - Math.sin(dayFrac * Math.PI) * 205;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  sunGlow.addColorStop(0, 'rgba(255,238,175,0.95)');
  sunGlow.addColorStop(0.35, 'rgba(255,205,120,0.45)');
  sunGlow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(sunX, sunY, 190, 0, Math.PI * 2); ctx.fill();
  const sunCore = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 28);
  sunCore.addColorStop(0, '#fffbe8'); sunCore.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sunCore; ctx.beginPath(); ctx.arc(sunX, sunY, 28, 0, Math.PI * 2); ctx.fill();
  // First stars prick through as the light fails.
  const starAlpha = clamp((game.clockMin / 60 - 17.4) / 1.8, 0, 1) * 0.85;
  if (starAlpha > 0.02) {
    ctx.fillStyle = `rgba(255,250,230,${starAlpha})`;
    for (let i = 0; i < 46; i++) {
      const sx = (i * 173.3) % W;
      const sy = 14 + ((i * 61.7) % 120);
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.globalAlpha = starAlpha * tw;
      ctx.beginPath(); ctx.arc(sx, sy, i % 5 === 0 ? 1.9 : 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Gulls riding home on the evening air.
  ctx.strokeStyle = 'rgba(30,42,54,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const bx = ((i * 310 + t * 14) % (W + 120)) - 60;
    const by = 66 + i * 26 + Math.sin(t * 1.3 + i * 2) * 5;
    const flap = Math.sin(t * 6 + i * 1.9) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  // Clouds, lit from beneath by the low sun at dawn and dusk.
  const cloudTint = game.weather.id === 'rain' ? [96, 106, 118] : mixColor([255, 255, 255], pal.mid, clamp(Math.abs(dayFrac - 0.5) * 1.6, 0, 0.75));
  ctx.fillStyle = css(cloudTint, game.weather.id === 'rain' ? 0.85 : 0.82);
  for (const c of game.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 52 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 30 * c.s, c.y + 4, 38 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 34 * c.s, c.y + 5, 34 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css(mixColor(cloudTint, pal.low, 0.55), 0.5);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 9 * c.s, 46 * c.s, 8 * c.s, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = css(cloudTint, game.weather.id === 'rain' ? 0.85 : 0.82);
  }
  // Distant island + lighthouse.
  ctx.fillStyle = css(mixColor(pal.top, [20, 30, 44], 0.45), 0.9);
  ctx.beginPath();
  ctx.moveTo(880, WATER_Y); ctx.quadraticCurveTo(960, WATER_Y - 52, 1040, WATER_Y - 34);
  ctx.quadraticCurveTo(1110, WATER_Y - 20, 1150, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d2'; ctx.fillRect(1006, WATER_Y - 96, 16, 62);
  ctx.fillStyle = '#b34a3a'; ctx.fillRect(1006, WATER_Y - 80, 16, 10); ctx.fillRect(1006, WATER_Y - 58, 16, 10);
  ctx.fillStyle = '#2c3844'; ctx.beginPath();
  ctx.moveTo(1002, WATER_Y - 96); ctx.lineTo(1014, WATER_Y - 110); ctx.lineTo(1026, WATER_Y - 96); ctx.closePath(); ctx.fill();
  if (game.dusk || game.clockMin < 7 * 60) {
    const beam = ctx.createRadialGradient(1014, WATER_Y - 100, 2, 1014, WATER_Y - 100, 130);
    beam.addColorStop(0, 'rgba(255,240,170,0.85)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.arc(1014, WATER_Y - 100, 130, 0, Math.PI * 2); ctx.fill();
  }
  // Water column, bright at the skin and deepening down.
  const sea = ctx.createLinearGradient(0, WATER_Y, 0, FLOOR_Y);
  sea.addColorStop(0, css(mixColor(pal.sea, pal.low, 0.18)));
  sea.addColorStop(0.25, css(pal.sea));
  sea.addColorStop(1, css(pal.deep));
  ctx.fillStyle = sea; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // The sun's reflection: a shimmering path of gold dashes under the sun.
  for (let i = 0; i < 34; i++) {
    const ry = WATER_Y + 6 + i * 9;
    const spread = 26 + i * 7;
    const rx = sunX + Math.sin(i * 12.9 + Math.floor(t * 3) * 1.7) * spread * 0.5;
    const rw = 14 + (i % 4) * 9;
    ctx.fillStyle = `rgba(255,224,150,${0.5 - i * 0.012})`;
    ctx.fillRect(rx - rw / 2, ry, rw, 2.4);
  }
  // Light rays slanting through the harbour water.
  ctx.fillStyle = 'rgba(255,244,190,0.09)';
  for (let i = 0; i < 6; i++) {
    const rx = 360 + i * 165 + Math.sin(t * 0.3 + i) * 14;
    ctx.beginPath(); ctx.moveTo(rx, WATER_Y); ctx.lineTo(rx + 66, WATER_Y); ctx.lineTo(rx + 145, FLOOR_Y); ctx.lineTo(rx + 30, FLOOR_Y); ctx.closePath(); ctx.fill();
  }
  // Caustic sparkle just under the surface.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 40; i++) {
    const cx = 330 + ((i * 97.3 + Math.floor(t * 2) * 13) % 920);
    const cy = WATER_Y + 10 + (i % 6) * 9;
    ctx.fillRect(cx, cy, 8 + (i % 3) * 5, 1.6);
  }
  // Harbour floor + weed.
  ctx.fillStyle = 'rgba(16,34,36,0.9)'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.strokeStyle = 'rgba(70,140,100,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const wx = 350 + i * 68 + Math.sin(i * 7.3) * 12;
    ctx.beginPath(); ctx.moveTo(wx, FLOOR_Y + 8);
    ctx.quadraticCurveTo(wx + Math.sin(t * 1.4 + i) * 8, FLOOR_Y - 22, wx + Math.sin(t + i * 2) * 12, FLOOR_Y - 44);
    ctx.stroke();
  }
  // Ambient fish shadows.
  for (const s of game.shadows) {
    const y = WATER_Y + s.depth * (FLOOR_Y - WATER_Y);
    drawFish(ctx, s.sp, s.x, y, s.size, { flip: s.dir < 0, wag: s.wag, alpha: 0.6, silhouette: true });
  }
  // Surface waves + sun glitter.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let x = 300; x <= W; x += 16) {
      const y = WATER_Y + row * 7 + Math.sin(x * 0.05 + t * 2.2 + row * 1.7) * 2.4;
      if (x === 300) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,180,0.35)';
  for (let i = 0; i < 26; i++) {
    const gx = sunX + Math.sin(i * 12.9 + Math.floor(t * 3)) * 90;
    ctx.fillRect(gx, WATER_Y + 4 + (i % 5) * 6, 12, 2);
  }
  drawPier(game, t);
  drawLineAndLure(game, t);
  // Particles: spray droplets, foam flecks and rising bubbles.
  for (const p of game.particles) {
    const pr = p.r ?? 2.4;
    if (p.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(220,245,255,0.65)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(p.x - pr * 0.3, p.y - pr * 0.3, pr * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'foam') {
      ctx.fillStyle = 'rgba(245,252,255,0.75)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, pr, pr * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(235,250,255,0.9)';
      ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (game.weather.id === 'rain') drawRain(game, t);
  if (game.weather.id === 'fog') { ctx.fillStyle = 'rgba(220,230,235,0.22)'; ctx.fillRect(0, 60, W, WATER_Y + 90); }
  // Cinematic vignette to seat the scene.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(4,14,22,0)');
  vig.addColorStop(1, 'rgba(4,14,22,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  drawHud(game);
  drawLedger(game);
  if (game.state === 'fight' && game.fight) drawFightMeter(game);
  if (game.state === 'aim' || game.state === 'charge') drawAim(game);
  if (game.state === 'bite') {
    const x = game.lure?.x ?? 600;
    text('!', x, WATER_Y - 58 + Math.sin(t * 14) * 4, 46, '#ffd94e', 'center', true);
    text('STRIKE!', x, WATER_Y - 26, 17, '#ffffff', 'center', true);
  }
  if (game.banner) drawBanner(game);
  if (game.messageT > 0 && game.message) {
    panel(W / 2 - 260, H - 64, 520, 40, 0.8);
    text(game.message, W / 2, H - 43, 17, '#f4ecd2', 'center');
  }
  if (game.state === 'title') drawTitle(game);
  if (game.helpOpen) drawHelp(game);
  if (game.state === 'shop') drawShop(game);
  if (game.state === 'dayend') drawDayEnd(game);
  if (game.paused) {
    ctx.fillStyle = 'rgba(4,14,20,0.55)'; ctx.fillRect(0, 0, W, H);
    text('Paused', W / 2, H / 2 - 20, 44, '#f4ecd2', 'center', true);
    text('Esc or P to resume · M to mute', W / 2, H / 2 + 24, 17, '#cfe0e6', 'center');
  }
}

function drawRain(game, t) {
  ctx.strokeStyle = 'rgba(200,225,245,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137.5 + t * 320) % (W + 60)) - 30;
    const y = (i * 89.3 + t * 520) % (WATER_Y + 30);
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
  }
  ctx.stroke();
}

function drawPier(game, t) {
  // Deck planks with grain and worn edges.
  ctx.fillStyle = '#6e4f33'; ctx.fillRect(0, WATER_Y - 14, PIER_X + 26, 14);
  ctx.fillStyle = '#86643f';
  for (let x = 4; x < PIER_X + 20; x += 26) ctx.fillRect(x, WATER_Y - 14, 22, 5);
  ctx.fillStyle = 'rgba(40,26,14,0.5)';
  for (let x = 10; x < PIER_X + 20; x += 26) ctx.fillRect(x, WATER_Y - 8, 14, 1.6);
  ctx.fillStyle = '#54391f';
  for (const px of [36, 130, 224, 300]) ctx.fillRect(px, WATER_Y, 14, 190);
  ctx.fillRect(0, WATER_Y + 74, PIER_X + 10, 8);
  // Rope railing sagging between two posts.
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, WATER_Y - 52);
  ctx.quadraticCurveTo(90, WATER_Y - 38, 168, WATER_Y - 52);
  ctx.stroke();
  ctx.fillStyle = '#4a341e';
  ctx.fillRect(8, WATER_Y - 58, 8, 44); ctx.fillRect(164, WATER_Y - 58, 8, 44);
  // Crates, a barrel and a coil of rope: the working clutter of the pier.
  ctx.fillStyle = '#7a5a36'; ctx.fillRect(96, WATER_Y - 42, 44, 28);
  ctx.strokeStyle = '#4a341e'; ctx.lineWidth = 2; ctx.strokeRect(96, WATER_Y - 42, 44, 28);
  ctx.beginPath(); ctx.moveTo(96, WATER_Y - 28); ctx.lineTo(140, WATER_Y - 28); ctx.stroke();
  ctx.fillStyle = '#5d4326';
  ctx.beginPath(); ctx.ellipse(158, WATER_Y - 16, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(158, WATER_Y - 24, 13, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#a8895c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(258, WATER_Y - 12, 15, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(258, WATER_Y - 15, 11, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
  // Lantern post (glows at dusk when owned, dim otherwise).
  ctx.fillStyle = '#3c2a18'; ctx.fillRect(64, WATER_Y - 118, 7, 104);
  const lit = game.kit.lanternTier > 0 && game.dusk;
  if (lit) {
    const g = ctx.createRadialGradient(67, WATER_Y - 126, 2, 67, WATER_Y - 126, 110);
    g.addColorStop(0, 'rgba(255,214,120,0.9)'); g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(67, WATER_Y - 126, 110, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffd678' : '#8a94a0'; ctx.fillRect(59, WATER_Y - 134, 16, 18);
  ctx.strokeStyle = '#2c1f10'; ctx.lineWidth = 2; ctx.strokeRect(59, WATER_Y - 134, 16, 18);
  // A gull keeping watch from the lantern post.
  ctx.fillStyle = '#eef2f0';
  ctx.beginPath(); ctx.ellipse(74, WATER_Y - 140, 10, 5.5, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(82, WATER_Y - 145, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2a541';
  ctx.beginPath(); ctx.moveTo(85, WATER_Y - 145); ctx.lineTo(91, WATER_Y - 144); ctx.lineTo(85, WATER_Y - 143); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c7d2d6';
  ctx.beginPath(); ctx.ellipse(70, WATER_Y - 141, 7, 3.4, -0.35, 0, Math.PI * 2); ctx.fill();
  // Bucket with the day's catch peeking out.
  ctx.fillStyle = '#a33f31';
  ctx.beginPath(); ctx.moveTo(196, WATER_Y - 14); ctx.lineTo(202, WATER_Y - 44); ctx.lineTo(234, WATER_Y - 44); ctx.lineTo(240, WATER_Y - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0533f'; ctx.fillRect(200, WATER_Y - 46, 36, 5);
  if (game.cooler.length > 0) {
    const last = game.cooler[game.cooler.length - 1];
    drawFish(ctx, speciesById(last.speciesId), 218, WATER_Y - 52, 20, { wag: t * 2, shiny: last.shiny });
  }
  // The angler in a mustard harbour coat, leaning back against the line
  // as tension climbs, rod bent double.
  const tip = game.rodTip();
  const lean = game.state === 'fight' && game.fight ? game.fight.tension * 9 : 0;
  const ax = PIER_X - 52, ay = WATER_Y - 14;
  ctx.lineCap = 'round';
  // Boots and legs.
  ctx.strokeStyle = '#24313d'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(ax - 2, ay); ctx.lineTo(ax - 5 - lean * 0.4, ay - 36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 9, ay); ctx.lineTo(ax + 3 - lean * 0.4, ay - 36); ctx.stroke();
  // Coat.
  ctx.strokeStyle = '#d9a13b'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(ax - 1 - lean * 0.4, ay - 34); ctx.lineTo(ax + 3 - lean, ay - 72); ctx.stroke();
  ctx.strokeStyle = '#b9822c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(ax + 3 - lean, ay - 72); ctx.lineTo(ax - 1 - lean * 0.4, ay - 36); ctx.stroke();
  // Head, cap and scarf.
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(ax + 5 - lean, ay - 84, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b34a3a';
  ctx.beginPath(); ctx.arc(ax + 5 - lean, ay - 88, 10.5, Math.PI, 0); ctx.fill();
  ctx.fillRect(ax - 7 - lean, ay - 89, 30, 4);
  ctx.strokeStyle = '#7fb6c9'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(ax + 2 - lean, ay - 74); ctx.lineTo(ax - 4 - lean, ay - 64); ctx.stroke();
  // Arms to the rod handle.
  ctx.strokeStyle = '#d9a13b'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(ax + 3 - lean, ay - 66); ctx.lineTo(tip.hx, tip.hy); ctx.stroke();
  ctx.strokeStyle = '#c08d2e'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(ax + 2 - lean, ay - 60); ctx.lineTo(tip.hx + 8, tip.hy + 9); ctx.stroke();
  // Rod with line guides, bending under load.
  ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(tip.hx, tip.hy);
  ctx.quadraticCurveTo(tip.hx + Math.cos(tip.rad) * 70, tip.hy - Math.sin(tip.rad) * 70 + tip.bend * 0.4, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c9a24e';
  for (const fr of [0.35, 0.62, 0.86]) {
    const gx = tip.hx + (tip.x - tip.hx) * fr;
    const gy = tip.hy + (tip.y - tip.hy) * fr + Math.sin(fr * Math.PI) * tip.bend * 0.22;
    ctx.beginPath(); ctx.arc(gx, gy, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(tip.hx + 6, tip.hy + 6, 5.5, 0, Math.PI * 2); ctx.fill();
}

function drawLineAndLure(game, t) {
  const tip = game.rodTip();
  if (game.state === 'aim' || game.state === 'charge') {
    ctx.strokeStyle = 'rgba(240,248,250,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 26, tip.y + 30, tip.x + 34, tip.y + 52 + Math.sin(t * 2) * 2);
    ctx.stroke();
    ctx.fillStyle = '#e84e3a'; ctx.beginPath(); ctx.arc(tip.x + 34, tip.y + 54 + Math.sin(t * 2) * 2, 4, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (!game.lure) return;
  const l = game.lure;
  const inWater = game.state === 'wait' || game.state === 'bite' || game.state === 'fight' || game.state === 'caught';
  const lureY = inWater ? WATER_Y + l.depthFrac * (FLOOR_Y - WATER_Y) : l.y;
  const tension = game.state === 'fight' && game.fight ? game.fight.tension : 0.15;
  const sag = lerp(90, 6, tension);
  ctx.strokeStyle = 'rgba(245,250,252,0.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + l.x) / 2, Math.min(tip.y, lureY) + sag, l.x, inWater ? WATER_Y + 2 : l.y);
  ctx.stroke();
  if (inWater) {
    // Bobber.
    const dip = game.state === 'bite' ? 7 : Math.sin((l.bob ?? 0) * 2) * 2.4;
    ctx.fillStyle = '#e84e3a'; ctx.beginPath(); ctx.arc(l.x, WATER_Y + dip, 6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f4ecd2'; ctx.beginPath(); ctx.arc(l.x, WATER_Y + dip, 6, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(l.x, WATER_Y + 3, 15 + Math.sin(t * 3) * 3, 4, 0, 0, Math.PI * 2); ctx.stroke();
    // Underwater line + lure.
    ctx.strokeStyle = 'rgba(230,244,250,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(l.x, WATER_Y + dip); ctx.lineTo(l.x - 4, lureY); ctx.stroke();
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(l.x - 4, lureY, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#e84e3a'; ctx.beginPath(); ctx.arc(l.x, l.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(l.x - l.vx * 0.16, l.y - l.vy * 0.16, l.x, l.y); ctx.stroke();
  }
  // The hooked fish, drawn large enough to own the frame: it grows with
  // weight, arcs nose-up through its leaps trailing spray, and carries a
  // rarity aura plus a name tag so the prize reads instantly.
  if (game.state === 'fight' && game.fight) {
    const f = game.fight;
    const sp = speciesById(f.fish.speciesId);
    const fx = PIER_X + f.dist;
    const leapPhase = f.leapT > 0 ? (0.55 - f.leapT) / 0.55 : 0;
    const leapLift = f.leapT > 0 ? Math.sin(leapPhase * Math.PI) * 118 : 0;
    const fy = WATER_Y + f.depthFrac * (FLOOR_Y - WATER_Y) - leapLift;
    const size = clamp(52 + f.fish.kg * 3.4, 52, 164);
    const leapAngle = f.leapT > 0 ? (leapPhase - 0.5) * 1.5 : Math.sin(t * 2.4) * 0.06;
    // Foam collar where the fish breaks the surface.
    if (fy < WATER_Y + 26) {
      ctx.fillStyle = 'rgba(245,252,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(fx, WATER_Y + 3, size * sp.len * 0.52, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(245,252,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(fx, WATER_Y + 4, size * sp.len * 0.78, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const rarityGlow = f.fish.rarity === 'legendary' ? 'rgba(255,205,80,0.55)'
      : f.fish.rarity === 'epic' ? 'rgba(176,127,232,0.5)'
      : f.fish.rarity === 'rare' ? 'rgba(90,167,232,0.4)' : null;
    drawFish(ctx, sp, fx, fy, size, {
      flip: true, wag: t * 3.4, shiny: f.fish.shiny,
      angle: leapAngle, glow: f.fish.shiny ? 'rgba(255,240,160,0.55)' : rarityGlow,
    });
    ctx.strokeStyle = 'rgba(230,244,250,0.7)';
    ctx.beginPath(); ctx.moveTo(l.x - 4, lureY); ctx.lineTo(fx - size * sp.len * 0.46, fy); ctx.stroke();
    // Name tag riding above the fish.
    const tag = `${f.fish.name} · ${formatKg(f.fish.kg)}`;
    ctx.font = '700 17px Georgia, serif';
    const tagW = ctx.measureText(tag).width + 26;
    const tagX = clamp(fx - tagW / 2, 330, 950 - tagW);
    const tagY = Math.max(74, fy - size * sp.girth * 0.75 - 34);
    panel(tagX, tagY, tagW, 30, 0.82);
    text(tag, tagX + tagW / 2, tagY + 16, 16, rarityOf(f.fish.rarity).color, 'center', true);
  }
}

function drawHud(game) {
  panel(10, 10, 944, 52, 0.82);
  text('TIDELEDGER', 24, 37, 15, '#f2c14e', 'left', true);
  text(`Day ${game.day}`, 150, 37, 19, '#f4ecd2', 'left', true);
  text(game.clockLabel, 222, 37, 19, '#ffffff', 'left', true);
  text(game.weather.label, 300, 37, 16, '#cfe0e6');
  text(`Coins ${game.coins}`, 392, 37, 18, '#ffd94e', 'left', true);
  text(`Caught ${game.dayCaught}`, 532, 37, 18, '#ffffff', 'left', true);
  text(`Cooler ${game.cooler.length}/${game.kit.capacity}`, 656, 37, 16, '#cfe0e6');
  if (game.streak > 1) text(`Streak ×${game.streak}`, 778, 37, 17, '#ffb35c', 'left', true);
  text(sound.muted ? 'Muted (M)' : 'Sound (M)', 938, 37, 13, '#9fb8c2', 'right');
  // Day progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(222, 52, 140, 4);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(222, 52, 140 * clamp(game.dayT / DAY_SECONDS, 0, 1), 4);
}

function drawLedger(game) {
  const x = 966, y = 10, w = 304;
  panel(x, y, w, 396, 0.88);
  text('DAY LEDGER', x + 16, y + 24, 17, '#f2c14e', 'left', true);
  text(`Day ${game.day} · ${game.clockLabel}`, x + w - 16, y + 24, 13, '#9fb8c2', 'right');
  ctx.strokeStyle = 'rgba(190,220,230,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 14, y + 40); ctx.lineTo(x + w - 14, y + 40); ctx.stroke();
  text(`Catches today: ${game.dayCaught}`, x + 16, y + 60, 16, '#ffffff');
  text(`Sold today: ${game.dayEarned} coins`, x + 16, y + 84, 16, '#ffd94e');
  const coolerValue = game.cooler.reduce((s, c) => s + c.value, 0);
  text(`In cooler: ${game.cooler.length} fish · ${coolerValue} coins`, x + 16, y + 108, 15, '#cfe0e6');
  text(`Species found: ${game.discovered.size}/${SPECIES.length}`, x + 16, y + 132, 15, '#cfe0e6');
  if (game.dayBest) {
    text(`Best today: ${game.dayBest.name} ${formatKg(game.dayBest.kg)}`, x + 16, y + 156, 14, rarityOf(game.dayBest.rarity).color);
  }
  text('RECENT CATCHES', x + 16, y + 186, 13, '#f2c14e', 'left', true);
  const recent = game.cooler.slice(-6).reverse();
  if (recent.length === 0) text('— the cooler is empty —', x + 16, y + 210, 14, '#8fa5b0');
  recent.forEach((c, i) => {
    const ry = y + 210 + i * 27;
    drawFish(ctx, speciesById(c.speciesId), x + 30, ry, 12, { shiny: c.shiny });
    text(`${c.name}${c.shiny ? ' ✦' : ''}`, x + 52, ry, 14, rarityOf(c.rarity).color);
    text(`${formatKg(c.kg)} · ${c.value}c`, x + w - 16, ry, 13, '#eef6f8', 'right');
  });
  button(game, x + 16, y + 340, 128, 38, 'Sell (S)', () => { game.sellAll(); });
  button(game, x + 160, y + 340, 128, 38, 'Shop', () => { game.state = 'shop'; sound.click(); });
}

function drawAim(game) {
  const tip = game.rodTip();
  const power = game.state === 'charge' ? game.power : 0.35;
  const rad = (game.angle * Math.PI) / 180;
  const speed = (300 + power * 430) * game.kit.castPower;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.setLineDash([5, 6]); ctx.lineWidth = 1.6;
  ctx.beginPath();
  let px = tip.x, py = tip.y, vx = Math.cos(rad) * speed, vy = -Math.sin(rad) * speed;
  ctx.moveTo(px, py);
  for (let i = 0; i < 60; i++) {
    vy += 620 * 0.05; px += vx * 0.05; py += vy * 0.05;
    ctx.lineTo(px, py);
    if (py >= WATER_Y) break;
  }
  ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,217,78,0.8)';
  ctx.beginPath(); ctx.ellipse(px, WATER_Y + 3, 18, 5, 0, 0, Math.PI * 2); ctx.stroke();
  if (game.state === 'charge') {
    panel(PIER_X + 60, H - 96, 300, 44, 0.85);
    text('POWER', PIER_X + 76, H - 74, 14, '#f2c14e', 'left', true);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(PIER_X + 140, H - 82, 200, 14);
    ctx.fillStyle = game.power > 0.85 ? '#e84e3a' : '#7fd08a';
    ctx.fillRect(PIER_X + 140, H - 82, 200 * game.power, 14);
  } else {
    text('A/D aim · hold Space to cast · S shop', PIER_X + 200, H - 30, 15, 'rgba(238,246,248,0.85)', 'center');
  }
}

function drawFightMeter(game) {
  const f = game.fight;
  const x = 356, y = H - 104, w = 560;
  panel(x, y, w, 88, 0.9);
  text(`${f.fish.name} · ${formatKg(f.fish.kg)}`, x + 16, y + 20, 17, rarityOf(f.fish.rarity).color, 'left', true);
  text(f.surging ? 'SURGE — ease off!' : 'Hold Space / mouse to reel', x + w - 16, y + 20, 14, f.surging ? '#ff8a6a' : '#cfe0e6', 'right', f.surging);
  text('TENSION', x + 16, y + 46, 12, '#9fb8c2', 'left', true);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 92, y + 38, w - 120, 15);
  // Danger zone at the top of the bar, where the line is about to go.
  ctx.fillStyle = 'rgba(232,78,58,0.35)';
  ctx.fillRect(x + 92 + (w - 120) * 0.85, y + 38, (w - 120) * 0.15, 15);
  ctx.fillStyle = f.tension > 0.85 ? '#e84e3a' : f.tension > 0.6 ? '#f2c14e' : '#7fd08a';
  ctx.fillRect(x + 92, y + 38, (w - 120) * f.tension, 15);
  text('STAMINA', x + 16, y + 70, 12, '#9fb8c2', 'left', true);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 92, y + 62, w - 120, 11);
  ctx.fillStyle = '#5aa7e8'; ctx.fillRect(x + 92, y + 62, (w - 120) * clamp(f.staminaLeft / f.fish.stamina, 0, 1), 11);
  text(`Distance ${Math.round(f.dist)}`, x + w - 16, y + 70, 13, '#eef6f8', 'right');
}

function drawBanner(game) {
  const b = game.banner;
  const x = W / 2 - 290, y = 112, w = 580, h = 162;
  panel(x, y, w, h, 0.94);
  if (b.kind === 'catch' && b.fish) {
    const sp = speciesById(b.fish.speciesId);
    const r = rarityOf(b.fish.rarity);
    // Rarity rim around the banner so a prize catch glows its tier.
    ctx.strokeStyle = r.color; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
    text(b.fish.shiny ? '✦ SHINY CATCH! ✦' : 'CAUGHT!', W / 2, y + 28, 22, '#f2c14e', 'center', true);
    const glow = b.fish.rarity === 'legendary' ? 'rgba(255,205,80,0.6)'
      : b.fish.rarity === 'epic' ? 'rgba(176,127,232,0.5)'
      : b.fish.rarity === 'rare' ? 'rgba(90,167,232,0.4)' : null;
    drawFish(ctx, sp, W / 2 - 168, y + 90, 66, { shiny: b.fish.shiny, wag: game.animT * 2, glow });
    text(b.fish.name, W / 2 + 24, y + 66, 29, r.color, 'left', true);
    text(`${r.label} · ${formatKg(b.fish.kg)} · ${b.fish.value} coins`, W / 2 + 24, y + 98, 17, '#eef6f8', 'left');
    text(sp.blurb, W / 2 + 24, y + 124, 13, '#9fb8c2', 'left');
    text(`Catch #${game.dayCaught} today`, W / 2, y + h - 15, 13, '#cfe0e6', 'center');
  } else {
    text(b.text ?? '', W / 2, y + h / 2, 26, '#ffb35c', 'center', true);
  }
}

function drawTitle(game) {
  ctx.fillStyle = 'rgba(4,16,24,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 330, 120, 660, 420, 0.92);
  text('TIDELEDGER', W / 2, 196, 58, '#f4ecd2', 'center', true);
  text('Fish the harbour. Mind the line. Balance the ledger.', W / 2, 242, 18, '#cfe0e6', 'center');
  drawFish(ctx, speciesById('koi'), W / 2 - 140, 302, 54, { wag: game.animT * 2 });
  drawFish(ctx, speciesById('marlin'), W / 2 + 130, 302, 52, { flip: true, wag: game.animT * 2 + 2, glow: 'rgba(176,127,232,0.45)' });
  button(game, W / 2 - 130, 356, 260, 52, '▶  Play', () => { game.state = 'aim'; sound.ensure(); sound.startAmbience(); }, { size: 22 });
  button(game, W / 2 - 130, 422, 260, 46, 'How to play', () => { game.helpOpen = true; sound.click(); });
  text('17 species · dawn to dusk · one ledger', W / 2, 506, 14, '#9fb8c2', 'center');
}

function drawHelp(game) {
  ctx.fillStyle = 'rgba(4,16,24,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 380, 90, 760, 520, 0.95);
  text('HOW TO PLAY', W / 2, 132, 30, '#f2c14e', 'center', true);
  const lines = [
    ['Aim & cast', 'A/D or ←/→ set the angle. Hold Space (or mouse) to charge, release to cast. Longer casts reach deeper, rarer water.'],
    ['Strike', 'Watch the bobber. On the "!" and chime, press Space / Enter / click within the window to hook.'],
    ['Fight', 'Hold to reel: tension climbs. Release to cool the line. Full tension too long snaps it; a slack line lets the fish shake free. Ease off during surges.'],
    ['Ledger & shop', 'Catches fill the cooler. Press S (or Shop) to sell and upgrade rod, line, bait, lure, lantern and cooler.'],
    ['The day', 'Fish from 05:30 to 20:00. Weather shifts bite odds; a lantern wakes rare dusk fish. Earn a grade, then fish a richer tomorrow.'],
    ['Keys', 'Space cast/reel/strike · A/D aim · S shop · R reel in · Esc/P pause · M mute · H help'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 182 + i * 62;
    text(head, W / 2 - 350, y, 17, '#f4ecd2', 'left', true);
    ctx.font = "14px Georgia, serif"; ctx.textAlign = 'left'; ctx.fillStyle = '#cfe0e6';
    wrapText(body, W / 2 - 350, y + 22, 700, 17);
  });
  button(game, W / 2 - 90, 548, 180, 44, 'Close (H)', () => { game.helpOpen = false; });
}

function wrapText(str, x, y, maxW, lh) {
  const words = str.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxW && line) { ctx.fillText(line, x, cy); line = word; cy += lh; }
    else line = testLine;
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawShop(game) {
  ctx.fillStyle = 'rgba(4,16,24,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(150, 66, 980, 586, 0.96);
  text('HARBOUR SHOP', 186, 112, 30, '#f2c14e', 'left', true);
  text(`Coins ${game.coins}`, 1094, 112, 20, '#ffd94e', 'right', true);
  const coolerValue = game.cooler.reduce((s, c) => s + c.value, 0);
  text(`Cooler: ${game.cooler.length} fish worth ${coolerValue} coins`, 186, 142, 15, '#cfe0e6');
  button(game, 856, 126, 238, 42, 'Sell all fish', () => game.sellAll(), { disabled: game.cooler.length === 0 });
  UPGRADES.forEach((up, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 186 + col * 484, y = 186 + row * 138;
    const tier = game.upgrades[up.id];
    const cost = nextTierCost(game.upgrades, up.id);
    panel(x, y, 460, 122, 0.7);
    text(up.name, x + 16, y + 24, 19, '#f4ecd2', 'left', true);
    text(up.tiers[tier].label, x + 16, y + 50, 15, '#7fd08a');
    text(up.blurb, x + 16, y + 74, 13, '#9fb8c2');
    for (let p = 0; p < up.tiers.length; p++) {
      ctx.fillStyle = p <= tier ? '#f2c14e' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x + 22 + p * 20, y + 100, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (cost === null) text('MAX', x + 444, y + 92, 16, '#f2c14e', 'right', true);
    else button(game, x + 308, y + 70, 136, 40, `Buy · ${cost}c`, () => game.buy(up.id), { disabled: game.coins < cost, size: 15 });
  });
  button(game, 540, 596, 200, 44, 'Back to pier (S)', () => { game.state = 'aim'; sound.click(); });
}

function drawDayEnd(game) {
  ctx.fillStyle = 'rgba(4,16,24,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 320, 110, 640, 470, 0.96);
  text(`DAY ${game.day} — LEDGER CLOSED`, W / 2, 160, 28, '#f2c14e', 'center', true);
  const grade = dayGrade(game.dayEarned, game.dayCaught, game.dayBest?.value ?? 0);
  text(grade, W / 2, 252, 96, grade === 'S' ? '#ffd94e' : '#f4ecd2', 'center', true);
  text(`Catches: ${game.dayCaught}   ·   Earned: ${game.dayEarned} coins   ·   Best streak: ×${game.bestStreak}`, W / 2, 330, 17, '#eef6f8', 'center');
  if (game.dayBest) {
    drawFish(ctx, speciesById(game.dayBest.speciesId), W / 2 - 170, 386, 34, { shiny: game.dayBest.shiny });
    text(`Best fish: ${game.dayBest.name} — ${formatKg(game.dayBest.kg)} (${game.dayBest.value}c)`, W / 2 - 90, 386, 17, rarityOf(game.dayBest.rarity).color, 'left');
  }
  text(`Species discovered: ${game.discovered.size}/${SPECIES.length} · Lifetime catches: ${game.totalCaught}`, W / 2, 430, 15, '#cfe0e6', 'center');
  if (game.cooler.length > 0) {
    const v = game.cooler.reduce((s, c) => s + c.value, 0);
    button(game, W / 2 - 230, 470, 220, 46, `Sell cooler (${v}c)`, () => game.sellAll());
  }
  button(game, W / 2 + 10, 470, 220, 46, `Start day ${game.day + 1}`, () => game.nextDay());
}

// ---- input & loop ----
const game = new Game();

function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return { x: ((evt.clientX - r.left) / r.width) * W, y: ((evt.clientY - r.top) / r.height) * H };
}

canvas.addEventListener('pointermove', (e) => { const p = canvasPos(e); game.pointer.x = p.x; game.pointer.y = p.y; });
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e); game.pointer.x = p.x; game.pointer.y = p.y;
  sound.ensure(); sound.startAmbience();
  for (const b of game.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  }
  game.pointer.down = true;
  if (game.state === 'bite') game.strike();
});
window.addEventListener('pointerup', () => { game.pointer.down = false; });

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === ' ') e.preventDefault();
  sound.ensure();
  if (key === 'm') { sound.toggleMute(); sound.syncMute(); return; }
  if (key === 'h') { game.helpOpen = !game.helpOpen; return; }
  if (key === 'escape' || key === 'p') {
    if (game.state === 'shop') game.state = 'aim';
    else if (game.helpOpen) game.helpOpen = false;
    else game.paused = !game.paused;
    return;
  }
  if (game.state === 'title') {
    if (key === 'enter' || key === ' ') { game.state = 'aim'; sound.startAmbience(); }
    return;
  }
  if (key === 's') { game.state = game.state === 'shop' ? 'aim' : 'shop'; return; }
  if (game.state === 'shop' || game.state === 'dayend' || game.paused) return;
  if ((key === ' ' || key === 'enter') && game.state === 'bite') { game.strike(); return; }
  game.keys.add(key);
});
window.addEventListener('keyup', (e) => { game.keys.delete(e.key.toLowerCase()); });

let lastMs = null;
function frame(ms) {
  if (lastMs === null) lastMs = ms;
  const dt = Math.min(0.05, (ms - lastMs) / 1000);
  lastMs = ms;
  game.update(dt);
  render(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
