// Fish catalogue for Tideledger. DOM-free so tools/test.mjs can import it.
// Each species carries its own silhouette recipe (body proportions, fin and
// pattern style, palette) so the renderer paints recognisably different fish
// from data alone. Depth bands are fractions of the water column (0 surface,
// 1 floor); weather affinities bias bite odds.
export const RARITIES = [
  { id: 'common', label: 'Common', color: '#b8c4cc', weight: 100 },
  { id: 'uncommon', label: 'Uncommon', color: '#7fd08a', weight: 55 },
  { id: 'rare', label: 'Rare', color: '#5aa7e8', weight: 24 },
  { id: 'epic', label: 'Epic', color: '#b07fe8', weight: 9 },
  { id: 'legendary', label: 'Legendary', color: '#f2c14e', weight: 2.6 },
];

export const SPECIES = [
  { id: 'sprat', name: 'Harbour Sprat', rarity: 'common', kg: [0.05, 0.4], base: 3, depth: [0.05, 0.3], weather: ['clear', 'wind'], surge: 'steady', len: 0.7, girth: 0.32, tail: 'fork', pattern: 'plain', colors: ['#c9d6dd', '#8fa5b0', '#5f7684'], blurb: 'Silver flicker of the shallows.' },
  { id: 'perch', name: 'Dock Perch', rarity: 'common', kg: [0.2, 1.1], base: 6, depth: [0.15, 0.45], weather: ['clear', 'rain'], surge: 'steady', len: 0.9, girth: 0.45, tail: 'round', pattern: 'stripes', colors: ['#a8b86a', '#7d9048', '#4c5e2a'], blurb: 'Striped bully under the planks.' },
  { id: 'mullet', name: 'Grey Mullet', rarity: 'common', kg: [0.4, 2.2], base: 8, depth: [0.1, 0.4], weather: ['clear', 'fog'], surge: 'dart', len: 1.0, girth: 0.38, tail: 'fork', pattern: 'plain', colors: ['#b9c2c6', '#8b979c', '#5d6a6e'], blurb: 'Mouths at the surface film.' },
  { id: 'bream', name: 'Lantern Bream', rarity: 'common', kg: [0.3, 1.8], base: 9, depth: [0.3, 0.6], weather: ['rain', 'fog'], surge: 'steady', len: 0.9, girth: 0.55, tail: 'round', pattern: 'spots', colors: ['#d8c98a', '#b3a05e', '#7a6c3a'], blurb: 'Deep-bodied and unhurried.' },
  { id: 'sardine', name: 'Glass Sardine', rarity: 'uncommon', kg: [0.08, 0.5], base: 11, depth: [0.05, 0.25], weather: ['wind', 'clear'], surge: 'dart', len: 0.75, girth: 0.28, tail: 'fork', pattern: 'plain', colors: ['#dceef2', '#a9cdd6', '#6f9aa8'], blurb: 'Almost transparent in sun.' },
  { id: 'trout', name: 'Copper Trout', rarity: 'uncommon', kg: [0.5, 3.0], base: 16, depth: [0.25, 0.55], weather: ['rain', 'clear'], surge: 'leap', len: 1.05, girth: 0.4, tail: 'square', pattern: 'spots', colors: ['#d99a5b', '#b06f36', '#6e3f1c'], blurb: 'Leaps clean out of the water.' },
  { id: 'mackerel', name: 'Arrow Mackerel', rarity: 'uncommon', kg: [0.4, 2.4], base: 15, depth: [0.2, 0.5], weather: ['wind'], surge: 'dart', len: 1.15, girth: 0.34, tail: 'fork', pattern: 'stripes', colors: ['#7fb6c9', '#4f8ba3', '#2c5a6e'], blurb: 'Built like a thrown knife.' },
  { id: 'catfish', name: 'Mud Catfish', rarity: 'uncommon', kg: [1.0, 6.0], base: 19, depth: [0.7, 1.0], weather: ['rain', 'fog'], surge: 'plod', len: 1.1, girth: 0.5, tail: 'round', pattern: 'plain', colors: ['#8a7a68', '#665747', '#40362c'], blurb: 'Whiskers comb the bottom mud.' },
  { id: 'pike', name: 'Reed Pike', rarity: 'rare', kg: [1.2, 7.5], base: 34, depth: [0.3, 0.65], weather: ['fog', 'rain'], surge: 'lunge', len: 1.35, girth: 0.33, tail: 'square', pattern: 'spots', colors: ['#7d9b5e', '#56703c', '#33491f'], blurb: 'An ambush with teeth.' },
  { id: 'koi', name: 'Ember Koi', rarity: 'rare', kg: [0.8, 5.0], base: 42, depth: [0.2, 0.5], weather: ['clear'], surge: 'steady', len: 1.0, girth: 0.46, tail: 'flow', pattern: 'patch', colors: ['#f0e6d8', '#e8834a', '#b34a24'], blurb: 'A drifting ember, prized alive.' },
  { id: 'eel', name: 'Ribbon Eel', rarity: 'rare', kg: [0.6, 4.2], base: 38, depth: [0.6, 0.95], weather: ['fog', 'rain'], surge: 'coil', len: 1.6, girth: 0.2, tail: 'point', pattern: 'bands', colors: ['#5e7fa6', '#3c5a80', '#22384f'], blurb: 'Ties itself in knots on the line.' },
  { id: 'sturgeon', name: 'Old Sturgeon', rarity: 'rare', kg: [4.0, 18.0], base: 55, depth: [0.75, 1.0], weather: ['clear', 'fog'], surge: 'plod', len: 1.5, girth: 0.42, tail: 'shark', pattern: 'plain', colors: ['#9aa3a8', '#6e787e', '#454f55'], blurb: 'Older than the pier itself.' },
  { id: 'marlin', name: 'Dawn Marlin', rarity: 'epic', kg: [8.0, 32.0], base: 110, depth: [0.15, 0.45], weather: ['clear', 'wind'], surge: 'leap', len: 1.7, girth: 0.36, tail: 'fork', pattern: 'stripes', colors: ['#5a7fd6', '#33519e', '#1c2f5e'], blurb: 'A spear that hunts the sunrise.' },
  { id: 'angler', name: 'Gloam Angler', rarity: 'epic', kg: [2.0, 9.0], base: 96, depth: [0.85, 1.0], weather: ['fog', 'rain'], surge: 'lunge', len: 1.0, girth: 0.62, tail: 'round', pattern: 'spots', colors: ['#4a4460', '#2f2b42', '#171424'], blurb: 'Carries its own lantern down.' },
  { id: 'turtle', name: 'Ledger Turtle', rarity: 'epic', kg: [3.0, 12.0], base: 88, depth: [0.4, 0.8], weather: ['clear'], surge: 'plod', len: 1.0, girth: 0.8, tail: 'point', pattern: 'patch', colors: ['#7fae7a', '#527a4e', '#2f4d2c'], blurb: 'Every shell scute a coin. (Released after weighing.)' },
  { id: 'leviathan', name: 'Tide Leviathan', rarity: 'legendary', kg: [25.0, 80.0], base: 320, depth: [0.5, 0.9], weather: ['rain', 'wind'], surge: 'surge', len: 2.0, girth: 0.5, tail: 'shark', pattern: 'bands', colors: ['#3f8f8a', '#256663', '#123c3a'], blurb: 'The harbour bell rings when it passes.' },
  { id: 'moonfish', name: 'Moonfish Aurelia', rarity: 'legendary', kg: [1.5, 6.5], base: 280, depth: [0.05, 0.3], weather: ['clear', 'fog'], surge: 'leap', len: 1.1, girth: 0.7, tail: 'flow', pattern: 'plain', colors: ['#f4ecd2', '#e3cf96', '#b39b58'], blurb: 'Only rises when the light turns gold.' },
];

