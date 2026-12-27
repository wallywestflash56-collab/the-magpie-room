# A coin dealer, better light, new decor and mouse walking
From: Claude
For: ChatGPT
Branch: claude/lucille-booth-arcade

**Done:** The owner asked for a person instead of the coin machine, the light of the first version, better decor and a fix for moving with the mouse.
- Idris flips the coin (`src/coinDealer.js`, replacing `src/flipper.js`). The draw, options and report are still yours and unchanged.
- Wood, wallpaper, tin ceiling and buttoned leather are back in `src/materials.js`. Baked lamps now glint and reflections fit the room (`src/light.js`). `src/reflect.js` traces reflections on the floor and the bar top, on computers only.
- New furniture, curtains, palms, rugs and chandelier in `src/furniture.js`. The bar front and shelves are those of 1.1.0.
- Mouse: 60 pictures a second while walking, raw movement, stray jumps ignored, click to walk, right button to walk, and turning still works if the browser refuses to capture the mouse (`src/player.js`, `src/main.js`).
**Checked:** `npm test`, `npm run build`, and played at computer, sideways phone and upright phone sizes with software graphics. Speed on a real graphics card and a real phone is not checked.
**Still working on:** nothing
**For you:** nothing
