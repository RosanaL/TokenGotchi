# Distributing TokenGotchi on macOS

The current target is Apple silicon with macOS 13.5 or later. Build on a Mac with the Apple developer tools, the official Node.js 24 binary distribution including its license, and Python 3. The installer build uses a virtual environment. End users do not need those tools.

## Build a local preview

From the repository root, run the following in one shell.

```sh
npm ci
npm test
python3 -m venv .dmg
.dmg/bin/python -m pip install -r desktop/dmg-requirements.txt
export DMGBUILD="$PWD/.dmg/bin/dmgbuild"
npm run dmg
```

The build creates `dist/TokenGotchi-0.5.0-macOS-arm64-preview.dmg` and a SHA-256 file. The app and bundled Node executable use local ad hoc signatures with the hardened runtime enabled. The Node process alone has the JIT entitlement. A preview has no Apple ticket. Keep it for local testing. Gatekeeper may block downloads on other Macs.

## Prepare a public release

1. Use a Mac signed into the Apple Developer Program. In Xcode's account settings, select the correct team and manage certificates. Create or import a **Developer ID Application** identity with its private key. Keep credentials and exported identities out of the repository.
2. Run `security find-identity -v -p codesigning` locally to find the full identity label.
3. Run `xcrun notarytool store-credentials TokenGotchi` and complete the interactive prompts. Keep the app-specific password or API key in Keychain. This step validates the credentials with Apple.
4. In the same shell as the preview build, set the identity label and Keychain profile. Replace the sample identity with the exact value for your team.

```sh
export TG_SIGN_IDENTITY='Developer ID Application: Your Name (TEAMID)'
export TG_NOTARY_PROFILE='TokenGotchi'
npm run release:mac
```

This command builds and signs the inner executable, app and disk image, then **submits the DMG to Apple**. It waits for acceptance, staples and validates the ticket, checks Gatekeeper, mounts the image read-only and verifies the app and the Applications link. A missing identity or profile stops the release before submission. A failed check leaves no new final release filename. Files containing `-pending-` are incomplete.

Review the result using `xcrun notarytool log SUBMISSION_ID --keychain-profile TokenGotchi`. Investigate any warnings. A rejected build must be corrected and submitted again.

## Before publishing

- Test the downloaded, quarantined DMG on a clean Mac. Drag the app into Applications, eject the disk and launch the installed copy. Verify a fresh personal treehouse and confirm it survives a quit and relaunch.
- Test a Mac with a previous TokenGotchi checkout. Existing conversations and budgets should remain in that workspace.
- Verify the published download against its checksum using `shasum -a 256 -c NAME.dmg.sha256` from its containing directory.
- Only attach the final DMG and its checksum to a release after approval. The packaging commands do not publish to GitHub.

[Apple notarization overview](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) · [Customizing the notarization workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow)
