const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const images = {
  hotel: "https://images.unsplash.com/photo-1548018560-4cb48a8837c1?auto=format&fit=crop&w=700&q=82",
  riad: "https://images.unsplash.com/photo-1570133435573-fcb96d98f69b?auto=format&fit=crop&w=700&q=82",
  nature: "https://images.unsplash.com/photo-1489493585363-d69421e0edd3?auto=format&fit=crop&w=700&q=82",
  taxi: "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=700&q=82",
  medina: "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&w=700&q=82",
};

const OFFER_TYPES = {
  FLIGHT: { label: "Vol", cardLabel: "Vol", icon: "plane", image: images.nature },
  HOTEL: { label: "Hôtel", cardLabel: "Hôtel & Riad", icon: "hotel", image: images.hotel },
  CAR: { label: "Voiture", cardLabel: "Voiture", icon: "car", image: images.taxi },
  TAXI_TRANSFER: { label: "Taxi", cardLabel: "Taxi & Transfert", icon: "car-taxi-front", image: images.taxi },
  EXCURSION: { label: "Excursion", cardLabel: "Excursion", icon: "users-round", image: images.medina },
};

const SPECIFIC_FIELDS = [
  "airline", "flightNumber", "departureAirport", "arrivalAirport", "departureDateTime", "arrivalDateTime", "roundTrip", "returnDepartureDateTime", "returnArrivalDateTime", "cabinClass", "baggageAllowance", "stops",
  "stars", "roomType", "address", "checkInTime", "checkOutTime", "cancellationPolicy", "childPolicy", "hotelAmenities", "roomTypes",
  "brand", "model", "transmission", "seats", "allowsDifferentDropoff", "minimumDriverAge", "maximumDriverAge",
  "fleetSize", "maxPassengers", "maxLuggage", "roundTripPrice", "tripMinutes", "waitingMinutes", "category", "fuelType", "airConditioning", "doors", "luggage", "mileageLimitKm", "depositAmount", "insurance", "minimumRentalDays", "oneWayFee",
  "pickupLocation", "dropoffLocation", "dropoffLocations", "vehicleType",
  "pickupLatitude", "pickupLongitude", "dropoffLatitude", "dropoffLongitude",
  "durationHours", "includesGuide", "includesTransport", "itinerary",
  "meetingPoint", "includedItems", "excludedItems", "guideLanguages", "difficulty", "minParticipants",
];
const REQUEST_FIELDS = ["type", "title", "description", "basePrice", "availabilities", "allowsPayOnArrival", "active", "freeCancellationHours", "childPrice", "infantPrice", "images", "cityId", "cityName", "cityLatitude", "cityLongitude", "cityCountry", "cityCountryCode", "cityHasAirport", "supplierId", ...SPECIFIC_FIELDS];
const NUMERIC_FIELDS = ["basePrice", "childPrice", "infantPrice", "freeCancellationHours", "stars", "stops", "seats", "minimumDriverAge", "maximumDriverAge", "fleetSize", "maxPassengers", "maxLuggage", "roundTripPrice", "tripMinutes", "waitingMinutes", "minParticipants", "doors", "luggage", "mileageLimitKm", "depositAmount", "minimumRentalDays", "oneWayFee", "durationHours", "cityId", "cityLatitude", "cityLongitude", "pickupLatitude", "pickupLongitude", "dropoffLatitude", "dropoffLongitude"];
const MAX_IMAGES = 5;
let offerUploader=null;

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Même format que les autres espaces (fr-MA : 1.092,50 MAD)
const money = value => `${new Intl.NumberFormat("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))} MAD`;
const dateTime = value => value ? new Intl.DateTimeFormat("fr-MA", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "—";
const offerImage = o => o.images?.[0] || OFFER_TYPES[o.type]?.image || images.hotel;
const offerStatus = o => (o.active ? "Active" : "Inactive");

const bookings = [];

const state = {
  page: "dashboard",
  offerStep: 1,
  offers: [],
  supplier: null,
  editingId: null,
  offerDraft: null,
  offerView: "table",
  // Pagination des tableaux (pages numérotées à partir de 0)
  offerPage: 0,
  offerSize: 10,
  inventoryPage: 0,
  inventorySize: 10,
  profileTab: "company",
};

// Le brouillon doit être créé après l'initialisation de `state`, car newDraft()
// utilise la spécialité du fournisseur lorsqu'elle est déjà disponible.
state.offerDraft = newDraft();

const pageContent = $("#page-content");
const badgeTone = status => status === "Confirmée" || status === "Active" ? "success" : status === "En attente" ? "warning" : status === "Annulée" || status === "Admin" ? "danger" : status === "Terminée" ? "info" : "neutral";
const icon = name => AtlasIcons.html(name);
const button = (label, iconName = "", variant = "primary", attrs = "") => `<button class="btn btn-${variant}" ${attrs}>${iconName ? icon(iconName) : ""}<span>${label}</span></button>`;
const badge = (label, tone = "neutral") => `<span class="badge badge-${tone}">${label}</span>`;

function pageHeader(section, title, subtitle, action = "") {
  return `<div class="page-header">
    <div>
      <div class="breadcrumb">Espace fournisseur <span>/</span> ${section}</div>
      <h1>${title}</h1>
      <p>${subtitle}</p>
    </div>
    ${action}
  </div>`;
}

function renderDashboard() {
 pageContent.innerHTML = '<div id="stats-module"></div>';
 StatsUI.mount(document.getElementById("stats-module"),"SUPPLIER");
}


function renderOffers() {
  const availableTypes = allowedOfferTypes();
  pageContent.innerHTML = `
    ${pageHeader("Catalogue", "Mes offres", "Gérez vos prestations, leur visibilité et leurs disponibilités.", button("Nouvelle offre", "plus", "primary", 'data-page="new-offer"'))}
    <div class="card toolbar mb-4">
      <label class="search-field">${icon("search")}<input id="offer-search" placeholder="Rechercher une offre…" /></label>
      ${availableTypes.length > 1 ? `<select id="offer-type-filter" class="control"><option value="">Tous les types</option>${availableTypes.map(([key, t]) => `<option value="${key}">${t.label}</option>`).join("")}</select>` : ""}
      <select id="offer-status-filter" class="control"><option value="">Tous les statuts</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select>
      <select id="offer-sort" class="control"><option value="recent">Plus récentes</option><option value="price">Prix croissant</option></select>
      <div class="flex rounded-lg bg-gray-100 p-1">
        <button class="offer-view grid h-8 w-8 place-items-center rounded-md ${state.offerView === "table" ? "bg-white text-atlas-royal shadow" : "text-gray-500"}" data-view="table">${icon("list")}</button>
        <button class="offer-view grid h-8 w-8 place-items-center rounded-md ${state.offerView === "grid" ? "bg-white text-atlas-royal shadow" : "text-gray-500"}" data-view="grid">${icon("layout-grid")}</button>
      </div>
    </div>
    <div id="offers-results"><div class="card py-16 text-center text-[13px] text-atlas-muted">Chargement des offres…</div></div>`;
  ["offer-search", "offer-type-filter", "offer-status-filter", "offer-sort"].forEach(id => {
    $(`#${id}`)?.addEventListener("input", () => { state.offerPage = 0; renderOfferResults(); });
    $(`#${id}`)?.addEventListener("change", () => { state.offerPage = 0; renderOfferResults(); });
  });
  loadOffers().then(renderOfferResults).catch(err => renderLoadError("#offers-results", err));
}

function renderLoadError(selector, err) {
  const root = $(selector);
  if (!root) return;
  root.innerHTML = `<div class="card py-16 text-center"><span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600">${icon("circle-x")}</span><h2 class="mt-4 text-sm font-bold">Impossible de charger les offres</h2><p class="mt-2 text-[13px] text-atlas-muted">${esc(err.message)}</p><div class="mt-5">${button("Réessayer", "refresh-cw", "primary", 'id="retry-offers"')}</div></div>`;
  lucide.createIcons();
}

function filteredOffers() {
  const query = ($("#offer-search")?.value || "").trim().toLowerCase();
  const type = $("#offer-type-filter")?.value || "";
  const status = $("#offer-status-filter")?.value || "";
  const sort = $("#offer-sort")?.value || "recent";
  const list = state.offers.filter(o => o.title.toLowerCase().includes(query) && (!type || o.type === type) && (!status || offerStatus(o) === status));
  return list.sort((a, b) => sort === "price" ? a.basePrice - b.basePrice : b.id - a.id);
}

function renderOfferResults() {
  const root = $("#offers-results");
  if (!root) return;
  if (!state.offers.length) {
    root.innerHTML = emptyState("briefcase-business", "Vous n’avez pas encore d’offre", "Créez votre première offre pour la rendre visible dans le catalogue.", "Nouvelle offre", "empty-new-offer");
    lucide.createIcons();
    return;
  }
  const filtered = filteredOffers();
  if (!filtered.length) {
    root.innerHTML = emptyState("search-x", "Aucune offre ne correspond", "Essayez de modifier les filtres ou votre recherche.", "Effacer les filtres", "clear-offer-filters");
    lucide.createIcons();
    return;
  }
  if (state.offerView === "grid") {
    root.innerHTML = `<div class="grid grid-cols-3 gap-4">${filtered.map(offerCard).join("")}</div>`;
  } else {
    const view = AtlasTablePagination.slice(filtered, state.offerPage, state.offerSize);
    state.offerPage = view.page;
    root.innerHTML = `<div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Offre</th>${singleSpecialty() ? "" : "<th>Type</th>"}<th>Prix de base</th><th>${isHotelOnly() ? "Inventaire" : isFlightOnly() ? "Prochain départ" : isCarOnly() || isTaxiOnly() ? "Flotte" : isExcursionOnly() ? "Départs" : "Disponibilités"}</th><th>Actif</th><th class="th-center">Actions</th></tr></thead><tbody>${view.items.map(offerRow).join("")}</tbody></table></div>${AtlasTablePagination.render(view)}</div>`;
    AtlasTablePagination.bind(root, {
      onPage: page => { state.offerPage = page; renderOfferResults(); },
      onSize: size => { state.offerSize = size; state.offerPage = 0; renderOfferResults(); },
    });
  }
  lucide.createIcons();
}

const offerActions = o => `<div class="row-actions-group">${o.type === "FLIGHT" ? `<button type="button" class="action-btn action-view" data-passengers-offer="${o.id}" title="Liste des passagers" aria-label="Liste des passagers">${icon("users")}</button><button type="button" class="action-btn action-view" data-duplicate-offer="${o.id}" title="Dupliquer pour une autre date" aria-label="Dupliquer pour une autre date">${icon("copy")}</button>` : ""}<button type="button" class="action-btn action-edit" data-edit-offer="${o.id}" title="Modifier" aria-label="Modifier">${icon("pencil")}</button><button type="button" class="action-btn action-view" data-page="inventory" title="Voir les disponibilités" aria-label="Voir les disponibilités">${icon("calendar-range")}</button><button type="button" class="action-btn action-delete" data-delete-offer="${o.id}" title="Supprimer" aria-label="Supprimer">${icon("trash-2")}</button></div>`;

function offerRow(o) {
  const t = OFFER_TYPES[o.type];
  return `<tr>
    <td><div class="offer-cell"><img src="${esc(offerImage(o))}" alt=""><div><strong>${esc(o.title)}</strong><span>${esc(o.cityName)}</span></div></div></td>
    ${singleSpecialty() ? "" : `<td><span class="flex items-center gap-1.5 font-semibold text-atlas-royal">${icon(t.icon)} ${t.label}</span></td>`}
    <td><strong>${o.type === "HOTEL" ? "dès " : ""}${money(o.basePrice)}</strong><small class="block text-[11px] text-atlas-muted">${PRICE_UNITS[o.type] || "/ unité"}</small></td>
    <td>${inventorySummary(o)}</td>
    <td><button class="switch ${o.active ? "on" : ""}" data-toggle-offer="${o.id}" aria-label="Changer le statut"></button></td>
    <td class="table-actions-cell">${offerActions(o)}</td>
  </tr>`;
}
function offerCard(o) {
  const t = OFFER_TYPES[o.type];
  return `<article class="card overflow-hidden"><div class="relative h-44"><img src="${esc(offerImage(o))}" alt="" class="h-full w-full object-cover"><span class="absolute right-3 top-3">${badge(offerStatus(o), badgeTone(offerStatus(o)))}</span></div><div class="p-5"><span class="eyebrow">${singleSpecialty() ? "" : t.label.toUpperCase() + " · "}${esc(o.cityName).toUpperCase()}${o.type === "HOTEL" && o.stars ? " · " + "★".repeat(o.stars) : ""}</span><h2 class="mt-2 text-sm font-bold">${esc(o.title)}</h2><p class="mt-2 text-[12px] leading-5 text-atlas-muted">${esc(o.description || "Aucune description.")}</p><div class="mt-4 flex items-end justify-between border-t border-atlas-border pt-4"><span class="text-[12px] text-atlas-muted">À partir de</span><strong class="text-sm text-atlas-royal">${money(o.basePrice)} <small class="font-medium text-atlas-muted">${PRICE_UNITS[o.type] || ""}</small></strong></div><p class="mt-2 text-[12px] text-atlas-muted">${inventorySummary(o)}</p><div class="mt-3 flex justify-end">${offerActions(o)}</div></div></article>`;
}

async function ensureSupplier() {
  if (!state.supplier) state.supplier = await api.get("/api/auth/me");
  return state.supplier;
}

function renderSupplierBootstrapError(error) {
  pageContent.innerHTML = `<div class="card py-16 text-center">
    <span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600">${icon("circle-x")}</span>
    <h1 class="mt-4 text-base font-bold">Impossible de charger l’espace fournisseur</h1>
    <p class="mx-auto mt-2 max-w-xl text-[13px] leading-5 text-atlas-muted">${esc(error.message || "Une erreur inattendue est survenue.")}</p>
    <div class="mt-5 flex justify-center gap-2">
      ${button("Réessayer", "refresh-cw", "primary", 'id="retry-supplier-bootstrap"')}
      ${button("Se reconnecter", "log-in", "secondary", 'id="supplier-relogin"')}
    </div>
  </div>`;
  if (window.lucide) lucide.createIcons();
}

function allowedOfferTypes() {
  const category = state.supplier?.supplierCategory;
  return category && OFFER_TYPES[category] ? [[category, OFFER_TYPES[category]]] : Object.entries(OFFER_TYPES);
}

/** Vrai quand le fournisseur n'a qu'une spécialité : le type d'offre n'apporte alors aucune information. */
function singleSpecialty() { return allowedOfferTypes().length === 1; }
function isHotelOnly() { return singleSpecialty() && allowedOfferTypes()[0][0] === "HOTEL"; }
/** Unité de prix selon la prestation. */
const PRICE_UNITS = { HOTEL: "/ nuit", FLIGHT: "/ adulte", CAR: "/ jour", TAXI_TRANSFER: "/ trajet", EXCURSION: "/ personne" };
/** Résumé d'inventaire : chambres pour un hôtel, périodes pour les autres prestations. */
function inventorySummary(o) {
  if (o.type === "HOTEL" && o.roomTypes?.length) {
    const active = o.roomTypes.filter(r => r.active !== false);
    const rooms = active.reduce((sum, r) => sum + (Number(r.totalRooms) || 0), 0);
    return `${active.length} type${active.length > 1 ? "s" : ""} de chambre · ${rooms} chambre${rooms > 1 ? "s" : ""}`;
  }
  if (o.type === "FLIGHT") return flightSummary(o);
  if (o.type === "EXCURSION") {
    const next = (o.availabilities || []).filter(a => new Date(a.startAt) > new Date()).sort((x, y) => x.startAt.localeCompare(y.startAt));
    return next.length
      ? `<strong class="block">Prochain départ : ${new Date(next[0].startAt).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</strong><small class="block text-[11px] text-atlas-muted">${next[0].capacity} place${next[0].capacity > 1 ? "s" : ""} restante${next[0].capacity > 1 ? "s" : ""} · ${next.length} départ${next.length > 1 ? "s" : ""} à venir</small><button type="button" class="mt-1 text-[11px] font-semibold text-brand-700 hover:underline" data-page="inventory">Gérer les départs</button>`
      : `<small class="block text-[11px] text-red-600">Aucun départ à venir</small><button type="button" class="mt-1 text-[11px] font-semibold text-brand-700 hover:underline" data-page="inventory">Ajouter des départs</button>`;
  }
  if (o.type === "CAR" || o.type === "TAXI_TRANSFER") {
    const today = localIso(new Date());
    const future = (o.availabilities || []).filter(a => String(a.endAt).slice(0, 10) > today);
    const until = future.map(a => lastRentalDay(a)).sort().pop();
    const fleet = Number(o.fleetSize) || 1;
    return `<strong class="block">Flotte : ${fleet} véhicule${fleet > 1 ? "s" : ""}</strong><small class="block text-[11px] ${until ? "text-atlas-muted" : "text-red-600"}">${until ? (o.type === "CAR" ? "Louable" : "En service") + " jusqu’au " + longDay(until) + (o.type === "TAXI_TRANSFER" ? " · " + (Number(o.maxPassengers) || 4) + " pass./véh." : "") : "Aucun jour ouvert"}</small><button type="button" class="mt-1 text-[11px] font-semibold text-brand-700 hover:underline" data-page="inventory">Ouvrir le planning</button>`;
  }
  const n = o.availabilities?.length || 0;
  return `${n} période${n === 1 ? "" : "s"}`;
}

function showSupplierIdentity() {
  const supplier = Auth.getUser();
  if (!supplier) return;
  $("#supplier-name").textContent = supplier.fullName;
  $("#supplier-initials").textContent = supplier.fullName.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  AtlasProfile.mount({ ...supplier, ...(state.supplier || {}) });
}

async function loadOffers() {
  const supplier = await ensureSupplier();
  state.offers = await api.get(`/api/offers?supplierId=${supplier.id}`);
  return state.offers;
}

const toRequest = o => Object.fromEntries(REQUEST_FIELDS.map(k => [k, o[k]]));
// La liste ne contient pas tout (chambres, périodes, équipements) : on repart de l'offre complète.
const saveOffer = async (offer, changes) => {
  const full = await api.get(`/api/offers/${offer.id}`);
  const request = { ...toRequest(full), ...changes };
  if (full.type === "HOTEL") {
    // Hôtel : les chambres et leurs périodes (avec identifiants) sont renvoyées telles quelles ;
    // les périodes ne sont jamais portées par l'établissement lui-même.
    request.availabilities = [];
    request.roomTypes = full.roomTypes || [];
  }
  return api.put(`/api/offers/${offer.id}`, request);
};

/* ---------- Brouillon du formulaire (création / modification) ---------- */

/* Hôtellerie : chaque type de chambre porte ses propres périodes (dates, chambres, prix de saison, séjour minimum). */
function isoDate(offsetDays = 0) { const d = new Date(); d.setDate(d.getDate() + offsetDays); return d.toISOString().slice(0, 10); }
function defaultRoomPeriod(totalRooms = 1) {
  return { id: null, startDate: isoDate(1), endDate: isoDate(181), capacity: totalRooms, customPricePerNight: "", minStayNights: 1 };
}
function defaultRoomType() {
  return { id: null, name: "Chambre Standard", description: "", maxAdults: 2, maxChildren: 0, totalRooms: 3, pricePerNight: "",
    mealPlan: "ROOM_ONLY", roomSizeSqm: "", bedType: "", active: true, amenities: [], availabilities: [defaultRoomPeriod(3)] };
}
function roomPeriodFromApi(a) {
  const endDate = (a.endAt || "").slice(0, 10);
  // Période terminée : conservée (historique) et renvoyée telle quelle, mais masquée dans le formulaire.
  return { id: a.id ?? null, startDate: (a.startAt || "").slice(0, 10), endDate, capacity: a.capacity ?? 1,
    customPricePerNight: a.customPricePerNight ?? "", minStayNights: a.minStayNights ?? 1, past: Boolean(endDate) && endDate <= isoDate(0) };
}

/* ---- Compagnie aérienne : « Vols & sièges », confirmation avant de modifier un vol vendu ---- */
/** Dernier jour couvert par une période de location (une fin à minuit exclut ce jour). */
function lastRentalDay(a) {
  const end = String(a.endAt || "");
  return end.slice(11, 16) === "00:00" || end.length === 10 ? addDays(end.slice(0, 10), -1) : end.slice(0, 10);
}
/** Dates des départs saisis à la création : une date, ou une série jusqu'à excUntil les jours cochés. */
function excursionDates(d) {
  if (!d.excDate) return [];
  if (!d.excUntil) return [d.excDate];
  const out = [], wanted = new Set((d.excDays || []).map(String));
  for (let day = d.excDate; day <= d.excUntil && out.length <= 120; day = addDays(day, 1)) {
    if (wanted.has(String(new Date(day + "T00:00:00").getDay()))) out.push(day);
  }
  return out;
}
// Jours de la série de départs (étape 4 d'une excursion)
document.addEventListener("change", e => {
  const box = e.target.closest?.("[data-exc-day]");
  if (!box || !state.offerDraft) return;
  const set = new Set((state.offerDraft.excDays || []).map(String));
  if (box.checked) set.add(box.dataset.excDay); else set.delete(box.dataset.excDay);
  state.offerDraft.excDays = [...set];
});
function isExcursionOnly() { return singleSpecialty() && allowedOfferTypes()[0][0] === "EXCURSION"; }
function isTaxiOnly() { return singleSpecialty() && allowedOfferTypes()[0][0] === "TAXI_TRANSFER"; }
/** Type d'offre géré par la page « Flotte & planning ». */
const fleetType = () => (isTaxiOnly() ? "TAXI_TRANSFER" : "CAR");
function isCarOnly() { return singleSpecialty() && allowedOfferTypes()[0][0] === "CAR"; }
function isFlightOnly() { return singleSpecialty() && allowedOfferTypes()[0][0] === "FLIGHT"; }
const ACTIVE_BOOKING = ["PENDING", "CONFIRMED"];
/** Réservations actives d'un vol (résumé : passagers et noms). */
async function flightBookings(offerId) {
  const page = await api.get(`/api/bookings/supplier?offerId=${offerId}&size=100&sort=createdAt,desc`);
  return (page.content || []).filter(b => b.flight);
}
async function activePassengers(offerId) {
  return (await flightBookings(offerId)).filter(b => ACTIVE_BOOKING.includes(b.status)).reduce((n, b) => n + (b.flight.passengers || 0), 0);
}
function flightScheduleOf(d) { return [d.departureDateTime, d.arrivalDateTime, String(d.roundTrip), d.returnDepartureDateTime, d.returnArrivalDateTime].map(v => String(v || "").slice(0, 16)).join("|"); }
/** Fenêtre de confirmation ; résout true si l'utilisateur confirme. */
function confirmModal(title, html, confirmLabel) {
  return new Promise(resolve => {
    showModal(title, `<div class="space-y-4"><div class="text-[13px] leading-6 text-atlas-muted">${html}</div><div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" id="confirm-no">Annuler</button><button type="button" class="btn btn-primary" id="confirm-yes">${confirmLabel}</button></div></div>`);
    const done = v => { closeModal(); resolve(v); };
    $("#confirm-yes").addEventListener("click", () => done(true));
    $("#confirm-no").addEventListener("click", () => done(false));
    document.querySelectorAll("#modal-root [data-close-modal]").forEach(el => el.addEventListener("click", () => resolve(false), { once: true }));
  });
}
/** Résumé du prochain départ d'un vol pour « Mes offres ». */
function flightSummary(o) {
  const covering = (o.availabilities || []).find(p => o.departureDateTime && p.startAt <= o.departureDateTime && p.endAt >= (o.arrivalDateTime || o.departureDateTime));
  const when = o.departureDateTime ? new Date(o.departureDateTime).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "date à définir";
  const seats = covering ? `${covering.capacity} place${covering.capacity > 1 ? "s" : ""} restante${covering.capacity > 1 ? "s" : ""}` : "aucun siège en vente";
  return `${o.flightNumber ? esc(o.flightNumber) + " · " : ""}${when}<small class="block text-[11px] text-atlas-muted">${seats}${o.roundTrip ? " · aller-retour" : ""}</small>`;
}
async function renderFlightInventory() {
  pageContent.innerHTML = `${pageHeader("Gestion", "Vols & sièges", "Chaque départ à venir avec ses sièges vendus et restants. Ajustez les sièges mis en vente sans repasser par le formulaire.")}
    <div id="flight-seats"><div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div></div>`;
  try {
    const [data] = await Promise.all([api.get("/api/stats/supplier/flights"), loadOffers()]);
    const legs = data.upcoming || [];
    const when = v => new Date(v).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    $("#flight-seats").innerHTML = `<div class="rc-kpis">
        <div><span>Départs à venir</span><strong>${data.departures}</strong><small>tronçons aller et retour</small></div>
        <div><span>Sièges vendus</span><strong>${data.seatsSold}</strong><small>sur ${data.seatsOffered} mis en vente</small></div>
        <div><span>Sièges restants</span><strong>${Math.max(0, data.seatsOffered - data.seatsSold)}</strong><small>à vendre</small></div>
        <div><span>Taux de remplissage</span><strong>${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(Number(data.loadFactor || 0))} %</strong><small>tous départs confondus</small></div></div>
      <section class="card p-5">${legs.length ? `<div class="table-wrap"><table class="data-table fs-table"><thead><tr><th>Vol</th><th>Tronçon</th><th>Départ</th><th>Trajet</th><th>Vendus</th><th>Restants</th><th>Remplissage</th><th>Actions</th></tr></thead><tbody>${legs.map(l => {
        const total = l.sold + l.remaining, pct = total ? Math.round(l.sold * 100 / total) : 0;
        return `<tr><td><strong>${esc(l.flightNumber || "—")}</strong><small class="block text-[11px] text-atlas-muted">${esc(l.title)}</small></td><td>${badge(l.leg, l.leg === "Aller" ? "info" : "neutral")}</td><td>${when(l.departureAt)}</td><td>${esc(l.route)}</td><td><strong>${l.sold}</strong></td><td>${l.remaining <= 5 ? `<strong class="text-red-700">${l.remaining}</strong>` : l.remaining}</td>
          <td><div class="fs-meter"><span style="width:${pct}%"></span></div><small class="text-[11px] text-atlas-muted">${pct} %</small></td>
          <td><div class="rc-actions"><button type="button" class="btn btn-ghost btn-sm" data-seats="${l.offerId}" data-leg="${l.leg}" data-remaining="${l.remaining}">${icon("pencil")} Sièges</button><button type="button" class="btn btn-ghost btn-sm" data-passengers-offer="${l.offerId}">${icon("users")} Passagers</button></div></td></tr>`;
      }).join("")}</tbody></table></div>` : `<p class="rc-empty">Aucun départ à venir. Créez un vol ou dupliquez un vol existant pour une nouvelle date.</p>`}</section>`;
    document.querySelectorAll("[data-seats]").forEach(b => b.addEventListener("click", () => openSeatsEditor(Number(b.dataset.seats), b.dataset.leg, Number(b.dataset.remaining))));
    lucide.createIcons();
  } catch (err) { $("#flight-seats").innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; }
}
/** Ajuster les sièges restants d'un tronçon ; enregistre l'offre complète (périodes conservées par identifiant). */
function openSeatsEditor(offerId, leg, remaining) {
  showModal(`Sièges à vendre · ${esc(leg)}`, `<form id="seats-form" class="space-y-4">
    <label class="field"><span class="mb-1 block text-[12px] font-semibold">Sièges encore à vendre</span><input type="number" name="seats" class="control w-full" min="0" max="900" value="${remaining}" required></label>
    <p class="text-[12px] text-atlas-muted">Les sièges déjà vendus ne sont pas comptés ici : ils restent attribués aux passagers.</p>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${icon("check")} Enregistrer</button></div></form>`);
  $("#seats-form").addEventListener("submit", async e => {
    e.preventDefault();
    const seats = Number(e.target.elements.seats.value), err = e.target.querySelector(".form-error");
    if (!Number.isInteger(seats) || seats < 0 || seats > 900) { err.textContent = "Indiquez un nombre de sièges entre 0 et 900."; return; }
    const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    const previous = { draft: state.offerDraft, editing: state.editingId };
    try {
      const offer = await api.get(`/api/offers/${offerId}`);
      state.offerDraft = draftFromOffer(offer);
      if (leg === "Retour") state.offerDraft.flightReturnSeats = seats; else state.offerDraft.flightSeats = seats;
      if (!state.offerDraft.flightReturnSeats && state.offerDraft.roundTrip) state.offerDraft.flightReturnSeats = state.offerDraft.flightSeats;
      await api.put(`/api/offers/${offerId}`, buildPayload());
      closeModal(); toast("Sièges mis à jour", `${seats} siège${seats > 1 ? "s" : ""} à vendre sur ce tronçon.`);
      renderFlightInventory();
    } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
    finally { state.offerDraft = previous.draft; state.editingId = previous.editing; }
  });
}

/* ---- Vols : périodes générées à partir des horaires, duplication, liste des passagers ---- */
/** Périodes envoyées pour un vol : une par tronçon (aller, retour), bornée par les horaires ; les autres périodes existantes sont conservées. */
function flightPeriods(d) {
  const round = d.roundTrip === true || d.roundTrip === "true";
  const ids = d.flightPeriodIds || {};
  const legs = [{ id: ids.out ?? null, startAt: d.departureDateTime, endAt: d.arrivalDateTime, capacity: Number(d.flightSeats) }];
  if (round) legs.push({ id: ids.back ?? null, startAt: d.returnDepartureDateTime, endAt: d.returnArrivalDateTime, capacity: Number(d.flightReturnSeats) });
  const used = new Set(legs.map(l => l.id).filter(Boolean));
  const overlaps = p => legs.some(l => p.startAt < l.endAt && p.endAt > l.startAt);
  const others = (d.availabilities || []).filter(p => p.id && !used.has(p.id) && p.startAt && p.endAt && !overlaps(p))
    .map(p => ({ id: p.id, startAt: p.startAt, endAt: p.endAt, capacity: Number(p.capacity) }));
  return [...others, ...legs];
}
const CANCELLATION_OPTIONS = [["", "Règle Atlas Voyage (48 h avant)"], [24, "Gratuite jusqu’à 24 h avant"], [72, "Gratuite jusqu’à 3 jours avant"], [168, "Gratuite jusqu’à 7 jours avant"], [-1, "Non annulable"]];
const cancellationField = () => bound("Annulation par le client", "freeCancellationHours", { kind: "select", options: CANCELLATION_OPTIONS, classes: "col-span-2" });
function shiftDateTime(value, days) {
  if (!value) return value;
  const d = new Date(value.slice(0, 16));
  d.setDate(d.getDate() + days);
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** Brouillon d'un vol décalé de N jours (copie, sans identifiants de périodes). */
function shiftedFlightDraft(offer, days) {
  const draft = draftFromOffer(offer);
  ["departureDateTime", "arrivalDateTime", "returnDepartureDateTime", "returnArrivalDateTime"].forEach(k => { draft[k] = shiftDateTime((draft[k] || "").slice(0, 16), days); });
  draft.availabilities = [];
  draft.flightPeriodIds = { out: null, back: null };
  draft.departureSelected = true;
  draft.translations = { en: { title: "", description: "" }, ar: { title: "", description: "" } };
  draft.activeTransTab = "fr";
  return draft;
}
/** Dupliquer un vol : une nouvelle date (vérifiée dans le formulaire) ou une série de dates créées directement. */
async function openDuplicateFlight(id) {
  const offer = await api.get(`/api/offers/${id}`);
  const current = (offer.departureDateTime || "").slice(0, 10);
  const days = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
  showModal("Dupliquer le vol", `<form id="duplicate-form" class="space-y-4">
    <p class="text-[13px] text-atlas-muted">${esc(offer.title)}${offer.flightNumber ? " · " + esc(offer.flightNumber) : ""} — départ actuel : <strong>${current ? new Date(current + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "—"}</strong></p>
    <fieldset class="nights-choice"><label><input type="radio" name="mode" value="one" checked> Une nouvelle date</label><label><input type="radio" name="mode" value="series"> Une série (vol régulier)</label></fieldset>
    <div data-mode="one"><label class="field"><span class="mb-1 block text-[12px] font-semibold">Nouvelle date de départ</span><input type="date" name="date" class="control w-full" min="${isoDate(0)}"></label>
      <p class="mt-2 text-[12px] text-atlas-muted">Le nouveau vol s’ouvre dans le formulaire : vérifiez-le puis enregistrez-le.</p></div>
    <div data-mode="series" hidden>
      <div class="grid grid-cols-2 gap-3"><label class="field"><span class="mb-1 block text-[12px] font-semibold">Du</span><input type="date" name="from" class="control w-full" min="${isoDate(0)}"></label><label class="field"><span class="mb-1 block text-[12px] font-semibold">Au (inclus)</span><input type="date" name="to" class="control w-full" min="${isoDate(0)}"></label></div>
      <div class="series-days mt-3">${days.map((d, i) => `<label><input type="checkbox" name="weekday" value="${(i + 1) % 7}"> ${d}</label>`).join("")}</div>
      <p class="mt-2 text-[12px] text-atlas-muted">Un vol est créé pour chaque jour coché de la période (60 au maximum), avec les mêmes horaires, prix et sièges.</p></div>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${icon("copy")} <span>Préparer le nouveau vol</span></button></div></form>`);
  const form = $("#duplicate-form"), err = form.querySelector(".form-error");
  form.querySelectorAll('[name="mode"]').forEach(r => r.addEventListener("change", () => {
    const series = form.elements.mode.value === "series";
    form.querySelector('[data-mode="one"]').hidden = series; form.querySelector('[data-mode="series"]').hidden = !series;
    form.querySelector('[type="submit"] span').textContent = series ? "Créer les vols" : "Préparer le nouveau vol";
  }));
  form.addEventListener("submit", async e => {
    e.preventDefault(); err.textContent = "";
    if (!current) { err.textContent = "Ce vol n’a pas de date de départ."; return; }
    const shift = date => Math.round((new Date(date + "T00:00:00") - new Date(current + "T00:00:00")) / 86400000);
    if (form.elements.mode.value === "one") {
      const date = form.elements.date.value;
      if (!date) { err.textContent = "Choisissez une date de départ."; return; }
      state.editingId = null; state.offerDraft = shiftedFlightDraft(offer, shift(date)); state.offerStep = 4;
      closeModal(); toast("Vol dupliqué", "Vérifiez le nouveau vol puis enregistrez-le."); navigate("new-offer");
      return;
    }
    const from = form.elements.from.value, to = form.elements.to.value;
    const weekdays = [...form.querySelectorAll('[name="weekday"]:checked')].map(c => Number(c.value));
    if (!from || !to || to < from) { err.textContent = "Choisissez une période valide."; return; }
    if (!weekdays.length) { err.textContent = "Cochez au moins un jour de la semaine."; return; }
    const dates = [];
    for (let d = new Date(from + "T00:00:00"); d <= new Date(to + "T00:00:00"); d.setDate(d.getDate() + 1)) if (weekdays.includes(d.getDay())) dates.push(localIso(d));
    const fresh = dates.filter(d => d !== current);
    if (!fresh.length) { err.textContent = "Aucune date ne correspond à ces jours sur cette période."; return; }
    if (fresh.length > 60) { err.textContent = `${fresh.length} vols : réduisez la période (60 au maximum).`; return; }
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    const saved = { draft: state.offerDraft, editing: state.editingId };
    let created = 0; const failures = [];
    try {
      for (const date of fresh) {
        btn.querySelector("span").textContent = `Création ${created + failures.length + 1} / ${fresh.length}…`;
        state.editingId = null; state.offerDraft = shiftedFlightDraft(offer, shift(date));
        try { await api.post("/api/offers", buildPayload()); created++; } catch (ex) { failures.push(`${date} : ${ex.message}`); }
      }
    } finally { state.offerDraft = saved.draft; state.editingId = saved.editing; }
    closeModal();
    toast(failures.length ? "Série créée en partie" : "Série de vols créée", `${created} vol${created > 1 ? "s" : ""} créé${created > 1 ? "s" : ""}${failures.length ? ` ; ${failures.length} échec(s) : ${failures[0]}` : ""}.`, failures.length ? "error" : "success");
    await refreshOffers();
  });
}
/** Liste des passagers d'un vol (réservations actives), imprimable. */
async function openPassengerList(id) {
  showModal("Liste des passagers", '<div id="manifest" class="py-6 text-center text-[13px] text-atlas-muted">Chargement…</div>');
  try {
    const offer = await api.get(`/api/offers/${id}`);
    const rows = (await flightBookings(id)).filter(b => ["PENDING", "CONFIRMED", "COMPLETED"].includes(b.status)).map(b => ({
      ref: b.reference, status: b.status, client: b.clientName, phone: "", seats: b.flight.passengers || 1, checkedIn: Boolean(b.checkedInAt),
      names: b.flight.passengerNames?.length ? b.flight.passengerNames : [`${b.clientName}${b.flight.passengers > 1 ? " (+" + (b.flight.passengers - 1) + ")" : ""}`] }));
    const total = rows.reduce((n, r) => n + r.seats, 0);
    const html = `<div class="manifest-head"><div><strong>${esc(offer.title)}</strong><small>${esc(offer.flightNumber || "")} · ${esc(offer.departureAirport || "")} → ${esc(offer.arrivalAirport || "")} · ${offer.departureDateTime ? new Date(offer.departureDateTime).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" }) : ""}</small></div><span class="manifest-count">${total} passager${total > 1 ? "s" : ""}</span></div>
      ${rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Réservation</th><th>Passagers</th><th>Sièges</th><th>Contact</th><th>Statut</th></tr></thead><tbody>${rows.map(r => `<tr><td><strong>${esc(r.ref)}</strong></td><td>${r.names.map(n => esc(n)).join("<br>")}</td><td>${r.seats}</td><td>${esc(r.client)}${r.phone ? `<small class="block text-[11px] text-atlas-muted">${esc(r.phone)}</small>` : ""}</td><td>${r.checkedIn ? badge("Enregistrés", "success") : badge(r.status === "CONFIRMED" ? "Confirmée" : r.status === "PENDING" ? "En attente" : "Terminée", r.status === "PENDING" ? "warning" : "info")}</td></tr>`).join("")}</tbody></table></div>` : '<p class="rounded-lg bg-slate-50 p-6 text-center text-[13px] text-atlas-muted">Aucun passager pour ce vol pour le moment.</p>'}
      <div class="mt-4 flex justify-end"><button type="button" class="btn btn-ghost" id="print-manifest">${icon("printer")} Imprimer</button></div>`;
    $("#manifest").outerHTML = `<div id="manifest-body">${html}</div>`;
    $("#print-manifest").addEventListener("click", () => {
      const w = window.open("", "_blank", "width=900,height=700");
      if (!w) return;
      w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Passagers ${esc(offer.flightNumber || offer.title)}</title><style>body{font:13px Arial,sans-serif;color:#0f1b3d;margin:24px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #e3e8f0;padding:8px;text-align:left;vertical-align:top}th{background:#0b2e6b;color:#fff;font-size:11px;text-transform:uppercase}small{color:#667085}.manifest-head{display:flex;justify-content:space-between}button{display:none}</style></head><body><h2>Liste des passagers</h2>${$("#manifest-body").innerHTML}</body></html>`);
      w.document.close(); w.focus(); w.print();
    });
    lucide.createIcons();
  } catch (err) { const m = $("#manifest"); if (m) m.innerHTML = `<span class="text-red-600">${esc(err.message)}</span>`; }
}

