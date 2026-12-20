import type { SfxType } from "./radio";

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
 * Pure Web Audio API organic soundscape + one-shot story SFX + warm FM vocal mastering engine.
 * Zero external MP3 dependencies, instant 0ms triggering, smooth 1.6s scene crossfades.
 */
class AmbientSoundController {
  private ctx: AudioContext | null = null;
  private activeLayer: ActiveLayer | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private whiteBuffer: AudioBuffer | null = null;
  private currentMode: SoundMode = "off";
  private targetVolume = 0.14;
  private masteredElements = new WeakSet<HTMLMediaElement>();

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
      this.whiteBuffer = this.createWhiteNoiseBuffer(this.ctx, 3);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Routes the TTS <audio> element through a warm late-night FM radio mastering chain:
   * - slight chest warmth (+1.8 dB low-shelf @ 175 Hz)
   * - gentle digital harshness roll-off (lowpass @ 7.8 kHz)
   * - subtle broadcast compressor glue
   * - barely-there warm room reflection so voice feels physically present instead of dry AI!
   */
  public connectVoiceMastering(audioEl: HTMLMediaElement) {
    if (this.masteredElements.has(audioEl)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const src = ctx.createMediaElementSource(audioEl);
      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = "lowshelf";
      lowShelf.frequency.value = 175;
      lowShelf.gain.value = 1.8;

      const presence = ctx.createBiquadFilter();
      presence.type = "peaking";
      presence.frequency.value = 3200;
      presence.Q.value = 1.1;
      presence.gain.value = -1.1; // smooths metallic AI sibilance

      const warmthLp = ctx.createBiquadFilter();
      warmthLp.type = "lowpass";
      warmthLp.frequency.value = 7800;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 18;
      comp.ratio.value = 2.6;
      comp.attack.value = 0.012;
      comp.release.value = 0.16;

      // Subtle warm room impulse for human intimacy
      const reverb = ctx.createConvolver();
      const irLen = Math.floor(ctx.sampleRate * 0.42);
      const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = irBuf.getChannelData(ch);
        for (let i = 0; i < irLen; i++) {
          const decay = Math.pow(1 - i / irLen, 3.2);
          d[i] = (Math.random() * 2 - 1) * decay * 0.4;
        }
      }
      reverb.buffer = irBuf;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.94;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.085;

      src.connect(lowShelf);
      lowShelf.connect(presence);
      presence.connect(warmthLp);
      warmthLp.connect(comp);

      comp.connect(dryGain);
      dryGain.connect(ctx.destination);

      comp.connect(reverb);
      reverb.connect(wetGain);
      wetGain.connect(ctx.destination);

      this.masteredElements.add(audioEl);
    } catch {}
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

