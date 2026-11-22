import { PARAM, defaultPatch, clampParam, fmtParam, slotName, INSFX_TYPES, REV_TYPES, WAVE_NUM_KEY } from './params.js';
import { patchMessages, paramMessage, requestPatchMessages, toSyxBytes, splitSysex, parsePatches, TEMP_BASE, slotBase } from './sysex.js';
import { FxSection } from './fx.js';
import { PRESETS, PRESET_VERSION } from './presets.js';

// ======================================================================
// State
// ======================================================================
let patch = defaultPatch();
const ui = {
  osc: 'osc1',          // which oscillator the OSC section edits
  lfo: 1,               // which LFO the LFO section edits
  dest: 'Osc1',         // LFO depth knob destination
  sel: null,            // parameter currently on the VALUE display
  fxSel: 'insType',
  modSel: 'cc1Lfo1Pitch',
  libIndex: 0,
  master: 0.8,
};
const controls = [];
let audio = null;       // { ctx, node, fx, master }

// ======================================================================
// Parameter changes
// ======================================================================
let pushQueued = false;
function setParam(key, value, opts = {}) {
  const v = clampParam(key, value);
  if (patch[key] === v && !opts.force) return;
  patch[key] = v;
  if (!opts.silent) showValue(key);
  queuePush();
  if (!opts.fromHardware && $('liveEdit').checked) sendSysex([paramMessage(key, v, devId())]);
  refreshAll();
}

function queuePush() {
  if (pushQueued) return;
  pushQueued = true;
  requestAnimationFrame(() => { pushQueued = false; pushToEngine(); });
}

function pushToEngine() {
  if (!audio) return;
  audio.node.port.postMessage({ type: 'params', p: { ...patch } });
  audio.fx.update(patch);
}

function loadPatch(p, name) {
  patch = { ...defaultPatch(), ...p };
  if (name != null) $('patchName').value = name;
  queuePush();
  refreshAll();
}

// ======================================================================
// LED display
// ======================================================================
let displayTimer = null;
function showValue(key) {
  showText(fmtParam(key, patch[key]), ui.sel ? 0 : 1400);
}
function showText(text, holdMs = 0) {
  $('display').textContent = String(text).slice(0, 4);
  clearTimeout(displayTimer);
  if (holdMs) displayTimer = setTimeout(idleDisplay, holdMs);
}
function idleDisplay() {
  if (ui.sel) showText(fmtParam(ui.sel, patch[ui.sel]));
  else showText(String(ui.libIndex + 1).padStart(3, '0'));
}
function select(key) {
  ui.sel = key;
  idleDisplay();
  refreshAll();
}

// ======================================================================
// DOM helpers & panel widgets
// ======================================================================
const $ = id => document.getElementById(id);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const resolve = k => typeof k === 'function' ? k() : k;
function reg(refresh) { controls.push(refresh); return refresh; }
function refreshAll() { for (const r of controls) r(); }

function dragValue(el, getKey, sens = 1) {
  let startY = 0, startV = 0, key = null, acc = 0;
  el.addEventListener('pointerdown', e => {
    key = getKey(); startY = e.clientY; startV = patch[key]; acc = 0;
    el.setPointerCapture(e.pointerId); e.preventDefault();
    showValue(key);
  });
  el.addEventListener('pointermove', e => {
    if (!key || !el.hasPointerCapture(e.pointerId)) return;
    const d = PARAM[key];
    const range = d.max - d.min;
    const px = e.shiftKey ? 600 : 160 * sens;
    setParam(key, startV + (startY - e.clientY) / px * range);
  });
  el.addEventListener('pointerup', () => { key = null; });
  el.addEventListener('wheel', e => {
    e.preventDefault();
    const k = getKey();
    acc += -e.deltaY;
    const step = Math.trunc(acc / 40);
    if (step) { acc -= step * 40; setParam(k, patch[k] + step * Math.max(1, Math.round((PARAM[k].max - PARAM[k].min) / 127))); }
  }, { passive: false });
  el.addEventListener('dblclick', () => { const k = getKey(); setParam(k, PARAM[k].def); });
}

function frac(key) { const d = PARAM[key]; return (patch[key] - d.min) / (d.max - d.min); }

function fader(label, key, opts = {}) {
  const cap = h('div', { class: 'cap' });
  const track = h('div', { class: 'track' }, h('div', { class: 'slot' }), cap);
  const el = h('div', { class: 'fader' + (opts.bip ? ' bip' : '') }, h('div', { class: 'flabel' }, label), track);
  dragValue(track, () => resolve(key));
  reg(() => { cap.style.bottom = (frac(resolve(key)) * 100) + '%'; });
  return el;
}

