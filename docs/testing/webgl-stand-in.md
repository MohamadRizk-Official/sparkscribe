# A stand-in WebGL context

`src/electric/sound-wave.js` draws the page background with plain WebGL. Node has no GPU, so
`tests/sound-wave-mount-test.mjs` hands `mountSoundWave` a **stand-in** context and checks what the code *asks for*, not what it would look like.

## What the stand-in is
A `Proxy` (`fakeGl()` in the test) that answers every method with an empty object, so the setup calls (`createShader`, `compileShader`, `createBuffer`, `bufferData`, `enable`, `blendFunc`, …) all succeed and do nothing. Three things are recorded or decided:

| member | behaviour | why |
|---|---|---|
| `getProgramParameter` | returns `true` or `false` as the test asks | `false` is the "program did not link" path: the canvas is removed |
| `drawArrays(mode, first, count)` | pushed onto `calls.draw` | each frame draws two passes, so the number of calls says how many frames ran |
| `uniform1f(location, value)` | pushed onto `calls.uniform1f` | `getUniformLocation` returns the uniform's *name*, so `['uGlow', 1]` reads plainly |
| upper-case names such as `POINTS` or `FLOAT` | returned as the string of the same name | constants are then comparable (`d[0] === 'POINTS'`) |

Passing `gl: null` gives the "no WebGL" path: `canvas.getContext('webgl')` returns `null`.

## The rest of the browser it needs
The module touches only a few globals, so each is a few lines:

- `document` with `createElement` (always returns the one stand-in canvas), `documentElement` (a `dataset` and a `classList.contains`), `hidden` and an event target for `visibilitychange`.
- `window` with `innerWidth`, `innerHeight`, `devicePixelRatio` and an event target (`sparkscribe:theme`, `resize`, pointer events).
- `matchMedia(query)`: `prefers-reduced-motion` answers the test's `reduced` flag, every other query (the `min-width: 900px` check) answers `wide`.
- `requestAnimationFrame(f)`: **stores** the callback instead of running it. The test's `step()` runs the stored callback once, which is one frame. This is what makes "a still frame with reduced motion" and "the loop keeps going" checkable: count the calls to `requestAnimationFrame` after each step.
- `MutationObserver`: a class with an empty `observe()`.

The background element (`bg`) needs `querySelector` (to find an existing `.bg-wave`) and `appendChild`.

## What it can and cannot prove
It proves the decisions: mounted once, removed without WebGL or after a failed link or a lost context, rests when the tab is hidden, the screen is narrower than 900 px or the page is marked `bg-working`, draws exactly two passes over `30 × 1100` points, caps the pixel ratio at 1.5, and draws one still frame under reduced motion.

It cannot prove the picture: shader code is never compiled and nothing is rasterised. Look at the wave in a browser (the pages themselves, or [browser-e2e-suite.md](browser-e2e-suite.md) for the scripted run) when the shaders change.

The same pattern (a recording stand-in plus a stored animation-frame callback) suits any other canvas or animation code. See [stand-ins.md](stand-ins.md) for the other stand-ins and [page-scripts-and-stand-ins.md](page-scripts-and-stand-ins.md) for how page scripts are loaded.
