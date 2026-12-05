import * as THREE from 'three';

/* =========================================================
   FISHING WORLD — a 2.5D pixel-art fishing adventure
   ========================================================= */

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const SAVE_KEY = 'fishingWorldSave';
const isTouch = matchMedia('(pointer:coarse)').matches;

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fmt = (n) => Math.round(n).toLocaleString();

/* ---------------- islands ---------------- */
const ISLANDS = [
  {
    name: 'Sunbeam Cove', short: 'SUNBEAM COVE', title: 'Starter Island', icon: '🏝️', level: 1, biome: 'starter',
    desc: 'Sunny shallows, gentle fish, and a friendly pier.',
    sky: ['#6fd2d2', '#ffe3a6'], night: ['#07162f', '#1b3c55'], water: ['#55d7c5', '#0a6e7c'],
    sand: '#f1d69e', grass: '#7bc271', rock: '#9a8c76', leaf: '#4ea76b', accent: '#ffcf61',
    place: 'PALM-SHADE PIER', npc: 'Old Finn', npcEmoji: '🧔🏻', role: 'ISLAND GUIDE',
    lines: [
      'The sea is full of little surprises. Cast near the ripples and watch your line!',
      'Hold reel when the marker is in the green zone. Let go when the line turns red.',
      'Catch five fish, then visit the market. Your next island is waiting at level 3.'
    ]
  },
  {
    name: 'Coral Key', short: 'CORAL KEY', title: 'Tropical Island', icon: '🌴', level: 3, biome: 'tropical',
    desc: 'Turquoise lagoons, bright coral, and colorful fish worth the voyage.',
    sky: ['#5dc8d1', '#ffd7a2'], night: ['#0a1a38', '#28495b'], water: ['#39ddc9', '#087d90'],
    sand: '#f6d291', grass: '#6abb82', rock: '#b07d66', leaf: '#48ad76', accent: '#ff8c79',
    place: 'CORAL LAGOON', npc: 'Pippa', npcEmoji: '👧🏽', role: 'REEF RANGER',
    lines: [
      'Welcome to Coral Key! The reef practically glows when the afternoon sun hits it.',
      'Shimmer bait is the secret to the colorful regulars down here. Try a handful!',
      'If you see a rainbow flash beneath the boat, cast again. That is a lucky reef.'
    ]
  },
  {
    name: 'Mossfall Jungle', short: 'MOSSFALL JUNGLE', title: 'Jungle Island', icon: '🌿', level: 6, biome: 'jungle',
    desc: 'Emerald rivers, a thundering waterfall, and exotic river fish.',
    sky: ['#7cc6a3', '#d9d894'], night: ['#081c24', '#1d3b38'], water: ['#4bc29e', '#17796e'],
    sand: '#b49a67', grass: '#4f9a5e', rock: '#7e7a62', leaf: '#2f8d54', accent: '#f0c867',
    place: 'FERN FALLS', npc: 'Rafi', npcEmoji: '🧑🏾‍🌾', role: 'RIVER WARDEN',
    lines: [
      'Listen — the waterfall sings a different song every hour. The fish do too.',
      'Jungle fish are quick. Keep a light thumb on the reel and a heavy heart.',
      'Mist hides rare beauties. Fish through the rain and you may meet one.'
    ]
  },
  {
    name: 'Frostbell Reach', short: 'FROSTBELL REACH', title: 'Snow Island', icon: '❄️', level: 10, biome: 'snow',
    desc: 'Frozen lakes, quiet pines, and fish made of winter light.',
    sky: ['#9bcbdc', '#f2ebd7'], night: ['#081a31', '#27425a'], water: ['#9bdbe3', '#3f86a5'],
    sand: '#dfe8df', grass: '#9ac9c4', rock: '#889ca1', leaf: '#6d9d8f', accent: '#c9eff4',
    place: 'GLASSFROST LAKE', npc: 'Nix', npcEmoji: '🧝🏻', role: 'ICE READER',
    lines: [
      'The lake keeps every sound. Even your footsteps become part of the ice.',
      'Snow fish rise slowly. Wait for the bite, then reel like a whisper.',
      'At night the frostbells chime. That is when the rarest shapes swim beneath us.'
    ]
  },
  {
    name: 'Embercrag', short: 'EMBERCRAG', title: 'Volcanic Island', icon: '🌋', level: 15, biome: 'volcano',
    desc: 'A warm rocky coast where legendary fish swim through the glow.',
    sky: ['#e68a6d', '#f4bd80'], night: ['#1d1025', '#4b2830'], water: ['#bd7358', '#653c52'],
    sand: '#846451', grass: '#788653', rock: '#554a46', leaf: '#a26a44', accent: '#ff9864',
    place: 'CINDER COVE', npc: 'Ash', npcEmoji: '🧑🏽‍🚒', role: 'EMBER KEEPER',
    lines: [
      'Careful where you stand. The sea here remembers every fire that ever touched it.',
      'Legendary fish love heat. Glow bait makes a bright little promise in the dark.',
      'When the mountain rumbles, the deep fish rise. That is your moment.'
    ]
  },
  {
    name: 'Abyssal Blue', short: 'ABYSSAL BLUE', title: 'Deep Ocean Island', icon: '🐋', level: 22, biome: 'deep',
    desc: 'The edge of the known sea. Strange lights signal secrets below.',
    sky: ['#597fa2', '#a5c1bc'], night: ['#030b21', '#0d2143'], water: ['#357695', '#0b2b5d'],
    sand: '#7f9a9b', grass: '#5b9294', rock: '#465e6d', leaf: '#3f7e86', accent: '#a392ff',
    place: 'STARFALL DOCK', npc: 'Marlow', npcEmoji: '🧑🏿‍🔬', role: 'DEEP SEA SCHOLAR',
    lines: [
      'The abyss is not empty. It is simply patient.',
      'Every light down there is a living thing. Some of them are older than the island.',
      'The Unfathomed is real. I have heard it in the hull of my boat on quiet nights.'
    ]
  }
];

/* ---------------- 150 fish ---------------- */
const FISH_BASES = [
  [['Pebble Perch','🐟'],['Sunny Sardine','🐠'],['Puddle Puffer','🐡'],['Bluegill Buddy','🐟'],['Ribbon Minnow','🐟'],['Mossy Carp','🐟'],['Dappled Bass','🐟'],['Golden Koi','🐠'],['Sleepy Catfish','🐟'],['Daisy Dab','🐟'],['Tidepool Goby','🐟'],['Bumblefin','🐠'],['Pearl Sprat','🐟'],['Copper Chub','🐟'],['Moonlit Mackerel','🐟'],['Velvet Eel','🐍'],['Prism Trout','🐠'],['Old Bootfish','🐟'],['Starry Sturgeon','🐟'],['Crownfin','🐠'],['Wishing Whale','🐋'],['Pocket Dragon','🐉'],['Ghost Lantern','👻'],['Royal Ray','🦈'],['Cove Leviathan','🐲']],
  [['Coral Clownfish','🐠'],['Lagoon Tang','🐟'],['Pineapple Puffer','🐡'],['Pinktail Snapper','🐟'],['Parrotfish','🦜'],['Seafoam Seahorse','🐴'],['Blue Moray','🐍'],['Coconut Crabfish','🦀'],['Jellybean Jelly','🪼'],['Sunset Wrasse','🐠'],['Pearl Butterflyfish','🦋'],['Spotted Lionfish','🐠'],['Coral Grouper','🐟'],['Tropic Trigger','🐡'],['Glitter Ray','🦈'],['Citrus Swordfish','🐟'],['Sapphire Marlin','🐟'],['Queen Angelfish','🐠'],['Glass Octopus','🐙'],['Reef Turtle','🐢'],['Rainbow Dolphin','🐬'],['Lemon Shark','🦈'],['Prism Jellyfish','🪼'],['Coral Crown','👑'],['Sunken Sunfish','☀️']],
  [['Fernfin Tetra','🐟'],['Mossback Loach','🐟'],['Lily Pad Carp','🐟'],['Jungle Discus','🐠'],['Vine Catfish','🐟'],['Emerald Pike','🐟'],['Waterfall Koi','🐠'],['Orchid Betta','🐠'],['Camo Piranha','🐟'],['Driftwood Gar','🐊'],['Bamboo Eel','🐍'],['Mango Cichlid','🐟'],['Rainfrog Fish','🐸'],['Misty Arowana','🐟'],['Lantern Pleco','🐟'],['Jade Turtlefish','🐢'],['Canopy Ray','🦈'],['Ancient Arapaima','🐟'],['Moon Orchid Koi','🐠'],['Thunder Lurker','🐉'],['Jungle Spirit','👻'],['Goldleaf Dragon','🐉'],['Waterfall Whale','🐋'],['Fern Crown','👑'],['Greenflash Serpent','🐍']],
  [['Snowcap Char','🐟'],['Frost Minnow','🐟'],['Icecube Puffer','🐡'],['Blue Icefin','🐠'],['Glacier Goby','🐟'],['Winter Koi','🐠'],['Snowshoe Crabfish','🦀'],['Crystal Trout','🐟'],['Icicle Eel','🐍'],['Frostflower Betta','🐠'],['Aurora Salmon','🐟'],['Polar Pout','🐟'],['Snowflake Ray','🦈'],['Tundra Pike','🐟'],['Shiver Shark','🦈'],['Glacier Whale','🐋'],['Iceberg Turtle','🐢'],['Diamond Jelly','🪼'],['Frozen Phoenixfish','🐦'],['Bluebell Dragon','🐉'],['Arctic Ghost','👻'],['Comet Sturgeon','🐟'],['Northstar Koi','🐠'],['Frost Crown','👑'],['Whiteout Leviathan','🐲']],
  [['Cinder Guppy','🐟'],['Lava Lamprey','🐍'],['Ashen Puffer','🐡'],['Ember Bass','🐟'],['Charcoal Carp','🐟'],['Magma Mullet','🐟'],['Coalfin Catfish','🐟'],['Redrock Snapper','🐟'],['Sooty Salamander','🦎'],['Firefly Eel','🐍'],['Obsidian Koi','🐠'],['Smoketail Ray','🦈'],['Crimson Grouper','🐟'],['Blazefin Betta','🐠'],['Hotstone Crab','🦀'],['Phoenix Arowana','🐟'],['Magma Shark','🦈'],['Cave Glowfish','✨'],['Dragonfire Gar','🐉'],['Ruby Leviathan','🐲'],['Volcano Spirit','👻'],['Inferno Whale','🐋'],['Molten Crown','👑'],['Ashen Hydra','🐲'],['Heart of Ember','❤️']],
  [['Midnight Sprat','🐟'],['Abyss Gulp','🐡'],['Blueglow Jelly','🪼'],['Lantern Angler','🐟'],['Velvet Squid','🦑'],['Pearl Nautilus','🐚'],['Deepsea Eel','🐍'],['Inkspot Ray','🦈'],['Starlight Clam','🐚'],['Gloomfin Grouper','🐟'],['Ghost Octopus','🐙'],['Abyssal Crab','🦀'],['Moon Jelly','🪼'],['Blackwater Shark','🦈'],['Sapphire Whale','🐋'],['Void Turtle','🐢'],['Comet Squid','🦑'],['Dreamfish','💤'],['Cosmic Manta','🦈'],['Trench Dragon','🐉'],['Ancient Kraken','🐙'],['Nebula Leviathan','🐲'],['Sea of Stars','✨'],['Abyss Crown','👑'],['The Unfathomed','🌌']]
];

const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Secret'];
const RARITY_COLORS = { Common: '#b3c9c4', Uncommon: '#6fe0ac', Rare: '#70cafa', Epic: '#c58bff', Legendary: '#ffcf69', Mythic: '#ff83bc', Secret: '#fff3ae' };
const RARITY_XP = { Common: 1, Uncommon: 1.35, Rare: 2, Epic: 3, Legendary: 5, Mythic: 8, Secret: 15 };
const RARITY_VALUE = { Common: 1, Uncommon: 1.5, Rare: 2.5, Epic: 4, Legendary: 7, Mythic: 12, Secret: 20 };
const ICON_SHAPE = { '🐡': 'round', '🐍': 'eel', '🦈': 'shark', '🐋': 'whale', '🐉': 'dragon', '🐲': 'dragon', '🪼': 'jelly', '🐙': 'octopus', '🐢': 'turtle', '🦀': 'crab', '🐚': 'shell', '🦑': 'squid', '🐸': 'frog', '🐊': 'gar', '🐦': 'bird', '👑': 'crown', '👻': 'ghost', '✨': 'spark', '❤️': 'heart', '☀️': 'sun', '🌌': 'galaxy', '💤': 'dream', '🦎': 'eel', '🐬': 'whale', '🦋': 'classic', '🐴': 'classic' };
const SHAPES = ['classic', 'round', 'long', 'shark', 'whale', 'eel', 'jelly', 'dragon', 'crab', 'turtle'];
const catalog = [];
FISH_BASES.forEach((list, islandIndex) => {
  list.forEach(([name, icon], j) => {
    const rarityIndex = j <= 5 ? 0 : j <= 9 ? 1 : j <= 13 ? 2 : j <= 16 ? 3 : j <= 19 ? 4 : j <= 21 ? 5 : j <= 23 ? 5 : 6;
    const rarity = RARITIES[rarityIndex];
    const shape = ICON_SHAPE[icon] || SHAPES[(j + islandIndex) % SHAPES.length];
    const behavior = ['steady', 'darter', 'jumper', 'heavy'][(j + islandIndex * 2) % 4];
    const baseValue = 10 + islandIndex * 14 + j * 3;
    const baseXp = 10 + islandIndex * 5 + j;
    catalog.push({
      id: `${islandIndex}-${j}`, name, icon, island: islandIndex, rarity, shape, behavior,
      value: Math.round(baseValue * RARITY_VALUE[rarity]),
      xp: Math.round(baseXp * RARITY_XP[rarity]),
      difficulty: clamp(0.22 + islandIndex * 0.055 + (j % 9) * 0.045 + RARITIES.indexOf(rarity) * 0.015, 0.2, 0.96),
      index: islandIndex * 25 + j + 1
    });
  });
});
const FISH_BY_ID = new Map(catalog.map((f) => [f.id, f]));
const FISH_BY_ISLAND = ISLANDS.map((_, i) => catalog.filter((f) => f.island === i));

const BAITS = [
  { id: 'bait', name: 'Wiggly Bait', short: 'WIGGLY', icon: '🪱', price: 30, qty: 10, color: '#e9a66b', desc: 'A dependable everyday bait. Fish simply like it.' },
  { id: 'shimmer', name: 'Shimmer Bait', short: 'SHIMMER', icon: '✨', price: 75, qty: 5, color: '#ffd86b', desc: 'A sparkling snack that draws out rarer fish.' },
  { id: 'glow', name: 'Glow Bait', short: 'GLOW', icon: '🔮', price: 160, qty: 3, color: '#9b8cff', desc: 'A strange deep-sea lure. Tempts mythic and secret fish.' }
];
const BAIT_WEIGHTS = {
  bait: [38, 28, 17, 9, 5, 2, 1],
  shimmer: [20, 26, 22, 16, 10, 4, 2],
  glow: [9, 17, 23, 22, 17, 8, 4]
};
const RODS = [
  { name: 'Bamboo Rod', icon: '🎣', desc: 'A trusty starter rod with a soft, forgiving tip.', sweet: 0, progress: 0, tension: 0, upgrade: 150 },
  { name: 'Fiberglass Rod', icon: '🎣', desc: 'A springy all-rounder. Wider sweet spot, steadier line.', sweet: 3, progress: 2, tension: -2, upgrade: 350 },
  { name: 'Coral Rod', icon: '🎣', desc: 'Reef-forged and responsive. Rare fish fear it a little.', sweet: 5, progress: 4, tension: -4, upgrade: 700 },
  { name: 'Abyssal Rod', icon: '🎣', desc: 'Deep-sea carbon that hums when something big is near.', sweet: 7, progress: 6, tension: -7, upgrade: 1200 },
  { name: 'Tidecaller Rod', icon: '🎣', desc: 'A legendary rod that makes the line feel weightless.', sweet: 9, progress: 9, tension: -10, upgrade: 0 }
];
const BOATS = [
  { name: 'Little Skiff', icon: '⛵', price: 300, speed: 5.2, turn: 1.35, color: '#c98a5b', sail: '#f4e3b6', trim: '#7b4f35', rare: 0, desc: 'A cozy little sailboat. Slow, steady, and full of heart.' },
  { name: 'Coral Cutter', icon: '🚤', price: 900, speed: 6.8, turn: 1.55, color: '#e97968', sail: '#ffe4b0', trim: '#8f3f3b', rare: 0.03, desc: 'A bright reef runner with a lucky coral keel.' },
  { name: 'Tidebreaker', icon: '⛴️', price: 1800, speed: 8.4, turn: 1.8, color: '#3e9eb8', sail: '#d8f6ef', trim: '#1e5b73', rare: 0.06, desc: 'Cuts through chop and finds the deeper pockets.' },
  { name: 'Stormrunner', icon: '🛥️', price: 3200, speed: 10.2, turn: 2.05, color: '#5c4a9c', sail: '#ffd76b', trim: '#34245f', rare: 0.1, desc: 'A storm-chasing beauty. Rarest waters, fastest wake.' }
];
const HATS = [
  { name: 'Sun Hat', color: '#e7a94f' }, { name: 'Mint Cap', color: '#4fbfa3' },
  { name: 'Coral Beanie', color: '#e96f63' }, { name: 'Night Hood', color: '#5a5a9e' }
];
const SHIRTS = [
  { name: 'Teal Shirt', color: '#36a89b' }, { name: 'Sunset Shirt', color: '#e87858' },
  { name: 'Kelp Shirt', color: '#6b9d4d' }, { name: 'Cloud Shirt', color: '#d6e6dd' }
];

const WEATHER = {
  clear: { icon: '☀', label: 'CLEAR SKIES' },
  breeze: { icon: '🌤', label: 'BREEZY' },
  cloudy: { icon: '☁', label: 'CLOUDY' },
  rain: { icon: '🌧', label: 'RAIN' },
  storm: { icon: '⛈', label: 'STORM' },
  snow: { icon: '❄', label: 'SNOWFALL' },
  ash: { icon: '🌋', label: 'ASH FALL' },
  mist: { icon: '🌫', label: 'MIST' }
};
const BIOME_WEATHER = {
  starter: ['clear', 'breeze', 'rain', 'clear'], tropical: ['breeze', 'clear', 'rain', 'clear'],
  jungle: ['mist', 'rain', 'clear', 'rain'], snow: ['snow', 'snow', 'clear', 'snow'],
  volcano: ['ash', 'clear', 'ash', 'storm'], deep: ['clear', 'mist', 'storm', 'clear']
};
const BIOME_GROUND = {
  starter: '#7bc271', tropical: '#6abb82', jungle: '#4f9a5e',
  snow: '#dce8e2', volcano: '#6d5d4e', deep: '#527f84'
};

/* ---------------- achievements & quests ---------------- */
const ACHIEVEMENTS = [
  { id: 'first', name: 'First Cast', desc: 'Catch your very first fish.', icon: '🎣', reward: 30, target: 1, progress: (s) => s.caught, check: (s) => s.caught >= 1 },
  { id: 'ten', name: 'Getting the Hang of It', desc: 'Catch 10 fish.', icon: '🐟', reward: 60, target: 10, progress: (s) => s.caught, check: (s) => s.caught >= 10 },
  { id: 'hundred', name: 'Old Salt', desc: 'Catch 100 fish.', icon: '🧂', reward: 300, target: 100, progress: (s) => s.caught, check: (s) => s.caught >= 100 },
  { id: 'species10', name: 'Curious Angler', desc: 'Discover 10 fish species.', icon: '🔎', reward: 75, target: 10, progress: (s) => uniqueSpecies(s), check: (s) => uniqueSpecies(s) >= 10 },
  { id: 'species50', name: 'Naturalist', desc: 'Discover 50 fish species.', icon: '📖', reward: 250, target: 50, progress: (s) => uniqueSpecies(s), check: (s) => uniqueSpecies(s) >= 50 },
  { id: 'species150', name: 'The Unfathomed', desc: 'Complete all 150 Fishdex entries.', icon: '🌌', reward: 1500, target: 150, progress: (s) => uniqueSpecies(s), check: (s) => uniqueSpecies(s) >= 150 },
  { id: 'rare', name: 'A Little Magic', desc: 'Land a Rare or better fish.', icon: '✨', reward: 45, target: 1, progress: (s) => s.stats.rareCatches, check: (s) => s.stats.rareCatches >= 1 },
  { id: 'level5', name: 'Rising Tide', desc: 'Reach level 5.', icon: '⬆️', reward: 100, target: 5, progress: (s) => s.level, check: (s) => s.level >= 5 },
  { id: 'level10', name: 'Island Hopper', desc: 'Reach level 10.', icon: '🗺️', reward: 220, target: 10, progress: (s) => s.level, check: (s) => s.level >= 10 },
  { id: 'level22', name: 'Deep Diver', desc: 'Reach level 22.', icon: '🐋', reward: 900, target: 22, progress: (s) => s.level, check: (s) => s.level >= 22 },
  { id: 'sailor', name: 'Castaway', desc: 'Visit a second island.', icon: '🏝️', reward: 80, target: 2, progress: (s) => s.visited.length, check: (s) => s.visited.length >= 2 },
  { id: 'boat', name: 'Captain of One', desc: 'Buy your first boat.', icon: '⛵', reward: 80, target: 1, progress: (s) => s.inventory.boats.length, check: (s) => s.inventory.boats.length >= 1 },
  { id: 'captain', name: 'Fleet Admiral', desc: 'Own all four boats.', icon: '🚢', reward: 700, target: 4, progress: (s) => s.inventory.boats.length, check: (s) => s.inventory.boats.length >= 4 },
  { id: 'night', name: 'Moonlit Line', desc: 'Catch a fish at night.', icon: '🌙', reward: 60, target: 1, progress: (s) => s.stats.nightCatches, check: (s) => s.stats.nightCatches >= 1 },
  { id: 'storm', name: 'Storm Chaser', desc: 'Catch a fish during a storm.', icon: '⛈️', reward: 100, target: 1, progress: (s) => s.stats.stormCatches, check: (s) => s.stats.stormCatches >= 1 },
  { id: 'rich', name: 'Coin Collector', desc: 'Earn 2,000 coins from fishing.', icon: '💰', reward: 250, target: 2000, progress: (s) => s.stats.coinsEarned, check: (s) => s.stats.coinsEarned >= 2000 },
  { id: 'quests', name: 'Helping Hands', desc: 'Claim 5 quest rewards.', icon: '📜', reward: 120, target: 5, progress: (s) => s.stats.questsClaimed, check: (s) => s.stats.questsClaimed >= 5 },
  { id: 'social', name: 'Hello, Neighbor', desc: 'Send an emote to another angler.', icon: '👋', reward: 50, target: 1, progress: (s) => s.stats.emotes, check: (s) => s.stats.emotes >= 1 }
];

const DAILY_QUESTS = [
  { id: 'catch', name: 'A Net Full', desc: 'Catch 5 fish anywhere in the world.', target: 5, reward: 80, xp: 30, icon: '🎣', progress: (s) => s.quests.catch || 0 },
  { id: 'sell', name: 'Market Day', desc: 'Sell 5 fish at the market.', target: 5, reward: 110, xp: 30, icon: '🪙', progress: (s) => s.quests.sell || 0 },
  { id: 'rare', name: 'Something Special', desc: 'Land 2 Rare or better fish.', target: 2, reward: 150, xp: 50, icon: '✨', progress: (s) => s.quests.rare || 0 },
  { id: 'island', name: 'Local Waters', desc: 'Catch 4 fish around this island.', target: 4, reward: 120, xp: 40, icon: '🏝️', progress: (s) => s.quests.island?.[s.island] || 0 }
];

/* ---------------- state ---------------- */
function freshState() {
  return {
    version: 3, name: 'Sunny Angler', level: 1, xp: 0, coins: 120,
    island: 0, unlocked: [0], fish: {}, discovered: {},
    inventory: { bait: 10, shimmer: 0, glow: 0, boats: [], boat: -1 },
    rodLevel: 1, caught: 0, sold: 0, earned: 0,
    quests: { catch: 0, sell: 0, rare: 0, island: {} }, claimed: [],
    achievements: [], stats: {
      casts: 0, rareCatches: 0, nightCatches: 0, stormCatches: 0, questsClaimed: 0,
      islandCatches: {}, boatTrips: 0, playSeconds: 0, emotes: 0, coinsEarned: 0
    },
    recent: [], visited: [0], giftDay: '', questDay: localDay(),
    time: 0.34, day: 1, weather: 'clear', weatherTimer: 80,
    position: { x: 0, z: 23.6 }, baitType: 'bait',
    settings: { sound: false, quality: 'auto', hat: 0, shirt: 0 },
    savedAt: Date.now()
  };
}

