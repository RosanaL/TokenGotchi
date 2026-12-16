# TokenGotchi technical guide

## Mac desktop

[Build a DMG or prepare a notarized release](desktop/RELEASE.md). New installs under Applications use a personal treehouse in `~/Library/Application Support/TokenGotchi`. The Data folder holds private local records. The separate Treehouse folder is the workspace for agents. Choosing Codex at adoption or starting a Team run can register this work folder in Orca. Other providers can chat without Orca. Dev requires a development checkout.

Build with Node.js 24 and the macOS developer tools using `npm ci` and `npm run desktop`. Open `dist/TokenGotchi.app` once before moving it. The app remembers the source checkout in its macOS preferences. To point it at a different checkout, quit the app and launch `open /path/to/TokenGotchi.app --args --workspace "$PWD"` from that checkout. No pets, account credentials or stored chats are included in a build. Use **View → Show Workspace in Finder** to see the active workspace.

The app owns the loopback service on port 4317. Stop any earlier browser development server before launch. Closing the window keeps the process alive. Command-Q asks the service to stop and leaves active work running. If a model requires approval, check Orca. You can keep Orca minimized. Desktop builds start it on demand and reuse a dedicated TokenGotchi Coordinator terminal in the selected workspace. The terminal acts as a caller for the Run API. The desktop app sends it no shell commands.

## Development worktrees

Dev currently operates on this checkout. Register the primary checkout with Orca first. For a fresh clone with no existing pet branches or worktrees, run the following from the repository root. The expected checkout names and branches are fixed. If the directories or branches already exist, inspect them with `git worktree list` before proceeding. Reuse registered worktrees.

~~~sh
for pet in mochi pip momo
do
  git worktree add -b "tokengotchi/$pet" "$HOME/.codex/worktrees/tg6-$pet/TokenGotchi" HEAD
done
~~~

Verify all three worktrees are visible in Orca and start from the same clean commit. Team discussions do not need these worktrees. See [the branch guide](PHASE6.md) for how to handle later runs.

## Browser development

Use Node.js 24 on macOS with Orca running and signed into Codex. From this Git workspace, run `npm ci` once, then `npm start` in a dedicated Orca terminal. Visit http://127.0.0.1:4317 in Orca. Stop with Ctrl+C. Keep the port local on a trusted machine. The site reads pet chats and can run real tasks with connected providers. Never send secrets. Use `npm test` for offline tests.

## Phase 10 · Mixed-provider teams

When developing in a browser, keep Orca running for Codex, Team and Dev. The Orca window can stay minimized. Use the local URL in a browser. For standalone Anthropic or Google chat you can also run the same server in a system terminal while Orca is closed. Only run one server.

Choose a pet, select **Customize**, and choose the company and model. **Save & start new chat** changes the provider for future turns and development jobs. The existing session remains in history. Earlier conversations are excluded from the new session. All three slots can use any connected provider.

