import { vibrateDevice } from './nativeBridge';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Alarm nyaring kombinasi bel stadion + peluit panjang + getar untuk penanda waktu main habis.
 */
export function playTimeUpAlarm(): void {
  vibrateDevice(450);
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 3 beep buzzer keras + peluit akhir
  [0, 0.32, 0.64].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now + offset);
    osc.frequency.setValueAtTime(1180, now + offset + 0.11);
    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(0.24, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.26);
  });

  // Referee whistle trill at the end
  const wStart = now + 0.98;
  const wDur = 0.55;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(2800, wStart);
  lfo.frequency.setValueAtTime(38, wStart);
  lfoGain.gain.setValueAtTime(95, wStart);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  gain.gain.setValueAtTime(0.001, wStart);
  gain.gain.linearRampToValueAtTime(0.26, wStart + 0.04);
  gain.gain.setValueAtTime(0.24, wStart + wDur - 0.06);
  gain.gain.exponentialRampToValueAtTime(0.001, wStart + wDur);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(wStart);
  lfo.start(wStart);
  osc.stop(wStart + wDur + 0.02);
  lfo.stop(wStart + wDur + 0.02);
}

export function playSoftTickBeep(): void {
  vibrateDevice(40);
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(740, now);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}