function loadState() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch { raw = {}; }
  const s = freshState();
  for (const key of Object.keys(s)) if (raw[key] !== undefined && raw[key] !== null) s[key] = raw[key];
  s.inventory = { ...freshState().inventory, ...(raw.inventory || {}) };
  if (raw.inventory?.goodBait && !raw.inventory?.shimmer) s.inventory.shimmer = raw.inventory.goodBait;
  if (raw.inventory?.boat && !Array.isArray(raw.inventory?.boats)) s.inventory.boats = [0];
  s.inventory.boats = Array.isArray(s.inventory.boats) ? [...new Set(s.inventory.boats.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < BOATS.length))] : [];
  s.inventory.boat = s.inventory.boats.includes(Number(s.inventory.boat)) ? Number(s.inventory.boat) : (s.inventory.boats[0] ?? -1);
  for (const b of BAITS) s.inventory[b.id] = Math.max(0, Math.floor(Number(s.inventory[b.id]) || 0));
  s.quests = { ...freshState().quests, ...(raw.quests || {}) };
  s.quests.island = { ...(raw.quests?.island || {}) };
  s.stats = { ...freshState().stats, ...(raw.stats || {}) };
  s.stats.islandCatches = { ...(raw.stats?.islandCatches || {}) };
  s.settings = { ...freshState().settings, ...(raw.settings || {}) };
  s.level = clamp(parseInt(s.level) || 1, 1, 99);
  s.xp = Math.max(0, Number(s.xp) || 0);
  s.coins = Math.max(0, Math.floor(Number(s.coins) || 0));
  s.rodLevel = clamp(parseInt(s.rodLevel) || 1, 1, RODS.length);
  s.island = clamp(parseInt(s.island) || 0, 0, ISLANDS.length - 1);
  s.unlocked = [...new Set([0, ...(Array.isArray(s.unlocked) ? s.unlocked : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < ISLANDS.length)])];
  for (let i = 0; i < ISLANDS.length; i++) if (s.level >= ISLANDS[i].level && !s.unlocked.includes(i)) s.unlocked.push(i);
  s.visited = [...new Set([0, ...(Array.isArray(s.visited) ? s.visited : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < ISLANDS.length)])];
  s.claimed = Array.isArray(s.claimed) ? s.claimed.filter((x) => typeof x === 'string') : [];
  s.achievements = Array.isArray(s.achievements) ? s.achievements.filter((x) => typeof x === 'string') : [];
  s.fish = (s.fish && typeof s.fish === 'object') ? s.fish : {};
  for (const [id, n] of Object.entries(s.fish)) if (!FISH_BY_ID.has(id) || !(n > 0)) delete s.fish[id];
  s.discovered = (s.discovered && typeof s.discovered === 'object') ? { ...s.discovered } : {};
  for (const [id, n] of Object.entries(s.discovered)) if (!FISH_BY_ID.has(id) || !(n > 0)) delete s.discovered[id];
  for (const [id, n] of Object.entries(s.fish)) if (!s.discovered[id] || s.discovered[id] < n) s.discovered[id] = n;
  s.recent = Array.isArray(s.recent) ? s.recent.filter((r) => r && FISH_BY_ID.has(r.id)).slice(0, 6) : [];
  s.baitType = BAITS.some((b) => b.id === s.baitType) ? s.baitType : 'bait';
  s.time = Number.isFinite(s.time) ? ((Number(s.time) % 1) + 1) % 1 : 0.34;
  s.day = Math.max(1, parseInt(s.day) || 1);
  s.position = s.position && Number.isFinite(s.position.x) && Number.isFinite(s.position.z) ? { x: s.position.x, z: s.position.z } : { x: 0, z: 23.6 };
  if (s.questDay !== localDay()) {
    s.questDay = localDay();
    s.quests = { catch: 0, sell: 0, rare: 0, island: {} };
    s.claimed = [];
  }
  return s;
}

let state = loadState();
let player = { x: state.position.x, z: state.position.z, face: Math.PI, walk: 0, moving: false, swimming: false, onDock: false };
let boating = false;
let boatState = { x: 4.3, z: 21.4, heading: 0, speed: 0, turn: 0 };
let sceneTime = 0;
let last = performance.now();
let saveTimer = 0;
let toastTimer = 0;
let noticeTimer = 0;
let activePanel = '';
let panelTab = 'profile';
let dexFilter = -1;
let selectedFishId = null;
let catchOpen = false;
let dialogueIndex = 0;
let currentInteract = null;
let interactables = [];
let pendingCatchTimer = null;
let notifiedAchievements = new Set();
let lastTracker = '';

function xpNeed(level) { return 100 + (level - 1) * 55; }
function uniqueSpecies(s = state) { return Object.keys(s.discovered || s.fish || {}).length; }
function hasBoat() { return state.inventory.boats.length > 0; }
function activeBoat() { return state.inventory.boat >= 0 ? BOATS[state.inventory.boat] : null; }
function isNight() { return state.time < 0.24 || state.time > 0.78; }
function clockText() {
  const mins = Math.floor(state.time * 1440);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}
function playerTitle() {
  if (state.level >= 22) return 'ABYSS WALKER';
  if (state.level >= 15) return 'EMBER ANGLER';
  if (state.level >= 10) return 'FROST FISHER';
  if (state.level >= 6) return 'JUNGLE TRACKER';
  if (state.level >= 3) return 'REEF RUNNER';
  return 'DOCKHAND';
}
function save(force = false) {
  if (!force && saveTimer < 12) return;
  saveTimer = 0;
  state.savedAt = Date.now();
  if (player) state.position = { x: player.x, z: player.z };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, boating: false })); } catch { /* storage may be unavailable */ }
}
function softSave() { save(true); }
function weatherData() { return WEATHER[state.weather] || WEATHER.clear; }
function islandData() { return ISLANDS[state.island]; }

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  toastTimer = 2.6;
}
function showNotice(msg) {
  const t = $('fishNotice');
  t.textContent = msg;
  t.classList.add('show');
  noticeTimer = 2.4;
}
function showLevelUp() {
  const el = $('levelUp');
  $('levelUpText').textContent = `Level ${state.level}`;
  el.classList.add('show');
  clearTimeout(showLevelUp.t);
  showLevelUp.t = setTimeout(() => el.classList.remove('show'), 2200);
}
function flashScreen(soft = false) {
  const f = $('flash');
  f.classList.add(soft ? 'soft' : 'on');
  setTimeout(() => f.classList.remove('on', 'soft'), soft ? 180 : 260);
}

/* ---------------- audio ---------------- */
let audioCtx = null;
function tone(freq = 440, duration = 0.1, type = 'sine', volume = 0.035) {
  if (!state.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(volume, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + duration);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + duration);
  } catch { /* audio is optional */ }
}
function melody(notes) {
  if (!state.settings.sound) return;
  notes.forEach(([f, t, d], i) => setTimeout(() => tone(f, d || 0.12, 'triangle', 0.04), t * 1000));
}
function soundCatch() { melody([[523, 0], [659, 0.09], [784, 0.18], [1046, 0.28, 0.25]]); }
function soundBite() { tone(880, 0.16, 'square', 0.03); setTimeout(() => tone(1175, 0.12, 'square', 0.025), 110); }
function soundSplash() { tone(180, 0.08, 'sine', 0.035); setTimeout(() => tone(130, 0.1, 'sine', 0.025), 50); }

