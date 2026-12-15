# RewardPop

奖励反馈三件套：像素飘字、LEVEL UP 横幅、NEW! 贴纸。

## 什么时候用
任何「做成了一件事」的瞬间：喂食成功、任务被验收、升级、解锁技能。

## 规则
- **飘字** `.tg-pop`：Press Start 2P 16px，candy-yellow + 4px 描边。1 秒内分 8 步上浮 32px 后消失。从事件发生处飘出（宠物头顶、物品格）。
- **横幅** `.tg-banner`：candy-lilac，只给升级、进化、解锁这种大事。停留 2 秒，按任意键关闭。
- **贴纸** `.tg-badge`：EXP、数量、NEW!。`--new` 歪贴、闪烁。
- 经验来自「任务被验收」，不是 Token 花了多少：飘字写 `EXP +12`，不写消耗量。
- 尊重 `prefers-reduced-motion`：只显示，不飘不闪。
