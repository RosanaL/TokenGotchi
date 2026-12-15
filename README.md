# TokenGotchi · Phase 5 树屋小队

在本机 Orca 工作区的独立终端运行 `npm start`，进入 http://127.0.0.1:4317 ，点击「小队协作」。先看[首轮验收记录](TEAM-RUN.md)。要重新运行，点「新协作」，输入一个具体的分析目标，确认预算后点「开始协作」。也可在独立的 Orca 终端执行 `node team.mjs "你的目标"`。请勿在其他任务的协调终端里启动。

- 三只宠物分别使用自己的 Codex 聊天上下文。本轮初稿传给另一名成员，初稿和互审回复传给队长。不要在目标和答复中放密钥。服务端保留最近一轮面板，旧轮次存储于本地 SQLite 和 Orca。
- Orca 终端作为原生 Run 的登记主体，创建 6 项具有依赖关系的任务。树屋先查询 ready 列表再使用 agent send/wait/read 发送给现有宠物，收到真实回复后更新任务结果。工作进度取自会话。Mochi 决定任务内容和最终答案，树屋按固定流程转交原文。没有启动额外的 worker-start 窗口，也没有使用原生邮箱。
- 每只起步至少 35k，每次调用前仍有 16k 门槛。补足按钮以 5k 步长将不足 40k 的成员补到至少 40k，只对背包差额加本地额度。6 次真实调用可能超支，未自动购买账户额度。上次约 94k 是样本，不是上限。
- 本版面向只读分析，提示要求不使用工具。实际执行权限沿用各自的 Orca 会话，并非操作系统只读沙箱。执行时不要在另一客户端同时向三只宠物发消息。若一方失败，等待同批另一方结束，不继续生成虚假汇总。进程中断时核对原生任务和会话，恢复服务后不要盲目重发。

# TokenGotchi · Phase 4 树屋

Orca 终端在本目录运行 `npm ci` 安装依赖（本机已装），`npm start` 启动。Orca 浏览器打开 http://127.0.0.1:4317 。Ctrl+C 结束本地服务。只在受信任的个人电脑使用，不要转发端口。网页可读取宠物对话和调度本地 Codex，发送会消耗真实额度并沿用 Orca 权限。

- 点地板移动 Ran。点角色或左下角爪印切换对象。领养会创建新的 Orca 会话。
- 右下角背包补充本地预算。点零食或拖到选中宠物或蓝碗。底部输入并回车，笑脸提供快捷短语。信封查看历史。通过树屋请求时界面跟踪进度，外部操作后点同步。若旧会话被占用，信封 → 新会话可以另开对话。旧消息仅供查阅，不会带入模型。
- 工作区只展示 Mochi、Pip 和 Momo 三个固定槽位。Mochi 有吃饭和工作造型，另两只暂用单张插画。小镇与多宠物协作不在本版。
- 换图：背景替换 web/art/room.png（宽高比 1585:992）。角色和零食可分别放入 web/art/，使用英文、数字、下划线或连字符命名的透明 PNG。在 web/art.js 的 custom 中按需填入 Mochi:'/art/mochi.png'、eat:'/art/eat.png'、work:'/art/work.png' 等。其余槽位沿用 sprites.png 图集。位置用 positions 设置脚底中心 x、y 和显示宽度。改完重启 npm start 并刷新。界面在 web/app.jsx 和 web/style.css，场景在 web/game.js。

# TokenGotchi · Phase 3

[画面与素材清单](ART-HANDOFF.md)

在 macOS 本机 Orca 工作区根目录使用 Node.js 24。模拟测试运行 node --test，不消耗额度。已有 Mochi 不需重新孵化。

~~~sh
node pet.mjs stats Mochi
node pet.mjs pantry
node pet.mjs grant 50000
node pet.mjs feed Mochi onigiri
node pet.mjs talk Mochi "今天想做什么？"
node pet.mjs status Mochi
~~~

grant 给共享背包增加本地额度，feed 将额度分给指定宠物。两条命令末尾均可附唯一事件 ID，重复 ID 被拒绝。草莓 berry 5,000，饭团 onigiri 25,000，便当 bento 50,000。饭碗上限 50,000，超容量拒绝。饥饿值为 100 × (1 − 余额 / 50,000)，限制在 0–100 并取整。余额少于 16,000 暂停新消息。这是基于本机一次短对话的暂定门槛，无法精确预测下一轮。