/* ---------------- tiny canvas helpers ---------------- */
function shiftHex(hex, dh = 0, ds = 0, dl = 0) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL((hsl.h + dh + 1) % 1, clamp(hsl.s + ds, 0, 1), clamp(hsl.l + dl, 0.05, 0.95));
  return `#${c.getHexString()}`;
}
function makeLabel(text, color = '#f7f3d6', bg = 'rgba(6,24,38,.78)', size = 44) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 512; canvas.height = 96;
  ctx.imageSmoothingEnabled = false;
  ctx.font = `700 ${size}px Nunito, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.min(480, ctx.measureText(text).width + 42);
  ctx.fillStyle = bg;
  ctx.fillRect((512 - w) / 2, 14, w, 66);
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 49);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function glowTexture(color = '#fff3c4') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, color); g.addColorStop(0.22, color); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

/* ---------------- procedural pixel fish ---------------- */
const FISH_PALETTES = [
  ['#f4bd63', '#e98c4e', '#ffe5a8', '#8b5c3c'],
  ['#ff9a75', '#ffd36e', '#8ee6d8', '#9b4a5b'],
  ['#7de09a', '#4eae72', '#dcffb3', '#2e6e4d'],
  ['#a9e3ff', '#68a9dc', '#f4fdff', '#4d7fa5'],
  ['#ff9468', '#c04b4b', '#ffd26b', '#6b303b'],
  ['#7898ff', '#b78cff', '#7ff0e2', '#3a417e']
];
const fishSpriteCache = new Map();

function fishSprite(fish) {
  if (fishSpriteCache.has(fish.id)) return fishSpriteCache.get(fish.id);
  const W = 46, H = 32;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const rnd = mulberry32(hashStr(fish.id + fish.name));
  const pal = FISH_PALETTES[fish.island] || FISH_PALETTES[0];
  const body = shiftHex(pal[0], (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.08);
  const fin = shiftHex(pal[1], (rnd() - 0.5) * 0.1, 0.03, 0.02);
  const belly = shiftHex(pal[2], (rnd() - 0.5) * 0.08, -0.03, 0.06);
  const accent = RARITY_COLORS[fish.rarity];
  const pattern = shiftHex(pal[3], (rnd() - 0.5) * 0.1, 0, 0.02);
  const outline = '#122033';
  const grid = new Map();
  const key = (x, y) => y * W + x;
  const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) grid.set(key(x, y), c); };
  const get = (x, y) => grid.get(key(x, y));
  const cx = 24, cy = 16, shape = fish.shape;
  let headX = 34, headY = 14;

  const inBody = (x, y) => {
    switch (shape) {
      case 'round': return ((x - 24) / 8.6) ** 2 + ((y - 16) / 8.6) ** 2 <= 1;
      case 'long': return ((x - 24) / 15) ** 2 + ((y - 16) / 4.4) ** 2 <= 1;
      case 'shark': return ((x - 24) / 13) ** 2 + ((y - 16) / 6.6) ** 2 <= 1 || (x > 30 && x < 40 && Math.abs(y - 16) <= (40 - x) * 0.52 + 1.2);
      case 'whale': return ((x - 24) / 14) ** 2 + ((y - 16) / 8.4) ** 2 <= 1;
      case 'eel': case 'dragon': return x >= 8 && x <= 40 && Math.abs(y - (16 + Math.sin((x - 8) * 0.42) * 3.1)) <= (x > 34 ? 3.8 : 3.0);
      case 'jelly': {
        if (((x - 25) ** 2) / 72 + ((y - 13) ** 2) / 60 <= 1 && y <= 14) return true;
        if (y > 14 && y < 29) for (const b of [19, 23, 27, 31]) if (Math.abs(x - (b + Math.sin(y * 0.8 + b) * 1.2)) <= 1) return true;
        return false;
      }
      case 'octopus': {
        if (((x - 25) ** 2) / 64 + ((y - 13) ** 2) / 58 <= 1 && y <= 15) return true;
        if (y > 14 && y < 28) for (const b of [18, 21, 25, 29, 32]) if (Math.abs(x - (b + Math.sin(y * 0.9 + b) * 1.4)) <= 1) return true;
        return false;
      }
      case 'turtle': return ((x - 23) / 11) ** 2 + ((y - 16) / 8) ** 2 <= 1 || ((x - 36) ** 2 + (y - 16) ** 2 <= 13) || ((x - 15) ** 2 / 20 + (y - 9) ** 2 / 8 <= 1) || ((x - 15) ** 2 / 20 + (y - 23) ** 2 / 8 <= 1);
      case 'crab': return ((x - 24) / 9) ** 2 + ((y - 16) / 6) ** 2 <= 1 || ((x - 12) ** 2 + (y - 10) ** 2 <= 14) || ((x - 36) ** 2 + (y - 10) ** 2 <= 14) || (y > 19 && y < 24 && (x === 17 || x === 31 || x === 20 || x === 28));
      case 'shell': return ((x - 24) ** 2 + (y - 16) ** 2) <= 76;
      case 'squid': return (x >= 19 && x <= 31 && y >= 5 && y <= 15 && Math.abs(x - 25) <= (y - 4) * 0.55) || (y > 15 && y < 28 && [20, 23, 26, 29].some((b) => Math.abs(x - (b + Math.sin(y * 0.7 + b) * 1.2)) <= 1));
      case 'ghost': return (y >= 7 && y <= 24 && ((x - 25) / 9) ** 2 + ((y - 14) / 9) ** 2 <= 1) || (y > 22 && y < 29 && ((x - 17) % 6 + 6) % 6 < 3);
      case 'heart': {
        const hx = (x - 25) / 9, hy = (y - 14) / 9;
        return (hx * hx + hy * hy - 0.65) ** 3 - hx * hx * hy * hy * 0.8 <= 0;
      }
      case 'sun': return ((x - 24) ** 2 + (y - 16) ** 2) <= 66 || (y === 5 && x > 20 && x < 29) || (y === 27 && x > 20 && x < 29) || (x === 13 && y > 12 && y < 21) || (x === 35 && y > 12 && y < 21);
      case 'galaxy': return ((x - 24) / 14) ** 2 + ((y - 16) / 7) ** 2 <= 1;
      case 'frog': return ((x - 24) / 9) ** 2 + ((y - 17) / 7) ** 2 <= 1 || ((x - 19) ** 2 + (y - 8) ** 2 <= 8) || ((x - 30) ** 2 + (y - 8) ** 2 <= 8);
      case 'gar': return ((x - 23) / 15) ** 2 + ((y - 16) / 4.2) ** 2 <= 1 || (x > 35 && x < 42 && Math.abs(y - 16) <= 1.5);
      case 'bird': return ((x - 24) / 12) ** 2 + ((y - 16) / 7) ** 2 <= 1;
      default: return ((x - 24) / 11.5) ** 2 + ((y - 16) / 7) ** 2 <= 1;
    }
  };

  const patAt = (x, y) => {
    const p = hashStr(fish.id) % 5;
    if (p === 0 && (x + y * 2) % 7 < 2) return pattern;
    if (p === 1 && (x * 3 + y * 5) % 13 < 2) return pattern;
    if (p === 2 && y % 4 === 0) return pattern;
    if (p === 3 && x > 30) return pattern;
    if (p === 4 && (x + y) % 4 === 0) return shiftHex(body, 0, 0, 0.09);
    return null;
  };

  for (let y = 2; y < H - 2; y++) {
    for (let x = 6; x < W - 4; x++) {
      if (!inBody(x, y)) continue;
      let c = patAt(x, y) || body;
      if (y > cy + 3 && shape !== 'shell' && shape !== 'jelly') c = belly;
      if (shape === 'ghost') c = shiftHex(body, 0, -0.05, 0.18);
      if (shape === 'galaxy') c = '#1b2550';
      set(x, y, c);
    }
  }

  // tail and fins
  const tailStart = shape === 'whale' ? 8 : 9;
  for (let x = tailStart; x < 15; x++) {
    const h = Math.round((15 - x) * 0.8 + 1);
    for (let y = cy - h; y <= cy + h; y++) if (!get(x, y)) set(x, y, fin);
  }
  if (['classic', 'round', 'long', 'shark', 'whale', 'dragon', 'gar'].includes(shape)) {
    for (let x = 20; x < 30; x++) {
      const h = Math.round(Math.sin((x - 20) / 10 * Math.PI) * 4) + 1;
      for (let y = cy - 7 - h; y < cy - 6; y++) if (!get(x, y)) set(x, y, fin);
    }
    for (let x = 28; x < 35; x++) {
      const h = Math.round(Math.sin((x - 28) / 7 * Math.PI) * 3) + 1;
      for (let y = cy + 5; y < cy + 5 + h; y++) if (!get(x, y)) set(x, y, shiftHex(fin, 0, 0, -0.05));
    }
  }
  if (shape === 'bird') {
    for (let x = 18; x < 30; x++) {
      const h = Math.round(Math.sin((x - 18) / 12 * Math.PI) * 5) + 1;
      for (let y = cy - 9 - h; y < cy - 6; y++) if (!get(x, y)) set(x, y, accent);
    }
  }
  if (shape === 'dragon') {
    for (let x = 18; x < 25; x++) for (let y = 4; y < 9; y++) if (!get(x, y)) set(x, y, accent);
  }
  if (shape === 'shark' || shape === 'dragon') {
    for (let x = 32; x < 38; x++) for (let y = 12; y < 16; y++) if (!get(x, y)) set(x, y, shiftHex(fin, 0, 0, 0.04));
  }
  if (shape === 'crab') {
    for (let x = 8; x < 16; x++) if (y => true) set(x, 11, fin);
    for (let x = 33; x < 41; x++) set(x, 11, fin);
  }
  if (shape === 'shell') {
    for (let a = 0; a < 26; a++) {
      const ang = a / 26 * TAU;
      set(Math.round(24 + Math.cos(ang) * 7), Math.round(16 + Math.sin(ang) * 7), shiftHex(fin, 0, 0, 0.1));
      set(Math.round(24 + Math.cos(ang) * 4), Math.round(16 + Math.sin(ang) * 4), pattern);
    }
  }

  // outline
  const outlineCells = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y)) continue;
      if (get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1)) outlineCells.push([x, y]);
    }
  }

  ctx.clearRect(0, 0, W, H);
  for (const [x, y] of outlineCells) { ctx.fillStyle = outline; ctx.fillRect(x, y, 1, 1); }
  for (const [k, c] of grid) { const x = k % W, y = Math.floor(k / W); ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }

  // eyes & face
  const eye = (x, y, big = false) => {
    ctx.fillStyle = '#f9fbef'; ctx.fillRect(x, y, big ? 3 : 2, big ? 3 : 2);
    ctx.fillStyle = '#152033'; ctx.fillRect(x + 1, y + 1, 1, 1);
  };
  if (shape === 'jelly' || shape === 'octopus' || shape === 'squid' || shape === 'ghost') {
    eye(20, 11); eye(27, 11);
  } else if (shape === 'crab') {
    ctx.fillStyle = '#152033'; ctx.fillRect(19, 9, 2, 2); ctx.fillRect(29, 9, 2, 2);
  } else if (shape === 'shell') {
    ctx.fillStyle = '#152033'; ctx.fillRect(23, 14, 2, 2);
  } else if (shape === 'sun') {
    eye(20, 13); eye(27, 13);
  } else if (shape === 'turtle') {
    eye(37, 14, true);
  } else if (shape === 'eel' || shape === 'dragon' || shape === 'gar') {
    eye(36, Math.round(16 + Math.sin((36 - 8) * 0.42) * 3.1) - 2);
  } else if (shape === 'frog') {
    eye(17, 7, true); eye(29, 7, true);
  } else {
    eye(headX, headY);
  }
  if (shape !== 'shell' && shape !== 'jelly') {
    ctx.fillStyle = '#152033';
    if (shape === 'turtle') ctx.fillRect(39, 18, 2, 1);
    else if (shape === 'eel' || shape === 'dragon' || shape === 'gar') ctx.fillRect(37, Math.round(16 + Math.sin(28 * 0.42) * 3.1) + 3, 2, 1);
    else ctx.fillRect(headX - 1, headY + 4, 3, 1);
  }

  // accessories
  if (shape === 'crown' || fish.icon === '👑') {
    ctx.fillStyle = accent;
    ctx.fillRect(20, 5, 3, 3); ctx.fillRect(25, 3, 3, 5); ctx.fillRect(30, 5, 3, 3);
    ctx.fillRect(20, 8, 13, 2);
    ctx.fillStyle = '#f9fbef'; ctx.fillRect(21, 9, 1, 1); ctx.fillRect(31, 9, 1, 1);
  }
  if (shape === 'spark' || fish.rarity === 'Secret') {
    ctx.fillStyle = accent;
    for (const [x, y] of [[10, 7], [37, 6], [38, 23], [12, 25], [31, 3], [7, 18]]) {
      ctx.fillRect(x, y, 1, 3); ctx.fillRect(x - 1, y + 1, 3, 1);
    }
  }
  if (shape === 'dream') {
    ctx.fillStyle = accent; ctx.fillRect(37, 4, 5, 1); ctx.fillRect(40, 5, 2, 1); ctx.fillRect(37, 6, 5, 1); ctx.fillRect(37, 7, 1, 1); ctx.fillRect(41, 8, 1, 1); ctx.fillRect(37, 9, 5, 1);
  }
  if (shape === 'galaxy') {
    ctx.fillStyle = '#fff3ae';
    for (const [x, y] of [[15, 12], [20, 19], [28, 10], [34, 20], [25, 16], [18, 22], [31, 14]]) ctx.fillRect(x, y, 1, 1);
  }
  if (shape === 'heart') {
    ctx.fillStyle = accent; ctx.fillRect(20, 6, 2, 2); ctx.fillRect(29, 6, 2, 2);
  }
  if (fish.rarity === 'Legendary' || fish.rarity === 'Mythic') {
    ctx.fillStyle = accent;
    ctx.fillRect(11, 8, 1, 1); ctx.fillRect(34, 24, 1, 1);
  }

  const url = canvas.toDataURL('image/png');
  fishSpriteCache.set(fish.id, url);
  return url;
}

/* =========================================================
   THREE.JS WORLD
   ========================================================= */
let renderer, scene, camera, hemiLight, sunLight, ambientLight;
let skyMesh, skyUniforms, sunSprite, moonSprite, stars, cloudGroup, cloudMat;
let waterMesh, waterUniforms;
let worldGroup, terrainMesh, seabedGroup, dockGroup, propsGroup;
let playerGroup, playerParts, playerLabel, rodRoot, rodUpper, rodTip;
let npcGroup, npcData, npcLabel, npcInteractPos;
let boatGroup, boatBuiltFor = -2;
let peersGroup;
let lineMesh, lineGeo, linePositions;
let bobberGroup, fishShadow, catchFishSprite;
let ambientFishGroup, ambientFish = [], ripplePool = [], splashPool = [];
let rainPoints, snowPoints, ashPoints, motePoints, fireflyPoints, birdGroup;
let lightningTimer = 8;
let cameraRig = { yaw: 0, pitch: 0.36, dist: 11, target: new THREE.Vector3(), shake: 0 };
let currentSurface = { type: 'land', y: 1 };
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpColor = new THREE.Color();

const waveHeight = (x, z, t) =>
  Math.sin(x * 0.34 + t * 1.15) * 0.11 +
  Math.sin(z * 0.41 - t * 0.9) * 0.09 +
  Math.sin((x + z) * 0.17 + t * 0.7) * 0.06;

function initThree() {
  const canvas = $('world');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9bd7cf, 32, 96);
  camera = new THREE.PerspectiveCamera(52, 1, 0.1, 260);

  hemiLight = new THREE.HemisphereLight(0xbfe8e0, 0x355a4a, 1.1);
  scene.add(hemiLight);
  ambientLight = new THREE.AmbientLight(0xffffff, 0.28);
  scene.add(ambientLight);
  sunLight = new THREE.DirectionalLight(0xfff0c8, 2.1);
  sunLight.position.set(22, 34, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -32;
  sunLight.shadow.camera.right = 32;
  sunLight.shadow.camera.top = 32;
  sunLight.shadow.camera.bottom = -32;
  sunLight.shadow.bias = -0.0008;
  sunLight.shadow.normalBias = 0.06;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // gradient sky dome
  skyUniforms = {
    top: { value: new THREE.Color('#6fd2d2') },
    bottom: { value: new THREE.Color('#ffe3a6') },
    offset: { value: 24 },
    exponent: { value: 0.72 }
  };
  skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(170, 20, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
      vertexShader: `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float offset; uniform float exponent; varying vec3 vWorld; void main(){ float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y; float f = pow(max(h, 0.0), exponent); gl_FragColor = vec4(mix(bottom, top, f), 1.0);\n        #include <colorspace_fragment>\n      }`
    })
  );
  scene.add(skyMesh);

  const sunTex = glowTexture('#fff3c4');
  sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
  sunSprite.scale.set(17, 17, 1);
  scene.add(sunSprite);
  const moonTex = glowTexture('#dce9ff');
  moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: 0xffffff, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  moonSprite.scale.set(11, 11, 1);
  scene.add(moonSprite);

  // stars
  const starPos = [];
  const srnd = mulberry32(77);
  for (let i = 0; i < 220; i++) {
    const a = srnd() * TAU, y = 0.15 + srnd() * 0.8, r = 140;
    starPos.push(Math.cos(a) * Math.sqrt(1 - y * y) * r, y * r, Math.sin(a) * Math.sqrt(1 - y * y) * r);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xeaf7ff, size: 0.85, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  scene.add(stars);

  // clouds
  cloudGroup = new THREE.Group();
  cloudMat = new THREE.MeshLambertMaterial({ color: 0xf7ffe9, flatShading: true, transparent: true, opacity: 0.92 });
  const crnd = mulberry32(31);
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    const n = 3 + Math.floor(crnd() * 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4 + crnd() * 5, 1.4 + crnd() * 1.8, 2.6 + crnd() * 2), cloudMat);
      m.position.set((j - n / 2) * 3.4 + crnd() * 2, crnd() * 1.6, crnd() * 2);
      cloud.add(m);
    }
    cloud.position.set((crnd() - 0.5) * 130, 22 + crnd() * 14, (crnd() - 0.5) * 120);
    cloud.userData.speed = 0.4 + crnd() * 0.9;
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);

  // water
  waterUniforms = {
    uTime: { value: 0 }, uShallow: { value: new THREE.Color('#55d7c5') }, uDeep: { value: new THREE.Color('#0a6e7c') },
    uFoam: { value: new THREE.Color('#e8fff3') }, uNight: { value: new THREE.Color('#071d38') }, uNightMix: { value: 0 }
  };
  const waterGeo = new THREE.PlaneGeometry(130, 130, 90, 90);
  waterMesh = new THREE.Mesh(waterGeo, new THREE.ShaderMaterial({
    uniforms: waterUniforms, transparent: true, depthWrite: true, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; varying vec3 vWorld;
      void main(){ vec3 p = position; float w = sin(p.x*.34 + uTime*1.15)*.11 + sin(p.y*.41 - uTime*.9)*.09 + sin((p.x+p.y)*.17 + uTime*.7)*.06; p.z += w; vWorld = (modelMatrix * vec4(p,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam; uniform vec3 uNight; uniform float uNightMix; varying vec3 vWorld;
      void main(){
        float r = length(vWorld.xz);
        float depth = smoothstep(15.0, 42.0, r);
        vec3 col = mix(uShallow, uDeep, depth);
        float waveA = sin(vWorld.x*.46 + vWorld.z*.33 + uTime*.85)*.5 + .5;
        float waveB = sin(vWorld.x*.21 - vWorld.z*.52 - uTime*.62)*.5 + .5;
        float bands = smoothstep(.68,.92, waveA) * smoothstep(.42,.78, waveB);
        col += bands * .05;
        float sparkle = pow(max(0.0, sin(vWorld.x*.8 - vWorld.z*1.1 + uTime*2.2)), 26.0);
        col += sparkle * .13;
        float a = atan(vWorld.z, vWorld.x);
        float shore = 1.0 - smoothstep(16.0, 19.5, r);
        float foamNoise = sin(r*2.4 + a*7.0 - uTime*1.5)*.5 + .5;
        float foam = smoothstep(.55,.92,foamNoise) * shore;
        col = mix(col, uFoam, foam*.18 + shore*.07);
        col = mix(col, uNight, uNightMix*.58);
        gl_FragColor = vec4(col, .94);
        #include <colorspace_fragment>
      }`
  }));
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0;
  scene.add(waterMesh);

  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  peersGroup = new THREE.Group();
  scene.add(peersGroup);

  // player
  playerParts = makeAngler({ hat: HATS[state.settings.hat]?.color || HATS[0].color, shirt: SHIRTS[state.settings.shirt]?.color || SHIRTS[0].color, skin: '#e7b185', rod: true, label: state.name });
  playerGroup = playerParts.group;
  playerGroup.position.set(player.x, 1.2, player.z);
  playerGroup.rotation.y = player.face;
  playerLabel = playerParts.label;
  rodRoot = playerParts.rodRoot; rodUpper = playerParts.rodUpper; rodTip = playerParts.rodTip;
  scene.add(playerGroup);

  // fishing line
  lineGeo = new THREE.BufferGeometry();
  linePositions = new Float32Array(18 * 3);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineMesh = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf8f1d0, transparent: true, opacity: 0.9 }));
  lineMesh.visible = false;
  lineMesh.frustumCulled = false;
  scene.add(lineMesh);

  // bobber
  bobberGroup = new THREE.Group();
  const bobTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 8), new THREE.MeshLambertMaterial({ color: 0xff5d4f }));
  bobTop.position.y = 0.1;
  const bobBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 8), new THREE.MeshLambertMaterial({ color: 0xfff3d0 }));
  bobBottom.position.y = -0.04;
  const bobAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 4), new THREE.MeshLambertMaterial({ color: 0xfff3d0 }));
  bobAntenna.position.y = 0.3;
  bobberGroup.add(bobTop, bobBottom, bobAntenna);
  bobberGroup.visible = false;
  scene.add(bobberGroup);

  // fish shadow under the bobber
  fishShadow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 18), new THREE.MeshBasicMaterial({ color: 0x05202a, transparent: true, opacity: 0.38, depthWrite: false }));
  fishShadow.rotation.x = -Math.PI / 2;
  fishShadow.visible = false;
  scene.add(fishShadow);

  // jumping catch sprite
  catchFishSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#ffffff'), transparent: true, depthWrite: false }));
  catchFishSprite.visible = false;
  catchFishSprite.scale.set(1.5, 1.05, 1);
  scene.add(catchFishSprite);

  // particles
  rainPoints = makePoints(320, 0xbfe9ff, 0.09, 0.7);
  snowPoints = makePoints(220, 0xffffff, 0.13, 0.9);
  ashPoints = makePoints(150, 0xff9a5c, 0.1, 0.85);
  motePoints = makePoints(90, 0x8ff5e0, 0.12, 0.9);
  fireflyPoints = makePoints(70, 0xd8ff9a, 0.11, 0.95);
  for (const p of [rainPoints, snowPoints, ashPoints, motePoints, fireflyPoints]) { p.visible = false; scene.add(p); }

  birdGroup = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xeff7e6, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const bird = new THREE.Group();
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.12), birdMat); w1.rotation.z = 0.4; w1.position.x = -0.35;
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.12), birdMat); w2.rotation.z = -0.4; w2.position.x = 0.35;
    bird.add(w1, w2);
    bird.userData = { a: i * 1.7, r: 17 + i * 4, h: 15 + i * 2, speed: 0.12 + i * 0.02 };
    birdGroup.add(bird);
  }
  scene.add(birdGroup);

  resize();
  applyQuality();
  window.addEventListener('resize', resize);
}

function makePoints(count, color, size, opacity) {
  const arr = new Float32Array(count * 3);
  const rnd = mulberry32(count * 17 + 9);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = (rnd() - 0.5) * 34;
    arr[i * 3 + 1] = rnd() * 16;
    arr[i * 3 + 2] = (rnd() - 0.5) * 34;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true }));
}

function renderBaseWidth() {
  const q = state.settings.quality;
  if (q === 'crisp') return 480;
  if (q === 'sharp') return 960;
  return isTouch ? 420 : 720;
}
function resize() {
  if (!renderer) return;
  const aspect = innerWidth / innerHeight;
  let rw = renderBaseWidth();
  let rh = Math.round(rw / aspect);
  if (rh > 920) { rh = 920; rw = Math.round(rh * aspect); }
  renderer.setSize(rw, rh, false);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
function applyQuality() {
  if (!renderer) return;
  const shadows = state.settings.quality === 'sharp' && !isTouch;
  renderer.shadowMap.enabled = shadows;
  sunLight.castShadow = shadows;
  scene.traverse((o) => { if (o.isMesh) o.material && (o.material.needsUpdate = true); });
  resize();
}

function chooseWeather() {
  const list = BIOME_WEATHER[islandData().biome] || ['clear'];
  let w = list[Math.floor(Math.random() * list.length)];
  if (Math.random() < 0.12) w = 'storm';
  state.weather = w;
  state.weatherTimer = 65 + Math.random() * 75;
  if (w === 'storm') toast('Storm clouds are rolling in. Rare fish love the pressure.');
  else if (w === 'rain') toast('A soft rain begins to fall.');
  else if (w === 'snow') toast('Snow drifts across the water.');
  else if (w === 'ash') toast('Warm ash floats on the wind.');
  else if (w === 'mist') toast('Mist curls around the island.');
  updateHud();
}

function updateEnvironment(dt) {
  const island = islandData();
  const prevTime = state.time;
  state.time = (state.time + dt / 300) % 1;
  if (state.time < prevTime) { state.day++; toast(`Day ${state.day} begins.`); }
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) chooseWeather();
  const sunAngle = (state.time - 0.25) * TAU;
  const sunH = Math.sin(sunAngle);
  const day = smoothstep(-0.18, 0.22, sunH);
  const night = 1 - day;
  const dusk = clamp(1 - Math.abs(sunH) * 4, 0, 1) * day;

  const top = tmpColor.set(island.sky[0]).lerp(new THREE.Color(island.night[0]), night * 0.9).clone();
  const bottom = new THREE.Color(island.sky[1]).lerp(new THREE.Color(island.night[1]), night * 0.88);
  if (dusk > 0) bottom.lerp(new THREE.Color(island.accent), dusk * 0.18);
  skyUniforms.top.value.copy(top);
  skyUniforms.bottom.value.copy(bottom);
  scene.fog.color.copy(bottom).lerp(new THREE.Color(island.water[1]), 0.22);
  scene.fog.near = 28 - night * 6;
  scene.fog.far = 92 - night * 18;

  const sunDist = 120;
  sunSprite.position.set(Math.cos(sunAngle) * sunDist, Math.sin(sunAngle) * sunDist, -35);
  sunSprite.material.opacity = clamp(day * 1.2, 0, 1);
  sunSprite.material.color.set('#fff3c4');
  moonSprite.position.set(-Math.cos(sunAngle) * sunDist, -Math.sin(sunAngle) * sunDist, 25);
  moonSprite.material.opacity = clamp(night * 1.1, 0, 0.9);
  stars.material.opacity = night * 0.85;
  cloudMat.color.set('#f7ffe9').lerp(new THREE.Color('#4b6073'), night * 0.65);
  birdGroup.visible = day > 0.35;

  sunLight.position.set(Math.cos(sunAngle) * 28 + player.x, Math.max(6, Math.sin(sunAngle) * 34), Math.sin(sunAngle) * 12 + player.z);
  sunLight.target.position.set(player.x, 0, player.z);
  sunLight.intensity = 0.18 + day * 2.05;
  sunLight.color.set('#ffd7a0').lerp(new THREE.Color('#fff6df'), day);
  hemiLight.intensity = 0.28 + day * 0.85;
  hemiLight.color.copy(bottom).lerp(new THREE.Color('#bfe8e0'), 0.5);
  hemiLight.groundColor.set(island.grass).lerp(new THREE.Color('#1b2b31'), night * 0.7);
  ambientLight.intensity = 0.12 + day * 0.23;

  waterUniforms.uTime.value = sceneTime;
  waterUniforms.uShallow.value.set(island.water[0]);
  waterUniforms.uDeep.value.set(island.water[1]);
  waterUniforms.uNightMix.value = night;
  waterUniforms.uFoam.value.set(island.biome === 'volcano' ? '#ffe0b3' : '#e8fff3');

  for (const cloud of cloudGroup.children) {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 75) cloud.position.x = -75;
  }
  for (const bird of birdGroup.children) {
    const u = bird.userData;
    u.a += dt * u.speed;
    bird.position.set(player.x + Math.cos(u.a) * u.r, u.h + Math.sin(u.a * 2) * 0.6, player.z + Math.sin(u.a) * u.r);
    bird.rotation.y = -u.a;
    bird.rotation.z = Math.sin(u.a * 4) * 0.12;
  }

  // weather particles
  const w = state.weather;
  rainPoints.visible = w === 'rain' || w === 'storm';
  snowPoints.visible = w === 'snow';
  ashPoints.visible = w === 'ash';
  motePoints.visible = island.biome === 'deep' || w === 'mist';
  fireflyPoints.visible = night > 0.5 && (island.biome === 'jungle' || island.biome === 'starter');
  if (rainPoints.visible) updateWeatherPoints(rainPoints, dt, w === 'storm' ? 12 : 8, 0.15, 0.05, true);
  if (snowPoints.visible) updateWeatherPoints(snowPoints, dt, 2.1, 0.3, 0.02, true);
  if (ashPoints.visible) updateWeatherPoints(ashPoints, dt, -1.1, 0.25, 0.03, false);
  if (motePoints.visible) updateWeatherPoints(motePoints, dt, 0.35, 0.2, 0.02, false);
  if (fireflyPoints.visible) updateWeatherPoints(fireflyPoints, dt, 0.18, 0.2, 0.02, false);

  if (w === 'storm') {
    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningTimer = 7 + Math.random() * 10;
      flashScreen(true);
      if (state.settings.sound) tone(70, 0.5, 'sawtooth', 0.02);
    }
  }
  document.getElementById('game').classList.toggle('night', night > 0.55);
}

function updateWeatherPoints(points, dt, fall, drift, size, resetTop) {
  const pos = points.geometry.attributes.position.array;
  const cx = boating ? boatState.x : player.x;
  const cz = boating ? boatState.z : player.z;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] += Math.sin(sceneTime + i) * drift * dt;
    pos[i + 1] -= fall * dt;
    pos[i + 2] += Math.cos(sceneTime * 0.7 + i) * drift * dt;
    if (fall > 0 && pos[i + 1] < -0.5) {
      pos[i] = cx + (Math.random() - 0.5) * 30;
      pos[i + 1] = 15 + Math.random() * 6;
      pos[i + 2] = cz + (Math.random() - 0.5) * 30;
    } else if (fall < 0 && pos[i + 1] > 14) {
      pos[i] = cx + (Math.random() - 0.5) * 26;
      pos[i + 1] = 0;
      pos[i + 2] = cz + (Math.random() - 0.5) * 26;
    }
  }
  points.geometry.attributes.position.needsUpdate = true;
  points.position.set(cx, 0, cz);
}

/* ---------------- island shape ---------------- */
function islandSeed() { return state.island * 13.7 + 3.1; }
function shoreRadius(angle) {
  const s = islandSeed();
  return 16.2 + Math.sin(angle * 3 + s) * 1.05 + Math.sin(angle * 5 + s * 1.7) * 0.55;
}
function landHeight(x, z) {
  const s = islandSeed();
  const r = Math.hypot(x, z), a = Math.atan2(z, x), R = shoreRadius(a);
  if (r >= R) return -1.4;
  const t = 1 - r / R;
  return 0.42 + 1.65 * Math.pow(t, 0.72) + Math.sin(a * 4 + s) * 0.16 * t + Math.sin(x * 0.55 + z * 0.4 + s) * 0.1 * t;
}
function surfaceInfo(x, z) {
  const onDock = Math.abs(x) < 1.9 && z > 13.1 && z < 25.3;
  if (onDock) return { type: 'dock', y: 1.45 };
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  if (r < shoreRadius(a) - 0.2) return { type: 'land', y: landHeight(x, z) };
  return { type: 'water', y: waveHeight(x, z, sceneTime) };
}
function groundHeightAt(x, z) {
  const info = surfaceInfo(x, z);
  return info.type === 'water' ? 0 : info.y;
}

function buildTerrain() {
  const island = islandData();
  const s = islandSeed();
  const rings = 13, segs = 64;
  const positions = [], colors = [];
  const sand = new THREE.Color(island.sand);
  const grass = new THREE.Color(island.grass);
  const rock = new THREE.Color(island.rock);
  const wet = new THREE.Color(island.sand).lerp(new THREE.Color('#6e8e88'), 0.35);
  const snow = new THREE.Color('#e8f2f2');
  const rnd = mulberry32(90 + state.island * 31);
  const addTri = (ax, ay, az, bx, by, bz, cx, cy, cz, color) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  };
  const faceColor = (h, x, z, r, angle) => {
    let c;
    if (h < 0.58) c = wet.clone();
    else if (h < 1.02) c = sand.clone();
    else if (island.biome === 'snow' && h > 1.25) c = snow.clone();
    else c = grass.clone();
    const n = Math.sin(x * 1.4 + z * 1.1 + s) + Math.cos(x * 2.2 - z * 1.7 + s * 1.3);
    if (n > 1.35 && h > 1.0) c.lerp(rock, 0.55);
    if (island.biome === 'volcano' && h > 1.15) c.lerp(rock, 0.42);
    if (island.biome === 'deep' && h > 1.2) c.lerp(rock, 0.32);
    if (island.biome === 'tropical' && n > 1.2 && h > 1.0) c.lerp(new THREE.Color('#e9a06e'), 0.18);
    if (island.biome === 'volcano' && h > 1.45 && rnd() < 0.06) c = new THREE.Color('#ff6d3b');
    c.offsetHSL((rnd() - 0.5) * 0.015, 0, (rnd() - 0.5) * 0.035);
    return c;
  };
  for (let ring = 0; ring < rings; ring++) {
    const f0 = ring / rings, f1 = (ring + 1) / rings;
    for (let i = 0; i < segs; i++) {
      const a0 = i / segs * TAU, a1 = (i + 1) / segs * TAU;
      const R0 = shoreRadius(a0) * f0, R1 = shoreRadius(a1) * f0;
      const R2 = shoreRadius(a0) * f1, R3 = shoreRadius(a1) * f1;
      const ax = Math.cos(a0) * R0, az = Math.sin(a0) * R0;
      const bx = Math.cos(a1) * R1, bz = Math.sin(a1) * R1;
      const cx2 = Math.cos(a0) * R2, cz2 = Math.sin(a0) * R2;
      const dx = Math.cos(a1) * R3, dz = Math.sin(a1) * R3;
      const ay = landHeight(ax, az), by = landHeight(bx, bz), cy2 = landHeight(cx2, cz2), dy = landHeight(dx, dz);
      const h1 = (ay + by + cy2) / 3, h2 = (by + dy + cy2) / 3;
      const c1 = faceColor(h1, ax, az, R0, a0), c2 = faceColor(h2, bx, bz, R1, a1);
      addTri(ax, ay, az, bx, by, bz, cx2, cy2, cz2, c1);
      addTri(bx, by, bz, dx, dy, dz, cx2, cy2, cz2, c2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  worldGroup.add(terrainMesh);

  // seabed
  seabedGroup = new THREE.Group();
  const seabedColor = new THREE.Color(island.sand).lerp(new THREE.Color(island.water[1]), 0.5);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(62, 36), new THREE.MeshLambertMaterial({ color: seabedColor }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.1;
  floor.receiveShadow = true;
  seabedGroup.add(floor);
  const srnd = mulberry32(120 + state.island * 11);
  for (let i = 0; i < 26; i++) {
    const a = srnd() * TAU, r = 19 + srnd() * 18;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const size = 0.3 + srnd() * 0.8;
    const rockMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), new THREE.MeshLambertMaterial({ color: island.rock, flatShading: true }));
    rockMesh.position.set(x, -1.9 + size * 0.3, z);
    rockMesh.rotation.set(srnd() * 2, srnd() * 2, srnd() * 2);
    rockMesh.castShadow = true;
    seabedGroup.add(rockMesh);
  }
  if (island.biome === 'tropical' || island.biome === 'deep') {
    for (let i = 0; i < 18; i++) {
      const a = srnd() * TAU, r = 18 + srnd() * 12;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const coral = new THREE.Mesh(new THREE.ConeGeometry(0.18 + srnd() * 0.25, 0.8 + srnd() * 1.4, 5), new THREE.MeshLambertMaterial({ color: [island.accent, '#ff8fa3', '#7ef0d0', '#ffc46b'][i % 4], flatShading: true }));
      coral.position.set(x, -1.9, z);
      seabedGroup.add(coral);
    }
  }
  worldGroup.add(seabedGroup);

  // shoreline details
  const detail = new THREE.Group();
  for (let i = 0; i < 30; i++) {
    const a = srnd() * TAU, r = shoreRadius(a) - 0.35;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 2.5 && z > 10) continue;
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), new THREE.MeshLambertMaterial({ color: i % 3 === 0 ? '#ffb3a2' : i % 3 === 1 ? '#fff0c8' : '#e3c8ff' }));
    shell.position.set(x, landHeight(x, z) + 0.05, z);
    shell.rotation.y = srnd() * TAU;
    detail.add(shell);
  }
  worldGroup.add(detail);
}

function buildDock() {
  dockGroup = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#9a6d49', flatShading: true });
  const wood2 = new THREE.MeshLambertMaterial({ color: '#b98355', flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: '#624a3d', flatShading: true });
  for (let i = 0; i < 15; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.74), i % 2 ? wood : wood2);
    plank.position.set(0, 1.45, 13.5 + i * 0.78);
    plank.castShadow = true; plank.receiveShadow = true;
    dockGroup.add(plank);
  }
  for (const z of [14.4, 18.2, 22.1, 25.0]) {
    for (const x of [-1.72, 1.72]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.5, 6), dark);
      post.position.set(x, 0.05, z);
      post.castShadow = true;
      dockGroup.add(post);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 6), wood2);
      cap.position.set(x, 1.82, z);
      dockGroup.add(cap);
    }
  }
  // low side rails
  for (const x of [-1.72, 1.72]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 9.2), wood2);
    rail.position.set(x, 2.02, 19.4);
    dockGroup.add(rail);
    for (let z = 15.2; z < 24.5; z += 2.2) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), wood);
      r.position.set(x, 1.75, z);
      dockGroup.add(r);
    }
  }
  // end platform
  const end = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 2.4), wood2);
  end.position.set(0, 1.43, 24.6);
  end.castShadow = true; end.receiveShadow = true;
  dockGroup.add(end);
  for (const x of [-2.35, 2.35]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 6), dark);
    p.position.set(x, 0.02, 25.6); p.castShadow = true; dockGroup.add(p);
  }
  // lanterns
  const lampMat = new THREE.MeshLambertMaterial({ color: '#ffd166', emissive: '#ffb547', emissiveIntensity: 1.2 });
  for (const x of [-2.2, 2.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 5), dark);
    post.position.set(x, 2.6, 24.9); dockGroup.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.3), lampMat);
    lamp.position.set(x, 3.82, 24.9); dockGroup.add(lamp);
    const light = new THREE.PointLight(0xffb55c, 0.9, 9, 2);
    light.position.set(x, 3.7, 24.9); dockGroup.add(light);
  }
  // crates & barrels
  const crateMat = new THREE.MeshLambertMaterial({ color: '#a77a4e', flatShading: true });
  for (const [x, z, s] of [[1.15, 23.2, 0.55], [-1.2, 22.6, 0.42], [1.0, 16.2, 0.48]]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    crate.position.set(x, 1.45 + s / 2, z); crate.rotation.y = 0.2;
    crate.castShadow = true; dockGroup.add(crate);
  }
  // mooring post
  const moor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.5, 6), dark);
  moor.position.set(3.0, 0.75, 21.4); moor.castShadow = true; dockGroup.add(moor);
  worldGroup.add(dockGroup);

  addInteractable({ x: 1.3, z: 24.0, y: 1.45, radius: 3.3, label: 'ISLAND FERRY', icon: '🗺️', action: 'map' });
}

function addInteractable(data) { interactables.push(data); }

/* ---------------- props & vegetation ---------------- */
function addMesh(geo, mat, parent, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
}
function makePalm(x, z, scale, rnd) {
  const island = islandData();
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#8d6044', flatShading: true });
  const leafMat = new THREE.MeshLambertMaterial({ color: island.leaf, flatShading: true });
  const leafMat2 = new THREE.MeshLambertMaterial({ color: shiftHex(island.leaf, 0.03, 0.05, 0.05), flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.25, 3.4, 6), trunkMat);
  trunk.position.y = 1.7; trunk.rotation.z = 0.1; trunk.castShadow = true; g.add(trunk);
  const crown = new THREE.Group();
  crown.position.set(0.34, 3.3, 0);
  g.add(crown);
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Group();
    frond.rotation.y = i / 7 * TAU + rnd() * 0.25;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.055, 0.32), i % 2 ? leafMat : leafMat2);
    leaf.position.x = 0.85; leaf.rotation.z = -0.24; leaf.castShadow = true;
    frond.add(leaf);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.045, 0.24), leafMat2);
    tip.position.set(1.5, -0.25, 0); tip.rotation.z = -0.45; frond.add(tip);
    frond.userData.base = frond.rotation.z;
    frond.userData.sway = 0.04 + rnd() * 0.04;
    crown.add(frond);
  }
  for (let i = 0; i < 3; i++) {
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), new THREE.MeshLambertMaterial({ color: '#6f4a32' }));
    coco.position.set((rnd() - 0.5) * 0.5, -0.1, (rnd() - 0.5) * 0.5); g.add(coco);
  }
  g.userData.sway = { crown, speed: 0.6 + rnd() * 0.4, base: crown.rotation.z };
  swaying.push(g.userData.sway);
  worldGroup.add(g);
  return g;
}
function makePine(x, z, scale, rnd) {
  const island = islandData();
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#765844', flatShading: true });
  const green = new THREE.MeshLambertMaterial({ color: island.biome === 'snow' ? '#6f9c8f' : '#3c7c55', flatShading: true });
  const capMat = new THREE.MeshLambertMaterial({ color: '#e8f4f2', flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.0, 6), trunkMat);
  trunk.position.y = 1; trunk.castShadow = true; g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5 - i * 0.34, 1.7, 7), green);
    cone.position.y = 1.65 + i * 0.85; cone.castShadow = true; g.add(cone);
    if (island.biome === 'snow') {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.08 - i * 0.3, 0.65, 7), capMat);
      cap.position.y = 2.35 + i * 0.82; g.add(cap);
    }
  }
  worldGroup.add(g);
  return g;
}
function makeJungleTree(x, z, scale, rnd) {
  const island = islandData();
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 3.4, 6), new THREE.MeshLambertMaterial({ color: '#665238', flatShading: true }));
  trunk.position.y = 1.7; trunk.castShadow = true; g.add(trunk);
  const leafMats = [new THREE.MeshLambertMaterial({ color: island.leaf, flatShading: true }), new THREE.MeshLambertMaterial({ color: shiftHex(island.leaf, 0.04, 0.08, 0.06), flatShading: true }), new THREE.MeshLambertMaterial({ color: shiftHex(island.leaf, -0.03, 0, -0.06), flatShading: true })];
  for (let i = 0; i < 4; i++) {
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + rnd() * 0.5, 0), leafMats[i % 3]);
    canopy.position.set((rnd() - 0.5) * 2.2, 3.4 + rnd() * 1.2, (rnd() - 0.5) * 2.2);
    canopy.scale.y = 0.7; canopy.castShadow = true; g.add(canopy);
  }
  for (let i = 0; i < 3; i++) {
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2 + rnd() * 1.6, 3), new THREE.MeshLambertMaterial({ color: '#4b8b52' }));
    vine.position.set((rnd() - 0.5) * 2.4, 2.8, (rnd() - 0.5) * 2.4); g.add(vine);
  }
  worldGroup.add(g);
  return g;
}
function makeBush(x, z, scale, color) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + Math.random() * 0.2, 0), mat);
    b.position.set((i - 1) * 0.38, 0.25 + (i === 1 ? 0.18 : 0), (i % 2) * 0.16);
    b.scale.y = 0.8; b.castShadow = true; g.add(b);
  }
  g.scale.setScalar(scale);
  worldGroup.add(g);
  return g;
}
function makeGrass(x, z, scale, color) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45 + Math.random() * 0.2, 0.04), mat);
    blade.position.set((i - 1) * 0.1, 0.23, (Math.random() - 0.5) * 0.1);
    blade.rotation.z = (i - 1) * 0.18; blade.castShadow = false;
    g.add(blade);
  }
  g.scale.setScalar(scale);
  worldGroup.add(g);
  return g;
}
function makeRock(x, z, scale, color, rnd) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + rnd() * 0.5, 0), new THREE.MeshLambertMaterial({ color, flatShading: true }));
  m.position.y = 0.45; m.scale.set(1, 0.75 + rnd() * 0.4, 0.9); m.rotation.set(rnd(), rnd() * TAU, rnd() * 0.4); m.castShadow = true; g.add(m);
  g.scale.setScalar(scale);
  worldGroup.add(g);
  return g;
}
function makeFlower(x, z, color) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.32, 3), new THREE.MeshLambertMaterial({ color: '#4f8c58' }));
  stem.position.y = 0.16; g.add(stem);
  const petalMat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.13), petalMat);
    p.position.set(Math.cos(i / 4 * TAU) * 0.09, 0.34, Math.sin(i / 4 * TAU) * 0.09);
    p.rotation.y = i / 4 * TAU; g.add(p);
  }
  const center = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), new THREE.MeshLambertMaterial({ color: '#ffd166' }));
  center.position.y = 0.37; g.add(center);
  worldGroup.add(g);
  return g;
}
function makeCrystal(x, z, scale, color, rnd) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45, flatShading: true });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18 + rnd() * 0.2, 0.8 + rnd() * 1.1, 4), mat);
    c.position.set((rnd() - 0.5) * 0.7, 0.45 + rnd() * 0.3, (rnd() - 0.5) * 0.7);
    c.rotation.z = (rnd() - 0.5) * 0.5; c.castShadow = true; g.add(c);
  }
  g.scale.setScalar(scale);
  worldGroup.add(g);
  return g;
}
function makeCoral(x, z, scale, rnd) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const colors = ['#ff8a7a', '#ffcf6e', '#8ce8d4', '#c79aff', '#ff9ac4'];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshLambertMaterial({ color: colors[(i + Math.floor(rnd() * 5)) % colors.length], flatShading: true });
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.12 + rnd() * 0.12, 0.6 + rnd() * 1.1, 5), mat);
    c.position.set((rnd() - 0.5) * 0.9, 0.3 + rnd() * 0.3, (rnd() - 0.5) * 0.9);
    c.rotation.z = (rnd() - 0.5) * 0.8; c.castShadow = true; g.add(c);
  }
  g.scale.setScalar(scale);
  worldGroup.add(g);
  return g;
}
function makeTiki(x, z, rnd) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 2.3, 6), new THREE.MeshLambertMaterial({ color: '#8c5d3c', flatShading: true }));
  post.position.y = 1.15; post.castShadow = true; g.add(post);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 6), new THREE.MeshLambertMaterial({ color: '#ffb347', emissive: '#ff7b2d', emissiveIntensity: 1.1 }));
  flame.position.y = 2.55; g.add(flame);
  const light = new THREE.PointLight(0xff9a4d, 1.1, 8, 2);
  light.position.y = 2.6; g.add(light);
  g.userData.flame = flame; g.userData.light = light; g.userData.phase = rnd() * 6;
  flickers.push(g.userData);
  worldGroup.add(g);
  return g;
}
function makeSnowman(x, z) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const snow = new THREE.MeshLambertMaterial({ color: '#f4fbff', flatShading: true });
  for (const [y, r] of [[0.45, 0.48], [1.05, 0.36], [1.53, 0.27]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), snow);
    b.position.y = y; b.castShadow = true; g.add(b);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 4), new THREE.MeshLambertMaterial({ color: '#ff8a4c' }));
  nose.position.set(0, 1.55, 0.28); nose.rotation.x = Math.PI / 2; g.add(nose);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 6), new THREE.MeshLambertMaterial({ color: '#24364e' }));
  hat.position.y = 1.84; g.add(hat);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 6), hat.material);
  top.position.y = 2.0; g.add(top);
  for (const x2 of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), new THREE.MeshBasicMaterial({ color: '#132033' }));
    eye.position.set(x2, 1.6, 0.26); g.add(eye);
  }
  worldGroup.add(g);
}
function makeCampfire(x, z) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const logMat = new THREE.MeshLambertMaterial({ color: '#6c4b35', flatShading: true });
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 5), logMat);
    log.position.y = 0.12; log.rotation.z = Math.PI / 2; log.rotation.y = i / 4 * Math.PI; g.add(log);
  }
  const flameMat = new THREE.MeshLambertMaterial({ color: '#ffb347', emissive: '#ff6a2d', emissiveIntensity: 1.3 });
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * 0.04, 0.6 + i * 0.15, 5), flameMat);
    f.position.set((i - 1) * 0.1, 0.45 + i * 0.1, 0); g.add(f);
  }
  const light = new THREE.PointLight(0xff8d4d, 1.2, 9, 2);
  light.position.y = 0.8; g.add(light);
  g.userData.light = light; g.userData.phase = 2.4;
  flickers.push(g.userData);
  worldGroup.add(g);
}
function makeShopStall(x, z) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  g.rotation.y = 0.18;
  const wood = new THREE.MeshLambertMaterial({ color: '#8d5f3f', flatShading: true });
  const cream = new THREE.MeshLambertMaterial({ color: '#f4e0b2', flatShading: true });
  const coral = new THREE.MeshLambertMaterial({ color: '#e77b64', flatShading: true });
  for (const [px, pz] of [[-1.4, -0.8], [1.4, -0.8], [-1.4, 0.8], [1.4, 0.8]]) {
    addMesh(new THREE.CylinderGeometry(0.09, 0.11, 2.5, 5), wood, g, px, 1.25, pz);
  }
  addMesh(new THREE.BoxGeometry(3.0, 0.18, 1.7), wood, g, 0, 1.05, 0);
  addMesh(new THREE.BoxGeometry(3.2, 0.2, 1.9), wood, g, 0, 2.5, 0);
  for (let i = 0; i < 7; i++) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 2.2), i % 2 ? cream : coral);
    a.position.set(-1.5 + i * 0.5, 2.66, 0); a.rotation.z = 0.06; a.castShadow = true; g.add(a);
  }
  for (let i = 0; i < 4; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), i % 2 ? cream : wood);
    crate.position.set(-1 + i * 0.55, 1.28, 0.55); g.add(crate);
  }
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabel('MARKET', '#ffe9a6', 'rgba(45,27,16,.9)', 38), transparent: true, depthWrite: false }));
  label.position.set(0, 3.25, 0.2); label.scale.set(2.9, 0.55, 1); g.add(label);
  const coin = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#ffd166'), transparent: true, depthWrite: false, opacity: 0.8 }));
  coin.position.set(1.55, 2.95, 0.2); coin.scale.set(0.8, 0.8, 1); g.add(coin);
  g.userData.coin = coin;
  worldGroup.add(g);
  addInteractable({ x, z, y: landHeight(x, z), radius: 3.4, label: 'HARBOR SHOP', icon: '🛒', action: 'shop' });
  return g;
}
function makeQuestBoard(x, z) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  g.rotation.y = -0.3;
  const wood = new THREE.MeshLambertMaterial({ color: '#76543c', flatShading: true });
  const board = new THREE.MeshLambertMaterial({ color: '#b88958', flatShading: true });
  addMesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 5), wood, g, -0.65, 1.1, 0);
  addMesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 5), wood, g, 0.65, 1.1, 0);
  addMesh(new THREE.BoxGeometry(1.7, 1.25, 0.14), board, g, 0, 1.55, 0);
  for (let i = 0; i < 3; i++) {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.02), new THREE.MeshLambertMaterial({ color: '#f7efcd' }));
    paper.position.set(-0.45 + i * 0.45, 1.55, 0.09); paper.rotation.z = (i - 1) * 0.08; g.add(paper);
  }
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabel('QUESTS', '#ffe9a6', 'rgba(45,27,16,.9)', 38), transparent: true, depthWrite: false }));
  label.position.set(0, 2.45, 0.2); label.scale.set(2.3, 0.48, 1); g.add(label);
  worldGroup.add(g);
  addInteractable({ x, z, y: landHeight(x, z), radius: 3.2, label: 'QUEST BOARD', icon: '📜', action: 'quests' });
  return g;
}

let swaying = [];
let flickers = [];
let animatedShaders = [];
let ambientAnglers = [];

function makeFaceTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#273043';
  ctx.fillRect(19, 25, 6, 7); ctx.fillRect(39, 25, 6, 7);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(21, 26, 2, 2); ctx.fillRect(41, 26, 2, 2);
  ctx.fillStyle = '#e08a7a';
  ctx.fillRect(13, 36, 6, 3); ctx.fillRect(45, 36, 6, 3);
  ctx.fillStyle = '#8a4d43';
  ctx.fillRect(27, 40, 10, 2); ctx.fillRect(24, 38, 2, 2); ctx.fillRect(38, 38, 2, 2);
  const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAngler(opts = {}) {
  const group = new THREE.Group();
  const shirtColor = opts.shirt || '#36a89b';
  const hatColor = opts.hat || '#e7a94f';
  const skin = opts.skin || '#e7b185';
  const pants = opts.pants || '#2d4b63';
  const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor, flatShading: true });
  const skinMat = new THREE.MeshLambertMaterial({ color: skin, flatShading: true });
  const pantsMat = new THREE.MeshLambertMaterial({ color: pants, flatShading: true });
  const shoeMat = new THREE.MeshLambertMaterial({ color: '#413a3e', flatShading: true });
  const hatMat = new THREE.MeshLambertMaterial({ color: hatColor, flatShading: true });
  const darkHat = new THREE.MeshLambertMaterial({ color: shiftHex(hatColor, 0, -0.05, -0.12), flatShading: true });

  const legL = new THREE.Group(); legL.position.set(-0.19, 0.88, 0);
  const legR = new THREE.Group(); legR.position.set(0.19, 0.88, 0);
  for (const [leg, x] of [[legL, -0.19], [legR, 0.19]]) {
    addMesh(new THREE.BoxGeometry(0.26, 0.58, 0.3), pantsMat, leg, 0, -0.29, 0);
    addMesh(new THREE.BoxGeometry(0.3, 0.16, 0.42), shoeMat, leg, 0, -0.6, 0.06);
  }
  group.add(legL, legR);
  addMesh(new THREE.BoxGeometry(0.72, 0.74, 0.46), shirtMat, group, 0, 1.25, 0);
  addMesh(new THREE.BoxGeometry(0.76, 0.16, 0.48), darkHat, group, 0, 0.91, 0);
  const armL = new THREE.Group(); armL.position.set(-0.45, 1.52, 0);
  const armR = new THREE.Group(); armR.position.set(0.45, 1.52, 0);
  for (const arm of [armL, armR]) {
    addMesh(new THREE.BoxGeometry(0.19, 0.58, 0.22), shirtMat, arm, 0, -0.28, 0);
    addMesh(new THREE.BoxGeometry(0.17, 0.16, 0.18), skinMat, arm, 0, -0.6, 0);
  }
  group.add(armL, armR);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.54), skinMat);
  head.position.y = 1.98; head.castShadow = true; group.add(head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.42), new THREE.MeshBasicMaterial({ map: makeFaceTexture(), transparent: true, depthWrite: false }));
  face.position.set(0, 1.99, 0.276); group.add(face);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 10), hatMat);
  brim.position.y = 2.25; brim.castShadow = true; group.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.22, 8), hatMat);
  crown.position.y = 2.38; crown.castShadow = true; group.add(crown);
  addMesh(new THREE.BoxGeometry(0.66, 0.06, 0.66), darkHat, group, 0, 2.31, 0);

  let rodRoot = null, rodUpper = null, rodTip = null;
  if (opts.rod !== false) {
    rodRoot = new THREE.Group();
    rodRoot.position.set(0, -0.62, 0.13);
    rodRoot.rotation.set(-0.72, 0, -0.12);
    const rodMat = new THREE.MeshLambertMaterial({ color: '#5a4638', flatShading: true });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.36, 5), rodMat);
    grip.position.y = 0.05; rodRoot.add(grip);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.72, 5), rodMat);
    lower.position.y = 0.55; rodRoot.add(lower);
    rodUpper = new THREE.Group(); rodUpper.position.y = 0.9; rodRoot.add(rodUpper);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.024, 0.78, 5), rodMat);
    upper.position.y = 0.38; rodUpper.add(upper);
    rodTip = new THREE.Object3D(); rodTip.position.y = 0.8; rodUpper.add(rodTip);
    const reel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.1), new THREE.MeshLambertMaterial({ color: '#d5ad72' }));
    reel.position.set(0, 0.17, 0.06); rodRoot.add(reel);
    armR.add(rodRoot);
  }
  if (opts.label) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabel(opts.label), transparent: true, depthWrite: false }));
    sprite.position.y = 2.95; sprite.scale.set(2.4, 0.48, 1); group.add(sprite);
  }
  return { group, legL, legR, armL, armR, head, rodRoot, rodUpper, rodTip, face };
}

function buildNPC() {
  const island = islandData();
  const npcX = -1.8, npcZ = 13.1;
  npcData = makeAngler({
    hat: island.accent, shirt: island.biome === 'snow' ? '#6f9cc1' : island.biome === 'volcano' ? '#8d5d4d' : island.biome === 'deep' ? '#5966a6' : '#4f9b78',
    skin: island.biome === 'snow' ? '#f0c7a4' : '#d8a276', label: island.npc
  });
  npcGroup = npcData.group;
  npcGroup.position.set(npcX, landHeight(npcX, npcZ), npcZ);
  npcGroup.rotation.y = Math.PI * 0.82;
  worldGroup.add(npcGroup);
  npcLabel = npcGroup.children[npcGroup.children.length - 1];
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabel('!', '#ffe9a6', 'rgba(197,119,38,.9)', 54), transparent: true, depthWrite: false }));
  marker.position.set(0, 3.55, 0); marker.scale.set(0.62, 0.72, 1); npcGroup.add(marker);
  npcGroup.userData.marker = marker;
  npcInteractPos = { x: npcX, z: npcZ, y: landHeight(npcX, npcZ) };
  addInteractable({ x: npcX, z: npcZ, y: landHeight(npcX, npcZ), radius: 3.2, label: 'TALK TO ' + island.npc.toUpperCase(), icon: '💬', action: 'npc' });
}

function buildAmbientAnglers() {
  ambientAnglers = [];
  const spots = [{ x: -1.05, z: 21.2, hat: '#d98a5f', shirt: '#5b7fc4', name: 'Mira' }, { x: 1.15, z: 18.8, hat: '#6fc7a4', shirt: '#c77f52', name: 'Kai' }];
  for (const spot of spots) {
    const a = makeAngler({ hat: spot.hat, shirt: spot.shirt, skin: spot.skin || '#e0ae7c', label: spot.name, rod: true });
    a.group.position.set(spot.x, 1.45, spot.z);
    a.group.rotation.y = 0;
    a.group.scale.setScalar(0.92);
    worldGroup.add(a.group);
    a.group.updateMatrixWorld(true);
    const rodTipWorld = new THREE.Vector3();
    a.rodTip.getWorldPosition(rodTipWorld);
    const end = new THREE.Vector3(spot.x + (spot.x < 0 ? -2.4 : 2.2), 0.05, spot.z + 3.4);
    const lineGeo2 = new THREE.BufferGeometry().setFromPoints([rodTipWorld, end]);
    const line = new THREE.Line(lineGeo2, new THREE.LineBasicMaterial({ color: 0xe7f4de, transparent: true, opacity: 0.55 }));
    worldGroup.add(line);
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshLambertMaterial({ color: '#ff8a6b' }));
    bob.position.copy(end); worldGroup.add(bob);
    ambientAnglers.push({ ...a, bob, base: 1.45, phase: Math.random() * 6 });
  }
}

function makeBoat(index) {
  boatRider = null;
  if (boatGroup) { scene.remove(boatGroup); disposeObject(boatGroup); boatGroup = null; }
  if (index < 0 || index >= BOATS.length) return;
  const boat = BOATS[index];
  boatGroup = new THREE.Group();
  const hullMat = new THREE.MeshLambertMaterial({ color: boat.color, flatShading: true });
  const trimMat = new THREE.MeshLambertMaterial({ color: boat.trim, flatShading: true });
  const sailMat = new THREE.MeshLambertMaterial({ color: boat.sail, flatShading: true, side: THREE.DoubleSide });
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.9); shape.lineTo(0.82, 0.95); shape.lineTo(1.0, -1.1); shape.lineTo(0.55, -1.72);
  shape.lineTo(-0.55, -1.72); shape.lineTo(-1.0, -1.1); shape.lineTo(-0.82, 0.95); shape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: false });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.45; hull.castShadow = true; hull.receiveShadow = true;
  boatGroup.add(hull);
  const rim = new THREE.LineSegments(new THREE.EdgesGeometry(hullGeo), new THREE.LineBasicMaterial({ color: boat.trim }));
  rim.rotation.copy(hull.rotation); rim.position.copy(hull.position); boatGroup.add(rim);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 2.5), trimMat);
  floor.position.y = 0.58; boatGroup.add(floor);
  for (const z of [-0.45, 0.6]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.28), trimMat);
    bench.position.set(0, 0.7, z); boatGroup.add(bench);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.6, 5), trimMat);
  mast.position.set(0, 1.75, -0.3); mast.castShadow = true; boatGroup.add(mast);
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 2.15, 0, 1.35, 0.25, 0], 3));
  sailGeo.setIndex([0, 1, 2]); sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0.05, 1.0, -0.26); sail.rotation.y = Math.PI / 2; sail.castShadow = true; boatGroup.add(sail);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.82), new THREE.MeshLambertMaterial({ color: boat.trim }));
  stripe.position.set(0.4, 1.4, -0.2); stripe.rotation.z = 0.6; boatGroup.add(stripe);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.03), sailMat);
  flag.position.set(0.22, 3.1, -0.3); boatGroup.add(flag);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), new THREE.MeshLambertMaterial({ color: '#ffd166', emissive: '#ffb347', emissiveIntensity: 1.1 }));
  lantern.position.set(0, 0.95, 1.15); boatGroup.add(lantern);
  const light = new THREE.PointLight(0xffb55c, 0.7, 8, 2);
  light.position.set(0, 1.1, 1.1); boatGroup.add(light);
  boatGroup.userData = { sail, flag, lantern, light };
  boatGroup.position.set(4.3, waveHeight(4.3, 21.4, sceneTime) + 0.05, 21.4);
  boatGroup.rotation.y = 0.25;
  scene.add(boatGroup);
  boatBuiltFor = index;
}

function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map && m.map.isCanvasTexture) m.map.dispose();
        m.dispose();
      }
    }
  });
}

let floaters = [];

function makeWaterfall(x, z) {
  const g = new THREE.Group();
  const baseY = landHeight(x, z);
  g.position.set(x, baseY, z);
  const rockMat = new THREE.MeshLambertMaterial({ color: '#6b7868', flatShading: true });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 - i * 0.3, 0), rockMat);
    r.position.set((i - 1) * 1.1, 1.2 + i * 0.8, 0); r.scale.set(1.4, 1.7, 1.1); r.castShadow = true; g.add(r);
  }
  const uniforms = { uTime: { value: 0 } };
  const fallMat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ float stripe=sin(vUv.y*38.0-uTime*7.0+vUv.x*8.0)*.5+.5; vec3 col=mix(vec3(.55,.9,1.0),vec3(.92,1.0,1.0),stripe); float edge=smoothstep(0.0,.12,vUv.x)*smoothstep(1.0,.88,vUv.x); gl_FragColor=vec4(col, .7*edge);\n      #include <colorspace_fragment>\n    }`
  });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.4, 1, 12), fallMat);
  fall.position.set(0.4, 2.4, 0.95); fall.rotation.x = -0.12; g.add(fall);
  animatedShaders.push(uniforms);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.12, 12), new THREE.MeshLambertMaterial({ color: '#5ec9bf', transparent: true, opacity: 0.75 }));
  pool.position.set(0.4, 0.08, 2.0); g.add(pool);
  for (let i = 0; i < 12; i++) {
    const drop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: '#dffdf7', transparent: true, opacity: 0.7 }));
    drop.position.set(0.4 + (Math.random() - 0.5) * 2.2, 0.2 + Math.random() * 1.2, 1.7 + Math.random() * 1.2);
    g.add(drop);
  }
  worldGroup.add(g);
}
function makeVolcano(x, z) {
  const g = new THREE.Group();
  const baseY = landHeight(x, z);
  g.position.set(x, baseY, z);
  const rock = new THREE.MeshLambertMaterial({ color: '#4e403d', flatShading: true });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(4.8, 4.4, 9), rock);
  cone.position.y = 2.2; cone.castShadow = true; g.add(cone);
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.22, 9), new THREE.MeshLambertMaterial({ color: '#2b2424' }));
  crater.position.y = 4.3; g.add(crater);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(0.95, 9), new THREE.MeshBasicMaterial({ color: '#ff6b3d' }));
  lava.rotation.x = -Math.PI / 2; lava.position.y = 4.43; g.add(lava);
  const glow = new THREE.PointLight(0xff5a2d, 2.1, 18, 2); glow.position.y = 4.8; g.add(glow);
  for (let i = 0; i < 5; i++) {
    const ember = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: '#ffb45c' }));
    ember.position.set((Math.random() - 0.5) * 1.4, 4.7 + Math.random() * 1.4, (Math.random() - 0.5) * 1.4);
    g.add(ember); floaters.push({ mesh: ember, kind: 'ember', phase: Math.random() * 6, base: ember.position.y });
  }
  worldGroup.add(g);
}
function makeLavaCrack(x, z, rot) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z) + 0.03, z);
  g.rotation.y = rot;
  const mat = new THREE.MeshBasicMaterial({ color: '#ff6b3d', transparent: true, opacity: 0.88 });
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 1.8 + Math.random()), mat);
  crack.rotation.x = -Math.PI / 2; g.add(crack);
  worldGroup.add(g);
}
function makeJelly(x, z, color) {
  const g = new THREE.Group();
  const baseY = waveHeight(x, z, sceneTime) - 0.6;
  g.position.set(x, baseY, z);
  const mat = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.55, emissive: color, emissiveIntensity: 0.35, flatShading: true, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 5, 0, TAU, 0, Math.PI / 2), mat);
  g.add(dome);
  const tMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42 });
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.8 + Math.random() * 0.5, 0.035), tMat);
    t.position.set((i - 2) * 0.12, -0.45, 0); g.add(t);
  }
  g.userData = { baseY, phase: Math.random() * 6 };
  floaters.push({ mesh: g, kind: 'jelly', phase: Math.random() * 6, base: baseY });
  worldGroup.add(g);
}
function makeKelp(x, z, color) {
  const g = new THREE.Group();
  g.position.set(x, -0.2, z);
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4 + Math.random() * 0.9, 0.14), mat);
    k.position.set((i - 1) * 0.2, 0.7, (Math.random() - 0.5) * 0.2);
    k.rotation.z = (i - 1) * 0.12; g.add(k);
  }
  g.userData = { phase: Math.random() * 6, base: 0 };
  floaters.push({ mesh: g, kind: 'kelp', phase: Math.random() * 6, base: 0 });
  worldGroup.add(g);
}
function makeIceFloe(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0.03, z);
  const ice = new THREE.Mesh(new THREE.CylinderGeometry(0.9 + Math.random() * 0.7, 1.1, 0.18, 7), new THREE.MeshLambertMaterial({ color: '#dff5f7', flatShading: true }));
  g.add(ice);
  g.rotation.y = Math.random() * TAU;
  worldGroup.add(g);
}
function makeMonolith(x, z) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const stone = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 0.7), new THREE.MeshLambertMaterial({ color: '#354b5c', flatShading: true }));
  stone.position.y = 1.6; stone.rotation.z = 0.08; stone.castShadow = true; g.add(stone);
  const runeMat = new THREE.MeshBasicMaterial({ color: '#9f8cff' });
  for (let i = 0; i < 4; i++) {
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.03), runeMat);
    rune.position.set((i % 2 ? 0.22 : -0.22), 1.0 + i * 0.45, 0.37); g.add(rune);
  }
  worldGroup.add(g);
}
function makeFern(x, z, color) {
  const g = new THREE.Group();
  g.position.set(x, landHeight(x, z), z);
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.9), mat);
    leaf.position.set(Math.cos(i / 5 * TAU) * 0.32, 0.28, Math.sin(i / 5 * TAU) * 0.32);
    leaf.rotation.y = i / 5 * TAU; leaf.rotation.x = -0.45; leaf.castShadow = true; g.add(leaf);
  }
  worldGroup.add(g);
}

