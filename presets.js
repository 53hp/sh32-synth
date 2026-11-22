// Starter patches. Values are raw SH-32 numbers; anything not listed uses the default.
// These are original patches. The song-style ones are sound-design starting points that
// aim for the character of a well-known part. They don't copy any factory or commercial preset.
//
// Quick guide to the raw numbers used below:
//   cutoff 0-127: 40 ≈ 180 Hz, 64 ≈ 650 Hz, 80 ≈ 1.6 kHz, 100 ≈ 4.7 kHz
//   env times 0-127: 40 ≈ 25 ms, 64 ≈ 135 ms, 80 ≈ 430 ms, 100 ≈ 1.8 s
//   bipolar amounts (fEnvDepth, LFO depths, velocity): 64 = zero
//   solo: 0 = SOLO (mono), 1 = POLY · octave: 63 = -1, 64 = 0, 65 = +1 · tempo = BPM × 10
//   delay sync (revType 4 / 6): revTime 200 = 1/16, 300 = 1/8T, 400 = 1/8, 600 = dotted 1/8, 650 = 1/4

// ---- building blocks ----
const MONO = { solo: 0, legato: 1 };
const GLIDE = (t = 35, sw = 1) => ({ solo: 0, legato: 1, portaSw: sw, portaType: 1, portaTime: t });
const DRY = { revSw: 0 };
const BASS = { osc1_octave: 63, osc2_octave: 63, cutoffKf: 70 };
const vib = (d = 74, rate = 84, fade = 70) => ({ lfo1Wave: 1, lfo1Rate: rate, lfo1Fade: fade, lfo1Osc1: d, lfo1Osc2: d });
const pwmLfo = (rate = 40) => ({ lfo2Wave: 0, lfo2Rate: rate });
const fltLfo = (d = 84, rate = 30, wave = 0) => ({ lfo2Wave: wave, lfo2Rate: rate, lfo2Filter: d });
const room = (send = 40) => ({ revSw: 1, revType: 0, revSend: send, revTime: 300, revLevel: 80 });
const hall = (send = 70, time = 600) => ({ revSw: 1, revType: 2, revSend: send, revTime: time, revLevel: 90 });
const dsync = (time = 600, fbk = 30, send = 70, level = 70) => ({ revSw: 1, revType: 4, revTime: time, revFbk: fbk, revSend: send, revLevel: level });
const ping = (time = 600, fbk = 35, send = 70) => ({ revSw: 1, revType: 7, revTime: time, revFbk: fbk, revSend: send, revLevel: 70 });
const chorus = (depth = 60, mix = 90, rate = 40) => ({ insfxSw: 1, insType: 12, insInt: depth, insColor: mix, insRate: rate, insLevel: 100 });
const hexa = (depth = 70, mix = 90, rate = 40) => ({ insfxSw: 1, insType: 10, insInt: depth, insColor: mix, insRate: rate, insLevel: 100 });
const phaser = (depth = 80, color = 60, rate = 30) => ({ insfxSw: 1, insType: 8, insInt: depth, insColor: color, insRate: rate, insLevel: 100 });
const drive = (amt = 60, tone = 70, lvl = 60) => ({ insfxSw: 1, insType: 3, insInt: amt, insColor: tone, insLevel: lvl });
const dist = (amt = 80, tone = 75, lvl = 85) => ({ insfxSw: 1, insType: 4, insInt: amt, insColor: tone, insLevel: lvl });
const comp = (amt = 60) => ({ insfxSw: 1, insType: 6, insInt: amt, insColor: 20, insRate: 50, insLevel: 100 });
const rotary = (speed = 60) => ({ insfxSw: 1, insType: 9, insInt: 80, insColor: 80, insRate: speed, insLevel: 100 });
const tremChorus = () => ({ insfxSw: 1, insType: 11, insInt: 50, insColor: 70, insRate: 55, insLevel: 100 });
const pump = () => ({ insfxSw: 1, insType: 22, insInt: 80, insRate: 82, insLevel: 100 }); // tremolo synced to 1/4 notes ≈ sidechain pump
// 303-style: saw/square into a resonant 24 dB filter, slide on overlapping notes, accent via velocity.
const acid = (o = {}) => ({ ...GLIDE(28), ...BASS, oscSw: 0, slope: 1, cutoff: 34, reso: 108, fEnvDepth: 108, fA: 0, fD: 50, fS: 0, fR: 30,
  cutoffVel: 96, ampVel: 80, aA: 0, aD: 80, aS: 110, aR: 15, ...DRY, ...o });
const insLoFi = (crush = 60, tone = 50) => ({ insfxSw: 1, insType: 17, insInt: crush, insColor: tone, insLevel: 100 });
const t = bpm => ({ tempo: Math.round(bpm * 10) });

const BASIC = [
  { name: 'Init Patch', params: {} },
  { name: 'Fat Mono Bass', params: {
    solo: 0, legato: 1, portaSw: 1, portaTime: 30, osc1_wave: 0, osc2_wave: 1, osc2_octave: 63, osc1_sub: 1, osc2_fine: 68,
    cutoff: 38, reso: 45, fEnvDepth: 104, fA: 0, fD: 52, fS: 10, fR: 25, aA: 0, aD: 70, aS: 110, aR: 15, revSw: 0, ampVel: 90 } },
  { name: 'Detuned Super Lead', params: {
    solo: 0, legato: 1, portaSw: 2, portaTime: 35, osc1_wave: 0, osc1_sawNum: 8, osc2_wave: 0, osc2_sawNum: 7, osc2_coarse: 76,
    cutoff: 92, reso: 25, fEnvDepth: 80, fD: 70, fS: 70, aS: 120, aR: 40, lfo1Rate: 74, lfo1Fade: 70, cc1Lfo1Pitch: 84,
    insfxSw: 1, insType: 27, insInt: 50, insColor: 80, insRate: 45, insLevel: 50, revSend: 50 } },
  { name: 'PWM Strings', params: {
    osc1_wave: 3, osc1_pwm: 90, osc2_wave: 3, osc2_pwm: 110, osc2_fine: 72, lfo2Rate: 46, lfo2Wave: 1,
    cutoff: 78, reso: 10, fEnvDepth: 72, fA: 50, fD: 80, fS: 80, aA: 58, aD: 80, aS: 115, aR: 70, slope: 0,
    insfxSw: 1, insType: 10, insInt: 70, insColor: 90, insRate: 40, revSend: 80, revTime: 600 } },
  { name: 'Sync Sweep', params: {
    osc1x2: 2, osc1_wave: 0, osc1_coarse: 76, osc1_pEnv: 115, pEnvA: 0, pEnvD: 75, osc2_wave: 0, balance: 110,
    cutoff: 100, reso: 20, fEnvDepth: 76, aS: 110, aR: 35, revSend: 45 } },
  { name: 'Ring Bell', params: {
    osc1x2: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 1, osc2_coarse: 83, osc2_fine: 76, balance: 90,
    filterType: 0, aA: 0, aD: 95, aS: 0, aR: 90, ampVel: 110, revSend: 90, revType: 2, revTime: 700 } },
  { name: 'Spectrum Vox Pad', params: {
    osc1_wave: 5, osc1_spectNum: 0, osc2_wave: 5, osc2_spectNum: 3, osc2_fine: 70, cutoff: 85, reso: 15, fEnvDepth: 70,
    fA: 70, fS: 90, aA: 75, aD: 90, aS: 110, aR: 85, lfo1Rate: 30, lfo1Filter: 72, analogFeel: 40, revSend: 100, revTime: 800 } },
  { name: 'Acid Squelch', params: {
    solo: 0, legato: 1, portaSw: 1, portaTime: 25, osc1_wave: 0, oscSw: 0, cutoff: 30, reso: 105, slope: 1, fEnvDepth: 112,
    fD: 48, fS: 0, fR: 30, cutoffVel: 90, aS: 120, aR: 20, revSw: 0, insfxSw: 1, insType: 3, insInt: 60, insColor: 70, insLevel: 80 } },
  { name: 'Noise Hat / FX', params: {
    osc1_wave: 6, osc1_noiseNum: 0, oscSw: 0, filterType: 3, cutoff: 95, reso: 30, fEnvDepth: 64, aA: 0, aD: 30, aS: 0, aR: 25, revSw: 0 } },
];

