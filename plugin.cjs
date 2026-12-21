const { Plugin, ItemView, Notice } = require("obsidian");
const TYPE = "voice-of-starship-view";
const minutes = [0, 1, 2, 4, 8, 16, 32];
const endings = ["FADE", "PULSE", "CRUNCH"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => String(n).padStart(2, "0");
class FocusView extends ItemView {
  constructor(leaf, owner) {
    super(leaf);
    this.owner = owner;
    this.s = owner.settings;
  }
  getViewType() {
    return TYPE;
  }
  getDisplayText() {
    return "Voice of the Starship";
  }
  getIcon() {
    return "audio-lines";
  }
  async onOpen() {
    this.closed = false;
    const root = this.contentEl;
    root.empty();
    root.addClass("vos-root");
    const add = (parent, tag, cls, text) => parent.createEl(tag, { cls, text });
    const button = (parent, text, fn) => {
      const el = add(parent, "button", "vos-btn", text);
      el.onclick = fn;
      return el;
    };
    const header = add(root, "div", "vos-header");
    add(header, "div", "vos-title", "VOICE OF THE STARSHIP");
    const credits = add(header, "div", "vos-credits");
    add(credits, "span", "", "428LAB");
    add(credits, "span", "", "powered by airwindows");
    const status = add(root, "div", "vos-status");
    this.dot = add(status, "span", "vos-dot");
    this.label = add(status, "span", "vos-state", "stopped");
    for (const [key, name, max, step, format] of [
      [
        "algorithm",
        "algorithm",
        16,
        1,
        (n) =>
          n +
          " · " +
          (n === 0
            ? "no body / high"
            : n <= 4
              ? "crunchies"
              : n <= 7
                ? "windy"
                : n <= 14
                  ? "smooth"
                  : "artifacted"),
      ],
      ["filter", "filter", 1, 0.001, (v) => v.toFixed(3)],
      ["volume", "volume", 1, 0.01, (v) => Math.round(v * 100) + "%"],
    ]) {
      const box = add(root, "label", "vos-control");
      const row = add(box, "div", "vos-row");
      add(row, "span", "", name);
      const val = add(row, "span", "vos-value", format(this.s[key]));
      const input = add(box, "input", "vos-slider");
      Object.assign(input, {
        type: "range",
        min: 0,
        max,
        step,
        value: this.s[key],
      });
      input.oninput = () => {
        const v = Number(input.value);
        val.textContent = format(v);
        this.s[key] = v;
        if (key === "volume") {
          if (this.master && !this.busy)
            this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.015);
        } else {
          this.voice?.[key](v);
          if (key === "filter") this.alt?.filter(v);
        }
        this.owner.saveSoon();
      };
    }
    const panel = add(root, "div", "vos-focus");
    const time = add(panel, "div", "vos-row");
    add(time, "span", "", "timer");
    time.appendChild(status);
    this.clock = add(time, "span", "vos-clock");
    this.choices = [];
    const choices = (key, values) => {
      const row = add(panel, "div", "vos-choices");
      for (const value of values) {
        const el = button(row, String(value).toLowerCase(), () => {
          this.s[key] = value;
          this.owner.saveSoon();
          this.paint();
        });
        this.choices.push({ el, key, value });
      }
    };
    choices("minutes", minutes);
    add(panel, "div", "vos-caption", "ending");
    choices("ending", endings);
    const transport = add(root, "div", "vos-transport");
    this.play = button(transport, "▶ start", () =>
      this.run(() => this.start()),
    );
    this.stopBtn = button(transport, "■ stop", () =>
      this.run(() => this.stop(0.25)),
    );
    this.action = button(root, "retake", () =>
      this.run(() => {
        if (!this.running) return this.start();
        if (this.ctx.currentTime >= this.until) return this.stop(3);
        this.resetTimer();
      }),
    );
    this.paint();
  }
  async run(fn) {
    if (this.busy || this.closed) return;
    this.busy = true;
    this.paint();
    try {
      await fn();
    } catch (err) {
      console.error("VOTS", err);
      await this.stop(0.05);
      if (!this.closed) new Notice("VOTS · " + err.message);
    } finally {
      this.busy = false;
      this.paint();
    }
  }
  async start() {
    if (this.closed) return;
    const ctx = (this.ctx = new AudioContext());
    const ready = ctx.resume();
    const url = URL.createObjectURL(
      new Blob([mixSource], { type: "text/javascript" }),
    );
    try {
      await Promise.all([ready, ctx.audioWorklet.addModule(url)]);
    } finally {
      URL.revokeObjectURL(url);
    }
    if (ctx !== this.ctx || this.closed) return;
    const mix = (this.mix = new AudioWorkletNode(ctx, "428lab-focus", {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    }));
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    mix.connect(this.master).connect(ctx.destination);
    const source = (params, index) => {
      const bus = ctx.createGain();
      bus.connect(mix, 0, index);
      return new VOTS({ ...params, volume: 1, context: ctx, destination: bus });
    };
    this.voice = source(this.s, 0);
    if (this.s.minutes && this.s.ending === "CRUNCH")
      this.alt = source({ algorithm: 3, filter: this.s.filter }, 1);
    await Promise.all([this.voice.start(), this.alt?.start()]);
    if (ctx !== this.ctx || this.closed) return;
    this.resetTimer();
    this.master.gain.setTargetAtTime(this.s.volume, ctx.currentTime, 0.025);
    this.running = true;
    if (this.s.minutes) this.timer = setInterval(() => this.paint(), 100);
  }
  resetTimer() {
    const ctx = this.ctx;
    this.until = this.s.minutes
      ? ctx.currentTime + 60 * this.s.minutes
      : Infinity;
    this.mix.port.postMessage({ mode: this.s.ending, until: this.until });
  }
  async stop(seconds) {
    clearInterval(this.timer);
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.master && ctx.state === "running") {
      const gain = this.master.gain;
      gain.cancelAndHoldAtTime(ctx.currentTime);
      gain.linearRampToValueAtTime(0, ctx.currentTime + seconds);
      await wait(1000 * seconds + 20);
    }
    if (this.ctx !== ctx) return;
    this.ctx = null;
    this.running = false;
    this.mix?.port.close();
    const cleanup = [this.voice?.dispose(), this.alt?.dispose()];
    this.voice = this.alt = this.master = this.mix = null;
    await Promise.allSettled(cleanup);
    if (ctx.state !== "closed") await ctx.close();
  }
  paint() {
    if (this.closed) return;
    const on = !!this.running;
    const t = on ? this.ctx.currentTime - this.until : -Infinity;
    const ended = t >= 0;
    const faded = ended && this.s.ending === "FADE" && t >= 15;
    this.label.textContent = faded ? "silent" : on ? "running" : "stopped";
    this.dot.classList.toggle("is-on", on && !faded);
    let brightness = 1;
    if (ended && this.s.ending === "PULSE") {
      const hz = 42 * Math.pow(Math.min(1, t / 120), 3);
      const depth =
        0.45 * Math.min(1, t / 15) * Math.max(0, Math.min(1, 2 - hz));
      brightness = 1 - depth * (1 - Math.cos((2 * Math.PI * hz * t) / 4));
    } else if (ended && this.s.ending === "FADE" && !faded)
      brightness = 0.5 + 0.5 * Math.cos((Math.PI * t) / 15);
    this.dot.style.setProperty("--vos-opacity", String(brightness));
    const left = on ? Math.max(0, Math.ceil(-t)) : this.s.minutes * 60;
    this.clock.textContent = this.s.minutes
      ? fmt(Math.floor(left / 60)) + ":" + fmt(left % 60)
      : "∞";
    this.play.disabled = on || this.busy;
    this.stopBtn.disabled = !on || this.busy;
    for (const { el, key, value } of this.choices) {
      el.disabled = on || this.busy || (key === "ending" && !this.s.minutes);
      el.setAttribute("aria-pressed", String(this.s[key] === value));
    }
    this.action.textContent = ended ? "take a break" : "retake";
    this.action.classList.toggle("is-break", ended);
    this.action.disabled = !!this.busy;
    if (
      ended &&
      (faded ||
        (this.s.ending === "CRUNCH" && t >= 15) ||
        (this.s.ending === "PULSE" && t >= 44))
    )
      clearInterval(this.timer);
    if (ended && t >= 15 && this.voice && this.s.ending !== "PULSE") {
      void this.voice.dispose();
      this.voice = null;
    }
  }
  async onClose() {
    this.closed = true;
    await this.stop(0.08);
  }
}
module.exports = class VoicePlugin extends Plugin {
  async onload() {
    this.settings = {
      volume: 0.25,
      filter: 0.5,
      algorithm: 0,
      minutes: 0,
      ending: "FADE",
      ...(await this.loadData()),
    };
    this.registerView(TYPE, (leaf) => new FocusView(leaf, this));
    this.addRibbonIcon("audio-lines", "Open focus panel", () =>
      this.openPanel(),
    );
    this.addCommand({
      id: "open-voice-of-starship",
      name: "Open focus panel",
      callback: () => this.openPanel(),
    });
  }
  saveSoon() {
    clearTimeout(this.saver);
    this.saver = setTimeout(() => {
      this.saver = null;
      void this.saveData(this.settings);
    }, 200);
  }
  async openPanel() {
    const w = this.app.workspace;
    let leaf = w.getLeavesOfType(TYPE)[0];
    if (!leaf) {
      leaf = w.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: TYPE, active: true });
    }
    await w.revealLeaf(leaf);
  }
  onunload() {
    if (this.saver) {
      clearTimeout(this.saver);
      void this.saveData(this.settings);
    }
    
  }
};

