# Release checklist

1. Keep the ID in manifest.json stable. Match the version there to CHANGELOG.md and docs/release.md. Confirm the repository URL in build.py and manifest.json. The plugin uses [Zotero’s update manifest format](https://www.zotero.org/support/dev/zotero_7_for_developers#updaterdf_updatesjson).
2. Review **Check Paper Map** on GitHub Actions for Windows, Linux and macOS. The matrix checks the model, layout and package. It does not launch Zotero.
3. Test the XPI in a disposable Zotero profile on each available desktop platform. Check installation, Tools menu, tag comparison, line clicks, PDF navigation, clipboard, resizing, disabling and re-enabling. Check a large library and the empty-library state. Record any untested platforms in the release notes.
4. From main, run **Prepare draft release** manually, or use `python build.py` and attach the resulting Paper-Map.xpi and updates.json together to a draft tagged with v and the manifest version. The build hashes the exact package bytes. Never attach a feed created from a different build.
5. Check the draft, screenshots and [forum text](forum.md). A private repository and draft assets cannot serve anonymous updates. When ready, make the repository public and publish as the latest regular release. The latest download URL excludes draft and prerelease assets.
6. Verify both public download URLs in a signed-out browser and test the next update from an earlier build with the same plugin ID. Post the forum announcement only after the links work.

Generated release files are ignored by Git. The repository excludes private library data and local test profiles.