function knob(label, key, opts = {}) {
  const cap = h('div', { class: 'kcap' }, h('div', { class: 'kptr' }));
  const k = h('div', { class: 'knob' + (opts.small ? ' small' : '') }, h('div', { class: 'kticks' }), cap);
  const el = h('div', { class: 'kwrap' }, h('div', { class: 'klabel' }, label), k);
  dragValue(k, () => resolve(key), 1.4);
  reg(() => { cap.style.transform = `rotate(${-140 + frac(resolve(key)) * 280}deg)`; });
  return el;
}

function btn(label, onclick, isLit, opts = {}) {
  const led = h('span', { class: 'bled' });
  const b = h('button', { class: 'pbtn' + (opts.big ? ' big' : ''), onclick, title: opts.title || '' }, led);
  const el = h('div', { class: 'bwrap' }, label ? h('div', { class: 'blabel' }, label) : null, b, opts.under ? h('div', { class: 'bunder' }, opts.under) : null);
  if (isLit) reg(() => { b.classList.toggle('lit', !!isLit()); });
  return el;
}

/** A button that cycles a parameter through options, with an LED for each option. */
function cycler(label, key, options, opts = {}) {
  // options: [{v, label}] in display order
  const leds = options.map(o => {
    const l = h('span', { class: 'led' });
    const item = h('span', { class: 'ledItem', onclick: e => { e.stopPropagation(); setParam(resolve(key), o.v); } }, l, h('span', {}, o.label));
    return { o, l, item };
  });
  const cycle = () => {
    const k = resolve(key);
    const order = opts.order || options.map(o => o.v);
    const i = order.indexOf(patch[k]);
    setParam(k, order[(i + 1) % order.length]);
  };
  const el = h('div', { class: 'cycler ' + (opts.cls || '') },
    h('div', { class: 'ledChain' }, leds.map(x => x.item)),
    btn(label, cycle, null));
  reg(() => { const k = resolve(key); for (const x of leds) x.l.classList.toggle('on', patch[k] === x.o.v); });
  return el;
}

function smallDisplay(key) {
  const d = h('div', { class: 'sdisp' });
  const up = h('button', { class: 'arrow', onclick: () => setParam(resolve(key), patch[resolve(key)] + 1) }, '▲');
  const dn = h('button', { class: 'arrow', onclick: () => setParam(resolve(key), patch[resolve(key)] - 1) }, '▼');
  dragValue(d, () => resolve(key));
  reg(() => { d.textContent = fmtParam(resolve(key), patch[resolve(key)]); });
  return h('div', { class: 'sdwrap' }, d, h('div', { class: 'arrows' }, up, dn));
}

function section(title, cls, ...kids) {
  return h('div', { class: 'sect ' + cls }, title ? h('div', { class: 'stitle' }, h('span', {}, title)) : null, h('div', { class: 'sbody' }, ...kids));
}

