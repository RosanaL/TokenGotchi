# TokenGotchi art delivery

The Y2K web game starts with caring for pets in a treehouse and later lets the owner explore a town. These sizes are design targets. See the [current design handoff](design/tokengotchi-design/HANDOFF.md) for the latest pet exports.

## First six screens

Deliver a Figma link or TokenGotchi.fig with Screens, Components and Art pages. Name each 1440×900 desktop board as below and export a matching 1× PNG. Static Mochi is enough for the first pass.

| Board | Scene and behavior |
|---|---|
| 01-home | Owner, Mochi, rug, empty bowl and door. Float chat at the bottom and put the bag at lower right. Keep bubbles and click targets clear of the map and chat. |
| 02-hungry | Click Mochi for a roughly 400×540 right card. Show Codex, 100% hunger, bowl 0/50,000 and bag 50,000. Keep the draft, pause sending and highlight Feed. |
| 03-feed | Offer berry, onigiri and bento. Drag an onigiri onto the bowl or select it and press Feed Mochi. Show normal, selected, dragging, drop target and disabled states. Preview +25,000 and the balance. |
| 04-fed | Show Mochi eating and +25,000 by the bowl. Hunger is 50%, bowl and bag each 25,000. Enable sending, mark Ready and offer close. |
| 05-working | Close the card. Loop typing with a short bubble and current turn status below. Distinguish work, approval and sync. |
| 06-reply | “Ran, that was delicious!” Usage 14,863, bowl 10,137, hunger 80%, bag 25,000. Feed before sending again. Another onigiri leaves bowl 35,137, hunger 30% and bag 0. |

Use live numbers, one hunger bar and an expression. Higher hunger means a hungrier pet. Gate new messages below 16,000 using raw balance. Display negative balances after overruns. Keep provider limits separate from feeding.

## Runtime assets

Keep layered Figma, AI, PSD or vector sources. Export separate parts at twice display size for raster art. Composite previews are fine.

| File | Specification |
|---|---|
| home/back.png | Opaque 2880×1800 sRGB walls, sky, floor and scenery. Exclude pets, foreground and UI. |
| home/front.png | Transparent 2880×1800 occluders like table edges and plants. Same origin and margins as back. |
| home/door-open.png, door-closed.png | Transparent 512×768 on identical canvases. |
| home/bowl-empty.png, bowl-full.png | Transparent 256×160 feeding targets. |
| home/layout.svg | Hidden 1440×900 reference with walk, spawn, exit, drop and pet paths. |
| pets/mochi/portrait.png | Transparent 512×512 profile image. |
| pets/mochi/{idle,hungry,eat,work,happy,wait,sleep}.png | Transparent 512×512 with feet at (256,448). Start with the first five. Leave names, shadows and dialogue separate. |
| player/ran-idle.png | Transparent 512×768 with feet at (256,704). |
| food/{berry,onigiri,bento}.svg | 128×128 viewBox or 256×256 transparent PNG each. Values 5K, 25K and 50K. |
| ui/{pet-card,snack-slot,meter,bubble,chat-bar} | Figma components. Separate panels, accents, track, fill and bubble tail. Export detailed corners as SVG. Clip the fill at runtime. |
| ui/{bag,map,send,close,feed,alert}.svg | Individual 64×64 icons. Normal and pressed variants in Figma. |
| brand/logo.svg | Transparent with outlined lettering. Include body and numeric fonts, sizes and palette. |

Keep names, prices, balances, messages and button labels editable. Supply messages for low balance, insufficient bag funds, bowl overflow, pending sync, failed requests and pending approval. All food draws on one budget. Omit coin icons and item inventory counts.

## Motion and later deliveries

Choose numbered PNGs such as pets/mochi/eat/000.png at 8–12 fps with consistent anchors, or Rive source and mochi.riv with state machine, input and completion events. Loop idle, hungry and work. Play eat and happy once. For layered drawings, separate head, body, ears, eyes, mouth, paws, tail, food and computer. Complete hidden edges. Mark mouth contact and draw the ground shadow in code.

07-hatch covers model choice, naming, three egg stages, connection failure, collection and portrait. 08-town needs back, front and layout plus four walking directions. 09-team needs assignments and handoff bubbles. Deliver boards and previews before splitting assets. Store sources in design/, comparisons in previews/ and runtime files in assets/. Start with 01–03 to check composition.
