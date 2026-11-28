# Snowball Shift
Hosted on Vercel: https://snowball-shift.vercel.app . Custom domain: https://snowballshift.utilityinfielder.com (Cloudflare DNS setup is documented in DOMAIN_SETUP.md).

Source repository: https://github.com/aklein00/snowballshift . GitHub is the authoritative source. Deploy configuration is in vercel.json: static dist output, no install or build command. Production hosting uses the existing snowball-shift Vercel project in aklein00s-projects, with Cloudflare DNS. The GitHub upload is complete; connecting this repository under Vercel → snowball-shift → Settings → Git is pending. Once connected, main should be the production branch.

Static Three.js Christmas shooter. Serve `dist/` with any static web server. No build step. All runtime game code is in `dist/game.js`; the complete design is in `dist/GAME_DESIGN.md` and is readable in-game. Three.js 0.170.0 is vendored in `dist/vendor/three.module.js` (MIT; license header retained). Fonts use Google Fonts with local system fallbacks.

Controls: A/D or arrows, or drag on the scene. Auto-fire. P/Space pauses. Sound button toggles synthesized effects. The run lasts 90 seconds; kill the boss and retain workshop integrity to win. Replay from the results screen.


v0.2: dense center hordes, splash-damage snow blasters, no conveyor jams. Art workshop at concepts.html: reference-led generated illustration and nine procedural static model studies with GLB export. Built-in model downloads are also in dist/art/models/.


v0.3: index.html is the co-op concept splash; play.html is the solo game. Art workshop includes daylight/evening rendering targets. Five subtle shared snow-tint materials added. Berkshire Swash font and OFL license are bundled locally. UI_GUIDE.md and ui-tokens.json prepare the Figma handoff.

Figma UI guide (aklein personal): https://www.figma.com/design/kOLP2qIklMeP8wI0gQdeuK?node-id=1-91 . See AGENTS.md for the saved default-team preference and DOMAIN_SETUP.md for pending Cloudflare DNS records.

Development verification: `node scripts/test-game.mjs` runs the existing gameplay simulation. `node scripts/export-models.mjs` regenerates and validates the nine primitive GLB assets. Node.js 22 or newer is required. The Figma authoring script is preserved in design/figma/build-guide.js and runs in the Figma MCP runtime.