// ======================================================================
// BASS
// ======================================================================
const BASSES = [
  ['Billie Jean Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 67, osc1_sub: 1, balance: 58,
    cutoff: 46, reso: 18, fEnvDepth: 92, fD: 58, fS: 28, fR: 20, aD: 72, aS: 88, aR: 14, ampVel: 80, ...comp(50), ...DRY, ...t(117) }],
  ['I Feel Love Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_octave: 64, osc2_fine: 66, balance: 50,
    cutoff: 52, reso: 34, fEnvDepth: 100, fD: 44, fS: 12, fR: 18, aD: 56, aS: 70, aR: 12, ...dsync(400, 18, 60, 60), ...t(127) }],
  ['Heart of Glass Bass', { ...MONO, ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_fine: 67, balance: 54,
    cutoff: 58, reso: 22, fEnvDepth: 96, fD: 50, fS: 22, aD: 60, aS: 60, aR: 16, ...room(25), ...t(114) }],
  ["Jive Talkin' Bass", { ...GLIDE(22), ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_fine: 66,
    cutoff: 42, reso: 58, fEnvDepth: 104, fD: 50, fS: 16, fR: 20, cutoffVel: 84, aD: 70, aS: 96, aR: 14, ...DRY, ...t(105) }],
  ['Take My Breath Away Bass', { ...MONO, ...BASS, osc1_wave: 2, osc1_plsNum: 2, osc2_wave: 0, osc2_fine: 67, balance: 56,
    cutoff: 48, reso: 30, fEnvDepth: 90, fD: 72, fS: 40, aD: 80, aS: 100, aR: 22, ...chorus(40, 50), ...room(25), ...t(95) }],
  ['Freeway of Love Bass', { ...MONO, ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_fine: 67, osc1_sub: 1,
    cutoff: 56, reso: 24, fEnvDepth: 98, fD: 46, fS: 30, aD: 60, aS: 90, aR: 12, ampVel: 88, ...comp(65), ...DRY, ...t(125) }],
  ['Everything Counts Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 2, osc2_plsNum: 4, osc2_fine: 66,
    cutoff: 54, reso: 36, fEnvDepth: 100, fD: 40, fS: 10, aD: 52, aS: 60, aR: 10, ...room(20), ...t(120) }],
  ['Flash Light Bass', { ...GLIDE(42, 1), ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_fine: 67, osc1_sub: 1,
    cutoff: 38, reso: 42, fEnvDepth: 100, fA: 22, fD: 76, fS: 42, fR: 30, aD: 80, aS: 112, aR: 18, ...DRY, ...t(108) }],
  ['On the Run Sequence', { ...MONO, osc1_wave: 0, osc2_wave: 1, osc2_fine: 66, balance: 52,
    cutoff: 58, reso: 78, fEnvDepth: 98, fD: 34, fS: 0, fR: 20, aD: 54, aS: 40, aR: 14, ...fltLfo(86, 22, 0),
    ...ping(400, 40, 70), ...t(165) }],
  ['Chameleon Bass', { ...GLIDE(26), ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_fine: 68, balance: 60,
    cutoff: 40, reso: 62, fEnvDepth: 102, fD: 56, fS: 24, fR: 24, cutoffVel: 82, aD: 72, aS: 100, aR: 14, ...drive(30, 60), ...DRY, ...t(94) }],
  ['King Tut Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_coarse: 71, osc2_fine: 66, balance: 52,
    cutoff: 50, reso: 40, fEnvDepth: 100, fD: 48, fS: 18, aD: 62, aS: 80, aR: 14, ...room(20), ...t(120) }],
  ['The Model Bass', { ...MONO, ...BASS, osc1_wave: 1, osc2_wave: 4, osc2_fine: 64, balance: 50,
    cutoff: 50, reso: 18, fEnvDepth: 90, fD: 54, fS: 34, aD: 66, aS: 80, aR: 18, ...room(25), ...t(124) }],
  ['Europe Endless Bass', { ...MONO, ...BASS, osc1_wave: 4, osc2_wave: 1, osc2_sqrNum: 1, osc2_fine: 65, balance: 44,
    cutoff: 52, reso: 10, fEnvDepth: 82, fD: 70, fS: 50, aA: 6, aD: 90, aS: 100, aR: 40, ...hall(40, 500), ...t(126) }],
  ['Fade to Grey Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_octave: 64, osc2_fine: 67, balance: 56,
    cutoff: 50, reso: 34, fEnvDepth: 100, fD: 44, fS: 14, aD: 56, aS: 60, aR: 12, ...dsync(400, 15, 40, 50), ...t(118) }],
  ['Around the World Bass', { ...GLIDE(20), ...BASS, osc1_wave: 1, oscSw: 0,
    cutoff: 40, reso: 74, slope: 1, fEnvDepth: 102, fD: 52, fS: 20, fR: 20, cutoffVel: 84, aD: 70, aS: 104, aR: 12, ...comp(50), ...DRY, ...t(121) }],
  ['Closer Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_fine: 70, osc1_sub: 1,
    cutoff: 46, reso: 36, fEnvDepth: 96, fD: 60, fS: 34, aD: 70, aS: 100, aR: 14, ...dist(70, 55, 70), ...DRY, ...t(93) }],
  ['Poker Face Bass', { ...MONO, ...BASS, osc1_wave: 0, osc1_sawNum: 5, osc2_wave: 1, osc2_fine: 67, osc1_sub: 1,
    cutoff: 70, reso: 16, fEnvDepth: 84, fD: 50, fS: 60, aD: 64, aS: 110, aR: 10, ...pump(), ...DRY, ...t(119) }],
  ['Show Me Love Organ Bass', { ...MONO, ...BASS, osc1_wave: 5, osc1_spectNum: 5, osc2_wave: 5, osc2_spectNum: 6, osc2_fine: 66,
    filterType: 1, cutoff: 92, reso: 6, fEnvDepth: 76, fD: 50, fS: 50, aA: 0, aD: 60, aS: 70, aR: 10, ...room(15), ...t(124) }],
  ['Mr Crowley Organ', { solo: 1, osc1_wave: 5, osc1_spectNum: 8, osc2_wave: 5, osc2_spectNum: 5, osc2_fine: 66,
    cutoff: 110, reso: 0, fEnvDepth: 64, aA: 8, aD: 90, aS: 120, aR: 50, ...rotary(40), ...hall(85, 750), ...t(110) }],
  ['Poison Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_fine: 74, osc1_sub: 1,
    cutoff: 52, reso: 30, fEnvDepth: 90, fD: 60, fS: 40, aD: 70, aS: 110, aR: 12, ...dist(90, 60, 70), ...DRY, ...t(105) }],
  ['Smack My Bitch Up Bass', { ...GLIDE(24), ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 70,
    cutoff: 42, reso: 70, slope: 1, fEnvDepth: 104, fD: 54, fS: 20, cutoffVel: 90, aD: 70, aS: 110, aR: 14, ...dist(85, 70, 70), ...DRY, ...t(138) }],
  ['Acid Tracks', acid({ osc1_wave: 0, cutoff: 30, reso: 112, ...t(120) })],
  ['Higher State Acid', acid({ osc1_wave: 0, cutoff: 40, reso: 116, fD: 56, ...drive(70, 75, 55), ...t(130) })],
  ['Flat Beat Fuzz', { ...GLIDE(30), ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 68,
    cutoff: 44, reso: 64, fEnvDepth: 92, fD: 70, fS: 40, ...fltLfo(84, 70, 1), aD: 80, aS: 110, aR: 14, ...dist(75, 50, 75), ...DRY, ...t(110) }],
  ['Everybody Needs a 303', acid({ osc1_wave: 1, cutoff: 36, reso: 110, ...dsync(600, 25, 40, 50), ...t(128) })],
  ['Stranger Things Arp', { ...MONO, ...BASS, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 0, osc2_fine: 69,
    cutoff: 48, reso: 34, fEnvDepth: 96, fD: 56, fS: 20, aD: 70, aS: 70, aR: 30, ...chorus(40, 50), ...dsync(400, 30, 50, 55), ...t(84) }],
  ['Blue Monday Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 66, balance: 56,
    cutoff: 52, reso: 30, fEnvDepth: 98, fD: 42, fS: 14, aD: 54, aS: 50, aR: 10, ...room(20), ...t(130) }],
  ['Sweet Dreams Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_octave: 64, osc2_fine: 67, balance: 54,
    cutoff: 60, reso: 28, fEnvDepth: 94, fD: 50, fS: 26, aD: 64, aS: 80, aR: 18, ...chorus(35, 50), ...room(30), ...t(126) }],
  ['Roygbiv Bass', { ...MONO, ...BASS, osc1_wave: 4, osc2_wave: 0, osc2_fine: 72, balance: 48, analogFeel: 70,
    cutoff: 50, reso: 12, fEnvDepth: 84, fD: 70, fS: 50, aD: 80, aS: 100, aR: 30, ...vib(68, 40, 0), ...chorus(50, 60, 20), ...room(30), ...t(90) }],
  ['Resonance Bass', { ...MONO, ...BASS, osc1_wave: 3, osc1_pwm: 60, osc2_wave: 0, osc2_fine: 68, ...pwmLfo(40),
    cutoff: 54, reso: 20, fEnvDepth: 88, fD: 66, fS: 40, aD: 76, aS: 100, aR: 24, ...chorus(60, 90, 35), ...room(30), ...t(104) }],
];

