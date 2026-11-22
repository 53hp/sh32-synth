// SH-32 style voice engine (AudioWorklet).
// Receives the raw SH-32 parameter values and turns them into sound.
// Curves (times, rates, depths) are approximations of the hardware; the parameter set is exact.

const SUB = 16;               // control-rate sub-block size
const MAX_VOICES = 16;
const TAB = 2048;             // spectrum wavetable length
const BANDS = 11;

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const bip = v => (v - 64) / 63;                       // 1..127 -> -1..+1
const envTime = v => 0.0015 * Math.pow(8000, v / 127); // 1.5 ms .. 12 s
const lfoHz = v => 0.05 * Math.pow(600, v / 127);      // 0.05 .. 30 Hz
const sq = x => x * Math.abs(x);
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

function polyblep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// ---- wave variation tables (my interpretation of each variation number) ----
// n = stacked oscillators, det = total detune spread (semitones), oct = mix of an octave-up copy,
// soft = one-pole lowpass amount, rev = reversed saw
const SAW_VARS = [
  { n: 1 }, { n: 1, oct: 0.35 }, { n: 1, soft: 0.6 }, { n: 2, det: 0.08 }, { n: 2, det: 0.22 }, { n: 3, det: 0.16 },
  { n: 3, det: 0.36 }, { n: 5, det: 0.25 }, { n: 7, det: 0.32 }, { n: 7, det: 0.65 }, { n: 2, det: 0.05, oct: 0.6 }, { n: 1, rev: true },
];
const SQR_VARS = [
  { n: 1 }, { n: 1, soft: 0.6 }, { n: 2, det: 0.1 }, { n: 2, det: 0.3 }, { n: 3, det: 0.2 }, { n: 3, det: 0.45 },
  { n: 5, det: 0.3 }, { n: 1, oct: 0.5 }, { n: 1, soft: 0.85 }, { n: 1, oct: 0.25, det: 0 },
];
const PLS_WIDTH = [0.40, 0.35, 0.30, 0.25, 0.20, 0.15, 0.10, 0.07, 0.04];
// tri variations: 0 tri, 1 sine, 2 tri+oct, 3 sine+2nd harmonic, 4 clipped (bright) tri
// noise variations: 0 white, 1 pink, 2 brown, 3 dark, 4 bright, 5..9 pitched band noise (Q rising)

function makeSpectra(sr) {
  const sinTab = new Float32Array(TAB);
  for (let i = 0; i < TAB; i++) sinTab[i] = Math.sin(2 * Math.PI * i / TAB);
  const gauss = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  const vowels = [[800, 1150, 2900], [400, 1700, 2600], [270, 2300, 3000], [450, 800, 2830], [325, 700, 2530]];
  const organs = [[8, 8, 8, 0, 0, 0], [8, 0, 8, 0, 6, 0], [8, 6, 0, 8, 0, 4], [6, 8, 4, 6, 4, 6], [8, 3, 6, 2, 5, 8]];
  const organH = [1, 2, 3, 4, 6, 8];
  let seed = 12345;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const randAmps = Array.from({ length: 257 }, () => rnd());
  const amp = (s, h) => {
    if (s < 5) { const f = h * 220; return vowels[s].reduce((a, F, i) => a + gauss(f, F, 120 + i * 60) / (i + 1), 0) + 0.15 / h; }
    if (s < 10) { const i = organH.indexOf(h); return i < 0 ? 0 : organs[s - 5][i] / 8; }
    if (s < 15) { const k = [3, 5, 8, 12, 18][s - 10]; return 1 / h + 2.2 * gauss(h, k, 1.4); }
    if (s === 15) return h % 2 ? 1 / h : 0;
    if (s === 16) return (h % 2 ? 1 : 2.2) / h;
    if (s === 17) return [1, 3, 5, 7].includes(h) ? 1 : 0;
    if (s === 18) return h === 1 ? 1 : h >= 6 && h <= 20 ? 0.8 / Math.sqrt(h) : 0.15 / h;
    return randAmps[h] / Math.sqrt(h);
  };
  const tables = [];
  for (let s = 0; s < 20; s++) {
    const bands = [];
    for (let b = 0; b < BANDS; b++) {
      const fTop = 20 * Math.pow(2, b + 1);
      const H = Math.max(1, Math.min(160, Math.floor(sr * 0.45 / fTop)));
      const t = new Float32Array(TAB + 1);
      for (let h = 1; h <= H; h++) {
        const a = amp(s, h);
        if (a === 0) continue;
        for (let i = 0; i < TAB; i++) t[i] += a * sinTab[(h * i) % TAB];
      }
      let pk = 0;
      for (let i = 0; i < TAB; i++) pk = Math.max(pk, Math.abs(t[i]));
      if (pk > 0) for (let i = 0; i < TAB; i++) t[i] /= pk;
      t[TAB] = t[0];
      bands.push(t);
    }
    tables.push(bands);
  }
  return tables;
}

