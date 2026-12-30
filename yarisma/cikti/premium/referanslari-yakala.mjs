import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

chromium.setGraphicsMode = true;
const out = path.resolve('referans');
fs.mkdirSync(out, {recursive: true});
const browser = await puppeteer.launch({
  executablePath: await chromium.executablePath(),
  headless: 'shell',
  args: chromium.args,
  defaultViewport: {width: 1440, height: 900, deviceScaleFactor: 1},
});
const sites = [
  {id: 'github-portfolio', url: 'http://nakrekarpay1245.github.io/'},
  {id: 'agency', url: 'https://erkanyaprakagency.netlify.app/'},
];
const report = [];
for (const site of sites) {
  const page = await browser.newPage();
  try {
    await page.goto(site.url, {waitUntil: 'domcontentloaded', timeout: 45000});
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const info = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const heading = document.querySelector('h1');
      const headingStyle = heading ? getComputedStyle(heading) : null;
      const vars = {};
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (rule.style) {
              for (const name of rule.style) {
                if (name.startsWith('--')) vars[name] = rule.style.getPropertyValue(name).trim();
              }
            }
          }
        } catch {}
      }
      return {
        title: document.title,
        url: location.href,
        body: {fontFamily: body.fontFamily, color: body.color, backgroundColor: body.backgroundColor},
        heading: heading ? {text: heading.textContent, fontFamily: headingStyle.fontFamily, fontSize: headingStyle.fontSize, fontWeight: headingStyle.fontWeight, color: headingStyle.color} : null,
        cssVariables: vars,
      };
    });
    const file = path.join(out, `${site.id}.png`);
    await page.screenshot({path: file, fullPage: false});
    report.push({...site, ...info, screenshot: path.relative(process.cwd(), file)});
    console.log('REFERANS', site.id, info.title);
  } catch (error) {
    report.push({...site, error: String(error)});
    console.error('REFERANS_HATASI', site.id, String(error));
  } finally {
    await page.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(out, 'referans.json'), JSON.stringify(report, null, 2));