function scatterProps() {
  const island = islandData();
  const rnd = mulberry32(410 + state.island * 53);
  const used = [];
  const blocked = [
    { x: -4.5, z: 11.2, r: 3.4 }, { x: -1.8, z: 13.1, r: 3.0 }, { x: -6.8, z: 8.2, r: 3.9 },
    { x: 4.2, z: 8.8, r: 3.1 }, { x: 6.0, z: 5.2, r: 3.0 }, { x: 0, z: 19, r: 2.2 }
  ];
  const valid = (x, z, pad = 0.8) => {
    if (Math.hypot(x, z) > 14.7) return false;
    if (z > 9.5 && Math.abs(x) < 3.6) return false;
    if (blocked.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + pad)) return false;
    if (used.some((u) => Math.hypot(x - u.x, z - u.z) < 1.35 + pad)) return false;
    return true;
  };
  const place = (count, minR, maxR, fn) => {
    let attempts = 0;
    while (count > 0 && attempts < 220) {
      attempts++;
      const a = rnd() * TAU, r = minR + rnd() * (maxR - minR);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!valid(x, z)) continue;
      used.push({ x, z });
      fn(x, z, rnd);
      count--;
    }
  };

  if (island.biome === 'starter') {
    place(9, 4, 14, (x, z, r) => makePalm(x, z, 0.8 + r() * 0.35, r));
    place(11, 5, 14.5, (x, z) => makeBush(x, z, 0.7 + rnd() * 0.5, '#4f9d62'));
    place(15, 5, 14.5, (x, z) => makeFlower(x, z, ['#ffb3a2', '#ffe08a', '#f3a8dc'][Math.floor(rnd() * 3)]));
    place(4, 6, 13, (x, z) => makeRock(x, z, 0.6 + rnd() * 0.5, island.rock, rnd));
  } else if (island.biome === 'tropical') {
    place(8, 4, 14, (x, z, r) => makePalm(x, z, 0.75 + r() * 0.4, r));
    place(9, 7, 15, (x, z) => makeCoral(x, z, 0.8 + rnd() * 0.6, rnd));
    place(4, 5, 13, (x, z, r) => makeTiki(x, z, r()));
    place(10, 5, 14.5, (x, z) => makeFlower(x, z, ['#ff8fa3', '#ffd166', '#c79aff'][Math.floor(rnd() * 3)]));
    place(6, 5, 14, (x, z) => makeBush(x, z, 0.6 + rnd() * 0.4, '#4b9b6a'));
  } else if (island.biome === 'jungle') {
    place(13, 4, 14, (x, z, r) => makeJungleTree(x, z, 0.8 + r() * 0.45, r));
    place(12, 5, 14.5, (x, z) => makeFern(x, z, '#4c9b58'));
    place(8, 5, 14, (x, z) => makeBush(x, z, 0.8 + rnd() * 0.5, '#3d8b53'));
    place(9, 5, 14.5, (x, z) => makeFlower(x, z, ['#ff9ac4', '#f2f28a', '#b8ffc0'][Math.floor(rnd() * 3)]));
    makeWaterfall(-8.6, -9.2);
  } else if (island.biome === 'snow') {
    place(14, 4, 14, (x, z, r) => makePine(x, z, 0.75 + r() * 0.45, r));
    place(7, 6, 14, (x, z) => makeCrystal(x, z, 0.8 + rnd() * 0.6, '#bfefff', rnd));
    place(5, 6, 13, (x, z) => makeRock(x, z, 0.6 + rnd() * 0.6, '#8a9da2', rnd));
    makeSnowman(5.2, 6.4);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * TAU, r = 18 + rnd() * 8;
      makeIceFloe(Math.cos(a) * r, Math.sin(a) * r);
    }
  } else if (island.biome === 'volcano') {
    place(13, 4, 14, (x, z) => makeRock(x, z, 0.8 + rnd() * 0.8, rnd() < 0.5 ? '#554a46' : '#6f5a4b', rnd));
    place(8, 5, 14, (x, z) => makePine(x, z, 0.6 + rnd() * 0.3, rnd));
    for (let i = 0; i < 8; i++) {
      const a = rnd() * TAU, r = 6 + rnd() * 8;
      makeLavaCrack(Math.cos(a) * r, Math.sin(a) * r, rnd() * TAU);
    }
    makeVolcano(0, -10.2);
  } else {
    place(9, 5, 14, (x, z) => makeCrystal(x, z, 0.8 + rnd() * 0.8, rnd() < 0.5 ? '#9f8cff' : '#7ff0e2', rnd));
    place(7, 5, 14, (x, z) => makeRock(x, z, 0.7 + rnd() * 0.7, '#465e6d', rnd));
    place(6, 5, 13, (x, z) => makeCoral(x, z, 0.9 + rnd() * 0.6, rnd));
    for (let i = 0; i < 12; i++) {
      const a = rnd() * TAU, r = 17 + rnd() * 7;
      makeKelp(Math.cos(a) * r, Math.sin(a) * r, rnd() < 0.5 ? '#5fa88a' : '#7f74c9');
    }
    for (let i = 0; i < 5; i++) {
      const a = rnd() * TAU, r = 12 + rnd() * 10;
      makeJelly(Math.cos(a) * r, Math.sin(a) * r, ['#8ff5e0', '#b79aff', '#ff9ac4'][i % 3]);
    }
    makeMonolith(-6.8, -7.2);
  }

  // small rocks and flowers shared
  if (island.biome !== 'snow') {
    place(7, 8, 14.5, (x, z) => makeGrass(x, z, 0.8 + rnd() * 0.6, island.leaf));
  }
}