class Env {
  constructor() { this.stage = 0; this.v = 0; }
  trigger(a, d, r, sr, keepLevel) {
    if (!keepLevel) this.v = 0;
    this.inc = 1 / Math.max(1, a * sr);
    this.dc = 1 - Math.exp(-1 / (Math.max(0.001, d) * sr / 4));
    this.rc = 1 - Math.exp(-1 / (Math.max(0.001, r) * sr / 4));
    this.stage = 1;
  }
  release() { if (this.stage) this.stage = 4; }
  next(sus) {
    switch (this.stage) {
      case 1: this.v += this.inc; if (this.v >= 1) { this.v = 1; this.stage = 2; } break;
      case 2: this.v += (sus - this.v) * this.dc; break;
      case 4: this.v -= this.v * this.rc; if (this.v < 1e-4) { this.v = 0; this.stage = 0; } break;
    }
    return this.v;
  }
}

class Lfo {
  constructor() { this.ph = Math.random(); this.sh = 0; this.ra = 0; this.rb = Math.random() * 2 - 1; }
  step(inc, wave) {
    this.ph += inc;
    if (this.ph >= 1) { this.ph -= Math.floor(this.ph); this.sh = Math.random() * 2 - 1; this.ra = this.rb; this.rb = Math.random() * 2 - 1; }
    const p = this.ph;
    switch (wave) {
      case 0: return 1 - 4 * Math.abs(p - 0.5);
      case 1: return Math.sin(2 * Math.PI * p);
      case 2: return 2 * p - 1;
      case 3: return p < 0.5 ? 1 : -1;
      case 4: return clamp(2 * (1 - 4 * Math.abs(p - 0.5)), -1, 1);
      case 5: return this.sh;
      default: { const c = 0.5 - 0.5 * Math.cos(Math.PI * p); return this.ra + (this.rb - this.ra) * c; }
    }
  }
  reset() { this.ph = 0; }
}

class OscState {
  constructor() {
    this.ph = new Float64Array(7).map(() => Math.random());
    this.subPh = 0; this.lp = 0;
    this.pink = new Float64Array(7); this.brown = 0; this.n1 = 0; this.n2 = 0;
  }
}

class Voice {
  constructor() {
    this.active = false; this.gate = false; this.note = 60; this.vel = 100; this.age = 0;
    this.cur = 60; this.target = 60;           // glided pitch (semitones)
    this.o = [new OscState(), new OscState()];
    this.amp = new Env(); this.fenv = new Env();
    this.pe = 0; this.peStage = 0;               // pitch env
    this.lfo = [new Lfo(), new Lfo()];
    this.t = 0;                                  // seconds since note-on (LFO fade)
    this.s = new Float64Array(4);                // filter states (2 SVF stages)
    this.uniDet = 0; this.uniPan = 0;
    this.drift = 0; this.driftT = 0; this.noteRnd = 0;
    this.held = false;                            // held by hold pedal
    this.lv = new Float64Array(2);
    this.inc1 = new Float64Array(7); this.inc2 = new Float64Array(7);
  }
}

