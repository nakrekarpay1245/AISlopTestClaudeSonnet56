import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-frame-rate-limit']});
const page = await browser.newPage();
await page.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await page.goto('http://127.0.0.1:5173/', {waitUntil:'domcontentloaded', timeout:60000});
await page.keyboard.press('Enter');
await new Promise(r=>setTimeout(r,1500));
const result = await page.evaluate(()=>new Promise(resolve=>{
  const samples=[]; let last=performance.now(); const start=last;
  function sample(now){ samples.push(now-last); last=now; if(now-start<2500) requestAnimationFrame(sample); else { samples.sort((a,b)=>a-b); resolve({median:samples[Math.floor(samples.length/2)],p95:samples[Math.floor(samples.length*.95)],max:samples[samples.length-1],fps:1000/(samples.reduce((a,b)=>a+b,0)/samples.length)}); } }
  requestAnimationFrame(sample);
}));
console.log(result);
await browser.close();
