// Motor de áudio procedural ASMR via Web Audio API (zero arquivos externos)
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.haptics = true;
      this.noiseBuffer = null;
      this.pourNodes = null;
      this.isPouringSound = false;
    }

    setEnabled(on) {
      this.enabled = Boolean(on);
      if (!this.enabled) this.stopPour();
    }

    setHaptics(on) {
      this.haptics = Boolean(on);
    }

    vibrate(pattern, nativeKind = 'LIGHT') {
      if (!this.haptics) return;
      if (AB.native) {
        if (nativeKind === 'SUCCESS' || nativeKind === 'ERROR' || nativeKind === 'WARNING') {
          if (AB.native.hapticNotification(nativeKind)) return;
        } else if (AB.native.hapticImpact(nativeKind)) {
          return;
        }
      }
      try {
        if (navigator.vibrate) navigator.vibrate(pattern);
      } catch {
        // Sem suporte
      }
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const length = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    startPour(isFizzy = false) {
      const ctx = this.ensureContext();
      if (!ctx || this.isPouringSound) return;

      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const cavityFilter = ctx.createBiquadFilter();
      cavityFilter.type = 'bandpass';
      cavityFilter.frequency.setValueAtTime(340, now);
      cavityFilter.Q.setValueAtTime(5.2, now);

      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.setValueAtTime(980, now);
      waterFilter.Q.setValueAtTime(1.4, now);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(11.5, now);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(65, now);
      lfo.connect(lfoGain);
      lfoGain.connect(cavityFilter.frequency);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.exponentialRampToValueAtTime(0.24, now + 0.08);

      const cavityGain = ctx.createGain();
      cavityGain.gain.setValueAtTime(0.75, now);

      const waterGain = ctx.createGain();
      waterGain.gain.setValueAtTime(0.32, now);

      src.connect(cavityFilter);
      cavityFilter.connect(cavityGain);
      cavityGain.connect(masterGain);

      src.connect(waterFilter);
      waterFilter.connect(waterGain);
      waterGain.connect(masterGain);

      if (isFizzy) {
        const fizzFilter = ctx.createBiquadFilter();
        fizzFilter.type = 'highpass';
        fizzFilter.frequency.setValueAtTime(4200, now);
        const fizzGain = ctx.createGain();
        fizzGain.gain.setValueAtTime(0.09, now);
        src.connect(fizzFilter);
        fizzFilter.connect(fizzGain);
        fizzGain.connect(masterGain);
      }

      masterGain.connect(ctx.destination);
      src.start(now);
      lfo.start(now);

      this.pourNodes = { src, lfo, cavityFilter, waterFilter, masterGain, lfoGain };
      this.isPouringSound = true;
    }

    updatePour(fillU, flowIntensity = 1) {
      if (!this.isPouringSound || !this.pourNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1.08, fillU));
      const targetFreq = 310 * Math.pow(5.2, clamped);
      this.pourNodes.cavityFilter.frequency.setTargetAtTime(targetFreq, now, 0.035);
      this.pourNodes.waterFilter.frequency.setTargetAtTime(750 + clamped * 1450, now, 0.04);
      this.pourNodes.masterGain.gain.setTargetAtTime(0.16 + 0.10 * flowIntensity, now, 0.04);
    }

    stopPour() {
      if (!this.isPouringSound || !this.pourNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const nodes = this.pourNodes;
      this.pourNodes = null;
      this.isPouringSound = false;
      try {
        nodes.masterGain.gain.cancelScheduledValues(now);
        nodes.masterGain.gain.setValueAtTime(Math.max(0.001, nodes.masterGain.gain.value), now);
        nodes.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        setTimeout(() => {
          try {
            nodes.src.stop();
            nodes.lfo.stop();
            nodes.masterGain.disconnect();
          } catch {
            // Já encerrado
          }
        }, 120);
      } catch {
        // Ignora
      }
    }

    playFizz(duration = 0.7) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4800, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(hp);
      hp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.05);
    }

    playIceClink() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [2450 + Math.random() * 450, 3900 + Math.random() * 550];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(idx === 0 ? 0.055 : 0.03, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      });
    }

    playDrop() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.065);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playSuccess(tierKey, streak = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const semitoneShift = Math.min(10, Math.max(0, streak - 1));
      const mult = Math.pow(2, semitoneShift / 12);

      let notes = [523.25, 659.25];
      if (tierKey === 'great') notes = [523.25, 659.25, 783.99];
      if (tierKey === 'perfect') notes = [523.25, 659.25, 783.99, 1046.5];
      if (tierKey === 'godlike') notes = [587.33, 739.99, 880, 1174.66, 1479.98];

      notes.forEach((baseFreq, i) => {
        const start = now + i * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = tierKey === 'godlike' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(baseFreq * mult, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.14, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.45);
      });

      if (tierKey === 'godlike' || tierKey === 'perfect') {
        this.vibrate([18, 30, 28]);
      } else {
        this.vibrate(14);
      }
    }

    playOverflow() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(320, now + 0.45);
      bp.Q.setValueAtTime(1.2, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.5);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.32);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);

      this.vibrate([40, 35, 60]);
    }

    playMiss() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [340, 255];
      freqs.forEach((f, i) => {
        const start = now + i * 0.09;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, start);
        g.gain.setValueAtTime(0.12, start);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.24);
      });
      this.vibrate([30, 30, 30]);
    }

    playHeal() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const start = now + i * 0.07;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, start);
        g.gain.setValueAtTime(0.12, start);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    }

    playClick() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }

  AB.sound = new SoundEngine();
})();
