// The clack of the qualifying dice, made in the browser (Web Audio): no sound file. Each hit is a short burst of
// noise through a band filter, with a low knock under it when a die hits the table.
import type {Impact} from "./diceThrows";

/** The sound of each kind of hit: the band of the click (Hz), its sharpness, how long it rings (s), and the knock (Hz,
 * 0 for none). Two hard plastic dice ring high and short; a die on a felt table sounds duller and lower. */
const VOICE = {
  dice: {band: 3400, q: 7, ring: 0.045, knock: 0},
  table: {band: 1900, q: 2.5, ring: 0.06, knock: 520},
} as const;

let noise: AudioBuffer | null = null;

function burst(context: AudioContext) {
  if (noise?.sampleRate !== context.sampleRate) {
    noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.12), context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Plays one hit at `when` (the context's clock). */
function clack(context: AudioContext, when: number, {strength, kind}: Impact) {
  const voice = VOICE[kind], loud = 0.5 * Math.min(1, 0.2 + strength) ** 1.2;
  const gain = context.createGain();
  gain.gain.setValueAtTime(loud, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + voice.ring);
  gain.connect(context.destination);
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = voice.band * (0.9 + Math.random() * 0.2);   // (no two clicks alike)
  band.Q.value = voice.q;
  band.connect(gain);
  const source = context.createBufferSource();
  source.buffer = burst(context);
  source.connect(band);
  source.start(when, Math.random() * 0.05, voice.ring);
  if (!voice.knock) return;
  const knock = context.createOscillator(), body = context.createGain();
  knock.frequency.setValueAtTime(voice.knock, when);
  knock.frequency.exponentialRampToValueAtTime(voice.knock * 0.6, when + 0.04);
  body.gain.setValueAtTime(loud * 0.6, when);
  body.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
  knock.connect(body).connect(context.destination);
  knock.start(when);
  knock.stop(when + 0.06);
}

/** Plays a throw's hits from now on; returns the context, for the caller to close. Null where audio is missing. */
export function playClacks(impacts: Impact[]) {
  try {
    const context = new AudioContext(), start = context.currentTime + 0.02;
    for (const hit of impacts) clack(context, start + hit.t, hit);
    return context;
  } catch {
    return null;
  }
}
