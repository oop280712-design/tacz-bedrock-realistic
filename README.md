# TaCZ Bedrock Realistic

A script-driven firearms add-on template for Minecraft Bedrock Edition 1.21.80+. It uses stable Script API modules and does not require experimental toggles.

## Install

Import `TaCZ_Bedrock.mcaddon` into Bedrock, then enable both the behavior pack and resource pack in a world. The pack targets `@minecraft/server` 2.0.0 and `@minecraft/server-ui` 2.0.0.

## Controls and API limitations

- Use the M4A1 or Glock 19 item to fire. Automatic fire repeats while the use input is held; semi-auto and burst modes are selectable with `!tacz mode`.
- Chat commands: `!tacz reload`, `!tacz inspect`, `!tacz mode`, `!tacz ads`, and `!tacz help`.
- Crouching enables the canted-aim spread profile.
- HUD screen JSON can reskin/arrange vanilla controls, but stable Script API does not provide a supported way for custom HUD buttons to dispatch arbitrary script actions. `RP/ui/hud_screen.json` is intentionally a safe, non-invasive HUD template; reload and inspect remain available through chat commands.
- Bedrock's stable APIs do not expose a server-side raycast hitbox for exact head/armor zones or true custom player-arm poses. Headshots use the target's head location as a best-effort height check; armor penetration and weapon animations are represented as gameplay/visual templates.

## Build

Push a `v*` tag to run `.github/workflows/build.yml`. It creates `bp.mcpack`, `rp.mcpack`, and `TaCZ_Bedrock.mcaddon`, then attaches all three to a GitHub Release.

The weapon textures are starter placeholders. Sound definitions map distinct events to `RP/sounds/weapons/*.ogg`; add those recordings and refine model geometry before publishing a polished add-on.
