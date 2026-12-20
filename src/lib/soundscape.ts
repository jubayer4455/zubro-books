export type SoundMode =
  | "off"
  | "rain"
  | "night"
  | "river"
  | "rain_storm"
  | "horror_eerie"
  | "river_boat"
  | "train_station"
  | "forest_night"
  | "city_night"
  | "warm_memory"
  | "night_quiet";

interface ActiveLayer {
  mode: SoundMode;
  gain: GainNode;
  nodes: AudioNode[];
  timers: number[];
}

/**
 * Pure Web Audio API organic multi-scene soundscape engine.
 * Supports smooth 1.6s crossfading between story moods (horror drone & creaks, rain + distant thunder,
 * river tide, distant night train clack, forest crickets, city hum, warm memory pad).
 */
class AmbientSoundController {
  private ctx: AudioContext | null = null;
  private activeLayer: ActiveLayer | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private currentMode: SoundMode = "off";
  private targetVolume = 0.14;

  public getMode(): SoundMode {
    return this.currentMode;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx || this.ctx.state === "closed") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createBrownNoiseBuffer(this.ctx, 5);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createBrownNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.032 * white) / 1.032;
      lastOut = output[i];
      output[i] *= 2.5;
    }
    return buffer;
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.65;
    }
    return buffer;
  }

  private teardownLayer(layer: ActiveLayer, fadeSeconds = 1.4) {
    for (const id of layer.timers) {
      window.clearInterval(id);
      window.clearTimeout(id);
    }
    layer.timers = [];
    const ctx = this.ctx;
    if (ctx && ctx.state !== "closed") {
      try {
        const now = ctx.currentTime;
        layer.gain.gain.cancelScheduledValues(now);
        layer.gain.gain.setValueAtTime(
          Math.max(0.0001, layer.gain.gain.value),
          now
        );
        layer.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSeconds);
      } catch {}
    }
    window.setTimeout(() => {
      for (const n of layer.nodes) {
        try {
          if ("stop" in n && typeof (n as OscillatorNode).stop === "function") {
            (n as OscillatorNode).stop();
          }
          n.disconnect();
        } catch {}
      }
      try {
        layer.gain.disconnect();
      } catch {}
    }, fadeSeconds * 1000 + 250);
  }

  public setVolume(volume: number) {
    const clamped = Math.max(0.01, Math.min(0.42, volume));
    this.targetVolume = clamped;
    if (this.ctx && this.activeLayer && this.ctx.state !== "closed") {
      try {
        const now = this.ctx.currentTime;
        this.activeLayer.gain.gain.cancelScheduledValues(now);
        this.activeLayer.gain.gain.linearRampToValueAtTime(clamped, now + 0.45);
      } catch {}
    }
  }

  public stop() {
    this.currentMode = "off";
    if (this.activeLayer) {
      const old = this.activeLayer;
      this.activeLayer = null;
      this.teardownLayer(old, 0.7);
    }
  }

  private normalizeMode(mode: SoundMode): SoundMode {
    if (mode === "rain") return "rain_storm";
    if (mode === "night") return "forest_night";
    if (mode === "river") return "river_boat";
    return mode;
  }

  /**
   * Smoothly crossfades to the requested story mood without restarting if already playing.
   */
  public play(mode: SoundMode, volume?: number) {
    if (typeof volume === "number") {
      this.targetVolume = Math.max(0.01, Math.min(0.42, volume));
    }
    if (mode === "off") {
      this.stop();
      return;
    }

    const normalized = this.normalizeMode(mode);
    if (this.activeLayer && this.activeLayer.mode === normalized) {
      this.setVolume(this.targetVolume);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    // Gracefully crossfade out previous scene
    if (this.activeLayer) {
      this.teardownLayer(this.activeLayer, 1.6);
      this.activeLayer = null;
    }

    const master = ctx.createGain();
    const now = ctx.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(this.targetVolume, now + 1.6);
    master.connect(ctx.destination);

    const nodes: AudioNode[] = [];
    const timers: number[] = [];

    const startBrownLoop = (
      type: BiquadFilterType,
      freq: number,
      Q = 0.7,
      gainVal = 1.0
    ) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = Q;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
      nodes.push(src, filter, g);
      return { src, filter, g };
    };

    if (normalized === "rain_storm") {
      // Soft steady rain bed + gentle roof patter
      startBrownLoop("bandpass", 690, 0.48, 0.85);
      const bright = ctx.createBufferSource();
      bright.buffer = this.createWhiteNoiseBuffer(ctx, 3);
      bright.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const bGain = ctx.createGain();
      bGain.gain.value = 0.14;
      bright.connect(hp);
      hp.connect(bGain);
      bGain.connect(master);
      bright.start();
      nodes.push(bright, hp, bGain);

      // Occasional distant soft rolling thunder
      const triggerThunder = () => {
        if (!this.ctx || this.ctx.state !== "running" || this.currentMode !== "rain_storm") {
          return;
        }
        const t = this.ctx.currentTime;
        const rumble = this.ctx.createBufferSource();
        rumble.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(110, t);
        lp.frequency.linearRampToValueAtTime(55, t + 3.2);
        const rg = this.ctx.createGain();
        rg.gain.setValueAtTime(0.0001, t);
        rg.gain.linearRampToValueAtTime(0.95, t + 0.35);
        rg.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
        rumble.connect(lp);
        lp.connect(rg);
        rg.connect(master);
        rumble.start(t);
        rumble.stop(t + 3.8);
      };
      timers.push(
        window.setInterval(() => {
          if (Math.random() < 0.55) triggerThunder();
        }, 11500)
      );
      timers.push(window.setTimeout(triggerThunder, 2600));
    } else if (normalized === "horror_eerie") {
      // Haunting minor-second low drone + cold whistling wind
      const droneA = ctx.createOscillator();
      const droneB = ctx.createOscillator();
      droneA.type = "sawtooth";
      droneB.type = "triangle";
      droneA.frequency.value = 55; // A1
      droneB.frequency.value = 58.27; // Bb1 eerie slow beating
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 145;
      const dg = ctx.createGain();
      dg.gain.value = 0.24;
      droneA.connect(lp);
      droneB.connect(lp);
      lp.connect(dg);
      dg.connect(master);
      droneA.start();
      droneB.start();
      nodes.push(droneA, droneB, lp, dg);

      // Hollow cold wind sweep
      const wind = startBrownLoop("bandpass", 310, 2.2, 0.52);
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.085;
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(wind.filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);

      // Rare eerie distant creak / chime shimmer
      timers.push(
        window.setInterval(() => {
          if (!this.ctx || this.ctx.state !== "running" || this.currentMode !== "horror_eerie") {
            return;
          }
          if (Math.random() > 0.55) return;
          const t = this.ctx.currentTime;
          const o = this.ctx.createOscillator();
          const og = this.ctx.createGain();
          o.type = "sine";
          const startFreq = 260 + Math.random() * 190;
          o.frequency.setValueAtTime(startFreq, t);
          o.frequency.exponentialRampToValueAtTime(startFreq * 0.72, t + 1.4);
          og.gain.setValueAtTime(0.0001, t);
          og.gain.linearRampToValueAtTime(0.055, t + 0.3);
          og.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
          o.connect(og);
          og.connect(master);
          o.start(t);
          o.stop(t + 1.6);
        }, 7200)
      );
    } else if (normalized === "river_boat") {
      // Slow rhythmic river tide lapping
      const water = startBrownLoop("lowpass", 320, 0.7, 0.9);
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 175;
      lfo.connect(lfoGain);
      lfoGain.connect(water.filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);
    } else if (normalized === "train_station") {
      // Night station air + distant rhythmic rail clack-clack
      startBrownLoop("lowpass", 210, 0.7, 0.65);
      timers.push(
        window.setInterval(() => {
          if (!this.ctx || this.ctx.state !== "running" || this.currentMode !== "train_station") {
            return;
          }
          const t = this.ctx.currentTime;
          [0, 0.16, 0.56, 0.72].forEach((offset, idx) => {
            const click = this.ctx!.createBufferSource();
            click.buffer = this.noiseBuffer;
            const bp = this.ctx!.createBiquadFilter();
            bp.type = "bandpass";
            bp.frequency.value = idx % 2 === 0 ? 190 : 145;
            bp.Q.value = 2.0;
            const cg = this.ctx!.createGain();
            cg.gain.setValueAtTime(0.0001, t + offset);
            cg.gain.linearRampToValueAtTime(0.45, t + offset + 0.02);
            cg.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.11);
            click.connect(bp);
            bp.connect(cg);
            cg.connect(master);
            click.start(t + offset);
            click.stop(t + offset + 0.13);
          });
        }, 1650)
      );
    } else if (normalized === "forest_night") {
      // Night breeze + organic crickets
      startBrownLoop("lowpass", 240, 0.6, 0.58);
      timers.push(
        window.setInterval(() => {
          if (!this.ctx || this.ctx.state !== "running" || this.currentMode !== "forest_night") {
            return;
          }
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const tg = this.ctx.createGain();
          osc.type = "sine";
          const pitch = 2400 + Math.random() * 650;
          osc.frequency.setValueAtTime(pitch, t);
          tg.gain.setValueAtTime(0.0001, t);
          tg.gain.linearRampToValueAtTime(0.018, t + 0.02);
          tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
          osc.connect(tg);
          tg.connect(master);
          osc.start(t);
          osc.stop(t + 0.1);
        }, 850)
      );
    } else if (normalized === "city_night") {
      // Soft muffled nocturnal city ambience
      startBrownLoop("lowpass", 175, 0.6, 0.8);
      startBrownLoop("bandpass", 420, 1.2, 0.12);
    } else if (normalized === "warm_memory") {
      // Tender literary warm harmonic pad (A minor / fifth shimmer)
      startBrownLoop("lowpass", 190, 0.5, 0.28);
      [110, 164.81, 220].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.09 : 0.045;
        osc.connect(g);
        g.connect(master);
        osc.start();
        nodes.push(osc, g);
      });
    } else {
      // night_quiet
      startBrownLoop("lowpass", 210, 0.6, 0.45);
    }

    this.currentMode = normalized;
    this.activeLayer = { mode: normalized, gain: master, nodes, timers };
  }
}

export const soundscape = new AmbientSoundController();
