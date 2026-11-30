// Dev helper: launches the app offscreen and saves screenshots to /tmp. Run: xvfb-run electron --no-sandbox test/shot.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
require('../main.js');
app.whenReady().then(async () => {
  const w = BrowserWindow.getAllWindows()[0];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (n) => fs.writeFileSync(`/tmp/${n}.png`, (await w.webContents.capturePage()).toPNG());
  const js = (c) => w.webContents.executeJavaScript(c);
  const errs = []; w.webContents.on('console-message', (_e, lvl, msg) => { if (lvl >= 2) errs.push(msg); });
  await wait(5000); await shot('home');
  await js(`document.querySelector('[data-page=search]').click()`);
  await js(`document.getElementById('q').value='arijit singh'; document.getElementById('q').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))`);
  await wait(3500);
  await js(`document.querySelector('#stabs [data-t=album]').click()`); await wait(3500); await shot('albums');
  await js(`document.querySelector('.card').click()`); await wait(3500); await shot('album');
  await js(`document.querySelector('.song [data-a=m]').click()`); await wait(500); await shot('menu');
  await js(`document.querySelector('[data-page=explore]').click()`); await wait(4000); await shot('explore'); await js(`document.querySelector('.card').click()`); await wait(3500); await shot('mood'); await js(`document.querySelector('[data-page=library]').click()`); await wait(300); await js(`document.querySelector('[data-t=stats]').click()`); await wait(300); await shot('stats'); await js(`document.querySelector('[data-page=settings]').click()`); await wait(500); await js(`document.querySelector('[data-page=settings]').click()`); await wait(800); await js(`document.getElementById('acbtn').click()`); await wait(3000); await js(`document.getElementById('content').scrollTop=620`); await shot('settings');
  console.log('ACCODE:', await js(`document.getElementById('accode')?.innerText`)); console.log('JS ERRORS:', JSON.stringify(errs));
  app.quit();
});
