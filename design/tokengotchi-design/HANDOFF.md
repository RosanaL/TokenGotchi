# TokenGotchi design handoff for Orca agents

This directory comes from the design conversation in Claude and will keep changing. Read the newest CHANGELOG entry first and follow its implementation notes. Consult this file, the README brand guide and component guides as needed. The design team owns the source files. Record questions in QUESTIONS.md.

ART-HANDOFF.md at the repository root governs product flows, values, thresholds, states and asset paths and dimensions. This directory governs color, typography, pixels, component appearance and interaction. Use the product rules for behavior and this guide for visuals. Record conflicts in QUESTIONS.md.

## The product

TokenGotchi combines virtual pets, a Y2K browser town and multiple agents.

| Game action or stat | Agent meaning |
|---|---|
| Drag food to a pet | Allocate token budget |
| Fullness, energy, memory | Token budget, provider allowance, context window |
| Idle, work, ask, hungry, happy, sleep | Idle, running, approval, low budget, accepted, offline |
| Learn skills, equip items | Skills and MCP tools |
| Mail | Pending approval |
| Experience | Accepted tasks |

The prototype supports hatching, real Codex chat, usage, drag feeding, status and movement.

## Visual direction and files

Keep the illustrated room, Ran in sprites.png, HUD and chat bar. Only the three digital pets use colorful pixels, integer scaling, nearest-neighbor sampling and a two-frame hop.

- CHANGELOG.md tracks decisions. README.md covers style, assets, voice and interaction.
- tokens.json and styles/tokens.css define tokens. styles/tokengotchi.css supplies .tg-* components.
- components/RoomScene.html is the 1585×992 target. GameWindow, EggDevice, PixelButton, StatMeter, SpeechBubble, ItemSlot, RewardPop and PetCard have HTML previews and Markdown notes. index.html previews all components.
- assets/ contains SVG and PNG sources for Scenes, Characters, Props, Food, Icons and LCD Pets.
- export/pets-pixel/ contains the current 1× exports for Mochi (seven 18×20 frames), Pip (18×18) and Momo (16×20).
- Other exports belong to v2. Keep home/back.png at 2880×1800, home/bowl-*.png, the Mochi states and portrait plus Pip and Momo idle files at 512×512 with feet at (256,448), player/ran-idle.png at 512×768 with feet at (256,704), and food/{berry,onigiri,bento}.png at 256×256 as references.

## Next design task — replace only the pets

1. Copy design/tokengotchi-design/export/pets-pixel/*.png into web/art/pets/.
2. In web/art.js set custom keys Mochi, eat, work, Pip and Momo to /art/pets/ files mochi-idle.png, mochi-eat.png, mochi-work.png, pip.png and momo.png. Register hungry, wait, happy and sleep. Map low budget to hungry, approval to wait and completed replies to happy. Leave unmatched states disconnected.
3. Use positions Mochi:[695,760,180], Pip:[204,754,198] and Momo:[952,465,128]. The existing w/max(width,height*.71) gives whole scales of 10, 11 and 8.
4. In web/game.js use this.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST) and round positions. Toggle y between 0 and minus the scale every 500ms. Preserve Ran’s smooth motion and oval shadows.
5. Leave room.png, sprites.png, Ran, HUD, chat, speech bubbles and numerical logic intact. Clearing custom restores the original sprites. Compare a screenshot with RoomScene.html.

Keep feeding, approving and starting work one click away. Draw any missing assets as original SVGs following the guide. Avoid emoji, stock libraries and existing game characters.
