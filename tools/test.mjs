// Tideledger logic tests — run with: node tools/test.mjs
import { Rng, hashSeed } from '../game/src/rng.js';
import { SPECIES, RARITIES, rollSpecies, rollFish } from '../game/src/fish.js';
import { freshUpgrades, paramsFromUpgrades, nextTierCost, sellCatch, dayGrade } from '../game/src/econ.js';

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
}

// Fish table: at least 14 species, every one worth coins, valid ranges.
check('species count >= 14', SPECIES.length >= 14);
check('every species has positive base value', SPECIES.every((s) => s.base > 0));
check('every species weight range is ordered', SPECIES.every((s) => s.kg[0] > 0 && s.kg[1] > s.kg[0]));
check('every species depth band inside 0..1', SPECIES.every((s) => s.depth[0] >= 0 && s.depth[1] <= 1 && s.depth[1] > s.depth[0]));
check('all five rarities present', RARITIES.every((r) => SPECIES.some((s) => s.rarity === r.id)));
check('species ids unique', new Set(SPECIES.map((s) => s.id)).size === SPECIES.length);

// Seeded RNG: same seed -> same sequence; different seed -> different.
const a = new Rng(42), b = new Rng(42), c = new Rng(43);
const seqA = Array.from({ length: 20 }, () => a.float());
const seqB = Array.from({ length: 20 }, () => b.float());
const seqC = Array.from({ length: 20 }, () => c.float());
check('same seed reproduces sequence', JSON.stringify(seqA) === JSON.stringify(seqB));
check('different seed diverges', JSON.stringify(seqA) !== JSON.stringify(seqC));
check('hashSeed stable', hashSeed('tideledger') === hashSeed('tideledger'));

// Catch rolling: deterministic per seed, weights inside species range.
const r1 = new Rng(7), r2 = new Rng(7);
const rolls1 = Array.from({ length: 50 }, () => rollFish(r1, rollSpecies(r1, { depthFrac: 0.4, weather: 'rain' })));
const rolls2 = Array.from({ length: 50 }, () => rollFish(r2, rollSpecies(r2, { depthFrac: 0.4, weather: 'rain' })));
check('catch rolls deterministic', JSON.stringify(rolls1) === JSON.stringify(rolls2));
check('rolled weights within species range', rolls1.every((f) => {
  const sp = SPECIES.find((s) => s.id === f.speciesId);
  return f.kg >= sp.kg[0] - 0.01 && f.kg <= sp.kg[1] + 0.01 && f.value > 0 && f.stamina > 0;
}));
const boosted = new Rng(99);
let rarePlus = 0;
for (let i = 0; i < 400; i++) {
  const sp = rollSpecies(boosted, { depthFrac: 0.5, weather: 'clear', rarityBoost: 4 });
  if (sp.rarity !== 'common') rarePlus++;
}
check('rarity boost raises non-common share', rarePlus > 120);

// Economy: selling sums values and counts rarities.
const sold = sellCatch(rolls1);
check('sell total equals sum of values', sold.coins === rolls1.reduce((s, f) => s + f.value, 0));
check('sell count matches', sold.count === rolls1.length);
check('empty sell is zero', sellCatch([]).coins === 0);

// Upgrades change mechanics parameters monotonically.
const base = paramsFromUpgrades(freshUpgrades());
const maxed = paramsFromUpgrades({ rod: 3, line: 3, bait: 3, lure: 3, lantern: 2, cooler: 3 });
check('rod raises cast power & depth', maxed.castPower > base.castPower && maxed.maxDepth > base.maxDepth);
check('line raises tension grace', maxed.tensionGrace > base.tensionGrace && maxed.tensionRate < base.tensionRate);
check('bait raises rarity boost', maxed.rarityBoost > base.rarityBoost);
check('lure speeds bites & widens window', maxed.biteSpeed > base.biteSpeed && maxed.biteWindow > base.biteWindow);
check('cooler raises capacity', maxed.capacity > base.capacity);
check('next tier cost null at max', nextTierCost({ rod: 3 }, 'rod') === null);
check('next tier cost positive below max', nextTierCost(freshUpgrades(), 'rod') > 0);

// Day grading ladder.
check('grade S for a huge day', dayGrade(500, 12, 300) === 'S');
check('grade D for an empty day', dayGrade(0, 0, 0) === 'D');
check('grades ordered', dayGrade(300, 8, 100) === 'A' && dayGrade(160, 5, 40) === 'B');

// Fight state machine, simulated with the same rules as the game loop:
// reeling in bursts lands the fish; holding flat-out snaps; never reeling
// lets it escape. Mirrors updateFight's constants.
function simulateFight(strategy) {
  const rng = new Rng(1234);
  const fish = rollFish(rng, SPECIES.find((s) => s.id === 'pike'));
  let dist = 420, tension = 0.3, stamina = fish.stamina, over = 0, slack = 0, surgeT = 1.5, surging = false;
  const dt = 1 / 60, kit = paramsFromUpgrades(freshUpgrades());
  for (let t = 0; t < 180; t += dt) {
    surgeT -= dt;
    if (surgeT <= 0) { surging = !surging; surgeT = surging ? rng.range(0.7, 1.6) : rng.range(1.4, 3.2); }
    const holding = strategy(t, tension, surging);
    if (holding) {
      tension += dt * 0.34 * (surging ? 2.15 : 1) * kit.tensionRate * (1 + fish.kg / 90);
      stamina -= dt * (tension > 0.25 && tension < 0.85 ? 15 : 7);
      dist -= dt * (stamina > 0 ? 46 : 92) * (surging ? 0.35 : 1);
    } else {
      tension -= dt * 0.5;
      if (surging) dist += dt * 34;
      stamina = Math.min(fish.stamina, stamina + dt * 2.2);
    }
    tension = Math.max(0, Math.min(1, tension));
    dist = Math.max(24, Math.min(920, dist));
    over = tension >= 0.999 ? over + dt : Math.max(0, over - dt * 2);
    slack = tension <= 0.07 ? slack + dt : Math.max(0, slack - dt * 2);
    if (over > kit.tensionGrace) return 'snap';
    if (slack > 2.6) return 'escape';
    if (dist <= 30) return 'landed';
  }
  return 'timeout';
}
check('burst reeling lands the fish', simulateFight((t, tension, surging) => !surging && tension < 0.8) === 'landed');
check('holding flat-out snaps the line', simulateFight(() => true) === 'snap');
check('never reeling lets it escape', simulateFight(() => false) === 'escape');

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} FAILURE(S)`);
process.exitCode = failures === 0 ? 0 : 1;
