# Spider Solitaire

A mobile-first, one-suit Spider Solitaire game. The game runs entirely in the browser, with no framework or runtime dependencies. Undo stores the current game's full history in memory. Reloading the page or starting a new game clears it.

```sh
npm ci
npm run build
python3 -m http.server 8000 --directory public
```

Open `http://localhost:8000` locally. Run `npm test` to build and check the game rules and undo history with Node's built-in test runner.

## GitHub Pages

In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The **Deploy to GitHub Pages** workflow tests the game and publishes `public/` on pushes to `main`. If enabling Pages after the first push, run the workflow from the **Actions** tab.