function newDraft(type = "HOTEL") {
  type = state.supplier?.supplierCategory || type;
  return {
    type, title: "", description: "", cityId: "", cityName: "", cityLatitude: "", cityLongitude: "", cityCountry: "Maroc", cityCountryCode: "MA", cityHasAirport: false,
    basePrice: "", availabilities: [{ startAt: "", endAt: "", capacity: 1 }], allowsPayOnArrival: false, active: true, images: Array(MAX_IMAGES).fill(""),
    stars: 3, roomType: "", address: "", checkInTime: "14:00", checkOutTime: "12:00", cancellationPolicy: "Annulation gratuite jusqu'à 48h avant l'arrivée.", childPolicy: "Enfants bienvenus.", hotelAmenities: [], roomTypes: type === "HOTEL" ? [defaultRoomType()] : [],
    roundTrip: false, cabinClass: "ECONOMY", departureSelected: false, pickupSelected: false, dropoffSelected: false, dropoffLocations: [""], dropoffSelections: [false], allowsDifferentDropoff: false, minimumDriverAge: 21, maximumDriverAge: 75, includesGuide: false, includesTransport: false,
    fleetSize: 1, carFrom: "", carTo: "", meetingPoint: "", includedItems: "", excludedItems: "", guideLanguages: "", difficulty: "", minParticipants: "", excDate: "", excTime: "08:00", excPlaces: 12, excUntil: "", excDays: [], maxPassengers: 4, maxLuggage: "", roundTripPrice: "", tripMinutes: 60, waitingMinutes: "", category: "", fuelType: "", airConditioning: true, doors: "", luggage: "", mileageLimitKm: "", depositAmount: "", insurance: "", minimumRentalDays: 1, oneWayFee: ""
  };
}
function draftFromOffer(o) {
  const draft = newDraft(o.type);
  REQUEST_FIELDS.filter(k => k !== "images").forEach(k => { if (o[k] != null) draft[k] = o[k]; });
  draft.cityId = String(o.cityId);
  draft.cityName = o.cityName || "";
  draft.images = [...o.images, ...Array(MAX_IMAGES).fill("")].slice(0, MAX_IMAGES);
  draft.departureSelected = o.type === "FLIGHT" && Boolean(o.departureAirport);
  draft.pickupSelected = Boolean(o.pickupLocation);
  draft.dropoffSelected = Boolean(o.dropoffLocation);
  draft.dropoffLocations = o.dropoffLocations?.length ? [...o.dropoffLocations] : (o.dropoffLocation ? [o.dropoffLocation] : [""]);
  draft.dropoffSelections = draft.dropoffLocations.map(Boolean);
  draft.availabilities = (o.availabilities?.length ? o.availabilities : [{ startAt: "", endAt: "", capacity: 1 }]).map(a => ({ id: a.id, startAt: a.startAt?.slice(0,16) || "", endAt: a.endAt?.slice(0,16) || "", capacity: a.capacity ?? 1 }));
  if (o.type === "FLIGHT") {
    const covering = at => at && draft.availabilities.find(p => p.startAt && p.startAt <= at.slice(0, 16) && p.endAt >= at.slice(0, 16));
    const out = covering(o.departureDateTime), back = o.roundTrip ? covering(o.returnDepartureDateTime) : null;
    draft.flightSeats = out ? out.capacity : "";
    draft.flightReturnSeats = back ? back.capacity : "";
    draft.flightPeriodIds = { out: out?.id ?? null, back: back?.id ?? null };
    draft.stops = o.stops ?? 0;
  }
  if (o.roomTypes?.length) {
    draft.roomTypes = o.roomTypes.map(rt => ({
      id: rt.id,
      name: rt.name || "",
      description: rt.description || "",
      maxAdults: rt.maxAdults ?? 2,
      maxChildren: rt.maxChildren ?? 0,
      totalRooms: rt.totalRooms ?? 1,
      pricePerNight: rt.pricePerNight ?? 0,
      mealPlan: rt.mealPlan || "ROOM_ONLY",
      roomSizeSqm: rt.roomSizeSqm || "",
      bedType: rt.bedType || "",
      active: rt.active !== false,
      amenities: rt.amenities ? [...rt.amenities] : [],
      availabilities: (rt.availabilities || []).map(roomPeriodFromApi)
    }));
  }
  if (o.type === "HOTEL") {
    // Les périodes d'un hôtel appartiennent à ses types de chambre (jamais à l'établissement).
    draft.availabilities = [];
    draft.hotelAmenities = o.hotelAmenities ? [...o.hotelAmenities] : [];
  }
  return draft;
}
function startNewOffer() {
  state.editingId = null;
  state.offerStep = 1;
  state.offerDraft = newDraft();
  state.offerDraft.activeTransTab = "fr";
  state.offerDraft.translations = {
    en: { title: "", description: "" },
    ar: { title: "", description: "" }
  };
}
async function startEditOffer(id, step = 1) {
  if (!state.offers.some(o => o.id === id)) return;
  // Offre complète (types de chambre, périodes, équipements) : la liste n'en contient qu'un résumé.
  const offer = await api.get(`/api/offers/${id}`);
  state.editingId = id;
  state.offerStep = step;
  state.offerDraft = draftFromOffer(offer);
  state.originalSchedule = offer.type === "FLIGHT" ? flightScheduleOf(offer) : null;
  state.originalActive = offer.active !== false;
  state.offerDraft.activeTransTab = "fr";
  state.offerDraft.translations = {
    en: { title: "", description: "" },
    ar: { title: "", description: "" }
  };
  try {
    const transList = await api.get('/api/offers/' + id + '/translations');
    if (Array.isArray(transList)) {
      transList.forEach(t => {
        if (state.offerDraft.translations[t.locale]) {
          state.offerDraft.translations[t.locale] = {
            title: t.title || "",
            description: t.description || ""
          };
        }
      });
    }
  } catch (e) {}
  navigate("new-offer");
}

function buildPayload() {
  const d = state.offerDraft;
  const payload = {};
  Object.entries(d).forEach(([k, v]) => {
    if (k === "images" || k.endsWith("Selected") || k === "dropoffSelections" || k === "translations" || k === "activeTransTab") return;
    payload[k] = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v;
  });
  NUMERIC_FIELDS.forEach(k => { if (payload[k] != null) payload[k] = Number(payload[k]); });
  payload.images = d.images.map(s => s.trim()).filter(Boolean);
  payload.availabilities = d.availabilities.map(a => ({ id: a.id ?? null, startAt: a.startAt, endAt: a.endAt, capacity: Number(a.capacity) }));
  if (d.type === "FLIGHT") payload.availabilities = flightPeriods(d);
  if (d.type === "EXCURSION") {
    const hours = Number(d.durationHours) || 1;
    if (!state.editingId) payload.availabilities = excursionDates(d).map(day => {
      const start = `${day}T${d.excTime}`, end = new Date(new Date(start).getTime() + hours * 3600000);
      return { id: null, startAt: start, endAt: `${localIso(end)}T${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`, capacity: Number(d.excPlaces) };
    });
  }
  ["excDate", "excTime", "excPlaces", "excUntil", "excDays"].forEach(k => delete payload[k]);
  if (d.type === "CAR" || d.type === "TAXI_TRANSFER") {
    const fleet = Number(d.fleetSize) || 1, today = localIso(new Date());
    payload.availabilities = state.editingId
      // Modification : périodes conservées (identifiants) ; les jours à venir ne dépassent jamais la flotte.
      ? d.availabilities.map(a => ({ id: a.id ?? null, startAt: a.startAt, endAt: a.endAt, capacity: String(a.endAt).slice(0, 10) > today ? Math.min(Number(a.capacity), fleet) : Number(a.capacity) }))
      : [{ id: null, startAt: `${d.carFrom}T00:00`, endAt: `${addDays(d.carTo, 1)}T00:00`, capacity: fleet }];
  }
  delete payload.carFrom; delete payload.carTo;
  delete payload.flightSeats; delete payload.flightReturnSeats; delete payload.flightPeriodIds;
  payload.stock = 0;
  payload.roundTrip = d.roundTrip === true || d.roundTrip === "true";
  payload.supplierId = state.supplier.id;
  if (d.type === "HOTEL") {
    const num = v => (v === "" || v == null ? null : Number(v));
    payload.availabilities = [];
    payload.hotelAmenities = [...(d.hotelAmenities || [])];
    payload.roomTypes = (d.roomTypes || []).map(rt => ({
      id: rt.id ?? null,
      name: String(rt.name || "").trim(),
      description: String(rt.description || "").trim() || null,
      maxAdults: num(rt.maxAdults), maxChildren: num(rt.maxChildren), totalRooms: num(rt.totalRooms),
      pricePerNight: num(rt.pricePerNight), mealPlan: rt.mealPlan || "ROOM_ONLY",
      roomSizeSqm: num(rt.roomSizeSqm), bedType: String(rt.bedType || "").trim() || null,
      active: rt.active !== false, amenities: [...(rt.amenities || [])],
      availabilities: (rt.availabilities || []).map(p => ({
        id: p.id ?? null, startAt: `${p.startDate}T00:00`, endAt: `${p.endDate}T00:00`, capacity: num(p.capacity),
        customPricePerNight: num(p.customPricePerNight), minStayNights: num(p.minStayNights) || 1,
      })),
    }));
    const prices = payload.roomTypes.filter(r => r.active && r.pricePerNight > 0).map(r => r.pricePerNight);
    if (prices.length) payload.basePrice = Math.min(...prices);
  }
  return payload;
}

/** Règles identiques au serveur (HotelInventoryRules) pour un message immédiat et précis. */
function validateHotelRooms(d) {
  const rooms = d.roomTypes || [];
  if (!rooms.length) return "Ajoutez au moins un type de chambre à votre établissement.";
  if (!rooms.some(r => r.active !== false)) return "Au moins un type de chambre doit être actif à la vente.";
  const names = new Set();
  for (let i = 0; i < rooms.length; i++) {
    const rt = rooms[i];
    const name = String(rt.name || "").trim();
    const label = name ? `« ${name} »` : `#${i + 1}`;
    if (!name) return `Renseignez le nom du type de chambre #${i + 1}.`;
    if (names.has(name.toLowerCase())) return `Deux types de chambre portent le même nom : ${label}.`;
    names.add(name.toLowerCase());
    if (!(Number(rt.pricePerNight) > 0)) return `Indiquez un prix par nuit supérieur à 0 pour ${label}.`;
    const total = Number(rt.totalRooms);
    if (!Number.isInteger(total) || total < 1 || total > 500) return `Le nombre de chambres de ${label} doit être compris entre 1 et 500.`;
    if (!(Number(rt.maxAdults) >= 1) || Number(rt.maxAdults) > 20) return `La capacité adultes de ${label} doit être comprise entre 1 et 20.`;
    if (!(Number(rt.maxChildren) >= 0) || Number(rt.maxChildren) > 20) return `La capacité enfants de ${label} doit être comprise entre 0 et 20.`;
    const periods = (rt.availabilities || []).filter(p => !p.past);
    if (rt.active !== false && !periods.length) return `Ajoutez au moins une période de disponibilité à ${label} : sans période, elle ne peut pas être réservée.`;
    for (const p of periods) {
      if (!p.startDate || !p.endDate) return `Renseignez les dates de chaque période de ${label}.`;
      if (p.endDate <= p.startDate) return `Chaque période de ${label} doit couvrir au moins une nuit (fin après le début).`;
      const cap = Number(p.capacity);
      if (!Number.isInteger(cap) || cap < 1 || cap > total) return `Les chambres disponibles d'une période de ${label} doivent être comprises entre 1 et ${total}.`;
      if (p.customPricePerNight !== "" && p.customPricePerNight != null && !(Number(p.customPricePerNight) > 0)) return `Le prix de saison d'une période de ${label} doit être supérieur à 0 (ou laissé vide).`;
      const min = Number(p.minStayNights || 1);
      if (!Number.isInteger(min) || min < 1 || min > 60) return `Le séjour minimum d'une période de ${label} doit être compris entre 1 et 60 nuits.`;
    }
    const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
    for (let k = 1; k < sorted.length; k++) {
      if (sorted[k].startDate < sorted[k - 1].endDate) return `Deux périodes de ${label} se chevauchent (${sorted[k - 1].startDate} → ${sorted[k - 1].endDate} et ${sorted[k].startDate} → ${sorted[k].endDate}).`;
    }
  }
  return null;
}