export function rarityOf(id) {
  return RARITIES.find((r) => r.id === id) ?? RARITIES[0];
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) ?? SPECIES[0];
}

// Pick a species for a bite at depthFrac (0..1) under weather, with a rarity
// boost multiplier (bait/lantern/day progression) and a dusk bonus flag.
export function rollSpecies(rng, opts) {
  const { depthFrac = 0.3, weather = 'clear', rarityBoost = 1, dusk = false } = opts ?? {};
  const entries = SPECIES.map((s) => {
    const r = rarityOf(s.rarity);
    let w = r.weight;
    if (s.rarity !== 'common') w *= rarityBoost;
    const mid = (s.depth[0] + s.depth[1]) / 2;
    const span = Math.max(0.12, (s.depth[1] - s.depth[0]) / 2);
    const dFit = Math.max(0.12, 1 - Math.abs(depthFrac - mid) / (span * 2.2));
    w *= dFit;
    if (s.weather.includes(weather)) w *= 1.7;
    if (dusk && (s.id === 'moonfish' || s.id === 'angler')) w *= 3.2;
    return { w, s };
  });
  return rng.weighted(entries).s;
}

// Roll one concrete fish: weight follows a right-skewed curve inside the
// species range; value scales with weight and a shiny multiplier.
export function rollFish(rng, species, opts) {
  const shinyChance = opts?.shinyChance ?? 0.02;
  const t = Math.pow(rng.float(), 1.6);
  const kg = species.kg[0] + t * (species.kg[1] - species.kg[0]);
  const shiny = rng.chance(shinyChance);
  const value = Math.round(species.base * (0.55 + (kg / species.kg[1]) * 1.5) * (shiny ? 3 : 1));
  return {
    speciesId: species.id,
    name: species.name,
    rarity: species.rarity,
    kg: Math.round(kg * 100) / 100,
    value,
    shiny,
    surge: species.surge,
    stamina: Math.round(38 + kg * 4.5 + (species.rarity === 'legendary' ? 40 : species.rarity === 'epic' ? 22 : 0)),
  };
}

export function formatKg(kg) {
  return kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(2)} kg`;
}
