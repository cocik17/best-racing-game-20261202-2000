// All sound is synthesised with WebAudio: engine hum, tyre skid, the
// countdown beeps, lap chimes and the finish fanfare. No audio files.
export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidGain = null;
    this.muted = false;
    this.started = false;
  }

  // Called from the first user gesture; browsers need one before audio.
  ensure() {
    if (this.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineOsc2.frequency.value = 28;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      this.engineOsc2.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();

      const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const skidFilter = this.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 850;
      skidFilter.Q.value = 1.2;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      noise.connect(skidFilter);
      skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.master);
      noise.start();
      this.started = true;
    } catch {
      this.started = false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  // Called every frame while racing: engine pitch follows speed, skid
  // gain follows how hard the tyres are sliding.
  update(speed, topSpeed, drifting, offTrack, racing) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const ratio = Math.max(0, Math.min(1, Math.abs(speed) / topSpeed));
    const engineOn = racing && Math.abs(speed) > 4;
    this.engineGain.gain.setTargetAtTime(engineOn ? 0.045 + ratio * 0.05 : 0, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(58 + ratio * 210, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(29 + ratio * 105, t, 0.06);
    const skid = drifting || (offTrack && Math.abs(speed) > 120) ? 0.09 : 0;
    this.skidGain.gain.setTargetAtTime(skid, t, 0.05);
  }

  beep(freq, seconds, when = 0) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  countdownBeep(light) {
    this.beep(light < 3 ? 880 : 1318, light < 3 ? 0.14 : 0.4);
  }

  lapChime() {
    this.beep(1046, 0.12);
    this.beep(1318, 0.18, 0.12);
  }

  finishFanfare() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((freq, i) => this.beep(freq, 0.22, i * 0.13));
  }

  scrape() {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}
