// Skill Tree: Level, Erfahrung und Knoten. Aussehen und Bedienung stehen in tree.js.
// Rot, Orange, Gruen und Tuerkis liegen auf den Punkten der Skizze (715 x 531), Magenta und Blau sind in dem Stil ergaenzt.
// Die vier Hauptzweige haengen nur am Mittelring und duerfen nie untereinander verbunden sein.

// Farbe je Unterzweig. main: Hauptzweig, dem er gehoert
export const BRANCH = {
  tool: { main: 'tool', name: 'Tools', css: '#f0262b' }, hold: { main: 'tool', name: 'Tools', css: '#f27a1a' },
  market: { main: 'economy', name: 'Economy', css: '#63c42a' }, hole: { main: 'economy', name: 'Economy', css: '#22b67a' },
  event: { main: 'luck', name: 'Luck', css: '#e043c0' }, trait: { main: 'luck', name: 'Luck', css: '#9d5bf5' },
  move: { main: 'player', name: 'Player', css: '#3569f2' }, toss: { main: 'player', name: 'Player', css: '#2ea6f5' },
};
// Groesse: 0 klein, 1 mittel, 2 gross, 3 riesig
export const COST = [1, 2, 3, 5], RADIUS = [9, 11.5, 15.5, 20];
export const RING = { x: 357, y: 270, r: 39 };

