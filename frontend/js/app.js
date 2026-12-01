const root = "./";
const apiBase = () => window.APP_CONFIG?.apiBase ?? "http://localhost:8080";
document.documentElement.lang = "fr";
const demoData = [
  {
    id: "chefchaouen",
    city: "Chefchaouen",
    title: "Dar Azure Boutique Riad",
    type: "Hôtels & Riads",
    district: "Médina",
    stars: 4,
    rating: "9,4",
    price: 890,
    img: "images/chefchaouen.jpg",
    desc: "Un havre de paix au cœur des ruelles bleues, avec terrasse panoramique et petit-déjeuner marocain.",
  },
  {
    id: "marrakech",
    city: "Marrakech",
    title: "Riad Jardin des Épices",
    type: "Hôtels & Riads",
    district: "Médina",
    stars: 5,
    rating: "9,2",
    price: 1290,
    img: "images/marrakech.jpg",
    desc: "Un séjour raffiné à deux pas des souks, entre patio ombragé, hammam et saveurs locales.",
  },
  {
    id: "fes",
    city: "Fès",
    title: "Palais de la Médina",
    type: "Hôtels & Riads",
    district: "Fès el Bali",
    stars: 5,
    rating: "9,6",
    price: 1100,
    img: "images/fes.jpg",
    desc: "L’art de vivre fassi dans un riad authentique au décor de zellige et aux cours paisibles.",
  },
  {
    id: "essaouira",
    city: "Essaouira",
    title: "Les Terrasses de l’Atlantique",
    type: "Hôtels & Riads",
    district: "Médina",
    stars: 4,
    rating: "8,9",
    price: 760,
    img: "images/essaouira.jpg",
    desc: "L’air de l’océan et le charme de la médina, à quelques pas des remparts et du port.",
  },
  {
    id: "tanger",
    city: "Tanger",
    title: "Escapade à Tanger",
    type: "Excursions",
    district: "Centre-ville",
    stars: 4,
    rating: "9,1",
    price: 540,
    img: "images/essaouira.jpg",
    desc: "Découvrez la ville du détroit, sa kasbah, ses cafés emblématiques et ses horizons marins.",
  },
  {
    id: "desert",
    city: "Marrakech",
    title: "Échappée dans le désert",
    type: "Excursions",
    district: "Agafay",
    stars: 5,
    rating: "9,7",
    price: 1450,
    img: "images/marrakech.jpg",
    desc: "Une aventure mémorable aux portes de Marrakech, entre paysages minéraux et dîner sous les étoiles.",
  },
  {
    id: "vol",
    city: "Marrakech",
    title: "Vol vers Marrakech",
    type: "Vols",
    district: "Aéroport Marrakech-Menara",
    stars: 4,
    rating: "8,8",
    price: 1650,
    img: "images/marrakech.jpg",
    desc: "Rejoignez la ville ocre en toute simplicité et commencez votre voyage marocain.",
  },
  {
    id: "transfert",
    city: "Fès",
    title: "Transfert privé à Fès",
    type: "Taxi/Transferts",
    district: "Aéroport Fès-Saïss",
    stars: 4,
    rating: "9,0",
    price: 320,
    img: "images/fes.jpg",
    desc: "Votre chauffeur vous accueille à l’aéroport pour rejoindre votre riad sereinement.",
  },
  {
    id: "voiture",
    city: "Chefchaouen",
    title: "Voiture pour explorer le Rif",
    type: "Location de voiture",
    district: "Centre-ville",
    stars: 4,
    rating: "8,7",
    price: 450,
    img: "images/chefchaouen.jpg",
    desc: "Prenez la route à votre rythme pour découvrir les montagnes et villages du nord.",
  },
];
let data = [];
let offersLoadError = "";

const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const OFFER_LABELS = AtlasCatalog.OFFER_LABELS;

function fallbackOfferImage(offer) {
  const byType = {
    FLIGHT: "images/offers/vol-paris-casablanca.jpg",
    CAR: "images/offers/renault-clio.jpg",
    TAXI_TRANSFER: "images/offers/taxi-casablanca.jpg",
    EXCURSION: "images/offers/kasbah-ouarzazate.jpg",
  };
  const byCity = {
    Marrakech: "images/marrakech.jpg",
    Chefchaouen: "images/chefchaouen.jpg",
    "Fès": "images/fes.jpg",
    Essaouira: "images/essaouira.jpg",
  };
  return byType[offer.type] || byCity[offer.cityName] || demoData[0].img;
}

function publicOfferImage(path, offer) {
  if (!path) return fallbackOfferImage(offer);
  try {
    const url = new URL(path, window.location.href);
    const isLocal = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (isLocal && url.pathname.startsWith("/images/")) {
      return `${root}images/${url.pathname.slice("/images/".length)}`;
    }
  } catch {
    // Une URL relative valide peut être utilisée telle quelle.
  }
  return path;
}

function normalizeOffer(offer) {
  return {
    id: offer.id,
    city: offer.cityName || "Maroc",
    title: offer.title || "Offre Atlas Voyage",
    type: OFFER_LABELS[offer.type] || offer.type,
    district:
      offer.address ||
      offer.pickupLocation ||
      offer.departureAirport ||
      "",
    stars: Math.max(0, Math.min(5, Number(offer.stars) || 0)),
    rating: "9,0",
    price: Number(offer.basePrice) || 0,
    img: publicOfferImage(offer.images?.find(Boolean), offer),
    images: (offer.images || []).filter(Boolean).map((path) => publicOfferImage(path, offer)),
    baggageAllowance: offer.baggageAllowance || "",
    childPrice: offer.childPrice ?? null,
    meetingPoint: offer.meetingPoint || "",
    includedItems: offer.includedItems || "",
    excludedItems: offer.excludedItems || "",
    guideLanguages: offer.guideLanguages || "",
    difficulty: offer.difficulty || "",
    minParticipants: offer.minParticipants == null ? null : Number(offer.minParticipants),
    infantPrice: offer.infantPrice ?? null,
    freeCancellationHours: offer.freeCancellationHours ?? null,
    stops: Number(offer.stops) || 0,
    desc: offer.description || "Découvrez cette expérience sélectionnée par Atlas Voyage.",
    availabilities: offer.availabilities || [],
    availableNow: Boolean(offer.availableNow),
    nextAvailabilityStart: offer.nextAvailabilityStart || "",
    nextAvailabilityEnd: offer.nextAvailabilityEnd || "",
    availableCapacity: Number(offer.availableCapacity) || 0,
    allowsPayOnArrival: Boolean(offer.allowsPayOnArrival),
    supplierName: offer.supplierName || "Atlas Voyage",
    averageRating: Number(offer.averageRating) || 0,
    reviewCount: Number(offer.reviewCount) || 0,
    airline: offer.airline || "",
    flightNumber: offer.flightNumber || "",
    departureAirport: offer.departureAirport || "",
    arrivalAirport: offer.arrivalAirport || "",
    departureDateTime: offer.departureDateTime || "",
    arrivalDateTime: offer.arrivalDateTime || "",
    roundTrip: Boolean(offer.roundTrip),
    returnDepartureDateTime: offer.returnDepartureDateTime || "",
    returnArrivalDateTime: offer.returnArrivalDateTime || "",
    cabinClass: offer.cabinClass || "ECONOMY",
    roomType: offer.roomType || "",
    roomTypes: offer.roomTypes || [],
    brand: offer.brand || "",
    model: offer.model || "",
    transmission: offer.transmission || "",
    seats: Number(offer.seats) || 0,
    pickupLocation: offer.pickupLocation || "",
    dropoffLocation: offer.dropoffLocation || "",
    dropoffLocations: offer.dropoffLocations || (offer.dropoffLocation ? [offer.dropoffLocation] : []),
    allowsDifferentDropoff: Boolean(offer.allowsDifferentDropoff),
    minimumDriverAge: Number(offer.minimumDriverAge) || 21,
    maximumDriverAge: Number(offer.maximumDriverAge) || 75,
    fleetSize: Number(offer.fleetSize) || 1,
    category: offer.category || "",
    fuelType: offer.fuelType || "",
    airConditioning: offer.airConditioning !== false,
    doors: Number(offer.doors) || 0,
    luggage: offer.luggage == null ? null : Number(offer.luggage),
    mileageLimitKm: offer.mileageLimitKm == null ? null : Number(offer.mileageLimitKm),
    depositAmount: offer.depositAmount == null ? null : Number(offer.depositAmount),
    insurance: offer.insurance || "",
    minimumRentalDays: Number(offer.minimumRentalDays) || 1,
    oneWayFee: offer.oneWayFee == null ? null : Number(offer.oneWayFee),
    maxPassengers: Number(offer.maxPassengers) || 4,
    maxLuggage: offer.maxLuggage == null ? null : Number(offer.maxLuggage),
    roundTripPrice: offer.roundTripPrice == null ? null : Number(offer.roundTripPrice),
    tripMinutes: Number(offer.tripMinutes) || 60,
    waitingMinutes: offer.waitingMinutes == null ? null : Number(offer.waitingMinutes),
    vehicleType: offer.vehicleType || "",
    durationHours: Number(offer.durationHours) || 0,
    includesGuide: Boolean(offer.includesGuide),
    includesTransport: Boolean(offer.includesTransport),
    itinerary: offer.itinerary || "",
  };
}

/** Critères voyageurs d'une recherche d'hôtel (compatibilité avec l'ancien paramètre hotelGuests). */
function hotelGuestsFrom(params) {
  const legacy = { "1": [1, 0, 1], "2": [2, 0, 1], "3": [2, 1, 1], "4": [4, 0, 2] }[params.get("hotelGuests") || ""];
  const int = (name, fallback, min, max) => Math.min(max, Math.max(min, Number(params.get(name)) || fallback));
  const rooms = int("hotelRooms", legacy ? legacy[2] : 1, 1, 9);
  const adults = Math.max(rooms, int("hotelAdults", legacy ? legacy[0] : 2, 1, 30));
  const children = Math.min(20, Math.max(0, Number(params.get("hotelChildren") ?? (legacy ? legacy[1] : 0)) || 0));
  return { adults, children, rooms };
}

