# OpenTune Windows

A free, open-source Windows music player in the style of [OpenTune](https://github.com/Arturo254/OpenTune) (Android, by Arturo254). Built with Electron and [youtubei.js](https://github.com/LuanRT/YouTube.js) (YouTube Music InnerTune API). Licensed GPL-3.0-or-later, same family as OpenTune. Not affiliated with YouTube or Google.

Features: search with suggestions, instant playback (stream links are prefetched), queue with auto-related songs, synced lyrics (lrclib.net), likes, history, library, dynamic color from album art, volume normalization, skip silence, tempo and pitch control, media keys, themes (dark/light/pure black), many settings.

## Run
    npm install
    npm start

## Get the Windows installer (.exe)
Push to GitHub, open the Actions tab, run "Build Windows installer", download the artifact `OpenTune-Windows` (setup and portable .exe). Or locally on Windows: `npm run dist` (output in `dist/`).

See docs/BUILD-GUIDE.md for a step-by-step explanation of how the app is built.

## Streaming note
Stream links come from YouTube's unofficial API. If a song says "Stream nahi mila", update with `npm update youtubei.js` or install yt-dlp (it is used as a fallback). For personal use only.
