// Alle Einstellungen: Grenzen, Standardwerte, Tabs und Tastenbelegung. Reine Logik ohne DOM (tests/settings.mjs), das Menü dazu baut menu.js.
const pct = v => `${Math.round(v * 100)}%`, num = v => v.toFixed(2);
const slider = (k, label, min, max, step, def, help, fmt = pct) => ({ type: 'slider', k, label, min, max, step, def, help, fmt });
const pick = (k, label, list, def, help) => ({ type: 'pick', k, label, list, def, help });
const flip = (k, label, def, help) => pick(k, label, [[false, 'Off'], [true, 'On']], def, help);
const head = label => ({ type: 'head', label });
// calm: Das System wünscht wenig Bewegung
export const makeTabs = (calm = false) => [
  { id: 'game', name: 'Game', list: [
    pick('aimToggle', 'Aiming', [[false, 'Hold'], [true, 'Toggle']], false, 'Hold the right mouse button, or press once to aim and again to stop.'),
    flip('autoReload', 'Auto reload', true, 'Reloads by itself when the magazine is empty.'),
    pick('fastChest', 'Chest opening', [[false, 'Full'], [true, 'Fast']], false, 'Fast skips the shaking and shows the item at once.'),
    flip('free', 'Everything unlocked', false, 'Skips the trick book: all weapons, abilities and items are available at once.'),
    head('Trick shots'),
    pick('replay', 'Auto replay', [['off', 'Off'], ['rare', 'Rare'], ['normal', 'Normal'], ['often', 'Often']], 'normal', 'Plays a replay by itself after a crazy shot. The game waits for you. You can also watch your last hit with the replay key.'),
    flip('zen', 'Trick focus', true, 'Time slows down for a moment when an enemy gets close to your crosshair in the air.'),
    head('Comfort'),
    slider('shake', 'Screen shake', 0, 2, .1, calm ? .3 : 1, 'How hard shots, hits and explosions shake the view.'),
    slider('flash', 'Flashes', 0, 1.5, .1, calm ? .2 : 1, 'Strength of bright full-screen flashes. Turn it down if they bother you.'),
    slider('bob', 'View bobbing', 0, 1, .1, calm ? 0 : 1, 'How much the view moves with your steps. Lower it if you feel motion sick.') ] },
  { id: 'controls', name: 'Controls', list: [
    slider('sens', 'Mouse sensitivity', .2, 3, .05, 1, 'How far you turn when you move the mouse.', num),
    slider('aimSens', 'Aim sensitivity', .3, 2, .05, 1, 'Extra factor while you aim down the sights.', num),
    flip('invertY', 'Invert mouse Y', false, 'Move the mouse up to look down.'),
    head('Keys'), { type: 'binds' } ] },
  { id: 'graphics', name: 'Graphics', list: [
    { type: 'full', k: 'full', label: 'Fullscreen', list: [[false, 'Off'], [true, 'On']], help: 'Fills the whole screen. In Chrome and Edge, Esc then closes the menu right away.' },
    slider('fov', 'Field of view', 60, 95, 1, 78, 'Higher shows more of the world at the edges.', v => `${v}`),
    slider('pixel', 'Pixel size', 1, 6, 1, 2, 'Bigger pixels look rougher and run faster.', v => `${v}`),
    pick('shadows', 'Shadows', [['off', 'Off'], ['low', 'Low'], ['high', 'High']], 'high', 'Turn shadows down first if the game stutters.'),
    slider('ink', 'Outlines', 0, 1, .1, 1, 'Strength of the black outlines around the world.'),
    slider('fx', 'Hit effects', .2, 1.5, .1, 1, 'Amount of sparks, splinters and smoke on hits.'),
    slider('bright', 'Brightness', .6, 1.6, .05, 1, 'Lifts dark areas or makes the picture moodier.'),
    slider('sat', 'Color strength', 0, 1.6, .1, 1, 'From gray to very colorful.'),
    pick('cap', 'Frame limit', [[30, '30'], [60, '60'], [120, '120'], [0, 'None']], 0, 'A limit keeps the PC cooler and quieter.') ] },
  { id: 'audio', name: 'Audio', list: [
    slider('vol', 'Master volume', 0, 1, .05, .6, 'Volume of the whole game.'),
    head('Mix'),
    slider('vGun', 'Weapons', 0, 1.5, .05, 1, 'Shots, reloading and empty magazines.'),
    slider('vFoe', 'Hits and enemies', 0, 1.5, .05, 1, 'Hits, headshots, crits, goblin voices and the boss.'),
    slider('vMove', 'Movement', 0, 1.5, .05, 1, 'Steps, jumps, slides and abilities.'),
    slider('vUi', 'Rewards and menu', 0, 1.5, .05, 1, 'Jingles, tricks, coins, chests and menu clicks.'),
    slider('vVoice', 'Announcer', 0, 1.5, .05, 1, 'Rare voice lines on big moments. 0 turns them off.') ] },
  { id: 'hud', name: 'HUD', list: [
    pick('cross', 'Crosshair', [['cross', 'Cross'], ['circle', 'Circle'], ['dot', 'Dot'], ['off', 'Off']], 'cross', 'Shape of the crosshair.'),
    { type: 'colors', k: 'crossCol', label: 'Crosshair color', def: '#ffffff', list: [['#ffffff', 'White'], ['#6dff6a', 'Green'], ['#5ae6ff', 'Cyan'], ['#ffe14d', 'Yellow'], ['#ff7ae4', 'Pink'], ['#ff5a4a', 'Red']], help: 'Pick a color that stands out against the world.' },
    slider('crossSize', 'Crosshair size', 1, 4, 1, 1, 'Length and thickness of the lines.', v => `${v}`),
    head('Hits'),
    pick('numbers', 'Damage numbers', [[0, 'Off'], [.75, 'Small'], [1, 'Normal'], [1.4, 'Big']], 1, 'Numbers next to the crosshair when you hit.'),
    flip('trickList', 'Trick list', true, 'The list of bonuses on the right after a trick shot.'),
    slider('textfx', 'Text effects', 0, 1.5, .1, calm ? .2 : 1, 'Shine, waves and shaking on trick names.'),
    head('Performance'),
    flip('fps', 'Show FPS', false, 'Frames per second in the bottom left corner.') ] },
];
export const options = tabs => tabs.flatMap(t => t.list).filter(o => o.def !== undefined);
export const defaults = tabs => ({ ...Object.fromEntries(options(tabs).map(o => [o.k, o.def])), binds: { ...KEYS } });
// Gespeicherte Werte prüfen: Unbekanntes und Ungültiges fällt auf den Standard zurück
export function clean(S, tabs) {
  for (const o of options(tabs)) { const v = S[o.k]; if (o.type === 'slider' ? !Number.isFinite(v) : !o.list.some(q => q[0] === v)) S[o.k] = o.def; else if (o.type === 'slider') S[o.k] = snap(o, v); }
  const b = {}; for (const id in KEYS) { const c = S.binds?.[id]; b[id] = typeof c === 'string' && !LOCKED.test(c) && !Object.values(b).includes(c) ? c : null; }
  for (const id in b) if (!b[id]) b[id] = Object.values(b).includes(KEYS[id]) ? Object.values(KEYS).find(c => !Object.values(b).includes(c)) : KEYS[id];
  S.binds = b; return S;
}
export const snap = (o, v) => +Math.max(o.min, Math.min(o.max, o.min + Math.round((v - o.min) / o.step) * o.step)).toFixed(3);

