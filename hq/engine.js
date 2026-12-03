// QA HQ: the VidMage Oni HQ engine, reskinned for a QA pipeline (patches in build_qahq.py).
// Oni HQ engine (generated from the Oni HQ v2 prototype, docs/design/oni-hq-v2.html, then wired to the app).
// A canvas world in a shadow root: startHQ(root, opts) returns the API that hq/HQ.jsx feeds with real app events.
/* eslint-disable */
export function startHQ(ROOT, OPT) {
OPT = OPT || {};
const $id = (id) => ROOT.getElementById(id);
const offs = [];
const onDoc = (t, f) => { document.addEventListener(t, f); offs.push(() => document.removeEventListener(t, f)); };
const onWin = (t, f) => { window.addEventListener(t, f); offs.push(() => window.removeEventListener(t, f)); };
let rand = Math.random;
if (OPT.seed) { let s = OPT.seed >>> 0 || 1; rand = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let alive = true, rafId = 0, paused = false;

// =====================================================================================================
// Oni HQ v2. A night-city tower in cross-section, drawn in world pixels (544 x 392) and shown at an
// integer scale. Workers are chibi sprites built from layers (hair mask, face, body, arms, legs), so a
// face can change expression every frame. Everything here is demo data; see docs/ONI-HQ-V2-WIRING.md.
// =====================================================================================================
const W = 544, H = 392;
const world = document.createElement('canvas'); world.width = W; world.height = H;
const g = world.getContext('2d'); g.imageSmoothingEnabled = false;
const shell = document.createElement('canvas'); shell.width = W; shell.height = H;
const sh = shell.getContext('2d');
const cv = $id('hq'); const vx = cv.getContext('2d');
const stage = $id('stage'); const layer = $id('layer');
const mq = { matches: !!OPT.calm, addEventListener: null };
let calm = mq.matches;
let T = 0;
const R = (a, b) => a + rand() * (b - a);
const pick = (a) => a[Math.floor(rand() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function vg(c, x, y, w, h, c1, c2) { const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); c.fillStyle = gr; c.fillRect(x, y, w, h); }
const mmss = (s) => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ':' + String(s % 60).padStart(2, '0'); };

// ------------------------------------------------------------------------- 3x5 pixel font
const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101110110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001', '5': '111100110001110', '6': '011100110101010', '7': '111001010010010', '8': '010101010101010', '9': '010101011001110', ':': '000010000010000', '/': '001001010100100', '-': '000000111000000', '.': '000000000000010', ' ': '000000000000000', '!': '010010010000010', '?': '110001010000010', '+': '000010111010000', "'": '010010000000000', '%': '101001010100101', '#': '101111101111101', ',': '000000000010100' };
function ptext(c, s, x, y, col, sc = 1) { c.fillStyle = col; let cx = x; for (const ch of String(s).toUpperCase()) { const f = FONT[ch] || FONT[' ']; for (let i = 0; i < 15; i++) if (f[i] === '1') c.fillRect(cx + (i % 3) * sc, y + Math.floor(i / 3) * sc, sc, sc); cx += 4 * sc; } }
const tw = (s, sc = 1) => String(s).length * 4 * sc - sc;
function neon(c, s, x, y, col, sc, blur) { c.save(); if (!calm) { c.shadowColor = col; c.shadowBlur = blur; } ptext(c, s, x, y, col, sc); c.restore(); }

// ------------------------------------------------------------------------- floors and rooms
// Floor 0 is the roof deck, 6 is the basement. feet = the y where shoes touch the floor.
const FL = [
  { id: 'roof', top: 8, feet: 64 }, { id: 'f5', top: 70, feet: 118 }, { id: 'f4', top: 124, feet: 172 },
  { id: 'f3', top: 178, feet: 226 }, { id: 'f2', top: 232, feet: 280 }, { id: 'f1', top: 286, feet: 334 }, { id: 'b1', top: 340, feet: 384 }
];
const XMIN = 55, XMAX = 513, DOOR = 53, SHAFT = 36;
const ROOMS = [
  { id: 'roof', name: 'Roof', f: 0, x0: 50, x1: 520, glow: '255,79,176', label: 'ROOF' },
  { id: 'research', name: 'Brief room', f: 1, x0: 50, x1: 276, wall: ['#0b1820', '#10232b'], glow: '45,226,230', label: 'BRIEF' },
  { id: 'writers', name: 'Test design', f: 1, x0: 280, x1: 520, wall: ['#1a1026', '#24162f'], glow: '255,143,208', label: 'TEST DESIGN' },
  { id: 'voice', name: 'Repro + logs', f: 2, x0: 50, x1: 280, wall: ['#12122a', '#1a1a3a'], glow: '198,191,255', label: 'REPRO + LOGS' },
  { id: 'image', name: 'Evidence', f: 2, x0: 284, x1: 520, wall: ['#18102c', '#20163a'], glow: '168,124,255', label: 'EVIDENCE' },
  { id: 'core', name: 'Orchestrator', f: 3, x0: 50, x1: 318, wall: ['#0d180f', '#132417'], glow: '220,255,72', label: 'ORCHESTRATOR' },
  { id: 'vault', name: 'Skills + MCP', f: 3, x0: 322, x1: 520, wall: ['#0b1520', '#11212d'], glow: '155,232,255', label: 'SKILLS + MCP' },
  { id: 'build', name: 'Device lab', f: 4, x0: 50, x1: 338, wall: ['#1b130d', '#251b12'], glow: '255,150,70', label: 'DEVICE LAB' },
  { id: 'render', name: 'Regression', f: 4, x0: 342, x1: 520, wall: ['#0b1512', '#111f1a'], glow: '155,232,192', label: 'REGRESSION' },
  { id: 'lounge', name: 'Lounge', f: 5, x0: 50, x1: 322, wall: ['#1e1127', '#2a1733'], glow: '255,207,122', label: 'LOUNGE' },
  { id: 'screening', name: 'Agent check', f: 5, x0: 326, x1: 520, wall: ['#0e0c14', '#15131d'], glow: '214,218,228', label: 'AGENT CHECK' },
  { id: 'engines', name: 'Engine room', f: 6, x0: 50, x1: 520, wall: ['#16100a', '#1e160e'], glow: '255,150,70', label: 'ENGINE ROOM' }
];
const RM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
ROOMS.forEach((r) => { r.lit = 0.5; r.flash = -9; r.cx = Math.round((r.x0 + r.x1) / 2); });
const roomAt = (f, x) => ROOMS.find((r) => r.f === f && x >= r.x0 - 2 && x <= r.x1 + 2) || ROOMS.find((r) => r.f === f);
const floorAtY = (y) => { for (let i = 0; i < FL.length; i++) if (y <= FL[i].feet + 3) return i; return FL.length - 1; };

const INTEG = [
  { id: 'claude', room: 'engines', name: 'Claude', st: 'ok', detail: 'Your Claude subscription, signed in. Model: Opus 5.5.' },
  { id: 'codex', room: 'engines', name: 'ChatGPT (Codex)', st: 'off', detail: 'Not connected. Optional second engine.' },
  { id: 'eleven', room: 'voice', name: 'ElevenLabs', st: 'ok', detail: 'Key set. Voice "Adam".' },
  { id: 'kokoro', room: 'voice', name: 'Local voice (Kokoro)', st: 'ok', detail: 'Installed. Free, runs on this computer.' },
  { id: 'omni', room: 'voice', name: 'Local voice (OmniVoice)', st: 'off', detail: 'Not installed. A second free local voice.' },
  { id: 'speech', room: 'voice', name: 'Transcription (Parakeet)', st: 'ok', detail: '18x real time on this computer.' },
  { id: 'higgs', room: 'image', name: 'Higgsfield', st: 'ok', detail: 'Key set. About $0.04 a picture.' },
  { id: 'flow', room: 'image', name: 'Google Flow', st: 'warn', detail: 'Sign in to Google in Chrome to use it.' },
  { id: 'nexlev', room: 'research', name: 'NexLev', st: 'ok', detail: 'Your own NexLev account, through its MCP server.' },
  { id: 'youtube', room: 'roof', name: 'YouTube', st: 'ok', detail: '2 channels connected.' },
  { id: 'blender', room: 'render', name: 'Blender 5.2', st: 'ok', detail: 'Draws on the GPU (RTX 4070).' }
];
const ST_WORD = { ok: 'Connected', warn: 'Needs you', off: 'Off' };

// ------------------------------------------------------------------------- the city outside (one picture, seen through every window)
const city = document.createElement('canvas'); city.width = W; city.height = H; const cc = city.getContext('2d');
const HOUR = OPT.hour != null ? OPT.hour : new Date().getHours();
const DAY = HOUR >= 8 && HOUR < 17;
const SKY = HOUR >= 6 && HOUR < 8 ? ['#0e1330', '#3a3266', '#b8605a'] : DAY ? ['#141f28', '#2a3e46', '#5a716c'] : HOUR >= 17 && HOUR < 20 ? ['#0f0828', '#3a1450', '#b23a6c'] : ['#06051a', '#170a36', '#4f1556'];
const STARS = []; const CARS = []; const DROPS = [];
// a studio theme: what is outside, the weather, wall colours, floor, lights, the roof sign and props
const CITY_THEME = { id: 'city', name: 'Night city', outside: 'city', weather: 'rain', time: DAY ? 'day' : 'night', sky: SKY.slice(), walls: null, floor: 'concrete', light: null, sign: ['QA', 'HQ'], signCol: '#ff4fb0', props: [], oni: '' };
let THEME = CITY_THEME;
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
function disk(c, cx, cy, r, col, maxY) { c.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const y = cy + dy; if (maxY !== undefined && y >= maxY) break; const w = Math.round(Math.sqrt(r * r - dy * dy)); c.fillRect(cx - w, y, w * 2, 1); } }
function paintCity(th) {
  const c = cc; seed = 31; STARS.length = 0; CARS.length = 0; DROPS.length = 0;
  SKY[0] = th.sky[0]; SKY[1] = th.sky[1]; SKY[2] = th.sky[2];
  const night = th.time !== 'day', O = th.outside, GROUND = FL[5].feet;
  const gr = c.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]);
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  if (night || O === 'space') for (let i = 0; i < (O === 'space' ? 170 : 46); i++) STARS.push([Math.floor(rnd() * W), Math.floor(rnd() * (O === 'space' ? H : 46)), rnd() * 6]);
  if (O === 'city') {
    const far = night ? '#211640' : '#33434a', mid = night ? '#120c24' : '#202d33';
    let x = -4; while (x < W) { const w = 5 + Math.floor(rnd() * 10), top = 32 + Math.floor(rnd() * 26); rect(c, x, top, w, H, far); if (rnd() < 0.3) rect(c, x + Math.floor(w / 2), top - 5, 1, 5, far); x += w + 1; }
    x = -6; while (x < W) {
      const w = 12 + Math.floor(rnd() * 18), top = 12 + Math.floor(rnd() * 46);
      rect(c, x, top, w, H, mid); rect(c, x, top, w, 1, night ? '#2a1d48' : '#3a4c52');
      for (let yy = top + 3; yy < H; yy += 4) for (let xx = x + 2; xx < x + w - 1; xx += 3) if (rnd() < (night ? 0.3 : 0.12)) { c.globalAlpha = 0.3 + rnd() * 0.55; rect(c, xx, yy, 1, 1, ['#ffcf7a', '#7fe8ff', '#ff8fd0', '#d6dae4'][Math.floor(rnd() * 4)]); c.globalAlpha = 1; }
      if (rnd() < 0.3) { c.globalAlpha = 0.85; rect(c, x + 2, top + 5 + Math.floor(rnd() * 20), w - 4, 2, ['#ff4fb0', '#2de2e6', '#9b5cff'][Math.floor(rnd() * 3)]); c.globalAlpha = 1; }
      x += w + 2 + Math.floor(rnd() * 6);
    }
    for (let i = 0; i < 7; i++) CARS.push({ x: rnd() * W, y: 20 + Math.floor(rnd() * 110), v: (8 + rnd() * 18) * (rnd() < 0.5 ? -1 : 1), c: rnd() < 0.5 ? '#ff5a3a' : '#ffe9a8' });
  } else if (O === 'beach') {
    const hz = 56;
    disk(c, 456, 48, 13, '#ffd9a0', hz); disk(c, 456, 48, 9, '#fff0c8', hz);
    const og = c.createLinearGradient(0, hz, 0, GROUND); og.addColorStop(0, '#2f7a92'); og.addColorStop(0.4, '#1a4a66'); og.addColorStop(1, '#0a2438'); c.fillStyle = og; c.fillRect(0, hz, W, GROUND - hz);
    for (let y = hz + 2; y < GROUND; y += 3) for (let x = (y * 7) % 13; x < W; x += 9 + (y % 5)) { c.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.1 * rnd()).toFixed(2) + ')'; c.fillRect(x, y, 2 + (y % 4), 1); }
    for (let y = hz; y < hz + 70; y += 2) { c.fillStyle = 'rgba(255,214,150,.35)'; c.fillRect(450 + Math.floor(rnd() * 6), y, Math.max(1, 14 - (y - hz) / 5), 1); }
    [[120, 34], [300, 22]].forEach(([ix, iw]) => { rect(c, ix, hz - 3, iw, 3, '#1a2a2a'); rect(c, ix + 4, hz - 4, iw - 8, 1, '#1a2a2a'); const px = ix + Math.floor(iw / 2); for (let i = 0; i < 12; i++) rect(c, px + Math.round(Math.sin(i / 5) * 1.5), hz - 4 - i, 1, 1, '#1a2a2a'); [-1, 1].forEach((d) => { for (let k = 0; k < 6; k++) rect(c, px + d * k, hz - 16 + Math.round(k * k / 9), 1, 1, '#1a2a2a'); }); });
    rect(c, 0, GROUND, W, H, '#c8a46a'); rect(c, 0, GROUND, W, 1, '#e8d09a'); rect(c, 0, GROUND + 8, W, H, '#a07a48');
    for (let i = 0; i < 5; i++) CARS.push({ x: rnd() * W, y: 8 + Math.floor(rnd() * 40), v: (6 + rnd() * 8) * (rnd() < 0.5 ? -1 : 1), kind: 'gull' });
  } else if (O === 'mountains' || O === 'forest') {
    const L1 = O === 'forest' ? '#1e3a30' : '#3a4a6a', L2 = O === 'forest' ? '#14281f' : '#26314c', L3 = O === 'forest' ? '#0c1a14' : '#121b26';
    for (let x = 0; x < W; x++) { const y = Math.round(40 + 14 * Math.sin(x / 37) + 8 * Math.sin(x / 13 + 1)); rect(c, x, y, 1, H, L1); if (O === 'mountains' && y < 44) rect(c, x, y, 1, 3, '#dfe6ee'); }
    for (let x = 0; x < W; x++) { const y = Math.round(74 + 16 * Math.sin(x / 29 + 2) + 5 * Math.sin(x / 9)); rect(c, x, y, 1, H, L2); if (O === 'mountains' && y < 66) rect(c, x, y, 1, 2, '#c8d2de'); }
    for (let x = -6; x < W; x += 6 + Math.floor(rnd() * 4)) { const th2 = 18 + Math.floor(rnd() * (O === 'forest' ? 40 : 18)), base = 128; for (let k = 0; k < th2; k++) rect(c, x - Math.floor(k / 3), base - th2 + k, 1 + Math.floor(k / 3) * 2, 1, L3); }
    rect(c, 0, 128, W, H, L3);
    c.fillStyle = 'rgba(200,220,255,.05)'; for (let y = 90; y < 200; y += 24) c.fillRect(0, y, W, 6);
    rect(c, 0, GROUND, W, H, O === 'mountains' ? '#dfe6ee' : '#1a2a18'); rect(c, 0, GROUND + 6, W, H, O === 'mountains' ? '#b8c4d2' : '#122014');
  } else if (O === 'space') {
    [['255,79,176', 120, 120, 120], ['45,226,230', 420, 260, 150], ['155,92,255', 260, 60, 110]].forEach(([rgb, x, y, r]) => { const ng = c.createRadialGradient(x, y, 0, x, y, r); ng.addColorStop(0, 'rgba(' + rgb + ',.22)'); ng.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = ng; c.fillRect(0, 0, W, H); });
    disk(c, 460, 70, 30, '#c8905a'); disk(c, 466, 64, 22, '#e0a870'); c.fillStyle = 'rgba(60,30,10,.35)'; for (let y = 44; y < 100; y += 7) c.fillRect(430, y, 60, 2);
    c.strokeStyle = '#f0d8b0'; c.lineWidth = 1; c.beginPath(); c.ellipse(460, 72, 52, 9, -0.25, 0, Math.PI * 2); c.stroke();
    disk(c, 90, 30, 7, '#b8bcc8'); disk(c, 88, 28, 4, '#d8dce8');
    for (let i = 0; i < 4; i++) CARS.push({ x: rnd() * W, y: 20 + Math.floor(rnd() * 300), v: (10 + rnd() * 20) * (rnd() < 0.5 ? -1 : 1), kind: 'ship' });
  } else if (O === 'desert') {
    disk(c, 140, 52, 18, '#ffd28a');
    for (let x = 0; x < W; x++) { rect(c, x, Math.round(70 + 10 * Math.sin(x / 41) + 4 * Math.sin(x / 13)), 1, H, '#b8804a'); }
    for (let x = 0; x < W; x++) { rect(c, x, Math.round(100 + 12 * Math.sin(x / 33 + 1)), 1, H, '#9a6438'); }
    [60, 210, 350, 500].forEach((x) => { rect(c, x, 96, 3, 22, '#2a4a2a'); rect(c, x - 4, 104, 4, 2, '#2a4a2a'); rect(c, x - 4, 100, 2, 6, '#2a4a2a'); rect(c, x + 3, 106, 4, 2, '#2a4a2a'); rect(c, x + 5, 102, 2, 6, '#2a4a2a'); });
    rect(c, 0, GROUND, W, H, '#c89a5a'); rect(c, 0, GROUND + 6, W, H, '#a07840');
  }
  if (O !== 'space') { const hz2 = c.createLinearGradient(0, 70, 0, H); hz2.addColorStop(0, 'rgba(0,0,0,0)'); hz2.addColorStop(1, 'rgba(5,4,12,.55)'); c.fillStyle = hz2; c.fillRect(0, 0, W, GROUND); }
  if (O === 'city') { rect(c, 0, GROUND, W, H, '#0b0a0f'); rect(c, 0, GROUND, W, 1, '#34313f'); }
  for (let i = 0; i < 110; i++) DROPS.push({ x: rnd() * W, y: rnd() * H, s: 90 + rnd() * 60 });
}
paintCity(THEME);
function drawSky(dt) {
  g.drawImage(city, 0, 0);
  for (const [x, y, p] of STARS) { const tw2 = calm ? 1 : (Math.sin(T * 1.7 + p) + 1) / 2; g.globalAlpha = 0.25 + tw2 * 0.6; rect(g, x, y, 1, 1, '#e8e4ff'); } g.globalAlpha = 1;
  if (THEME.time === 'night' && THEME.outside !== 'space') { rect(g, 432, 16, 6, 6, '#f3efd8'); rect(g, 433, 15, 4, 1, '#f3efd8'); rect(g, 433, 22, 4, 1, '#f3efd8'); rect(g, 435, 17, 2, 2, '#d8d2b8'); }
  for (const c of CARS) {
    if (!calm) { c.x += c.v * dt; if (c.x > W + 4) c.x = -4; if (c.x < -4) c.x = W + 4; }
    const x = Math.round(c.x);
    if (c.kind === 'gull') { const f = Math.floor(T * 4 + c.y) % 2; rect(g, x, c.y, 1, 1, '#1a1a22'); rect(g, x - 1, c.y - f, 1, 1, '#1a1a22'); rect(g, x + 1, c.y - f, 1, 1, '#1a1a22'); }
    else if (c.kind === 'ship') { rect(g, x, c.y, 3, 1, '#c9ced8'); rect(g, x + (c.v > 0 ? -1 : 3), c.y, 1, 1, Math.floor(T * 4) % 2 ? '#2de2e6' : '#1a4a5a'); }
    else rect(g, x, c.y, 2, 1, c.c);
  }
}
function drawRain(dt) {
  const wx = THEME.weather;
  if (calm || wx === 'clear') return;
  g.save(); g.beginPath(); g.rect(0, 0, 20, H); g.rect(524, 0, 20, H); g.rect(20, 0, 504, 57); for (const w of WINDOWS) g.rect(w.x, FL[w.f].top + 9, w.w, 24); g.clip();
  for (const d of DROPS) {
    if (wx === 'rain') { d.y += d.s * dt; d.x -= d.s * dt * 0.18; g.fillStyle = 'rgba(170,190,255,.32)'; }
    else if (wx === 'snow') { d.y += d.s * dt * 0.18; d.x += Math.sin(T * 1.3 + d.s) * 8 * dt; g.fillStyle = 'rgba(240,244,255,.85)'; }
    else { d.y += d.s * dt * 0.22; d.x += (Math.sin(T + d.s) * 10 + 6) * dt; g.fillStyle = 'rgba(255,170,200,.85)'; }
    if (d.y > H) { d.y = -4; d.x = rand() * (W + 40); } if (d.x > W + 4) d.x = -4;
    g.fillRect(Math.round(d.x), Math.round(d.y), wx === 'petals' ? 2 : 1, wx === 'rain' ? 3 : 1);
  }
  g.restore();
}