/* Identifiants des hôtels réellement réservables pour la recherche en cours (null = pas de recherche datée). */
let hotelAvailability = null;
async function loadHotelAvailability(params) {
  hotelAvailability = null;
  const arrival = params.get("hotelArrival"), departure = params.get("hotelDeparture");
  if (!arrival || !departure || departure <= arrival) return;
  const { adults, children, rooms } = hotelGuestsFrom(params);
  const query = new URLSearchParams({ types: "HOTEL", startAt: `${arrival}T14:00:00`, endAt: `${departure}T12:00:00`,
    adults, children, rooms, size: 100, page: 0 });
  try {
    const response = await fetch(`${apiBase()}/api/offers/search?${query}`, { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const payload = await response.json();
    hotelAvailability = new Set((payload.content || []).map(o => String(o.id)));
  } catch { hotelAvailability = null; }
}

/** Noms de tous les types de chambre actifs du catalogue (filtre « Type de chambre »). */
function hotelRoomNames() {
  return [...new Set(data.filter(o => o.type === "Hôtels & Riads")
    .flatMap(o => (o.roomTypes || []).filter(rt => rt.active !== false).map(rt => rt.name))
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
}

/* Location de voiture : voitures réellement libres (flotte, locations déduites) et devis pour la recherche en cours. */
let carAvailability = null;
const carQuotes = new Map();
/** Dates de prise en charge / restitution de la recherche voiture (ISO local) ou null. */
function carSearchRange(params) {
  const a = params.get("pickupDate"), b = params.get("returnDate");
  if (!a || !b) return null;
  const from = `${a}T${params.get("pickupTime") || "10:00"}:00`, to = `${b}T${params.get("returnTime") || "10:00"}:00`;
  return to > from ? { from, to } : null;
}
async function loadCarAvailability(params) {
  carAvailability = null; carQuotes.clear();
  const range = carSearchRange(params);
  if (!range) return;
  const query = new URLSearchParams({ types: "CAR", startAt: range.from, endAt: range.to, size: 100, page: 0 });
  try {
    const response = await fetch(`${apiBase()}/api/offers/search?${query}`, { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const ids = ((await response.json()).content || []).map((o) => String(o.id));
    carAvailability = new Set(ids);
    const dropoff = params.get("dropoff") || "", pickup = params.get("pickup") || "";
    await Promise.all(ids.map(async (id) => {
      const q = new URLSearchParams({ pickupAt: range.from, returnAt: range.to, pickup, dropoff });
      try { const r = await fetch(`${apiBase()}/api/offers/${id}/car-quote?${q}`); if (r.ok) carQuotes.set(id, await r.json()); } catch { /* devis facultatif */ }
    }));
  } catch { carAvailability = null; }
}
/* Transferts : courses réellement possibles (flotte, horaires, passagers) et devis pour la recherche en cours. */
let taxiAvailability = null;
const taxiQuotes = new Map();
function taxiSearchCriteria(params) {
  const dep = params.get("taxiDeparture");
  if (!dep) return null;
  const round = params.get("taxiTrip") === "round" && params.get("taxiReturn");
  return { departureAt: dep.length === 16 ? dep + ":00" : dep, returnAt: round ? (params.get("taxiReturn").length === 16 ? params.get("taxiReturn") + ":00" : params.get("taxiReturn")) : "", passengers: Math.max(1, Number(params.get("taxiPassengers")) || 1) };
}
async function loadTaxiAvailability(params) {
  taxiAvailability = null; taxiQuotes.clear();
  const c = taxiSearchCriteria(params);
  if (!c) return;
  const query = new URLSearchParams({ types: "TAXI_TRANSFER", startAt: c.departureAt, passengers: c.passengers, size: 100, page: 0 });
  if (c.returnAt) query.set("endAt", c.returnAt);
  try {
    const response = await fetch(`${apiBase()}/api/offers/search?${query}`, { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const ids = ((await response.json()).content || []).map((o) => String(o.id));
    taxiAvailability = new Set(ids);
    await Promise.all(ids.map(async (id) => {
      const q = new URLSearchParams({ departureAt: c.departureAt, passengers: c.passengers });
      if (c.returnAt) q.set("returnAt", c.returnAt);
      try { const r = await fetch(`${apiBase()}/api/offers/${id}/taxi-quote?${q}`); if (r.ok) taxiQuotes.set(id, await r.json()); } catch { /* devis facultatif */ }
    }));
  } catch { taxiAvailability = null; }
}
/** Départs à venir d'une excursion (le jour demandé s'il y en a un), avec assez de places pour le groupe recherché. */
function excursionDepartures(offer, day) {
  const guests = Math.max(1, Number(new URLSearchParams(location.search).get("excursionGuests")) || 1);
  const now = new Date();
  return (offer.availabilities || [])
    .filter((a) => new Date(a.startAt) > now && Number(a.capacity) >= guests && (!day || a.startAt.slice(0, 10) === day.slice(0, 10)))
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
}
const DIFFICULTY = { FACILE: "Facile", MODERE: "Modéré", DIFFICILE: "Difficile" };
const departureLabel = (iso) => new Date(iso).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const durationLabel = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + String(m % 60).padStart(2, "0") : ""}` : `${m} min`);

const CAR_CATEGORIES = { CITADINE: "Citadine", COMPACTE: "Compacte", BERLINE: "Berline", SUV: "SUV", "4X4": "4x4", MONOSPACE: "Monospace", UTILITAIRE: "Utilitaire", LUXE: "Luxe" };
const CAR_FUELS = { ESSENCE: "Essence", DIESEL: "Diesel", HYBRIDE: "Hybride", ELECTRIQUE: "Électrique" };
/** Jours facturés d'une location : toute journée de 24 h commencée est due. */
function rentalDays(from, to) {
  const ms = new Date(to) - new Date(from);
  return ms > 0 ? Math.max(1, Math.ceil(ms / 86400000)) : 0;
}

function availableFor(offer, start, end) {
  if (offer.type === "Hôtels & Riads" && hotelAvailability) return hotelAvailability.has(String(offer.id));
  if (offer.type === "Location de voiture" && carAvailability) return carAvailability.has(String(offer.id));
  if (offer.type === "Taxi/Transferts" && taxiAvailability) return taxiAvailability.has(String(offer.id));
  if (offer.type === "Excursions") return excursionDepartures(offer, start).length > 0;
  if (offer.type === "Hôtels & Riads") {
    const rts = (offer.roomTypes && offer.roomTypes.length) ? offer.roomTypes : [{ availabilities: offer.availabilities, active: true }];
    const activeRts = rts.filter(r => r.active !== false);
    if (!activeRts.length) return false;
    if (!start) {
      const now = new Date();
      return activeRts.some(rt => (rt.availabilities || []).some(p => new Date(p.endAt) > now && (p.capacity == null || p.capacity > 0)));
    }
    const checkIn = new Date(start.includes("T") ? start.slice(0, 10) : start);
    const checkOut = end ? new Date(end.includes("T") ? end.slice(0, 10) : end) : new Date(checkIn.getTime() + 86400000);
    if (checkOut <= checkIn) return false;
    const nights = Math.round((checkOut - checkIn) / 86400000);
    if (nights < 1) return false;

    return activeRts.some(rt => {
      const avs = rt.availabilities || [];
      for (let i = 0; i < nights; i++) {
        const cur = new Date(checkIn.getTime() + i * 86400000).toISOString().slice(0, 10);
        const match = avs.find(p => p.startAt.slice(0, 10) <= cur && p.endAt.slice(0, 10) > cur && (p.capacity == null || p.capacity > 0));
        if (!match) return false;
      }
      return true;
    });
  }
  if (!start) return offer.availabilities.some(p => new Date(p.endAt) > new Date());
  if (offer.type === "Vols") {
    const coversDay = day => offer.availabilities.some(p => p.startAt.slice(0,10) <= day && p.endAt.slice(0,10) >= day && p.capacity > 0);
    return coversDay(start) && (!end || end === start || coversDay(end));
  }
  const from = new Date(start.includes("T") ? start : `${start}T00:00:00`);
  const effectiveEnd = end || start;
  const until = new Date(effectiveEnd.includes("T") ? effectiveEnd : `${effectiveEnd}T23:59:59`);
  return offer.availabilities.some(p => from >= new Date(p.startAt) && until <= new Date(p.endAt) && p.capacity > 0);
}

async function loadPublicOffers() {
  try {
    const lang = typeof I18n !== "undefined" ? I18n.lang : "fr";
    const response = await fetch(`${apiBase()}/api/offers/search?page=0&size=100&sort=recent&lang=${encodeURIComponent(lang)}`, {
      headers: { Accept: "application/json", "Accept-Language": lang },
    });
    if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
    const payload = await response.json();
    data = (payload.content || []).map((offer, idx) => {
      const norm = normalizeOffer(offer);
      norm._originalIndex = idx;
      return norm;
    });
  } catch (error) {
    data = [];
    offersLoadError = "Impossible de charger les offres. Vérifiez que le backend est démarré sur le port 8080.";
    console.error("Chargement du catalogue impossible", error);
  }
}

async function searchPlaces(query) {
  if (typeof window !== "undefined" && window.GeocodingClient) {
    try {
      return await window.GeocodingClient.search(query);
    } catch (e) {
      console.warn("GeocodingClient error, fallback:", e);
    }
  }
  const response = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=7&language=fr&format=json`,
  );
  if (!response.ok) throw new Error("Le service de recherche des villes est indisponible.");
  return (await response.json()).results || [];
}

function bindPlaceApiInputs(scope) {
  const names = ["hotelDestination", "from", "to", "pickup", "dropoff", "taxiFrom", "taxiTo", "excursionDestination"];
  scope.querySelectorAll(names.map((name) => `[name="${name}"]`).join(",")).forEach((input, index) => {
    const listId = `place-api-${input.name}-${index}`;
    let list = document.getElementById(listId);
    if (!list) {
      list = document.createElement("datalist");
      list.id = listId;
      input.after(list);
    }
    input.setAttribute("list", listId);
    input.setAttribute("autocomplete", "off");
    let timer;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      const query = input.value.trim();
      if (query.length < 2) return;
      timer = setTimeout(async () => {
        try {
          const places = await searchPlaces(query);
          list.innerHTML = places.map((place) =>
            `<option value="${esc(place.name)}">${esc([place.admin1, place.country].filter(Boolean).join(", "))}</option>`,
          ).join("");
        } catch {
          list.innerHTML = "";
        }
      }, 300);
    });
  });
}
const curCode = () => (typeof AtlasCurrency !== "undefined" ? AtlasCurrency.currency : (localStorage.getItem("atlas-cur") || "MAD"));
const money = (n) => {
  if (typeof AtlasCurrency !== "undefined") {
    return AtlasCurrency.formatPrice(n, curCode());
  }
  return (Number(n) || 0) + " MAD";
};
const icon = (name) => AtlasIcons.html(name, "ico");
const nav = AtlasCatalog.NAV;
const navUrl = (text) => `${root}catalogue.html?type=${encodeURIComponent(text)}`;
const packsUrl = () => `${root}catalogue.html?type=Packs`;
// Lien vers le catalogue complet (sans filtre de type) ; actif sur la page catalogue quand aucun type n'est choisi.
const allOffersLink = (active) => `<a class="${!active && document.body.dataset.page === "catalogue" ? "active" : ""}" href="${root}catalogue.html">${icon("grid")}Toutes les offres</a>`;

const ROLE_LABELS = { CLIENT: "Mon espace", SUPPLIER: "Espace fournisseur", AGENT: "Espace agent", ADMIN: "Administration" };
const loggedUser = () => (typeof Auth !== "undefined" && Auth.isLoggedIn() ? Auth.getUser() : null);
const cartUrl = () => `${root}client/index.html?page=panier`;

/** Lien de connexion qui ramène ensuite à la page consultée (pages publiques uniquement). */
function loginUrl() {
  const here = location.pathname.split("/").pop() + location.search;
  return /^[\w-]+\.html/.test(here) && !/^connexion\.html/.test(here) ? `${root}connexion.html?redirect=${encodeURIComponent(here)}` : `${root}connexion.html`;
}
/** Description de la page pour les moteurs de recherche et le partage. */
function setMetaDescription(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return;
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
  meta.content = clean.length > 158 ? clean.slice(0, 155).replace(/\s+\S*$/, "") + "…" : clean;
}
function accountLinks() {
  const user = loggedUser();
  const loginText = typeof I18n !== "undefined" ? I18n.t("nav.user.login") : "Se connecter";
  const logoutText = typeof I18n !== "undefined" ? I18n.t("nav.user.logout") : "Déconnexion";
  const mySpaceText = typeof I18n !== "undefined" ? I18n.t("nav.user.mySpace") : "Mon espace";
  if (!user) return `<a class="client-link" href="${loginUrl()}">${loginText}</a>`;
  const roleLabel = (ROLE_LABELS[user.role] && typeof I18n !== "undefined" && user.role === "CLIENT") ? mySpaceText : (ROLE_LABELS[user.role] || mySpaceText);
  return `<a class="client-link" href="${Auth.homeUrl(user.role)}">${roleLabel}</a><a href="#" id="logout-link">${logoutText}</a>`;
}
function footerAccountLink() {
  const user = loggedUser();
  const loginText = typeof I18n !== "undefined" ? I18n.t("nav.user.login") : "Se connecter";
  const mySpaceText = typeof I18n !== "undefined" ? I18n.t("nav.user.mySpace") : "Mon espace";
  return user ? `<a href="${Auth.homeUrl(user.role)}">${(ROLE_LABELS[user.role] && typeof I18n !== "undefined" && user.role === "CLIENT") ? mySpaceText : (ROLE_LABELS[user.role] || mySpaceText)}</a>` : `<a href="${loginUrl()}">${loginText}</a>`;
}

function header(active = "") {
  const i18nControls = `<div class="av-i18n-controls">${typeof AtlasCurrency !== "undefined" ? AtlasCurrency.renderCurrencySwitcher() : ""}</div>`;
  const cartLabel = typeof I18n !== "undefined" ? I18n.t("nav.user.cart") : "Panier";
  // Le panier est réservé aux comptes CLIENT (l'API /api/cart l'impose) : invisible pour les invités et les autres rôles.
  const cartLink = loggedUser()?.role === "CLIENT"
    ? `<a class="cart-link" href="${cartUrl()}">${icon("cart")} ${cartLabel} <span class="cart-count" id="cart-count">0</span></a>`
    : "";
  return `<header><div class="topbar"><div class="container"><a class="brand" href="${root}accueil.html"><img src="${root}images/logo.png" alt="Atlas Voyage" class="brand-logo"></a><div class="top-actions">${i18nControls}${cartLink}${accountLinks()}</div></div></div><nav class="main-nav"><div class="container">${allOffersLink(active)}${nav.map(([text, i]) => `<a class="${active === text ? "active" : ""}" href="${navUrl(text)}">${icon(i)}${text}</a>`).join("")}<a class="${active === "Packs" ? "active" : ""}" href="${packsUrl()}">${icon("gift")}Packs</a></div></nav></header>`;
}
function footer() {
  const user = loggedUser();
  const space = user ? Auth.homeUrl(user.role) : loginUrl();
  const clientPage = (page) => { const u = new URL(space, location.href); u.searchParams.set("page", page); return u.href; };
  const clientLinks = !user || user.role === "CLIENT"
    ? `<li><a href="${user ? clientPage("reservations") : loginUrl()}">Mes réservations</a></li><li><a href="${root}panier.html">Mon panier</a></li><li><a href="${user ? clientPage("tickets") : loginUrl()}">Assistance et tickets</a></li>`
    : "";
  return `<footer><div class="container"><div class="footer-grid">
    <div class="footer-about"><a class="brand" href="${root}accueil.html"><img src="${root}images/logo.png" alt="Atlas Voyage" class="brand-logo"></a><p>Hôtels et riads, vols, voitures, transferts et excursions : votre voyage au Maroc, réservé en quelques clics.</p></div>
    <nav class="footer-col" aria-label="Explorer"><h2>Explorer</h2><ul>${nav.map(([t]) => `<li><a href="${navUrl(t)}">${t}</a></li>`).join("")}<li><a href="${packsUrl()}">Packs</a></li></ul></nav>
    <nav class="footer-col" aria-label="Votre compte"><h2>Votre compte</h2><ul><li>${footerAccountLink()}</li>${clientLinks}</ul></nav>
    <div class="footer-col"><h2>Réserver sereinement</h2><ul class="footer-facts"><li>Prix TTC en dirhams (MAD)</li><li>Annulation gratuite selon les conditions de chaque offre</li><li>Paiement en ligne sécurisé ou à l’arrivée quand l’offre le permet</li></ul></div>
  </div><p class="copyright">© ${new Date().getFullYear()} Atlas Voyage — Le Maroc, à votre manière.</p></div></footer>`;
}
function searchBar() {
  const p = new URLSearchParams(location.search);
  let dates = JSON.parse(sessionStorage.getItem("atlas-search") || "{}");
  const dateValue = (v) => v || "";
  const city = p.get("ville") || dates.ville || "";
  const t = (k, def) => (typeof I18n !== "undefined" ? I18n.t(k) : def);
  return `<form class="search-bar" action="${root}catalogue.html" method="GET"><input type="hidden" name="search" value="1"><div class="search-field ville city-api-field">${icon("pin")}<div><label for="ville">${t("home.search.city", "Ville")}</label><input id="ville" name="ville" value="${esc(city)}" placeholder="${t("home.search.cityPlaceholder", "Rechercher une ville...")}" autocomplete="off"><input id="ville-lat" name="villeLat" type="hidden" value="${esc(dates.villeLat || "")}"><input id="ville-lon" name="villeLon" type="hidden" value="${esc(dates.villeLon || "")}"><div id="city-api-suggestions" class="city-api-suggestions" hidden></div></div></div><div class="search-field">${icon("calendar")}<div><label for="depart">${t("home.search.departure", "Date de départ")}</label><input id="depart" name="depart" type="date" value="${esc(dateValue(p.get("depart") || dates.depart))}"></div></div><div class="search-field">${icon("calendar")}<div><label for="retour">${t("home.search.return", "Date de retour")}</label><input id="retour" name="retour" type="date" value="${esc(dateValue(p.get("retour") || dates.retour))}"></div></div><div class="search-field">${icon("users")}<div><label for="voyageurs">${t("home.search.travelers", "Voyageurs")}</label><select id="voyageurs" name="voyageurs">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${Number(p.get("voyageurs") || dates.voyageurs || 2) === n ? "selected" : ""}>${typeof I18n !== "undefined" ? I18n.plural("common.plurals.travelers", n) : `${n} voyageur${n > 1 ? "s" : ""}`}</option>`).join("")}</select></div></div><button class="btn btn-yellow" type="submit">${icon("search")} ${t("home.search.button", "Rechercher")}</button></form>`;
}
function favHeart(offerId) {
  if (typeof Favorites === "undefined" || !Favorites.canFavorite()) return "";
  const isFav = Favorites.isFavorite(offerId);
  return `<button type="button" class="fav-heart-btn ${isFav ? "active" : ""}" data-fav-offer="${offerId}" aria-label="${isFav ? "Retirer des favoris" : "Ajouter aux favoris"}" onclick="event.preventDefault();event.stopPropagation();Favorites.toggle(${offerId})"><i class="av-icon fa-regular fa-heart av-fav-icon" style="font-size:17px" aria-hidden="true"></i></button>`;
}

function detailFavButton(offerId) {
  if (typeof Favorites === "undefined" || !Favorites.canFavorite()) return "";
  const isFav = Favorites.isFavorite(offerId);
  return `<button type="button" id="detail-fav-btn" class="detail-fav-btn ${isFav ? "active" : ""}" data-fav-offer="${offerId}" onclick="Favorites.toggle(${offerId})"><i class="av-icon fa-regular fa-heart av-fav-icon" style="font-size:17px" aria-hidden="true"></i><span>${isFav ? "Dans vos favoris" : "Ajouter aux favoris"}</span></button>`;
}

function card(d) {
  const ratingHtml = d.averageRating && d.averageRating > 0
    ? `<div class="av-stars-card" style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--av-color-accent);font-weight:600;margin-top:4px;">
         <i class="av-icon fa-solid fa-star text-amber-600" style="font-size:13px" aria-hidden="true"></i>
         <span>${d.averageRating.toFixed(1)}</span>
         <span style="color:var(--av-color-text-subtle);font-weight:400;">(${d.reviewCount || 0})</span>
       </div>`
    : '';

  const priceSuffix = d.type === "Hôtels & Riads" ? " / nuit" : "";
  return `<a class="dest-card" href="${root}offre.html?id=${encodeURIComponent(d.id)}">${favHeart(d.id)}<img src="${esc(d.img)}" alt="${esc(d.title)}" loading="lazy"><div class="dest-card-body"><h3>${esc(d.title)}</h3><p>${esc(d.city)}${d.district ? ` · ${esc(d.district)}` : ""}</p>${ratingHtml}<div class="price">À partir de <strong>${money(d.price)}${priceSuffix}</strong></div></div></a>`;
}

function homeOffersByCategory() {
  const categories = [
    ["Hôtels & Riads", "bed", "Séjours soigneusement sélectionnés"],
    ["Vols", "plane", "Rejoignez votre prochaine destination"],
    ["Location de voiture", "car", "Voyagez librement à votre rythme"],
    ["Taxi/Transferts", "taxi", "Des trajets simples et confortables"],
    ["Excursions", "compass", "Journées découverte avec guide local"],
  ];
  return `<div class="container"><div class="section-head home-offers-title"><div><h2>Offres disponibles</h2><p>Explorez nos offres par service.</p></div></div><div class="offer-category-list">${categories.map(([type, iconName, subtitle]) => {
    const offers = data.filter((offer) => offer.type === type).slice(0, 4);
    return `<section class="offer-category"><div class="offer-category-head"><div><span class="offer-category-icon">${icon(iconName)}</span><span><h3>${type}</h3><p>${subtitle}</p></span></div><a class="text-link" href="${navUrl(type)}">Voir toutes les offres →</a></div><div class="dest-grid">${offers.length ? offers.map(card).join("") : `<div class="empty-state"><h3>Aucune offre disponible</h3><p>De nouvelles offres seront bientôt publiées dans cette catégorie.</p></div>`}</div></section>`;
  }).join("")}</div></div>`;
}

/* ---- Packs (bundles) : vols et excursions à date fixe, prix par personne ---- */
async function fetchPacks() {
  const response = await fetch(`${apiBase()}/api/bundles?size=50`, { headers: { Accept: "application/json" } });
  if (!response.ok) return [];
  const payload = await response.json();
  // Le backend expose « buyable » = pack actif + toutes les prestations actives + au moins une place restante.
  // On garde la logique historique en secours pour les instances non encore mises à jour.
  return (Array.isArray(payload) ? payload : payload.content || []).filter((b) => b.buyable !== false && b.active !== false && b.offers?.length && b.offers.every((o) => o.active !== false) && b.stock > 0);
}
const PACK_TYPE = { FLIGHT: ["Vol", "plane"], EXCURSION: ["Excursion", "compass"] };
/** Date de départ d'un pack : celle du vol s'il y en a un, sinon le premier départ d'excursion. */
function packFirstDeparture(b) {
  const flight = b.offers.find((o) => o.type === "FLIGHT" && o.departureDateTime);
  if (flight) return flight.departureDateTime;
  const dates = b.offers.flatMap((o) => o.type === "FLIGHT" ? [o.departureDateTime] : (o.departures || []).filter((d) => d.remaining > 0).map((d) => d.startAt)).filter(Boolean).sort();
  return dates[0] || null;
}
function packCard(b) {
  const first = packFirstDeparture(b);
  return `<a class="pack-card" href="${root}offre.html?pack=${b.id}"><div class="pack-media"><img src="${esc(b.offers.find((o) => o.image)?.image || "images/accueil.jpg")}" alt="" loading="lazy">${b.discountPercentage ? `<span class="pack-badge">−${Number(b.discountPercentage)} %</span>` : ""}</div>
        <div class="pack-body"><h3>${esc(b.title)}</h3><p>${icon("pin")} ${esc((b.cities || []).join(" · "))}${first ? ` · dès le ${esc(new Date(first).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}` : ""}</p><ul>${b.offers.map((o) => `<li>${icon((PACK_TYPE[o.type] || [])[1] || "check")} ${esc(o.title)}</li>`).join("")}</ul>
        <div class="pack-price">${b.discountPercentage ? `<s>${money(b.sumPrice)}</s>` : ""}<strong>${money(b.finalPrice)}</strong><small>par adulte${b.childFinalPrice != null && b.childFinalPrice < b.finalPrice ? " · enfant " + money(b.childFinalPrice) : ""}</small></div>
        <span class="pack-more">Voir le pack ${icon("arrow")}</span></div></a>`;
}
async function loadHomePacks(after) {
  try {
    const packs = await fetchPacks();
    if (!packs.length) return;
    after.insertAdjacentHTML("afterend", `<section class="section packs-section" id="packs"><div class="container"><div class="section-head"><div><span class="eyebrow">PACKS ATLAS VOYAGE</span><h2>Nos packs à prix réduit</h2><p>Plusieurs prestations réservées en une fois, au meilleur prix.</p></div><a class="text-link" href="${packsUrl()}">Voir tous les packs →</a></div>
      <div class="packs-grid">${packs.slice(0, 3).map(packCard).join("")}</div></div></section>`);
  } catch { /* section facultative */ }
}
/** Page « Packs » : tous les packs disponibles, filtre par ville et tri. */
async function packsPage() {
  const p = new URLSearchParams(location.search);
  document.title = "Packs | Atlas Voyage";
  setMetaDescription("Packs Atlas Voyage : vol et excursions réunis en une seule réservation, à prix réduit.");
  document.getElementById("app").innerHTML = header("Packs") + `<main id="main-content"><div class="container"><div class="page-intro"><div class="breadcrumb"><a href="${root}accueil.html">Accueil</a> / <a href="${root}catalogue.html">Offres</a> / Packs</div><h1>Packs Atlas Voyage</h1><p>Vol et excursions réunis en une seule réservation, à prix réduit. La remise est offerte par Atlas Voyage.</p></div>
    <div class="packs-toolbar"><div class="packs-cities" id="packs-cities" role="group" aria-label="Filtrer par ville"></div><select id="packs-sort" aria-label="Trier les packs"><option value="discount">Trier : meilleure remise</option><option value="price-asc">Prix croissant</option><option value="price-desc">Prix décroissant</option><option value="date">Départ le plus proche</option></select></div>
    <h2 id="packs-count" class="packs-count" role="status" aria-live="polite">Chargement des packs…</h2><div class="packs-grid" id="packs-list"></div>
    <ul class="packs-how"><li>${icon("gift")}<span><strong>Une remise sur l’ensemble</strong> Le prix du pack est inférieur à la somme des prestations réservées séparément.</span></li><li>${icon("calendar")}<span><strong>Des dates fixes</strong> Le vol est daté ; vous choisissez le départ de l’excursion sur la fiche du pack.</span></li><li>${icon("wallet")}<span><strong>Un seul paiement</strong> Tout se règle en ligne, en une fois, au moment de la réservation.</span></li></ul></div></main>` + footer();
  const packs = await fetchPacks().catch(() => []);
  const cities = [...new Set(packs.flatMap((b) => b.cities || []))].sort((a, c) => a.localeCompare(c, "fr"));
  let city = cities.includes(p.get("ville")) ? p.get("ville") : "";
  const sortEl = document.getElementById("packs-sort");
  if ([...sortEl.options].some((o) => o.value === p.get("sort"))) sortEl.value = p.get("sort");
  const cityBox = document.getElementById("packs-cities");
  const renderCities = () => {
    cityBox.innerHTML = cities.length > 1 ? ["", ...cities].map((c) => `<button type="button" class="packs-city${c === city ? " active" : ""}" data-city="${esc(c)}" aria-pressed="${c === city}">${c ? esc(c) : "Toutes les villes"}</button>`).join("") : "";
  };
  const render = () => {
    const sort = sortEl.value;
    const list = packs.filter((b) => !city || (b.cities || []).includes(city));
    const first = (b) => packFirstDeparture(b) || "9999";
    list.sort((a, c) => sort === "price-asc" ? a.finalPrice - c.finalPrice : sort === "price-desc" ? c.finalPrice - a.finalPrice : sort === "date" ? first(a).localeCompare(first(c)) : (Number(c.discountPercentage) || 0) - (Number(a.discountPercentage) || 0) || a.finalPrice - c.finalPrice);
    document.getElementById("packs-count").textContent = list.length ? `${list.length} pack${list.length > 1 ? "s" : ""} disponible${list.length > 1 ? "s" : ""}${city ? " à " + city : ""}` : "";
    document.getElementById("packs-list").innerHTML = list.length ? list.map(packCard).join("")
      : `<div class="empty-state packs-empty"><h3>Aucun pack disponible ${city ? "à " + esc(city) : "pour le moment"}</h3><p>De nouveaux packs sont publiés régulièrement. En attendant, découvrez nos vols et nos excursions.</p><div class="packs-empty__actions"><a class="btn btn-blue" href="${navUrl("Vols")}">Voir les vols</a><a class="btn btn-outline" href="${navUrl("Excursions")}">Voir les excursions</a></div></div>`;
    const q = new URLSearchParams({ type: "Packs" });
    if (city) q.set("ville", city);
    if (sort !== "discount") q.set("sort", sort);
    history.replaceState(null, "", `${location.pathname}?${q}`);
  };
  cityBox.addEventListener("click", (e) => { const btn = e.target.closest("[data-city]"); if (!btn) return; city = btn.dataset.city; renderCities(); render(); });
  sortEl.addEventListener("change", render);
  renderCities(); render();
}
/** Fiche d'un pack : prestations, choix des départs d'excursion, participants et total. */
async function packDetail(id) {
  let b = null;
  try { const r = await fetch(`${apiBase()}/api/bundles/${id}`); if (r.ok) b = await r.json(); } catch {}
  if (!b || b.buyable === false || b.active === false) {
    const reason = b && b.unavailableReason ? b.unavailableReason : "Ce pack n’est plus proposé ou est complet.";
    document.getElementById("app").innerHTML = header("Packs") + `<main><div class="container"><div class="empty-state"><h2>${b ? "Pack indisponible" : "Pack introuvable"}</h2><p>${esc(reason)}</p><a class="btn btn-blue" href="${packsUrl()}">Voir les packs disponibles</a></div></div></main>` + footer();
    return;
  }
  document.title = b.title + " | Atlas Voyage";
  setMetaDescription(`${b.title} : ${(b.offers || []).map((o) => o.title).join(" + ")}. ${b.description || ""}`);
  const when = (iso) => iso ? new Date(iso).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const cabin = { ECONOMY: "Économique", PREMIUM_ECONOMY: "Économique premium", BUSINESS: "Affaires", FIRST: "Première" };
  const parts = b.offers.map((o) => o.type === "FLIGHT"
    ? `<div class="pack-part"><span class="pack-part__type">${icon("plane")} Vol</span><h3>${esc(o.title)}</h3><p>${esc(o.route || "")} · ${cabin[o.cabinClass] || ""}</p><p><strong>Départ ${when(o.departureDateTime)}</strong>${o.roundTrip && o.returnDepartureDateTime ? ` · retour ${when(o.returnDepartureDateTime)}` : ""}</p><small>${o.stock} place${o.stock > 1 ? "s" : ""} restante${o.stock > 1 ? "s" : ""}</small></div>`
    : `<div class="pack-part"><span class="pack-part__type">${icon("compass")} Excursion</span><h3>${esc(o.title)}</h3><p>${esc(o.cityName || "")}${o.durationHours ? " · " + o.durationHours + " h" : ""}</p>
      <label>Départ<select data-pack-departure="${o.id}">${(o.departures || []).map((d) => `<option value="${esc(d.startAt.slice(0, 16))}" data-left="${d.remaining}">${esc(when(d.startAt))} · ${d.remaining} place${d.remaining > 1 ? "s" : ""}</option>`).join("") || '<option value="">Aucun départ</option>'}</select></label></div>`).join("");
  document.getElementById("app").innerHTML = header("Packs") + `<main id="main-content"><div class="container"><div class="page-intro"><div class="breadcrumb"><a href="${root}accueil.html">Accueil</a> / <a href="${packsUrl()}">Packs</a> / ${esc(b.title)}</div><h1>${esc(b.title)}</h1><p>${icon("pin")} ${esc((b.cities || []).join(" · "))}</p></div>
    <div class="detail-grid"><div><div class="detail-copy"><p>${esc(b.description || "")}</p><h2>Ce pack comprend</h2><div class="pack-parts">${parts}</div>
      <h2>Bon à savoir</h2><ul class="car-conditions"><li>${icon("users")} Prix par personne remisé : adulte ${money(b.finalPrice)}${b.childFinalPrice != null && b.childFinalPrice !== b.finalPrice ? `, enfant (2 à 11 ans) ${money(b.childFinalPrice)}` : ""}.</li><li>${icon("wallet")} Un pack se règle en ligne au moment de la réservation.</li><li>${icon("check")} Annulation selon les conditions de chaque prestation.</li></ul></div></div>
    <aside class="panel booking-box"><p style="margin:4px 0">Prix par personne</p><div class="result-price">${money(b.finalPrice)}</div>${b.discountPercentage ? `<p class="price-note"><s>${money(b.sumPrice)}</s> · remise de ${Number(b.discountPercentage)} %</p>` : ""}
      <div id="pack-quote" class="car-quote"></div><div class="exc-party"><label>Adultes <small>12 ans et +</small><input id="pack-people" type="number" min="1" max="30" value="1"></label><label>Enfants <small>2 à 11 ans</small><input id="pack-children" type="number" min="0" max="29" value="0"></label></div>
      <button class="btn btn-outline" id="pack-cart">${icon("cart")} Ajouter au panier</button><button class="btn btn-yellow" id="pack-book">Réserver maintenant ${icon("arrow")}</button></aside></div></div></main>` + footer();
  const people = document.getElementById("pack-people"), kids = document.getElementById("pack-children");
  const childPrice = b.childFinalPrice != null ? b.childFinalPrice : b.finalPrice;
  let problem = null;
  const refresh = () => {
    const adults = Math.max(1, Number(people.value) || 1), children = Math.max(0, Number(kids.value) || 0), n = adults + children;
    const flightLeft = Math.min(...b.offers.filter((o) => o.type === "FLIGHT").map((o) => o.stock), 999);
    const excLeft = Math.min(...[...document.querySelectorAll("[data-pack-departure]")].map((s) => Number(s.selectedOptions[0]?.dataset.left || 0)), 999);
    const left = Math.min(flightLeft, excLeft);
    problem = [...document.querySelectorAll("[data-pack-departure]")].some((s) => !s.value) ? "Une excursion du pack n’a aucun départ disponible." : n > left ? `Plus que ${left} place${left > 1 ? "s" : ""} pour ce pack.` : null;
    const total = adults * b.finalPrice + children * childPrice;
    document.getElementById("pack-quote").innerHTML = `<div class="car-quote__line"><span>${adults} adulte${adults > 1 ? "s" : ""} × ${money(b.finalPrice)}</span><strong>${money(adults * b.finalPrice)}</strong></div>${children ? `<div class="car-quote__line"><span>${children} enfant${children > 1 ? "s" : ""} × ${money(childPrice)}</span><strong>${money(children * childPrice)}</strong></div>` : ""}<div class="car-quote__total"><span>Total</span><strong>${money(total)}</strong></div>${problem ? `<p class="car-quote__problem">${esc(problem)}</p>` : ""}`;
    ["pack-cart", "pack-book"].forEach((x) => { document.getElementById(x).disabled = !!problem; });
  };
  people.addEventListener("input", refresh); kids.addEventListener("input", refresh);
  document.querySelectorAll("[data-pack-departure]").forEach((s) => s.addEventListener("change", refresh));
  refresh();
  const criteria = () => {
    const adults = Math.max(1, Number(people.value) || 1), children = Math.max(0, Number(kids.value) || 0), n = adults + children, offers = {};
    b.offers.forEach((o) => {
      if (o.type === "FLIGHT") offers[o.id] = { startDate: String(o.departureDateTime).slice(0, 10), endDate: o.roundTrip && o.returnDepartureDateTime ? String(o.returnDepartureDateTime).slice(0, 10) : undefined, trip: o.roundTrip ? "round" : "oneway", cabinClass: o.cabinClass, adults, children, passengers: n, travelers: n };
      else offers[o.id] = { startDate: document.querySelector(`[data-pack-departure="${o.id}"]`).value, adults, children, participants: n, travelers: n };
    });
    return { adults, children, participants: n, travelers: n, offers };
  };
  const go = async (checkout) => {
    if (problem) { toast(problem); return; }
    const user = loggedUser();
    if (!user) { location.href = `${root}connexion.html?redirect=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`; return; }
    const n = Math.max(1, Number(people.value) || 1) + Math.max(0, Number(kids.value) || 0);
    if (isStaffUser() && counterClient()) { try { await counterBook({ id: b.id, title: b.title, bundle: true }, criteria(), { quantity: n }); } catch (e) { toast(e.message); } return; }
    if (user.role !== "CLIENT") { toast("Seuls les comptes clients peuvent réserver."); return; }
    try {
      const response = await fetch(`${apiBase()}/api/cart/items`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${Auth.getToken()}` }, body: JSON.stringify({ bundleId: b.id, quantity: n, travelCriteria: JSON.stringify(criteria()) }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Impossible d’ajouter ce pack.");
      await refreshCart(); toast("Pack ajouté à votre panier");
      if (checkout) location.href = cartUrl();
    } catch (e) { toast(e.message); }
  };
  document.getElementById("pack-cart").onclick = () => go(false);
  document.getElementById("pack-book").onclick = () => go(true);
}

function home() {
  document.getElementById("app").innerHTML =
    header("") +
    `<main id="main-content"><section class="hero"><div class="container"><div class="eyebrow">L’ÉVASION COMMENCE ICI</div><h1>Le Maroc vous attend.<br>Vivez-le pleinement.</h1><p>Des ruelles bleues aux dunes dorées, trouvez le voyage qui vous ressemble avec Atlas Voyage.</p></div></section><div class="container search-wrap">${searchBar()}</div><div class="container"><div class="quick-row">${nav.map(([t, i]) => `<a class="quick" href="${navUrl(t)}"><span class="quick-ico">${icon(i)}</span><span>${t}</span></a>`).join("")}<a class="quick quick--packs" href="${packsUrl()}"><span class="quick-ico">${icon("gift")}</span><span>Packs</span></a></div></div><section class="section"><div class="container"><div class="section-head"><div><h2>Offres disponibles</h2><p>Des offres réelles, actives et disponibles.</p></div><a class="text-link" href="${root}catalogue.html">Explorer toutes les offres →</a></div><div class="dest-grid">${data.length ? data.slice(0, 4).map(card).join("") : `<div class="empty-state"><h3>Aucune offre disponible</h3><p>${esc(offersLoadError || "De nouvelles offres seront bientôt publiées.")}</p></div>`}</div></div></section></main>` +
    footer();
    const homeMain = document.querySelector("main");
    const searchWrap = homeMain.querySelector(".search-wrap");
    const dynamicContent = document.createElement("div");
    dynamicContent.id = "home-dynamic-content";
    while (searchWrap.nextSibling) dynamicContent.appendChild(searchWrap.nextSibling);
    searchWrap.remove();
    homeMain.appendChild(dynamicContent);
    const offersSection = dynamicContent.querySelector(".section");
    if (offersSection) offersSection.innerHTML = homeOffersByCategory();
    if (offersSection) loadHomePacks(offersSection);

    // Carrousel pour la section Hero avec animation fluide (Crossfade)
  const hero = document.querySelector(".hero");
  if (hero) {
    const bgImages = [
      "images/chefchaouen.jpg",
      "images/marrakech.jpg",
      "images/fes.jpg",
      "images/essaouira.jpg"
    ];
    
    // Prchargement
    bgImages.forEach(img => { (new Image()).src = root + img; });

    // Cration de 2 calques superposs pour le fondu enchan
    const layer1 = document.createElement("div");
    const layer2 = document.createElement("div");
    layer1.className = "hero-bg";
    layer2.className = "hero-bg";
    
    layer1.style.backgroundImage = "url('" + root + bgImages[0] + "')";
    layer1.style.opacity = "1";
    
    layer2.style.backgroundImage = "url('" + root + bgImages[1] + "')";
    layer2.style.opacity = "0";

    // On retire le fond statique et on injecte les calques
    hero.style.background = "none";
    hero.prepend(layer2);
    hero.prepend(layer1);

    let currentBg = 0;
    let activeLayer = 1;

    setInterval(() => {
      currentBg = (currentBg + 1) % bgImages.length;
      
      if (activeLayer === 1) {
        layer2.style.backgroundImage = "url('" + root + bgImages[currentBg] + "')";
        layer2.style.opacity = "1";
        layer1.style.opacity = "0";
        activeLayer = 2;
      } else {
        layer1.style.backgroundImage = "url('" + root + bgImages[currentBg] + "')";
        layer1.style.opacity = "1";
        layer2.style.opacity = "0";
        activeLayer = 1;
      }
    }, 4500);
  }
}

