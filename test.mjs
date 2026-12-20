import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
let Mix;
const scope = {
  AudioWorkletProcessor: class {
    port = {};
  },
  registerProcessor: (_, c) => (Mix = c),
  currentTime: 0,
  sampleRate: 48000,
};
vm.runInNewContext(fs.readFileSync("focus.js", "utf8"), scope);
const a = new Float32Array(128).fill(1),
  b = new Float32Array(128).fill(0.25),
  out = new Float32Array(128);
for (const mode of ["FADE", "CRUNCH", "PULSE"]) {
  const m = new Mix();
  m.port.onmessage({ data: { mode, until: 60 } });
  function run(t) {
    scope.currentTime = t;
    m.process([[a], [b]], [[out]]);
    return out[0];
  }
  assert.equal(run(59), 1);
  assert.equal(run(60), 1);
  if (mode === "FADE") {
    assert.equal(run(67.5), 0.5);
    assert.equal(run(75), 0);
  }
  if (mode === "CRUNCH") {
    assert.ok(Math.abs(run(67.5) - 1.25 / Math.sqrt(2)) < 0.00001);
    assert.equal(run(75), 0.25);
  }
  if (mode === "PULSE") {
    for (const time of [60, 75, 120, 180, 360]) {
      const p = m.phase;
      run(time);
      const actual = (((m.phase - p + 1) % 1) * 48000) / 128;
      const target = 42 * Math.min(1, (time - 60) / 120) ** 3;
      assert.ok(Math.abs(actual - target) < 0.004);
      assert.ok(out.every((v) => v >= 0.099 && v <= 1));
    }
  }
  console.log(mode, "pass");
}
