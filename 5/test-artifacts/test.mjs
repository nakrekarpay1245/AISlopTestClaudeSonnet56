import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
  defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', msg => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
page.on('pageerror', err => errors.push(`page: ${err.message}`));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle0' });
await new Promise(r => setTimeout(r, 1200));
console.log('menu title:', await page.title());
console.log('menu heading:', await page.$eval('h1', el => el.textContent));
await page.screenshot({ path: 'test-artifacts/01-menu.png' });
await page.keyboard.press('Enter');
await new Promise(r => setTimeout(r, 1100));
console.log('after start score:', await page.$eval('.score-hud strong', el => el.textContent));
await page.screenshot({ path: 'test-artifacts/02-playing.png' });
await new Promise(r => setTimeout(r, 2200));
console.log('after first food score:', await page.$eval('.score-hud strong', el => el.textContent));
console.log('length:', await page.$eval('.run-stats div:nth-child(2) strong', el => el.textContent));
await page.screenshot({ path: 'test-artifacts/03-ate-food.png' });
await new Promise(r => setTimeout(r, 3200));
const phase = await page.evaluate(() => document.querySelector('main')?.className);
console.log('phase class:', phase);
console.log('gameover visible:', await page.$eval('.gameover-panel h2', el => el.textContent).catch(() => 'not visible'));
console.log('final score:', await page.$eval('.final-score strong', el => el.textContent).catch(() => 'n/a'));
await page.screenshot({ path: 'test-artifacts/04-gameover.png' });
await page.keyboard.press('Enter');
await new Promise(r => setTimeout(r, 1200));
console.log('restart score:', await page.$eval('.score-hud strong', el => el.textContent));
console.log('restart length:', await page.$eval('.run-stats div:nth-child(2) strong', el => el.textContent));
await page.screenshot({ path: 'test-artifacts/05-restarted.png' });
await page.keyboard.press('KeyP');
await new Promise(r => setTimeout(r, 300));
console.log('pause visible:', await page.$eval('.compact-panel h2', el => el.textContent).catch(() => 'not visible'));
await page.keyboard.press('KeyP');
await page.keyboard.press('KeyM');
console.log('mute label:', await page.$eval('.icon-button', el => el.getAttribute('aria-label')));
console.log('errors:', JSON.stringify(errors));
await browser.close();