- **OpenAI** uses structured Orca Codex chats, the local model catalog and Codex counters.
- **Anthropic** uses signed-in Claude Code. If needed, run `claude auth login` in a terminal and reopen the book. Sonnet, Opus and Haiku are [model aliases](https://code.claude.com/docs/en/model-config). Account access and underlying versions can vary. Each [CLI request](https://code.claude.com/docs/en/headless) runs in an empty temporary directory with tools disabled and returns usage including cache writes and reads.
- **Google** uses the [Gemini API](https://ai.google.dev/api/generate-content). Select Google and paste a [Google AI Studio key](https://aistudio.google.com/apikey) into the password field. Connect validates the key against the [model list](https://ai.google.dev/api/models) and shares it between Google pets in this server process. Restart to clear the in-memory key. Alternatively supply GEMINI_API_KEY or GOOGLE_API_KEY when starting the server. Never put keys in chat or commits. The catalog filters for text generation. Actual availability depends on the account and quota.

Direct chats include up to 12 earlier messages from that session. Claude and Gemini turns use local session IDs and appear in the treehouse. Orca tracks the overall run and tasks. Team exchanges goals, assignments, replies and feedback between providers. Dev sends scoped text to the workers and diffs to the captain. Review the named providers before starting. Codex retains its normal workspace access. Do not use confidential material with providers you do not trust.

For Claude and Gemini development workers, specify tracked text files, a small tracked folder, or explicit new filenames. Up to 60 tracked text files and 120,000 bytes per worker. The controller applies unique text replacements and checks paths before committing. Direct reviewers receive complete text diffs up to 120,000 characters. Unsupported diffs halt review. Provider failure stops the run with no automatic rerouting. Interrupted or failed requests may still incur charges that cannot be measured without a usage response.

## Phase 7 · Adoption and customization

Choose an empty slot and select **Adopt**, or open an existing pet and select **Customize**. Pick one of three pixel shapes, five colors, a nickname and an agent name such as Tester or Code Reviewer. The nickname identifies the pet on screen. The agent name is a label included in prompts. Neither changes repository permissions. The three slots keep their original IDs and worktrees.

Orca supplies the OpenAI model list on demand. An appearance edit keeps the current chat. **Save & start new chat** switches the model and archives the old conversation. Feed balances and usage carry over. Changes are local to this workspace.

## Phase 8 · Team identity and room lighting

Team and Dev capture nicknames, labels and models at the start of a run. The routing keys remain Mochi (lead), Pip and Momo (workers). Dev starts each worktree chat with its own pet’s model. Existing runs still use their original names. Use the moon or sun to toggle local lighting.

## Phase 9 · Token history

Click **used ›** on a pet card for lifetime feeding and usage totals and the last 30 events. Chat and Team share a session, so their usage appears together. Dev worktrees have separate counters. Timestamps show local ledger entries. Sync refreshes usage. Counts can include cached input and outstanding debt.

## Implementation

React 19, JavaScript/JSX and CSS provide the controls. Phaser 3 uses Canvas 2D for the room and characters. esbuild bundles the client on startup. Node.js 24 serves the app over local HTTP, stores data through node:sqlite and calls Orca CLI. Git worktrees isolate code edits.

## Dev · Write code

Open **Dev** for the latest goal, observed overlap, commits, tests and expandable reviews. Select **New dev task**, describe the change and give each worker separate repository paths. Separate files with commas and end directory names with a slash. Use **Top up team budget** if needed, then **Start coding**. Each worker must make a real change. [Phase 6 run and branch guide](PHASE6.md).

## Team · Discuss a goal

See the [first team run](TEAM-RUN.md). Choose a new goal or run `node team.mjs "Your goal"` in a dedicated Orca terminal. This six-task workflow uses the three existing pet chats. Mochi assigns the work. Each worker receives the other draft. Mochi receives both drafts and reviews. The controller registers native Run dependencies, checks ready tasks, forwards messages and records replies. Earlier runs remain in SQLite and Orca.

The prompt requests read-only analysis. The chats retain their actual Orca permissions. Avoid simultaneous messages from other clients. After a failure the controller waits for the sibling and skips the summary. Inspect native tasks and sessions before retrying an interrupted request. Each pet starts a discussion with at least 35K. The team refill brings pets below 40K up to at least 40K in 5K steps, granting only the local shortfall. Six calls can overrun the balance.

## Treehouse

Click the floor to move Ran. Click a pet or the paw to switch. Adoption opens a separate chat. Click a snack or drag it onto the selected pet or blue bowl. The bag adds local budget. Enter sends a message. The smile opens quick phrases. The envelope shows history and can start a fresh chat. Archived messages stay available for reading. Use Sync after external activity.

The [art checklist](ART-HANDOFF.md) describes the assets. Replace room.png at 1585:992. The 1× pixel exports go in web/art/pets/. Cat frames cover idle, work, hungry, wait, eat and happy. Seal and Bunny use one frame each with a stepped hop. Update the source palette keys in web/pixels.js when changing art colors. Positions in web/art.js set the foot center and nominal width. The book and game share the same palette and pixel renderer. Restart and refresh after editing.

## CLI and budget

Run from the workspace root. The pet CLI needs no npm dependencies. Set ORCA_BIN to override the default macOS Orca executable. Hatch each pet only once. A third argument chooses the model for a new chat, default gpt-6.3-astra.

~~~sh
node pet.mjs hatch Mochi
node pet.mjs stats Mochi
node pet.mjs pantry
node pet.mjs grant 50000
node pet.mjs feed Mochi onigiri
node pet.mjs talk Mochi "What would you like to do today?"
node pet.mjs status Mochi
node pet.mjs history Mochi
~~~

Grant and feed accept an optional unique event ID. Replays are rejected. Berry adds 5,000, onigiri 25,000 and bento 50,000. Reject deposits over the 50,000 bowl capacity. Hunger is 100 × (1 − balance / 50,000), rounded and clamped to 0–100. New turns require 16,000, a provisional threshold based on a short chat. Work can overrun and leave debt. Direct Orca messages bypass this gate. Local food and grants cannot buy tokens, change provider limits or expand context.

Codex usage comes from read-only Orca agent-session-domain.db mappings and Codex state_5.sqlite threads.tokens_used deltas including cached inputs. These counts measure usage, not price. The first sync establishes a baseline for older chats. New chats start at zero. The meters table initializes automatically. Stats, status, feed and talk sync on demand. If a counter lags, check stats again. Check missing data, changed threads or decreasing counts before sending. Private formats were verified on Orca 1.4.309 and can change.

Talk follows a real request. Status checks once. Idle means empty, working means active, blocked or waiting needs Orca, done indicates a reply, error means failure and unknown means insufficient data. Verify code separately. Timeouts never automatically resend. Arguments can appear in process listings.

## Local data

Each primary workspace owns an ignored .tokengotchi/pets.sqlite with plaintext messages. Apply schema.sql once, initialize workspace and enable foreign_keys and recursive_triggers on every connection. Times use Unix milliseconds. Keep scripts away from Orca’s internal database. The chat cache reads text from up to 100 recent Orca entries per sync and records sync time. Orca retains full history. Optional .tokengotchi/english.json maps SHA-256 message hashes to English display text without rewriting originals.

~~~mermaid
erDiagram
  pets ||--o{ sessions : owns
  sessions ||--o| session_status : observes
  sessions ||--o{ messages : records
  sessions o|--o{ runs : coordinates
  runs ||--o{ tasks : contains
  tasks ||--o{ dependencies : waits
  tasks ||--o{ attempts : tries
  sessions o|--o{ attempts : executes
  pets o|--o{ budget_events : feeds
  sessions o|--o{ budget_events : consumes
~~~

Pets own multiple sessions with optional bots. Deduplicate on session_id and source_id, preserve unknowns and UPSERT status with blocked and waiting taking priority. Confirm ready_tasks in Orca and log each attempt. Count actual test results. Budget events start at zero and have stable IDs. Rate windows are shared by provider, account alias, quota type and window. Never infer token counts from percentages.

[Orca CLI](https://orca.dev/docs/cli/reference) · [Status types](https://github.com/stablyai/orca/blob/03f60c9d42a73522d9696d0209827500d2bf06d2/src/shared/agent-status/contracts/agent-status-types.ts)