// ======================================================================
// LEADS
// ======================================================================
const LEADS = [
  ['Take On Me Lead', { solo: 1, osc1_wave: 0, osc2_wave: 2, osc2_plsNum: 1, osc2_octave: 65, osc2_fine: 66, balance: 56,
    cutoff: 92, reso: 14, fEnvDepth: 86, fD: 54, fS: 60, aD: 70, aS: 90, aR: 26, ...chorus(60, 90), ...room(35), ...t(169) }],
  ['Axel F Lead', { ...MONO, osc1_wave: 0, osc2_wave: 0, osc2_fine: 70, osc2_coarse: 64,
    cutoff: 86, reso: 22, fEnvDepth: 84, fD: 60, fS: 66, aD: 70, aS: 100, aR: 24, ...vib(72, 84, 80), ...dsync(600, 25, 45, 55), ...t(117) }],
  ['Popcorn Pluck', { ...MONO, osc1_wave: 2, osc1_plsNum: 3, oscSw: 0,
    cutoff: 82, reso: 30, fEnvDepth: 92, fD: 40, fS: 10, aD: 50, aS: 0, aR: 30, ...room(30), ...t(135) }],
  ['Cars Lead', { solo: 1, osc1_wave: 3, osc1_pwm: 70, osc2_wave: 3, osc2_pwm: 90, osc2_fine: 72, ...pwmLfo(36),
    cutoff: 82, reso: 18, fEnvDepth: 74, fA: 20, fD: 80, fS: 80, aA: 10, aD: 90, aS: 115, aR: 40, ...phaser(70, 55, 25), ...hall(55, 500), ...t(134) }],
  ['Are Friends Electric', { solo: 1, osc1_wave: 0, osc2_wave: 0, osc2_octave: 63, osc2_fine: 71,
    cutoff: 74, reso: 20, fEnvDepth: 80, fA: 20, fD: 80, fS: 70, aA: 8, aD: 90, aS: 115, aR: 44, ...phaser(60, 50, 20), ...hall(60, 600), ...t(132) }],
  ['Whip It Lead', { ...MONO, osc1_wave: 1, osc2_wave: 0, osc2_fine: 66,
    cutoff: 70, reso: 34, fEnvDepth: 98, fD: 44, fS: 20, aD: 56, aS: 60, aR: 14, ...room(25), ...t(158) }],
  ["Just Can't Get Enough", { solo: 1, osc1_wave: 2, osc1_plsNum: 2, osc2_wave: 0, osc2_octave: 65, osc2_fine: 66, balance: 52,
    cutoff: 84, reso: 26, fEnvDepth: 94, fD: 44, fS: 10, aD: 60, aS: 20, aR: 28, ...chorus(40, 60), ...dsync(600, 20, 40, 50), ...t(128) }],
  ['Policy of Truth Lead', { ...GLIDE(52, 2), osc1_wave: 0, osc2_wave: 1, osc2_fine: 67, bendRange: 12,
    cutoff: 76, reso: 30, fEnvDepth: 88, fD: 70, fS: 50, aD: 80, aS: 110, aR: 30, ...vib(73, 82, 60), ...dsync(600, 30, 50, 55), ...t(96) }],
  ["Don't You Want Me Lead", { solo: 1, osc1_wave: 0, osc2_wave: 0, osc2_fine: 68, osc2_octave: 65,
    cutoff: 90, reso: 16, fEnvDepth: 84, fD: 56, fS: 60, aD: 70, aS: 100, aR: 22, ...room(30), ...t(118) }],
  ['Girls Just Wanna Lead', { solo: 1, osc1_wave: 1, osc2_wave: 0, osc2_octave: 65, osc2_fine: 66, balance: 52,
    cutoff: 94, reso: 14, fEnvDepth: 80, fD: 60, fS: 70, aD: 70, aS: 100, aR: 26, ...chorus(60, 90), ...room(35), ...t(120) }],
  ['Shout Lead', { ...MONO, osc1_wave: 0, osc2_wave: 0, osc2_fine: 70, osc1_sub: 1,
    cutoff: 84, reso: 24, fEnvDepth: 84, fD: 70, fS: 70, aD: 80, aS: 110, aR: 34, ...vib(72, 82, 80), ...dsync(650, 30, 55, 55), ...t(96) }],
  ["It's My Life Lead", { ...MONO, osc1_wave: 4, osc1_triNum: 0, osc2_wave: 1, osc2_sqrNum: 8, osc2_fine: 66, balance: 50,
    cutoff: 86, reso: 8, fEnvDepth: 74, fA: 30, fD: 80, fS: 80, aA: 20, aD: 90, aS: 115, aR: 40, ...vib(73, 84, 80), ...hall(60, 600), ...t(118) }],
  ['Funkytown Lead', { ...MONO, osc1_wave: 2, osc1_plsNum: 2, osc2_wave: 0, osc2_fine: 66, balance: 54,
    cutoff: 62, reso: 56, fEnvDepth: 104, fD: 44, fS: 20, aD: 56, aS: 50, aR: 16, ...room(25), ...t(124) }],
  ['Electric Avenue Lead', { ...GLIDE(40, 1), osc1_wave: 0, osc2_wave: 1, osc2_fine: 68,
    cutoff: 66, reso: 30, fEnvDepth: 98, fA: 30, fD: 70, fS: 50, aD: 80, aS: 110, aR: 24, ...dsync(600, 30, 50, 55), ...t(120) }],
  ['She Blinded Me Arp', { solo: 1, osc1_wave: 2, osc1_plsNum: 4, osc2_wave: 2, osc2_plsNum: 1, osc2_fine: 68,
    cutoff: 80, reso: 30, fEnvDepth: 92, fD: 40, fS: 10, aD: 54, aS: 0, aR: 30, ...chorus(40, 60), ...dsync(400, 30, 50, 55), ...t(124) }],
  ["Let's Go Sync Lead", { ...MONO, osc1x2: 2, osc1_wave: 0, osc1_coarse: 70, osc1_pEnv: 100, pEnvA: 0, pEnvD: 66, osc2_wave: 0, balance: 100,
    cutoff: 92, reso: 20, fEnvDepth: 80, fD: 64, fS: 60, aD: 70, aS: 110, aR: 24, ...chorus(40, 60), ...room(30), ...t(132) }],
  ['Enola Gay Lead', { ...MONO, osc1_wave: 2, osc1_plsNum: 1, osc2_wave: 4, osc2_octave: 65, balance: 50,
    cutoff: 96, reso: 10, fEnvDepth: 70, fD: 70, fS: 90, aD: 70, aS: 110, aR: 24, ...vib(72, 84, 90), ...room(35), ...t(136) }],
  ['Oxygene Lead', { ...GLIDE(36, 1), osc1_wave: 0, osc2_wave: 2, osc2_plsNum: 3, osc2_fine: 68,
    cutoff: 82, reso: 30, fEnvDepth: 84, fA: 30, fD: 80, fS: 70, aA: 10, aD: 90, aS: 115, aR: 50, ...vib(76, 86, 70),
    ...phaser(90, 60, 22), ...hall(80, 750), ...t(118) }],
  ['Rockit Lead', { solo: 1, osc1_wave: 1, osc2_wave: 1, osc2_fine: 72, osc2_octave: 65, balance: 56,
    cutoff: 78, reso: 34, fEnvDepth: 96, fD: 44, fS: 20, aD: 60, aS: 40, aR: 20, ...chorus(60, 80), ...dsync(400, 25, 40, 50), ...t(100) }],
  ['PYT Vox Lead', { ...GLIDE(34, 1), osc1_wave: 5, osc1_spectNum: 2, osc2_wave: 1, osc2_fine: 66, balance: 52, bendRange: 5,
    cutoff: 84, reso: 30, fEnvDepth: 90, fA: 40, fD: 70, fS: 50, aD: 80, aS: 110, aR: 24, ...vib(73, 82, 60), ...room(30), ...t(128) }],
  ['Numbers Bleep', { ...MONO, osc1_wave: 1, osc2_wave: 4, osc2_octave: 65, balance: 50,
    cutoff: 74, reso: 50, fEnvDepth: 100, fD: 36, fS: 0, aD: 44, aS: 0, aR: 16, ...room(25), ...t(136) }],
  ['Dancing in the Dark Lead', { solo: 1, osc1_wave: 0, osc2_wave: 0, osc2_fine: 70, osc2_octave: 65,
    cutoff: 92, reso: 12, fEnvDepth: 80, fD: 64, fS: 70, aD: 70, aS: 105, aR: 30, ...chorus(60, 90), ...room(40), ...t(149) }],
  ['Tom Sawyer Growl', { ...GLIDE(60, 2), ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_fine: 72, osc1_sub: 1,
    cutoff: 44, reso: 56, fEnvDepth: 96, fA: 70, fD: 90, fS: 60, ...fltLfo(82, 24, 1), aA: 30, aD: 90, aS: 120, aR: 50,
    ...chorus(40, 50), ...hall(60, 600), ...t(88) }],
  ['Shine On Lead', { ...GLIDE(38, 1), osc1_wave: 0, osc2_wave: 0, osc2_fine: 67, bendRange: 5,
    cutoff: 78, reso: 24, fEnvDepth: 84, fA: 30, fD: 80, fS: 70, aA: 16, aD: 90, aS: 120, aR: 56, ...vib(75, 80, 90), ...hall(80, 800), ...t(64) }],
  ['Lucky Man Lead', { ...GLIDE(52, 2), osc1_wave: 0, osc2_wave: 1, osc2_fine: 66, osc1_sub: 1,
    cutoff: 70, reso: 32, fEnvDepth: 90, fA: 20, fD: 80, fS: 70, aD: 90, aS: 120, aR: 44, ...vib(78, 82, 60), ...hall(70, 700), ...t(76) }],
  ["G Thang Whine", { ...GLIDE(50, 2), osc1_wave: 4, osc1_triNum: 1, osc1_octave: 65, oscSw: 0, bendRange: 12,
    filterType: 0, aA: 10, aD: 90, aS: 120, aR: 40, ...vib(74, 84, 70), ...dsync(600, 30, 50, 50), ...t(94) }],
  ['Situation Lead', { solo: 1, osc1_wave: 0, osc2_wave: 1, osc2_fine: 67, osc2_octave: 65, balance: 56,
    cutoff: 84, reso: 26, fEnvDepth: 94, fD: 46, fS: 20, aD: 60, aS: 30, aR: 24, ...chorus(40, 60), ...room(30), ...t(124) }],
  ["Don't Go Lead", { solo: 1, osc1_wave: 1, osc2_wave: 0, osc2_fine: 68, osc2_octave: 65, balance: 52,
    cutoff: 82, reso: 22, fEnvDepth: 92, fA: 6, fD: 54, fS: 40, aD: 66, aS: 80, aR: 22, ...chorus(50, 70), ...room(35), ...t(123) }],
  ['Rydeen Lead', { solo: 1, osc1_wave: 1, osc2_wave: 0, osc2_fine: 68, balance: 54,
    cutoff: 90, reso: 16, fEnvDepth: 80, fD: 60, fS: 70, aD: 70, aS: 105, aR: 26, ...vib(72, 84, 80), ...dsync(400, 25, 45, 50), ...t(144) }],
  ['Sandstorm Lead', { solo: 1, osc1_wave: 0, osc1_sawNum: 8, osc2_wave: 0, osc2_sawNum: 9, osc2_octave: 65,
    cutoff: 96, reso: 18, fEnvDepth: 88, fD: 40, fS: 20, aD: 50, aS: 10, aR: 20, ...drive(30, 80, 60), ...dsync(400, 25, 40, 45), ...t(136) }],
  ['Blue Pluck', { solo: 1, osc1_wave: 0, osc1_sawNum: 4, osc2_wave: 1, osc2_octave: 65, osc2_fine: 66, balance: 52,
    cutoff: 80, reso: 26, fEnvDepth: 96, fD: 48, fS: 10, aD: 62, aS: 20, aR: 30, ...chorus(50, 70), ...dsync(600, 30, 55, 55), ...t(128) }],
  ['No Limit Stab', { solo: 1, osc1_wave: 0, osc1_sawNum: 7, osc2_wave: 1, osc2_sqrNum: 2, osc2_octave: 65, balance: 54,
    cutoff: 92, reso: 14, fEnvDepth: 86, fD: 46, fS: 20, aD: 60, aS: 30, aR: 24, ...chorus(50, 70), ...room(40), ...t(140) }],
  ['Better Off Alone Pluck', { solo: 1, osc1_wave: 0, osc1_sawNum: 8, osc2_wave: 0, osc2_sawNum: 7, osc2_fine: 68,
    cutoff: 74, reso: 20, fEnvDepth: 100, fD: 50, fS: 10, aD: 64, aS: 30, aR: 34, ...pump(), ...dsync(600, 35, 70, 60), ...t(137) }],
  ['9PM Pluck', { solo: 1, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 1, osc2_fine: 67, balance: 56,
    cutoff: 70, reso: 22, fEnvDepth: 98, fD: 54, fS: 8, aD: 70, aS: 20, aR: 40, ...chorus(40, 60), ...hall(70, 650), ...t(130) }],
  ['Satisfaction Bass Lead', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_fine: 74, osc1_sub: 1,
    cutoff: 58, reso: 40, fEnvDepth: 96, fD: 60, fS: 50, aD: 70, aS: 120, aR: 14, ...dist(95, 70, 70), ...DRY, ...t(130) }],
  ['Charly Stab', { solo: 1, osc1_wave: 1, osc2_wave: 0, osc2_fine: 72, osc2_octave: 65, balance: 54,
    cutoff: 86, reso: 28, fEnvDepth: 92, fD: 44, fS: 20, aD: 56, aS: 30, aR: 24, ...chorus(60, 90), ...room(35), ...t(137) }],
  ['Go Acid Lead', acid({ osc1_wave: 0, osc1_octave: 64, osc2_octave: 64, cutoff: 46, reso: 104, ...drive(55, 80, 55), ...dsync(600, 30, 45, 50), ...t(127) })],
  ['Rez Sequence', { ...MONO, osc1_wave: 0, osc2_wave: 1, osc2_fine: 66, balance: 52,
    cutoff: 60, reso: 84, fEnvDepth: 96, fD: 40, fS: 10, ...fltLfo(84, 18, 1), aD: 54, aS: 30, aR: 24, ...ping(400, 40, 70), ...t(128) }],
  ['Acperience Acid', acid({ osc1_wave: 0, osc1_octave: 64, osc2_octave: 64, cutoff: 38, reso: 118, ...dsync(300, 40, 50, 55), ...t(132) })],
  ['Strobe Pluck', { solo: 1, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 0, osc2_fine: 70, osc2_octave: 63,
    cutoff: 62, reso: 20, fEnvDepth: 96, fA: 20, fD: 66, fS: 30, aD: 80, aS: 40, aR: 56, ...pump(), ...dsync(600, 45, 80, 60), ...t(128) }],
  ['Levels Lead', { solo: 1, osc1_wave: 0, osc1_sawNum: 9, osc2_wave: 0, osc2_sawNum: 8, osc2_octave: 65,
    cutoff: 100, reso: 10, fEnvDepth: 76, fD: 60, fS: 80, aD: 70, aS: 110, aR: 30, ...pump(), ...hall(50, 500), ...t(126) }],
  ['Da Funk Lead', { ...GLIDE(26, 1), osc1_wave: 0, osc2_wave: 0, osc2_fine: 70,
    cutoff: 52, reso: 50, fEnvDepth: 96, fA: 40, fD: 80, fS: 50, aD: 80, aS: 120, aR: 20, ...dist(70, 60, 75), ...room(20), ...t(111) }],
  ['Tetris Square', { ...MONO, osc1_wave: 1, oscSw: 0, filterType: 0, aA: 0, aD: 80, aS: 110, aR: 8, ...DRY, ...t(150) }],
  ['Mario Pulse', { ...MONO, osc1_wave: 2, osc1_plsNum: 3, oscSw: 0, filterType: 0, aA: 0, aD: 80, aS: 110, aR: 6, ...DRY, ...t(180) }],
];

