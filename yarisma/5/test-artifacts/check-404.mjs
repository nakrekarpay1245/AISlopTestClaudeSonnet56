import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({headless:true,args:['--no-sandbox']});
const page = await browser.newPage();
page.on('response', response => { if (response.status() >= 400) console.log(response.status(), response.url()); });
await page.goto('http://127.0.0.1:5173/', {waitUntil:'networkidle0'});
await browser.close();