class SH32Processor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sr = sampleRate;
    this.spectra = makeSpectra(this.sr);
    this.voices = Array.from({ length: MAX_VOICES }, () => new Voice());
    this.p = null; this.D = null;
    this.glfo = [new Lfo(), new Lfo()];
    this.bend = 0; this.mw = 0; this.at = 0; this.hold = false;
    this.stack = [];                 // solo-mode note stack
    this.lastNote = null;            // for portamento
    this.counter = 0;
    this.port.onmessage = e => this.onMsg(e.data);
  }

  onMsg(m) {
    switch (m.type) {
      case 'params': this.p = m.p; this.derive(); break;
      case 'on': this.noteOn(m.note, m.vel); break;
      case 'off': this.noteOff(m.note); break;
      case 'bend': this.bend = m.v; break;
      case 'mw': this.mw = m.v; break;
      case 'at': this.at = m.v; break;
      case 'hold':
        this.hold = m.v;
        if (!m.v) for (const v of this.voices) if (v.held) { v.held = false; this.releaseVoice(v); }
        break;
      case 'panic':
        for (const v of this.voices) { v.active = false; v.gate = false; v.amp.stage = 0; v.amp.v = 0; }
        this.stack = [];
        break;
    }
  }

  derive() {
    const p = this.p;
    const osc = n => {
      const k = 'osc' + n + '_';
      const wave = p[k + 'wave'];
      return {
        wave,
        num: [p[k + 'sawNum'], p[k + 'sqrNum'], p[k + 'plsNum'], 0, p[k + 'triNum'], p[k + 'spectNum'], p[k + 'noiseNum']][wave],
        tune: (p[k + 'octave'] - 64) * 12 + (p[k + 'coarse'] - 64) + (p[k + 'fine'] - 64) / 100,
        pEnv: sq(bip(p[k + 'pEnv'])) * 48,
        pwm: p[k + 'pwm'] / 127,
        sub: p[k + 'sub'],
      };
    };
    const lfo = n => {
      const k = 'lfo' + n;
      const beats = [8, 4, 2, 1, 0.5, 1 / 3, 0.25][p[k + 'Beat']];
      return {
        on: p[k + 'Sw'] === 1, wave: p[k + 'Wave'],
        hz: p[k + 'Bpm'] ? (p.tempo / 10 / 60) / beats : lfoHz(p[k + 'Rate']),
        fade: p[k + 'Fade'] ? 0.02 * Math.pow(500, p[k + 'Fade'] / 127) : 0,
        keySync: p[k + 'KeySync'] === 1,
        o1: sq(bip(p[k + 'Osc1'])) * 12, o2: sq(bip(p[k + 'Osc2'])) * 12,
        flt: bip(p[k + 'Filter']) * 4, amp: bip(p[k + 'Amp']), pan: bip(p[k + 'Pan']),
      };
    };
    const bal = bip(p.balance);
    let g1 = bal >= 0 ? 1 : 1 + bal, g2 = bal <= 0 ? 1 : 1 - bal;
    if (p.oscSw === 0) g2 = 0; else if (p.oscSw === 1) g1 = 0;
    this.D = {
      o: [osc(1), osc(2)], l: [lfo(1), lfo(2)], g1, g2,
      mode: p.osc1x2,
      fType: p.filterType, slope24: p.slope === 1,
      cutoff: p.cutoff / 127 * 10, kf: (p.cutoffKf - 64) * 10 / 100,
      cutVel: bip(p.cutoffVel) * 3, reso: p.reso / 127,
      fDepth: bip(p.fEnvDepth) * 7, fAttVel: bip(p.fEnvAttVel),
      fA: envTime(p.fA), fD: envTime(p.fD), fS: p.fS / 127, fR: envTime(p.fR),
      ampVel: bip(p.ampVel), ampAttVel: bip(p.ampAttVel), ampKf: (p.ampTimeKf - 64) * 10 / 100,
      aA: envTime(p.aA), aD: envTime(p.aD), aS: p.aS / 127, aR: envTime(p.aR),
      pA: p.pEnvA ? envTime(p.pEnvA) : 0, pD: envTime(p.pEnvD),
      level: p.level / 127, pan: (p.pan - 64) / 64,
      solo: p.solo === 0, unison: p.unison === 1, legato: p.legato, portaSw: p.portaSw,
      portaType: p.portaType, portaT: p.portaTime ? 0.002 * Math.pow(2500, p.portaTime / 127) : 0,
      analog: p.analogFeel / 127, bendRange: p.bendRange,
      mwPitch: sq(bip(p.cc1Lfo1Pitch)) * 6, mwLfoCut: bip(p.cc1Lfo1Cutoff) * 4, mwLfoAmp: bip(p.cc1Lfo1Amp),
      mwCut: bip(p.cc1Cutoff) * 4, atAmp: bip(p.aftAmp), atCut: bip(p.aftCutoff) * 4,
    };
  }

  // ---------- voice management ----------
  allocate() {
    let best = null;
    for (const v of this.voices) if (!v.active) return v;
    for (const v of this.voices) if (!v.gate && (!best || v.age < best.age)) best = v;
    if (best) return best;
    for (const v of this.voices) if (!best || v.age < best.age) best = v;
    return best;
  }

  startVoice(v, note, vel, glideFrom, retrig, uniIdx, uniN) {
    const D = this.D;
    v.active = true; v.gate = true; v.held = false; v.note = note; v.vel = vel; v.age = ++this.counter;
    v.target = note;
    v.cur = glideFrom != null ? glideFrom : note;
    const spread = uniN > 1 ? (uniIdx / (uniN - 1)) * 2 - 1 : 0;
    v.uniDet = spread * 0.14; v.uniPan = spread * 0.6;
    v.noteRnd = (Math.random() * 2 - 1) * D.analog * 0.12;
    if (!retrig && v.amp.stage && v.amp.stage !== 4) return;  // legato: keep envelopes running
    const velN = (vel - 64) / 64;
    const kfScale = Math.pow(2, -D.ampKf * (note - 60) / 12);
    const aAtt = D.aA * Math.pow(2, -D.ampAttVel * velN * 3) * kfScale;
    v.amp.trigger(aAtt, D.aD * kfScale, D.aR * kfScale, this.sr, true);
    const fAtt = D.fA * Math.pow(2, -D.fAttVel * velN * 3);
    v.fenv.trigger(fAtt, D.fD, D.fR, this.sr, false);
    v.pe = D.pA ? 0 : 1; v.peStage = 1;
    v.t = 0;
    for (let i = 0; i < 2; i++) if (D.l[i].keySync) v.lfo[i].reset();
  }

  releaseVoice(v) {
    if (this.hold) { v.held = true; return; }
    v.gate = false; v.amp.release(); v.fenv.release();
  }

  glideSource(legatoTransition) {
    const D = this.D;
    if (!D.portaT || this.lastNote == null) return null;
    if (D.portaSw === 2) return this.lastNote;
    if (D.portaSw === 1 && legatoTransition) return this.lastNote;
    return null;
  }

  soloVoices() {
    const n = this.D.unison ? 4 : 1;
    return this.voices.slice(0, n);
  }

  noteOn(note, vel) {
    if (!this.D) return;
    const D = this.D;
    if (D.solo) {
      const wasHeld = this.stack.length > 0;
      this.stack = this.stack.filter(n => n !== note); this.stack.push(note);
      const vs = this.soloVoices();
      for (const v of this.voices.slice(vs.length)) if (v.active) this.releaseVoice(v);
      const legatoT = wasHeld && vs[0].gate;
      const from = this.glideSource(legatoT);
      const retrig = !legatoT || D.legato !== 1;   // Legato ON = overlapping notes don't retrigger
      vs.forEach((v, i) => {
        const glideFrom = from != null ? (v.active ? v.cur : from) : null;
        this.startVoice(v, note, vel, glideFrom, retrig || !v.active, i, vs.length);
      });
    } else {
      const n = D.unison ? 2 : 1;
      const from = this.glideSource(false);
      for (let i = 0; i < n; i++) this.startVoice(this.allocate(), note, vel, from, true, i, n);
    }
    this.lastNote = note;
  }

  noteOff(note) {
    if (!this.D) return;
    if (this.D.solo) {
      const top = this.stack[this.stack.length - 1];
      this.stack = this.stack.filter(n => n !== note);
      if (note !== top) return;
      const vs = this.soloVoices();
      if (this.stack.length) {
        const prev = this.stack[this.stack.length - 1];
        const from = this.glideSource(true);
        const retrig = this.D.legato !== 1;
        vs.forEach((v, i) => this.startVoice(v, prev, v.vel, from != null ? v.cur : null, retrig, i, vs.length));
        this.lastNote = prev;
      } else vs.forEach(v => { if (v.note === note) this.releaseVoice(v); });
    } else {
      for (const v of this.voices) if (v.active && v.gate && v.note === note) this.releaseVoice(v);
    }
  }

  // ---------- oscillator ----------
  oscSample(st, d, freq, dt, phIncs, v, oscIdx, pwmLfo) {
    const sr = this.sr;
    let out = 0;
    switch (d.wave) {
      case 0: case 1: {  // SAW / SQR (+ stacked/detuned variations)
        const vr = (d.wave === 0 ? SAW_VARS : SQR_VARS)[d.num] || {};
        const n = vr.n || 1;
        for (let i = 0; i < n; i++) {
          const inc = phIncs[i];
          let t = st.ph[i] + inc; if (t >= 1) t -= 1; st.ph[i] = t;
          let s;
          if (d.wave === 0) s = 2 * t - 1 - polyblep(t, inc);
          else s = (t < 0.5 ? 1 : -1) + polyblep(t, inc) - polyblep((t + 0.5) % 1, inc);
          if (vr.rev) s = -s;
          if (vr.oct) {
            const t2 = (t * 2) % 1;
            const s2 = d.wave === 0 ? 2 * t2 - 1 - polyblep(t2, inc * 2) : (t2 < 0.5 ? 1 : -1) + polyblep(t2, inc * 2) - polyblep((t2 + 0.5) % 1, inc * 2);
            s = s * (1 - vr.oct * 0.5) + s2 * vr.oct;
          }
          out += s;
        }
        out /= Math.sqrt(n);
        if (vr.soft) { st.lp += (out - st.lp) * (1 - vr.soft * 0.9); out = st.lp * (1 + vr.soft); }
        break;
      }
      case 2: case 3: {  // PLS (fixed widths) / PWM (width swept by LFO2)
        let w = d.wave === 2 ? PLS_WIDTH[d.num] : 0.5;
        if (d.pwm) w -= d.pwm * 0.46 * (0.5 + 0.5 * pwmLfo) * (d.wave === 3 ? 1 : 0.5);
        w = clamp(w, 0.02, 0.98);
        let t = st.ph[0] + dt; if (t >= 1) t -= 1; st.ph[0] = t;
        out = (t < w ? 1 : -1) + polyblep(t, dt) - polyblep((t - w + 1) % 1, dt);
        out += (2 * w - 1); // remove DC
        break;
      }
      case 4: {          // TRI
        let t = st.ph[0] + dt; if (t >= 1) t -= 1; st.ph[0] = t;
        const tri = 1 - 4 * Math.abs(t - 0.5);
        const sin = Math.sin(2 * Math.PI * t);
        switch (d.num) {
          case 0: out = tri; break;
          case 1: out = sin; break;
          case 2: out = 0.7 * tri + 0.3 * (1 - 4 * Math.abs(((t * 2) % 1) - 0.5)); break;
          case 3: out = 0.75 * sin + 0.35 * Math.sin(4 * Math.PI * t); break;
          default: out = clamp(tri * 1.8, -1, 1); break;
        }
        break;
      }
      case 5: {          // SPECTRUM wavetables (band-limited per octave)
        let t = st.ph[0] + dt; if (t >= 1) t -= 1; st.ph[0] = t;
        const band = clamp(Math.floor(Math.log2(Math.max(20, freq) / 20)), 0, BANDS - 1);
        const tab = this.spectra[d.num][band];
        const x = t * TAB, i = x | 0, f = x - i;
        out = tab[i] + (tab[i + 1] - tab[i]) * f;
        break;
      }
      default: {         // NOISE
        const w = Math.random() * 2 - 1;
        switch (d.num) {
          case 0: out = w; break;
          case 1: { const b = st.pink; b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898; out = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11; b[6] = w * 0.115926; break; }
          case 2: st.brown = (st.brown + 0.02 * w) / 1.02; out = st.brown * 3.5; break;
          case 3: st.lp += (w - st.lp) * 0.08; out = st.lp * 2.5; break;
          case 4: out = w - st.lp; st.lp = w; out *= 0.6; break;
          default: { // pitched band noise around the note frequency
            const q = [2, 5, 10, 20, 40][d.num - 5];
            const g = Math.tan(Math.PI * Math.min(freq, sr * 0.45) / sr), k = 1 / q;
            const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
            const v3 = w - st.n2, v1 = a1 * st.n1 + a2 * v3, v2 = st.n2 + a2 * st.n1 + a3 * v3;
            st.n1 = 2 * v1 - st.n1; st.n2 = 2 * v2 - st.n2;
            out = v1 * Math.sqrt(q) * 1.2;
          }
        }
      }
    }
    // Sub oscillator: OCT = square one octave down, SUBSONIC = sine two octaves down
    if (d.sub) {
      if (d.sub === 1) { st.subPh += dt * 0.5; if (st.subPh >= 1) st.subPh -= 1; out += 0.6 * ((st.subPh < 0.5 ? 1 : -1) + polyblep(st.subPh, dt * 0.5) - polyblep((st.subPh + 0.5) % 1, dt * 0.5)); }
      else { st.subPh += dt * 0.25; if (st.subPh >= 1) st.subPh -= 1; out += 0.7 * Math.sin(2 * Math.PI * st.subPh); }
    }
    return out;
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const L = out[0], R = out[1] || out[0];
    L.fill(0); if (R !== L) R.fill(0);
    if (!this.D) return true;
    const D = this.D, sr = this.sr, N = L.length;
    const blockDt = SUB / sr;

    for (let s0 = 0; s0 < N; s0 += SUB) {
      const n = Math.min(SUB, N - s0);
      // global (free-running) LFOs
      const g0 = D.l[0].on ? this.glfo[0].step(D.l[0].hz * blockDt, D.l[0].wave) : 0;
      const g1 = D.l[1].on ? this.glfo[1].step(D.l[1].hz * blockDt, D.l[1].wave) : 0;

      for (const v of this.voices) {
        if (!v.active) continue;
        // --- control rate ---
        v.t += blockDt;
        const lv = v.lv;
        for (let i = 0; i < 2; i++) {
          const l = D.l[i];
          if (!l.on) { lv[i] = 0; continue; }
          const val = l.keySync ? v.lfo[i].step(l.hz * blockDt, l.wave) : (i ? g1 : g0);
          lv[i] = val * (l.fade ? Math.min(1, v.t / l.fade) : 1);
        }
        // glide
        if (v.cur !== v.target) {
          const diff = v.target - v.cur;
          let rate = D.portaType === 1 ? Math.abs(diff) / Math.max(0.001, D.portaT) : 12 / Math.max(0.001, D.portaT);
          if (!D.portaT) rate = 1e9;
          const stepN = rate * blockDt;
          v.cur = Math.abs(diff) <= stepN ? v.target : v.cur + Math.sign(diff) * stepN;
        }
        // pitch env
        if (v.peStage === 1) { if (D.pA) { v.pe += blockDt / D.pA; if (v.pe >= 1) { v.pe = 1; v.peStage = 2; } } else v.peStage = 2; }
        else if (v.peStage === 2) v.pe *= Math.exp(-blockDt / (D.pD / 4));
        // analog feel drift
        if (D.analog) { if (Math.random() < 0.02) v.driftT = (Math.random() * 2 - 1) * D.analog * 0.25; v.drift += (v.driftT - v.drift) * 0.02; }
        const base = v.cur + this.bend * D.bendRange + v.uniDet + v.drift + v.noteRnd;
        const vib = this.mw * D.mwPitch * lv[0];
        const pitch1 = base + D.o[0].tune + v.pe * D.o[0].pEnv + lv[0] * D.l[0].o1 + lv[1] * D.l[1].o1 + vib;
        const pitch2 = base + D.o[1].tune + v.pe * D.o[1].pEnv + lv[0] * D.l[0].o2 + lv[1] * D.l[1].o2 + vib;
        const f1 = mtof(pitch1), f2 = mtof(pitch2);
        const dt1 = Math.min(0.49, f1 / sr), dt2 = Math.min(0.49, f2 / sr);
        const incs1 = v.inc1, incs2 = v.inc2;
        const vr1 = D.o[0].wave === 0 ? SAW_VARS[D.o[0].num] : D.o[0].wave === 1 ? SQR_VARS[D.o[0].num] : null;
        const vr2 = D.o[1].wave === 0 ? SAW_VARS[D.o[1].num] : D.o[1].wave === 1 ? SQR_VARS[D.o[1].num] : null;
        const fillIncs = (arr, vr, dt) => {
          const k = vr ? vr.n || 1 : 1;
          for (let i = 0; i < k; i++) {
            const off = k > 1 ? ((i / (k - 1)) * 2 - 1) * (vr.det || 0) / 2 : 0;
            arr[i] = Math.min(0.49, dt * Math.pow(2, off / 12));
          }
        };
        fillIncs(incs1, vr1, dt1); fillIncs(incs2, vr2, dt2);
        // filter cutoff (in octaves above 20 Hz)
        const velN = (v.vel - 64) / 64;
        const fe = v.fenv.v;
        let oct = D.cutoff + fe * D.fDepth + (v.cur - 60) / 12 * D.kf + velN * D.cutVel
          + lv[0] * (D.l[0].flt + this.mw * D.mwLfoCut) + lv[1] * D.l[1].flt + this.mw * D.mwCut + this.at * D.atCut + v.drift * 0.3;
        const fc = clamp(20 * Math.pow(2, oct), 20, sr * 0.45);
        const gF = Math.tan(Math.PI * fc / sr);
        const Q = 0.5 + D.reso * D.reso * 28;
        const kRes = 1 / Q, k1 = D.slope24 ? 1.85 : kRes;
        const c1 = 1 / (1 + gF * (gF + k1)), c1b = gF * c1, c1c = gF * c1b;
        const c2 = 1 / (1 + gF * (gF + kRes)), c2b = gF * c2, c2c = gF * c2b;
        // amp modifiers
        const velGain = D.ampVel >= 0 ? 1 - D.ampVel + D.ampVel * (v.vel / 127) : 1 + D.ampVel * (v.vel / 127) * 0.9;
        const lfoAmp = lv[0] * (D.l[0].amp + this.mw * D.mwLfoAmp) + lv[1] * D.l[1].amp;
        const ampMod = clamp(1 - Math.abs(lfoAmp) * 0.5 + lfoAmp * 0.5, 0, 2) * clamp(1 + this.at * D.atAmp, 0, 2);
        const gain = velGain * ampMod * D.level * 0.45;
        const pan = clamp(D.pan + lv[0] * D.l[0].pan + lv[1] * D.l[1].pan + v.uniPan, -1, 1);
        const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
        const st1 = v.o[0], st2 = v.o[1];
        const pwm1 = D.o[0], pwm2 = D.o[1];
        const s = v.s;

        // --- audio rate ---
        for (let j = 0; j < n; j++) {
          const prev2 = st2.ph[0];
          const o2 = D.g2 || D.mode ? this.oscSample(st2, pwm2, f2, dt2, incs2, v, 1, lv[1]) : 0;
          if (D.mode === 2 && st2.ph[0] < prev2) { st1.ph.fill(0); }   // SYNC: OSC1 slaved to OSC2
          let o1 = D.g1 ? this.oscSample(st1, pwm1, f1, dt1, incs1, v, 0, lv[1]) : 0;
          if (D.mode === 1) o1 *= o2;                                    // RING
          let x = o1 * D.g1 + o2 * D.g2;
          x = Math.tanh(x * 0.8);
          let y = x;
          if (D.fType) {
            // stage 1
            let v3 = x - s[1], v1 = c1 * s[0] + c1b * v3, v2 = s[1] + c1b * s[0] + c1c * v3;
            s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1];
            const pick = (lp, bp, hp, in0, k) => D.fType === 1 ? lp : D.fType === 2 ? bp * k * 1.5 : D.fType === 3 ? hp : in0 + bp * (1 / k) * 0.5;
            y = pick(v2, v1, x - k1 * v1 - v2, x, k1);
            if (D.slope24 || D.fType === 4) {
              const xin = D.fType === 4 ? x : y;
              v3 = xin - s[3]; v1 = c2 * s[2] + c2b * v3; v2 = s[3] + c2b * s[2] + c2c * v3;
              s[2] = 2 * v1 - s[2]; s[3] = 2 * v2 - s[3];
              y = D.fType === 4 ? xin + v1 * kRes * (Q - 0.5) : pick(v2, v1, xin - kRes * v1 - v2, xin, kRes);
            }
          }
          const a = v.amp.next(D.aS);
          v.fenv.next(D.fS);
          const outS = y * a * gain;
          L[s0 + j] += outS * gl;
          R[s0 + j] += outS * gr;
        }
        if (v.amp.stage === 0) { v.active = false; v.gate = false; }
      }
    }
    // soft safety clip
    for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i]); if (R !== L) R[i] = Math.tanh(R[i]); }
    return true;
  }
}

registerProcessor('sh32-synth', SH32Processor);
