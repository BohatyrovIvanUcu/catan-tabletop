import type { SoundId } from './soundEngine.ts';

const SAMPLE_RATE = 22050;

type OscWave = 'sine' | 'triangle' | 'sawtooth';
type NoiseFilter = 'lowpass' | 'highpass' | 'bandpass';

function oscSample(wave: OscWave, phase: number): number {
  const f = phase - Math.floor(phase);
  switch (wave) {
    case 'sine':
      return Math.sin(f * Math.PI * 2);
    case 'triangle':
      return f < 0.5 ? 4 * f - 1 : 3 - 4 * f;
    case 'sawtooth':
      return 2 * f - 1;
  }
}

function envelope(t: number, duration: number, attackFrac = 0.2): number {
  if (t < 0 || t > duration) return 0;
  const attack = Math.min(0.012, duration * attackFrac);
  if (t < attack) {
    return t / Math.max(0.0005, attack);
  }
  const rel = (t - attack) / Math.max(0.0005, duration - attack);
  return Math.pow(0.001, rel);
}

function nextRand(state: { seed: number }): number {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return (state.seed / 0xffffffff) * 2 - 1;
}

function addTone(
  buf: Float32Array,
  startSec: number,
  durationSec: number,
  startFreq: number,
  endFreq: number,
  gainPeak: number,
  wave: OscWave = 'triangle',
): void {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const count = Math.max(1, Math.floor(durationSec * SAMPLE_RATE));
  let phase = 0;
  const safeEnd = Math.max(20, endFreq);
  const ratio = safeEnd / Math.max(20, startFreq);

  for (let i = 0; i < count; i += 1) {
    const idx = startIdx + i;
    if (idx >= buf.length) break;
    const t = i / SAMPLE_RATE;
    const u = i / count;
    const freq = startFreq * Math.pow(ratio, u);
    phase += freq / SAMPLE_RATE;
    buf[idx] += oscSample(wave, phase) * envelope(t, durationSec) * gainPeak;
  }
}

function addNoiseBurst(
  buf: Float32Array,
  startSec: number,
  durationSec: number,
  filterType: NoiseFilter,
  filterFreq: number,
  _q: number,
  gainPeak: number,
  seed: number,
): void {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const count = Math.max(1, Math.floor(durationSec * SAMPLE_RATE));
  const rng = { seed: seed >>> 0 || 1 };

  // Lightweight 1-pole / 2-stage filter matching tone color
  const alphaLp = Math.min(0.95, Math.max(0.02, (2 * Math.PI * filterFreq) / (SAMPLE_RATE + 2 * Math.PI * filterFreq)));
  const alphaHp = Math.min(0.98, Math.max(0.02, SAMPLE_RATE / (SAMPLE_RATE + 2 * Math.PI * filterFreq)));

  let lp1 = 0;
  let lp2 = 0;
  let hpPrevIn = 0;
  let hpPrevOut = 0;

  for (let i = 0; i < count; i += 1) {
    const idx = startIdx + i;
    if (idx >= buf.length) break;
    const white = nextRand(rng);
    let sample = white;
    if (filterType === 'lowpass') {
      lp1 += alphaLp * (white - lp1);
      sample = lp1;
    } else if (filterType === 'highpass') {
      hpPrevOut = alphaHp * (hpPrevOut + white - hpPrevIn);
      hpPrevIn = white;
      sample = hpPrevOut;
    } else {
      // bandpass: gentle cascade of highpass then lowpass around center frequency
      hpPrevOut = alphaHp * (hpPrevOut + white - hpPrevIn);
      hpPrevIn = white;
      lp1 += alphaLp * (hpPrevOut - lp1);
      lp2 += alphaLp * (lp1 - lp2);
      sample = lp2 * 1.65;
    }
    const t = i / SAMPLE_RATE;
    buf[idx] += sample * envelope(t, durationSec, 0.25) * gainPeak;
  }
}

