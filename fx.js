// INS-FX and REV/DELAY sections, built from Web Audio nodes.
// The parameter set is the SH-32's; the effect algorithms are approximations.

const n = (v, max = 127) => v / max;
const expMap = (v, lo, hi) => lo * Math.pow(hi / lo, v);
const SYNC_DIVS = [1 / 8, 1 / 6, 1 / 4, 1 / 3, 3 / 8, 1 / 2, 2 / 3, 3 / 4, 1, 1.5, 2, 3, 4]; // in beats

function lfo(ctx, type, freq) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.value = freq; o.start();
  return o;
}

function driveCurve(amount, hard) {
  const c = new Float32Array(2048);
  const k = 1 + amount * (hard ? 120 : 30);
  for (let i = 0; i < c.length; i++) {
    const x = i / (c.length - 1) * 2 - 1;
    c[i] = hard ? Math.max(-1, Math.min(1, x * k)) * 0.8 + Math.tanh(x * k) * 0.2 : Math.tanh(x * k) / Math.tanh(k);
  }
  return c;
}

function crushCurve(bits) {
  const c = new Float32Array(4096);
  const steps = Math.pow(2, bits);
  for (let i = 0; i < c.length; i++) {
    const x = i / (c.length - 1) * 2 - 1;
    c[i] = Math.round(x * steps) / steps;
  }
  return c;
}

export function makeIR(ctx, seconds, damp = 0.5, gated = false) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = gated ? (t < 0.85 ? 1 : (1 - t) / 0.15) : Math.pow(1 - t, 2.5);
      const w = Math.random() * 2 - 1;
      lp += (w - lp) * (1 - damp * 0.9 * t);
      d[i] = lp * env;
    }
  }
  return ir;
}