// ------------------------------------------------------------------------- the building shell (painted once)
const WINDOWS = [{ f: 1, x: 234, w: 36 }, { f: 3, x: 250, w: 54 }, { f: 5, x: 284, w: 32 }, { f: 2, x: 470, w: 40 }];
function paintShell() {
  const c = sh; c.clearRect(0, 0, W, H);
  rect(c, 20, 64, 4, H - 64, '#262a1e'); rect(c, 520, 64, 4, H - 64, '#262a1e'); rect(c, 23, 64, 1, H - 64, '#3a3f2d'); rect(c, 520, 64, 1, H - 64, '#3a3f2d');
  for (const r of ROOMS) {
    if (!r.wall) continue; const F = FL[r.f], hh = F.feet - F.top;
    vg(c, r.x0, F.top, r.x1 - r.x0, hh, r.wall[0], r.wall[1]);
    for (let x = r.x0 + 12; x < r.x1; x += 24) rect(c, x, F.top + 2, 1, hh - 8, 'rgba(0,0,0,.2)');
    floorBand(c, r, F);
    rect(c, r.x0, F.feet - 6, r.x1 - r.x0, 1, 'rgba(0,0,0,.25)');
    rect(c, r.x0, F.top, r.x1 - r.x0, 2, 'rgba(0,0,0,.55)');
    ptext(c, r.label, r.x0 + 5, F.top + 4, '#a3aa8c');
  }
  for (let f = 1; f < FL.length; f++) {
    const rs = ROOMS.filter((r) => r.f === f).sort((a, b) => a.x0 - b.x0);
    for (let i = 0; i < rs.length - 1; i++) { const x = rs[i].x1, w = rs[i + 1].x0 - x, F = FL[f]; rect(c, x, F.top, w, 14, '#0b0c09'); rect(c, x, F.top + 14, w, F.feet - F.top - 14, 'rgba(160,200,255,.06)'); rect(c, x + 1, F.top + 14, 1, F.feet - F.top - 14, 'rgba(160,200,255,.2)'); }
    rect(c, 50, FL[f].top + 2, 468, 1, '#2d3125');
  }
  rect(c, 515, FL[1].top + 2, 2, FL[6].feet - FL[1].top - 2, '#2d3125');
  for (let f = 0; f < FL.length; f++) { const y = FL[f].feet; rect(c, 20, y, 504, 6, '#1a1c15'); rect(c, 20, y, 504, 1, '#454b33'); rect(c, 20, y + 5, 504, 1, '#0b0c08'); }
  // lift shaft + house on the roof
  rect(c, 24, 40, 24, H - 40, '#09090b'); rect(c, 27, 40, 1, H - 40, '#24271d'); rect(c, 44, 40, 1, H - 40, '#24271d'); rect(c, 48, 40, 2, H - 40, '#1d2017');
  for (let f = 0; f < FL.length; f++) { const y = FL[f].feet; rect(c, 24, y, 26, 6, '#1a1c15'); rect(c, 24, y, 26, 1, '#454b33'); ptext(c, f === 0 ? 'R' : f === 6 ? 'B' : String(6 - f), 52, FL[f].feet - 30, '#5d6450'); }
  rect(c, 18, 33, 36, 7, '#2a2e22'); rect(c, 18, 33, 36, 1, '#4a503a'); rect(c, 20, 40, 4, 24, '#262a1e'); ptext(c, 'LIFT', 28, 34, '#8a917a');
  for (const w of WINDOWS) { const y = FL[w.f].top + 9, h = 24; c.clearRect(w.x, y, w.w, h); rect(c, w.x - 2, y - 2, w.w + 4, 2, '#07080a'); rect(c, w.x - 2, y, 2, h, '#07080a'); rect(c, w.x + w.w, y, 2, h, '#07080a'); rect(c, w.x + Math.floor(w.w / 2), y, 1, h, '#0b0c10'); rect(c, w.x, y + 12, w.w, 1, '#0b0c10'); rect(c, w.x - 3, y + h, w.w + 6, 2, '#33382a'); }
  paintProps(c);
}
function floorBand(c, r, F) {
  const x0 = r.x0, w = r.x1 - r.x0, y = F.feet - 6, m = THEME.floor;
  if (m === 'wood') { rect(c, x0, y, w, 6, 'rgba(150,100,60,.32)'); for (let x = x0 + (F.feet % 14); x < r.x1; x += 14) rect(c, x, y, 1, 6, 'rgba(0,0,0,.25)'); rect(c, x0, y + 3, w, 1, 'rgba(0,0,0,.12)'); }
  else if (m === 'bamboo') { rect(c, x0, y, w, 6, 'rgba(210,180,110,.28)'); for (let x = x0; x < r.x1; x += 5) rect(c, x, y, 1, 6, 'rgba(90,60,20,.3)'); }
  else if (m === 'metal') { rect(c, x0, y, w, 6, 'rgba(160,180,200,.14)'); for (let x = x0 + 4; x < r.x1; x += 12) { rect(c, x, y + 1, 1, 1, 'rgba(220,230,240,.35)'); rect(c, x, y + 4, 1, 1, 'rgba(220,230,240,.35)'); rect(c, x + 7, y, 1, 6, 'rgba(0,0,0,.2)'); } }
  else if (m === 'tile') { for (let x = x0; x < r.x1; x += 6) rect(c, x, y, Math.min(6, r.x1 - x), 6, ((x - x0) / 6) % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.12)'); }
  else rect(c, x0, y, w, 6, 'rgba(255,255,255,.035)');
}
function paintProps(c) {
  const F = FL;
  // ROOF: railing, water tank, sign + billboard frames, booth, mast, dish
  rect(c, 52, 57, 466, 1, '#4a503a'); for (let x = 54; x < 520; x += 10) rect(c, x, 57, 1, 7, '#3a3f2e');
  rect(c, 214, 40, 26, 24, '#2b2e27'); rect(c, 214, 40, 26, 2, '#3e4336'); for (let i = 0; i < 3; i++) rect(c, 214, 46 + i * 6, 26, 1, '#1c1e18'); rect(c, 220, 34, 2, 6, '#2b2e27');
  rect(c, 70, 44, 2, 20, '#2b2e27'); rect(c, 186, 44, 2, 20, '#2b2e27'); rect(c, 64, 14, 130, 30, '#0b0c09'); rect(c, 64, 14, 130, 1, '#2f3328');
  rect(c, 262, 48, 2, 16, '#2b2e27'); rect(c, 324, 48, 2, 16, '#2b2e27'); rect(c, 256, 16, 76, 32, '#0a0b08'); rect(c, 256, 16, 76, 1, '#3a3f2e');
  rect(c, 350, 30, 92, 3, '#30342a'); rect(c, 350, 33, 92, 31, 'rgba(18,18,40,.94)'); rect(c, 350, 33, 1, 31, '#3a3f2e'); rect(c, 441, 33, 1, 31, '#3a3f2e'); ptext(c, 'RELEASES', 355, 36, '#a3aa8c');
  rect(c, 470, 6, 3, 58, '#3e4434'); for (let y = 12; y < 60; y += 8) rect(c, 466, y, 11, 1, '#2f3328');
  rect(c, 486, 44, 18, 2, '#9aa08e'); rect(c, 488, 42, 14, 2, '#7a8070'); rect(c, 488, 46, 14, 2, '#6a7060'); rect(c, 494, 48, 2, 16, '#3e4434'); rect(c, 494, 37, 1, 6, '#7a8070');
  // RESEARCH: trend wall frame
  rect(c, 56, F[1].top + 7, 86, 28, '#05080a');
  // WRITERS: story board, bin, plant
  rect(c, 288, F[1].top + 8, 78, 26, '#3a3d33'); rect(c, 289, F[1].top + 9, 76, 24, '#8b8f7c');
  rect(c, 494, F[1].feet - 8, 9, 8, '#3a3e34'); rect(c, 494, F[1].feet - 8, 9, 1, '#555a4a');
  plant(c, 508, F[1].feet);
  // VOICE: booth foam, transcription machine, integration panel
  for (let y = F[2].top + 5; y < F[2].feet - 2; y += 4) for (let x = 58; x < 118; x += 4) rect(c, x, y, 3, 3, ((x + y) / 4) % 2 ? '#22204a' : '#1c1a3e');
  rect(c, 57, F[2].top + 4, 1, F[2].feet - F[2].top - 4, '#3a3f60'); rect(c, 118, F[2].top + 4, 1, F[2].feet - F[2].top - 4, '#3a3f60'); rect(c, 57, F[2].top + 4, 62, 1, '#3a3f60');
  rect(c, 222, F[2].feet - 30, 22, 30, '#22252e'); rect(c, 222, F[2].feet - 30, 22, 1, '#3a3e4a'); ptext(c, 'ADB', 226, F[2].feet - 8, '#6a7088');
  rect(c, 250, F[2].top + 8, 26, 26, '#0b0c12');
  // IMAGE LAB: canvas frame + plotter
  rect(c, 290, F[2].top + 6, 84, 30, '#08070c'); rect(c, 290, F[2].top + 6, 84, 1, '#3b3460');
  rect(c, 446, F[2].feet - 14, 20, 14, '#2a2638'); rect(c, 446, F[2].feet - 14, 20, 2, '#3e3852'); rect(c, 448, F[2].feet - 10, 16, 1, '#0b0a10');
  // CORE: pedestal, ring, ticket printer
  rect(c, 164, F[3].feet - 8, 44, 8, '#1a2a19'); rect(c, 164, F[3].feet - 8, 44, 1, '#3a5a34'); rect(c, 170, F[3].feet - 10, 32, 2, '#2a4426');
  rect(c, 96, F[3].feet - 16, 20, 16, '#26291f'); rect(c, 96, F[3].feet - 16, 20, 1, '#3e4434'); rect(c, 99, F[3].feet - 13, 14, 1, '#08090a');
  ptext(c, 'JOBS', 98, F[3].feet - 8, '#7d846c');
  // VAULT: shelves + terminal
  for (let i = 0; i < 3; i++) { const y = F[3].top + 18 + i * 13; rect(c, 330, y, 140, 2, '#3a3428'); rect(c, 334, y + 2, 1, 3, '#2a2620'); rect(c, 464, y + 2, 1, 3, '#2a2620'); }
  rect(c, 484, F[3].feet - 22, 24, 22, '#1e2430'); rect(c, 486, F[3].feet - 20, 20, 10, '#05080c');
  // BUILD: shot board frame
  rect(c, 58, F[4].top + 7, 278, 15, '#0b0c09');
  // RENDER: racks, output tray
  for (const x of RACKS) { rect(c, x, F[4].feet - 40, 22, 40, '#161a19'); rect(c, x, F[4].feet - 40, 22, 1, '#2f3634'); rect(c, x + 1, F[4].feet - 38, 20, 36, '#0c0f0e'); rect(c, x, F[4].feet - 2, 22, 2, '#0a0b0a'); }
  rect(c, 498, F[4].feet - 16, 16, 16, '#22261f'); rect(c, 498, F[4].feet - 16, 16, 1, '#3e4434'); rect(c, 500, F[4].feet - 12, 12, 3, '#0a0b0a'); ptext(c, 'OUT', 500, F[4].feet - 7, '#7d846c');
  // LOUNGE: coffee bar, arcade body, whiteboard, couch, cat bed
  rect(c, 54, F[5].feet - 12, 48, 12, '#3a2a44'); rect(c, 54, F[5].feet - 12, 48, 2, '#5a4266'); rect(c, 58, F[5].feet - 26, 14, 14, '#2c2f36'); rect(c, 59, F[5].feet - 24, 12, 4, '#14161a'); rect(c, 76, F[5].feet - 17, 5, 5, '#d6dae4'); rect(c, 84, F[5].feet - 16, 4, 4, '#ff8fd0');
  rect(c, 116, F[5].feet - 30, 22, 30, '#2a1650'); rect(c, 116, F[5].feet - 30, 22, 2, '#3e2470'); rect(c, 118, F[5].feet - 24, 18, 12, '#05040a'); rect(c, 118, F[5].feet - 10, 18, 4, '#1c0f38');
  rect(c, 144, F[5].top + 8, 72, 25, '#3a3d33'); rect(c, 145, F[5].top + 9, 70, 23, '#8b8f7c'); rect(c, 160, F[5].top + 33, 40, 1, '#55594a');
  rect(c, 218, F[5].feet - 11, 60, 7, '#5a2876'); rect(c, 218, F[5].feet - 11, 60, 1, '#7a3a9a'); rect(c, 218, F[5].feet - 5, 60, 4, '#4a1f63'); rect(c, 215, F[5].feet - 9, 4, 9, '#5a2876'); rect(c, 277, F[5].feet - 9, 4, 9, '#5a2876'); rect(c, 220, F[5].feet - 1, 2, 1, '#2a103c'); rect(c, 274, F[5].feet - 1, 2, 1, '#2a103c');
  rect(c, 288, F[5].feet - 4, 18, 4, '#6a3a2a'); rect(c, 289, F[5].feet - 5, 16, 2, '#b06a5a');
  // SCREENING: screen frame
  rect(c, 332, F[5].top + 3, 148, 32, '#050507'); rect(c, 332, F[5].top + 35, 148, 1, '#2a2a33');
  // ENGINES: servers, reactor housing, codex unit, bench, counter frame, pipes
  for (let i = 0; i < 4; i++) { const x = 58 + i * 24; rect(c, x, F[6].feet - 34, 20, 34, '#1b1e20'); rect(c, x, F[6].feet - 34, 20, 1, '#33383a'); rect(c, x + 2, F[6].feet - 31, 16, 28, '#0d0f10'); }
  rect(c, 210, F[6].top + 4, 54, F[6].feet - F[6].top - 4, '#20231b'); rect(c, 214, F[6].top + 8, 46, F[6].feet - F[6].top - 14, '#0c0d0a'); rect(c, 210, F[6].feet - 6, 54, 6, '#2c3024');
  rect(c, 296, F[6].feet - 26, 28, 26, '#1d1f1a'); rect(c, 299, F[6].feet - 23, 22, 10, '#08090a'); ptext(c, 'CODEX', 299, F[6].feet - 9, '#5d6450');
  rect(c, 380, F[6].feet - 10, 52, 3, '#4a3a2a'); rect(c, 382, F[6].feet - 7, 2, 7, '#2a2018'); rect(c, 428, F[6].feet - 7, 2, 7, '#2a2018'); rect(c, 392, F[6].feet - 13, 8, 3, '#6a7080'); rect(c, 410, F[6].feet - 12, 6, 2, '#b0503a');
  rect(c, 446, F[6].top + 7, 66, 22, '#05060a');
}
function plant(c, x, fy) { rect(c, x, fy - 6, 7, 6, '#4a3226'); rect(c, x, fy - 6, 7, 1, '#6a4a36'); [[3, -12], [1, -10], [5, -10], [0, -8], [6, -8], [2, -14], [4, -9]].forEach(([dx, dy]) => rect(c, x + dx, fy + dy, 1, 3, '#2f8a4a')); }
const RACKS = [348, 376, 404, 432, 460];


// ------------------------------------------------------------------------- characters: layered chibi sprites, 10 x 16
// Head masks (rows 0-7). H hair, h hair shade, S skin, s skin shade, A accessory colour.
const HAIR = {
  bob: ['..hHHHHh..', '.hHHHHHHh.', '.HHHHHHHH.', '.HHSSSSHH.', '.HSSSSSSH.', '.HSSSSSSH.', '.hSSSSSSh.', '..SSSSSS..'],
  mohawk: ['....HH....', '...HHHH...', '..SSHHSS..', '..SSSSSS..', '.sSSSSSSs.', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..'],
  buns: ['.HH....HH.', '.HHhHHhHH.', '..HHHHHH..', '..HSSSSH..', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..'],
  long: ['..hHHHHh..', '.HHHHHHHH.', '.HHHHHHHH.', '.HSSSSSSH.', '.HSSSSSSH.', '.HSSSSSSH.', '.HSSSSSSH.', '.HSSSSSSH.'],
  spiky: ['.H.H.HH.H.', '.HHHHHHHH.', 'HHHHHHHHHH', '.hSSSSSSh.', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..'],
  beanie: ['...AAAA...', '..AAAAAA..', '.AAAAAAAA.', '.hHSSSSHh.', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..'],
  curly: ['.HhHHhHH..', 'HHHHHHHHHh', 'HHhHHHHhHH', 'HHSSSSSSHH', 'HHSSSSSSHH', '.HSSSSSSH.', '..SSSSSS..', '..SSSSSS..'],
  pony: ['..hHHHHh..', '.HHHHHHHH.', '.HHHHHHHHH', '.HSSSSSSHH', '..SSSSSS.H', '..SSSSSS.h', '..SSSSSS..', '..SSSSSS..'],
  buzz: ['..........', '..hhhhhh..', '.hhhhhhhh.', '.hSSSSSSh.', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..', '..SSSSSS..']
};
const BODY = ['..JJJJJJ..', '.JJJJJJjJ.', '.JJJJJJjJ.', '.SJJJJJjS.', '..PPPPPP..'];
const LEGS = {
  stand: ['...PPPP...', '...P..P...', '..BB..BB..'], w1: ['...PPPP...', '..P....P..', '.BB....BB.'], w2: ['...PPPP...', '....PP....', '....BB....'],
  sit: ['..PPPPPP..', '..BB..BB..', '..........'], d1: ['...PPPP...', '..P....P..', '.B......B.'], d2: ['...PPPP...', '...P..P...', '...B..B...']
};
const EYE = '#15121c', MOUTH = '#3a1a22';
function drawChar(c, a, x, fy, o) {
  const L = Math.round(x) - 5, top = Math.round(fy) - 16 + (o.dy || 0), pal = a.pal;
  const col = (ch) => ch === 'H' ? pal.H : ch === 'h' ? pal.h : ch === 'S' ? pal.S : ch === 's' ? pal.s : ch === 'J' ? pal.J : ch === 'j' ? pal.j : ch === 'P' ? pal.P : ch === 'B' ? '#0d0d12' : ch === 'A' ? pal.A : null;
  const px = (cx, cy, k) => { c.fillStyle = k; c.fillRect(L + cx, top + cy, 1, 1); };
  const back = !!o.back, arms = o.arms || 'down';
  if (o.legs !== 'none') LEGS[o.legs || 'stand'].forEach((r, i) => { for (let j = 0; j < 10; j++) { const k = col(r[j]); if (k) px(j, 13 + i, k); } });
  const body = BODY.map((r) => r.split(''));
  if (arms !== 'down') { for (let i = 1; i <= 3; i++) { if (arms !== 'wave' && arms !== 'cup' && arms !== 'ear') body[i][1] = i === 3 ? '.' : 'J'; body[i][8] = i === 3 ? '.' : 'J'; } }
  if (arms === 'up' || arms === 'drum2') { for (let i = 1; i <= 3; i++) { body[i][1] = '.'; body[i][8] = '.'; } }
  if (arms === 'wave' || arms === 'ear') for (let i = 1; i <= 3; i++) body[i][8] = '.';
  body.forEach((r, i) => r.forEach((ch, j) => { const k = col(ch); if (k) px(j, 8 + i, a.cyber && j === 8 && ch === 'J' ? '#8f99a8' : k); }));
  if (a.acc === 'scarf') for (let j = 2; j < 8; j++) px(j, 8, pal.A);
  else px(4, 8, pal.A);
  const S = pal.S, J = a.cyber ? '#8f99a8' : pal.J;
  const fr = o.frame || 0;
  switch (arms) {
    case 'type': px(2, 10 + fr, S); px(7, 11 - fr, S); break;
    case 'up': for (let i = 4; i <= 8; i++) { px(0, i, pal.J); px(9, i, J); } px(0, 3, S); px(9, 3, S); break;
    case 'wave': for (let i = 4 + fr; i <= 8; i++) px(9, i, J); px(9, 3 + fr, S); break;
    case 'ear': for (let i = 5; i <= 8; i++) px(9, i, J); px(9, 4, S); break;
    case 'cup': px(7, 10, S); px(8, 9, '#f4f2ea'); px(9, 9, '#f4f2ea'); px(8, 10, '#d8d4c8'); px(9, 10, '#d8d4c8'); break;
    case 'carry': px(2, 10, S); px(7, 10, S); break;
    case 'clip': rect(c, L + 5, top + 9, 4, 4, '#cdbb98'); rect(c, L + 6, top + 8, 2, 1, '#6a6a74'); rect(c, L + 6, top + 10, 2, 1, '#55524a'); px(5, 11, S); break;
    case 'palm': px(6, 4, S); px(7, 4, S); px(6, 5, S); px(7, 5, S); px(8, 6, J); px(8, 7, J); break;
    case 'clap': px(fr ? 4 : 3, 9, S); px(fr ? 5 : 6, 9, S); break;
    case 'drum': px(1, fr ? 8 : 10, S); px(8, fr ? 10 : 8, S); break;
    case 'wrench': px(8, 10, S); rect(c, L + 9, top + 6 + fr, 1, 4, '#9aa0aa'); px(8, 6 + fr, '#9aa0aa'); break;
    case 'thumb': px(8, 9, S); px(8, 8, S); break;
  }
  // head
  const mask = HAIR[a.hair] || HAIR.bob; const bald = a.hair === 'mohawk' || a.hair === 'buzz';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 10; j++) { const ch = mask[i][j]; if (ch === '.') continue; let k = col(ch); if (back && (ch === 'S' || ch === 's')) k = bald ? pal.s : (i < 7 ? pal.H : pal.s); if (k) px(j, i, k); }
  if (a.hair === 'long') { px(1, 8, pal.H); px(8, 8, pal.H); }
  if (a.acc === 'phones') { for (let j = 2; j < 8; j++) px(j, 0, '#2b2b35'); [3, 4, 5].forEach((i) => { px(1, i, pal.A); px(8, i, pal.A); }); }
  if (back) return;
  // face
  const lk = o.look || 0, e1 = 3 + lk, e2 = 6 + lk, ex = o.expr || 'n';
  if (a.acc === 'visor' && ex !== 'love') { for (let j = 2; j < 8; j++) px(j, 4, pal.A); px(2 + ((Math.floor(T * 3) + a.phase) % 6 | 0), 4, '#f4f2ea'); }
  else if (ex === 'blink' || ex === 'focus') { px(e1, 5, EYE); px(e2, 5, EYE); if (ex === 'focus') { px(e1, 3, pal.h); px(e2, 3, pal.h); } }
  else if (ex === 'happy' || ex === 'grin' || ex === 'proud') { [e1, e2].forEach((e) => { px(e - 1, 5, EYE); px(e, 4, EYE); px(e + 1, 5, EYE); }); }
  else if (ex === 'sleepy') { px(e1 - 1, 5, EYE); px(e1, 5, EYE); px(e2, 5, EYE); px(e2 + 1, 5, EYE); }
  else if (ex === 'surp') { px(e1, 3, EYE); px(e1, 4, EYE); px(e2, 3, EYE); px(e2, 4, EYE); }
  else if (ex === 'sad') { px(e1, 5, EYE); px(e1, 6, EYE); px(e2, 5, EYE); px(e2, 6, EYE); px(e1 + 1, 3, pal.h); px(e2 - 1, 3, pal.h); }
  else if (ex === 'love') { [e1, e2].forEach((e) => { px(e, 4, '#ff4f9a'); px(e, 5, '#ff4f9a'); }); }
  else { px(e1, 4, EYE); px(e1, 5, EYE); px(e2, 4, EYE); px(e2, 5, EYE); }
  if (a.acc === 'glasses') { px(2, 4, '#d6dae4'); px(4, 4, '#d6dae4'); px(5, 4, '#d6dae4'); px(7, 4, '#d6dae4'); }
  const mx = 4 + (lk > 0 ? 1 : 0);
  if (o.talk || ex === 'surp') { px(mx, 6, MOUTH); px(mx + 1, 6, MOUTH); px(mx, 7, MOUTH); px(mx + 1, 7, MOUTH); }
  else if (ex === 'grin') { px(3, 7, MOUTH); px(4, 7, '#f4f2ea'); px(5, 7, '#f4f2ea'); px(6, 7, MOUTH); }
  else if (ex === 'happy' || ex === 'love' || ex === 'proud') { px(3, 6, MOUTH); px(4, 7, MOUTH); px(5, 7, MOUTH); px(6, 6, MOUTH); }
  else if (ex === 'sleepy') px(5, 7, MOUTH);
  else if (ex === 'sad') { px(4, 7, MOUTH); px(5, 7, MOUTH); px(3, 7, pal.s); px(6, 7, pal.s); }
  else { px(mx, 7, MOUTH); if (ex !== 'focus') px(mx + 1, 7, MOUTH); }
  if (o.blush || ex === 'love') { c.globalAlpha = 0.7; px(2, 6, '#ff7fa8'); px(7, 6, '#ff7fa8'); c.globalAlpha = 1; }
  if (a.acc === 'earring') px(8, 7, '#ffe14d');
  if (a.acc === 'freckles') { px(3, 6, pal.s); px(6, 6, pal.s); }
}
function drawItem(c, k, x, fy, dy) {
  const L = Math.round(x) - 5, top = Math.round(fy) - 16 + (dy || 0);
  if (k === 'reel') { rect(c, L + 2, top + 8, 6, 5, '#2a2a33'); rect(c, L + 3, top + 7, 4, 7, '#2a2a33'); rect(c, L + 4, top + 9, 2, 2, '#cfd5bd'); rect(c, L + 3, top + 9, 1, 1, '#9be8c0'); rect(c, L + 6, top + 11, 1, 1, '#9be8c0'); }
  else if (k === 'box') { rect(c, L + 2, top + 8, 6, 5, '#b08a5a'); rect(c, L + 2, top + 8, 6, 1, '#d0aa72'); rect(c, L + 4, top + 8, 2, 5, '#8a6a42'); }
  else if (k === 'popcorn') { rect(c, L + 3, top + 9, 4, 4, '#e8e4dc'); rect(c, L + 4, top + 9, 1, 4, '#d0405a'); rect(c, L + 3, top + 8, 4, 1, '#ffe9a8'); }
  else if (k === 'paper') { rect(c, L + 6, top + 9, 3, 3, '#e8e4dc'); }
}
function drawCat(c, a, x, fy, o) {
  const L = Math.round(x) - 5, top = Math.round(fy) - 7, f = o.face < 0, B = a.fur || '#c9ced8', D = shadeOf(B, 0.65), E = '#2de2e6';
  const p = (cx, cy, k) => { c.fillStyle = k; c.fillRect(L + (f ? 9 - cx : cx), top + cy, 1, 1); };
  if (o.pose === 'sleep') {
    ['..........', '..........', '..........', '...BBBBB..', '..BBDBBBB.', '.BBBBBBBBB', '.DDBBBBBB.'].forEach((r, i) => [...r].forEach((ch, j) => { if (ch !== '.') p(j, i, ch === 'B' ? B : D); }));
    p(7, 3, B); p(8, 3, B); p(8, 2, B); p(6, 2, B); return;
  }
  const rows = ['.......B.B', 'B......BBB', 'B......BEB', '.BBBBBBBBB', '..BDBDBBB.', o.pose === 'w1' ? '..B.B..B.B' : o.pose === 'w2' ? '...B.BB..B' : '..B.B..B.B'];
  const yo = o.pose === 'sit' ? 1 : 0;
  rows.forEach((r, i) => [...r].forEach((ch, j) => { if (ch === '.') return; p(j, i + 1 + yo, ch === 'B' ? B : ch === 'D' ? D : ch === 'E' ? (o.blink ? B : E) : B); }));
  p(8, 0 + yo, '#9aa0aa');
  if (o.dangle) { p(3, 7, B); p(5, 7, B); }
}
// emote / mood icons, 5x5
const ICONS = {
  '!': ['..X..', '..X..', '..X..', '.....', '..X..'], '?': ['.XXX.', '...X.', '..X..', '.....', '..X..'], heart: ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'],
  note: ['..XX.', '..X.X', '..X..', 'XXX..', 'XX...'], zzz: ['XXXX.', '..X..', '.X...', 'XXXX.', '.....'], sweat: ['..X..', '.XX..', 'XXX..', 'XXX..', '.X...'],
  spark: ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'], cup: ['.X.X.', '.....', 'XXXX.', 'XXX.X', 'XXX..'], wrench: ['X..X.', 'XXXX.', '.XX..', '.XX..', '.XX..'],
  check: ['....X', '...X.', 'X.X..', '.X...', '.....'], film: ['XXXXX', 'X.X.X', 'XXXXX', 'X.X.X', 'XXXXX'], focus: ['XXXXX', 'X...X', 'X.X.X', 'X...X', 'XXXXX'],
  dots: ['.....', '.....', 'X.X.X', '.....', '.....'], up: ['..X..', '.XXX.', 'X.X.X', '..X..', '..X..'], fail: ['X...X', '.X.X.', '..X..', '.X.X.', 'X...X'], star: ['..X..', 'XXXXX', '.XXX.', '.X.X.', 'X...X'], person: ['.XXX.', '.XXX.', '..X..', 'XXXXX', '.X.X.']
};
const ICOL = { '!': '#14130f', '?': '#14130f', heart: '#ff4f9a', note: '#8a6aff', zzz: '#4a7ad8', sweat: '#2ab8d8', spark: '#c89a00', cup: '#6a4a36', wrench: '#55606a', check: '#2a7a3a', film: '#2a2a33', focus: '#3a4050', dots: '#14130f', up: '#2a7a3a', fail: '#c0306a', star: '#c89a00', person: '#3a4050' };
function drawIcon(c, k, x, y, col) { const m = ICONS[k]; if (!m) return; c.fillStyle = col || ICOL[k]; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (m[i][j] === 'X') c.fillRect(x + j, y + i, 1, 1); }
const ICON_URL = {};
for (const k of Object.keys(ICONS)) { const cn = document.createElement('canvas'); cn.width = 7; cn.height = 7; const c2 = cn.getContext('2d'); drawIcon(c2, k, 1, 1, k === '!' || k === '?' || k === 'dots' ? '#eef1e4' : k === 'focus' || k === 'person' ? '#cfd5bd' : k === 'film' ? '#cfd5bd' : k === 'wrench' ? '#b8c0c8' : k === 'zzz' ? '#8ab0ff' : k === 'check' || k === 'up' ? '#9be8a0' : k === 'cup' ? '#d0a070' : ICOL[k]); ICON_URL[k] = cn.toDataURL(); }
const iconImg = (k, alt) => '<img src="' + ICON_URL[k] + '" alt="' + esc(alt || '') + '">';

// ------------------------------------------------------------------------- the crew (original characters)
const P0 = '#1a1b24';
const CREW = [
  { id: 'rook', name: 'Rook', role: 'research', hair: 'mohawk', acc: 'earring', pal: { H: '#2de2e6', h: '#168a8e', S: '#e8b894', s: '#b98462', J: '#2a2f4a', j: '#1b1f34', P: P0, A: '#ffe14d' }, pitch: 520, quirk: 'window', friend: 'vex', lv: 4, xp: 12, shipped: 31,
    persona: 'Curious. Falls down rabbit holes and comes back with gold.', likes: 'Rainy nights, outlier charts',
    L: { poke: ['Hm? Oh, hey.', 'Found something weird. Later.', 'Yes?'], pet: ['Heh.', 'Okay, that is nice.'], coffee: ['Research fuel. Thanks.'], cheer: ['For me? Ha. Thanks.'], work: ['Reading the release note.', 'Three risky areas in this diff.', 'Crash log says low memory.'], done: ['Brief is clear.'], idle: ['Look at that rain.', 'One more rabbit hole.'], up: ['Whoa! Put me down!'], drop: ['...I meant to come here.'], tired: ['Head is full. Short break.'] } },
  { id: 'vex', name: 'Vex', role: 'script', hair: 'bob', acc: '', pal: { H: '#ff4fb0', h: '#a8286e', S: '#f2c9a8', s: '#c99878', J: '#1f1d2a', j: '#14131c', P: '#24222e', A: '#9b5cff' }, pitch: 660, quirk: 'toss', friend: 'rook', lv: 5, xp: 40, shipped: 34,
    persona: 'Dramatic. Rewrites a test case five times, and the fifth one is always better.', likes: 'Edge cases, a good cliffhanger',
    L: { poke: ['Shh. The hook is coming.', 'Do you mind? Genius at work.'], pet: ['Fine. Keep going.'], coffee: ['Ah. Inspiration in a cup.'], cheer: ['Finally, some respect.'], work: ['Boundary values first.', 'Negative cases. My favourite.', 'What if the network drops here?'], done: ['Test cases are done. Twelve of them.'], idle: ['Draft nine. Into the bin.'], up: ['How DARE you.'], drop: ['I will allow it.'], tired: ['My words are tired.'] } },
  { id: 'kai', name: 'Kai', role: 'voice', hair: 'long', acc: 'phones', pal: { H: '#d8d4ff', h: '#968ed6', S: '#a86a48', s: '#7c4a30', J: '#3b1f5c', j: '#291444', P: P0, A: '#ff4fb0' }, pitch: 380, quirk: 'hum', friend: 'tess', lv: 4, xp: 30, shipped: 29,
    persona: 'Calm. Hums between repro runs and never raises their voice, unless the bug asks.', likes: 'Warm tea, a clean second repro',
    L: { poke: ['Mm? Hi.', 'Quiet on set, please.'], pet: ['Mmm. Nice.'], coffee: ['Warm. Good for the voice.'], cheer: ['Aw. Thanks, friend.'], work: ['Repro attempt two.', 'Got it on 4 of 5 runs.', 'Once more, slower.'], done: ['Reproduced. Steps written.'], idle: ['La la laaa.', 'Mi mi mi mi.'], up: ['Oh! Hello up here.'], drop: ['Smooth landing.'], tired: ['Voice needs a rest.'] } },
  { id: 'tess', name: 'Tess', role: 'sound', hair: 'pony', acc: 'phones', pal: { H: '#ff5a5a', h: '#a02a2a', S: '#c88a64', s: '#99643f', J: '#e2e2ec', j: '#a6a6b8', P: '#2a2a3a', A: '#2de2e6' }, pitch: 720, quirk: 'drums', friend: 'kai', lv: 3, xp: 44, shipped: 27,
    persona: 'Loud. Big headphones, bigger opinions about log levels.', likes: 'A stack trace you can read',
    L: { poke: ['WHAT? Oh, hi!', 'Did you hear that kick?'], pet: ['Ha! Okay okay.'], coffee: ['Yes. Caffeine. Bass.'], cheer: ['LET US GO!'], work: ['Logcat is LOUD.', 'Found the stack trace.', 'Two grant calls. Same txn!'], done: ['Logs attached. Trimmed.'], idle: ['Ba-dum tss.'], up: ['WHEEE!'], drop: ['Again! Again!'], tired: ['Ears need a break.'] } },
  { id: 'moss', name: 'Moss', role: 'image', hair: 'curly', acc: 'freckles', pal: { H: '#7fd6a8', h: '#3a8a64', S: '#7a4a34', s: '#583322', J: '#2e3a2e', j: '#1e281e', P: P0, A: '#ff8fd0' }, pitch: 460, quirk: 'doodle', friend: 'pix', lv: 3, xp: 20, shipped: 25,
    persona: 'Quiet. Doodles on everything, including the whiteboard you just cleaned.', likes: 'Fog, neon in puddles',
    L: { poke: ['Oh. Hi.', '...'], pet: ['(happy noise)'], coffee: ['Thank you.'], cheer: ['Oh! Thank you.'], work: ['Recording the screen.', 'Capturing the network call.', 'Cropping the screenshot.'], done: ['Evidence is ready.'], idle: ['(draws a cat)'], up: ['Eep!'], drop: ['Okay. Okay.'], tired: ['Hand is cramping.'] } },
  { id: 'mara', name: 'Mara', role: 'build', hair: 'buzz', acc: 'visor', cyber: true, pal: { H: '#9b5cff', h: '#6432bd', S: '#d9a27c', s: '#a87452', J: '#ff7a1a', j: '#b0520f', P: '#2a2230', A: '#2de2e6' }, pitch: 420, quirk: 'tinker', friend: 'juno', lv: 6, xp: 10, shipped: 40,
    persona: 'Tinkerer. Fixes things before they break, and some things after.', likes: 'Clean rigs, loud fans',
    L: { poke: ['Busy. What is up?', 'Do not touch the wires.'], pet: ['Heh. Not a cat.'], coffee: ['Thanks. Running on fumes.'], cheer: ['Team effort.'], work: ['Pixel 7 passed.', 'Old Android next.', 'Flashing the test build.'], done: ['Devices done. Off to regression.'], idle: ['Who broke the drone? Me. I did.'], up: ['Hey! Hands off the engineer.'], drop: ['Fine. I will walk.'], tired: ['Need ten minutes.'], fix: ['On it.', 'Got it. Running again.'] } },
  { id: 'juno', name: 'Juno', role: 'build', hair: 'buns', acc: '', pal: { H: '#3a7bff', h: '#2050b0', S: '#f0c49c', s: '#c4946e', J: '#173a3a', j: '#0e2626', P: P0, A: '#ff4fb0' }, pitch: 600, quirk: 'arcade', friend: 'mara', lv: 4, xp: 55, shipped: 33,
    persona: 'Competitive. Holds the arcade high score and will tell you about it.', likes: 'Speedruns, winning',
    L: { poke: ['Hi! Watch this.', 'Bet I build faster than Mara.'], pet: ['Hehe.'], coffee: ['Fuel for the win.'], cheer: ['Yesss!'], work: ['Speedrun this device matrix.', 'iPhone: done.', 'Easy.'], done: ['Done! Beat that.'], idle: ['New high score!', 'One more round.'], up: ['Higher!'], drop: ['Ten out of ten.'], tired: ['Low battery.'], fix: ['I got it!', 'Fixed. Running again.'] } },
  { id: 'pix', name: 'Pix', role: 'check', hair: 'spiky', acc: 'glasses', pal: { H: '#e8e8f0', h: '#9a9aaa', S: '#f2c9a8', s: '#c99878', J: '#26382c', j: '#18261d', P: P0, A: '#2de2e6' }, pitch: 560, quirk: 'frame', friend: 'moss', lv: 5, xp: 5, shipped: 38,
    persona: 'Perfectionist. Notices everything. Has opinions about your kerning.', likes: 'Straight lines, frame 1 to the last frame',
    L: { poke: ['Your cursor is 2 pixels off.', 'Yes?'], pet: ['...Acceptable.'], coffee: ['Exactly the right temperature.'], cheer: ['Noted. Thank you.'], work: ['Step 3 is vague. Fixing.', 'Severity looks too high.', 'Duplicate? No. Clean.'], done: ['Draft checked. A human signs it off.'], idle: ['That frame is crooked.'], up: ['Unacceptable!'], drop: ['Landing: 6 out of 10.'], tired: ['Seeing double. Break.'] } },
  { id: 'ash', name: 'Ash', role: 'publish', hair: 'beanie', acc: '', pal: { H: '#c9ced8', h: '#868c9c', S: '#6a3f2c', s: '#4c2a1c', J: '#18181f', j: '#0e0e14', P: '#22222c', A: '#5a2a8a' }, pitch: 340, quirk: 'nap', friend: 'patch', lv: 4, xp: 18, shipped: 36,
    persona: 'Night owl. Naps anywhere, wakes up for a launch.', likes: 'Upload bars at 99%, Patch the cat',
    L: { poke: ['Zz... huh? I am up.', 'Five more minutes.'], pet: ['Mm.'], coffee: ['Oh, you are a hero.'], cheer: ['Oh, hey. Thanks.'], work: ['Title, check. Severity, check.', 'Linking the evidence.', 'Filing to the tracker.'], done: ['Filed. Ticket is in.'], idle: ['Zzz.'], up: ['Mmh? Where am I?'], drop: ['Nap here then.'], tired: ['Nap time.'] } }
];
const HIRES = [
  { name: 'Lux', hair: 'bob', pal: { H: '#ffcf7a', h: '#b8902a', S: '#e8b894', s: '#b98462', J: '#3a2a5a', j: '#2a1c44', P: P0, A: '#2de2e6' }, persona: 'Brand new. Takes notes on everything.' },
  { name: 'Echo', hair: 'spiky', pal: { H: '#ff8a2a', h: '#b0520f', S: '#c88a64', s: '#99643f', J: '#203040', j: '#142030', P: P0, A: '#ff4fb0' }, persona: 'Brand new. Repeats your last instruction back, to be sure.' },
  { name: 'Wren', hair: 'pony', pal: { H: '#c6bfff', h: '#7a70c0', S: '#f2c9a8', s: '#c99878', J: '#4a1f2a', j: '#30141c', P: P0, A: '#9be8c0' }, persona: 'Brand new. Small, fast, unbothered.' },
  { name: 'Sol', hair: 'curly', pal: { H: '#2a1a14', h: '#140c08', S: '#7a4a34', s: '#583322', J: '#e2e2ec', j: '#a6a6b8', P: '#2a2a3a', A: '#ffe14d' }, persona: 'Brand new. Cheerful before coffee. Suspicious.' },
  { name: 'Nyx', hair: 'long', pal: { H: '#3a2a6a', h: '#20163e', S: '#e8d0c0', s: '#b8a090', J: '#141414', j: '#0a0a0a', P: P0, A: '#ff4fb0' }, persona: 'Brand new. Prefers the dark mode of everything.' },
  { name: 'Koda', hair: 'buzz', pal: { H: '#d8d4c8', h: '#9a968a', S: '#a86a48', s: '#7c4a30', J: '#2a4a3a', j: '#1a3026', P: P0, A: '#2de2e6' }, persona: 'Brand new. Already rearranged the desk.' }
];
const ROLES = {
  research: { label: 'Triage', verb: 'reading the brief for', short: 'briefing', icon: 'focus' }, script: { label: 'Test designer', verb: 'writing test cases for', short: 'designing', icon: 'focus' },
  voice: { label: 'Repro', verb: 'reproducing', short: 'repro', icon: 'note' }, sound: { label: 'Logs', verb: 'reading the logs of', short: 'logs', icon: 'note' },
  image: { label: 'Evidence', verb: 'capturing evidence for', short: 'capturing', icon: 'focus' }, build: { label: 'Device lab', verb: 'running devices for', short: 'devices', icon: 'wrench' },
  check: { label: 'Checker', verb: 'checking', short: 'checking', icon: 'check' }, publish: { label: 'Reporter', verb: 'filing', short: 'filing', icon: 'up' }
};
const CHAT = ['Saw the crash spike?', 'The reconnect one is nasty.', 'Human review first.', 'Repro on 4 of 5. Agreed.', 'Fix lands tonight?', 'Who took the last oat milk?', 'Rain again.', 'Did you see the new skill?'];
const PAIR_CHAT = { 'drums|hum': ['Those logs are clean.', 'Your second repro was better.'], 'arcade|tinker': ['Race you to regression.', 'You owe me a rematch.'], 'toss|window': ['The data says boundary bug.', 'The data has no soul.'], 'doodle|frame': ['Nice capture.', '...Thanks.'] };

// ------------------------------------------------------------------------- every user gets their own crew: personality x look x name, from a saved seed
const ARCH = {}; const ROLE_LINES = {};
const ARCH_TEXT = {
  window: ['Curious. Falls down rabbit holes and comes back with gold.', 'Rainy nights, rabbit holes'],
  toss: ['Dramatic. Redoes everything five times, and the fifth one is always better.', 'Big entrances, a good cliffhanger'],
  hum: ['Calm. Hums between tasks and never raises their voice.', 'Warm tea, quiet rooms'],
  drums: ['Loud. Big headphones, bigger opinions.', 'A kick drum you can feel'],
  doodle: ['Quiet. Doodles on everything, including the whiteboard you just cleaned.', 'Fog, neon in puddles'],
  tinker: ['Tinkerer. Fixes things before they break, and some things after.', 'Clean rigs, loud fans'],
  arcade: ['Competitive. Holds the arcade high score and will tell you about it.', 'Speedruns, winning'],
  frame: ['Perfectionist. Notices everything. Has opinions about your kerning.', 'Straight lines'],
  nap: ['Night owl. Naps anywhere, wakes up for a launch.', 'Couches, the base cat']
};
CREW.forEach((d) => {
  const L = Object.assign({}, d.L); const work = L.work, done = L.done, fix = L.fix; delete L.work; delete L.done; delete L.fix;
  ARCH[d.quirk] = { persona: ARCH_TEXT[d.quirk][0], likes: ARCH_TEXT[d.quirk][1], L };
  const rl = ROLE_LINES[d.role] || (ROLE_LINES[d.role] = { work: [], done: [], fix: [] }); rl.work.push(...work); rl.done.push(...done); if (fix) rl.fix.push(...fix);
});
ARCH.toss.L.poke = ['Shh. Genius at work.', 'Do you mind? I am in the zone.'];
const NAMES = ['Rook', 'Vex', 'Kai', 'Tess', 'Moss', 'Mara', 'Juno', 'Pix', 'Ash', 'Lux', 'Echo', 'Wren', 'Sol', 'Nyx', 'Koda', 'Zed', 'Rin', 'Cass', 'Taz', 'Ivy', 'Dex', 'Onyx', 'Fen', 'Sable', 'Quill', 'Bo', 'Jett', 'Remy', 'Nova', 'Kit', 'Lumi', 'Hex', 'Pip', 'Mako', 'Yuki', 'Ozzy', 'Bex', 'Lark', 'Tovi', 'Ren'];
const CAT_NAMES = ['Patch', 'Mochi', 'Byte', 'Bolt', 'Nori', 'Pixel', 'Widget', 'Gizmo'];
const HAIR_COLS = ['#2de2e6', '#ff4fb0', '#d8d4ff', '#ff5a5a', '#7fd68a', '#9b5cff', '#3a7bff', '#e8e8f0', '#c9ced8', '#ffcf7a', '#ff8a2a', '#2a1a14', '#3a2a6a', '#6a3a2a', '#14141a'];
const SKIN_COLS = ['#f2c9a8', '#e8b894', '#d9a27c', '#c88a64', '#a86a48', '#7a4a34', '#6a3f2c', '#e8d0c0'];
const JACKET_COLS = ['#1f1d2a', '#2a2f4a', '#3b1f5c', '#e2e2ec', '#2e3a2e', '#ff7a1a', '#173a3a', '#26382c', '#18181f', '#5a1a2a', '#3a2a5a', '#203040'];
const ACC_LIST = ['', '', '', 'phones', 'glasses', 'visor', 'earring', 'freckles', 'scarf'];
const ACCENT_COLS = ['#2de2e6', '#ff4fb0', '#9b5cff', '#ffe14d', '#9be8c0', '#ff8fd0'];
const FUR_COLS = ['#c9ced8', '#e8b070', '#5a5a66', '#f0eee6', '#b07a50'];
const shadeOf = (hex, k) => '#' + hex.slice(1).match(/../g).map((h) => Math.max(0, Math.round(parseInt(h, 16) * (k || 0.62))).toString(16).padStart(2, '0')).join('');
function rng(seedN) { let s = (seedN >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rpick = (r, arr) => arr[Math.floor(r() * arr.length)];
function shuffle(arr, r) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
function palFrom(H, S, J, P, Ac) { return { H, h: shadeOf(H), S, s: shadeOf(S, 0.8), J, j: shadeOf(J), P: P || '#1a1b24', A: Ac }; }
function genLook(r) {
  const J = rpick(r, JACKET_COLS);
  return { hair: rpick(r, Object.keys(HAIR)), acc: rpick(r, ACC_LIST), cyber: r() < 0.15, pal: palFrom(rpick(r, HAIR_COLS), rpick(r, SKIN_COLS), J, r() < 0.7 ? '#1a1b24' : shadeOf(J, 0.5), rpick(r, ACCENT_COLS)) };
}
const CREW_ROLES = ['research', 'script', 'voice', 'sound', 'image', 'build', 'build', 'check', 'publish'];
function genCrew(seedN) {
  const r = rng(seedN), quirks = shuffle(Object.keys(ARCH), r), names = shuffle(NAMES.slice(), r);
  const defs = CREW_ROLES.map((role, i) => Object.assign({ id: 'w' + (i + 1), name: names[i], role, quirk: quirks[i % quirks.length], pitch: 340 + Math.floor(r() * 400), lv: OPT.live ? 1 : 2 + Math.floor(r() * 5), xp: OPT.live ? 0 : Math.floor(r() * 30), shipped: OPT.live ? 0 : 14 + Math.floor(r() * 30) }, genLook(r)));
  const ids = shuffle(defs.map((d) => d.id), r);
  for (let i = 0; i + 1 < ids.length; i += 2) { defs.find((d) => d.id === ids[i]).friend = ids[i + 1]; defs.find((d) => d.id === ids[i + 1]).friend = ids[i]; }
  defs.forEach((d) => { if (!d.friend) d.friend = 'patch'; });
  return { seed: seedN, defs, cat: { name: rpick(r, CAT_NAMES), fur: rpick(r, FUR_COLS) } };
}
function withLines(d) { const ar = ARCH[d.quirk] || ARCH.window; return Object.assign({ persona: ar.persona, likes: ar.likes }, d, { L: Object.assign({}, ar.L, ROLE_LINES[d.role] || {}) }); }
function genHire(role) {
  const q = pick(Object.keys(ARCH)), used = new Set(actors.map((a) => a.name)), free = NAMES.filter((n) => !used.has(n));
  return withLines(Object.assign({ name: free.length ? pick(free) : 'Crew ' + (actors.length + 1), role, quirk: q, persona: 'Brand new. ' + ARCH[q].persona, likes: 'Still finding out', pitch: 340 + Math.floor(rand() * 400), lv: 1, xp: 0, shipped: 0, isHire: true, friend: null }, genLook(Math.random)));
}
const catA = () => actors.find((a) => a.kind === 'cat');
const byRole = (r) => crew().find((a) => a.role === r && !a.isHire);


// ------------------------------------------------------------------------- places: desks, workplaces, spots
const DESKS = [];
const WORK = { research: [], script: [], voice: [], sound: [], image: [], build: [], check: [], publish: [] };
function desk(room, x0, role) { const r = RM[room]; const d = { room, f: r.f, x0, role, owner: null }; d.seat = { room, f: r.f, x: x0 + 20, sit: 'desk', look: -1, occ: null, desk: d }; DESKS.push(d); WORK[role].push(d.seat); return d; }
const sp = (room, x, o) => Object.assign({ room, f: RM[room].f, x, occ: null, look: 0 }, o || {});
desk('research', 150, 'research'); desk('research', 192, 'research');
desk('writers', 372, 'script'); desk('writers', 420, 'script');
WORK.voice.push(sp('voice', 98, { mic: true, look: -1 }));
desk('voice', 136, 'sound'); desk('voice', 180, 'voice');
desk('image', 386, 'image'); desk('image', 412, 'image');
desk('build', 66, 'build'); desk('build', 130, 'build'); desk('build', 194, 'build'); desk('build', 258, 'build');
desk('screening', 486, 'check'); desk('screening', 446, 'check');
desk('roof', 382, 'publish'); desk('roof', 410, 'publish');
const SP = {
  coffee: [sp('lounge', 80, { look: -1 }), sp('lounge', 94, { look: -1 })],
  arcade: [sp('lounge', 127, { back: true })], doodle: [sp('lounge', 180, { back: true })], frame: [sp('lounge', 236, { back: true })],
  couch: [sp('lounge', 230, { sit: 'couch' }), sp('lounge', 248, { sit: 'couch' }), sp('lounge', 266, { sit: 'couch' })],
  window: [sp('lounge', 300, { back: true }), sp('research', 252, { back: true }), sp('core', 270, { back: true }), sp('core', 284, { back: true })],
  chat: [[sp('lounge', 150, { look: 1 }), sp('lounge', 162, { look: -1 })], [sp('core', 128, { look: 1 }), sp('core', 140, { look: -1 })], [sp('roof', 120, { look: 1 }), sp('roof', 132, { look: -1 })]],
  roof: [sp('roof', 160, { back: true }), sp('roof', 300, { back: true }), sp('roof', 230, { back: true })],
  vault: [sp('vault', 380, { back: true }), sp('vault', 420, { back: true })],
  bench: [sp('engines', 405, {})], toss: [sp('writers', 474, { look: 1 })], pace: [sp('writers', 310, {})],
  seats: [sp('screening', 360, { sit: 'seat', back: true }), sp('screening', 384, { sit: 'seat', back: true }), sp('screening', 408, { sit: 'seat', back: true }), sp('screening', 432, { sit: 'seat', back: true })],
  tray: sp('render', 492, { look: 1 }), fix: [sp('render', 359, { back: true }), sp('render', 415, { back: true }), sp('render', 443, { back: true })],
  askRoof: sp('roof', 336, {}), entry: sp('engines', 70, {}),
  catbed: sp('lounge', 297, { cat: 'sleep' }), catRack: sp('render', 387, { cat: 'sleep', perch: -40 }), catWin: sp('core', 262, { cat: 'sit' }), catRoof: sp('roof', 250, { cat: 'sit' })
};
const freeOf = (list) => { const f = list.filter((s) => !s.occ); return f.length ? pick(f) : null; };

// ------------------------------------------------------------------------- actors
const actors = []; const A = {};
let hires = 0;
function makeActor(def, at) {
  const a = Object.assign({ acc: '', cyber: false, pal: {} }, def);
  Object.assign(a, { kind: def.kind || 'crew', f: at ? at.f : 5, x: at ? at.x : 100, state: 'idle', act: 'idle', steps: [], timer: R(0.5, 3), face: 1, spot: null, dest: null,
    task: null, item: null, energy: R(55, 92), spark: R(55, 75), stress: 0, mem: def.mem || [], phase: rand() * 10, blinkAt: R(1, 4), exprO: null, emote: null, bub: null,
    stats: Object.assign({ coffee: 0, pets: 0, pickups: 0, cheers: 0, naps: 0, tosses: 0, misses: 0, fixes: 0, frames: 0, doodles: 0, hiscores: 0, tinkers: 0, windows: 0, songs: 0, solos: 0 }, def.stats || {}), py: 0, vy: 0, jumpT: 0, cheerUntil: 0, heldSince: 0, hoverUntil: 0, waitAsk: null, compact: false, fixJob: null, cupUntil: 0, touched: 0 });
  if (a.kind === 'crew') { a.home = (WORK[a.role] || []).find((s) => !s.owner); if (a.home) a.home.owner = a; a.lv = a.lv || 1; a.xp = a.xp || 0; a.shipped = a.shipped || 0; }
  actors.push(a); A[a.id] = a; makeTag(a); return a;
}
const crew = () => actors.filter((a) => a.kind === 'crew');
function actorY(a) {
  if (a.state === 'ride') return lift.y;
  if (a.state === 'held' || a.state === 'fall') return a.py;
  let y = FL[a.f].feet;
  if (a.state === 'at' && a.spot && a.spot.perch) y += a.spot.perch;
  return y;
}
function release(a) { if (a.dest && a.dest.occ === a) a.dest.occ = null; if (a.spot && a.spot.occ === a) a.spot.occ = null; a.spot = null; a.dest = null; }
function goTo(a, spot, act) {
  if (a.state === 'held' || a.state === 'fall' || a.state === 'land') return true;
  release(a); a.dest = spot; a.destAct = act; spot.occ = a; a.steps = [];
  if (a.state === 'ride' || a.state === 'waitlift') {
    // already in the lift system: change where they get off
    const r = lift.riders.find((q) => q.a === a) || lift.wait.find((q) => q.a === a); if (r) r.to = spot.f;
    a.steps = [{ k: 'walk', x: spot.x }]; if (r && r.from === spot.f && a.state === 'waitlift') { leaveLiftQueues(a); a.state = 'move'; } return true;
  }
  if (spot.f !== a.f) { a.steps.push({ k: 'walk', x: DOOR + 3 }); a.steps.push({ k: 'lift', to: spot.f }); }
  a.steps.push({ k: 'walk', x: spot.x }); a.state = 'move'; a.act = 'travel'; return true;
}
function wander(a) { const r = roomAt(a.f, a.x); const x = clamp(Math.round(R(r.x0 + 8, r.x1 - 8)), XMIN, XMAX); goTo(a, sp(r.id, x, {}), 'wander'); }
const say = (a, text, s, force) => {
  if (!text) return;
  if (!force && actors.filter((b) => b.bub && b.bub.until > T).length >= 3) return;
  a.bub = { text, until: T + (s || 2.8) }; sfx.babble(a.pitch || 500, text);
};
const line = (a, k) => (a.L && a.L[k] ? pick(a.L[k]) : null);
const emote = (a, k, s) => { a.emote = { k, until: T + (s || 2) }; };
const expr = (a, e, s) => { a.exprO = { e, until: T + (s || 1.5) }; };
function remember(a, text) { if (a.kind !== 'crew' || a.mem.slice(0, 4).some((m) => m.text === text)) return; a.mem.unshift({ text, at: Date.now() }); a.mem = a.mem.slice(0, 6); }
function gainXP(a, n) {
  if (a.kind !== 'crew') return; a.xp += n; const need = 30 + a.lv * 15;
  if (a.xp >= need) { a.xp -= need; a.lv++; spawnText(a.x, actorY(a) - 22, 'LV ' + a.lv, '#ffe14d'); burst(a.x, actorY(a) - 10, 10, ['#ffe14d', '#f4f2ea']); emote(a, 'star', 2.5); expr(a, 'proud', 2.5); sfx.level(); log('crew', a.name + ' reached level ' + a.lv + '.'); remember(a, 'Reached level ' + a.lv + '.'); a.cardNew = true; ticker('star', 'Level up', a.name + ' hit level ' + a.lv); dirty.crew = true; if (cardFor === a) renderCard(a); }
}

// ------------------------------------------------------------------------- the lift (one cabin, picks up everyone waiting on a floor)
const lift = { y: FL[5].feet, f: 5, state: 'idle', dir: 1, t: 0, target: 5, riders: [], wait: [], did: false };
function liftStep(dt) {
  const L = lift;
  if (L.state === 'idle') {
    const stops = new Set([...L.riders.map((r) => r.to), ...L.wait.map((w) => w.from)]);
    if (!stops.size) return;
    if (stops.has(L.f)) { L.state = 'open'; L.t = 0; L.did = false; return; }
    let best = null; for (const s of stops) if ((s - L.f) * L.dir > 0 && (best === null || Math.abs(s - L.f) < Math.abs(best - L.f))) best = s;
    if (best === null) { L.dir = -L.dir; for (const s of stops) if (best === null || Math.abs(s - L.f) < Math.abs(best - L.f)) best = s; }
    L.target = best; L.dir = Math.sign(best - L.f) || 1; L.state = 'move';
  } else if (L.state === 'move') {
    const ty = FL[L.target].feet, v = 95 * dt;
    if (Math.abs(ty - L.y) <= v) { L.y = ty; L.f = L.target; L.state = 'open'; L.t = 0; L.did = false; sfx.ding(); } else L.y += Math.sign(ty - L.y) * v;
  } else if (L.state === 'open') {
    L.t += dt;
    if (!L.did && L.t > 0.25) {
      L.did = true;
      L.riders = L.riders.filter((r) => { if (r.to !== L.f) return true; const a = r.a; a.state = 'move'; a.f = L.f; a.x = DOOR + 2; return false; });
      L.wait = L.wait.filter((w) => { if (w.from !== L.f) return true; L.riders.push(w); w.a.state = 'ride'; return false; });
    }
    if (L.t > 0.85) L.state = 'idle';
  }
}
function leaveLiftQueues(a) { lift.wait = lift.wait.filter((w) => w.a !== a); }
function interrupt(a, t) {
  if (!a || a.state === 'held' || a.state === 'fall' || a.state === 'land') return;
  if (a.state === 'ride') { a.steps = []; release(a); a.destAct = 'idle'; return; }
  leaveLiftQueues(a); release(a); a.steps = []; a.state = 'idle'; a.act = 'idle'; a.timer = t || 0.3;
}
function removeActor(a) { release(a); leaveLiftQueues(a); if (a.home && a.home.owner === a) a.home.owner = null; const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); delete A[a.id]; a.tagEl.remove(); a.bubEl.remove(); if (sel === a) { sel = null; renderCard(null); } dirty.crew = true; }

// ------------------------------------------------------------------------- behaviour
function goWork(a) {
  if (a.fixJob) return goTo(a, freeOf(SP.fix) || SP.fix[0], 'fix');
  if (a.compact) return goTo(a, freeOf(SP.coffee) || SP.coffee[0], 'coffee');
  if (a.task && a.task.si === STAGE_I.check && a.item !== 'reel') return goTo(a, SP.tray, 'fetch');
  if (a.home) goTo(a, a.home, 'work');
}
function think(a) {
  if (a.kind === 'cat') return catThink(a);
  if (a.fixJob || a.task || a.compact) return goWork(a);
  if (a.waitAsk) return goTo(a, a.waitAsk.spot, 'wait');
  const opts = [];
  const add = (w, fn) => { if (w > 0) opts.push([w, fn]); };
  const q = a.quirk;
  if (a.isHire && !a.settled) { a.settled = true; return goTo(a, a.home, 'deskidle'); }
  add(q === 'window' ? 4 : 0.6, () => { const s = freeOf(SP.window); return s && goTo(a, s, 'window'); });
  add(q === 'toss' ? 4 : 0, () => { const s = freeOf(SP.toss); return s && goTo(a, s, 'toss'); });
  add(q === 'toss' ? 2 : 0, () => goTo(a, sp('writers', Math.round(R(296, 360)), {}), 'pace'));
  add(q === 'doodle' ? 4 : 0.3, () => { const s = freeOf(SP.doodle); return s && goTo(a, s, 'doodle'); });
  add(q === 'tinker' ? 4 : 0, () => { const s = freeOf(SP.bench); return s && goTo(a, s, 'tinker'); });
  add(q === 'arcade' ? 5 : 0.6, () => { const s = freeOf(SP.arcade); return s && goTo(a, s, 'arcade'); });
  add(q === 'frame' && frameTilt !== 0 ? 6 : 0, () => { const s = freeOf(SP.frame); return s && goTo(a, s, 'frame'); });
  add(q === 'nap' ? 5 : a.energy < 35 ? 2 : 0, () => { const s = freeOf(SP.couch); return s && goTo(a, s, 'nap'); });
  add(q === 'hum' || q === 'drums' ? 2 : 0, () => a.home && !a.home.occ ? goTo(a, a.home, 'deskidle') : false);
  add(a.energy < 60 ? 3 : 1, () => { const s = freeOf(SP.coffee); return s && goTo(a, s, 'coffee'); });
  add(2, () => { const s = freeOf(SP.couch); return s && goTo(a, s, 'couch'); });
  add(0.8, () => { const s = freeOf(SP.roof); return s && goTo(a, s, 'roofview'); });
  add(0.6, () => { const s = freeOf(SP.vault); return s && goTo(a, s, 'vault'); });
  const fr = A[a.friend];
  add(fr && fr.kind === 'crew' && !fr.task && fr.state === 'at' && fr.act !== 'chat' && !fr.waitAsk ? 4 : 0, () => {
    const pair = SP.chat.find((p) => !p[0].occ && !p[1].occ); if (!pair) return false;
    goTo(a, pair[0], 'chat'); goTo(fr, pair[1], 'chat'); a.chatWith = fr; fr.chatWith = a; return true;
  });
  add(1, () => wander(a));
  thinkPick(a, opts);
  if (a.state !== 'move' && a.state !== 'ride') wander(a);
}
function thinkPick(a, opts) { let r = rand() * opts.reduce((s, o) => s + o[0], 0); for (const o of opts) { r -= o[0]; if (r <= 0) return o[1](); } return false; }
function arrive(a) {
  a.state = 'at'; a.spot = a.dest; a.dest = null; a.act = a.destAct; a.face = 0; a.arrivedAt = T;
  const k = a.act;
  if (a.kind === 'cat') { a.timer = k === 'sleep' ? R(14, 26) : R(4, 9); return; }
  if (k === 'leave') { removeActor(a); return; }
  if ((k === 'work' || k === 'deskidle') && a.item === 'box') a.item = null;
  if (k === 'work') a.timer = R(8, 16);
  else if (k === 'coffee') { a.timer = a.compact ? 5 : R(5, 8); a.cupAt = T + 1.4; if (!a.compact && rand() < 0.5) say(a, line(a, 'coffee')); }
  else if (k === 'couch' || k === 'nap') a.timer = k === 'nap' ? R(18, 30) : R(10, 18);
  else if (k === 'arcade') a.timer = R(10, 16);
  else if (k === 'doodle') a.timer = R(5, 7);
  else if (k === 'window') { a.timer = R(8, 12); if (rand() < 0.4) say(a, a.quirk === 'window' ? line(a, 'idle') : pick(['Rain again.', 'Nice view.'])); }
  else if (k === 'frame') { a.timer = 2.5; }
  else if (k === 'chat') a.timer = R(9, 14);
  else if (k === 'toss') a.timer = 3.2;
  else if (k === 'tinker') a.timer = R(8, 12);
  else if (k === 'fetch') { a.timer = 0.7; }
  else if (k === 'fix') { a.timer = 3.6; say(a, line(a, 'fix') || 'On it.', 2, true); }
  else if (k === 'watch') { a.timer = R(9, 13); a.item = 'popcorn'; }
  else if (k === 'wait') { a.timer = 999; }
  else if (k === 'deskidle') a.timer = R(6, 12);
  else a.timer = R(2, 5);
}
function doAct(a, dt) {
  a.timer -= dt; const k = a.act;
  if (k === 'work') {
    if (a.compact || a.fixJob) return goWork(a);
    if (!a.task) { a.timer = 0; }
    else if (a.timer <= 0) { a.timer = R(12, 22); if (rand() < 0.35) say(a, line(a, 'work')); }
    if (a.task) return;
  }
  if (k === 'wait') { if (!a.waitAsk) a.timer = 0; else return; }
  if (k === 'chat' && a.chatWith && Math.floor(T / 2.8) !== a.lastTalk) {
    a.lastTalk = Math.floor(T / 2.8); const b = a.chatWith;
    if (b.act === 'chat' && b.state === 'at' && a.state === 'at' && a.lastTalk % 2 === (a.id < b.id ? 0 : 1)) { const key = [a.quirk, b.quirk].sort().join('|'); say(a, pick((PAIR_CHAT[key] || []).concat(CHAT)), 2.4); }
  }
  if (k === 'arcade' && rand() < dt * 0.05 && a.quirk === 'arcade') { hiScore += Math.floor(R(200, 900)); hiFlash = T + 2.5; a.stats.hiscores++; say(a, 'New high score!', 2.2, true); expr(a, 'grin', 2); cheerJump(a); }
  if (k === 'tinker' && !calm && rand() < dt * 2) burst(a.x + 6, actorY(a) - 8, 2, ['#ffe14d', '#ff8a2a']);
  if (k === 'nap' && !calm && rand() < dt * 0.8) spawn({ x: a.x + 3, y: actorY(a) - 14, vx: 3, vy: -6, life: 2, kind: 'z' });
  if ((k === 'deskidle' && a.quirk === 'hum') && !calm && rand() < dt * 0.9) spawn({ x: a.x + 3, y: actorY(a) - 14, vx: R(-3, 3), vy: -8, life: 1.6, kind: 'note' });
  if (a.timer > 0) return;
  // activity finished
  if (k === 'coffee') a.stats.coffee++;
  if (k === 'nap') a.stats.naps++;
  if (k === 'coffee') { a.energy = clamp(a.energy + (a.compact ? 85 : 35), 0, 100); if (a.compact) { a.compact = false; say(a, 'Fresh again.', 2, true); emote(a, 'spark', 1.5); log('crew', a.name + ' is back from the break with a fresh session.'); } }
  if (k === 'doodle') { a.stats.doodles++; doodles.push(Math.floor(rand() * DOODLES.length)); if (doodles.length > 24) doodles.shift(); say(a, line(a, 'idle') || 'There.', 2); save(); }
  if (k === 'frame') { a.stats.frames++; frameTilt = 0; say(a, 'There. Straight.', 2); expr(a, 'happy', 1.5); }
  if (k === 'tinker') a.stats.tinkers++;
  if (k === 'window') a.stats.windows++;
  if (k === 'deskidle' && a.quirk === 'hum') a.stats.songs++;
  if (k === 'deskidle' && a.quirk === 'drums') a.stats.solos++;
  if (k === 'toss') { const hit = rand() < 0.55; a.stats.tosses++; if (!hit) a.stats.misses++; paperToss(a, hit); }
  if (k === 'fetch') { a.item = 'reel'; trayReel = null; return goWork(a); }
  if (k === 'fix') return finishFix(a);
  if (k === 'watch') a.item = null;
  if (k === 'chat') a.chatWith = null;
  if (k === 'done') { a.item = null; }
  think(a);
}
function cheerJump(a) { a.jumpT = 0.35; a.cheerUntil = T + 1.2; }
function stepMove(a, dt) {
  const st = a.steps[0];
  if (!st) return arrive(a);
  if (st.k === 'walk') {
    const v = (a.kind === 'cat' ? 30 : a.task || a.fixJob ? 34 : 26) * dt, dx = st.x - a.x;
    if (Math.abs(dx) <= v) { a.x = st.x; a.steps.shift(); } else { a.x += Math.sign(dx) * v; a.face = Math.sign(dx); }
  } else if (st.k === 'lift') {
    a.steps.shift(); a.state = 'waitlift'; lift.wait.push({ a, from: a.f, to: st.to }); a.waitSince = T;
  }
}
function resume(a) { a.spot = null; a.item = a.item === 'reel' ? 'reel' : null; a.state = 'idle'; think(a); }
function updActor(a, dt) {
  const working = a.state === 'at' && a.act === 'work' && a.task;
  if (a.kind === 'crew') {
    a.energy = clamp(a.energy + dt * (working ? -0.42 : a.act === 'nap' ? 2 : a.act === 'couch' ? 0.8 : 0.12), 0, 100);
    a.spark += (60 - a.spark) * 0.004 * dt * 60 / 60; a.stress = Math.max(0, a.stress - 3 * dt);
    if (working && a.energy < 12 && !a.compact) { a.compact = true; say(a, line(a, 'tired'), 2.5, true); emote(a, 'zzz', 2); log('crew', a.name + "'s session memory is full: short break while it compacts."); }
  }
  if (a.jumpT > 0) a.jumpT = Math.max(0, a.jumpT - dt);
  if (a.state === 'held') return;
  if (a.state === 'fall') { a.vy += 520 * dt; a.py += a.vy * dt; const fy = FL[a.f].feet; if (a.py >= fy) { a.py = fy; a.state = 'land'; a.timer = 0.8; dust(a.x, fy); if (a.kind === 'crew') say(a, line(a, 'drop'), 2.2, true); sfx.land(); } return; }
  if (a.state === 'land') { a.timer -= dt; if (a.timer <= 0) resume(a); return; }
  if (a.state === 'ride' || a.state === 'waitlift') return;
  if (a.state === 'move') return stepMove(a, dt);
  if (a.state === 'at') return doAct(a, dt);
  if (a.state === 'idle') { a.timer -= dt; if (a.timer <= 0) think(a); }
}

// the cat: Patch, a small robot cat that sleeps on warm racks
function catThink(a) {
  const opts = [[3, SP.catbed], [3, SP.catRack], [1.5, SP.catWin], [1, SP.catRoof]];
  const wr = byRole('script'), vexDesk = wr && DESKS.find((d) => d.owner === wr);
  if (vexDesk && wr.act === 'work' && wr.state === 'at' && rand() < 0.25) { const s = sp('writers', vexDesk.x0 + 8, { cat: 'sit', perch: -7, keyboard: true }); goTo(a, s, 'sit'); return; }
  let r = rand() * 8.5; let s = SP.catbed; for (const [w, x] of opts) { r -= w; if (r <= 0) { s = x; break; } }
  if (s.occ && s.occ !== a) s = SP.catbed;
  if (rand() < 0.3) { const rr = roomAt(a.f, a.x); return goTo(a, sp(rr.id, clamp(Math.round(R(rr.x0 + 6, rr.x1 - 6)), XMIN, XMAX), {}), 'walk'); }
  goTo(a, s, s.cat || 'sit');
}


// ------------------------------------------------------------------------- videos in flight (each stage needs a worker of a role; render runs on machines)
const STAGES = [
  { id: 'research', label: 'Brief', role: 'research', room: 'research', dur: 16 },
  { id: 'script', label: 'Test cases', role: 'script', room: 'writers', dur: 18 },
  { id: 'voice', label: 'Repro', role: 'voice', room: 'voice', dur: 14 },
  { id: 'sound', label: 'Logs', role: 'sound', room: 'voice', dur: 10 },
  { id: 'pictures', label: 'Evidence', role: 'image', room: 'image', dur: 16 },
  { id: 'build', label: 'Device run', role: 'build', room: 'build', dur: 22 },
  { id: 'render', label: 'Regression', role: null, room: 'render', dur: 13 },
  { id: 'check', label: 'Agent check', role: 'check', room: 'screening', dur: 10 },
  { id: 'publish', label: 'Human sign-off', role: 'publish', room: 'roof', dur: 8 }
];
const STAGE_I = Object.fromEntries(STAGES.map((s, i) => [s.id, i]));
const FILM_PALS = [['#1a0b38', '#a02a7a', '#0c0618', '#ffcf7a'], ['#0b2236', '#2a8aa8', '#06121c', '#f4f2ea'], ['#2a1206', '#c8602a', '#140802', '#ffe14d'], ['#0a1a10', '#3a8a5a', '#04100a', '#d6ffd0'], ['#200a2a', '#5a2aa8', '#0e0418', '#2de2e6'], ['#101822', '#5a6a8a', '#05080c', '#ff8fd0']];
const TITLES = ['Gold granted twice', 'Reconnect mid-round', 'German loadout clipped', 'Shop price rounding', 'Matchmaking region', 'Low-memory crash', 'Daily reward at 00:00', 'Battle pass rollover', 'Voice chat mute', 'Ranked season reset', 'Tank spawn overlap', 'Killcam desync', 'Settings lost on update', 'Tutorial skip', 'Clan invite flow', 'FPS on low-end devices'];
function freshTitle() { const free = TITLES.filter((t) => !jobs.some((j) => j.state !== 'done' && (j.title === t || j.title === 'Smoke: ' + t))); return free.length ? pick(free) : pick(TITLES) + ' ' + (jid + 1); }
let jid = 0; const jobs = []; const needs = []; const published = [];
function job(title, si, p) {
  const j = { id: ++jid, title, short: title.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 12).trim(), seed: 3 + jid * 7, pal: FILM_PALS[jid % FILM_PALS.length], si: si || 0, p: p || 0, state: 'wait', crew: null, stageAt: T - (p || 0) * 20, started: T - (si || 0) * 25 - 10, isNew: T + 8, touched: new Set() };
  jobs.push(j); dirty.jobs = true; return j;
}
const idleOf = (role) => crew().find((a) => a.role === role && !a.task && !a.fixJob && !a.waitAsk && a.state !== 'held' && a.state !== 'fall');
function assign(j, a) {
  j.crew = a; j.state = 'active'; j.stageAt = T; a.task = j; j.touched.add(a.id); if (STAGES[j.si].id === 'build') j.lastBuilder = a;
  emote(a, '!', 1.6); a.jumpT = 0.3;
  if (a.state === 'at' && (a.act === 'couch' || a.act === 'nap')) say(a, pick(['Oh! On it.', 'Up, up.', 'Coming.']), 2);
  oniBeam(a); goWork(a); dirty.jobs = true;
}
function hireFor(role, force) {
  if (!force && hires >= 6) return null;
  const home = (WORK[role] || []).find((s) => !s.owner); if (!home) return null;
  hires++;
  const a = makeActor(Object.assign(genHire(role), { id: 'h' + hires }), SP.entry); const name = a.name;
  a.item = 'box'; a.isNewUntil = T + 40; liftFlash = T + 2;
  log('oni', 'Every ' + ROLES[role].label.toLowerCase() + ' desk was busy, so I started a new session: ' + name + ' joins as ' + ROLES[role].label + '.');
  oniSay('Welcome, ' + name + '. Your desk is ready.'); ticker('person', 'New hire', name + ' is on the way up');
  remember(a, 'First day. Came up in the lift with a box.');
  setTimeout(() => { crew().filter((b) => b !== a && b.f === a.f && b.state === 'at' && !b.task).slice(0, 2).forEach((b) => { say(b, 'Welcome!', 2); expr(b, 'happy', 2); }); }, 6000);
  dirty.crew = true; return a;
}
function simJobs(dt) {
  for (const j of jobs) {
    if (j.state === 'done' || j.state === 'paused' || j.state === 'ask' || j.state === 'fail') continue;
    const st = STAGES[j.si];
    if (j.live) { if (j.state === 'wait' && !j.crew) { const w = idleOf(st.role || 'build'); if (w) assign(j, w); } continue; }
    if (j.state === 'wait') {
      if (st.id === 'publish' && !j.approved) { raiseAsk(j, 'publish'); continue; }
      if (j.needBuildOK && st.id === 'build' && !j.buildOK) { raiseAsk(j, 'build'); continue; }
      if (!st.role) { if (jobs.filter((x) => x.state === 'active' && STAGES[x.si].id === 'render').length < 2) { j.state = 'active'; j.stageAt = T; RM.render.flash = T; dirty.jobs = true; } continue; }
      const w = idleOf(st.role) || (T - j.stageAt > 4 ? hireFor(st.role) : null);
      if (w) assign(j, w);
    } else if (j.state === 'active') {
      let on = !st.role ? 1 : j.crew && j.crew.task === j && j.crew.state === 'at' && j.crew.act === 'work' ? 1 : 0;
      if (st.id === 'check' && j.crew && j.crew.item !== 'reel') on = 0;
      j.p = Math.min(1, j.p + (dt * on) / st.dur);
      if (on && st.role) { tokens += dt * 2300; team.claudeSec += dt; }
      if (j.p >= 1) completeStage(j);
    }
  }
  for (const j of jobs) if (j.state === 'fail' && T - j.failAt > 12 && !actors.some((a) => a.fixJob === j)) { log('oni', 'Nobody was free, so I restarted the render of "' + j.title + '" myself.'); finishFixJob(j); }
  if (!OPT.live && T > nextRoutine) { nextRoutine = T + 70; if (jobs.filter((x) => x.state !== 'done').length < 5 && needs.length < 2) { newVideo('Smoke: ' + freshTitle(), true); } }
  // hires clock out when they have been idle a while and nothing waits for their role
  for (const a of crew()) if (a.isHire && !a.task && a.state === 'at' && !a.leaving && T > a.isNewUntil && rand() < dt * 0.01) {
    if (!jobs.some((j) => j.state === 'wait' && STAGES[j.si].role === a.role)) { a.leaving = true; say(a, 'Shift is over. See you!', 2.4, true); log('oni', a.name + "'s session ended. Their desk stays free for the next hire."); goTo(a, SP.entry, 'leave'); }
  }
}
let nextRoutine = 55, tokens = OPT.live ? 0 : 1840000;
const CHANNELS = OPT.live ? [] : [{ handle: '@NeonFactory', views: 18420 }, { handle: '@CozyTalesTV', views: 6210 }, { handle: '@TinyHistory', views: 2380 }];
let heartsToday = OPT.live ? 0 : 23, rendersToday = OPT.live ? 0 : 7;
const team = OPT.live ? { delivered: 0, saved: 0, renders: 0, claudeSec: 0, edits: 0, tokens: 0 } : { delivered: 48, saved: 2380000, renders: 112, claudeSec: 61 * 3600 };
const fmtN = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : String(Math.round(n));
function completeStage(j) {
  const st = STAGES[j.si], a = j.crew;
  if (a) {
    a.task = null; a.item = null; gainXP(a, 12); a.spark = clamp(a.spark + 8, 0, 100);
    remember(a, doneText(a, st, j)); expr(a, 'happy', 2.4); emote(a, 'check', 1.6); say(a, line(a, 'done'), 2.6);
    if (a.state === 'at') { a.act = 'done'; a.timer = 1.6; }
  }
  team.saved += Math.round(R(6000, 30000)); if (st.id === 'render') { team.renders++; rendersToday++; }
  const next = STAGES[j.si + 1];
  if (next) packet(st.room, next.room, RM[st.room].glow);
  if (st.id === 'voice') voiceDone(j);
  if (st.id === 'render') renderDone(j);
  j.si++; j.p = 0; j.crew = null; j.stageAt = T; dirty.jobs = true;
  if (j.si >= STAGES.length) publishDone(j); else j.state = 'wait';
}
function doneText(a, st, j) {
  const t = '"' + j.title + '"';
  return { research: 'Read the brief of ' + t + '.', script: 'Wrote the test cases of ' + t + '.', voice: 'Reproduced ' + t + '.', sound: 'Read the logs of ' + t + '.', pictures: 'Captured the evidence of ' + t + '.', build: 'Ran ' + t + ' on the devices.', check: 'Checked the bug draft of ' + t + '.', publish: 'Filed ' + t + ' after the human sign-off.' }[st.id] || 'Worked on ' + t + '.';
}
// approvals ("Needs you"): only things that cost money or go public
function raiseAsk(j, kind) {
  if (needs.some((n) => n.j === j)) return;
  j.state = 'ask';
  const okWho = (a) => a && !a.task && !a.waitAsk && !a.fixJob && a.state !== 'held';
  const who = kind === 'publish' ? crew().find((a) => a.role === 'publish' && okWho(a)) : (okWho(j.lastBuilder) ? j.lastBuilder : crew().find((a) => a.role === 'build' && okWho(a)));
  const n = { id: 'n' + j.id + kind, j, kind, who, at: T,
    title: kind === 'publish' ? 'Sign off "' + j.title + '"?' : 'Run the full device matrix for "' + j.title + '"?',
    text: kind === 'publish' ? 'The agent checked it. Re-run the repro yourself before it reaches the tracker.' : '14 devices: about 2 hours of device-lab time.' };
  needs.push(n);
  if (who) { who.waitAsk = { n, spot: kind === 'publish' ? SP.askRoof : sp('build', who.home ? who.home.x : 120, {}) }; emote(who, '?', 999); goTo(who, who.waitAsk.spot, 'wait'); say(who, kind === 'publish' ? 'Your turn. Check my repro?' : 'This one is big. OK?', 2.6, true); }
  log('ask', n.title + ' ' + n.text); ticker('?', 'Needs you', n.title, true); sfx.ask();
  dirty.needs = dirty.jobs = true;
}
function resolveAsk(id, ok) {
  const i = needs.findIndex((n) => n.id === id); if (i < 0) return; const n = needs[i];
  if (n.live) { const w = n.who; if (w) { w.waitAsk = null; w.emote = null; if (ok) { expr(w, 'grin', 2); emote(w, 'check', 1.5); say(w, 'On it!', 2, true); } else say(w, 'Okay.', 1.6, true); interrupt(w, 0.4); } needs.splice(i, 1); dirty.needs = true; try { (ok ? n.onOk : n.onNo) && (ok ? n.onOk : n.onNo)(); } catch (e) { /* the app shows its own error */ } return; }
  needs.splice(i, 1);
  const j = n.j, w = n.who;
  if (w) { w.waitAsk = null; w.emote = null; }
  if (ok) {
    if (n.kind === 'publish') j.approved = true; else j.buildOK = true;
    j.state = 'wait';
    if (w) { expr(w, 'grin', 2); emote(w, 'check', 1.5); say(w, 'On it!', 2, true); w.jumpT = 0.3; w.spark += 6; remember(w, 'You said yes to "' + j.title + '".'); interrupt(w, 0.4); }
    log('you', 'You approved: ' + n.title.replace('?', '.')); sfx.ok();
  } else {
    j.state = 'paused';
    if (w) { expr(w, 'n', 1); say(w, 'Okay. Parked it.', 2, true); interrupt(w, 0.5); }
    log('you', 'You said not now: "' + j.title + '" is parked.');
  }
  dirty.needs = dirty.jobs = true;
}
// event effects ----------------------------------------------------------
let trayReel = null, rackFlash = -9, rackFail = null, onAirOff = -9, styles = 6, styleNew = -9, liftFlash = -9, beamAt = -9, printAt = -9, hiScore = 48210, hiFlash = -9, frameTilt = 1, lastPub = null;
const doodles = [0, 3, 6];
function voiceDone(j) { onAirOff = T; RM.voice.flash = T; burstNotes(98, FL[2].feet - 18); ticker('note', 'Repro done', '"' + j.title + '"'); log('oni', 'Voiceover for "' + j.title + '" is done.'); }
function renderDone(j) { rackFlash = T; trayReel = j; RM.render.flash = T; ticker('film', 'Regression passed', '"' + j.title + '"'); sfx.render(); const ck = byRole('check'); log('oni', 'Regression of "' + j.title + '" finished.' + (ck ? ' ' + ck.name + ' will check every frame.' : '')); oniSay(ck ? 'Render done. ' + ck.name + ', it is yours.' : 'Render done.'); }
function renderFail(j) {
  j.state = 'fail'; j.failAt = T; rackFail = { j, at: T }; RM.render.flash = T; sfx.fail();
  const okB = (a) => a && !a.fixJob && !a.waitAsk && a.state !== 'held';
  const b = (okB(j.lastBuilder) ? j.lastBuilder : null) || crew().find((a) => a.role === 'build' && okB(a));
  ticker('fail', 'Regression failed', '"' + j.title + '" (flaky device, retrying)');
  log('oni', 'Regression of "' + j.title + '" failed on one device: flaky emulator. ' + (b ? b.name + ' is retrying at lower samples.' : 'Retrying.'));
  oniSay('Regression failed on one device. Retrying on a clean one.');
  if (b) { b.fixJob = j; b.stress = 60; emote(b, 'sweat', 2); expr(b, 'surp', 1.2); b.jumpT = 0.3; goWork(b); } else setTimeout(() => finishFixJob(j), 3000);
  dirty.jobs = true;
}
function finishFix(a) { const j = a.fixJob; a.fixJob = null; a.stats.fixes++; a.stress = 10; say(a, line(a, 'fix') ? a.L.fix[a.L.fix.length - 1] : 'Fixed.', 2.4, true); expr(a, 'proud', 2); emote(a, 'check', 1.5); gainXP(a, 6); remember(a, 'Fixed a failed render of "' + j.title + '".'); finishFixJob(j); interrupt(a, 0.8); }
function finishFixJob(j) { rackFail = null; j.retries = (j.retries || 0) + 1; j.p = Math.max(0, j.p - 0.35); j.state = 'active'; j.stageAt = T; dirty.jobs = true; }
function publishDone(j) {
  j.state = 'done'; j.doneAt = T; team.delivered++; published.unshift({ title: j.title, at: Date.now() }); lastPub = j; beamAt = T; RM.roof.flash = T;
  ticker('up', 'Filed', '"' + j.title + '" is in the tracker'); sfx.publish(); log('oni', '"' + j.title + '" is published. Nice work, crew.'); oniSay('Signed off by a human and filed. Nice work, crew!');
  for (const a of actors) { if (a.kind !== 'crew') continue; a.cheerUntil = T + 2.6 + rand() * 0.6; a.spark = clamp(a.spark + 12, 0, 100); if (j.touched.has(a.id)) { a.shipped++; } }
  setTimeout(() => crew().slice(0, 4).forEach((a, i) => setTimeout(() => say(a, line(a, 'cheer') || 'Yes!', 2), i * 350)), 200);
  fireworks(); confetti(400, 40, 40); dirty.pub = dirty.jobs = true; save();
}
function newVideo(title, routine) {
  const j = job(title, 0, 0); printAt = T; RM.core.flash = T; sfx.newv();
  log('oni', (routine ? 'Daily routine queued ' : 'New video: ') + '"' + title + '". Research starts now.'); ticker('film', 'New ticket', '"' + title + '"');
  oniSay(routine ? 'Routine: "' + title + '".' : 'New video. On it.');
  return j;
}
function ensureAt(stageId, states) {
  const si = STAGE_I[stageId];
  let j = jobs.find((x) => x.si === si && (states || ['active', 'wait']).includes(x.state));
  if (!j) j = jobs.find((x) => x.state !== 'done' && x.si < si && !x.crew && x.state === 'wait');
  if (!j) j = job(freshTitle(), si, 0);
  if (j.crew && j.si !== si) { j.crew.task = null; interrupt(j.crew, 0.2); j.crew = null; }
  j.si = si; if (!['active', 'wait'].includes(j.state)) j.state = 'wait';
  return j;
}
const EVENTS = [
  { id: 'new', label: 'New video started', icon: 'film', run() { newVideo(freshTitle()); } },
  { id: 'voice', label: 'Voiceover done', icon: 'note', run() { const j = ensureAt('voice'); if (!j.crew) { const k = crew().find((a) => a.role === 'voice'); if (k && !k.task) { j.crew = k; k.task = j; } } j.state = 'active'; completeStage(j); } },
  { id: 'render', label: 'Render finished', icon: 'film', run() { const j = ensureAt('render'); j.state = 'active'; completeStage(j); } },
  { id: 'fail', label: 'Render failed', icon: 'fail', run() { const j = ensureAt('render', ['active', 'wait']); if (j.state === 'fail') return; j.state = 'active'; j.p = Math.max(j.p, 0.4); renderFail(j); } },
  { id: 'ask', label: 'Approval needed', icon: '?', run() { const j = ensureAt('build', ['wait']); j.needBuildOK = true; j.buildOK = false; if (j.crew) { j.lastBuilder = j.crew; j.crew.task = null; interrupt(j.crew, 0.2); j.crew = null; } raiseAsk(j, 'build'); } },
  { id: 'style', label: 'Style learned', icon: 'spark', run() { styleLearned(); } },
  { id: 'pub', label: 'Published', icon: 'up', run() { const n = needs.find((x) => x.kind === 'publish'); if (n) { resolveAsk(n.id, true); } const j = n ? n.j : ensureAt('publish', ['active', 'wait', 'ask']); j.approved = true; if (j.crew && j.crew.role !== 'publish') { j.crew.task = null; interrupt(j.crew, 0.2); j.crew = null; } j.si = STAGE_I.publish; j.state = 'active'; completeStage(j); } },
  { id: 'tired', label: 'Session memory full', icon: 'zzz', run() { const a = crew().find((b) => b.task && b.act === 'work' && b.state === 'at' && !b.compact) || crew().find((b) => !b.compact && b.state !== 'held'); if (a) { a.energy = 8; a.compact = true; say(a, line(a, 'tired'), 2.5, true); emote(a, 'zzz', 2); expr(a, 'sleepy', 2); ticker('zzz', 'Context compacting', a.name + ' takes a short break'); log('crew', a.name + "'s session memory is full: short break while it compacts."); if (a.state === 'at' || a.state === 'idle') goWork(a); } } },
  { id: 'heart', label: 'Heart from brag page', icon: 'heart', run() { heartFrom(pick(['@mika', '@dev_otter', '@lumen.cuts', '@sasha', '@neonfan'])); } },
  { id: 'hire', label: 'Work exceeds crew', icon: 'person', run() { const role = ['build', 'research', 'script', 'image'].find((r) => WORK[r].some((s) => !s.owner)); if (!role) return; const a = hireFor(role, true); if (a) { const j = newVideo(freshTitle()); j.si = STAGE_I[role === 'script' ? 'script' : role === 'image' ? 'pictures' : role]; assign(j, a); } } }
];
const STYLE_NAMES = ['Boundary Hunter', 'Repro Writer', 'Log Reader', 'IAP Guard', 'Reconnect Drill', 'L10n Overflow', 'Crash Triage'];
function styleLearned(given) {
  styles++; styleNew = T; RM.vault.flash = T; const nm = given || STYLE_NAMES[styles % STYLE_NAMES.length];
  ticker('spark', 'Skill learned', nm); log('oni', 'Learned a new style: ' + nm + '. It is in the style vault.'); oniSay('New skill learned: ' + nm + '.'); sfx.style();
  const m = byRole('image'); if (m && !m.task && m.state !== 'held') { goTo(m, SP.vault[0], 'vault'); say(m, 'Ooh. Let me see.', 2, true); } else if (m) { emote(m, 'heart', 2); }
  if (m) remember(m, 'Saw the new style "' + nm + '" arrive in the vault.');
  save();
}
function heartFrom(who) {
  heartsToday++; RM.roof.flash = T; ticker('heart', 'Heart', who + ' sent your crew a heart from your brag page'); log('crew', who + ' sent the crew a heart from your brag page.'); sfx.pop();
  for (let i = 0; i < (calm ? 2 : 10); i++) spawn({ x: 471 + R(-20, 20), y: 30 + R(-8, 8), vx: R(-10, 10), vy: R(-26, -12), life: R(1.2, 2), kind: 'heart' });
  crew().forEach((a, k) => setTimeout(() => { emote(a, 'heart', 1.6); a.spark = clamp(a.spark + 3, 0, 100); }, k * 90));
}
function paperToss(a, hit) {
  const x0 = a.x + 4, y0 = actorY(a) - 12, x1 = 498, y1 = FL[1].feet - 9;
  spawn({ x: x0, y: y0, vx: (x1 - x0) / 0.8, vy: -40, g: (2 * (y1 - y0 + 40 * 0.8)) / (0.8 * 0.8), life: hit ? 0.8 : 0.95, kind: 'paper' });
  setTimeout(() => { if (hit) { say(a, 'Swish!', 1.6); expr(a, 'grin', 1.5); } else { say(a, 'Missed. Again.', 1.6); expr(a, 'sad', 1.2); } }, 850);
}

// ------------------------------------------------------------------------- particles, packets, the coffee drone
const parts = [];
const spawn = (p) => { if (parts.length < 500) parts.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 1, t: 0 }, p)); };
function burst(x, y, n, cols) { if (calm) n = Math.min(n, 3); for (let i = 0; i < n; i++) spawn({ x, y, vx: R(-40, 40), vy: R(-60, -15), g: 120, life: R(0.4, 0.9), kind: 'px', col: pick(cols) }); }
function confetti(x, y, n) { if (calm) return; for (let i = 0; i < n; i++) spawn({ x: x + R(-60, 60), y: y + R(-10, 10), vx: R(-30, 30), vy: R(-50, 10), g: 40, life: R(1.4, 2.4), kind: 'conf', col: pick(['#ff4fb0', '#2de2e6', '#ffe14d', '#9b5cff', '#f4f2ea']) }); }
function fireworks() { const n = calm ? 0 : 4; for (let k = 0; k < n; k++) setTimeout(() => { const x = R(90, 460), y = R(10, 40), col = pick(['#ff4fb0', '#2de2e6', '#ffe14d', '#c6bfff']); for (let i = 0; i < 26; i++) { const an = (i / 26) * Math.PI * 2; spawn({ x, y, vx: Math.cos(an) * R(20, 34), vy: Math.sin(an) * R(20, 34), g: 18, life: R(0.9, 1.4), kind: 'fw', col }); } sfx.pop(); }, k * 380); }
function dust(x, y) { for (let i = 0; i < 6; i++) spawn({ x: x + R(-4, 4), y: y - 1, vx: R(-14, 14), vy: R(-8, -2), life: 0.5, kind: 'dust' }); }
function burstNotes(x, y) { for (let i = 0; i < (calm ? 2 : 6); i++) spawn({ x: x + R(-6, 6), y: y - R(0, 6), vx: R(-8, 8), vy: R(-18, -10), life: R(1, 1.6), kind: 'note' }); }
function hearts(a, n) { for (let i = 0; i < n; i++) spawn({ x: a.x + R(-4, 4), y: actorY(a) - 16, vx: R(-6, 6), vy: R(-22, -14), life: R(0.9, 1.3), kind: 'heart' }); }
function spawnText(x, y, text, col) { spawn({ x, y, vy: -10, life: 1.6, kind: 'text', text, col }); }
const packets = [];
function packet(fromRoom, toRoom, glow) {
  const a = RM[fromRoom], b = RM[toRoom]; if (!a || !b) return;
  const ya = FL[a.f].top + 2, yb = FL[b.f].top + 2;
  packets.push({ pts: [[a.cx, ya], [516, ya], [516, yb], [b.cx, yb]], i: 0, x: a.cx, y: ya, col: 'rgb(' + glow + ')', to: b, trail: [] });
}
const drone = { on: false, x: 66, y: FL[5].feet - 24, who: null, back: false, queue: [] };
function orderCoffee(a) { if (drone.on) { drone.queue.push(a); return; } Object.assign(drone, { on: true, who: a, back: false }); say(a, pick(['Coffee? For me?', 'Ooh.']), 1.6); sfx.blip(880); }
function droneStep(dt) {
  const d = drone; if (!d.on) return;
  const tf = d.back ? 5 : (d.who.state === 'ride' ? floorAtY(lift.y) : d.who.state === 'held' ? floorAtY(d.who.py) : d.who.f);
  const ty = FL[tf].feet - 24, tx = d.back ? 66 : d.who.x - 7;
  let gx, gy;
  if (Math.abs(d.y - ty) > 1) { if (Math.abs(d.x - SHAFT) > 1) { gx = SHAFT; gy = d.y; } else { gx = SHAFT; gy = ty; } } else { gx = tx; gy = ty; }
  const dx = gx - d.x, dy = gy - d.y, dist = Math.hypot(dx, dy), v = 150 * dt;
  if (dist <= v) { d.x = gx; d.y = gy; } else { d.x += (dx / dist) * v; d.y += (dy / dist) * v; }
  if (Math.abs(d.y - ty) <= 1 && Math.abs(d.x - tx) <= 1.5) {
    if (!d.back) {
      const a = d.who; a.cupUntil = T + 9; a.energy = clamp(a.energy + 30, 0, 100); a.spark = clamp(a.spark + 6, 0, 100); expr(a, 'happy', 2); emote(a, 'cup', 1.5);
      say(a, line(a, 'coffee'), 2.4, true); remember(a, 'You sent me a coffee.'); a.stats.coffee++; sfx.clink(); d.back = true;
    } else { d.on = false; const n = d.queue.shift(); if (n) orderCoffee(n); }
  }
}

// ------------------------------------------------------------------------- Oni (the director, a hologram in the core)
const ONI = { x: 186, y: FL[3].feet - 30, bub: null, beams: [] };
const oniSay = (t) => { ONI.bub = { text: t, until: T + 3.4 }; sfx.babble(820, t, true); };
function oniBeam(a) { ONI.beams.push({ a, until: T + 0.7 }); }

// ------------------------------------------------------------------------- sound (off until the user turns it on)
let AC = null, master = null, soundOn = false, rainNode = null;
function tone(f, d, type, v, when, slide) {
  if (!soundOn || !AC) return; const t0 = AC.currentTime + (when || 0); const o = AC.createOscillator(), gn = AC.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t0 + d);
  gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(v || 0.3, t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + d + 0.03);
}
const sfx = {
  babble(p, text, oni) { if (!soundOn) return; const n = Math.min(7, Math.max(2, Math.round(String(text).length / 6))); for (let i = 0; i < n; i++) tone(p * (0.85 + rand() * 0.4), 0.05, oni ? 'triangle' : 'square', 0.1, i * 0.065); },
  blip(f) { tone(f || 660, 0.08, 'square', 0.15); }, poke(p) { tone(p * 1.3, 0.09, 'square', 0.18, 0, 1.5); },
  pet() { tone(140 + rand() * 30, 0.18, 'sawtooth', 0.05); }, clink() { tone(1760, 0.06, 'triangle', 0.2); tone(2350, 0.08, 'triangle', 0.15, 0.06); },
  ding() { tone(1320, 0.18, 'sine', 0.12); }, land() { tone(120, 0.1, 'square', 0.2, 0, 0.5); },
  level() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.15, i * 0.08)); }, ok() { tone(660, 0.07, 'square', 0.15); tone(990, 0.1, 'square', 0.15, 0.07); },
  ask() { tone(587, 0.12, 'triangle', 0.18); tone(740, 0.16, 'triangle', 0.18, 0.13); }, fail() { tone(180, 0.25, 'sawtooth', 0.18, 0, 0.6); tone(140, 0.3, 'sawtooth', 0.15, 0.2, 0.6); },
  render() { [392, 523, 659].forEach((f, i) => tone(f, 0.12, 'square', 0.14, i * 0.07)); }, newv() { tone(784, 0.07, 'square', 0.14); tone(1175, 0.1, 'square', 0.12, 0.08); },
  style() { [880, 1109, 1319, 1760].forEach((f, i) => tone(f, 0.1, 'triangle', 0.14, i * 0.06)); }, pop() { tone(300 + rand() * 300, 0.25, 'triangle', 0.12, 0, 0.3); },
  publish() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.16, i * 0.11)); }
};
function setSound(on) {
  soundOn = on;
  if (on && !AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.35; master.connect(AC.destination); } catch (e) { soundOn = false; return; } }
  if (AC && on && AC.state === 'suspended') AC.resume();
  if (AC && on && !rainNode) { const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = rand() * 2 - 1; const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const gn = AC.createGain(); gn.gain.value = 0.04; src.connect(lp); lp.connect(gn); gn.connect(master); src.start(); rainNode = gn; }
  if (rainNode) rainNode.gain.value = on && !calm ? 0.04 : 0;
}

