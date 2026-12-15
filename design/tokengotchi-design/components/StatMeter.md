# StatMeter

分格数值条：10 格像素，满格 mint、过半 yellow、见底 red 并让最后一格闪烁。

## 什么时候用
宠物的每一个数值，背后都是一个真实指标：

| 数值 | 真实数据 |
|---|---|
| 饱腹度 Hunger | 可用 Token 预算 |
| 体力 Energy | 服务商剩余额度 |
| 记忆 Memory | Context Window 剩余 |
| 亲密度 Friendship | 长期互动（用爱心，不用格子） |

## 规则
- 永远 10 格，每格 = 10%。数字值放右边（Press Start 2P 8px）。
- 颜色阈值：> 50% `signal-ok`，20–50% `signal-warn`，< 20% `signal-low` 且最后一格 500ms 闪烁。颜色之外还有格数和数字，色弱也能读。
- 变化时**逐格**填充或清空，每格 `frame-fast`（125ms），不做平滑动画——看得见「一格一格吃饱」。
