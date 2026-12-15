# Phase 6 · Development in Orca

Native run `run_ad4283cac0ff` completed four tasks in three separate Codex sessions from base `db05610`. Pip and Momo were both observed working for 61.416 seconds, including polling latency. The controller recorded 695,207 tokens including cached input.

| Task | Owner | Native task | Result | Tokens |
|---|---|---|---|---:|
| Plan | Mochi | task_def9f90abb03 | Split interface and sample work | 15,070 |
| Code | Pip | task_0e1f8c135d4d | English web UI and Dev inspector, 7f3ec98 | 462,969 |
| Code | Momo | task_509f361c5607 | English design previews and tests, 4716db4 | 138,611 |
| Review | Mochi | task_9fb376c74cd3 | Approved both diffs, f1ee12f and a5a0fdb, 28 tests passed | 78,557 |

The local development branch integrated a5a0fdb in d0d1655, retaining the new v3.1 artwork, scale factors and positions. The controller, English server and guides, additional checks and launch form were integrated separately. No push.

## Repeat with a new task

This installation uses three registered external worktrees under ~/.codex/worktrees/tg6-{mochi,pip,momo}/TokenGotchi on tokengotchi/{mochi,pip,momo}. Start from a clean checkout containing all earlier results. The controller fast-forwards the pet branches to the common baseline. It stops on local changes, divergent branches or an unfinished run. These worktrees are for development. Social chats stay independent.

Use Dev or run `node development.mjs /path/to/brief.json` in a dedicated Orca terminal. Use phase6.json as the completed example. Change the goal and give each worker an array of paths and an optional task. Keep the brief outside the checkout or commit it first. The controller checks tracked and new files against allowed paths. Path checks govern commits. They do not sandbox the sessions. Use trusted goals and review tool permissions.

Mochi decides the assignments. Workers run concurrently and the controller commits each result on its own branch. Mochi reads both Git diffs. Only explicit approval with review text lets the controller merge the exact commits locally on Mochi’s branch. Node tests run after the merges. Check Dev for success before integrating into your working branch with `git merge --ff-only tokengotchi/mochi` from a clean checkout. Restart the server for code changes. No automatic publication.

A rejection, failure or conflict stops the run. Failed tests may leave commits on the captain branch. Inspect the worktrees and native Orca tasks before reconciling changes. Run state lives in .tokengotchi/development.json. Archive interrupted state only after confirming the process stopped and reviewing outstanding sessions. Avoid concurrent controllers. Code tasks can use much more than a full bowl. Use the local team refill before starting another run.
