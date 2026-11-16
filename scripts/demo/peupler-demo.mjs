#!/usr/bin/env node
/**
 * Atlas Voyage — jeu de démonstration pour la présentation.
 *
 * Crée, par l'API de l'application (donc en respectant toutes les règles métier :
 * disponibilités, paiements sandbox, remboursements, notifications), une activité réaliste
 * par-dessus les données créées au démarrage du backend (comptes, villes, offres, historique) :
 *   - un pack de l'agence, un code promo, des réservations de chaque type et de chaque état
 *     (payée en ligne, à l'arrivée, au guichet, annulée et remboursée, arrivée du jour),
 *   - des avis clients avec réponse du fournisseur, des favoris, des tickets de support.
 *
 * Utilisation (pile Docker démarrée sur une base neuve) :
 *   npm run demo:seed
 *   API_URL=http://localhost:8080 DEMO_PASSWORD=password123 node scripts/demo/peupler-demo.mjs
 *
 * Le script s'arrête sans rien modifier si la démonstration est déjà en place
 * (pack « Pack Marrakech vol + désert » présent).
 */
import { randomUUID } from "node:crypto";

const API = process.env.API_URL || "http://localhost:8080";
const PASSWORD = process.env.DEMO_PASSWORD || "password123";
const PACK_TITLE = "Pack Marrakech vol + désert";

// ---------- Outils ----------
const tokens = new Map();
let ok = 0, failed = 0;
const log = (symbol, text) => console.log(`${symbol} ${text}`);

async function login(email) {
  if (tokens.has(email)) return tokens.get(email);
  const r = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD }) });
  if (!r.ok) throw new Error(`Connexion impossible pour ${email} (${r.status})`);
  const { token, user } = await r.json();
  const session = { token, user };
  tokens.set(email, session);
  return session;
}