function validateStep(step) {
  const d = state.offerDraft;
  const blank = k => !String(d[k] ?? "").trim();
  if (step === 1) {
    if (blank("title")) return "Le titre de l’offre est obligatoire.";
    if (d.type !== "FLIGHT" && (blank("cityName") || (!d.cityId && (d.cityLatitude === "" || d.cityLongitude === "")))) {
      return "Recherchez puis sélectionnez une ville dans les suggestions.";
    }
  }
  if (step === 2) {
    const rules = {
      FLIGHT: [["airline", "La compagnie aérienne est obligatoire."], ["departureAirport", "Le départ est obligatoire."], ["arrivalAirport", "La destination est obligatoire."], ["departureDateTime", "La date et l’heure de départ sont obligatoires."], ["arrivalDateTime", "La date et l’heure d’arrivée sont obligatoires."], ["cabinClass", "La classe de voyage est obligatoire."]],
      HOTEL: [],
      CAR: [["brand", "La marque est obligatoire."], ["pickupLocation", "Le lieu de prise en charge est obligatoire."]],
      TAXI_TRANSFER: [["pickupLocation", "Le lieu de prise en charge est obligatoire."], ["dropoffLocation", "Le lieu de dépose est obligatoire."]],
      EXCURSION: [["durationHours", "La durée de l’excursion est obligatoire."]],
    };
    for (const [key, message] of rules[d.type]) if (blank(key)) return message;
    if (d.type === "HOTEL") {
      const error = validateHotelRooms(d);
      if (error) return error;
      d.roomType = d.roomTypes.find(r => r.active !== false)?.name || d.roomTypes[0].name;
    }
    if (d.type === "FLIGHT" && !d.departureSelected) return "Sélectionnez le départ dans les suggestions proposées par l’API.";
    if (d.type === "FLIGHT" && (blank("cityName") || d.cityLatitude === "" || d.cityLongitude === "")) return "Sélectionnez la destination dans les suggestions proposées par l’API.";
    if (d.type === "FLIGHT" && d.departureDateTime && d.arrivalDateTime && d.arrivalDateTime <= d.departureDateTime) return "L’arrivée doit être postérieure au départ.";
    if (d.type === "FLIGHT" && (d.roundTrip === true || d.roundTrip === "true")) {
      if (!d.returnDepartureDateTime || !d.returnArrivalDateTime) return "Renseignez les dates et heures du vol retour.";
      if (d.returnDepartureDateTime <= d.arrivalDateTime || d.returnArrivalDateTime <= d.returnDepartureDateTime) return "Le retour doit commencer après l’arrivée de l’aller.";
    }
    if (d.type === "EXCURSION" && (Number(d.durationHours) < 1 || Number(d.durationHours) > 24)) return "La durée doit être comprise entre 1 et 24 heures.";
    if (d.type === "EXCURSION" && !blank("minParticipants") && (!Number.isInteger(Number(d.minParticipants)) || Number(d.minParticipants) < 1 || Number(d.minParticipants) > 200)) return "Le minimum de participants doit être compris entre 1 et 200.";
    if (d.type === "CAR" && !blank("seats") && Number(d.seats) < 1) return "Le nombre de places doit être supérieur à 0.";
    if ((d.type === "CAR" || d.type === "TAXI_TRANSFER") && !d.pickupSelected) return "Sélectionnez le lieu de prise en charge dans les suggestions de l’API.";
    if (d.type === "TAXI_TRANSFER" && !d.dropoffSelected) return "Sélectionnez le lieu de dépose dans les suggestions de l’API.";
    if (d.type === "CAR" && (Number(d.minimumDriverAge) < 18 || Number(d.maximumDriverAge) > 99 || Number(d.maximumDriverAge) < Number(d.minimumDriverAge))) return "Indiquez une plage d’âge conducteur valide entre 18 et 99 ans.";
    if (d.type === "CAR") {
      const int = (k, min, max) => blank(k) || (Number.isInteger(Number(d[k])) && Number(d[k]) >= min && Number(d[k]) <= max);
      if (!Number.isInteger(Number(d.fleetSize)) || Number(d.fleetSize) < 1 || Number(d.fleetSize) > 500) return "Indiquez le nombre de véhicules de la flotte (entre 1 et 500).";
      if (!int("minimumRentalDays", 1, 30)) return "La durée minimale de location doit être comprise entre 1 et 30 jours.";
      if (!int("doors", 2, 6)) return "Le nombre de portes doit être compris entre 2 et 6.";
      if (!int("luggage", 0, 10)) return "Le nombre de valises doit être compris entre 0 et 10.";
      if (!int("mileageLimitKm", 50, 2000)) return "Le kilométrage inclus doit être compris entre 50 et 2000 km par jour (vide = illimité).";
      if (!blank("depositAmount") && Number(d.depositAmount) < 0) return "La caution ne peut pas être négative.";
      if (!blank("oneWayFee") && Number(d.oneWayFee) < 0) return "Le supplément de restitution ne peut pas être négatif.";
    }
    if (d.type === "TAXI_TRANSFER") {
      const int = (k, min, max) => blank(k) || (Number.isInteger(Number(d[k])) && Number(d[k]) >= min && Number(d[k]) <= max);
      if (!Number.isInteger(Number(d.fleetSize)) || Number(d.fleetSize) < 1 || Number(d.fleetSize) > 200) return "Indiquez le nombre de véhicules de la flotte (entre 1 et 200).";
      if (!Number.isInteger(Number(d.maxPassengers)) || Number(d.maxPassengers) < 1 || Number(d.maxPassengers) > 60) return "Indiquez le nombre de passagers par véhicule (entre 1 et 60).";
      if (!Number.isInteger(Number(d.tripMinutes)) || Number(d.tripMinutes) < 5 || Number(d.tripMinutes) > 1440) return "Indiquez la durée du trajet en minutes (entre 5 et 1440).";
      if (!int("maxLuggage", 0, 60)) return "Le nombre de valises doit être compris entre 0 et 60.";
      if (!int("waitingMinutes", 0, 240)) return "L’attente incluse doit être comprise entre 0 et 240 minutes.";
    }
    if (d.type === "CAR" && d.allowsDifferentDropoff && (!d.dropoffLocations.length || d.dropoffLocations.some((v,i) => !v || !d.dropoffSelections[i]))) return "Sélectionnez chaque lieu de restitution dans les suggestions de l’API.";
  }
  if (step === 4 && d.type === "HOTEL") {
    // Tarifs et calendrier gérés par type de chambre (étape 2) : on revérifie l'ensemble.
    const error = validateHotelRooms(d);
    if (error) return error;
    const prices = d.roomTypes.filter(r => r.active !== false).map(r => Number(r.pricePerNight) || 0).filter(p => p > 0);
    if (prices.length) d.basePrice = Math.min(...prices);
    return null;
  }
  if (step === 4 && d.type === "EXCURSION") {
    if (blank("basePrice") || Number(d.basePrice) <= 0) return "Indiquez le prix adulte.";
    if (!blank("childPrice") && Number(d.childPrice) < 0) return "Le prix enfant ne peut pas être négatif.";
    if (!state.editingId) {
      const dates = excursionDates(d);
      if (!d.excDate) return "Indiquez la date du premier départ.";
      if (!/^[0-9]{2}:[0-9]{2}$/.test(d.excTime || "")) return "Indiquez l’heure de départ.";
      if (!Number.isInteger(Number(d.excPlaces)) || Number(d.excPlaces) < 1 || Number(d.excPlaces) > 500) return "Indiquez le nombre de places par départ (1 à 500).";
      if (`${d.excDate}T${d.excTime}` <= new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)) return "Le premier départ doit être dans le futur.";
      if (d.excUntil && d.excUntil < d.excDate) return "La fin de la série doit suivre le premier départ.";
      if (d.excUntil && !(d.excDays || []).length) return "Choisissez les jours de la série.";
      if (dates.length > 120) return "120 départs au maximum : raccourcissez la série.";
    }
    return null;
  }
  if (step === 4 && (d.type === "CAR" || d.type === "TAXI_TRANSFER")) {
    if (blank("basePrice") || Number(d.basePrice) <= 0) return d.type === "CAR" ? "Indiquez un prix par jour valide." : "Indiquez le prix d’un trajet par véhicule.";
    if (d.type === "TAXI_TRANSFER" && !blank("roundTripPrice") && Number(d.roundTripPrice) <= 0) return "Le prix aller-retour doit être supérieur à 0.";
    if (!state.editingId) {
      const today = localIso(new Date());
      if (!d.carFrom || !d.carTo) return "Indiquez les jours pendant lesquels vos véhicules sont réservables.";
      if (d.carFrom < today) return "La location ne peut pas commencer dans le passé.";
      if (d.carTo < d.carFrom) return "Le dernier jour doit suivre le premier.";
    }
    return null;
  }
  if (step === 4) {
    if (blank("basePrice") || Number(d.basePrice) < 0) return "Indiquez un prix de base valide.";
    if (d.type === "FLIGHT") {
      const seats = v => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 900;
      if (!seats(d.flightSeats)) return "Indiquez le nombre de sièges à vendre sur le vol aller (entre 1 et 900).";
      if ((d.roundTrip === true || d.roundTrip === "true") && !seats(d.flightReturnSeats)) return "Indiquez le nombre de sièges à vendre sur le vol retour.";
      return null;
    }
    if (!d.availabilities.length) return "Ajoutez au moins une période de disponibilité.";
    for (const p of d.availabilities) {
      if (!p.startAt || !p.endAt || p.endAt <= p.startAt) return "Chaque période doit avoir une date de fin postérieure au début.";
      if (!Number.isInteger(Number(p.capacity)) || Number(p.capacity) < 0) return "Indiquez une capacité valide pour chaque période.";
      if (d.type === "CAR" && p.endAt > localIso(new Date()) && Number(p.capacity) > Number(d.fleetSize || 1)) return `Une période ne peut pas ouvrir plus de ${Number(d.fleetSize || 1)} véhicule(s) : c’est la taille de votre flotte.`;
    }
    if (d.type === "FLIGHT") {
      const covered = date => d.availabilities.some(p => date >= p.startAt && date <= p.endAt);
      if (!covered(d.departureDateTime)) return "Une période de disponibilité doit couvrir le départ du vol aller.";
      if ((d.roundTrip === true || d.roundTrip === "true") && !covered(d.returnDepartureDateTime)) return "Une période de disponibilité doit couvrir le départ du vol retour.";
    }
  }
  return null;
}

async function submitOffer() {
  if(offerUploader?.isBusy()){toast("Images en cours","Attendez la fin du téléversement.","error");return;}
  const submit = $("#offer-next");
  submit.disabled = true;
  try {
    await ensureSupplier();
    const payload = buildPayload();
    const editing = Boolean(state.editingId);
    if (editing && state.offerDraft.type === "FLIGHT") {
      const rescheduled = state.originalSchedule && flightScheduleOf(state.offerDraft) !== state.originalSchedule;
      const withdrawn = state.originalActive && state.offerDraft.active === false;
      if (rescheduled || withdrawn) {
        const passengers = await activePassengers(state.editingId);
        if (passengers > 0 && !(await confirmModal(withdrawn ? "Retirer un vol déjà vendu ?" : "Changer l’horaire d’un vol vendu ?",
          `<strong>${passengers} passager${passengers > 1 ? "s ont" : " a"} réservé ce vol.</strong> ${withdrawn ? "Ils seront prévenus que le vol n’est plus proposé." : "Ils recevront une notification avec le nouvel horaire."} Le support Atlas Voyage les accompagnera en cas de report ou de remboursement.`,
          withdrawn ? "Retirer et prévenir les passagers" : "Enregistrer et prévenir les passagers"))) { submit.disabled = false; return; }
      }
    }
    let saved;
    if (editing) saved = await api.put(`/api/offers/${state.editingId}`, payload);
    else saved = await api.post("/api/offers", payload);

    const offerId = state.editingId || saved?.id;
    if (offerId && state.offerDraft.translations) {
      for (const loc of ["en", "ar"]) {
        const tr = state.offerDraft.translations[loc];
        if (tr && (tr.title?.trim() || tr.description?.trim())) {
          await api.put(`/api/offers/${offerId}/translations/${loc}`, {
            title: tr.title?.trim() || "",
            description: tr.description?.trim() || ""
          }).catch(e => console.warn(`Erreur traduction ${loc}:`, e));
        }
      }
    }

    toast(editing ? "Offre mise à jour" : "Offre publiée avec succès", editing ? "Les modifications sont enregistrées." : "Elle est enregistrée dans votre catalogue.");
    startNewOffer();
    setTimeout(() => navigate("offers"), 900);
  } catch (err) {
    submit.disabled = false;
    toast("Enregistrement impossible", err.message, "error");
  }
}

/* ---------- Formulaire en 4 étapes ---------- */

let citySearchTimer;
const flightSearchTimers = {};
const offerPlaceSearchTimers = {};
const carDropoffSearchTimers = {};
async function searchCities(query) {
  if (typeof window !== "undefined" && window.GeocodingClient) {
    try {
      return await window.GeocodingClient.search(query);
    } catch (e) {
      console.warn("GeocodingClient error, fallback:", e);
    }
  }
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=7&language=fr&format=json`);
  if (!response.ok) throw new Error("Le service de recherche des villes est indisponible.");
  const payload = await response.json();
  return payload.results || [];
}

function paintCitySuggestions(results, error = "") {
  const box = $("#offer-city-suggestions");
  if (!box) return;
  if (error) {
    box.innerHTML = `<p class="p-3 text-[12px] text-red-600">${esc(error)}</p>`;
  } else if (!results.length) {
    box.innerHTML = '<p class="p-3 text-[12px] text-atlas-muted">Aucune ville trouvée.</p>';
  } else {
    box.innerHTML = results.map((city, index) => `<button type="button" class="block w-full border-b border-atlas-border px-3 py-2 text-left hover:bg-blue-50" data-city-choice="${index}"><strong class="block text-[12px]">${esc(city.name)}</strong><small class="text-[11px] text-atlas-muted">${esc([city.admin1, city.country].filter(Boolean).join(", "))}</small></button>`).join("");
  }
  box.classList.remove("hidden");
  box._results = results;
}

function scheduleCitySearch(value) {
  clearTimeout(citySearchTimer);
  state.offerDraft.cityId = "";
  state.offerDraft.cityLatitude = "";
  state.offerDraft.cityLongitude = "";
  const box = $("#offer-city-suggestions");
  if (!value || value.trim().length < 2) {
    box?.classList.add("hidden");
    return;
  }
  citySearchTimer = setTimeout(async () => {
    try {
      paintCitySuggestions(await searchCities(value.trim()));
    } catch (error) {
      paintCitySuggestions([], error.message);
    }
  }, 350);
}

function scheduleFlightPlaceSearch(mode, value) {
  clearTimeout(flightSearchTimers[mode]);
  const box = $(`#flight-${mode}-suggestions`);
  if (mode === "departure") state.offerDraft.departureSelected = false;
  if (mode === "destination") {
    state.offerDraft.cityId = ""; state.offerDraft.cityName = "";
    state.offerDraft.cityLatitude = ""; state.offerDraft.cityLongitude = "";
  }
  if (!value || value.trim().length < 2) { box?.classList.add("hidden"); return; }
  flightSearchTimers[mode] = setTimeout(async () => {
    try {
      const results = await searchCities(value.trim());
      box._results = results;
      box.innerHTML = results.length ? results.map((city,index)=>`<button type="button" class="block w-full border-b border-atlas-border px-3 py-2 text-left hover:bg-blue-50" data-flight-city-choice="${mode}" data-index="${index}"><strong class="block text-[12px]">${esc(city.name)}</strong><small class="text-[11px] text-atlas-muted">${esc([city.admin1,city.country,city.country_code].filter(Boolean).join(" · "))}</small></button>`).join("") : '<p class="p-3 text-[12px] text-atlas-muted">Aucune ville trouvée.</p>';
      box.classList.remove("hidden");
    } catch (error) {
      box.innerHTML=`<p class="p-3 text-[12px] text-red-600">${esc(error.message)}</p>`; box.classList.remove("hidden");
    }
  }, 350);
}

function scheduleOfferPlaceSearch(mode, value) {
  clearTimeout(offerPlaceSearchTimers[mode]);
  const box = $(`#offer-${mode}-suggestions`);
  state.offerDraft[`${mode}Selected`] = false;
  if (!value || value.trim().length < 2) { box?.classList.add("hidden"); return; }
  offerPlaceSearchTimers[mode] = setTimeout(async () => {
    try {
      const results = await searchCities(value.trim());
      box._results = results;
      box.innerHTML = results.length
        ? results.map((city,index)=>`<button type="button" class="block w-full border-b border-atlas-border px-3 py-2 text-left hover:bg-blue-50" data-offer-place-choice="${mode}" data-index="${index}"><strong class="block text-[12px]">${esc(city.name)}</strong><small class="text-[11px] text-atlas-muted">${esc([city.admin1,city.country,city.country_code].filter(Boolean).join(" · "))}</small></button>`).join("")
        : '<p class="p-3 text-[12px] text-atlas-muted">Aucune ville trouvée.</p>';
      box.classList.remove("hidden");
    } catch (error) {
      box.innerHTML = `<p class="p-3 text-[12px] text-red-600">${esc(error.message)}</p>`;
      box.classList.remove("hidden");
    }
  }, 350);
}

function scheduleCarDropoffSearch(index, value) {
  clearTimeout(carDropoffSearchTimers[index]);
  const box = $(`#car-dropoff-suggestions-${index}`);
  state.offerDraft.dropoffSelections[index] = false;
  if (!value || value.trim().length < 2) { box?.classList.add("hidden"); return; }
  carDropoffSearchTimers[index] = setTimeout(async () => {
    try {
      const results = await searchCities(value.trim());
      box._results = results;
      box.innerHTML = results.length ? results.map((city, resultIndex) => `<button type="button" class="block w-full border-b border-atlas-border px-3 py-2 text-left hover:bg-blue-50" data-car-dropoff-choice="${index}" data-result-index="${resultIndex}"><strong class="block text-[12px]">${esc(city.name)}</strong><small class="text-[11px] text-atlas-muted">${esc([city.admin1, city.country].filter(Boolean).join(", "))}</small></button>`).join("") : '<p class="p-3 text-[12px] text-atlas-muted">Aucune ville trouvée.</p>';
      box.classList.remove("hidden");
    } catch (error) {
      box.innerHTML = `<p class="p-3 text-[12px] text-red-600">${esc(error.message)}</p>`;
      box.classList.remove("hidden");
    }
  }, 350);
}

function offerPreview() {
  const d = state.offerDraft;
  const t = OFFER_TYPES[d.type];
  const img = d.images.find(s => s.trim()) || t.image;
  const city = d.cityName || "Ville";
  const price = String(d.basePrice).trim() === "" ? "—" : money(d.basePrice);
  return `<img src="${esc(img)}" alt="" class="h-40 w-full object-cover">
    <div class="p-4">
      ${d.active ? badge("Active", "success") : badge("Inactive", "neutral")}
      <span class="eyebrow mt-3 block">${singleSpecialty() ? "" : esc(t.label.toUpperCase()) + " · "}${esc(city.toUpperCase())}${d.type === "HOTEL" && d.stars ? " · " + "★".repeat(d.stars) : ""}</span>
      <h2 class="mt-2 text-sm font-bold">${esc(d.title || "Titre de l’offre")}</h2>
      <p class="mt-2 text-[12px] leading-5 text-atlas-muted">${esc(d.description || "La description de votre offre apparaîtra ici.")}</p>
      <div class="mt-4 border-t border-atlas-border pt-3"><small class="block text-[12px] text-atlas-muted">À partir de</small><strong class="text-sm text-atlas-royal">${price}${price !== "—" && PRICE_UNITS[d.type] ? ` <small class="font-medium text-atlas-muted">${PRICE_UNITS[d.type]}</small>` : ""}</strong></div>
    </div>`;
}
function updateOfferPreview() {
  const box = $("#offer-preview");
  if (box) box.innerHTML = offerPreview();
}

function renderOfferForm() {
  offerUploader?.destroy();offerUploader=null;
  const editing = Boolean(state.editingId);
  const steps = [singleSpecialty() ? "Informations générales" : "Type & informations", "Détails spécifiques", "Images", state.offerDraft?.type === "FLIGHT" ? "Tarif & sièges" : "Tarif & disponibilités"];
  pageContent.innerHTML = `
    ${pageHeader("Mes offres", editing ? "Modifier l’offre" : "Créer une nouvelle offre", "Complétez les informations ci-dessous : elles sont enregistrées en base de données.")}
    <div class="card offer-progress mb-4">${steps.map((s,i) => `<div class="step ${state.offerStep === i+1 ? "active" : ""} ${state.offerStep > i+1 ? "done" : ""}"><span class="step-number">${state.offerStep > i+1 ? icon("check") : i+1}</span><span class="step-text"><strong>${s}</strong><small>Étape ${i+1}</small></span>${i<3?'<i class="step-line"></i>':""}</div>`).join("")}</div>
    <div class="grid grid-cols-[minmax(0,1fr)_290px] items-start gap-4">
      <section class="card p-6">
        <div id="offer-step-content">${offerStepContent()}</div>
        <div class="mt-6 flex justify-end gap-2 border-t border-atlas-border pt-5">
          ${button(state.offerStep === 1 ? "Annuler" : "Retour", "", "ghost", 'id="offer-previous"')}
          ${button(state.offerStep === 4 ? (editing ? "Enregistrer les modifications" : "Enregistrer et publier") : "Continuer", state.offerStep === 4 ? "check" : "arrow-right", "primary", 'id="offer-next"')}
        </div>
      </section>
      <aside class="sticky top-20">
        <span class="eyebrow mb-2 block">APERÇU EN DIRECT</span>
        <div class="card overflow-hidden" id="offer-preview">${offerPreview()}</div>
      </aside>
    </div>`;
  ensureSupplier().catch(err => toast("Fournisseur introuvable", err.message, "error"));
  if(state.offerStep===3){offerUploader=Uploader.createUploader({container:$("#offer-images-uploader"),purpose:"OFFER_IMAGE",max:MAX_IMAGES,initial:state.offerDraft.images.filter(Boolean),onChange:(urls,meta)=>{
    state.offerDraft.images=[...urls,...Array(MAX_IMAGES).fill("")].slice(0,MAX_IMAGES);const next=$("#offer-next");if(next)next.disabled=meta.busy;const preview=$("#offer-preview");if(preview)preview.innerHTML=offerPreview();
  }});}
}