function buildAmbientFish() {
  ambientFishGroup = new THREE.Group();
  worldGroup.add(ambientFishGroup);
  ambientFish = [];
  const rnd = mulberry32(880 + state.island * 37);
  const pool = FISH_BY_ISLAND[state.island].filter((f) => ['Common', 'Uncommon', 'Rare'].includes(f.rarity));
  for (let i = 0; i < 12; i++) {
    const fish = pool[Math.floor(rnd() * pool.length)] || catalog[i];
    const img = new Image();
    const tex = new THREE.Texture(img);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.colorSpace = THREE.SRGBColorSpace;
    img.onload = () => { tex.needsUpdate = true; };
    img.src = fishSprite(fish);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.8 });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.15, 0.78, 1);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.48, 10), new THREE.MeshBasicMaterial({ color: 0x02161d, transparent: true, opacity: 0.22, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    const a = rnd() * TAU, r = 10 + rnd() * 13;
    sprite.position.set(Math.cos(a) * r, -0.42, Math.sin(a) * r);
    shadow.position.set(sprite.position.x, 0.025, sprite.position.z);
    ambientFishGroup.add(sprite, shadow);
    ambientFish.push({ sprite, shadow, angle: a, radius: r, speed: 0.05 + rnd() * 0.08, y: -0.38 - rnd() * 0.2, phase: rnd() * 6, jump: 0, nextJump: 4 + rnd() * 10 });
  }
}

function buildWorld() {
  if (worldGroup) { scene.remove(worldGroup); disposeObject(worldGroup); }
  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  interactables = []; swaying = []; flickers = []; animatedShaders = []; floaters = []; ambientFish = [];
  boatRider = null;
  if (boatGroup) { scene.remove(boatGroup); disposeObject(boatGroup); boatGroup = null; boatBuiltFor = -2; }
  buildTerrain();
  buildDock();
  buildNPC();
  buildAmbientAnglers();
  scatterProps();
  makeShopStall(4.2, 8.8);
  makeQuestBoard(-6.8, 8.2);
  makeCampfire(6.0, 5.2);
  buildAmbientFish();
  if (hasBoat()) makeBoat(state.inventory.boat);
  if (boating) { boating = false; boatState.speed = 0; }
  const p = surfaceInfo(player.x, player.z);
  if (p.type === 'water') { player.x = 0; player.z = 23.6; }
  playerGroup.position.set(player.x, groundHeightAt(player.x, player.z), player.z);
  cameraRig.yaw = 0; cameraRig.pitch = 0.36; cameraRig.dist = 11;
  cameraRig.target.set(player.x, playerGroup.position.y + 1.2, player.z);
  updateHud();
}

/* =========================================================
   UI
   ========================================================= */
function updateHud() {
  const island = islandData();
  $('playerName').textContent = state.name;
  $('level').textContent = state.level;
  const need = xpNeed(state.level);
  $('xpLabel').textContent = `${fmt(state.xp)} / ${fmt(need)} XP`;
  $('xpBar').style.width = `${clamp(state.xp / need * 100, 0, 100)}%`;
  $('coins').textContent = fmt(state.coins);
  $('islandName').textContent = island.short;
  $('weatherLabel').textContent = `${weatherData().icon} ${weatherData().label} · ${clockText()}`;
  $('dayLabel').textContent = `DAY ${String(state.day).padStart(2, '0')}`;
  $('locationText').textContent = boating ? 'OPEN WATER' : player.swimming ? 'SWIMMING' : island.place;
  $('locationSub').textContent = boating ? `${Math.round(Math.abs(boatState.speed) * 3.4)} KNOTS · ${island.name}` : player.swimming ? 'FIND THE SHORE OR PIER' : `${island.name.toUpperCase()} · ${isNight() ? 'NIGHT WATERS' : 'DAY WATERS'}`;
  const bait = BAITS.find((b) => b.id === state.baitType) || BAITS[0];
  $('baitIcon').textContent = bait.icon;
  $('baitLabel').textContent = `${bait.short} ×${state.inventory[bait.id] || 0}`;
  $('castSub').textContent = fishing.active ? (fishing.phase === 'reel' ? 'REEL IT IN!' : 'WAITING FOR A BITE…') : 'F · TAP TO FISH';
  $('castButton').classList.toggle('disabled', fishing.active || catchOpen);
  const online = getOnlinePeers().length + 1;
  $('onlineCount').textContent = online;
  $('onlineLabel').textContent = online === 1 ? 'angler' : 'anglers';
  $('soundToggle').classList.toggle('on', state.settings.sound);
  updateInteractButton();
  renderQuestTracker();
  document.title = `FISHING WORLD — ${island.name}`;
}

function getOnlinePeers() {
  const now = Date.now();
  return [...peers.values()].filter((p) => now - p.last < 22000);
}

function updateInteractButton() {
  const btn = $('interactButton');
  if (boating) {
    $('interactIcon').textContent = '⚓';
    $('interactLabel').textContent = 'LEAVE BOAT';
    $('interactSub').textContent = 'E · SWIM OR DOCK';
    btn.classList.remove('disabled');
    return;
  }
  if (currentInteract) {
    $('interactIcon').textContent = currentInteract.icon;
    $('interactLabel').textContent = currentInteract.label;
    $('interactSub').textContent = 'E · INTERACT';
    btn.classList.remove('disabled');
  } else {
    $('interactIcon').textContent = '🗺️';
    $('interactLabel').textContent = 'ISLANDS';
    $('interactSub').textContent = 'E · OPEN MAP';
    btn.classList.remove('disabled');
  }
}

function renderQuestTracker() {
  const quests = DAILY_QUESTS.map((q) => {
    const val = Math.min(q.target, q.progress(state));
    return { q, val, done: val >= q.target, claimed: state.claimed.includes(q.id) };
  });
  const active = quests.find((x) => !x.claimed && !x.done) || quests.find((x) => !x.claimed && x.done) || null;
  const claimable = quests.filter((x) => !x.claimed && x.done).length;
  $('questNotify').classList.toggle('on', claimable > 0);
  let html;
  if (active) {
    html = `<div class="qt-head"><small>${active.done ? 'QUEST READY' : 'DAILY QUEST'}</small><b>${active.q.icon} ${esc(active.q.name)}</b></div>
      <div class="qt-bar"><i style="width:${active.val / active.q.target * 100}%"></i></div>
      <div class="qt-foot"><span>${active.val} / ${active.q.target}</span><span>${active.done ? 'CLAIM REWARD' : `+${active.q.reward} ✦`}</span></div>`;
  } else {
    html = `<div class="qt-head"><small>DAILY QUESTS</small><b>✨ All challenges claimed!</b></div><div class="qt-bar"><i style="width:100%"></i></div><div class="qt-foot"><span>New quests tomorrow</span><span>+${quests.reduce((n, x) => n + x.q.reward, 0)} ✦ earned</span></div>`;
  }
  if (html !== lastTracker) { $('questTracker').innerHTML = html; lastTracker = html; }
}

function renderPanel(type) {
  const titles = { bag: "Angler's Bag", dex: 'Fish Collection', quests: 'Daily Quests', map: 'Island Atlas', shop: 'Harbor Shop', anglers: "Anglers' Pier", help: 'How to Play' };
  $('panelTitle').textContent = titles[type] || 'Adventure';
  $('panelEyebrow').textContent = type === 'map' ? 'CHART YOUR COURSE' : type === 'anglers' ? 'PROFILE · ACHIEVEMENTS · LEADERBOARD' : type === 'help' ? 'TIPS, CONTROLS & SETTINGS' : 'YOUR ADVENTURE';
  let body = '';
  if (type === 'bag') body = renderBag();
  else if (type === 'dex') body = renderDex();
  else if (type === 'quests') body = renderQuests();
  else if (type === 'map') body = renderMap();
  else if (type === 'shop') body = renderShop();
  else if (type === 'anglers') body = renderAnglers();
  else if (type === 'help') body = renderHelp();
  $('panelBody').innerHTML = body;
  $('panelBody').scrollTop = 0;
}

function openPanel(type) {
  activePanel = type;
  if (type === 'anglers' && !['profile', 'achievements', 'leaderboard'].includes(panelTab)) panelTab = 'profile';
  $('modalBackdrop').classList.add('open');
  renderPanel(type);
  tone(520, 0.05, 'sine', 0.018);
}
function closePanel() {
  activePanel = '';
  $('modalBackdrop').classList.remove('open');
}

function renderBag() {
  const rod = RODS[state.rodLevel - 1];
  const fish = catalog.filter((f) => state.fish[f.id]).sort((a, b) => b.value - a.value);
  const total = fish.reduce((n, f) => n + state.fish[f.id], 0);
  const value = fish.reduce((n, f) => n + state.fish[f.id] * f.value, 0);
  const baitCards = BAITS.map((b) => `<div class="gear-card ${state.baitType === b.id ? 'active' : ''}">
    <div class="gear-head"><span class="gear-icon">${b.icon}</span><div><b>${b.name}</b><small>${state.inventory[b.id] || 0} IN BAG</small></div></div>
    <p>${b.desc}</p>
    <button class="pill-button" data-action="selectBait" data-bait="${b.id}" ${(state.inventory[b.id] || 0) <= 0 ? 'disabled' : ''}>${state.baitType === b.id ? 'EQUIPPED' : 'EQUIP BAIT'}</button>
  </div>`).join('');
  const rows = fish.length ? fish.map((f) => `<div class="item-row">
    <span class="item-emoji"><img src="${fishSprite(f)}" alt=""></span>
    <div><b>${esc(f.name)} <span style="color:#9cb7af">×${state.fish[f.id]}</span></b><small>${ISLANDS[f.island].name} · ${f.value} coins each · ${f.rarity}</small></div>
    <div class="row-end"><span class="rarity" style="color:${RARITY_COLORS[f.rarity]}">${f.rarity}</span><button class="pill-button" data-action="sellFish" data-id="${f.id}">SELL ${f.value * state.fish[f.id]} ✦</button></div>
  </div>`).join('') : `<div class="empty-state"><span>🪣</span>Your bag is waiting for its first catch.<br>Head to the water, cast a line, and hold on.</div>`;
  return `<div class="stat-grid"><div class="stat"><b>${total}</b><small>FISH IN BAG</small></div><div class="stat"><b>${value.toLocaleString()} ✦</b><small>BAG VALUE</small></div><div class="stat"><b>${state.inventory.bait + state.inventory.shimmer + state.inventory.glow}</b><small>TOTAL BAIT</small></div></div>
    <p class="section-title">BAIT & TACKLE</p>
    <div class="gear-grid">${baitCards}</div>
    <p class="section-title">EQUIPPED ROD · ${rod.name.toUpperCase()}</p>
    <div class="item-row"><span class="item-emoji">${rod.icon}</span><div><b>${rod.name}</b><small>${rod.desc}</small></div><div class="row-end"><span class="rarity" style="color:${RARITY_COLORS.Rare}">+${rod.sweet}% SWEET SPOT</span></div></div>
    <p class="section-title">CATCHES · ${fish.length} SPECIES</p>
    <div class="item-list">${rows}</div>
    <div style="display:flex;gap:8px;margin-top:14px;justify-content:flex-end;flex-wrap:wrap"><button class="pill-button" data-action="sellAll" ${total ? '' : 'disabled'}>SELL ALL · ${value.toLocaleString()} ✦</button><button class="pill-button gold" data-action="close">DONE</button></div>`;
}

function renderDex() {
  const caught = new Set(Object.keys(state.discovered));
  const filtered = dexFilter < 0 ? catalog : FISH_BY_ISLAND[dexFilter];
  if (!selectedFishId || !filtered.some((f) => f.id === selectedFishId)) {
    selectedFishId = (filtered.find((f) => caught.has(f.id)) || filtered[0]).id;
  }
  const sel = FISH_BY_ID.get(selectedFishId);
  const selKnown = sel && caught.has(sel.id);
  const detail = sel ? `<div class="fish-detail">
    <img src="${fishSprite(sel)}" alt="" style="${selKnown ? '' : 'filter:brightness(0) opacity(.32)'}">
    <div class="detail-copy"><h3>${selKnown ? esc(sel.name) : '??? · UNDISCOVERED'}</h3>
      <span class="rarity" style="color:${RARITY_COLORS[sel.rarity]}">${sel.rarity.toUpperCase()}</span>
      <p>${selKnown ? `A ${sel.shape} ${sel.behavior} fish from ${ISLANDS[sel.island].name}. ${sel.behavior === 'darter' ? 'Quick bursts make it tricky to reel.' : sel.behavior === 'jumper' ? 'It leaps when the line tightens.' : sel.behavior === 'heavy' ? 'A heavy fighter that strains the rod.' : 'A steady swimmer with a predictable pull.'}` : `Not yet discovered. Try fishing around ${ISLANDS[sel.island].name}.`}</p>
      <div class="detail-stats"><span>FISHDEX <b>#${sel.index}</b></span><span>VALUE <b>${sel.value} ✦</b></span><span>XP <b>${sel.xp}</b></span>${selKnown ? `<span>CAUGHT <b>${state.discovered[sel.id]}</b></span>` : ''}</div>
    </div></div>` : '';
  const filters = [{ id: -1, label: 'ALL ISLANDS' }, ...ISLANDS.map((is, i) => ({ id: i, label: is.short }))].map((f) => `<button class="tab ${dexFilter === f.id ? 'active' : ''}" data-action="dexFilter" data-filter="${f.id}">${f.label}</button>`).join('');
  const cells = filtered.map((f) => {
    const known = caught.has(f.id);
    return `<button class="fish-cell ${known ? '' : 'unknown'} ${selectedFishId === f.id ? 'selected' : ''}" data-action="selectFish" data-id="${f.id}" title="${known ? esc(f.name) : 'Undiscovered fish'}">
      <img src="${fishSprite(f)}" alt=""><b>${known ? esc(f.name) : '???'}</b><small>${known ? f.rarity : ISLANDS[f.island].short}</small></button>`;
  }).join('');
  return `<div class="stat-grid"><div class="stat"><b>${caught.size} / 150</b><small>DISCOVERED</small></div><div class="stat"><b>${state.caught}</b><small>TOTAL CATCHES</small></div><div class="stat"><b>${Math.round(caught.size / 150 * 100)}%</b><small>COMPLETION</small></div></div>
    ${detail}<p class="section-title">THE BIG BLUE · 150 SPECIES</p><div class="tabs">${filters}</div><div class="fish-grid">${cells}</div>`;
}

function questClaimable(q) { return !state.claimed.includes(q.id) && q.progress(state) >= q.target; }
function renderQuests() {
  const cards = DAILY_QUESTS.filter((q) => q.id !== 'island').map((q) => {
    const val = Math.min(q.target, q.progress(state));
    const done = val >= q.target, claimed = state.claimed.includes(q.id);
    return `<div class="quest-card"><b>${q.icon} ${q.name}</b><p>${q.desc}</p><div class="quest-foot"><span>${val} / ${q.target}</span><div class="quest-track"><i style="width:${val / q.target * 100}%"></i></div><button class="pill-button ${done && !claimed ? 'gold' : ''}" data-action="quest" data-id="${q.id}" ${!done || claimed ? 'disabled' : ''}>${claimed ? 'CLAIMED' : done ? `CLAIM · ${q.reward} ✦` : `${q.reward} ✦`}</button></div></div>`;
  }).join('');
  const ready = ACHIEVEMENTS.filter((a) => !state.achievements.includes(a.id) && a.check(state)).length;
  const nextReset = (() => { const d = new Date(); d.setHours(24, 0, 0, 0); const ms = d - Date.now(); const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000); return `${h}h ${m}m`; })();
  return `<div class="stat-grid"><div class="stat"><b>${state.quests.catch || 0}</b><small>FISH CAUGHT</small></div><div class="stat"><b>${state.quests.sell || 0}</b><small>FISH SOLD</small></div><div class="stat"><b>${state.quests.rare || 0}</b><small>RARE FINDS</small></div></div>
    <p class="section-title">TODAY'S CHALLENGES · RESETS IN ${nextReset}</p>${cards}
    <div class="quest-card"><b>🏝️ Local Waters</b><p>Catch 4 fish around ${islandData().name}. Counts reset when the day turns.</p><div class="quest-foot"><span>${Math.min(4, state.quests.island?.[state.island] || 0)} / 4</span><div class="quest-track"><i style="width:${Math.min(4, state.quests.island?.[state.island] || 0) / 4 * 100}%"></i></div><button class="pill-button" data-action="quest" data-id="island" ${!questClaimable(DAILY_QUESTS[3]) ? 'disabled' : ''}>${state.claimed.includes('island') ? 'CLAIMED' : 'CLAIM · 120 ✦'}</button></div></div>
    <p class="section-title">ACHIEVEMENTS · ${ready} READY TO CLAIM</p>
    <div class="quest-card"><b>🏆 Angler's Legacy</b><p>Complete achievements for bonus coins and a place among the island legends.</p><button class="pill-button gold" data-action="openAchievements">VIEW ACHIEVEMENTS</button></div>
    <p style="font-size:9px;color:#91aea5;margin:12px 2px 0">Level rewards: earn XP from every catch. Level up for coins and new island routes!</p>`;
}

function renderMap() {
  const cards = ISLANDS.map((is, i) => {
    const open = state.unlocked.includes(i), here = state.island === i;
    const needBoat = !hasBoat();
    let label, disabled = false;
    if (here) { label = 'CURRENT ISLAND'; disabled = true; }
    else if (!open) { label = `🔒 LEVEL ${is.level}`; disabled = true; }
    else if (needBoat) label = 'NEED A BOAT';
    else label = i === 0 ? 'SAIL HOME' : 'SAIL HERE';
    return `<div class="island-card ${open ? '' : 'locked'}">
      <div class="island-thumb" style="--sky1:${is.sky[0]};--sky2:${is.sky[1]};--sea:${is.water[0]};--sea2:${is.water[1]};--land:${is.sand}"><span class="thumb-icon">${is.icon}</span><span class="thumb-wave"></span></div>
      <h3>${is.title.toUpperCase()} ${here ? '<span class="here">· HERE</span>' : ''}</h3>
      <p>${is.desc}</p>
      <div class="island-meta"><span>${open ? (here ? 'CURRENT' : 'UNLOCKED') : `<span class="lock">LOCKED</span>`}</span><b>LVL ${is.level}</b></div>
      <button class="pill-button ${here ? 'gold' : ''}" data-action="travel" data-id="${i}" ${disabled ? 'disabled' : ''}>${label}</button>
    </div>`;
  }).join('');
  const boat = activeBoat();
  return `<div class="stat-grid"><div class="stat"><b>${state.unlocked.length} / 6</b><small>ISLANDS OPEN</small></div><div class="stat"><b>${state.level}</b><small>YOUR LEVEL</small></div><div class="stat"><b>${boat ? boat.icon : '—'}</b><small>${boat ? boat.name.toUpperCase() : 'NO BOAT'}</small></div></div>
    <p class="section-title">A WORLD OF WATERS · SAIL TO ANY OPEN ISLAND</p>
    <div class="card-grid">${cards}</div>
    <div class="quest-card" style="margin-top:11px"><b>⛵ Your boat</b><p>${boat ? `${boat.name} is ready at the pier. Its rare-fish charm is +${Math.round(boat.rare * 100)}%.` : 'Buy a skiff in the Harbor Shop to sail between the islands you have unlocked.'}</p><button class="pill-button" data-action="openShop">${boat ? 'VISIT BOATYARD' : 'BUY A BOAT'}</button></div>`;
}

function renderShop() {
  const rod = RODS[state.rodLevel - 1], next = RODS[state.rodLevel];
  const rodCard = `<div class="gear-card active"><div class="gear-head"><span class="gear-icon">${rod.icon}</span><div><b>${rod.name}</b><small>CURRENT ROD · LEVEL ${state.rodLevel}</small></div></div><p>${rod.desc}</p><div class="gear-stats"><span>SWEET SPOT +${rod.sweet}</span><span>REEL +${rod.progress}</span><span>STRAIN ${rod.tension}</span></div><button class="pill-button" data-action="buyRod" ${next ? '' : 'disabled'}>${next ? `UPGRADE · ${rod.upgrade} ✦` : 'MAXED OUT'}</button></div>`;
  const baitCards = BAITS.map((b) => `<div class="gear-card"><div class="gear-head"><span class="gear-icon">${b.icon}</span><div><b>${b.name} ×${b.qty}</b><small>OWNED: ${state.inventory[b.id] || 0}</small></div></div><p>${b.desc}</p><div class="gear-stats"><span>${b.price} ✦</span><span>${b.qty} PIECES</span></div><button class="pill-button" data-action="buyBait" data-bait="${b.id}">BUY · ${b.price} ✦</button></div>`).join('');
  const boatCards = BOATS.map((b, i) => {
    const owned = state.inventory.boats.includes(i), active = state.inventory.boat === i;
    return `<div class="gear-card ${active ? 'active' : ''}"><div class="gear-head"><span class="gear-icon">${b.icon}</span><div><b>${b.name}</b><small>${active ? 'ACTIVE BOAT' : owned ? 'OWNED' : 'FOR SALE'}</small></div></div><p>${b.desc}</p><div class="gear-stats"><span>SPEED ${b.speed}</span><span>TURN ${b.turn}</span><span>RARE +${Math.round(b.rare * 100)}%</span></div><button class="pill-button ${owned && !active ? 'gold' : ''}" data-action="${owned ? 'selectBoat' : 'buyBoat'}" data-id="${i}" ${active ? 'disabled' : ''}>${active ? 'IN USE' : owned ? 'SELECT BOAT' : `BUY · ${b.price} ✦`}</button></div>`;
  }).join('');
  return `<div class="stat-grid"><div class="stat"><b>${state.coins.toLocaleString()} ✦</b><small>YOUR COINS</small></div><div class="stat"><b>+${rod.sweet}%</b><small>ROD CONTROL</small></div><div class="stat"><b>${activeBoat() ? 'READY' : 'DOCKED'}</b><small>BOAT STATUS</small></div></div>
    <p class="section-title">ROD WORKSHOP</p><div class="gear-grid">${rodCard}<div class="gear-card"><div class="gear-head"><span class="gear-icon">🎣</span><div><b>${next ? next.name : 'Tidecaller Rod'}</b><small>${next ? 'NEXT UPGRADE' : 'BEST ROD IN THE WORLD'}</small></div></div><p>${next ? next.desc : 'You already carry the finest rod the islands have ever seen.'}</p><div class="gear-stats"><span>SWEET +${next ? next.sweet : rod.sweet}</span><span>REEL +${next ? next.progress : rod.progress}</span><span>STRAIN ${next ? next.tension : rod.tension}</span></div><button class="pill-button" data-action="buyRod" ${next ? '' : 'disabled'}>${next ? `UPGRADE · ${rod.upgrade} ✦` : 'MAXED OUT'}</button></div></div>
    <p class="section-title">BAIT BUCKET</p><div class="gear-grid">${baitCards}</div>
    <p class="section-title">BOATYARD · UNLOCK THE OPEN SEA</p><div class="gear-grid">${boatCards}</div>
    <p style="font-size:9px;color:#91aea5;margin:12px 2px 0">Sell fish from your Bag. Better rods steady the line; shimmer and glow bait attract rarer fish.</p>`;
}

