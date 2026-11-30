// Dev helper: launches the app offscreen and saves screenshots to /tmp. Run: xvfb-run electron --no-sandbox test/shot.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
require('../main.js');
app.whenReady().then(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let w; while (!(w = BrowserWindow.getAllWindows()[0])) await wait(200);
  const shot = async (n) => fs.writeFileSync(`/tmp/${n}.png`, (await w.webContents.capturePage()).toPNG());
  const js = (c) => w.webContents.executeJavaScript(c).catch((e) => { console.log("STEPFAIL", String(e.message).slice(0,80), c.slice(0,60)); });
  const errs = []; w.webContents.on('console-message', (_e, lvl, msg) => { if (lvl >= 2) errs.push(msg); });
  await wait(5000); await shot('home');
  await js(`document.querySelector('[data-page=search]').click()`);
  await js(`document.getElementById('q').value='arijit singh'; document.getElementById('q').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))`);
  await wait(3500);
  await js(`document.querySelector('#stabs [data-t=album]').click()`); await wait(3500); await shot('albums');
  await js(`document.querySelector('.card').click()`); await wait(3500); await shot('album');
  await js(`document.querySelector('.song').click()`); await wait(7000); await js(`document.getElementById('lyricsbtn').click()`); await wait(1500); await shot('full'); await js(`document.getElementById('closefull').click()`); await js(`document.querySelector('[data-page=home]').click()`); await wait(2500); await shot('home2'); await js(`document.querySelector('[data-page=search]').click()`);
  await js(`document.querySelector('.song [data-a=m]').click()`); await wait(500); await shot('menu');
  await js(`document.querySelector('[data-page=explore]').click()`); await wait(4000); await shot('explore'); await js(`document.querySelector('.card').click()`); await wait(3500); await shot('mood'); await js(`document.querySelector('[data-page=library]').click()`); await wait(300); await js(`document.querySelector('[data-t=stats]').click()`); await wait(300); await shot('stats'); await js(`document.querySelector('[data-page=settings]').click()`); await wait(800); await js(`document.getElementById('acbtn').click()`); await wait(3000); await js(`document.getElementById('content').scrollTop=620`); await shot('settings');
  await js(`window.api.storeGet().then(r=>{const d=r.data||{};const mk=(i)=>({id:'x'+i,title:'Song number '+i,artist:'Artist '+i,thumb:'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',duration:200});d.history=[1,2,3,4,5,6,7,8,9,10,11,12].map(mk);d.stats=d.stats||{plays:{},seconds:0,artists:{}};d.stats.plays={x1:12,x2:9,x3:5};d.settings=d.settings||{};return window.api.storeSet(d)})`); await wait(800); w.webContents.reload(); await wait(5000); await shot('home3'); await js(`document.querySelector('#side [data-page=settings]').click()`); await wait(500); await js(`document.getElementById('page').scrollTop=0;document.getElementById('content').scrollTop=99999`); await wait(300); await shot('about');
  console.log('ACCODE:', await js(`document.getElementById('accode')?.innerText`)); console.log('JS ERRORS:', JSON.stringify(errs));
  app.quit();
});