function offerStepContent() {
  const d = state.offerDraft;
  if (state.offerStep === 1) {
    return `
      ${singleSpecialty()
        ? formHeader("01", "Informations générales", "Présentez votre prestation : titre, ville et description.")
        : `${formHeader("01", "Type et informations générales", "Choisissez la catégorie qui correspond à votre prestation.")}
      <div class="mt-5 grid grid-cols-5 gap-2">
        ${allowedOfferTypes().map(([key, t]) => `<button type="button" class="type-card ${d.type === key ? "selected" : ""}" data-type="${key}" ${state.editingId ? "disabled" : ""}><span class="type-icon">${icon(t.icon)}</span><strong>${t.cardLabel}</strong></button>`).join("")}
      </div>
      ${state.editingId ? '<p class="mt-2 text-[12px] text-atlas-muted">Le type d’une offre ne peut pas être modifié après sa création.</p>' : ""}`}

      <div class="mt-6 grid grid-cols-2 gap-4">
        ${bound("Titre de l’offre", "title", { placeholder: "Suite Bleue avec vue sur la médina", classes: "col-span-2" })}
        ${d.type === "FLIGHT" ? `<div class="col-span-2 flex gap-2 rounded-lg bg-blue-50 p-3 text-[12px] leading-4 text-blue-800">${icon("info")}<p>Pour un vol, le départ et la destination sont renseignés à l’étape suivante. La destination déterminera automatiquement la ville de l’offre.</p></div>` : `<div class="field relative"><label>Ville</label><input id="offer-city-search" data-f="cityName" value="${esc(d.cityName)}" placeholder="Rechercher une ville dans le monde…" autocomplete="off"><small class="mt-1 block text-[11px] text-atlas-muted">Recherche et coordonnées automatiques via Open-Meteo</small><div id="offer-city-suggestions" class="absolute left-0 right-0 top-full z-50 mt-1 hidden max-h-52 overflow-auto rounded-lg border border-atlas-border bg-white shadow-lg"></div></div>`}
        ${bound("Description", "description", { kind: "textarea", placeholder: "Décrivez l’expérience, les points forts et ce qui rend votre offre unique…", classes: "col-span-2" })}
      </div>
    `;
  }
  if (state.offerStep === 2) return `
    ${formHeader("02", `Détails — ${OFFER_TYPES[d.type].cardLabel}`, "Ces informations aideront les voyageurs à faire leur choix.")}
    <div class="mt-6 grid grid-cols-2 gap-4">${specificFields(d.type)}</div>`;
  if (state.offerStep === 3) return `
    ${formHeader("03", "Images", `Téléversez jusqu’à ${MAX_IMAGES} photos. Réordonnez-les : la première est l’image principale.`)}
    <div id="offer-images-uploader" class="mt-6"></div>`;
  if (d.type === "HOTEL") {
    const rooms = (d.roomTypes || []).filter(r => r.active !== false);
    return `
    ${formHeader("04", "Tarifs et disponibilités", "Les prix et le calendrier sont définis par type de chambre (étape 2). Vérifiez le récapitulatif avant de publier.")}
    <div class="mt-6 overflow-hidden rounded-2xl border border-line bg-white">
      <table class="data-table"><thead><tr><th>Chambre</th><th>Prix standard</th><th>Chambres</th><th>Périodes</th><th>Prochaine période</th></tr></thead><tbody>
      ${rooms.map(r => { const next = [...(r.availabilities || [])].sort((a, b) => a.startDate.localeCompare(b.startDate)).find(p => p.endDate > isoDate(0));
        return `<tr><td><strong>${esc(r.name)}</strong><small>${esc(AtlasCatalog.MEAL_PLANS[r.mealPlan] || "")}</small></td><td>${esc(r.pricePerNight)} MAD</td><td>${esc(r.totalRooms)}</td><td>${(r.availabilities || []).filter(p => !p.past).length}</td><td>${next ? `${esc(next.startDate)} → ${esc(next.endDate)}` : "—"}</td></tr>`; }).join("")}
      </tbody></table>
    </div>
    <div class="mt-5 divide-y divide-atlas-border border-y border-atlas-border">
      ${switchRow("Autoriser le paiement à l’arrivée", "Le voyageur pourra régler directement sur place.", d.allowsPayOnArrival, "allowsPayOnArrival")}
      ${switchRow("Offre active", "L’offre sera visible dans le catalogue.", d.active, "active")}
    </div>`;
  }
  if (d.type === "FLIGHT") {
    const round = d.roundTrip === true || d.roundTrip === "true";
    return `
    ${formHeader("04", "Tarif et sièges", "Prix d’un billet et nombre de sièges mis en vente sur ce vol.")}
    <div class="mt-6 grid grid-cols-2 gap-4">
      ${bound("Prix adulte · 12 ans et + (MAD)", "basePrice", { kind: "number", placeholder: "890", classes: "col-span-2" })}
      ${bound("Prix enfant · 2 à 11 ans (MAD)", "childPrice", { kind: "number", placeholder: "Vide = prix adulte" })}
      ${bound("Prix bébé · moins de 2 ans (MAD)", "infantPrice", { kind: "number", placeholder: "Vide = gratuit" })}
      ${bound(round ? "Sièges à vendre · aller" : "Sièges à vendre", "flightSeats", { kind: "number", placeholder: "120" })}
      ${round ? bound("Sièges à vendre · retour", "flightReturnSeats", { kind: "number", placeholder: "120" }) : ""}
      ${cancellationField()}
    </div>
    <p class="mt-3 rounded-lg bg-blue-50 p-3 text-[12px] text-blue-800">${icon("info")} Adultes et enfants occupent chacun un siège ; un bébé voyage sur les genoux d’un adulte, sans siège. Les places restantes diminuent automatiquement à chaque réservation.</p>
    <div class="mt-5 divide-y divide-atlas-border border-y border-atlas-border">
      ${switchRow("Autoriser le paiement à l’arrivée", "Le voyageur pourra régler à l’enregistrement.", d.allowsPayOnArrival, "allowsPayOnArrival")}
      ${switchRow("Offre active", "Le vol sera visible dans le catalogue.", d.active, "active")}
    </div>`;
  }
  if (d.type === "EXCURSION") {
    const today = localIso(new Date());
    const upcoming = (d.availabilities || []).filter(a => String(a.startAt).slice(0, 10) >= today && a.startAt).sort((x, y) => String(x.startAt).localeCompare(String(y.startAt)));
    const days = [["1", "Lun"], ["2", "Mar"], ["3", "Mer"], ["4", "Jeu"], ["5", "Ven"], ["6", "Sam"], ["0", "Dim"]];
    return `
    ${formHeader("04", "Tarifs et départs", "Prix par personne et départs proposés aux voyageurs.")}
    <div class="mt-6 grid grid-cols-2 gap-4">${bound("Prix adulte · 12 ans et + (MAD)", "basePrice", { kind: "number", placeholder: "850" })}${bound("Prix enfant · 2 à 11 ans (MAD)", "childPrice", { kind: "number", placeholder: "Vide = prix adulte" })}${cancellationField()}</div>
    ${state.editingId
      ? `<div class="mt-5 rounded-xl border border-atlas-border p-4"><strong class="text-[13px]">Départs</strong><p class="mt-1 text-[12px] text-atlas-muted">${upcoming.length ? `${upcoming.length} départ${upcoming.length > 1 ? "s" : ""} à venir, le prochain le ${new Date(upcoming[0].startAt).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })}.` : "Aucun départ à venir."} Ajoutez des départs, changez le nombre de places ou consultez les participants dans « Départs & places ».</p><button type="button" class="btn btn-secondary mt-3" data-page="inventory">${icon("calendar-days")} Ouvrir Départs & places</button></div>`
      : `<div class="mt-5 rounded-xl border border-atlas-border p-4"><strong class="text-[13px]">Premiers départs</strong><p class="mt-1 text-[12px] text-atlas-muted">Une date, ou une série jusqu’à une date de fin les jours choisis. Vous pourrez en ajouter ensuite dans « Départs & places ».</p>
        <div class="mt-3 grid grid-cols-3 gap-4">${bound("Premier départ", "excDate", { kind: "date" })}${bound("Heure", "excTime", { kind: "time" })}${bound("Places par départ", "excPlaces", { kind: "number", placeholder: "12" })}</div>
        <div class="mt-3 grid grid-cols-3 items-end gap-4">${bound("Répéter jusqu’au (facultatif)", "excUntil", { kind: "date" })}<div class="col-span-2"><span class="mb-1 block text-[12px] font-semibold">Jours de la série</span><div class="series-days">${days.map(([v, l]) => `<label><input type="checkbox" data-exc-day="${v}" ${(d.excDays || []).includes(v) ? "checked" : ""}> ${l}</label>`).join("")}</div></div></div></div>`}
    <div class="mt-5 divide-y divide-atlas-border border-y border-atlas-border">
      ${switchRow("Autoriser le paiement à l’arrivée", "Les participants pourront régler sur place.", d.allowsPayOnArrival, "allowsPayOnArrival")}
      ${switchRow("Offre active", "L’excursion sera visible dans le catalogue.", d.active, "active")}
    </div>`;
  }
  if (d.type === "TAXI_TRANSFER") {
    const fleet = Number(d.fleetSize) || 1;
    const today = localIso(new Date());
    const future = (d.availabilities || []).filter(a => String(a.endAt).slice(0, 10) > today);
    const until = future.map(a => lastRentalDay(a)).sort().pop();
    return `
    ${formHeader("04", "Tarif et service", "Prix par véhicule et jours pendant lesquels vos véhicules assurent ce transfert.")}
    <div class="mt-6 grid grid-cols-2 gap-4">${bound("Prix d’un trajet par véhicule (MAD)", "basePrice", { kind: "number", placeholder: "280" })}${bound("Prix aller-retour par véhicule (MAD)", "roundTripPrice", { kind: "number", placeholder: "Vide = 2 trajets" })}${cancellationField()}</div>
    <p class="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-[12px] text-brand-800">Le client paie par véhicule : un trajet, ou l’aller-retour (votre prix dédié, sinon deux trajets). Les groupes plus grands que la capacité d’un véhicule en réservent plusieurs.</p>
    ${state.editingId
      ? `<div class="mt-5 rounded-xl border border-atlas-border p-4"><strong class="text-[13px]">Jours de service</strong><p class="mt-1 text-[12px] text-atlas-muted">${until ? `Service ouvert jusqu’au ${longDay(until)}.` : "Aucun jour ouvert."} Les jours de service et le nombre de véhicules se gèrent jour par jour dans « Flotte & planning ». Si vous réduisez la flotte, les jours ouverts sont ramenés à ${fleet} véhicule${fleet > 1 ? "s" : ""}.</p><button type="button" class="btn btn-secondary mt-3" data-page="inventory">${icon("calendar-days")} Ouvrir Flotte & planning</button></div>`
      : `<div class="mt-5 grid grid-cols-2 gap-4">${bound("En service à partir du", "carFrom", { kind: "date" })}${bound("Jusqu’au (inclus)", "carTo", { kind: "date" })}<p class="col-span-2 text-[12px] text-atlas-muted">Les ${fleet} véhicule${fleet > 1 ? "s" : ""} de la flotte seront réservables sur ces jours. Vous pourrez ensuite fermer des jours dans « Flotte & planning ».</p></div>`}
    <div class="mt-5 divide-y divide-atlas-border border-y border-atlas-border">
      ${switchRow("Autoriser le paiement à l’arrivée", "Le client pourra régler au chauffeur.", d.allowsPayOnArrival, "allowsPayOnArrival")}
      ${switchRow("Offre active", "Le transfert sera visible dans le catalogue.", d.active, "active")}
    </div>`;
  }
  if (d.type === "CAR") {
    const fleet = Number(d.fleetSize) || 1;
    const today = localIso(new Date());
    const future = (d.availabilities || []).filter(a => String(a.endAt).slice(0, 10) > today);
    const until = future.map(a => lastRentalDay(a)).sort().pop();
    return `
    ${formHeader("04", "Tarif et location", "Prix par jour et jours pendant lesquels vos véhicules peuvent être loués.")}
    <div class="mt-6 grid grid-cols-2 gap-4">${bound("Prix par jour (MAD)", "basePrice", { kind: "number", placeholder: "340", classes: "col-span-2" })}${cancellationField()}</div>
    <p class="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-[12px] text-brand-800">Le client paie le prix du jour pour chaque période de 24 h commencée.</p>
    ${state.editingId
      ? `<div class="mt-5 rounded-xl border border-atlas-border p-4"><strong class="text-[13px]">Jours de location</strong><p class="mt-1 text-[12px] text-atlas-muted">${until ? `Location ouverte jusqu’au ${longDay(until)}.` : "Aucun jour ouvert à la location."} Les jours ouverts ou fermés, le nombre de véhicules et les prix spéciaux se gèrent jour par jour dans « Flotte & planning ». Si vous réduisez la flotte, les jours ouverts sont ramenés à ${fleet} véhicule${fleet > 1 ? "s" : ""}.</p><button type="button" class="btn btn-secondary mt-3" data-page="inventory">${icon("calendar-days")} Ouvrir Flotte & planning</button></div>`
      : `<div class="mt-5 grid grid-cols-2 gap-4">${bound("Louable à partir du", "carFrom", { kind: "date" })}${bound("Jusqu’au (inclus)", "carTo", { kind: "date" })}<p class="col-span-2 text-[12px] text-atlas-muted">Les ${fleet} véhicule${fleet > 1 ? "s" : ""} de la flotte seront ouverts à la location sur ces jours. Vous pourrez ensuite fermer des jours ou fixer des prix spéciaux dans « Flotte & planning ».</p></div>`}
    <div class="mt-5 divide-y divide-atlas-border border-y border-atlas-border">
      ${switchRow("Autoriser le paiement à l’arrivée", "Le client pourra régler à la prise en charge du véhicule.", d.allowsPayOnArrival, "allowsPayOnArrival")}
      ${switchRow("Offre active", "Le véhicule sera visible dans le catalogue.", d.active, "active")}
    </div>`;
  }
  return `
    ${formHeader("04", "Tarif et disponibilités", "Définissez les périodes pendant lesquelles cette prestation peut être réservée.")}
    <div class="mt-6 grid grid-cols-2 gap-4">${bound(d.type === "CAR" ? "Prix par jour (MAD)" : "Prix de base (MAD)", "basePrice", { kind: "number", placeholder: d.type === "CAR" ? "340" : "890", classes: "col-span-2" })}${cancellationField()}</div>
    ${d.type === "CAR" ? `<p class="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-[12px] text-brand-800">Le client paie le prix du jour pour chaque période de 24 h commencée. Après l’enregistrement, la page « Flotte & planning » permet d’ouvrir ou fermer des jours et de fixer un prix différent pour certaines dates.</p>` : ""}
    <div class="mt-5"><div class="mb-3 flex items-center justify-between"><div><strong class="text-[13px]">Calendrier de disponibilité</strong><p class="mt-1 text-[12px] text-atlas-muted">${d.type === "CAR" ? `Nombre de véhicules ouverts à la location sur chaque période (au plus ${Number(d.fleetSize) || 1}, la taille de votre flotte).` : "La capacité correspond aux chambres, places ou véhicules disponibles sur cette période."}</p></div><button type="button" class="btn btn-secondary" id="add-availability">${icon("plus")} Ajouter une période</button></div><div id="availability-list" class="space-y-3">${availabilityFields()}</div></div>
    <div class="mt-5 divide-y divide-atlas-border border-y border-atlas-border">
      ${switchRow("Autoriser le paiement à l’arrivée", "Le voyageur pourra régler directement sur place.", d.allowsPayOnArrival, "allowsPayOnArrival")}
      ${switchRow("Offre active", "L’offre sera visible dans le catalogue.", d.active, "active")}
    </div>`;
}

function availabilityFields() {
  const isHotel = state.offerDraft.type === "HOTEL";
  return state.offerDraft.availabilities.map((p,i)=>`<div class="grid ${isHotel ? "grid-cols-[1fr_1fr_90px_100px_80px_36px]" : "grid-cols-[1fr_1fr_110px_36px]"} items-end gap-3 rounded-lg border border-atlas-border p-3">
    <div class="field"><label>Disponible du</label><input type="datetime-local" data-availability-index="${i}" data-availability-key="startAt" value="${esc(p.startAt)}"></div>
    <div class="field"><label>Jusqu’au</label><input type="datetime-local" data-availability-index="${i}" data-availability-key="endAt" value="${esc(p.endAt)}"></div>
    <div class="field"><label>${state.offerDraft.type === "CAR" ? "Véhicules" : "Capacité"}</label><input type="number" min="0" step="1" data-availability-index="${i}" data-availability-key="capacity" value="${esc(p.capacity)}"></div>
    ${isHotel ? `<div class="field"><label>Prix saison (MAD)</label><input type="number" min="0" step="10" placeholder="Par défaut" data-availability-index="${i}" data-availability-key="customPricePerNight" value="${esc(p.customPricePerNight || "")}"></div>` : ""}
    ${isHotel ? `<div class="field"><label>Séjour min</label><input type="number" min="1" max="30" step="1" placeholder="1" data-availability-index="${i}" data-availability-key="minStayNights" value="${esc(p.minStayNights || 1)}"></div>` : ""}
    <button type="button" class="icon-button" data-remove-availability="${i}" title="Supprimer">${icon("trash-2")}</button>
  </div>`).join("");
}

function imageThumbs() {
  return state.offerDraft.images.filter(s => s.trim()).map(url => `<img src="${esc(url)}" class="h-20 w-28 rounded-lg object-cover" alt="" onerror="this.style.display='none'">`).join("");
}

function amenityChecks(map, selected, attrs) {
  const set = new Set(selected || []);
  return `<div class="flex flex-wrap gap-2">${Object.entries(map).map(([code, label]) => `
    <label class="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-ink-soft transition hover:border-brand-300 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800">
      <input type="checkbox" class="h-4 w-4 accent-brand-700" ${attrs} value="${code}" ${set.has(code) ? "checked" : ""}><span>${label}</span>
    </label>`).join("")}</div>`;
}

function roomPeriodFields(i) {
  const rt = state.offerDraft.roomTypes[i];
  const periods = rt.availabilities || [];
  const pastCount = periods.filter(p => p.past).length;
  const rows = periods.map((p, j) => p.past ? "" : `
    <div class="grid grid-cols-6 items-end gap-3 rounded-xl border border-line bg-white p-3">
      <div class="field col-span-3"><label>Du</label><input type="date" data-room-period="${i}:${j}" data-room-period-key="startDate" value="${esc(p.startDate)}"></div>
      <div class="field col-span-3"><label>Au (départ)</label><input type="date" data-room-period="${i}:${j}" data-room-period-key="endDate" value="${esc(p.endDate)}"></div>
      <div class="field col-span-2"><label>Chambres</label><input type="number" min="1" max="${esc(rt.totalRooms || 1)}" step="1" data-room-period="${i}:${j}" data-room-period-key="capacity" value="${esc(p.capacity)}"></div>
      <div class="field col-span-2"><label>Prix saison (MAD)</label><input type="number" min="1" step="10" placeholder="${esc(rt.pricePerNight || "Standard")}" data-room-period="${i}:${j}" data-room-period-key="customPricePerNight" value="${esc(p.customPricePerNight ?? "")}"></div>
      <div class="field col-span-1"><label>Séjour min</label><input type="number" min="1" max="60" step="1" data-room-period="${i}:${j}" data-room-period-key="minStayNights" value="${esc(p.minStayNights || 1)}"></div>
      <button type="button" class="action-btn action-delete col-span-1 justify-self-end mb-0.5" data-remove-room-period="${i}:${j}" title="Supprimer la période" aria-label="Supprimer la période">${icon("trash-2")}</button>
    </div>`).join("");
  const history = pastCount ? `<p class="text-xs text-ink-muted">${pastCount} période(s) terminée(s) conservée(s) dans l’historique.</p>` : "";
  return `<div class="space-y-2">${rows.trim() || `<p class="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">Aucune période à venir : cette chambre ne pourra pas être réservée.</p>`}${history}</div>`;
}

