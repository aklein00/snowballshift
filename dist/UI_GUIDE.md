# Snowball Shift — UI Guide v0.3

Working guide for the Christmas co-op direction. The playable build is solo; Santa controls and co-op screens below are proposed. The editable guide is in aklein personal: https://www.figma.com/design/kOLP2qIklMeP8wI0gQdeuK?node-id=1-91 . Its structure follows Sky Pirates / Approved UI art and typography: editable type specimens, palette, surfaces, controls, navigation, progress, feedback and screen guidance. Snowball Shift substitutes role HUDs and snow rewards for story and currency systems.

## 01 — Identity and typography
Berkshire Swash Regular is the Christmas display face: title, splash headline and large section headings only. It is bundled locally under the SIL Open Font License. DM Sans is the functional face for buttons, HUD, help, values and menus. Keep festive lettering out of compact stats.

Type scale: hero 80/88 desktop, 56/62 mobile; section 48/56; card title 32/40; body 16/26; button 14/20 bold; HUD value 28/32 bold; label 12/16 semibold with 1px tracking. Minimum touch target 44×44. Focus ring 3px gold with 4px offset. Do not convey role, health or upgrades by color alone.

## 02 — Palette and material tokens
| Token | Hex | Use |
| --- | --- | --- |
| evergreen/deep | #102827 | Splash and dark canvas |
| evergreen/panel | #173B36 | HUD and menus |
| paper/cream | #FFF1D4 | Main text on dark |
| text/muted | #B4C6BD | Supporting text on dark |
| action/cranberry | #B73C31 | Primary action |
| action/hover | #CB4B3B | Primary hover |
| trim/gold | #E2BD78 | Christmas accents and focus |
| snow/blue | #8EC9DC | Snow weapons and Santa support |
| recruit/green | #398866 | Recruit gates, paired with +N |
| upgrade/gold | #BB9333 | Power gates, paired with +N |
| danger/red | #AC453A | Threat warnings, paired with text/icon |

Horde tint palette: #FFFFFF, #F3F9FF, #F3FFF8, #F9F4FF, #FFFBF2. Five shared material variants; deterministic spawn assignment. No per-frame hue cycling. No association between tint and enemy strength.

## 03 — Components and states
Primary button: cranberry surface, cream label, thin warm border, 4px darker base shadow. Default / hover / pressed / disabled / keyboard focus states. Disabled removes the shadow and uses a muted surface; keep text readable. Secondary action: cream outline or gold text with underline; never compete with the play button.

HUD stat: dark evergreen panel, compact uppercase label and large DM Sans value. Always pair workshop integrity with a numeric percentage and a bar. Threat count is informational, not a second objective. Snow power and squad size use stable left-to-right positions.

Gate: green +3 recruit / gold +1 snow power / red locked-crate damage requirement. Keep arithmetic large. Illustrate reward type so color is redundant. Gates are world objects; HUD should not obscure the center enemy column.

Feedback: short text near the squad for recruitment and upgrades. Workshop damage flashes a border briefly; respect reduced-motion preferences. No modal interrupts live combat. Pause/settings is the only blocking overlay.

## 04 — Proposed co-op HUD
Player one: elf squad, snow power, formation status. Player two: Santa energy, selected support item, aimed landing area. Shared: workshop integrity, wave timer and boss bar. Role headers read ELF CREW and SANTA rather than relying on red/green identification. Show support cooldown as both a number and progress ring. Always keep basic Santa magic usable even when special items are empty.

Drop warning: pale gold landing marker plus a gift silhouette and countdown. Friendly support markers differ from enemy danger zones by shape and text. A clear resource-delivery connection links the two roles.

## 05 — Screens
Splash: Santa-to-elf power-up handoff hero; one primary Play solo prototype action; co-op roles described as planned. Links to art workshop and playable build.
Gameplay: center horde and side gates dominate the canvas. HUD remains compact; touch steering stays unobstructed. Never sell a fix or obscure the scene with promotions.
Pause: Resume / Restart shift / Sound / Return to splash. Restore the same gameplay state on resume.
Results: outcome, monsters shattered, squad survived and score; primary Another shift action. Future co-op results celebrate support and rescues alongside damage.

## 06 — Rendering direction
Snow Day: hemisphere fill, one warm directional key, matte standard materials, distance fog, one nearby shadow map.
Lantern Shift: cool ambient and directional key, emissive amber windows, at most four short-range non-shadowing point lights. Avoid per-enemy lights, depth of field and volumetric rays.
Concept images illustrate targets; detailed models and co-op actions are not yet implemented in the game. Target 60 fps desktop / 30 fps mobile, to be measured on representative devices.