// ======================================================================
// KEYS, PADS, BRASS, PLUCKS
// ======================================================================
const KEYS = [
  ['Billie Jean Chords', { solo: 1, osc1_wave: 0, osc2_wave: 0, osc2_fine: 69,
    cutoff: 72, reso: 12, fEnvDepth: 86, fD: 44, fS: 20, aD: 56, aS: 20, aR: 20, ...chorus(60, 90), ...room(30), ...t(117) }],
  ['Jump Brass', { solo: 1, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 0, osc2_fine: 71, osc2_octave: 63,
    cutoff: 74, reso: 10, fEnvDepth: 88, fA: 36, fD: 74, fS: 74, aA: 14, aD: 80, aS: 115, aR: 34, ...chorus(70, 100), ...hall(55, 550), ...t(129) }],
  ['In the Air Tonight Pad', { solo: 1, osc1_wave: 3, osc1_pwm: 60, osc2_wave: 0, osc2_fine: 70, ...pwmLfo(30),
    cutoff: 60, reso: 14, fEnvDepth: 80, fA: 80, fD: 90, fS: 80, aA: 74, aD: 96, aS: 115, aR: 86, ...chorus(60, 90, 30), ...hall(85, 800), ...t(96) }],
  ['Blade Runner Brass', { solo: 1, osc1_wave: 0, osc2_wave: 0, osc2_fine: 72, osc2_sawNum: 3,
    cutoff: 62, reso: 12, fEnvDepth: 90, fA: 70, fD: 90, fS: 80, aA: 50, aD: 96, aS: 115, aR: 92, aftCutoff: 96, aftAmp: 80, cutoffVel: 84,
    ...vib(73, 80, 100), ...hexa(70, 90, 30), ...hall(110, 950), ...t(70) }],
  ['Africa Brass', { solo: 1, osc1_wave: 0, osc2_wave: 0, osc2_fine: 70, osc2_coarse: 64,
    cutoff: 70, reso: 14, fEnvDepth: 90, fA: 40, fD: 76, fS: 70, aA: 18, aD: 84, aS: 115, aR: 40, ...chorus(60, 90), ...hall(65, 600), ...t(93) }],
  ['Addicted to Love Stab', { solo: 1, osc1_wave: 0, osc2_wave: 1, osc2_fine: 70, osc2_octave: 63,
    cutoff: 80, reso: 16, fEnvDepth: 92, fA: 10, fD: 50, fS: 30, aD: 60, aS: 30, aR: 26, ...chorus(50, 70), ...room(40), ...t(111) }],
  ['A Little Respect Keys', { solo: 1, osc1_wave: 2, osc1_plsNum: 2, osc2_wave: 0, osc2_fine: 68, osc2_octave: 65, balance: 54,
    cutoff: 84, reso: 18, fEnvDepth: 90, fD: 52, fS: 30, aD: 66, aS: 50, aR: 30, ...chorus(60, 90), ...room(35), ...t(116) }],
  ['Hungry Like the Wolf Arp', { solo: 1, osc1_wave: 2, osc1_plsNum: 3, osc2_wave: 0, osc2_fine: 68,
    cutoff: 76, reso: 30, fEnvDepth: 94, fD: 40, fS: 6, aD: 52, aS: 0, aR: 24, ...chorus(40, 60), ...dsync(400, 30, 50, 55), ...t(128) }],
  ["Wouldn't It Be Good Pad", { solo: 1, osc1_wave: 3, osc1_pwm: 80, osc2_wave: 3, osc2_pwm: 100, osc2_fine: 72, ...pwmLfo(44),
    cutoff: 86, reso: 18, fEnvDepth: 82, fA: 30, fD: 80, fS: 70, aA: 20, aD: 90, aS: 115, aR: 50, ...chorus(60, 90), ...hall(65, 600), ...t(102) }],
  ['Insomnia Pluck', { solo: 1, osc1_wave: 0, osc2_wave: 1, osc2_fine: 67, balance: 54,
    cutoff: 66, reso: 40, fEnvDepth: 100, fD: 42, fS: 0, aD: 54, aS: 0, aR: 30, ...dsync(600, 35, 60, 55), ...t(127) }],
  ['Nightcall Synth', { solo: 1, osc1_wave: 0, osc1_sawNum: 4, osc2_wave: 0, osc2_octave: 63, osc2_fine: 70, analogFeel: 60,
    cutoff: 58, reso: 18, fEnvDepth: 88, fA: 40, fD: 86, fS: 50, aA: 16, aD: 90, aS: 110, aR: 60, ...chorus(60, 90, 25), ...hall(75, 700), ...t(91) }],
  ['Neon Lights Strings', { solo: 1, osc1_wave: 3, osc1_pwm: 90, osc2_wave: 3, osc2_pwm: 110, osc2_fine: 73, ...pwmLfo(38), slope: 0,
    cutoff: 76, reso: 6, fEnvDepth: 74, fA: 60, fD: 90, fS: 90, aA: 66, aD: 96, aS: 118, aR: 80, ...hexa(80, 100, 35), ...hall(90, 800), ...t(110) }],
  ['Right Place E-Piano', { solo: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 3, osc2_octave: 65, osc2_fine: 66, balance: 40,
    cutoff: 80, reso: 6, fEnvDepth: 84, fD: 70, fS: 30, ampVel: 104, cutoffVel: 90, aD: 100, aS: 0, aR: 60, ...tremChorus(), ...hall(50, 600), ...t(124) }],
  ['True Pad', { solo: 1, osc1_wave: 3, osc1_pwm: 70, osc2_wave: 0, osc2_fine: 70, ...pwmLfo(32),
    cutoff: 70, reso: 8, fEnvDepth: 78, fA: 66, fD: 90, fS: 80, aA: 60, aD: 96, aS: 115, aR: 84, ...chorus(70, 100, 30), ...hall(90, 800), ...t(98) }],
];

