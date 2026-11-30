# How this app is built (step by step)

1. **Idea.** The Android OpenTune app is a YouTube Music client. Windows cannot run Android code, so we rebuild the same idea with web tech inside Electron (a Chromium window plus Node.js).
2. **Project.** `npm init`, then `npm i youtubei.js electron electron-builder`. `package.json` names `main.js` as the entry file.
3. **Backend (`src/ytm.js`).** youtubei.js talks to YouTube Music: `search()` finds songs, `streamUrl()` gets an audio link (tries several client types, then yt-dlp), `lyrics()` asks lrclib.net.
4. **Main process (`main.js`).** Opens the window, caches stream links for 5 hours (this is why songs start fast), saves your data to a JSON file, handles media keys, and adds headers so googlevideo accepts the audio request.
5. **Bridge (`preload.js`).** Safe doorway: the UI can call only the listed functions (`window.api.search(...)`).
6. **UI (`renderer/`).** `index.html` is the layout, `style.css` the Material 3 look (dark, rounded, accent color), `app.js` the logic: pages (Home, Search, Library, Settings), player, queue, lyrics sync, settings saved on every change.
7. **Speed tricks.** Hover on a song or the top 3 search results prefetches the link. When a song starts, the next queue song is prefetched.
8. **Test.** `npm test` checks search works. `npm start` to try the app.
9. **Package.** `npm run dist` runs electron-builder to make `OpenTune Windows Setup.exe` and a portable .exe. The GitHub Actions file `.github/workflows/build-windows.yml` does this on a free Windows machine.
10. **License.** GPL-3.0-or-later. Credit OpenTune in the README and About page.
