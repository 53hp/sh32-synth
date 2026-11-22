// SH-32 patch parameter map.
// Source: Roland SH-32 MIDI Implementation v1.00 (Dec. 12, 2001), section 3 "Parameter Address Map".
// Every value here is stored as the RAW number the SH-32 itself uses, so a patch made in this
// editor is byte-for-byte what gets sent to the hardware.

export const BLOCKS = {
  common: { hi: 0x00, lo: 0x00, size: 0x4F },
  insfx:  { hi: 0x02, lo: 0x00, size: 0x12 },
  rev:    { hi: 0x04, lo: 0x00, size: 0x16 },
  osc1:   { hi: 0x10, lo: 0x00, size: 0x0D },
  osc2:   { hi: 0x12, lo: 0x00, size: 0x0D },
};

// Display formatters ------------------------------------------------------
const raw = v => String(v);
const bip = v => { const n = v - 64; return n > 0 ? '+' + n : String(n); }; // (1-127) -> -63..+63
const list = names => v => names[v] ?? String(v);
const pan = v => v === 64 ? '0' : v < 64 ? 'L' + (64 - v) : 'R' + (v - 64);
const off64x10 = v => { const n = (v - 64) * 10; return n > 0 ? '+' + n : String(n); };

export const INSFX_TYPES = ['EQ','FLt','iSo','od','dt1','dt2','CMP','LMt','PHr','rot','Hch','tch','SPd','FLG','SFL','SF.S',
  'rnG','LoF','Lon','SLi','SL.S','trM','tr.S','APn','AP.S','PS','FPS','dLy','dL.S','LdL','Ld.S','rdL','rEv','Grv'];
// The manual lists 0-34 but names 34 types; index 34 is treated as the last one.
export const REV_TYPES = ['r.ro','r.SG','r.HA','dLy','dL.S','LdL','Ld.S','PdL','MdL','Cho'];
export const WAVE_GROUPS = ['SAW','SQR','PLS','PWM','TRI','SPC','NOI'];
export const WAVE_NUM_KEY = ['sawNum','sqrNum','plsNum',null,'triNum','spectNum','noiseNum'];
export const LFO_WAVES = ['TRI','SIN','SAW','SQR','TRP','S.H','RND'];
export const LFO_BEATS = ['8','4','2','1','1/2','1/3','1/4'];

// [key, block, offset, min, max, default, format, nibbles?]
// nibbles: number of 4-bit packets ("#" rows in the manual). nibOffset is added before splitting.
const P = [];
const add = (key, block, off, min, max, def, fmt = raw, extra = {}) =>
  P.push({ key, block, off, min, max, def, fmt, ...extra });

// ---- Patch Common (offset 00 00 00) ----
add('level',        'common', 0x00, 0, 127, 100);
add('pan',          'common', 0x01, 0, 127, 64, pan);
add('analogFeel',   'common', 0x02, 0, 127, 0);
add('solo',         'common', 0x03, 0, 1, 1, list(['SOL','POL']));
add('unison',       'common', 0x04, 0, 1, 0, list(['OFF','ON']));
add('legato',       'common', 0x05, 0, 2, 0, list(['OFF','ON','trG']));
add('portaSw',      'common', 0x06, 0, 2, 0, list(['OFF','LEG','FUL']));
add('portaType',    'common', 0x07, 0, 1, 1, list(['RAT','TIM']));
add('portaTime',    'common', 0x08, 0, 127, 40);
add('tempo',        'common', 0x09, 200, 2500, 1200, v => (v / 10).toFixed(0), { nibbles: 3 });
add('insfxSw',      'common', 0x0C, 0, 1, 0, list(['OFF','ON']));
add('revSw',        'common', 0x0D, 0, 1, 1, list(['OFF','ON']));
add('revSend',      'common', 0x0E, 0, 127, 40);
add('insRevSeries', 'common', 0x0F, 0, 1, 0, list(['SER','PAR']));
add('balance',      'common', 0x10, 1, 127, 64, bip);
add('oscSw',        'common', 0x11, 0, 2, 2, list(['OS1','OS2','dUL']));
add('osc1x2',       'common', 0x12, 0, 2, 0, list(['nor','rnG','SnC']));
add('bendRange',    'common', 0x13, 0, 24, 2);
add('cc1Lfo1Pitch', 'common', 0x14, 1, 127, 74, bip);
add('cc1Lfo1Cutoff','common', 0x15, 1, 127, 64, bip);
add('cc1Lfo1Amp',   'common', 0x16, 1, 127, 64, bip);
add('cc1Cutoff',    'common', 0x17, 1, 127, 64, bip);
add('aftAmp',       'common', 0x18, 1, 127, 64, bip);
add('aftCutoff',    'common', 0x19, 1, 127, 64, bip);
add('arpSw',        'common', 0x1A, 0, 1, 0);
add('arpStyle',     'common', 0x1B, 0, 63, 0);
add('grid',         'common', 0x1C, 0, 8, 5);
add('motif',        'common', 0x1D, 0, 9, 0);
add('duration',     'common', 0x1E, 0, 11, 7);
add('arpOct',       'common', 0x1F, 61, 67, 64);
add('chordSw',      'common', 0x20, 0, 1, 0);
add('chordForm',    'common', 0x21, 0, 63, 0);
add('pEnvA',        'common', 0x22, 0, 127, 0);
add('pEnvD',        'common', 0x23, 0, 127, 40);
add('filterType',   'common', 0x24, 0, 4, 1, list(['OFF','LPF','BPF','HPF','PKG']));
add('slope',        'common', 0x25, 0, 1, 1, list(['-12','-24']));
add('cutoff',       'common', 0x26, 0, 127, 70);
add('cutoffKf',     'common', 0x27, 44, 84, 64, off64x10);
add('cutoffVel',    'common', 0x28, 1, 127, 64, bip);
add('reso',         'common', 0x29, 0, 127, 30);
add('fEnvDepth',    'common', 0x2A, 1, 127, 94, bip);
add('fEnvAttVel',   'common', 0x2B, 1, 127, 64, bip);
add('fA',           'common', 0x2C, 0, 127, 0);
add('fD',           'common', 0x2D, 0, 127, 60);
add('fS',           'common', 0x2E, 0, 127, 40);
add('fR',           'common', 0x2F, 0, 127, 40);
add('ampVel',       'common', 0x30, 1, 127, 84, bip);
add('ampAttVel',    'common', 0x31, 1, 127, 64, bip);
add('ampTimeKf',    'common', 0x32, 54, 74, 64, off64x10);
add('aA',           'common', 0x33, 0, 127, 0);
add('aD',           'common', 0x34, 0, 127, 64);
add('aS',           'common', 0x35, 0, 127, 100);
add('aR',           'common', 0x36, 0, 127, 30);
for (const [n, base, rate] of [[1, 0x37, 80], [2, 0x43, 50]]) {
  const k = 'lfo' + n;
  add(k + 'Sw',      'common', base + 0, 0, 1, 1, list(['OFF','ON']));
  add(k + 'Wave',    'common', base + 1, 0, 6, 0, list(LFO_WAVES));
  add(k + 'Rate',    'common', base + 2, 0, 127, rate);
  add(k + 'Bpm',     'common', base + 3, 0, 1, 0, list(['OFF','ON']));
  add(k + 'Beat',    'common', base + 4, 0, 6, 3, list(LFO_BEATS));
  add(k + 'Fade',    'common', base + 5, 0, 127, 0);
  add(k + 'KeySync', 'common', base + 6, 0, 1, 0, list(['OFF','ON']));
  add(k + 'Osc1',    'common', base + 7, 1, 127, 64, bip);
  add(k + 'Osc2',    'common', base + 8, 1, 127, 64, bip);
  add(k + 'Filter',  'common', base + 9, 1, 127, 64, bip);
  add(k + 'Amp',     'common', base + 10, 1, 127, 64, bip);
  add(k + 'Pan',     'common', base + 11, 1, 127, 64, bip);
}

