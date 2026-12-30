import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({headless:true,args:['--no-sandbox']});
for (const viewport of [{width:1920,height:1080},{width:1366,height:768},{width:2560,height:1440},{width:1280,height:720}]) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.goto('http://127.0.0.1:5173/', {waitUntil:'networkidle0'});
  await new Promise(r=>setTimeout(r,500));
  const metrics = await page.evaluate(() => {
    const rect = selector => { const r=document.querySelector(selector)?.getBoundingClientRect(); return r ? {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),bottom:Math.round(r.bottom)} : null; };
    return {
      canvas: {w:document.querySelector('canvas').width,h:document.querySelector('canvas').height},
      panel:rect('.menu-panel'), button:rect('.primary-button'), howto:rect('.how-to'),
      boardTop:rect('.topbar'), footer:rect('.bottombar'),
      font:document.fonts.check('50px "Cormorant Garamond"'),
      scroll:document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
      panelScroll:document.querySelector('.menu-panel').scrollHeight > document.querySelector('.menu-panel').clientHeight,
    };
  });
  console.log(JSON.stringify({viewport,...metrics}));
  await page.close();
}
await browser.close();
