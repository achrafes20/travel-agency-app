import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://localhost:5500/frontend';
const preuvesDir = path.resolve('docs/recette/preuves');

if (!fs.existsSync(preuvesDir)) {
  fs.mkdirSync(preuvesDir, { recursive: true });
}

async function loginAs(page, email, password, expectedUrlPart) {
  const cookies = await page.cookies();
  for (const c of cookies) {
    await page.deleteCookie(c);
  }
  await page.goto(`${baseUrl}/connexion.html`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.waitForSelector('#login-email', { timeout: 10000 });
  await page.type('#login-email', email);
  await page.type('#login-password', password);

  await page.click('#login-form button[type="submit"]');
  await new Promise(r => setTimeout(r, 1500));

  if (expectedUrlPart && !page.url().includes(expectedUrlPart)) {
    await page.goto(`${baseUrl}/${expectedUrlPart}`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 1000));
  }
}

async function run() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  const results = [];

  const inspectPage = async (name, action) => {
    const errors = [];
    const failedRequests = [];

    const onConsole = msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    };
    const onResponse = resp => {
      if (resp.status() >= 400) failedRequests.push({ url: resp.url(), status: resp.status() });
    };

    page.on('console', onConsole);
    page.on('response', onResponse);

    try {
      await action();
      await new Promise(r => setTimeout(r, 1500));
      const screenshotPath = path.resolve(preuvesDir, `${name}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      results.push({
        name,
        consoleErrors: [...errors],
        failedRequests: [...failedRequests],
        screenshot: screenshotPath
      });
    } catch (err) {
      results.push({
        name,
        error: err.message,
        consoleErrors: [...errors],
        failedRequests: [...failedRequests]
      });
    } finally {
      page.off('console', onConsole);
      page.off('response', onResponse);
    }
  };

  // 1. Catalogue Hôtels & Riads
  await inspectPage('catalogue_hotels', async () => {
    await page.goto(`${baseUrl}/catalogue.html?type=H%C3%B4tels%20%26%20Riads`, { waitUntil: 'domcontentloaded' });
  });

  // 2. Fiche d'offre hôtel
  await inspectPage('offre_detail_hotel', async () => {
    await page.goto(`${baseUrl}/offre.html?id=1&start=2026-11-20&end=2026-11-22&rooms=1&adults=1&children=0`, { waitUntil: 'domcontentloaded' });
  });

  // 3. Panier client
  await inspectPage('panier_client', async () => {
    await loginAs(page, 'sarah.benali@example.com', 'password123', 'panier.html');
  });

  // 4. Formulaire fournisseur nouvelle offre
  await inspectPage('supplier_new_offer', async () => {
    await loginAs(page, 'karim.idrissi@atlasvoyage.ma', 'password123', 'supplier/index.html');
    await page.goto(`${baseUrl}/supplier/index.html?page=new-offer`, { waitUntil: 'domcontentloaded' });
  });

  await browser.close();
  console.log('--- INSPECTION RESULTS JSON ---');
  console.log(JSON.stringify(results, null, 2));
}

run();