// ------------------------------------------------------------------------- memory between visits (this browser only)
const KEY = 'oniHQv2';
let store = OPT.initial || null;
function save() {
  try { const data = { crewSet: CREWSET, wallet, theme: THEME.id === 'city' ? null : THEME, team, last: Date.now(), visits: (store && store.visits) || 1, styles, doodles, hiScore, published: published.slice(0, 8), crew: {} };
    crew().filter((a) => !a.isHire).forEach((a) => { data.crew[a.id] = { lv: a.lv, xp: a.xp, shipped: a.shipped, mem: a.mem.slice(0, 6), stats: a.stats }; });
    if (OPT.save) OPT.save(data); } catch (e) { /* storage blocked: the page still works */ }
}


// ------------------------------------------------------------------------- drawing: rooms come alive
const ONI_MASK = ['A.........A', 'AA.......AA', '.AAAAAAAAA.', 'AAAAAAAAAAA', 'AA..AAA..AA', 'AAAAAAAAAAA', '.AAAA.AAAA.', '.AA.A.A.AA.', '..AAAAAAA..'];
const DOODLES = [
  ['.X...X.', '.XXXXX.', 'XX.X.XX', 'XXXXXXX', '.XX.XX.', '..XXX..', '.......'], ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XX.XX.', 'X.....X', '.......'],
  ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...', '.......'], ['X.....X', 'XX...XX', '.XXXXX.', 'XX.X.XX', 'XXXXXXX', '.X.X.X.', '.......'],
  ['...X...', '..XXX..', '..XXX..', '.XXXXX.', '..X.X..', '.X...X.', '.......'], ['..XXX..', '.XXXXX.', 'X.X.X.X', 'XXXXXXX', 'XXXXXXX', 'X.X.X.X', '.......'],
  ['...X...', '.X.X.X.', '..XXX..', 'XXXXXXX', '..XXX..', '.X.X.X.', '...X...'], ['..XXX..', '.X...X.', 'X.X.X.X', 'X.....X', 'X.XXX.X', '.X...X.', '..XXX..']
];
const MARKERS = ['#2a3a8a', '#a02a5a', '#2a6a3a', '#5a2a8a'];
function film(c, x, y, w, h, j, reveal, dim) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const P = j.pal; vg(c, x, y, w, h, P[0], P[1]);
  rect(c, x + w - 9, y + 3, 3, 3, P[3]);
  const off = calm ? 0 : Math.floor(T * 5);
  const sc = Math.max(1, Math.floor(h / 12));
  for (let i = -4; i < w + 4; i += 4) { const k = Math.floor((i + off) / 4); const hh = (2 + ((j.seed * 7 + k * 13) % 6)) * sc; rect(c, x + i - (off % 4), y + h - hh - 2, 3, hh, P[2]); if ((k * 5 + j.seed) % 4 === 0) rect(c, x + i - (off % 4) + 1, y + h - hh, 1, 1, P[3]); }
  rect(c, x, y + h - 2, w, 2, P[2]);
  const hx = x + Math.floor(w * 0.4) + (calm ? 0 : Math.floor(T * 2) % 2); rect(c, hx, y + h - 2 - 3 * sc, sc, 3 * sc, '#f4f2ea'); rect(c, hx, y + h - 2 - 4 * sc, sc, sc, P[3]);
  if (j.seed % 2 && !calm) { c.fillStyle = 'rgba(200,220,255,.35)'; for (let i = 0; i < (w * h) / 40; i++) c.fillRect(x + ((i * 37 + Math.floor(T * 40)) % w), y + ((i * 23 + Math.floor(T * 90)) % h), 1, 2); }
  if (reveal !== undefined && reveal < 1) {
    const cols = 8, rows = 4, n = Math.floor(cols * rows * reveal);
    for (let k = n; k < cols * rows; k++) rect(c, x + Math.floor((k % cols) * w / cols), y + Math.floor(Math.floor(k / cols) * h / rows), Math.ceil(w / cols), Math.ceil(h / rows), '#0d0b14');
    const bx = x + Math.floor((n % cols) * w / cols) + (calm ? 1 : Math.floor(T * 9) % 4), by = y + Math.floor(Math.floor(n / cols) * h / rows) + 2; rect(c, bx, by, 2, 2, '#f4f2ea');
  }
  if (dim) { c.fillStyle = 'rgba(5,5,10,.55)'; c.fillRect(x, y, w, h); }
  c.restore();
}
const activeAt = (stageId) => jobs.find((j) => j.state === 'active' && STAGES[j.si].id === stageId);
const working = (a) => a && a.state === 'at' && a.act === 'work' && a.task;
function screen(d, x, y, w, h) {
  const a = d.owner, on = working(a);
  if (!on) { rect(g, x, y, w, h, a ? '#0b0c12' : '#08080b'); if (a && a.state === 'at' && a.spot === d.seat) { rect(g, x + 4 + (Math.floor(T) % 3), y + 2, 2, 2, '#2a3a2e'); } return; }
  const j = a.task, s = Math.floor(T * 4), k = d.role;
  rect(g, x, y, w, h, '#071018');
  if (k === 'research') { for (let i = 0; i < 4; i++) { const bh = 1 + ((i * 3 + s) % 4); rect(g, x + 1 + i * 2, y + h - 1 - bh, 1, bh, i === 2 ? '#ffe14d' : '#2de2e6'); } }
  else if (k === 'script') { const ct = catA(), cat = ct && ct.spot && ct.spot.keyboard && ct.state === 'at'; for (let i = 0; i < 3; i++) rect(g, x + 1, y + 1 + i * 2, cat ? w - 2 : 2 + ((i * 5 + s) % (w - 3)), 1, cat ? '#ff4fb0' : i % 2 ? '#ff8fd0' : '#e8e4ff'); }
  else if (k === 'voice' || k === 'sound') { for (let i = 1; i < w - 1; i++) { const am = Math.round(Math.abs(Math.sin(i * 0.9 + T * (k === 'voice' ? 9 : 5))) * (h / 2 - 1)); rect(g, x + i, y + Math.floor(h / 2) - am, 1, am * 2 || 1, k === 'voice' ? '#c6bfff' : '#ff8a8a'); } }
  else if (k === 'image' || k === 'build' || k === 'check') { film(g, x, y, w, h, j, k === 'image' ? j.p : undefined); if (k === 'build') { g.fillStyle = 'rgba(45,226,230,.35)'; for (let i = 0; i < w; i += 3) g.fillRect(x + i, y, 1, h); } if (k === 'check') rect(g, x + (s % w), y, 1, h, 'rgba(255,255,255,.5)'); }
  else if (k === 'publish') { rect(g, x + 1, y + h - 3, w - 2, 1, '#2a2340'); rect(g, x + 1, y + h - 3, Math.max(1, Math.round((w - 2) * j.p)), 1, '#ff4fb0'); rect(g, x + 2, y + 1, 4, 2, '#f4f2ea'); }
}
function drawDesks() {
  for (const d of DESKS) {
    const fy = FL[d.f].feet, x = d.x0, on = working(d.owner);
    rect(g, x, fy - 6, 26, 2, '#4a4058'); rect(g, x, fy - 4, 26, 3, '#2c2438'); rect(g, x + 1, fy - 1, 1, 1, '#1c1628'); rect(g, x + 24, fy - 1, 1, 1, '#1c1628');
    rect(g, x + 1, fy - 16, 13, 9, '#2a2a3a'); screen(d, x + 2, fy - 15, 11, 7); rect(g, x + 7, fy - 7, 1, 1, '#2a2a3a');
    if (on) { const k = Math.floor(T * 8 + x) % 2; rect(g, x + 16 + k, fy - 7, 1, 1, d.owner.pal.S); rect(g, x + 22 - k, fy - 7, 1, 1, d.owner.pal.S); }
    if (on) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(x + 8, fy - 13, 1, x + 12, fy - 13, 18); gr.addColorStop(0, 'rgba(' + RM[d.room].glow + ',.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - 8, fy - 32, 44, 30); g.restore(); }
    if (d.role === 'sound') { rect(g, x + 15, fy - 9, 9, 1, '#5a5a6a'); for (let i = 0; i < 4; i++) rect(g, x + 16 + i * 2, fy - 10, 1, 1, on && Math.floor(T * 6 + i) % 2 ? '#ff8a8a' : '#3a3a48'); }
  }
}
function drawRooms(dt) {
  const t = T;
  // presence decides lights
  for (const r of ROOMS) {
    if (!r.wall) continue;
    const here = actors.some((a) => a.kind === 'crew' && (a.state === 'at' || a.state === 'move') && a.f === r.f && a.x >= r.x0 && a.x <= r.x1);
    const busy = (r.id === 'render' && activeAt('render')) || r.id === 'core' || r.id === 'engines';
    r.lit += ((here || busy ? 1 : 0.25) - r.lit) * Math.min(1, dt * 2.5);
  }
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const r of ROOMS) {
    if (!r.wall) continue; const F = FL[r.f];
    for (let x = r.x0 + 22; x < r.x1 - 8; x += 46) {
      const gr = g.createLinearGradient(0, F.top + 4, 0, F.feet); gr.addColorStop(0, 'rgba(' + (THEME.lightRgb || r.glow) + ',' + (0.11 * r.lit).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - 4, F.top + 4); g.lineTo(x + 4, F.top + 4); g.lineTo(x + 16, F.feet); g.lineTo(x - 16, F.feet); g.closePath(); g.fill();
    }
  }
  g.restore();
  for (const r of ROOMS) { if (!r.wall) continue; const F = FL[r.f]; for (let x = r.x0 + 22; x < r.x1 - 8; x += 46) { g.globalAlpha = 0.25 + 0.75 * r.lit; rect(g, x - 4, F.top + 3, 9, 1, '#fff3d8'); g.globalAlpha = 1; } }
  // ---- roof
  const signFlick = !calm && Math.sin(t * 13) > 0.97;
  { const w1 = (THEME.sign || ['ONI', 'HQ'])[0], w2 = (THEME.sign || ['ONI', 'HQ'])[1]; let sc = 4; while (sc > 1 && tw(w1, sc) + tw(w2, sc) + 4 * sc > 122) sc--; const tot = tw(w1, sc) + tw(w2, sc) + 4 * sc, sx = 64 + Math.round((130 - tot) / 2), sy = 29 - Math.round((5 * sc) / 2); neon(g, w1, sx, sy, '#dcff48', sc, 10); neon(g, signFlick ? w2.slice(0, -1) : w2, sx + tw(w1, sc) + 4 * sc, sy, THEME.signCol || '#ff4fb0', sc, 10); }
  if (lastPub) { film(g, 258, 18, 72, 22, lastPub); } else rect(g, 258, 18, 72, 22, '#0d0c14');
  rect(g, 258, 41, 72, 6, '#0a0b08'); rect(g, 261, 43, 2, 2, Math.floor(t * 2) % 2 ? '#ff5a3a' : '#5a1a14'); ptext(g, 'FILED ' + published.length, 266, 42, '#eef1e4');
  rect(g, 470, 5, 3, 2, Math.floor(t * 1.2) % 2 ? '#ff5a3a' : '#4a1a14');
  const pj = activeAt('publish'); if (pj) { rect(g, 356, 44, 80, 2, '#2a2340'); rect(g, 356, 44, Math.round(80 * pj.p), 2, '#ff4fb0'); ptext(g, 'FILING', 356, 48, '#c9ced8'); }
  if (t - beamAt < 2.6) { const k = 1 - (t - beamAt) / 2.6; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(220,255,72,' + (0.6 * k).toFixed(2) + ')'; g.fillRect(470, 0, 3, 6); g.fillStyle = 'rgba(220,255,72,' + (0.18 * k).toFixed(2) + ')'; g.fillRect(466, 0, 11, 8); if (!calm) for (let i = 0; i < 3; i++) { const rr = ((t - beamAt) * 40 + i * 14) % 50; g.strokeStyle = 'rgba(220,255,72,' + (0.5 * k * (1 - rr / 50)).toFixed(2) + ')'; g.strokeRect(471 - rr, 6 - rr / 2, rr * 2, rr); } g.restore(); }
  // ---- research trend wall
  { const F = FL[1], x = 58, y = F.top + 9; rect(g, x, y, 82, 24, '#04101a'); ptext(g, 'JIRA', x + 2, y + 2, '#cfe8ee'); ptext(g, 'OPEN BUGS', x + 30, y + 2, '#5f8a96');
    const rj = activeAt('research');
    for (let i = 0; i < 13; i++) { const hh = 2 + Math.round((Math.sin(i * 1.7 + (calm ? 0 : t * 0.7)) + 1) * 3) + (i === 9 ? 6 : 0); rect(g, x + 3 + i * 6, y + 19 - hh, 4, hh, i === 9 ? '#ffe14d' : '#2de2e6'); }
    g.fillStyle = '#ff4fb0'; for (let i = 0; i < 78; i++) g.fillRect(x + 2 + i, y + 12 - Math.round(Math.sin(i * 0.22 + (calm ? 0 : t)) * 2 + i * 0.05), 1, 1);
    if (rj) { rect(g, x, y + 19, 82, 5, '#04101a'); ptext(g, 'TICKET ' + rj.short, x + 2, y + 19, '#f4f2ea'); } }
  // ---- writers board
  { const F = FL[1], x = 292, y = F.top + 10, sj = activeAt('script');
    if (sj) ptext(g, sj.short, x, y, '#1a1a22');
    for (let i = 0; i < 5; i++) { const cx = x + i * 14, cy = y + 7, filled = sj && i < Math.ceil(sj.p * 5); rect(g, cx, cy, 12, 13, filled ? '#f4f2ea' : '#a7ab96'); rect(g, cx + 5, cy, 2, 1, '#ff4fb0'); if (filled) for (let l = 0; l < 3; l++) rect(g, cx + 2, cy + 3 + l * 3, 6 + ((i + l) % 3), 1, '#5a5a6a'); } }
  // ---- voice + sound
  { const F = FL[2], vj = activeAt('voice'), kaiOn = vj && working(vj.crew) && vj.crew.spot && vj.crew.spot.mic;
    const done = t - onAirOff < 3;
    rect(g, 70, F.top + 7, 36, 9, '#1a0a12'); ptext(g, done ? 'DONE' : 'ON AIR', done ? 80 : 77, F.top + 9, done ? '#cfe8c0' : kaiOn ? '#ff7a9a' : '#4a2a34');
    if (kaiOn && !calm) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,79,140,.12)'; g.fillRect(66, F.top + 5, 44, 13); g.restore(); }
    rect(g, 88, F.feet - 14, 1, 14, '#6a6a7a'); rect(g, 85, F.feet - 1, 7, 1, '#6a6a7a'); rect(g, 87, F.feet - 18, 3, 4, kaiOn ? '#ff4fb0' : '#3a3a48'); rect(g, 91, F.feet - 18, 1, 4, 'rgba(200,200,255,.35)');
    const sOn = activeAt('voice') || activeAt('sound'); rect(g, 224, F.feet - 27, 18, 13, '#05070c');
    if (sOn) for (let i = 0; i < 4; i++) rect(g, 225, F.feet - 26 + i * 3, 3 + ((i * 7 + Math.floor(t * 5)) % 14), 1, '#c6bfff');
    ['eleven', 'kokoro', 'omni', 'speech'].forEach((id, i) => { const m = INTEG.find((q) => q.id === id), y = F.top + 10 + i * 6; const busy = m.st === 'ok' && sOn && (id === 'kokoro' || id === 'speech'); ptext(g, id.slice(0, 2), 258, y, '#7d846c'); if (m.st === 'ok') rect(g, 252, y + 1, 3, 3, busy && Math.floor(t * 6) % 2 ? '#f4f2ea' : '#7fd68a'); else if (m.st === 'warn') rect(g, 252, y + 1, 3, 3, Math.floor(t * 2) % 2 ? '#ffa23a' : '#5a3a10'); else { rect(g, 252, y + 1, 3, 1, '#5d6450'); rect(g, 252, y + 3, 3, 1, '#5d6450'); rect(g, 252, y + 1, 1, 3, '#5d6450'); rect(g, 254, y + 1, 1, 3, '#5d6450'); } }); }
  // ---- image lab canvas
  { const F = FL[2], ij = activeAt('pictures'); if (ij) film(g, 292, F.top + 8, 80, 26, ij, ij.p); else { const last = jobs.find((j) => j.si > STAGE_I.pictures); if (last) film(g, 292, F.top + 8, 80, 26, last, undefined, true); else rect(g, 292, F.top + 8, 80, 26, '#0d0b14'); } }
  // ---- Oni core: hologram, ring, printer, beams
  { const F = FL[3], cx = ONI.x, base = F.feet - 10, pulse = calm ? 0.9 : 0.72 + 0.28 * Math.sin(t * 2.4);
    for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2 + (calm ? 0 : t * (0.6 + jobs.filter((j) => j.state === 'active').length * 0.2)); rect(g, Math.round(cx + Math.cos(an) * 18), Math.round(base + 2 + Math.sin(an) * 3), 1, 1, i % 3 ? '#3a7a34' : '#dcff48'); }
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(220,255,72,' + (0.10 * pulse).toFixed(3) + ')'; g.beginPath(); g.moveTo(cx - 6, base); g.lineTo(cx + 6, base); g.lineTo(cx + 18, base - 34); g.lineTo(cx - 18, base - 34); g.closePath(); g.fill();
    const glitch = !calm && Math.sin(t * 7.3) > 0.95 ? 2 : 0, bob = calm ? 0 : Math.round(Math.sin(t * 1.6) * 2), talking = ONI.bub && ONI.bub.until > t;
    ONI_MASK.forEach((row, ry) => { for (let rx = 0; rx < 11; rx++) { if (row[rx] !== 'A') continue; if (talking && ry === 7 && Math.floor(t * 8) % 2) continue; g.fillStyle = 'rgba(220,255,72,' + pulse.toFixed(2) + ')'; g.fillRect(cx - 11 + rx * 2 + (ry === 4 ? glitch : 0), base - 34 + bob + ry * 2, 2, 2); } });
    if (!calm) { g.fillStyle = 'rgba(5,10,5,.35)'; for (let y = base - 34; y < base - 14; y += 2) g.fillRect(cx - 12, y + (Math.floor(t * 10) % 2), 24, 1); }
    ONI.beams = ONI.beams.filter((b) => b.until > t);
    for (const b of ONI.beams) { const hx = b.a.x, hy = actorY(b.a) - 16, k = (b.until - t) / 0.7; g.strokeStyle = 'rgba(220,255,72,' + (0.55 * k).toFixed(2) + ')'; g.setLineDash([2, 3]); g.lineDashOffset = -t * 30; g.beginPath(); g.moveTo(cx, base - 26); g.lineTo(hx, hy); g.stroke(); g.setLineDash([]); }
    g.restore();
    if (t - printAt < 2.2) { const k = Math.min(1, (t - printAt) / 0.8); rect(g, 101, F.feet - 13 - Math.round(9 * k), 10, Math.round(9 * k), '#f4f2ea'); rect(g, 103, F.feet - 11 - Math.round(7 * k), 6, 1, '#5a5a6a'); }
  }
  // ---- style vault cartridges
  { const F = FL[3], cols = ['#9be8ff', '#ff8fd0', '#c6bfff', '#ffcf7a', '#7fd68a', '#ff8a5a'];
    for (let i = 0; i < Math.min(styles, 48); i++) { const sh2 = Math.floor(i / 16), x = 337 + (i % 16) * 8, y = F.top + 18 + sh2 * 13 - 8; rect(g, x, y, 6, 8, '#1a1e26'); rect(g, x + 1, y + 1, 4, 3, cols[i % cols.length]); rect(g, x + 1, y + 5, 4, 1, '#3a4050'); }
    const ni = Math.min(styles, 48) - 1, nx = 337 + (ni % 16) * 8, ny = F.top + 18 + Math.floor(ni / 16) * 13 - 8;
    if (t - styleNew < 4) { const k = 1 - (t - styleNew) / 4; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(155,232,255,' + (0.5 * k).toFixed(2) + ')'; g.fillRect(nx + 2, F.top + 2, 2, ny - F.top - 2); g.fillStyle = 'rgba(155,232,255,' + (0.35 * k).toFixed(2) + ')'; g.fillRect(nx - 2, ny - 2, 10, 12); g.restore(); if (!calm && rand() < 0.3) burst(nx + 3, ny, 1, ['#9be8ff', '#f4f2ea']); }
    ptext(g, String(styles), 489, F.feet - 18, '#9be8ff'); }
  // ---- build shot board
  { const F = FL[4], bj = activeAt('build'); for (let i = 0; i < 8; i++) { const x = 60 + i * 34, y = F.top + 9; if (bj && i < Math.floor(bj.p * 8)) { film(g, x, y, 30, 11, Object.assign({}, bj, { seed: bj.seed + i * 3 })); } else { rect(g, x, y, 30, 11, '#14110c'); if (bj && i === Math.floor(bj.p * 8) && Math.floor(t * 2) % 2) { g.strokeStyle = '#cfd5bd'; g.strokeRect(x + 0.5, y + 0.5, 29, 10); } } } }
  // ---- render farm
  { const F = FL[4], rj = jobs.filter((j) => j.state === 'active' && STAGES[j.si].id === 'render'), n = rj.length, wave = t - rackFlash < 1.3;
    RACKS.forEach((x, k) => { const y = F.feet - 37; const failing = rackFail && k === 2;
      for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) { let col = '#16241f';
        if (wave) { const ph = (t - rackFlash) * 6 - k * 0.8 - r * 0.08; col = ph > 0 && ph < 1.4 ? '#f4fff8' : '#9be8c0'; }
        else if (failing) col = (r + c + Math.floor(t * 8)) % 3 === 0 ? '#ff4fb0' : '#3a1020';
        else if (n && ((r * 5 + c * 3 + k + Math.floor(t * (3 + n * 2))) % 4)) col = c === 3 ? '#2de2e6' : '#9be8c0';
        else if ((r * 7 + c + k) % 5 === 0) col = '#2a4a3e';
        rect(g, x + 3 + c * 5, y + 1 + r * 4, 3, 1, col); }
      if (failing && !calm && rand() < 0.25) { spawn({ x: x + 11 + R(-4, 4), y: y - 2, vx: R(-3, 3), vy: R(-14, -8), life: 1.6, kind: 'smoke' }); if (rand() < 0.4) burst(x + 11, y + 10, 2, ['#ffe14d', '#ff4fb0']); } });
    const j0 = rj[0]; rect(g, 348, F.top + 16, 166, 9, '#08100d'); ptext(g, rackFail ? 'RETRY ' + rackFail.j.short : j0 ? 'RENDER ' + j0.short : 'RENDER IDLE', 350, F.top + 18, rackFail ? '#ff8fc8' : '#cfe8dc');
    if (j0) { rect(g, 446, F.top + 19, 64, 2, '#1a2a24'); rect(g, 446, F.top + 19, Math.round(64 * j0.p), 2, '#9be8c0'); }
    if (trayReel) { rect(g, 502, F.feet - 20, 8, 5, '#2a2a33'); rect(g, 503, F.feet - 21, 6, 7, '#2a2a33'); rect(g, 505, F.feet - 19, 2, 2, '#cfd5bd'); rect(g, 512, F.feet - 15, 1, 1, Math.floor(t * 3) % 2 ? '#9be8c0' : '#1a2a24'); } }
  // ---- lounge
  { const F = FL[5]; neon(g, 'COFFEE', 58, F.top + 9, '#ffcf7a', 1, 4);
    const brewing = SP.coffee.some((s) => s.occ && s.occ.state === 'at'); rect(g, 61, F.feet - 23, 2, 1, brewing ? '#ff5a3a' : '#4a2a1a');
    if (brewing && !calm && rand() < 0.2) spawn({ x: 65, y: F.feet - 27, vx: R(-2, 2), vy: -10, life: 1.2, kind: 'steam' });
    const playing = SP.arcade[0].occ && SP.arcade[0].occ.state === 'at' && SP.arcade[0].occ.act === 'arcade', s = Math.floor(t * 6);
    rect(g, 118, F.feet - 29, 18, 3, Math.floor(t * 2) % 2 ? '#ff4fb0' : '#2de2e6');
    if (playing) { rect(g, 118, F.feet - 24, 18, 12, '#0c0620'); rect(g, 120 + (s % 12), F.feet - 16, 3, 2, '#9be8c0'); rect(g, 132 - ((s + 4) % 12), F.feet - 21, 2, 2, '#ff4fb0'); rect(g, 118, F.feet - 13, 18, 1, '#2a1650'); }
    else { ptext(g, 'HI', 119, F.feet - 23, '#ff8fd0'); ptext(g, String(hiScore).slice(-4), 119, F.feet - 17, '#c6bfff'); }
    if (t - hiFlash < 2.5 && Math.floor(t * 4) % 2) { rect(g, 116, F.feet - 37, 22, 7, '#05040a'); ptext(g, 'NEW HI', 116, F.feet - 36, '#ffe14d'); }
    doodles.slice(-16).forEach((d, i) => { const m = DOODLES[d % DOODLES.length], x = 148 + (i % 8) * 8, y = F.top + 11 + Math.floor(i / 8) * 10; g.fillStyle = MARKERS[(d + i) % MARKERS.length]; for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (m[r][c] === 'X') g.fillRect(x + c, y + r, 1, 1); });
    for (let i = 0; i < 12; i++) { const yo = Math.round(i * frameTilt / 11); rect(g, 228 + i, F.top + 10 + yo, 1, 10, i === 0 || i === 11 ? '#6a5a3a' : '#6a5a3a'); rect(g, 228 + i, F.top + 11 + yo, 1, 8, i > 0 && i < 11 ? (i < 6 ? '#c8602a' : '#5a2aa8') : '#6a5a3a'); }
  }
  // ---- screening
  { const F = FL[5], cj = activeAt('check'), playing = cj && cj.crew && cj.crew.item === 'reel' && working(cj.crew), cele = lastPub && t - beamAt < 6;
    if (playing) film(g, 334, F.top + 5, 144, 28, cj); else if (cele) { film(g, 334, F.top + 5, 144, 28, lastPub); rect(g, 336, F.top + 7, 23, 7, '#0a0b08'); ptext(g, 'LIVE', 338, F.top + 8, '#ff7a5a'); }
    else { rect(g, 334, F.top + 5, 144, 28, '#07070b'); const bx = 334 + Math.abs((Math.floor(t * 12) % 220) - 110) * 0.85, by = F.top + 9 + Math.abs((Math.floor(t * 7) % 28) - 14) * 0.6; ONI_MASK.forEach((row, ry) => { for (let rx = 0; rx < 11; rx++) if (row[rx] === 'A') rect(g, Math.round(bx) + rx, Math.round(by) + ry, 1, 1, '#2f3a1e'); }); }
    if (playing || cele) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(0, F.top + 33, 0, F.feet); gr.addColorStop(0, 'rgba(180,200,255,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(334, F.top + 33, 144, F.feet - F.top - 33); g.restore(); }
  }
  // ---- engines
  { const F = FL[6], nWork = actors.filter(working).length, inten = 0.25 + Math.min(0.75, nWork * 0.12), pul = calm ? 1 : 0.8 + 0.2 * Math.sin(t * 3);
    g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(228, 0, 246, 0); gr.addColorStop(0, 'rgba(255,140,60,0)'); gr.addColorStop(0.5, 'rgba(255,160,80,' + (inten * pul).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(222, F.top + 10, 30, F.feet - F.top - 18); g.restore();
    if (!calm) for (let i = 0; i < 4; i++) { const yy = F.feet - 10 - ((t * (14 + nWork * 4) + i * 9) % (F.feet - F.top - 20)); rect(g, 226, Math.round(yy), 22, 1, 'rgba(255,200,140,' + (0.35 * inten).toFixed(2) + ')'); }
    for (let i = 0; i < 4; i++) for (let r = 0; r < 6; r++) rect(g, 62 + i * 24 + (r % 2) * 6, F.feet - 29 + r * 4, 2, 1, (r + i + Math.floor(t * (2 + nWork))) % 3 ? '#7fd68a' : '#1a2a1e');
    ptext(g, 'CLAUDE TOKENS', 449, F.top + 9, '#9aa184'); ptext(g, Math.floor(tokens).toLocaleString('en-US'), 449, F.top + 17, '#f4f2ea');
    rect(g, 300, F.feet - 21, 3, 3, '#3a3f2e'); }
}
function drawSeatBacks() { const F = FL[5]; for (const s of SP.seats) { rect(g, s.x - 7, F.feet - 7, 14, 7, '#2a1f3a'); rect(g, s.x - 7, F.feet - 7, 14, 1, '#3e2e56'); } }
function drawLift() {
  const L = lift, y = Math.round(L.y);
  rect(g, 35, 40, 1, y - 22 - 40, '#3a3f2e');
  rect(g, 26, y - 22, 20, 22, '#3a3f2e'); rect(g, 27, y - 21, 18, 20, '#2b2a22');
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,220,150,.14)'; g.fillRect(27, y - 21, 18, 20); g.restore();
  rect(g, 30, y - 21, 12, 1, '#fff3d8');
  L.riders.forEach((r, i) => { const a = r.a; a.x = 31 + (i % 3) * 5; drawActor(a); });
  rect(g, 26, y - 1, 20, 1, '#4a503a');
  for (let f = 0; f < FL.length; f++) { const fy = FL[f].feet, here = L.f === f && L.state === 'open' && Math.abs(L.y - fy) < 1; const open = here ? Math.min(1, L.t / 0.2) * (L.t > 0.65 ? Math.max(0, (0.85 - L.t) / 0.2) : 1) : 0;
    rect(g, 48, fy - 22, 2, Math.round(22 * (1 - open)), '#4a503a'); rect(g, 47, fy - 25, 3, 1, here ? '#f4f2ea' : (L.wait.some((w) => w.from === f) ? '#9aa184' : '#2a2e22')); }
  if (T - liftFlash < 2) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(220,255,72,.15)'; g.fillRect(24, y - 24, 26, 26); g.restore(); }
}
let hovered = null;
function poseOf(a) {
  const o = { legs: 'stand', arms: 'down', expr: 'n', look: 0, dy: 0, back: false, talk: false, frame: 0 };
  const t = T + a.phase, fr = Math.floor(t * 7) % 2;
  if (a.energy < 22) o.expr = 'sleepy'; else if (a.spark > 82) o.expr = 'happy';
  if (a.state === 'held') { o.legs = Math.floor(t * 9) % 2 ? 'd1' : 'd2'; o.arms = 'up'; o.expr = T - a.heldSince < 0.6 ? 'surp' : a.heldMood; return o; }
  if (a.state === 'fall') { o.legs = 'd1'; o.arms = 'up'; o.expr = 'surp'; return o; }
  if (a.state === 'land') { o.dy = a.timer > 0.6 ? 1 : 0; o.expr = 'happy'; }
  if (a.state === 'move') { o.legs = fr ? 'w1' : 'w2'; o.dy = calm ? 0 : -fr; o.look = a.face; if (a.item === 'reel' || a.item === 'box') o.arms = 'carry'; }
  if (a.state === 'waitlift') { o.look = Math.floor(t / 2) % 3 === 0 ? -1 : 0; if (!calm && Math.floor(t * 4) % 6 === 0) o.legs = 'w2'; if (a.item) o.arms = 'carry'; }
  if (a.state === 'ride') { o.look = 0; if (a.item) o.arms = 'carry'; }
  if (a.state === 'at') {
    const s = a.spot || {}, k = a.act;
    if (s.back) o.back = true;
    if (s.sit === 'desk') { o.legs = 'sit'; o.dy = 1; o.look = -1; }
    if (s.sit === 'couch' || s.sit === 'seat') { o.legs = 'sit'; o.dy = s.sit === 'seat' ? 3 : 2; }
    if (k === 'work') { if (s.mic) { o.arms = 'ear'; o.look = -1; o.talk = Math.floor(t * 5) % 3 !== 0; } else { o.arms = 'type'; o.frame = Math.floor(t * 8) % 2; o.expr = o.expr === 'sleepy' ? 'sleepy' : 'focus'; } }
    else if (k === 'deskidle') { o.look = 0; if (a.quirk === 'drums') { o.arms = 'drum'; o.frame = Math.floor(t * 6) % 2; o.expr = 'grin'; } else if (a.quirk === 'hum') o.expr = 'happy'; }
    else if (k === 'nap') o.expr = 'blink';
    else if (k === 'coffee' && T > (a.cupAt || 0)) { o.arms = 'cup'; o.look = 0; }
    else if (k === 'coffee') o.look = -1;
    else if (k === 'doodle') { o.arms = 'wave'; o.frame = Math.floor(t * 5) % 2; }
    else if (k === 'arcade') { o.arms = 'type'; o.frame = Math.floor(t * 12) % 2; }
    else if (k === 'fix' || k === 'tinker') { o.arms = 'wrench'; o.frame = Math.floor(t * 6) % 2; }
    else if (k === 'chat' && a.chatWith) { o.look = Math.sign(a.chatWith.x - a.x); o.talk = a.bub && a.bub.until > T && Math.floor(t * 8) % 2 === 0; o.expr = 'happy'; }
    else if (k === 'toss') { if (a.timer < 1.2 && a.timer > 0.8) o.arms = 'up'; else o.arms = 'carry'; }
    else if (k === 'wait') { o.arms = 'clip'; o.look = 0; }
    else if (k === 'done') { o.arms = 'up'; o.expr = 'happy'; }
    else if (k === 'frame') { o.arms = 'up'; }
    else if (k === 'pace') { o.look = a.face; }
  }
  if (T < (a.cupUntil || 0) && o.arms === 'down' && !o.back) o.arms = 'cup';
  if (T < (a.clapUntil || 0) && !o.back) { o.arms = 'clap'; o.frame = Math.floor(t * 8) % 2; o.expr = 'happy'; }
  if (T < a.cheerUntil) { o.arms = Math.floor(t * 4) % 2 ? 'up' : 'down'; o.expr = 'grin'; o.back = false; if (o.legs !== 'sit' && !calm) o.dy -= Math.abs(Math.round(Math.sin(t * 8) * 3)); }
  if (a.jumpT > 0 && !calm) o.dy -= Math.round(Math.sin((a.jumpT / 0.35) * Math.PI) * 4);
  if (hovered === a && !o.back && !(a.act === 'work' && a.state === 'at')) { o.look = 0; if (o.expr === 'n') o.expr = 'happy'; }
  else if (ptr.in && !o.back && a.state === 'at' && a.act !== 'work' && a.act !== 'chat') { const dx = ptr.wx - a.x, dy = ptr.wy - actorY(a); if (Math.abs(dx) < 70 && Math.abs(dy) < 40 && Math.abs(dx) > 4) o.look = Math.sign(dx); }
  if (a.exprO && a.exprO.until > T) o.expr = a.exprO.e;
  if (T > a.blinkAt) { if (T > a.blinkAt + 0.13) a.blinkAt = T + R(2, 5); else if (['n', 'focus', 'happy'].includes(o.expr) && a.acc !== 'visor') o.expr = 'blink'; }
  if (a.petting) { o.expr = 'love'; o.blush = true; }
  if (T < (a.blushUntil || 0)) o.blush = true;
  return o;
}
function drawActor(a) {
  const y = actorY(a);
  if (a.kind === 'cat') {
    const st = a.state === 'held' ? 'dangle' : a.state === 'move' ? (Math.floor(T * 8) % 2 ? 'w1' : 'w2') : a.state === 'at' && a.act === 'sleep' ? 'sleep' : 'sit';
    drawCat(g, a, a.x, y + (a.jumpT > 0 ? -2 : 0), { pose: st === 'dangle' ? 'w1' : st, face: a.face || 1, blink: T > a.blinkAt && T < a.blinkAt + 0.15, dangle: st === 'dangle' });
    if (T > a.blinkAt + 0.15) a.blinkAt = T + R(2, 6);
    return;
  }
  const o = poseOf(a); a._dy = o.dy;
  if (a.state !== 'held' && a.state !== 'fall' && a.state !== 'ride') { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(Math.round(a.x) - 4, Math.round(y), 8, 1); }
  if (sel === a) { const sx = Math.round(a.x), sy = Math.round(y); rect(g, sx - 6, sy + 1, 12, 1, '#dcff48'); rect(g, sx - 6, sy - 1, 1, 2, '#dcff48'); rect(g, sx + 5, sy - 1, 1, 2, '#dcff48'); }
  drawChar(g, a, a.x, y, o);
  if (a.item && (o.arms === 'carry' || a.state === 'at')) { if (o.arms === 'carry' || a.item === 'popcorn') drawItem(g, a.item === 'reel' && a.act === 'toss' ? 'paper' : a.item, a.x, y, o.dy); }
  if (a.act === 'toss' && a.state === 'at' && o.arms === 'carry') drawItem(g, 'paper', a.x, y, o.dy);
  if (working(a) && a.spot && a.spot.sit === 'desk') { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(' + RM[a.spot.room].glow + ',.16)'; g.fillRect(Math.round(a.x) - 4, Math.round(y) - 12, 6, 5); g.restore(); }
  if (a.isNewUntil > T && Math.floor(T * 3) % 2) rect(g, Math.round(a.x), Math.round(y) - 21 + o.dy, 1, 2, '#dcff48');
}
function layerOf(a) { if (a.state === 'ride') return 'lift'; if (a.state === 'at' && a.spot && a.spot.sit === 'desk') return 'desk'; if (a.state === 'at' && a.spot && a.spot.sit === 'seat') return 'seat'; return 'front'; }
function drawEmote(a) {
  if (!a.emote || a.emote.until < T) return;
  const k = a.emote.k, x = Math.round(a.x), top = Math.round(actorY(a)) - 17 + (a._dy || 0) - (a.kind === 'cat' ? -8 : 0), bob = calm ? 0 : Math.round(Math.sin(T * 5) * 1);
  if (k === 'sweat') { drawIcon(g, 'sweat', x + 5, top + 1 + bob); return; }
  const bx = x - 4, by = top - 10 + bob;
  rect(g, bx, by, 9, 8, k === '?' ? '#ffa23a' : '#f4f2ea'); rect(g, bx + 3, by + 8, 2, 1, k === '?' ? '#ffa23a' : '#f4f2ea');
  drawIcon(g, k, bx + 2, by + 1);
}
function drawParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.t / p.life, x = Math.round(p.x), y = Math.round(p.y);
    g.globalAlpha = Math.min(1, k * 1.6);
    if (p.kind === 'px' || p.kind === 'fw') rect(g, x, y, 1, 1, p.col);
    else if (p.kind === 'conf') rect(g, x, y, Math.floor(p.t * 10) % 2 ? 2 : 1, Math.floor(p.t * 10) % 2 ? 1 : 2, p.col);
    else if (p.kind === 'heart') drawIcon(g, 'heart', x - 2, y);
    else if (p.kind === 'note') drawIcon(g, 'note', x - 2, y, '#c6bfff');
    else if (p.kind === 'z') ptext(g, 'Z', x, y, '#9ab8ff');
    else if (p.kind === 'dust') rect(g, x, y, 1, 1, '#b8b8b0');
    else if (p.kind === 'steam') rect(g, x, y, 1, 2, 'rgba(230,230,255,.6)');
    else if (p.kind === 'smoke') { const s = 2 + Math.floor(p.t * 3); rect(g, x - 1, y - 1, s, s, 'rgba(120,120,130,.5)'); }
    else if (p.kind === 'paper') rect(g, x, y, 2, 2, '#e8e4dc');
    else if (p.kind === 'text') { g.globalAlpha = Math.min(1, k * 2); rect(g, x - 1, y - 1, tw(p.text) + 2, 7, '#14130f'); ptext(g, p.text, x, y, p.col); }
    g.globalAlpha = 1;
  }
  for (let i = packets.length - 1; i >= 0; i--) {
    const q = packets[i], tgt = q.pts[q.i + 1]; if (!tgt) { q.to.ping = T; packets.splice(i, 1); continue; }
    const dx = tgt[0] - q.x, dy = tgt[1] - q.y, d = Math.hypot(dx, dy), v = 260 * (1 / 60);
    if (d <= v) { q.x = tgt[0]; q.y = tgt[1]; q.i++; } else { q.x += (dx / d) * v; q.y += (dy / d) * v; }
    q.trail.unshift([Math.round(q.x), Math.round(q.y)]); q.trail.length = Math.min(q.trail.length, 8);
    q.trail.forEach(([x, y], n) => { g.globalAlpha = 1 - n / 8; rect(g, x - (n ? 0 : 1), y - (n ? 0 : 1), n ? 1 : 3, n ? 1 : 3, n ? q.col : '#f4f2ea'); }); g.globalAlpha = 1;
  }
}
function drawDrone() {
  const d = drone; if (!d.on) return; const x = Math.round(d.x), y = Math.round(d.y) + (calm ? 0 : Math.round(Math.sin(T * 10)));
  rect(g, x - 3, y, 7, 2, '#c9ced8'); rect(g, x - 5, y - 1, 3, 1, Math.floor(T * 20) % 2 ? '#8a90a0' : '#c9ced8'); rect(g, x + 3, y - 1, 3, 1, Math.floor(T * 20) % 2 ? '#c9ced8' : '#8a90a0'); rect(g, x, y + 2, 1, 1, '#ff5a3a');
  if (!d.back) { rect(g, x - 1, y + 3, 3, 3, '#f4f2ea'); rect(g, x - 1, y + 3, 3, 1, '#6a4a36'); }
}
function drawDark(dt) {
  for (const r of ROOMS) { if (!r.wall) continue; const F = FL[r.f]; const a = (1 - r.lit) * 0.42; if (a > 0.01) { g.fillStyle = 'rgba(4,4,10,' + a.toFixed(3) + ')'; g.fillRect(r.x0, F.top, r.x1 - r.x0, F.feet - F.top); } }
  for (const r of ROOMS) {
    const F = FL[r.f], top = r.id === 'roof' ? 8 : F.top;
    if (T - r.flash < 1.4) { const k = 1 - (T - r.flash) / 1.4, p = calm ? 1 : 0.5 + 0.5 * Math.sin(T * 14); const col = r.id === 'render' && rackFail ? '255,79,176' : '220,255,72'; g.strokeStyle = 'rgba(' + col + ',' + (0.8 * k * p).toFixed(2) + ')'; g.lineWidth = 1; g.strokeRect(r.x0 + 1.5, top + 1.5, r.x1 - r.x0 - 3, F.feet - top - 3); }
    if (r.ping && T - r.ping < 0.5) { g.fillStyle = 'rgba(244,242,234,' + (0.8 * (1 - (T - r.ping) / 0.5)).toFixed(2) + ')'; g.fillRect(r.cx - 2, F.top + 1, 5, 3); }
  }
}
function draw(dt) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawSky(dt); g.drawImage(shell, 0, 0); drawRooms(dt); drawProps();
  const L = { desk: [], seat: [], front: [] }; for (const a of actors) { const l = layerOf(a); if (L[l]) L[l].push(a); }
  drawLift(); L.desk.forEach(drawActor); drawDesks(); L.seat.forEach(drawActor); drawSeatBacks();
  L.front.sort((p, q) => (p.state === 'held') - (q.state === 'held')).forEach(drawActor);
  rect(g, 57, FL[2].top + 4, 1, FL[2].feet - FL[2].top - 4, 'rgba(160,180,255,.25)'); g.fillStyle = 'rgba(150,170,255,.06)'; g.fillRect(58, FL[2].top + 5, 60, FL[2].feet - FL[2].top - 5);
  drawDrone(); drawParticles(dt); drawDark(dt);
  for (const a of actors) drawEmote(a);
  drawRain(dt); drawWipe();
}