async function call(email, method, path, body, headers = {}) {
  const { token } = email ? await login(email) : { token: null };
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${data?.message || text}`.slice(0, 300));
  return data;
}

async function step(label, action) {
  try { const result = await action(); ok++; log("✓", label); return result; }
  catch (e) { failed++; log("✗", `${label} — ${e.message}`); return null; }
}

const pad = (n) => String(n).padStart(2, "0");
const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const list = (page) => (Array.isArray(page) ? page : page?.content || []);

// ---------- Données de référence ----------
const ACCOUNTS = {
  admin: "omar.tazi@atlasvoyage.ma",
  agent: "nadia.elfassi@atlasvoyage.ma",
  hotel: "karim.idrissi@atlasvoyage.ma",
  excursions: "excursions@atlasvoyage.ma",
  sarah: "sarah.benali@example.com",
  yasmine: "yasmine.amrani@example.com",
  youssef: "youssef.alaoui@example.com",
  ines: "ines.martin@example.com",
  mehdi: "mehdi.bennani@example.com",
  claire: "claire.dubois@example.com",
};

async function offers() {
  const all = list(await call(null, "GET", "/api/offers?size=200"));
  const byTitle = (title) => {
    const o = all.find((x) => x.title === title);
    if (!o) throw new Error(`Offre introuvable : « ${title} » (le backend a-t-il été démarré avec les données de démonstration ?)`);
    return o;
  };
  return byTitle;
}

/** Premier départ (excursion) ou période qui commence après la date donnée. */
function departureAfter(offer, isoDay) {
  const d = (offer.availabilities || []).filter((a) => a.startAt.slice(0, 10) >= isoDay && a.capacity > 3).sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  if (!d) throw new Error(`Aucun départ disponible pour « ${offer.title} » après le ${isoDay}`);
  return d.startAt.slice(0, 16);
}

// ---------- Réservation complète : panier → réservation → paiement ----------
async function book(email, items, { method = "ONLINE", pay = true, promo, phone, notes } = {}) {
  await call(email, "DELETE", "/api/cart");
  for (const item of items) await call(email, "POST", "/api/cart/items", item);
  if (promo) await call(email, "POST", "/api/cart/promo", { code: promo });
  const booking = await call(email, "POST", "/api/bookings", { paymentMethod: method, contactPhone: phone || null, notes: notes || null });
  if (method === "ONLINE" && pay) {
    await call(email, "POST", "/api/payments", { bookingId: booking.id, method: "CARD", cardToken: "tok_sandbox_success", cardLast4: "4242", cardBrand: "VISA" }, { "Idempotency-Key": randomUUID() });
  }
  return booking;
}

const hotelItem = (offer, roomName, from, to, adults, children = 0) => {
  const room = offer.roomTypes.find((r) => r.name === roomName);
  if (!room) throw new Error(`Chambre « ${roomName} » introuvable pour « ${offer.title} »`);
  return {
    offerId: offer.id, roomTypeId: room.id, checkInDate: from, checkOutDate: to, rooms: 1, quantity: 1,
    travelCriteria: JSON.stringify({ rooms: 1, adults, children, travelers: adults + children, hotelArrival: from, hotelDeparture: to, startDate: from, endDate: to, start: from, end: to }),
  };
};
const excursionItem = (offer, departure, adults, children = 0) => ({
  offerId: offer.id, quantity: adults + children,
  travelCriteria: JSON.stringify({ startDate: departure, excursionDate: departure.slice(0, 10), adults, children, participants: adults + children, travelers: adults + children }),
});
const flightItem = (offer, passengers) => {
  const adults = passengers.filter((p) => p.category === "ADULT").length, children = passengers.filter((p) => p.category === "CHILD").length;
  const infants = passengers.length - adults - children, seats = adults + children;
  return {
    offerId: offer.id, quantity: seats,
    travelCriteria: JSON.stringify({ startDate: offer.departureDateTime.slice(0, 10), trip: offer.roundTrip ? "round" : "oneway", cabinClass: offer.cabinClass,
      adults, children, infants, passengers: seats, travelers: seats, passengerNames: passengers.map((p) => p.name), passengerDetails: passengers }),
  };
};
const taxiItem = (offer, departure, passengers, flightNumber) => ({
  offerId: offer.id, quantity: 1,
  travelCriteria: JSON.stringify({ taxiTrip: "oneway", taxiDeparture: departure, taxiPassengers: String(passengers), passengers, taxiFrom: offer.pickupLocation, taxiTo: offer.dropoffLocation, ...(flightNumber ? { flightNumber } : {}) }),
});
const carItem = (offer, from, to, driverName, driverAge) => ({
  offerId: offer.id, quantity: 1,
  travelCriteria: JSON.stringify({ pickupDate: from, pickupTime: "10:00", returnDate: to, returnTime: "10:00", startDate: `${from}T10:00`, endDate: `${to}T10:00`,
    pickup: offer.pickupLocation, dropoff: offer.pickupLocation, driverName, driverAge: String(driverAge), vehicles: 1 }),
});

// ---------- Scénario ----------
async function main() {
  console.log(`Atlas Voyage — peuplement de démonstration (${API})\n`);
  try { await fetch(`${API}/api/offers?size=1`); } catch { console.error("Le backend ne répond pas. Démarrez la pile : docker compose up -d --build"); process.exit(1); }

  const existing = list(await call(null, "GET", "/api/bundles?size=50"));
  if (existing.some((b) => b.title === PACK_TITLE)) {
    console.log("La démonstration est déjà en place (pack présent) : rien à faire.");
    console.log("Pour repartir de zéro : docker compose down, docker volume rm atlas-voyage_db-data, docker compose up -d --build, puis relancer ce script.");
    return;
  }
  const offer = await offers();
  const riad = offer("Riad Atlas Prestige"), chaouen = offer("Dar Echchaouen"), mogador = offer("Riad Mogador Essaouira");
  const flightMarrakech = offer("Vol Casablanca vers Marrakech"), flightAgadir = offer("Vol Casablanca vers Agadir");
  const yaris = offer("Toyota Yaris hybride Casablanca"), taxiCasa = offer("Transfert aéroport Casablanca");
  const desert = offer("Journée désert et kasbah"), essaouiraTour = offer("Médina d'Essaouira et port de pêche"), fesTour = offer("Visite guidée de la médina de Fès");

  console.log("— Agence et administration");
  const agent = (await login(ACCOUNTS.agent)).user;
  const pack = await step(`Pack « ${PACK_TITLE} » créé par l'agence (−10 %)`, () => call(ACCOUNTS.agent, "POST", "/api/bundles", {
    title: PACK_TITLE, description: "Vol Casablanca → Marrakech et journée dans le désert d'Agafay et les kasbahs, réservés en une fois.",
    discountPercentage: 10, offerIds: [flightMarrakech.id, desert.id], createdById: agent.id,
  }));
  await step("Code promo ETE2027 (−15 %, valable 6 mois)", () => call(ACCOUNTS.admin, "POST", "/api/promo-codes", { code: "ETE2027", discountType: "PERCENTAGE", value: 15, expiryDate: day(180), active: true }));

  console.log("\n— Réservations des clients");
  const youssefStay = await step("Youssef : 2 nuits au Dar Echchaouen, payées par carte avec le code BIENVENUE10", () =>
    book(ACCOUNTS.youssef, [hotelItem(chaouen, "Chambre Bleue", day(20), day(22), 2)], { promo: "BIENVENUE10", phone: "+212662345671", notes: "Arrivée prévue vers 18 h." }));
  await step("Inès : pack Marrakech vol + désert pour 2 adultes, payé par carte", async () => {
    const flightDay = flightMarrakech.departureDateTime.slice(0, 10), excursionDeparture = departureAfter(desert, flightDay);
    const criteria = { adults: 2, children: 0, participants: 2, travelers: 2, offers: {
      [flightMarrakech.id]: { startDate: flightDay, trip: "oneway", cabinClass: flightMarrakech.cabinClass, adults: 2, children: 0, passengers: 2, travelers: 2,
        passengerNames: ["Inès Martin", "Lucas Martin"], passengerDetails: [{ name: "Inès Martin", category: "ADULT", birthDate: "1991-04-12", documentNumber: "18AB34567" }, { name: "Lucas Martin", category: "ADULT", birthDate: "1989-09-03", documentNumber: "17CD98765" }] },
      [desert.id]: { startDate: excursionDeparture, excursionDate: excursionDeparture.slice(0, 10), adults: 2, children: 0, participants: 2, travelers: 2 } } };
    return book(ACCOUNTS.ines, [{ bundleId: pack.id, quantity: 2, travelCriteria: JSON.stringify(criteria) }], { phone: "+33612345678" });
  });
  await step("Sarah : vol Casablanca → Agadir pour 1 adulte et 1 enfant, payé par carte", () => book(ACCOUNTS.sarah, [flightItem(flightAgadir, [
    { name: "Sarah Benali", category: "ADULT", birthDate: "1990-06-21", documentNumber: "BK123456" },
    { name: "Adam Benali", category: "CHILD", birthDate: "2018-02-14", documentNumber: null }])]));
  await step("Mehdi : Toyota Yaris 3 jours, paiement à l'agence au retrait", () =>
    book(ACCOUNTS.mehdi, [carItem(yaris, day(7), day(10), "Mehdi Bennani", 34)], { method: "PAY_ON_ARRIVAL", phone: "+212663456782" }));
  await step("Claire : transfert aéroport Casablanca (vol AT-405), payé par carte", () =>
    book(ACCOUNTS.claire, [taxiItem(taxiCasa, `${day(9)}T14:30`, 2, "AT-405")], { phone: "+32470123456" }));
  await step("Claire : visite de la médina d'Essaouira pour 2, payée par carte", () =>
    book(ACCOUNTS.claire, [excursionItem(essaouiraTour, departureAfter(essaouiraTour, day(11)), 2)]));
  await step("Yasmine : arrivée aujourd'hui au Riad Atlas Prestige, paiement à l'arrivée", () =>
    book(ACCOUNTS.yasmine, [hotelItem(riad, "Chambre Deluxe Vue Patio", day(0), day(2), 2)], { method: "PAY_ON_ARRIVAL", phone: "+212664567893" }));
  await step("Mehdi : Riad Mogador réservé, payé, puis annulé (remboursement automatique)", async () => {
    const b = await book(ACCOUNTS.mehdi, [hotelItem(mogador, "Chambre Océan", day(25), day(27), 2)]);
    await call(ACCOUNTS.mehdi, "POST", `/api/bookings/${b.id}/cancel`, { reason: "Changement de dates de congés" });
    return b;
  });

  console.log("\n— Guichet de l'agence");
  const youssef = (await login(ACCOUNTS.youssef)).user;
  await step("Nadia (agent) réserve au guichet la visite de la médina de Fès pour Youssef", () => {
    const departure = departureAfter(fesTour, day(21));
    return call(ACCOUNTS.agent, "POST", "/api/bookings/for-client", { clientId: youssef.id, offerId: fesTour.id, quantity: 2,
      travelCriteria: JSON.stringify({ startDate: departure, excursionDate: departure.slice(0, 10), adults: 2, children: 0, participants: 2, travelers: 2 }),
      contactPhone: "+212662345671", notes: "Réservé au guichet, règlement sur place." });
  });

  console.log("\n— Avis des voyageurs");
  const reviewTexts = [
    [5, "Séjour parfait", "Accueil chaleureux, chambre impeccable et petit-déjeuner copieux sur la terrasse. Nous reviendrons !"],
    [4, "Très bonne expérience", "Organisation sérieuse et ponctuelle. Seul bémol : un peu d'attente au départ."],
    [5, "À recommander", "Le guide était passionnant et très attentionné avec les enfants."],
    [4, "Bon rapport qualité-prix", "Prestation conforme à la description, personnel aimable et réactif."],
    [5, "Inoubliable", "Paysages magnifiques et tout était parfaitement organisé du début à la fin."],
  ];
  let reviewIndex = 0;
  const reviewed = new Set();
  for (const email of [ACCOUNTS.sarah, ACCOUNTS.yasmine]) {
    const done = list(await call(email, "GET", "/api/bookings?status=COMPLETED&size=50"));
    for (const b of done) {
      const detail = await call(email, "GET", `/api/bookings/${b.id}`);
      const item = (detail.items || []).find((i) => i.offerId && !i.parentItemId);
      if (!item || reviewed.has(item.offerId) || reviewIndex >= 8) continue;
      reviewed.add(item.offerId);
      const [rating, title, comment] = reviewTexts[reviewIndex++ % reviewTexts.length];
      await step(`Avis ${rating}★ sur « ${item.title} »`, () => call(email, "POST", `/api/offers/${item.offerId}/reviews`, { bookingId: b.id, rating, title, comment }));
    }
  }
  await step("Réponse de Karim Riads au premier avis sur le Riad Atlas Prestige", async () => {
    const reviews = list(await call(null, "GET", `/api/offers/${riad.id}/reviews?size=5`));
    if (!reviews.length) throw new Error("aucun avis sur ce riad");
    return call(ACCOUNTS.hotel, "POST", `/api/reviews/${reviews[0].id}/reply`, { reply: "Merci pour votre retour, toute l'équipe sera ravie de vous accueillir à nouveau !" });
  });

  console.log("\n— Favoris");
  for (const [email, picks] of [[ACCOUNTS.sarah, [chaouen, mogador, essaouiraTour]], [ACCOUNTS.ines, [riad, desert]], [ACCOUNTS.youssef, [fesTour]]])
    for (const o of picks) await step(`${email.split("@")[0]} met « ${o.title} » en favori`, () => call(email, "POST", `/api/favorites/${o.id}`));

  console.log("\n— Support");
  if (youssefStay) {
    const ticket = await step("Youssef ouvre un ticket sur son séjour à Chefchaouen", () => call(ACCOUNTS.youssef, "POST", "/api/tickets", {
      subject: "Arrivée tardive au Dar Echchaouen", category: "BOOKING", priority: "MEDIUM", bookingId: youssefStay.id,
      message: "Bonjour, notre bus arrive à Chefchaouen vers 21 h. La réception sera-t-elle encore ouverte ? Merci." }));
    if (ticket) {
      await step("Nadia prend le ticket en charge", () => call(ACCOUNTS.agent, "PATCH", `/api/tickets/${ticket.id}/assignee`, { assigneeId: agent.id }));
      await step("Nadia ajoute une note interne", () => call(ACCOUNTS.agent, "POST", `/api/tickets/${ticket.id}/messages`, { content: "Appelé le Dar Echchaouen : réception ouverte jusqu'à 23 h.", internalNote: true }));
      await step("Nadia répond au client", () => call(ACCOUNTS.agent, "POST", `/api/tickets/${ticket.id}/messages`, { content: "Bonjour Youssef, aucun souci : la réception est ouverte jusqu'à 23 h. Bon voyage !", internalNote: false }));
    }
  }
  await step("Inès ouvre un ticket sur son pack (en attente de prise en charge)", () => call(ACCOUNTS.ines, "POST", "/api/tickets", {
    subject: "Transfert depuis l'aéroport de Marrakech", category: "OFFER", priority: "LOW",
    message: "Bonjour, le pack comprend-il le transfert entre l'aéroport et notre hôtel ? Sinon, pouvez-vous nous en proposer un ?" }));

  // Paniers vides pour démarrer la présentation proprement
  for (const email of Object.values(ACCOUNTS).filter((e) => !e.endsWith("atlasvoyage.ma"))) await call(email, "DELETE", "/api/cart").catch(() => {});

  console.log(`\nTerminé : ${ok} étape(s) réussie(s), ${failed} en échec.`);
  console.log("Comptes (mot de passe : " + PASSWORD + ") : admin omar.tazi@atlasvoyage.ma · agent nadia.elfassi@atlasvoyage.ma · client sarah.benali@example.com · …");
  if (failed) process.exitCode = 1;
}

main().catch((e) => { console.error("Échec :", e.message); process.exit(1); });
