# EggDevice

蛋形掌机：粉色蛋壳、LCD 液晶屏、A/B/C 三个实体键。宠物只活在这块屏上。

## 什么时候用
产品的「脸」：首页主角、桌面宠物模式（Desktop Pet）、开机/孵化画面。一屏只放一台。

## 结构
- **蛋壳** `.tg-egg`：shell-pink，4px outline，右下 shell-pink-deep 暗部 + 左上 bevel-light 高光（像素倒角，不用渐变）。
- **LCD** `.tg-lcd`：lcd-100 底 + 4px 液晶网格（lcd-ghost 1px 线），一圈 surface-200 屏框。
  - 顶行 4 个 LCD 图标：喂食 / 任务 / 技能 / 信箱。未激活的是 25% 残影，有事时点亮（`.is-on`）。
  - 中间 80px 舞台：宠物 64px（16 格 × 4），两帧待机 `tg-bob`。
  - 底行：等级与剩余预算，Press Start 2P 8px。
- **三键** `.tg-key`：A 左右切换图标 / B 确认 / C 取消。中间键低 8px，是这台机器的标志。

## 规则
- LCD 里只有 lcd-ink 一种墨色（1-bit）。彩色只出现在机身和机身外面。
- 键盘映射：← → = A，Enter = B，Esc = C。网页上也能当真掌机玩。
- 不复刻任何现成掌机的外形细节（链扣、品牌字样）。
