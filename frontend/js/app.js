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
      (offer.durationHours ? `${offer.durationHours} h` : ""),
    stars: Math.max(0, Math.min(5, Number(offer.stars) || 0)),
    rating: "9,0",
    price: Number(offer.basePrice) || 0,
    img: publicOfferImage(offer.images?.find(Boolean), offer),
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
    vehicleType: offer.vehicleType || "",
    durationHours: Number(offer.durationHours) || 0,
    includesGuide: Boolean(offer.includesGuide),
    includesTransport: Boolean(offer.includesTransport),
    itinerary: offer.itinerary || "",
  };
}

function availableFor(offer, start, end) {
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
  if (offer.type === "Vol") {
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
const icon = (name) => {
  const paths = {
    plane: '<path d="M22 2 9.5 14.5M22 2l-7 20-4-9-9-4 20-7Z"/>',
    bed: '<path d="M3 18V5M3 13h18v5M21 18V9a3 3 0 0 0-3-3H7a4 4 0 0 0-4 4v3M3 18v2m18-2v2"/>',
    grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/>',
    car: '<path d="m5 17-1 2H2v-5l2-6h16l2 6v5h-2l-1-2H5ZM4 14h18M7 17h.01M17 17h.01M6 8l1-3h10l1 3"/>',
    taxi: '<path d="M3 17h18M5 17l1-7h12l1 7M8 10V7h8v3M7 17v2m10-2v2M3 12h2m14 0h2"/>',
    compass:
      '<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>',
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    users:
      '<path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m14-13a4 4 0 0 1 0 8m6 5v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    shield:
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    headset:
      '<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 14h4v6H5a2 2 0 0 1-2-2v-4Zm18 0h-4v6h2a2 2 0 0 0 2-2v-4Z"/>',
    cart: '<path d="M2 3h2l3 13h12l3-9H5M9 21h.01M18 21h.01"/>',
    arrow: '<path d="m5 12 14 0m-6-6 6 6-6 6"/>',
    star: '<path d="m12 2 3 6 7 .9-5 5 .9 7.1-5.9-3.2L6 21l1-7.1-5-5L9 8l3-6Z"/>',
    wallet:
      '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M17 13h4M3 9h18"/>',
    chart: '<path d="M3 20h18M6 17V9m6 8V4m6 13v-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  };
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.compass}</svg>`;
};
const nav = AtlasCatalog.NAV;
const navUrl = (text) => `${root}catalogue.html?type=${encodeURIComponent(text)}`;
// Lien vers le catalogue complet (sans filtre de type) ; actif sur la page catalogue quand aucun type n'est choisi.
const allOffersLink = (active) => `<a class="${!active && document.body.dataset.page === "catalogue" ? "active" : ""}" href="${root}catalogue.html">${icon("grid")}Toutes les offres</a>`;

const ROLE_LABELS = { CLIENT: "Mon espace", SUPPLIER: "Espace fournisseur", AGENT: "Espace agent", ADMIN: "Administration" };
const loggedUser = () => (typeof Auth !== "undefined" && Auth.isLoggedIn() ? Auth.getUser() : null);
const cartUrl = () => `${root}client/index.html?page=panier`;

function accountLinks() {
  const user = loggedUser();
  const loginText = typeof I18n !== "undefined" ? I18n.t("nav.user.login") : "Se connecter";
  const logoutText = typeof I18n !== "undefined" ? I18n.t("nav.user.logout") : "Déconnexion";
  const mySpaceText = typeof I18n !== "undefined" ? I18n.t("nav.user.mySpace") : "Mon espace";
  if (!user) return `<a class="client-link" href="${root}connexion.html">${loginText}</a>`;
  const roleLabel = (ROLE_LABELS[user.role] && typeof I18n !== "undefined" && user.role === "CLIENT") ? mySpaceText : (ROLE_LABELS[user.role] || mySpaceText);
  return `<a class="client-link" href="${Auth.homeUrl(user.role)}">${roleLabel}</a><a href="#" id="logout-link">${logoutText}</a>`;
}
function footerAccountLink() {
  const user = loggedUser();
  const loginText = typeof I18n !== "undefined" ? I18n.t("nav.user.login") : "Se connecter";
  const mySpaceText = typeof I18n !== "undefined" ? I18n.t("nav.user.mySpace") : "Mon espace";
  return user ? `<a href="${Auth.homeUrl(user.role)}">${(ROLE_LABELS[user.role] && typeof I18n !== "undefined" && user.role === "CLIENT") ? mySpaceText : (ROLE_LABELS[user.role] || mySpaceText)}</a>` : `<a href="${root}connexion.html">${loginText}</a>`;
}

function header(active = "") {
  const i18nControls = `<div class="av-i18n-controls">${typeof AtlasCurrency !== "undefined" ? AtlasCurrency.renderCurrencySwitcher() : ""}</div>`;
  const cartLabel = typeof I18n !== "undefined" ? I18n.t("nav.user.cart") : "Panier";
  // Le panier est réservé aux comptes CLIENT (l'API /api/cart l'impose) : invisible pour les invités et les autres rôles.
  const cartLink = loggedUser()?.role === "CLIENT"
    ? `<a class="cart-link" href="${cartUrl()}">${icon("cart")} ${cartLabel} <span class="cart-count" id="cart-count">0</span></a>`
    : "";
  return `<header><div class="topbar"><div class="container"><a class="brand" href="${root}accueil.html"><img src="${root}images/logo.png" alt="Atlas Voyage" class="brand-logo"></a><div class="top-actions">${i18nControls}${cartLink}${accountLinks()}</div></div></div><nav class="main-nav"><div class="container">${allOffersLink(active)}${nav.map(([text, i]) => `<a class="${active === text ? "active" : ""}" href="${navUrl(text)}">${icon(i)}${text}</a>`).join("")}</div></nav></header>`;
}
function footer() {
  return `<footer><div class="container"><div class="footer-row"><div><a class="brand" href="${root}accueil.html"><img src="${root}images/logo.png" alt="Atlas Voyage" class="brand-logo"></a></div><div class="foot-links">${footerAccountLink()}</div></div></div></footer>`;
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
  return `<button type="button" class="fav-heart-btn ${isFav ? "active" : ""}" data-fav-offer="${offerId}" aria-label="${isFav ? "Retirer des favoris" : "Ajouter aux favoris"}" onclick="event.preventDefault();event.stopPropagation();Favorites.toggle(${offerId})"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="${isFav ? "#e11d48" : "none"}" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg></button>`;
}

function detailFavButton(offerId) {
  if (typeof Favorites === "undefined" || !Favorites.canFavorite()) return "";
  const isFav = Favorites.isFavorite(offerId);
  return `<button type="button" id="detail-fav-btn" class="detail-fav-btn ${isFav ? "active" : ""}" data-fav-offer="${offerId}" onclick="Favorites.toggle(${offerId})"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="${isFav ? "#e11d48" : "none"}" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg><span>${isFav ? "Dans vos favoris" : "Ajouter aux favoris"}</span></button>`;
}

function card(d) {
  const ratingHtml = d.averageRating && d.averageRating > 0
    ? `<div class="av-stars-card" style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--av-color-accent);font-weight:600;margin-top:4px;">
         <svg width="14" height="14" viewBox="0 0 24 24" fill="#B45309" stroke="#B45309" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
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
  ];
  return `<div class="container"><div class="section-head home-offers-title"><div><h2>Offres disponibles</h2><p>Explorez nos offres par service.</p></div></div><div class="offer-category-list">${categories.map(([type, iconName, subtitle]) => {
    const offers = data.filter((offer) => offer.type === type).slice(0, 4);
    return `<section class="offer-category"><div class="offer-category-head"><div><span class="offer-category-icon">${icon(iconName)}</span><span><h3>${type}</h3><p>${subtitle}</p></span></div><a class="text-link" href="${navUrl(type)}">Voir toutes les offres →</a></div><div class="dest-grid">${offers.length ? offers.map(card).join("") : `<div class="empty-state"><h3>Aucune offre disponible</h3><p>De nouvelles offres seront bientôt publiées dans cette catégorie.</p></div>`}</div></section>`;
  }).join("")}</div></div>`;
}

function home() {
  document.getElementById("app").innerHTML =
    header("") +
    `<main id="main-content"><section class="hero"><div class="container"><div class="eyebrow">L’ÉVASION COMMENCE ICI</div><h1>Le Maroc vous attend.<br>Vivez-le pleinement.</h1><p>Des ruelles bleues aux dunes dorées, trouvez le voyage qui vous ressemble avec Atlas Voyage.</p></div></section><div class="container search-wrap">${searchBar()}</div><div class="container"><div class="quick-row">${nav.map(([t, i]) => `<a class="quick" href="${navUrl(t)}"><span class="quick-ico">${icon(i)}</span><span>${t}</span></a>`).join("")}</div></div><section class="section"><div class="container"><div class="section-head"><div><h2>Offres disponibles</h2><p>Des offres réelles, actives et disponibles.</p></div><a class="text-link" href="${root}catalogue.html">Explorer toutes les offres →</a></div><div class="dest-grid">${data.length ? data.slice(0, 4).map(card).join("") : `<div class="empty-state"><h3>Aucune offre disponible</h3><p>${esc(offersLoadError || "De nouvelles offres seront bientôt publiées.")}</p></div>`}</div></div></section></main>` +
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
function resultCard(d) {
  const criteria = new URLSearchParams(location.search);
  criteria.delete("id");
  const ratingHtml = d.averageRating && d.averageRating > 0
    ? `<div class="av-stars-card" style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--av-color-accent);font-weight:600;margin-top:4px;">
         <svg width="14" height="14" viewBox="0 0 24 24" fill="#B45309" stroke="#B45309" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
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

  const priceSuffix = d.type === "Hôtels & Riads" ? " / nuit" : "";
  return `<article class="result-card" data-id="${encodeURIComponent(d.id)}"><div class="result-media">${favHeart(d.id)}<img src="${esc(d.img)}" alt="${esc(d.title)}" loading="lazy"></div><div class="result-main"><div class="result-badges">${catBadge}${payBadge}</div><h3>${esc(d.title)}</h3><p>${icon("pin")} ${esc(d.city)}${d.district ? ` · ${esc(d.district)}` : ""} ${d.stars ? `&nbsp;·&nbsp; ${"★".repeat(d.stars)}` : ""}</p>${ratingHtml}<p class="description">${esc(d.desc)}</p></div><div class="result-side"><div><small>À partir de</small><div class="result-price">${money(d.price)}${priceSuffix}</div></div><a class="btn btn-blue" href="${root}offre.html?id=${encodeURIComponent(d.id)}&${criteria.toString()}">Voir détails</a></div></article>`;
}

function flightSearchPanel(params) {
  const today = new Date().toISOString().slice(0, 10);
  return `<section class="flight-search-hero"><div class="flight-search-copy"><span class="eyebrow">VOLS ATLAS VOYAGE</span><h1>Où voulez-vous partir ?</h1><p>Comparez les vols disponibles et trouvez le trajet qui vous convient.</p><form id="flight-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Vols"><input type="hidden" name="flightSearch" value="1"><div class="flight-trip-type"><label><input type="radio" name="trip" value="round" ${params.get("trip") !== "oneway" ? "checked" : ""}> Aller-retour</label><label><input type="radio" name="trip" value="oneway" ${params.get("trip") === "oneway" ? "checked" : ""}> Aller simple</label></div><div class="flight-search-row"><label class="flight-place"><span>Départ</span><input id="flight-from" name="from" value="${esc(params.get("from") || "")}" placeholder="Ville ou aéroport (ex. CMN)" required autocomplete="off"></label><button type="button" id="swap-flight-places" class="flight-swap" aria-label="Inverser le départ et la destination">⇄</button><label class="flight-place"><span>Destination</span><input id="flight-to" name="to" value="${esc(params.get("to") || "")}" placeholder="Où allez-vous ?" required autocomplete="off"></label><label><span>Aller</span><input id="flight-depart" name="flightDepart" type="date" min="${today}" value="${esc(params.get("flightDepart") || "")}" required></label><label id="flight-return-wrap"><span>Retour</span><input id="flight-return" name="flightReturn" type="date" min="${today}" value="${esc(params.get("flightReturn") || "")}"></label><label><span>Voyageurs & classe</span><select name="passengers"><option value="1" ${params.get("passengers") === "1" ? "selected" : ""}>1 adulte, Économique</option><option value="2" ${!params.get("passengers") || params.get("passengers") === "2" ? "selected" : ""}>2 adultes, Économique</option><option value="3" ${params.get("passengers") === "3" ? "selected" : ""}>3 adultes, Économique</option><option value="business" ${params.get("passengers") === "business" ? "selected" : ""}>1 adulte, Affaires</option></select></label><button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div></form></div><div class="flight-visual" aria-hidden="true"><div class="flight-photo flight-photo-main"></div><div class="flight-photo flight-photo-top"></div><div class="flight-photo flight-photo-bottom"></div></div></section>`;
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
  document.getElementById("swap-flight-places").onclick = () => {
    [from.value, to.value] = [to.value, from.value];
  };
  const updateTrip = () => {
    const oneWay = form.elements.trip.value === "oneway";
    backWrap.hidden = oneWay;
    back.required = !oneWay;
    if (oneWay) back.value = "";
  };
  form.querySelectorAll('[name="trip"]').forEach((radio) => radio.addEventListener("change", updateTrip));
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
  updateTrip();
}

function carSearchPanel(params) {
  const today = new Date().toISOString().slice(0, 10);
  return `<section class="car-search-hero"><div class="car-search-inner"><span class="eyebrow">LOCATION DE VOITURE</span><h1>Une voiture pour chaque voyage</h1><p>Trouvez le véhicule adapté à votre trajet, au meilleur prix parmi nos partenaires.</p><form id="car-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Location de voiture"><input type="hidden" name="carSearch" value="1"><div class="car-search-row"><label class="car-place"><span>Lieu de prise en charge</span><input id="car-pickup" name="pickup" value="${esc(params.get("pickup") || "")}" placeholder="Aéroport, ville ou gare" required autocomplete="off"></label><label><span>Date de prise en charge</span><input id="car-pickup-date" name="pickupDate" type="date" min="${today}" value="${esc(params.get("pickupDate") || "")}" required></label><label><span>Heure</span><input name="pickupTime" type="time" value="${esc(params.get("pickupTime") || "10:00")}" required></label><label><span>Date de restitution</span><input id="car-return-date" name="returnDate" type="date" min="${today}" value="${esc(params.get("returnDate") || "")}" required></label><label><span>Heure</span><input name="returnTime" type="time" value="${esc(params.get("returnTime") || "10:00")}" required></label><button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div><div class="car-search-options"><label><input id="different-dropoff" name="differentDropoff" type="checkbox" value="1" ${params.has("differentDropoff") ? "checked" : ""}> Restituer la voiture à un autre endroit</label><label><input name="driverAge" type="checkbox" value="30-65" ${params.get("driverAge") !== "" ? "checked" : ""}> Le conducteur a entre 30 et 65 ans</label></div><label id="dropoff-wrap" class="car-dropoff" ${params.has("differentDropoff") ? "" : "hidden"}><span>Lieu de restitution</span><input name="dropoff" value="${esc(params.get("dropoff") || "")}" placeholder="Ville, aéroport ou gare"></label></form></div></section>`;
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
  return `<section class="taxi-search-hero"><div class="taxi-search-inner"><span class="eyebrow">TAXI & TRANSFERT AÉROPORT</span><h1>Réservez votre transfert aéroport</h1><p>Voyagez simplement entre l’aéroport, la gare et votre hébergement.</p><form id="taxi-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Taxi/Transferts"><input type="hidden" name="taxiSearch" value="1"><div class="taxi-trip-type"><label><input type="radio" name="taxiTrip" value="oneway" ${params.get("taxiTrip") !== "round" ? "checked" : ""}> Aller simple</label><label><input type="radio" name="taxiTrip" value="round" ${params.get("taxiTrip") === "round" ? "checked" : ""}> Aller-retour</label></div><div class="taxi-search-row"><label><span>Lieu de prise en charge</span><input id="taxi-from" name="taxiFrom" value="${esc(params.get("taxiFrom") || "")}" placeholder="Aéroport, gare ou adresse" required></label><button type="button" id="swap-taxi-places" class="taxi-swap" aria-label="Inverser les lieux">⇄</button><label><span>Destination</span><input id="taxi-to" name="taxiTo" value="${esc(params.get("taxiTo") || "")}" placeholder="Indiquez la destination" required></label><label><span>Date et heure de prise en charge</span><input id="taxi-departure" name="taxiDeparture" type="datetime-local" min="${localMin}" value="${esc(params.get("taxiDeparture") || "")}" required></label><label id="taxi-return-wrap"><span>Date et heure du retour</span><input id="taxi-return" name="taxiReturn" type="datetime-local" min="${localMin}" value="${esc(params.get("taxiReturn") || "")}"></label><label><span>Passagers</span><select name="taxiPassengers">${[1, 2, 3, 4, 5, 6, 7, 8].map((number) => `<option value="${number}" ${Number(params.get("taxiPassengers") || 2) === number ? "selected" : ""}>${number} passager${number > 1 ? "s" : ""}</option>`).join("")}</select></label><button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div></form><div class="taxi-benefits"><div>${icon("plane")}<span><strong>Suivi des vols</strong><small>Votre chauffeur adapte l’heure de prise en charge en cas de retard.</small></span></div><div>${icon("wallet")}<span><strong>Tarif clair</strong><small>Prix confirmé dès la réservation, sans frais cachés.</small></span></div><div>${icon("headset")}<span><strong>Chauffeurs approuvés</strong><small>Service professionnel et assistance locale 7j/7.</small></span></div></div></div></section>`;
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
  document.getElementById("swap-taxi-places").onclick = () => {
    [from.value, to.value] = [to.value, from.value];
  };
  const updateTrip = () => {
    const round = form.elements.taxiTrip.value === "round";
    backWrap.hidden = !round;
    back.required = round;
    if (!round) back.value = "";
  };
  form.querySelectorAll('[name="taxiTrip"]').forEach((radio) => radio.addEventListener("change", updateTrip));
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
  updateTrip();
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
  return `<section class="hotel-search-hero"><div class="hotel-search-inner"><span class="eyebrow">HÔTELS & RIADS</span><h1>Trouvez votre prochain séjour</h1><p>Recherchez des hôtels, des riads authentiques et des hébergements sélectionnés.</p><form id="hotel-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Hôtels & Riads"><input type="hidden" name="hotelSearch" value="1"><div class="hotel-search-row"><label class="hotel-destination"><span>Destination ou Hôtel</span><input name="hotelDestination" value="${esc(params.get("hotelDestination") || "")}" list="hotel-cities" placeholder="Ville ou nom d'établissement…" autocomplete="off" required><datalist id="hotel-cities">${hotelCities.map((city) => `<option value="${esc(city)}">${esc(city)} (Ville)</option>`).join("")}${hotelTitles.map((title) => `<option value="${esc(title)}">${esc(title)} (Hôtel)</option>`).join("")}</datalist></label><label><span>Date d’arrivée</span><input id="hotel-arrival" name="hotelArrival" type="date" min="${today}" value="${esc(defaultArrival)}" required></label><label><span>Date de départ</span><input id="hotel-departure" name="hotelDeparture" type="date" min="${today}" value="${esc(defaultDeparture)}" required></label><label><span>Voyageurs & chambres</span><select name="hotelGuests"><option value="1" ${params.get("hotelGuests") === "1" ? "selected" : ""}>1 adulte · 1 chambre</option><option value="2" ${!params.get("hotelGuests") || params.get("hotelGuests") === "2" ? "selected" : ""}>2 adultes · 1 chambre</option><option value="3" ${params.get("hotelGuests") === "3" ? "selected" : ""}>2 adultes · 1 enfant · 1 chambre</option><option value="4" ${params.get("hotelGuests") === "4" ? "selected" : ""}>4 adultes · 2 chambres</option></select></label><button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div></form></div></section>`;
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
  return `<section class="excursion-search-hero"><div class="excursion-search-inner"><span class="eyebrow">ACTIVITÉS & EXPÉRIENCES</span><h1>Découvrez le Maroc autrement</h1><p>Réservez des excursions, visites guidées et expériences sélectionnées pour votre voyage.</p><form id="excursion-search-form" action="${root}catalogue.html" method="GET"><input type="hidden" name="type" value="Excursions"><input type="hidden" name="excursionSearch" value="1"><div class="excursion-search-row"><label class="excursion-destination"><span>Destination</span><input name="excursionDestination" value="${esc(params.get("excursionDestination") || "")}" list="excursion-cities" placeholder="Où allez-vous ?" autocomplete="off"><datalist id="excursion-cities">${excursionCities.map((city) => `<option value="${esc(city)}"></option>`).join("")}</datalist></label><label><span>Date de l’activité</span><input name="excursionDate" type="date" min="${today}" value="${esc(params.get("excursionDate") || "")}" required></label><label><span>Participants</span><select name="excursionGuests">${[1, 2, 3, 4, 5, 6, 7, 8].map((number) => `<option value="${number}" ${Number(params.get("excursionGuests") || 2) === number ? "selected" : ""}>${number} personne${number > 1 ? "s" : ""}</option>`).join("")}</select></label><button class="btn btn-yellow" type="submit">${icon("search")} Rechercher</button></div><div class="excursion-options"><label><input name="withGuide" type="checkbox" value="1" ${params.has("withGuide") ? "checked" : ""}> Avec guide</label><label><input name="withTransport" type="checkbox" value="1" ${params.has("withTransport") ? "checked" : ""}> Transport inclus</label></div></form><div class="excursion-highlights"><div>${icon("compass")}<span><strong>Expériences locales</strong><small>Des activités choisies pour découvrir chaque destination.</small></span></div><div>${icon("shield")}<span><strong>Réservation sécurisée</strong><small>Des prestataires vérifiés et des places confirmées.</small></span></div><div>${icon("headset")}<span><strong>Assistance 7j/7</strong><small>Une équipe disponible avant et pendant votre activité.</small></span></div></div></div></section>`;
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
  const amenityLabels = {
    WIFI: "Wi-Fi haut débit",
    SWIMMING_POOL: "Piscine",
    SPA: "Spa & bien-être",
    RESTAURANT: "Restaurant",
    PARKING: "Parking",
    AIR_CONDITIONING: "Climatisation",
    RECEPTION_24H: "Réception 24h/24",
    TERRACE: "Terrasse",
    FITNESS_CENTER: "Salle de sport",
    BAR: "Bar / Lounge"
  };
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
      ${values("Hôtels & Riads", "roomType").length ? `<div class="filter-block"><h4>Type de chambre</h4>${checks("roomType", values("Hôtels & Riads", "roomType"))}</div>` : ""}
    </div>

    <div class="filter-specific" data-filter-type="Vols" hidden>
      ${values("Vols", "airline").length ? `<div class="filter-block"><h4>Compagnie aérienne</h4>${checks("airline", values("Vols", "airline"))}</div>` : ""}
      ${values("Vols", "cabinClass").length ? `<div class="filter-block"><h4>Classe</h4>${checks("cabinClass", values("Vols", "cabinClass"), (value) => ({ ECONOMY: "Économique", BUSINESS: "Affaires", FIRST: "Première" })[value] || value)}</div>` : ""}
      <div class="filter-block"><h4>Trajet</h4><select id="flight-trip-filter" aria-label="Type de trajet"><option value="">Tous les trajets</option><option value="oneway">Aller simple</option><option value="round">Aller-retour</option></select></div>
    </div>

    <div class="filter-specific" data-filter-type="Location de voiture" hidden>
      ${values("Location de voiture", "brand").length ? `<div class="filter-block"><h4>Marque</h4>${checks("carBrand", values("Location de voiture", "brand"))}</div>` : ""}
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
  const titleText = hasSearch
    ? `Résultats de recherche${dest ? " à " + dest : ""}`
    : `Explorez nos offres${dest ? " à " + dest : ""}`;
  const facetMarkup = catalogueFacets(urlTypes.length ? urlTypes : type, dest);
  document.getElementById("app").innerHTML =
    header(type) +
    `<main id="main-content"><div class="container"><div class="page-intro"><div class="breadcrumb"><a href="${root}accueil.html">Accueil</a> / Résultats de recherche</div><h1>${esc(titleText)}</h1><p>Votre prochaine aventure au Maroc commence ici.</p></div><div class="results-layout"><aside class="filter-panel">${facetMarkup}</aside><div><div class="result-top"><h2 id="result-count" role="status" aria-live="polite"></h2><div class="result-actions"><div class="view-switcher" role="group" aria-label="Mode d'affichage"><button type="button" class="view-btn view-btn-list ${currentView === "list" ? "active" : ""}" data-view="list" aria-label="Vue liste" title="Vue liste" ${currentView === "list" ? 'aria-pressed="true"' : 'aria-pressed="false"'}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></button><button type="button" class="view-btn view-btn-grid ${currentView === "grid" ? "active" : ""}" data-view="grid" aria-label="Vue grille" title="Vue grille" ${currentView === "grid" ? 'aria-pressed="true"' : 'aria-pressed="false"'}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></button></div><select id="page-size" aria-label="Nombre d'offres par page"><option value="8" ${pageSize === 8 ? "selected" : ""}>8 par page</option><option value="12" ${pageSize === 12 ? "selected" : ""}>12 par page</option><option value="24" ${pageSize === 24 ? "selected" : ""}>24 par page</option></select><select id="sort" aria-label="Trier les résultats"><option value="relevant">Trier : Pertinence</option><option value="price">Prix croissant</option><option value="price_desc">Prix décroissant</option><option value="rating_desc">Mieux notés</option></select></div></div><div id="active-filters" class="active-filters" aria-label="Filtres actifs"></div><div class="result-list ${currentView === "grid" ? "view-grid" : ""}" id="result-list"></div><div class="pagination" id="pagination" aria-label="Pagination"></div></div></div></div></main>` +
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
  }
  const filters = document.querySelector(".filter-panel");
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

    types.forEach((t) => {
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
        const amenityLabels = {
          WIFI: "Wi-Fi",
          SWIMMING_POOL: "Piscine",
          SPA: "Spa",
          RESTAURANT: "Restaurant",
          PARKING: "Parking",
          AIR_CONDITIONING: "Climatisation",
          RECEPTION_24H: "Réception 24h/24",
          TERRACE: "Terrasse",
          FITNESS_CENTER: "Salle de sport",
          BAR: "Bar"
        };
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
        const matchRoomType = !roomTypes.length || roomTypes.includes(d.roomType);
        const matchMealPlan = !mealPlans.length || (d.roomTypes && d.roomTypes.some(rt => mealPlans.includes(rt.mealPlan)));
        const matchAmenities = !amenities.length || (d.hotelAmenities && amenities.every(a => d.hotelAmenities.includes(a)));
        return matchStars && matchRoomType && matchMealPlan && matchAmenities;
      });
    } else if (selectedType === "Vols") {
      const airlines = checkedValues("airline");
      const cabinClasses = checkedValues("cabinClass");
      const trip = document.getElementById("flight-trip-filter")?.value || "";
      list = list.filter((d) => (!airlines.length || airlines.includes(d.airline)) &&
        (!cabinClasses.length || cabinClasses.includes(d.cabinClass)) &&
        (!trip || (trip === "round" ? d.roundTrip : !d.roundTrip)));
    } else if (selectedType === "Location de voiture") {
      const brands = checkedValues("carBrand");
      const transmissions = checkedValues("transmission");
      const minSeats = Number(document.getElementById("car-seats-filter")?.value || 0);
      const differentDropoff = filters.querySelector('[name="differentDropoff"]')?.checked;
      list = list.filter((d) => (!brands.length || brands.includes(d.brand)) &&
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

    if (isFlightSearch) {
      const from = (p.get("from") || "").toLowerCase();
      const to = (p.get("to") || "").toLowerCase();
      const departDate = p.get("flightDepart") || "";
      const returnDate = p.get("flightReturn") || "";
      const wantsRoundTrip = p.get("trip") !== "oneway";
      const passengerChoice = p.get("passengers") || "2";
      const passengers = Number.parseInt(passengerChoice, 10) || 1;
      const wantedClass = passengerChoice.includes("business") ? "BUSINESS" : "ECONOMY";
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
      const driverInStandardRange = p.get("driverAge") === "30-65";
      list = list.filter((d) => {
        const pickupText = `${d.pickupLocation} ${d.city} ${d.title} ${d.brand} ${d.model}`.toLowerCase();
        const dropoffText = `${d.dropoffLocations.join(" ")} ${d.dropoffLocation} ${d.city} ${d.title}`.toLowerCase();
        return (!pickup || pickupText.includes(pickup)) &&
          (!needsDifferentDropoff || (d.allowsDifferentDropoff && (!dropoff || dropoffText.includes(dropoff)))) &&
          (!driverInStandardRange || (d.minimumDriverAge <= 30 && d.maximumDriverAge >= 65));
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
    if (sortVal === "price") {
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

    if (sortVal && sortVal !== "relevant") currentParams.set("sort", sortVal);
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

    document.getElementById("result-count").textContent =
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
      : '<div class="empty-state"><h3>Aucune offre trouvée</h3><p>Essayez d’élargir vos critères de recherche.</p></div>';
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
async function addItem(d, dates, extraPayload = {}) {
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
function detail() {
  const detailParams = new URLSearchParams(location.search);
  let id = detailParams.get("id"),
    d = data.find((x) => String(x.id) === String(id));
  if (!d) {
    document.getElementById("app").innerHTML =
      header() +
      `<main><div class="container"><div class="empty-state"><h2>Offre introuvable</h2><p>${esc(offersLoadError || "Cette offre n’existe plus ou n’est plus disponible.")}</p><a class="btn btn-blue" href="${root}accueil.html">Retour à l’accueil</a></div></div></main>` +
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
                  ${rt.mealPlan ? `<span>Régime : <strong>${esc(rt.mealPlan)}</strong></span>` : ""}
                </div>
              </div>
              <div style="text-align:right;min-width:140px;">
                <div style="font-size:12px;color:var(--muted);">Prix par nuit</div>
                <div style="font-size:18px;font-weight:700;color:var(--navy);">${money(rt.pricePerNight)}</div>
                <div class="stay-total-price" data-room-id="${rt.id}" style="font-size:13px;color:var(--accent);font-weight:600;margin-top:4px;"></div>
                <button type="button" class="btn btn-outline btn-select-room" data-room-id="${rt.id}" style="margin-top:8px;width:100%;font-size:13px;padding:6px 10px;">Choisir cette chambre</button>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    </div>`;
  }

  document.title = d.title + " | Atlas Voyage";
  document.getElementById("app").innerHTML =
    header(d.type) +
    `<main id="main-content"><div class="container"><div class="page-intro"><div class="breadcrumb"><a href="${root}accueil.html">Accueil</a> / <a href="${root}catalogue.html">Offres</a> / ${esc(d.city)}</div><h1>${esc(d.title)}</h1><p>${icon("pin")} ${esc(d.city)}${d.district ? `, ${esc(d.district)}` : ""}${d.stars ? ` · ${"★".repeat(d.stars)}` : ""}</p>${detailFavButton(d.id)}</div><div class="detail-grid"><div><div class="gallery" id="offer-gallery"><img src="${esc(d.img)}" alt="${esc(d.title)}" class="gallery-thumb"><img src="images/fes.jpg" alt="Architecture marocaine" class="gallery-thumb"><img src="images/chefchaouen.jpg" alt="Paysage marocain" class="gallery-thumb"></div><div class="detail-copy"><h2>Votre séjour, notre attention</h2><p>${esc(d.desc)}</p><div class="amenities"><span>✓ Disponibilités vérifiées selon vos dates</span><span>✓ Assistance locale</span>${d.allowsPayOnArrival ? "<span>✓ Paiement à l’arrivée</span>" : ""}<span>✓ Fournisseur : ${esc(d.supplierName)}</span></div>${hotelRoomsMarkup}<h2>Localisation</h2><p>${d.district ? `${esc(d.district)}, ` : ""}${esc(d.city)}, Maroc.</p><div id="offer-map-container" class="av-map-container" style="margin-top:16px;"><div id="offer-map" class="av-map"></div></div></div></div><aside class="panel booking-box">${d.allowsPayOnArrival ? '<span class="badge">✓ Paiement à l’arrivée disponible</span>' : ""}<p style="margin:21px 0 4px;color:var(--muted)">À partir de</p><div class="result-price" id="box-total-price">${money(d.price)}${isHotel ? " / nuit" : ""}</div><p class="price-note">${d.nextAvailabilityStart ? `Prochaine disponibilité : ${new Date(d.nextAvailabilityStart).toLocaleDateString("fr-MA")} au ${new Date(d.nextAvailabilityEnd).toLocaleDateString("fr-MA")}` : "Aucune période disponible"}</p>${isHotel && hotelRoomTypes.length ? `<label for="hotel-room-select">Type de chambre</label><select id="hotel-room-select">${hotelRoomTypes.map(rt => `<option value="${rt.id}">${esc(rt.name)} (${money(rt.pricePerNight)} / nuit)</option>`).join("")}</select><label for="booking-rooms">Nombre de chambres</label><input id="booking-rooms" type="number" min="1" max="10" value="1">` : ""}<label for="start-date">${isHotel ? "Date d’arrivée" : "Date de début"}</label><input id="start-date" type="date"><label for="end-date">${isHotel ? "Date de départ" : "Date de fin"}</label><input id="end-date" type="date"><label for="booking-travelers">${isHotel ? "Adultes" : "Voyageurs / participants"}</label><input id="booking-travelers" type="number" min="1" max="100" value="1">${isHotel ? `<label for="booking-children">Enfants</label><input id="booking-children" type="number" min="0" max="20" value="0"><div id="children-ages-container" style="display:none;margin-top:8px;"></div>` : ""}${d.type === "Location de voiture" ? `<label for="booking-driver-age">Âge du conducteur</label><input id="booking-driver-age" type="number" min="${d.minimumDriverAge}" max="${d.maximumDriverAge}" value="35"><label>Prise en charge<input id="booking-pickup" value="${esc(d.pickupLocation)}" readonly></label><label>Restitution<select id="booking-dropoff"><option value="">Même lieu</option>${d.allowsDifferentDropoff ? d.dropoffLocations.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("") : ""}</select></label>` : ""}<button class="btn btn-outline" id="add-cart">${icon("cart")} Ajouter au panier</button><button class="btn btn-yellow" id="book-now">Réserver maintenant ${icon("arrow")}</button></aside></div><div id="offer-reviews-section" style="margin-top:48px;"></div></div></main>` +
    footer();
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const in3Days = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const suggestedStart = detailParams.get("start") || detailParams.get("hotelArrival") || detailParams.get("flightDepart") ||
    detailParams.get("pickupDate") || detailParams.get("taxiDeparture")?.slice(0, 10) ||
    detailParams.get("excursionDate") || (isHotel ? tomorrow : "");
  const suggestedEnd = detailParams.get("end") || detailParams.get("hotelDeparture") || detailParams.get("flightReturn") ||
    detailParams.get("returnDate") || detailParams.get("taxiReturn")?.slice(0, 10) || (isHotel ? in3Days : "");
  document.getElementById("start-date").value = suggestedStart || d.departureDateTime?.slice(0,10) || "";
  document.getElementById("booking-travelers").value = Number(detailParams.get("travelers") || detailParams.get("passengers") || detailParams.get("hotelAdults") || detailParams.get("taxiPassengers") || detailParams.get("excursionGuests")) || 1;
  document.getElementById("end-date").value = suggestedEnd || d.returnDepartureDateTime?.slice(0,10) || "";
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
    if (user.role !== "CLIENT") {
      toast("Seuls les comptes clients peuvent réserver. Connectez-vous avec un compte client.");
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
      if (d.type === "Location de voiture") {
        startDate += "T" + (criteria.pickupTime || "10:00");
        if (endDate) endDate += "T" + (criteria.returnTime || "10:00");
        criteria.driverAge = document.getElementById("booking-driver-age").value;
        criteria.pickup = document.getElementById("booking-pickup").value;
        criteria.dropoff = document.getElementById("booking-dropoff").value || criteria.pickup;
      }
      if (d.type === "Taxi/Transferts") {
        startDate += "T" + (criteria.taxiDeparture?.slice(11,16) || "12:00");
        if (endDate) endDate += "T" + (criteria.taxiReturn?.slice(11,16) || "12:00");
      }
      if (d.type === "Vols") { criteria.trip = d.roundTrip ? "round" : "oneway"; criteria.cabinClass = d.cabinClass; }
      const travelers = Number(document.getElementById("booking-travelers").value);
      if (!Number.isInteger(travelers) || travelers < 1) { toast("Indiquez un nombre de voyageurs positif."); return; }

      let extraPayload = {};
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
  document.getElementById("add-cart").onclick = () => add(false);
  document.getElementById("book-now").onclick = () => add(true);

  if (isHotel && hotelRoomTypes.length) {
    let quoteDebounceTimer = null;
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
              if (res.ok) {
                const quote = await res.json();
                const labelEl = document.querySelector(`.stay-total-price[data-room-id="${rt.id}"]`);
                if (labelEl) labelEl.textContent = `Total séjour (${quote.nights} nuit${quote.nights > 1 ? "s" : ""}) : ${money(quote.totalPrice)}`;
                if (rt.id === selectedRtId) {
                  const boxPrice = document.getElementById("box-total-price");
                  if (boxPrice) boxPrice.textContent = `${money(quote.totalPrice)} (${quote.nights} nuit${quote.nights > 1 ? "s" : ""})`;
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
  if (window.initOfferMap) {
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
  if (page === "catalogue") catalogue();
  if (page === "detail") detail();
  if (page === "checkout") checkout();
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
    const svg = btn.querySelector("svg");
    if (svg) {
      svg.setAttribute("fill", isFavorite ? "#e11d48" : "none");
    }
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
    const svg = btn.querySelector("svg");
    if (svg) {
      svg.setAttribute("fill", isFav ? "#e11d48" : "none");
    }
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