/** Builds one INS-FX algorithm. Returns { input, output, update(p, tempo), stop() }. */
function buildIns(ctx, type) {
  const input = ctx.createGain(), output = ctx.createGain();
  const wet = ctx.createGain(), dry = ctx.createGain();
  const stops = [];
  const node = { input, output, update: () => {}, stop: () => stops.forEach(s => { try { s.stop(); } catch {} }) };
  const mix = () => { input.connect(dry).connect(output); wet.connect(output); };

  switch (type) {
    case 'EQ': {
      const lo = ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 200;
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.8;
      const hi = ctx.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 4000;
      input.connect(lo).connect(mid).connect(hi).connect(output);
      node.update = p => { lo.gain.value = (p.insInt - 64) / 64 * 12; hi.gain.value = (p.insColor - 64) / 64 * 12; mid.gain.value = (p.insRate - 64) / 64 * 12; output.gain.value = p.insLevel / 100; };
      break;
    }
    case 'FLt': {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass';
      const l = lfo(ctx, 'sine', 1), ld = ctx.createGain(); l.connect(ld).connect(f.frequency); stops.push(l);
      input.connect(f).connect(output);
      node.update = p => { f.frequency.value = expMap(n(p.insColor), 150, 8000); f.Q.value = 1 + n(p.insInt) * 14; l.frequency.value = expMap(n(p.insRate), 0.05, 12); ld.gain.value = f.frequency.value * 0.8; output.gain.value = p.insLevel / 100; };
      break;
    }
    case 'iSo': {
      const lo = ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 250;
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1500; mid.Q.value = 0.6;
      const hi = ctx.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 4500;
      input.connect(lo).connect(mid).connect(hi).connect(output);
      const g = v => n(v) * 42 - 36;
      node.update = p => { lo.gain.value = g(p.insInt); mid.gain.value = g(p.insColor); hi.gain.value = g(p.insRate); output.gain.value = p.insLevel / 100; };
      break;
    }
    case 'od': case 'dt1': case 'dt2': {
      const pre = ctx.createGain(), ws = ctx.createWaveShaper(), tone = ctx.createBiquadFilter();
      ws.oversample = '4x'; tone.type = 'lowpass';
      input.connect(pre).connect(ws).connect(tone).connect(output);
      node.update = p => { ws.curve = driveCurve(n(p.insInt), type !== 'od'); pre.gain.value = 1 + n(p.insInt) * (type === 'dt2' ? 6 : 2); tone.frequency.value = expMap(n(p.insColor), 600, 16000); output.gain.value = p.insLevel / 100 * (type === 'od' ? 0.9 : 0.6); };
      break;
    }
    case 'CMP': case 'LMt': {
      const c = ctx.createDynamicsCompressor(), mk = ctx.createGain();
      input.connect(c).connect(mk).connect(output);
      node.update = p => { c.threshold.value = -n(p.insInt) * 50; c.ratio.value = type === 'CMP' ? 4 : 20; c.attack.value = expMap(n(p.insColor), 0.001, 0.2); c.release.value = expMap(n(p.insRate), 0.03, 1); mk.gain.value = 1 + n(p.insInt) * 2; output.gain.value = p.insLevel / 100; };
      break;
    }
    case 'PHr': {
      const l = lfo(ctx, 'sine', 0.5); stops.push(l);
      let last = input;
      const depth = ctx.createGain(); l.connect(depth);
      for (let i = 0; i < 6; i++) { const ap = ctx.createBiquadFilter(); ap.type = 'allpass'; ap.frequency.value = 800; depth.connect(ap.frequency); last.connect(ap); last = ap; node['ap' + i] = ap; }
      last.connect(wet); mix();
      node.update = p => { const base = expMap(n(p.insColor), 200, 3000); for (let i = 0; i < 6; i++) { node['ap' + i].frequency.value = base; node['ap' + i].Q.value = 0.5 + n(p.insColor) * 3; } depth.gain.value = base * n(p.insInt) * 0.9; l.frequency.value = expMap(n(p.insRate), 0.05, 8); wet.gain.value = 0.7 * p.insLevel / 100; dry.gain.value = 0.7; };
      break;
    }
    case 'rot': case 'Hch': case 'tch': case 'SPd': case 'PS': case 'FPS': {
      // chorus family (PS / FPS approximated as a detuning chorus)
      const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
      const dl = ctx.createDelay(0.1), dr = ctx.createDelay(0.1);
      const l1 = lfo(ctx, 'sine', 0.8), l2 = lfo(ctx, 'sine', 0.8); stops.push(l1, l2);
      const g1 = ctx.createGain();
      l1.connect(g1).connect(dl.delayTime);
      const g3 = ctx.createGain(); l2.connect(g3).connect(dr.delayTime);
      input.connect(dl); input.connect(dr);
      dl.connect(merge, 0, 0); dr.connect(merge, 0, 1); merge.connect(wet);
      let trem = null;
      if (type === 'tch' || type === 'rot') { trem = ctx.createGain(); const lt = lfo(ctx, 'sine', 4); stops.push(lt); const td = ctx.createGain(); lt.connect(td).connect(trem.gain); wet.disconnect(); merge.disconnect(); merge.connect(trem).connect(wet); node.td = td; node.lt = lt; }
      mix();
      node.update = p => {
        const base = type === 'SPd' ? 0.012 : type === 'rot' ? 0.003 : 0.018;
        dl.delayTime.value = base; dr.delayTime.value = base * 1.3;
        const d = n(p.insInt) * (type === 'rot' ? 0.0015 : 0.006);
        g1.gain.value = d; g3.gain.value = -d;
        const r = type === 'rot' ? expMap(n(p.insRate), 0.8, 7) : expMap(n(p.insRate), 0.05, 6);
        l1.frequency.value = r; l2.frequency.value = r * (type === 'SPd' ? 1 : 1.07);
        if (trem) { node.td.gain.value = 0.4; node.lt.frequency.value = r; trem.gain.value = 0.6; }
        wet.gain.value = n(p.insColor) * p.insLevel / 100; dry.gain.value = 0.8;
      };
      break;
    }
    case 'FLG': case 'SFL': case 'SF.S': {
      const d = ctx.createDelay(0.05), fb = ctx.createGain();
      const l = lfo(ctx, type === 'FLG' ? 'triangle' : 'square', 0.3), dep = ctx.createGain(); stops.push(l);
      l.connect(dep).connect(d.delayTime);
      input.connect(d); d.connect(fb).connect(d); d.connect(wet); mix();
      node.update = (p, tempo) => {
        d.delayTime.value = 0.004; dep.gain.value = n(p.insInt) * 0.0035;
        fb.gain.value = n(p.insColor) * 0.9;
        l.frequency.value = type === 'SF.S' ? tempo / 60 / SYNC_DIVS[Math.floor(n(p.insRate) * 12.99)] : expMap(n(p.insRate), 0.05, 8);
        wet.gain.value = 0.7 * p.insLevel / 100; dry.gain.value = 0.7;
      };
      break;
    }
    case 'rnG': {
      const rm = ctx.createGain(); rm.gain.value = 0;
      const o = lfo(ctx, 'sine', 300); stops.push(o); o.connect(rm.gain);
      input.connect(rm).connect(wet); mix();
      node.update = p => { o.frequency.value = expMap(n(p.insColor), 20, 3000); wet.gain.value = n(p.insInt) * p.insLevel / 100; dry.gain.value = 1 - n(p.insInt); };
      break;
    }
    case 'LoF': case 'Lon': {
      const ws = ctx.createWaveShaper(), f = ctx.createBiquadFilter(); f.type = 'lowpass';
      input.connect(ws).connect(f).connect(output);
      node.update = p => { ws.curve = crushCurve(Math.round(12 - n(p.insInt) * 10)); f.frequency.value = expMap(n(p.insColor), 800, 18000); output.gain.value = p.insLevel / 100; };
      break;
    }
    case 'SLi': case 'SL.S': case 'trM': case 'tr.S': {
      const vca = ctx.createGain(), l = lfo(ctx, type.startsWith('SL') ? 'square' : 'sine', 4), dep = ctx.createGain(); stops.push(l);
      l.connect(dep).connect(vca.gain);
      input.connect(vca).connect(output);
      node.update = (p, tempo) => {
        const d = n(p.insInt) * 0.5; dep.gain.value = d; vca.gain.value = 1 - d;
        l.frequency.value = type.endsWith('.S') ? tempo / 60 / SYNC_DIVS[Math.floor(n(p.insRate) * 12.99)] : expMap(n(p.insRate), 0.1, 20);
        output.gain.value = p.insLevel / 100;
      };
      break;
    }
    case 'APn': case 'AP.S': {
      const pn = ctx.createStereoPanner(), l = lfo(ctx, 'sine', 1), dep = ctx.createGain(); stops.push(l);
      l.connect(dep).connect(pn.pan);
      input.connect(pn).connect(output);
      node.update = (p, tempo) => { dep.gain.value = n(p.insInt); l.frequency.value = type === 'AP.S' ? tempo / 60 / SYNC_DIVS[Math.floor(n(p.insRate) * 12.99)] : expMap(n(p.insRate), 0.05, 10); output.gain.value = p.insLevel / 100; };
      break;
    }
    case 'dLy': case 'dL.S': case 'LdL': case 'Ld.S': case 'rdL': {
      const d = ctx.createDelay(4), fb = ctx.createGain(), damp = ctx.createBiquadFilter(); damp.type = 'lowpass';
      input.connect(d); d.connect(damp).connect(fb).connect(d); damp.connect(wet); mix();
      node.update = (p, tempo) => {
        const long = type.startsWith('L');
        d.delayTime.value = type.endsWith('.S') ? Math.min(3.9, 60 / tempo * SYNC_DIVS[Math.floor(n(p.insRate) * 12.99)]) : n(p.insRate) * (long ? 2 : 1) + 0.005;
        fb.gain.value = n(p.insInt) * 0.92; damp.frequency.value = expMap(n(p.insColor), 1000, 18000);
        wet.gain.value = p.insLevel / 127; dry.gain.value = 1;
      };
      break;
    }
    case 'rEv': case 'Grv': default: {
      const cv = ctx.createConvolver();
      input.connect(cv).connect(wet); mix();
      let lastKey = '';
      node.update = p => {
        const secs = type === 'Grv' ? 0.08 + n(p.insInt) * 0.4 : 0.3 + n(p.insInt) * 5;
        const key = secs.toFixed(2) + ':' + p.insColor;
        if (key !== lastKey) { cv.buffer = makeIR(ctx, secs, n(p.insColor), type === 'Grv'); lastKey = key; }
        wet.gain.value = p.insLevel / 127; dry.gain.value = 1;
      };
    }
  }
  return node;
}