function achievementProgress(a) { return clamp(a.progress(state) / a.target, 0, 1); }
function renderAnglers() {
  const tabs = `<div class="tabs"><button class="tab ${panelTab === 'profile' ? 'active' : ''}" data-action="tab" data-tab="profile">PROFILE</button><button class="tab ${panelTab === 'achievements' ? 'active' : ''}" data-action="tab" data-tab="achievements">ACHIEVEMENTS</button><button class="tab ${panelTab === 'leaderboard' ? 'active' : ''}" data-action="tab" data-tab="leaderboard">LEADERBOARD</button></div>`;
  if (panelTab === 'achievements') {
    const cards = ACHIEVEMENTS.map((a) => {
      const claimed = state.achievements.includes(a.id), ready = !claimed && a.check(state);
      const pct = Math.round(achievementProgress(a) * 100);
      return `<div class="ach-card ${ready ? 'ready' : ''} ${claimed ? 'claimed' : ''}"><div class="ach-icon">${a.icon}</div><div class="ach-copy"><b>${a.name}</b><small>${a.desc}</small><div class="ach-bar"><i style="width:${pct}%"></i></div></div><button class="pill-button ${ready ? 'gold' : ''}" data-action="achievement" data-id="${a.id}" ${!ready ? 'disabled' : ''}>${claimed ? 'CLAIMED' : ready ? `CLAIM ${a.reward} ✦` : `${Math.min(a.progress(state), a.target)}/${a.target}`}</button></div>`;
    }).join('');
    return `${tabs}<div class="stat-grid"><div class="stat"><b>${state.achievements.length} / ${ACHIEVEMENTS.length}</b><small>ACHIEVEMENTS</small></div><div class="stat"><b>${ACHIEVEMENTS.filter((a) => !state.achievements.includes(a.id) && a.check(state)).length}</b><small>READY TO CLAIM</small></div><div class="stat"><b>${state.stats.coinsEarned.toLocaleString()} ✦</b><small>COINS EARNED</small></div></div><p class="section-title">A LEGACY IN THE MAKING</p>${cards}`;
  }
  if (panelTab === 'leaderboard') {
    const board = getLeaderboard();
    const rows = board.map((e, i) => `<div class="leader-row ${e.you ? 'me' : ''} top${i + 1}"><span class="rank">${i + 1}</span><span class="leader-avatar">${e.avatar}</span><div class="leader-copy"><b>${esc(e.name)}${e.you ? ' · YOU' : ''}</b><small>LVL ${e.level} · ${esc(e.island || 'The Islands')}${e.peer ? ' · ONLINE' : ''}</small></div><span class="leader-score">${fmt(e.score)}</span>${e.peer ? `<button class="peer-wave" data-action="wavePeer" data-id="${e.id}" title="Wave">👋</button>` : ''}</div>`).join('');
    return `${tabs}<div class="stat-grid"><div class="stat"><b>${getOnlinePeers().length + 1}</b><small>ANGLERS ONLINE</small></div><div class="stat"><b>${state.level}</b><small>YOUR LEVEL</small></div><div class="stat"><b>${state.caught}</b><small>CATCHES</small></div></div><p class="section-title">ISLAND LEGENDS · ALL-TIME</p>${rows}<div class="quest-card" style="margin-top:10px"><b>🌐 Fish together</b><p>Open FISHING WORLD in another tab or window. Anglers in the same browser can see each other, wave, and share catches in real time.</p><button class="pill-button" data-action="refreshBoard">REFRESH BOARD</button></div>`;
  }
  const peerRows = getOnlinePeers().length ? getOnlinePeers().map((p) => `<div class="peer-row"><span class="peer-dot"></span><b>${esc(p.name)}</b><small>LVL ${p.level} · ${esc(ISLANDS[p.island]?.short || 'SAILING')}</small><button class="peer-wave" data-action="wavePeer" data-id="${p.id}" title="Wave">👋</button></div>`).join('') : `<div class="peer-row" style="opacity:.7"><span class="peer-dot" style="background:#8eb2aa;box-shadow:none"></span><b>No other anglers yet</b><small>OPEN A SECOND TAB</small></div>`;
  const recent = state.recent.length ? state.recent.map((r) => { const f = FISH_BY_ID.get(r.id); return f ? `<div class="recent-catch"><img src="${fishSprite(f)}" alt=""><b>${esc(f.name)}</b><small>${r.weight} kg · ${f.rarity}</small></div>` : ''; }).join('') : `<div class="empty-state" style="padding:16px">No catches yet. The sea is waiting.</div>`;
  const hatSwatches = HATS.map((h, i) => `<button class="swatch ${state.settings.hat === i ? 'active' : ''}" style="background:${h.color}" data-action="style" data-slot="hat" data-value="${i}" title="${h.name}"></button>`).join('');
  const shirtSwatches = SHIRTS.map((s, i) => `<button class="swatch ${state.settings.shirt === i ? 'active' : ''}" style="background:${s.color}" data-action="style" data-slot="shirt" data-value="${i}" title="${s.name}"></button>`).join('');
  return `${tabs}<div class="profile-hero"><div class="profile-avatar">🧢</div><div class="profile-copy"><h3>${esc(state.name)}</h3><p>LEVEL ${state.level} · ${playerTitle()} · ${islandData().short}</p><span class="title-tag">${state.achievements.length} ACHIEVEMENTS · ${uniqueSpecies()} SPECIES</span></div></div>
    <p class="section-title">YOUR ANGLER</p><div class="name-row"><input id="nameInput" maxlength="16" value="${esc(state.name)}" aria-label="Angler name"><button class="pill-button gold" data-action="saveName">SAVE NAME</button></div>
    <div class="swatch-label">HAT COLOR</div><div class="swatches">${hatSwatches}</div><div class="swatch-label">SHIRT COLOR</div><div class="swatches">${shirtSwatches}</div>
    <div class="profile-stats"><div class="stat"><b>${state.caught}</b><small>FISH CAUGHT</small></div><div class="stat"><b>${uniqueSpecies()} / 150</b><small>SPECIES</small></div><div class="stat"><b>${state.stats.coinsEarned.toLocaleString()} ✦</b><small>COINS EARNED</small></div><div class="stat"><b>${Math.floor(state.stats.playSeconds / 60)}m</b><small>PLAY TIME</small></div></div>
    <p class="section-title">RECENT CATCHES</p>${recent}
    <p class="section-title">ANGLERS ONLINE · ${getOnlinePeers().length + 1}</p>${peerRows}
    <div class="emote-row"><button data-action="emote" data-emote="👋" title="Wave">👋</button><button data-action="emote" data-emote="🎣" title="Fish on">🎣</button><button data-action="emote" data-emote="✨" title="Nice catch">✨</button><button data-action="emote" data-emote="🐟" title="Fishy">🐟</button></div>
    <p style="font-size:9px;color:#91aea5;margin:9px 2px 0">Emotes appear above your angler and are shared with nearby tabs. Daily gift from ${islandData().npc}: ${state.giftDay === localDay() ? 'claimed today' : 'ready at the pier'}.</p>`;
}

function renderHelp() {
  return `<div class="help-list">
    <div class="help-item"><b>🎣 Cast & reel</b><span>Press <kbd>F</kbd> near the water, wait for the bite, then hold <kbd>Space</kbd> or the reel button when the marker is in the green zone. Release when tension turns red.</span></div>
    <div class="help-item"><b>🧭 Explore</b><span>Use <kbd>WASD</kbd> to move, <kbd>Shift</kbd> to run, drag to rotate the camera, and scroll to zoom. On touch, use the joystick and drag the world.</span></div>
    <div class="help-item"><b>⛵ Sail</b><span>Buy a boat in the Harbor Shop, then use the Island Atlas or the ferry sign on the pier. Any owned boat unlocks inter-island travel.</span></div>
    <div class="help-item"><b>🛒 Progress</b><span>Sell fish in your Bag, buy better rods and bait, claim daily quests, and unlock new islands as your level rises.</span></div>
    <div class="help-item"><b>🌦 Living world</b><span>Day turns to night and weather shifts. Night, storms, shimmer bait, glow bait, and better boats all improve your odds of rare fish.</span></div>
    <div class="help-item"><b>🧑‍🤝‍🧑 Anglers</b><span>Open this game in another tab to meet another angler. You will see their character, waves, and catches. Leaderboards combine local legends and online players.</span></div>
  </div>
  <p class="section-title">SETTINGS</p>
  <div class="item-row"><span class="item-emoji">🔊</span><div><b>Game sounds</b><small>Soft chiptune tones for bites, catches, and UI.</small></div><div class="row-end"><button class="pill-button ${state.settings.sound ? 'gold' : ''}" data-action="toggleSound">${state.settings.sound ? 'ON' : 'OFF'}</button></div></div>
  <div class="item-row"><span class="item-emoji">🖥️</span><div><b>Pixel resolution</b><small>Auto adapts to your device. Crisp is chunkier and faster; sharp is more detailed.</small></div><div class="row-end">${['auto', 'crisp', 'sharp'].map((q) => `<button class="pill-button ${state.settings.quality === q ? 'gold' : ''}" data-action="quality" data-quality="${q}">${q.toUpperCase()}</button>`).join(' ')}</div></div>
  <div class="item-row"><span class="item-emoji">💾</span><div><b>Save data</b><small>Progress saves automatically in this browser. Resetting cannot be undone.</small></div><div class="row-end"><button class="pill-button danger" data-action="resetSave">RESET SAVE</button></div></div>
  <p style="font-size:9px;color:#91aea5;margin:12px 2px 0">FISHING WORLD · a cozy pixel-art fishing adventure · v1.0</p>`;
}

/* =========================================================
   ANGLERS ONLINE · presence, emotes, leaderboard
   ========================================================= */
const PEER_KEY = 'fishingWorldPeers';
const peerId = (() => {
  try {
    let id = sessionStorage.getItem('fwPeerId');
    if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('fwPeerId', id); }
    return id;
  } catch { return 'p' + Math.random().toString(36).slice(2, 10); }
})();
const peers = new Map();
const peerSprites = new Map();
let presenceTimer = 0;
let localEmote = null;
let peerBoardTimer = 0;

const LEGENDS = [
  { name: 'Captain Coral', avatar: '🧜‍♀️', level: 27, score: 8420, island: 'Coral Key' },
  { name: 'Mossy Marlow', avatar: '🧑🏿‍🔬', level: 24, score: 7690, island: 'Abyssal Blue' },
  { name: 'Frostbell Nix', avatar: '🧝🏻', level: 21, score: 6480, island: 'Frostbell Reach' },
  { name: 'Ash the Ember', avatar: '🧑🏽‍🚒', level: 19, score: 5710, island: 'Embercrag' },
  { name: 'Rafi Riverwarden', avatar: '🧑🏾‍🌾', level: 16, score: 4280, island: 'Mossfall Jungle' },
  { name: 'Pippa of the Reef', avatar: '👧🏽', level: 12, score: 3110, island: 'Coral Key' },
  { name: 'Old Finn', avatar: '🧔🏻', level: 9, score: 1980, island: 'Sunbeam Cove' }
];

function getLeaderboard() {
  const rows = LEGENDS.map((l) => ({ ...l, peer: false }));
  for (const p of getOnlinePeers()) {
    rows.push({ name: p.name, avatar: '🧢', level: p.level, score: p.score || 0, island: ISLANDS[p.island]?.short || 'At sea', peer: true, id: p.id });
  }
  rows.push({ name: state.name, avatar: '🧢', level: state.level, score: state.caught * 12 + uniqueSpecies() * 24 + state.level * 55, island: islandData().short, you: true });
  return rows.sort((a, b) => b.score - a.score).slice(0, 10);
}

function readPeers() {
  let all = {};
  try { all = JSON.parse(localStorage.getItem(PEER_KEY) || '{}') || {}; } catch { all = {}; }
  const now = Date.now();
  const seen = new Set();
  for (const [id, p] of Object.entries(all)) {
    if (!p || id === peerId || !Number.isFinite(p.last) || now - p.last > 26000) continue;
    seen.add(id);
    const prev = peers.get(id);
    if (prev && p.catchAt && prev.catchAt !== p.catchAt && p.catchFish) {
      const f = FISH_BY_ID.get(p.catchFish);
      if (f) toast(`${p.name} caught a ${f.name}!`);
    }
    peers.set(id, p);
    syncPeerSprite(p);
  }
  for (const id of [...peers.keys()]) {
    if (!seen.has(id)) {
      peers.delete(id);
      const spr = peerSprites.get(id);
      if (spr) { peersGroup.remove(spr.group); disposeObject(spr.group); peerSprites.delete(id); }
    }
  }
  if (activePanel === 'anglers' && panelTab === 'leaderboard' && now - peerBoardTimer > 9000) {
    peerBoardTimer = now;
    renderPanel('anglers');
  }
  updateHud();
}

function syncPeerSprite(p) {
  let spr = peerSprites.get(p.id);
  if (!spr) {
    const parts = makeAngler({ hat: '#d7a15e', shirt: '#4d8fbe', skin: '#dfa97a', label: p.name, rod: false });
    parts.group.scale.setScalar(0.9);
    peersGroup.add(parts.group);
    spr = { group: parts.group, parts, lastEmoteAt: 0, bob: Math.random() * 6 };
    peerSprites.set(p.id, spr);
  }
  spr.group.visible = p.island === state.island;
  if (!spr.group.visible) return;
  spr.group.position.set(Number(p.x) || 0, groundHeightAt(Number(p.x) || 0, Number(p.z) || 0) - 0.15, Number(p.z) || 0);
  spr.group.rotation.y = Number(p.face) || 0;
  if (p.emote && p.emoteAt && p.emoteAt > spr.lastEmoteAt && Date.now() - p.emoteAt < 2800) {
    spr.lastEmoteAt = p.emoteAt;
    spawnEmote(spr.group, p.emote, 2.4);
  }
}

function writePresence(force = false) {
  const now = Date.now();
  if (!force && now - presenceTimer < 1900) return;
  presenceTimer = now;
  let all = {};
  try { all = JSON.parse(localStorage.getItem(PEER_KEY) || '{}') || {}; } catch { all = {}; }
  for (const [id, p] of Object.entries(all)) if (!p || now - (p.last || 0) > 45000) delete all[id];
  all[peerId] = {
    id: peerId, name: state.name, level: state.level, island: state.island,
    x: Math.round(player.x * 10) / 10, z: Math.round(player.z * 10) / 10, face: player.face,
    score: state.caught * 12 + uniqueSpecies() * 24 + state.level * 55,
    emote: localEmote && now - localEmote.at < 2600 ? localEmote.emoji : '',
    emoteAt: localEmote ? localEmote.at : 0,
    catchAt: state.recent[0] ? state.savedAt : 0,
    catchFish: state.recent[0]?.id || '',
    last: now
  };
  try { localStorage.setItem(PEER_KEY, JSON.stringify(all)); } catch { /* optional */ }
  readPeers();
}

function doEmote(emoji) {
  state.stats.emotes++;
  localEmote = { emoji, at: Date.now() };
  spawnEmote(playerGroup, emoji, 2.6);
  writePresence(true);
  tone(720, 0.08, 'triangle', 0.03);
  toast(`${emoji} You ${emoji === '👋' ? 'wave' : emoji === '🎣' ? 'show off your rod' : emoji === '✨' ? 'sparkle' : 'share a fishy thought'} at the horizon.`);
  checkAchievements();
}

function spawnEmote(parent, emoji, life = 2.4) {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const c = canvas.getContext('2d');
  c.font = '86px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(emoji, 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  sprite.scale.set(1.1, 1.1, 1);
  sprite.position.y = 3.3;
  sprite.renderOrder = 30;
  parent.add(sprite);
  emoteSprites.push({ sprite, life, max: life, parent });
}

let emoteSprites = [];
function updateEmotes(dt) {
  for (let i = emoteSprites.length - 1; i >= 0; i--) {
    const e = emoteSprites[i];
    e.life -= dt;
    const t = 1 - e.life / e.max;
    e.sprite.position.y = 3.3 + t * 0.9;
    e.sprite.material.opacity = clamp(e.life / 0.5, 0, 1);
    const s = 1.05 + Math.sin(t * 9) * 0.06;
    e.sprite.scale.set(s, s, 1);
    if (e.life <= 0) {
      e.parent.remove(e.sprite);
      e.sprite.material.map.dispose();
      e.sprite.material.dispose();
      emoteSprites.splice(i, 1);
    }
  }
}

/* =========================================================
   WATER FX · ripples, splashes, catch jumps
   ========================================================= */
function initFx() {
  ripplePool = [];
  splashPool = [];
  for (let i = 0; i < 22; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 22),
      new THREE.MeshBasicMaterial({ color: 0xeafff6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    ripplePool.push({ mesh: ring, life: 0, max: 1 });
  }
  for (let i = 0; i < 42; i++) {
    const drop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xeafffb, transparent: true, opacity: 0.9 }));
    drop.visible = false;
    scene.add(drop);
    splashPool.push({ mesh: drop, life: 0, max: 1, vx: 0, vy: 0, vz: 0 });
  }
}

function spawnRipple(x, z, size = 1, color = '#eafff6') {
  const slot = ripplePool.find((r) => r.life <= 0) || ripplePool[0];
  if (!slot) return;
  slot.mesh.position.set(x, 0.07, z);
  slot.mesh.material.color.set(color);
  slot.mesh.material.opacity = 0.7;
  slot.mesh.scale.setScalar(size * 0.6);
  slot.mesh.visible = true;
  slot.life = 1.25; slot.max = 1.25;
}

function spawnSplash(x, z, power = 1, color = '#eafffb') {
  for (let i = 0; i < Math.min(14, 5 + power * 6); i++) {
    const slot = splashPool.find((s) => s.life <= 0);
    if (!slot) return;
    slot.mesh.position.set(x + (Math.random() - 0.5) * 0.4, 0.08, z + (Math.random() - 0.5) * 0.4);
    slot.mesh.material.color.set(color);
    slot.mesh.material.opacity = 0.92;
    slot.mesh.visible = true;
    slot.vx = (Math.random() - 0.5) * 2.3 * power;
    slot.vy = 1.6 + Math.random() * 2.2 * power;
    slot.vz = (Math.random() - 0.5) * 2.3 * power;
    slot.life = 0.55 + Math.random() * 0.35;
    slot.max = slot.life;
    const sc = 0.6 + Math.random() * 0.9;
    slot.mesh.scale.setScalar(sc);
  }
}

function updateFx(dt) {
  for (const r of ripplePool) {
    if (r.life <= 0) continue;
    r.life -= dt;
    const t = 1 - r.life / r.max;
    r.mesh.scale.setScalar((0.7 + t * 3.4));
    r.mesh.material.opacity = (1 - t) * 0.65;
    if (r.life <= 0) r.mesh.visible = false;
  }
  for (const s of splashPool) {
    if (s.life <= 0) continue;
    s.life -= dt;
    s.vy -= 8.5 * dt;
    s.mesh.position.x += s.vx * dt;
    s.mesh.position.y += s.vy * dt;
    s.mesh.position.z += s.vz * dt;
    s.mesh.material.opacity = clamp(s.life / s.max, 0, 1);
    if (s.mesh.position.y < 0.02 && s.vy < 0) s.life = 0;
    if (s.life <= 0) s.mesh.visible = false;
  }
}

/* =========================================================
   PLAYER · movement, camera, input
   ========================================================= */
const keys = new Set();
const joy = { x: 0, y: 0, active: false, pointerId: null };
const camPointers = new Map();
let camDrag = null;
let pinchStart = null;
let playerWalk = 0;
let swimTimer = 0;
let wakeTimer = 0;
let lastInteractLabel = '';
let boatRider = null;

function forwardVector(yaw = cameraRig.yaw) { return { x: -Math.sin(yaw), z: -Math.cos(yaw) }; }
function rightVector(yaw = cameraRig.yaw) { return { x: Math.cos(yaw), z: -Math.sin(yaw) }; }

function nearWater() {
  if (boating || player.swimming) return true;
  const info = surfaceInfo(player.x, player.z);
  if (info.type === 'dock') return true;
  const r = Math.hypot(player.x, player.z), a = Math.atan2(player.z, player.x);
  return shoreRadius(a) - r < 3.1;
}

function updatePlayer(dt) {
  if (!playerGroup) return;
  const uiBlocked = activePanel || dialogueOpen || fishing.active || catchOpen;
  let ix = 0, iz = 0;
  if (!uiBlocked) {
    if (keys.has('w') || keys.has('arrowup')) iz += 1;
    if (keys.has('s') || keys.has('arrowdown')) iz -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    ix += joy.x; iz += joy.y;
  }
  const mag = Math.hypot(ix, iz);
  if (mag > 1) { ix /= mag; iz /= mag; }
  player.moving = mag > 0.08;

  if (boating) {
    updateBoat(dt, ix, iz);
    return;
  }

  playerGroup.visible = true;
  if (boatRider) boatRider.group.visible = false;

  const run = (keys.has('shift') || keys.has('shiftleft') || keys.has('shiftright')) && !player.swimming;
  const speed = player.swimming ? 2.35 : run ? 6.1 : 3.65;
  if (player.moving) {
    const f = forwardVector(), r = rightVector();
    const dx = (f.x * iz + r.x * ix);
    const dz = (f.z * iz + r.z * ix);
    const len = Math.hypot(dx, dz) || 1;
    const nx = player.x + dx / len * speed * dt;
    const nz = player.z + dz / len * speed * dt;
    const dist = Math.hypot(nx, nz);
    if (dist < 27) {
      player.x = nx; player.z = nz;
      const targetFace = Math.atan2(dx, dz);
      let diff = ((targetFace - player.face + Math.PI * 3) % TAU) - Math.PI;
      player.face += diff * Math.min(1, dt * 12);
    }
    playerWalk += dt * (run ? 13 : player.swimming ? 8 : 9.5);
  } else {
    playerWalk += dt * 2.2;
  }

  const surface = surfaceInfo(player.x, player.z);
  player.swimming = surface.type === 'water';
  player.onDock = surface.type === 'dock';
  const groundY = surface.type === 'water' ? surface.y - 0.62 : surface.y - 0.16;
  playerGroup.position.x = player.x;
  playerGroup.position.z = player.z;
  playerGroup.position.y = lerp(playerGroup.position.y, groundY, 1 - Math.exp(-dt * 14));
  playerGroup.rotation.y = player.face;

  if (player.swimming) {
    playerGroup.position.y += Math.sin(sceneTime * 2.2) * 0.05;
    swimTimer -= dt;
    if (swimTimer <= 0) { swimTimer = 0.9 + Math.random() * 0.6; spawnRipple(player.x, player.z, 0.8); }
    playerParts.legL.rotation.x = Math.sin(playerWalk) * 0.25;
    playerParts.legR.rotation.x = -Math.sin(playerWalk) * 0.25;
    playerParts.armL.rotation.x = Math.sin(playerWalk * 0.5) * 0.5;
    playerParts.armR.rotation.x = -Math.sin(playerWalk * 0.5) * 0.5;
  } else if (player.moving) {
    const swing = Math.sin(playerWalk) * (run ? 0.85 : 0.62);
    playerParts.legL.rotation.x = swing;
    playerParts.legR.rotation.x = -swing;
    playerParts.armL.rotation.x = -swing * 0.7;
    if (!fishing.active) playerParts.armR.rotation.x = swing * 0.7;
  } else {
    playerParts.legL.rotation.x = lerp(playerParts.legL.rotation.x, 0, dt * 10);
    playerParts.legR.rotation.x = lerp(playerParts.legR.rotation.x, 0, dt * 10);
    playerParts.armL.rotation.x = lerp(playerParts.armL.rotation.x, 0, dt * 10);
    if (!fishing.active) playerParts.armR.rotation.x = lerp(playerParts.armR.rotation.x, 0, dt * 10);
  }
  playerGroup.position.y += player.moving && !player.swimming ? Math.abs(Math.sin(playerWalk)) * 0.045 : Math.sin(sceneTime * 1.8) * 0.012;

  if (fishing.active) {
    const castLift = fishing.phase === 'casting' ? Math.sin(clamp(fishing.castT, 0, 1) * Math.PI) * 1.4 : 0;
    playerParts.armR.rotation.x = lerp(playerParts.armR.rotation.x, -1.1 - castLift, dt * 10);
    rodUpper.rotation.x = lerp(rodUpper.rotation.x, fishing.phase === 'reel' ? -0.35 + Math.sin(sceneTime * 8) * 0.05 : -0.1, dt * 8);
  } else {
    rodUpper.rotation.x = lerp(rodUpper.rotation.x, 0, dt * 8);
  }

  // gentle idle breathing
  playerParts.head.position.y = 1.98 + Math.sin(sceneTime * 1.7) * 0.008;
}

function boardBoat() {
  if (!hasBoat()) { toast('Buy a boat in the Harbor Shop first.'); openPanel('shop'); return; }
  if (!boatGroup) makeBoat(state.inventory.boat);
  boating = true;
  boatState.x = boatGroup ? boatGroup.position.x : 4.3;
  boatState.z = boatGroup ? boatGroup.position.z : 21.4;
  boatState.heading = boatGroup ? boatGroup.rotation.y : 0;
  boatState.speed = 0;
  playerGroup.visible = false;
  if (!boatRider && boatGroup) {
    const rider = makeAngler({ hat: HATS[state.settings.hat]?.color || HATS[0].color, shirt: SHIRTS[state.settings.shirt]?.color || SHIRTS[0].color, skin: '#e7b185', rod: true });
    rider.group.scale.setScalar(0.72);
    rider.group.position.set(0, 0.62, -0.55);
    rider.group.rotation.y = Math.PI;
    rider.legL.visible = false; rider.legR.visible = false;
    boatGroup.add(rider.group);
    boatRider = rider;
  }
  if (boatRider) boatRider.group.visible = true;
  spawnSplash(boatState.x, boatState.z, 0.8);
  tone(330, 0.12, 'triangle', 0.03);
  toast('Aboard the ' + activeBoat().name + '. W to sail, A/D to steer.');
  updateHud();
  writePresence(true);
}

