export type GameSound = "jump" | "collect" | "place" | "break";

export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private glideGain: GainNode | null = null;
  private muted = false;
  private ambientStarted = false;
  private gliding = false;

  async enable(): Promise<void> {
    if (typeof window === "undefined" || !("AudioContext" in window)) return;
    try {
      this.context ??= new window.AudioContext();
      if (!this.master) {
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.context.destination);
        this.startAmbient();
      }
      if (this.context.state !== "running") await this.context.resume();
    } catch {
      // Sound is optional; the game remains playable when audio is unavailable.
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.context || !this.master) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.context.currentTime, 0.035);
  }

  get isMuted(): boolean {
    return this.muted;
  }

  play(sound: GameSound): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master || context.state !== "running" || this.muted) return;

    if (sound === "collect") {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        this.tone(frequency, frequency * 1.12, 0.2, "sine", 0.095, index * 0.065);
      });
      return;
    }

    if (sound === "jump") {
      this.tone(190, 330, 0.14, "triangle", 0.075);
    } else if (sound === "place") {
      this.tone(410, 275, 0.085, "triangle", 0.045);
    } else {
      this.tone(170, 82, 0.11, "sine", 0.055);
    }
  }

  setGliding(gliding: boolean): void {
    if (this.gliding === gliding) return;
    this.gliding = gliding;
    if (!this.context || !this.glideGain || this.muted) return;
    this.glideGain.gain.setTargetAtTime(gliding ? 0.035 : 0.0001, this.context.currentTime, 0.16);
  }

  private tone(
    startFrequency: number,
    endFrequency: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master) return;

    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFrequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.025);
  }

  private startAmbient(): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master || this.ambientStarted) return;
    this.ambientStarted = true;

    const sampleRate = context.sampleRate;
    const noiseBuffer = context.createBuffer(1, sampleRate * 2, sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) {
      channel[index] = (Math.random() * 2 - 1) * 0.12;
    }

    const wind = context.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 430;
    const windGain = context.createGain();
    windGain.gain.value = 0.018;
    wind.connect(filter);
    filter.connect(windGain);
    windGain.connect(master);
    wind.start();

    const drone = context.createOscillator();
    const droneGain = context.createGain();
    drone.type = "sine";
    drone.frequency.value = 174.61;
    droneGain.gain.value = 0.0045;
    drone.connect(droneGain);
    droneGain.connect(master);
    drone.start();

    this.glideGain = context.createGain();
    this.glideGain.gain.value = 0.0001;
    filter.connect(this.glideGain);
    this.glideGain.connect(master);
  }
}
