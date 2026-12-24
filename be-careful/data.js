// Game data — easy to edit. Designer: mladen's son. Placeholder numbers, tune after playtesting.

// Which world are we in? (saved in the browser; the portal in base switches it)
// Reading/writing can fail (private browsing, blocked storage): then the game still runs, it just doesn't remember.
export const SAVE_KEY = 'be-careful-v1';
export function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } }
export function writeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* no storage */ } }
const savedWorld = readSave().world;
export const WORLD_COUNT = 10;
export const WORLD = savedWorld >= 1 && savedWorld <= WORLD_COUNT ? savedWorld : 1;

// Stages, from base outward. rec = recommended speed (shown on the post at each stage).
const STAGES_1 = [
  { name: 'Common',     color: '#b0bec5', floor: '#d9c89a', rec: 10000, sharks: 1 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#c9c08e', rec: 15000, sharks: 2 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#b8b87e', rec: 25000, sharks: 2 },
  { name: 'Epic',       color: '#ab47bc', floor: '#a7a78a', rec: 40000, sharks: 3 },
  { name: 'Mythic',     color: '#ef5350', floor: '#9c8f86', rec: 60000, sharks: 3 },
  { name: 'Legendary',  color: '#ffca28', floor: '#8d8a6e', rec: 90000, sharks: 4 },
];
// World 2: same rarities, different colours, faster sharks.
const STAGES_2 = [
  { name: 'Common',     color: '#b0bec5', floor: '#e7b6d6', rec: 16000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#d6a3cf', rec: 25000, sharks: 2 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#c592c9', rec: 40000, sharks: 3 },
  { name: 'Epic',       color: '#ab47bc', floor: '#b081c0', rec: 65000, sharks: 3 },
  { name: 'Mythic',     color: '#ef5350', floor: '#9a72b5', rec: 100000, sharks: 4 },
  { name: 'Legendary',  color: '#ffca28', floor: '#8463a6', rec: 145000, sharks: 5 },
];
// World 3 (designed by the son): bears instead of sharks, recommended speeds 1.5M → 4M.
const STAGES_3 = [
  { name: 'Common',     color: '#b0bec5', floor: '#e3f2fd', rec: 1500000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#d0e8f7', rec: 2000000, sharks: 3 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#bddcf0', rec: 2500000, sharks: 3 },
  { name: 'Epic',       color: '#ab47bc', floor: '#a9cfe8', rec: 3000000, sharks: 4 },
  { name: 'Mythic',     color: '#ef5350', floor: '#94c1e0', rec: 3500000, sharks: 4 },
  { name: 'Legendary',  color: '#ffca28', floor: '#80b3d8', rec: 4000000, sharks: 5 },
];
// World 4 (son's design): eels + eagles. Speeds 5M → 7.5M.
const STAGES_4 = [
  { name: 'Common',     color: '#b0bec5', floor: '#7fa36b', rec: 5000000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#71965f', rec: 5500000, sharks: 3 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#638954', rec: 6000000, sharks: 3 },
  { name: 'Epic',       color: '#ab47bc', floor: '#567c4a', rec: 6500000, sharks: 4 },
  { name: 'Mythic',     color: '#ef5350', floor: '#4a6f40', rec: 7000000, sharks: 4 },
  { name: 'Legendary',  color: '#ffca28', floor: '#3e6237', rec: 7500000, sharks: 5 },
];
// World 5 (son's design): T-rexes from baby (Common) to humongous (Legendary). Speeds 8M → 15M.
const STAGES_5 = [
  { name: 'Common',     color: '#b0bec5', floor: '#8d6e63', rec: 8000000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#80625a', rec: 8500000, sharks: 2 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#735650', rec: 9000000, sharks: 2 },
  { name: 'Epic',       color: '#ab47bc', floor: '#664b46', rec: 9500000, sharks: 2 },
  { name: 'Mythic',     color: '#ef5350', floor: '#58403c', rec: 10000000, sharks: 2 },
  { name: 'Legendary',  color: '#ffca28', floor: '#4a3532', rec: 15000000, sharks: 1 },
];
// World 6 (son's design): everything like World 5, but TWO OP speed orbs.
// World 7 (son's design): octopuses instead of T-rexes. Speeds 15.5M → 18M.
const STAGES_7 = [
  { name: 'Common',     color: '#b0bec5', floor: '#37474f', rec: 15500000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#33404a', rec: 16000000, sharks: 3 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#2e3a44', rec: 16500000, sharks: 3 },
  { name: 'Epic',       color: '#ab47bc', floor: '#29343d', rec: 17000000, sharks: 4 },
  { name: 'Mythic',     color: '#ef5350', floor: '#242d36', rec: 17500000, sharks: 4 },
  { name: 'Legendary',  color: '#ffca28', floor: '#1f272f', rec: 18000000, sharks: 5 },
];
// World 8 (son's design): sea dragons, even bigger than octopuses and dinosaurs. Speeds 100M → 350M.
const STAGES_8 = [
  { name: 'Common',     color: '#b0bec5', floor: '#2f5d55', rec: 100000000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#2a554e', rec: 150000000, sharks: 2 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#254c46', rec: 200000000, sharks: 3 },
  { name: 'Epic',       color: '#ab47bc', floor: '#20433e', rec: 250000000, sharks: 3 },
  { name: 'Mythic',     color: '#ef5350', floor: '#1b3a36', rec: 300000000, sharks: 3 },
  { name: 'Legendary',  color: '#ffca28', floor: '#16312e', rec: 350000000, sharks: 4 },
];
// World 9 (son's design): orcas, bigger than every other creature. Speeds 400M → 650M.
const STAGES_9 = [
  { name: 'Common',     color: '#b0bec5', floor: '#9fb4c4', rec: 400000000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#91a7b8', rec: 450000000, sharks: 2 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#839aab', rec: 500000000, sharks: 2 },
  { name: 'Epic',       color: '#ab47bc', floor: '#758d9f', rec: 550000000, sharks: 3 },
  { name: 'Mythic',     color: '#ef5350', floor: '#678093', rec: 600000000, sharks: 3 },
  { name: 'Legendary',  color: '#ffca28', floor: '#597387', rec: 650000000, sharks: 3 },
];
// World 10 (son's design): lions instead of orcas. Speeds 700M → 950M.
const STAGES_10 = [
  { name: 'Common',     color: '#b0bec5', floor: '#c9a964', rec: 700000000, sharks: 2 },
  { name: 'Rare',       color: '#4fc3f7', floor: '#bb9b58', rec: 750000000, sharks: 2 },
  { name: 'Super Rare', color: '#66bb6a', floor: '#ac8d4d', rec: 800000000, sharks: 3 },
  { name: 'Epic',       color: '#ab47bc', floor: '#9d7f43', rec: 850000000, sharks: 3 },
  { name: 'Mythic',     color: '#ef5350', floor: '#8e723a', rec: 900000000, sharks: 3 },
  { name: 'Legendary',  color: '#ffca28', floor: '#7f6532', rec: 950000000, sharks: 4 },
];
export const STAGES = [STAGES_1, STAGES_2, STAGES_3, STAGES_4, STAGES_5, STAGES_5, STAGES_7, STAGES_8, STAGES_9, STAGES_10][WORLD - 1];

// 4 real boats per stage, cheapest → most expensive. Price = what the sell stand pays.
// weight = how often that boat shows up in its stage (bigger = more often).
const BOATS_1 = [
  [ ['Canoe', 50, 50], ['Kayak', 80, 30], ['Rowboat', 120, 15], ['Pedal Boat', 180, 5] ],
  [ ['Jet Ski', 400, 50], ['Fishing Boat', 600, 30], ['Sailboat', 900, 15], ['Inflatable RIB', 1200, 5] ],
  [ ['Pontoon Boat', 3000, 50], ['Speedboat', 4500, 30], ['Houseboat', 6500, 15], ['Catamaran', 9000, 5] ],
  [ ['Tugboat', 20000, 50], ['Fireboat', 30000, 30], ['Ferry', 45000, 15], ['Hovercraft', 65000, 5] ],
  [ ['Yacht', 150000, 50], ['Hydrofoil', 220000, 30], ['Submarine', 320000, 15], ['Icebreaker', 450000, 5] ],
  [ ['Container Ship', 1000000, 50], ['Superyacht', 1600000, 30], ['Cruise Ship', 2200000, 15], ['Aircraft Carrier', 3000000, 5] ],
];
// World 2: more expensive real boats (×10).
const BOATS_2 = [
  [ ['Gondola', 500, 50], ['Dragon Boat', 800, 30], ['Outrigger', 1200, 15], ['Bass Boat', 1800, 5] ],
  [ ['Airboat', 4000, 50], ['Wakeboard Boat', 6000, 30], ['Trimaran', 9000, 15], ['Lifeboat', 12000, 5] ],
  [ ['Trawler', 30000, 50], ['Racing Yacht', 45000, 30], ['Paddle Steamer', 65000, 15], ['Chinese Junk', 90000, 5] ],
  [ ['Pilot Boat', 200000, 50], ['Patrol Boat', 300000, 30], ['Research Vessel', 450000, 15], ['Coast Guard Cutter', 650000, 5] ],
  [ ['Frigate', 1500000, 50], ['Destroyer', 2200000, 30], ['Nuclear Submarine', 3200000, 15], ['Battleship', 4500000, 5] ],
  [ ['Oil Tanker', 10000000, 50], ['Royal Yacht', 16000000, 30], ['Titanic', 22000000, 15], ['Mega Container Ship', 30000000, 5] ],
];
// World 3: real boats again, ×10 World 2 prices.
const BOATS_3 = [
  [ ['Umiak', 5000, 50], ['Coracle', 8000, 30], ['Dory', 12000, 15], ['Skiff', 18000, 5] ],
  [ ['Zodiac', 40000, 50], ['Lobster Boat', 60000, 30], ['Whaler', 90000, 15], ['Sea Kayak Pro', 120000, 5] ],
  [ ['Schooner', 300000, 50], ['Ketch', 450000, 30], ['Clipper Ship', 650000, 15], ['Viking Longship', 900000, 5] ],
  [ ['Riverboat', 2000000, 50], ['Steamship', 3000000, 30], ['Ocean Liner', 4500000, 15], ['Polar Research Ship', 6500000, 5] ],
  [ ['Corvette', 15000000, 50], ['Hospital Ship', 22000000, 30], ['Missile Cruiser', 32000000, 15], ['Nuclear Icebreaker', 45000000, 5] ],
  [ ['Queen Mary 2', 100000000, 50], ['Icon of the Seas', 160000000, 30], ['USS Gerald R. Ford', 220000000, 15], ['Seawise Giant', 300000000, 5] ],
];
// World 4: famous real ships (×10 World 3).
const BOATS_4 = [
  [ ['Bamboo Raft', 50000, 50], ['Reed Boat', 80000, 30], ['Punt', 120000, 15], ['Sampan', 180000, 5] ],
  [ ['Felucca', 400000, 50], ['Dhow', 600000, 30], ['Trireme', 900000, 15], ['Cog', 1200000, 5] ],
  [ ['Caravel', 3000000, 50], ['Galleon', 4500000, 30], ['Man-of-War', 6500000, 15], ['USS Constitution', 9000000, 5] ],
  [ ['Mississippi Steamboat', 20000000, 50], ['Mayflower', 30000000, 30], ['Cutty Sark', 45000000, 15], ['HMS Victory', 65000000, 5] ],
  [ ['HMS Dreadnought', 150000000, 50], ['USS Missouri', 220000000, 30], ['Bismarck', 320000000, 15], ['Yamato', 450000000, 5] ],
  [ ['Allure of the Seas', 1000000000, 50], ['Prelude FLNG', 1600000000, 30], ['USS Enterprise', 2200000000, 15], ['Pioneering Spirit', 3000000000, 5] ],
];
// World 5: more real ships (×10 World 4).
const BOATS_5 = [
  [ ['Banana Boat', 500000, 50], ['Swamp Boat', 800000, 30], ['Hydroplane', 1200000, 15], ['Cigarette Boat', 1800000, 5] ],
  [ ['Amphibious Car', 4000000, 50], ['Kon-Tiki Raft', 6000000, 30], ['Ra II', 9000000, 15], ['Pirate Ship', 12000000, 5] ],
  [ ['Santa Maria', 30000000, 50], ['Golden Hind', 45000000, 30], ['Vasa', 65000000, 15], ["Queen Anne's Revenge", 90000000, 5] ],
  [ ['Turtle Submarine', 200000000, 50], ['USS Nautilus', 300000000, 30], ['Trieste', 450000000, 15], ['Deepsea Challenger', 650000000, 5] ],
  [ ['Zumwalt Destroyer', 1500000000, 50], ['Kirov Battlecruiser', 2200000000, 30], ['Typhoon Submarine', 3200000000, 15], ['Admiral Kuznetsov', 4500000000, 5] ],
  [ ['Ever Given', 10000000000, 50], ['Wonder of the Seas', 16000000000, 30], ['Sea Shadow', 22000000000, 15], ['Khufu Solar Ship', 30000000000, 5] ],
];
// World 7: the biggest ships ever (×10 World 5).
const BOATS_7 = [
  [ ['Pedal Boat', 5000000, 50], ['Jet Ski', 8000000, 30], ['Airboat', 12000000, 15], ['Hovercraft', 18000000, 5] ],
  [ ['Chinese Junk', 40000000, 50], ['Paddle Steamer', 60000000, 30], ['Flying Cloud', 90000000, 15], ['Thermopylae', 120000000, 5] ],
  [ ['Titanic', 300000000, 50], ['Lusitania', 450000000, 30], ['Queen Elizabeth 2', 650000000, 15], ['SS United States', 900000000, 5] ],
  [ ['Alvin Submarine', 2000000000, 50], ['Bathyscaphe', 3000000000, 30], ['Shinkai 6500', 4500000000, 15], ['Limiting Factor', 6500000000, 5] ],
  [ ['USS Nimitz', 15000000000, 50], ['HMS Queen Elizabeth', 22000000000, 30], ['Ohio Submarine', 32000000000, 15], ['USS Iowa', 45000000000, 5] ],
  [ ['Symphony of the Seas', 100000000000, 50], ['Utopia of the Seas', 160000000000, 30], ['Star of the Seas', 220000000000, 15], ['Knock Nevis', 300000000000, 5] ],
];
// World 8: legendary & myth ships (×10 World 7).
const BOATS_8 = [
  [ ['Dragon Boat', 50000000, 50], ['Viking Longship', 80000000, 30], ['Drakkar', 120000000, 15], ['Golden Barge', 180000000, 5] ],
  [ ['Argo', 400000000, 50], ['Flying Dutchman', 600000000, 30], ['Naglfar', 900000000, 15], ['Skidbladnir', 1200000000, 5] ],
  [ ["Noah's Ark", 3000000000, 50], ['Ship of Theseus', 4500000000, 30], ["Cleopatra's Barge", 6500000000, 15], ['Zheng He Treasure Ship', 9000000000, 5] ],
  [ ['Atlantis Sub', 20000000000, 50], ['Kraken Hunter', 30000000000, 30], ['Dragon Submarine', 45000000000, 15], ['Abyss Explorer', 65000000000, 5] ],
  [ ['Dragon Carrier', 150000000000, 50], ['Storm Battleship', 220000000000, 30], ['Thunder Dreadnought', 320000000000, 15], ['Sea Fortress', 450000000000, 5] ],
  [ ['Pearl Palace', 1000000000000, 50], ['Crystal Galleon', 1600000000000, 30], ['Cloud Ark', 2200000000000, 15], ["Dragon King's Ship", 3000000000000, 5] ],
];
// World 9: polar & ice ships (×10 World 8).
const BOATS_9 = [
  [ ['Ice Skiff', 500000000, 50], ['Orca Speedboat', 800000000, 30], ['Wave Rider', 1200000000, 15], ['Rocket Boat', 1800000000, 5] ],
  [ ['Fram', 4000000000, 50], ['Endurance', 6000000000, 30], ['Terra Nova', 9000000000, 15], ['Polarstern', 12000000000, 5] ],
  [ ['Polar Star', 30000000000, 50], ['Healy', 45000000000, 30], ['Yamal', 65000000000, 15], ['Arktika', 90000000000, 5] ],
  [ ['Orca Sub', 200000000000, 50], ['Ice Station', 300000000000, 30], ['Deep Freeze', 450000000000, 15], ['Frozen Kraken', 650000000000, 5] ],
  [ ['Glacier Carrier', 1500000000000, 50], ['Iceberg Battleship', 2200000000000, 30], ['Aurora Dreadnought', 3200000000000, 15], ['Polar Fortress', 4500000000000, 5] ],
  [ ['Floating City', 10000000000000, 50], ['Ocean Palace', 16000000000000, 30], ['Moon Ship', 22000000000000, 15], ['Orca King', 30000000000000, 5] ],
];
// World 10: golden & royal ships (×10 World 9).
const BOATS_10 = [
  [ ['Safari Raft', 5000000000, 50], ['Nile Felucca', 8000000000, 30], ['Lion Speedboat', 12000000000, 15], ['Golden Canoe', 18000000000, 5] ],
  [ ['Nile Steamer', 40000000000, 50], ['Sudan Steamer', 60000000000, 30], ['Royal Dhow', 90000000000, 15], ["Pharaoh's Barge", 120000000000, 5] ],
  [ ['Sea Lion', 300000000000, 50], ['HMS Lion', 450000000000, 30], ['Golden Lion', 650000000000, 15], ['Lionheart', 900000000000, 5] ],
  [ ['Savanna Sub', 2000000000000, 50], ['Desert Sub', 3000000000000, 30], ['Sun Diver', 4500000000000, 15], ['Amber Abyss', 6500000000000, 5] ],
  [ ['Pride Carrier', 15000000000000, 50], ['Roaring Battleship', 22000000000000, 30], ['Golden Dreadnought', 32000000000000, 15], ['Sun Fortress', 45000000000000, 5] ],
  [ ['Sun Palace', 100000000000000, 50], ['Golden Ark', 160000000000000, 30], ['Star Galleon', 220000000000000, 15], ['King of the Sea', 300000000000000, 5] ],
];
export const BOATS = [BOATS_1, BOATS_2, BOATS_3, BOATS_4, BOATS_5, BOATS_5, BOATS_7, BOATS_8, BOATS_9, BOATS_10][WORLD - 1];

// Colours of each world.
const ENEMY_SHARK = { kind: 'shark', plural: 'SHARKS', emoji: '🦈', bite: 'CHOMP!' };
export const THEME = [
  { water: 0x0b5578, base: 0xe8d9a8, rockHue: 0.55, rockSat: 0.1, rockLight: [0.25, 0.4], weedHue: [0.25, 0.4], shark: 0x6f8796, seaTop: '#1e88c7', seaBottom: null, valueMult: 1, name: 'World 1', portal: 0xd500f9, enemy: ENEMY_SHARK },
  { water: 0x3b1f6e, base: 0xf1c7e6, rockHue: 0.83, rockSat: 0.25, rockLight: [0.25, 0.4], weedHue: [0.47, 0.55], shark: 0x6d5fc7, seaTop: '#7b4fc9', seaBottom: '#1d0b40', valueMult: 10, name: 'World 2', portal: 0x4fc3f7, enemy: ENEMY_SHARK },
  // World 3: frozen arctic sea — ice rocks, polar bears
  { water: 0x2f7ea8, base: 0xf4f9fc, rockHue: 0.55, rockSat: 0.45, rockLight: [0.75, 0.9], weedHue: [0.5, 0.55], shark: 0xf5f5f0, seaTop: '#4fb3e0', seaBottom: '#0b3a5c', valueMult: 100, name: 'World 3', portal: 0x00e5ff, stageLength: 120,
    enemy: { kind: 'bear', plural: 'BEARS', emoji: '🐻', bite: 'ROAAAR!' } },
  // World 4: green kelp sea — eels on the floor, eagles diving from above
  { water: 0x1f5c3a, base: 0xc9d9a4, rockHue: 0.28, rockSat: 0.2, rockLight: [0.22, 0.35], weedHue: [0.2, 0.3], shark: 0x556b2f, seaTop: '#2e8b57', seaBottom: '#0b2e1a', valueMult: 1000, name: 'World 4', portal: 0x76ff03, stageLength: 140,
    enemy: { kind: 'eel', plural: 'EELS & EAGLES', emoji: '🦅', bite: 'CHOMP!' } },
  // World 5: prehistoric volcanic sea — T-rexes
  { water: 0x5a1e12, base: 0xd7b49e, rockHue: 0.03, rockSat: 0.35, rockLight: [0.15, 0.3], weedHue: [0.07, 0.1], shark: 0x4e7d32, seaTop: '#c8552a', seaBottom: '#2b0a05', valueMult: 10000, name: 'World 5', portal: 0xff6d00, stageLength: 160,
    enemy: { kind: 'trex', plural: 'T-REXES', emoji: '🦖', bite: 'RAAAWR!' } },
  // World 6: same volcano sea at night — T-rexes, two OP orbs
  { water: 0x3d0f0a, base: 0xc9a48c, rockHue: 0.02, rockSat: 0.4, rockLight: [0.12, 0.25], weedHue: [0.05, 0.09], shark: 0x4e7d32, seaTop: '#a63a1c', seaBottom: '#1a0503', valueMult: 10000, name: 'World 6', portal: 0xffea00, stageLength: 160,
    enemy: { kind: 'trex', plural: 'T-REXES', emoji: '🦖', bite: 'RAAAWR!' } },
  // World 7: the deep dark sea — octopuses
  { water: 0x0a1433, base: 0xaeb9c9, rockHue: 0.7, rockSat: 0.25, rockLight: [0.15, 0.28], weedHue: [0.75, 0.9], shark: 0xd84343, seaTop: '#283593', seaBottom: '#02030f', valueMult: 100000, name: 'World 7', portal: 0xff4081, stageLength: 160,
    enemy: { kind: 'octopus', plural: 'OCTOPUSES', emoji: '🐙', bite: 'SPLAT!' } },
  // World 8: the jade dragon sea — sea dragons
  { water: 0x063d3a, base: 0xb8d8c8, rockHue: 0.45, rockSat: 0.3, rockLight: [0.18, 0.32], weedHue: [0.38, 0.48], shark: 0x1f9e6e, seaTop: '#14a08c', seaBottom: '#011a18', valueMult: 1000000, name: 'World 8', portal: 0x64ffda, stageLength: 170,
    enemy: { kind: 'dragon', plural: 'SEA DRAGONS', emoji: '🐉', bite: 'ROOOAR!' } },
  // World 9: the icy midnight sea — orcas
  { water: 0x0d2a40, base: 0xe6eef5, rockHue: 0.58, rockSat: 0.3, rockLight: [0.6, 0.8], weedHue: [0.52, 0.6], shark: 0x15181c, seaTop: '#4a90c2', seaBottom: '#020a14', valueMult: 10000000, name: 'World 9', portal: 0xb388ff, stageLength: 180,
    enemy: { kind: 'orca', plural: 'ORCAS', emoji: '🐋', bite: 'CRUNCH!' } },
  // World 10: the golden savanna sea — lions
  { water: 0x4d3b12, base: 0xe8cf8a, rockHue: 0.09, rockSat: 0.35, rockLight: [0.3, 0.45], weedHue: [0.12, 0.18], shark: 0xd9a441, seaTop: '#e0a940', seaBottom: '#2a1a05', valueMult: 100000000, name: 'World 10', portal: 0xffab00, stageLength: 180,
    enemy: { kind: 'lion', plural: 'LIONS', emoji: '🦁', bite: 'ROAR!' } },
][WORLD - 1];
// Extra speed per world for the treadmill and the free gift (so you can reach each world's speeds).
export const TRAIN_MULT = [1, 2, 20, 50, 80, 80, 150, 4000, 6000, 6000][WORLD - 1];
export const GIFT_SPEED_MULT = [1, 2, 50, 150, 300, 300, 600, 12000, 20000, 20000][WORLD - 1];

// Quests: bring this boat to the quest board in base to unlock the next world.
export const QUESTS = { 1: { boat: 'Superyacht', unlock: 2 }, 2: { boat: 'Royal Yacht', unlock: 3 }, 3: { boat: 'Icon of the Seas', unlock: 4 }, 4: { boat: 'Prelude FLNG', unlock: 5 }, 5: { boat: 'Wonder of the Seas', unlock: 6 }, 6: { boat: 'Khufu Solar Ship', unlock: 7 }, 7: { boat: 'Utopia of the Seas', unlock: 8 }, 8: { boat: 'Crystal Galleon', unlock: 9 }, 9: { boat: 'Ocean Palace', unlock: 10 } };
export const QUEST = QUESTS[WORLD] || null;

// OP speed orbs appear on the Legendary stage every 10-15 minutes (World 3: one, World 6: two at once).
const OP_WORLDS = { 3: { count: 1, amount: 1000000 }, 6: { count: 2, amount: 3000000 } };
export const OP_SPEED = OP_WORLDS[WORLD] ? { minMinutes: 10, maxMinutes: 15, ...OP_WORLDS[WORLD] } : null;

// Gym: strength 0 → 100 by training; at 100 you can carry 2 boats.
export const GYM = { secondsToMax: 60 };
// Free gift every 9 hours (money + speed + a boat).
export const GIFT = { everyHours: 9 };

export const CONFIG = {
  startSpeed: 10000,
  stageLength: 70,
  stageWidth: 44,
  boxesPerStage: 4,
  boxRespawn: 6,          // seconds until a stolen box comes back (not Legendary)
  legendaryEvery: 180,    // seconds between Legendary boat spawns
  trainPerSec: 150,       // speed gained per second on the treadmill, per treadmill level
  sharkWakeDelay: 0.7,    // seconds a shark needs to wake up
  sharkFactor: 0.93,      // shark swim speed vs. a player with exactly the recommended speed
};

// Speed stat → metres per second.
// Up to 100k it grows fast; above that it grows slower so World 3 speeds (millions) stay playable.
export const moveSpeed = s => s <= 100000 ? 6 + Math.sqrt(s) / 10 : 6 + Math.sqrt(100000) / 10 + 6 * Math.log2(s / 100000);
// Treadmill upgrade price for going to level n+1.
export const treadmillCost = lvl => Math.round(250 * lvl * lvl);

// ---------- Phase 2: fishing ----------
// Sea creatures by tier (tier = stage of the boat needed to reach that depth).
// [name, emoji, value $, weight kg]
export const CREATURES = [
  [ ['Shrimp', '🦐', 20, 1], ['Sardine', '🐟', 15, 2], ['Clownfish', '🐠', 30, 3], ['Crab', '🦀', 45, 5] ],
  [ ['Pufferfish', '🐡', 150, 12], ['Octopus', '🐙', 260, 20], ['Lobster', '🦞', 380, 30] ],
  [ ['Squid', '🦑', 1200, 60], ['Sea Turtle', '🐢', 2000, 90], ['Seal', '🦭', 3000, 120] ],
  [ ['Dolphin', '🐬', 9000, 300], ['Shark', '🦈', 14000, 450] ],
  [ ['Humpback Whale', '🐋', 60000, 1500], ['Sea Dragon', '🐉', 120000, 3000] ],
  [ ['Blue Whale', '🐳', 400000, 10000], ['Megalodon', '🦈', 700000, 15000], ['Kraken', '🐙', 1000000, 20000] ],
];

export const FISHING = {
  mashTime: 10,      // seconds to reel a creature in before it escapes
  decay: 0.12,       // how fast the reel bar drains per second
  tooHeavy: 0.035,   // if one tap adds less than this, the claw is too weak
};
// Claw strength at level L (each tap adds clawPower / (weight*3) to the reel bar).
export const clawPower = L => 10 * Math.pow(1.6, L - 1);
export const clawCost = L => Math.round(120 * Math.pow(2.3, L - 1));      // price to go from L to L+1

export const AQUARIUM = { base: 10, perUpgrade: 5, upgradeSecs: 5 };
export const aquariumCost = lvl => Math.round(400 * Math.pow(2.5, lvl));  // price for upgrade number lvl+1

// ---------- Phase 3: natural disasters ----------
export const DISASTERS = {
  every: 360,     // seconds between disasters (6 minutes)
  warning: 15,    // seconds of warning before it hits
  length: 10,     // the stopwatch counts to 10, then it's over
  types: ['tsunami', 'tornado', 'sinkhole', 'earthquake'],
};