// ======================================================================
// Build the panel
// ======================================================================
function buildPanel() {
  const P = $('panel');
  const o = k => () => ui.osc + '_' + k;
  const lf = k => () => 'lfo' + ui.lfo + k;

  // ---------------- OSC 1&2 ----------------
  const oscSelect = h('div', { class: 'oscsel' },
    btn('OSC 1', () => { ui.osc = 'osc1'; refreshAll(); }, () => ui.osc === 'osc1'),
    btn('OSC 2', () => { ui.osc = 'osc2'; refreshAll(); }, () => ui.osc === 'osc2'),
  );
  const waveIcons = ['⩘ SAW', '⊓⊔ SQR', '⊓_ PLS', '⊓⊓ PWM', '⋀⋁ TRI', '▥ SPECT', '⁂ NOISE'];
  const varBtn = btn('VARIATION', () => {
    const k = WAVE_NUM_KEY[patch[ui.osc + '_wave']];
    if (!k) { showText('---', 1000); return; }
    const key = ui.osc + '_' + k;
    const d = PARAM[key];
    setParam(key, patch[key] >= d.max ? d.min : patch[key] + 1);
  }, null, { title: 'Step through the variations of the selected wave' });
  const osc = section('OSC 1&2', 'osc',
    h('div', { class: 'row top' },
      oscSelect,
      cycler('OSC 1×2', 'osc1x2', [{ v: 1, label: 'RING' }, { v: 2, label: 'SYNC' }], { order: [0, 1, 2] }),
      cycler('WAVE', o('wave'), waveIcons.map((l, v) => ({ v, label: l })), { cls: 'wave' }),
      varBtn,
    ),
    h('div', { class: 'row top' },
      cycler('OCTAVE', o('octave'), [{ v: 65, label: '+1' }, { v: 63, label: '−1' }], { order: [64, 65, 63] }),
      cycler('SUB OSC', o('sub'), [{ v: 1, label: '−OCT' }, { v: 2, label: 'SUBSONIC' }], { order: [0, 1, 2] }),
      cycler('OSC SW', 'oscSw', [{ v: 0, label: '1' }, { v: 1, label: '2' }, { v: 2, label: 'DUAL' }]),
    ),
    h('div', { class: 'row faders' },
      h('div', { class: 'fgroup boxed' }, fader('BALANCE', 'balance', { bip: true }),
        h('div', { class: 'fgroup' }, h('div', { class: 'gtitle' }, 'PITCH ENV'), h('div', { class: 'row' }, fader('A', 'pEnvA'), fader('D', 'pEnvD')))),
      fader('ENV DEPTH', o('pEnv'), { bip: true }),
      fader('PWM (LFO2)', o('pwm')),
      h('div', { class: 'fgroup' }, h('div', { class: 'gtitle' }, 'PITCH'), h('div', { class: 'row' }, fader('COARSE', o('coarse'), { bip: true }), fader('FINE', o('fine'), { bip: true }))),
    ),
  );

  // ---------------- FILTER ----------------
  const filter = section('FILTER', 'filter',
    h('div', { class: 'row top' }, knob('CUTOFF', 'cutoff'), knob('RESONANCE', 'reso')),
    h('div', { class: 'row top' },
      cycler('TYPE', 'filterType', [{ v: 1, label: 'LPF' }, { v: 3, label: 'HPF' }, { v: 0, label: 'OFF' }, { v: 2, label: 'BPF' }, { v: 4, label: 'PKG' }], { order: [1, 3, 0, 2, 4] }),
      cycler('SLOPE', 'slope', [{ v: 0, label: '−12' }, { v: 1, label: '−24' }]),
    ),
    h('div', { class: 'row faders' },
      fader('A', 'fA'), fader('D', 'fD'), fader('S', 'fS'), fader('R', 'fR'),
      fader('ENV DEPTH', 'fEnvDepth', { bip: true }), fader('KEY FOLLOW', 'cutoffKf', { bip: true }),
    ),
  );

  // ---------------- AMP + FX ----------------
  const fxTop = h('div', { class: 'fxtop' },
    knob('INTENSITY', 'insInt', { small: true }),
    btn('INS-FX', () => setParam('insfxSw', patch.insfxSw ? 0 : 1), () => patch.insfxSw, { big: true }),
  );
  const amp = section('AMP', 'amp',
    h('div', { class: 'row top' },
      btn('REV/DELAY', () => setParam('revSw', patch.revSw ? 0 : 1), () => patch.revSw),
      h('div', { class: 'bwrap' }, h('div', { class: 'blabel' }, 'TIME KEY FOLLOW'), smallDisplay('ampTimeKf')),
    ),
    h('div', { class: 'row faders' }, fader('A', 'aA'), fader('D', 'aD'), fader('S', 'aS'), fader('R', 'aR')),
  );

  // ---------------- LFO 1&2 ----------------
  const lfo = section('LFO 1&2', 'lfo',
    h('div', { class: 'row top' },
      h('div', { class: 'oscsel' },
        btn('LFO 1', () => { ui.lfo = 1; refreshAll(); }, () => ui.lfo === 1),
        btn('LFO 2', () => { ui.lfo = 2; refreshAll(); }, () => ui.lfo === 2),
        btn('ON', () => setParam('lfo' + ui.lfo + 'Sw', patch['lfo' + ui.lfo + 'Sw'] ? 0 : 1), () => patch['lfo' + ui.lfo + 'Sw']),
      ),
      knob('DEPTH', () => 'lfo' + ui.lfo + ui.dest),
      (() => {
        const dests = [['Osc1', 'OSC 1'], ['Filter', 'FILTER'], ['Pan', 'PAN'], ['Osc2', 'OSC 2'], ['Amp', 'AMP']];
        const leds = dests.map(([k, l]) => {
          const led = h('span', { class: 'led' });
          const item = h('span', { class: 'ledItem', onclick: () => { ui.dest = k; showValue('lfo' + ui.lfo + k); refreshAll(); } }, led, h('span', {}, l));
          reg(() => { led.classList.toggle('on', ui.dest === k); led.classList.toggle('dim', ui.dest !== k && patch['lfo' + ui.lfo + k] !== 64); });
          return item;
        });
        return h('div', { class: 'cycler' }, h('div', { class: 'ledChain' }, leds),
          btn('DESTINATION', () => { const i = dests.findIndex(d => d[0] === ui.dest); ui.dest = dests[(i + 1) % dests.length][0]; showValue('lfo' + ui.lfo + ui.dest); refreshAll(); }));
      })(),
      cycler('FORM', lf('Wave'), ['TRI', 'SIN', 'SAW', 'SQR', 'TRP', 'S&H', 'RND'].map((label, v) => ({ v, label }))),
      h('div', { class: 'vsep' }),
      h('div', { class: 'bwrap' }, h('div', { class: 'blabel' }, 'FADE IN'), smallDisplay(lf('Fade'))),
      h('div', { class: 'vsep' }),
      btn('KEY SYNC', () => { const k = 'lfo' + ui.lfo + 'KeySync'; setParam(k, patch[k] ? 0 : 1); }, () => patch['lfo' + ui.lfo + 'KeySync']),
      h('div', { class: 'vsep' }),
      cycler('BEAT/CYCLE', lf('Beat'), ['8', '4', '2', '1', '1/2', '1/3', '1/4'].map((label, v) => ({ v, label })), { cls: 'beats' }),
      btn('BPM SYNC', () => { const k = 'lfo' + ui.lfo + 'Bpm'; setParam(k, patch[k] ? 0 : 1); }, () => patch['lfo' + ui.lfo + 'Bpm']),
      knob('RATE', lf('Rate')),
    ),
  );

  // ---------------- CONTROL (PATCH) strip ----------------
  const ctrl = section('CONTROL (PATCH)', 'ctrl',
    h('div', { class: 'row top' },
      btn('SOLO', () => setParam('solo', patch.solo ? 0 : 1), () => patch.solo === 0),
      btn('UNISON', () => setParam('unison', patch.unison ? 0 : 1), () => patch.unison),
      cycler('LEGATO', 'legato', [{ v: 1, label: 'ON' }, { v: 2, label: 'trG' }], { order: [0, 1, 2] }),
      cycler('PORTAMENTO', 'portaSw', [{ v: 1, label: 'LEG. ONLY' }, { v: 2, label: 'FULL' }], { order: [0, 1, 2] }),
      cycler('PORTA TYPE', 'portaType', [{ v: 0, label: 'RATE' }, { v: 1, label: 'TIME' }]),
      knob('PORTA TIME', 'portaTime', { small: true }),
      h('div', { class: 'bwrap' }, h('div', { class: 'blabel' }, 'TEMPO (BPM)'), smallDisplay('tempo')),
      btn('TAP', tap, null, { big: true }),
    ),
  );

  // ---------------- right column ----------------
  const selector = (title, items, stateKey, cls) => {
    const ptr = h('div', { class: 'kcap' }, h('div', { class: 'kptr' }));
    const knobEl = h('div', { class: 'knob selknob' }, h('div', { class: 'kticks' }), ptr);
    const rows = items.map(([key, label, group]) => {
      const led = h('span', { class: 'led' });
      const r = h('div', { class: 'selItem', onclick: () => { ui[stateKey] = key; select(key); } }, led, h('span', { class: 'sl' }, label), group ? h('span', { class: 'grp' }, group) : null);
      reg(() => { led.classList.toggle('on', ui[stateKey] === key); r.classList.toggle('active', ui.sel === key); });
      return r;
    });
    knobEl.addEventListener('click', () => {
      const i = items.findIndex(x => x[0] === ui[stateKey]);
      ui[stateKey] = items[(i + 1) % items.length][0]; select(ui[stateKey]);
    });
    reg(() => { const i = items.findIndex(x => x[0] === ui[stateKey]); ptr.style.transform = `rotate(${-140 + (i / (items.length - 1)) * 280}deg)`; });
    return h('div', { class: 'selector ' + cls }, h('div', { class: 'seltitle' }, title), h('div', { class: 'selbody' }, knobEl, h('div', { class: 'sellist' }, rows)));
  };
  const fxSel = selector('INS-FX · REV/DELAY', [
    ['insType', 'TYPE', 'INS-FX'], ['insColor', 'COLOR', 'INS-FX'], ['insRate', 'RATE (DEPTH)', 'INS-FX'], ['insLevel', 'LEVEL', 'INS-FX'],
    ['revType', 'TYPE', 'REV/DLY'], ['revLevel', 'E.LEVEL', 'REV/DLY'], ['revTime', 'TIME', 'REV/DLY'], ['revFbk', 'FBK', 'REV/DLY'],
    ['revShift', 'L-R SHIFT / MOD DEPTH', 'REV/DLY'], ['revDamp', 'HF DAMP / MOD RATE', 'REV/DLY'], ['revSend', 'SEND LEVEL', 'REV/DLY'],
  ], 'fxSel', 'fxsel');
  const modSel = selector('MOD · P.BEND · AFTERTOUCH · VELOCITY', [
    ['cc1Lfo1Pitch', 'LFO1 → OSC', 'MOD'], ['cc1Lfo1Cutoff', 'LFO1 → FILTER', 'MOD'], ['cc1Lfo1Amp', 'LFO1 → AMP', 'MOD'], ['cc1Cutoff', 'CUTOFF', 'MOD'],
    ['bendRange', 'RANGE', 'P.BEND'], ['aftAmp', 'AMP LEVEL', 'AFTER'], ['aftCutoff', 'CUTOFF', 'AFTER'],
    ['cutoffVel', 'CUTOFF', 'VELO'], ['ampVel', 'AMP LEVEL', 'VELO'], ['ampAttVel', 'AMP ATTACK', 'VELO'], ['fEnvAttVel', 'FILTER ATTACK', 'VELO'],
  ], 'modSel', 'modsel');

  const pairBtn = (top, bottom) => {
    const b = btn(null, () => select(ui.sel === top ? bottom : top), () => ui.sel === top || ui.sel === bottom);
    return h('div', { class: 'pair' }, h('div', { class: 'blabel' }, PARAM_LABEL[top]), b, h('div', { class: 'bunder' }, PARAM_LABEL[bottom]));
  };
  const valueBtns = h('div', { class: 'valuebtns' },
    h('div', { class: 'vtitle' }, '▼ VALUE ▲'),
    h('div', { class: 'row' },
      btn(null, () => valueStep(-1), null),
      btn(null, () => valueStep(1), null)),
  );
  const display = h('div', { id: 'display', class: 'display' }, '001');
  dragValue(display, () => ui.sel || 'level');

  const right = h('div', { class: 'right' },
    h('div', { class: 'outrow' }, masterKnob()),
    fxSel, modSel,
    h('div', { class: 'pairs' }, pairBtn('analogFeel', 'insRevSeries'), pairBtn('legato', 'portaTime'), pairBtn('level', 'pan')),
    h('div', { class: 'row wpe' },
      btn('WRITE', () => savePatch(), null, { under: '(EXEC)' }),
      btn('PATCH', () => { ui.sel = null; idleDisplay(); refreshAll(); }, () => !ui.sel),
      btn('EXIT', () => { ui.sel = null; idleDisplay(); refreshAll(); }, null)),
    display,
    valueBtns,
  );

  P.append(
    h('div', { class: 'jacks' }, ['POWER ON', 'DC IN', 'IN — MIDI — OUT', 'FOOT SWITCH', 'L(MONO) — OUTPUT — R', 'PHONES'].map(t => h('span', {}, t))),
    h('div', { class: 'grid' },
      osc, filter,
      h('div', { class: 'ampcol' }, fxTop, amp),
      right,
      lfo, ctrl,
      h('div', { class: 'brand' }, h('span', { class: 'roland' }, 'SH-32 Editor'), h('span', { class: 'model' }, 'SYNTHESIZER ', h('b', {}, 'SH-32'))),
    ),
  );
}

