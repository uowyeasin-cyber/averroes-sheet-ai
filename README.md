# Averroes Sheet AI

[Open the hosted workspace](https://averroes-sheet-ai-ya7.brightgeode2048.chatgpt.site/)

Version 3.0.1 includes Bengali and English spreadsheet commands, receipt review, expense reconciliation and optional account sync.

## Build and check

Run from the project root with Python 3 and Node.js 24.

```sh
python3 package.py
python3 build.py
for test in test.cjs dashboard.cjs schedule.test.cjs brief.test.cjs worker.test.mjs review.test.cjs voice.test.cjs permission.test.cjs ai.test.mjs input.test.cjs
do
  node "$test" || exit 1
done
```

The build creates the downloadable kit in `frontend/SheetAI.zip` and the hosted worker in `dist/server/index.js`. The hosted environment supplies the authenticated account headers and BACKUPS storage. Never expose this worker directly to untrusted identity headers.

## Releases and data

The live app checks for published releases and defers reloads during active work. GitHub alone does not publish to the current host. The downloadable add-in and extension are separate test builds.

Enable device saving and workspace sync only on trusted devices. Review OCR and spreadsheet changes before applying. Do not commit API keys, account credentials, user data or receipt images. Cloud AI requires a separately configured provider.
