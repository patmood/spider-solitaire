# Spider Solitaire

A mobile-first, four-suit Spider Solitaire game played with two standard 52-card decks. The game runs entirely in the browser, with no framework or runtime dependencies. The board and its full undo history save in this browser. Starting a new game replaces that save.

```sh
npm ci
npm run build
python3 -m http.server 8000 --directory public
```

Open `http://localhost:8000` locally. Run `npm test` to build and check the game rules and undo history with Node's built-in test runner.

## Install on iPhone

Open the HTTPS site in Safari and tap **Share → Add to Home Screen**. If Safari shows **Open as Web App**, leave it on, then tap **Add**. Open the installed app once while online to download the game for offline play.

The game checks for updates when opened or brought back to the foreground. If **Update** appears, tap it when ready; the app reloads and restores the board and undo history. Clearing the app’s site data removes the download and saved game.

## GitHub Pages

In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The **Deploy to GitHub Pages** workflow tests the game and publishes `public/` on pushes to `main`. If enabling Pages after the first push, run the workflow from the **Actions** tab.