const PARAM_LABEL = { analogFeel: 'ANALOG FEEL', insRevSeries: 'INS▸REV SERIES', portaTime: 'PORTA TIME', pan: 'PAN', level: 'LEVEL', legato: 'LEGATO' };

function masterKnob() {
  const cap = h('div', { class: 'kcap' }, h('div', { class: 'kptr' }));
  const k = h('div', { class: 'knob small' }, h('div', { class: 'kticks' }), cap);
  const draw = () => { cap.style.transform = `rotate(${-140 + ui.master * 280}deg)`; if (audio) audio.master.gain.value = ui.master; };
  let y0 = 0, v0 = 0;
  k.addEventListener('pointerdown', e => { y0 = e.clientY; v0 = ui.master; k.setPointerCapture(e.pointerId); });
  k.addEventListener('pointermove', e => { if (!k.hasPointerCapture(e.pointerId)) return; ui.master = Math.max(0, Math.min(1, v0 + (y0 - e.clientY) / 200)); draw(); showText(Math.round(ui.master * 100), 800); });
  reg(draw);
  return h('div', { class: 'kwrap' }, h('div', { class: 'klabel' }, 'OUTPUT'), k);
}

function valueStep(dir) {
  if (ui.sel) { setParam(ui.sel, patch[ui.sel] + dir); return; }
  // no parameter selected: VALUE steps through the patch library, like PATCH select on the unit
  const lib = library();
  if (!lib.length) return;
  ui.libIndex = (ui.libIndex + dir + lib.length) % lib.length;
  $('library').value = ui.libIndex;
  loadPatch(lib[ui.libIndex].params, lib[ui.libIndex].name);
  idleDisplay();
}