  /**
   * Fires a subtle, cinema-grade one-shot story event sound effect synced to the spoken scene!
   */
  public playOneShotSfx(sfx: SfxType, volume = 0.24) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.whiteBuffer) return;

    const now = ctx.currentTime + 0.05;
    const out = ctx.createGain();
    out.gain.value = Math.max(0.05, Math.min(0.45, volume));
    out.connect(ctx.destination);

    if (sfx === "door_knock") {
      // Three realistic muffled wooden knocks
      [0, 0.28, 0.56].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(140 - idx * 6, now + offset);
        osc.frequency.exponentialRampToValueAtTime(52, now + offset + 0.08);
        og.gain.setValueAtTime(0.0001, now + offset);
        og.gain.linearRampToValueAtTime(0.95, now + offset + 0.008);
        og.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
        osc.connect(og);
        og.connect(out);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
    } else if (sfx === "door_creak") {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const og = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.linearRampToValueAtTime(295, now + 0.35);
      osc.frequency.linearRampToValueAtTime(165, now + 1.0);
      bp.type = "bandpass";
      bp.frequency.value = 520;
      bp.Q.value = 5.2;
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.28, now + 0.12);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      osc.connect(bp);
      bp.connect(og);
      og.connect(out);
      osc.start(now);
      osc.stop(now + 1.2);
    } else if (sfx === "thunder_clap") {
      const crack = ctx.createBufferSource();
      crack.buffer = this.whiteBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(85, now + 2.4);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.linearRampToValueAtTime(0.9, now + 0.04);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      crack.connect(bp);
      bp.connect(cg);
      cg.connect(out);
      crack.start(now);
      crack.stop(now + 3.3);
    } else if (sfx === "footsteps") {
      [0, 0.58, 1.16, 1.78].forEach((offset, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 260 + (idx % 2) * 45;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.linearRampToValueAtTime(0.8 - idx * 0.12, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
        src.connect(lp);
        lp.connect(g);
        g.connect(out);
        src.start(now + offset);
        src.stop(now + offset + 0.2);
      });
    } else if (sfx === "phone_ring") {
      [0, 0.95].forEach((offset) => {
        [440, 480].forEach((freq) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq;
          g.gain.setValueAtTime(0.0001, now + offset);
          g.gain.linearRampToValueAtTime(0.16, now + offset + 0.02);
          g.gain.setValueAtTime(0.16, now + offset + 0.42);
          g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.48);
          osc.connect(g);
          g.connect(out);
          osc.start(now + offset);
          osc.stop(now + offset + 0.5);
        });
      });
    } else if (sfx === "radio_static") {
      const src = ctx.createBufferSource();
      src.buffer = this.whiteBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1250, now);
      bp.frequency.linearRampToValueAtTime(2400, now + 0.35);
      bp.frequency.linearRampToValueAtTime(980, now + 0.85);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.95);
    } else if (sfx === "bell_chime") {
      [523.25, 1046.5, 1568].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.24 / (idx + 1), now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4 - idx * 0.4);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 2.5);
      });
    } else if (sfx === "heartbeat") {
      [0, 0.24, 1.0, 1.24].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(idx % 2 === 0 ? 74 : 62, now + offset);
        osc.frequency.exponentialRampToValueAtTime(36, now + offset + 0.14);
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.linearRampToValueAtTime(idx % 2 === 0 ? 0.72 : 0.48, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
        osc.connect(g);
        g.connect(out);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      });
    } else if (sfx === "page_turn") {
      const src = ctx.createBufferSource();
      src.buffer = this.whiteBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2100, now);
      bp.frequency.exponentialRampToValueAtTime(1100, now + 0.25);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.32);
    } else if (sfx === "wind_gust") {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(180, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.9);
      bp.frequency.exponentialRampToValueAtTime(190, now + 2.2);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.68, now + 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 2.5);
    }

    window.setTimeout(() => {
      try {
        out.disconnect();
      } catch {}
    }, 4000);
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
      startBrownLoop("bandpass", 690, 0.48, 0.85);
      const bright = ctx.createBufferSource();
      bright.buffer = this.whiteBuffer;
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
          if (Math.random() < 0.5) triggerThunder();
        }, 12500)
      );
      timers.push(window.setTimeout(triggerThunder, 3200));
    } else if (normalized === "horror_eerie") {
      const droneA = ctx.createOscillator();
      const droneB = ctx.createOscillator();
      droneA.type = "sawtooth";
      droneB.type = "triangle";
      droneA.frequency.value = 55;
      droneB.frequency.value = 58.27;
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

      const wind = startBrownLoop("bandpass", 310, 2.2, 0.52);
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.085;
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(wind.filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);

      timers.push(
        window.setInterval(() => {
          if (!this.ctx || this.ctx.state !== "running" || this.currentMode !== "horror_eerie") {
            return;
          }
          if (Math.random() > 0.52) return;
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
          osc.frequency.setValueAtTime(2400 + Math.random() * 650, t);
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
      startBrownLoop("lowpass", 175, 0.6, 0.8);
      startBrownLoop("bandpass", 420, 1.2, 0.12);
    } else if (normalized === "warm_memory") {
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
      startBrownLoop("lowpass", 210, 0.6, 0.45);
    }

    this.currentMode = normalized;
    this.activeLayer = { mode: normalized, gain: master, nodes, timers };
  }
}

export const soundscape = new AmbientSoundController();
