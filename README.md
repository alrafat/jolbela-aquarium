# AquaZen

A calm, touchable 3D aquarium for phones, tablets and computers. You can open it after a long day, touch the water, and watch a small golden fish come over to say hello.

There are no goals, scores, timers or ads. The tank keeps living whether you touch it or not.

## What's in the tank

- **Fish (13 kinds)** include a spotted whale shark, halfmoon betta, koi angelfish, turquoise discus, clown loaches, neon tetras, ember tetras, rummy-nose tetras, harlequin rasboras, fancy guppies in five colours, boesemani rainbowfish, corydoras that root around in the sand (and now and then dash up for air), and a golden honey gourami by default. Each kind has its own body shape, fins and markings, and they swim with a real side-to-side body wave. The first gourami is your companion and has a small pale mark behind its eye.
- **How many:** about 26 fish on a phone and about 50 on a large screen with all species visible, at the default *Lively* setting. *Calm* and *Busy* change that.
- **Other life:** cherry shrimp walk over the stones and driftwood. Two of them start out hidden in the moss. Two nerite snails creep along very slowly. Water fleas hop through the water and little red worms wave their tails above the sand.
- **Aquascape:** pale rippled sand with sea stars and scallops, along with pebbles, carpet plants, fallen almond leaves and tiny shells. There is branching driftwood with moss and java fern, split stones with anubias, dwarf hairgrass, tall vallisneria that sways in the current, red and green stem plants, and floating plants with dangling roots.
- **Reef scenery:** branching sea fans and waving polyps line the banks. Brush them to make them sway. This is a fantasy display combining freshwater fish with reef decorations.
- **Light:** sunlight comes in from above with moving caustics on everything and soft light rays. The underside of the water surface works like a rippling mirror.

## Touching the water

- **Tap the water:** ripples spread out and bend the view, particles drift away, nearby plants sway and a few small bubbles rise.
- **Drag your finger:** it leaves a wake and a current behind it. Slow strokes are silky, fast ones are strong. If you draw circles, the swirl stays in the water for a while.
- **Brush the plants** to part the leaves. Each leaf bends and springs back independently. Try touching a floating plant or stirring the hairgrass.
- **Touch the worms** to watch them retreat into the sand. Water fleas dart away and settle back into their hopping rhythm.
- **Tap the filter outlet** at the upper left for a brief jet, or the round air stone on the sand for a plume of bubbles. The Water panel controls their usual flow.
- **Tap a fish** and choose the moving *Details* button beside it to open that individual’s profile. Nicknames follow the fish on screen and appear in the profile. Stillness hides all names. The fish swims toward the glass. Keep your finger down and move slowly to guide it. Corydoras follow along the sand. A fast swipe can startle nearby fish.
- **Hold your finger still for about two seconds:** curious fish come over to look. Your companion is the most likely one to come, and it grows bolder with gentle visits over time.
- **Tap a bubble** to pop it. **Tap the sand** to stir up a small cloud. **Tap the moss or driftwood** to free trapped bubbles, and sometimes a hidden shrimp comes out. **Tap a snail** and it pulls into its shell.
- **Pinch with two fingers,** or use the mouse wheel, to zoom in and look at the small creatures.

## Controls

Choose a tool along the bottom. Tap the same tool again to close its panel. The eye at the top enters Stillness. Press Escape or tap the bottom-right corner to return.

- **Fish** lets you choose any mix of the thirteen species. Existing custom tanks keep their fish. To try a new species, select it and choose *Add fish*. Open a species to see its scientific name, native range, typical adult size, swimming zone and habits. *Hide species* keeps the school in reserve. *Show all* brings back hidden schools.
- **Choose an exact count** by entering a number in *Visible fish* or opening a species and adjusting *School size*. Press *Set*. The limit of 90 includes hidden fish. When reducing a group, AquaZen removes unnamed fish first and asks before removing named fish. Schools take turns sending individual fish out to explore, then welcome them back.
- **Starlight** starts when you tap the sparkle at the top. Watch your fish form a heart, then draw a line for them to swim along. Tap the water to switch between a heart, a figure eight and a flower. Tap the sparkle again to return to free swimming. A temporary size adjustment helps the school fit on the path.
- **Manage individuals** with *Add fish*, the fish selector and the nickname field. *Find in tank* shows a fish at the glass. *Remove* asks for a second tap before removing that individual. You can keep an empty planted tank or add up to 90 fish. These are simulation limits, not stocking guidance for real animals.
- **Adjust the view** from the Fish panel. Change *Fish size* from 1× to 3× and raise *Closeness* to encourage fish to swim near the glass. These choices are saved on your device when storage is available.