// ------------------------------------------------------------------------- camera (integer scale only)
const cam = { cssW: 600, cssH: 400, x: 0, y: 0, gx: 0, gy: 0, z: 0, scale: 2, fit: 2, dpr: 1, vw: W, vh: H, ox: 0, oy: 0, follow: false };
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, OPT.maxDpr || Infinity), cw = stage.clientWidth || 600;
  const tvH = tv ? Math.max(200, window.innerHeight - ($id('tvbar').offsetHeight || 80)) : 0;
  const cx = cam.gx + cam.vw / 2, cy = cam.gy + cam.vh / 2, dx0 = cam.x - cam.gx, dy0 = cam.y - cam.gy;
  // OPT.fill (the app's home page): FIT fills the room left on screen below the stage's top, width and height, at any
  // scale (not only whole numbers), so the tower always takes the screen it has
  let fillH = 0;
  if (OPT.fill && !tv) {
    const host = stage.getRootNode().host, sc = host && host.closest ? host.closest('.main') : null;
    const top = stage.getBoundingClientRect().top - (sc ? sc.getBoundingClientRect().top - sc.scrollTop : -window.scrollY);
    fillH = Math.max(260, Math.floor((sc ? sc.clientHeight : window.innerHeight) - top - 20));
  }
  cam.dpr = dpr; cam.fit = tv ? Math.max(1, Math.floor(Math.min((cw * dpr) / W, (tvH * dpr * 1.04) / H))) : fillH ? Math.max(1, Math.min((cw * dpr) / W, (fillH * dpr) / H)) : Math.max(1, Math.floor((cw * dpr) / W + 0.15)); cam.scale = cam.fit + cam.z;
  const maxH = fillH || Math.max(260, Math.floor(window.innerHeight * 0.82));
  const ch = tv ? tvH : Math.min(Math.ceil((H * cam.scale) / dpr), maxH);
  cam.cssW = cw; cam.cssH = ch;
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  vx.imageSmoothingEnabled = false;
  cam.vw = cv.width / cam.scale; cam.vh = cv.height / cam.scale;
  cam.ox = Math.max(0, Math.floor((cv.width - W * cam.scale) / 2)); cam.oy = Math.max(0, Math.floor((cv.height - H * cam.scale) / 2));
  stage.classList.toggle('compact', cam.scale / dpr < 1.75);
  const narrow = cw < 560; if (narrow !== cam.narrow && !labelsTouched) { cam.narrow = narrow; stage.classList.toggle('nolabels', narrow); $id('labels').setAttribute('aria-pressed', String(!narrow)); }
  cam.gx = cx - cam.vw / 2; cam.gy = cy - cam.vh / 2; clampCam(true); if (!calm) { cam.x += dx0; cam.y += dy0; }
  cv.classList.toggle('can-grab', W > cam.vw + 1 || H > cam.vh + 1);
  if (OPT.frozen && actors.length) { present(); syncDom(); }
}
function clampCam(snap) {
  cam.gx = clamp(cam.gx, 0, Math.max(0, W - cam.vw)); cam.gy = clamp(cam.gy, 0, Math.max(0, H - cam.vh));
  if (snap || calm) { cam.x = cam.gx; cam.y = cam.gy; }
}
function setZoom(z) { cam.z = z; ROOT.querySelectorAll('[data-z]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.z === z))); layout(); }
function lookAt(wx, wy) { cam.gx = wx - cam.vw / 2; cam.gy = wy - cam.vh / 2; clampCam(); }
function focusRoom(id) {
  ROOT.querySelectorAll('#rooms button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.r === id)));
  if (id === 'all') { setZoom(0); lookAt(W / 2, H / 2); return; }
  const r = RM[id]; if (cam.z === 0) setZoom(1); const F = FL[r.f]; lookAt(r.cx, r.id === 'roof' ? 36 : (F.top + F.feet) / 2);
}
function present() {
  vx.setTransform(1, 0, 0, 1, 0, 0); vx.imageSmoothingEnabled = false;
  vx.fillStyle = SKY[0]; vx.fillRect(0, 0, cv.width, cv.height);
  if (cam.ox > 0) { const s = cam.scale, y0 = cam.oy - Math.round(cam.y * s), x0 = cam.ox - Math.round(cam.x * s); for (let k = 1; x0 - k * W * s + W * s > 0 || x0 + k * W * s < cv.width; k++) { vx.drawImage(city, 0, 0, W, H, x0 - k * W * s, y0, W * s, H * s); vx.drawImage(city, 0, 0, W, H, x0 + k * W * s, y0, W * s, H * s); } vx.fillStyle = 'rgba(5,4,12,.35)'; vx.fillRect(0, 0, x0, cv.height); vx.fillRect(x0 + W * s, 0, cv.width, cv.height); }
  vx.drawImage(world, 0, 0, W, H, cam.ox - Math.round(cam.x * cam.scale), cam.oy - Math.round(cam.y * cam.scale), W * cam.scale, H * cam.scale);
}
const toScreen = (wx, wy) => [((wx - cam.x) * cam.scale + cam.ox) / cam.dpr, ((wy - cam.y) * cam.scale + cam.oy) / cam.dpr];
function toWorld(e) { const rc = cv.getBoundingClientRect(); const px = (e.clientX - rc.left) * cam.dpr, py = (e.clientY - rc.top) * cam.dpr; return { x: cam.x + (px - cam.ox) / cam.scale, y: cam.y + (py - cam.oy) / cam.scale }; }

// ------------------------------------------------------------------------- touching the crew: click = say hi, hold = pet, drag = pick up
const ptr = { in: false, wx: 0, wy: 0, down: false, sx: 0, sy: 0, t0: 0, target: null, mode: null, petT: 0 };
let sel = null;
function hitActor(wx, wy) {
  for (let i = actors.length - 1; i >= 0; i--) { const a = actors[i], y = actorY(a) + (a._dy || 0); const h = a.kind === 'cat' ? 8 : 17; if (wx >= a.x - 5.5 && wx <= a.x + 5.5 && wy >= y - h && wy <= y + 1.5) return a; }
  return null;
}
function pickup(a) {
  if (a.state === 'ride') return false;
  leaveLiftQueues(a); release(a); a.steps = []; a.state = 'held'; a.heldSince = T; a.py = actorY(a); a.heldMood = a.kind === 'cat' ? 'n' : pick(['grin', 'surp', 'happy', 'grin']);
  if (a.chatWith) { a.chatWith.chatWith = null; a.chatWith = null; }
  say(a, a.kind === 'cat' ? 'Mrrp?!' : line(a, 'up'), 2.2, true); sfx.poke(a.pitch || 600);
  if (a.kind === 'crew') a.stress += 8;
  a.stats.pickups++;
  return true;
}
function drop(a, wx, wy) {
  a.f = floorAtY(wy); a.x = clamp(wx, XMIN, XMAX); a.py = Math.min(wy, FL[a.f].feet); a.vy = 0; a.state = 'fall';
  if (a.kind === 'crew' && (!a.lastDropMem || T - a.lastDropMem > 60)) { a.lastDropMem = T; remember(a, 'You picked me up and dropped me in the ' + roomAt(a.f, a.x).name.toLowerCase() + '.'); }
}
function poke(a) {
  a.jumpT = 0.35; sfx.poke(a.pitch || 600); expr(a, 'surp', 0.35);
  setTimeout(() => expr(a, 'happy', 1.4), 350);
  if (a.kind === 'cat') { say(a, pick(['Mrrp?', 'Mew.', '...mrow']), 1.6, true); return; }
  if (rand() < 0.3) emote(a, '!', 1); else say(a, line(a, 'poke'), 2.2, true);
}
function cheer(a) {
  a.stats.cheers++; a.cheerUntil = T + 1.8; a.spark = clamp(a.spark + 15, 0, 100); say(a, line(a, 'cheer'), 2.2, true); emote(a, 'heart', 1.5); sfx.ok();
  confetti(a.x, actorY(a) - 22, 24); if (calm) burst(a.x, actorY(a) - 16, 3, ['#ffe14d']);
  actors.filter((b) => b !== a && b.kind === 'crew' && b.f === a.f && Math.abs(b.x - a.x) < 90 && b.state === 'at').forEach((b) => { b.clapUntil = T + 1.3; });
  if (!a.lastCheerMem || T - a.lastCheerMem > 60) { a.lastCheerMem = T; remember(a, 'You cheered me on.'); }
}
function petBurst(a) { let n = 0; const iv = setInterval(() => { hearts(a, 1); sfx.pet(); a.spark = clamp(a.spark + 3, 0, 100); a.blushUntil = T + 1; expr(a, 'love', 0.5); if (++n >= 5) { clearInterval(iv); a.stats.pets++; say(a, line(a, 'pet') || 'Prrr.', 2, true); } }, 220); if (!a.lastPetMem || T - a.lastPetMem > 60) { a.lastPetMem = T; remember(a, 'You gave me a pat.'); } }
cv.addEventListener('pointerdown', (e) => {
  const p = toWorld(e); ptr.down = true; ptr.sx = e.clientX; ptr.sy = e.clientY; ptr.t0 = performance.now(); ptr.target = hitActor(p.x, p.y); ptr.mode = null; ptr.cx0 = cam.gx; ptr.cy0 = cam.gy;
  try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
});
cv.addEventListener('pointermove', (e) => {
  const p = toWorld(e); ptr.in = true; ptr.wx = p.x; ptr.wy = p.y;
  if (!ptr.down) { hovered = hitActor(p.x, p.y); cv.classList.toggle('on-actor', !!hovered); return; }
  const moved = Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 5;
  if (!ptr.mode && moved) { if (ptr.target && pickup(ptr.target)) { ptr.mode = 'drag'; sel = ptr.target; } else if (!ptr.target && (W > cam.vw + 1 || H > cam.vh + 1)) ptr.mode = 'pan'; }
  if (ptr.mode === 'drag') { const a = ptr.target; a.x = clamp(p.x, 8, W - 8); a.py = clamp(p.y + 11, 12, H - 2); cv.classList.add('dragging'); }
  if (ptr.mode === 'pan') { cam.gx = ptr.cx0 - ((e.clientX - ptr.sx) * cam.dpr) / cam.scale; cam.gy = ptr.cy0 - ((e.clientY - ptr.sy) * cam.dpr) / cam.scale; cam.follow = false; setFollowBtn(); clampCam(true); }
});
function endPointer(e) {
  if (!ptr.down) return; ptr.down = false; cv.classList.remove('dragging');
  const a = ptr.target, p = toWorld(e);
  if (ptr.mode === 'drag') drop(a, p.x, p.y);
  else if (ptr.mode === 'pet') { a.petting = false; a.stats.pets++; say(a, line(a, 'pet') || 'Prrr.', 2, true); if (!a.lastPetMem || T - a.lastPetMem > 60) { a.lastPetMem = T; remember(a, 'You gave me a pat.'); } }
  else if (!ptr.mode && a) { poke(a); select(a); }
  else if (!ptr.mode && !a) { const f = floorAtY(p.y), r = roomAt(f, p.x); if (r && p.x > 50 && p.x < 520) openRoom(r.id); }
  ptr.mode = null; ptr.target = null;
}
cv.addEventListener('pointerup', endPointer); cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointerleave', () => { ptr.in = false; hovered = null; });
function petTick(dt) {
  if (ptr.down && ptr.target && !ptr.mode && performance.now() - ptr.t0 > 350 && ptr.target.state !== 'ride') { ptr.mode = 'pet'; ptr.target.petting = true; ptr.petT = 1; select(ptr.target); }
  if (ptr.mode === 'pet') { const a = ptr.target; ptr.petT += dt; if (ptr.petT > 0.24) { ptr.petT = 0; hearts(a, 1); sfx.pet(); a.spark = clamp(a.spark + 2.5, 0, 100); a.blushUntil = T + 1.2; } }
}

// ------------------------------------------------------------------------- DOM: tags, bubbles, ticker, worker card, panels
const dirty = { jobs: true, needs: true, crew: true, pub: true };
function makeTag(a) {
  a.tagEl = document.createElement('button'); a.tagEl.type = 'button'; a.tagEl.className = 'tag' + (a.kind === 'cat' ? ' cat' : '');
  a.tagEl.addEventListener('click', () => { select(a); poke(a); });
  a.bubEl = document.createElement('div'); a.bubEl.className = 'bubble'; a.bubEl.hidden = true;
  layer.append(a.tagEl, a.bubEl); a._tag = '';
}
const oniBubEl = document.createElement('div'); oniBubEl.className = 'bubble oni'; oniBubEl.hidden = true; layer.append(oniBubEl);
function doing(a) {
  if (a.kind === 'cat') return a.state === 'held' ? ['being carried by you', 'carried'] : a.act === 'sleep' ? ['asleep somewhere warm', 'asleep'] : ['being a cat', 'cat'];
  if (a.state === 'held') return ['being carried by you', 'carried'];
  if (a.state === 'fall' || a.state === 'land') return ['landing', 'landing'];
  if (a.waitAsk) return ['waiting for your OK', 'needs you'];
  if (a.fixJob) return ['fixing the failed render of "' + a.fixJob.title + '"', 'fixing'];
  if (a.compact) return [a.state === 'at' && a.act === 'coffee' ? 'short break while the session compacts' : 'heading for a short break', 'break'];
  if (a.state === 'waitlift') return [a.task ? 'waiting for the lift, then "' + a.task.title + '"' : 'waiting for the lift', 'lift'];
  if (a.state === 'ride') return [a.task ? 'in the lift, then "' + a.task.title + '"' : 'in the lift', 'lift'];
  if (a.task) {
    const st = STAGES[a.task.si];
    if (st.id === 'check' && a.item !== 'reel') return ['fetching the film of "' + a.task.title + '"', 'fetching'];
    if (a.state === 'at' && a.act === 'work') return [ROLES[a.role].verb + ' "' + a.task.title + '"', ROLES[a.role].short];
    if (a.task.live) return [ROLES[a.role].verb + ' "' + a.task.title + '" (heading to the desk)', ROLES[a.role].short];
    return ['on the way to work on "' + a.task.title + '"', 'walking'];
  }
  const m = { coffee: ['getting coffee', 'coffee'], couch: ['on the couch', 'chilling'], nap: ['napping on the couch', 'napping'], arcade: ['playing arcade', 'arcade'], doodle: ['doodling on the whiteboard', 'doodling'], window: ['watching the rain', 'free'], frame: ['straightening a crooked frame', 'tidying'], chat: ['chatting with ' + (a.chatWith ? a.chatWith.name : 'a friend'), 'chatting'], toss: ['throwing paper at the bin', 'free'], pace: ['pacing and thinking', 'thinking'], tinker: ['tinkering in the engine room', 'tinkering'], roofview: ['up on the roof', 'free'], vault: ['looking at the styles', 'browsing'], watch: ['watching the cut', 'watching'], deskidle: ['at the desk, free for work', 'free'], wander: ['walking around', 'free'], done: ['just finished', 'done'], leave: ['heading home', 'leaving'], travel: ['walking', 'walking'] };
  return m[a.act] || ['free for work', 'free'];
}
function mood(a) {
  if (a.kind === 'cat') return ['heart', 'Content'];
  if (a.state === 'held') return ['!', 'Surprised'];
  if (a.waitAsk) return ['?', 'Waiting for you'];
  if (a.fixJob || a.stress > 45) return ['sweat', 'Stressed'];
  if (a.compact) return ['zzz', 'Needs a break'];
  if (a.act === 'nap' && a.state === 'at') return ['zzz', 'Napping'];
  if (a.energy < 25) return ['zzz', 'Tired'];
  if (a.spark > 80) return ['heart', 'Happy'];
  if (working(a)) return ['focus', 'Focused'];
  return ['note', 'Easy'];
}
function syncDom() {
  const compact = stage.classList.contains('compact');
  for (const a of actors) {
    const y = actorY(a) + (a._dy || 0), [sx, sy] = toScreen(a.x, y - (a.kind === 'cat' ? 9 : 18));
    const off = sx < -30 || sy < -10 || sx > cam.cssW + 30 || sy > cam.cssH + 30;
    const d = doing(a)[1];
    const html = a.kind === 'cat' ? esc(a.name) : esc(a.name) + (compact ? '' : '<span class="lv">' + a.lv + '</span>') + '<small>' + esc(d) + '</small>';
    if (html !== a._tag) { a.tagEl.innerHTML = html; a._tag = html; a.tagEl.setAttribute('aria-label', a.kind === 'cat' ? a.name + ', the base cat' : a.name + ', ' + ROLES[a.role].label + ', ' + doing(a)[0]); }
    a.tagEl.hidden = off; a.tagEl.classList.toggle('sel', sel === a); a.tagEl.classList.toggle('ask', !!a.waitAsk);
    if (!off) a.tagEl.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px) translate(-50%,-100%)';
    const showB = a.bub && a.bub.until > T && !off;
    a.bubEl.hidden = !showB;
    if (showB) { if (a.bubEl.textContent !== a.bub.text) a.bubEl.textContent = a.bub.text; if (a._thFor !== a._tag && !a.tagEl.hidden) { a._thFor = a._tag; a._th = a.tagEl.offsetHeight; } const th = stage.classList.contains('nolabels') && sel !== a ? 2 : (a._th || 26) + 6; a.bubEl.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy - th) + 'px) translate(-50%,-100%)'; }
  }
  const ob = ONI.bub && ONI.bub.until > T; oniBubEl.hidden = !ob;
  if (ob) { if (oniBubEl.textContent !== ONI.bub.text) oniBubEl.textContent = ONI.bub.text; const [sx, sy] = toScreen(ONI.x, FL[3].feet - 46); oniBubEl.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px) translate(-50%,-100%)'; }
}
const tickerEl = $id('ticker');
function ticker(icon, label, text, ask) {
  const d = document.createElement('div'); d.className = 'tick' + (ask ? ' ask' : ''); d.innerHTML = iconImg(icon) + '<b>' + esc(label) + '</b><span>' + esc(text) + '</span>';
  tickerEl.prepend(d); while (tickerEl.children.length > 3) tickerEl.lastChild.remove(); setTimeout(() => d.remove(), 4800);
}
const feedEl = $id('feed');
function log(kind, text) {
  const d = document.createElement('div'); d.className = kind === 'oni' ? 'oni' : kind === 'ask' ? 'ask' : '';
  d.innerHTML = '<time>' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · ' + (kind === 'oni' ? 'Oni' : kind === 'ask' ? 'Needs you' : kind === 'you' ? 'You' : 'Crew') + '</time>' + esc(text);
  feedEl.prepend(d); while (feedEl.children.length > 40) feedEl.lastChild.remove();
}
// worker card
const cardEl = $id('card');
let cardFor = null, portrait = null;
const pcan = document.createElement('canvas'); pcan.width = 12; pcan.height = 18; const pctx = pcan.getContext('2d');
function select(a) { sel = a; if (cardFor !== a) renderCard(a); dirty.crew = true; if (cam.follow) setFollowBtn(); }
function renderCard(a) {
  cardFor = a; if (!a) { cardEl.hidden = true; return; }
  cardEl.hidden = false;
  const fr = a.friend && A[a.friend] ? (A[a.friend].kind === 'cat' ? A[a.friend].name + ' the cat' : A[a.friend].name) : 'not yet';
  const role = a.kind === 'cat' ? 'BASE CAT' : ROLES[a.role].label.toUpperCase();
  cardEl.innerHTML = '<div class="top"><canvas width="60" height="90" aria-hidden="true"></canvas><div style="min-width:0;flex:1"><div class="nm">' + esc(a.name) + '</div><div class="rl" id="cRole">' + role + '</div><p class="ps">' + esc(a.persona || 'A small robot cat. Sleeps on warm render racks. Nobody knows who built it.') + '</p></div><button class="x" type="button" aria-label="Close">&#xd7;</button></div>' +
    '<div class="body"><div class="now" id="cNow"></div><div class="mood" id="cMood"></div>' +
    (a.kind === 'crew' ? '<div class="meter"><span>Energy</span><span class="tr"><i id="cEn"></i></span><b id="cEnN"></b></div><div class="meter"><span id="cLv"></span><span class="tr"><i id="cXp"></i></span><b id="cXpN"></b></div><div class="lbl" style="text-transform:none;letter-spacing:0;font-size:11px">Energy is how much room is left in this session\'s memory. When it runs out, the session compacts: a coffee break.</div>' +
      '<dl class="facts"><dt>Shipped</dt><dd id="cShip"></dd><dt>Best friend</dt><dd>' + esc(fr) + '</dd><dt>Likes</dt><dd>' + esc(a.likes || '') + '</dd></dl><div><div class="lbl">Remembers</div><ul class="mem" id="cMem"></ul></div>' : '') +
    (a.kind === 'crew' ? '<div class="lookf"><label class="lbl" for="cLookIn">Change look with Claude</label><div class="lrow" data-needai hidden><input id="cLookIn" maxlength="120" placeholder="red mohawk and sunglasses"><button class="btn g s" type="button" id="cLookBtn" data-costbtn="Restyle">Restyle</button></div><p class="lnote" data-noai>Works when this page is opened in Claude.</p><p class="lnote" data-cost></p><p class="lnote" id="cLookNote" aria-live="polite"></p></div>' : '') +
    '<div class="acts">' + (a.kind === 'crew' ? '<button class="btn share s" type="button" data-a="share">Share card' + (a.cardNew ? ' <em class="newc">NEW</em>' : '') + '</button>' : '') + '<button class="btn g s" type="button" data-a="pet">Pet</button>' + (a.kind === 'crew' ? '<button class="btn g s" type="button" data-a="coffee">Send coffee</button><button class="btn g s" type="button" data-a="cheer">Cheer</button>' : '') + '<button class="btn o s" type="button" data-a="follow">Follow</button></div></div>';
  portrait = cardEl.querySelector('canvas').getContext('2d');
  const lb = cardEl.querySelector('#cLookBtn'); if (lb) { lb.onclick = () => lookWithClaude(a, cardEl.querySelector('#cLookIn').value, cardEl.querySelector('#cLookNote'), lb); cardEl.querySelector('#cLookIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') lb.click(); }); renderWallet(); aiReady(); }
  cardEl.querySelector('.x').onclick = () => { sel = null; renderCard(null); };
  cardEl.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.a; if (k === 'share') openShare(a); if (k === 'pet') petBurst(a); if (k === 'coffee') orderCoffee(a); if (k === 'cheer') cheer(a); if (k === 'follow') { cam.follow = true; if (cam.z === 0) setZoom(1); setFollowBtn(); } }));
  updateCard();
}
function updateCard() {
  const a = cardFor; if (!a) return; const $ = (id) => cardEl.querySelector('#' + id);
  const d = doing(a); let sub = '';
  if (a.task && a.kind === 'crew') { const j = a.task, st = STAGES[j.si]; sub = 'Step ' + (j.si + 1) + ' of 9, ' + st.label + ' · ' + Math.round(j.p * 100) + '% of this step · running ' + mmss(T - j.stageAt); }
  $('cNow').innerHTML = esc(d[0].charAt(0).toUpperCase() + d[0].slice(1)) + (sub ? '<small>' + esc(sub) + '</small>' : '');
  const m = mood(a); $('cMood').innerHTML = iconImg(m[0]) + '<span>' + esc(m[1]) + '</span>';
  if (a.kind !== 'crew') return;
  $('cEn').style.width = Math.round(a.energy) + '%'; $('cEnN').textContent = Math.round(a.energy) + '%';
  const need = 30 + a.lv * 15; $('cLv').textContent = 'Level ' + a.lv; $('cXp').style.width = Math.round((a.xp / need) * 100) + '%'; $('cXpN').textContent = a.xp + '/' + need;
  $('cShip').textContent = a.shipped + ' videos'; $('cRole').textContent = ROLES[a.role].label.toUpperCase() + ' · LEVEL ' + a.lv;
  const mh = a.mem.slice(0, 4).map((x) => '<li>' + esc(x.text) + '</li>').join('') || '<li>Nothing yet. Say hi.</li>'; if ($('cMem').innerHTML !== mh) $('cMem').innerHTML = mh;
}
function drawPortrait() {
  if (!cardFor || !portrait) return; const a = cardFor;
  pctx.clearRect(0, 0, 12, 18);
  if (a.kind === 'cat') drawCat(pctx, a, 6, 14, { pose: 'sit', face: 1, blink: Math.floor(T * 0.7) % 5 === 0 });
  else { const o = poseOf(a); drawChar(pctx, a, 6, 17, { expr: o.expr === 'focus' ? 'n' : o.expr, look: 0, arms: o.arms === 'type' || o.arms === 'ear' || o.arms === 'clip' ? 'down' : o.arms, frame: o.frame, legs: 'stand', blush: o.blush, talk: a.bub && a.bub.until > T && Math.floor(T * 8) % 2 }); }
  portrait.imageSmoothingEnabled = false; portrait.clearRect(0, 0, 60, 90); portrait.drawImage(pcan, 0, 0, 12, 18, 0, 0, 60, 90);
}
// crew roster
const crewEl = $id('crew');
function renderCrew() {
  crewEl.innerHTML = '';
  for (const a of actors) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cr'; b.innerHTML = '<canvas width="10" height="10" aria-hidden="true"></canvas><div style="min-width:0"><div class="n"></div><div class="d"></div></div><div class="m"></div>';
    b.addEventListener('click', () => { select(a); const y = actorY(a); if (cam.z === 0) setZoom(1); lookAt(a.x, y - 10); }); a.rowEl = b; a.rowCtx = b.querySelector('canvas').getContext('2d'); crewEl.append(b);
  }
  dirty.crew = false; updateCrew();
}
function updateCrew() {
  let n = 0;
  for (const a of actors) {
    if (!a.rowEl) continue; const d = doing(a), m = mood(a); if (working(a)) n++;
    const nm = esc(a.name) + (a.cardNew ? '<em class="newc">NEW CARD</em>' : '') + '<small>' + (a.kind === 'cat' ? 'cat' : ROLES[a.role].label + ' · Lv ' + a.lv) + '</small>';
    const n1 = a.rowEl.querySelector('.n'); if (n1.innerHTML !== nm) n1.innerHTML = nm;
    const d1 = a.rowEl.querySelector('.d'), dt0 = d[0].charAt(0).toUpperCase() + d[0].slice(1); if (d1.textContent !== dt0) d1.textContent = dt0;
    const mh = iconImg(m[0]) + esc(m[1]); const m1 = a.rowEl.querySelector('.m'); if (m1.innerHTML !== mh) m1.innerHTML = mh;
    a.rowEl.classList.toggle('sel', sel === a); a.rowEl.classList.toggle('ask', !!a.waitAsk);
    const c = a.rowCtx; c.clearRect(0, 0, 10, 10);
    if (a.kind === 'cat') { drawCat(c, a, 5, 9, { pose: 'sit', face: 1 }); } else { const o = poseOf(a); drawChar(c, a, 5, 17, { expr: o.back ? 'n' : o.expr, look: 0, legs: 'none', arms: 'down' }); }
  }
  $id('crewN').textContent = crew().length + ' sessions · ' + n + ' working';
}
// needs you, in flight, published
const needsEl = $id('needs');
function renderNeeds() {
  dirty.needs = false; needsEl.classList.toggle('none', !needs.length);
  needsEl.hidden = !!OPT.live && !needs.length;
  if (!needs.length) { needsEl.innerHTML = '<div class="ph"><h2>Needs you</h2></div><p class="calm-empty">Nothing needs you. The crew asks before anything costs money or goes public.</p>'; return; }
  const pubs = needs.filter((n) => n.kind === 'publish'), rest = needs.filter((n) => n.kind !== 'publish');
  const one = (n) => '<div class="need"><div class="tx"><b>' + esc(n.title) + '</b><span>' + esc(n.text) + (n.who ? ' ' + esc(n.who.name) + ' is waiting.' : '') + '</span></div><button class="btn g s" type="button" data-ok="' + n.id + '">' + (n.okLabel || (n.kind === 'publish' ? 'Publish' : 'Start build')) + '</button><button class="btn o s" type="button" data-no="' + n.id + '">' + (n.noLabel || 'Not now') + '</button></div>';
  const group = pubs.length > 1 ? '<div class="need"><div class="tx"><b>' + pubs.length + ' videos are ready to publish</b><span>' + pubs.map((n) => esc(n.j ? n.j.title : n.title)).join(', ') + '. Checked, and they go public on your channel.</span></div><button class="btn g s" type="button" data-okall="1">Publish all</button><button class="btn o s" type="button" data-one="1">One by one</button></div>' : '';
  needsEl.innerHTML = '<div class="ph"><h2>Needs you</h2><span class="cnt">' + (rest.length + (pubs.length ? 1 : 0)) + '</span></div>' + rest.map(one).join('') + (pubs.length > 1 && !showOneByOne ? group : pubs.map(one).join(''));
}
let showOneByOne = false;
needsEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.okall) { needs.filter((n) => n.kind === 'publish').map((n) => n.id).forEach((id) => resolveAsk(id, true)); } if (b.dataset.one) { showOneByOne = true; renderNeeds(); } if (b.dataset.ok) resolveAsk(b.dataset.ok, true); if (b.dataset.no) resolveAsk(b.dataset.no, false); });
const flightEl = $id('flight');
function renderFlight() {
  dirty.jobs = false; const list = jobs.filter((j) => j.state !== 'done');
  $id('flightN').textContent = list.length + ' videos';
  const focusKey = ROOT.activeElement && ROOT.activeElement.dataset ? ROOT.activeElement.dataset.watch || ROOT.activeElement.dataset.resume : null;
  flightEl.innerHTML = list.map((j) => {
    const st = STAGES[j.si];
    const chips = STAGES.map((s, i) => '<i class="' + (i < j.si ? 'done' : i === j.si ? (j.state === 'ask' ? 'ask' : 'now') : '') + '" title="' + s.label + '"></i>').join('');
    let what;
    if (j.state === 'ask') what = 'Waiting for your OK';
    else if (j.state === 'paused') what = 'Parked (you said not now)';
    else if (j.state === 'fail') what = st.label + ': failed, ' + (rackFail ? 'being fixed' : 'retrying');
    else if (j.state === 'wait') what = st.label + ': next in line';
    else if (!st.role) what = st.label + ' · render farm' + (j.retries ? ' · retry ' + j.retries : '');
    else what = st.label + ' · ' + (j.crew ? j.crew.name + ' ' + ROLES[j.crew.role].short : '');
    const btn = j.state === 'paused' ? '<button class="btn o s" type="button" data-resume="' + j.id + '">Resume</button>' : '<button class="btn o s" type="button" data-watch="' + j.id + '">' + (j.projectId ? 'Open' : 'Watch') + '</button>';
    return '<div class="job"><div class="tp"><span class="t">' + esc(j.title) + (j.isNew > T ? '<em>NEW</em>' : '') + '</span><span class="el">' + (j.live ? '' : mmss(T - j.started) + ' total') + '</span></div><div class="chips" aria-label="Step ' + (j.si + 1) + ' of 9: ' + st.label + '">' + chips + '</div>' +
      '<div class="rw"><span>Step ' + (j.si + 1) + '/9 · ' + esc(what) + '</span><span class="grow"></span>' + (j.state === 'active' ? '<span>' + (j.live && !(j.p > 0) ? '' : Math.round(j.p * 100) + '% of this step · ') + 'running ' + mmss(T - j.stageAt) + '</span>' : '') + btn + '</div>' +
      (j.state === 'active' && !(j.live && !(j.p > 0)) ? '<div class="pbar"><i style="width:' + Math.round(j.p * 100) + '%"></i></div>' : '') + '</div>';
  }).join('') || '<p class="calm-empty">Nothing in flight. Start a video above.</p>';
  if (focusKey) { const f = flightEl.querySelector('[data-watch="' + focusKey + '"],[data-resume="' + focusKey + '"]'); if (f) f.focus(); }
}
flightEl.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.resume) { const j = jobs.find((x) => x.id === +b.dataset.resume); if (j) { j.state = 'wait'; j.approved = false; log('you', 'You resumed "' + j.title + '".'); dirty.jobs = true; } }
  if (b.dataset.watch) { const j = jobs.find((x) => x.id === +b.dataset.watch); if (!j) return; if (j.projectId && OPT.onOpen) { OPT.onOpen(j.projectId); return; } const st = STAGES[j.si]; focusRoom(st.room); if (j.crew) select(j.crew); }
});
function renderPub() { dirty.pub = false; $id('pubN').textContent = published.length + ' total'; $id('pub').innerHTML = published.slice(0, 6).map((p) => '<li><span>' + esc(p.title) + '</span><span>' + ago(p.at) + '</span></li>').join(''); }
function ago(t) { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; }
let lastSum = '';
function renderSum() {
  const fl = jobs.filter((j) => j.state !== 'done').length, w = crew().filter(working).length, c = crew().length;
  const s = '<b>' + fl + ' videos</b> in flight, <b>' + w + ' of ' + c + '</b> crew working' + (needs.length ? ', <span class="y">' + needs.length + ' need' + (needs.length > 1 ? '' : 's') + ' you</span>.' : '. Nothing needs you.');
  if (s !== lastSum) { lastSum = s; $id('sum').innerHTML = s; }
}
// room drawer
const drawerEl = $id('drawer');
function openRoom(id) {
  const r = RM[id]; const list = INTEG.filter((m) => m.room === id); const who = crew().filter((a) => a.f === r.f && a.x >= r.x0 && a.x <= r.x1 && a.state !== 'ride');
  drawerEl.hidden = false;
  drawerEl.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><h3>' + esc(r.name) + '</h3><button class="x" type="button" aria-label="Close">&#xd7;</button></div><p>' + (who.length ? 'Here now: ' + who.map((a) => esc(a.name)).join(', ') + '.' : 'Nobody here right now.') + '</p>' +
    (list.length ? '<ul>' + list.map((m) => '<li>' + esc(m.name) + '<span class="st ' + m.st + '"><i></i>' + ST_WORD[m.st] + '</span><small>' + esc(m.detail) + '</small></li>').join('') + '</ul>' : '<p>No connections in this room.</p>');
  drawerEl.querySelector('.x').onclick = () => { drawerEl.hidden = true; };
}