function hotelRoomTypeFields() {
  const list = state.offerDraft.roomTypes || [];
  if (!list.length) {
    return `<div class="rounded-xl border border-dashed border-line p-4 text-center text-[13px] text-ink-muted">Aucun type de chambre. Cliquez sur « Ajouter un type de chambre » pour décrire les chambres de votre établissement.</div>`;
  }
  const meals = Object.entries(AtlasCatalog.MEAL_PLANS);
  return list.map((rt, i) => `
    <div class="space-y-4 rounded-2xl border border-line bg-slate-50/60 p-4">
      <div class="flex items-center justify-between gap-3 border-b border-line pb-3">
        <div class="flex items-center gap-3">
          <span class="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">${icon("bed")}</span>
          <strong class="text-sm font-bold text-ink">${esc(rt.name || `Type de chambre #${i + 1}`)}</strong>
          <label class="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-muted">
            <input type="checkbox" class="h-4 w-4 accent-brand-700" data-room-type-index="${i}" data-room-type-key="active" ${rt.active !== false ? "checked" : ""}>
            <span>Active à la vente</span>
          </label>
        </div>
        <button type="button" class="action-btn action-delete" data-remove-room-type="${i}" title="Supprimer ce type de chambre" aria-label="Supprimer ce type de chambre">${icon("trash-2")}</button>
      </div>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div class="field md:col-span-2"><label>Nom de la chambre</label><input data-room-type-index="${i}" data-room-type-key="name" value="${esc(rt.name || "")}" placeholder="Ex. Suite Deluxe vue patio"></div>
        <div class="field"><label>Prix standard / nuit (MAD)</label><input type="number" min="1" step="10" data-room-type-index="${i}" data-room-type-key="pricePerNight" value="${esc(rt.pricePerNight ?? "")}" placeholder="Ex. 950"></div>
        <div class="field"><label>Nombre de chambres</label><input type="number" min="1" max="500" step="1" data-room-type-index="${i}" data-room-type-key="totalRooms" value="${esc(rt.totalRooms ?? 1)}"></div>
        <div class="field"><label>Adultes max / chambre</label><input type="number" min="1" max="20" data-room-type-index="${i}" data-room-type-key="maxAdults" value="${esc(rt.maxAdults ?? 2)}"></div>
        <div class="field"><label>Enfants max / chambre</label><input type="number" min="0" max="20" data-room-type-index="${i}" data-room-type-key="maxChildren" value="${esc(rt.maxChildren ?? 0)}"></div>
        <div class="field"><label>Formule repas</label><select data-room-type-index="${i}" data-room-type-key="mealPlan">
          ${meals.map(([code, label]) => `<option value="${code}" ${(rt.mealPlan === code || (code === "BREAKFAST_INCLUDED" && rt.mealPlan === "BREAKFAST")) ? "selected" : ""}>${label}</option>`).join("")}
        </select></div>
        <div class="field"><label>Superficie (m²)</label><input type="number" min="5" max="2000" data-room-type-index="${i}" data-room-type-key="roomSizeSqm" value="${esc(rt.roomSizeSqm ?? "")}" placeholder="Ex. 35"></div>
        <div class="field"><label>Lits</label><input data-room-type-index="${i}" data-room-type-key="bedType" value="${esc(rt.bedType || "")}" placeholder="Ex. 1 lit king size"></div>
        <div class="field md:col-span-3"><label>Description</label><textarea rows="2" data-room-type-index="${i}" data-room-type-key="description" placeholder="Vue, ambiance, points forts de la chambre…">${esc(rt.description || "")}</textarea></div>
      </div>
      <div><p class="mb-2 text-[13px] font-semibold text-ink-soft">Équipements de la chambre</p>${amenityChecks(AtlasCatalog.ROOM_AMENITIES, rt.amenities, `data-room-amenity="${i}"`)}</div>
      <div>
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div><p class="text-[13px] font-semibold text-ink-soft">Périodes de disponibilité et tarifs</p>
            <p class="text-xs text-ink-muted">Nuits du « Du » inclus au « Au » exclu. Le prix de saison remplace le prix standard ; vide = prix standard.</p></div>
          <button type="button" class="btn btn-outline btn-sm" data-add-room-period="${i}">${icon("plus")} Ajouter une période</button>
        </div>
        <div id="room-periods-${i}">${roomPeriodFields(i)}</div>
      </div>
    </div>
  `).join("");
}
function specificFields(type) {
  const d = state.offerDraft;
  switch (type) {
    case "FLIGHT": return [
      bound("Type de trajet", "roundTrip", { kind: "select", options: [["false", "Aller simple"], ["true", "Aller-retour"]] }),
      bound("Classe de voyage", "cabinClass", { kind: "select", options: [["ECONOMY", "Économique"], ["PREMIUM_ECONOMY", "Économique premium"], ["BUSINESS", "Affaires"], ["FIRST", "Première classe"]] }),
      bound("Escales", "stops", { kind: "select", options: [[0, "Vol direct"], [1, "1 escale"], [2, "2 escales"], [3, "3 escales"]] }),
      bound("Bagages inclus", "baggageAllowance", { placeholder: "1 bagage cabine 10 kg + 1 bagage en soute 23 kg" }),
      bound("Compagnie aérienne", "airline", { placeholder: "Royal Air Maroc" }),
      bound("Numéro de vol", "flightNumber", { placeholder: "AT-204" }),
      flightPlaceField("Départ — ville ou aéroport", "departureAirport", "departure", "Casablanca"),
      flightPlaceField("Destination — ville ou aéroport", "arrivalAirport", "destination", "Marrakech"),
      bound("Aller — départ", "departureDateTime", { kind: "datetime-local" }),
      bound("Aller — arrivée", "arrivalDateTime", { kind: "datetime-local" }),
      ...((d.roundTrip === true || d.roundTrip === "true") ? [bound("Retour — départ", "returnDepartureDateTime", { kind: "datetime-local" }), bound("Retour — arrivée", "returnArrivalDateTime", { kind: "datetime-local" })] : []),
    ].join("");
    case "HOTEL": return [
      bound("Classement", "stars", { kind: "select", options: [[5, "5 étoiles"], [4, "4 étoiles"], [3, "3 étoiles"], [2, "2 étoiles"], [1, "1 étoile"]] }),
      bound("Adresse complète", "address", { placeholder: "12, rue Al Andalous, Médina", classes: "col-span-2" }),
      bound("Heure d’arrivée (check-in)", "checkInTime", { placeholder: "14:00" }),
      bound("Heure de départ (check-out)", "checkOutTime", { placeholder: "12:00" }),
      bound("Politique d’annulation", "cancellationPolicy", { placeholder: "Annulation gratuite jusqu’à 48h avant l’arrivée.", classes: "col-span-2" }),
      bound("Politique enfants", "childPolicy", { placeholder: "Enfants bienvenus.", classes: "col-span-2" }),
      `<div class="col-span-2"><p class="mb-2 text-[13px] font-semibold text-ink-soft">Équipements de l’établissement</p>${amenityChecks(AtlasCatalog.HOTEL_AMENITIES, d.hotelAmenities, 'data-hotel-amenity="1"')}</div>`,
      `<div class="col-span-2 mt-4"><div class="flex items-center justify-between mb-3"><div><h4 class="text-xs font-bold text-atlas-navy">Types de chambre de l’établissement</h4><p class="text-[12px] text-atlas-muted">Chambres proposées avec leurs capacités et tarifs par nuit.</p></div><button type="button" class="btn btn-secondary text-xs" id="add-room-type">${icon("plus")} Ajouter un type de chambre</button></div><div id="room-types-list" class="space-y-3">${hotelRoomTypeFields()}</div></div>`
    ].join("");
    case "CAR": return [
      bound("Marque", "brand", { placeholder: "Dacia" }),
      bound("Modèle", "model", { placeholder: "Duster" }),
      bound("Boîte de vitesses", "transmission", { kind: "select", options: [["", "Non précisée"], ["Manuelle", "Manuelle"], ["Automatique", "Automatique"]] }),
      bound("Nombre de places", "seats", { kind: "number", placeholder: "5" }),
      offerPlaceField("Lieu de prise en charge", "pickupLocation", "pickup", "Aéroport, ville ou gare", "col-span-2"),
      `<div class="col-span-2 divide-y divide-atlas-border border-y border-atlas-border">${switchRow("Restitution dans un autre endroit", "Autoriser le client à choisir un lieu de restitution différent.", d.allowsDifferentDropoff, "allowsDifferentDropoff")}</div>`,
      ...(d.allowsDifferentDropoff ? [carDropoffFields()] : []),
      ...(d.allowsDifferentDropoff ? [bound("Supplément restitution ailleurs (MAD / véhicule)", "oneWayFee", { kind: "number", placeholder: "Vide = sans supplément", classes: "col-span-2" })] : []),
      bound("Âge minimum du conducteur", "minimumDriverAge", { kind: "number", placeholder: "21" }),
      bound("Âge maximum du conducteur", "maximumDriverAge", { kind: "number", placeholder: "75" }),
      `<div class="col-span-2 mt-2 border-t border-atlas-border pt-4"><strong class="text-[13px]">Caractéristiques du véhicule</strong><p class="mt-1 text-[12px] text-atlas-muted">Affichées sur la fiche et utilisées par les filtres du catalogue.</p></div>`,
      bound("Catégorie", "category", { kind: "select", options: [["", "Non précisée"], ...Object.entries(CAR_CATEGORY_LABELS)] }),
      bound("Carburant", "fuelType", { kind: "select", options: [["", "Non précisé"], ...Object.entries(CAR_FUEL_LABELS)] }),
      bound("Portes", "doors", { kind: "number", placeholder: "5" }),
      bound("Valises", "luggage", { kind: "number", placeholder: "2" }),
      `<div class="col-span-2 divide-y divide-atlas-border border-y border-atlas-border">${switchRow("Climatisation", "Le véhicule est climatisé.", d.airConditioning !== false, "airConditioning")}</div>`,
      `<div class="col-span-2 mt-2 border-t border-atlas-border pt-4"><strong class="text-[13px]">Flotte et conditions de location</strong><p class="mt-1 text-[12px] text-atlas-muted">La flotte est le nombre de véhicules identiques que vous louez ; une location occupe un véhicule pour chaque jour facturé.</p></div>`,
      bound("Véhicules dans la flotte", "fleetSize", { kind: "number", placeholder: "3" }),
      bound("Durée minimale (jours)", "minimumRentalDays", { kind: "number", placeholder: "1" }),
      bound("Kilométrage inclus (km / jour)", "mileageLimitKm", { kind: "number", placeholder: "Vide = illimité" }),
      bound("Caution (MAD)", "depositAmount", { kind: "number", placeholder: "5000" }),
      bound("Assurance incluse", "insurance", { kind: "textarea", placeholder: "Tous risques, franchise 8 000 MAD…", classes: "col-span-2" }),
    ].join("");
    case "TAXI_TRANSFER": return [
      offerPlaceField("Lieu de prise en charge", "pickupLocation", "pickup", "Aéroport, gare ou ville"),
      offerPlaceField("Lieu de dépose", "dropoffLocation", "dropoff", "Ville ou destination"),
      bound("Type de véhicule", "vehicleType", { kind: "select", options: [["", "Non précisé"], ...TAXI_VEHICLES.map(v => [v, v])] }),
      bound("Durée du trajet (minutes)", "tripMinutes", { kind: "number", placeholder: "45" }),
      // Coordonnées GPS optionnelles : si renseignées, le client voit la prise en charge et la dépose sur une carte et obtient un lien geo:.
      `<div class="col-span-2 mt-2 border-t border-atlas-border pt-4"><strong class="text-[13px]">Coordonnées GPS (facultatif)</strong><p class="mt-1 text-[12px] text-atlas-muted">Précise la prise en charge sur la carte du client et imprime un lien ouvrable dans son GPS sur le voucher.</p></div>`,
      bound("Latitude prise en charge", "pickupLatitude", { kind: "number", step: "any", placeholder: "33.5731" }),
      bound("Longitude prise en charge", "pickupLongitude", { kind: "number", step: "any", placeholder: "-7.5898" }),
      bound("Latitude dépose", "dropoffLatitude", { kind: "number", step: "any", placeholder: "33.3650" }),
      bound("Longitude dépose", "dropoffLongitude", { kind: "number", step: "any", placeholder: "-7.5900" }),
      `<div class="col-span-2 mt-2 border-t border-atlas-border pt-4"><strong class="text-[13px]">Véhicules et capacité</strong><p class="mt-1 text-[12px] text-atlas-muted">Un véhicule est réservé par tranche de « passagers max » ; il est occupé pendant le trajet (et le retour pour un aller-retour), plus 30 minutes.</p></div>`,
      bound("Véhicules dans la flotte", "fleetSize", { kind: "number", placeholder: "3" }),
      bound("Passagers max par véhicule", "maxPassengers", { kind: "number", placeholder: "4" }),
      bound("Valises max par véhicule", "maxLuggage", { kind: "number", placeholder: "3" }),
      bound("Attente incluse (minutes)", "waitingMinutes", { kind: "number", placeholder: "60" }),
    ].join("");
    default: return [
      bound("Durée (heures)", "durationHours", { kind: "number", placeholder: "6" }),
      bound("Difficulté", "difficulty", { kind: "select", options: [["", "Non précisée"], ["FACILE", "Facile"], ["MODERE", "Modérée"], ["DIFFICILE", "Difficile"]] }),
      `<div class="col-span-2 divide-y divide-atlas-border border-y border-atlas-border">${switchRow("Guide inclus", "Un guide accompagne les voyageurs.", d.includesGuide, "includesGuide")}${switchRow("Transport inclus", "Le transport est compris dans le prix.", d.includesTransport, "includesTransport")}</div>`,
      bound("Langues du guide", "guideLanguages", { placeholder: "Français, Anglais, Arabe" }),
      bound("Participants minimum (facultatif)", "minParticipants", { kind: "number", placeholder: "4" }),
      bound("Point de rendez-vous", "meetingPoint", { placeholder: "Place Jemaa el-Fna, devant le café de France (07:00)", classes: "col-span-2" }),
      bound("Itinéraire", "itinerary", { kind: "textarea", placeholder: "Marrakech — Aït-Ben-Haddou — Ouarzazate (étapes séparées par —)", classes: "col-span-2" }),
      bound("Inclus (une ligne par élément)", "includedItems", { kind: "textarea", placeholder: "Transport climatisé\nGuide\nDéjeuner" }),
      bound("Non inclus (une ligne par élément)", "excludedItems", { kind: "textarea", placeholder: "Boissons\nPourboires" }),
    ].join("");
  }
}

const TAXI_VEHICLES = ["Berline", "Van", "Minibus", "4x4", "Luxe"];
const CAR_CATEGORY_LABELS = { CITADINE: "Citadine", COMPACTE: "Compacte", BERLINE: "Berline", SUV: "SUV", "4X4": "4x4", MONOSPACE: "Monospace", UTILITAIRE: "Utilitaire", LUXE: "Luxe" };
const CAR_FUEL_LABELS = { ESSENCE: "Essence", DIESEL: "Diesel", HYBRIDE: "Hybride", ELECTRIQUE: "Électrique" };

function flightPlaceField(label, key, mode, placeholder) {
  return `<div class="field relative"><label>${label}</label><input data-flight-place="${mode}" data-f="${key}" value="${esc(state.offerDraft[key] || "")}" placeholder="${placeholder}" autocomplete="off"><small class="mt-1 block text-[11px] text-atlas-muted">Recherche mondiale et coordonnées automatiques via Open-Meteo</small><div id="flight-${mode}-suggestions" class="absolute left-0 right-0 top-full z-50 mt-1 hidden max-h-52 overflow-auto rounded-lg border border-atlas-border bg-white shadow-lg"></div></div>`;
}

function offerPlaceField(label, key, mode, placeholder, classes = "") {
  return `<div class="field relative ${classes}"><label>${label}</label><input data-offer-place="${mode}" data-f="${key}" value="${esc(state.offerDraft[key] || "")}" placeholder="${placeholder}" autocomplete="off"><small class="mt-1 block text-[11px] text-atlas-muted">Recherche mondiale via Open-Meteo — sélectionnez une suggestion</small><div id="offer-${mode}-suggestions" class="absolute left-0 right-0 top-full z-50 mt-1 hidden max-h-52 overflow-auto rounded-lg border border-atlas-border bg-white shadow-lg"></div></div>`;
}

function carDropoffFields() {
  const fields = state.offerDraft.dropoffLocations.map((value, index) => `<div class="field relative"><label>Lieu autorisé ${index + 1}</label><input data-car-dropoff-index="${index}" value="${esc(value)}" placeholder="Ville, aéroport ou gare" autocomplete="off"><small class="mt-1 block text-[11px] text-atlas-muted">Sélection obligatoire via Open-Meteo</small><div id="car-dropoff-suggestions-${index}" class="absolute left-0 right-0 top-full z-50 mt-1 hidden max-h-52 overflow-auto rounded-lg border border-atlas-border bg-white shadow-lg"></div></div><button type="button" class="icon-button self-center" data-remove-car-dropoff="${index}" title="Supprimer">${icon("trash-2")}</button>`).join("");
  return `<div class="col-span-2"><div class="grid grid-cols-[1fr_36px] items-end gap-3" id="car-dropoff-list">${fields}</div><button type="button" class="btn btn-secondary mt-3" data-add-car-dropoff>${icon("plus")}<span>Ajouter un lieu de restitution</span></button></div>`;
}

function bound(label, key, { kind = "text", classes = "", placeholder = "", options = [] } = {}) {
  const value = state.offerDraft[key] ?? "";
  const attrs = `data-f="${key}"`;
  let control;
  if (kind === "textarea") control = `<textarea ${attrs} placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
  else if (kind === "select") control = `<select ${attrs}>${options.map(([v, l]) => `<option value="${v}" ${String(v) === String(value) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  else control = `<input type="${kind}" ${kind === "number" ? 'min="0" step="any"' : ""} ${attrs} value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  return `<div class="field ${classes}"><label>${label}</label>${control}</div>`;
}

function formHeader(number, title, text) { return `<div class="form-section-header"><span>${number}</span><div><h2>${title}</h2><p>${text}</p></div></div>`; }
function field(label, placeholder = "", type = "text", classes = "", options = []) {
  const control = type === "textarea" ? `<textarea placeholder="${placeholder}"></textarea>` : type === "select" ? `<select>${options.map(o=>`<option>${o}</option>`).join("")}</select>` : `<input type="${type}" placeholder="${placeholder}">`;
  return `<div class="field ${classes}"><label>${label}</label>${control}</div>`;
}
function switchRow(title, text, on, key = "") { return `<div class="flex items-center justify-between py-4"><div><strong class="block text-[12px]">${title}</strong><span class="mt-1 block text-[12px] text-atlas-muted">${text}</span></div><button type="button" class="switch ${on?"on":""}" ${key ? `data-f="${key}"` : ""}></button></div>`; }

function offerAvailabilityState(offer, now = new Date()) {
  const future = (offer.availabilities || []).filter(p => new Date(p.endAt) > now).sort((a,b) => new Date(a.startAt) - new Date(b.startAt));
  const current = future.find(p => new Date(p.startAt) <= now);
  if (!offer.active) return { key: "inactive", tone: "out", label: "Offre inactive", future, current };
  if (current) return { key: "current", tone: "ok", label: "Disponible maintenant", future, current };
  if (future.length) return { key: "upcoming", tone: "low", label: "Disponibilité à venir", future, current: null };
  return { key: "none", tone: "out", label: "Aucune disponibilité", future, current: null };
}

function filteredInventory() {
  const query = $("#inventory-search")?.value.trim().toLowerCase() || "";
  const type = $("#inventory-type")?.value || "";
  const city = $("#inventory-city")?.value || "";
  const status = $("#inventory-status")?.value || "";
  const horizon = Number($("#inventory-period")?.value || 0);
  const sort = $("#inventory-sort")?.value || "title";
  const now = new Date(), limit = horizon ? new Date(now.getTime() + horizon * 86400000) : null;
  const list = state.offers.filter(o => {
    const availability = offerAvailabilityState(o, now);
    const searchable = `${o.title} ${o.cityName} ${OFFER_TYPES[o.type]?.label || ""}`.toLowerCase();
    const inHorizon = !limit || (o.availabilities || []).some(p => new Date(p.endAt) >= now && new Date(p.startAt) <= limit);
    const selectedOffer = new URLSearchParams(location.search).get("offerId");
    return (!selectedOffer || String(o.id) === selectedOffer) && (!query || searchable.includes(query)) && (!type || o.type === type) && (!city || o.cityName === city)
      && (!status || availability.key === status) && inHorizon;
  });
  return list.sort((a,b) => {
    if (sort === "date") return new Date(a.nextAvailabilityStart || "9999-12-31") - new Date(b.nextAvailabilityStart || "9999-12-31");
    if (sort === "capacity") return Number(b.availableCapacity || 0) - Number(a.availableCapacity || 0);
    if (sort === "city") return String(a.cityName).localeCompare(String(b.cityName), "fr");
    return a.title.localeCompare(b.title, "fr");
  });
}

function inventoryRows(list) {
  if (!list.length) return `<tr><td colspan="3" class="py-10 text-center text-[13px] text-atlas-muted">Aucune offre à afficher.</td></tr>`;
  return list.map(o => {
    const state = offerAvailabilityState(o), current = state.current, future = state.future;
    return `<tr>
      <td><div class="offer-cell"><img src="${esc(offerImage(o))}" alt=""><div><strong>${esc(o.title)}</strong><span>${singleSpecialty() ? "" : OFFER_TYPES[o.type].label + " · "}${esc(o.cityName)}</span></div></div></td>
      <td><div class="stock-level level-${state.tone}"><span class="level-pill">${state.label}</span><small class="text-[11px] text-atlas-muted">${o.availabilities?.length || 0} période${o.availabilities?.length === 1 ? "" : "s"}</small></div></td>
      <td><strong>${current ? `${periodDate(o, current.startAt)} — ${periodDate(o, current.endAt)}` : future[0] ? `${periodDate(o, future[0].startAt)} — ${periodDate(o, future[0].endAt)}` : "Aucune période future"}</strong><small class="mt-1 block text-[11px] text-atlas-muted">${current || future[0] ? `Capacité : ${(current || future[0]).capacity}` : "Modifiez l’offre pour ajouter une disponibilité"}</small></td>
    </tr>`;
  }).join("");
}

/* Planning d'occupation (hôteliers) : lignes = types de chambre, colonnes = nuits. */
const PLANNING_NIGHTS = 14;
function localIso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function shortDay(iso) { return new Date(iso + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }); }
/** Date seule pour les périodes d'hôtel (les nuits n'ont pas d'heure). */
function periodDate(o, value) { return o.type === "HOTEL" ? (value ? new Date(String(value).slice(0, 10) + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—") : dateTime(value); }
function occupancyCell(n, r) {
  const past = n.date < localIso(new Date());
  const data = `data-night="${n.date}" data-room="${r.roomTypeId}" ${past ? "data-past" : ""}`;
  if (n.capacity == null) return `<td class="occ-cell occ-closed ${past ? "" : "occ-edit"}" ${data} title="${shortDay(n.date)} : fermé à la vente${past ? "" : " · cliquez pour ouvrir"}">—</td>`;
  const free = Math.max(0, n.capacity - n.booked), ratio = n.capacity ? n.booked / n.capacity : 1;
  const tone = free === 0 ? "occ-full" : ratio >= 0.7 ? "occ-high" : n.booked > 0 ? "occ-mid" : "occ-free";
  return `<td class="occ-cell ${tone} ${past ? "" : "occ-edit"}" ${data} title="${shortDay(n.date)} : ${n.booked} réservée${n.booked > 1 ? "s" : ""} sur ${n.capacity}${n.price != null ? " · " + money(n.price) + " / nuit" : ""}${past ? "" : " · cliquez pour modifier"}"><strong>${free}</strong><small>/${n.capacity}</small></td>`;
}
async function loadPlanning() {
  const box = $("#occupancy-planning"); if (!box) return;
  const hotelId = $("#planning-hotel").value, from = state.planningFrom;
  const to = new Date(from + "T00:00:00"); to.setDate(to.getDate() + PLANNING_NIGHTS);
  const toIso = localIso(to);
  const body = $("#planning-body");
  body.innerHTML = '<p class="py-8 text-center text-[13px] text-atlas-muted">Chargement du planning…</p>';
  try {
    const grid = await api.get(`/api/offers/${hotelId}/occupancy?from=${from}&to=${toIso}`);
    $("#planning-range").textContent = `${shortDay(grid.from)} → ${shortDay(grid.nights[grid.nights.length - 1])}`;
    if (!grid.rows.length) { body.innerHTML = '<p class="py-8 text-center text-[13px] text-atlas-muted">Aucun type de chambre pour cet hôtel.</p>'; return; }
    const weekend = d => [5, 6].includes(new Date(d + "T00:00:00").getDay());
    body.innerHTML = `<div class="table-wrap"><table class="occ-grid av-table-plain"><thead><tr><th class="occ-room">Chambre</th>${grid.nights.map(d => { const x = new Date(d + "T00:00:00"); return `<th class="${weekend(d) ? "occ-weekend" : ""}"><span>${x.toLocaleDateString("fr-FR", { weekday: "short" })}</span><strong>${x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</strong></th>`; }).join("")}</tr></thead>
      <tbody>${grid.rows.map(r => `<tr class="${r.active ? "" : "occ-inactive"}"><th class="occ-room"><strong>${esc(r.name)}</strong><small>${r.totalRooms} chambre${r.totalRooms > 1 ? "s" : ""}${r.active ? "" : " · désactivée"}</small></th>${r.nights.map(n => occupancyCell(n, r)).join("")}</tr>`).join("")}</tbody></table></div>`;
    state.planningGrid = grid;
    body.querySelectorAll(".occ-edit").forEach(cell => cell.addEventListener("click", () => openNightsEditor(Number(cell.dataset.room), cell.dataset.night)));
    renderPlanningAlerts(grid);
  } catch (err) { body.innerHTML = `<p class="py-8 text-center text-[13px] text-red-600">${esc(err.message)}</p>`; }
}

/* ---- Hôtelier : alertes et périodes de vente par type de chambre ---- */
const SALES_HORIZON_DAYS = 60;
function isoOf(value) { return String(value || "").slice(0, 10); }
function longDay(iso) { return iso ? new Date(iso + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—"; }
function nightsBetween(a, b) { return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000); }
function selectedHotel() { const id = Number($("#planning-hotel")?.value); return state.offers.find(o => o.id === id); }
function futurePeriods(rt, today) { return (rt.availabilities || []).filter(a => isoOf(a.endAt) > today).sort((x, y) => isoOf(x.startAt).localeCompare(isoOf(y.startAt))); }
function renderPlanningAlerts(grid) {
  const box = $("#planning-alerts"), hotel = selectedHotel(); if (!box || !hotel) return;
  const today = localIso(new Date()), horizon = new Date(); horizon.setDate(horizon.getDate() + SALES_HORIZON_DAYS);
  const alerts = [];
  (hotel.roomTypes || []).filter(rt => rt.active !== false).forEach(rt => {
    const periods = futurePeriods(rt, today);
    if (!periods.length) { alerts.push(["danger", "circle-x", `<strong>${esc(rt.name)}</strong> : aucune période de vente à venir, cette chambre n’est plus réservable.`]); return; }
    const lastEnd = periods.map(a => isoOf(a.endAt)).sort().pop();
    if (lastEnd < localIso(horizon)) alerts.push(["warning", "triangle-alert", `<strong>${esc(rt.name)}</strong> : ventes ouvertes jusqu’au ${longDay(lastEnd)} seulement. Ajoutez une période pour la suite.`]);
  });
  grid.rows.filter(r => r.active).forEach(r => {
    const full = r.nights.filter(n => n.capacity != null && n.booked >= n.capacity).map(n => n.date);
    const closed = r.nights.filter(n => n.capacity == null).map(n => n.date);
    if (full.length) alerts.push(["info", "bed", `<strong>${esc(r.name)}</strong> : ${full.length} nuit${full.length > 1 ? "s" : ""} complète${full.length > 1 ? "s" : ""} sur la période affichée (${full.slice(0, 3).map(shortDay).join(", ")}${full.length > 3 ? "…" : ""}).`]);
    if (closed.length && closed.length < r.nights.length) alerts.push(["warning", "calendar-x", `<strong>${esc(r.name)}</strong> : ${closed.length} nuit${closed.length > 1 ? "s" : ""} fermée${closed.length > 1 ? "s" : ""} à la vente sur la période affichée.`]);
  });
  box.innerHTML = alerts.length
    ? alerts.map(([tone, ic, html]) => `<p class="occ-alert occ-alert--${tone}">${icon(ic)}<span>${html}</span></p>`).join("")
    : `<p class="occ-alert occ-alert--ok">${icon("circle-check")}<span>Toutes vos chambres sont ouvertes à la vente sur les ${SALES_HORIZON_DAYS} prochains jours.</span></p>`;
  lucide.createIcons();
}
function renderSalePeriods() {
  const box = $("#sale-periods"), hotel = selectedHotel(); if (!box || !hotel) return;
  const today = localIso(new Date());
  const rooms = [...(hotel.roomTypes || [])].sort((a, b) => (b.active !== false) - (a.active !== false));
  const rows = rooms.flatMap(rt => {
    const periods = futurePeriods(rt, today);
    const room = `<td class="sp-room" rowspan="${Math.max(1, periods.length)}"><strong>${esc(rt.name)}</strong><small>${rt.totalRooms} chambre${rt.totalRooms > 1 ? "s" : ""} · ${money(rt.pricePerNight)} / nuit${rt.active === false ? " · désactivée" : ""}</small></td>`;
    if (!periods.length) return [`<tr class="${rt.active === false ? "sp-inactive" : ""}">${room}<td colspan="5">${badge("Aucune période à venir", "danger")}<small class="mt-1 block text-[11px] text-atlas-muted">Cette chambre n’apparaît plus dans les recherches.</small></td></tr>`];
    return periods.map((a, i) => {
      const from = isoOf(a.startAt), to = isoOf(a.endAt), current = from <= today;
      const season = a.customPricePerNight != null && Number(a.customPricePerNight) !== Number(rt.pricePerNight);
      return `<tr class="${rt.active === false ? "sp-inactive" : ""}">${i === 0 ? room : ""}
        <td><strong>${longDay(from)} → ${longDay(to)}</strong><small>${nightsBetween(from, to)} nuits · départ le dernier jour</small></td>
        <td>${a.capacity} / ${rt.totalRooms}<small>chambres ouvertes</small></td>
        <td>${money(season ? a.customPricePerNight : rt.pricePerNight)}<small>${season ? "tarif de saison" : "tarif standard"}</small></td>
        <td>${a.minStayNights > 1 ? a.minStayNights + " nuits" : "1 nuit"}</td>
        <td>${current ? badge("En cours", "success") : badge("À venir", "info")}</td></tr>`;
    });
  });
  box.innerHTML = `<div class="sp-head"><div><h2>${icon("calendar-range")} Périodes de vente</h2><p>Par type de chambre : dates, chambres ouvertes, prix et séjour minimum. Les périodes passées sont masquées.</p></div>
    <button type="button" class="btn btn-primary" data-edit-periods="${hotel.id}">${icon("pencil")} Modifier chambres et périodes</button></div>
    <div class="table-wrap"><table class="data-table sp-table"><thead><tr><th>Chambre</th><th>Période</th><th>Ouvertes</th><th>Prix / nuit</th><th>Séjour min.</th><th>Statut</th></tr></thead><tbody>${rows.join("") || '<tr><td colspan="6" class="py-8 text-center text-atlas-muted">Aucun type de chambre.</td></tr>'}</tbody></table></div>`;
  box.querySelector("[data-edit-periods]").addEventListener("click", () => startEditOffer(hotel.id, 4));
  lucide.createIcons();
}
function renderHotelInventory() {
  pageContent.innerHTML = `${pageHeader("Gestion", "Disponibilités & occupation", "Visualisez l’occupation de vos chambres nuit par nuit et gérez vos périodes de vente.")}
    <div id="hotel-inventory"><div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div></div>`;
  loadOffers().then(() => {
    const hotels = state.offers.filter(o => o.type === "HOTEL" && o.active !== false);
    const root = $("#hotel-inventory");
    if (!hotels.length) {
      root.innerHTML = `<div class="card py-14 text-center"><span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700">${icon("hotel")}</span><h2 class="mt-4 text-base font-bold">Aucun établissement actif</h2><p class="mt-1 text-[13px] text-atlas-muted">Créez ou réactivez un hôtel pour suivre son occupation.</p><button type="button" class="btn btn-primary mt-4" data-page="new-offer">${icon("plus")} Nouvelle offre</button></div>`;
      lucide.createIcons(); return;
    }
    root.innerHTML = planningCard(hotels) + '<section class="card sp-card" id="sale-periods"></section>';
    $("#planning-hotel").addEventListener("change", renderSalePeriods);
    bindPlanning(); renderSalePeriods(); lucide.createIcons();
  }).catch(err => { $("#hotel-inventory").innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; });
}
/* ---- Planning : ouvrir / fermer / modifier des nuits ---- */
function addDays(iso, n) { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return localIso(d); }
function openNightsEditor(roomTypeId, night) {
  const hotel = selectedHotel(); const rt = hotel?.roomTypes?.find(r => r.id === roomTypeId); if (!rt) return;
  const row = state.planningGrid?.rows.find(r => r.roomTypeId === roomTypeId);
  const cell = row?.nights.find(n => n.date === night) || {};
  const open = cell.capacity != null;
  showModal(`${esc(rt.name)} · ${shortDay(night)}`, `<form id="nights-form" class="space-y-4">
    <div class="grid grid-cols-2 gap-3">
      <label class="field"><span>Première nuit</span><input type="date" name="from" class="control" min="${localIso(new Date())}" value="${night}" required></label>
      <label class="field"><span>Dernière nuit (incluse)</span><input type="date" name="last" class="control" min="${localIso(new Date())}" value="${night}" required></label>
    </div>
    <fieldset class="nights-choice"><label><input type="radio" name="action" value="OPEN" ${open ? "checked" : ""}> Ouvertes à la vente</label><label><input type="radio" name="action" value="CLOSE" ${open ? "" : "checked"}> Fermées à la vente</label></fieldset>
    <div class="grid grid-cols-3 gap-3" data-open-fields>
      <label class="field"><span>Chambres ouvertes</span><input type="number" name="capacity" class="control" min="1" max="${rt.totalRooms}" value="${cell.capacity ?? rt.totalRooms}"></label>
      <label class="field"><span>Prix / nuit (MAD)</span><input type="number" name="price" class="control" min="1" step="0.01" placeholder="${Number(rt.pricePerNight)} (standard)" value="${cell.price != null && Number(cell.price) !== Number(rt.pricePerNight) ? Number(cell.price) : ""}"></label>
      <label class="field"><span>Séjour minimum</span><input type="number" name="minStay" class="control" min="1" max="30" value="1"></label>
    </div>
    <p class="text-[12px] text-atlas-muted">${cell.booked ? `${cell.booked} chambre${cell.booked > 1 ? "s" : ""} déjà réservée${cell.booked > 1 ? "s" : ""} cette nuit-là : elles restent garanties.` : "Aucune chambre réservée cette nuit-là."} Prix vide = tarif standard (${money(rt.pricePerNight)}).</p>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${icon("check")} Enregistrer</button></div>
  </form>`);
  const form = $("#nights-form"), toggle = () => { form.querySelector("[data-open-fields]").hidden = form.elements.action.value === "CLOSE"; };
  form.querySelectorAll('input[name="action"]').forEach(r => r.addEventListener("change", toggle)); toggle();
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const v = Object.fromEntries(new FormData(form)), error = form.querySelector(".form-error");
    if (v.last < v.from) { error.textContent = "La dernière nuit doit suivre la première."; return; }
    const submit = form.querySelector('[type="submit"]'); submit.disabled = true; error.textContent = "";
    try {
      await api.put(`/api/room-types/${roomTypeId}/nights`, { from: v.from, to: addDays(v.last, 1), action: v.action,
        capacity: v.action === "OPEN" ? Number(v.capacity) : null, price: v.action === "OPEN" && v.price ? Number(v.price) : null,
        minStayNights: v.action === "OPEN" ? Number(v.minStay || 1) : null });
      closeModal();
      toast("Planning mis à jour", v.action === "CLOSE" ? "Les nuits sont fermées à la vente." : "Les nuits sont ouvertes à la vente.");
      await loadOffers(); renderSalePeriods(); loadPlanning();
    } catch (err) { error.textContent = err.message; submit.disabled = false; }
  });
}

