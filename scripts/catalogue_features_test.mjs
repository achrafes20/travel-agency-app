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
  page.on("pageerror", (err) => pageErrors.push(err.message));

  console.log("1. Chargement de catalogue.html...");
  await page.goto(`${frontendBase}/catalogue.html`, { waitUntil: "networkidle0" });
  assert.equal(pageErrors.length, 0, "Aucune erreur JS au chargement");

  // Test 1 : Vérifier la taille de page par défaut (8 par page) et le sélecteur #page-size
  console.log("2. Test taille de page...");
  const pageSizeVal = await page.$eval("#page-size", (el) => el.value);
  assert.equal(pageSizeVal, "8", "La taille par défaut doit être 8");
  // Attentes calculées sur le catalogue réel (le jeu de démonstration peut évoluer).
  const totalOffers = Number((await page.$eval("#result-count", (el) => el.textContent)).match(/\d+/)?.[0] || 0);
  const cardCount = await page.$$eval(".result-card", (cards) => cards.length);
  assert.equal(cardCount, Math.min(8, totalOffers), "La page 1 doit afficher 8 cartes (ou toutes s'il y en a moins)");

  // Changer la taille de page à 12
  await page.select("#page-size", "12");
  await new Promise((r) => setTimeout(r, 100));
  const cardCount12 = await page.$$eval(".result-card", (cards) => cards.length);
  assert.equal(cardCount12, Math.min(12, totalOffers), "pageSize=12 doit afficher 12 cartes (ou toutes s'il y en a moins)");

  // Remettre à 8
  await page.select("#page-size", "8");
  await new Promise((r) => setTimeout(r, 100));

  // Test 2 : Badges de catégorie avec icône
  console.log("3. Test badges de catégorie...");
  const firstBadge = await page.$eval(".result-card .category-badge", (el) => ({
    text: el.innerText.trim(),
    hasIcon: !!el.querySelector("i.av-icon[class*='fa-']"),
  }));
  assert.ok(firstBadge.text.length > 0, "Le badge doit afficher le nom de la catégorie");
  assert.ok(firstBadge.hasIcon, "Le badge doit contenir une icône Font Awesome");

  // Test 3 : Vue Grille / Liste et persistance
  console.log("4. Test bascule Grille / Liste...");
  const isGridInitial = await page.$eval("#result-list", (el) => el.classList.contains("view-grid"));
  assert.equal(isGridInitial, false, "Par défaut la vue est en liste");

  // Basculer en vue Grille
  await page.click('.view-btn[data-view="grid"]');
  const isGridNow = await page.$eval("#result-list", (el) => el.classList.contains("view-grid"));
  assert.equal(isGridNow, true, "La classe .view-grid doit être ajoutée au conteneur");
  const savedView = await page.evaluate(() => localStorage.getItem("atlas-catalog-view"));
  assert.equal(savedView, "grid", "La vue 'grid' doit être enregistrée dans localStorage");

  // Basculer en vue Liste
  await page.click('.view-btn[data-view="list"]');
  const isListNow = await page.$eval("#result-list", (el) => !el.classList.contains("view-grid"));
  assert.equal(isListNow, true, "La classe .view-grid doit être retirée pour la vue liste");

  // Test 4 : Compteurs dynamiques dans le panneau latéral
  console.log("5. Test compteurs dynamiques...");
  const initialHotelCount = await page.$eval('input[name="type"][value="Hôtels & Riads"]', (input) => {
    return Number(input.closest("label").querySelector(".filter-count").textContent);
  });
  assert.ok(initialHotelCount > 0, "Le total initial des hôtels doit être supérieur à 0");

  // Filtrer par ville Casablanca
  await page.type("#city-filter", "Casablanca");
  await new Promise((r) => setTimeout(r, 150));
  const casaHotelCount = await page.$eval('input[name="type"][value="Hôtels & Riads"]', (input) => {
    return Number(input.closest("label").querySelector(".filter-count").textContent);
  });
  assert.ok(casaHotelCount <= initialHotelCount, "Le compteur d'hôtels doit s'ajuster dynamiquement aux offres de Casablanca");

  // Test 5 : Chips de filtres actifs et suppression
  console.log("6. Test chips de filtres actifs...");
  let chips = await page.$$eval(".filter-chip", (els) => els.map((e) => e.innerText.trim()));
  console.log("Chips avec Casablanca:", chips);
  assert.ok(chips.some((c) => c.includes("Casablanca")), "Un chip pour la ville Casablanca doit être présent");

  // Cocher un type d'offre
  await page.$eval('input[name="type"][value="Vols"]', (input) => {
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  chips = await page.$$eval(".filter-chip", (els) => els.map((e, idx) => ({ text: e.innerText.trim(), idx: e.dataset.chipIdx })));
  console.log("Chips après avoir coché Vols:", chips);
  assert.ok(chips.some((c) => c.text.includes("Vols")), "Un chip pour le type Vols doit être présent");

  // Cliquer spécifiquement sur le chip Vols pour le supprimer
  await page.evaluate(() => {
    const chipVols = [...document.querySelectorAll(".filter-chip")].find((el) => el.innerText.includes("Vols"));
    if (chipVols) chipVols.click();
  });
  await new Promise((r) => setTimeout(r, 200));
  const volsChecked = await page.$eval('input[name="type"][value="Vols"]', (i) => i.checked);
  console.log("volsChecked après clic sur le chip:", volsChecked);
  assert.equal(volsChecked, false, "Le clic sur le chip doit décocher le filtre");

  // Cliquer sur 'Effacer tout' ou '#clear-filters'
  await page.click("#clear-filters");
  await new Promise((r) => setTimeout(r, 150));
  const remainingChips = await page.$$eval(".filter-chip", (els) => els.length);
  assert.equal(remainingChips, 0, "Tous les chips doivent être effacés");

  // Test 6 : Synchronisation URL (Deep linking)
  console.log("7. Test synchronisation URL...");
  // Sélectionner un tri
  await page.select("#sort", "price");
  await new Promise((r) => setTimeout(r, 100));
  let url = page.url();
  assert.ok(url.includes("sort=price"), "L'URL doit contenir sort=price");

  // Aller à la page 2
  const nextBtn = await page.$(".pagination-next:not([disabled])");
  if (nextBtn) {
    await nextBtn.click();
    await new Promise((r) => setTimeout(r, 150));
    url = page.url();
    assert.ok(url.includes("page=2"), "L'URL doit contenir page=2");
  }

  // Test 7 : Filtres à gauche fixes au défilement (sticky) et non masqués sur URL de catégorie
  console.log("8. Test filtres fixes (sticky) et présence continue...");
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(`${frontendBase}/catalogue.html`, { waitUntil: "networkidle0" });
  const initialTop = await page.$eval(".filter-panel", (el) => el.getBoundingClientRect().top);
  await page.evaluate(() => window.scrollTo(0, 600));
  await new Promise((r) => setTimeout(r, 200));
  const scrolledTop = await page.$eval(".filter-panel", (el) => el.getBoundingClientRect().top);
  assert.ok(scrolledTop <= 35 && scrolledTop >= 15, `Le panneau doit rester collé en haut lors du scroll (actuel: ${scrolledTop}px)`);

  // Vérifier qu'en naviguant sur catalogue.html?type=Vols les filtres et les offres ne disparaissent pas
  await page.goto(`${frontendBase}/catalogue.html?type=Vols`, { waitUntil: "networkidle0" });
  const isPanelVisible = await page.$eval(".filter-panel", (el) => !el.closest("[hidden]") && el.offsetParent !== null);
  assert.equal(isPanelVisible, true, "Le panneau de filtres à gauche doit rester visible même avec type=Vols");
  const offersCount = await page.$$eval(".result-card", (cards) => cards.length);
  assert.ok(offersCount > 0, "Les résultats de la catégorie doivent rester affichés sous le héros");

  assert.equal(pageErrors.length, 0, "Aucune erreur JS durant tous les tests");
  console.log("TOUS LES TESTS DES FONCTIONNALITÉS ET DU PANNEAU FIXE ONT RÉUSSI !");
} finally {
  await browser.close();
}
