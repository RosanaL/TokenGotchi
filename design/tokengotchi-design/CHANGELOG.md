# Design changes

Newest first. Record the change, affected files and any implementation work.

## 2026-12-15 · v3.1 · Pet redraw

The short bodies looked stretched because they were as wide as the heads. The redraw uses a round head about 16 cells wide, a narrower 12-cell body and taller eyes.

Updated export/pets-pixel/ to Mochi 18×20, Pip 18×18 and Momo 16×20. For implementation, set the three positions widths to 180 (×10), 198 (×11) and 128 (×8). These are the only code changes needed if v3 is already in place.

## 2026-12-14 · v3 · Illustrated world with pixel pets

Rosana chose to keep the illustrated Y2K scene, owner and interface and use color pixels for pets only. This supersedes v2. Added 1× pets in export/pets-pixel/ with seven Mochi frames, Pip and Momo. Updated RoomScene.html and the two worlds section of the guide. Removed wood colors and scene-grid from tokens.

Keep export/home, export/player, export/pets (512), assets/Scenes/tree-house.png and assets/Characters/ran.svg as alternatives. Follow HANDOFF for the three pets only.

## 2026-12-14 · v2 · All pixels

Rosana’s earlier direction replaced all illustrated assets with color pixels and reserved one-bit LCD for handheld and desktop mode. Added color characters, room, props, RoomScene.html, runtime PNG exports and .tg-scene, .tg-logo, .tg-counter, .tg-chatbar, .tg-nametag and .tg-btn--lg styles. Updated the guide, added wood-wall, wood-dark, wood-floor, fur-mochi and scene-grid and set sprite-grid to 32. PetCard, SpeechBubble, RewardPop and GameWindow previews gained color Mochi. The room replacement task superseded v1 and is now obsolete.

## 2026-12-14 · v1 · First release

Introduced tokens, a brand guide, eight components and 17 pixel assets for an LCD pet in a browser town. The initial task covered the home and feeding screens. StatMeter shows fullness. ART-HANDOFF defines hunger, so reverse the color thresholds for that meter. A full hunger meter is red.
