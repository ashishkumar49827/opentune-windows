// Dev helper: launches the app offscreen, searches, opens settings, saves screenshots. Run: xvfb-run electron test/shot.js
const { app, BrowserWindow } = require('electron');
const path = require('path'); const fs = require('fs');
process.argv.push('--no-sandbox');
app.commandLine.appendSwitch('no-sandbox');
require('../main.js');
app.whenReady().then(async () => {
  await new Promise((r) => setTimeout(r, 2500));
  const w = BrowserWindow.getAllWindows()[0];
  const shot = async (n) => fs.writeFileSync(`/tmp/${n}.png`, (await w.webContents.capturePage()).toPNG());
  const js = (c) => w.webContents.executeJavaScript(c);
  await shot('home');
  await js(`document.querySelector('[data-page=search]').click()`);
  await js(`document.getElementById('q').value='arijit singh'; doSearchHook=1`).catch(()=>{});
  await js(`document.getElementById('q').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))`);
  await new Promise((r) => setTimeout(r, 4000)); await shot('search');
  await js(`document.querySelector('[data-page=settings]').click()`);
  await new Promise((r) => setTimeout(r, 500)); await shot('settings');
  console.log('errors?', await js(`document.getElementById('status').textContent`));
  app.quit();
});