// ======================================================================
// RADIOHEAD
// ======================================================================
// Ondes Martenot-style lead: near-sine tone, wide glide, slow vibrato that fades in, long hall.
const ondes = (o = {}) => ({ ...GLIDE(56, 2), osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 3, osc2_fine: 65, balance: 44,
  bendRange: 12, cutoff: 96, reso: 4, fEnvDepth: 64, aA: 40, aD: 96, aS: 120, aR: 70, ampVel: 96, ...vib(75, 76, 90), ...hall(95, 850), ...o });
const RADIOHEAD = [
  ['Idioteque Chords', { solo: 1, osc1_wave: 3, osc1_pwm: 70, osc2_wave: 4, osc2_triNum: 0, osc2_fine: 68, ...pwmLfo(28), balance: 56,
    cutoff: 74, reso: 10, fEnvDepth: 76, fA: 50, fD: 90, fS: 80, aA: 46, aD: 96, aS: 112, aR: 80, analogFeel: 50,
    ...hexa(60, 80, 25), ...hall(80, 700), ...t(137) }],
  ['National Anthem Ondes', ondes({ ...t(102) })],
  ['How to Disappear Ondes', ondes({ aA: 56, aR: 90, ...vib(76, 72, 100), ...hall(115, 1000), ...t(76) })],
  ['Pyramid Song Ondes', ondes({ osc1_wave: 4, osc1_triNum: 0, aA: 50, cutoff: 84, ...vib(74, 70, 100), ...hall(110, 950), ...t(77) })],
  ['Treefingers Pad', { solo: 1, osc1_wave: 0, osc1_sawNum: 2, osc2_wave: 3, osc2_pwm: 90, osc2_fine: 72, ...pwmLfo(20), slope: 1, analogFeel: 80,
    cutoff: 56, reso: 8, fEnvDepth: 76, fA: 100, fD: 100, fS: 90, aA: 96, aD: 100, aS: 120, aR: 104,
    ...fltLfo(72, 14, 1), ...chorus(80, 100, 15), ...hall(127, 1000), ...t(70) }],
  ['Kid A Bells', { solo: 1, osc1x2: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 1, osc2_coarse: 76, osc2_fine: 67, balance: 72,
    filterType: 1, cutoff: 100, reso: 4, fEnvDepth: 64, ampVel: 100, aA: 0, aD: 92, aS: 0, aR: 84,
    ...tremChorus(), ...dsync(600, 40, 70, 55), ...t(90) }],
  ['Exit Music Fuzz Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 69, osc1_sub: 1,
    cutoff: 60, reso: 20, fEnvDepth: 80, fA: 20, fD: 90, fS: 80, aA: 6, aD: 90, aS: 120, aR: 40,
    ...dist(110, 55, 60), ...hall(40, 600), ...t(80) }],
  ['Lotus Flower Bass', { ...GLIDE(22), ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_fine: 67, balance: 56,
    cutoff: 44, reso: 40, fEnvDepth: 96, fD: 58, fS: 30, cutoffVel: 84, aD: 70, aS: 100, aR: 18, ...comp(55), ...room(20), ...t(128) }],
  ['Climbing Up the Walls Noise', { solo: 1, osc1_wave: 6, osc1_noiseNum: 7, osc2_wave: 0, osc2_sawNum: 9, osc2_fine: 74, balance: 70,
    filterType: 2, cutoff: 70, reso: 60, fEnvDepth: 80, fA: 90, fD: 100, fS: 70, aA: 80, aD: 100, aS: 115, aR: 96,
    ...fltLfo(88, 10, 5), ...phaser(90, 50, 15), ...hall(110, 950), ...t(101) }],
];

