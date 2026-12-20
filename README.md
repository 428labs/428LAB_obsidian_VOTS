# Voice of the Starship

Generate ambient noise while you write in Obsidian. Pick a texture, adjust the filter and let it run continuously, or choose how a timed session ends. Everything runs locally.

[428LAB](https://428lab.fun) · Audio adapted from [Airwindows](https://github.com/airwindows/airwindows) · MIT

<img src="images/focus.png" width="300" alt="One minute focus session with smooth noise"> <img src="images/ending.png" width="300" alt="Retake or take a break after the timer expires">

*Panel previews in a dark browser test theme. Your Obsidian theme controls the typography and colors.*

## Start a session

1. Open **Voice of the Starship → Open focus panel** in the command palette or use the audio icon in the ribbon.
2. Start with low volume. Adjust **Filter** and **Algorithm** to taste.
3. Choose **0** for continuous playback or **1, 2, 4, 8, 16, 32** minutes for a timed session. Select an ending before pressing **Start**.
4. Adjust the sound as you work. **Stop** ends playback early.

| Algorithm | Texture |
| --- | --- |
| 0 | High, little body |
| 1–4 | Crunchies, high to low |
| 5–7 | Windy |
| 8–14 | Smooth |
| 15–16 | Artifacted |

## When time runs out

- **Fade** eases into silence over 15 seconds.
- **Pulse** gradually increases amplitude modulation from 0 to 42 Hz over two minutes and holds there. The indicator follows slow pulses and becomes steady at 2 Hz.
- **Crunch** crossfades to algorithm 3 over 15 seconds with the same filter.

**Retake** repeats your session. **Take a break** fades out over three seconds without starting another timer.

The timer follows audio playback. If your device suspends audio, the countdown can pause too. Closing the panel stops the generator.

## Install from GitHub

Download **main.js**, **manifest.json** and **styles.css** from the [latest release](https://github.com/428labs/428LAB_obsidian_VOTS/releases/latest). Place all three in the folder `.obsidian/plugins/voice-of-starship/` inside your vault. Reload Obsidian and enable Voice of the Starship in Community plugins.

Requires AudioWorklet and WebAssembly. Android and iOS device testing is pending. Please include your OS, Obsidian version and steps to reproduce when [reporting issues](https://github.com/428labs/428LAB_obsidian_VOTS/issues).

## Privacy and source

No network requests, telemetry or note access. Controls are saved through the Obsidian plugin settings API. The audio engine runs in an AudioWorklet. The compiled WebAssembly and worklet sources are bundled in main.js.

## Build from source

Use Zig 0.13.0 and Node.js 22 or newer. From the repository root run the following in a POSIX shell or Git Bash.

```sh
zig c++ -target wasm32-freestanding -O3 -s -fwrapv -nostdlib -Wl,--no-entry -Wl,--export=render -Wl,--export=init -Wl,--export-memory engine/vots.cpp -o engine/vots.wasm
node build.mjs
node test.mjs
```

The three release files appear in `dist/`. The tests cover the focus mixer and all three endings.

## Credits

The sound generator adapts VoiceOfTheStarship by Chris Johnson (Airwindows). The C++ port is in [engine/vots.cpp](engine/vots.cpp). The plugin interface and focus controls are by 428LAB. See [LICENSE](LICENSE) for the MIT terms and copyright notices.