// ------------------------------------------------------------------------- simulation step
let watchT = 0;
function sim(dt) {
  liftStep(dt);
  lift.wait.forEach((w) => { const same = lift.wait.filter((q) => q.from === w.from); w.a.x = DOOR + 3 + same.indexOf(w) * 5; });
  for (const a of actors) updActor(a, dt);
  simJobs(dt); droneStep(dt); petTick(dt);
  // watch party: free crew drift to the screening room while a cut plays
  watchT -= dt;
  if (watchT <= 0) { watchT = 3; const cj = activeAt('check'); if (cj && cj.crew && cj.crew.item === 'reel' && working(cj.crew)) { const free = crew().filter((a) => !a.task && !a.waitAsk && !a.fixJob && a.state === 'at' && ['couch', 'window', 'wander', 'deskidle', 'roofview', 'pace'].includes(a.act)); const s = freeOf(SP.seats); if (free.length && s && SP.seats.filter((q) => q.occ).length < 3 && rand() < 0.6) { const a = pick(free); goTo(a, s, 'watch'); say(a, pick(['Ooh, a new cut.', 'Popcorn time.', 'Let me see!']), 2); } } }
  // the cat on Vex's keyboard
  const cat = catA(); if (cat && cat.state === 'at' && cat.spot && cat.spot.keyboard && !cat.kbDone && T - cat.arrivedAt > 2.5) { cat.kbDone = true; const v = byRole('script'); if (v) { say(v, cat.name + '! Off the keyboard.', 2.4, true); expr(v, 'surp', 1.2); } cat.timer = 1.4; }
  if (cat && cat.state === 'move') cat.kbDone = false;
  if (frameTilt === 0 && rand() < dt * 0.012) frameTilt = pick([1, 2, -1]);
  // camera glide + follow
  if (cam.follow && sel) lookAt(sel.x, actorY(sel) - 12);
  const k = calm ? 1 : Math.min(1, dt * 6); cam.x += (cam.gx - cam.x) * k; cam.y += (cam.gy - cam.y) * k;
}
function slowUI() {
  if (dirty.crew) renderCrew(); else updateCrew();
  if (dirty.needs) renderNeeds();
  renderFlight(); if (dirty.pub) renderPub(); renderSum(); updateCard(); renderTV();
  if (tv) { tvIdle += 0.4; if (tvIdle > 3) baseEl.classList.add('idle'); }
  if (!OPT.live) for (const ch of CHANNELS) ch.views += Math.floor(rand() * (ch.views / 4000 + 2));
  if (!OPT.live && OPT.hearts !== false && rand() < 0.006) heartFrom(pick(['@mika', '@dev_otter', '@lumen.cuts', '@sasha', '@neonfan']));
}

