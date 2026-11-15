/**
 * Icônes Atlas Voyage — source unique, basée sur Font Awesome 6 Free (vendor/fontawesome).
 *
 *   AtlasIcons.html("calendar")            -> <i class="av-icon fa-solid fa-calendar-days" ...>
 *   AtlasIcons.html("bell", "text-lg")     -> classes supplémentaires
 *   AtlasIcons.hydrate(root)               -> convertit <i data-lucide="x"> / <span data-icon="x">
 *
 * Les anciens noms (Lucide et SVG maison des différents espaces) sont traduits ici,
 * ce qui garantit les mêmes pictogrammes partout dans l'application.
 * `window.lucide.createIcons()` reste disponible pour le code existant.
 */
(function () {
  const MAP = {
    // Navigation & structure
    menu: "bars", home: "house", "layout-dashboard": "gauge-high", dashboard: "gauge-high",
    grid: "table-cells-large", "layout-grid": "table-cells-large", list: "list",
    more: "ellipsis", "more-horizontal": "ellipsis", filter: "sliders",
    "chevron-down": "chevron-down", "chevron-up": "chevron-up", "chevron-right": "chevron-right",
    "chevron-left": "chevron-left", arrow: "arrow-right", "arrow-right": "arrow-right",
    "arrow-left": "arrow-left", "external-link": "arrow-up-right-from-square",
    // Comptes
    user: "user", users: "users", "users-round": "users", "user-plus": "user-plus",
    "user-round": "user", "log-out": "right-from-bracket", logout: "right-from-bracket",
    "log-in": "right-to-bracket", shield: "shield-halved", "shield-check": "shield-halved",
    lock: "lock", "lock-keyhole": "lock", unlock: "lock-open", key: "key",
    mail: "envelope", phone: "phone", eye: "eye", "eye-off": "eye-slash",
    settings: "gear", cog: "gear",
    // Catégories d'offres
    hotel: "hotel", bed: "bed", "building-2": "building", plane: "plane", car: "car",
    taxi: "taxi", "car-taxi-front": "taxi", compass: "compass", map: "map",
    "map-pin": "location-dot", pin: "location-dot", gift: "gift",
    package: "box", "package-open": "box-open", bundle: "box",
    "briefcase-business": "briefcase", briefcase: "briefcase",
    // Réservations & paiements
    calendar: "calendar-days", "calendar-days": "calendar-days", "calendar-range": "calendar-week",
    "calendar-check": "calendar-check", "calendar-x": "calendar-xmark",
    "credit-card": "credit-card", wallet: "wallet", banknote: "money-bill-wave", coins: "coins",
    cart: "cart-shopping", "shopping-cart": "cart-shopping", ticket: "ticket", tags: "tags", tag: "tag",
    receipt: "receipt", download: "download", upload: "upload", file: "file-lines",
    // Support & notifications
    bell: "bell", message: "comment", "message-square": "comment", "messages-square": "comments",
    headset: "headset", help: "circle-question", info: "circle-info",
    alert: "triangle-exclamation", "alert-triangle": "triangle-exclamation",
    "triangle-alert": "triangle-exclamation", "alert-circle": "circle-exclamation",
    // Actions
    search: "magnifying-glass", plus: "plus", "circle-plus": "circle-plus", minus: "minus",
    x: "xmark", close: "xmark", check: "check", "circle-check": "circle-check",
    "circle-x": "circle-xmark", "circle-pause": "circle-pause", pencil: "pen", edit: "pen",
    copy: "copy", trash: "trash-can", "trash-2": "trash-can", archive: "box-archive",
    "archive-restore": "trash-arrow-up", "rotate-ccw": "rotate-left", refresh: "rotate",
    "loader-2": "spinner", loader: "spinner", history: "clock-rotate-left",
    clock: "clock", "clock-3": "clock", chart: "chart-column", "bar-chart": "chart-column",
    star: "star", heart: "heart", image: "image", camera: "camera", globe: "globe",
    sun: "sun", moon: "moon",
    // Autres noms Lucide rencontrés dans les écrans
    "wallet-cards": "wallet", "shield-alert": "shield-halved", save: "floppy-disk",
    "settings-2": "sliders", sliders: "sliders", "badge-check": "circle-check", "user-check": "user-check",
    "user-x": "user-xmark", store: "store", building: "building", landmark: "landmark",
    hourglass: "hourglass-half", timer: "stopwatch", send: "paper-plane", paperclip: "paperclip",
    printer: "print", "qr-code": "qrcode", share: "share-nodes", link: "link", inbox: "inbox",
    layers: "layer-group", percent: "percent", sparkles: "wand-magic-sparkles",
    "trending-up": "arrow-trend-up", "trending-down": "arrow-trend-down", "bar-chart-3": "chart-column",
    "pie-chart": "chart-pie", "line-chart": "chart-line", activity: "wave-square", route: "route",
    bus: "bus", suitcase: "suitcase-rolling", train: "train", ship: "ship", mountain: "mountain", tent: "campground",
    utensils: "utensils", wifi: "wifi", coffee: "mug-hot", bath: "bath", dumbbell: "dumbbell",
    parking: "square-parking", accessibility: "wheelchair", snowflake: "snowflake", waves: "water",
    "door-open": "door-open", "log-out-2": "right-from-bracket", "refresh-cw": "rotate", "rotate-cw": "rotate-right",
    "check-circle": "circle-check", "x-circle": "circle-xmark", "plus-circle": "circle-plus",
    "help-circle": "circle-question", "info-circle": "circle-info", "external": "arrow-up-right-from-square",
  };
  // Icônes affichées en style « regular » (contour) quand il existe une variante gratuite.
  const REGULAR = new Set(["heart", "star", "bell", "calendar-days", "comment", "comments", "envelope",
    "user", "eye", "eye-slash", "clock", "credit-card", "circle-question", "image", "file-lines",
    "trash-can", "copy", "circle-check", "circle-xmark", "circle-pause", "building", "map"]);

  function resolve(name) {
    const key = String(name || "").trim();
    const fa = MAP[key] || (key.startsWith("fa-") ? key.slice(3) : null);
    if (!fa) {
      console.warn(`[AtlasIcons] icône inconnue « ${key} » : ajoutez-la à js/shared/icons.js`);
      return { fa: "circle-question", style: "fa-regular" };
    }
    return { fa, style: REGULAR.has(fa) ? "fa-regular" : "fa-solid" };
  }

  function classes(name, extra = "", solid = false) {
    const { fa, style } = resolve(name);
    const spin = fa === "spinner" ? " fa-spin" : "";
    return `av-icon ${solid ? "fa-solid" : style} fa-${fa}${spin}${extra ? " " + extra : ""}`;
  }

  /** Retourne le HTML d'une icône décorative. `size` (px) facultatif. */
  function html(name, extra = "", size) {
    const style = size ? ` style="font-size:${Number(size)}px"` : "";
    return `<i class="${classes(name, typeof extra === "string" ? extra : "")}" aria-hidden="true"${style}></i>`;
  }

  /** Convertit les anciens marqueurs <i data-lucide> et <span data-icon> sous `root`. */
  function hydrate(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("[data-lucide], [data-icon]").forEach((el) => {
      const name = el.getAttribute("data-lucide") || el.getAttribute("data-icon");
      const keep = (el.getAttribute("class") || "").split(/\s+/).filter((c) => c && !c.startsWith("lucide"));
      const i = document.createElement("i");
      i.className = classes(name, keep.join(" "));
      i.setAttribute("aria-hidden", "true");
      el.replaceWith(i);
    });
  }

  window.AtlasIcons = { html, hydrate, classes, resolve, MAP };
  // Compatibilité : le code existant appelle lucide.createIcons() après chaque rendu.
  window.lucide = { createIcons: () => hydrate(document) };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => hydrate(document));
  } else {
    hydrate(document);
  }
})();