// ======================================================================
// U2
// ======================================================================
const U2 = [
  ['Streets Intro Pad', { solo: 1, osc1_wave: 5, osc1_spectNum: 6, osc2_wave: 3, osc2_pwm: 80, osc2_fine: 71, ...pwmLfo(26), balance: 60,
    cutoff: 70, reso: 6, fEnvDepth: 80, fA: 96, fD: 100, fS: 90, aA: 90, aD: 100, aS: 120, aR: 100,
    ...hexa(70, 90, 22), ...hall(120, 1000), ...t(126) }],
  ['Streets Delay Pluck', { solo: 1, osc1_wave: 0, osc2_wave: 1, osc2_fine: 66, osc2_octave: 65, balance: 52,
    cutoff: 84, reso: 18, fEnvDepth: 90, fD: 52, fS: 30, aD: 70, aS: 40, aR: 36, ...chorus(30, 40),
    ...dsync(600, 40, 90, 70), ...t(126) }],
  ['With or Without You Drone', { solo: 1, osc1_wave: 0, osc1_sawNum: 2, osc2_wave: 4, osc2_triNum: 1, osc2_octave: 65, osc2_fine: 66, balance: 56,
    cutoff: 74, reso: 14, fEnvDepth: 76, fA: 90, fD: 100, fS: 90, aA: 92, aD: 100, aS: 120, aR: 104, cc1Lfo1Pitch: 80,
    ...vib(73, 76, 110), ...hexa(60, 80, 20), ...hall(120, 1000), ...t(110) }],
  ['With or Without You Bass', { ...MONO, ...BASS, osc1_wave: 4, osc1_triNum: 0, osc2_wave: 1, osc2_sqrNum: 1, osc2_fine: 65, balance: 52,
    cutoff: 50, reso: 8, fEnvDepth: 80, fD: 66, fS: 50, aD: 76, aS: 96, aR: 18, ...comp(50), ...room(15), ...t(110) }],
  ['Beautiful Day Strings', { solo: 1, osc1_wave: 3, osc1_pwm: 90, osc2_wave: 0, osc2_fine: 72, ...pwmLfo(34), slope: 0,
    cutoff: 80, reso: 6, fEnvDepth: 76, fA: 50, fD: 90, fS: 90, aA: 50, aD: 96, aS: 118, aR: 70, ...hexa(80, 100, 35), ...hall(85, 750), ...t(136) }],
  ['Lemon Synth Bass', { ...MONO, ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_octave: 64, osc2_fine: 67, balance: 54,
    cutoff: 54, reso: 34, fEnvDepth: 98, fD: 44, fS: 16, aD: 56, aS: 60, aR: 12, ...chorus(35, 50), ...room(20), ...t(120) }],
  ['Mofo Sequence', acid({ osc1_wave: 0, cutoff: 42, reso: 96, fD: 46, ...dist(80, 70, 65), ...dsync(400, 25, 30, 45), ...t(135) })],
  ['Zooropa Ambient', { solo: 1, osc1_wave: 5, osc1_spectNum: 1, osc2_wave: 0, osc2_sawNum: 6, osc2_fine: 70, balance: 50, analogFeel: 60,
    cutoff: 62, reso: 30, fEnvDepth: 80, fA: 100, fD: 100, fS: 80, aA: 96, aD: 100, aS: 118, aR: 104,
    ...fltLfo(80, 12, 1), ...phaser(70, 50, 12), ...hall(127, 1000), ...t(92) }],
  ['Love Is Blindness Organ', { solo: 1, osc1_wave: 5, osc1_spectNum: 7, osc2_wave: 5, osc2_spectNum: 5, osc2_fine: 67,
    cutoff: 96, reso: 0, fEnvDepth: 64, aA: 20, aD: 96, aS: 120, aR: 70, ...rotary(30), ...hall(100, 900), ...t(62) }],
];

// ======================================================================
// 90s DANCE
// ======================================================================
// M1-style house organ: drawbar-ish spectrum waves, fast attack, short and punchy.
const houseOrgan = (o = {}) => ({ solo: 1, osc1_wave: 5, osc1_spectNum: 5, osc2_wave: 5, osc2_spectNum: 6, osc2_fine: 66,
  cutoff: 100, reso: 4, fEnvDepth: 80, fD: 50, fS: 60, aA: 0, aD: 66, aS: 70, aR: 16, ...room(25), ...o });
// House piano stand-in: bright pulse + tri, quick decay, velocity-sensitive, chorused.
const housePiano = (o = {}) => ({ solo: 1, osc1_wave: 2, osc1_plsNum: 1, osc2_wave: 4, osc2_triNum: 4, osc2_octave: 65, osc2_fine: 66, balance: 52,
  cutoff: 88, reso: 6, fEnvDepth: 92, fD: 70, fS: 20, cutoffVel: 92, ampVel: 100, aA: 0, aD: 90, aS: 10, aR: 44,
  ...chorus(40, 60), ...room(40), ...o });