// ------------------------------------------------------------------------- TV mode: the whole base on a wall screen, with live numbers
let tv = false, tvIdle = 0;
const baseEl = $id('base'), tvbarEl = $id('tvbar');
function setTV(on) {
  tv = on; baseEl.classList.toggle('tv', on); tvbarEl.hidden = !on; drawerEl.hidden = true;
  if (on) { renderTV(); try { const p = baseEl.requestFullscreen && baseEl.requestFullscreen(); if (p && p.catch) p.catch(() => { /* the frame may not allow it: the page still fills the window */ }); } catch (e) { /* same */ } $id('tvExit').focus(); }
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  cam.z = 0; ROOT.querySelectorAll('[data-z]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.z === '0'))); layout(); lookAt(W / 2, H / 2); clampCam(true);
}
function renderTV() {
  if (!tv) return;
  const w = crew().filter(working).length, c = crew().length, fl = jobs.filter((j) => j.state !== 'done').length, views = CHANNELS.reduce((s, x) => s + x.views, 0);
  const cell = (k, v, sm, cls) => '<div class="k' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b>' + (sm ? '<small>' + sm + '</small>' : '') + '</div>';
  tvbarEl.innerHTML = cell('Working now', w + ' of ' + c, 'Claude sessions') + cell('In flight', fl + ' videos', needs.length ? needs.length + ' need you' : 'nothing needs you', needs.length ? 'ask' : '') + cell('Renders today', String(rendersToday), team.renders + ' all time') +
    (CHANNELS.length ? cell('Views, last 48 h', fmtN(views), CHANNELS.map((x) => x.handle + ' ' + fmtN(x.views)).join(' \u00b7 ')) : '') + cell('Tokens today', fmtN(tokens), OPT.live ? fmtN(team.tokens) + ' all time' : fmtN(team.saved) + ' saved') + (OPT.live ? '' : cell('Hearts today', String(heartsToday), 'from your brag page')) +
    cell(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), THEME.name, 'Oni HQ');
}
$id('tvBtn').addEventListener('click', () => setTV(true));
$id('tvExit').addEventListener('click', () => setTV(false));
onDoc('fullscreenchange', () => { if (!document.fullscreenElement && tv) setTV(false); });
baseEl.addEventListener('pointermove', () => { tvIdle = 0; baseEl.classList.remove('idle'); });
// ------------------------------------------------------------------------- controls
const roomsEl = $id('rooms');
[['all', 'ALL', null]].concat(ROOMS.map((r) => [r.id, r.name.toUpperCase(), r.glow])).forEach(([id, label, glow]) => {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.r = id; b.setAttribute('aria-pressed', String(id === 'all'));
  b.innerHTML = (glow ? '<i style="background:rgb(' + glow + ')"></i>' : '') + esc(label); b.addEventListener('click', () => { focusRoom(id); if (id !== 'all') openRoom(id); else drawerEl.hidden = true; }); roomsEl.append(b);
});
ROOT.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => setZoom(+b.dataset.z)));
const followBtn = $id('follow');
function setFollowBtn() { followBtn.setAttribute('aria-pressed', String(cam.follow)); }
followBtn.addEventListener('click', () => { cam.follow = !cam.follow; if (cam.follow && !sel) select(crew()[0]); if (cam.follow && cam.z === 0) setZoom(1); setFollowBtn(); });
let labelsTouched = false;
$id('labels').addEventListener('click', (e) => { labelsTouched = true; const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); stage.classList.toggle('nolabels', !on); });
const calmBtn = $id('calm');
function setCalm(v) { calm = v; calmBtn.setAttribute('aria-pressed', String(v)); if (rainNode) rainNode.gain.value = soundOn && !calm ? 0.04 : 0; }
calmBtn.addEventListener('click', () => setCalm(!calm)); setCalm(calm);
mq.addEventListener && mq.addEventListener('change', (e) => setCalm(e.matches));
$id('sound').addEventListener('click', (e) => { const on = !soundOn; setSound(on); e.currentTarget.setAttribute('aria-pressed', String(soundOn)); if (soundOn) sfx.ok(); });
const evsEl = $id('evs'); if (!OPT.dev) ROOT.querySelector('.sim').hidden = true;
EVENTS.forEach((ev) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ev'; b.innerHTML = iconImg(ev.icon) + esc(ev.label); b.addEventListener('click', () => { ev.run(); dirty.jobs = dirty.needs = true; slowUI(); }); evsEl.append(b); });
$id('dispatch').addEventListener('submit', (e) => { e.preventDefault(); if (OPT.onNewVideo) { OPT.onNewVideo(); return; } const inp = $id('task'); const t = inp.value.trim() || 'Gold granted twice'; inp.value = ''; newVideo(t.slice(0, 60)); log('you', 'You started "' + t.slice(0, 60) + '".'); slowUI(); });
onDoc('keydown', (e) => { if (e.key === 'Escape' && tv) { setTV(false); return; } if (e.key === 'Escape') { if (!drawerEl.hidden) drawerEl.hidden = true; else if (cardFor) { sel = null; renderCard(null); } } });


// ------------------------------------------------------------------------- share cards: a branded trading card per worker, and a crew photo
const WORDMARK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="268" viewBox="0 0 660 134"><rect x="8" y="8" width="118" height="118" rx="25" fill="#dcff48"/><path fill="#141510" fill-rule="evenodd" transform="translate(21 22) scale(.92)" d="M7 15L27 36L56 40L39 78L15 66L9 47Z M93 15L91 47L85 66L61 78L48 73L66 38L77 33Z"/><g fill="#f1f0e9" fill-rule="evenodd" transform="translate(158 39) scale(1.86) skewX(-9)"><path d="M0 0H9L18 23L26 0H35L23 32H13Z M40 0H49V32H40Z M55 0H79L87 8V24L79 32H55Z M64 8V24H75L78 21V11L75 8Z"/><path transform="translate(14 0)" d="M93 0H102L113 14L124 0H133V32H124V13L114 26H112L102 13V32H93Z M151 0H162L176 32H166L163 25H150L147 32H138Z M153 17H160L156.5 8Z M188 0H212L207 8H191L188 11V21L191 24H204V19H197V12H213V32H187L179 24V8Z M219 0H250L246 8H228V12H244V19H228V24H249V32H219Z"/></g></svg>';
const wordImg = new Image(); wordImg.src = 'data:image/svg+xml;base64,' + btoa(WORDMARK_SVG);
const QUIRK_LINES = {
  window: ['stares at the rain and calls it research', 'falls down a rabbit hole every hour'],
  toss: ['redoes everything five times', 'throws paper at the bin and misses half the time'],
  hum: ['hums between every single task', 'does vocal warmups at 3 am'],
  drums: ['air drums at the desk all day', 'thinks everything needs more bass'],
  doodle: ['doodles on the whiteboard when nobody is looking', 'draws cats on every sticky note'],
  tinker: ['fixes the render farm with a wrench', 'broke the drone and blamed nobody'],
  arcade: ['will not stop talking about the arcade high score', 'speedruns everything'],
  frame: ['straightens every crooked frame in the building', 'has opinions about my kerning'],
  nap: ['naps on the couch between jobs', 'only wakes up for a launch']
};
const QUIRK_STAT = { toss: ['PAPER MISSES', 'misses'], nap: ['NAPS', 'naps'], arcade: ['HIGH SCORES', 'hiscores'], frame: ['FRAMES FIXED', 'frames'], doodle: ['DOODLES', 'doodles'], tinker: ['TINKER SESSIONS', 'tinkers'], window: ['RAIN WATCHED', 'windows'], hum: ['SONGS HUMMED', 'songs'], drums: ['AIR SOLOS', 'solos'] };
const quirkOf = (a) => pick(QUIRK_LINES[a.quirk] || ['started yesterday and already rearranged the desk', 'asks if this is part of onboarding']);
function captionsFor(a) {
  if (!a) { const c = crew(), mvp = mvpOf(); return [OPT.live ? 'my ai video crew: ' + team.renders + ' renders, ' + team.edits + ' Claude edits, 0 days off. #VidMage #OniHQ' : 'my ai dream team: ' + team.delivered + ' videos delivered, ' + fmtN(team.saved) + ' tokens saved, 0 days off. #VidMage #OniHQ', 'this is my video dream team. they nap, they doodle, they ship. ' + team.delivered + ' videos and counting. #VidMage', 'mvp of the month: ' + mvp.name + ' the ' + ROLES[mvp.role].label.toLowerCase() + '. the cat gets an honorable mention. #VidMage #OniHQ', 'meet the dream team: ' + c.slice(0, 5).map((x) => x.name).join(', ') + ' and a robot cat called ' + catA().name + '. #VidMage #OniHQ']; }
  const r = ROLES[a.role].label.toLowerCase(), s = a.stats;
  return [
    'my ai ' + r + ' ' + a.name + ' ' + quirkOf(a) + '. total weirdo. i love them anyway',
    a.name + ' has shipped ' + a.shipped + ' videos, had ' + s.coffee + ' coffees and got picked up by me ' + s.pickups + ' times. 10/10 coworker',
    'pov: your ai ' + r + ' ' + quirkOf(a),
    'hired an ai ' + r + '. it ' + quirkOf(a) + '. no notes',
    a.name + ' just hit level ' + a.lv + '. proud parent moment'
  ].map((t) => t + ' #VidMage #OniHQ');
}
function mvpOf() { return crew().reduce((m, a) => (a.shipped + a.lv * 2 > m.shipped + m.lv * 2 ? a : m), crew()[0]); }
function weirdo(a) { const q = QUIRK_STAT[a.quirk] ? a.stats[QUIRK_STAT[a.quirk][1]] : a.stats.cheers; return clamp(Math.round(55 + a.stats.pickups * 3 + q * 2 + a.stats.pets * 0.3 + (a.name.charCodeAt(0) % 9)), 0, 99); }
function wrap(x, text, maxW) { const words = String(text).split(' '); const lines = []; let l = ''; for (const w of words) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > maxW && l) { lines.push(l); l = w; } else l = t; } if (l) lines.push(l); return lines; }
function cardFrame(x, n, sub) {
  x.fillStyle = '#0d0e0a'; x.fillRect(0, 0, 1080, 1350);
  x.beginPath(); x.moveTo(40, 40); x.lineTo(980, 40); x.lineTo(1040, 100); x.lineTo(1040, 1310); x.lineTo(40, 1310); x.closePath();
  x.fillStyle = '#141510'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#dcff48'; x.stroke();
  if (wordImg.complete && wordImg.naturalWidth) x.drawImage(wordImg, 72, 72, 330, 67);
  x.textAlign = 'right'; x.fillStyle = '#a8ae98'; x.font = '600 26px "JetBrains Mono", monospace'; x.fillText(sub, 952, 100);
  x.fillStyle = '#dcff48'; x.fillText(n, 952, 136); x.textAlign = 'left';
}
function heroScene(x, cx, cy, hx, hy, hw, hh, scale) {
  x.save(); x.beginPath(); x.rect(hx, hy, hw, hh); x.clip();
  const cw = hw / scale, ch = hh / scale, sx = clamp(cx - cw / 2, 0, W - cw), sy = clamp(cy - ch / 2, 0, H - ch);
  x.imageSmoothingEnabled = false; x.drawImage(world, sx, sy, cw, ch, hx, hy, hw, hh);
  const gr = x.createLinearGradient(hx, 0, hx + hw, 0); gr.addColorStop(0, 'rgba(13,14,10,.55)'); gr.addColorStop(0.5, 'rgba(13,14,10,.18)'); gr.addColorStop(1, 'rgba(13,14,10,0)'); x.fillStyle = gr; x.fillRect(hx, hy, hw, hh);
  x.fillStyle = 'rgba(0,0,0,.22)'; for (let y = hy; y < hy + hh; y += 6) x.fillRect(hx, y, hw, 2);
  x.restore(); x.strokeStyle = '#3b4130'; x.lineWidth = 2; x.strokeRect(hx + 1, hy + 1, hw - 2, hh - 2);
}
function bigSprite(a, pose, s) { const c = document.createElement('canvas'); c.width = 12; c.height = 18; const k = c.getContext('2d'); if (a.kind === 'cat') drawCat(k, a, 6, 16, { pose: 'sit', face: 1 }); else drawChar(k, a, 6, 17, pose); const o = document.createElement('canvas'); o.width = 12 * s; o.height = 18 * s; const ok = o.getContext('2d'); ok.imageSmoothingEnabled = false; ok.drawImage(c, 0, 0, 12 * s, 18 * s); return o; }
async function fontsReady() { try { await Promise.all(['700 120px "Chakra Petch"', '600 26px "JetBrains Mono"', '500 34px Inter', '600 38px Inter'].map((f) => document.fonts.load(f))); } catch (e) { /* falls back to system fonts */ } if (!wordImg.complete) await new Promise((r) => { wordImg.onload = r; wordImg.onerror = r; }); }
async function workerCard(a) {
  await fontsReady();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const idx = crew().indexOf(a) + 1;
  cardFrame(x, 'No. ' + String(Math.max(1, idx)).padStart(3, '0') + ' / ' + String(crew().length).padStart(3, '0'), 'ONI HQ CREW CARD');
  // hero: their room, right now, with them big in front
  const hx = 76, hy = 166, hw = 928, hh = 560;
  heroScene(x, a.x, actorY(a) - 20, hx, hy, hw, hh, 6);
  const sp = bigSprite(a, { expr: a.waitAsk ? 'n' : 'grin', arms: a.cupUntil > T ? 'cup' : 'up', legs: 'stand', look: 0, blush: a.spark > 70 }, 26);
  { const rg = RM[(a.spot && a.spot.room) || (roomAt(a.f, a.x) || RM.core).id].glow, gl = x.createRadialGradient(hx + hw - 210, hy + hh - 230, 20, hx + hw - 210, hy + hh - 230, 330); gl.addColorStop(0, 'rgba(' + rg + ',.55)'); gl.addColorStop(1, 'rgba(' + rg + ',0)'); x.save(); x.beginPath(); x.rect(hx, hy, hw, hh); x.clip(); x.globalCompositeOperation = 'lighter'; x.fillStyle = gl; x.fillRect(hx, hy, hw, hh); x.restore(); }
  x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(hx + hw - 210, hy + hh - 14, 130, 16, 0, 0, Math.PI * 2); x.fill();
  x.drawImage(sp, hx + hw - 210 - sp.width / 2, hy + hh - sp.height - 6);
  // quote bubble
  const quote = (a.bub && a.bub.until > T && a.bub.text) || line(a, 'idle') || line(a, 'poke') || 'Hi.';
  x.font = '600 38px Inter, system-ui, sans-serif'; const ql = wrap(x, '"' + quote + '"', 420).slice(0, 3);
  const bh = 36 + ql.length * 48; x.fillStyle = '#f4f2ea'; x.fillRect(hx + 36, hy + 40, 470, bh); x.beginPath(); x.moveTo(hx + 506, hy + 60); x.lineTo(hx + 540, hy + 76); x.lineTo(hx + 506, hy + 92); x.fill();
  x.fillStyle = '#141510'; ql.forEach((l, i) => x.fillText(l, hx + 60, hy + 92 + i * 48));
  // level badge
  x.fillStyle = '#dcff48'; x.beginPath(); x.moveTo(hx + 36, hy + hh - 116); x.lineTo(hx + 216, hy + hh - 116); x.lineTo(hx + 236, hy + hh - 96); x.lineTo(hx + 236, hy + hh - 36); x.lineTo(hx + 36, hy + hh - 36); x.closePath(); x.fill();
  x.fillStyle = '#141510'; x.font = '600 24px "JetBrains Mono", monospace'; x.fillText('LEVEL', hx + 56, hy + hh - 86); x.font = '700 56px "Chakra Petch", system-ui, sans-serif'; x.fillText(String(a.lv), hx + 56, hy + hh - 44);
  // name, role, persona
  x.fillStyle = '#dcff48'; x.font = '600 26px "JetBrains Mono", monospace'; x.fillText(ROLES[a.role].label.toUpperCase() + '  /  ' + (a.isHire ? 'NEW HIRE' : 'SESSION CREW'), 76, 782);
  x.fillStyle = '#eef1e4'; x.font = '700 132px "Chakra Petch", system-ui, sans-serif'; x.fillText(a.name.toUpperCase(), 70, 900);
  x.fillStyle = '#a8ae98'; x.font = '500 32px Inter, system-ui, sans-serif'; wrap(x, a.persona || '', 928).slice(0, 2).forEach((l, i) => x.fillText(l, 76, 956 + i * 42));
  // stats
  const fr = a.friend && A[a.friend] ? A[a.friend].name : 'TBD';
  const q = QUIRK_STAT[a.quirk] || ['CHEERS', 'cheers'];
  const cells = [['VIDEOS SHIPPED', String(a.shipped)], ['COFFEES', String(a.stats.coffee)], ['PICKED UP', a.stats.pickups + 'x'], ['PETS', String(a.stats.pets)], [q[0], String(a.stats[q[1]])], ['BEST FRIEND', fr]];
  cells.forEach(([k, v], i) => { const cx = 76 + (i % 3) * 312, cy = 1046 + Math.floor(i / 3) * 96; x.fillStyle = '#7d846c'; x.font = '600 22px "JetBrains Mono", monospace'; x.fillText(k, cx, cy); x.fillStyle = '#eef1e4'; x.font = '700 50px "Chakra Petch", system-ui, sans-serif'; x.fillText(v, cx, cy + 52); });
  // weirdo meter
  const wv = weirdo(a); x.fillStyle = '#7d846c'; x.font = '600 22px "JetBrains Mono", monospace'; x.fillText('WEIRDO METER', 76, 1246); x.fillStyle = '#262a1e'; x.fillRect(300, 1228, 560, 20); x.fillStyle = '#dcff48'; x.fillRect(300, 1228, Math.round(560 * wv / 100), 20);
  x.fillStyle = '#eef1e4'; x.font = '700 34px "Chakra Petch", system-ui, sans-serif'; x.fillText(wv + '%', 880, 1250);
  x.fillStyle = '#7d846c'; x.font = '600 20px "JetBrains Mono", monospace'; x.fillText('MY CREW AT ONI HQ  /  ' + new Date().toISOString().slice(0, 10) + '  /  ONE WORKER = ONE CLAUDE SESSION', 76, 1290);
  return c;
}
async function crewCard() {
  await fontsReady();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  cardFrame(x, crew().length + ' SESSIONS  /  1 CAT', 'ONI HQ DREAM TEAM');
  const hx = 76, hy = 166, hw = 928, hh = 640;
  x.save(); x.beginPath(); x.rect(hx, hy, hw, hh); x.clip(); x.imageSmoothingEnabled = false; x.drawImage(city, 60, 0, 290, 200, hx, hy, hw, hh);
  x.fillStyle = 'rgba(13,14,10,.35)'; x.fillRect(hx, hy, hw, hh); x.fillStyle = '#1a1c15'; x.fillRect(hx, hy + hh - 70, hw, 70); x.fillStyle = '#454b33'; x.fillRect(hx, hy + hh - 70, hw, 4);
  const squad = actors.slice(0, 12), per = Math.min(7, squad.length), rows = Math.ceil(squad.length / per), s = rows > 1 ? 9 : 11;
  for (let r = 0; r < rows - 1; r++) { const fy = hy + hh - 66 - (rows - 1 - r) * 230; x.fillStyle = '#262a1e'; x.fillRect(hx + 40, fy, hw - 80, 60); x.fillStyle = '#4a503a'; x.fillRect(hx + 40, fy, hw - 80, 4); x.fillStyle = '#1a1c15'; for (let k = hx + 80; k < hx + hw - 60; k += 120) x.fillRect(k, fy + 4, 6, 56); }
  squad.forEach((a, i) => { const r = Math.floor(i / per), k = i % per, n = Math.min(per, squad.length - r * per); const gap = hw / (n + 1); const sp = bigSprite(a, { expr: 'grin', arms: (i % 3 === 0) ? 'up' : 'down', legs: 'stand', look: 0 }, s); const cx = hx + gap * (k + 1), fy = hy + hh - 66 - (rows - 1 - r) * 230; x.drawImage(sp, cx - sp.width / 2, fy - sp.height + (a.kind === 'cat' ? 0 : 1 * s)); x.fillStyle = '#eef1e4'; x.font = '600 22px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.fillText(a.name.toUpperCase(), cx, fy + 34); if (a === mvpOf()) { const tx = cx - 46, ty = fy - sp.height - 18; x.fillStyle = '#dcff48'; x.fillRect(tx, ty, 92, 36); x.fillStyle = '#141510'; x.font = '700 26px "Chakra Petch", system-ui, sans-serif'; x.fillText('MVP', cx, ty + 27); } x.textAlign = 'left'; });
  x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = hy; y < hy + hh; y += 6) x.fillRect(hx, y, hw, 2);
  x.restore(); x.strokeStyle = '#3b4130'; x.lineWidth = 2; x.strokeRect(hx + 1, hy + 1, hw - 2, hh - 2);
  x.fillStyle = '#dcff48'; x.font = '600 26px "JetBrains Mono", monospace'; x.fillText('ONE WORKER = ONE CLAUDE SESSION', 76, 862);
  x.fillStyle = '#eef1e4'; x.font = '700 120px "Chakra Petch", system-ui, sans-serif'; x.fillText('DREAM TEAM', 70, 976);
  const cr = crew(), tot = (k) => cr.reduce((s2, a) => s2 + a.stats[k], 0);
  const cells = OPT.live ? [['RENDERS', String(team.renders)], ['CLAUDE EDITS', String(team.edits)], ['CLAUDE HOURS', String(Math.round(team.claudeSec / 3600))], ['TOKENS USED', fmtN(team.tokens)], ['COFFEES', String(tot('coffee'))], ['CATS', '1']] : [['VIDEOS DELIVERED', String(team.delivered)], ['TOKENS SAVED', fmtN(team.saved)], ['CLAUDE HOURS', String(Math.round(team.claudeSec / 3600))], ['RENDERS', String(team.renders)], ['STYLES LEARNED', String(styles)], ['COFFEES', String(tot('coffee'))]];
  cells.forEach(([k, v], i) => { const cx = 76 + (i % 3) * 312, cy = 1060 + Math.floor(i / 3) * 96; x.fillStyle = '#7d846c'; x.font = '600 22px "JetBrains Mono", monospace'; x.fillText(k, cx, cy); x.fillStyle = '#eef1e4'; x.font = '700 50px "Chakra Petch", system-ui, sans-serif'; x.fillText(v, cx, cy + 52); });
  x.fillStyle = '#7d846c'; x.font = '600 20px "JetBrains Mono", monospace'; x.fillText((OPT.live ? 'ONI HQ  /  ' : 'TOKENS SAVED = WORK REUSED FROM WHAT VID MAGE LEARNED  /  ') + new Date().toISOString().slice(0, 10), 76, 1290);
  return c;
}
// the dialog
const shareEl = $id('share'), shareImg = $id('shareImg'), capEl = $id('cap'), tweetEl = $id('tweet'), noteEl = $id('snote'), tiltEl = $id('tilt');
let shareFor = null, shareCanvas = null, capList = [], capI = 0, shareBack = null;
function setTweet() { tweetEl.href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(capEl.value); }
async function openShare(a) {
  shareFor = a; shareBack = ROOT.activeElement; shareEl.hidden = false; noteEl.textContent = 'Making the card...';
  $id('shareTitle').textContent = a ? a.name + "'s card" : 'Dream team';
  shareCanvas = a ? await workerCard(a) : await crewCard();
  shareImg.src = shareCanvas.toDataURL('image/png'); shareImg.alt = a ? 'Crew card for ' + a.name + ', ' + ROLES[a.role].label + ', level ' + a.lv : 'Dream team card: ' + crew().length + ' workers and ' + catA().name + ' the cat, ' + team.delivered + ' videos delivered, ' + fmtN(team.saved) + ' tokens saved';
  capList = captionsFor(a); capI = 0; capEl.value = capList[0]; setTweet();
  noteEl.textContent = 'X cannot attach a picture from a link. Copy the card first, then paste it into your post.';
  if (a) { a.cardNew = false; dirty.crew = true; say(a, pick(['Wait, am I going viral?', 'Get my good side.', 'Post it. Post it now.', 'Do I look cool?']), 2.6, true); expr(a, 'grin', 2.5); a.blushUntil = T + 2.5; }
  $id('shareX').focus();
}
function closeShare() { shareEl.hidden = true; if (shareBack && shareBack.focus) shareBack.focus(); }
function shared(how) {
  const a = shareFor; log('you', (a ? 'You shared ' + a.name + "'s card" : 'You shared the dream team card') + ' (' + how + ').');
  if (a) { remember(a, 'You shared my card. I am basically famous now.'); emote(a, 'heart', 2); hearts(a, 4); a.spark = clamp(a.spark + 10, 0, 100); }
  else crew().forEach((b, i) => setTimeout(() => { b.cheerUntil = T + 1.6; }, i * 120));
  save();
}
$id('shareX').addEventListener('click', closeShare);
shareEl.addEventListener('click', (e) => { if (e.target === shareEl) closeShare(); });
shareEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeShare(); } });
capEl.addEventListener('input', setTweet);
$id('reroll').addEventListener('click', () => { capI = (capI + 1) % capList.length; capEl.value = capList[capI]; setTweet(); });
tweetEl.addEventListener('click', () => shared('posted on X'));
$id('copyCap').addEventListener('click', () => { navigator.clipboard.writeText(capEl.value).then(() => { noteEl.textContent = 'Caption copied.'; }, () => { capEl.select(); noteEl.textContent = 'Press Ctrl+C to copy the selected caption.'; }); });
$id('copyImg').addEventListener('click', () => {
  try {
    const item = new ClipboardItem({ 'image/png': new Promise((res) => shareCanvas.toBlob(res, 'image/png')) });
    navigator.clipboard.write([item]).then(() => { noteEl.textContent = 'Card copied. Paste it into your post.'; shared('copied the card'); }, () => { noteEl.textContent = 'This page cannot copy pictures. Right-click the card and choose Copy image or Save image.'; });
  } catch (e) { noteEl.textContent = 'This page cannot copy pictures. Right-click the card and choose Copy image or Save image.'; }
});
tiltEl.addEventListener('pointermove', (e) => { if (calm) return; const r = tiltEl.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5; tiltEl.style.transform = 'rotateY(' + (px * 12).toFixed(1) + 'deg) rotateX(' + (-py * 12).toFixed(1) + 'deg)'; tiltEl.style.setProperty('--fx', Math.round((px + 0.5) * 100) + '%'); });
tiltEl.addEventListener('pointerleave', () => { tiltEl.style.transform = ''; });
$id('crewShare').addEventListener('click', () => openShare(null));