let taps = [];
function tap() {
  const t = performance.now();
  taps = taps.filter(x => t - x < 2000); taps.push(t);
  if (taps.length >= 2) {
    const avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
    setParam('tempo', Math.round(60000 / avg * 10));
  }
}

// ======================================================================
// Audio
// ======================================================================
async function startAudio() {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  await ctx.audioWorklet.addModule('synth-worklet.js');
  const node = new AudioWorkletNode(ctx, 'sh32-synth', { numberOfInputs: 0, outputChannelCount: [2] });
  const fx = new FxSection(ctx, INSFX_TYPES, REV_TYPES);
  const master = ctx.createGain(); master.gain.value = ui.master;
  node.connect(fx.input); fx.output.connect(master).connect(ctx.destination);
  audio = { ctx, node, fx, master };
  window.sh32 = { audio, getPatch: () => patch, setParam };   // handy for debugging in the console
  pushToEngine();
}

const held = new Set();
function noteOn(note, vel = 100) {
  if (!audio) return;
  audio.node.port.postMessage({ type: 'on', note, vel });
  if ($('thru').checked) sendMidi([0x90 | thruCh(), note, vel]);
  keyEls[note]?.classList.add('down');
}
function noteOff(note) {
  if (!audio) return;
  audio.node.port.postMessage({ type: 'off', note });
  if ($('thru').checked) sendMidi([0x80 | thruCh(), note, 64]);
  keyEls[note]?.classList.remove('down');
}

