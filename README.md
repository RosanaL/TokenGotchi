<div align="center">
  <img src="docs/images/desktop-icon.png" width="110" alt="Mochi inside a blue pocket pet device">
  <h1>TokenGotchi</h1>
  <p><strong>Raise a little team of AI coding agents on your Mac.</strong></p>
  <p>Feed them tokens. Give them a goal. Watch them work together.</p>
  <p><a href="#open-the-treehouse">Get started</a> · <a href="#meet-the-team">Meet the team</a> · <a href="#give-them-a-project">Try a project</a> · <a href="GUIDE.md">Technical guide</a></p>
</div>

![Three pixel pets in an illustrated treehouse with Mochi’s hunger meter and snacks](docs/images/treehouse.jpg)

TokenGotchi is a Y2K-style virtual pet game for running AI agents. Each pet has its own model, conversation and token budget. Give the captain a goal and two teammates work in parallel, exchange feedback and report back. For coding tasks, each pet gets a separate Git worktree.

## Meet the team

| Pet | Job | What happens in the treehouse |
| --- | --- | --- |
| <img src="web/art/pets/mochi-idle.png" width="36" alt=""> **Mochi** | Captain | Divides the goal, reads both results and decides whether to merge. |
| <img src="web/art/pets/pip.png" width="36" alt=""> **Pip** | Developer | Takes one assignment and reviews Momo’s draft in Team mode. |
| <img src="web/art/pets/momo.png" width="32" alt=""> **Momo** | Tester | Checks a second approach or writes code in a separate set of files. |

Pick a pet and choose **Adopt** or **Customize**. Combine three shapes with five colors, pick a model and give your pet a nickname. A mint bunny called Tofu can be your code reviewer. Renaming a pet keeps its budget and worktree. Changing providers starts a fresh chat and keeps earlier messages in history.

| Make a pet your own | Give the team a goal |
| --- | --- |
| ![A mint bunny called Tofu in the adoption book](docs/images/customize.jpg) | ![The team at night with three different providers](docs/images/night.jpg) |

*Screenshots use sample pets, models and balances.*

## Open the treehouse

**Installing from a DMG** · On an Apple silicon Mac running macOS 13.5 or later, drag TokenGotchi into Applications, eject the disk and open the installed app. Your personal treehouse starts with three empty slots. No source checkout or separate Node installation is needed for personal mode.

The current DMG is a local testing preview. It has no Developer ID signature or Apple notarization. A notarized public build is pending. [Packaging and release instructions](desktop/RELEASE.md)

**Already using TokenGotchi?** Your existing checkout stays selected. To change workspaces, use **View → Choose Development Checkout…** or **Use Personal Treehouse** and relaunch. Each workspace keeps its own pets. Closing the window keeps the service running. Press **⌘Q** to quit when your team is idle.

**Building from source?** Use macOS with Node.js 24, npm and Xcode Command Line Tools. From the checkout, run these commands once.

```sh
npm ci
npm run desktop
open dist/TokenGotchi.app
```

The local build bundles Node.js and the game assets. You can move the app into Applications after the first launch. Keep the checkout if it contains your pets or development environment. Rebuild after changing source files. The app is signed locally for development. No notarized download is provided.

### Connect a model

| Company | Setup |
| --- | --- |
| OpenAI | Install [Orca](https://github.com/stablyai/orca) in Applications, sign in to Codex and register your checkout if using development mode. Personal mode registers its own work folder when needed. Choose a model from Orca’s catalog. |
| Anthropic | Sign in to [Claude Code](https://code.claude.com/docs/en/overview). Choose Sonnet, Opus or Haiku. |
| Google | Choose Google in the pet book. Connect a [Gemini API key](https://aistudio.google.com/apikey) to load available models. Keys entered here stay in memory until the service stops. |

Use one provider or mix several. Claude and Gemini can chat independently. **Codex, Team and Dev use Orca.** The desktop app starts Orca in the background when needed and opens a coordinator tab for team runs. First-time sign-in and approval prompts may still need attention in Orca.

## Give them a project

**Start small.** Select a pet, open the backpack to add local tokens and drag a snack to the bowl. A strawberry gives 5,000 tokens, a rice ball 25,000 and a bento 50,000. A pet needs 16,000 to start a chat. Click the usage total to see where the tokens went.

**Try Team.** Adopt all three pets, select **Team** and give Mochi a goal. Each pet needs at least 35,000 tokens to start. Here’s one you can try.

> Design a first-day tutorial for a new pet owner. Have one teammate outline the steps and the other look for confusing moments. Agree on a three-step version.

**Try Dev.** Choose a development checkout in the View menu. Set up the [three worktrees](GUIDE.md#development-worktrees) first. Give each worker distinct paths, such as `web/style.css` and `web/app.jsx`. The captain reviews both commits. Approval triggers a local merge on `tokengotchi/mochi` and a test run. Check the result before integrating it into your branch. Nothing is pushed automatically.

> [!IMPORTANT]
> Feeding sets a local spending threshold. A turn can run past it. Food never buys credits or changes provider limits. Providers may charge for work. Team shares goals and replies across the selected providers. Dev can send source files and diffs, run tools and execute tests. Use a trusted checkout and review the recipients first.

## Under the hood

The Mac window uses Swift, AppKit and WebKit. React 19 handles the controls and Phaser 3 renders the room in Canvas 2D. A Node.js service listens on `127.0.0.1:4317` and stores plaintext chats and budgets in `~/Library/Application Support/TokenGotchi/Data/` for personal mode or the ignored `.tokengotchi/` folder in a development checkout. Keep these folders private.

For browser development, quit the desktop app and run `npm start` in an Orca terminal. Open [the local treehouse](http://127.0.0.1:4317/). Run `npm test` for offline tests.

[Technical guide](GUIDE.md) · [Art handoff](ART-HANDOFF.md) · [Team walkthrough](TEAM-RUN.md) · [Git workflow](PHASE6.md)
