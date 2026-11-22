// Roland SH-32 System Exclusive encode/decode.
// Format (from the SH-32 MIDI Implementation):
//   DT1: F0 41 dev 00 4A 12 aa bb cc dd <data...> sum F7
//   RQ1: F0 41 dev 00 4A 11 aa bb cc dd ss tt uu vv sum F7
// Temporary patch (Patch mode) lives at 14 00 00 00; user patches at 30 nn 00 00 (nn = 0..127, A11..B88).

import { BLOCKS, PARAMS, PARAM, defaultPatch } from './params.js';

export const TEMP_BASE = [0x14, 0x00];
export const slotBase = n => [0x30, n & 0x7f];

export function checksum(bytes) {
  let sum = 0;
  for (const b of bytes) sum += b;
  return (128 - (sum % 128)) % 128;
}

export function dt1(dev, addr, data) {
  const body = [...addr, ...data];
  return [0xF0, 0x41, dev, 0x00, 0x4A, 0x12, ...body, checksum(body), 0xF7];
}

export function rq1(dev, addr, size) {
  const sz = [(size >> 21) & 0x7f, (size >> 14) & 0x7f, (size >> 7) & 0x7f, size & 0x7f];
  const body = [...addr, ...sz];
  return [0xF0, 0x41, dev, 0x00, 0x4A, 0x11, ...body, checksum(body), 0xF7];
}

function paramBytes(def, value) {
  if (!def.nibbles) return [value & 0x7f];
  const v = value + (def.nibOffset || 0);
  const out = [];
  for (let i = def.nibbles - 1; i >= 0; i--) out.push((v >> (4 * i)) & 0x0f);
  return out;
}

function readParam(def, data, start) {
  if (!def.nibbles) return data[start];
  let v = 0;
  for (let i = 0; i < def.nibbles; i++) v = (v << 4) | (data[start + i] & 0x0f);
  return v - (def.nibOffset || 0);
}

export function encodeBlock(patch, blockName) {
  const data = new Array(BLOCKS[blockName].size).fill(0);
  for (const d of PARAMS) {
    if (d.block !== blockName) continue;
    paramBytes(d, patch[d.key]).forEach((b, i) => { data[d.off + i] = b; });
  }
  return data;
}

function blockAddr(base, blockName, off = 0) {
  const b = BLOCKS[blockName];
  return [base[0], base[1], b.hi, b.lo + off];
}

/** All DT1 messages for a full patch (5 messages). */
export function patchMessages(patch, dev = 0x10, base = TEMP_BASE) {
  return Object.keys(BLOCKS).map(name => dt1(dev, blockAddr(base, name), encodeBlock(patch, name)));
}

/** A single DT1 message that sets one parameter (used for live editing). */
export function paramMessage(key, value, dev = 0x10, base = TEMP_BASE) {
  const d = PARAM[key];
  return dt1(dev, blockAddr(base, d.block, d.off), paramBytes(d, value));
}

/** Request messages that ask the SH-32 to send its current (temporary) patch. */
export function requestPatchMessages(dev = 0x10, base = TEMP_BASE) {
  return Object.keys(BLOCKS).map(name => rq1(dev, blockAddr(base, name), BLOCKS[name].size));
}

export function toSyxBytes(messages) {
  return new Uint8Array(messages.flat());
}

/** Split a raw byte stream into individual SysEx messages. */
export function splitSysex(bytes) {
  const msgs = [];
  let cur = null;
  for (const b of bytes) {
    if (b === 0xF0) cur = [b];
    else if (cur) {
      cur.push(b);
      if (b === 0xF7) { msgs.push(cur); cur = null; }
    }
  }
  return msgs;
}

function blockFromAddr(hi, lo) {
  for (const [name, b] of Object.entries(BLOCKS)) if (b.hi === hi && lo >= b.lo && lo < b.lo + b.size) return name;
  return null;
}

/**
 * Parse SH-32 DT1 messages into patches.
 * Returns [{ label, base, patch, blocks:Set }] - one entry per distinct patch address found.
 */
export function parsePatches(messages) {
  const found = new Map();
  for (const m of messages) {
    if (m.length < 12 || m[1] !== 0x41 || m[3] !== 0x00 || m[4] !== 0x4A || m[5] !== 0x12) continue;
    const addr = m.slice(6, 10);
    const data = m.slice(10, m.length - 2);
    const [a0, a1, a2, a3] = addr;
    let label = null;
    if (a0 === 0x14 && a1 === 0x00) label = 'Temporary patch';
    else if (a0 === 0x30) label = 'User patch #' + (a1 + 1);
    else if (a0 === 0x11 && [0x00, 0x20, 0x40, 0x60].includes(a1)) label = 'Performance part ' + (a1 / 0x20 + 1);
    else continue;
    const key = a0 + ':' + a1;
    if (!found.has(key)) found.set(key, { label, base: [a0, a1], patch: defaultPatch(), blocks: new Set() });
    const entry = found.get(key);
    // A DT1 may start mid-block; walk byte-by-byte by absolute offset.
    const blockName = blockFromAddr(a2, a3);
    if (!blockName) continue;
    const start = a3 - BLOCKS[blockName].lo;
    const full = new Array(BLOCKS[blockName].size).fill(null);
    data.forEach((b, i) => { if (start + i < full.length) full[start + i] = b; });
    for (const d of PARAMS) {
      if (d.block !== blockName) continue;
      const n = d.nibbles || 1;
      let ok = true;
      for (let i = 0; i < n; i++) if (full[d.off + i] == null) ok = false;
      if (!ok) continue;
      const v = readParam(d, full, d.off);
      entry.patch[d.key] = Math.max(d.min, Math.min(d.max, v));
    }
    entry.blocks.add(blockName);
  }
  return [...found.values()];
}