// ======================================================================
// Keyboard (on-screen + computer keys)
// ======================================================================
const keyEls = {};
let kbOct = 4;
function buildKeyboard() {
  const kb = $('keyboard');
  const start = 36, end = 84;
  for (let n = start; n <= end; n++) {
    const black = [1, 3, 6, 8, 10].includes(n % 12);
    const k = h('div', { class: 'key ' + (black ? 'black' : 'white') });
    k.addEventListener('pointerdown', e => { k.setPointerCapture(e.pointerId); noteOn(n, 100); });
    k.addEventListener('pointerup', () => noteOff(n));
    k.addEventListener('pointercancel', () => noteOff(n));
    keyEls[n] = k; kb.append(k);
  }
  const map = 'awsedftgyhujkolp;';
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.repeat || e.metaKey || e.ctrlKey) return;
    if (e.key === 'z') { kbOct = Math.max(1, kbOct - 1); showText('oc' + kbOct, 800); return; }
    if (e.key === 'x') { kbOct = Math.min(7, kbOct + 1); showText('oc' + kbOct, 800); return; }
    const i = map.indexOf(e.key.toLowerCase());
    if (i < 0) return;
    const note = 12 * (kbOct + 1) + i;
    if (held.has(e.key)) return;
    held.add(e.key); noteOn(note, 100);
    e.key && (held[e.key] = note);
  });
  window.addEventListener('keyup', e => {
    if (!held.has(e.key)) return;
    held.delete(e.key); noteOff(held[e.key]);
  });
  $('modwheel').addEventListener('input', e => audio?.node.port.postMessage({ type: 'mw', v: e.target.value / 127 }));
}