// Wirkung kleiner und mittlerer Knoten: [Einheit, Text, Rechenart]. mul verstaerkt den Wert samt Upgrades, add zaehlt dazu, luck macht Karotten haeufiger
const KIND = {
  pull: ['%', 'harvest speed with every tool', 'mul'], reach: ['m', 'reach with every tool', 'add'], double: ['%', 'chance for a second carrot', 'add', .01], carry: ['', 'room in every tool', 'add'], fly: ['%', 'catch speed', 'mul'], motor: ['%', 'unloading speed', 'mul'],
  value: ['%', 'coins per carrot', 'mul'], streak: ['', 'max streak coins', 'add'], crit: ['%', 'jackpot chance', 'add', .01], pipe: ['%', 'pump speed', 'mul'], suck: ['%', 'suction range', 'mul'], magnet: ['m', 'coin pickup range', 'add'], range: ['m', 'unloading range', 'add'], xp: ['%', 'experience', 'mul'],
  specChance: ['%', 'event chance', 'mul'], specValue: ['%', 'coins from event carrots', 'mul'], tier: ['%', 'rare and better events', 'mul'], mods: ['%', 'coins from carrots with a trait', 'mul'], handPow: ['%', 'hand boost power', 'mul'], handCap: ['', 'active hand boost', 'add'],
  shiny: ['%', 'shiny carrots', 'luck'], gold: ['%', 'gold carrots', 'luck'], frost: ['%', 'frozen and honey carrots', 'luck'], magma: ['%', 'magma carrots', 'luck'], gems: ['%', 'diamond and rainbow carrots', 'luck'], ghost: ['%', 'ghost carrots', 'luck'],
  speed: ['%', 'walking speed', 'mul'], sprint: ['%', 'sprint speed', 'mul'], jump: ['%', 'jump power', 'mul'], throw: ['%', 'throw power', 'mul'], charge: ['%', 'wind-up speed', 'mul'],
};
// Grosse Knoten: eigene Regeln. Abgefragt ueber S.momentum, S.sweep usw.
const PERK = {
  momentum: 'Harvest in quick succession to speed up. Each carrot adds 10%, up to 50%, with every tool.',
  sweep: 'Every 8th harvest brings up to 5 more carrots along, with every tool.',
  bulk: 'Carrots that go down the hole in a row pay 3% more each, up to 30%.',
  twice: 'The hole pays for every carrot twice.',
  bigjack: 'Jackpots pay 25 times the coins instead of 10.',
  seventh: 'At least every 7th harvest is an event.',
  reroll: 'Events roll their rarity twice and keep the better one.',
  bond: 'Carrots that boost your hand now boost themselves too.',
  rush: 'Every carrot you deliver makes you 35% faster for 8 seconds.',
  trick: 'Carrots thrown into the hole pay more from farther away. Double from 30 m.',
  cloud: 'Two more jumps in the air.',
  twins: 'Extra carrots share the traits of the carrot you pulled.',
  full: 'Fill your hands and every carrot in them pays 25% more.',
  bargain: 'All upgrades cost 15% less coins.',
  home: 'Coins fly to you from anywhere on the planet.',
  legend: 'Legendary events are three times as common.',
  bless: 'Carrots with a trait are twice as common.',
  glide: 'Harvesting no longer slows you down.',
  homing: 'Thrown carrots find the hole if you aim roughly toward it, up to 80 m away.',
};
// [id, Unterzweig, x, y, Groesse, Bild, Name, Wirkung, Staerke, Nachbarn davor]
const N = [
  // --- Tools, rot: ernten. Gilt fuer alle Werkzeuge, die Hand ist das erste
  ['t0', 'tool', 358, 231, 1, 'wrench', 'Good Tools', 'pull', 10, ''],
  ['t1', 'tool', 335, 196, 0, 'hand-grabbing', 'Firm Hold', 'fly', 10, 't0'], ['t2', 'tool', 374, 194, 0, 'lightning', 'Quick Start', 'pull', 8, 't0'],
  ['t3', 'tool', 361, 159, 2, 'fire', 'Momentum', 'momentum', 1, 't1 t2'],
  ['t4', 'tool', 418, 178, 0, 'arrows-out-cardinal', 'Stretch', 'reach', .2, 't2'], ['t5', 'tool', 410, 147, 0, 'lightning', 'Steady Pace', 'pull', 8, 't3 t4'], ['t6', 'tool', 447, 131, 1, 'arrows-out-cardinal', 'Long Handle', 'reach', .5, 't5'],
  ['t7', 'tool', 375, 106, 0, 'lightning', 'Sharp Edge', 'pull', 10, 't3'], ['t8', 'tool', 352, 84, 0, 'plant', 'Deep Roots', 'double', 4, 't7'], ['t9', 'tool', 353, 50, 1, 'plant', 'Twin Roots', 'double', 8, 't8'], ['t10', 'tool', 331, 107, 0, 'arrows-out-cardinal', 'Lean In', 'reach', .3, 't8'],
  ['t11', 'tool', 404, 90, 0, 'lightning', 'Fine Grip', 'pull', 10, 't7'], ['t12', 'tool', 410, 58, 0, 'plant', 'Side Shoot', 'double', 4, 't11'], ['t13', 'tool', 430, 34, 0, 'lightning', 'Power Swing', 'pull', 12, 't12'],
  ['t14', 'tool', 438, 90, 0, 'graduation-cap', 'Practice', 'xp', 6, 't11'], ['t15', 'tool', 469, 73, 0, 'plant', 'Lucky Handful', 'double', 5, 't14'], ['t16', 'tool', 476, 27, 3, 'shovel', 'Clean Sweep', 'sweep', 1, 't13 t15'],
  // aeusserer Ring: hinter den Endknoten der Skizze geht es weiter
  ['t17', 'tool', 512, -8, 0, 'lightning', 'Full Swing', 'pull', 12, 't16'], ['t18', 'tool', 552, -18, 0, 'plant', 'Close Neighbors', 'double', 5, 't17'], ['t19', 'tool', 590, -46, 0, 'arrows-out-cardinal', 'Wide Reach', 'reach', .3, 't18'], ['t20', 'tool', 588, 8, 0, 'graduation-cap', 'Routine', 'xp', 10, 't18'], ['t21', 'tool', 630, -18, 3, 'dna', 'Family Traits', 'twins', 1, 't19 t20'],
  ['t22', 'tool', 364, 14, 0, 'plant', 'Root Network', 'double', 4, 't9'], ['t23', 'tool', 384, -18, 0, 'lightning', 'Fast Hands', 'pull', 12, 't22'], ['t24', 'tool', 420, -38, 1, 'plant', 'Whole Bunch', 'double', 10, 't23'], ['t25', 'tool', 487, 108, 0, 'lightning', 'Second Nature', 'pull', 10, 't6'], ['t26', 'tool', 524, 88, 1, 'graduation-cap', 'Tool Master', 'xp', 15, 't25'],
  // --- Tools, orange: tragen, fangen, abladen
  ['h1', 'hold', 288, 194, 1, 'basket', 'Bigger Basket', 'carry', 1, 't1'], ['h2', 'hold', 311, 226, 0, 'hand-grabbing', 'Soft Landing', 'fly', 12, 'h1'],
  ['h3', 'hold', 305, 142, 1, 'hand-arrow-down', 'Loose Lid', 'motor', 25, 'h1'], ['h4', 'hold', 270, 113, 0, 'hand-grabbing', 'Sure Catch', 'fly', 12, 'h3'], ['h5', 'hold', 235, 135, 1, 'basket', 'Side Pocket', 'carry', 1, 'h4'],
  ['h6', 'hold', 289, 71, 0, 'hand-arrow-down', 'Tip It Out', 'motor', 15, 'h4'], ['h7', 'hold', 268, 37, 0, 'hand-grabbing', 'Juggler', 'fly', 15, 'h6'], ['h8', 'hold', 326, 60, 0, 'hand-arrow-down', 'One Motion', 'motor', 15, 'h6'], ['h9', 'hold', 331, 28, 0, 'basket', 'Tight Packing', 'carry', 1, 'h8'],
  ['h10', 'hold', 300, 17, 2, 'backpack', 'Heavy Load', 'carry', 4, 'h7 h9'],
  ['h11', 'hold', 268, -12, 0, 'hand-grabbing', 'Nimble Fingers', 'fly', 15, 'h10'], ['h12', 'hold', 234, -28, 0, 'hand-arrow-down', 'Free Fall', 'motor', 20, 'h11'], ['h13', 'hold', 205, -58, 0, 'basket', 'Stacker', 'carry', 1, 'h12'], ['h14', 'hold', 196, -6, 0, 'hand-arrow-down', 'Avalanche', 'motor', 25, 'h12'], ['h15', 'hold', 158, -36, 3, 'barbell', 'Full Load', 'full', 1, 'h13 h14'],
  ['h16', 'hold', 199, 118, 0, 'hand-arrow-down', 'Quick Release', 'motor', 15, 'h5'], ['h17', 'hold', 176, 87, 0, 'hand-grabbing', 'Magnet Hands', 'fly', 15, 'h16'], ['h18', 'hold', 197, 54, 1, 'basket', 'Deep Pockets', 'carry', 2, 'h17'], ['h19', 'hold', 139, 76, 0, 'hand-arrow-down', 'Clean Unload', 'motor', 20, 'h17'], ['h20', 'hold', 104, 92, 1, 'graduation-cap', 'Heavy Lifting', 'xp', 15, 'h19'],
  // --- Economy, gruen: verkaufen
  ['e0', 'market', 396, 268, 1, 'coins', 'First Sale', 'value', 10, ''],
  ['e1', 'market', 430, 245, 0, 'trend-up', 'Fair Price', 'value', 6, 'e0'], ['e2', 'market', 435, 283, 0, 'coins', 'Small Change', 'value', 6, 'e0'],
  ['e3', 'market', 436, 200, 0, 'fire-simple', 'On a Roll', 'streak', 2, 'e1'], ['e4', 'market', 483, 212, 1, 'storefront', 'Market Stall', 'value', 20, 'e3'], ['e5', 'market', 511, 175, 0, 'trend-up', 'Regulars', 'value', 8, 'e4'], ['e6', 'market', 488, 143, 1, 'graduation-cap', 'Trade School', 'xp', 15, 'e5'],
  ['e7', 'market', 557, 192, 0, 'dice-five', 'Lucky Coin', 'crit', 2, 'e5'], ['e8', 'market', 588, 170, 0, 'dice-five', 'Good Odds', 'crit', 1, 'e7'], ['e9', 'market', 570, 225, 0, 'fire-simple', 'Hot Hands', 'streak', 3, 'e7'], ['e10', 'market', 602, 230, 0, 'dice-five', 'High Roller', 'crit', 1, 'e9'],
  ['e11', 'market', 615, 198, 2, 'crown', 'Big Winner', 'bigjack', 1, 'e8 e10'],
  ['e12', 'market', 653, 184, 0, 'trend-up', 'Big Orders', 'value', 10, 'e11'], ['e13', 'market', 687, 162, 0, 'dice-five', 'Lucky Streak', 'crit', 1, 'e12'], ['e14', 'market', 688, 122, 0, 'fire-simple', 'On Fire', 'streak', 4, 'e13'], ['e15', 'market', 727, 174, 0, 'trend-up', 'World Market', 'value', 12, 'e13'], ['e16', 'market', 734, 130, 3, 'tag', 'Loyal Customer', 'bargain', 1, 'e14 e15'],
  ['e17', 'market', 601, 134, 0, 'coins', 'Fine Goods', 'value', 8, 'e8'], ['e18', 'market', 577, 106, 0, 'dice-five', 'Double or Nothing', 'crit', 1, 'e17'], ['e19', 'market', 607, 78, 1, 'storefront', 'Export License', 'value', 25, 'e18'],
  // --- Economy, tuerkis: das Loch
  ['o1', 'hole', 468, 266, 2, 'package', 'Bulk Order', 'bulk', 1, 'e1 e2'], ['o2', 'hole', 449, 326, 0, 'magnet', 'Coin Sense', 'magnet', 1, 'e2'], ['o3', 'hole', 483, 316, 0, 'gauge', 'Fresh Pump', 'pipe', 15, 'o1 o2'], ['o4', 'hole', 501, 351, 1, 'magnet', 'Coin Rain', 'magnet', 3, 'o3'],
  ['o5', 'hole', 523, 282, 0, 'tornado', 'Stronger Pull', 'suck', 12, 'o1'], ['o6', 'hole', 543, 257, 0, 'hand-arrow-down', 'Long Toss', 'range', .5, 'o5'], ['o7', 'hole', 518, 238, 0, 'coins', 'Clean Pipe', 'value', 8, 'o6'], ['o8', 'hole', 578, 254, 1, 'tornado', 'Whirlwind', 'suck', 25, 'o6'],
  ['o9', 'hole', 540, 308, 0, 'coins', 'Polished Coins', 'value', 8, 'o5'], ['o10', 'hole', 576, 312, 0, 'gauge', 'High Pressure', 'pipe', 20, 'o9'], ['o11', 'hole', 597, 333, 0, 'trend-up', 'Deep Demand', 'value', 10, 'o10'],
  ['o12', 'hole', 541, 340, 0, 'graduation-cap', 'Hole Studies', 'xp', 8, 'o9'], ['o13', 'hole', 563, 369, 0, 'trend-up', 'Steady Income', 'value', 10, 'o12'], ['o14', 'hole', 609, 378, 3, 'coin', 'Paid Twice', 'twice', 1, 'o11 o13'],
  ['o15', 'hole', 652, 399, 0, 'coins', 'Echo', 'value', 10, 'o14'], ['o16', 'hole', 685, 384, 0, 'gauge', 'Overdrive', 'pipe', 25, 'o15'], ['o17', 'hole', 716, 358, 0, 'magnet', 'Long Fingers', 'magnet', 2, 'o16'], ['o18', 'hole', 716, 412, 0, 'trend-up', 'Bottomless', 'value', 12, 'o16'], ['o19', 'hole', 754, 387, 3, 'magnet-straight', 'Coins Come Home', 'home', 1, 'o17 o18'],
  ['o20', 'hole', 618, 262, 0, 'tornado', 'Rising Wind', 'suck', 15, 'o8'], ['o21', 'hole', 653, 246, 0, 'hand-arrow-down', 'Far Toss', 'range', 1, 'o20'], ['o22', 'hole', 690, 259, 1, 'tornado', 'Storm Season', 'suck', 30, 'o21'], ['o23', 'hole', 638, 297, 0, 'gauge', 'Smooth Pipe', 'pipe', 20, 'o20'], ['o24', 'hole', 675, 314, 1, 'graduation-cap', 'Depth Study', 'xp', 15, 'o23'],
  ['o25', 'hole', 520, 385, 0, 'magnet', 'Coin Trail', 'magnet', 2, 'o4'], ['o26', 'hole', 554, 406, 1, 'coins', 'Hidden Vein', 'value', 20, 'o25'],
  // --- Luck, magenta: Ereignisse
  ['l0', 'event', 317, 270, 1, 'clover', 'Lucky Clover', 'specChance', 10, ''],
  ['l1', 'event', 286, 262, 0, 'sparkle', 'Good Omen', 'specChance', 8, 'l0'], ['l2', 'event', 270, 239, 0, 'gift', 'Nice Surprise', 'specValue', 10, 'l1'], ['l3', 'trait', 272, 286, 0, 'star', 'Morning Shine', 'shiny', 25, 'l1'], ['l4', 'trait', 301, 299, 0, 'star', 'Dew Drops', 'shiny', 25, 'l3'],
  ['l5', 'event', 239, 226, 0, 'sparkle', 'Sixth Sense', 'specChance', 8, 'l2'], ['l6', 'trait', 241, 294, 0, 'diamond', 'Keen Eye', 'mods', 8, 'l3'], ['l7', 'event', 205, 258, 2, 'clover', 'Lucky Seven', 'seventh', 1, 'l5 l6'], ['l8', 'event', 220, 194, 1, 'gift', 'Collector', 'specValue', 25, 'l5'],
  ['l9', 'event', 176, 226, 0, 'sparkle', 'Restless Soil', 'specChance', 10, 'l7'], ['l10', 'event', 153, 199, 0, 'shooting-star', 'Rare Breed', 'tier', 12, 'l9'], ['l11', 'event', 172, 167, 1, 'graduation-cap', 'Storyteller', 'xp', 15, 'l10'],
  ['l12', 'event', 121, 212, 0, 'gift', 'Showtime', 'specValue', 12, 'l10'], ['l13', 'event', 97, 188, 0, 'shooting-star', 'Epic Season', 'tier', 12, 'l12'], ['l14', 'event', 97, 243, 0, 'sparkle', 'Wild Field', 'specChance', 12, 'l12'], ['l15', 'event', 66, 218, 3, 'magic-wand', 'Second Look', 'reroll', 1, 'l13 l14'],
  ['l16', 'event', 24, 204, 0, 'gift', 'Grand Finale', 'specValue', 15, 'l15'], ['l17', 'event', -11, 222, 0, 'shooting-star', 'Night Sky', 'tier', 15, 'l16'], ['l18', 'event', -40, 194, 0, 'sparkle', 'Electric Air', 'specChance', 12, 'l17'], ['l19', 'event', -38, 251, 0, 'gift', 'Standing Ovation', 'specValue', 20, 'l17'], ['l20', 'event', -79, 222, 3, 'crown-simple', 'Living Legend', 'legend', 1, 'l18 l19'],
  ['l21', 'event', 138, 146, 0, 'gift', 'Tall Tales', 'specValue', 12, 'l11'], ['l22', 'event', 100, 139, 1, 'shooting-star', 'Epic Tales', 'tier', 25, 'l21'], ['l23', 'event', 60, 166, 0, 'sparkle', 'Tingling Fingers', 'specChance', 10, 'l13'], ['l24', 'event', 28, 147, 1, 'graduation-cap', 'Seen It All', 'xp', 15, 'l23'],
  // --- Luck, violett: Eigenschaften und Hand-Boni
  ['r1', 'trait', 184, 296, 0, 'coin', 'Gold Vein', 'gold', 15, 'l7'], ['r2', 'trait', 207, 326, 0, 'snowflake', 'Cold Snap', 'frost', 20, 'r1'], ['r3', 'trait', 238, 337, 1, 'ghost', 'Ghost Hour', 'ghost', 60, 'r2'],
  ['r4', 'trait', 155, 313, 0, 'flame', 'Warm Soil', 'magma', 20, 'r1'], ['r5', 'trait', 125, 293, 0, 'diamond', 'Gem Dust', 'gems', 30, 'r4'], ['r6', 'trait', 93, 307, 0, 'diamond', 'Fine Cut', 'mods', 12, 'r5'],
  ['r7', 'trait', 151, 346, 0, 'hand-heart', 'Good Company', 'handPow', 12, 'r4'], ['r8', 'trait', 121, 367, 0, 'users-three', 'One More Friend', 'handCap', 1, 'r7'], ['r9', 'trait', 81, 347, 3, 'rainbow', 'True Bond', 'bond', 1, 'r6 r8'],
  ['r10', 'trait', 43, 367, 0, 'coin', 'Mother Lode', 'gold', 20, 'r9'], ['r11', 'trait', 10, 352, 0, 'diamond', 'Master Cut', 'mods', 12, 'r10'], ['r12', 'trait', -20, 328, 0, 'flame', 'Lava Flow', 'magma', 25, 'r11'], ['r13', 'trait', -18, 383, 0, 'diamond', 'Gem Field', 'gems', 50, 'r11'], ['r14', 'trait', -59, 354, 3, 'flower-lotus', 'Blessed Ground', 'bless', 1, 'r12 r13'],
  ['r15', 'trait', 231, 373, 0, 'snowflake', 'Sweet Frost', 'frost', 25, 'r3'], ['r16', 'trait', 198, 387, 1, 'ghost', 'Full Moon', 'ghost', 80, 'r15'], ['r17', 'trait', 127, 403, 0, 'hand-heart', 'Best Friends', 'handPow', 15, 'r8'], ['r18', 'trait', 95, 424, 1, 'users-three', 'Big Family', 'handCap', 1, 'r17'],
  // --- Player, blau: laufen und springen
  ['p0', 'move', 359, 309, 1, 'sneaker-move', 'Fresh Legs', 'speed', 8, ''],
  ['p1', 'move', 361, 339, 0, 'sneaker-move', 'Light Step', 'speed', 5, 'p0'], ['p2', 'move', 337, 352, 0, 'person-simple-run', 'Head Start', 'sprint', 6, 'p1'], ['p3', 'move', 309, 341, 0, 'arrow-fat-lines-up', 'Bouncy Soles', 'jump', 10, 'p2'], ['p4', 'toss', 389, 351, 0, 'baseball', 'Warm Up', 'throw', 10, 'p1'],
  ['p5', 'move', 329, 383, 0, 'sneaker-move', 'Trail Runner', 'speed', 5, 'p2'], ['p6', 'toss', 391, 384, 0, 'timer', 'Loose Shoulder', 'charge', 12, 'p4'], ['p7', 'move', 359, 409, 2, 'rocket', 'Delivery Rush', 'rush', 1, 'p5 p6'],
  ['p8', 'move', 353, 446, 0, 'person-simple-run', 'Second Wind', 'sprint', 6, 'p7'], ['p9', 'move', 373, 473, 1, 'graduation-cap', 'Field Trip', 'xp', 15, 'p8'],
  ['m1', 'move', 324, 431, 0, 'sneaker-move', 'Good Boots', 'speed', 6, 'p7'], ['m2', 'move', 294, 413, 0, 'arrow-fat-lines-up', 'Spring Heels', 'jump', 12, 'm1'], ['m3', 'move', 271, 383, 1, 'person-simple-run', 'Marathon', 'sprint', 15, 'm2'],
  ['m4', 'move', 262, 428, 0, 'arrow-fat-lines-up', 'Hill Hopper', 'jump', 12, 'm2'], ['m5', 'move', 229, 412, 0, 'sneaker-move', 'Tailwind', 'speed', 8, 'm4'], ['m6', 'move', 253, 461, 0, 'arrow-fat-lines-up', 'Big Leap', 'jump', 15, 'm4'], ['m7', 'move', 220, 475, 0, 'person-simple-run', 'Free Runner', 'sprint', 8, 'm6'],
  ['m8', 'move', 190, 443, 3, 'feather', 'Cloud Walker', 'cloud', 1, 'm5 m7'],
  ['m9', 'move', 150, 463, 0, 'sneaker-move', 'Open Road', 'speed', 8, 'm8'], ['m10', 'move', 119, 488, 0, 'person-simple-run', 'Sprinter', 'sprint', 10, 'm9'], ['m11', 'move', 83, 476, 0, 'arrow-fat-lines-up', 'High Jump', 'jump', 15, 'm10'], ['m12', 'move', 112, 527, 0, 'sneaker-move', 'Downhill', 'speed', 8, 'm10'], ['m13', 'move', 69, 521, 3, 'wind', 'Never Stop', 'glide', 1, 'm11 m12'],
  ['m14', 'move', 224, 513, 0, 'arrow-fat-lines-up', 'Rock Hopper', 'jump', 12, 'm7'], ['m15', 'move', 195, 537, 1, 'person-simple-run', 'Long Distance', 'sprint', 15, 'm14'],
  ['p10', 'move', 361, 508, 0, 'graduation-cap', 'Travel Log', 'xp', 10, 'p9'], ['p11', 'move', 363, 543, 0, 'sneaker-move', 'Worn-in Soles', 'speed', 6, 'p10'], ['p12', 'move', 329, 564, 0, 'person-simple-run', 'Morning Run', 'sprint', 8, 'p11'], ['p13', 'move', 397, 564, 0, 'arrow-fat-lines-up', 'Light Landing', 'jump', 12, 'p11'], ['p14', 'move', 364, 599, 3, 'book-open', 'Quick Learner', 'xp', 50, 'p12 p13'],
  // --- Player, hellblau: werfen
  ['w1', 'toss', 394, 429, 0, 'baseball', 'Strong Arm', 'throw', 12, 'p7'], ['w2', 'toss', 426, 415, 0, 'timer', 'Quick Draw', 'charge', 15, 'w1'], ['w3', 'toss', 444, 384, 1, 'baseball', 'Pitcher', 'throw', 25, 'w2'],
  ['w4', 'toss', 456, 436, 0, 'baseball', 'Follow Through', 'throw', 12, 'w2'], ['w5', 'toss', 490, 423, 0, 'timer', 'No Hesitation', 'charge', 20, 'w4'], ['w6', 'toss', 455, 470, 0, 'tornado', 'Hole in One', 'suck', 12, 'w4'], ['w7', 'toss', 489, 487, 0, 'baseball', 'Long Range', 'throw', 15, 'w6'],
  ['w8', 'toss', 526, 457, 3, 'target', 'Trick Shot', 'trick', 1, 'w5 w7'],
  ['w9', 'toss', 567, 471, 0, 'baseball', 'Long Arc', 'throw', 15, 'w8'], ['w10', 'toss', 602, 456, 0, 'timer', 'Snap Wrist', 'charge', 25, 'w9'], ['w11', 'toss', 636, 433, 0, 'baseball', 'Heavy Arm', 'throw', 20, 'w10'], ['w12', 'toss', 634, 485, 0, 'tornado', 'Open Mouth', 'suck', 15, 'w10'], ['w13', 'toss', 675, 459, 3, 'paper-plane-tilt', 'Homing Carrots', 'homing', 1, 'w11 w12'],
  ['w14', 'toss', 498, 525, 0, 'timer', 'Light Touch', 'charge', 20, 'w7'], ['w15', 'toss', 531, 547, 1, 'baseball', 'Outfielder', 'throw', 30, 'w14'], ['w16', 'toss', 471, 555, 1, 'graduation-cap', 'Target Practice', 'xp', 15, 'w14'],
];
export const NODES = N.map(([id, branch, x, y, size, icon, name, kind, add, from]) => ({ id, branch, x, y, size, icon, name, kind, add, r: RADIUS[size], cost: from ? COST[size] : 1, root: !from, text: PERK[kind] || '', from: from.split(' ').filter(Boolean), near: [] }));
export const BY = Object.fromEntries(NODES.map(n => [n.id, n])), EDGES = NODES.flatMap(n => n.from.map(f => [BY[f], n])); for (const [a, b] of EDGES) { a.near.push(b); b.near.push(a); }
export const effect = n => n.text ? null : [`+${n.add}${KIND[n.kind][0]}`, KIND[n.kind][1]];