/** REV/DELAY section. Returns { input, output, update(p, tempo), stop() } */
function buildRev(ctx, typeName) {
  const input = ctx.createGain(), output = ctx.createGain();
  const stops = [];
  const node = { input, output, update: () => {}, stop: () => stops.forEach(s => { try { s.stop(); } catch {} }) };
  if (typeName.startsWith('r.')) {
    const cv = ctx.createConvolver(), pre = ctx.createDelay(0.2);
    input.connect(pre).connect(cv).connect(output);
    let lastKey = '';
    const scale = { 'r.ro': 0.5, 'r.SG': 0.8, 'r.HA': 1.2 }[typeName];
    node.update = p => {
      const secs = 0.2 + (p.revTime / 1000) * 8 * scale;
      pre.delayTime.value = typeName === 'r.ro' ? 0.005 : typeName === 'r.SG' ? 0.02 : 0.035;
      const key = secs.toFixed(2) + ':' + p.revDamp;
      if (key !== lastKey) { cv.buffer = makeIR(ctx, secs, 1 - p.revDamp / 125); lastKey = key; }
      output.gain.value = p.revLevel / 127;
    };
  } else if (typeName === 'Cho') {
    const dl = ctx.createDelay(0.1), dr = ctx.createDelay(0.1), merge = ctx.createChannelMerger(2);
    const l = lfo(ctx, 'sine', 0.5), gl = ctx.createGain(), gr = ctx.createGain(); stops.push(l);
    l.connect(gl).connect(dl.delayTime); l.connect(gr).connect(dr.delayTime);
    input.connect(dl); input.connect(dr); dl.connect(merge, 0, 0); dr.connect(merge, 0, 1); merge.connect(output);
    node.update = p => { dl.delayTime.value = 0.008 + p.revTime / 1000 * 0.04; dr.delayTime.value = dl.delayTime.value * 1.2; const d = p.revShift / 127 * 0.005; gl.gain.value = d; gr.gain.value = -d; l.frequency.value = 0.05 + p.revDamp / 125 * 6; output.gain.value = p.revLevel / 127; };
  } else {
    // delays: dLy, dL.S, LdL, Ld.S, PdL (ping-pong), MdL (modulated)
    const dl = ctx.createDelay(4), dr = ctx.createDelay(4), fbl = ctx.createGain(), fbr = ctx.createGain();
    const damp = ctx.createBiquadFilter(); damp.type = 'lowpass';
    const merge = ctx.createChannelMerger(2);
    input.connect(damp); damp.connect(dl);
    if (typeName === 'PdL') { dl.connect(fbl).connect(dr); dr.connect(fbr).connect(dl); }
    else { damp.connect(dr); dl.connect(fbl).connect(dl); dr.connect(fbr).connect(dr); }
    dl.connect(merge, 0, 0); dr.connect(merge, 0, 1); merge.connect(output);
    let l = null, lg = null;
    if (typeName === 'MdL') { l = lfo(ctx, 'sine', 0.5); lg = ctx.createGain(); stops.push(l); l.connect(lg); lg.connect(dl.delayTime); lg.connect(dr.delayTime); }
    node.update = (p, tempo) => {
      const sync = typeName.endsWith('.S');
      const long = typeName.startsWith('L');
      let t = sync ? 60 / tempo * SYNC_DIVS[Math.min(12, Math.floor(p.revTime / 1000 * 12.99))] : (p.revTime / 1000) * (long ? 2 : 1);
      t = Math.max(0.01, Math.min(3.9, t));
      const shift = typeName === 'MdL' ? 0 : p.revShift / 127 * 0.05;
      dl.delayTime.value = t; dr.delayTime.value = Math.min(3.95, t + shift);
      fbl.gain.value = fbr.gain.value = p.revFbk / 100;
      damp.frequency.value = typeName === 'MdL' ? 12000 : expMap(p.revDamp / 125, 1000, 18000);
      if (l) { lg.gain.value = p.revShift / 127 * 0.004; l.frequency.value = 0.05 + p.revDamp / 125 * 5; }
      output.gain.value = p.revLevel / 127;
    };
  }
  return node;
}

