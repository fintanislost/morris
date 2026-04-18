# Releasing Morris Desktop

Morris releases are cut by pushing a `v*` git tag. GitHub Actions
(`.github/workflows/release.yml`) builds native installers for Windows
and Linux, then uploads them to a **draft** release. macOS builds are
temporarily disabled (see "Known caveats" below).

## Cutting a release

```bash
git checkout main
git pull --ff-only
git tag v0.2.0     # semver
git push origin v0.2.0
```

Watch the workflow at `https://github.com/<owner>/morris/actions`. When
it finishes (~15–25 min):

1. Open the draft release under the GitHub "Releases" tab.
2. Verify all expected artifacts are attached:
   - `morris_X.Y.Z_x64-setup.exe` and `morris_X.Y.Z_x64_en-US.msi` (Windows)
   - `morris_X.Y.Z_amd64.AppImage`, `morris_X.Y.Z_amd64.deb` (Linux)
3. Smoke-test at least the Windows `.msi` on a clean VM or test machine.
4. Edit the release notes (the workflow seeds a stub — replace with
   real notes from `CHANGELOG.md` or from `git log`).
5. Click **Publish release**.

## Known caveats

- **User-data safety:** Drizzle migrations run on every app start against
  the existing `morris.db`. Schema changes in new versions apply cleanly;
  user data is preserved. Automatic daily backups live in
  `<app-data>/backups/` — see [docs/DESKTOP.md](DESKTOP.md) for restore
  procedure.
- **macOS builds are disabled in CI.** macOS runners cost 10× Linux minutes on
  GitHub's free tier, so mac builds are commented out of the matrix until a
  Mac test device + code-signing certs are available. A contributor with a
  Mac can still run `pnpm tauri:build` locally to produce a `.dmg`.
- **Code signing is not wired.** Windows will show "Unknown Publisher" and
  SmartScreen warning on first launch. Users can bypass via right-click →
  Open. Fixing this requires buying certs and wiring them into the
  workflow — tracked as follow-up.
- **No auto-updater.** End users have to download new installers manually
  for now.
- The Node sidecar version is pinned in `scripts/fetch-node-sidecar.mjs`
  (`NODE_VERSION`). Bumping it is a separate PR.

## Manually re-running a failed release

If one platform fails, you can re-run just that job from the Actions page
("Re-run failed jobs"). The other platforms' artifacts stay on the draft
release untouched.

To cut a completely new release, bump the tag (`v0.2.1`) rather than
force-pushing the old one.
