import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const frontendBase = process.env.FRONTEND_BASE || "http://127.0.0.1:5500/frontend";
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});

try {
  const page = await browser.newPage();
  const pageErrors = [];
  const geocodingRequests = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    if (request.url().startsWith("https://geocoding-api.open-meteo.com/v1/search")) {
      geocodingRequests.push(request.url());
      request.respond({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ results: [{ name: "Casablanca", country: "Maroc", country_code: "MA", latitude: 33.5731, longitude: -7.5898, admin1: "Casablanca-Settat" }] }),
      });
      return;
    }
    request.continue();
  });
  await page.goto(`${frontendBase}/catalogue.html`, { waitUntil: "networkidle0" });

  const initialText = await page.$eval(".filter-panel", (element) => element.innerText);
  assert.ok(!initialText.includes("Étoiles"), "Les étoiles ne doivent pas être un filtre global");

  const expectedHeadings = {
    "Hôtels & Riads": "Classement",
    Vols: "Compagnie aérienne",
    "Location de voiture": "Marque",
    "Taxi/Transferts": "Type de véhicule",
    Excursions: "Durée",
  };

  for (const [type, heading] of Object.entries(expectedHeadings)) {
    await page.$$eval('input[name="type"]', (inputs) => inputs.forEach((input) => { input.checked = false; }));
    await page.$eval('input[name="type"]', (input, selectedType) => {
      const target = [...document.querySelectorAll('input[name="type"]')].find((candidate) => candidate.value === selectedType);
      target.checked = true;
      target.dispatchEvent(new Event("change", { bubbles: true }));
    }, type);
    const state = await page.$$eval("[data-filter-type]", (groups) => groups
      .filter((group) => !group.hidden)
      .map((group) => ({ type: group.dataset.filterType, text: group.innerText })));
    assert.equal(state.length, 1, `${type} doit afficher un seul groupe de propriétés`);
    assert.equal(state[0].type, type, `${type} doit afficher ses propres propriétés`);
    assert.ok(state[0].text.includes(heading), `${type} doit proposer le filtre « ${heading} »`);
  }

  async function selectType(type) {
    await page.$$eval('input[name="type"]', (inputs) => inputs.forEach((input) => { input.checked = false; }));
    await page.$eval('input[name="type"]', (input, selectedType) => {
      const target = [...document.querySelectorAll('input[name="type"]')].find((candidate) => candidate.value === selectedType);
      target.checked = true;
      target.dispatchEvent(new Event("change", { bubbles: true }));
    }, type);
  }

  // Attentes calculées depuis l'API : le script reste valable si le jeu de démonstration évolue.
  const catalogue = await page.evaluate(async () => {
    const response = await fetch(`${window.APP_CONFIG?.apiBase || "http://127.0.0.1:8080"}/api/offers/search?size=100`);
    return (await response.json()).content;
  });
  const expectCount = async (expected, message) => {
    const text = await page.$eval("#result-count", (element) => element.textContent);
    assert.equal(Number(text.match(/\d+/)?.[0] ?? -1), expected, `${message} (attendu ${expected}, affiché « ${text} »)`);
  };
  const checkFirst = (name) => page.$eval(`input[name="${name}"]`, (input) => {
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return input.value;
  });

  await selectType("Hôtels & Riads");
  await page.$eval('input[name="hotelStars"][value="5"]', (input) => {
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expectCount(catalogue.filter((offer) => offer.type === "HOTEL" && offer.stars === 5).length, "Le filtre 5 étoiles doit conserver exactement les hôtels 5 étoiles");

  await selectType("Vols");
  const airline = await checkFirst("airline");
  await expectCount(catalogue.filter((offer) => offer.type === "FLIGHT" && offer.airline === airline).length, `Le filtre « ${airline} » doit conserver ses vols`);

  await selectType("Location de voiture");
  const brand = await checkFirst("carBrand");
  await expectCount(catalogue.filter((offer) => offer.type === "CAR" && offer.brand === brand).length, `Le filtre « ${brand} » doit conserver ses voitures`);

  await page.click("#clear-filters");
  await page.type("#city-filter", "Casa");
  await new Promise((resolve) => setTimeout(resolve, 1000));
  assert.ok(geocodingRequests.length >= 1, "La saisie d'une ville doit interroger l'API de géocodage");
  assert.equal(await page.$$("#filter-city-suggestions .city-item").then((items) => items.length), 1, "La réponse API doit produire une suggestion de ville");
  await page.click("#filter-city-suggestions .city-item");
  assert.equal(await page.$eval("#city-filter", (input) => input.value), "Casablanca", "La ville doit provenir de la suggestion API");
  await expectCount(catalogue.filter((offer) => (offer.cityName || "").toLowerCase().includes("casablanca")).length, "Casablanca doit filtrer les offres correspondantes");

  const price = await page.$eval("#price-filter", (input) => ({ min: Number(input.min), max: Number(input.max), value: Number(input.value) }));
  assert.equal(price.value, price.max, "Le prix initial ne doit exclure aucune offre");
  assert.ok(price.max > price.min, "La plage de prix doit être calculée depuis les offres");
  assert.deepEqual(pageErrors, [], "Le catalogue ne doit produire aucune erreur JavaScript");
  console.log(`Filtres catalogue validés : 5 catégories, prix ${price.min}–${price.max} MAD.`);
} finally {
  await browser.close();
}