// ======================================================================
// Patch library (browser storage) & files
// ======================================================================
const LIB_KEY = 'sh32.library.v1';
const VER_KEY = 'sh32.presetVersion';
const factory = () => PRESETS.map(p => ({ name: p.name, cat: p.cat, params: { ...defaultPatch(), ...p.params } }));
function library() {
  try {
    const l = JSON.parse(localStorage.getItem(LIB_KEY));
    if (Array.isArray(l) && l.length) {
      // A saved library from an older version: add any new factory presets it doesn't have yet.
      if (+localStorage.getItem(VER_KEY) !== PRESET_VERSION) {
        const have = new Set(l.map(p => p.name));
        for (const p of factory()) if (!have.has(p.name)) l.push(p);
        localStorage.setItem(LIB_KEY, JSON.stringify(l));
        localStorage.setItem(VER_KEY, String(PRESET_VERSION));
      }
      return l;
    }
  } catch {}
  return factory();
}
function saveLibrary(l) { localStorage.setItem(LIB_KEY, JSON.stringify(l)); localStorage.setItem(VER_KEY, String(PRESET_VERSION)); refreshLibrary(); }
function refreshLibrary() {
  const sel = $('library');
  const groups = new Map();
  library().forEach((p, i) => {
    const cat = p.cat || 'My patches';
    if (!groups.has(cat)) groups.set(cat, h('optgroup', { label: cat }));
    groups.get(cat).append(h('option', { value: i }, String(i + 1).padStart(3, '0') + '  ' + p.name));
  });
  sel.replaceChildren(...groups.values());
  sel.value = ui.libIndex;
}
function savePatch() {
  const name = $('patchName').value.trim() || 'Untitled';
  const lib = library();
  const existing = lib.findIndex(p => p.name === name);
  if (existing >= 0) { lib[existing].params = { ...patch }; ui.libIndex = existing; }
  else { lib.push({ name, params: { ...patch } }); ui.libIndex = lib.length - 1; }
  saveLibrary(lib);
  showText('Sto', 900);
}

function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = h('a', { href: url, download: name }); a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const safeName = () => ($('patchName').value.trim() || 'patch').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_');

function exportJson() {
  download(safeName() + '.sh32.json', JSON.stringify({ format: 'sh32-patch', version: 1, name: $('patchName').value, params: patch }, null, 2), 'application/json');
}
function exportSyx() {
  const slot = $('slot').value;
  const base = slot === 'temp' ? TEMP_BASE : slotBase(+slot);
  download(safeName() + (slot === 'temp' ? '' : '_' + slotName(+slot)) + '.syx', toSyxBytes(patchMessages(patch, devId(), base)), 'application/octet-stream');
}

async function importFile(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (file.name.toLowerCase().endsWith('.json')) {
    const j = JSON.parse(new TextDecoder().decode(buf));
    loadPatch(j.params || j, j.name || file.name.replace(/\..*$/, ''));
    return;
  }
  const found = parsePatches(splitSysex(buf));
  if (!found.length) { alert('No SH-32 patch data found in that file.'); return; }
  let pick = found[0];
  if (found.length > 1) {
    const list = found.map((f, i) => `${i + 1}: ${f.label}`).join('\n');
    const n = parseInt(prompt(`This file holds ${found.length} patches. Which one?\n${list}`, '1'), 10);
    if (!n || !found[n - 1]) return;
    pick = found[n - 1];
    if (confirm('Add all ' + found.length + ' patches to your library too?')) {
      const lib = library();
      found.forEach(f => lib.push({ name: file.name.replace(/\..*$/, '') + ' ' + f.label, params: f.patch }));
      saveLibrary(lib);
    }
  }
  loadPatch(pick.patch, file.name.replace(/\..*$/, '') + (found.length > 1 ? ' ' + pick.label : ''));
}

// ======================================================================
// MIDI (Web MIDI with SysEx)
// ======================================================================
let midi = null;
const devId = () => Math.max(0x10, Math.min(0x1F, (+$('devId').value || 17) - 1));
const thruCh = () => Math.max(0, Math.min(15, (+$('thruCh').value || 1) - 1));
function status(t) { $('midiStatus').textContent = t; }

async function connectMidi() {
  if (!navigator.requestMIDIAccess) { status('This browser has no Web MIDI. Use Chrome or Edge.'); return; }
  try {
    midi = await navigator.requestMIDIAccess({ sysex: true });
  } catch (e) { status('MIDI access was blocked: ' + e.message); return; }
  const fill = (sel, ports, pref) => {
    const cur = sel.value;
    sel.replaceChildren(h('option', { value: '' }, '—'), ...[...ports.values()].map(p => h('option', { value: p.id }, p.name)));
    const sh = [...ports.values()].find(p => /sh-?32|um-?one|midi/i.test(p.name));
    sel.value = cur || (sh && pref ? sh.id : '');
  };
  const refresh = () => { fill($('midiOut'), midi.outputs, true); fill($('midiIn'), midi.inputs, true); bindInput(); };
  midi.onstatechange = refresh;
  refresh();
  status(`MIDI connected: ${midi.outputs.size} out, ${midi.inputs.size} in. Pick the port your SH-32 is on.`);
}

function outPort() { return midi && $('midiOut').value ? midi.outputs.get($('midiOut').value) : null; }
function sendMidi(bytes) { const o = outPort(); if (o) o.send(bytes); }
function sendSysex(messages, gapMs = 30) {
  const o = outPort();
  if (!o) { status('Pick a MIDI Out port for the SH-32 first.'); return false; }
  let t = performance.now();
  for (const m of messages) { o.send(m, t); t += gapMs; }
  return true;
}