const DANCE90 = [
  ['Gypsy Woman Organ', houseOrgan({ ...t(120) })],
  ['Show Me Love Organ Chords', houseOrgan({ osc1_spectNum: 6, osc2_spectNum: 8, aD: 56, aS: 40, ...t(124) })],
  ['Ride on Time Piano', housePiano({ ...t(118) })],
  ['Finally House Piano', housePiano({ osc1_plsNum: 0, cutoff: 92, aD: 96, aS: 20, ...hall(50, 500), ...t(122) })],
  ['Gonna Make You Sweat Stab', { solo: 1, osc1_wave: 0, osc1_sawNum: 5, osc2_wave: 0, osc2_octave: 63, osc2_fine: 70,
    cutoff: 92, reso: 10, fEnvDepth: 96, fA: 0, fD: 50, fS: 20, aD: 60, aS: 0, aR: 40, ...comp(50), ...hall(70, 600), ...t(116) }],
  ['Rhythm Is a Dancer Lead', { solo: 1, osc1_wave: 0, osc2_wave: 1, osc2_octave: 65, osc2_fine: 67, balance: 54,
    cutoff: 88, reso: 22, fEnvDepth: 90, fD: 54, fS: 30, aD: 66, aS: 50, aR: 26, ...chorus(50, 70), ...dsync(600, 25, 45, 50), ...t(124) }],
  ['The Power Bass', { ...GLIDE(24), ...BASS, osc1_wave: 1, osc2_wave: 0, osc2_fine: 67,
    cutoff: 46, reso: 38, fEnvDepth: 98, fD: 52, fS: 24, cutoffVel: 84, aD: 66, aS: 100, aR: 14, ...comp(60), ...DRY, ...t(110) }],
  ['Pump Up the Jam Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 66, osc1_sub: 1,
    cutoff: 50, reso: 44, fEnvDepth: 100, fD: 44, fS: 14, aD: 56, aS: 70, aR: 10, ...comp(60), ...DRY, ...t(125) }],
  ['What Is Love Stab', { solo: 1, osc1_wave: 0, osc1_sawNum: 7, osc2_wave: 0, osc2_sawNum: 4, osc2_fine: 70,
    cutoff: 86, reso: 16, fEnvDepth: 92, fD: 50, fS: 30, aD: 64, aS: 40, aR: 30, ...chorus(60, 90), ...hall(60, 550), ...t(124) }],
  ['Mr Vain Pluck', { solo: 1, osc1_wave: 0, osc2_wave: 2, osc2_plsNum: 2, osc2_fine: 66, balance: 56,
    cutoff: 74, reso: 26, fEnvDepth: 98, fD: 40, fS: 0, aD: 52, aS: 0, aR: 28, ...dsync(400, 30, 50, 50), ...t(133) }],
  ['Rhythm of the Night Pluck', { solo: 1, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 1, osc2_octave: 65, osc2_fine: 66, balance: 54,
    cutoff: 80, reso: 20, fEnvDepth: 96, fD: 46, fS: 10, aD: 60, aS: 10, aR: 34, ...chorus(50, 70), ...dsync(600, 30, 55, 55), ...t(128) }],
  ['Freed from Desire Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_octave: 64, osc2_fine: 68, balance: 56,
    cutoff: 56, reso: 30, fEnvDepth: 96, fD: 50, fS: 30, aD: 60, aS: 80, aR: 12, ...drive(50, 70, 60), ...DRY, ...t(129) }],
  ['Can You Feel It Bass', { ...MONO, ...BASS, osc1_wave: 3, osc1_pwm: 50, osc2_wave: 0, osc2_fine: 66, balance: 58, ...pwmLfo(30),
    cutoff: 48, reso: 22, fEnvDepth: 92, fD: 60, fS: 30, aD: 70, aS: 90, aR: 20, ...chorus(60, 90, 30), ...room(15), ...t(120) }],
  ['Can You Feel It Pad', { solo: 1, osc1_wave: 3, osc1_pwm: 80, osc2_wave: 0, osc2_fine: 70, ...pwmLfo(34),
    cutoff: 70, reso: 10, fEnvDepth: 78, fA: 60, fD: 90, fS: 80, aA: 60, aD: 96, aS: 115, aR: 80, ...chorus(70, 100, 30), ...hall(80, 750), ...t(120) }],
  ["Don't You Want Me Hoover", { ...GLIDE(30, 2), osc1_wave: 3, osc1_pwm: 100, osc2_wave: 0, osc2_sawNum: 9, osc2_octave: 63, ...pwmLfo(56),
    osc1_pEnv: 56, osc2_pEnv: 56, pEnvA: 0, pEnvD: 70, bendRange: 12,
    cutoff: 92, reso: 10, fEnvDepth: 76, aA: 8, aD: 90, aS: 120, aR: 40, ...hexa(100, 110, 50), ...hall(50, 500), ...t(126) }],
  ['Children Dream Lead', { solo: 1, osc1_wave: 4, osc1_triNum: 4, osc2_wave: 2, osc2_plsNum: 1, osc2_octave: 65, osc2_fine: 66, balance: 50,
    cutoff: 86, reso: 8, fEnvDepth: 90, fD: 70, fS: 20, cutoffVel: 88, ampVel: 96, aD: 96, aS: 10, aR: 60,
    ...dsync(600, 40, 70, 55), ...t(137) }],
  ['Chime Bells', { solo: 1, osc1x2: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 1, osc2_coarse: 71, osc2_fine: 66, balance: 76,
    filterType: 1, cutoff: 104, reso: 4, fEnvDepth: 64, aA: 0, aD: 86, aS: 0, aR: 70, ...dsync(400, 35, 60, 55), ...t(125) }],
  ['Missing Sub Bass', { ...MONO, ...BASS, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 1, osc2_sqrNum: 8, osc2_fine: 64, balance: 40,
    cutoff: 46, reso: 6, fEnvDepth: 76, fD: 60, fS: 40, aD: 66, aS: 80, aR: 12, ...comp(55), ...DRY, ...t(123) }],
  ['Good Life Strings', { solo: 1, osc1_wave: 0, osc2_wave: 3, osc2_pwm: 90, osc2_fine: 72, ...pwmLfo(36), slope: 0,
    cutoff: 82, reso: 6, fEnvDepth: 74, fA: 40, fD: 90, fS: 90, aA: 40, aD: 96, aS: 118, aR: 64, ...hexa(80, 100, 35), ...hall(80, 700), ...t(122) }],
  ['Filter Disco (mod wheel)', { solo: 1, osc1_wave: 0, osc2_wave: 1, osc2_fine: 68, osc1_sub: 1,
    cutoff: 46, reso: 50, fEnvDepth: 76, fD: 60, fS: 60, cc1Cutoff: 124, cc1Lfo1Pitch: 64, aD: 70, aS: 100, aR: 24,
    ...phaser(50, 60, 20), ...room(30), ...t(124) }],
];

// ======================================================================
// MODERN UK ELECTRONIC (2000s →)
// ======================================================================
// Slow, tiny pitch drift that sounds like worn tape or vinyl.
const tape = (d = 67, rate = 26) => ({ lfo1Wave: 1, lfo1Rate: rate, lfo1Fade: 0, lfo1Osc1: d, lfo1Osc2: d });
// Tempo-synced filter wobble on LFO 2 (beat index: 3 = 1/4, 4 = 1/8, 5 = 1/8 triplet, 6 = 1/16).
const wobble = (beat = 4, depth = 110, wave = 1) => ({ lfo2Wave: wave, lfo2Bpm: 1, lfo2Beat: beat, lfo2KeySync: 1, lfo2Filter: depth });
const MODERN_UK = [
  // Four Tet
  ['Four Tet Angel Echoes', { solo: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 2, osc2_plsNum: 2, osc2_octave: 65, osc2_fine: 66, balance: 48,
    cutoff: 84, reso: 10, fEnvDepth: 88, fD: 60, fS: 20, ampVel: 96, aD: 90, aS: 10, aR: 56, ...tape(66),
    ...chorus(40, 50, 25), ...dsync(600, 45, 80, 60), ...t(125) }],
  ['Four Tet Dulcimer Pluck', { solo: 1, osc1x2: 1, osc1_wave: 4, osc1_triNum: 4, osc2_wave: 2, osc2_plsNum: 3, osc2_coarse: 76, osc2_fine: 67, balance: 70,
    cutoff: 96, reso: 8, fEnvDepth: 90, fD: 46, fS: 10, ampVel: 100, aA: 0, aD: 72, aS: 0, aR: 50,
    ...dsync(400, 35, 60, 55), ...t(128) }],
  // Burial
  ['Burial Archangel Pad', { solo: 1, osc1_wave: 5, osc1_spectNum: 3, osc2_wave: 0, osc2_sawNum: 2, osc2_fine: 71, balance: 46, analogFeel: 90,
    cutoff: 58, reso: 14, fEnvDepth: 76, fA: 70, fD: 100, fS: 80, aA: 70, aD: 100, aS: 115, aR: 100, ...tape(70, 22),
    ...fltLfo(72, 16, 5), ...chorus(60, 80, 20), ...hall(120, 1000), ...t(139) }],
  ['Burial Sub Bass', { ...GLIDE(30, 1), ...BASS, osc1_wave: 4, osc1_triNum: 1, oscSw: 0, filterType: 1, cutoff: 50, reso: 0, fEnvDepth: 64,
    aA: 4, aD: 90, aS: 120, aR: 30, ...tape(66, 20), ...DRY, ...t(139) }],
  ['Burial Vinyl Crackle', { solo: 1, level: 127, osc1_wave: 6, osc1_noiseNum: 4, osc2_wave: 6, osc2_noiseNum: 2, balance: 56,
    filterType: 2, cutoff: 92, reso: 20, fEnvDepth: 64, aA: 30, aD: 100, aS: 70, aR: 80,
    ...fltLfo(84, 90, 5), ...insLoFi(), ...hall(60, 700), ...t(139) }],
  // Thom Yorke (The Eraser, Atoms for Peace, Anima)
  ['Harrowdown Hill Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 67, osc1_sub: 1,
    cutoff: 50, reso: 34, fEnvDepth: 94, fD: 56, fS: 30, aD: 70, aS: 100, aR: 16, ...drive(55, 55, 60), ...room(15), ...t(126) }],
  ['Eraser Glitch Pulse', { ...MONO, osc1_wave: 2, osc1_plsNum: 5, osc2_wave: 6, osc2_noiseNum: 6, balance: 40,
    cutoff: 70, reso: 60, fEnvDepth: 100, fD: 34, fS: 0, aD: 40, aS: 0, aR: 16, ...wobble(6, 90, 5), ...dsync(300, 30, 40, 45), ...t(122) }],
  ['Atoms Default Bubbles', { ...MONO, osc1_wave: 1, osc2_wave: 4, osc2_octave: 65, balance: 52,
    cutoff: 62, reso: 80, fEnvDepth: 100, fD: 38, fS: 0, cutoffVel: 90, aD: 50, aS: 0, aR: 20, ...ping(400, 40, 60), ...t(128) }],
  ['Dawn Chorus Drone', { solo: 1, osc1_wave: 3, osc1_pwm: 70, osc2_wave: 4, osc2_triNum: 1, osc2_octave: 63, osc2_fine: 66, ...pwmLfo(18), analogFeel: 70,
    cutoff: 62, reso: 10, fEnvDepth: 76, fA: 90, fD: 100, fS: 90, aA: 86, aD: 100, aS: 120, aR: 100, ...tape(68, 24),
    ...chorus(70, 90, 18), ...hall(110, 950), ...t(80) }],
  // Jamie xx / The xx
  ['Gosh Rising Lead', { ...GLIDE(46, 2), osc1_wave: 0, osc1_sawNum: 8, osc2_wave: 0, osc2_sawNum: 7, osc2_octave: 65, bendRange: 12,
    cutoff: 92, reso: 16, fEnvDepth: 80, fA: 60, fD: 90, fS: 80, aA: 30, aD: 90, aS: 120, aR: 60, ...vib(72, 80, 90),
    ...hexa(60, 80, 30), ...hall(90, 800), ...t(127) }],
  ['Loud Places Steel Drum', { solo: 1, osc1x2: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 1, osc2_coarse: 76, osc2_fine: 70, balance: 64,
    cutoff: 92, reso: 10, fEnvDepth: 84, fD: 50, fS: 10, ampVel: 100, aA: 0, aD: 76, aS: 0, aR: 44, ...room(40), ...t(117) }],
  // James Blake / dubstep
  ['Limit to Your Love Sub', { ...MONO, ...BASS, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 1, osc2_sqrNum: 8, osc2_octave: 63, balance: 40,
    cutoff: 44, reso: 8, fEnvDepth: 70, aA: 4, aD: 96, aS: 120, aR: 40, lfo1Wave: 1, lfo1Bpm: 1, lfo1Beat: 5, lfo1Amp: 92, ...DRY, ...t(84) }],
  ['Midnight Request Wobble', { ...GLIDE(26), ...BASS, osc1_wave: 0, osc2_wave: 1, osc2_fine: 68, osc1_sub: 1,
    cutoff: 40, reso: 50, slope: 1, fEnvDepth: 64, aD: 90, aS: 120, aR: 20, ...wobble(5, 112, 0), ...drive(45, 60, 60), ...DRY, ...t(140) }],
  // Joy Orbison / Disclosure
  ['Hyph Mngo Stab', { solo: 1, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 3, osc2_pwm: 70, osc2_fine: 70, ...pwmLfo(30),
    cutoff: 70, reso: 20, fEnvDepth: 92, fD: 54, fS: 10, aD: 70, aS: 10, aR: 40, ...chorus(60, 90, 30), ...dsync(600, 40, 70, 55), ...t(130) }],
  ['Latch Deep House Bass', { ...MONO, ...BASS, osc1_wave: 4, osc1_triNum: 3, osc2_wave: 1, osc2_fine: 66, balance: 50,
    cutoff: 52, reso: 24, fEnvDepth: 90, fD: 52, fS: 30, aD: 66, aS: 80, aR: 14, ...comp(55), ...DRY, ...t(122) }],
  // Bicep / Jon Hopkins / Caribou
  ['Glue Breaks Pad', { solo: 1, osc1_wave: 0, osc1_sawNum: 4, osc2_wave: 3, osc2_pwm: 80, osc2_fine: 71, ...pwmLfo(28), analogFeel: 50,
    cutoff: 64, reso: 16, fEnvDepth: 80, fA: 60, fD: 96, fS: 80, aA: 50, aD: 96, aS: 115, aR: 84, ...tape(66),
    ...chorus(70, 100, 25), ...hall(100, 850), ...t(130) }],
  ['Glue Arp Lead', { solo: 1, osc1_wave: 2, osc1_plsNum: 2, osc2_wave: 0, osc2_octave: 65, osc2_fine: 67, balance: 54,
    cutoff: 78, reso: 30, fEnvDepth: 94, fD: 44, fS: 6, aD: 56, aS: 0, aR: 40, ...chorus(40, 60), ...dsync(600, 45, 80, 60), ...t(130) }],
  ['Open Eye Signal Bass', { ...MONO, ...BASS, osc1_wave: 0, osc2_wave: 0, osc2_fine: 71, osc1_sub: 1,
    cutoff: 46, reso: 46, fEnvDepth: 90, fD: 60, fS: 40, aD: 70, aS: 110, aR: 18, ...fltLfo(84, 8, 0), ...dist(70, 60, 60), ...DRY, ...t(127) }],
  ["Can't Do Without You Swell", { solo: 1, osc1_wave: 3, osc1_pwm: 80, osc2_wave: 0, osc2_sawNum: 5, osc2_fine: 70, ...pwmLfo(34),
    cutoff: 60, reso: 20, fEnvDepth: 90, fA: 80, fD: 100, fS: 90, aA: 40, aD: 96, aS: 118, aR: 70, ...pump(), ...hall(80, 800), ...t(124) }],
];