仅对经 pet.mjs 发起的新对话实施预算检查。一次对话仍可能超支，负余额保留。直接在 Orca 发消息不会被拦截，同一线程用量会在下次同步计入。grant 和 feed 不改变供应商额度，也不购买 token。

计量模块只读本机 Orca agent-session-domain.db 的会话映射和对应 Codex state_5.sqlite 的 threads.tokens_used。采用累计总量差值，包含缓存输入，非费用。首次同步只建基线，老会话不追扣。新会话首次发送前从零开始。独立 meters 表自动创建。每次 stats、status、feed 和 talk 同步，未运行后台服务。成功后计数尚未更新时暂停新的 talk，用 stats 重查。更换线程、计数回退或缺失时先检查本机数据。内部表结构可能随版本改变，已验证 Orca 1.4.309。


在 Orca 本机 Git 工作区根目录打开终端，使用 Node.js 24。无需安装 npm 包。Orca 需处于运行状态并已登录 Codex。默认查找 macOS 内置 Orca CLI，可通过 ORCA_BIN 指定路径。

```sh
node --test
node pet.mjs hatch Mochi
node pet.mjs status Mochi
node pet.mjs history Mochi
```

- 测试使用模拟数据，不发起模型调用。hatch 每只宠物只需执行一次，已有 Mochi 可直接 talk。可用第三个参数指定模型，如 `node pet.mjs hatch Pip gpt-6.3-astra`。默认模型为 gpt-6.3-astra，仅设置在新会话中。
- talk 会调用真实 Codex，沿用 Orca 的工作区权限和模型额度。消息通过 CLI 参数传递，请勿输入密钥。模型可能按请求执行操作。
- talk 跟踪本次请求，status 仅查询一次。idle 表示空会话，working 表示处理中，blocked / waiting 请回 Orca 查看，done 表示对话已回答，不保证代码任务通过验收。error 表示失败，unknown 表示信息不足。超时不自动重发。
- SQLite 文件在 .tokengotchi/pets.sqlite，含明文消息，已忽略。仅缓存最近 100 条 Orca 记录中的文本消息，时间为同步时间，完整历史以 Orca 为准。一个会话请逐条发送，避免与其他客户端同时发言。


## 数据关系

```mermaid
erDiagram
  pets ||--o{ sessions : owns
  sessions ||--o| session_status : observes
  sessions ||--o{ messages : records
  sessions o|--o{ runs : coordinates
  runs ||--o{ tasks : contains
  tasks ||--o{ dependencies : waits
  tasks ||--o{ attempts : tries
  sessions ||--o{ attempts : executes
  pets o|--o{ budget_events : feeds
  sessions o|--o{ budget_events : consumes
```

每个主工作区使用一个独立 SQLite 文件。首次建库执行 schema.sql 一次，插入 workspace 单行。每次连接均开启 foreign_keys 和 recursive_triggers。不要对 Orca 内部数据库执行脚本。所有时间用 Unix 毫秒。

## 界面约定

- 孵化时创建 pets。首次启动后绑定 sessions.orca_session_id。一个宠物可有多个会话，Bot 关联可选。resting 只表达停止派新任务的意愿。
- 点宠物查看会话和 messages。按 session_id 和 source_id 去重。未知数据留空。用 UPSERT 更新 session_status，避免 REPLACE。跨会话显示时优先提示 blocked 和 waiting。
- 组队时用 runs 记录目标，用 dependencies 表达前置任务。ready_tasks 只表示本地依赖已满足，实际派发还需向 Orca 核实。每次执行用独立 attempts 记录，测试数来自测试结果。
- 背包 grant 增加本地预算，feed 将预算转给宠物，usage 记实际消耗增量。event_id 使用稳定操作 ID。重复事件会被拒绝。默认无预算，余额不足时由当前 CLI 拦截新任务。正在执行的任务可能超支。
- 账户限额 rate_windows 按提供商、账户别名、额度类别和时间窗共享。喂食不会改变账户限额或上下文。没有可靠用量时不要用百分比反推 token 数。

[Orca CLI](https://orca.dev/docs/cli/reference) · [状态定义](https://github.com/stablyai/orca/blob/03f60c9d42a73522d9696d0209827500d2bf06d2/src/shared/agent-status/contracts/agent-status-types.ts)