function leaveBoat() {
  if (!boating) return;
  boating = false;
  boatState.speed = 0;
  playerGroup.visible = true;
  if (boatRider) boatRider.group.visible = false;
  const nearDock = Math.hypot(boatState.x, boatState.z - 23) < 4.2;
  if (nearDock) { player.x = 0; player.z = 24.2; }
  else { player.x = boatState.x; player.z = boatState.z; }
  playerGroup.position.set(player.x, groundHeightAt(player.x, player.z) - 0.15, player.z);
  spawnSplash(player.x, player.z, 0.9);
  toast(nearDock ? 'Back on the pier.' : 'You slip into the water. Swim for shore!');
  updateHud();
  writePresence(true);
}

function updateBoat(dt, ix, iz) {
  const boat = activeBoat();
  if (!boat || !boatGroup) { boating = false; return; }
  const throttle = iz;
  const steer = ix;
  const maxSpeed = boat.speed * 0.66;
  if (throttle > 0.08) boatState.speed = lerp(boatState.speed, maxSpeed * throttle, dt * 1.15);
  else if (throttle < -0.08) boatState.speed = lerp(boatState.speed, -maxSpeed * 0.38, dt * 1.5);
  else boatState.speed = lerp(boatState.speed, 0, dt * 0.7);
  boatState.heading += steer * boat.turn * dt * (0.35 + Math.min(1, Math.abs(boatState.speed) / 2));
  const fx = Math.sin(boatState.heading), fz = Math.cos(boatState.heading);
  const nx = boatState.x + fx * boatState.speed * dt;
  const nz = boatState.z + fz * boatState.speed * dt;
  const dist = Math.hypot(nx, nz);
  if (dist < 50) {
    const surf = surfaceInfo(nx, nz);
    if (surf.type === 'water' || surf.type === 'dock') {
      if (surf.type !== 'dock') { boatState.x = nx; boatState.z = nz; }
      else boatState.speed *= 0.6;
    } else {
      boatState.speed *= -0.18;
      if (Math.random() < 0.08) spawnSplash(boatState.x + fx * 1.4, boatState.z + fz * 1.4, 0.6);
    }
  } else {
    boatState.speed *= -0.2;
  }
  const bob = waveHeight(boatState.x, boatState.z, sceneTime);
  boatGroup.position.set(boatState.x, bob + 0.06, boatState.z);
  boatGroup.rotation.y = boatState.heading;
  boatGroup.rotation.z = lerp(boatGroup.rotation.z, -steer * 0.14 * clamp(Math.abs(boatState.speed) / 4, 0, 1), dt * 4);
  boatGroup.rotation.x = lerp(boatGroup.rotation.x, Math.sin(sceneTime * 1.4) * 0.025 - clamp(boatState.speed / maxSpeed, 0, 1) * 0.04, dt * 3);
  if (boatGroup.userData.flag) boatGroup.userData.flag.rotation.y = Math.sin(sceneTime * 3.2) * 0.28;
  if (Math.abs(boatState.speed) > 1.2) {
    wakeTimer -= dt;
    if (wakeTimer <= 0) {
      wakeTimer = 0.18;
      spawnRipple(boatState.x - fx * 1.8, boatState.z - fz * 1.8, 1.15);
      if (Math.random() < 0.5) spawnSplash(boatState.x - fx * 2.1 + (Math.random() - 0.5), boatState.z - fz * 2.1 + (Math.random() - 0.5), 0.35);
    }
  }
  if (boatRider) {
    boatRider.armR.rotation.x = -0.6 + Math.sin(sceneTime * 2) * 0.05;
  }
}

function updateCamera(dt, snap = false) {
  if (!camera || !playerGroup) return;
  const focus = boating && boatGroup ? boatGroup.position : playerGroup.position;
  const target = new THREE.Vector3(focus.x, focus.y + (boating ? 1.7 : 1.45), focus.z);
  if (snap) cameraRig.target.copy(target);
  else cameraRig.target.lerp(target, 1 - Math.exp(-dt * 8));
  const pitch = cameraRig.pitch;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const desired = new THREE.Vector3(
    cameraRig.target.x + Math.sin(cameraRig.yaw) * cameraRig.dist * cp,
    cameraRig.target.y + sp * cameraRig.dist,
    cameraRig.target.z + Math.cos(cameraRig.yaw) * cameraRig.dist * cp
  );
  const ground = groundHeightAt(desired.x, desired.z);
  if (desired.y < ground + 0.9) desired.y = ground + 0.9;
  if (desired.y < 1.1) desired.y = 1.1;
  if (snap) camera.position.copy(desired);
  else camera.position.lerp(desired, 1 - Math.exp(-dt * 11));
  if (cameraRig.shake > 0) {
    cameraRig.shake = Math.max(0, cameraRig.shake - dt * 1.8);
    const s = cameraRig.shake * 0.12;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
  }
  camera.lookAt(cameraRig.target);
}

function zoomBy(amount) {
  cameraRig.dist = clamp(cameraRig.dist + amount, 6.4, 19);
}

function resetCamera() {
  cameraRig.yaw = 0;
  cameraRig.pitch = 0.36;
  cameraRig.dist = 11;
  toast('Camera reset.');
}

function setupInput() {
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (keys.has(k) && (k === ' ' || k === 'f' || k === 'e')) return;
    keys.add(k);
    if (k === ' ' && fishing.active && fishing.phase === 'reel') fishing.hold = true;
    if (k === 'f' && !e.repeat) castLine();
    if (k === 'e' && !e.repeat) performInteract();
    if (k === 'escape') { closeEverything(); }
    if (k === 'enter' && dialogueOpen) { e.preventDefault(); nextDialogue(); }
    if (k === 'm' && !e.repeat) openPanel('map');
    if (k === 'b' && !e.repeat) openPanel('bag');
    if (k === 'q' && !e.repeat) openPanel('quests');
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === ' ') fishing.hold = false;
  });
  window.addEventListener('blur', () => { keys.clear(); joy.x = 0; joy.y = 0; joy.active = false; fishing.hold = false; });

  const world = $('world');
  world.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camPointers.size === 1) camDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    else if (camPointers.size === 2) {
      const pts = [...camPointers.values()];
      pinchStart = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: cameraRig.dist };
      camDrag = null;
    }
    try { world.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  world.addEventListener('pointermove', (e) => {
    if (!camPointers.has(e.pointerId)) return;
    camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camPointers.size === 2 && pinchStart) {
      const pts = [...camPointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      cameraRig.dist = clamp(pinchStart.zoom * (pinchStart.dist / Math.max(20, d)), 6.4, 19);
      return;
    }
    if (camDrag && camDrag.id === e.pointerId) {
      const dx = e.clientX - camDrag.x, dy = e.clientY - camDrag.y;
      camDrag.x = e.clientX; camDrag.y = e.clientY;
      cameraRig.yaw -= dx * 0.006;
      cameraRig.pitch = clamp(cameraRig.pitch + dy * 0.004, 0.06, 0.92);
    }
  });
  const endPointer = (e) => {
    camPointers.delete(e.pointerId);
    if (camDrag && camDrag.id === e.pointerId) camDrag = null;
    if (camPointers.size < 2) pinchStart = null;
  };
  world.addEventListener('pointerup', endPointer);
  world.addEventListener('pointercancel', endPointer);
  world.addEventListener('pointerleave', endPointer);
  world.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomBy(e.deltaY * 0.012);
  }, { passive: false });

  // virtual joystick
  const stick = $('joystick'), knob = $('joyKnob');
  const maxTravel = 30;
  const moveStick = (e) => {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxTravel) { dx = dx / len * maxTravel; dy = dy / len * maxTravel; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.x = dx / maxTravel;
    joy.y = -dy / maxTravel;
  };
  const resetStick = () => {
    joy.active = false; joy.pointerId = null; joy.x = 0; joy.y = 0;
    knob.style.transform = 'translate(0px, 0px)';
  };
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joy.active = true; joy.pointerId = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => {
    if (!joy.active || joy.pointerId !== e.pointerId) return;
    e.preventDefault();
    moveStick(e);
  });
  stick.addEventListener('pointerup', resetStick);
  stick.addEventListener('pointercancel', resetStick);
  stick.addEventListener('lostpointercapture', resetStick);
}

function closeEverything() {
  if (dialogueOpen) { closeDialogue(); return; }
  if (fishing.active) { cancelFishing(true); return; }
  if (catchOpen) { hideCatchOverlay(); return; }
  if (activePanel) { closePanel(); return; }
}

/* =========================================================
   FISHING · cast, bite, reel minigame, catch
   ========================================================= */
const fishing = {
  active: false, phase: 'idle', target: { x: 0, z: 0 }, start: { x: 0, z: 0 },
  castT: 0, waitT: 0, biteT: 0, fish: null, tension: 0.42, zoneCenter: 0.5,
  zoneWidth: 0.3, progress: 0, hold: false, reelTime: 0, strain: 0, jumpT: 0,
  rippleT: 0, clickT: 0, jumpTimer: 0, pending: null
};
let dialogueOpen = false;
let pendingCatch = null;

const BEHAVIOR_LABEL = {
  steady: 'Steady swimmer · a gentle, even pull.',
  darter: 'Darter · the sweet spot darts around.',
  jumper: 'Jumper · sudden tugs spike the tension.',
  heavy: 'Heavy fighter · the line strains quickly.'
};

function findCastTarget() {
  const origin = boating ? { x: boatState.x, z: boatState.z } : { x: player.x, z: player.z };
  const base = boating ? boatState.heading : player.face;
  const distances = [7.6, 9.2, 6.2, 10.8, 11.8];
  for (const off of [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 1.0, -1.0, 1.4, -1.4, Math.PI]) {
    for (const d of distances) {
      const x = origin.x + Math.sin(base + off) * d;
      const z = origin.z + Math.cos(base + off) * d;
      if (surfaceInfo(x, z).type === 'water') return { x, z };
    }
  }
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * TAU, d = 8;
    const x = origin.x + Math.sin(a) * d, z = origin.z + Math.cos(a) * d;
    if (surfaceInfo(x, z).type === 'water') return { x, z };
  }
  return null;
}

function castLine() {
  if (catchOpen || dialogueOpen || activePanel || fishing.active) return;
  if (!nearWater()) {
    toast('Move closer to the shoreline, the pier, or your boat to cast.');
    return;
  }
  const bait = BAITS.find((b) => b.id === state.baitType) || BAITS[0];
  if ((state.inventory[bait.id] || 0) <= 0) {
    toast(`You are out of ${bait.name}. Visit the Harbor Shop to restock.`);
    openPanel('shop');
    return;
  }
  const target = findCastTarget();
  if (!target) { toast('No open water within casting range.'); return; }
  if (!boating) {
    const face = Math.atan2(target.x - player.x, target.z - player.z);
    player.face = face;
    playerGroup.rotation.y = face;
  }
  state.inventory[bait.id]--;
  state.stats.casts++;
  fishing.active = true;
  fishing.phase = 'casting';
  fishing.castT = 0;
  fishing.waitT = 0;
  fishing.biteT = 0;
  fishing.fish = null;
  fishing.target = target;
  fishing.start = boating ? { x: boatState.x, z: boatState.z } : { x: player.x, z: player.z };
  fishing.rippleT = 0;
  bobberGroup.visible = true;
  bobberGroup.position.set(fishing.start.x, 2.2, fishing.start.z);
  fishShadow.visible = false;
  lineMesh.visible = true;
  spawnSplash(fishing.start.x, fishing.start.z, 0.35);
  tone(560, 0.09, 'triangle', 0.025);
  updateHud();
  save(true);
}

function updateFishing(dt) {
  if (!fishing.active) {
    lineMesh.visible = false;
    bobberGroup.visible = false;
    fishShadow.visible = false;
    updateCatchJump(dt);
    return;
  }
  if (playerGroup) playerGroup.updateMatrixWorld(true);
  if (boatRider) boatRider.group.updateMatrixWorld(true);

  if (fishing.phase === 'casting') {
    fishing.castT += dt;
    const t = clamp(fishing.castT / 0.55, 0, 1);
    const x = lerp(fishing.start.x, fishing.target.x, t);
    const z = lerp(fishing.start.z, fishing.target.z, t);
    const arc = Math.sin(t * Math.PI) * 3.2;
    bobberGroup.position.set(x, waveHeight(x, z, sceneTime) + 0.15 + arc, z);
    drawLine();
    if (t >= 1) {
      fishing.phase = 'waiting';
      fishing.waitT = 2.1 + Math.random() * 2.6;
      if (state.baitType === 'shimmer') fishing.waitT *= 0.82;
      if (state.baitType === 'glow') fishing.waitT *= 0.72;
      spawnSplash(fishing.target.x, fishing.target.z, 0.8);
      spawnRipple(fishing.target.x, fishing.target.z, 1.2);
      fishShadow.visible = true;
      fishShadow.position.set(fishing.target.x + 2.2, 0.03, fishing.target.z + 1.2);
      fishShadow.scale.setScalar(0.65);
      soundSplash();
      showNotice('Line cast · watch the bobber…');
    }
  } else if (fishing.phase === 'waiting') {
    fishing.waitT -= dt;
    const bobY = waveHeight(fishing.target.x, fishing.target.z, sceneTime) + 0.12 + Math.sin(sceneTime * 4.4) * 0.035;
    bobberGroup.position.set(fishing.target.x, bobY, fishing.target.z);
    drawLine();
    const sx = lerp(fishShadow.position.x, fishing.target.x, dt * 1.2);
    const sz = lerp(fishShadow.position.z, fishing.target.z, dt * 1.2);
    fishShadow.position.set(sx, 0.035, sz);
    fishShadow.scale.setScalar(0.65 + Math.sin(sceneTime * 2) * 0.1);
    fishing.rippleT -= dt;
    if (fishing.rippleT <= 0) {
      fishing.rippleT = 1.1 + Math.random() * 0.9;
      spawnRipple(fishing.target.x + (Math.random() - 0.5) * 0.8, fishing.target.z + (Math.random() - 0.5) * 0.8, 0.55);
    }
    if (fishing.waitT <= 0) {
      fishing.phase = 'bite';
      fishing.biteT = 0;
      spawnSplash(fishing.target.x, fishing.target.z, 1.3);
      spawnRipple(fishing.target.x, fishing.target.z, 1.5);
      fishShadow.scale.setScalar(1.25);
      soundBite();
      flashScreen(true);
      showNotice('❗ A BITE! Reel it in!');
      cameraRig.shake = 0.7;
      fishing.hold = false;
    }
  } else if (fishing.phase === 'bite') {
    fishing.biteT += dt;
    const dip = Math.sin(clamp(fishing.biteT, 0, 1) * Math.PI) * 0.28;
    bobberGroup.position.set(fishing.target.x, waveHeight(fishing.target.x, fishing.target.z, sceneTime) + 0.12 - dip, fishing.target.z);
    drawLine();
    if (fishing.biteT >= 0.55) startReel();
  } else if (fishing.phase === 'reel') {
    updateReel(dt);
  }
  updateCatchJump(dt);
}

function drawLine() {
  if (!lineMesh.visible) return;
  let start;
  if (boating && boatRider && boatRider.rodTip) {
    tmpV.set(0, 0, 0);
    boatRider.rodTip.getWorldPosition(tmpV);
    start = tmpV;
  } else if (rodTip) {
    rodTip.getWorldPosition(tmpV);
    start = tmpV;
  } else {
    start = tmpV2.set(player.x, 2.4, player.z);
  }
  const end = bobberGroup.position;
  const arr = linePositions;
  const n = 18;
  const sag = 0.24 + Math.hypot(end.x - start.x, end.z - start.z) * 0.018;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = lerp(start.x, end.x, t);
    const z = lerp(start.z, end.z, t);
    let y = lerp(start.y, end.y, t) - Math.sin(t * Math.PI) * sag;
    if (fishing.phase === 'reel') y += Math.sin(sceneTime * 14 + t * 8) * 0.025 * (0.4 + fishing.tension);
    arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
  }
  lineGeo.attributes.position.needsUpdate = true;
}

function pickFish() {
  const base = BAIT_WEIGHTS[state.baitType] || BAIT_WEIGHTS.bait;
  const boat = activeBoat();
  const night = isNight() ? 1.22 : 1;
  const storm = state.weather === 'storm' ? 1.45 : state.weather === 'rain' ? 1.15 : 1;
  const boatBonus = 1 + (boat ? boat.rare * 3.2 : 0);
  const weights = base.map((w, i) => w * Math.pow(1.2, i) * (i >= 2 ? night * storm * boatBonus : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  let rarityIndex = 0;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll <= 0) { rarityIndex = i; break; }
  }
  const rarity = RARITIES[rarityIndex];
  let pool = FISH_BY_ISLAND[state.island].filter((f) => f.rarity === rarity);
  if (!pool.length) pool = FISH_BY_ISLAND[state.island];
  return pool[Math.floor(Math.random() * pool.length)];
}

function startReel() {
  if (!fishing.active) return;
  fishing.phase = 'reel';
  fishing.fish = pickFish();
  fishing.tension = 0.4;
  fishing.zoneCenter = 0.5;
  fishing.zoneWidth = 0.27 + RODS[state.rodLevel - 1].sweet * 0.013;
  fishing.progress = 0;
  fishing.reelTime = 0;
  fishing.strain = 0;
  fishing.hold = false;
  fishing.jumpTimer = 0.9;
  fishing.clickT = 0;
  fishShadow.visible = false;
  const fish = fishing.fish;
  $('miniFish').src = fishSprite(fish);
  $('miniFish').style.filter = 'brightness(.2) saturate(.2)';
  $('miniFishName').textContent = '???';
  $('fishHint').textContent = 'Hold reel while the marker is in the green zone';
  $('fishBehavior').textContent = BEHAVIOR_LABEL[fish.behavior] || BEHAVIOR_LABEL.steady;
  $('tensionValue').textContent = '40%';
  $('sweetZone').style.left = '35%';
  $('sweetZone').style.width = (fishing.zoneWidth * 100) + '%';
  $('tensionMarker').style.left = '40%';
  $('catchProgress').style.width = '0%';
  $('minigame').classList.add('active');
  soundBite();
  updateHud();
}

function updateReel(dt) {
  const fish = fishing.fish;
  const rod = RODS[state.rodLevel - 1];
  fishing.reelTime += dt;
  const behavior = fish ? fish.behavior : 'steady';
  if (behavior === 'darter') fishing.zoneCenter = 0.5 + Math.sin(fishing.reelTime * 2.6) * 0.15;
  else if (behavior === 'jumper') fishing.zoneCenter = 0.5 + Math.sin(fishing.reelTime * 1.35) * 0.07;
  else if (behavior === 'heavy') fishing.zoneCenter = 0.5 - Math.sin(fishing.reelTime * 0.7) * 0.03;
  else fishing.zoneCenter = 0.5 + Math.sin(fishing.reelTime * 0.85) * 0.035;
  fishing.zoneCenter = clamp(fishing.zoneCenter, 0.2, 0.8);

  const difficulty = fish ? fish.difficulty : 0.4;
  if (fishing.hold) {
    fishing.tension += (0.5 + difficulty * 0.55 + (behavior === 'heavy' ? 0.16 : 0)) * dt;
  } else {
    fishing.tension -= (0.46 + rod.sweet * 0.009) * dt;
  }
  if (behavior === 'jumper') {
    fishing.jumpTimer -= dt;
    if (fishing.jumpTimer <= 0) {
      fishing.jumpTimer = 0.9 + Math.random() * 0.8;
      fishing.tension += 0.09 + difficulty * 0.07;
      spawnSplash(fishing.target.x, fishing.target.z, 0.65);
      tone(420, 0.05, 'square', 0.02);
    }
  }
  if (behavior === 'darter') fishing.tension += Math.sin(sceneTime * 8.4) * 0.035 * dt;
  fishing.tension = clamp(fishing.tension, 0, 1);
  if (fishing.tension > 0.985) fishing.strain += dt;
  else fishing.strain = Math.max(0, fishing.strain - dt * 2.4);

  const inZone = Math.abs(fishing.tension - fishing.zoneCenter) <= fishing.zoneWidth / 2;
  if (fishing.hold && inZone) fishing.progress += (0.2 + (1 - difficulty) * 0.18 + rod.progress * 0.0045) * dt;
  else if (fishing.hold) fishing.progress -= 0.022 * dt;
  else fishing.progress -= 0.012 * dt;
  fishing.progress = clamp(fishing.progress, 0, 1);

  if (fishing.hold) {
    fishing.clickT -= dt;
    if (fishing.clickT <= 0) {
      fishing.clickT = 0.24 - rod.progress * 0.008;
      tone(140 + Math.random() * 40, 0.025, 'square', 0.012);
    }
  }

  const marker = $('tensionMarker'), zone = $('sweetZone'), value = $('tensionValue');
  marker.style.left = (fishing.tension * 100) + '%';
  zone.style.left = ((fishing.zoneCenter - fishing.zoneWidth / 2) * 100) + '%';
  zone.style.width = (fishing.zoneWidth * 100) + '%';
  value.textContent = Math.round(fishing.tension * 100) + '%';
  value.style.color = fishing.tension > 0.86 ? '#ff8a6b' : fishing.tension < 0.18 ? '#7fc7ff' : '#8dedc4';
  $('catchProgress').style.width = (fishing.progress * 100) + '%';
  if (fishing.tension > 0.9) $('fishHint').textContent = 'Ease off! The line is about to snap!';
  else if (fishing.tension < 0.16) $('fishHint').textContent = 'Hold reel to keep the line taut!';
  else $('fishHint').textContent = 'Hold reel while the marker is in the green zone';
  bobberGroup.position.y = waveHeight(fishing.target.x, fishing.target.z, sceneTime) + 0.1 + Math.sin(sceneTime * 10) * 0.05 * (1 - fishing.tension);
  drawLine();

  if (fishing.strain > 0.5) { failFishing('The line snapped! Ease off when the tension turns red.'); return; }
  if (fishing.progress >= 1) landFish();
}

function failFishing(message) {
  const wasBite = fishing.phase === 'reel' || fishing.phase === 'bite';
  fishing.active = false;
  fishing.phase = 'idle';
  fishing.hold = false;
  fishing.fish = null;
  $('minigame').classList.remove('active');
  lineMesh.visible = false;
  bobberGroup.visible = false;
  fishShadow.visible = false;
  if (wasBite) {
    spawnSplash(fishing.target.x, fishing.target.z, 0.7);
    tone(180, 0.22, 'sawtooth', 0.025);
    showNotice('The line went slack…');
  }
  toast(message);
  updateHud();
  save(true);
}

function cancelFishing(silent = false) {
  if (!fishing.active) return;
  fishing.active = false;
  fishing.phase = 'idle';
  fishing.hold = false;
  fishing.fish = null;
  $('minigame').classList.remove('active');
  lineMesh.visible = false;
  bobberGroup.visible = false;
  fishShadow.visible = false;
  if (!silent) toast('You reeled in an empty line.');
  updateHud();
}

function landFish() {
  const fish = fishing.fish;
  if (!fish) { cancelFishing(true); return; }
  const isNew = !state.discovered[fish.id];
  state.fish[fish.id] = (state.fish[fish.id] || 0) + 1;
  state.discovered[fish.id] = (state.discovered[fish.id] || 0) + 1;
  state.caught++;
  state.stats.rareCatches += RARITIES.indexOf(fish.rarity) >= 2 ? 1 : 0;
  if (isNight()) state.stats.nightCatches++;
  if (state.weather === 'storm') state.stats.stormCatches++;
  state.stats.islandCatches[state.island] = (state.stats.islandCatches[state.island] || 0) + 1;
  state.quests.catch = (state.quests.catch || 0) + 1;
  if (!state.quests.island) state.quests.island = {};
  state.quests.island[state.island] = (state.quests.island[state.island] || 0) + 1;
  if (RARITIES.indexOf(fish.rarity) >= 2) state.quests.rare = (state.quests.rare || 0) + 1;
  const weight = (0.3 + Math.random() * 1.8) * (1 + fish.difficulty * 2.2 + RARITIES.indexOf(fish.rarity) * 0.38);
  state.recent.unshift({ id: fish.id, weight: weight.toFixed(1) });
  state.recent = state.recent.slice(0, 6);
  const xp = fish.xp;
  addXp(xp);
  state.savedAt = Date.now();
  save(true);
  writePresence(true);
  spawnSplash(fishing.target.x, fishing.target.z, 1.6);
  spawnRipple(fishing.target.x, fishing.target.z, 1.7);
  cameraRig.shake = 1.1;
  soundCatch();
  jumpCatchSprite(fish);
  $('miniFish').style.filter = 'none';
  $('miniFishName').textContent = fish.name;
  fishing.active = false;
  fishing.phase = 'idle';
  fishing.hold = false;
  $('minigame').classList.remove('active');
  lineMesh.visible = false;
  bobberGroup.visible = false;
  fishShadow.visible = false;
  catchOpen = true;
  pendingCatch = { fish, isNew, weight };
  clearTimeout(pendingCatchTimer);
  pendingCatchTimer = setTimeout(() => {
    if (pendingCatch) showCatchOverlay(pendingCatch.fish, pendingCatch.isNew, pendingCatch.weight);
    pendingCatch = null;
  }, 520);
  checkAchievements();
  updateHud();
}

function addXp(amount) {
  state.xp += amount;
  let leveled = false;
  while (state.xp >= xpNeed(state.level)) {
    state.xp -= xpNeed(state.level);
    state.level++;
    state.coins += 35 + state.level * 10;
    leveled = true;
    unlockIslands();
  }
  if (leveled) {
    showLevelUp();
    soundCatch();
    flashScreen(true);
    save(true);
  }
}

function unlockIslands() {
  for (let i = 0; i < ISLANDS.length; i++) {
    if (state.level >= ISLANDS[i].level && !state.unlocked.includes(i)) {
      state.unlocked.push(i);
      toast(`New island route unlocked: ${ISLANDS[i].title} — ${ISLANDS[i].name}!`);
      tone(880, 0.12, 'triangle', 0.035);
      setTimeout(() => tone(1175, 0.18, 'triangle', 0.03), 130);
    }
  }
}