// --- Erfahrung: jede abgegebene Karotte zaehlt mit ihrem Multiplikator. Von Stufe l zur naechsten:
// Anfangs schnell, danach steigt der Bedarf immer staerker
const need = l => Math.round(6 + 2 * (l - 1) + .25 * (l - 1) ** 2);
class Skills {
  constructor() { this.xp = 0; this.own = new Set(); this.level = 1; this.at = 0; this.on = {}; }
  get need() { return need(this.level); }
  get points() { return Math.max(0, this.level - 1 - [...this.own].reduce((a, id) => a + BY[id].cost, 0)); }
  gain(x) { if (!(x > 0)) return; const l = this.level; this.xp += x; this.count(); this.on.xp?.(); if (this.level > l) this.on.level?.(this.level, this.level - l); }
  count() { while (this.xp - this.at >= this.need) { this.at += this.need; this.level++; } }
  // frei: am Mittelring oder neben einem gekauften Knoten
  open(n) { return n.root || n.near.some(o => this.own.has(o.id)); }
  // gibt es gerade einen Knoten zu kaufen?
  get ready() { return NODES.some(n => this.state(n) === 'can'); }
  state(n) { return this.own.has(n.id) ? 'own' : !this.open(n) ? 'far' : this.points >= n.cost ? 'can' : 'poor'; }
  buy(n) { if (this.state(n) !== 'can') return false; this.own.add(n.id); return true; }
  // d kommt aus dem Spielstand: Unbekanntes und unverbundene Knoten fallen weg
  load(d) { this.xp = Number.isFinite(d?.xp) && d.xp > 0 ? d.xp : 0; this.level = 1; this.at = 0; this.own.clear(); this.count(); const want = new Set(Array.isArray(d?.own) ? d.own.filter(id => Object.hasOwn(BY, id)) : []); for (let more = true; more;) { more = false; for (const id of want) if (this.open(BY[id])) { this.own.add(id); want.delete(id); more = true; } } }
  save() { return { xp: this.xp, own: [...this.own] }; }
  // Werte S und Haeufigkeiten LUCK aus upgrades.js mit den Knoten verrechnen
  apply(S, LUCK) {
    S.xp = 1; for (const k in PERK) S[k] = false; const sum = {}; for (const id of this.own) { const n = BY[id]; if (PERK[n.kind]) S[n.kind] = true; else sum[n.kind] = (sum[n.kind] || 0) + n.add; }
    for (const k in sum) { const [, , how, f = 1] = KIND[k]; if (how === 'mul') S[k] *= 1 + sum[k] / 100; else if (how === 'add') S[k] += sum[k] * f; else LUCK[k] *= 1 + sum[k] / 100; }
    if (S.cloud) S.airJumps += 2; if (S.home) S.magnet += 2000; if (S.bless) for (const k in LUCK) LUCK[k] *= 2;
  }
}
export const skills = new Skills(), isLuck = n => KIND[n.kind]?.[2] === 'luck' || n.kind === 'bless';