// ---- Patch INS-FX (offset 00 02 00) ----
const n4 = { nibbles: 4, nibOffset: 32768 };
add('insType',   'insfx', 0x00, 0, 34, 3, list(INSFX_TYPES));
add('insInt',    'insfx', 0x02, 0, 127, 64, raw, n4);
add('insColor',  'insfx', 0x06, 0, 127, 64, raw, n4);
add('insRate',   'insfx', 0x0A, 0, 127, 64, raw, n4);
add('insLevel',  'insfx', 0x0E, 0, 127, 100, raw, n4);

// ---- Patch REV/DELAY (offset 00 04 00) ----
add('revType',   'rev', 0x00, 0, 9, 2, list(REV_TYPES));
add('revLevel',  'rev', 0x02, 0, 127, 64, raw, n4);
add('revTime',   'rev', 0x06, 0, 1000, 400, raw, n4);
add('revFbk',    'rev', 0x0A, 0, 98, 30, raw, n4);
add('revShift',  'rev', 0x0E, 0, 127, 0, raw, n4);
add('revDamp',   'rev', 0x12, 0, 125, 100, raw, n4);

// ---- Patch Oscillator 1 / 2 (offset 00 10 00 / 00 12 00) ----
for (const o of ['osc1', 'osc2']) {
  add(o + '_octave',  o, 0x00, 63, 65, 64, v => { const n = v - 64; return n > 0 ? '+' + n : String(n); });
  add(o + '_coarse',  o, 0x01, 40, 88, 64, bip);
  add(o + '_fine',    o, 0x02, 14, 114, 64, bip);
  add(o + '_pEnv',    o, 0x03, 1, 127, 64, bip);
  add(o + '_wave',    o, 0x04, 0, 6, 0, list(WAVE_GROUPS));
  add(o + '_sawNum',  o, 0x05, 0, 11, 0, v => 'S.' + (v + 1));
  add(o + '_sqrNum',  o, 0x06, 0, 9, 0, v => 'q.' + (v + 1));
  add(o + '_plsNum',  o, 0x07, 0, 8, 0, v => 'P.' + (v + 1));
  add(o + '_triNum',  o, 0x08, 0, 4, 0, v => 't.' + (v + 1));
  add(o + '_spectNum',o, 0x09, 0, 19, 0, v => 'c.' + (v + 1));
  add(o + '_noiseNum',o, 0x0A, 0, 9, 0, v => 'n.' + (v + 1));
  add(o + '_pwm',     o, 0x0B, 0, 127, 0);
  add(o + '_sub',     o, 0x0C, 0, 2, 0, list(['OFF','OCT','SUb']));
}

export const PARAMS = P;
export const PARAM = Object.fromEntries(P.map(p => [p.key, p]));

export function defaultPatch() {
  const p = {};
  for (const d of P) p[d.key] = d.def;
  // OSC 2 defaults to a slightly detuned saw so the init patch sounds like a synth.
  p.osc2_fine = 70;
  return p;
}

export function clampParam(key, v) {
  const d = PARAM[key];
  return Math.max(d.min, Math.min(d.max, Math.round(v)));
}

export function fmtParam(key, v) {
  return PARAM[key].fmt(v);
}

// Patch number names used by the SH-32 (A11 .. B88)
export function slotName(n) {
  const bank = n < 64 ? 'A' : 'B';
  const m = n % 64;
  return bank + (Math.floor(m / 8) + 1) + ((m % 8) + 1);
}
