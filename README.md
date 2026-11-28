# Snowball Shift
Static Three.js Christmas shooter. Serve `dist/` with any static web server. No build step. All runtime game code is in `dist/game.js`; the complete design is in `dist/GAME_DESIGN.md` and is readable in-game. Three.js 0.170.0 is vendored in `dist/vendor/three.module.js` (MIT; license header retained). Fonts use Google Fonts with local system fallbacks.

Controls: A/D or arrows, or drag on the scene. Auto-fire. P/Space pauses. Sound button toggles synthesized effects. The run lasts 90 seconds; kill the boss and retain workshop integrity to win. Replay from the results screen.


v0.2: dense center hordes, splash-damage snow blasters, no conveyor jams. Art workshop at concepts.html: reference-led generated illustration and nine procedural static model studies with GLB export. Built-in model downloads are also in dist/art/models/.


v0.3: index.html is the co-op concept splash; play.html is the solo game. Art workshop includes daylight/evening rendering targets. Five subtle shared snow-tint materials added. Berkshire Swash font and OFL license are bundled locally. UI_GUIDE.md and ui-tokens.json prepare the Figma handoff.

Figma UI guide (aklein personal): https://www.figma.com/design/kOLP2qIklMeP8wI0gQdeuK?node-id=1-91 . See AGENTS.md for the saved default-team preference and DOMAIN_SETUP.md for pending Cloudflare DNS records.
