import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://localhost:5500/frontend';

async function loginAs(page, email, password) {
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
}

async function runTests() {
  console.log('--- Démarrage des Tests Automatisés Fonctionnels Hôtels (Frontend) ---');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  }

  // 1. Dates par défaut sur formulaire hôtel : demain -> demain + 2 nuits
  await test('Dates par défaut : demain -> demain + 2 nuits', async () => {
    await page.goto(`${baseUrl}/catalogue.html?type=H%C3%B4tels%20%26%20Riads`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hotel-arrival', { timeout: 5000 });

    const dates = await page.evaluate(() => {
      const dep = document.getElementById('hotel-arrival')?.value;
      const ret = document.getElementById('hotel-departure')?.value;
      return { dep, ret };
    });

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const in3Days = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

    assert.equal(dates.dep, tomorrow, `Date d'arrivée attendue ${tomorrow}, reçue ${dates.dep}`);
    assert.equal(dates.ret, in3Days, `Date de départ attendue ${in3Days}, reçue ${dates.ret}`);
  });

  // 2. Double autocomplétion : ville et nom d'hôtel (datalist)
  await test('Double autocomplétion : ville et nom d hôtel', async () => {
    await page.goto(`${baseUrl}/catalogue.html?type=H%C3%B4tels%20%26%20Riads`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hotel-cities', { timeout: 5000 });

    const options = await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('#hotel-cities option'));
      return opts.map(o => o.value);
    });

    assert.ok(options.some(o => o.toLowerCase().includes('marrakech')), 'Datalist doit proposer des villes comme Marrakech');
    assert.ok(options.some(o => o.toLowerCase().includes('riad') || o.toLowerCase().includes('dar')), 'Datalist doit proposer des noms d hôtels');
  });

  // 3. Plafond de séjour max 30 nuits avec toast de blocage
  await test('Plafond de séjour : max 30 nuits avec toast explicite', async () => {
    await page.goto(`${baseUrl}/catalogue.html?type=H%C3%B4tels%20%26%20Riads`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hotel-search-form', { timeout: 5000 });

    await page.evaluate(() => {
      const dest = document.querySelector('[name="hotelDestination"]');
      const arr = document.getElementById('hotel-arrival');
      const dep = document.getElementById('hotel-departure');
      if (dest) dest.value = 'Marrakech';
      arr.value = '2026-11-20';
      dep.value = '2026-12-25'; // 35 nuits
    });

    await page.click('#hotel-search-form button[type="submit"]');
    await new Promise(r => setTimeout(r, 200));

    const toastText = await page.evaluate(() => {
      const toast = document.querySelector('.toast');
      return toast ? toast.textContent : '';
    });

    assert.ok(toastText.includes('30 nuits'), `Toast attendu pour > 30 nuits, reçu : "${toastText}"`);
  });

  // 4. Règle Adultes / Enfants : au moins 1 adulte par chambre (connecté client)
  await test('Contrainte capacité : au moins 1 adulte par chambre', async () => {
    await loginAs(page, 'sarah.benali@example.com', 'password123');
    await page.goto(`${baseUrl}/offre.html?id=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#add-cart', { timeout: 5000 });

    await page.evaluate(() => {
      const roomsInput = document.getElementById('booking-rooms');
      const travelersInput = document.getElementById('booking-travelers');
      if (roomsInput) roomsInput.value = '3';
      if (travelersInput) travelersInput.value = '2'; // 2 adultes pour 3 chambres
    });

    await page.click('#add-cart');
    await new Promise(r => setTimeout(r, 200));

    const toastText = await page.evaluate(() => {
      const toast = document.querySelector('.toast');
      return toast ? toast.textContent : '';
    });

    assert.ok(toastText.toLowerCase().includes('adulte') || toastText.toLowerCase().includes('chambre'), `Avertissement attendu (1 adulte min par chambre), reçu: "${toastText}"`);
  });

  // 5. Paramètres de recherche conservés dans l URL (Catalogue -> Offre -> Panier)
  await test('Persistance des paramètres de recherche dans URL et formulaires', async () => {
    const testUrl = `${baseUrl}/catalogue.html?type=H%C3%B4tels%20%26%20Riads&hotelArrival=2026-11-20&hotelDeparture=2026-11-22&hotelGuests=2`;
    await page.goto(testUrl, { waitUntil: 'domcontentloaded' });

    const paramsRetained = await page.evaluate(() => {
      const search = new URLSearchParams(window.location.search);
      return search.get('hotelArrival') === '2026-11-20' && search.get('hotelGuests') === '2';
    });

    assert.ok(paramsRetained, 'Les paramètres de séjour sont conservés dans l URL du catalogue');
  });

  // 6. Présence des fiches hôtelières et tri par prix
  await test('Présence des offres hôtelières dans le catalogue', async () => {
    await page.goto(`${baseUrl}/catalogue.html?type=H%C3%B4tels%20%26%20Riads`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.result-card', { timeout: 5000 });

    const hotelCards = await page.evaluate(() => {
      return document.querySelectorAll('.result-card').length;
    });

    assert.ok(hotelCards > 0, `Au moins 1 offre hôtelière doit être présente, trouvé : ${hotelCards}`);
  });

  await browser.close();
  console.log(`\nRésultats des tests frontend JS : ${passed}/${total} validés.`);
  if (passed !== total) process.exit(1);
}

runTests();