/**
 * Whole effects section:
 *   synth -> [INS-FX] -> dry -> master
 *                  \-> send -> REV/DELAY -> master   (SERIES)
 *   synth ---------------> send -> REV/DELAY         (PARALLEL)
 */
export class FxSection {
  constructor(ctx, insTypes, revTypes) {
    this.ctx = ctx; this.insTypes = insTypes; this.revTypes = revTypes;
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.insBus = ctx.createGain();     // post INS-FX
    this.send = ctx.createGain();
    this.revOut = ctx.createGain();
    this.insBus.connect(this.output);
    this.revOut.connect(this.output);
    this.ins = null; this.rev = null; this.key = '';
  }

  update(p) {
    const tempo = p.tempo / 10;
    const insName = p.insfxSw ? this.insTypes[p.insType] || 'rEv' : 'off';
    const revName = p.revSw ? this.revTypes[p.revType] : 'off';
    const key = insName + '|' + revName + '|' + p.insRevSeries;
    if (key !== this.key) {
      this.key = key;
      this.input.disconnect(); this.send.disconnect();
      this.insBus.disconnect(); this.insBus.connect(this.output);
      if (this.ins) { this.ins.stop(); this.ins.output.disconnect(); this.ins = null; }
      if (this.rev) { this.rev.stop(); this.rev.output.disconnect(); this.rev = null; }
      if (insName !== 'off') { this.ins = buildIns(this.ctx, insName); this.input.connect(this.ins.input); this.ins.output.connect(this.insBus); }
      else this.input.connect(this.insBus);
      if (revName !== 'off') {
        this.rev = buildRev(this.ctx, revName);
        (p.insRevSeries === 0 ? this.insBus : this.input).connect(this.send);
        this.send.connect(this.rev.input); this.rev.output.connect(this.revOut);
      }
    }
    if (this.ins) this.ins.update(p, tempo);
    if (this.rev) this.rev.update(p, tempo);
    this.send.gain.value = p.revSend / 127;
  }
}