function renderHomeHotelResults(params) {
  const target = document.getElementById("home-dynamic-content");
  if (!target) return;
  const destination = (params.get("ville") || "").trim();
  const normalizedDestination = destination.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const hotels = data.filter((offer) => {
    if (offer.type !== "Hôtels & Riads") return false;
    if (!normalizedDestination) return true;
    const searchable = `${offer.city} ${offer.title} ${offer.district}`
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return searchable.includes(normalizedDestination);
  });
  const travelers = Number(params.get("voyageurs") || 2);
  target.innerHTML = `<section class="section home-hotel-results"><div class="container"><div class="section-head"><div><span class="eyebrow">HÔTELS & RIADS</span><h2>${hotels.length} hébergement${hotels.length !== 1 ? "s" : ""} trouvé${hotels.length !== 1 ? "s" : ""}${destination ? ` à ${esc(destination)}` : ""}</h2><p>${esc(params.get("depart") || "Dates flexibles")} · ${travelers} voyageur${travelers > 1 ? "s" : ""}</p></div><button id="reset-hotel-search" class="btn btn-light" type="button">Réinitialiser</button></div><div class="home-result-list">${hotels.length ? hotels.map(resultCard).join("") : `<div class="empty-state"><h3>Aucun hôtel ou riad trouvé</h3><p>Essayez une autre ville ou modifiez vos critères de recherche.</p></div>`}</div></div></section>`;
  document.getElementById("reset-hotel-search").onclick = () => {
    location.href = `${root}accueil.html`;
  };
  target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function bindSearch() {
  const f = document.querySelector(".search-bar");
  if (!f) return;
  const cityInput = f.querySelector("#ville");
  const latitude = f.querySelector("#ville-lat");
  const longitude = f.querySelector("#ville-lon");
  const suggestions = f.querySelector("#city-api-suggestions");
  let cityTimer;
  let cityResults = [];

  cityInput.addEventListener("input", () => {
    clearTimeout(cityTimer);
    latitude.value = "";
    longitude.value = "";
    const query = cityInput.value.trim();
    if (query.length < 2) {
      suggestions.hidden = true;
      return;
    }
    cityTimer = setTimeout(async () => {
      suggestions.hidden = false;
      suggestions.innerHTML = '<div class="city-api-message">Recherche…</div>';
      try {
        cityResults = await searchPlaces(query);
        suggestions.innerHTML = cityResults.length
          ? cityResults.map((city, index) => `<button type="button" data-city-index="${index}"><strong>${esc(city.name)}</strong><span>${esc([city.admin1, city.country].filter(Boolean).join(", "))}</span></button>`).join("")
          : '<div class="city-api-message">Aucune ville trouvée.</div>';
      } catch (error) {
        suggestions.innerHTML = `<div class="city-api-message error">${esc(error.message)}</div>`;
      }
    }, 350);
  });

  suggestions.addEventListener("click", (event) => {
    const choice = event.target.closest("[data-city-index]");
    if (!choice) return;
    const city = cityResults[Number(choice.dataset.cityIndex)];
    if (!city) return;
    cityInput.value = city.name;
    latitude.value = city.latitude;
    longitude.value = city.longitude;
    suggestions.hidden = true;
  });

  f.addEventListener("submit", (e) => {
    let depart = f.querySelector("#depart").value,
      retour = f.querySelector("#retour").value;
    if (cityInput.value.trim() && (!latitude.value || !longitude.value)) {
      e.preventDefault();
      toast("Sélectionnez une ville dans les suggestions de l’API.");
      return;
    }
    if (depart && retour && retour < depart) {
      e.preventDefault();
      toast("La date de retour doit suivre la date de départ.");
      return;
    }
    sessionStorage.setItem(
      "atlas-search",
      JSON.stringify(Object.fromEntries(new FormData(f))),
    );
    if (page === "home") {
      e.preventDefault();
      const params = new URLSearchParams(new FormData(f));
      history.replaceState({}, "", `${root}accueil.html?${params.toString()}`);
      renderHomeHotelResults(params);
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".city-api-field")) suggestions.hidden = true;
  });
}
/** Pages du catalogue : titre, sous-titre et tris propres à chaque type d'offre. */
const VERTICALS = {
  "Hôtels & Riads": { title: "Hôtels & riads", subtitle: "Riads authentiques et hôtels sélectionnés dans tout le Maroc.",
    sorts: [["relevant", "Pertinence"], ["price", "Prix par nuit croissant"], ["price_desc", "Prix par nuit décroissant"], ["rating_desc", "Mieux notés"], ["stars_desc", "Nombre d’étoiles"]] },
  "Vols": { title: "Vols", subtitle: "Comparez les horaires, les compagnies et les prix.",
    sorts: [["departure", "Départ le plus tôt"], ["price", "Prix croissant"], ["duration", "Durée la plus courte"]] },
  "Location de voiture": { title: "Location de voiture", subtitle: "Des véhicules récents, à prendre et rendre où vous voulez.",
    sorts: [["relevant", "Pertinence"], ["price", "Prix croissant"], ["price_desc", "Prix décroissant"], ["seats_desc", "Nombre de places"]] },
  "Taxi/Transferts": { title: "Taxis & transferts", subtitle: "Transferts privés entre aéroports, gares et hébergements.",
    sorts: [["relevant", "Pertinence"], ["price", "Prix croissant"], ["price_desc", "Prix décroissant"]] },
  "Excursions": { title: "Excursions & activités", subtitle: "Visites guidées et expériences locales sélectionnées.",
    sorts: [["relevant", "Pertinence"], ["price", "Prix croissant"], ["duration", "Durée la plus courte"], ["rating_desc", "Mieux notées"]] },
};
const ALL_SORTS = [["relevant", "Pertinence"], ["price", "Prix croissant"], ["price_desc", "Prix décroissant"], ["rating_desc", "Mieux notés"]];
/** Unité de facturation : hôtel par nuit et chambre, vol par passager, excursion par personne, voiture et transfert par réservation. */
const PRICE_UNIT = { "Hôtels & Riads": "/ nuit", "Vols": "par passager", "Location de voiture": "par jour", "Taxi/Transferts": "par véhicule, trajet simple", "Excursions": "par personne" };
const hhmm = (v) => (v && v.length >= 16 ? v.slice(11, 16) : "");
const dayLabel = (v) => (v ? new Date(v.slice(0, 10) + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "");
function flightMinutes(d) {
  if (!d.departureDateTime || !d.arrivalDateTime) return Infinity;
  return Math.round((new Date(d.arrivalDateTime) - new Date(d.departureDateTime)) / 60000);
}
const durationText = (min) => (Number.isFinite(min) && min > 0 ? `${Math.floor(min / 60) ? Math.floor(min / 60) + " h " : ""}${String(min % 60).padStart(Math.floor(min / 60) ? 2 : 1, "0")} min` : "");
/** Informations clés d'une offre selon son type (affichées sous le titre de la carte). */
function resultFacts(d) {
  const chip = (text, ico) => `<span class="fact">${ico ? icon(ico) : ""}${esc(text)}</span>`;
  if (d.type === "Vols") {
    const leg = (dep, arr, a, b) => `<div class="flight-leg"><strong>${hhmm(dep) || "--:--"}</strong><span>${esc(a || "")}</span><i aria-hidden="true">→</i><strong>${hhmm(arr) || "--:--"}</strong><span>${esc(b || "")}</span><small>${dayLabel(dep)}</small></div>`;
    return `<div class="result-facts result-facts--flight">${leg(d.departureDateTime, d.arrivalDateTime, d.departureAirport, d.arrivalAirport)}${d.roundTrip ? leg(d.returnDepartureDateTime, d.returnArrivalDateTime, d.arrivalAirport, d.departureAirport) : ""}
      <div class="facts-line">${[d.airline && chip(d.airline + (d.flightNumber ? " · " + d.flightNumber : ""), "plane"), durationText(flightMinutes(d)) && chip(durationText(flightMinutes(d)), "clock"), chip(d.stops ? d.stops + " escale" + (d.stops > 1 ? "s" : "") : "Direct"), chip(d.roundTrip ? "Aller-retour" : "Aller simple"), chip(({ ECONOMY: "Économique", PREMIUM_ECONOMY: "Économique premium", BUSINESS: "Affaires", FIRST: "Première" })[d.cabinClass] || d.cabinClass), /soute/i.test(d.baggageAllowance) && chip("Bagage en soute inclus", "suitcase"), d.availableCapacity > 0 && d.availableCapacity <= 9 && `<span class="fact fact--warn">Plus que ${d.availableCapacity} place${d.availableCapacity > 1 ? "s" : ""}</span>`].filter(Boolean).join("")}</div></div>`;
  }
  if (d.type === "Location de voiture") {
    const q = carQuotes.get(String(d.id));
    return `<div class="result-facts"><div class="facts-line">${[d.category && chip(CAR_CATEGORIES[d.category] || d.category, "car"), d.transmission && chip(({ AUTOMATIC: "Automatique", MANUAL: "Manuelle" })[d.transmission] || d.transmission, "settings"), d.seats && chip(d.seats + " places", "users"), d.luggage != null && chip(d.luggage + " valise" + (d.luggage > 1 ? "s" : ""), "suitcase"), d.fuelType && chip(CAR_FUELS[d.fuelType] || d.fuelType), d.airConditioning && chip("Climatisation"), chip(d.mileageLimitKm ? d.mileageLimitKm + " km / jour inclus" : "Kilométrage illimité")].filter(Boolean).join("")}</div><div class="facts-line">${[d.pickupLocation && chip("Prise en charge : " + d.pickupLocation, "pin"), d.allowsDifferentDropoff && chip("Restitution dans une autre ville"), chip("Conducteur " + d.minimumDriverAge + "–" + d.maximumDriverAge + " ans", "user"), q && q.available > 0 && q.available <= 2 && `<span class="fact fact--warn">Plus que ${q.available} véhicule${q.available > 1 ? "s" : ""}</span>`].filter(Boolean).join("")}</div></div>`;
  }
  if (d.type === "Taxi/Transferts") {
    const q = taxiQuotes.get(String(d.id));
    return `<div class="result-facts"><div class="facts-line">${[(d.pickupLocation || d.dropoffLocation) && chip((d.pickupLocation || "?") + " → " + (d.dropoffLocation || d.city), "route"), d.vehicleType && chip(d.vehicleType, "taxi"), chip(d.maxPassengers + " passagers max", "users"), d.maxLuggage != null && chip(d.maxLuggage + " valise" + (d.maxLuggage > 1 ? "s" : ""), "suitcase"), chip("≈ " + durationLabel(d.tripMinutes), "clock"), d.waitingMinutes && chip(d.waitingMinutes + " min d’attente incluses")].filter(Boolean).join("")}</div>${q && q.vehicles > 1 ? `<div class="facts-line"><span class="fact fact--warn">${q.vehicles} véhicules nécessaires pour ${q.passengers} passagers</span></div>` : ""}</div>`;
  }
  if (d.type === "Excursions") {
    const day = new URLSearchParams(location.search).get("excursionDate") || "";
    const next = excursionDepartures(d, day)[0];
    return `<div class="result-facts"><div class="facts-line">${[d.durationHours && chip(d.durationHours + " h", "clock"), d.includesGuide && chip("Guide inclus", "user"), d.includesTransport && chip("Transport inclus", "bus"), d.difficulty && chip(DIFFICULTY[d.difficulty] || d.difficulty), d.guideLanguages && chip(d.guideLanguages)].filter(Boolean).join("")}</div><div class="facts-line">${next ? chip((day ? "Départ à " + next.startAt.slice(11, 16) : "Prochain départ : " + departureLabel(next.startAt)), "calendar") + (next.capacity <= 5 ? `<span class="fact fact--warn">Plus que ${next.capacity} place${next.capacity > 1 ? "s" : ""}</span>` : "") : ""}${d.childPrice != null && d.childPrice < d.price ? chip("Enfant " + money(d.childPrice)) : ""}</div></div>`;
  }
  if (d.type === "Hôtels & Riads") {
    const meals = [...new Set((d.roomTypes || []).filter((r) => r.active !== false).map((r) => r.mealPlan))].filter(Boolean);
    const mealLabel = { ROOM_ONLY: "Hébergement seul", BREAKFAST: "Petit-déjeuner inclus", BREAKFAST_INCLUDED: "Petit-déjeuner inclus", HALF_BOARD: "Demi-pension", FULL_BOARD: "Pension complète", ALL_INCLUSIVE: "Tout inclus" };
    const rooms = (d.roomTypes || []).filter((r) => r.active !== false).length;
    return `<div class="result-facts"><div class="facts-line">${[rooms && chip(rooms + " type" + (rooms > 1 ? "s" : "") + " de chambre", "bed"), meals.includes("BREAKFAST_INCLUDED") || meals.includes("BREAKFAST") ? chip(mealLabel.BREAKFAST_INCLUDED, "coffee") : meals[0] ? chip(mealLabel[meals[0]] || meals[0]) : ""].filter(Boolean).join("")}</div></div>`;
  }
  return "";
}
/** Estimation du séjour quand des dates d'hôtel sont recherchées (prix « dès », hors saison). */
function hotelStayEstimate(d) {
  if (d.type === "Excursions") {
    const guests = Number(new URLSearchParams(location.search).get("excursionGuests")) || 0;
    return guests > 1 ? `<small class="stay-estimate">${guests} participants : dès <strong>${money((d.childPrice != null ? Math.min(d.childPrice, d.price) : d.price) * guests)}</strong></small>` : "";
  }
  if (d.type === "Taxi/Transferts") {
    const q = taxiQuotes.get(String(d.id));
    if (!q || q.problem) return "";
    return `<small class="stay-estimate">${q.roundTrip ? "Aller-retour" : "Aller simple"}${q.vehicles > 1 ? " · " + q.vehicles + " véhicules" : ""} : <strong>${money(q.total)}</strong></small>`;
  }
  if (d.type === "Location de voiture") {
    const q = carQuotes.get(String(d.id));
    if (!q || q.problem) return "";
    return `<small class="stay-estimate">${q.days} jour${q.days > 1 ? "s" : ""} : <strong>${money(q.perVehicle)}</strong>${Number(q.oneWayFee) > 0 ? " (restitution incluse)" : ""}</small>`;
  }
  if (d.type !== "Hôtels & Riads") return "";
  const q = new URLSearchParams(location.search), a = q.get("hotelArrival"), b = q.get("hotelDeparture");
  if (!a || !b || b <= a) return "";
  const nights = Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
  const rooms = hotelGuestsFrom(q).rooms;
  return `<small class="stay-estimate">${nights} nuit${nights > 1 ? "s" : ""}${rooms > 1 ? " · " + rooms + " chambres" : ""} : dès <strong>${money(d.price * nights * rooms)}</strong></small>`;
}

function resultCard(d) {
  const criteria = new URLSearchParams(location.search);
  criteria.delete("id");
  const ratingHtml = d.averageRating && d.averageRating > 0
    ? `<div class="av-stars-card" style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--av-color-accent);font-weight:600;margin-top:4px;">
         <i class="av-icon fa-solid fa-star text-amber-600" style="font-size:13px" aria-hidden="true"></i>
         <span>${d.averageRating.toFixed(1)}</span>
         <span style="color:var(--av-color-text-subtle);font-weight:400;">(${d.reviewCount || 0})</span>
       </div>`
    : "";
  const catIcons = {
    "Hôtels & Riads": "bed",
    "Vols": "plane",
    "Location de voiture": "car",
    "Taxi/Transferts": "taxi",
    "Excursions": "compass",
  };
  const catIcon = catIcons[d.type] || "compass";
  const catBadge = `<span class="category-badge">${icon(catIcon)}<span>${esc(d.type)}</span></span>`;
  const payBadge = d.allowsPayOnArrival ? '<span class="badge">✓ Paiement à l’arrivée</span>' : "";

  const unit = PRICE_UNIT[d.type] || "";
  return `<article class="result-card" data-id="${encodeURIComponent(d.id)}"><div class="result-media">${favHeart(d.id)}<img src="${esc(d.img)}" alt="${esc(d.title)}" loading="lazy"></div><div class="result-main"><div class="result-badges">${catBadge}${payBadge}</div><h3>${esc(d.title)}</h3>${d.type === "Vols" ? "" : `<p>${icon("pin")} ${esc(d.city)}${d.district && ["Hôtels & Riads", "Location de voiture"].includes(d.type) && d.district !== d.pickupLocation ? ` · ${esc(d.district)}` : ""} ${d.stars ? `&nbsp;·&nbsp; ${"★".repeat(d.stars)}` : ""}</p>`}${ratingHtml}${resultFacts(d)}<p class="description">${esc(d.desc)}</p></div><div class="result-side"><div><small>${d.type === "Hôtels & Riads" ? "À partir de" : "Prix"}</small><div class="result-price">${money(d.price)}</div>${unit ? `<small class="price-unit">${unit}</small>` : ""}${hotelStayEstimate(d)}</div><a class="btn btn-blue" href="${root}offre.html?id=${encodeURIComponent(d.id)}&${criteria.toString()}">Voir détails</a></div></article>`;
}

/** Passagers et classe d'une recherche de vol (compatibilité avec l'ancien paramètre « passengers »). */
function flightPassengersFrom(params) {
  const legacy = params.get("passengers") || "";
  const adults = Math.min(9, Math.max(1, Number(params.get("adults")) || (legacy === "business" ? 1 : Number(legacy)) || 1));
  const children = Math.min(8, Math.max(0, Number(params.get("children")) || 0));
  const cabin = params.get("cabin") || (legacy === "business" ? "BUSINESS" : "ECONOMY");
  const infants = Math.min(adults, Math.max(0, Number(params.get("infants")) || 0));
  return { adults, children, infants, cabin, total: adults + children };
}
const FLIGHT_CABINS = [["ECONOMY", "Économique"], ["PREMIUM_ECONOMY", "Économique premium"], ["BUSINESS", "Affaires"], ["FIRST", "Première"]];
/** Résumé du bouton voyageurs : « 2 adultes, 1 bébé · Affaires ». */
function flightPaxLabel(q) {
  const part = (n, one, many) => (n ? `${n} ${n > 1 ? many : one}` : "");
  const people = [part(q.adults, "adulte", "adultes"), part(q.children, "enfant", "enfants"), part(q.infants, "bébé", "bébés")].filter(Boolean).join(", ");
  return `${people}, ${(FLIGHT_CABINS.find(([v]) => v === q.cabin) || FLIGHT_CABINS[0])[1]}`;
}
function flightSearchPanel(params) {
  const today = new Date().toISOString().slice(0, 10);
  const q = flightPassengersFrom(params);
  const round = params.get("trip") === "round";
  const counter = (key, label, hint, value, min, max) => `<div class="fs-pax-row"><span>${label} <small>${hint}</small></span><div class="fs-stepper"><button type="button" data-pax="${key}" data-step="-1" aria-label="Retirer : ${label}">−</button><output data-pax-value="${key}">${value}</output><button type="button" data-pax="${key}" data-step="1" aria-label="Ajouter : ${label}">+</button></div><input type="hidden" name="${key}" value="${value}" data-min="${min}" data-max="${max}"></div>`;
  return `<section class="flight-search-hero"><div class="flight-search-copy"><span class="eyebrow">VOLS ATLAS VOYAGE</span><h1>Où voulez-vous partir ?</h1><p>Comparez les vols disponibles et trouvez le trajet qui vous convient.</p>
  <form id="flight-search-form" class="fs-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Vols"><input type="hidden" name="flightSearch" value="1"><input type="hidden" name="trip" value="${round ? "round" : "oneway"}"><input type="hidden" name="cabin" value="${esc(q.cabin)}">
    <div class="fs-trip"><button type="button" id="fs-trip-toggle" aria-haspopup="menu" aria-expanded="false"><span id="fs-trip-label">${round ? "Aller-retour" : "Aller simple"}</span>${icon("chevron-down")}</button><div class="fs-menu fs-trip-menu" id="fs-trip-menu" role="menu" hidden><button type="button" role="menuitemradio" data-trip="oneway">Aller simple</button><button type="button" role="menuitemradio" data-trip="round">Aller-retour</button></div></div>
    <div class="fs-bar">
      <label class="fs-field fs-place"><span class="sr-only">Départ</span>${icon("plane")}<input id="flight-from" name="from" value="${esc(params.get("from") || "")}" placeholder="De : ville ou aéroport" required autocomplete="off"></label>
      <button type="button" id="swap-flight-places" class="fs-swap" aria-label="Inverser le départ et la destination">⇄</button>
      <label class="fs-field fs-place"><span class="sr-only">Destination</span><input id="flight-to" name="to" value="${esc(params.get("to") || "")}" placeholder="À : ville ou aéroport" required autocomplete="off"></label>
      <div class="fs-dates"><label class="fs-field"><span>Aller</span><input id="flight-depart" name="flightDepart" type="date" min="${today}" value="${esc(params.get("flightDepart") || "")}" required></label><span class="fs-dash" id="flight-return-dash">–</span><label class="fs-field" id="flight-return-wrap"><span>Retour</span><input id="flight-return" name="flightReturn" type="date" min="${today}" value="${esc(params.get("flightReturn") || "")}"></label></div>
      <div class="fs-pax"><button type="button" id="fs-pax-toggle" class="fs-pax-toggle" aria-haspopup="dialog" aria-expanded="false">${icon("users")}<span id="fs-pax-label">${esc(flightPaxLabel(q))}</span></button>
        <div class="fs-menu fs-pax-menu" id="fs-pax-menu" role="dialog" aria-label="Voyageurs et classe" hidden>
          <h4>Voyageurs</h4>
          ${counter("adults", "Adultes", "12 ans et +", q.adults, 1, 9)}
          ${counter("children", "Enfants", "2 à 11 ans", q.children, 0, 8)}
          ${counter("infants", "Bébés sur les genoux", "moins de 2 ans", q.infants, 0, 9)}
          <p class="fs-pax-note" id="fs-pax-note">9 voyageurs au maximum (hors bébés) ; un bébé par adulte.</p>
          <h4>Classe</h4>
          <div class="fs-cabins">${FLIGHT_CABINS.map(([v, l]) => `<button type="button" data-cabin="${v}" class="${v === q.cabin ? "active" : ""}" aria-pressed="${v === q.cabin}">${l}</button>`).join("")}</div>
          <div class="fs-pax-done"><button type="button" id="fs-pax-done">Terminé</button></div>
        </div></div>
      <button class="btn btn-yellow fs-submit" type="submit">${icon("search")} Rechercher</button>
    </div></form></div><div class="flight-visual" aria-hidden="true"><div class="flight-photo flight-photo-main"></div><div class="flight-photo flight-photo-top"></div><div class="flight-photo flight-photo-bottom"></div></div></section>`;
}

function bindFlightSearch() {
  const form = document.getElementById("flight-search-form");
  if (!form) return;
  bindPlaceApiInputs(form);
  const from = document.getElementById("flight-from");
  const to = document.getElementById("flight-to");
  const depart = document.getElementById("flight-depart");
  const back = document.getElementById("flight-return");
  const backWrap = document.getElementById("flight-return-wrap");
  const dash = document.getElementById("flight-return-dash");
  document.getElementById("swap-flight-places").onclick = () => { [from.value, to.value] = [to.value, from.value]; };
  // Menus : un seul ouvert à la fois, fermeture au clic extérieur ou sur Échap.
  const menus = [["fs-trip-toggle", "fs-trip-menu"], ["fs-pax-toggle", "fs-pax-menu"]].map(([b, m]) => [document.getElementById(b), document.getElementById(m)]);
  const closeAll = () => menus.forEach(([b, m]) => { m.hidden = true; b.setAttribute("aria-expanded", "false"); });
  menus.forEach(([b, m]) => b.addEventListener("click", (e) => { e.stopPropagation(); const open = m.hidden; closeAll(); m.hidden = !open; b.setAttribute("aria-expanded", String(open)); }));
  menus.forEach(([, m]) => m.addEventListener("click", (e) => e.stopPropagation()));
  document.addEventListener("click", closeAll);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
  // Type de trajet
  const updateTrip = () => {
    const oneWay = form.elements.trip.value === "oneway";
    backWrap.hidden = oneWay; dash.hidden = oneWay;
    back.required = !oneWay;
    if (oneWay) back.value = "";
    document.getElementById("fs-trip-label").textContent = oneWay ? "Aller simple" : "Aller-retour";
    form.querySelectorAll("[data-trip]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.trip === form.elements.trip.value)));
  };
  form.querySelectorAll("[data-trip]").forEach((x) => x.addEventListener("click", () => { form.elements.trip.value = x.dataset.trip; updateTrip(); closeAll(); }));
  // Voyageurs et classe (mêmes règles que la réservation : 9 sièges max, un bébé par adulte)
  const val = (k) => Number(form.elements[k].value);
  const paint = () => {
    ["adults", "children", "infants"].forEach((k) => {
      form.querySelector(`[data-pax-value="${k}"]`).textContent = val(k);
      const input = form.elements[k];
      form.querySelector(`[data-pax="${k}"][data-step="-1"]`).disabled = val(k) <= Number(input.dataset.min);
      const seatsFull = val("adults") + val("children") >= 9;
      form.querySelector(`[data-pax="${k}"][data-step="1"]`).disabled = k === "infants" ? val("infants") >= val("adults") : seatsFull;
    });
    document.getElementById("fs-pax-label").textContent = flightPaxLabel({ adults: val("adults"), children: val("children"), infants: val("infants"), cabin: form.elements.cabin.value });
  };
  form.querySelectorAll("[data-pax]").forEach((x) => x.addEventListener("click", () => {
    const k = x.dataset.pax, input = form.elements[k];
    input.value = Math.min(Number(input.dataset.max), Math.max(Number(input.dataset.min), val(k) + Number(x.dataset.step)));
    if (val("infants") > val("adults")) form.elements.infants.value = val("adults");
    paint();
  }));
  form.querySelectorAll("[data-cabin]").forEach((x) => x.addEventListener("click", () => {
    form.elements.cabin.value = x.dataset.cabin;
    form.querySelectorAll("[data-cabin]").forEach((y) => { y.classList.toggle("active", y === x); y.setAttribute("aria-pressed", String(y === x)); });
    paint();
  }));
  document.getElementById("fs-pax-done").addEventListener("click", closeAll);
  depart.addEventListener("change", () => {
    back.min = depart.value || new Date().toISOString().slice(0, 10);
    if (back.value && back.value < depart.value) back.value = "";
  });
  form.addEventListener("submit", (event) => {
    if (back.required && (!back.value || back.value < depart.value)) {
      event.preventDefault();
      toast("La date de retour doit suivre la date de départ.");
    }
  });
  updateTrip(); paint();
}

function carSearchPanel(params) {
  const today = new Date().toISOString().slice(0, 10);
  return `<section class="car-search-hero"><div class="car-search-inner"><span class="eyebrow">LOCATION DE VOITURE</span><h1>Une voiture pour chaque voyage</h1><p>Trouvez le véhicule adapté à votre trajet, au meilleur prix parmi nos partenaires.</p><form id="car-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Location de voiture"><input type="hidden" name="carSearch" value="1"><div class="car-search-row"><label class="car-place"><span>Lieu de prise en charge</span><input id="car-pickup" name="pickup" value="${esc(params.get("pickup") || "")}" placeholder="Aéroport, ville ou gare" required autocomplete="off"></label><label><span>Date de prise en charge</span><input id="car-pickup-date" name="pickupDate" type="date" min="${today}" value="${esc(params.get("pickupDate") || "")}" required></label><label><span>Heure</span><input name="pickupTime" type="time" value="${esc(params.get("pickupTime") || "10:00")}" required></label><label><span>Date de restitution</span><input id="car-return-date" name="returnDate" type="date" min="${today}" value="${esc(params.get("returnDate") || "")}" required></label><label><span>Heure</span><input name="returnTime" type="time" value="${esc(params.get("returnTime") || "10:00")}" required></label><button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div><div class="car-search-options"><label><input id="different-dropoff" name="differentDropoff" type="checkbox" value="1" ${params.has("differentDropoff") ? "checked" : ""}> Restituer la voiture à un autre endroit</label></div><label id="dropoff-wrap" class="car-dropoff" ${params.has("differentDropoff") ? "" : "hidden"}><span>Lieu de restitution</span><input name="dropoff" value="${esc(params.get("dropoff") || "")}" placeholder="Ville, aéroport ou gare"></label></form></div></section>`;
}

function bindCarSearch() {
  const form = document.getElementById("car-search-form");
  if (!form) return;
  bindPlaceApiInputs(form);
  const pickupDate = document.getElementById("car-pickup-date");
  const returnDate = document.getElementById("car-return-date");
  const different = document.getElementById("different-dropoff");
  const dropoffWrap = document.getElementById("dropoff-wrap");
  different.addEventListener("change", () => {
    dropoffWrap.hidden = !different.checked;
    dropoffWrap.querySelector("input").required = different.checked;
  });
  pickupDate.addEventListener("change", () => {
    returnDate.min = pickupDate.value || new Date().toISOString().slice(0, 10);
    if (returnDate.value && returnDate.value < pickupDate.value) returnDate.value = "";
  });
  form.addEventListener("submit", (event) => {
    if (!returnDate.value || returnDate.value < pickupDate.value) {
      event.preventDefault();
      toast("La restitution doit avoir lieu après la prise en charge.");
    }
  });
  dropoffWrap.querySelector("input").required = different.checked;
}

function taxiSearchPanel(params) {
  const now = new Date();
  const localMin = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const round = params.get("taxiTrip") === "round";
  const pax = Math.min(16, Math.max(1, Number(params.get("taxiPassengers")) || 2));
  return `<section class="taxi-search-hero"><div class="taxi-search-inner"><span class="eyebrow">TAXI & TRANSFERT AÉROPORT</span><h1>Réservez votre transfert aéroport</h1><p>Voyagez simplement entre l’aéroport, la gare et votre hébergement.</p>
  <form id="taxi-search-form" class="fs-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Taxi/Transferts"><input type="hidden" name="taxiSearch" value="1"><input type="hidden" name="taxiTrip" value="${round ? "round" : "oneway"}"><input type="hidden" name="taxiPassengers" value="${pax}">
    <div class="fs-trip"><button type="button" id="ts-trip-toggle" aria-haspopup="menu" aria-expanded="false"><span id="ts-trip-label">${round ? "Aller-retour" : "Aller simple"}</span>${icon("chevron-down")}</button><div class="fs-menu fs-trip-menu" id="ts-trip-menu" role="menu" hidden><button type="button" role="menuitemradio" data-taxi-trip="oneway">Aller simple</button><button type="button" role="menuitemradio" data-taxi-trip="round">Aller-retour</button></div></div>
    <div class="fs-bar">
      <label class="fs-field fs-place"><span class="sr-only">Lieu de prise en charge</span>${icon("pin")}<input id="taxi-from" name="taxiFrom" value="${esc(params.get("taxiFrom") || "")}" placeholder="Prise en charge : aéroport, gare, adresse" required autocomplete="off"></label>
      <button type="button" id="swap-taxi-places" class="fs-swap" aria-label="Inverser les lieux">⇄</button>
      <label class="fs-field fs-place"><span class="sr-only">Destination</span><input id="taxi-to" name="taxiTo" value="${esc(params.get("taxiTo") || "")}" placeholder="Destination" required autocomplete="off"></label>
      <div class="fs-dates ts-dates"><label class="fs-field"><span>Prise en charge</span><input id="taxi-departure" name="taxiDeparture" type="datetime-local" min="${localMin}" value="${esc(params.get("taxiDeparture") || "")}" required></label><span class="fs-dash" id="taxi-return-dash">–</span><label class="fs-field" id="taxi-return-wrap"><span>Retour</span><input id="taxi-return" name="taxiReturn" type="datetime-local" min="${localMin}" value="${esc(params.get("taxiReturn") || "")}"></label></div>
      <div class="fs-pax"><button type="button" id="ts-pax-toggle" class="fs-pax-toggle" aria-haspopup="dialog" aria-expanded="false">${icon("users")}<span id="ts-pax-label">${pax} passager${pax > 1 ? "s" : ""}</span></button>
        <div class="fs-menu fs-pax-menu ts-pax-menu" id="ts-pax-menu" role="dialog" aria-label="Passagers" hidden>
          <h4>Passagers</h4>
          <div class="fs-pax-row"><span>Passagers <small>tous âges</small></span><div class="fs-stepper"><button type="button" data-ts-step="-1" aria-label="Retirer un passager">−</button><output id="ts-pax-value">${pax}</output><button type="button" data-ts-step="1" aria-label="Ajouter un passager">+</button></div></div>
          <p class="fs-pax-note">Au-delà de la capacité d’un véhicule, un véhicule supplémentaire est réservé automatiquement.</p>
          <div class="fs-pax-done"><button type="button" id="ts-pax-done">Terminé</button></div>
        </div></div>
      <button class="btn btn-yellow fs-submit" type="submit">${icon("search")} Rechercher</button>
    </div></form><div class="taxi-benefits"><div>${icon("plane")}<span><strong>Suivi des vols</strong><small>Votre chauffeur adapte l’heure de prise en charge en cas de retard.</small></span></div><div>${icon("wallet")}<span><strong>Tarif clair</strong><small>Prix confirmé dès la réservation, sans frais cachés.</small></span></div><div>${icon("headset")}<span><strong>Chauffeurs approuvés</strong><small>Service professionnel et assistance locale 7j/7.</small></span></div></div></div></section>`;
}

function bindTaxiSearch() {
  const form = document.getElementById("taxi-search-form");
  if (!form) return;
  bindPlaceApiInputs(form);
  const from = document.getElementById("taxi-from");
  const to = document.getElementById("taxi-to");
  const departure = document.getElementById("taxi-departure");
  const back = document.getElementById("taxi-return");
  const backWrap = document.getElementById("taxi-return-wrap");
  const dash = document.getElementById("taxi-return-dash");
  document.getElementById("swap-taxi-places").onclick = () => { [from.value, to.value] = [to.value, from.value]; };
  const menus = [["ts-trip-toggle", "ts-trip-menu"], ["ts-pax-toggle", "ts-pax-menu"]].map(([b, m]) => [document.getElementById(b), document.getElementById(m)]);
  const closeAll = () => menus.forEach(([b, m]) => { m.hidden = true; b.setAttribute("aria-expanded", "false"); });
  menus.forEach(([b, m]) => b.addEventListener("click", (e) => { e.stopPropagation(); const open = m.hidden; closeAll(); m.hidden = !open; b.setAttribute("aria-expanded", String(open)); }));
  menus.forEach(([, m]) => m.addEventListener("click", (e) => e.stopPropagation()));
  document.addEventListener("click", closeAll);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
  const updateTrip = () => {
    const round = form.elements.taxiTrip.value === "round";
    backWrap.hidden = !round; dash.hidden = !round;
    back.required = round;
    if (!round) back.value = "";
    document.getElementById("ts-trip-label").textContent = round ? "Aller-retour" : "Aller simple";
    form.querySelectorAll("[data-taxi-trip]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.taxiTrip === form.elements.taxiTrip.value)));
  };
  form.querySelectorAll("[data-taxi-trip]").forEach((x) => x.addEventListener("click", () => { form.elements.taxiTrip.value = x.dataset.taxiTrip; updateTrip(); closeAll(); }));
  const paint = () => {
    const n = Number(form.elements.taxiPassengers.value);
    document.getElementById("ts-pax-value").textContent = n;
    document.getElementById("ts-pax-label").textContent = `${n} passager${n > 1 ? "s" : ""}`;
    form.querySelector('[data-ts-step="-1"]').disabled = n <= 1;
    form.querySelector('[data-ts-step="1"]').disabled = n >= 16;
  };
  form.querySelectorAll("[data-ts-step]").forEach((x) => x.addEventListener("click", () => {
    form.elements.taxiPassengers.value = Math.min(16, Math.max(1, Number(form.elements.taxiPassengers.value) + Number(x.dataset.tsStep)));
    paint();
  }));
  document.getElementById("ts-pax-done").addEventListener("click", closeAll);
  departure.addEventListener("change", () => {
    back.min = departure.value;
    if (back.value && back.value <= departure.value) back.value = "";
  });
  form.addEventListener("submit", (event) => {
    if (back.required && (!back.value || back.value <= departure.value)) {
      event.preventDefault();
      toast("Le retour doit avoir lieu après la prise en charge.");
    }
  });
  updateTrip(); paint();
}

function hotelSearchPanel(params) {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const in3Days = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const defaultArrival = params.get("hotelArrival") || tomorrow;
  const defaultDeparture = params.get("hotelDeparture") || in3Days;
  const hotelCities = [...new Set(data.filter((offer) => offer.type === "Hôtels & Riads").map((offer) => offer.city).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  const hotelTitles = [...new Set(data.filter((offer) => offer.type === "Hôtels & Riads").map((offer) => offer.title).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  return `<section class="hotel-search-hero"><div class="hotel-search-inner"><span class="eyebrow">HÔTELS & RIADS</span><h1>Trouvez votre prochain séjour</h1><p>Recherchez des hôtels, des riads authentiques et des hébergements sélectionnés.</p><form id="hotel-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Hôtels & Riads"><input type="hidden" name="hotelSearch" value="1"><div class="hotel-search-row"><label class="hotel-destination"><span>Destination ou Hôtel</span><input name="hotelDestination" value="${esc(params.get("hotelDestination") || "")}" list="hotel-cities" placeholder="Ville ou nom d'établissement…" autocomplete="off" required><datalist id="hotel-cities">${hotelCities.map((city) => `<option value="${esc(city)}">${esc(city)} (Ville)</option>`).join("")}${hotelTitles.map((title) => `<option value="${esc(title)}">${esc(title)} (Hôtel)</option>`).join("")}</datalist></label><label><span>Date d’arrivée</span><input id="hotel-arrival" name="hotelArrival" type="date" min="${today}" value="${esc(defaultArrival)}" required></label><label><span>Date de départ</span><input id="hotel-departure" name="hotelDeparture" type="date" min="${today}" value="${esc(defaultDeparture)}" required></label>${(() => { const g = hotelGuestsFrom(params); const opts = (from, to, value, unit) => Array.from({ length: to - from + 1 }, (_, k) => from + k).map(n => `<option value="${n}" ${n === value ? "selected" : ""}>${n} ${unit}${n > 1 ? "s" : ""}</option>`).join("");
  return `<label><span>Adultes</span><select name="hotelAdults">${opts(1, 12, g.adults, "adulte")}</select></label><label><span>Enfants</span><select name="hotelChildren">${opts(0, 8, g.children, "enfant")}</select></label><label><span>Chambres</span><select name="hotelRooms">${opts(1, 6, g.rooms, "chambre")}</select></label>`; })()}<button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div></form></div></section>`;
}

function bindHotelSearch() {
  const form = document.getElementById("hotel-search-form");
  if (!form) return;
  bindPlaceApiInputs(form);
  const arrival = document.getElementById("hotel-arrival");
  const departure = document.getElementById("hotel-departure");
  arrival.addEventListener("change", () => {
    departure.min = arrival.value || new Date().toISOString().slice(0, 10);
    if (departure.value && departure.value <= arrival.value) departure.value = "";
  });
  form.addEventListener("submit", (event) => {
    if (!departure.value || departure.value <= arrival.value) {
      event.preventDefault();
      toast("La date de départ doit être postérieure à la date d’arrivée.");
      return;
    }
    const nights = Math.round((new Date(departure.value) - new Date(arrival.value)) / 86400000);
    if (nights > 30) {
      event.preventDefault();
      toast("La durée maximale de séjour est de 30 nuits.");
    }
  });
}

function excursionSearchPanel(params) {
  const today = new Date().toISOString().slice(0, 10);
  const excursionCities = [...new Set(data.filter((offer) => offer.type === "Excursions").map((offer) => offer.city).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  const guests = Math.min(30, Math.max(1, Number(params.get("excursionGuests")) || 2));
  return `<section class="excursion-search-hero"><div class="excursion-search-inner"><span class="eyebrow">ACTIVITÉS & EXPÉRIENCES</span><h1>Découvrez le Maroc autrement</h1><p>Réservez des excursions, visites guidées et expériences sélectionnées pour votre voyage.</p>
  <form id="excursion-search-form" class="fs-form es-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Excursions"><input type="hidden" name="excursionSearch" value="1"><input type="hidden" name="excursionGuests" value="${guests}">
    <div class="fs-bar">
      <label class="fs-field fs-place"><span class="sr-only">Destination</span>${icon("pin")}<input name="excursionDestination" value="${esc(params.get("excursionDestination") || "")}" list="excursion-cities" placeholder="Où allez-vous ?" autocomplete="off"><datalist id="excursion-cities">${excursionCities.map((city) => `<option value="${esc(city)}"></option>`).join("")}</datalist></label>
      <div class="fs-dates es-dates"><label class="fs-field"><span>Date de l’activité</span><input name="excursionDate" type="date" min="${today}" value="${esc(params.get("excursionDate") || "")}"></label></div>
      <div class="fs-pax"><button type="button" id="es-pax-toggle" class="fs-pax-toggle" aria-haspopup="dialog" aria-expanded="false">${icon("users")}<span id="es-pax-label">${guests} participant${guests > 1 ? "s" : ""}</span></button>
        <div class="fs-menu fs-pax-menu es-pax-menu" id="es-pax-menu" role="dialog" aria-label="Participants" hidden>
          <h4>Participants</h4>
          <div class="fs-pax-row"><span>Participants <small>adultes et enfants</small></span><div class="fs-stepper"><button type="button" data-es-step="-1" aria-label="Retirer un participant">−</button><output id="es-pax-value">${guests}</output><button type="button" data-es-step="1" aria-label="Ajouter un participant">+</button></div></div>
          <p class="fs-pax-note">Seuls les départs ayant assez de places sont proposés. Le tarif enfant se choisit sur la fiche.</p>
          <div class="fs-pax-done"><button type="button" id="es-pax-done">Terminé</button></div>
        </div></div>
      <button class="btn btn-yellow fs-submit" type="submit">${icon("search")} Rechercher</button>
    </div>
    <div class="es-options"><label><input name="withGuide" type="checkbox" value="1" ${params.has("withGuide") ? "checked" : ""}> Avec guide</label><label><input name="withTransport" type="checkbox" value="1" ${params.has("withTransport") ? "checked" : ""}> Transport inclus</label></div>
  </form><div class="excursion-highlights"><div>${icon("compass")}<span><strong>Expériences locales</strong><small>Des activités choisies pour découvrir chaque destination.</small></span></div><div>${icon("shield")}<span><strong>Réservation sécurisée</strong><small>Des prestataires vérifiés et des places confirmées.</small></span></div><div>${icon("headset")}<span><strong>Assistance 7j/7</strong><small>Une équipe disponible avant et pendant votre activité.</small></span></div></div></div></section>`;
}

/** Bandeau des excursions : menu participants (1 à 30). */
function bindExcursionSearch() {
  const form = document.getElementById("excursion-search-form");
  if (!form) return;
  const toggle = document.getElementById("es-pax-toggle"), menu = document.getElementById("es-pax-menu");
  const close = () => { menu.hidden = true; toggle.setAttribute("aria-expanded", "false"); };
  toggle.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; toggle.setAttribute("aria-expanded", String(!menu.hidden)); });
  menu.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  const paint = () => {
    const n = Number(form.elements.excursionGuests.value);
    document.getElementById("es-pax-value").textContent = n;
    document.getElementById("es-pax-label").textContent = `${n} participant${n > 1 ? "s" : ""}`;
    form.querySelector('[data-es-step="-1"]').disabled = n <= 1;
    form.querySelector('[data-es-step="1"]').disabled = n >= 30;
  };
  form.querySelectorAll("[data-es-step]").forEach((x) => x.addEventListener("click", () => {
    form.elements.excursionGuests.value = Math.min(30, Math.max(1, Number(form.elements.excursionGuests.value) + Number(x.dataset.esStep)));
    paint();
  }));
  document.getElementById("es-pax-done").addEventListener("click", close);
  paint();
}

function catalogueFacets(activeType, selectedCity) {
  const isTypeActive = (name) => Array.isArray(activeType) ? activeType.includes(name) : activeType === name;
  const values = (offerType, property) => [...new Set(data
    .filter((offer) => offer.type === offerType)
    .map((offer) => offer[property])
    .filter((value) => value !== "" && value !== null && value !== undefined))]
    .sort((a, b) => String(a).localeCompare(String(b), "fr", { numeric: true }));
  const checks = (name, items, label = (value) => value) => items
    .map((value) => `<label><input type="checkbox" name="${name}" value="${esc(value)}"> <span>${esc(label(value))}</span></label>`)
    .join("");
  const prices = data.map((offer) => offer.price).filter((price) => Number.isFinite(price) && price >= 0);
  const minPrice = prices.length ? Math.floor(Math.min(...prices) / 50) * 50 : 0;
  const maxPrice = prices.length ? Math.max(minPrice + 50, Math.ceil(Math.max(...prices) / 50) * 50) : 2000;
  const hotelStars = values("Hôtels & Riads", "stars").filter(Number).sort((a, b) => b - a);
  const maxSeats = Math.max(0, ...values("Location de voiture", "seats").map(Number));
  const mealPlanLabels = {
    ROOM_ONLY: "Hébergement seul",
    BREAKFAST: "Petit-déjeuner inclus",
    BREAKFAST_INCLUDED: "Petit-déjeuner inclus",
    HALF_BOARD: "Demi-pension",
    FULL_BOARD: "Pension complète",
    ALL_INCLUSIVE: "Tout inclus"
  };
  const hotelMealPlans = [...new Set(
    data.filter(o => o.type === "Hôtels & Riads")
        .flatMap(o => (o.roomTypes || []).map(rt => rt.mealPlan).filter(Boolean))
  )];
  const amenityLabels = AtlasCatalog.HOTEL_AMENITIES;
  const hotelAmenitiesList = [...new Set(
    data.filter(o => o.type === "Hôtels & Riads")
        .flatMap(o => (o.hotelAmenities || []).filter(Boolean))
  )];

  return `<h3>Filtrer les résultats</h3>
    <div class="filter-block"><h4>Prix maximum</h4><input id="price-filter" type="range" min="${minPrice}" max="${maxPrice}" step="50" value="${maxPrice}" data-default-value="${maxPrice}" aria-label="Prix maximum"><div class="range-values"><span>${money(minPrice)}</span><span id="price-value">${money(maxPrice)}</span></div></div>
    <div class="filter-block"><h4>Type d'offre</h4>${nav.map(([name]) => {
      const count = data.filter((offer) => offer.type === name).length;
      return `<label><input type="checkbox" name="type" value="${name}" ${isTypeActive(name) ? "checked" : ""}><span>${name}</span><small class="filter-count">${count}</small></label>`;
    }).join("")}</div>
    <div class="filter-block"><h4>Ville</h4><div class="filter-city-api"><input id="city-filter" type="text" value="${esc(selectedCity)}" placeholder="Rechercher une ville…" aria-label="Ville" autocomplete="off"><div id="filter-city-suggestions" class="filter-city-suggestions hidden"></div></div></div>
    <div class="filter-block"><h4>Options</h4><label><input type="checkbox" name="payOnArrival" value="1"> <span>Paiement à l'arrivée</span></label></div>

    <div class="filter-specific" data-filter-type="Hôtels & Riads" hidden>
      ${hotelStars.length ? `<div class="filter-block"><h4>Classement</h4>${checks("hotelStars", hotelStars, (value) => `${value} étoile${Number(value) > 1 ? "s" : ""}`)}</div>` : ""}
      ${hotelMealPlans.length ? `<div class="filter-block"><h4>Formule de repas</h4>${checks("hotelMealPlan", hotelMealPlans, (value) => mealPlanLabels[value] || value)}</div>` : ""}
      ${hotelAmenitiesList.length ? `<div class="filter-block"><h4>Équipements</h4>${checks("hotelAmenity", hotelAmenitiesList, (value) => amenityLabels[value] || value)}</div>` : ""}
      ${hotelRoomNames().length ? `<div class="filter-block"><h4>Type de chambre</h4>${checks("roomType", hotelRoomNames())}</div>` : ""}
      <div class="filter-block"><h4>Note des clients</h4><select id="hotel-rating-filter" aria-label="Note minimale des clients"><option value="">Toutes les notes</option><option value="4">4 et plus</option><option value="4.5">4,5 et plus</option></select></div>
    </div>

    <div class="filter-specific" data-filter-type="Vols" hidden>
      ${values("Vols", "airline").length ? `<div class="filter-block"><h4>Compagnie aérienne</h4>${checks("airline", values("Vols", "airline"))}</div>` : ""}
      ${values("Vols", "cabinClass").length ? `<div class="filter-block"><h4>Classe</h4>${checks("cabinClass", values("Vols", "cabinClass"), (value) => ({ ECONOMY: "Économique", BUSINESS: "Affaires", FIRST: "Première" })[value] || value)}</div>` : ""}
      <div class="filter-block"><h4>Horaire de départ</h4><label><input type="checkbox" name="flightSlot" value="morning"> <span>Matin (5 h – 12 h)</span></label><label><input type="checkbox" name="flightSlot" value="afternoon"> <span>Après-midi (12 h – 18 h)</span></label><label><input type="checkbox" name="flightSlot" value="evening"> <span>Soir et nuit (18 h – 5 h)</span></label></div>
      <div class="filter-block"><h4>Trajet</h4><select id="flight-trip-filter" aria-label="Type de trajet"><option value="">Tous les trajets</option><option value="oneway">Aller simple</option><option value="round">Aller-retour</option></select></div>
    </div>

    <div class="filter-specific" data-filter-type="Location de voiture" hidden>
      ${values("Location de voiture", "category").length ? `<div class="filter-block"><h4>Catégorie</h4>${checks("carCategory", values("Location de voiture", "category"), (value) => CAR_CATEGORIES[value] || value)}</div>` : ""}
      ${values("Location de voiture", "brand").length ? `<div class="filter-block"><h4>Marque</h4>${checks("carBrand", values("Location de voiture", "brand"))}</div>` : ""}
      ${values("Location de voiture", "fuelType").length ? `<div class="filter-block"><h4>Carburant</h4>${checks("fuelType", values("Location de voiture", "fuelType"), (value) => CAR_FUELS[value] || value)}</div>` : ""}
      <div class="filter-block"><h4>Kilométrage</h4><label><input type="checkbox" name="unlimitedMileage" value="1"> <span>Kilométrage illimité</span></label></div>
      ${values("Location de voiture", "transmission").length ? `<div class="filter-block"><h4>Transmission</h4>${checks("transmission", values("Location de voiture", "transmission"), (value) => ({ AUTOMATIC: "Automatique", MANUAL: "Manuelle" })[value] || value)}</div>` : ""}
      ${maxSeats ? `<div class="filter-block"><h4>Nombre de places</h4><select id="car-seats-filter" aria-label="Nombre minimum de places"><option value="">Toutes</option>${Array.from({ length: Math.max(0, maxSeats - 1) }, (_, index) => index + 2).map((count) => `<option value="${count}">${count} places ou plus</option>`).join("")}</select></div>` : ""}
      <div class="filter-block"><h4>Restitution</h4><label><input type="checkbox" name="differentDropoff" value="1"> <span>Restitution dans une autre ville</span></label></div>
    </div>

    <div class="filter-specific" data-filter-type="Taxi/Transferts" hidden>
      ${values("Taxi/Transferts", "vehicleType").length ? `<div class="filter-block"><h4>Type de véhicule</h4>${checks("vehicleType", values("Taxi/Transferts", "vehicleType"))}</div>` : ""}
    </div>

    <div class="filter-specific" data-filter-type="Excursions" hidden>
      <div class="filter-block"><h4>Durée</h4><select id="excursion-duration-filter" aria-label="Durée de l'excursion"><option value="">Toutes les durées</option><option value="short">Jusqu'à 4 h</option><option value="day">De 5 à 8 h</option><option value="long">Plus de 8 h</option></select></div>
      <div class="filter-block"><h4>Services inclus</h4><label><input type="checkbox" name="includesGuide" value="1"> <span>Guide inclus</span></label><label><input type="checkbox" name="includesTransport" value="1"> <span>Transport inclus</span></label></div>
    </div>
    <button class="btn btn-light" id="clear-filters" style="width:100%">Effacer les filtres</button>`;
}

function catalogue() {
  const p = new URLSearchParams(location.search);
  let dest = p.get("ville") || "";
  const urlTypes = p.getAll("type");
  let type = urlTypes.length === 1 ? urlTypes[0] : (p.get("type") || "");
  let page = Math.max(1, Number(p.get("page")) || 1);
  let pageSize = [8, 12, 24].includes(Number(p.get("pageSize"))) ? Number(p.get("pageSize")) : 8;
  let currentView = p.get("view") || localStorage.getItem("atlas-catalog-view") || "list";
  if (currentView !== "grid" && currentView !== "list") currentView = "list";

  data.forEach((d, idx) => {
    if (d._originalIndex === undefined) d._originalIndex = idx;
  });
  const isFlightSearch = type === "Vols";
  const isCarSearch = type === "Location de voiture";
  const isTaxiSearch = type === "Taxi/Transferts";
  const isExcursionSearch = type === "Excursions";
  const isHotelSearch = type === "Hôtels & Riads";
  const hasSearch = p.has("search") || p.has("hotelSearch") || p.has("flightSearch") || p.has("carSearch") || p.has("taxiSearch") || p.has("excursionSearch") || !!dest || p.has("depart") || p.has("retour");
  const vertical = urlTypes.length <= 1 && VERTICALS[type] ? type : "";
  const page_ = vertical ? VERTICALS[vertical] : null;
  document.title = `${page_ ? page_.title : "Toutes nos offres"}${dest ? " à " + dest : ""} | Atlas Voyage`;
  setMetaDescription(page_ ? `${page_.title} au Maroc avec Atlas Voyage : ${page_.subtitle}` : "Toutes les offres Atlas Voyage au Maroc : hôtels et riads, vols, location de voiture, transferts et excursions.");
  const titleText = hasSearch
    ? `${page_ ? page_.title + " : résultats" : "Résultats de recherche"}${dest ? " à " + dest : ""}`
    : `${page_ ? page_.title : "Toutes nos offres"}${dest ? " à " + dest : ""}`;
  const subtitleText = page_ ? page_.subtitle : "Hôtels, vols, voitures, transferts et excursions : votre prochaine aventure au Maroc commence ici.";
  const sortOptions = page_ ? page_.sorts : ALL_SORTS;
  const initialSort = sortOptions.some(([v]) => v === p.get("sort")) ? p.get("sort") : sortOptions[0][0];
  const facetMarkup = catalogueFacets(urlTypes.length ? urlTypes : type, dest);
  document.getElementById("app").innerHTML =
    header(type) +
    `<main id="main-content"><div class="container"><div class="page-intro"><div class="breadcrumb"><a href="${root}accueil.html">Accueil</a> / ${vertical ? `<a href="${root}catalogue.html">Offres</a> / ${esc(vertical)}` : "Toutes les offres"}</div>${vertical ? `<h2 class="page-intro__title">${esc(titleText)}</h2>` : `<h1>${esc(titleText)}</h1>`}<p>${esc(subtitleText)}</p></div><div class="results-layout"><aside class="filter-panel">${facetMarkup}</aside><div><div class="result-top"><h2 id="result-count" role="status" aria-live="polite"></h2><div class="result-actions"><div class="view-switcher" role="group" aria-label="Mode d'affichage"><button type="button" class="view-btn view-btn-list ${currentView === "list" ? "active" : ""}" data-view="list" aria-label="Vue liste" title="Vue liste" ${currentView === "list" ? 'aria-pressed="true"' : 'aria-pressed="false"'}><i class="av-icon fa-solid fa-list" aria-hidden="true"></i></button><button type="button" class="view-btn view-btn-grid ${currentView === "grid" ? "active" : ""}" data-view="grid" aria-label="Vue grille" title="Vue grille" ${currentView === "grid" ? 'aria-pressed="true"' : 'aria-pressed="false"'}><i class="av-icon fa-solid fa-table-cells-large" aria-hidden="true"></i></button></div><select id="page-size" aria-label="Nombre d'offres par page"><option value="8" ${pageSize === 8 ? "selected" : ""}>8 par page</option><option value="12" ${pageSize === 12 ? "selected" : ""}>12 par page</option><option value="24" ${pageSize === 24 ? "selected" : ""}>24 par page</option></select><select id="sort" aria-label="Trier les résultats">${sortOptions.map(([v, l], i) => `<option value="${v}" ${v === initialSort ? "selected" : ""}>${i === 0 ? "Trier : " : ""}${l}</option>`).join("")}</select></div></div><div id="active-filters" class="active-filters" aria-label="Filtres actifs"></div><div class="result-list ${currentView === "grid" ? "view-grid" : ""}" id="result-list"></div><div class="pagination" id="pagination" aria-label="Pagination"></div></div></div></div></main>` +
    footer();
  if (isHotelSearch) {
    const main = document.querySelector("main");
    main.insertAdjacentHTML("afterbegin", hotelSearchPanel(p));
    bindHotelSearch();
  }
  if (isFlightSearch) {
    const main = document.querySelector("main");
    main.insertAdjacentHTML("afterbegin", flightSearchPanel(p));
    bindFlightSearch();
  }
  if (isCarSearch) {
    const main = document.querySelector("main");
    main.insertAdjacentHTML("afterbegin", carSearchPanel(p));
    bindCarSearch();
  }
  if (isTaxiSearch) {
    const main = document.querySelector("main");
    main.insertAdjacentHTML("afterbegin", taxiSearchPanel(p));
    bindTaxiSearch();
  }
  if (isExcursionSearch) {
    const main = document.querySelector("main");
    main.insertAdjacentHTML("afterbegin", excursionSearchPanel(p));
    bindPlaceApiInputs(main.querySelector("#excursion-search-form"));
    bindExcursionSearch();
  }
  const filters = document.querySelector(".filter-panel");
  if (vertical) {
    const typeBlock = [...filters.querySelectorAll(".filter-block")].find((b) => b.querySelector('input[name="type"]'));
    if (typeBlock) typeBlock.hidden = true;
  }
  const cityFilter = document.getElementById("city-filter");
  const citySuggestions = document.getElementById("filter-city-suggestions");
  if (window.GeocodingClient) {
    window.GeocodingClient.bindAutocomplete(cityFilter, {
      suggestionsBox: citySuggestions,
      onSelect(city) {
        cityFilter.value = city.name;
        cityFilter.dispatchEvent(new Event("input", { bubbles: true }));
      },
    });
  }
  const checkedValues = (name) => [...filters.querySelectorAll(`[name="${name}"]:checked`)].map((input) => input.value);
  const updateSpecificFilters = (types) => {
    const selectedType = types.length === 1 ? types[0] : "";
    filters.querySelectorAll("[data-filter-type]").forEach((group) => {
      group.hidden = group.dataset.filterType !== selectedType;
    });
  };

  const resultList = document.getElementById("result-list");
  const viewButtons = document.querySelectorAll(".view-btn");
  function setView(view) {
    currentView = view;
    localStorage.setItem("atlas-catalog-view", currentView);
    resultList.classList.toggle("view-grid", currentView === "grid");
    viewButtons.forEach((btn) => {
      const active = btn.dataset.view === currentView;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }
  viewButtons.forEach((btn) => {
    btn.onclick = () => {
      setView(btn.dataset.view);
      render();
    };
  });

  const pageSizeSelect = document.getElementById("page-size");
  if (pageSizeSelect) {
    pageSizeSelect.value = String(pageSize);
    pageSizeSelect.onchange = () => {
      pageSize = Number(pageSizeSelect.value) || 8;
      page = 1;
      render();
    };
  }

  const priceFilterEl = document.getElementById("price-filter");
  if (p.has("maxPrice") && priceFilterEl) {
    const initMaxPrice = Number(p.get("maxPrice"));
    if (initMaxPrice && initMaxPrice >= Number(priceFilterEl.min) && initMaxPrice <= Number(priceFilterEl.max)) {
      priceFilterEl.value = initMaxPrice;
    }
  }

  function renderActiveFilterChips(types, city, max, defaultMax, selectedType) {
    const chipsContainer = document.getElementById("active-filters");
    if (!chipsContainer) return;
    const chips = [];

    (vertical ? [] : types).forEach((t) => {
      chips.push({
        label: t,
        action: () => {
          const input = filters.querySelector(`input[name="type"][value="${t}"]`);
          if (input) {
            input.checked = false;
            input.dispatchEvent(new Event("change", { bubbles: true }));
          }
        },
      });
    });

    if (city) {
      chips.push({
        label: `Ville : ${city}`,
        action: () => {
          cityFilter.value = "";
          cityFilter.dispatchEvent(new Event("input", { bubbles: true }));
        },
      });
    }

    if (max < defaultMax) {
      chips.push({
        label: `Max : ${money(max)}`,
        action: () => {
          priceFilterEl.value = priceFilterEl.dataset.defaultValue;
          priceFilterEl.dispatchEvent(new Event("input", { bubbles: true }));
        },
      });
    }

    if (filters.querySelector('[name="payOnArrival"]')?.checked) {
      chips.push({
        label: "Paiement à l’arrivée",
        action: () => {
          const input = filters.querySelector('[name="payOnArrival"]');
          if (input) {
            input.checked = false;
            input.dispatchEvent(new Event("change", { bubbles: true }));
          }
        },
      });
    }

    if (selectedType === "Hôtels & Riads") {
      checkedValues("hotelStars").forEach((star) => {
        chips.push({
          label: `${star} ★`,
          action: () => {
            const input = filters.querySelector(`input[name="hotelStars"][value="${star}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      checkedValues("roomType").forEach((room) => {
        chips.push({
          label: room,
          action: () => {
            const input = filters.querySelector(`input[name="roomType"][value="${room}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      checkedValues("hotelMealPlan").forEach((meal) => {
        const mealPlanLabels = {
          ROOM_ONLY: "Hébergement seul",
          BREAKFAST: "Petit-déjeuner inclus",
          BREAKFAST_INCLUDED: "Petit-déjeuner inclus",
          HALF_BOARD: "Demi-pension",
          FULL_BOARD: "Pension complète",
          ALL_INCLUSIVE: "Tout inclus"
        };
        chips.push({
          label: mealPlanLabels[meal] || meal,
          action: () => {
            const input = filters.querySelector(`input[name="hotelMealPlan"][value="${meal}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      checkedValues("hotelAmenity").forEach((amenity) => {
        const amenityLabels = AtlasCatalog.HOTEL_AMENITIES;
        chips.push({
          label: amenityLabels[amenity] || amenity,
          action: () => {
            const input = filters.querySelector(`input[name="hotelAmenity"][value="${amenity}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
    } else if (selectedType === "Vols") {
      checkedValues("airline").forEach((airline) => {
        chips.push({
          label: airline,
          action: () => {
            const input = filters.querySelector(`input[name="airline"][value="${airline}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      checkedValues("cabinClass").forEach((cabin) => {
        const label = ({ ECONOMY: "Économique", BUSINESS: "Affaires", FIRST: "Première" })[cabin] || cabin;
        chips.push({
          label: label,
          action: () => {
            const input = filters.querySelector(`input[name="cabinClass"][value="${cabin}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      const tripSelect = document.getElementById("flight-trip-filter");
      if (tripSelect?.value) {
        chips.push({
          label: tripSelect.value === "round" ? "Aller-retour" : "Aller simple",
          action: () => {
            tripSelect.value = "";
            tripSelect.dispatchEvent(new Event("change", { bubbles: true }));
          },
        });
      }
    } else if (selectedType === "Location de voiture") {
      [["carCategory", CAR_CATEGORIES], ["fuelType", CAR_FUELS]].forEach(([name, labels]) => checkedValues(name).forEach((value) => {
        chips.push({
          label: labels[value] || value,
          action: () => {
            const input = filters.querySelector(`input[name="${name}"][value="${value}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      }));
      checkedValues("carBrand").forEach((brand) => {
        chips.push({
          label: brand,
          action: () => {
            const input = filters.querySelector(`input[name="carBrand"][value="${brand}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      checkedValues("transmission").forEach((trans) => {
        const label = ({ AUTOMATIC: "Automatique", MANUAL: "Manuelle" })[trans] || trans;
        chips.push({
          label: label,
          action: () => {
            const input = filters.querySelector(`input[name="transmission"][value="${trans}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
      const seatsSelect = document.getElementById("car-seats-filter");
      if (seatsSelect?.value) {
        chips.push({
          label: `${seatsSelect.value}+ places`,
          action: () => {
            seatsSelect.value = "";
            seatsSelect.dispatchEvent(new Event("change", { bubbles: true }));
          },
        });
      }
      if (filters.querySelector('[name="differentDropoff"]')?.checked) {
        chips.push({
          label: "Autre ville de restitution",
          action: () => {
            const input = filters.querySelector('[name="differentDropoff"]');
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      }
    } else if (selectedType === "Taxi/Transferts") {
      checkedValues("vehicleType").forEach((v) => {
        chips.push({
          label: v,
          action: () => {
            const input = filters.querySelector(`input[name="vehicleType"][value="${v}"]`);
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      });
    } else if (selectedType === "Excursions") {
      const durationSelect = document.getElementById("excursion-duration-filter");
      if (durationSelect?.value) {
        const durLabels = { short: "≤ 4h", day: "5 à 8h", long: "> 8h" };
        chips.push({
          label: `Durée : ${durLabels[durationSelect.value] || durationSelect.value}`,
          action: () => {
            durationSelect.value = "";
            durationSelect.dispatchEvent(new Event("change", { bubbles: true }));
          },
        });
      }
      if (filters.querySelector('[name="includesGuide"]')?.checked) {
        chips.push({
          label: "Guide inclus",
          action: () => {
            const input = filters.querySelector('[name="includesGuide"]');
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      }
      if (filters.querySelector('[name="includesTransport"]')?.checked) {
        chips.push({
          label: "Transport inclus",
          action: () => {
            const input = filters.querySelector('[name="includesTransport"]');
            if (input) { input.checked = false; input.dispatchEvent(new Event("change", { bubbles: true })); }
          },
        });
      }
    }

    if (!chips.length) {
      chipsContainer.innerHTML = "";
      return;
    }

    chipsContainer.innerHTML = chips
      .map((c, i) => `<button type="button" class="filter-chip" data-chip-idx="${i}" aria-label="Supprimer le filtre ${esc(c.label)}"><span>${esc(c.label)}</span><span class="filter-chip-remove" aria-hidden="true">&times;</span></button>`)
      .join("") + (chips.length > 1 ? '<button type="button" class="filter-chip-clear" id="chip-clear-all">Effacer tout</button>' : "");

    chipsContainer.querySelectorAll(".filter-chip").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.chipIdx);
        if (chips[idx]) chips[idx].action();
      };
    });

    const clearAll = document.getElementById("chip-clear-all");
    if (clearAll) {
      clearAll.onclick = () => {
        document.getElementById("clear-filters")?.click();
      };
    }
  }

  function render() {
    let types = [...filters.querySelectorAll("[name=type]:checked")].map(
        (x) => x.value,
      ),
      city = cityFilter.value.trim(),
      max = +document.getElementById("price-filter").value;
    updateSpecificFilters(types);
    document.getElementById("price-value").textContent = money(max);
    let list = data.filter(
      (d) =>
        d.price <= max &&
        (!city || d.city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())) &&
        (!types.length || types.includes(d.type)) &&
        (!filters.querySelector('[name="payOnArrival"]').checked || d.allowsPayOnArrival),
    );
    const selectedType = types.length === 1 ? types[0] : "";
    if (selectedType === "Hôtels & Riads") {
      const stars = checkedValues("hotelStars").map(Number);
      const roomTypes = checkedValues("roomType");
      const mealPlans = checkedValues("hotelMealPlan");
      const amenities = checkedValues("hotelAmenity");
      list = list.filter((d) => {
        const matchStars = !stars.length || stars.includes(d.stars);
        const matchRoomType = !roomTypes.length || (d.roomTypes || []).some(rt => rt.active !== false && roomTypes.includes(rt.name));
        const matchMealPlan = !mealPlans.length || (d.roomTypes && d.roomTypes.some(rt => mealPlans.includes(rt.mealPlan)));
        const matchAmenities = !amenities.length || (d.hotelAmenities && amenities.every(a => d.hotelAmenities.includes(a)));
        const minRating = Number(document.getElementById("hotel-rating-filter")?.value || 0);
        return matchStars && matchRoomType && matchMealPlan && matchAmenities && (!minRating || (d.averageRating || 0) >= minRating);
      });
    } else if (selectedType === "Vols") {
      const airlines = checkedValues("airline");
      const cabinClasses = checkedValues("cabinClass");
      const trip = document.getElementById("flight-trip-filter")?.value || "";
      list = list.filter((d) => (!airlines.length || airlines.includes(d.airline)) &&
        (!cabinClasses.length || cabinClasses.includes(d.cabinClass)) &&
        (!trip || (trip === "round" ? d.roundTrip : !d.roundTrip)) &&
        (!checkedValues("flightSlot").length || checkedValues("flightSlot").includes((() => { const h = Number(hhmm(d.departureDateTime).slice(0, 2)); return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 18 ? "afternoon" : "evening"; })())));
    } else if (selectedType === "Location de voiture") {
      const brands = checkedValues("carBrand");
      const categories = checkedValues("carCategory");
      const fuels = checkedValues("fuelType");
      const unlimited = filters.querySelector('[name="unlimitedMileage"]')?.checked;
      const transmissions = checkedValues("transmission");
      const minSeats = Number(document.getElementById("car-seats-filter")?.value || 0);
      const differentDropoff = filters.querySelector('[name="differentDropoff"]')?.checked;
      list = list.filter((d) => (!brands.length || brands.includes(d.brand)) &&
        (!categories.length || categories.includes(d.category)) &&
        (!fuels.length || fuels.includes(d.fuelType)) &&
        (!unlimited || !d.mileageLimitKm) &&
        (!transmissions.length || transmissions.includes(d.transmission)) &&
        (!minSeats || d.seats >= minSeats) &&
        (!differentDropoff || d.allowsDifferentDropoff));
    } else if (selectedType === "Taxi/Transferts") {
      const vehicleTypes = checkedValues("vehicleType");
      list = list.filter((d) => !vehicleTypes.length || vehicleTypes.includes(d.vehicleType));
    } else if (selectedType === "Excursions") {
      const duration = document.getElementById("excursion-duration-filter")?.value || "";
      const guide = filters.querySelector('[name="includesGuide"]')?.checked;
      const transport = filters.querySelector('[name="includesTransport"]')?.checked;
      list = list.filter((d) => (!duration || (duration === "short" ? d.durationHours <= 4 : duration === "day" ? d.durationHours >= 5 && d.durationHours <= 8 : d.durationHours > 8)) &&
        (!guide || d.includesGuide) && (!transport || d.includesTransport));
    }
    const carStart = p.get("pickupDate") ? `${p.get("pickupDate")}T${p.get("pickupTime") || "10:00"}` : "";
    const carEnd = p.get("returnDate") ? `${p.get("returnDate")}T${p.get("returnTime") || "10:00"}` : "";
    const requestedStart = p.get("depart") || p.get("hotelArrival") || p.get("flightDepart") || carStart || p.get("taxiDeparture")?.slice(0,10) || p.get("excursionDate") || "";
    const requestedEnd = p.get("retour") || p.get("hotelDeparture") || p.get("flightReturn") || carEnd || p.get("taxiReturn")?.slice(0,10) || requestedStart;
    list = list.filter(d => availableFor(d, requestedStart, requestedEnd));

    // Compteurs dynamiques par catégorie dans le panneau de gauche
    nav.forEach(([name]) => {
      const matchCount = data.filter((d) =>
        d.type === name &&
        d.price <= max &&
        (!city || d.city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())) &&
        (!filters.querySelector('[name="payOnArrival"]')?.checked || d.allowsPayOnArrival) &&
        availableFor(d, requestedStart, requestedEnd)
      ).length;
      const countEl = filters.querySelector(`input[name="type"][value="${name}"]`)?.closest("label")?.querySelector(".filter-count");
      if (countEl) countEl.textContent = matchCount;
    });

    const defaultMax = Number(priceFilterEl?.dataset.defaultValue || 2000);
    renderActiveFilterChips(types, city, max, defaultMax, selectedType);

    if (isFlightSearch && p.has("flightSearch")) {
      const from = (p.get("from") || "").toLowerCase();
      const to = (p.get("to") || "").toLowerCase();
      const departDate = p.get("flightDepart") || "";
      const returnDate = p.get("flightReturn") || "";
      const wantsRoundTrip = p.get("trip") === "round";
      const { total: passengers, cabin: wantedClass } = flightPassengersFrom(p);
      list = list.filter((d) => {
        const titleParts = d.title.split(/[-→]/);
        const routeStart = `${d.departureAirport} ${titleParts[0] || ""}`.toLowerCase();
        const routeEnd = `${d.arrivalAirport} ${d.city} ${titleParts.at(-1) || ""}`.toLowerCase();
        return (!from || routeStart.includes(from)) &&
          (!to || routeEnd.includes(to)) &&
          (!departDate || d.departureDateTime.startsWith(departDate)) &&
          (!wantsRoundTrip || (d.roundTrip && (!returnDate || d.returnDepartureDateTime.startsWith(returnDate)))) &&
          (wantsRoundTrip || !d.roundTrip) && d.cabinClass === wantedClass && d.availableCapacity >= passengers;
      });
    }
    if (isHotelSearch) {
      const destination = (p.get("hotelDestination") || "").trim()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      list = list.filter((d) => {
        const searchable = `${d.city} ${d.title} ${d.district}`
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        return !destination || searchable.includes(destination);
      });
    }
    if (isCarSearch) {
      const pickup = (p.get("pickup") || "").trim().toLowerCase();
      const dropoff = (p.get("dropoff") || "").trim().toLowerCase();
      const needsDifferentDropoff = p.has("differentDropoff");
      list = list.filter((d) => {
        const pickupText = `${d.pickupLocation} ${d.city} ${d.title} ${d.brand} ${d.model}`.toLowerCase();
        const dropoffText = `${d.dropoffLocations.join(" ")} ${d.dropoffLocation} ${d.city} ${d.title}`.toLowerCase();
        return (!pickup || pickupText.includes(pickup)) &&
          (!needsDifferentDropoff || (d.allowsDifferentDropoff && (!dropoff || dropoffText.includes(dropoff))));
      });
    }
    if (isTaxiSearch) {
      const from = (p.get("taxiFrom") || "").trim().toLowerCase();
      const to = (p.get("taxiTo") || "").trim().toLowerCase();
      list = list.filter((d) => {
        const pickup = `${d.pickupLocation} ${d.city} ${d.title}`.toLowerCase();
        const dropoff = `${d.dropoffLocation} ${d.city} ${d.title}`.toLowerCase();
        return (!from || pickup.includes(from)) && (!to || dropoff.includes(to));
      });
    }
    if (isExcursionSearch) {
      const destination = (p.get("excursionDestination") || "").trim().toLowerCase();
      const withGuide = p.has("withGuide");
      const withTransport = p.has("withTransport");
      list = list.filter((d) =>
        (!destination || `${d.city} ${d.title} ${d.itinerary}`.toLowerCase().includes(destination)) &&
        (!withGuide || d.includesGuide) &&
        (!withTransport || d.includesTransport),
      );
    }
    const sortVal = document.getElementById("sort")?.value || "relevant";
    if (sortVal === "stars_desc") {
      list.sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.price - b.price);
    } else if (sortVal === "departure") {
      list.sort((a, b) => String(a.departureDateTime || "9999").localeCompare(String(b.departureDateTime || "9999")));
    } else if (sortVal === "duration") {
      const minutes = (d) => (d.type === "Vols" ? flightMinutes(d) : (d.durationHours || 999) * 60);
      list.sort((a, b) => minutes(a) - minutes(b));
    } else if (sortVal === "seats_desc") {
      list.sort((a, b) => (b.seats || 0) - (a.seats || 0) || a.price - b.price);
    } else if (sortVal === "price") {
      list.sort((a, b) => a.price - b.price);
    } else if (sortVal === "price_desc") {
      list.sort((a, b) => b.price - a.price);
    } else if (sortVal === "rating_desc") {
      list.sort((a, b) => {
        const diff = (b.averageRating || 0) - (a.averageRating || 0);
        if (diff !== 0) return diff;
        const reviewDiff = (b.reviewCount || 0) - (a.reviewCount || 0);
        if (reviewDiff !== 0) return reviewDiff;
        return (b.stars || 0) - (a.stars || 0);
      });
    } else {
      list.sort((a, b) => (a._originalIndex ?? 0) - (b._originalIndex ?? 0));
    }
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    page = Math.min(Math.max(1, Number(page) || 1), pages);

    // Synchronisation URL avec replaceState
    const currentParams = new URLSearchParams(location.search);
    currentParams.delete("type");
    types.forEach((t) => currentParams.append("type", t));
    if (city) currentParams.set("ville", city);
    else currentParams.delete("ville");

    if (max < defaultMax) currentParams.set("maxPrice", max);
    else currentParams.delete("maxPrice");

    if (sortVal && sortVal !== sortOptions[0][0]) currentParams.set("sort", sortVal);
    else currentParams.delete("sort");

    if (page > 1) currentParams.set("page", page);
    else currentParams.delete("page");

    if (pageSize !== 8) currentParams.set("pageSize", pageSize);
    else currentParams.delete("pageSize");

    if (currentView === "grid") currentParams.set("view", "grid");
    else currentParams.delete("view");

    const newQuery = currentParams.toString();
    const newUrl = `${location.pathname}${newQuery ? "?" + newQuery : ""}${location.hash}`;
    if (location.search !== (newQuery ? "?" + newQuery : "")) {
      history.replaceState({ page, sortVal, currentView, pageSize }, "", newUrl);
    }

    const nouns = { "Hôtels & Riads": ["établissement", "établissements"], "Vols": ["vol", "vols"], "Location de voiture": ["véhicule", "véhicules"], "Taxi/Transferts": ["transfert", "transferts"], "Excursions": ["excursion", "excursions"] };
    if (vertical) {
      const [one, many] = nouns[vertical];
      document.getElementById("result-count").textContent = `${list.length} ${list.length > 1 ? many : one} disponible${list.length > 1 ? "s" : ""}`;
    } else document.getElementById("result-count").textContent =
      list.length +
      " offre" +
      (list.length !== 1 ? "s" : "") +
      " trouvée" +
      (list.length !== 1 ? "s" : "");
    document.getElementById("result-list").innerHTML = list.length
      ? list
          .slice((page - 1) * pageSize, page * pageSize)
          .map(resultCard)
          .join("")
      : `<div class="empty-state"><h3>Aucune offre ne correspond à votre recherche</h3><p>${hasSearch ? "Essayez d’autres dates, une autre destination ou moins de filtres." : "Essayez d’élargir vos critères de recherche."}</p>${hasSearch || dest ? `<a class="btn btn-outline" href="${vertical ? navUrl(vertical) : root + "catalogue.html"}">Effacer la recherche</a>` : ""}</div>${(() => { const alt = data.filter((o) => !vertical || o.type === vertical).slice(0, 3); return (hasSearch || dest) && alt.length ? `<h3 class="empty-suggest-title">${vertical ? "Nos offres « " + esc(page_.title) + " » disponibles" : "Nos offres du moment"}</h3>${alt.map(resultCard).join("")}` : ""; })()}`;
    const paginationEl = document.getElementById("pagination");
    if (pages > 1) {
      const pageNumbers = (() => {
        if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
        const set = new Set([1, pages, page - 1, page, page + 1]);
        return [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
      })();

      let prevNum = 0;
      const buttonsHtml = pageNumbers.map((num) => {
        const dots = prevNum > 0 && num - prevNum > 1 ? '<span class="pagination-dots" aria-hidden="true">…</span>' : '';
        prevNum = num;
        return `${dots}<button type="button" class="${page === num ? "active" : ""}" data-page="${num}" ${page === num ? 'aria-current="page"' : ''} aria-label="Page ${num}">${num}</button>`;
      }).join("");

      paginationEl.innerHTML = `<button type="button" class="pagination-prev" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""} aria-label="Page précédente">‹</button>${buttonsHtml}<button type="button" class="pagination-next" data-page="${page + 1}" ${page >= pages ? "disabled" : ""} aria-label="Page suivante">›</button>`;
    } else {
      paginationEl.innerHTML = "";
    }
    paginationEl.querySelectorAll("button[data-page]:not([disabled])").forEach(
      (b) =>
        (b.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const target = Number(b.dataset.page);
          if (target && target >= 1 && target <= pages && target !== page) {
            page = target;
            render();
            window.scrollTo({ top: 230, behavior: "smooth" });
          }
        }),
    );
  }
  filters.addEventListener("input", () => {
    page = 1;
    render();
  });
  filters.addEventListener("change", () => {
    page = 1;
    render();
  });
  const sortSelect = document.getElementById("sort");
  if (sortSelect) {
    if (p.has("sort")) sortSelect.value = p.get("sort");
    sortSelect.onchange = () => {
      page = 1;
      render();
    };
  }
  document.getElementById("clear-filters").onclick = () => {
    filters
      .querySelectorAll("input[type=checkbox]")
      .forEach((i) => (i.checked = false));
    filters.querySelectorAll("select").forEach((select) => { select.value = ""; });
    filters.querySelectorAll('input[type="text"]').forEach((input) => { input.value = ""; });
    citySuggestions.innerHTML = "";
    citySuggestions.classList.add("hidden");
    const priceFilter = document.getElementById("price-filter");
    priceFilter.value = priceFilter.dataset.defaultValue;
    if (sortSelect) sortSelect.value = "relevant";
    page = 1;
    render();
  };

  window.addEventListener("popstate", () => {
    const newP = new URLSearchParams(location.search);
    page = Math.max(1, Number(newP.get("page")) || 1);
    pageSize = [8, 12, 24].includes(Number(newP.get("pageSize"))) ? Number(newP.get("pageSize")) : 8;
    if (pageSizeSelect) pageSizeSelect.value = String(pageSize);
    if (sortSelect) sortSelect.value = newP.get("sort") || "relevant";
    const popView = newP.get("view") || localStorage.getItem("atlas-catalog-view") || "list";
    setView(popView);
    const popTypes = newP.getAll("type");
    filters.querySelectorAll('input[name="type"]').forEach((input) => {
      input.checked = popTypes.includes(input.value);
    });
    if (cityFilter) cityFilter.value = newP.get("ville") || "";
    const priceVal = Number(newP.get("maxPrice"));
    if (priceVal && priceFilterEl) priceFilterEl.value = priceVal;
    else if (priceFilterEl) priceFilterEl.value = priceFilterEl.dataset.defaultValue;
    render();
  });

  render();
}
async function refreshCart() {
  let count = 0;
  const user = loggedUser();
  if (user?.role === "CLIENT") {
    try {
      const response = await fetch(`${apiBase()}/api/cart`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${Auth.getToken()}` },
      });
      if (response.ok) count = Number((await response.json()).itemCount) || 0;
    } catch {
      // Le compteur reste à 0 si l'API est momentanément indisponible.
    }
  }
  document.querySelectorAll("#cart-count").forEach((el) => (el.textContent = count));
}
function toast(msg) {
  document.querySelector(".toast")?.remove();
  let div = document.createElement("div");
  div.className = "toast";
  div.setAttribute("role", "status");
  div.textContent = msg;
  document.body.append(div);
  setTimeout(() => div.remove(), 3500);
}
/* ---- Mode guichet (agent / admin) : réservation au nom d'un client ---- */
const COUNTER_KEY = "atlas.counterClient";
const isStaffUser = () => loggedUser()?.role === "AGENT";
function counterClient() {
  try {
    const p = new URLSearchParams(location.search);
    if (p.get("pourClient")) {
      const c = { id: Number(p.get("pourClient")), name: p.get("clientName") || "Client", replaces: p.get("remplace") ? Number(p.get("remplace")) : null, replacesRef: p.get("remplaceRef") || "" };
      sessionStorage.setItem(COUNTER_KEY, JSON.stringify(c));
      return c;
    }
    return JSON.parse(sessionStorage.getItem(COUNTER_KEY) || "null");
  } catch { return null; }
}
function counterBanner() {
  const c = counterClient();
  if (!c || !isStaffUser()) return;
  const space = "agent";
  document.body.insertAdjacentHTML("afterbegin", `<div class="counter-banner" role="status">${icon("headset")}<span>${c.replaces ? `Modification de <strong>${esc(c.replacesRef)}</strong> pour <strong>${esc(c.name)}</strong> : choisissez les nouvelles dates ou participants puis « Réserver » ; l’ancienne réservation sera annulée.` : `Mode guichet : vous réservez pour <strong>${esc(c.name)}</strong>. Choisissez une offre puis « Réserver ».`}</span><a href="${root}${space}/index.html?page=client&id=${c.id}">Fiche du client</a><button type="button" data-counter-exit>Quitter le mode guichet</button></div>`);
  document.querySelector("[data-counter-exit]").addEventListener("click", () => { try { sessionStorage.removeItem(COUNTER_KEY); } catch {} location.href = `${root}${space}/index.html?page=clients`; });
}
/** Réservation au guichet : coordonnées, puis POST /api/bookings/for-client ; l'agent est renvoyé vers la réservation créée. */
function counterBook(target, criteria, extra = {}) {
  const c = counterClient();
  return new Promise((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.className = "counter-dialog";
    dialog.innerHTML = `<form method="dialog"><h2>${c.replaces ? "Modifier " + esc(c.replacesRef) : "Réserver pour " + esc(c.name)}</h2><p>${esc(target.title)} · paiement au guichet : la réservation est confirmée et l’encaissement se fait dans « Paiements à l’arrivée ».${c.replaces ? ` La réservation ${esc(c.replacesRef)} sera annulée et ses places libérées.` : ""}</p>
      <label>Téléphone du client<input name="phone" type="tel" maxlength="40" placeholder="Laisser vide = téléphone du compte"></label>
      <label>Note interne (facultatif)<textarea name="notes" maxlength="500" rows="2"></textarea></label>
      <p class="counter-error" role="alert"></p>
      <div class="counter-actions"><button type="button" value="cancel" class="btn btn-outline">Annuler</button><button type="submit" value="ok" class="btn btn-yellow">Confirmer la réservation</button></div></form>`;
    document.body.append(dialog); dialog.showModal();
    dialog.querySelector('button[value="cancel"]').onclick = () => { dialog.close(); dialog.remove(); reject(new Error("Réservation au guichet abandonnée.")); };
    dialog.querySelector("form").onsubmit = async (event) => {
      event.preventDefault();
      const f = event.target, btn = f.querySelector('[type="submit"]'); btn.disabled = true;
      try {
        const body = { clientId: c.id, quantity: extra.quantity || 1, travelCriteria: JSON.stringify(criteria || {}), contactPhone: f.elements.phone.value.trim() || null, notes: f.elements.notes.value.trim() || null,
          roomTypeId: extra.roomTypeId || null, checkInDate: extra.checkInDate || null, checkOutDate: extra.checkOutDate || null, rooms: extra.rooms || null };
        if (target.bundle) body.bundleId = target.id; else body.offerId = target.id;
        if (c.replaces) body.replacesBookingId = c.replaces;
        const response = await fetch(`${apiBase()}/api/bookings/for-client`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${Auth.getToken()}` }, body: JSON.stringify(body) });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "Réservation impossible.");
        const space = "agent";
        // La modification est faite : le mode guichet reste ouvert pour ce client, sans remplacement.
        try { sessionStorage.setItem(COUNTER_KEY, JSON.stringify({ id: c.id, name: c.name })); } catch {}
        location.href = `${root}${space}/index.html?page=booking&id=${payload.id}`;
      } catch (e) { f.querySelector(".counter-error").textContent = e.message; btn.disabled = false; }
    };
  });
}

async function addItem(d, dates, extraPayload = {}) {
  if (isStaffUser() && counterClient()) return counterBook(d, dates, extraPayload);
  const user = loggedUser();
  if (user?.role === "CLIENT") {
    const payload = {
      offerId: d.id,
      quantity: extraPayload.quantity || 1,
      travelCriteria: JSON.stringify(dates || {}),
      ...extraPayload
    };
    const response = await fetch(`${apiBase()}/api/cart/items`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${Auth.getToken()}`,
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      let message = "Impossible d’ajouter cette offre au panier.";
      try {
        const payload = await response.json();
        message = payload.message || message;
        if (Array.isArray(payload.details) && payload.details.length) {
          message += " : " + payload.details.map(d => [d.field, d.message].filter(Boolean).join(" : ")).join("; ");
        }
      } catch {
        // La réponse d'erreur n'est pas au format JSON.
      }
      throw new Error(message);
    }
    await refreshCart();
    toast("Offre ajoutée à votre panier client");
    return;
  }
  throw new Error("Connectez-vous avec un compte client pour réserver.");
}
/* ---- Fiche d'un vol : itinéraire, passagers (noms), places restantes et total ---- */
/** Politique d'annulation lisible : null = règle de la plateforme, -1 = non annulable. */
function cancellationText(hours, moment = "service") {
  if (hours === -1) return "Non annulable : aucun remboursement après réservation.";
  if (hours == null) return `Annulation gratuite selon les conditions Atlas Voyage (jusqu’à 48 h avant le ${moment}).`;
  if (hours === 0) return `Annulation gratuite jusqu’au ${moment}.`;
  return hours % 24 === 0 ? `Annulation gratuite jusqu’à ${hours / 24} jour${hours / 24 > 1 ? "s" : ""} avant le ${moment}.` : `Annulation gratuite jusqu’à ${hours} h avant le ${moment}.`;
}
/** Fiche excursion : itinéraire, informations pratiques, choix du départ, adultes / enfants et total. */
function excursionDetailSetup(d, params) {
  const box = document.querySelector(".booking-box");
  const copy = document.querySelector(".detail-copy");
  if (!box || !copy) return;
  const lines = (text) => String(text || "").split(/\n|;/).map((x) => x.trim()).filter(Boolean);
  const spec = (label, value) => value == null || value === "" ? "" : `<div class="car-spec"><span>${esc(label)}</span><strong>${esc(String(value))}</strong></div>`;
  const steps = String(d.itinerary || "").split(/—|–|->|→/).map((x) => x.trim()).filter(Boolean);
  copy.querySelector("h2")?.insertAdjacentHTML("beforebegin", `<div class="car-specs">${[spec("Durée", d.durationHours ? d.durationHours + " h" : null), spec("Difficulté", DIFFICULTY[d.difficulty] || d.difficulty), spec("Langues du guide", d.guideLanguages), spec("Guide", d.includesGuide ? "Inclus" : "Non inclus"), spec("Transport", d.includesTransport ? "Inclus" : "Non inclus"), spec("Groupe", d.minParticipants ? "Départ garanti dès " + d.minParticipants + " participants" : null)].join("")}</div>`);
  copy.querySelector(".amenities")?.insertAdjacentHTML("afterend", `
    ${steps.length > 1 ? `<h2>Itinéraire</h2><ol class="exc-steps">${steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
    ${d.meetingPoint ? `<h2>Point de rendez-vous</h2><p class="exc-meeting">${icon("pin")} ${esc(d.meetingPoint)}</p>` : ""}
    ${lines(d.includedItems).length || lines(d.excludedItems).length ? `<div class="exc-incl">${lines(d.includedItems).length ? `<div><h3>Inclus</h3><ul>${lines(d.includedItems).map((x) => `<li class="yes">${icon("check")} ${esc(x)}</li>`).join("")}</ul></div>` : ""}${lines(d.excludedItems).length ? `<div><h3>Non inclus</h3><ul>${lines(d.excludedItems).map((x) => `<li class="no">${icon("x")} ${esc(x)}</li>`).join("")}</ul></div>` : ""}</div>` : ""}
    <h2>Conditions</h2><ul class="car-conditions">
      <li>${icon("users")} Prix par personne : adulte ${money(d.price)}${d.childPrice != null ? `, enfant (2 à 11 ans) ${money(d.childPrice)}` : " (même prix pour les enfants)"}.</li>
      <li>${icon("check")} ${esc(cancellationText(d.freeCancellationHours, "départ"))}</li></ul>`);

  // Formulaire : départ, adultes, enfants
  const priceLabel = box.querySelector("p");
  if (priceLabel) priceLabel.textContent = "Prix par adulte";
  ["start-date", "end-date", "booking-travelers"].forEach((id) => { box.querySelector(`label[for="${id}"]`)?.remove(); document.getElementById(id).hidden = true; });
  const note = box.querySelector(".price-note");
  const departures = excursionDepartures(d, "").filter(() => true);
  const all = (d.availabilities || []).filter((a) => new Date(a.startAt) > new Date()).sort((a, b) => a.startAt.localeCompare(b.startAt));
  if (note && all[0]) note.firstChild && (note.innerHTML = note.innerHTML.replace(/Prochaine disponibilité[^<]*/, "Prochain départ : " + departureLabel(all[0].startAt)));
  const wanted = (params.get("excursionDate") || "").slice(0, 10);
  const pick = all.find((a) => a.startAt.slice(0, 10) === wanted && a.capacity > 0) || all.find((a) => a.capacity > 0);
  const guests = Math.max(1, Number(params.get("excursionGuests")) || 1);
  document.getElementById("add-cart").insertAdjacentHTML("beforebegin", `<div class="taxi-form">
    <label for="exc-departure">Départ</label>
    <select id="exc-departure">${all.length ? all.map((a) => `<option value="${esc(a.startAt.slice(0, 16))}" data-left="${a.capacity}" ${a === pick ? "selected" : ""} ${a.capacity > 0 ? "" : "disabled"}>${esc(departureLabel(a.startAt))} · ${a.capacity > 0 ? a.capacity + " place" + (a.capacity > 1 ? "s" : "") : "complet"}</option>`).join("") : '<option value="">Aucun départ prévu</option>'}</select>
    <div class="exc-party"><label>Adultes <small>12 ans et +</small><input id="exc-adults" type="number" min="1" max="60" value="${guests}"></label><label>Enfants <small>2 à 11 ans</small><input id="exc-children" type="number" min="0" max="59" value="0"></label></div>
  </div>`);
  document.getElementById("box-total-price").insertAdjacentHTML("afterend", `<div id="exc-quote" class="car-quote" aria-live="polite"></div>`);
  const sel = document.getElementById("exc-departure"), adults = document.getElementById("exc-adults"), children = document.getElementById("exc-children");
  const childFare = d.childPrice != null ? d.childPrice : d.price;
  let problem = null;
  function refresh() {
    const a = Math.max(0, Number(adults.value) || 0), c = Math.max(0, Number(children.value) || 0), seats = a + c;
    const left = Number(sel.selectedOptions[0]?.dataset.left || 0);
    problem = !sel.value ? "Aucun départ n’est prévu pour le moment." : a < 1 ? "Un adulte au moins doit participer." : seats > left ? `Plus que ${left} place${left > 1 ? "s" : ""} sur ce départ.` : null;
    document.getElementById("start-date").value = sel.value.slice(0, 10);
    document.getElementById("exc-quote").innerHTML = `<div class="car-quote__line"><span>${a} adulte${a > 1 ? "s" : ""} × ${money(d.price)}</span><strong>${money(a * d.price)}</strong></div>${c ? `<div class="car-quote__line"><span>${c} enfant${c > 1 ? "s" : ""} × ${money(childFare)}</span><strong>${money(c * childFare)}</strong></div>` : ""}<div class="car-quote__total"><span>Total</span><strong>${money(a * d.price + c * childFare)}</strong></div>${problem ? `<p class="car-quote__problem">${esc(problem)}</p>` : left && left <= 5 ? `<p class="car-quote__hint">Plus que ${left} place${left > 1 ? "s" : ""} sur ce départ.</p>` : ""}`;
    document.getElementById("add-cart").disabled = !!problem;
    document.getElementById("book-now").disabled = !!problem;
  }
  [sel, adults, children].forEach((el) => { el.addEventListener("change", refresh); el.addEventListener("input", refresh); });
  refresh();
  window.__excursion = () => {
    if (problem) return { error: problem };
    const a = Number(adults.value), c = Number(children.value) || 0;
    if (!Number.isInteger(a) || a < 1 || !Number.isInteger(c) || c < 0) return { error: "Indiquez le nombre d’adultes et d’enfants." };
    return { seats: a + c, criteria: { startDate: sel.value, excursionDate: sel.value.slice(0, 10), adults: a, children: c, participants: a + c, travelers: a + c } };
  };
  void departures;
}

/** Fiche transfert : trajet, véhicule, conditions, formulaire (aller simple / aller-retour, horaires, passagers, vol) et devis. */
function taxiDetailSetup(d, params) {
  const box = document.querySelector(".booking-box");
  const copy = document.querySelector(".detail-copy");
  if (!box || !copy) return;
  const spec = (label, value) => value == null || value === "" ? "" : `<div class="car-spec"><span>${esc(label)}</span><strong>${esc(String(value))}</strong></div>`;
  copy.querySelector("h2")?.insertAdjacentHTML("beforebegin", `<div class="taxi-route"><span>${icon("pin")}<strong>${esc(d.pickupLocation || d.city)}</strong></span><i aria-hidden="true">→</i><span>${icon("pin")}<strong>${esc(d.dropoffLocation || d.city)}</strong></span><small>≈ ${durationLabel(d.tripMinutes)}</small></div>
    <div class="car-specs">${[spec("Véhicule", d.vehicleType || "Privé"), spec("Passagers max", d.maxPassengers + " par véhicule"), spec("Bagages max", d.maxLuggage != null ? d.maxLuggage + " valise" + (d.maxLuggage > 1 ? "s" : "") : null), spec("Durée estimée", durationLabel(d.tripMinutes)), spec("Attente incluse", d.waitingMinutes ? d.waitingMinutes + " min" : null), spec("Véhicules", d.fleetSize)].join("")}</div>`);
  copy.querySelector(".amenities")?.insertAdjacentHTML("afterend", `<h2>Conditions du transfert</h2><ul class="car-conditions">
    <li>${icon("user")} Transfert privé : le véhicule n’est pas partagé avec d’autres clients.</li>
    <li>${icon("users")} Jusqu’à ${d.maxPassengers} passagers par véhicule ; au-delà, un véhicule supplémentaire est réservé automatiquement.</li>
    <li>${icon("wallet")} Prix par véhicule : ${money(d.price)} le trajet${d.roundTripPrice ? `, ${money(d.roundTripPrice)} l’aller-retour` : ", deux trajets pour un aller-retour"}.</li>
    ${d.waitingMinutes ? `<li>${icon("clock")} ${d.waitingMinutes} minutes d’attente incluses à la prise en charge ; indiquez votre numéro de vol pour que le chauffeur suive l’arrivée.</li>` : ""}
    <li>${icon("check")} ${esc(cancellationText(d.freeCancellationHours, "transfert"))}</li></ul>`);
  // Localisation GPS : si le fournisseur a renseigné des coordonnées, on affiche une carte avec un ou deux points et les liens « Ouvrir dans un GPS ».
  const pickCoords = d.pickupLatitude != null && d.pickupLongitude != null ? [Number(d.pickupLatitude), Number(d.pickupLongitude)] : null;
  const dropCoords = d.dropoffLatitude != null && d.dropoffLongitude != null ? [Number(d.dropoffLatitude), Number(d.dropoffLongitude)] : null;
  if (pickCoords || dropCoords) {
    const gpsLink = (c, label) => c ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${c[0]},${c[1]}" target="_blank" rel="noopener">${icon("pin")} ${esc(label)}</a>` : "";
    copy.insertAdjacentHTML("beforeend", `<h2>Localisation</h2><p class="price-note">${gpsLink(pickCoords, "Ouvrir la prise en charge dans un GPS")}${pickCoords && dropCoords ? " · " : ""}${gpsLink(dropCoords, "Ouvrir la dépose dans un GPS")}</p><div id="taxi-map" style="height:260px;border-radius:12px;overflow:hidden;margin-top:10px"></div>`);
    if (window.L) {
      const map = L.map("taxi-map", { zoomControl: true, scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 18 }).addTo(map);
      const marks = [];
      if (pickCoords) marks.push(L.marker(pickCoords).addTo(map).bindPopup("Prise en charge : " + esc(d.pickupLocation || "")));
      if (dropCoords) marks.push(L.marker(dropCoords).addTo(map).bindPopup("Dépose : " + esc(d.dropoffLocation || "")));
      if (pickCoords && dropCoords) { L.polyline([pickCoords, dropCoords], { color: "#0b3c8f", weight: 3, opacity: 0.6, dashArray: "6 6" }).addTo(map); map.fitBounds(L.latLngBounds([pickCoords, dropCoords]).pad(0.3)); }
      else map.setView(pickCoords || dropCoords, 14);
    }
  }

  const priceLabel = box.querySelector("p");
  if (priceLabel) priceLabel.textContent = "Prix par véhicule, trajet simple";
  // Remplace les champs génériques par le formulaire du transfert
  ["start-date", "end-date", "booking-travelers"].forEach((id) => { const el = document.getElementById(id); box.querySelector(`label[for="${id}"]`)?.remove(); el.hidden = true; });
  const now = new Date(Date.now() + 2 * 3600000), localMin = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const round = params.get("taxiTrip") === "round";
  document.getElementById("add-cart").insertAdjacentHTML("beforebegin", `<div class="taxi-form">
    <div class="taxi-trip-switch" role="radiogroup" aria-label="Type de trajet"><label><input type="radio" name="taxi-trip" value="oneway" ${round ? "" : "checked"}> Aller simple</label><label><input type="radio" name="taxi-trip" value="round" ${round ? "checked" : ""}> Aller-retour</label></div>
    <label for="taxi-dep">Prise en charge (date et heure)</label><input id="taxi-dep" type="datetime-local" min="${localMin}" value="${esc((params.get("taxiDeparture") || "").slice(0, 16))}">
    <div id="taxi-back-wrap" ${round ? "" : "hidden"}><label for="taxi-back">Retour (date et heure)</label><input id="taxi-back" type="datetime-local" min="${localMin}" value="${esc((params.get("taxiReturn") || "").slice(0, 16))}"></div>
    <label for="taxi-pax">Passagers</label><input id="taxi-pax" type="number" min="1" max="${d.maxPassengers * d.fleetSize}" value="${Math.max(1, Number(params.get("taxiPassengers")) || 1)}">
    <label for="taxi-flight">Numéro de vol <small>(facultatif)</small></label><input id="taxi-flight" maxlength="12" placeholder="Ex. AT 401" autocomplete="off">
  </div>`);
  document.getElementById("box-total-price").insertAdjacentHTML("afterend", `<div id="taxi-quote" class="car-quote" aria-live="polite"></div>`);
  const dep = document.getElementById("taxi-dep"), back = document.getElementById("taxi-back"), pax = document.getElementById("taxi-pax"), flight = document.getElementById("taxi-flight");
  const isRound = () => box.querySelector('input[name="taxi-trip"]:checked').value === "round";
  let timer = null, lastProblem = null;
  async function refresh() {
    const out = document.getElementById("taxi-quote");
    document.getElementById("taxi-back-wrap").hidden = !isRound();
    // Champs génériques masqués, gardés à jour pour les contrôles communs de la fiche.
    document.getElementById("start-date").value = dep.value.slice(0, 10); document.getElementById("end-date").value = "";
    if (!dep.value) { out.innerHTML = "<small>Choisissez la date et l’heure de prise en charge pour voir le prix.</small>"; lastProblem = "Choisissez la date et l’heure de prise en charge."; return; }
    if (isRound() && !back.value) { out.innerHTML = "<small>Indiquez la date et l’heure du retour.</small>"; lastProblem = "Indiquez la date et l’heure du retour."; return; }
    const q = new URLSearchParams({ departureAt: dep.value + ":00", passengers: Math.max(1, Number(pax.value) || 1) });
    if (isRound()) q.set("returnAt", back.value + ":00");
    try {
      const res = await fetch(`${apiBase()}/api/offers/${d.id}/taxi-quote?${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Devis indisponible");
      lastProblem = data.problem || null;
      out.innerHTML = `<div class="car-quote__line"><span>${data.roundTrip ? "Aller-retour" : "Aller simple"} × ${data.vehicles} véhicule${data.vehicles > 1 ? "s" : ""}</span><strong>${money(data.perVehicle)} / véh.</strong></div><div class="car-quote__total"><span>Total</span><strong>${money(data.total)}</strong></div>${data.vehicles > 1 ? `<p class="car-quote__hint">${data.passengers} passagers : ${data.vehicles} véhicules de ${d.maxPassengers} places.</p>` : ""}${data.problem ? `<p class="car-quote__problem">${esc(data.problem)}</p>` : ""}`;
    } catch (e) { out.innerHTML = `<p class="car-quote__problem">${esc(e.message)}</p>`; lastProblem = e.message; }
    document.getElementById("add-cart").disabled = !!lastProblem;
    document.getElementById("book-now").disabled = !!lastProblem;
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(refresh, 250); };
  [dep, back, pax].forEach((el) => { el.addEventListener("change", schedule); el.addEventListener("input", schedule); });
  box.querySelectorAll('input[name="taxi-trip"]').forEach((r) => r.addEventListener("change", schedule));
  dep.addEventListener("change", () => { back.min = dep.value || localMin; });
  refresh();
  window.__taxiRide = () => {
    if (!dep.value) return { error: "Choisissez la date et l’heure de prise en charge." };
    if (isRound() && (!back.value || back.value <= dep.value)) return { error: "Le retour doit avoir lieu après la prise en charge." };
    const passengers = Number(pax.value);
    if (!Number.isInteger(passengers) || passengers < 1) return { error: "Indiquez le nombre de passagers." };
    const flightNumber = flight.value.trim().toUpperCase();
    if (flightNumber && !/^[A-Z0-9]{2}\s?[0-9]{1,5}[A-Z]?$/.test(flightNumber)) return { error: "Numéro de vol invalide (ex. AT 401)." };
    if (lastProblem) return { error: lastProblem };
    const vehicles = Math.max(1, Math.ceil(passengers / d.maxPassengers));
    const criteria = { taxiTrip: isRound() ? "round" : "oneway", taxiDeparture: dep.value, taxiPassengers: String(passengers), passengers,
      taxiFrom: d.pickupLocation, taxiTo: d.dropoffLocation };
    if (isRound()) criteria.taxiReturn = back.value; else delete criteria.taxiReturn;
    if (flightNumber) criteria.flightNumber = flightNumber;
    return { vehicles, criteria };
  };
}

/** Fiche voiture : caractéristiques, conditions, formulaire de location (heures, véhicules, conducteur) et devis au jour. */
function carDetailSetup(d, params) {
  const box = document.querySelector(".booking-box");
  const copy = document.querySelector(".detail-copy");
  if (!box || !copy) return;
  const yes = (v) => v;
  const spec = (label, value) => value == null || value === "" ? "" : `<div class="car-spec"><span>${esc(label)}</span><strong>${esc(String(value))}</strong></div>`;
  copy.querySelector("h2")?.insertAdjacentHTML("beforebegin", `<div class="car-specs">${[
    spec("Catégorie", CAR_CATEGORIES[d.category] || d.category),
    spec("Boîte de vitesses", ({ AUTOMATIC: "Automatique", MANUAL: "Manuelle" })[d.transmission] || d.transmission),
    spec("Places", d.seats || null), spec("Portes", d.doors || null),
    spec("Valises", d.luggage), spec("Carburant", CAR_FUELS[d.fuelType] || d.fuelType),
    spec("Climatisation", d.airConditioning ? "Oui" : "Non"),
    spec("Kilométrage", d.mileageLimitKm ? d.mileageLimitKm + " km / jour inclus" : "Illimité")].filter(yes).join("")}</div>`);
  const amen = copy.querySelector(".amenities");
  amen?.insertAdjacentHTML("afterend", `<h2>Conditions de location</h2><ul class="car-conditions">
    <li>${icon("user")} Conducteur de ${d.minimumDriverAge} à ${d.maximumDriverAge} ans, permis valide exigé à la prise en charge.</li>
    <li>${icon("clock")} Facturation au jour : chaque période de 24 h commencée est due${d.minimumRentalDays > 1 ? ` ; location de ${d.minimumRentalDays} jours minimum` : ""}.</li>
    ${d.depositAmount ? `<li>${icon("wallet")} Caution de ${money(d.depositAmount)} bloquée à la prise en charge, restituée au retour du véhicule.</li>` : ""}
    ${d.insurance ? `<li>${icon("shield")} ${esc(d.insurance)}</li>` : ""}
    <li>${icon("pin")} Prise en charge : ${esc(d.pickupLocation || d.city)}${d.allowsDifferentDropoff ? ` · restitution possible à ${esc(d.dropoffLocations.join(", "))}${d.oneWayFee ? ` (supplément ${money(d.oneWayFee)})` : ""}` : " · restitution au même endroit"}.</li>
    <li>${icon("check")} ${esc(cancellationText(d.freeCancellationHours, "début de la location"))}</li></ul>`);

  // Formulaire : dates + heures, véhicules, conducteur
  const priceLabel = box.querySelector("p");
  if (priceLabel) priceLabel.textContent = "Prix par jour";
  const start = document.getElementById("start-date"), end = document.getElementById("end-date");
  const today = new Date().toISOString().slice(0, 10);
  start.min = today; end.min = today;
  box.querySelector('label[for="start-date"]').textContent = "Prise en charge";
  box.querySelector('label[for="end-date"]').textContent = "Restitution";
  start.insertAdjacentHTML("afterend", `<input id="car-pickup-time" type="time" value="${esc(params.get("pickupTime") || "10:00")}" aria-label="Heure de prise en charge">`);
  end.insertAdjacentHTML("afterend", `<input id="car-return-time" type="time" value="${esc(params.get("returnTime") || "10:00")}" aria-label="Heure de restitution">`);
  [start, end].forEach((el) => el.parentElement.classList?.add("car-when"));
  const travelers = document.getElementById("booking-travelers");
  box.querySelector('label[for="booking-travelers"]').textContent = "Nombre de véhicules";
  travelers.max = String(d.fleetSize || 1); travelers.value = "1";
  const age = document.getElementById("booking-driver-age");
  const ageParam = params.get("driverAge") || "";
  age.value = /^[0-9]{2}$/.test(ageParam) ? ageParam : "";
  age.placeholder = `${d.minimumDriverAge} à ${d.maximumDriverAge} ans`;
  box.querySelector('label[for="booking-driver-age"]').insertAdjacentHTML("beforebegin", `<label for="car-driver-name">Nom du conducteur principal</label><input id="car-driver-name" autocomplete="name" placeholder="Tel qu’il figure sur le permis" value="${esc(loggedUser()?.fullName || "")}">`);
  const dropoff = document.getElementById("booking-dropoff");
  if (d.oneWayFee) [...dropoff.options].forEach((o) => { if (o.value) o.textContent += ` (+ ${money(d.oneWayFee)})`; });
  if (params.get("dropoff")) { const opt = [...dropoff.options].find((o) => o.value.toLowerCase() === params.get("dropoff").toLowerCase()); if (opt) dropoff.value = opt.value; }
  document.getElementById("box-total-price").insertAdjacentHTML("afterend", `<div id="car-quote" class="car-quote" aria-live="polite"></div>`);

  const range = () => {
    if (!start.value || !end.value) return null;
    return { from: `${start.value}T${document.getElementById("car-pickup-time").value || "10:00"}:00`, to: `${end.value}T${document.getElementById("car-return-time").value || "10:00"}:00` };
  };
  let timer = null, lastProblem = null;
  async function refresh() {
    const out = document.getElementById("car-quote");
    const r = range(), vehicles = Math.max(1, Number(travelers.value) || 1);
    if (!r) { out.innerHTML = `<small>Choisissez les dates et heures pour voir le prix total.</small>`; lastProblem = null; return; }
    if (r.to <= r.from) { out.innerHTML = `<p class="car-quote__problem">La restitution doit suivre la prise en charge.</p>`; lastProblem = "La restitution doit suivre la prise en charge."; return; }
    const q = new URLSearchParams({ pickupAt: r.from, returnAt: r.to, pickup: d.pickupLocation, dropoff: dropoff.value || "", vehicles });
    try {
      const res = await fetch(`${apiBase()}/api/offers/${d.id}/car-quote?${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Devis indisponible");
      lastProblem = data.problem || null;
      out.innerHTML = `<div class="car-quote__line"><span>${data.days} jour${data.days > 1 ? "s" : ""} × ${money(data.averageDaily)}${vehicles > 1 ? ` × ${vehicles} véhicules` : ""}</span><strong>${money(Number(data.rental) * vehicles)}</strong></div>${Number(data.oneWayFee) > 0 ? `<div class="car-quote__line"><span>Restitution dans un autre lieu</span><strong>${money(Number(data.oneWayFee) * vehicles)}</strong></div>` : ""}<div class="car-quote__total"><span>Total</span><strong>${money(data.total)}</strong></div>${data.problem ? `<p class="car-quote__problem">${esc(data.problem)}</p>` : data.available <= 2 ? `<p class="car-quote__hint">Plus que ${data.available} véhicule${data.available > 1 ? "s" : ""} sur ces dates.</p>` : ""}`;
    } catch (e) { out.innerHTML = `<p class="car-quote__problem">${esc(e.message)}</p>`; lastProblem = e.message; }
    document.getElementById("add-cart").disabled = !!lastProblem;
    document.getElementById("book-now").disabled = !!lastProblem;
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(refresh, 250); };
  start.addEventListener("change", () => { end.min = start.value || today; if (end.value && end.value < start.value) end.value = ""; schedule(); });
  [end, travelers, dropoff, document.getElementById("car-pickup-time"), document.getElementById("car-return-time")].forEach((el) => { el.addEventListener("change", schedule); el.addEventListener("input", schedule); });
  refresh();

  window.__carRental = () => {
    const r = range();
    if (!r) return { error: "Choisissez les dates et heures de prise en charge et de restitution." };
    if (r.to <= r.from) return { error: "La restitution doit suivre la prise en charge." };
    const days = rentalDays(r.from, r.to);
    if (days < d.minimumRentalDays) return { error: `Durée minimale de location : ${d.minimumRentalDays} jours.` };
    const vehicles = Number(travelers.value);
    if (!Number.isInteger(vehicles) || vehicles < 1 || vehicles > (d.fleetSize || 1)) return { error: `Indiquez entre 1 et ${d.fleetSize || 1} véhicule(s).` };
    const driverName = document.getElementById("car-driver-name").value.trim();
    if (driverName.length < 3) return { error: "Indiquez le nom du conducteur principal." };
    const driverAge = Number(age.value);
    if (!Number.isInteger(driverAge) || driverAge < d.minimumDriverAge || driverAge > d.maximumDriverAge) return { error: `Le conducteur doit avoir entre ${d.minimumDriverAge} et ${d.maximumDriverAge} ans pour ce véhicule.` };
    if (lastProblem) return { error: lastProblem };
    const pickup = d.pickupLocation || d.city;
    return { vehicles, criteria: { pickupDate: start.value, pickupTime: document.getElementById("car-pickup-time").value || "10:00",
      returnDate: end.value, returnTime: document.getElementById("car-return-time").value || "10:00",
      startDate: r.from.slice(0, 16), endDate: r.to.slice(0, 16), pickup, dropoff: dropoff.value || pickup,
      driverName, driverAge: String(driverAge), vehicles } };
  };
}

function flightDetailSetup(d) {
  const cabin = { ECONOMY: "Économique", PREMIUM_ECONOMY: "Économique premium", BUSINESS: "Affaires", FIRST: "Première" }[d.cabinClass] || d.cabinClass;
  const stopsLabel = !d.stops ? "Vol direct" : `${d.stops} escale${d.stops > 1 ? "s" : ""}`;
  const legCard = (label, dep, arr, a, b) => !dep ? "" : `<div class="itinerary-leg"><span class="itinerary-label">${label}</span>
    <div class="itinerary-times"><div><strong>${hhmm(dep)}</strong><span>${esc(a)}</span></div>
      <div class="itinerary-line"><small>${durationText(Math.round((new Date(arr) - new Date(dep)) / 60000))}</small><i></i><small>${stopsLabel}</small></div>
      <div><strong>${hhmm(arr)}</strong><span>${esc(b)}</span></div></div>
    <small class="itinerary-date">${new Date(dep).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</small></div>`;
  const intro = document.querySelector(".page-intro > p");
  if (intro) intro.innerHTML = `${icon("plane")} ${esc(d.departureAirport)} → ${esc(d.arrivalAirport)} · ${d.roundTrip ? "Aller-retour" : "Aller simple"}`;
  const crumb = document.querySelector(".page-intro .breadcrumb");
  if (crumb) crumb.innerHTML = `<a href="${root}accueil.html">Accueil</a> / <a href="${root}catalogue.html?type=Vols">Vols</a> / ${esc(d.flightNumber || d.title)}`;
  const copy = document.querySelector(".detail-copy");
  if (copy) copy.innerHTML = `<h2>Votre vol</h2>
    <div class="itinerary">${legCard("Aller", d.departureDateTime, d.arrivalDateTime, d.departureAirport, d.arrivalAirport)}${d.roundTrip ? legCard("Retour", d.returnDepartureDateTime, d.returnArrivalDateTime, d.arrivalAirport, d.departureAirport) : ""}</div>
    <div class="flight-info">
      <div><span>Compagnie</span><strong>${esc(d.airline || "—")}</strong></div>
      <div><span>Numéro de vol</span><strong>${esc(d.flightNumber || "—")}</strong></div>
      <div><span>Classe</span><strong>${esc(cabin)}</strong></div>
      <div><span>Bagages inclus</span><strong>${esc(d.baggageAllowance || "Bagage cabine uniquement")}</strong></div>
    </div>
    <p>${esc(d.desc)}</p>
    <div class="amenities"><span>✓ Un siège par adulte ou enfant (bébé sur les genoux)</span><span>✓ Assistance locale</span>${d.allowsPayOnArrival ? "<span>✓ Paiement à l’enregistrement</span>" : ""}<span>✓ Opéré par ${esc(d.supplierName)}</span></div>`;

  // Encadré de réservation : dates fixées par le vol, passagers et leurs noms, total
  const box = document.querySelector(".booking-box");
  const start = document.getElementById("start-date"), end = document.getElementById("end-date");
  start.value = (d.departureDateTime || "").slice(0, 10);
  end.value = d.roundTrip ? (d.returnDepartureDateTime || "").slice(0, 10) : "";
  [start, end].forEach(input => { input.type = "hidden"; document.querySelector(`label[for="${input.id}"]`)?.remove(); });
  const seatsLeft = Math.max(0, d.availableCapacity || 0);
  const maxSeats = Math.max(1, Math.min(9, seatsLeft || 9));
  const travelers = document.getElementById("booking-travelers");
  travelers.type = "hidden";
  document.querySelector('label[for="booking-travelers"]')?.remove();
  const priceLabel = box.querySelector("p");
  if (priceLabel) priceLabel.textContent = "Prix par adulte";
  const priceEl = document.getElementById("box-total-price");
  priceEl.textContent = money(d.price);
  const childFare = d.childPrice != null ? d.childPrice : d.price, infantFare = d.infantPrice != null ? d.infantPrice : 0;
  const note = box.querySelector(".price-note");
  if (note) note.innerHTML = `${seatsLeft ? (seatsLeft <= 9 ? `<strong class="seats-left">Plus que ${seatsLeft} place${seatsLeft > 1 ? "s" : ""}</strong>` : `${seatsLeft} places disponibles`) : '<strong class="seats-left">Complet</strong>'}<br>Enfant (2–11 ans) : ${money(childFare)} · Bébé (− 2 ans, sans siège) : ${infantFare ? money(infantFare) : "gratuit"}<br>${esc(cancellationText(d.freeCancellationHours, "départ"))}`;
  const departureDay = (d.departureDateTime || "").slice(0, 10);
  const q = new URLSearchParams(location.search);
  const initial = { adults: Math.max(1, Number(q.get("adults")) || Number(travelers.value) || 1), children: Number(q.get("children")) || 0, infants: Number(q.get("infants")) || 0 };
  const counters = document.createElement("div"); counters.className = "pax-counters";
  const opts = (from, to, v) => Array.from({ length: to - from + 1 }, (_, k) => from + k).map(n => `<option value="${n}" ${n === v ? "selected" : ""}>${n}</option>`).join("");
  counters.innerHTML = `<label>Adultes<small>12 ans et +</small><select id="pax-adults">${opts(1, 9, Math.min(9, initial.adults))}</select></label>
    <label>Enfants<small>2 à 11 ans</small><select id="pax-children">${opts(0, 8, Math.min(8, initial.children))}</select></label>
    <label>Bébés<small>− 2 ans</small><select id="pax-infants">${opts(0, 9, Math.min(9, initial.infants))}</select></label>`;
  const list = document.createElement("div"); list.id = "passenger-names"; list.className = "passenger-names";
  const total = document.createElement("p"); total.id = "flight-total"; total.className = "flight-total";
  travelers.insertAdjacentElement("afterend", counters);
  counters.insertAdjacentElement("afterend", list);
  list.insertAdjacentElement("afterend", total);
  const CATEGORY = { ADULT: "Adulte", CHILD: "Enfant", INFANT: "Bébé" };
  const read = () => ({ adults: Number(document.getElementById("pax-adults").value), children: Number(document.getElementById("pax-children").value), infants: Number(document.getElementById("pax-infants").value) });
  function render() {
    const p = read(), seats = p.adults + p.children;
    const previous = [...list.querySelectorAll(".pax-card")].map(c => ({ name: c.querySelector(".passenger-name").value, birth: c.querySelector(".passenger-birth").value, doc: c.querySelector(".passenger-doc")?.value || "" }));
    const cats = [...Array(p.adults).fill("ADULT"), ...Array(p.children).fill("CHILD"), ...Array(p.infants).fill("INFANT")];
    list.innerHTML = cats.map((c, i) => `<fieldset class="pax-card" data-category="${c}"><legend>Passager ${i + 1} · ${CATEGORY[c]}</legend>
      <input class="passenger-name" autocomplete="off" placeholder="Nom et prénom (comme sur la pièce d’identité)" value="${esc(previous[i]?.name || "")}">
      <div class="pax-row"><label>Date de naissance<input type="date" class="passenger-birth" max="${departureDay}" value="${esc(previous[i]?.birth || "")}"></label>
      ${c === "ADULT" ? `<label>N° de pièce d’identité<input class="passenger-doc" placeholder="CIN ou passeport" value="${esc(previous[i]?.doc || "")}"></label>` : ""}</div></fieldset>`).join("");
    travelers.value = seats;
    const amount = p.adults * d.price + p.children * childFare + p.infants * infantFare;
    const problem = seats > maxSeats ? `Il reste ${seatsLeft} siège${seatsLeft > 1 ? "s" : ""} : réduisez le nombre d’adultes ou d’enfants.` : p.infants > p.adults ? "Un bébé voyage sur les genoux d’un adulte : un bébé au plus par adulte." : "";
    total.innerHTML = problem ? `<span class="seats-left">${problem}</span>` : `${[p.adults && `${p.adults} adulte${p.adults > 1 ? "s" : ""}`, p.children && `${p.children} enfant${p.children > 1 ? "s" : ""}`, p.infants && `${p.infants} bébé${p.infants > 1 ? "s" : ""}`].filter(Boolean).join(", ")} : <strong>${money(amount)}</strong>`;
    ["add-cart", "book-now"].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = Boolean(problem) || !seatsLeft; });
  }
  counters.addEventListener("change", render);
  render();
  /** Passagers saisis et vérifiés (âge au jour du départ). */
  window.__flightPassengers = () => {
    const p = read();
    const ageAt = birth => { const b = new Date(birth + "T00:00:00"), dep = new Date(departureDay + "T00:00:00"); let a = dep.getFullYear() - b.getFullYear(); if (dep < new Date(dep.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
    const details = [];
    for (const card of list.querySelectorAll(".pax-card")) {
      const category = card.dataset.category, name = card.querySelector(".passenger-name").value.trim(), birthDate = card.querySelector(".passenger-birth").value, documentNumber = card.querySelector(".passenger-doc")?.value.trim() || "";
      const label = card.querySelector("legend").textContent;
      if (name.length < 3) return { error: `${label} : indiquez le nom et le prénom.` };
      if (!birthDate) return { error: `${label} : indiquez la date de naissance.` };
      const age = ageAt(birthDate);
      if (category === "ADULT" && age < 12) return { error: `${label} : un adulte doit avoir 12 ans ou plus le jour du départ.` };
      if (category === "CHILD" && (age < 2 || age > 11)) return { error: `${label} : un enfant doit avoir entre 2 et 11 ans le jour du départ.` };
      if (category === "INFANT" && (age < 0 || age > 1)) return { error: `${label} : un bébé doit avoir moins de 2 ans le jour du départ.` };
      if (category === "ADULT" && documentNumber.length < 4) return { error: `${label} : indiquez le numéro de la pièce d’identité.` };
      details.push({ name, category, birthDate, documentNumber: documentNumber || null });
    }
    return { ...p, seats: p.adults + p.children, details };
  };
  if (!seatsLeft) ["add-cart", "book-now"].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = true; });
}

function detail() {
  const detailParams = new URLSearchParams(location.search);
  let id = detailParams.get("id"),
    d = data.find((x) => String(x.id) === String(id));
  if (!d) {
    document.title = "Offre introuvable | Atlas Voyage";
    document.getElementById("app").innerHTML =
      header() +
      `<main id="main-content"><div class="container"><div class="empty-state offer-missing"><h1>Offre introuvable</h1><p>${esc(offersLoadError || "Cette offre n’existe plus ou n’est plus disponible.")}</p><div class="offer-missing__actions"><a class="btn btn-blue" href="${root}catalogue.html">Voir toutes les offres</a><a class="btn btn-outline" href="${root}accueil.html">Retour à l’accueil</a></div></div>${data.length ? `<section class="section offer-missing__suggest"><h2>Ces offres pourraient vous plaire</h2><div class="dest-grid">${data.slice(0, 4).map(card).join("")}</div></section>` : ""}</div></main>` +
      footer();
    return;
  }
  const isHotel = d.type === "Hôtels & Riads";
  const hotelRoomTypes = isHotel && d.roomTypes && d.roomTypes.length ? d.roomTypes.filter(r => r.active !== false) : [];

  let hotelRoomsMarkup = "";
  if (isHotel && hotelRoomTypes.length) {
    hotelRoomsMarkup = `<div class="hotel-rooms-section" style="margin-top:24px;">
      <h2>Types de chambres disponibles</h2>
      <div class="hotel-rooms-list" style="display:grid;gap:16px;margin-top:12px;">
        ${hotelRoomTypes.map((rt, idx) => `
          <div class="card hotel-room-card" style="padding:16px;border:1px solid var(--line);border-radius:8px;" data-room-id="${rt.id}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
              <div>
                <h3 style="margin:0 0 6px;">${esc(rt.name)}</h3>
                <p style="margin:0 0 8px;font-size:13px;color:var(--muted);">${esc(rt.description || "")}</p>
                <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--ink);">
                  <span>Capacité : max <strong>${rt.maxAdults || 2}</strong> adulte(s), <strong>${rt.maxChildren || 0}</strong> enfant(s)</span>
                  ${rt.roomSizeSqm ? `<span>Surface : <strong>${rt.roomSizeSqm} m²</strong></span>` : ""}
                  ${rt.bedType ? `<span>Literie : <strong>${esc(rt.bedType)}</strong></span>` : ""}
                  ${rt.mealPlan ? `<span>Formule : <strong>${esc(AtlasCatalog.MEAL_PLANS[rt.mealPlan === "BREAKFAST" ? "BREAKFAST_INCLUDED" : rt.mealPlan] || rt.mealPlan)}</strong></span>` : ""}
                </div>
              </div>
              <div style="text-align:right;min-width:140px;">
                <div style="font-size:12px;color:var(--muted);">Prix par nuit</div>
                <div style="font-size:18px;font-weight:700;color:var(--navy);">${money(rt.pricePerNight)}</div>
                <div class="stay-total-price mt-1 text-[13px] font-semibold text-accent-700" data-room-id="${rt.id}"></div>
                <button type="button" class="btn btn-outline btn-select-room" data-room-id="${rt.id}" style="margin-top:8px;width:100%;font-size:13px;padding:6px 10px;">Choisir cette chambre</button>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    </div>`;
  }

  document.title = d.title + " | Atlas Voyage";
  setMetaDescription(`${d.title} — ${d.city || "Maroc"}. ${d.description || ""}`);
  document.getElementById("app").innerHTML =
    header(d.type) +
    `<main id="main-content"><div class="container"><div class="page-intro"><div class="breadcrumb"><a href="${root}accueil.html">Accueil</a> / <a href="${root}catalogue.html">Offres</a> / ${esc(d.city)}</div><h1>${esc(d.title)}</h1><p>${icon("pin")} ${esc(d.city)}${d.district ? `, ${esc(d.district)}` : ""}${d.stars ? ` · ${"★".repeat(d.stars)}` : ""}</p>${detailFavButton(d.id)}</div><div class="detail-grid"><div>${(() => { const imgs = (d.images && d.images.length ? d.images : [d.img]).slice(0, 3); return `<div class="gallery gallery--${imgs.length}" id="offer-gallery">${imgs.map((src, i) => `<img src="${esc(src)}" alt="${esc(d.title)}${i ? " — photo " + (i + 1) : ""}" class="gallery-thumb">`).join("")}</div>`; })()}<div class="detail-copy"><h2>${isHotel ? "Votre séjour, notre attention" : "À propos de cette offre"}</h2><p>${esc(d.desc)}</p><div class="amenities"><span>✓ Disponibilités vérifiées selon vos dates</span><span>✓ Assistance locale</span>${d.allowsPayOnArrival ? "<span>✓ Paiement à l’arrivée</span>" : ""}<span>✓ Fournisseur : ${esc(d.supplierName)}</span></div>${hotelRoomsMarkup}<h2>Localisation</h2><p>${d.district ? `${esc(d.district)}, ` : ""}${esc(d.city)}, Maroc.</p><div id="offer-map-container" class="av-map-container" style="margin-top:16px;"><div id="offer-map" class="av-map"></div></div></div></div><aside class="panel booking-box">${d.allowsPayOnArrival ? '<span class="badge">✓ Paiement à l’arrivée disponible</span>' : ""}<p style="margin:21px 0 4px;color:var(--muted)">À partir de</p><div class="result-price" id="box-total-price">${money(d.price)}${isHotel ? " / nuit" : ""}</div><p class="price-note">${d.nextAvailabilityStart ? `Prochaine disponibilité : ${new Date(d.nextAvailabilityStart).toLocaleDateString("fr-MA")} au ${new Date(d.nextAvailabilityEnd).toLocaleDateString("fr-MA")}` : "Aucune période disponible"}</p>${isHotel && hotelRoomTypes.length ? `<label for="hotel-room-select">Type de chambre</label><select id="hotel-room-select">${hotelRoomTypes.map(rt => `<option value="${rt.id}">${esc(rt.name)} (${money(rt.pricePerNight)} / nuit)</option>`).join("")}</select><label for="booking-rooms">Nombre de chambres</label><input id="booking-rooms" type="number" min="1" max="10" value="1">` : ""}<label for="start-date">${isHotel ? "Date d’arrivée" : "Date de début"}</label><input id="start-date" type="date"><label for="end-date">${isHotel ? "Date de départ" : "Date de fin"}</label><input id="end-date" type="date"><label for="booking-travelers">${isHotel ? "Adultes" : "Voyageurs / participants"}</label><input id="booking-travelers" type="number" min="1" max="100" value="1">${isHotel ? `<label for="booking-children">Enfants</label><input id="booking-children" type="number" min="0" max="20" value="0"><div id="children-ages-container" style="display:none;margin-top:8px;"></div>` : ""}${d.type === "Location de voiture" ? `<label for="booking-driver-age">Âge du conducteur</label><input id="booking-driver-age" type="number" min="${d.minimumDriverAge}" max="${d.maximumDriverAge}" value="35"><label>Lieu de prise en charge<input id="booking-pickup" value="${esc(d.pickupLocation)}" readonly></label><label>Lieu de restitution<select id="booking-dropoff"><option value="">Même lieu</option>${d.allowsDifferentDropoff ? d.dropoffLocations.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("") : ""}</select></label>` : ""}<button class="btn btn-outline" id="add-cart">${icon("cart")} Ajouter au panier</button><button class="btn btn-yellow" id="book-now">Réserver maintenant ${icon("arrow")}</button></aside></div><div id="offer-reviews-section" style="margin-top:48px;"></div></div></main>` +
    footer();
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const in3Days = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const suggestedStart = detailParams.get("start") || detailParams.get("hotelArrival") || detailParams.get("flightDepart") ||
    detailParams.get("pickupDate") || detailParams.get("taxiDeparture")?.slice(0, 10) ||
    detailParams.get("excursionDate") || (isHotel ? tomorrow : "");
  const suggestedEnd = detailParams.get("end") || detailParams.get("hotelDeparture") || detailParams.get("flightReturn") ||
    detailParams.get("returnDate") || detailParams.get("taxiReturn")?.slice(0, 10) || (isHotel ? in3Days : "");
  document.getElementById("start-date").value = suggestedStart || d.departureDateTime?.slice(0,10) || "";
  document.getElementById("booking-travelers").value = (d.type === "Vols" && (detailParams.has("adults") || detailParams.has("passengers")) ? flightPassengersFrom(detailParams).total : 0) || Number(detailParams.get("travelers") || detailParams.get("passengers") || detailParams.get("hotelAdults") || detailParams.get("taxiPassengers") || detailParams.get("excursionGuests")) || 1;
  document.getElementById("end-date").value = suggestedEnd || d.returnDepartureDateTime?.slice(0,10) || "";
  if (isHotel && (detailParams.has("hotelAdults") || detailParams.has("hotelGuests") || detailParams.has("hotelRooms"))) {
    const g = hotelGuestsFrom(detailParams);
    document.getElementById("booking-travelers").value = g.adults;
    const childrenInput = document.getElementById("booking-children");
    if (childrenInput) { childrenInput.value = g.children; childrenInput.dispatchEvent(new Event("input", { bubbles: true })); }
    const roomsInput = document.getElementById("booking-rooms");
    if (roomsInput) { roomsInput.value = g.rooms; roomsInput.dispatchEvent(new Event("input", { bubbles: true })); }
  }
  // Un invité est envoyé se connecter puis ramené sur cette offre, avec les dates et le nombre de voyageurs saisis.
  function redirectToLogin() {
    const params = new URLSearchParams(location.search);
    [["start", "start-date"], ["end", "end-date"], ["travelers", "booking-travelers"]].forEach(([param, inputId]) => {
      const value = document.getElementById(inputId).value;
      if (value) params.set(param, value);
    });
    const target = `${location.pathname.split("/").pop()}?${params}`;
    location.href = `${root}connexion.html?redirect=${encodeURIComponent(target)}`;
  }
  async function add(go) {
    const user = loggedUser();
    if (!user) {
      redirectToLogin();
      return;
    }
    if (user.role !== "CLIENT" && !(isStaffUser() && counterClient())) {
      toast(isStaffUser() ? "Pour réserver au nom d’un client, ouvrez sa fiche dans votre espace puis « Nouvelle réservation »." : "Seuls les comptes clients peuvent réserver. Connectez-vous avec un compte client.");
      return;
    }
    let start = document.getElementById("start-date").value,
      end = document.getElementById("end-date").value;
    if (start && end && end < start) {
      toast("La date de retour doit suivre la date de départ.");
      return;
    }
    if (isHotel && start && end) {
      const stayNights = Math.round((new Date(end) - new Date(start)) / 86400000);
      if (stayNights > 30) {
        toast("La durée maximale de séjour est de 30 nuits.");
        return;
      }
    }
    try {
      const criteria = Object.fromEntries(detailParams);
      delete criteria.id;
      if (!start || (["Hôtels & Riads", "Location de voiture"].includes(d.type) && !end)) { toast("Choisissez les dates du service avant de réserver."); return; }
      let startDate = start, endDate = end;
      if (d.type === "Excursions") {
        const outing = window.__excursion ? window.__excursion() : { error: "Formulaire de l’excursion indisponible." };
        if (outing.error) { toast(outing.error); return; }
        Object.assign(criteria, outing.criteria);
        ["start", "end", "endDate"].forEach((k) => delete criteria[k]);
        await addItem(d, criteria, { quantity: outing.seats });
        if (go) location.href = cartUrl();
        return;
      }
      if (d.type === "Taxi/Transferts") {
        const ride = window.__taxiRide ? window.__taxiRide() : { error: "Formulaire du transfert indisponible." };
        if (ride.error) { toast(ride.error); return; }
        Object.assign(criteria, ride.criteria);
        ["start", "end", "travelers", "startDate", "endDate"].forEach((k) => delete criteria[k]);
        await addItem(d, criteria, { quantity: ride.vehicles });
        if (go) location.href = cartUrl();
        return;
      }
      if (d.type === "Location de voiture") {
        const rent = window.__carRental ? window.__carRental() : { error: "Formulaire de location indisponible." };
        if (rent.error) { toast(rent.error); return; }
        Object.assign(criteria, rent.criteria);
        delete criteria.start; delete criteria.end; delete criteria.travelers;
        await addItem(d, criteria, { quantity: rent.vehicles });
        if (go) location.href = cartUrl();
        return;
      }
      if (d.type === "Taxi/Transferts") {
        startDate += "T" + (criteria.taxiDeparture?.slice(11,16) || "12:00");
        if (endDate) endDate += "T" + (criteria.taxiReturn?.slice(11,16) || "12:00");
      }
      if (d.type === "Vols") { criteria.trip = d.roundTrip ? "round" : "oneway"; criteria.cabinClass = d.cabinClass; }
      const travelers = Number(document.getElementById("booking-travelers").value);
      if (!Number.isInteger(travelers) || travelers < 1) { toast("Indiquez un nombre de voyageurs positif."); return; }

      let extraPayload = {};
      if (d.type === "Vols") {
        const pax = window.__flightPassengers ? window.__flightPassengers() : { error: "Passagers indisponibles." };
        if (pax.error) { toast(pax.error); return; }
        Object.assign(criteria, { adults: pax.adults, children: pax.children, infants: pax.infants, passengers: pax.seats, travelers: pax.seats,
          passengerNames: pax.details.map((p) => p.name), passengerDetails: pax.details });
        extraPayload = { quantity: pax.seats };
      }
      if (d.type === "Excursions") extraPayload = { quantity: travelers };
      if (isHotel && hotelRoomTypes.length) {
        const roomSelect = document.getElementById("hotel-room-select");
        const selectedRoomId = roomSelect ? Number(roomSelect.value) : null;
        const roomsCount = Number(document.getElementById("booking-rooms")?.value || 1);
        const childrenCount = Number(document.getElementById("booking-children")?.value || 0);
        const childrenAges = [...document.querySelectorAll(".child-age-select")].map(s => Number(s.value));
        if (travelers < roomsCount) {
          toast("Il faut au minimum 1 adulte par chambre réservée.");
          return;
        }
        extraPayload = {
          roomTypeId: selectedRoomId,
          checkInDate: start,
          checkOutDate: end,
          rooms: roomsCount,
          quantity: roomsCount,
        };
        criteria.rooms = roomsCount;
        criteria.adults = travelers;
        criteria.children = childrenCount;
        if (childrenAges.length) criteria.childrenAges = childrenAges;
        criteria.hotelArrival = start;
        criteria.hotelDeparture = end;
      }

      await addItem(d, { ...criteria, travelers, startDate, endDate, start, end }, extraPayload);
      if (go) location.href = cartUrl();
    } catch (error) {
      toast(error.message);
    }
  }
  if (d.type === "Vols") flightDetailSetup(d);
  else if (d.type === "Location de voiture") carDetailSetup(d, detailParams);
  else if (d.type === "Taxi/Transferts") taxiDetailSetup(d, detailParams);
  else if (d.type === "Excursions") excursionDetailSetup(d, detailParams);
  if (d.type !== "Vols" && !isHotel) document.querySelector(".booking-box .price-note")?.insertAdjacentHTML("beforeend", `<br>${esc(cancellationText(d.freeCancellationHours))}`);
  document.getElementById("add-cart").onclick = () => add(false);
  document.getElementById("book-now").onclick = () => add(true);

  if (isHotel && hotelRoomTypes.length) {
    let quoteDebounceTimer = null;
    /** Affiche (ou retire) le motif d'indisponibilité de la chambre choisie et (dés)active la réservation. */
    function setQuoteState(reason) {
      let note = document.getElementById("box-quote-message");
      if (!note) {
        note = document.createElement("p");
        note.id = "box-quote-message";
        note.setAttribute("role", "alert");
        note.className = "mt-2 rounded-xl bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700 ring-1 ring-red-200";
        document.getElementById("box-total-price")?.insertAdjacentElement("afterend", note);
      }
      note.hidden = !reason;
      note.textContent = reason ? `${reason.trim().replace(/[.!]?$/, ".")} Modifiez la chambre, les dates ou le nombre de voyageurs.` : "";
      ["add-cart", "book-now"].forEach(id => { const btn = document.getElementById(id); if (btn) btn.disabled = Boolean(reason); });
    }
    const updateHotelStayPrices = () => {
      clearTimeout(quoteDebounceTimer);
      quoteDebounceTimer = setTimeout(async () => {
        const s = document.getElementById("start-date").value;
        const e = document.getElementById("end-date").value;
        const rooms = Number(document.getElementById("booking-rooms")?.value || 1);
        const adults = Number(document.getElementById("booking-travelers")?.value || rooms);
        const children = Number(document.getElementById("booking-children")?.value || 0);
        const selectedRtId = Number(document.getElementById("hotel-room-select")?.value);
        if (s && e && e > s) {
          const nights = Math.max(1, Math.round((new Date(e) - new Date(s)) / 86400000));
          // Calcul local immédiat (fallback instantané)
          hotelRoomTypes.forEach(rt => {
            const totalStay = (rt.pricePerNight || 0) * nights * rooms;
            const labelEl = document.querySelector(`.stay-total-price[data-room-id="${rt.id}"]`);
            if (labelEl) labelEl.textContent = `Total séjour (${nights} nuit${nights > 1 ? "s" : ""}) : ${money(totalStay)}`;
            if (rt.id === selectedRtId) {
              const boxPrice = document.getElementById("box-total-price");
              if (boxPrice) boxPrice.textContent = `${money(totalStay)} (${nights} nuit${nights > 1 ? "s" : ""})`;
            }
          });
          // Appel du devis serveur pour tarification exacte par nuit (multi-saisons, etc.)
          for (const rt of hotelRoomTypes) {
            try {
              const res = await fetch(`${apiBase()}/api/room-types/${rt.id}/quote?checkIn=${encodeURIComponent(s)}&checkOut=${encodeURIComponent(e)}&rooms=${rooms}&adults=${adults}&children=${children}`);
              const labelEl = document.querySelector(`.stay-total-price[data-room-id="${rt.id}"]`);
              if (res.ok) {
                const quote = await res.json();
                if (labelEl) { labelEl.textContent = `Total séjour (${quote.nights} nuit${quote.nights > 1 ? "s" : ""}) : ${money(quote.totalPrice)}`; labelEl.classList.remove("is-unavailable"); }
                if (rt.id === selectedRtId) {
                  const boxPrice = document.getElementById("box-total-price");
                  if (boxPrice) boxPrice.textContent = `${money(quote.totalPrice)} (${quote.nights} nuit${quote.nights > 1 ? "s" : ""})`;
                  setQuoteState(null);
                }
              } else {
                // Refus métier du serveur : on l'explique et on empêche une réservation vouée à l'échec.
                const body = await res.json().catch(() => ({}));
                const reason = body.message || "Cette chambre n'est pas disponible pour ces critères.";
                if (labelEl) { labelEl.textContent = `Indisponible : ${reason}`; labelEl.classList.add("is-unavailable"); }
                if (rt.id === selectedRtId) {
                  const boxPrice = document.getElementById("box-total-price");
                  if (boxPrice) boxPrice.textContent = "—";
                  setQuoteState(reason);
                }
              }
            } catch (err) {
              console.warn("Devis serveur indisponible, repli local appliqué :", err);
            }
          }
        }
      }, 150);
    };
    document.getElementById("start-date").addEventListener("change", updateHotelStayPrices);
    document.getElementById("end-date").addEventListener("change", updateHotelStayPrices);
    document.getElementById("booking-rooms")?.addEventListener("input", updateHotelStayPrices);
    document.getElementById("hotel-room-select")?.addEventListener("change", updateHotelStayPrices);
    document.getElementById("booking-travelers")?.addEventListener("input", updateHotelStayPrices);
    document.getElementById("booking-children")?.addEventListener("input", updateHotelStayPrices);

    const childrenInput = document.getElementById("booking-children");
    const agesContainer = document.getElementById("children-ages-container");
    if (childrenInput && agesContainer) {
      const renderAges = () => {
        const count = Math.min(10, Math.max(0, Number(childrenInput.value) || 0));
        if (count === 0) {
          agesContainer.style.display = "none";
          agesContainer.innerHTML = "";
        } else {
          agesContainer.style.display = "block";
          agesContainer.innerHTML = `<label style="font-size:12px;color:var(--muted);margin-bottom:4px;display:block;">Âge des enfants</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${Array.from({ length: count }, (_, i) => `
                <select class="child-age-select" aria-label="Âge enfant ${i + 1}" style="padding:4px 8px;font-size:12px;border:1px solid var(--line);border-radius:4px;">
                  ${Array.from({ length: 18 }, (_, age) => `<option value="${age}">${age} an${age > 1 ? "s" : ""}</option>`).join("")}
                </select>
              `).join("")}
            </div>`;
        }
      };
      childrenInput.addEventListener("input", renderAges);
      renderAges();
    }
    document.querySelectorAll(".btn-select-room").forEach(btn => {
      btn.onclick = () => {
        const rid = btn.dataset.roomId;
        const select = document.getElementById("hotel-room-select");
        if (select) {
          select.value = rid;
          select.dispatchEvent(new Event("change"));
          select.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };
    });
    updateHotelStayPrices();
  }

  // 1. Galerie Lightbox Accessible
  const galleryImages = [
    { src: d.img, alt: d.title, caption: d.title },
    { src: "images/fes.jpg", alt: "Architecture marocaine", caption: "Patio traditionnel et zellige raffiné" },
    { src: "images/chefchaouen.jpg", alt: "Paysage marocain", caption: "Vue panoramique sur les ruelles bleues" }
  ];
  const LightboxClass = window.AtlasLightbox || (typeof AtlasLightbox !== "undefined" ? AtlasLightbox : null);
  if (LightboxClass) {
    const lb = new LightboxClass();
    document.querySelectorAll(".gallery-thumb").forEach((img, idx) => {
      img.style.cursor = "zoom-in";
      img.setAttribute("tabindex", "0");
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", `Agrandir la photo ${idx + 1} : ${galleryImages[idx]?.caption || d.title}`);
      const open = () => lb.open(galleryImages, idx, img);
      img.addEventListener("click", open);
      img.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  // 2. Carte Géographique Leaflet
  const cityCoords = {
    "Marrakech": [31.6295, -7.9811],
    "Fès": [34.0331, -5.0003],
    "Chefchaouen": [35.1688, -5.2636],
    "Essaouira": [31.5085, -9.7595],
    "Tanger": [35.7595, -5.8340],
    "Casablanca": [33.5731, -7.5898],
    "Rabat": [34.0209, -6.8416],
    "Agadir": [30.4278, -9.5981],
    "Ouarzazate": [30.9335, -6.9370]
  };
  const coords = cityCoords[d.city] || [31.6295, -7.9811];
  if (window.initOfferMap && document.getElementById("offer-map")) {
    window.initOfferMap("offer-map", {
      lat: coords[0],
      lng: coords[1],
      title: d.title,
      address: `${d.district ? d.district + ", " : ""}${d.city}, Maroc`
    });
  }

  // 3. Module d'Avis & Notations
  const ReviewsClass = window.AtlasReviews || (typeof AtlasReviews !== "undefined" ? AtlasReviews : null);
  if (ReviewsClass) {
    const rev = new ReviewsClass("offer-reviews-section", d.id, loggedUser());
    rev.init();
  }
}
function checkout() {
  if (!loggedUser()) {
    document.title = "Mon panier | Atlas Voyage";
    document.getElementById("app").innerHTML = header() + `<main id="main-content" class="container section">
      <nav class="av-stepper" aria-label="Étapes de votre réservation" style="margin: 24px 0 32px 0;">
        <div class="av-stepper-progress"><div class="av-stepper-progress-bar" style="width: 0%;"></div></div>
        <div class="av-step is-active"><div class="av-step-number">1</div><div class="av-step-label">1. Panier</div></div>
        <div class="av-step"><div class="av-step-number">2</div><div class="av-step-label">2. Coordonnées</div></div>
        <div class="av-step"><div class="av-step-number">3</div><div class="av-step-label">3. Paiement</div></div>
        <div class="av-step"><div class="av-step-number">4</div><div class="av-step-label">4. Confirmation</div></div>
      </nav>
      <div class="bk-empty"><h1>Mon panier</h1><p>Connectez-vous avec votre compte client pour retrouver votre panier et finaliser votre réservation.</p>
        <div class="bk-actions" style="justify-content:center"><a class="bk-button" href="${root}connexion.html?redirect=panier.html">Se connecter</a><a class="bk-button bk-secondary" href="${root}catalogue.html">Découvrir les offres</a></div></div>
    </main>` + footer();
    return;
  }
  document.getElementById("app").innerHTML =
    header() +
    `<main id="main-content" class="container section">
      <nav class="av-stepper" aria-label="Étapes de votre réservation" style="margin: 24px 0 32px 0;">
        <div class="av-stepper-progress"><div class="av-stepper-progress-bar" style="width: 35%;"></div></div>
        <div class="av-step is-completed"><div class="av-step-number">✓</div><div class="av-step-label">1. Panier</div></div>
        <div class="av-step is-active"><div class="av-step-number">2</div><div class="av-step-label">2. Coordonnées</div></div>
        <div class="av-step"><div class="av-step-number">3</div><div class="av-step-label">3. Paiement</div></div>
        <div class="av-step"><div class="av-step-number">4</div><div class="av-step-label">4. Confirmation</div></div>
      </nav>
      <div id="booking-module"></div>
    </main>` +
    footer();
  BookingsUI.checkout(document.getElementById("booking-module"));
}
function admin() {
  document.getElementById("app").innerHTML =
    `<div class="admin-shell"><aside class="admin-sidebar"><a class="brand" href="${root}accueil.html"><img src="${root}images/logo.png" alt="Atlas Voyage" class="brand-logo"></a><nav>${[
      ["Dashboard", "chart"],
      ["Villes", "pin"],
      ["Offres", "compass"],
      ["Réservations", "calendar"],
      ["Bundles", "cart"],
      ["Utilisateurs", "users"],
    ]
      .map(
        ([n, i], j) =>
          `<a href="#${n}" data-tab="${n}" class="${j === 0 ? "active" : ""}">${icon(i)} ${n}</a>`,
      )
      .join(
        "",
      )}</nav><a class="back-link" href="${root}accueil.html">← Retour au site</a></aside><main class="admin-content"><div class="admin-header"><div><h1 id="admin-title">Tableau de bord</h1><p>Bienvenue dans votre espace Atlas Voyage.</p></div><div class="admin-avatar">AV</div></div><div id="admin-view"></div></main></div>`;
  let bookings = JSON.parse(localStorage.getItem("atlas-bookings") || "[]");
  let demo = [
    {
      ref: "AV-104278",
      client: "Sarah Benali",
      total: 2580,
      status: "Confirmed",
      items: [{ id: "marrakech" }],
      created: "2026-09-26",
    },
    {
      ref: "AV-104279",
      client: "Youssef Amrani",
      total: 890,
      status: "Pending",
      items: [{ id: "chefchaouen" }],
      created: "2026-09-26",
    },
    {
      ref: "AV-104280",
      client: "Emma Laurent",
      total: 1860,
      status: "Confirmed",
      items: [{ id: "fes" }],
      created: "2026-09-25",
    },
  ];
  function table(rows) {
    return `<div class="admin-table-wrap"><div class="table-head"><h2>Réservations récentes</h2><span style="color:var(--muted)">${rows.length} réservations</span></div><table><thead><tr><th>ID</th><th>Client</th><th>Offre</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${rows.map((b) => `<tr><td><strong>${b.ref}</strong></td><td>${b.client}</td><td>${data.find((x) => x.id === b.items[0]?.id)?.title || "Séjour"}</td><td>${money(b.total)}</td><td><span class="status ${b.status === "Confirmed" ? "confirmed" : "pending"}">${b.status === "Confirmed" ? "Confirmée" : "En attente"}</span></td><td><button class="btn btn-light" data-view="${b.ref}" style="padding:6px 11px">Voir</button></td></tr>`).join("")}</tbody></table></div>`;
  }
  function render(tab) {
    let all = [...bookings, ...demo];
    document
      .querySelectorAll("[data-tab]")
      .forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
    document.getElementById("admin-title").textContent =
      tab === "Dashboard" ? "Tableau de bord" : tab;
    if (tab === "Dashboard") {
      let today = bookings.filter((b) =>
        b.created?.startsWith(new Date().toISOString().slice(0, 10)),
      );
      document.getElementById("admin-view").innerHTML =
        `<div class="stats-grid"><div class="stat">${icon("wallet")}<small>Revenus du jour</small><strong>${money(today.reduce((n, b) => n + b.total, 0) + 3470)}</strong></div><div class="stat">${icon("calendar")}<small>Réservations</small><strong>${all.length}</strong></div><div class="stat">${icon("chart")}<small>Taux de conversion</small><strong>4,8 %</strong></div></div>${table(all)}`;
    } else if (tab === "Réservations") {
      document.getElementById("admin-view").innerHTML = table(all);
    } else if (tab === "Offres") {
      document.getElementById("admin-view").innerHTML =
        `<div class="admin-tabs"><button class="active" data-offer-tab="all">Toutes les offres</button><button data-offer-tab="stay">Hébergements</button><button data-offer-tab="other">Expériences</button></div><div id="admin-offers"></div>`;
      function renderOffers(filter) {
        document
          .querySelectorAll("[data-offer-tab]")
          .forEach((b) =>
            b.classList.toggle("active", b.dataset.offerTab === filter),
          );
        document.getElementById("admin-offers").innerHTML =
          `<div class="admin-table-wrap"><table><thead><tr><th>Offre</th><th>Ville</th><th>Type</th><th>Prix</th></tr></thead><tbody>${data
            .filter(
              (d) =>
                filter === "all" ||
                (filter === "stay") === (d.type === "Hôtels & Riads"),
            )
            .map(
              (d) =>
                `<tr><td><strong>${d.title}</strong></td><td>${d.city}</td><td>${d.type}</td><td>${money(d.price)}</td></tr>`,
            )
            .join("")}</tbody></table></div>`;
      }
      document
        .querySelectorAll("[data-offer-tab]")
        .forEach((b) => (b.onclick = () => renderOffers(b.dataset.offerTab)));
      renderOffers("all");
    } else if (tab === "Bundles") {
      document.getElementById("admin-view").innerHTML =
        `<div class="admin-table-wrap"><div class="table-head"><h2>Idées de voyages combinés</h2></div><table><thead><tr><th>Bundle</th><th>Comprend</th><th>Prix indicatif</th></tr></thead><tbody><tr><td>Séjour ville ocre</td><td>Vol + riad + excursion</td><td>${money(4390)}</td></tr><tr><td>Escapade bleue</td><td>Riad + transfert</td><td>${money(1210)}</td></tr></tbody></table></div>`;
    } else if (tab === "Utilisateurs") {
      document.getElementById("admin-view").innerHTML =
        `<div class="admin-table-wrap"><div class="table-head"><h2>Utilisateurs (base de données)</h2><span id="users-count" style="color:var(--muted)">Chargement…</span></div><table><thead><tr><th>Nom</th><th>Email</th><th>Rôle</th></tr></thead><tbody id="users-tbody"><tr><td colspan="3">Chargement des utilisateurs…</td></tr></tbody></table></div>`;
      const roleLabel = (r) =>
        ({ CLIENT: "Client", SUPPLIER: "Fournisseur", AGENT: "Agent", ADMIN: "Administrateur" })[r] || r;
      fetch(`${apiBase()}/api/users`)
        .then((r) => {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then((users) => {
          document.getElementById("users-count").textContent =
            `${users.length} utilisateurs`;
          document.getElementById("users-tbody").innerHTML = users
            .map(
              (u) =>
                `<tr><td><strong>${u.fullName}</strong></td><td>${u.email}</td><td><span class="badge">${roleLabel(u.role)}</span></td></tr>`,
            )
            .join("");
        })
        .catch((err) => {
          document.getElementById("users-count").textContent = "Erreur";
          document.getElementById("users-tbody").innerHTML =
            `<tr><td colspan="3">Impossible de charger les utilisateurs depuis l'API (${err.message}). Vérifiez que le backend est démarré sur le port 8080.</td></tr>`;
        });
    } else {
      document.getElementById("admin-view").innerHTML =
        `<div class="admin-table-wrap"><div class="table-head"><h2>Voyageurs récents</h2></div><table><thead><tr><th>Client</th><th>Référence</th><th>Montant</th></tr></thead><tbody>${all.map((b) => `<tr><td>${b.client}</td><td>${b.ref}</td><td>${money(b.total)}</td></tr>`).join("")}</tbody></table></div>`;
    }
    document.querySelectorAll("[data-view]").forEach(
      (b) =>
        (b.onclick = () => {
          let row = all.find((x) => x.ref === b.dataset.view);
          if (row)
            toast(
              `${row.ref} · ${row.client} · ${money(row.total)} · ${row.status === "Confirmed" ? "Confirmée" : "En attente"}`,
            );
        }),
    );
  }
  document.querySelectorAll("[data-tab]").forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        render(a.dataset.tab);
      }),
  );
  render("Dashboard");
}
const page = document.body.dataset.page;
async function renderActiveView() {
  if (["home", "catalogue", "detail", "checkout"].includes(page)) {
    await loadPublicOffers();
  }
  if (page === "home") home();
  if (page === "catalogue" && new URLSearchParams(location.search).get("type") === "Packs") await packsPage();
  else if (page === "catalogue") { const sp = new URLSearchParams(location.search); await Promise.all([loadHotelAvailability(sp), loadCarAvailability(sp), loadTaxiAvailability(sp)]); catalogue(); }
  const packId = new URLSearchParams(location.search).get("pack");
  if (page === "detail" && packId) await packDetail(Number(packId));
  else if (page === "detail") detail();
  if (page === "checkout") checkout();
  counterBanner();
  await refreshCart();
  if (typeof I18n !== "undefined") I18n.bindLanguageSwitcher();
  if (typeof AtlasCurrency !== "undefined") AtlasCurrency.bindCurrencySwitcher();
}

async function startApplication() {
  if (typeof I18n !== "undefined") {
    await I18n.init({ namespaces: ["common", "nav", "home", "catalog", "offer", "cart", "checkout", "auth", "errors", "status"] });
  }
  if (typeof AtlasCurrency !== "undefined") {
    AtlasCurrency.init();
  }
  await renderActiveView();
}
startApplication();

window.addEventListener("i18n:change", () => {
  renderActiveView();
});
window.addEventListener("currency:change", () => {
  renderActiveView();
});

document.addEventListener("click", (e) => {
  const box = document.getElementById("locale");
  if (!box) return;
  const btn = e.target.closest(".locale-btn");
  if (btn) {
    const o = box.classList.toggle("open");
    btn.setAttribute("aria-expanded", o);
    return;
  }
  const c = e.target.closest("[data-cur]");
  if (c) {
    localStorage.setItem("atlas-cur", c.dataset.cur);
    location.reload();
    return;
  }
  if (!e.target.closest(".locale")) box.classList.remove("open");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape")
    document.getElementById("locale")?.classList.remove("open");
});

document.addEventListener("click", (event) => {
  if (event.target.closest("#logout-link")) {
    event.preventDefault();
    Auth.logout();
  }
});

// Phase 8: Synchronisation dynamique des favoris dans le catalogue et les pages publiques
window.addEventListener("atlas:favorites-changed", (event) => {
  const { offerId, isFavorite } = event.detail || {};
  if (offerId == null) return;
  document.querySelectorAll(`[data-fav-offer="${offerId}"]`).forEach((btn) => {
    btn.classList.toggle("active", !!isFavorite);
        const label = btn.querySelector("span");
    if (label) {
      label.textContent = isFavorite ? "Dans vos favoris" : "Ajouter aux favoris";
    }
    btn.setAttribute("aria-label", isFavorite ? "Retirer des favoris" : "Ajouter aux favoris");
  });
});

window.addEventListener("atlas:favorites-loaded", (event) => {
  const ids = event.detail?.ids || [];
  const set = new Set(ids);
  document.querySelectorAll("[data-fav-offer]").forEach((btn) => {
    const id = Number(btn.dataset.favOffer);
    const isFav = set.has(id);
    btn.classList.toggle("active", isFav);
        const label = btn.querySelector("span");
    if (label) {
      label.textContent = isFav ? "Dans vos favoris" : "Ajouter aux favoris";
    }
    btn.setAttribute("aria-label", isFav ? "Retirer des favoris" : "Ajouter aux favoris");
  });
});

if (typeof Favorites !== "undefined" && Favorites.canFavorite()) {
  Favorites.load();
}