let boundIn = null;
function bindInput() {
  if (boundIn) boundIn.onmidimessage = null;
  boundIn = midi && $('midiIn').value ? midi.inputs.get($('midiIn').value) : null;
  if (!boundIn) return;
  let sysBuf = [];
  boundIn.onmidimessage = e => {
    const d = e.data;
    if (d[0] === 0xF0) {
      sysBuf.push([...d]);
      clearTimeout(bindInput.t);
      bindInput.t = setTimeout(() => {
        const found = parsePatches(sysBuf); sysBuf = [];
        if (found.length) { loadPatch(found[0].patch, 'From SH-32'); status('Received patch from SH-32 (' + found[0].label + ').'); }
      }, 250);
      return;
    }
    const st = d[0] & 0xF0;
    if (st === 0x90 && d[2] > 0) noteOn(d[1], d[2]);
    else if (st === 0x80 || (st === 0x90 && d[2] === 0)) noteOff(d[1]);
    else if (st === 0xE0) audio?.node.port.postMessage({ type: 'bend', v: ((d[2] << 7 | d[1]) - 8192) / 8192 });
    else if (st === 0xD0) audio?.node.port.postMessage({ type: 'at', v: d[1] / 127 });
    else if (st === 0xB0 && d[1] === 1) { audio?.node.port.postMessage({ type: 'mw', v: d[2] / 127 }); $('modwheel').value = d[2]; }
    else if (st === 0xB0 && d[1] === 64) audio?.node.port.postMessage({ type: 'hold', v: d[2] >= 64 });
    else if (st === 0xB0 && (d[1] === 123 || d[1] === 120)) audio?.node.port.postMessage({ type: 'panic' });
  };
}

// ======================================================================
// Wiring
// ======================================================================
function wire() {
  $('startBtn').onclick = async () => { $('start').remove(); await startAudio(); };
  $('btnSave').onclick = savePatch;
  $('btnNew').onclick = () => loadPatch(defaultPatch(), 'Init Patch');
  $('btnDelete').onclick = () => {
    const lib = library(); if (lib.length <= 1) return;
    if (!confirm('Delete "' + lib[ui.libIndex].name + '" from your library?')) return;
    lib.splice(ui.libIndex, 1); ui.libIndex = Math.max(0, ui.libIndex - 1); saveLibrary(lib);
  };
  $('library').onchange = e => { ui.libIndex = +e.target.value; const p = library()[ui.libIndex]; loadPatch(p.params, p.name); idleDisplay(); };
  $('btnExportJson').onclick = exportJson;
  $('btnExportSyx').onclick = exportSyx;
  $('fileImport').onchange = e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; };
  $('btnMidi').onclick = connectMidi;
  $('midiIn').onchange = bindInput;
  $('btnSend').onclick = () => { if (sendSysex(patchMessages(patch, devId(), TEMP_BASE))) status('Sent to the SH-32 edit buffer. Put the SH-32 in PATCH mode; press WRITE on the unit to keep it.'); };
  $('btnGet').onclick = () => {
    if (!$('midiIn').value) { status('Pick the MIDI In port the SH-32 is connected to first.'); return; }
    if (sendSysex(requestPatchMessages(devId(), TEMP_BASE), 60)) status('Asked the SH-32 for its current patch…');
  };
  $('btnWriteSlot').onclick = () => {
    const slot = $('slot').value;
    if (slot === 'temp') { $('btnSend').click(); return; }
    if (!confirm(`This will OVERWRITE user patch ${slotName(+slot)} on your SH-32. Continue?`)) return;
    if (sendSysex(patchMessages(patch, devId(), slotBase(+slot)))) status(`Wrote patch to SH-32 slot ${slotName(+slot)}.`);
  };
  const slotSel = $('slot');
  slotSel.append(h('option', { value: 'temp' }, 'edit buffer (temp)'));
  for (let i = 0; i < 128; i++) slotSel.append(h('option', { value: i }, 'User ' + slotName(i)));
}

buildPanel();
buildKeyboard();
wire();
refreshLibrary();
const first = library()[0];
loadPatch(first.params, first.name);
idleDisplay();

// scale the panel to fit the window
function fit() {
  const p = $('panel');
  const s = Math.min(1, (window.innerWidth - 24) / p.offsetWidth);
  $('stage').style.height = (p.offsetHeight * s + 16) + 'px';
  p.style.transform = `scale(${s})`;
}
window.addEventListener('resize', fit);
fit();