// ======================================================================
// BILLY JOEL
// ======================================================================
const BILLY_JOEL = [
  ['Pressure Stab', { solo: 1, osc1_wave: 0, osc1_sawNum: 3, osc2_wave: 2, osc2_plsNum: 2, osc2_fine: 69, balance: 58,
    cutoff: 80, reso: 22, fEnvDepth: 96, fA: 0, fD: 50, fS: 26, cutoffVel: 84, aD: 62, aS: 36, aR: 26, ...chorus(50, 70), ...room(40), ...t(128) }],
  ["We Didn't Start the Fire Lead", { ...GLIDE(22, 1), osc1_wave: 1, osc2_wave: 0, osc2_fine: 68, osc2_octave: 65, balance: 56,
    cutoff: 90, reso: 18, fEnvDepth: 84, fD: 60, fS: 70, aD: 70, aS: 110, aR: 24, ...vib(72, 84, 80), ...chorus(40, 60), ...dsync(600, 25, 40, 50), ...t(147) }],
  ['Sometimes a Fantasy Riff', { solo: 1, osc1_wave: 2, osc1_plsNum: 3, osc2_wave: 0, osc2_fine: 67, osc2_octave: 65, balance: 52,
    cutoff: 84, reso: 28, fEnvDepth: 94, fD: 44, fS: 16, aD: 58, aS: 30, aR: 22, ...chorus(40, 60), ...room(35), ...t(152) }],
  ['Goodnight Saigon Pad', { solo: 1, osc1_wave: 0, osc1_sawNum: 2, osc2_wave: 3, osc2_pwm: 80, osc2_octave: 63, osc2_fine: 70, ...pwmLfo(26),
    cutoff: 56, reso: 12, fEnvDepth: 80, fA: 80, fD: 100, fS: 80, aA: 76, aD: 100, aS: 118, aR: 96,
    ...hexa(70, 90, 25), ...hall(110, 950), ...t(66) }],
  ['Goodnight Saigon Helicopter', { solo: 0, osc1_wave: 6, osc1_noiseNum: 2, osc2_wave: 4, osc2_triNum: 1, osc2_octave: 63, balance: 40, level: 120,
    filterType: 1, cutoff: 62, reso: 30, fEnvDepth: 64, aA: 60, aD: 100, aS: 120, aR: 100,
    lfo1Wave: 2, lfo1Rate: 104, lfo1Amp: 120, lfo1Filter: 84, cc1Lfo1Pitch: 64,
    lfo2Wave: 1, lfo2Rate: 22, lfo2Pan: 110, ...hall(70, 800), ...t(66) }],
  ['Leningrad Pad', { solo: 1, osc1_wave: 3, osc1_pwm: 90, osc2_wave: 3, osc2_pwm: 110, osc2_fine: 72, ...pwmLfo(32), slope: 0,
    cutoff: 70, reso: 6, fEnvDepth: 74, fA: 60, fD: 90, fS: 90, aA: 64, aD: 96, aS: 118, aR: 84, ...hexa(70, 100, 30), ...hall(95, 850), ...t(90) }],
  ['Just the Way You Are E-Piano', { solo: 1, osc1_wave: 4, osc1_triNum: 1, osc2_wave: 4, osc2_triNum: 3, osc2_octave: 65, osc2_fine: 66, balance: 42,
    cutoff: 76, reso: 4, fEnvDepth: 82, fD: 74, fS: 30, ampVel: 104, cutoffVel: 90, aD: 104, aS: 0, aR: 64,
    ...phaser(60, 50, 18), ...hall(55, 600), ...t(69) }],
];

const toPatch = cat => ([name, params]) => ({ name, cat, params });
export const PRESETS = [
  ...BASIC.map(p => ({ ...p, cat: 'Basics' })),
  ...BASSES.map(toPatch('Bass')),
  ...LEADS.map(toPatch('Leads')),
  ...KEYS.map(toPatch('Keys, pads, brass')),
  ...RADIOHEAD.map(toPatch('Radiohead')),
  ...U2.map(toPatch('U2')),
  ...DANCE90.map(toPatch('90s Dance')),
  ...MODERN_UK.map(toPatch('Modern UK')),
  ...BILLY_JOEL.map(toPatch('Billy Joel')),
];
// Bump this whenever presets are added so existing libraries pick up the new ones.
export const PRESET_VERSION = 7;
