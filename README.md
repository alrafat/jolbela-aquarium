# জলবেলা — Jolbela

A calm, touchable digital aquarium for phones, tablets and computers. You can open it after a long day, touch the water, and watch a small golden fish come over to say hello.

There are no goals, scores, timers or ads. The tank keeps living whether you touch it or not.

## What's in the tank

- **Fish:** neon tetras that school together, harlequin rasboras, corydoras that root around in the sand (and now and then dash up for air), and one golden honey gourami. The gourami is your companion and has a small pale mark behind its eye.
- **Other life:** cherry shrimp walk over the stones and driftwood. Two of them start out hidden in the moss. Two nerite snails creep along very slowly.
- **Aquascape:** sloped sand with pebbles, carpet plants, fallen almond leaves and tiny shells. There is branching driftwood with moss and java fern, stones with anubias, dwarf hairgrass, tall vallisneria, and floating plants with dangling roots.
- **Light:** sunlight comes in from above with moving caustics and soft light rays. The underside of the water surface works like a rippling mirror.

## Touching the water

- **Tap the water:** ripples spread out and bend the view, particles drift away, nearby plants sway and a few small bubbles rise.
- **Drag your finger:** it leaves a wake and a current behind it. Slow strokes are silky, fast ones are strong. If you draw circles, the swirl stays in the water for a while.
- **Tap a fish:** it darts away on a curved path and its neighbours react a moment later. Then they all settle again.
- **Hold your finger still for about two seconds:** curious fish come over to look. Your companion is the most likely one to come, and it grows bolder with gentle visits over time.
- **Tap a bubble** to pop it. **Tap the sand** to stir up a small cloud. **Tap the moss or driftwood** to free trapped bubbles, and sometimes a hidden shrimp comes out. **Tap a snail** and it pulls into its shell.
- **Pinch with two fingers,** or use the mouse wheel, to zoom in and look at the small creatures.

## Controls

A small round button sits in the bottom-right corner. It opens a toolbar that fades away again when you stop using it.

- **Sound:** the sound is made live in the browser (water, the filter, bubbles, rain and distant thunder) and starts switched off. There's also a volume slider and a setting for gentle vibration.
- **Feed:** turn it on and tap anywhere to drop food at the surface. The flakes float for a moment, then sink. Fish pick them up near the top and the corydoras and shrimp clean up the bottom.
- **Water:** change 15%, 25% or 40% of the water automatically, or drag the level slider and use *Hold to refill*. While it drains a siphon appears, and fresh water pours in at the top left. The fish always stay under the water, and afterwards the water is a little clearer. Sliders set the clarity, the filter current and the bubbles.
- **Light and weather:** choose Morning mist, Quiet afternoon, Golden hour, Monsoon, Midnight blue or Firefly night. Each change fades in over about seven seconds. You can also let it follow the time of day.
- **Clean the glass:** a faint film appears on the glass and you wipe it away with your finger.
- **Stillness:** the controls fade out and the light softens. If you rest your finger on the water, a slow glow grows for about four seconds and shrinks for about six. Touch the bottom-right corner to bring the controls back.
- **Settings:** choose the level of detail (Balanced, High or Ultra) and give your companion a name.

The page remembers your choices on your device, if the browser allows it.

## How it's built

It's a plain web page made of `index.html` and a few files in `js/`. There's no build step and nothing to install.

| File | Role |
| --- | --- |
| `js/core.js` | Shared helpers, saved settings, the six light moods and the 3D-to-screen view |
| `js/water.js` | The ripple simulation and a coarse grid of local water currents |
| `js/world.js` | Builds the aquascape (sand, stones, driftwood, plants) and draws the moving plants |
| `js/life.js` | Fish anatomy and schooling behaviour, plus shrimp, snails, bubbles, particles, sediment and food |
| `js/render.js` | A WebGL shader for refraction, caustics, light rays, the mirror surface and mood light, with a Canvas 2D fallback |
| `js/audio.js` | Sound made with the Web Audio API |
| `js/input.js` | Touch, mouse and stylus input, and pinch zoom |
| `js/ui.js` | The toolbar and its panels |
| `js/main.js` | Sizing, the frame loop, water changes, weather, the glass and stillness |

Each frame, the scene is painted into an offscreen 2D canvas. A WebGL pass then bends it through the moving water. If WebGL isn't available, the page falls back to plain Canvas 2D on its own. To try that path, add `?canvas` to the address.

To run it on your own computer, serve the folder with any static server, for example `npx serve .`, and open the address it prints.
