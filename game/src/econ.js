// Economy for Tideledger: the harbour shop, upgrade parameters, selling and
// day grading. DOM-free so tools/test.mjs can verify the maths in Node.
export const UPGRADES = [
  { id: 'rod', name: 'Rod', icon: 'rod', blurb: 'Longer casts reach deeper water.', tiers: [
    { label: 'Bamboo Rod', cost: 0 }, { label: 'Split-Cane Rod', cost: 40 },
    { label: 'Carbon Rod', cost: 110 }, { label: 'Tideglass Rod', cost: 260 } ] },
  { id: 'line', name: 'Line', icon: 'line', blurb: 'Stronger line tolerates more tension.', tiers: [
    { label: 'Twine', cost: 0 }, { label: 'Braided Line', cost: 35 },
    { label: 'Steel Leader', cost: 95 }, { label: 'Kelp-Silk Line', cost: 220 } ] },
  { id: 'bait', name: 'Bait', icon: 'bait', blurb: 'Richer bait draws rarer fish.', tiers: [
    { label: 'Bread Crust', cost: 0 }, { label: 'Worm Tin', cost: 30 },
    { label: 'Shrimp Pail', cost: 85 }, { label: 'Moonmoth Bait', cost: 200 } ] },
  { id: 'lure', name: 'Lure', icon: 'lure', blurb: 'A flashing lure speeds up bites.', tiers: [
    { label: 'Plain Hook', cost: 0 }, { label: 'Copper Spoon', cost: 45 },
    { label: 'Prism Lure', cost: 120 }, { label: 'Singing Lure', cost: 280 } ] },
  { id: 'lantern', name: 'Lantern', icon: 'lantern', blurb: 'Dusk light wakes rare night fish.', tiers: [
    { label: 'No Lantern', cost: 0 }, { label: 'Oil Lantern', cost: 60 },
    { label: 'Harbour Lantern', cost: 150 } ] },
  { id: 'cooler', name: 'Cooler', icon: 'cooler', blurb: 'Hold more fish before selling.', tiers: [
    { label: 'Bucket (6)', cost: 0 }, { label: 'Cooler (10)', cost: 50 },
    { label: 'Ice Chest (16)', cost: 140 }, { label: 'Cold Store (24)', cost: 300 } ] },
];

export function freshUpgrades() {
  const u = {};
  for (const up of UPGRADES) u[up.id] = 0;
  return u;
}

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id) ?? UPGRADES[0];
}

export function nextTierCost(upgrades, id) {
  const up = upgradeById(id);
  const tier = upgrades[id] ?? 0;
  return tier + 1 < up.tiers.length ? up.tiers[tier + 1].cost : null;
}

// Translate owned tiers into the numbers the fishing mechanics consume.
export function paramsFromUpgrades(upgrades) {
  const rod = upgrades.rod ?? 0;
  const line = upgrades.line ?? 0;
  const bait = upgrades.bait ?? 0;
  const lure = upgrades.lure ?? 0;
  const lantern = upgrades.lantern ?? 0;
  const cooler = upgrades.cooler ?? 0;
  return {
    castPower: 1 + rod * 0.22,          // multiplies cast distance
    maxDepth: 0.55 + rod * 0.15,        // deepest reachable fraction
    tensionGrace: 0.55 + line * 0.35,   // seconds at full tension before snap
    tensionRate: 1 - line * 0.12,       // tension build multiplier
    rarityBoost: 1 + bait * 0.45,
    shinyChance: 0.02 + bait * 0.008,
    biteSpeed: 1 + lure * 0.3,          // bite wait divisor
    biteWindow: 0.85 + lure * 0.12,     // seconds to strike
    lanternTier: lantern,
    capacity: [6, 10, 16, 24][cooler] ?? 6,
  };
}

// Sell a list of caught fish; returns the coin total and per-rarity counts.
export function sellCatch(catches) {
  let coins = 0;
  const byRarity = {};
  for (const c of catches) {
    coins += c.value;
    byRarity[c.rarity] = (byRarity[c.rarity] ?? 0) + 1;
  }
  return { coins, count: catches.length, byRarity };
}

export function dayGrade(earned, catches, bestValue) {
  const score = earned + catches * 4 + bestValue * 0.5;
  if (score >= 420) return 'S';
  if (score >= 260) return 'A';
  if (score >= 150) return 'B';
  if (score >= 70) return 'C';
  return 'D';
}
