# SH-32 Editor / Synth

A browser synth laid out like the Roland SH-32 panel. It has the same oscillators, filter, envelopes, LFOs, effects and patch controls. Every patch is stored as the SH-32's own SysEx parameter values. The map comes from Roland's *SH-32 MIDI Implementation v1.00*, so a sound you make here can be sent to the real SH-32.

## Run it
Double-click **Start SH-32.app** in this folder (or the **SH-32 Synth** shortcut on the Desktop). It starts a small local web server in the background and opens the synth in Chrome. The first time, macOS may ask if you want to open it: click Open.

If the app ever won't start, run this in Terminal instead:
```bash
cd "/Users/danoconnor/Documents/Claude Code/SH-32 Synth" && python3 -m http.server 5132
```
Open http://localhost:5132 in **Chrome or Edge**, since Safari has no Web MIDI.

## Getting a patch onto the hardware
1. Connect the SH-32's MIDI IN/OUT to your Mac with a USB-MIDI interface.
2. On the SH-32, press **PATCH** (Patch mode).
3. Click **Connect MIDI**, then pick the Out and In ports. Dev ID is 17 unless you changed it on the unit.
4. Use one of these:
   - **Send patch to SH-32** loads the sound into the edit buffer. Press WRITE on the SH-32 to keep it.
   - **Write to SH-32 slot…** writes directly into user patch A11–B88. This overwrites that slot.
   - **Live edit**: every knob you move here also moves on the SH-32.
   - **Get patch from SH-32** pulls the SH-32's current sound into the editor.
5. **Export .syx** saves a SysEx file you can send later with any librarian, such as SysEx Librarian on the Mac.

## Files
- `params.js`: the full SH-32 patch parameter map (addresses, ranges, defaults)
- `sysex.js`: Roland DT1/RQ1 encoding, checksums, .syx import/export
- `synth-worklet.js`: the sound engine (oscillators, filter, envelopes, LFOs, voices)
- `fx.js`: the INS-FX and REV/DELAY effects
- `app.js`, `style.css`, `index.html`: the panel UI
- `presets.js`: 97 starter patches (basics plus song-style basses, leads and keys/pads/brass). Bump `PRESET_VERSION` when you add more so saved libraries pick them up.

## Accuracy notes
- The parameter set and value ranges are exact. Envelope time curves, LFO rate curves and the sound of each wave **variation** are approximations. Roland doesn't publish how those sound. Expect the same patch to sound close on the hardware, not identical.
- Some INS-FX types are approximated: pitch shifter (PS/FPS) is a detune chorus, and reverse delay (rdL) is a normal delay.
- The SH-32 has no patch names, so names exist only in this editor.