function jumpCatchSprite(fish) {
  if (!catchFishSprite) return;
  try {
    const loader = new THREE.TextureLoader();
    loader.load(fishSprite(fish), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.LinearFilter;
      if (catchFishSprite.material.map) catchFishSprite.material.map.dispose();
      catchFishSprite.material.map = tex;
      catchFishSprite.material.needsUpdate = true;
      catchFishSprite.visible = true;
      catchFishSprite.position.set(fishing.target.x, 0.1, fishing.target.z);
      catchFishSprite.scale.set(2.2, 1.55, 1);
      fishing.jumpT = 0.001;
    });
  } catch { /* optional */ }
}

function updateCatchJump(dt) {
  if (!catchFishSprite || !catchFishSprite.visible) return;
  if (fishing.jumpT <= 0) { catchFishSprite.visible = false; return; }
  fishing.jumpT += dt;
  const t = fishing.jumpT;
  catchFishSprite.position.y = 0.1 + Math.sin(clamp(t / 1.15, 0, 1) * Math.PI) * 2.1;
  catchFishSprite.position.x = fishing.target.x + t * 0.6;
  catchFishSprite.material.rotation = Math.sin(t * 7) * 0.15;
  if (t > 1.2) { catchFishSprite.visible = false; fishing.jumpT = 0; }
}

function showCatchOverlay(fish, isNew, weight) {
  const overlay = $('catchOverlay');
  overlay.style.setProperty('--rarity', RARITY_COLORS[fish.rarity]);
  $('catchImg').src = fishSprite(fish);
  $('catchName').textContent = fish.name;
  $('catchRarity').textContent = fish.rarity.toUpperCase();
  $('catchRarity').style.color = RARITY_COLORS[fish.rarity];
  $('catchWeight').textContent = `${weight} kg`;
  $('catchIsland').textContent = ISLANDS[fish.island].name;
  $('catchXp').textContent = '+' + fish.xp;
  $('catchValue').textContent = fish.value + ' ✦';
  $('catchSpecies').textContent = `${uniqueSpecies()} / 150`;
  $('catchNew').classList.toggle('show', !!isNew);
  overlay.classList.add('open');
  confettiBurst();
}

function hideCatchOverlay() {
  $('catchOverlay').classList.remove('open');
  catchOpen = false;
  pendingCatch = null;
}

function confettiBurst() {
  const box = $('confetti');
  box.innerHTML = '';
  const colors = ['#ffd166', '#4be0c0', '#ff8a6b', '#b79aff', '#9af5d8', '#ff9ac4'];
  for (let i = 0; i < 46; i++) {
    const bit = document.createElement('i');
    bit.style.left = Math.random() * 100 + '%';
    bit.style.background = colors[i % colors.length];
    bit.style.animationDelay = (Math.random() * 0.35) + 's';
    bit.style.animationDuration = (1.1 + Math.random() * 0.9) + 's';
    bit.style.width = bit.style.height = (3 + Math.random() * 5) + 'px';
    box.appendChild(bit);
  }
  setTimeout(() => { box.innerHTML = ''; }, 2300);
}

function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (state.achievements.includes(a.id) || notifiedAchievements.has(a.id)) continue;
    if (a.check(state)) {
      notifiedAchievements.add(a.id);
      toast(`🏆 Achievement ready: ${a.name} — claim +${a.reward} ✦ in Anglers.`);
      tone(1046, 0.16, 'triangle', 0.03);
    }
  }
}

/* =========================================================
   INTERACTIONS · NPCs, shops, quests, travel, panels
   ========================================================= */
function updateInteractions() {
  let best = null;
  if (!boating && !fishing.active && !dialogueOpen && !catchOpen && !activePanel) {
    let bestD = Infinity;
    for (const it of interactables) {
      const d = Math.hypot(player.x - it.x, player.z - it.z);
      if (d < it.radius && d < bestD) { bestD = d; best = it; }
    }
    if (hasBoat() && boatGroup) {
      const d = Math.hypot(player.x - boatGroup.position.x, player.z - boatGroup.position.z);
      if (d < 3.4 && d < bestD) { bestD = d; best = { label: 'BOARD BOAT', icon: '⛵', action: 'boat' }; }
    }
    if (!best && nearWater()) best = { label: 'CAST LINE', icon: '🎣', action: 'cast' };
  }
  currentInteract = best;
  const label = best ? best.label : 'ISLANDS';
  if (label !== lastInteractLabel) {
    lastInteractLabel = label;
    updateInteractButton();
  }
}

function performInteract() {
  if (catchOpen) return;
  if (dialogueOpen) { nextDialogue(); return; }
  if (activePanel) return;
  if (fishing.active) { toast('Reel in your line first.'); return; }
  if (boating) { leaveBoat(); return; }
  if (currentInteract) {
    if (currentInteract.action === 'npc') openDialogue();
    else if (currentInteract.action === 'map') openPanel('map');
    else if (currentInteract.action === 'shop') openPanel('shop');
    else if (currentInteract.action === 'quests') openPanel('quests');
    else if (currentInteract.action === 'boat') boardBoat();
    else if (currentInteract.action === 'cast') castLine();
    else openPanel('map');
    return;
  }
  openPanel('map');
}

function openDialogue() {
  if (fishing.active || catchOpen) return;
  dialogueOpen = true;
  dialogueIndex = 0;
  const island = islandData();
  $('npcPortrait').textContent = island.npcEmoji;
  $('npcRole').textContent = island.role;
  $('npcName').textContent = island.npc;
  $('npcLine').textContent = island.lines[0];
  const gift = $('dialogueGift');
  const claimed = state.giftDay === localDay();
  gift.disabled = claimed;
  gift.textContent = claimed ? '🎁 Gift claimed today' : '🎁 Daily gift';
  $('dialogue').classList.add('active');
  tone(520, 0.06, 'triangle', 0.02);
}

function nextDialogue() {
  if (!dialogueOpen) return;
  const island = islandData();
  dialogueIndex++;
  if (dialogueIndex >= island.lines.length) { closeDialogue(); return; }
  $('npcLine').textContent = island.lines[dialogueIndex];
  tone(620, 0.05, 'triangle', 0.018);
}

function closeDialogue() {
  dialogueOpen = false;
  $('dialogue').classList.remove('active');
}

function claimGift() {
  if (state.giftDay === localDay()) { toast('You already collected today\'s gift.'); return; }
  state.giftDay = localDay();
  state.coins += 70;
  state.inventory.bait += 5;
  state.inventory.shimmer += 2;
  state.inventory.glow += 1;
  state.stats.coinsEarned += 70;
  toast(`${islandData().npc} gives you 70 ✦, 5 wiggly bait, 2 shimmer bait and 1 glow bait!`);
  tone(880, 0.1, 'triangle', 0.035);
  setTimeout(() => tone(1175, 0.18, 'triangle', 0.03), 120);
  const gift = $('dialogueGift');
  gift.disabled = true;
  gift.textContent = '🎁 Gift claimed today';
  updateHud();
  save(true);
  checkAchievements();
}

function claimQuest(id) {
  const q = DAILY_QUESTS.find((x) => x.id === id);
  if (!q || !questClaimable(q)) return;
  state.claimed.push(id);
  state.coins += q.reward;
  state.stats.coinsEarned += q.reward;
  state.stats.questsClaimed++;
  addXp(q.xp);
  toast(`Quest complete! +${q.reward} ✦ and +${q.xp} XP.`);
  tone(784, 0.1, 'triangle', 0.03);
  setTimeout(() => tone(1046, 0.16, 'triangle', 0.03), 100);
  save(true);
  updateHud();
  renderPanel(activePanel || 'quests');
  checkAchievements();
}

function claimAchievement(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || state.achievements.includes(id) || !a.check(state)) return;
  state.achievements.push(id);
  state.coins += a.reward;
  state.stats.coinsEarned += a.reward;
  toast(`🏆 ${a.name} claimed! +${a.reward} ✦`);
  soundCatch();
  save(true);
  updateHud();
  renderPanel(activePanel || 'anglers');
}

function travelTo(index) {
  if (index === state.island) return;
  if (!state.unlocked.includes(index)) {
    toast(`Reach level ${ISLANDS[index].level} to unlock ${ISLANDS[index].name}.`);
    return;
  }
  if (!hasBoat()) {
    toast('You need a boat to sail between islands. Visit the Harbor Shop!');
    return;
  }
  if (fishing.active) cancelFishing(true);
  closePanel();
  closeDialogue();
  state.island = index;
  if (!state.visited.includes(index)) state.visited.push(index);
  state.stats.boatTrips++;
  state.position = { x: 0, z: 23.6 };
  player.x = 0; player.z = 23.6; player.face = Math.PI;
  player.swimming = false; boating = false;
  boatState.x = 4.3; boatState.z = 21.4; boatState.speed = 0;
  if (boatRider) { if (boatGroup) boatGroup.remove(boatRider.group); boatRider = null; }
  buildWorld();
  const island = islandData();
  showNotice(`${island.icon} ${island.name}`);
  toast(`Welcome to ${island.name}. ${island.npc} is waiting on the pier.`);
  flashScreen(true);
  soundSplash();
  save(true);
  writePresence(true);
  checkAchievements();
  updateHud();
}

function sellFish(id) {
  const f = FISH_BY_ID.get(id);
  const count = state.fish[id] || 0;
  if (!f || count <= 0) return;
  const total = f.value * count;
  state.coins += total;
  state.stats.coinsEarned += total;
  state.sold += count;
  state.earned += total;
  state.quests.sell = (state.quests.sell || 0) + count;
  delete state.fish[id];
  toast(`Sold ${count} × ${f.name} for ${fmt(total)} ✦.`);
  tone(760, 0.08, 'triangle', 0.025);
  save(true);
  updateHud();
  renderPanel(activePanel || 'bag');
  checkAchievements();
}

function sellAllFish() {
  let total = 0, count = 0;
  for (const f of catalog) {
    const n = state.fish[f.id] || 0;
    if (!n) continue;
    total += f.value * n;
    count += n;
  }
  if (!count) { toast('Your bag is empty.'); return; }
  state.coins += total;
  state.stats.coinsEarned += total;
  state.sold += count;
  state.earned += total;
  state.quests.sell = (state.quests.sell || 0) + count;
  state.fish = {};
  toast(`Sold ${count} fish for ${fmt(total)} ✦!`);
  soundCatch();
  save(true);
  updateHud();
  renderPanel(activePanel || 'bag');
  checkAchievements();
}

function buyBait(id) {
  const b = BAITS.find((x) => x.id === id);
  if (!b) return;
  if (state.coins < b.price) { toast(`Not enough coins. You need ${b.price} ✦.`); return; }
  state.coins -= b.price;
  state.inventory[b.id] = (state.inventory[b.id] || 0) + b.qty;
  state.baitType = id;
  toast(`Bought ${b.qty} × ${b.name} and equipped it.`);
  tone(700, 0.08, 'triangle', 0.025);
  save(true);
  updateHud();
  renderPanel(activePanel || 'shop');
}

function selectBait(id) {
  const b = BAITS.find((x) => x.id === id);
  if (!b) return;
  if ((state.inventory[id] || 0) <= 0) { toast(`No ${b.name} left. Buy more in the shop.`); return; }
  state.baitType = id;
  toast(`${b.name} equipped.`);
  save(true);
  updateHud();
  renderPanel(activePanel || 'bag');
}

function buyRod() {
  const current = RODS[state.rodLevel - 1];
  const next = RODS[state.rodLevel];
  if (!next) { toast('Your rod is already the finest in the world.'); return; }
  if (state.coins < current.upgrade) { toast(`Not enough coins. The next rod costs ${current.upgrade} ✦.`); return; }
  state.coins -= current.upgrade;
  state.rodLevel++;
  toast(`Rod upgraded to ${next.name}! Wider sweet spot and steadier line.`);
  soundCatch();
  save(true);
  updateHud();
  renderPanel(activePanel || 'shop');
}

function buyBoat(index) {
  const b = BOATS[index];
  if (!b) return;
  if (state.inventory.boats.includes(index)) { selectBoat(index); return; }
  if (state.coins < b.price) { toast(`Not enough coins. The ${b.name} costs ${b.price} ✦.`); return; }
  state.coins -= b.price;
  state.inventory.boats.push(index);
  state.inventory.boat = index;
  makeBoat(index);
  toast(`You bought the ${b.name}! Sail from the pier or the Island Atlas.`);
  soundCatch();
  save(true);
  updateHud();
  renderPanel(activePanel || 'shop');
  checkAchievements();
}

function selectBoat(index) {
  if (!state.inventory.boats.includes(index)) return;
  state.inventory.boat = index;
  makeBoat(index);
  toast(`${BOATS[index].name} is now your active boat.`);
  save(true);
  updateHud();
  renderPanel(activePanel || 'shop');
}

function refreshPlayerStyle() {
  if (!playerGroup) return;
  const pos = playerGroup.position.clone();
  const rot = playerGroup.rotation.y;
  for (const e of emoteSprites) { if (e.parent) e.parent.remove(e.sprite); }
  emoteSprites = [];
  scene.remove(playerGroup);
  disposeObject(playerGroup);
  if (boatRider) {
    if (boatGroup) boatGroup.remove(boatRider.group);
    boatRider = null;
  }
  playerParts = makeAngler({
    hat: HATS[state.settings.hat]?.color || HATS[0].color,
    shirt: SHIRTS[state.settings.shirt]?.color || SHIRTS[0].color,
    skin: '#e7b185', rod: true, label: state.name
  });
  playerGroup = playerParts.group;
  playerGroup.position.copy(pos);
  playerGroup.rotation.y = rot;
  playerGroup.visible = !boating;
  rodRoot = playerParts.rodRoot; rodUpper = playerParts.rodUpper; rodTip = playerParts.rodTip;
  scene.add(playerGroup);
}

function handlePanelAction(action, target) {
  const id = target.dataset.id;
  if (action === 'close') closePanel();
  else if (action === 'sellFish') sellFish(id);
  else if (action === 'sellAll') sellAllFish();
  else if (action === 'selectBait') selectBait(target.dataset.bait);
  else if (action === 'buyBait') buyBait(target.dataset.bait);
  else if (action === 'buyRod') buyRod();
  else if (action === 'buyBoat') buyBoat(Number(id));
  else if (action === 'selectBoat') selectBoat(Number(id));
  else if (action === 'travel') travelTo(Number(id));
  else if (action === 'quest') claimQuest(id);
  else if (action === 'achievement') claimAchievement(id);
  else if (action === 'openAchievements') { panelTab = 'achievements'; renderPanel('anglers'); }
  else if (action === 'openShop') { openPanel('shop'); }
  else if (action === 'tab') { panelTab = target.dataset.tab; renderPanel('anglers'); }
  else if (action === 'dexFilter') { dexFilter = Number(target.dataset.filter); renderPanel('dex'); }
  else if (action === 'selectFish') { selectedFishId = target.dataset.id; renderPanel('dex'); }
  else if (action === 'saveName') {
    const input = $('nameInput');
    const name = (input?.value || '').replace(/[<>&"']/g, '').trim().slice(0, 16);
    if (name.length < 2) { toast('Use at least 2 characters for your angler name.'); return; }
    state.name = name;
    refreshPlayerStyle();
    toast(`Your angler is now ${name}.`);
    save(true);
    writePresence(true);
    updateHud();
    renderPanel('anglers');
  }
  else if (action === 'style') {
    const slot = target.dataset.slot, value = Number(target.dataset.value);
    if (slot === 'hat' && HATS[value]) state.settings.hat = value;
    if (slot === 'shirt' && SHIRTS[value]) state.settings.shirt = value;
    refreshPlayerStyle();
    save(true);
    renderPanel('anglers');
  }
  else if (action === 'emote') doEmote(target.dataset.emote);
  else if (action === 'wavePeer') {
    const peer = peers.get(id);
    const spr = peerSprites.get(id);
    if (spr) spawnEmote(spr.group, '👋', 2.2);
    if (peer) toast(`You wave at ${peer.name}.`);
    state.stats.emotes++;
    tone(720, 0.08, 'triangle', 0.03);
    checkAchievements();
  }
  else if (action === 'refreshBoard') renderPanel('anglers');
  else if (action === 'toggleSound') {
    state.settings.sound = !state.settings.sound;
    if (state.settings.sound) tone(660, 0.1, 'triangle', 0.04);
    save(true); updateHud(); renderPanel('help');
  }
  else if (action === 'quality') {
    state.settings.quality = target.dataset.quality || 'auto';
    applyQuality();
    save(true);
    renderPanel('help');
    toast(`Pixel resolution: ${state.settings.quality}.`);
  }
  else if (action === 'resetSave') {
    if (!confirm('Reset all FISHING WORLD progress? This cannot be undone.')) return;
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(PEER_KEY); } catch { /* ignore */ }
    location.reload();
  }
}

function setupUI() {
  for (const btn of document.querySelectorAll('[data-open]')) {
    btn.addEventListener('click', () => openPanel(btn.dataset.open));
  }
  $('closePanel').addEventListener('click', closePanel);
  $('modalBackdrop').addEventListener('click', (e) => { if (e.target === $('modalBackdrop')) closePanel(); });
  $('panelBody').addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    handlePanelAction(target.dataset.action, target);
  });
  $('panelBody').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'nameInput') {
      const btn = $('panelBody').querySelector('[data-action="saveName"]');
      if (btn) handlePanelAction('saveName', btn);
    }
  });
  $('castButton').addEventListener('click', castLine);
  $('interactButton').addEventListener('click', performInteract);
  $('baitChip').addEventListener('click', () => openPanel('bag'));
  $('questTracker').addEventListener('click', () => openPanel('quests'));
  $('zoomIn').addEventListener('click', () => zoomBy(-1.5));
  $('zoomOut').addEventListener('click', () => zoomBy(1.5));
  $('cameraReset').addEventListener('click', resetCamera);
  $('soundToggle').addEventListener('click', () => {
    state.settings.sound = !state.settings.sound;
    if (state.settings.sound) tone(660, 0.12, 'triangle', 0.04);
    save(true); updateHud();
  });
  $('cancelFish').addEventListener('click', () => cancelFishing(false));
  const reel = $('reelButton');
  const startHold = (e) => { e.preventDefault(); fishing.hold = true; reel.classList.add('held'); };
  const stopHold = () => { fishing.hold = false; reel.classList.remove('held'); };
  reel.addEventListener('pointerdown', startHold);
  reel.addEventListener('pointerup', stopHold);
  reel.addEventListener('pointercancel', stopHold);
  reel.addEventListener('pointerleave', stopHold);
  $('keepFish').addEventListener('click', hideCatchOverlay);
  $('castAgain').addEventListener('click', () => {
    hideCatchOverlay();
    setTimeout(() => castLine(), 220);
  });
  $('dialogueClose').addEventListener('click', closeDialogue);
  $('dialogueNext').addEventListener('click', nextDialogue);
  $('dialogueGift').addEventListener('click', claimGift);
  window.addEventListener('storage', (e) => { if (e.key === PEER_KEY) readPeers(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { save(true); writePresence(true); }
    else { readPeers(); }
  });
  window.addEventListener('beforeunload', () => { save(true); });
}

/* =========================================================
   LIVING WORLD · props, fish, peers, save, main loop
   ========================================================= */
function updateWorld(dt) {
  for (const s of swaying) {
    if (!s || !s.crown) continue;
    s.crown.rotation.z = Math.sin(sceneTime * s.speed) * 0.045;
    s.crown.rotation.x = Math.cos(sceneTime * s.speed * 0.7) * 0.02;
  }
  for (const f of flickers) {
    if (!f || !f.light) continue;
    const pulse = Math.sin(sceneTime * 7.2 + f.phase) * 0.5 + 0.5;
    f.light.intensity = 0.7 + pulse * 0.8;
    if (f.flame) {
      f.flame.scale.y = 0.85 + pulse * 0.3;
      f.flame.scale.x = 0.92 + Math.cos(sceneTime * 9 + f.phase) * 0.08;
    }
  }
  for (const u of animatedShaders) u.uTime.value = sceneTime;
  for (const fl of floaters) {
    if (!fl || !fl.mesh) continue;
    if (fl.kind === 'ember') {
      fl.mesh.position.y = fl.base + Math.sin(sceneTime * 2.2 + fl.phase) * 0.35;
      fl.mesh.position.x += Math.sin(sceneTime + fl.phase) * 0.0015;
    } else if (fl.kind === 'jelly') {
      fl.mesh.position.y = fl.base + Math.sin(sceneTime * 1.2 + fl.phase) * 0.22;
      fl.mesh.rotation.y = sceneTime * 0.25 + fl.phase;
    } else if (fl.kind === 'kelp') {
      fl.mesh.rotation.z = Math.sin(sceneTime * 1.1 + fl.phase) * 0.08;
    }
  }
  for (const f of ambientFish) {
    if (!f || !f.sprite) continue;
    f.angle += f.speed * dt;
    f.nextJump -= dt;
    if (f.nextJump <= 0 && f.jump <= 0) {
      f.jump = 1;
      f.nextJump = 6 + Math.random() * 10;
      spawnRipple(f.sprite.position.x, f.sprite.position.z, 0.5);
    }
    let y = 0.12 + Math.sin(sceneTime * 1.6 + f.phase) * 0.05;
    let jumpArc = 0;
    if (f.jump > 0) {
      f.jump -= dt * 1.35;
      jumpArc = Math.sin(clamp(1 - f.jump, 0, 1) * Math.PI) * 0.8;
      y += jumpArc;
      f.sprite.material.rotation = Math.sin((1 - f.jump) * TAU) * 0.3;
    }
    f.sprite.position.set(Math.cos(f.angle) * f.radius, y, Math.sin(f.angle) * f.radius);
    f.sprite.scale.set(1.15 * (Math.cos(f.angle) >= 0 ? 1 : -1), 0.78, 1);
    f.shadow.position.set(f.sprite.position.x, 0.032, f.sprite.position.z);
    f.shadow.scale.setScalar(0.8 + jumpArc * 0.4);
    f.shadow.material.opacity = 0.2 * (1 - jumpArc * 0.5);
  }
  for (const a of ambientAnglers) {
    if (!a || !a.bob) continue;
    a.bob.position.y = waveHeight(a.bob.position.x, a.bob.position.z, sceneTime) + 0.08;
    a.group.position.y = a.base + Math.sin(sceneTime * 1.5 + a.phase) * 0.015;
  }
  if (npcGroup && npcGroup.userData.marker) {
    const marker = npcGroup.userData.marker;
    marker.position.y = 3.55 + Math.sin(sceneTime * 2.2) * 0.08;
    const s = 0.62 + Math.sin(sceneTime * 2.2) * 0.02;
    marker.scale.set(s, s * 1.16, 1);
  }
  if (boatGroup && !boating) {
    boatGroup.position.y = waveHeight(boatGroup.position.x, boatGroup.position.z, sceneTime) + 0.06;
    boatGroup.rotation.z = Math.sin(sceneTime * 0.8) * 0.035;
    boatGroup.rotation.x = Math.cos(sceneTime * 1.1) * 0.018;
    if (boatGroup.userData.flag) boatGroup.userData.flag.rotation.y = Math.sin(sceneTime * 3) * 0.25;
  }
  for (const [id, spr] of peerSprites) {
    if (!spr.group.visible) continue;
    spr.group.position.y = groundHeightAt(spr.group.position.x, spr.group.position.z) - 0.15 + Math.sin(sceneTime * 1.6 + spr.bob) * 0.015;
    if (spr.parts) {
      spr.parts.armL.rotation.x = Math.sin(sceneTime * 1.2 + spr.bob) * 0.06;
      spr.parts.head.position.y = 1.98 + Math.sin(sceneTime * 1.7 + spr.bob) * 0.008;
    }
  }
}

function resetDailyIfNeeded() {
  if (state.questDay === localDay()) return;
  state.questDay = localDay();
  state.quests = { catch: 0, sell: 0, rare: 0, island: {} };
  state.claimed = [];
  notifiedAchievements.clear();
  toast('🌅 A new day! Daily quests have reset at the quest board.');
  save(true);
}

function tick(dt) {
  sceneTime += dt;
  state.stats.playSeconds += dt;
  updateEnvironment(dt);
  updatePlayer(dt);
  updateInteractions();
  updateFishing(dt);
  updateWorld(dt);
  updateEmotes(dt);
  updateFx(dt);
  updateCamera(dt);
  resetDailyIfNeeded();
  saveTimer += dt;
  if (saveTimer >= 14) save(true);
  if (sceneTime % 2 < dt) writePresence();
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = clamp((now - last) / 1000, 0, 0.25);
  last = now;
  if (!renderer || !scene || !camera) return;
  const steps = Math.max(1, Math.ceil(elapsed / 0.05));
  const step = elapsed / steps;
  for (let i = 0; i < steps; i++) tick(step);
  renderer.render(scene, camera);
}

function initGame() {
  try {
    initThree();
    setupInput();
    setupUI();
    initFx();
    buildWorld();
    playerGroup.position.set(player.x, groundHeightAt(player.x, player.z) - 0.16, player.z);
    updateCamera(0, true);
    readPeers();
    writePresence(true);
    updateHud();
    const bar = $('loadBar');
    if (bar) bar.style.width = '100%';
    const txt = $('loadText');
    if (txt) txt.textContent = 'The tide is ready.';
    setTimeout(() => {
      const loading = $('loading');
      if (loading) loading.classList.add('hidden');
      setTimeout(() => { if (loading) loading.style.display = 'none'; }, 650);
      toast(`Welcome to ${islandData().name}! Press F to cast, E to interact, and drag to look around.`);
      setTimeout(() => { if (!state.caught) showNotice('🎣 Walk to the water and press F to cast your line'); }, 2600);
    }, 650);
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    const txt = $('loadText');
    if (txt) txt.textContent = 'The tide failed to load: ' + (err && err.message ? err.message : err);
    const bar = $('loadBar');
    if (bar) bar.style.width = '100%';
  }
}

/* debug/test handle (read-mostly) */
window.FISHING_WORLD = {
  get state() { return state; },
  get fishing() { return fishing; },
  get player() { return player; },
  castLine, landFish, travelTo, buyBoat, sellAllFish, claimQuest,
  openPanel, closePanel, updateHud, save: () => save(true)
};

initGame();