/* ---- Prestataire d'excursions : départs, places vendues / restantes, participants ---- */
const excWhen = v => new Date(v).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
async function renderExcursionInventory() {
  pageContent.innerHTML = `${pageHeader("Gestion", "Départs & places", "Chaque départ à venir avec ses places vendues et restantes. Ajoutez des départs, ajustez les places et imprimez la liste des participants.")}
    <div id="exc-inventory"><div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div></div>`;
  try {
    await loadOffers();
    const excursions = state.offers.filter(o => o.type === "EXCURSION");
    const stats = await api.get("/api/stats/supplier/excursions");
    const root = $("#exc-inventory");
    if (!excursions.length) {
      root.innerHTML = `<div class="card py-14 text-center"><span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700">${icon("compass")}</span><h2 class="mt-4 text-base font-bold">Aucune excursion</h2><p class="mt-1 text-[13px] text-atlas-muted">Créez une excursion pour proposer des départs.</p><button type="button" class="btn btn-primary mt-4" data-page="new-offer">${icon("plus")} Nouvelle offre</button></div>`;
      lucide.createIcons(); return;
    }
    const tile = (ico, label, value, hint) => `<div class="card fleet-kpi"><span>${icon(ico)}</span><div><small>${label}</small><strong>${value}</strong>${hint ? `<em>${hint}</em>` : ""}</div></div>`;
    const list = stats.upcoming || [];
    const filterOptions = excursions.map(o => `<option value="${o.id}">${esc(o.title)}</option>`).join("");
    root.innerHTML = `<div class="fleet-kpis">${tile("calendar-days", "Départs à venir", stats.departures, "sur un an")}${tile("users", "Places vendues", stats.seatsSold, "sur " + stats.seatsOffered + " proposées")}${tile("trending-up", "Remplissage", new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(Number(stats.fillRate || 0)) + " %", "places vendues / proposées")}${tile("calendar-check", "Participants · 7 jours", stats.participantsNext7Days, "à accueillir")}</div>
      <section class="card sp-card"><div class="sp-head"><div><h2>${icon("calendar-range")} Départs à venir</h2><p>Places vendues et restantes par départ. Un départ sans participant peut être supprimé ; sinon, réduisez ses places à 0 pour le fermer.</p></div>
        <div class="flex flex-wrap items-center gap-2"><select id="exc-filter" class="control"><option value="">Toutes les excursions</option>${filterOptions}</select><button type="button" class="btn btn-primary" id="exc-add">${icon("plus")} Ajouter des départs</button></div></div>
        <div id="exc-list"></div></section>`;
    const draw = () => {
      const only = $("#exc-filter").value;
      const rows = list.filter(r => !only || String(r.offerId) === only);
      $("#exc-list").innerHTML = rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Départ</th><th>Excursion</th><th>Vendues</th><th>Restantes</th><th>Remplissage</th><th class="th-center">Actions</th></tr></thead><tbody>${rows.map(r => { const total = r.sold + r.remaining, pct = total ? Math.round(r.sold * 100 / total) : 0; return `<tr>
        <td class="whitespace-nowrap"><strong>${excWhen(r.startAt)}</strong>${r.belowMinimum ? `<small class="block text-[11px] text-amber-700">Sous le minimum de participants</small>` : ""}</td>
        <td>${esc(r.title)}${r.active ? "" : ` ${badge("Inactive", "neutral")}`}</td><td><strong>${r.sold}</strong></td><td>${r.remaining === 0 ? badge(total ? "Complet" : "Fermé", total ? "danger" : "neutral") : r.remaining}</td>
        <td><div class="fs-meter"><span style="width:${pct}%"></span></div><small class="text-[11px] text-atlas-muted">${pct} %</small></td>
        <td class="table-actions-cell exc-actions"><button type="button" class="btn btn-ghost" data-exc-people="${r.offerId}" data-when="${r.startAt}">${icon("users")} Participants</button><button type="button" class="btn btn-ghost" data-exc-places="${r.departureId}" data-offer="${r.offerId}" data-sold="${r.sold}" data-total="${total}">${icon("edit")} Places</button>${r.sold === 0 ? `<button type="button" class="icon-button" title="Supprimer ce départ" data-exc-delete="${r.departureId}" data-offer="${r.offerId}">${icon("trash-2")}</button>` : `<button type="button" class="btn btn-ghost text-red-600" data-exc-cancel="${r.departureId}" data-sold="${r.sold}" data-when="${r.startAt}" data-title="${esc(r.title)}">${icon("circle-x")} Annuler</button>`}</td></tr>`; }).join("")}</tbody></table></div>`
        : '<p class="py-8 text-center text-[13px] text-atlas-muted">Aucun départ à venir. Ajoutez des départs pour ouvrir les réservations.</p>';
      $("#exc-list").querySelectorAll("[data-exc-people]").forEach(b => b.addEventListener("click", () => openParticipants(Number(b.dataset.excPeople), b.dataset.when)));
      $("#exc-list").querySelectorAll("[data-exc-places]").forEach(b => b.addEventListener("click", () => openPlacesEditor(Number(b.dataset.offer), Number(b.dataset.excPlaces), Number(b.dataset.sold), Number(b.dataset.total))));
      $("#exc-list").querySelectorAll("[data-exc-cancel]").forEach(b => b.addEventListener("click", () => openDepartureCancel(Number(b.dataset.excCancel), Number(b.dataset.sold), b.dataset.when, b.dataset.title)));
      $("#exc-list").querySelectorAll("[data-exc-delete]").forEach(b => b.addEventListener("click", async () => {
        if (!(await confirmModal("Supprimer ce départ ?", "Ce départ n’a aucun participant. Il ne sera plus proposé aux voyageurs.", "Supprimer"))) return;
        try { await api.delete(`/api/offers/${b.dataset.offer}/departures/${b.dataset.excDelete}`); toast("Départ supprimé", ""); renderExcursionInventory(); }
        catch (err) { toast("Suppression impossible", err.message, "error"); }
      }));
      lucide.createIcons();
    };
    $("#exc-filter").addEventListener("change", draw);
    $("#exc-add").addEventListener("click", () => openDeparturesEditor(excursions, $("#exc-filter").value));
    draw(); lucide.createIcons();
  } catch (err) { $("#exc-inventory").innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; }
}
function openDeparturesEditor(excursions, selected) {
  const days = [["1", "Lun"], ["2", "Mar"], ["3", "Mer"], ["4", "Jeu"], ["5", "Ven"], ["6", "Sam"], ["0", "Dim"]];
  showModal("Ajouter des départs", `<form id="dep-form" class="space-y-4">
    <label class="field"><span>Excursion</span><select name="offer" class="control">${excursions.map(o => `<option value="${o.id}" ${String(o.id) === String(selected) ? "selected" : ""}>${esc(o.title)}</option>`).join("")}</select></label>
    <div class="grid grid-cols-3 gap-3"><label class="field"><span>Premier départ</span><input type="date" name="from" class="control" min="${localIso(new Date())}" required></label><label class="field"><span>Heure</span><input type="time" name="time" class="control" value="08:00" required></label><label class="field"><span>Places</span><input type="number" name="places" class="control" min="1" max="500" value="12" required></label></div>
    <div class="grid grid-cols-3 items-end gap-3"><label class="field"><span>Répéter jusqu’au</span><input type="date" name="until" class="control"></label><div class="col-span-2"><span class="mb-1 block text-[12px] font-semibold">Jours</span><div class="series-days">${days.map(([v, l]) => `<label><input type="checkbox" name="day" value="${v}"> ${l}</label>`).join("")}</div></div></div>
    <p class="text-[12px] text-atlas-muted">Sans date de fin, un seul départ est créé. Les départs déjà existants à la même heure sont ignorés. 120 départs au maximum.</p>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${icon("check")} Ajouter</button></div></form>`);
  $("#dep-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, err = f.querySelector(".form-error");
    const wanted = new Set([...f.querySelectorAll('[name="day"]:checked')].map(x => x.value));
    const dates = [];
    if (!f.elements.until.value) dates.push(f.elements.from.value);
    else {
      if (f.elements.until.value < f.elements.from.value) { err.textContent = "La fin de la série doit suivre le premier départ."; return; }
      if (!wanted.size) { err.textContent = "Choisissez les jours de la série."; return; }
      for (let d = f.elements.from.value; d <= f.elements.until.value && dates.length <= 120; d = addDays(d, 1)) if (wanted.has(String(new Date(d + "T00:00:00").getDay()))) dates.push(d);
    }
    if (!dates.length) { err.textContent = "Aucune date ne correspond aux jours choisis."; return; }
    if (dates.length > 120) { err.textContent = "120 départs au maximum : raccourcissez la série."; return; }
    const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      await api.post(`/api/offers/${f.elements.offer.value}/departures`, { dates, time: f.elements.time.value, places: Number(f.elements.places.value) });
      closeModal(); toast("Départs ajoutés", `${dates.length} départ${dates.length > 1 ? "s" : ""} proposé${dates.length > 1 ? "s" : ""}.`);
      renderExcursionInventory();
    } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
  });
}
function openPlacesEditor(offerId, departureId, sold, total) {
  showModal("Places du départ", `<form id="places-form" class="space-y-4">
    <label class="field"><span>Nombre total de places</span><input type="number" name="total" class="control" min="${sold}" max="500" value="${total}" required></label>
    <p class="text-[12px] text-atlas-muted">${sold} place${sold > 1 ? "s" : ""} déjà vendue${sold > 1 ? "s" : ""} : le total ne peut pas descendre en dessous. Mettez 0 (sans participant) pour fermer le départ.</p>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${icon("check")} Enregistrer</button></div></form>`);
  $("#places-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = e.target.querySelector(".form-error"), btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    try { await api.put(`/api/offers/${offerId}/departures/${departureId}`, { totalPlaces: Number(e.target.elements.total.value) }); closeModal(); toast("Places mises à jour", ""); renderExcursionInventory(); }
    catch (ex) { err.textContent = ex.message; btn.disabled = false; }
  });
}
/** Annulation d'un départ qui a des participants : motif obligatoire, clients prévenus. */
function openDepartureCancel(periodId, sold, when, title) {
  showModal("Annuler ce départ", `<form id="dep-cancel" class="space-y-4">
    <p class="text-[13px] leading-6 text-atlas-muted"><strong class="text-atlas-ink">${esc(title)}</strong> · ${excWhen(when)}<br>${sold} place${sold > 1 ? "s" : ""} vendue${sold > 1 ? "s" : ""}. Les réservations de ce départ seront annulées et chaque client recevra une notification avec votre motif. Les paiements en ligne déjà encaissés seront remboursés par Atlas Voyage. Le départ sera fermé.</p>
    <label class="field"><span>Motif communiqué aux clients</span><select name="preset" class="control"><option value="Conditions météorologiques défavorables">Conditions météorologiques défavorables</option><option value="Nombre minimum de participants non atteint">Nombre minimum de participants non atteint</option><option value="Guide indisponible">Guide indisponible</option><option value="">Autre motif…</option></select></label>
    <label class="field" data-other hidden><span>Précisez le motif</span><textarea name="other" class="control" maxlength="300" rows="3"></textarea></label>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Garder le départ</button><button type="submit" class="btn btn-primary bg-red-600 hover:bg-red-700">${icon("circle-x")} Annuler le départ</button></div></form>`);
  const form = $("#dep-cancel"), other = form.querySelector("[data-other]");
  form.elements.preset.addEventListener("change", () => { other.hidden = form.elements.preset.value !== ""; });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const reason = form.elements.preset.value || form.elements.other.value.trim(), err = form.querySelector(".form-error");
    if (!reason) { err.textContent = "Indiquez le motif communiqué aux clients."; return; }
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      const r = await api.post(`/api/bookings/departures/${periodId}/cancel`, { reason });
      closeModal();
      toast("Départ annulé", `${r.bookings} réservation${r.bookings > 1 ? "s" : ""} annulée${r.bookings > 1 ? "s" : ""}, ${r.participants} participant${r.participants > 1 ? "s" : ""} prévenu${r.participants > 1 ? "s" : ""}.`);
      renderExcursionInventory();
    } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
  });
}
/** Liste imprimable des participants d'un départ. */
async function openParticipants(offerId, when) {
  showModal("Participants du départ", '<div id="exc-people" class="py-6 text-center text-[13px] text-atlas-muted">Chargement…</div>');
  try {
    const day = String(when).slice(0, 10), time = String(when).slice(11, 16);
    const page = await api.get(`/api/bookings/supplier?offerId=${offerId}&arrivalFrom=${day}&arrivalTo=${day}&size=100&sort=createdAt,asc`);
    const rows = (page.content || []).filter(b => ["PENDING", "CONFIRMED", "COMPLETED"].includes(b.status) && b.excursion && String(b.excursion.departureAt).slice(11, 16) === time);
    const total = rows.reduce((n, b) => n + b.excursion.adults + b.excursion.children, 0);
    const title = rows[0]?.excursion.title || state.offers.find(o => o.id === offerId)?.title || "";
    const html = `<div class="manifest-head"><div><strong>${esc(title)}</strong><small>${new Date(when).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })}</small></div><span class="manifest-count">${total} participant${total > 1 ? "s" : ""}</span></div>
      ${rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Réservation</th><th>Client</th><th>Adultes</th><th>Enfants</th><th>Statut</th></tr></thead><tbody>${rows.map(b => `<tr><td><strong>${esc(b.reference)}</strong></td><td>${esc(b.clientName)}</td><td>${b.excursion.adults}</td><td>${b.excursion.children}</td><td>${b.checkedInAt ? badge("Présents", "success") : badge(b.status === "CONFIRMED" ? "Confirmée" : b.status === "PENDING" ? "En attente" : "Terminée", b.status === "PENDING" ? "warning" : "info")}</td></tr>`).join("")}</tbody></table></div>` : '<p class="rounded-lg bg-slate-50 p-6 text-center text-[13px] text-atlas-muted">Aucun participant pour ce départ pour le moment.</p>'}
      <div class="mt-4 flex justify-end"><button type="button" class="btn btn-ghost" id="print-people">${icon("printer")} Imprimer</button></div>`;
    $("#exc-people").outerHTML = `<div id="exc-people-body">${html}</div>`;
    $("#print-people").addEventListener("click", () => {
      const w = window.open("", "_blank", "width=900,height=700"); if (!w) return;
      w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Participants</title><style>body{font:13px Arial,sans-serif;color:#0f1b3d;margin:24px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #e3e8f0;padding:8px;text-align:left}th{background:#0b2e6b;color:#fff;font-size:11px;text-transform:uppercase}small{color:#667085;display:block}.manifest-head{display:flex;justify-content:space-between}button{display:none}</style></head><body><h2>Liste des participants</h2>${$("#exc-people-body").innerHTML}</body></html>`);
      w.document.close(); w.focus(); w.print();
    });
    lucide.createIcons();
  } catch (err) { const m = $("#exc-people"); if (m) m.innerHTML = `<span class="text-red-600">${esc(err.message)}</span>`; }
}

/* ---- Loueur de voitures : planning de la flotte, jour par jour ---- */
function renderCarInventory() {
  const taxi = fleetType() === "TAXI_TRANSFER";
  pageContent.innerHTML = `${pageHeader("Gestion", "Flotte & planning", taxi ? "Véhicules en service et courses jour par jour pour chaque transfert. Cliquez sur un jour pour l’ouvrir ou le fermer." : "Véhicules libres jour par jour pour chaque modèle. Cliquez sur un jour pour l’ouvrir, le fermer ou changer son prix.")}
    <div id="car-inventory"><div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div></div>`;
  loadOffers().then(() => {
    const cars = state.offers.filter(o => o.type === fleetType() && o.active !== false);
    const root = $("#car-inventory");
    if (!cars.length) {
      root.innerHTML = `<div class="card py-14 text-center"><span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700">${icon("car")}</span><h2 class="mt-4 text-base font-bold">Aucun véhicule actif</h2><p class="mt-1 text-[13px] text-atlas-muted">Créez ou réactivez une offre de location pour gérer votre flotte.</p><button type="button" class="btn btn-primary mt-4" data-page="new-offer">${icon("plus")} Nouvelle offre</button></div>`;
      lucide.createIcons(); return;
    }
    state.fleetFrom = state.fleetFrom || localIso(new Date());
    root.innerHTML = `<div class="fleet-kpis" id="fleet-kpis"></div>
      <section class="card occ-card mb-4" id="fleet-planning">
        <div class="occ-head"><div><h2>${icon("calendar-days")} Planning de la flotte</h2><p>${taxi ? "Véhicules libres au plus fort de la journée (libres / en service) et nombre de courses. Un véhicule est occupé pendant chaque trajet, plus 30 minutes." : "Véhicules libres par jour (libres / ouverts). Un véhicule loué est occupé chaque jour facturé (toute période de 24 h commencée)."}</p></div>
          <div class="occ-controls"><button type="button" class="btn btn-ghost occ-today" data-fleet="0">${icon("calendar")} Aujourd’hui</button><div class="occ-nav"><button type="button" data-fleet="-1" aria-label="14 jours précédents">${icon("chevron-left")}</button><span id="fleet-range" class="occ-range"></span><button type="button" data-fleet="1" aria-label="14 jours suivants">${icon("chevron-right")}</button></div></div></div>
        <div id="fleet-alerts" class="occ-alerts"></div>
        <div id="fleet-body"></div>
        <div class="occ-legend"><span class="occ-free">Libre</span><span class="occ-mid">${taxi ? "Partiellement réservé" : "Partiellement loué"}</span><span class="occ-high">Presque complet (≥ 70 %)</span><span class="occ-full">Complet</span><span class="occ-closed">${taxi ? "Fermé (hors service)" : "Fermé à la location"}</span>${taxi ? "" : '<span class="fleet-legend-price">Prix spécial</span>'}</div>
      </section>
      <section class="card sp-card" id="fleet-moves"></section>`;
    document.querySelectorAll("[data-fleet]").forEach(b => b.addEventListener("click", () => {
      const step = Number(b.dataset.fleet);
      if (step === 0) state.fleetFrom = localIso(new Date());
      else { const x = new Date(state.fleetFrom + "T00:00:00"); x.setDate(x.getDate() + step * PLANNING_NIGHTS); state.fleetFrom = localIso(x); }
      loadFleet();
    }));
    loadFleet(); loadFleetMoves(); lucide.createIcons();
  }).catch(err => { $("#car-inventory").innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; });
}
async function loadFleet() {
  const body = $("#fleet-body"); if (!body) return;
  const cars = state.offers.filter(o => o.type === fleetType() && o.active !== false);
  const from = state.fleetFrom, to = addDays(from, PLANNING_NIGHTS);
  body.innerHTML = '<p class="py-8 text-center text-[13px] text-atlas-muted">Chargement du planning…</p>';
  try {
    const grids = await Promise.all(cars.map(c => api.get(`/api/offers/${c.id}/fleet?from=${from}&to=${to}`)));
    state.fleetGrids = grids;
    const days = grids[0].days.map(x => x.date);
    $("#fleet-range").textContent = `${shortDay(days[0])} → ${shortDay(days[days.length - 1])}`;
    const today = localIso(new Date());
    const weekend = d => [5, 6].includes(new Date(d + "T00:00:00").getDay());
    const cell = (g, n) => {
      const past = n.date < today, data = `data-car="${g.offerId}" data-day="${n.date}"`;
      if (n.capacity == null) return `<td class="occ-cell occ-closed ${past ? "" : "occ-edit"}" ${data} title="${shortDay(n.date)} : fermé à la location${n.booked ? " · " + n.booked + " véhicule(s) encore loué(s)" : ""}">${n.booked ? `<strong>0</strong><small>/${n.booked}</small>` : "—"}</td>`;
      const free = Math.max(0, n.capacity - n.booked), ratio = n.capacity ? n.booked / n.capacity : 1;
      const tone = n.booked >= n.capacity ? "occ-full" : ratio >= 0.7 ? "occ-high" : n.booked ? "occ-mid" : "occ-free";
      const taxiGrid = fleetType() === "TAXI_TRANSFER";
      const moves = taxiGrid ? (n.pickups ? `${n.pickups} course${n.pickups > 1 ? "s" : ""}` : "") : [n.pickups ? `↗${n.pickups}` : "", n.returns ? `↙${n.returns}` : ""].filter(Boolean).join(" ");
      return `<td class="occ-cell ${tone} ${past ? "" : "occ-edit"} ${n.customPrice ? "fleet-special" : ""}" ${data} title="${shortDay(n.date)} : ${n.booked} ${taxiGrid ? "occupé" : "loué"}${n.booked > 1 ? "s" : ""} sur ${n.capacity}${taxiGrid ? "" : " · " + money(n.price) + " / jour"}${n.pickups ? " · " + n.pickups + " départ(s)" : ""}${n.returns ? " · " + n.returns + " retour(s)" : ""}${past ? "" : " · cliquez pour modifier"}"><strong>${free}</strong><small>/${n.capacity}</small>${moves ? `<em class="fleet-moves">${moves}</em>` : ""}</td>`;
    };
    body.innerHTML = `<div class="table-wrap"><table class="occ-grid av-table-plain"><thead><tr><th class="occ-room">Véhicule</th>${days.map(d => { const x = new Date(d + "T00:00:00"); return `<th class="${weekend(d) ? "occ-weekend" : ""}"><span>${x.toLocaleDateString("fr-FR", { weekday: "short" })}</span><strong>${x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</strong></th>`; }).join("")}</tr></thead>
      <tbody>${grids.map(g => `<tr><th class="occ-room"><strong>${esc(g.title)}</strong><small>Flotte : ${g.fleetSize} véhicule${g.fleetSize > 1 ? "s" : ""} · ${money(g.basePrice)} / ${fleetType() === "TAXI_TRANSFER" ? "trajet" : "jour"}</small></th>${g.days.map(n => cell(g, n)).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="mt-2 text-[12px] text-atlas-muted">${fleetType() === "TAXI_TRANSFER" ? "Courses : nombre de trajets (aller ou retour) qui partent ce jour-là." : "↗ départs (remises de véhicule) · ↙ retours prévus ce jour-là."}</p>`;
    body.querySelectorAll(".occ-edit").forEach(c => c.addEventListener("click", () => openFleetEditor(Number(c.dataset.car), c.dataset.day)));
    renderFleetKpis(grids, today); renderFleetAlerts(grids, cars, today);
  } catch (err) { body.innerHTML = `<p class="py-8 text-center text-[13px] text-red-600">${esc(err.message)}</p>`; }
}
function renderFleetKpis(grids, today) {
  const box = $("#fleet-kpis"); if (!box) return;
  const day = g => g.days.find(n => n.date === today);
  const sum = f => grids.reduce((s, g) => s + (day(g) ? f(day(g)) : 0), 0);
  const fleet = grids.reduce((s, g) => s + g.fleetSize, 0);
  const tile = (ico, label, value, hint) => `<div class="card fleet-kpi"><span>${icon(ico)}</span><div><small>${label}</small><strong>${value}</strong>${hint ? `<em>${hint}</em>` : ""}</div></div>`;
  if (fleetType() === "TAXI_TRANSFER") {
    const tomorrow = addDays(today, 1), dayOf = (g, d) => g.days.find(n => n.date === d);
    const rides = d => grids.reduce((s, g) => s + (dayOf(g, d)?.pickups || 0), 0);
    box.innerHTML = grids[0].days.some(n => n.date === today)
      ? tile("taxi", "Flotte", `${fleet} véhicule${fleet > 1 ? "s" : ""}`, `${grids.length} transfert${grids.length > 1 ? "s" : ""}`) +
        tile("calendar-check", "Courses aujourd’hui", rides(today), "trajets aller ou retour") +
        tile("calendar", "Courses demain", rides(tomorrow), "trajets à préparer") +
        tile("users", "Véhicules occupés au pic", `${sum(n => n.booked)} / ${sum(n => n.capacity || 0)}`, "aujourd’hui")
      : "";
    return;
  }
  box.innerHTML = grids[0].days.some(n => n.date === today)
    ? tile("car", "Flotte", `${fleet} véhicule${fleet > 1 ? "s" : ""}`, `${grids.length} modèle${grids.length > 1 ? "s" : ""}`) +
      tile("calendar-check", "Loués aujourd’hui", `${sum(n => n.booked)} / ${sum(n => n.capacity || 0)}`, "véhicules ouverts") +
      tile("arrow-right", "Départs aujourd’hui", sum(n => n.pickups), "véhicules à remettre") +
      tile("rotate-ccw", "Retours aujourd’hui", sum(n => n.returns), "véhicules à récupérer")
    : "";
}
function renderFleetAlerts(grids, cars, today) {
  const box = $("#fleet-alerts"); if (!box) return;
  const horizon = addDays(today, SALES_HORIZON_DAYS), alerts = [];
  (state.fleetLate || []).forEach(m => alerts.push(["danger", "clock", `<strong>Retour en retard</strong> : ${esc(m.title)} (${esc(m.reference)}, ${esc(m.clientName || "client")}) devait être restitué le ${new Date(m.at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.`]));
  cars.forEach(c => {
    const future = (c.availabilities || []).filter(a => isoOf(a.endAt) > today);
    if (!future.length) { alerts.push(["danger", "circle-x", `<strong>${esc(c.title)}</strong> : aucune période à venir, ${fleetType() === "TAXI_TRANSFER" ? "ce transfert" : "ce véhicule"} n’est plus réservable.`]); return; }
    const lastEnd = future.map(a => isoOf(a.endAt)).sort().pop();
    if (lastEnd < horizon) alerts.push(["warning", "triangle-alert", `<strong>${esc(c.title)}</strong> : ${fleetType() === "TAXI_TRANSFER" ? "service ouvert" : "location ouverte"} jusqu’au ${longDay(lastEnd)} seulement. Ouvrez des jours pour la suite.`]);
  });
  grids.forEach(g => {
    const full = g.days.filter(n => n.capacity != null && n.booked >= n.capacity && n.date >= today).map(n => n.date);
    if (full.length) alerts.push(["info", "car", `<strong>${esc(g.title)}</strong> : complet ${full.length} jour${full.length > 1 ? "s" : ""} sur la période affichée (${full.slice(0, 3).map(shortDay).join(", ")}${full.length > 3 ? "…" : ""}).`]);
  });
  box.innerHTML = alerts.length
    ? alerts.map(([tone, ic, html]) => `<p class="occ-alert occ-alert--${tone}">${icon(ic)}<span>${html}</span></p>`).join("")
    : `<p class="occ-alert occ-alert--ok">${icon("circle-check")}<span>Toute votre flotte est ouverte ${fleetType() === "TAXI_TRANSFER" ? "à la réservation" : "à la location"} sur les ${SALES_HORIZON_DAYS} prochains jours.</span></p>`;
}
function openFleetEditor(carId, day) {
  const g = state.fleetGrids?.find(x => x.offerId === carId); if (!g) return;
  const cell = g.days.find(n => n.date === day) || {};
  const open = cell.capacity != null;
  showModal(`${esc(g.title)} · ${shortDay(day)}`, `<form id="fleet-form" class="space-y-4">
    <div class="grid grid-cols-2 gap-3">
      <label class="field"><span>Premier jour</span><input type="date" name="from" class="control" min="${localIso(new Date())}" value="${day}" required></label>
      <label class="field"><span>Dernier jour (inclus)</span><input type="date" name="last" class="control" min="${localIso(new Date())}" value="${day}" required></label>
    </div>
    <fieldset class="nights-choice"><label><input type="radio" name="action" value="OPEN" ${open ? "checked" : ""}> ${fleetType() === "TAXI_TRANSFER" ? "En service" : "Ouverts à la location"}</label><label><input type="radio" name="action" value="CLOSE" ${open ? "" : "checked"}> ${fleetType() === "TAXI_TRANSFER" ? "Hors service" : "Fermés (entretien, indisponibilité)"}</label></fieldset>
    <div class="grid grid-cols-2 gap-3" data-open-fields>
      <label class="field"><span>${fleetType() === "TAXI_TRANSFER" ? "Véhicules en service" : "Véhicules ouverts"}</span><input type="number" name="capacity" class="control" min="1" max="${g.fleetSize}" value="${cell.capacity ?? g.fleetSize}"></label>
      <label class="field" ${fleetType() === "TAXI_TRANSFER" ? "hidden" : ""}><span>Prix / jour (MAD)</span><input type="number" name="price" class="control" min="1" step="0.01" placeholder="${Number(g.basePrice)} (prix de l’offre)" value="${cell.customPrice ? Number(cell.price) : ""}"></label>
    </div>
    <p class="text-[12px] text-atlas-muted">${fleetType() === "TAXI_TRANSFER"
      ? `${cell.booked ? `Jusqu’à ${cell.booked} véhicule${cell.booked > 1 ? "s" : ""} réservé${cell.booked > 1 ? "s" : ""} en même temps ce jour-là : ${cell.booked > 1 ? "ils restent garantis" : "il reste garanti"}.` : "Aucune course réservée ce jour-là."} Au plus ${g.fleetSize} véhicule${g.fleetSize > 1 ? "s" : ""} en service (taille de la flotte, modifiable dans l’offre).`
      : `${cell.booked ? `${cell.booked} véhicule${cell.booked > 1 ? "s" : ""} déjà loué${cell.booked > 1 ? "s" : ""} ce jour-là : ${cell.booked > 1 ? "ils restent garantis" : "il reste garanti"}.` : "Aucun véhicule loué ce jour-là."} Au plus ${g.fleetSize} véhicule${g.fleetSize > 1 ? "s" : ""} (taille de la flotte, modifiable dans l’offre). Prix vide = prix de l’offre (${money(g.basePrice)}).`}</p>
    <p class="form-error text-[12px] text-red-600" role="alert"></p>
    <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${icon("check")} Enregistrer</button></div>
  </form>`);
  const form = $("#fleet-form"), toggle = () => { form.querySelector("[data-open-fields]").hidden = form.elements.action.value === "CLOSE"; };
  form.querySelectorAll('input[name="action"]').forEach(r => r.addEventListener("change", toggle)); toggle();
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const v = Object.fromEntries(new FormData(form)), error = form.querySelector(".form-error");
    if (v.last < v.from) { error.textContent = "Le dernier jour doit suivre le premier."; return; }
    const submit = form.querySelector('[type="submit"]'); submit.disabled = true; error.textContent = "";
    try {
      await api.put(`/api/offers/${carId}/fleet/days`, { from: v.from, to: addDays(v.last, 1), action: v.action,
        capacity: v.action === "OPEN" ? Number(v.capacity) : null, price: v.action === "OPEN" && v.price ? Number(v.price) : null });
      closeModal();
      toast("Planning mis à jour", v.action === "CLOSE" ? "Les jours sont fermés." : "Les jours sont ouverts.");
      await loadOffers(); loadFleet();
    } catch (err) { error.textContent = err.message; submit.disabled = false; }
  });
}
/** Transporteur : prochaines courses (aller et retour séparés) des 7 prochains jours. */
function renderTaxiRides(box, rides) {
  const when = v => new Date(v).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  box.innerHTML = `<div class="sp-head"><div><h2>${icon("route")} Courses des 7 prochains jours</h2><p>Chaque trajet à assurer, avec le nombre de passagers et le numéro de vol à suivre.</p></div><button type="button" class="btn btn-secondary" data-page="bookings">${icon("calendar-check")} Réservations reçues</button></div>
    ${rides.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Prise en charge</th><th>Trajet</th><th>Réservation</th><th>Passagers</th><th>Vol</th></tr></thead><tbody>${rides.map(r => `<tr><td class="whitespace-nowrap"><strong>${when(r.at)}</strong><small class="block text-[11px] text-atlas-muted">${r.leg}</small></td><td><strong>${esc(r.from || "?")} → ${esc(r.to || "?")}</strong><small class="block text-[11px] text-atlas-muted">${esc(r.title)}</small></td><td><strong>${esc(r.reference)}</strong><small class="block text-[11px] text-atlas-muted">${esc(r.clientName || "")}</small></td><td>${r.passengers} pass. · ${r.vehicles} véh.${r.pickedUp ? ` ${badge("Pris en charge", "success")}` : ""}</td><td>${esc(r.flightNumber || "—")}</td></tr>`).join("")}</tbody></table></div>` : '<p class="py-6 text-center text-[13px] text-atlas-muted">Aucune course prévue dans les 7 prochains jours.</p>'}`;
  lucide.createIcons();
}
async function loadFleetMoves() {
  const box = $("#fleet-moves"); if (!box) return;
  try {
    const stats = await api.get("/api/stats/supplier?period=30d");
    if (fleetType() === "TAXI_TRANSFER") { renderTaxiRides(box, stats.taxi?.upcoming || []); return; }
    const moves = stats.car?.upcoming || [];
    state.fleetLate = stats.car?.late || [];
    if (state.fleetGrids) renderFleetAlerts(state.fleetGrids, state.offers.filter(o => o.type === fleetType() && o.active !== false), localIso(new Date()));
    const when = v => new Date(v).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    box.innerHTML = `<div class="sp-head"><div><h2>${icon("route")} Départs et retours des 7 prochains jours</h2><p>Remises de véhicules et restitutions attendues. Enregistrez-les depuis « Réservations reçues ».</p></div><button type="button" class="btn btn-secondary" data-page="bookings">${icon("calendar-check")} Réservations reçues</button></div>
      ${moves.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Quand</th><th>Mouvement</th><th>Réservation</th><th>Véhicule</th><th>Lieu</th></tr></thead><tbody>${moves.map(m => `<tr><td class="whitespace-nowrap"><strong>${when(m.at)}</strong></td><td>${m.kind === "PICKUP" ? badge("Départ", "info") : badge("Retour", "warning")}</td><td><strong>${esc(m.reference)}</strong><small class="block text-[11px] text-atlas-muted">${esc(m.clientName || "")}</small></td><td>${esc(m.title)}${m.vehicles > 1 ? ` <small class="text-atlas-muted">× ${m.vehicles}</small>` : ""}</td><td>${esc(m.place || "—")}</td></tr>`).join("")}</tbody></table></div>` : '<p class="py-6 text-center text-[13px] text-atlas-muted">Aucun départ ni retour prévu dans les 7 prochains jours.</p>'}`;
    lucide.createIcons();
  } catch (err) { box.innerHTML = `<p class="py-6 text-center text-[13px] text-red-600">${esc(err.message)}</p>`; }
}

/* ---- Réception : arrivées, départs et clients présents d'une journée ---- */
const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED"];
async function receptionList(params) {
  const page = await api.get(`/api/bookings/supplier?size=100&sort=serviceStartAt,asc&${params}`);
  const active = (page.content || []).filter(b => ACTIVE_STATUSES.includes(b.status) || b.noShowAt);
  return Promise.all(active.map(b => api.get(`/api/bookings/${b.id}`).then(d => ({ ...b, detail: d }))));
}
function receptionRow(b, kind) {
  const d = b.detail, stay = b.stay || {};
  const state = b.noShowAt ? badge("Non présenté", "danger") : b.checkedInAt ? badge("Arrivé", "success") : kind === "arrival" ? badge("Attendu", "warning") : kind === "departure" ? badge("Départ", "info") : badge("Présent", "success");
  const PAY = { PENDING: "Paiement en attente", PROCESSING: "Paiement en cours", PAID: "Payé", FAILED: "Paiement échoué", CANCELLED: "Paiement annulé", REFUNDED: "Remboursé", PARTIALLY_REFUNDED: "Partiellement remboursé" };
  const due = d.paymentMethod === "PAY_ON_ARRIVAL" && d.paymentStatus === "PENDING" ? `<small class="block text-[11px] font-semibold text-amber-700">À encaisser</small>` : `<small class="block text-[11px] text-atlas-muted">${esc(PAY[d.paymentStatus] || d.paymentStatus)}</small>`;
  const actions = [
    d.canCheckIn ? `<button type="button" class="btn btn-primary btn-sm" data-rc="check-in" data-id="${b.id}">${icon("circle-check")} Arrivé</button>` : "",
    d.canCollect ? `<button type="button" class="btn btn-sm rc-collect" data-rc="collect" data-id="${b.id}">${icon("banknote")} Encaisser</button>` : "",
    d.canMarkNoShow && kind === "arrival" ? `<button type="button" class="btn btn-ghost btn-sm text-red-700" data-rc="no-show" data-id="${b.id}">Non présenté</button>` : "",
    `<button type="button" class="btn btn-ghost btn-sm" data-rc="open" data-id="${b.id}">Détail</button>`].join("");
  return `<tr><td><strong>${esc(b.clientName)}</strong><small class="block text-[11px] text-atlas-muted">${esc(b.reference)}</small></td>
    <td><strong>${esc(stay.roomTypeName || "—")}</strong><small class="block text-[11px] text-atlas-muted">${stay.rooms || 1} chambre${(stay.rooms || 1) > 1 ? "s" : ""} · ${stay.adults || 1} adulte${(stay.adults || 1) > 1 ? "s" : ""}${stay.children ? " · " + stay.children + " enfant" + (stay.children > 1 ? "s" : "") : ""}</small></td>
    <td>${stay.checkInDate ? `${shortDay(stay.checkInDate)} → ${shortDay(stay.checkOutDate)}<small class="block text-[11px] text-atlas-muted">${stay.nights} nuit${stay.nights > 1 ? "s" : ""}</small>` : "—"}</td>
    <td><strong>${money(b.total)}</strong>${due}</td><td>${state}</td><td><div class="rc-actions">${actions}</div></td></tr>`;
}
function receptionSection(id, title, iconName, rows, kind, empty) {
  return `<section class="card rc-card" id="${id}"><div class="rc-head"><h2>${icon(iconName)} ${title}</h2><span class="rc-count">${rows.length}</span></div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table rc-table"><thead><tr><th>Client</th><th>Chambre</th><th>Séjour</th><th>Montant</th><th>État</th><th>Actions</th></tr></thead><tbody>${rows.map(r => receptionRow(r, kind)).join("")}</tbody></table></div>` : `<p class="rc-empty">${empty}</p>`}</section>`;
}
async function loadReception() {
  const day = state.receptionDay, root = $("#reception-body"); if (!root) return;
  root.innerHTML = '<div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div>';
  try {
    const [arrivals, departures, inHouse] = await Promise.all([
      receptionList(`arrivalFrom=${day}&arrivalTo=${day}`),
      receptionList(`departureFrom=${day}&departureTo=${day}`),
      receptionList(`arrivalTo=${addDays(day, -1)}&departureFrom=${addDays(day, 1)}`),
    ]);
    const dueTotal = arrivals.filter(b => b.detail.canCollect).reduce((sum, b) => sum + Number(b.total || 0), 0);
    root.innerHTML = `<div class="rc-kpis">
        <div><span>Arrivées</span><strong>${arrivals.filter(b => !b.noShowAt).length}</strong><small>${arrivals.filter(b => b.checkedInAt).length} déjà arrivée(s)</small></div>
        <div><span>Départs</span><strong>${departures.filter(b => !b.noShowAt).length}</strong><small>chambres à libérer</small></div>
        <div><span>Clients présents</span><strong>${inHouse.filter(b => !b.noShowAt).length}</strong><small>séjours en cours</small></div>
        <div><span>À encaisser à l’arrivée</span><strong>${money(dueTotal)}</strong><small>paiements en attente</small></div></div>
      ${receptionSection("rc-arrivals", "Arrivées", "log-in", arrivals, "arrival", "Aucune arrivée prévue ce jour-là.")}
      ${receptionSection("rc-departures", "Départs", "log-out", departures, "departure", "Aucun départ prévu ce jour-là.")}
      ${receptionSection("rc-inhouse", "Clients présents", "bed", inHouse, "inhouse", "Aucun client en séjour cette nuit-là.")}`;
    root.querySelectorAll("[data-rc]").forEach(btn => btn.addEventListener("click", async () => {
      const id = Number(btn.dataset.id), action = btn.dataset.rc;
      if (action === "open") { BookingsUI.drawer(id, "SUPPLIER", loadReception); return; }
      btn.disabled = true;
      try { await BookingsUI.act(id, action, loadReception); } catch (err) { toast("Action impossible", err.message, "error"); } finally { btn.disabled = false; }
    }));
    lucide.createIcons();
  } catch (err) { root.innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; }
}
function renderReception() {
  state.receptionDay = state.receptionDay || localIso(new Date());
  pageContent.innerHTML = `${pageHeader("Activité", "Réception", "Arrivées, départs et clients présents du jour : enregistrez les arrivées et encaissez les paiements.",
    `<div class="rc-controls"><button type="button" class="btn btn-ghost" id="rc-today">${icon("calendar")} Aujourd’hui</button><div class="occ-nav"><button type="button" id="rc-prev" aria-label="Jour précédent">${icon("chevron-left")}</button><input type="date" id="rc-day" value="${state.receptionDay}" aria-label="Jour affiché"><button type="button" id="rc-next" aria-label="Jour suivant">${icon("chevron-right")}</button></div><button type="button" class="btn btn-ghost" id="rc-print">${icon("printer")} Imprimer</button></div>`)}
    <div id="reception-body"></div>`;
  const go = day => { state.receptionDay = day; $("#rc-day").value = day; loadReception(); };
  $("#rc-today").addEventListener("click", () => go(localIso(new Date())));
  $("#rc-prev").addEventListener("click", () => go(addDays(state.receptionDay, -1)));
  $("#rc-next").addEventListener("click", () => go(addDays(state.receptionDay, 1)));
  $("#rc-day").addEventListener("change", e => e.target.value && go(e.target.value));
  $("#rc-print").addEventListener("click", () => window.print());
  loadReception(); lucide.createIcons();
}

/* ---- Avis clients : note moyenne, avis et réponses de l'établissement ---- */
function stars(n) { return `<span class="rv-stars" aria-label="${n} sur 5">${"★".repeat(n)}<span>${"★".repeat(5 - n)}</span></span>`; }
async function loadReviews() {
  const id = Number($("#rv-offer").value), root = $("#reviews-body");
  root.innerHTML = '<div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div>';
  try {
    const [summary, page] = await Promise.all([api.get(`/api/offers/${id}/reviews/summary`), api.get(`/api/offers/${id}/reviews?size=50&sort=recent`)]);
    const list = page.content || [], toAnswer = list.filter(r => !r.supplierReply).length;
    const dist = [5, 4, 3, 2, 1].map(n => `<div class="rv-bar"><span>${n} ★</span><div><i style="width:${Number(summary.distributionPercentages?.[n] || 0)}%"></i></div><small>${summary.distribution?.[n] || 0}</small></div>`).join("");
    root.innerHTML = `<div class="rv-top card"><div class="rv-score"><strong>${summary.reviewCount ? Number(summary.averageRating).toFixed(1) : "—"}</strong>${stars(Math.round(summary.averageRating || 0))}<small>${summary.reviewCount || 0} avis publié${summary.reviewCount > 1 ? "s" : ""}</small></div><div class="rv-dist">${dist}</div>
      <div class="rv-todo">${!list.length ? "Aucun avis à traiter pour le moment." : toAnswer ? `<strong>${toAnswer}</strong> avis sans réponse` : "Vous avez répondu à tous les avis."}</div></div>
      ${list.length ? list.map(r => `<article class="card rv-item"><header><div><strong>${esc(r.clientName || "Client")}</strong>${r.verifiedBooking ? badge("Séjour vérifié", "success") : ""}<small>${new Date(r.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</small></div>${stars(r.rating)}</header>
        ${r.title ? `<h3>${esc(r.title)}</h3>` : ""}<p>${esc(r.comment || "")}</p>
        ${r.supplierReply ? `<div class="rv-reply"><strong>Votre réponse</strong><p>${esc(r.supplierReply)}</p><button type="button" class="btn btn-ghost btn-sm" data-rv-edit="${r.id}">${icon("pencil")} Modifier</button></div>` : ""}
        <form class="rv-form" data-rv-form="${r.id}" ${r.supplierReply ? "hidden" : ""}><textarea name="reply" maxlength="1000" required placeholder="Remerciez le client, répondez à ses remarques…">${esc(r.supplierReply || "")}</textarea><div class="flex items-center justify-between gap-3"><small class="form-error text-red-600"></small><button type="submit" class="btn btn-primary btn-sm">${icon("send")} Publier la réponse</button></div></form></article>`).join("")
      : `<div class="card py-12 text-center text-[13px] text-atlas-muted">${state.supplier?.supplierCategory === "EXCURSION" ? "Aucun avis publié pour vos excursions." : state.supplier?.supplierCategory === "TAXI_TRANSFER" ? "Aucun avis publié pour vos transferts." : state.supplier?.supplierCategory === "CAR" ? "Aucun avis publié pour vos véhicules." : state.supplier?.supplierCategory === "FLIGHT" ? "Aucun avis publié pour vos vols." : "Aucun avis publié pour cet établissement."}</div>`}`;
    root.querySelectorAll("[data-rv-edit]").forEach(b => b.addEventListener("click", () => { root.querySelector(`[data-rv-form="${b.dataset.rvEdit}"]`).hidden = false; b.closest(".rv-reply").hidden = true; }));
    root.querySelectorAll("[data-rv-form]").forEach(form => form.addEventListener("submit", async e => {
      e.preventDefault(); const btn = form.querySelector("button"); btn.disabled = true;
      try { await api.post(`/api/reviews/${form.dataset.rvForm}/reply`, { reply: form.elements.reply.value.trim() }); toast("Réponse publiée", "Elle est visible sur la fiche de l’offre."); loadReviews(); }
      catch (err) { form.querySelector(".form-error").textContent = err.message; btn.disabled = false; }
    }));
    lucide.createIcons();
  } catch (err) { root.innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; }
}
function renderReviews() {
  pageContent.innerHTML = `${pageHeader("Activité", "Avis clients", "Consultez les avis laissés sur vos offres et répondez-y : vos réponses sont publiques.")}<div id="reviews-head"></div><div id="reviews-body"><div class="card py-12 text-center text-[13px] text-atlas-muted">Chargement…</div></div>`;
  loadOffers().then(offers => {
    if (!offers.length) { $("#reviews-body").innerHTML = '<div class="card py-12 text-center text-[13px] text-atlas-muted">Aucune offre pour le moment.</div>'; return; }
    $("#reviews-head").innerHTML = `<div class="card mb-4 flex flex-wrap items-center gap-3 p-4"><label class="text-[13px] font-semibold" for="rv-offer">Offre</label><select id="rv-offer" class="control">${offers.map(o => `<option value="${o.id}">${esc(o.title)}${o.active === false ? " (inactive)" : ""}</option>`).join("")}</select></div>`;
    $("#rv-offer").addEventListener("change", loadReviews); loadReviews();
  }).catch(err => { $("#reviews-body").innerHTML = `<div class="card py-10 text-center text-[13px] text-red-600">${esc(err.message)}</div>`; });
}

function planningCard(hotels) {
  if (!hotels.length) return "";
  return `<section class="card occ-card mb-4" id="occupancy-planning">
    <div class="occ-head"><div><h2>${icon("calendar-days")} Planning d’occupation</h2><p>Chambres libres par nuit (libres / ouvertes). Cliquez sur une case pour ouvrir, fermer ou changer le prix de nuits.</p></div>
      <div class="occ-controls"><select id="planning-hotel" class="control" ${hotels.length > 1 ? "" : "hidden"}>${hotels.map(h => `<option value="${h.id}">${esc(h.title)}</option>`).join("")}</select>
        <button type="button" class="btn btn-ghost occ-today" data-planning="0">${icon("calendar")} Aujourd’hui</button><div class="occ-nav"><button type="button" data-planning="-1" aria-label="14 nuits précédentes">${icon("chevron-left")}</button><span id="planning-range" class="occ-range"></span><button type="button" data-planning="1" aria-label="14 nuits suivantes">${icon("chevron-right")}</button></div></div></div>
    <div id="planning-alerts" class="occ-alerts"></div>
    <div id="planning-body"></div>
    <div class="occ-legend"><span class="occ-free">Libre</span><span class="occ-mid">Partiellement réservée</span><span class="occ-high">Presque complète (≥ 70 %)</span><span class="occ-full">Complète</span><span class="occ-closed">Fermée à la vente</span></div>
  </section>`;
}
function bindPlanning() {
  if (!$("#occupancy-planning")) return;
  state.planningFrom = state.planningFrom || localIso(new Date());
  $("#planning-hotel").addEventListener("change", loadPlanning);
  document.querySelectorAll("[data-planning]").forEach(b => b.addEventListener("click", () => {
    const step = Number(b.dataset.planning);
    if (step === 0) state.planningFrom = localIso(new Date());
    else { const d = new Date(state.planningFrom + "T00:00:00"); d.setDate(d.getDate() + step * PLANNING_NIGHTS); state.planningFrom = localIso(d); }
    loadPlanning();
  }));
  loadPlanning();
}

function renderInventory() {
  if (isHotelOnly()) { state.refreshInventory = null; renderHotelInventory(); return; }
  if (isFlightOnly()) { state.refreshInventory = null; renderFlightInventory(); return; }
  if (isCarOnly() || isTaxiOnly()) { state.refreshInventory = null; renderCarInventory(); return; }
  if (isExcursionOnly()) { state.refreshInventory = null; renderExcursionInventory(); return; }
  const cities = [...new Set(state.offers.map(o => o.cityName).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr"));
  pageContent.innerHTML = `
    ${pageHeader("Gestion", "Périodes de disponibilité", "Suivez les périodes réservables de toutes vos offres.")}
    <div class="card inventory-filters mb-4"><label class="search-field">${icon("search")}<input id="inventory-search" placeholder="${singleSpecialty() ? "Titre ou ville…" : "Titre, ville ou type…"}"></label>${singleSpecialty() ? "" : `<select id="inventory-type" class="control"><option value="">Tous les types</option>${allowedOfferTypes().map(([key,t])=>`<option value="${key}">${t.label}</option>`).join("")}</select>`}<select id="inventory-city" class="control"><option value="">Toutes les villes</option>${cities.map(c=>`<option>${esc(c)}</option>`).join("")}</select><select id="inventory-status" class="control"><option value="">Tous les statuts</option><option value="current">Disponible maintenant</option><option value="upcoming">À venir</option><option value="none">Sans disponibilité</option><option value="inactive">Offres inactives</option></select><select id="inventory-period" class="control"><option value="0">Toutes les périodes</option><option value="7">Dans les 7 jours</option><option value="30">Dans les 30 jours</option><option value="90">Dans les 90 jours</option></select><select id="inventory-sort" class="control"><option value="title">Tri : titre</option><option value="date">Tri : prochaine date</option><option value="capacity">Tri : capacité</option><option value="city">Tri : ville</option></select><button type="button" class="btn btn-ghost" id="inventory-reset">${icon("rotate-ccw")} Réinitialiser</button></div>
    <div class="inventory-summary"><span id="inventory-count">0 offre</span><small>Les filtres s’appliquent aux périodes futures et en cours.</small></div>
    <div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Offre</th><th>Statut</th><th>Période actuelle ou prochaine</th></tr></thead><tbody id="inventory-body"><tr><td colspan="3" class="py-10 text-center text-[13px] text-atlas-muted">Chargement…</td></tr></tbody></table></div><div id="inventory-pagination"></div></div>`;
  const refresh = (keepPage = false) => {
    const list = filteredInventory();
    if (keepPage !== true) state.inventoryPage = 0; // un événement (input/change) revient à la page 1
    const view = AtlasTablePagination.slice(list, state.inventoryPage, state.inventorySize);
    state.inventoryPage = view.page;
    $("#inventory-body").innerHTML = inventoryRows(view.items);
    $("#inventory-count").textContent = `${list.length} offre${list.length>1?"s":""} affichée${list.length>1?"s":""}`;
    const pager = $("#inventory-pagination");
    pager.innerHTML = list.length ? AtlasTablePagination.render(view) : "";
    AtlasTablePagination.bind(pager, {
      onPage: page => { state.inventoryPage = page; refresh(true); },
      onSize: size => { state.inventorySize = size; state.inventoryPage = 0; refresh(true); },
    });
    lucide.createIcons();
  };
  $("#inventory-search").addEventListener("input", refresh);
  ["inventory-type","inventory-city","inventory-status","inventory-period","inventory-sort"].forEach(id => $("#"+id)?.addEventListener("change", refresh));
  $("#inventory-reset").addEventListener("click",()=>{ const url=new URL(location.href);url.searchParams.delete("offerId");history.replaceState({},"",url); $("#inventory-search").value=""; ["inventory-type","inventory-city","inventory-status","inventory-period","inventory-sort"].forEach(id=>{ if ($("#"+id)) $("#"+id).selectedIndex=0; }); refresh(); });
  state.refreshInventory = refresh;
  loadOffers().then(()=>{
    const select=$("#inventory-city"), current=select.value;
    const loadedCities=[...new Set(state.offers.map(o=>o.cityName).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr"));
    select.innerHTML=`<option value="">Toutes les villes</option>${loadedCities.map(c=>`<option ${c===current?"selected":""}>${esc(c)}</option>`).join("")}`;
    refresh();
  }).catch(err => { $("#inventory-body").innerHTML = `<tr><td colspan="3" class="py-10 text-center text-[13px] text-red-600">${esc(err.message)}</td></tr>`; });
}

function renderBookings() {
  pageContent.innerHTML = `${pageHeader("Activité", "Réservations reçues", isHotelOnly() ? "Suivez les séjours de vos clients : arrivées, chambres, voyageurs et paiements." : "Suivez les réservations de vos clients et leurs paiements.")}<div id="booking-module" class="embedded-module"></div>`;
  BookingsUI.list(document.getElementById("booking-module"), "SUPPLIER");
}

function renderNotifications() {
 pageContent.innerHTML = '<div id="notification-module"></div>';
 NotificationsUI.page(document.getElementById("notification-module"));
}

function renderProfile() { pageContent.innerHTML=`${pageHeader("Compte", "Profil fournisseur", "Vos informations d’entreprise figurent sur les fiches de réservation remises à vos clients.")}<div id="profile-module" class="embedded-module"></div>`; AccountUI.mount(document.getElementById("profile-module"),"SUPPLIER"); }

function emptyState(iconName,title,text,action,id) { return `<div class="card py-20 text-center"><span class="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blue-50 text-atlas-royal">${icon(iconName)}</span><h2 class="mt-5 text-lg font-bold">${title}</h2><p class="mt-2 text-[13px] text-atlas-muted">${text}</p><div class="mt-5">${button(action,"","primary",`id="${id}"`)}</div></div>`; }
function showModal(title, content) {
  $("#modal-root").innerHTML = `<div class="modal-backdrop" data-close-modal><div class="modal-box" onclick="event.stopPropagation()"><div class="mb-4 flex items-center justify-between border-b border-atlas-border pb-3"><h2 class="text-base font-bold">${title}</h2><button class="icon-button" data-close-modal>${icon("x")}</button></div>${content}</div></div>`;
  lucide.createIcons();
}
function closeModal() { $("#modal-root").innerHTML = ""; }
let toastTimer;
function toast(title, text, tone = "success") {
  const error = tone === "error";
  $("#toast-root").innerHTML = `<div class="toast"><span class="icon-box ${error ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"}">${icon(error ? "circle-x" : "check")}</span><div><strong class="block text-[13px]">${esc(title)}</strong><p class="mt-1 text-[12px] text-atlas-muted">${esc(text)}</p></div></div>`;
  lucide.createIcons();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast-root").innerHTML = "", error ? 4500 : 2800);
}

function renderTickets() {
  pageContent.innerHTML = `${pageHeader("Assistance", "Tickets de support", "Échangez avec l’équipe Atlas Voyage pour toute question sur vos offres ou vos réservations.", `<button type="button" class="btn btn-primary" id="supplier-new-ticket">${icon("plus")} Nouveau ticket</button>`)}<div id="tickets-module" class="embedded-module"></div>`;
  TicketsUI.supplier(document.getElementById("tickets-module"));
  $("#supplier-new-ticket").addEventListener("click", () => document.querySelector("#tickets-module #btn-create-ticket")?.click());
}

const supplierPages = {
  dashboard: renderDashboard,
  offers: renderOffers,
  "new-offer": renderOfferForm,
  inventory: renderInventory,
  bookings: renderBookings,
  reception: renderReception,
  reviews: renderReviews,
  tickets: renderTickets,
  notifications: renderNotifications,
  profile: renderProfile,
};

function navigate(page) {
  offerUploader?.destroy();offerUploader=null;
  StatsUI.dispose(); AccountUI.dispose();
  if (!supplierPages[page]) page = "dashboard";
  state.page = page;
  const params = new URLSearchParams(window.location.search);
  params.set("page", page);
  window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  $$(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.page === page));
  NotificationsUI.close();
  $("#account-dropdown").classList.add("hidden");
  (supplierPages[page] || renderDashboard)();
  if (window.lucide) lucide.createIcons();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", event => {
  if (event.target.closest("#retry-supplier-bootstrap")) { window.location.reload(); return; }
  if (event.target.closest("#supplier-relogin")) { Auth.logout(); return; }
  const duplicateButton = event.target.closest("[data-duplicate-offer]");
  if (duplicateButton) { openDuplicateFlight(Number(duplicateButton.dataset.duplicateOffer)); return; }
  const passengersButton = event.target.closest("[data-passengers-offer]");
  if (passengersButton) { openPassengerList(Number(passengersButton.dataset.passengersOffer)); return; }
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) { if (pageButton.dataset.page === "new-offer") startNewOffer(); navigate(pageButton.dataset.page); return; }
  const viewButton = event.target.closest(".offer-view");
  if (viewButton) { state.offerView = viewButton.dataset.view; renderOffers(); lucide.createIcons(); return; }
  const type = event.target.closest(".type-card");
  if (type) { if (!state.editingId) { const previous=state.offerDraft.type; state.offerDraft.type = type.dataset.type; if (previous !== "FLIGHT" && state.offerDraft.type === "FLIGHT") { state.offerDraft.cityId=""; state.offerDraft.cityName=""; state.offerDraft.cityLatitude=""; state.offerDraft.cityLongitude=""; } renderOfferForm(); lucide.createIcons(); } return; }
  const profileTab = event.target.closest(".profile-tab");
  if (profileTab) { state.profileTab = profileTab.dataset.tab; renderProfile(); lucide.createIcons(); return; }
  const switchButton = event.target.closest(".switch");
  if (switchButton && !switchButton.disabled) switchButton.classList.toggle("on");
  if (event.target.closest("[data-close-modal]")) closeModal();
  if (event.target.closest("#clear-offer-filters")) { $("#offer-search").value = ""; if ($("#offer-type-filter")) $("#offer-type-filter").value = ""; $("#offer-status-filter").value = ""; $("#offer-sort").value = "recent"; renderOfferResults(); }

});

/* ---------- Offres : saisie du formulaire et actions branchées sur l’API ---------- */

function onDraftInput(event) {
  const carDropoffInput = event.target.closest("[data-car-dropoff-index]");
  if (carDropoffInput) {
    const index = Number(carDropoffInput.dataset.carDropoffIndex);
    state.offerDraft.dropoffLocations[index] = carDropoffInput.value;
    if (event.type === "input") scheduleCarDropoffSearch(index, carDropoffInput.value);
    return;
  }
  if (event.target.dataset?.trans) {
    const [locale, field] = event.target.dataset.trans.split(":");
    if (!state.offerDraft.translations) state.offerDraft.translations = { en: {}, ar: {} };
    if (!state.offerDraft.translations[locale]) state.offerDraft.translations[locale] = {};
    state.offerDraft.translations[locale][field] = event.target.value;
    return;
  }
  const availabilityInput = event.target.closest("[data-availability-index]");
  if (availabilityInput) {
    const period = state.offerDraft.availabilities[Number(availabilityInput.dataset.availabilityIndex)];
    period[availabilityInput.dataset.availabilityKey] = availabilityInput.value;
    return;
  }
  const periodInput = event.target.closest("[data-room-period]");
  if (periodInput) {
    const [i, j] = periodInput.dataset.roomPeriod.split(":").map(Number);
    const period = state.offerDraft.roomTypes?.[i]?.availabilities?.[j];
    if (period) period[periodInput.dataset.roomPeriodKey] = periodInput.value;
    return;
  }
  const roomAmenity = event.target.closest("[data-room-amenity]");
  if (roomAmenity) {
    if (event.type !== "change") return;
    const rt = state.offerDraft.roomTypes?.[Number(roomAmenity.dataset.roomAmenity)];
    if (rt) {
      const set = new Set(rt.amenities || []);
      roomAmenity.checked ? set.add(roomAmenity.value) : set.delete(roomAmenity.value);
      rt.amenities = [...set];
    }
    return;
  }
  const hotelAmenity = event.target.closest("[data-hotel-amenity]");
  if (hotelAmenity) {
    if (event.type !== "change") return;
    const set = new Set(state.offerDraft.hotelAmenities || []);
    hotelAmenity.checked ? set.add(hotelAmenity.value) : set.delete(hotelAmenity.value);
    state.offerDraft.hotelAmenities = [...set];
    return;
  }
  const roomTypeInput = event.target.closest("[data-room-type-index]");
  if (roomTypeInput) {
    const idx = Number(roomTypeInput.dataset.roomTypeIndex);
    const key = roomTypeInput.dataset.roomTypeKey;
    if (state.offerDraft.roomTypes && state.offerDraft.roomTypes[idx]) {
      state.offerDraft.roomTypes[idx][key] = roomTypeInput.type === "checkbox" ? roomTypeInput.checked : roomTypeInput.value;
      if (key === "pricePerNight") {
        const prices = state.offerDraft.roomTypes.map(r => Number(r.pricePerNight) || 0).filter(p => p > 0);
        if (prices.length) {
          state.offerDraft.basePrice = Math.min(...prices);
          updateOfferPreview();
        }
      }
    }
    return;
  }
  const el = event.target.closest("[data-f]");
  if (!el || el.classList.contains("switch")) return;
  const key = el.dataset.f;
  if (key.startsWith("image-")) {
    if (event.type === "input") return;
    state.offerDraft.images[Number(key.slice(6))] = el.value;
    const thumbs = $("#image-thumbs");
    if (thumbs) thumbs.innerHTML = imageThumbs();
  } else {
    state.offerDraft[key] = el.value;
    if (key === "cityName" && event.type === "input") scheduleCitySearch(el.value);
    if (el.dataset.flightPlace && event.type === "input") scheduleFlightPlaceSearch(el.dataset.flightPlace, el.value);
    if (el.dataset.offerPlace && event.type === "input") scheduleOfferPlaceSearch(el.dataset.offerPlace, el.value);
    if (key === "roundTrip" && event.type === "change") { $("#offer-step-content").innerHTML = offerStepContent(); lucide.createIcons(); }
  }
  updateOfferPreview();
}
document.addEventListener("input", onDraftInput);
document.addEventListener("change", onDraftInput);



async function refreshOffers() {
  await loadOffers();
  if (state.page === "offers") renderOfferResults();
  if (state.page === "inventory" && state.refreshInventory) state.refreshInventory();
}

async function guarded(action, errorTitle) {
  try {
    await action();
  } catch (err) {
    toast(errorTitle, err.message, "error");
    if (state.page === "offers") renderOfferResults();
  }
}

document.addEventListener("click", async event => {
  const target = event.target;
  const langBtn = target.closest('[data-action="offer-lang"]');
  if (langBtn) {
    state.offerDraft.activeTransTab = langBtn.dataset.lang;
    $("#offer-step-content").innerHTML = offerStepContent();
    if (window.lucide) lucide.createIcons();
    return;
  }
  const addCarDropoff = target.closest("[data-add-car-dropoff]");
  if (addCarDropoff) {
    if (state.offerDraft.dropoffLocations.length >= 20) { toast("Limite atteinte", "Vous pouvez ajouter jusqu’à 20 lieux.", "error"); return; }
    state.offerDraft.dropoffLocations.push(""); state.offerDraft.dropoffSelections.push(false);
    $("#offer-step-content").innerHTML = offerStepContent(); if (window.lucide) lucide.createIcons(); return;
  }
  const removeCarDropoff = target.closest("[data-remove-car-dropoff]");
  if (removeCarDropoff) {
    const index = Number(removeCarDropoff.dataset.removeCarDropoff);
    state.offerDraft.dropoffLocations.splice(index, 1); state.offerDraft.dropoffSelections.splice(index, 1);
    if (!state.offerDraft.dropoffLocations.length) { state.offerDraft.dropoffLocations.push(""); state.offerDraft.dropoffSelections.push(false); }
    $("#offer-step-content").innerHTML = offerStepContent(); if (window.lucide) lucide.createIcons(); return;
  }
  const carDropoffChoice = target.closest("[data-car-dropoff-choice]");
  if (carDropoffChoice) {
    const index = Number(carDropoffChoice.dataset.carDropoffChoice), box = $(`#car-dropoff-suggestions-${index}`);
    const city = box?._results?.[Number(carDropoffChoice.dataset.resultIndex)];
    if (city) {
      const label = [city.name, city.admin1, city.country_code ? `(${city.country_code})` : ""].filter(Boolean).join(", ");
      state.offerDraft.dropoffLocations[index] = label; state.offerDraft.dropoffSelections[index] = true;
      const input = $(`[data-car-dropoff-index="${index}"]`); if (input) input.value = label;
      box.classList.add("hidden");
    }
    return;
  }
  const find = id => state.offers.find(o => o.id === Number(id));

  if (target.closest("#add-availability")) {
    state.offerDraft.availabilities.push({ startAt: "", endAt: "", capacity: 1 });
    $("#availability-list").innerHTML = availabilityFields(); lucide.createIcons(); return;
  }
  const removeAvailability = target.closest("[data-remove-availability]");
  if (removeAvailability) {
    state.offerDraft.availabilities.splice(Number(removeAvailability.dataset.removeAvailability), 1);
    $("#availability-list").innerHTML = availabilityFields(); lucide.createIcons(); return;
  }

  if (target.closest("#add-room-type")) {
    state.offerDraft.roomTypes = state.offerDraft.roomTypes || [];
    const fresh = defaultRoomType();
    fresh.name = `Chambre ${state.offerDraft.roomTypes.length + 1}`;
    state.offerDraft.roomTypes.push(fresh);
    const rtList = $("#room-types-list");
    if (rtList) rtList.innerHTML = hotelRoomTypeFields();
    if (window.lucide) lucide.createIcons();
    const prices = state.offerDraft.roomTypes.map(r => Number(r.pricePerNight) || 0).filter(p => p > 0);
    if (prices.length) state.offerDraft.basePrice = Math.min(...prices);
    updateOfferPreview();
    return;
  }
  const addRoomPeriod = target.closest("[data-add-room-period]");
  if (addRoomPeriod) {
    const i = Number(addRoomPeriod.dataset.addRoomPeriod);
    const rt = state.offerDraft.roomTypes[i];
    const periods = rt.availabilities = rt.availabilities || [];
    // La nouvelle période commence là où finit la dernière (aucun chevauchement par défaut).
    const lastEnd = periods.map(p => p.endDate).filter(Boolean).sort().pop();
    const start = lastEnd && lastEnd > isoDate(1) ? lastEnd : isoDate(1);
    const end = new Date(start); end.setMonth(end.getMonth() + 3);
    periods.push({ ...defaultRoomPeriod(Number(rt.totalRooms) || 1), startDate: start, endDate: end.toISOString().slice(0, 10) });
    $(`#room-periods-${i}`).innerHTML = roomPeriodFields(i); lucide.createIcons(); return;
  }
  const removeRoomPeriod = target.closest("[data-remove-room-period]");
  if (removeRoomPeriod) {
    const [i, j] = removeRoomPeriod.dataset.removeRoomPeriod.split(":").map(Number);
    state.offerDraft.roomTypes[i].availabilities.splice(j, 1);
    $(`#room-periods-${i}`).innerHTML = roomPeriodFields(i); lucide.createIcons(); return;
  }
  const removeRoomType = target.closest("[data-remove-room-type]");
  if (removeRoomType) {
    const idx = Number(removeRoomType.dataset.removeRoomType);
    state.offerDraft.roomTypes.splice(idx, 1);
    const rtList = $("#room-types-list");
    if (rtList) rtList.innerHTML = hotelRoomTypeFields();
    if (window.lucide) lucide.createIcons();
    const prices = state.offerDraft.roomTypes.map(r => Number(r.pricePerNight) || 0).filter(p => p > 0);
    if (prices.length) state.offerDraft.basePrice = Math.min(...prices);
    updateOfferPreview();
    return;
  }

  const cityChoice = target.closest("[data-city-choice]");
  if (cityChoice) {
    const box = $("#offer-city-suggestions");
    const city = box?._results?.[Number(cityChoice.dataset.cityChoice)];
    if (city) {
      state.offerDraft.cityId = "";
      state.offerDraft.cityName = city.name;
      state.offerDraft.cityLatitude = city.latitude;
      state.offerDraft.cityLongitude = city.longitude;
      const input = $("#offer-city-search");
      if (input) input.value = city.name;
      box.classList.add("hidden");
      updateOfferPreview();
    }
    return;
  }

  const flightCityChoice = target.closest("[data-flight-city-choice]");
  if (flightCityChoice) {
    const mode=flightCityChoice.dataset.flightCityChoice, box=$(`#flight-${mode}-suggestions`);
    const city=box?._results?.[Number(flightCityChoice.dataset.index)];
    if (city) {
      const label=[city.name, city.country_code ? `(${city.country_code})` : ""].filter(Boolean).join(" ");
      const key=mode === "destination" ? "arrivalAirport" : "departureAirport";
      state.offerDraft[key]=label;
      if (mode === "departure") state.offerDraft.departureSelected=true;
      const input=$(`[data-flight-place="${mode}"]`); if(input) input.value=label;
      if (mode === "destination") {
        state.offerDraft.cityId=""; state.offerDraft.cityName=city.name;
        state.offerDraft.cityLatitude=city.latitude; state.offerDraft.cityLongitude=city.longitude;
      }
      box.classList.add("hidden"); updateOfferPreview();
    }
    return;
  }

  const offerPlaceChoice = target.closest("[data-offer-place-choice]");
  if (offerPlaceChoice) {
    const mode = offerPlaceChoice.dataset.offerPlaceChoice;
    const box = $(`#offer-${mode}-suggestions`);
    const city = box?._results?.[Number(offerPlaceChoice.dataset.index)];
    if (city) {
      const key = mode === "pickup" ? "pickupLocation" : "dropoffLocation";
      const label = [city.name, city.admin1, city.country_code ? `(${city.country_code})` : ""].filter(Boolean).join(", ");
      state.offerDraft[key] = label;
      state.offerDraft[`${mode}Selected`] = true;
      const input = $(`[data-offer-place="${mode}"]`);
      if (input) input.value = label;
      box.classList.add("hidden");
      updateOfferPreview();
    }
    return;
  }

  const formSwitch = target.closest(".switch[data-f]");
  if (formSwitch) {
    state.offerDraft[formSwitch.dataset.f] = formSwitch.classList.contains("on");
    if (formSwitch.dataset.f === "allowsDifferentDropoff") {
      if (!state.offerDraft.allowsDifferentDropoff) { state.offerDraft.dropoffLocations = [""]; state.offerDraft.dropoffSelections = [false]; }
      $("#offer-step-content").innerHTML = offerStepContent();
      if (window.lucide) lucide.createIcons();
    }
    updateOfferPreview();
    return;
  }

  const toggle = target.closest("[data-toggle-offer]");
  if (toggle) {
    const offer = find(toggle.dataset.toggleOffer);
    if (offer.type === "FLIGHT" && offer.active) {
      const passengers = await activePassengers(offer.id).catch(() => 0);
      if (passengers > 0 && !(await confirmModal("Retirer un vol déjà vendu ?", `<strong>${passengers} passager${passengers > 1 ? "s ont" : " a"} réservé « ${esc(offer.title)} ».</strong> Ils seront prévenus que le vol n’est plus proposé.`, "Retirer et prévenir les passagers"))) return;
    }
    await guarded(async () => {
      await saveOffer(offer, { active: !offer.active });
      await refreshOffers();
      toast(offer.active ? "Offre désactivée" : "Offre activée", `« ${offer.title} » est maintenant ${offer.active ? "inactive" : "active"}.`);
    }, "Changement de statut impossible");
    return;
  }

  const edit = target.closest("[data-edit-offer]");
  if (edit) { closeModal(); startEditOffer(Number(edit.dataset.editOffer)); return; }

  const del = target.closest("[data-delete-offer]");
  if (del) {
    const offer = find(del.dataset.deleteOffer);
    showModal("Supprimer l’offre ?", `<p class="text-[13px] leading-5 text-atlas-muted">« ${esc(offer.title)} » sera supprimée définitivement. Cette action est irréversible.</p><div class="mt-5 flex justify-end gap-2">${button("Annuler", "", "ghost", "data-close-modal")}${button("Supprimer", "trash-2", "danger", `id="confirm-delete-offer" data-id="${offer.id}"`)}</div>`);
    return;
  }

  const confirmDelete = target.closest("#confirm-delete-offer");
  if (confirmDelete) {
    const offer = find(confirmDelete.dataset.id);
    try {
      await api.delete(`/api/offers/${offer.id}`);
      closeModal();
      await refreshOffers();
      toast("Offre supprimée", `« ${offer.title} » a été supprimée.`);
    } catch (err) {
      closeModal();
      showModal("Suppression impossible", `<div class="flex gap-3 rounded-lg bg-red-50 p-4 text-red-700">${icon("circle-x")}<p class="text-[12px] leading-4">${esc(err.message)}</p></div><div class="mt-5 flex justify-end gap-2">${button("Fermer", "", "ghost", "data-close-modal")}${button("Désactiver à la place", "", "danger", `data-deactivate-offer="${offer.id}"`)}</div>`);
    }
    return;
  }

  const deactivate = target.closest("[data-deactivate-offer]");
  if (deactivate) {
    const offer = find(deactivate.dataset.deactivateOffer);
    await guarded(async () => {
      await saveOffer(offer, { active: false });
      closeModal();
      await refreshOffers();
      toast("Offre désactivée", `« ${offer.title} » n’est plus visible dans le catalogue.`);
    }, "Désactivation impossible");
    return;
  }



  if (target.closest("#retry-offers")) { navigate(state.page); return; }
  if (target.closest("#empty-new-offer")) { startNewOffer(); navigate("new-offer"); return; }

  if (target.closest("#offer-previous")) {
    if (state.offerStep === 1) { startNewOffer(); navigate("offers"); }
    else { state.offerStep--; renderOfferForm(); lucide.createIcons(); }
    return;
  }
  if (target.closest("#offer-next")) {
    if(offerUploader?.isBusy())return;
    const problem = validateStep(state.offerStep);
    if (problem) { toast("Vérifiez le formulaire", problem, "error"); return; }
    if (state.offerStep < 4) { state.offerStep++; renderOfferForm(); lucide.createIcons(); return; }
    for (const step of [1, 2]) {
      const earlier = validateStep(step);
      if (earlier) { state.offerStep = step; renderOfferForm(); lucide.createIcons(); toast("Vérifiez le formulaire", earlier, "error"); return; }
    }
    await submitOffer();
  }
});

$("#account-toggle")?.addEventListener("click", event => { event.stopPropagation(); $("#account-dropdown")?.classList.toggle("hidden"); if (typeof NotificationsUI !== "undefined") NotificationsUI.close(); });
($("#logout-button") || $("#logout"))?.addEventListener("click", () => Auth.logout());
showSupplierIdentity();
document.addEventListener("click", event => {
  if (!event.target.closest("#notification-dropdown") && !event.target.closest("#notification-toggle")) NotificationsUI.close();
  if (!event.target.closest("#account-dropdown") && !event.target.closest("#account-toggle")) $("#account-dropdown").classList.add("hidden");
});

$("#sidebar-toggle").addEventListener("click", () => {
  const collapsed = $("#sidebar").classList.toggle("collapsed");
  $("#main-shell").classList.toggle("expanded", collapsed);
  $("#sidebar-toggle").setAttribute("aria-label", collapsed ? "Déplier le menu" : "Replier le menu");
});
$$("#sidebar-nav .nav-item").forEach(item => { item.title = item.querySelector("span")?.textContent || ""; });

const requestedPage = new URLSearchParams(window.location.search).get("page") || "dashboard";
if (window.I18n) {
  I18n.init({ namespaces: ['common', 'nav', 'supplier', 'status', 'errors'] }).then(() => {
    const c = document.getElementById("supplier-i18n-container");
    if (c) {
      c.innerHTML = (window.AtlasCurrency ? AtlasCurrency.renderCurrencySwitcher() : "");
      I18n.bindLanguageSwitcher(c);
      if (window.AtlasCurrency) AtlasCurrency.bindCurrencySwitcher(c);
    }
  });
  window.addEventListener("i18n:change", () => {
    const c = document.getElementById("supplier-i18n-container");
    if (c) {
      c.innerHTML = (window.AtlasCurrency ? AtlasCurrency.renderCurrencySwitcher() : "");
      I18n.bindLanguageSwitcher(c);
      if (window.AtlasCurrency) AtlasCurrency.bindCurrencySwitcher(c);
    }
  });
}

(async function bootstrapSupplier() {
  try {
    state.supplier = await api.get("/api/auth/me");
    if (state.supplier.role !== "SUPPLIER") throw new Error("Ce compte n’est pas un compte fournisseur.");
    if (!state.supplier.supplierCategory) throw new Error("Aucune spécialité n’est affectée à ce fournisseur. Affectez-lui une catégorie depuis l’administration.");
    window.AtlasSupplierCategory = state.supplier.supplierCategory; // lu par BookingsUI (vue hôtelière)
    document.querySelectorAll("[data-hotel-only]").forEach(el => { el.hidden = state.supplier.supplierCategory !== "HOTEL"; });
    if (state.supplier.supplierCategory === "FLIGHT") { const inv = document.querySelector('#sidebar-nav [data-page="inventory"] span'); if (inv) inv.textContent = "Vols & sièges"; }
    if (state.supplier.supplierCategory === "EXCURSION") { const inv = document.querySelector('#sidebar-nav [data-page="inventory"] span'); if (inv) inv.textContent = "Départs & places"; }
    if (["CAR", "TAXI_TRANSFER"].includes(state.supplier.supplierCategory)) { const inv = document.querySelector('#sidebar-nav [data-page="inventory"] span'); if (inv) inv.textContent = "Flotte & planning"; }
    showSupplierIdentity();
    if (state.supplier.supplierCategory && state.offerDraft) state.offerDraft.type = state.supplier.supplierCategory;
    navigate(requestedPage in supplierPages ? requestedPage : "dashboard");
  } catch (error) {
    renderSupplierBootstrapError(error);
  }
})();

NotificationsUI.attach("#notification-toggle","#notification-dropdown");