// ---------- Tasten ----------
// Aktion: fester Code, auf den der Rest des Spiels hört. Die Belegung übersetzt nur die gedrückte Taste dorthin.
export const KEYS = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', slide: 'ShiftLeft', slide2: 'KeyC', reload: 'KeyR', swap: 'KeyV', inspect: 'KeyF', ability: 'KeyQ', ability2: 'KeyX', use: 'KeyE', replay: 'KeyT' };
export const ACTIONS = {
  forward: ['Move forward', 'Hold it next to a high wall in the air to run along the wall.'], back: ['Move back', 'Walk backwards.'], left: ['Move left', 'Walk to the left.'], right: ['Move right', 'Walk to the right.'],
  jump: ['Jump', 'Next to a high wall it kicks you off. Keep pressing it to bounce along the wall.'], slide: ['Slide', 'Slide while running. Jump out of it for a slide jump.'], slide2: ['Slide, second key', 'A second key for sliding.'],
  reload: ['Reload', 'Spin 360 while reloading to finish at once.'], swap: ['Swap weapon', 'Switches between your gun and the butterfly knife. 1, 2 and the mouse wheel work too.'], inspect: ['Spin knife', 'Shows off the butterfly knife. Press it again for more tricks.'], ability: ['Ability', 'Uses the ability you took in the camp.'], ability2: ['Second ability', 'Only during a run, with the item Stolen Spellbook.'], use: ['Use', 'Take weapons, open chests, use totems and portals.'], replay: ['Replay', 'Shows your last hit again, first through your eyes, then from a flying camera.'],
};
// Esc, Tab, Enter und 1 bis 3 braucht das Spiel selbst, Strg und F-Tasten der Browser
const LOCKED = /^(Escape|Tab|Enter|NumpadEnter|Digit[123]|Numpad[123]|F\d+|Control.*|Meta.*|ContextMenu|)$/;
export const allowed = code => !LOCKED.test(code);
let live = KEYS; export function keyMap(binds) { live = binds; const m = {}; for (const id in KEYS) m[KEYS[id]] = ''; for (const id in KEYS) m[binds[id]] = KEYS[id]; return m; }
// Neue Taste setzen. Gehört sie schon einer anderen Aktion, tauschen beide. Liefert diese Aktion.
export function rebind(binds, id, code) { const other = Object.keys(binds).find(k => k !== id && binds[k] === code); if (other) binds[other] = binds[id]; binds[id] = code; return other; }
let layout = null; globalThis.navigator?.keyboard?.getLayoutMap?.().then(m => { layout = m; }, () => {});
const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R Shift', AltLeft: 'Alt', AltRight: 'Alt Gr', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backspace: 'Back', CapsLock: 'Caps', Mouse4: 'Mouse 4', Mouse5: 'Mouse 5' };
export function keyName(code) { if (NAMES[code]) return NAMES[code]; const c = layout?.get(code)?.toUpperCase(); return c && /^[A-Z0-9ÄÖÜ+,.-]$/.test(c) ? c : code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num '); }
// Beschriftung für Hinweise im Spiel, z. B. "E"
export const label = id => keyName(live[id]).toUpperCase();