export function renderCueSamples(id: SoundId): Float32Array {
  let lengthSec = 0.45;
  switch (id) {
    case 'victoryFanfare':
      lengthSec = 0.92;
      break;
    case 'wonderClaim':
      lengthSec = 0.68;
      break;
    case 'wonderStage':
      lengthSec = 0.72;
      break;
    case 'awardGain':
      lengthSec = 0.55;
      break;
    case 'fogReveal':
      lengthSec = 0.52;
      break;
    case 'diceRoll':
      lengthSec = 0.42;
      break;
    case 'tradeChime':
    case 'cardSteal':
      lengthSec = 0.46;
      break;
    case 'cannonRaid':
    case 'pirateMove':
    case 'goldClink':
    case 'robberMove':
      lengthSec = 0.36;
      break;
    case 'uiClick':
      lengthSec = 0.08;
      break;
    default:
      lengthSec = 0.28;
      break;
  }

  const buf = new Float32Array(Math.ceil(lengthSec * SAMPLE_RATE));

  switch (id) {
    case 'diceRoll': {
      const offsets = [0, 0.055, 0.115, 0.185, 0.265];
      offsets.forEach((offset, idx) => {
        const decay = 1 - idx * 0.14;
        addNoiseBurst(buf, offset, 0.035, 'bandpass', 1100 + idx * 160, 2.2, 0.28 * decay, 101 + idx * 37);
        addTone(buf, offset, 0.04, 240 - idx * 18, 95, 0.24 * decay, 'triangle');
      });
      break;
    }
    case 'placeSettlement': {
      addTone(buf, 0, 0.11, 175, 72, 0.38, 'triangle');
      addNoiseBurst(buf, 0, 0.03, 'lowpass', 700, 1.0, 0.18, 211);
      break;
    }
    case 'placeCity': {
      addTone(buf, 0, 0.14, 145, 58, 0.4, 'triangle');
      addTone(buf, 0.035, 0.14, 290, 140, 0.22, 'sine');
      addNoiseBurst(buf, 0, 0.04, 'lowpass', 650, 1.0, 0.2, 307);
      break;
    }
    case 'placeRoad': {
      addTone(buf, 0, 0.075, 250, 115, 0.3, 'triangle');
      addNoiseBurst(buf, 0, 0.022, 'bandpass', 950, 1.4, 0.14, 401);
      break;
    }
    case 'placeShip': {
      addTone(buf, 0, 0.11, 210, 120, 0.3, 'triangle');
      addNoiseBurst(buf, 0.02, 0.14, 'bandpass', 720, 0.9, 0.18, 503);
      break;
    }
    case 'moveShip': {
      addNoiseBurst(buf, 0, 0.16, 'bandpass', 620, 1.1, 0.18, 601);
      addTone(buf, 0.04, 0.12, 260, 195, 0.16, 'sine');
      break;
    }
    case 'pirateMove': {
      addTone(buf, 0, 0.24, 98, 52, 0.3, 'sawtooth');
      addNoiseBurst(buf, 0, 0.12, 'lowpass', 380, 1.4, 0.2, 701);
      break;
    }
    case 'fogReveal': {
      addNoiseBurst(buf, 0, 0.18, 'highpass', 1800, 0.7, 0.13, 809);
      addTone(buf, 0.03, 0.24, 392, 587.33, 0.22, 'sine');
      addTone(buf, 0.12, 0.3, 587.33, 783.99, 0.2, 'triangle');
      break;
    }
    case 'goldClink': {
      addTone(buf, 0, 0.18, 1318.5, 1318.5, 0.19, 'sine');
      addTone(buf, 0.055, 0.22, 1760, 1760, 0.17, 'triangle');
      break;
    }
    case 'cannonRaid': {
      addNoiseBurst(buf, 0, 0.22, 'lowpass', 280, 0.8, 0.38, 907);
      addTone(buf, 0, 0.28, 110, 34, 0.42, 'sine');
      break;
    }
    case 'wonderClaim': {
      addTone(buf, 0, 0.34, 293.66, 293.66, 0.24, 'triangle');
      addTone(buf, 0.09, 0.44, 440, 440, 0.22, 'triangle');
      addTone(buf, 0.18, 0.48, 587.33, 587.33, 0.16, 'sine');
      break;
    }
    case 'wonderStage': {
      addNoiseBurst(buf, 0, 0.08, 'lowpass', 360, 0.9, 0.20, 953);
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((freq, idx) => {
        addTone(buf, idx * 0.08, 0.36, freq, freq, 0.22, 'triangle');
      });
      break;
    }
    case 'cardRustle': {
      addNoiseBurst(buf, 0, 0.095, 'bandpass', 2400, 1.8, 0.22, 1009);
      addNoiseBurst(buf, 0.03, 0.07, 'highpass', 3200, 0.9, 0.12, 1103);
      break;
    }
    case 'cardSteal': {
      addNoiseBurst(buf, 0, 0.06, 'bandpass', 2600, 1.8, 0.18, 1201);
      addTone(buf, 0.02, 0.14, 659.25, 783.99, 0.24, 'triangle');
      addTone(buf, 0.11, 0.24, 987.77, 1046.5, 0.25, 'sine');
      break;
    }
    case 'tradeChime': {
      addTone(buf, 0, 0.26, 523.25, 523.25, 0.24, 'sine');
      addTone(buf, 0.07, 0.32, 659.25, 659.25, 0.24, 'sine');
      break;
    }
    case 'robberMove': {
      addTone(buf, 0, 0.22, 115, 48, 0.38, 'sine');
      addNoiseBurst(buf, 0, 0.08, 'lowpass', 340, 1.2, 0.22, 1301);
      break;
    }
    case 'awardGain': {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        addTone(buf, idx * 0.075, 0.28, freq, freq, 0.23, 'triangle');
      });
      break;
    }
    case 'victoryFanfare': {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        addTone(buf, idx * 0.09, 0.55, freq, freq, 0.24, 'triangle');
      });
      break;
    }
    case 'uiClick': {
      addTone(buf, 0, 0.028, 620, 310, 0.16, 'sine');
      break;
    }
  }

  // Soft limiter to prevent clipping
  for (let i = 0; i < buf.length; i += 1) {
    const s = buf[i];
    if (s > 0.92) buf[i] = 0.92;
    else if (s < -0.92) buf[i] = -0.92;
  }
  return buf;
}

export function encodeWavPcm16(samples: Float32Array, sampleRate = SAMPLE_RATE): ArrayBuffer {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  return buffer;
}

export function buildCueWavBuffer(id: SoundId): ArrayBuffer {
  return encodeWavPcm16(renderCueSamples(id), SAMPLE_RATE);
}