// ------------------------------------------------------------------------- studio themes, worker looks, and the wallet (Claude edits)
const PRESETS = {
  city: CITY_THEME,
  bali: { id: 'bali', name: 'Bali', outside: 'beach', weather: 'clear', time: 'dusk', sky: ['#2a1a5a', '#c8506e', '#ffb36a'], walls: ['#2a1c12', '#3a2616', '#22301e', '#3a2228', '#1e2430', '#33271a'], floor: 'bamboo', light: '#ffcf8a', sign: ['ONI', 'BALI'], signCol: '#ff8a5a', props: ['palm', 'surfboard', 'hammock', 'tiki', 'plant', 'fishtank', 'lantern', 'palm', 'rug', 'tiki'], oni: 'Welcome to Bali. Sunset is at six.' },
  cabin: { id: 'cabin', name: 'Snowy cabin', outside: 'mountains', weather: 'snow', time: 'night', sky: ['#070b1a', '#1a2a4a', '#4a5a7a'], walls: ['#2a1a10', '#33200f', '#2a1d14', '#3a2414', '#24180e', '#30200f'], floor: 'wood', light: '#ffd9a0', sign: ['ONI', 'LODGE'], signCol: '#ffcf7a', props: ['fireplace', 'rug', 'lantern', 'snowman', 'plant', 'telescope', 'fireplace', 'bonsai', 'rug', 'lantern'], oni: 'Fire is lit. Snow until morning.' },
  space: { id: 'space', name: 'Space station', outside: 'space', weather: 'clear', time: 'night', sky: ['#02020a', '#0a0a24', '#1a1040'], walls: ['#101826', '#141c2c', '#0e1622', '#161a2a', '#121a24', '#18202e'], floor: 'metal', light: '#9be8ff', sign: ['ONI', 'ORBIT'], signCol: '#2de2e6', props: ['telescope', 'plant', 'fishtank', 'neonsign', 'bonsai', 'rug', 'disco', 'plant', 'neonsign', 'telescope'], oni: 'Orbit is stable. Coffee still works in zero g.' }
};
const OUTSIDES = ['city', 'beach', 'mountains', 'forest', 'space', 'desert'], WEATHERS = ['rain', 'snow', 'clear', 'petals'], TIMES = ['night', 'dusk', 'day'], FLOORS = ['concrete', 'wood', 'bamboo', 'metal', 'tile'];
const PROP_TYPES = ['palm', 'surfboard', 'hammock', 'lantern', 'plant', 'fishtank', 'fireplace', 'rug', 'snowman', 'telescope', 'cactus', 'bonsai', 'neonsign', 'disco', 'tiki'];
const PROP_SLOTS = [{ f: 5, x: 204 }, { f: 0, x: 300 }, { f: 3, x: 74 }, { f: 1, x: 112 }, { f: 3, x: 236 }, { f: 1, x: 300 }, { f: 5, x: 314 }, { f: 3, x: 462 }, { f: 4, x: 318 }, { f: 6, x: 172 }, { f: 5, x: 340 }, { f: 6, x: 350 }];
ROOMS.forEach((r) => { r.wall0 = r.wall; });
let wipe = null;
function applyTheme(th, show) {
  if (show) { wipe = { img: document.createElement('canvas'), at: T }; wipe.img.width = W; wipe.img.height = H; wipe.img.getContext('2d').drawImage(world, 0, 0); }
  THEME = th; THEME.lightRgb = th.light ? hexRgb(th.light) : null;
  let i = 0; ROOMS.forEach((r) => { if (!r.wall0) return; const c = th.walls && th.walls.length ? th.walls[i++ % th.walls.length] : null; r.wall = c ? [shadeOf(c, 0.72), c] : r.wall0; });
  paintCity(th); paintShell();
  if (!show) return;
  {
    oniSay(th.oni || 'New look: ' + th.name + '.'); ticker('spark', 'Studio restyled', th.name); log('oni', 'Restyled the studio: ' + th.name + '.'); sfx.style();
    crew().forEach((a, k) => setTimeout(() => { emote(a, k % 2 ? '!' : 'heart', 1.8); a.jumpT = 0.35; if (k < 3) say(a, pick(['Whoa.', 'Wait, where are we?', 'I could get used to this.', 'New office!']), 2.2); }, 300 + k * 140));
  }
  save();
}
function drawWipe() {
  if (!wipe) return; const k = (T - wipe.at) / 1.3; if (k >= 1 || calm) { wipe = null; return; }
  const y = Math.round(k * H); g.drawImage(wipe.img, 0, y, W, H - y, 0, y, W, H - y);
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(220,255,72,.9)'; g.fillRect(0, y, W, 2); g.fillStyle = 'rgba(220,255,72,.18)'; g.fillRect(0, y - 8, W, 8); g.restore();
}
function drawProps() {
  const P = THEME.props || []; if (!P.length) return;
  P.slice(0, PROP_SLOTS.length).forEach((k, i) => { const s = PROP_SLOTS[i]; drawProp(k, s.x, FL[s.f].feet, FL[s.f].top, i); });
}
function glowAt(x, y, r, rgb, a) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
function drawProp(k, x, fy, top, i) {
  const t = T + i;
  if (k === 'palm') { for (let j = 0; j < 24; j++) rect(g, x + Math.round(Math.sin(j / 7) * 2), fy - j, 2, 1, j % 3 ? '#7a5a3a' : '#5a4028'); const tx = x + 1 + Math.round(Math.sin(23 / 7) * 2), ty = fy - 25, sw = calm ? 0 : Math.round(Math.sin(t * 1.2)); [-1, 1].forEach((d) => { for (let q = 0; q < 9; q++) rect(g, tx + d * q, ty + Math.round(q * q / 14) + (q > 5 ? sw : 0), 1, 2, '#2f8a4a'); for (let q = 0; q < 6; q++) rect(g, tx + d * q, ty - 2 + Math.round(q * q / 6), 1, 1, '#3aa858'); }); rect(g, tx - 1, ty + 1, 2, 2, '#5a3a20'); }
  else if (k === 'surfboard') { for (let j = 0; j < 20; j++) { const w = j < 2 || j > 17 ? 2 : 4; rect(g, x - 2 + Math.round(j * 0.25), fy - 1 - j, w, 1, '#ff8a5a'); rect(g, x - 1 + Math.round(j * 0.25), fy - 1 - j, 1, 1, '#f4f2ea'); } }
  else if (k === 'hammock') { rect(g, x - 12, fy - 14, 2, 14, '#6a4a2a'); rect(g, x + 11, fy - 14, 2, 14, '#6a4a2a'); for (let j = -10; j <= 10; j++) rect(g, x + j, fy - 12 + Math.round((100 - j * j) / 28), 1, 2, j % 2 ? '#e8c890' : '#c8a060'); }
  else if (k === 'lantern') { rect(g, x, fy - 14, 1, 14, '#3a3428'); rect(g, x - 2, fy - 19, 5, 5, '#ffcf7a'); rect(g, x - 2, fy - 20, 5, 1, '#3a3428'); glowAt(x, fy - 17, 14, '255,200,120', calm ? 0.3 : 0.25 + 0.06 * Math.sin(t * 5)); }
  else if (k === 'plant') plant(g, x - 3, fy);
  else if (k === 'fishtank') { rect(g, x - 9, fy - 5, 18, 5, '#2a2a33'); rect(g, x - 9, fy - 16, 18, 11, '#1a4a6a'); rect(g, x - 9, fy - 16, 18, 1, '#5a8aa8'); for (let f = 0; f < 3; f++) { const fx = x - 8 + Math.floor((t * (4 + f) + f * 5) % 16); rect(g, fx, fy - 13 + f * 3, 2, 1, ['#ff8a2a', '#ffe14d', '#ff4fb0'][f]); } if (!calm) rect(g, x + 5, fy - 7 - Math.floor((t * 6) % 8), 1, 1, '#c8f0ff'); glowAt(x, fy - 10, 14, '80,180,255', 0.15); }
  else if (k === 'fireplace') { rect(g, x - 12, fy - 18, 24, 18, '#5a5048'); rect(g, x - 13, fy - 19, 26, 2, '#6a6058'); rect(g, x - 8, fy - 12, 16, 12, '#140c08'); for (let f = 0; f < 7; f++) { const h = 3 + ((f * 7 + Math.floor(t * (calm ? 0 : 12))) % 5); rect(g, x - 7 + f * 2, fy - h - 1, 2, h, f % 2 ? '#ff8a2a' : '#ffcf5a'); } glowAt(x, fy - 6, 30, '255,140,60', calm ? 0.3 : 0.26 + 0.06 * Math.sin(t * 9)); }
  else if (k === 'rug') { rect(g, x - 14, fy - 1, 28, 1, '#a0304a'); for (let j = -12; j < 14; j += 4) rect(g, x + j, fy - 1, 2, 1, '#ffcf7a'); }
  else if (k === 'snowman') { rect(g, x - 4, fy - 6, 8, 6, '#eef2f8'); rect(g, x - 3, fy - 11, 6, 5, '#eef2f8'); rect(g, x - 2, fy - 15, 4, 4, '#eef2f8'); rect(g, x - 1, fy - 14, 1, 1, '#14141a'); rect(g, x + 1, fy - 14, 1, 1, '#14141a'); rect(g, x + 2, fy - 13, 2, 1, '#ff8a2a'); rect(g, x - 3, fy - 16, 6, 1, '#5a2a8a'); }
  else if (k === 'telescope') { rect(g, x - 3, fy - 8, 1, 8, '#6a7080'); rect(g, x + 3, fy - 8, 1, 8, '#6a7080'); rect(g, x, fy - 9, 1, 9, '#6a7080'); for (let j = 0; j < 9; j++) rect(g, x - 4 + j, fy - 10 - Math.round(j * 0.6), 2, 2, '#c9ced8'); }
  else if (k === 'cactus') { rect(g, x, fy - 14, 3, 14, '#3a8a4a'); rect(g, x - 3, fy - 9, 3, 2, '#3a8a4a'); rect(g, x - 3, fy - 12, 2, 4, '#3a8a4a'); rect(g, x + 3, fy - 7, 3, 2, '#3a8a4a'); rect(g, x + 4, fy - 10, 2, 4, '#3a8a4a'); rect(g, x - 1, fy - 2, 5, 2, '#a05a3a'); }
  else if (k === 'bonsai') { rect(g, x - 4, fy - 3, 9, 3, '#4a3226'); rect(g, x, fy - 8, 1, 5, '#5a3a20'); rect(g, x - 4, fy - 11, 6, 3, '#3a8a4a'); rect(g, x + 1, fy - 10, 5, 3, '#2f7a40'); }
  else if (k === 'neonsign') { const y = top + 12, on = calm || Math.sin(t * 7) < 0.95; [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]].forEach(([px, py]) => rect(g, x - 5 + px * 2, y + py * 2, 2, 2, on ? '#ff4fb0' : '#4a1a34')); if (on) glowAt(x, y + 4, 16, '255,79,176', 0.25); }
  else if (k === 'disco') { rect(g, x, top + 2, 1, 7, '#6a7080'); for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) rect(g, x - 3 + a, top + 9 + b, 1, 1, (a + b + Math.floor(t * 6)) % 3 ? '#c9ced8' : '#f4f2ea'); if (!calm) for (let s = 0; s < 6; s++) { const an = t * 0.8 + s; rect(g, Math.round(x + Math.cos(an) * (30 + s * 9)), Math.round(top + 26 + Math.sin(an * 1.3) * 12), 1, 1, ['#ff4fb0', '#2de2e6', '#ffe14d'][s % 3]); } }
  else if (k === 'tiki') { rect(g, x, fy - 16, 2, 16, '#6a4a2a'); rect(g, x - 1, fy - 18, 4, 2, '#3a2a1a'); for (let f = 0; f < 3; f++) rect(g, x - 1 + f, fy - 20 - ((f * 3 + Math.floor(t * (calm ? 0 : 10))) % 3), 1, 2, f === 1 ? '#ffcf5a' : '#ff8a2a'); glowAt(x + 1, fy - 20, 16, '255,160,80', 0.25); }
}
// validate what Claude sends back: unknown values keep the current look, and we say so
const HEX = /^#[0-9a-f]{6}$/i;
const lum = (h) => { const [r, g2, b] = hexRgb(h).split(',').map(Number); return (0.2126 * r + 0.7152 * g2 + 0.0722 * b) / 255; };
function cleanTheme(j) {
  const kept = [], cur = THEME, t = {};
  const one = (k, list) => { if (list.includes(j[k])) t[k] = j[k]; else { t[k] = cur[k]; kept.push(k); } };
  t.id = 'custom'; t.name = typeof j.name === 'string' && j.name.trim() ? j.name.trim().slice(0, 32) : 'Custom studio';
  one('outside', OUTSIDES); one('weather', WEATHERS); one('time', TIMES); one('floor', FLOORS);
  t.sky = Array.isArray(j.sky) && j.sky.length === 3 && j.sky.every((c) => HEX.test(c)) ? j.sky : (kept.push('sky'), cur.sky);
  let darkened = false;
  t.walls = Array.isArray(j.walls) && j.walls.length && j.walls.every((c) => HEX.test(c)) ? j.walls.slice(0, 6).map((c) => { let x = c; while (lum(x) > 0.3) { x = shadeOf(x, 0.8); darkened = true; } return x; }) : (kept.push('walls'), cur.walls);
  t.light = HEX.test(j.light || '') ? j.light : (kept.push('lights'), cur.light);
  const words = Array.isArray(j.sign) ? j.sign.map((w) => String(w).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)).filter(Boolean).slice(0, 2) : [];
  t.sign = words.length === 2 ? words : (kept.push('sign'), cur.sign); t.signCol = HEX.test(j.signColor || '') && j.signColor.toLowerCase() !== '#ffa23a' ? j.signColor : cur.signCol || '#ff4fb0';
  t.props = Array.isArray(j.props) ? j.props.filter((p) => PROP_TYPES.includes(p)).slice(0, PROP_SLOTS.length) : [];
  t.oni = typeof j.oni === 'string' ? j.oni.slice(0, 120) : '';
  const notes = []; if (kept.length) notes.push('Kept the old ' + kept.join(', ') + ' (Claude sent something the studio cannot draw).'); if (darkened) notes.push('Made the walls a little darker so labels stay readable.');
  return { theme: t, notes: notes.join(' ') };
}
function studioPrompt(ask) {
  return 'You restyle a pixel-art video studio: a tower in cross-section (6 floors and a roof, seen from the side) where small pixel workers make videos. The owner says: "' + ask.slice(0, 300) + '".\n' +
    'Reply with only one JSON object with these keys:\n' +
    'name (2 to 4 words), outside (one of ' + OUTSIDES.join(', ') + '), weather (one of ' + WEATHERS.join(', ') + '), time (one of ' + TIMES.join(', ') + '), ' +
    'sky (array of 3 hex colours, top of the sky to the horizon), walls (array of 6 dark hex colours for the room back walls, each with lightness under 30% so light text on them stays readable), ' +
    'floor (one of ' + FLOORS.join(', ') + '), light (hex colour of the ceiling lights), sign (array of 2 short uppercase words, max 6 letters each, for the neon sign on the roof; the first word is ONI), signColor (hex), ' +
    'props (array of up to 12 items from: ' + PROP_TYPES.join(', ') + '), oni (one short calm sentence that Oni, the studio director, says about the new look).\n' +
    'Never use #DCFF48 or #FFA23A. Example: {"name":"Bali","outside":"beach","weather":"clear","time":"dusk","sky":["#2a1a5a","#c8506e","#ffb36a"],"walls":["#2a1c12","#3a2616","#22301e","#3a2228","#1e2430","#33271a"],"floor":"bamboo","light":"#ffcf8a","sign":["ONI","BALI"],"signColor":"#ff8a5a","props":["palm","surfboard","hammock","tiki"],"oni":"Welcome to Bali."}';
}
function lookPrompt(a, ask) {
  const cur = { hair: a.hair, hairColor: a.pal.H, skin: a.pal.S, jacket: a.pal.J, pants: a.pal.P, accessory: a.acc || 'none', accent: a.pal.A, cyberArm: !!a.cyber };
  return 'You restyle one small chibi pixel-art character named ' + a.name + ' (' + a.persona + '). Current look: ' + JSON.stringify(cur) + '. The owner asks: "' + ask.slice(0, 200) + '".\n' +
    'Change only what was asked; keep everything else as it is. Reply with only one JSON object with these keys: hair (one of ' + Object.keys(HAIR).join(', ') + '), hairColor, skin, jacket, pants, accent (hex colours), ' +
    'accessory (one of none, phones, glasses, visor, earring, freckles, scarf), cyberArm (true or false), line (one short funny sentence ' + a.name + ' says about the new look, in character). Never use #DCFF48 or #FFA23A.';
}
function applyLook(a, j) {
  const kept = [];
  const col = (v, cur, name) => (HEX.test(v || '') && !['#dcff48', '#ffa23a'].includes(String(v).toLowerCase()) ? v : (v !== undefined && v !== cur && kept.push(name), cur));
  const hair = HAIR[j.hair] ? j.hair : (j.hair !== undefined && j.hair !== a.hair && kept.push('hair style'), a.hair);
  const accs = ['none', 'phones', 'glasses', 'visor', 'earring', 'freckles', 'scarf'];
  const acc = accs.includes(j.accessory) ? (j.accessory === 'none' ? '' : j.accessory) : (j.accessory !== undefined && kept.push('accessory'), a.acc);
  const pal = palFrom(col(j.hairColor, a.pal.H, 'hair colour'), col(j.skin, a.pal.S, 'skin'), col(j.jacket, a.pal.J, 'jacket'), col(j.pants, a.pal.P, 'pants'), col(j.accent, a.pal.A, 'accent'));
  a.hair = hair; a.acc = acc; a.cyber = typeof j.cyberArm === 'boolean' ? j.cyberArm : a.cyber; Object.assign(a.pal, pal);
  const def = CREWSET.defs.find((d) => d.id === a.id); if (def) { def.hair = a.hair; def.acc = a.acc; def.cyber = a.cyber; def.pal = a.pal; }
  a.jumpT = 0.35; burst(a.x, actorY(a) - 10, 14, ['#f4f2ea', '#2de2e6', '#ff4fb0']); expr(a, 'grin', 2.5); emote(a, 'spark', 2);
  say(a, typeof j.line === 'string' && j.line.trim() ? j.line.trim().slice(0, 90) : 'New look. Who dis?', 3, true); remember(a, 'You gave me a new look.');
  ticker('spark', 'New look', a.name); dirty.crew = true; save();
  return kept.length ? 'Kept the old ' + kept.join(', ') + ' (Claude sent something the sprite cannot draw).' : '';
}
// the wallet: one free edit as a gift, then credits (1 credit = 1 edit = $5). Demo only: no payment is taken here.
const CREDITS = false; // credits are hidden for now (owner, 2026-11-09): Claude edits are free and no wallet is shown
const wallet = Object.assign({ free: 1, credits: 0 }, store && store.wallet);
const walletBtn = $id('walletBtn');
function renderWallet() {
  walletBtn.hidden = !CREDITS; if (!CREDITS) { ROOT.querySelectorAll('[data-cost]').forEach((el) => { el.textContent = ''; el.hidden = true; }); ROOT.querySelectorAll('[data-costbtn]').forEach((b) => { b.textContent = b.dataset.costbtn; }); return; } walletBtn.textContent = [wallet.free > 0 ? wallet.free + ' FREE EDIT' : '', wallet.credits > 0 || wallet.free === 0 ? wallet.credits + ' CREDIT' + (wallet.credits === 1 ? '' : 'S') : ''].filter(Boolean).join(' + '); ROOT.querySelectorAll('[data-cost]').forEach((el) => { el.textContent = costLine(); }); ROOT.querySelectorAll('[data-costbtn]').forEach((b) => { b.textContent = b.dataset.costbtn + (wallet.free > 0 ? ' (free)' : wallet.credits > 0 ? ' (1 credit)' : ''); }); }