- **Sound:** the sound is made live in the browser and starts switched off. It's built from bubble physics and filtered noise, so it sounds like water: a gentle filter trickle, the air stone, soft gloops at the surface, rain and distant thunder. There are sliders for the overall volume, the background water and the touch sounds, and a setting for gentle vibration.
- **Feed:** pick flakes (float, then sink slowly), sinking pellets (for the corydoras and shrimp) or bloodworms (wriggle as they fall), then tap anywhere to drop food.
- **Water:** change 15%, 25% or 40% of the water automatically, or drag the level slider and use *Hold to refill*. While it drains a siphon appears, and fresh water pours in at the top left. The fish always stay under the water, and afterwards the water is a little clearer. Sliders set the clarity, the filter current, the bubbles and a tea tint (blackwater, like a tank with leaves in it).
- **Light and weather:** choose Morning mist, Quiet afternoon, Golden hour, Monsoon, Midnight blue or Firefly night. Each change fades in over about seven seconds. You can also let it follow the time of day, and set the brightness.
- **Clean the glass:** a faint film appears on the glass and you wipe it away with your finger.
- **Stillness:** the controls disappear and the light softens. If you rest your finger on the water, a slow glow grows for about four seconds and shrinks for about six. Touch the bottom-right corner to bring the controls back.
- **Settings:** the level of detail (Balanced, High or Ultra), how many fish (Calm, Lively, Busy), how many plants (Sparse, Natural, Lush), and a slow camera drift. Changing the population preset keeps named fish and any fish you added manually.

Rotating a phone keeps the same fish and scenery, with the view adjusted to fit the glass. The page remembers your choices on your device, if the browser allows it. If frames get slow, it lowers the rendering resolution by itself without moving any fish.

## How it's built

It's a plain web page made of `index.html` and a few files in `js/`. There's no build step and nothing to install.

| File | Role |
| --- | --- |
| `js/core.js` | Shared helpers, saved settings, the six light moods and the perspective view |
| `js/water.js` | The ripple simulation and a coarse grid of local water currents |
| `js/world.js` | Lays out the aquascape (sand, stones, driftwood, plants) and their sway |
| `js/reef.js` | Sea stars, scallops, procedural sea fans and responsive polyps in both views |
| `js/habitat.js` | Worms, water fleas, air stone and filter outlet in both views |
| `js/life.js` | The thirteen species, schooling behaviour, the companion, shrimp, snails, bubbles, particles and food |
| `js/scene3d.js` | The 3D scene in Three.js: fish models, plants, wood, stones, caustics, and the water pass (refraction, mirror surface, rays, mood light, glass) |
| `js/render.js` | The older 2D renderer, used only when 3D isn't available |
| `js/audio.js` | Water sound made with the Web Audio API |
| `js/starlight.js` | Distance sampling, fish formations and glowing trails |
| `js/input.js` | Touch, mouse and stylus input, and pinch zoom |
| `js/ui.js` | The toolbar and its panels |
| `js/main.js` | Sizing, the frame loop, water changes, weather, the glass and stillness |
| `js/vendor/three.min.js` | Three.js r158 (MIT licence, see `three.LICENSE`) |

The page loads the bundled Three.js library from `js/vendor/` and uses local fonts. If WebGL isn't available at all, it falls back to the 2D renderer. To try that path, add `?canvas` to the address.

To run it on your own computer, serve the folder with any static server, for example `npx serve .`, and open the address it prints.
