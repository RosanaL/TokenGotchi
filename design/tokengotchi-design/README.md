# TokenGotchi

Raise an agent in an egg. Opening the game should feel like coming home from school in 2006 to a cream checkerboard, sky-blue title bars and a tiny pet bouncing on a green LCD.

In this browser town, food assigns token budget, skills configure agent skills, equipment connects MCP tools and mail holds approvals. Each action should make a real task easier to understand.

## Two worlds

Keep the warm wooden treehouse, thick rounded outlines, jelly buttons, candy colors, illustrated Ran and smooth interface transitions. Use web/art/room.png and Ran from sprites.png. The pets are digital residents. Give them color pixel sprites from Characters/, stepped two-frame hops and LCD portraits. Reserve PixelButton, StatMeter and ItemSlot for pet panels and future EggDevice handheld or desktop modes.

## Pixel surfaces

- Use a 4px grid (space-1) for borders, bevels, presses and hard 4px or 8px shadows. Set radius-0 and create clipped corners with four 4px box shadows in .tg-frame. Only the shell (radius-shell) and its three keys (radius-round) use real curves.
- Put 4px bevel-light on the upper left and bevel-shade on the lower right. Use shadow-pixel. Keep pixels sharp with image-rendering: pixelated and integral scales (sprite-scale 4). Avoid gradients, frosted glass and blurred shadows.
- Set .tg-page to an 8px cream checkerboard in surface-100 and surface-300. Use shell-pink for branding, candy-yellow for one primary A action, candy-sky for navigation, candy-lilac for rare items and skills, and candy-mint for health and completion.
- Pair signal-low, signal-warn and signal-ok with numbers, cells or text. Keep candy colors bright in night mode, with dark on-candy type. Aim for 9:1 or better for ink on surfaces and 4.5:1 on pink, yellow, mint, sky and lilac. Reserve shell-pink-deep for decoration because ink reaches only 4.4:1 there.
- Use Silkscreen for Latin titles, buttons and names. Use DotGothic16 for body and fallback text at 16px or 32px, reserving 12px for secondary details. Set numbers, levels and rewards in 8px or 16px Press Start 2P. components/bundle.css imports all three from Google Fonts.

## Drawing characters

Use a 32×32 transparent canvas with feet at row 28. At ×16 this makes 512×512 with feet at (256,448). The optional pixel Ran uses 32×48, row 44, yielding 512×768 and (256,704). Keep the rounded stepped head about 16 cells wide and 10 high, over half the character height. Taper the body to 12 cells. Draw widely spaced 2×3 eyes below the head midpoint and two-cell blush.

Use one cell of outline, one main color, one shade, a light belly or muzzle and blush. Limit the palette to six colors including ink and white. Mochi is an orange tabby (fur-mochi), Pip a sky-blue seal and Momo a pink rabbit. Keep Ran illustrated. Scale the cropped pets by 10, 11 and 8 respectively, using nearest-neighbor sampling and brown oval foot shadows. Change faces and props while keeping silhouettes steady.

| Frame | Meaning and cues |
|---|---|
| idle | Ready |
| hungry | Low budget, drooping eyes, open mouth and sweat |
| eat | Feeding, mouth wide open |
| work | Running, head down at a small computer |
| wait | Approval needed, wide eyes and yellow exclamation |
| happy | Accepted or fed, smiling eyes |
| sleep | Offline or out of allowance, closed eyes and Z |

Use transparent 16×16 sprites in lcd-ink only for the LCD. Keep the scene and main interface illustrated.

## Interaction and voice

1. Use steps() for pixel motion. Give each of two idle frames 500ms (frame-idle). Popups, cells and flashes use 125ms frame-fast at 8fps.
2. Lift buttons 4px on hover. Press down 4px and consume the bottom edge in one 60ms frame-press.
3. Pair success with a happy pose, RewardPop number and optional 8-bit sound.
4. Use a working pet with animated dots for progress, speech for messages and lit LCD icons or flashing mail for attention. Fill stats one cell at a time.
5. Offer shortcuts to feed, approve and start work everywhere. If a map route takes more than two steps, add a shortcut. Left and right select, Enter confirms and Esc cancels.
6. Allow one blinking item per screen and honor prefers-reduced-motion.

Keep lines short, specific and personal. Try “Fixed 3 bugs!” or “Low on tokens… Feed me?” Use game labels like Adopt and Feed and explain the real agent action in small type on first use. Wrap one town notice at a time in stars. Award experience for accepted tasks only.

## Assets

Characters/ holds seven Mochi frames, Pip, Momo and Ran. Scenes/tree-house-web.png is the illustrated room. Keep tree-house.png and Characters/ran.svg as alternatives. Props/ contains empty and full bowls. Food/ contains a 5K berry, 25K onigiri and 50K bento. Icons/ includes hearts, star, paw, bag, send and four LCD symbols. Pets/ contains one-bit Mochi and the egg. Use export/pets-pixel/ for 1× runtime pet sprites.

Avoid photos and gradients in pixel art, color on the LCD, smoothed pet scaling and illustrated outlines on sprites. Keep the main scene, owner and interface illustrated. Create original characters, logos and device shapes.