function costLine() { return wallet.free > 0 ? 'Your first Claude edit is free: our gift to you.' : wallet.credits > 0 ? 'Each Claude edit uses 1 credit ($5). You have ' + wallet.credits + '.' : 'Free edit used. 1 credit = 1 Claude edit = $5.'; }
function charge() { if (!CREDITS) return; if (wallet.free > 0) wallet.free--; else wallet.credits = Math.max(0, wallet.credits - 1); save(); renderWallet(); }
const canSpend = () => !CREDITS || wallet.free > 0 || wallet.credits > 0;
let SAMPLE = null;
(async () => { try { if (typeof claude !== 'undefined' && claude && claude.use) SAMPLE = await claude.use('sample'); } catch (e) { SAMPLE = null; } aiReady(); })();
function aiReady() { ROOT.querySelectorAll('[data-needai]').forEach((el) => { el.hidden = !SAMPLE; }); ROOT.querySelectorAll('[data-noai]').forEach((el) => { el.hidden = !!SAMPLE; }); }
function sampleError(e) {
  const c = e && e.code;
  if (c === 'not_granted' || c === 'sampling_disabled' || c === 'not_declared' || c === 'capability_disabled' || c === 'capability_removed') { SAMPLE = null; aiReady(); return 'Claude is not allowed on this page view. Nothing was charged. Presets still work.'; }
  if (c === 'rate_limited') return 'Too many edits right now. Try again in a minute. Nothing was charged.';
  if (c === 'invalid_json' || c === 'empty_completion') return 'Claude\'s answer could not be used. Nothing was charged. Try again.';
  if (c === 'refused') return 'Claude declined that one. Try describing it differently. Nothing was charged.';
  if (c === 'session_expired') return 'Sign in to Claude again, then try. Nothing was charged.';
  if (c === 'cancelled') return 'Stopped. Nothing was charged.';
  return 'Something went wrong on the way to Claude. Nothing was charged.';
}
async function askClaude(prompt, statusEl, btn) {
  if (!SAMPLE) { statusEl.textContent = 'Claude only runs when this page is opened in Claude. Presets still work.'; return null; }
  if (!canSpend()) { openBuy('You have used your free edit. Credits pay for more Claude edits.'); return null; }
  btn.disabled = true; statusEl.textContent = 'Claude is on it...';
  try { return await SAMPLE.json(prompt, { modelTier: 'quick', cache: false }); }
  catch (e) { statusEl.textContent = sampleError(e); return null; }
  finally { btn.disabled = false; }
}
// restyle dialog
const restyleEl = $id('restyle'), askEl = $id('studioAsk'), rsNote = $id('rsNote'), rsGo = $id('rsGo');
function openRestyle() { restyleEl.hidden = false; renderWallet(); aiReady(); (SAMPLE ? askEl : ROOT.querySelector('#restyle [data-preset]')).focus(); }
$id('restyleBtn').addEventListener('click', openRestyle);
$id('rsX').addEventListener('click', () => { restyleEl.hidden = true; });
restyleEl.addEventListener('click', (e) => { if (e.target === restyleEl) restyleEl.hidden = true; });
restyleEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); restyleEl.hidden = true; } });
ROOT.querySelectorAll('#restyle [data-ex]').forEach((b) => b.addEventListener('click', () => { askEl.value = b.dataset.ex; askEl.focus(); }));
ROOT.querySelectorAll('#restyle [data-preset]').forEach((b) => b.addEventListener('click', () => { applyTheme(Object.assign({}, PRESETS[b.dataset.preset]), true); rsNote.textContent = 'Preset applied: ' + PRESETS[b.dataset.preset].name + '. Presets are free.'; restyleEl.hidden = true; }));
rsGo.addEventListener('click', async () => {
  const ask = askEl.value.trim(); if (!ask) { rsNote.textContent = 'Describe the studio first, for example "my office is in Bali".'; askEl.focus(); return; }
  oniSay('Restyling the studio. One moment.');
  const j = await askClaude(studioPrompt(ask), rsNote, rsGo); if (!j || typeof j !== 'object') return;
  const { theme, notes } = cleanTheme(j); applyTheme(theme, true); charge();
  rsNote.textContent = 'Done: ' + theme.name + '. ' + notes; log('you', 'You asked Claude: "' + ask.slice(0, 80) + '".'); restyleEl.hidden = true;
});
// look editing from the worker card
async function lookWithClaude(a, ask, noteEl2, btn) {
  if (!ask.trim()) { noteEl2.textContent = 'Say what to change, for example "red mohawk and sunglasses".'; return; }
  const j = await askClaude(lookPrompt(a, ask), noteEl2, btn); if (!j || typeof j !== 'object') return;
  const n = applyLook(a, j); charge(); noteEl2.textContent = 'Done. ' + n; log('you', 'You restyled ' + a.name + ': "' + ask.slice(0, 60) + '".');
}
// buy credits (demo checkout)
const buyEl = $id('buy');
function openBuy(reason) { $id('buyWhy').textContent = reason || costLine(); buyEl.hidden = false; $id('buyX').focus(); }
walletBtn.addEventListener('click', () => openBuy());
$id('buyX').addEventListener('click', () => { buyEl.hidden = true; });
buyEl.addEventListener('click', (e) => { if (e.target === buyEl) buyEl.hidden = true; });
buyEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); buyEl.hidden = true; } });
ROOT.querySelectorAll('#buy [data-buy]').forEach((b) => b.addEventListener('click', () => { const n = +b.dataset.buy; wallet.credits += n; save(); renderWallet(); log('you', 'Demo purchase: ' + n + ' credit' + (n > 1 ? 's' : '') + ' ($' + n * 5 + '). No payment was taken.'); ticker('star', 'Credits added', n + ' (demo, no payment)'); buyEl.hidden = true; }));
// a whole new random crew (dev)
const rerollBtn = $id('rerollCrew'); let rerollArmed = 0;
rerollBtn.addEventListener('click', () => {
  if (Date.now() - rerollArmed > 3000) { rerollArmed = Date.now(); rerollBtn.textContent = 'Sure? Your crew and their memories go. Click again'; setTimeout(() => { rerollBtn.textContent = 'New random crew'; }, 3000); return; }
  if (OPT.onReroll) OPT.onReroll(genCrew((rand() * 2147483647) | 0));
});
if (store && store.theme && typeof store.theme === 'object' && store.theme.sky) applyTheme(store.theme, false);
renderWallet();

// ------------------------------------------------------------------------- start: a lived-in base
let CREWSET = store && store.crewSet && Array.isArray(store.crewSet.defs) && store.crewSet.defs.length ? store.crewSet : genCrew((rand() * 2147483647) | 0);
CREW.length = 0; CREW.push(...CREWSET.defs);
paintShell();
CREW.forEach((d) => makeActor(withLines(d)));
makeActor({ id: 'patch', name: CREWSET.cat.name, fur: CREWSET.cat.fur, kind: 'cat', pal: {} }, SP.catRack);
if (store && store.crew && store.crewSet && store.crewSet.seed === CREWSET.seed) { for (const a of crew()) { const s = store.crew[a.id]; if (s) { a.lv = s.lv; a.xp = s.xp; a.shipped = s.shipped; a.mem = s.mem || []; if (s.stats) Object.assign(a.stats, s.stats); } } styles = store.styles || styles; if (store.team) Object.assign(team, store.team); if (Array.isArray(store.doodles)) { doodles.length = 0; doodles.push(...store.doodles); } hiScore = store.hiScore || hiScore; }
const SEEDED = ['Purchase on reconnect', 'Daily reward at 00:00', 'Matchmaking region', 'Reconnect mid-round', 'Shop price rounding'];
if (OPT.live) published.push(...(OPT.published || [])); else if (store && Array.isArray(store.published) && store.published.length) published.push(...store.published.filter((p) => !SEEDED.includes(p.title))); else published.push({ title: 'Battle pass rollover', at: Date.now() - 5.2 * 3600e3 }, { title: 'Low-memory crash', at: Date.now() - 26 * 3600e3 });
const SEED_MEM = { research: 'Read the brief of "Battle pass rollover".', script: 'Wrote 14 test cases for "Battle pass rollover". Five drafts.', voice: 'Reproduced "Low-memory crash" on the second try.', sound: 'Found the stack trace in "Battle pass rollover".', image: 'Captured the network call in "Low-memory crash".', build: 'Ran "Battle pass rollover" on 9 devices.', check: 'Sent "Low-memory crash" back: step 3 was vague.', publish: 'Filed "Battle pass rollover" after the human sign-off.' };
if (!OPT.live) crew().forEach((a) => { if (!a.mem.length && SEED_MEM[a.role]) a.mem.push({ text: SEED_MEM[a.role], at: Date.now() - 5 * 3600e3 }); });
const BLD = crew().filter((a) => a.role === 'build');
function placeIdle(a) {
  const q = a.quirk, s = q === 'window' ? freeOf(SP.window) : q === 'toss' ? freeOf(SP.toss) : q === 'doodle' ? freeOf(SP.doodle) : q === 'arcade' ? freeOf(SP.arcade) : q === 'nap' ? freeOf(SP.couch) : q === 'tinker' ? freeOf(SP.bench) : q === 'frame' ? freeOf(SP.frame) : null;
  const act = { window: 'window', toss: 'toss', doodle: 'doodle', arcade: 'arcade', nap: 'nap', tinker: 'tinker', frame: 'frame' }[q];
  if (s && act) placeAt(a, s, act); else if (a.home && !a.home.occ) placeAt(a, a.home, 'deskidle'); else placeAt(a, freeOf(SP.couch) || SP.roof[0], 'couch');
}
function placeAt(a, spot, act) { a.f = spot.f; a.x = spot.x; spot.occ = a; a.dest = spot; a.destAct = act; arrive(a); }
if (OPT.live) { crew().forEach(placeIdle); placeAt(catA(), SP.catRack, 'sleep'); crew().forEach((a) => { a.timer = R(2, 8); }); } else {
  const jA = job('Purchase on reconnect', STAGE_I.build, 0.35), jB = job('Daily reward at 00:00', STAGE_I.voice, 0.3), jC = job('Matchmaking region', STAGE_I.research, 0.5), jE = job('Reconnect mid-round', STAGE_I.check, 0.15);
  job('Shop price rounding', STAGE_I.publish, 0);
  [[jA, BLD[0]], [jB, byRole('voice')], [jC, byRole('research')], [jE, byRole('check')]].forEach(([j, a]) => { j.crew = a; a.task = j; j.state = 'active'; j.touched.add(a.id); j.isNew = 0; placeAt(a, a.home, 'work'); });
  jA.lastBuilder = BLD[0]; byRole('check').item = 'reel'; jobs.forEach((j) => { j.isNew = 0; });
  crew().filter((a) => !a.task).forEach(placeIdle);
  placeAt(catA(), SP.catRack, 'sleep');
  crew().forEach((a) => { a.timer = R(2, 8); });
}
const away = store && store.last ? Date.now() - store.last : 0;
if (!OPT.frozen) setTimeout(() => {
  if (away > 60e3) {
    const h = away > 3600e3 ? Math.floor(away / 3600e3) + ' h' : Math.floor(away / 60e3) + ' min';
    oniSay('Welcome back. You were away ' + h + '.'); doodles.push(Math.floor(rand() * DOODLES.length)); const dd = crew().find((a) => a.quirk === 'doodle') || crew()[0]; remember(dd, 'Left you a doodle on the lounge whiteboard.');
    log('oni', 'Welcome back. While you were away (' + h + '), ' + dd.name + ' left you a doodle on the lounge whiteboard.');
  } else { oniSay('Hi. This is the crew. Say hi to anyone.'); log('oni', 'Hi. This is the crew: one worker per session. Click anyone to say hi, hold to pet, drag to pick them up.'); }
  try { store = Object.assign(store || {}, { visits: ((store && store.visits) || 0) + 1 }); } catch (e) { /* fine */ } save();
}, 900);
const saveIv = setInterval(save, 10000);
if (!OPT.live) log('crew', 'Morning shift: 4 videos in flight, 1 waiting for you.');
const ro = new ResizeObserver(() => layout()); ro.observe(stage); onWin('resize', layout);
layout(); renderCrew(); renderNeeds(); renderFlight(); renderPub(); renderSum();
let last = performance.now(), fN = 0, fT = 0;
function frame(now) {
  if (!alive) return; rafId = rafId = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!document.hidden && !paused) {
    T += dt; sim(dt); draw(dt); present(); syncDom(); drawPortrait();
    uiAcc += dt; if (uiAcc > 0.4 || dirty.needs || dirty.pub) { uiAcc = 0; slowUI(); }
    fN++; fT += dt; if (fT >= 1) { window.__hqFps = Math.round(fN / fT); fN = 0; fT = 0; }
  }
}
let uiAcc = 0;
if (OPT.dev) window.__hqDebug = { soak(sec) { const n = Math.round(sec * 30); let maxWait = 0; for (let i = 0; i < n; i++) { T += 1 / 30; sim(1 / 30); if (i % 10 === 0) draw(1 / 30); for (const a of actors) if (a.state === "waitlift") maxWait = Math.max(maxWait, T - a.waitSince); } slowUI(); return { T: Math.round(T), maxLiftWait: maxWait.toFixed(1), jobs: jobs.map((j) => j.title + ":" + j.si + ":" + j.state), crew: actors.map((a) => a.name + ":" + a.state + ":" + a.act + ":" + Math.round(a.energy)) }; }, bench() { const t0 = performance.now(); for (let i = 0; i < 60; i++) { draw(1 / 60); present(); } return ((performance.now() - t0) / 60).toFixed(2) + " ms per frame"; }, actors, drawChar, drawCat, A, EVENTS, jobs, needs, lift, cam };
if (OPT.frozen) { for (let i = 0; i < 90; i++) { T += 1 / 30; sim(1 / 30); } draw(1 / 30); present(); syncDom(); slowUI(); } else rafId = requestAnimationFrame(frame);

// ------------------------------------------------------------------------- the live API (hq/HQ.jsx feeds it real app events)
const liveJobs = new Map();
let lastOni = null;
const stageFor = (kind, step) => { const t = String(step || kind || '').toLowerCase(); return /research|idea|topic/.test(t) ? 'research' : /script|story|write/.test(t) ? 'script' : /voice|tts|narrat/.test(t) ? 'voice' : /sound|music|sfx|mix/.test(t) ? 'sound' : /image|picture|frame|thumb|paint|look/.test(t) ? 'pictures' : /check|review|qa/.test(t) ? 'check' : /upload|publish/.test(t) ? 'publish' : 'build'; };
function liveJob(key, title, stageId, projectId) {
  let j = liveJobs.get(key);
  if (!j) { j = job(title || 'A video', STAGE_I[stageId], 0); j.live = true; j.key = key; j.projectId = projectId || null; j.started = T; j.stageAt = T; j.isNew = T + 6; liveJobs.set(key, j); }
  else if (title) j.title = title;
  return j;
}
function endLive(key, ok, note) {
  const j = liveJobs.get(key); if (!j) return; liveJobs.delete(key);
  const a = j.crew;
  if (a) { a.task = null; if (ok) { gainXP(a, 12); remember(a, doneText(a, STAGES[j.si], j)); log('crew', a.name + ' finished: ' + doneText(a, STAGES[j.si], j)); expr(a, 'happy', 2.4); emote(a, 'check', 1.6); say(a, line(a, 'done'), 2.6); a.spark = clamp(a.spark + 8, 0, 100); } else { a.stress = 60; emote(a, 'sweat', 2.5); expr(a, 'sad', 2); say(a, note ? String(note).slice(0, 60) : 'That stopped. Looking at it.', 3, true); } if (a.state === 'at') { a.act = 'done'; a.timer = 1.6; } }
  j.state = 'done'; j.crew = null; const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); dirty.jobs = true;
}
return {
  taskStarted(t) {
    const j = liveJob('t:' + t.taskId, t.title, stageFor(t.kind, t.step), t.projectId);
    if (j.crew) return; const role = STAGES[j.si].role || 'build';
    const w = idleOf(role) || hireFor(role, true);
    if (w) assign(j, w); else { j.state = 'wait'; dirty.jobs = true; }
  },
  taskDone(t) { endLive('t:' + t.taskId, !!t.ok, t.error); },
  retitle(projectId, title) { for (const j of jobs) if (j.projectId === projectId && title) j.title = title; dirty.jobs = true; },
  compact(projectId) {
    for (const j of liveJobs.values()) if (j.projectId === projectId && j.crew && !j.crew.compact) { const a = j.crew; a.energy = 8; a.compact = true; say(a, line(a, 'tired'), 2.5, true); emote(a, 'zzz', 2); ticker('zzz', 'Context compacting', a.name + ' takes a short break'); log('crew', a.name + "'s session memory filled up and was summarised: a short coffee break."); goWork(a); }
  },
  renderProgress(r) { const j = liveJob('r:' + r.projectId, r.title, 'render', r.projectId); j.state = 'active'; j.p = clamp((+r.pct || 0) / 100, 0, 1); if (rackFail && rackFail.j === j) rackFail = null; dirty.jobs = true; },
  renderDone(r) {
    const key = 'r:' + r.projectId, j = liveJobs.get(key) || liveJob(key, r.title, 'render', r.projectId);
    if (r.ok) { team.renders++; rendersToday++; renderDone(j); endLive(key, true); return; }
    liveJobs.delete(key); const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1);
    rackFail = { j, at: T }; RM.render.flash = T; sfx.fail(); setTimeout(() => { if (rackFail && rackFail.j === j) rackFail = null; }, 15000);
    ticker('fail', 'Render failed', '"' + j.title + '"'); log('oni', 'Regression of "' + j.title + '" stopped: ' + String(r.error || 'unknown error').slice(0, 140));
    const b = crew().find((a) => a.role === 'build' && !a.task && a.state !== 'held'); if (b) { emote(b, 'sweat', 2.5); say(b, 'The render failed. Have a look in the video.', 3, true); }
    dirty.jobs = true;
  },
  learned(name) { styleLearned(name ? String(name).slice(0, 40) : undefined); },
  setNeeds(list) {
    const keep = new Set(list.map((n) => n.id));
    for (let i = needs.length - 1; i >= 0; i--) if (needs[i].live && !keep.has(needs[i].id)) { const w = needs[i].who; if (w) { w.waitAsk = null; w.emote = null; interrupt(w, 0.3); } needs.splice(i, 1); }
    for (const x of list) {
      const have = needs.find((n) => n.id === x.id); if (have) { Object.assign(have, { title: x.title, text: x.text, onOk: x.onOk, onNo: x.onNo }); continue; }
      const role = x.kind === 'publish' ? 'publish' : 'build';
      const who = crew().find((a) => a.role === role && !a.task && !a.waitAsk && a.state !== 'held');
      const n = Object.assign({ live: true, j: null, who }, x); needs.push(n);
      if (who) { who.waitAsk = { n, spot: role === 'publish' ? SP.askRoof : sp('build', who.home ? who.home.x : 120, {}) }; emote(who, '?', 999); goTo(who, who.waitAsk.spot, 'wait'); }
      ticker('?', 'Needs you', x.title, true); log('ask', x.title + (x.text ? ' ' + x.text : '')); sfx.ask();
    }
    dirty.needs = dirty.jobs = true;
  },
  published(p) { const j = job(p.title || 'A video', STAGE_I.publish, 0); j.live = true; publishDone(j); const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); dirty.jobs = true; },
  oni(st) { if (st.busy && st.label && st.label !== lastOni) { oniSay(String(st.label).slice(0, 80)); } lastOni = st.busy ? st.label : null; },
  setStats(st) { Object.assign(team, st); if (st.tokensToday != null) tokens = st.tokensToday; if (st.rendersToday != null) rendersToday = st.rendersToday; if (st.styles != null) styles = st.styles; },
  setCalm(v) { setCalm(!!v); },
  setPaused(v) { paused = !!v; if (!paused) last = performance.now(); },
  destroy() { alive = false; cancelAnimationFrame(rafId); offs.forEach((f) => f()); try { ro.disconnect(); } catch (e) { /* gone */ } clearInterval(saveIv); try { save(); } catch (e) { /* closing */ } if (AC) try { AC.close(); } catch (e) { /* closing */ } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
};
}
