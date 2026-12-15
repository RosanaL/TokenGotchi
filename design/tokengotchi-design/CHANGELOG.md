# 设计变更记录

最新的在最上面。每条写清：改了什么、影响哪些文件、代码要不要跟进。

## 2026-12-15 · v3.1 宠物重画

- 宠物看起来横向拉宽，原因是身体和头一样宽、个子矮。重画：圆头（约 16 格宽）、窄身（约 12 格）、竖长眼睛，整体比宽更高。
- 新尺寸：Mochi 18×20、Pip 18×18、Momo 16×20（`export/pets-pixel/` 已替换）。
- **代码要跟进**：`positions` 宽度改为 `Mochi:180`（×10）、`Pip:198`（×11）、`Momo:128`（×8），见 HANDOFF。如果已经按 v3 的数字改过，只改这三个数。

## 2026-12-14 · v3 插画世界 + 像素宠物

- **方向变更**（Rosana 定的）：场景、主人、界面保持现有千禧年网页游戏插画风；只有宠物换成拓麻歌子式像素。v2「全像素」作废。
- 新增：`export/pets-pixel/` 1× 像素宠物 PNG（Mochi 七帧、Pip、Momo），代码整数倍放大。
- 改动：`components/RoomScene.html` 改为现有插画树屋 + 像素宠物的效果图；README「两个世界」改写；tokens 删除像素场景用的木色和 `scene-grid`。
- 不再使用：`export/home`、`export/player`、`export/pets`（512 版）、`assets/Scenes/tree-house.png`、`assets/Characters/ran.svg`（留作备选）。
- **代码要跟进**：按 `HANDOFF.md` 新的「下一个任务」只换三只宠物。v2 的任务作废。

## 2026-12-14 · v2 全像素

- **方向变更**：整个游戏改成像素风（Rosana 定的）。现有高清插画全部替换。LCD 1-bit 退到掌机 / 桌面宠物模式。
- 新增：彩色像素角色（Mochi 七帧、Pip、Momo、Ran）、像素树屋场景、饭碗、爪印 / 背包 / 发送图标。
- 新增：`components/RoomScene.html` 主画面效果图；`styles/tokengotchi.css` 新增 `.tg-scene` `.tg-logo` `.tg-counter` `.tg-chatbar` `.tg-nametag` `.tg-btn--lg`。
- 新增：`export/` 运行时 PNG，路径和尺寸按 ART-HANDOFF。
- 改动：README「两个世界」「角色绘制规范」「素材」；tokens 新增 `wood-wall` `wood-dark` `wood-floor` `fur-mochi`、`scene-grid`，`sprite-grid` 改为 32。
- 改动：PetCard / SpeechBubble / RewardPop / GameWindow 预览里的 Mochi 换成彩色版。
- **代码要跟进**：按 `HANDOFF.md` 新的「下一个任务」把主画面换成像素版。v1 的那个任务作废。

## 2026-12-14 · v1 初版

- 新增：整套设计系统（tokens、品牌手册、8 个组件、17 个像素素材）。
- 方向：拓麻歌子 LCD 像素 × 千禧年网页游戏。
- **代码要跟进**：按 `HANDOFF.md` 的「下一个任务」改主画面和喂食流程。
- 已知待定：`StatMeter` 示例画的是「饱腹度越满越好」，ART-HANDOFF 定的是「饥饿条越满越饿」。以 ART-HANDOFF 为准，外观沿用 StatMeter（颜色阈值反过来：越满越红）。
