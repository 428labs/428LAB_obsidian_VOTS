// The audio clock drives both the deadline and the phase of the ending.
class FocusMix extends AudioWorkletProcessor {
  constructor() {
    super();
    this.until = Infinity;
    this.phase = 0;
    this.port.onmessage = ({ data }) => {
      this.until = data.until;
      this.mode = data.mode;
      this.phase = 0;
    };
  }
  process(inputs, [out]) {
    const [a, b] = inputs;
    const elapsed = currentTime - this.until;
    for (let i = 0; i < out[0].length; i++) {
      let x = 1,
        y = 0;
      const t = elapsed + i / sampleRate;
      if (t >= 0) {
        if (this.mode === "FADE")
          x = t >= 15 ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * t) / 15);
        if (this.mode === "PULSE") {
          const hz = 42 * Math.pow(Math.min(1, t / 120), 3);
          this.phase = (this.phase + hz / sampleRate) % 1;
          x =
            1 -
            0.45 *
              Math.min(1, t / 15) *
              (1 - Math.cos(2 * Math.PI * this.phase));
        }
        if (this.mode === "CRUNCH") {
          const angle = Math.PI * 0.5 * Math.min(1, t / 15);
          x = Math.cos(angle);
          y = Math.sin(angle);
        }
      }
      for (let c = 0; c < out.length; c++)
        out[c][i] = (a[c]?.[i] ?? 0) * x + (b[c]?.[i] ?? 0) * y;
    }
    return true;
  }
}
registerProcessor("428lab-focus", FocusMix);
