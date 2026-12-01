const state = {
  page: "dashboard",
  collapsed: false,
};

const pages = {
  dashboard: "Tableau de bord",
  users: "Utilisateurs",
  promos: "Codes promo",
  offers: "Supervision des offres",
  bundles: "Packs",
  bookings: "Réservations",
  payments: "Paiements",
  tickets: "Tickets de support",
  audit: "Journal d’audit",
  settings: "Paramètres globaux",
  notifications: "Notifications",
  profile: "Mon profil",
};

const navGroups = [
  { label: "Pilotage", items: [["dashboard", "layout-dashboard", "Tableau de bord"]] },
  { label: "Gestion", items: [["users", "users", "Utilisateurs"], ["promos", "tags", "Codes promo"], ["offers", "briefcase-business", "Offres"], ["bundles", "gift", "Packs"]] },
  { label: "Activité", items: [["bookings", "calendar-days", "Réservations"], ["payments", "credit-card", "Paiements"], ["tickets", "messages-square", "Tickets"], ["audit", "history", "Journal d’audit"]] },
  { label: "Système", items: [["settings", "settings", "Paramètres"]] },
];

let adminOffers = [];
const offerTypes = {
  HOTEL: ["Hôtel & Riad", "hotel"], FLIGHT: ["Vol", "plane"], CAR: ["Location de voiture", "car"],
  TAXI_TRANSFER: ["Taxi / Transfert", "car-taxi-front"], EXCURSION: ["Excursion", "compass"]
};
const bookings = [];

function icon(name, cls = "") { return AtlasIcons.html(name, cls); }
function badge(label, tone = "blue") { return `<span class="badge badge-${tone}">${label}</span>`; }
function button(label, iconName = "", variant = "primary", attrs = "") { return `<button class="btn btn-${variant}" ${attrs}>${iconName ? icon(iconName) : ""}${label}</button>`; }
function linkButton(label, iconName, href, variant = "primary") { return `<a class="btn btn-${variant}" href="${href}">${iconName ? icon(iconName) : ""}${label}</a>`; }
function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function initialsFromName(name) {
  return String(name || "?").split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}
function roleLabel(role) {
  return ({ CLIENT: "Client", SUPPLIER: "Fournisseur", AGENT: "Agent", ADMIN: "Administrateur" })[role] || role;
}
function formatCoord(value) {
  if (value === null || value === undefined || value === "") return "—";
  return Number(value).toFixed(4);
}
function apiErrorBanner(message) {
  return `<div class="info-banner">${icon("triangle-alert")}<div><strong>Connexion API</strong><span>${escapeHtml(message)} — démarrez le backend (port 8080).</span></div></div>`;
}
function sectionTitle(title, subtitle, action = "") { return `<div class="section-title"><div><h2>${title}</h2><p>${subtitle}</p></div>${action ? `<button class="nav-link" data-page="${action[1]}">${action[0]} →</button>` : ""}</div>`; }
function filters(placeholder, options = []) {
  return `<div class="filters"><div class="search-field">${icon("search")}<input class="table-search" placeholder="${placeholder}" /></div>${options.map(o=>`<select>${o.map(x=>`<option>${x}</option>`).join("")}</select>`).join("")}<button class="btn btn-ghost reset">${icon("rotate-ccw")}Réinitialiser</button></div>`;
}
function table(headers, rows, count) {
  return `<div class="table-card"><div class="table-wrap"><table><thead><tr>${headers.map((x, i) => `<th class="${i === headers.length - 1 ? "th-center" : ""}">${x}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div><div class="atlas-pagination-slot" data-count="${count}"></div></div>`;
}
function roleTone(role) { return role==="Admin"?"purple":role==="Agent"?"amber":role==="Fournisseur"?"blue":"gray"; }
function statusTone(status) {
  if(["Actif","Active","Payé","Terminée","Résolu"].includes(status)) return "green";
  if(["Annulée","Désactivée par l’admin","Expiré"].includes(status)) return "red";
  if(["En attente","Bientôt expiré","Ouvert"].includes(status)) return "amber";
  if(["Confirmée","En cours"].includes(status)) return "blue";
  if(status==="Remboursé") return "purple";
  return "gray";
}

function renderNav() {
  document.querySelector("#main-nav").innerHTML = navGroups.map(group => `<div class="av-nav-group"><p class="av-nav-group__label">${group.label}</p>${group.items.map(([id,ico,label,count]) => `<button class="av-nav-item nav-link ${state.page===id?"active":""}" data-page="${id}" title="${label}">${icon(ico)}<span>${label}</span>${count?`<b class="av-nav-count">${count}</b>`:""}</button>`).join("")}</div>`).join("");
}


function dashboardPage() { return '<div id="stats-module"></div>';
}

let adminUsers = [];

async function usersPage() {
  try {
    adminUsers = await api.get("/api/users");
  } catch (err) {
    adminUsers = [];
    return `${apiErrorBanner(err.message)}<div class="empty-state"><span class="round-icon">${icon("users")}</span><h2>Utilisateurs indisponibles</h2><p>Impossible de charger la liste depuis l’API.</p></div>`;
  }
  const rows = adminUsers
    .map((u) => {
      const label = roleLabel(u.role);
      const search = `${u.fullName} ${u.email} ${label}`.toLowerCase();
      return `<tr data-search="${escapeHtml(search)}" data-role="${escapeHtml(label)}" data-status="${u.archived ? "archived" : "active"}"><td><div class="identity"><span class="avatar small">${escapeHtml(initialsFromName(u.fullName))}</span><div><strong>${escapeHtml(u.fullName)}</strong><span>${escapeHtml(u.email)}</span></div></div></td><td>${badge(label, roleTone(label))}</td><td>${u.archived ? badge("Archivé", "gray") : badge("Actif", "green")}</td><td class="table-actions-cell"><div class="row-actions-group">${u.archived
        ? `<button type="button" class="action-btn action-view" data-user-restore="${u.id}" title="Restaurer" aria-label="Restaurer">${icon("archive-restore")}</button><button type="button" class="action-btn action-delete" data-user-delete="${u.id}" title="Supprimer définitivement" aria-label="Supprimer définitivement">${icon("trash-2")}</button>`
        : `<button type="button" class="action-btn action-edit" data-user-edit="${u.id}" title="Modifier" aria-label="Modifier">${icon("pencil")}</button><button type="button" class="action-btn action-delete" data-user-archive="${u.id}" title="Archiver" aria-label="Archiver">${icon("archive")}</button>`}</div></td></tr>`;
    })
    .join("");
  return `<div class="page-actions"><p>Gérez les accès et les rôles des utilisateurs de la plateforme.</p>${button("Créer un compte","plus","primary",'data-modal="create-user"')}</div>${filters("Nom ou email...",[["Tous les rôles","Client","Fournisseur","Agent","Administrateur"],["Utilisateurs actifs","Utilisateurs archivés","Tous les statuts"]])}${table(["Utilisateur","Rôle","Statut",""], rows, "")}`;
}
let adminPromos = [];

const promoStatusLabel = (p) => (!p.active ? "Désactivé" : p.expired ? "Expiré" : "Actif");
const promoTypeLabel = (p) => (p.discountType === "PERCENTAGE" ? "Pourcentage" : "Montant fixe");
const promoValueLabel = (p) => (p.discountType === "PERCENTAGE" ? `−${Number(p.value)} %` : `−${Number(p.value).toLocaleString("fr-FR")} MAD`);
const promoExpiryLabel = (p) => (p.expiryDate ? new Date(`${p.expiryDate}T00:00:00`).toLocaleDateString("fr-FR") : "Sans limite");

async function promosPage() {
  try {
    adminPromos = await api.get("/api/promo-codes");
  } catch (err) {
    adminPromos = [];
    return `${apiErrorBanner(err.message)}<div class="empty-state"><span class="round-icon">${icon("tags")}</span><h2>Codes promo indisponibles</h2><p>Impossible de charger la liste depuis l’API.</p></div>`;
  }
  const rows = adminPromos.map((p) => {
    const status = promoStatusLabel(p);
    const search = `${p.code} ${promoTypeLabel(p)} ${status}`.toLowerCase();
    return `<tr data-search="${escapeHtml(search)}" data-promo-status="${status}" data-promo-type="${promoTypeLabel(p)}"><td><span class="code">${escapeHtml(p.code)}</span> <button class="row-action inline-flex" data-copy="${escapeHtml(p.code)}" aria-label="Copier le code">${icon("copy")}</button></td><td>${promoTypeLabel(p)}</td><td><strong>${promoValueLabel(p)}</strong></td><td>${promoExpiryLabel(p)}</td><td>${badge(status, statusTone(status))}</td><td><button type="button" class="toggle ${p.active ? "active" : ""}" data-toggle-promo="${p.id}" aria-label="Activer ou désactiver le code"><span></span></button></td><td class="table-actions-cell"><div class="row-actions-group"><button type="button" class="action-btn action-edit" data-promo-edit="${p.id}" title="Modifier" aria-label="Modifier">${icon("pencil")}</button><button type="button" class="action-btn action-delete" data-promo-delete="${p.id}" title="Supprimer" aria-label="Supprimer">${icon("trash-2")}</button></div></td></tr>`;
  }).join("");
  const empty = adminPromos.length ? "" : `<div class="empty-state"><span class="round-icon">${icon("tags")}</span><h2>Aucun code promo</h2><p>Créez votre premier code pour lancer une campagne.</p></div>`;
  return `<div class="page-actions"><p>Créez et gérez les codes promo appliqués au panier des clients.</p>${button("Nouveau code", "plus", "primary", 'data-modal="create-promo"')}</div>${filters("Rechercher par code...", [["Tous les statuts", "Actif", "Expiré", "Désactivé"], ["Tous les types", "Pourcentage", "Montant fixe"]])}${adminPromos.length ? table(["Code", "Type", "Valeur", "Expiration", "Statut", "Actif", ""], rows, "") : empty}`;
}
function offerMoney(value) { return new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(Number(value || 0)); }
function offerDate(value) { return value ? new Intl.DateTimeFormat("fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—"; }
function offerMeta(type) { return offerTypes[type] || [type || "Offre", "briefcase-business"]; }
function offerImage(path) {
  if (!path) return "../images/favicon.png";
  try { const url = new URL(path, location.href); if (["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.startsWith("/images/")) return `../images/${url.pathname.slice(8)}`; } catch (_) { /* chemin relatif */ }
  return path;
}
/** Capacité lisible selon le type : véhicules, départs, places ou chambres. */
function offerCapacity(o) {
  const now = new Date(), plural = (n, w, p = w + "s") => `${n} ${n > 1 ? p : w}`;
  const future = (o.availabilities || []).filter(p => new Date(p.endAt) > now);
  if (o.type === "CAR" || o.type === "TAXI_TRANSFER") return plural(Number(o.fleetSize || 0), "véhicule");
  if (o.type === "EXCURSION") { const d = future.filter(p => new Date(p.startAt) > now); return `${plural(d.length, "départ")} · ${plural(d.reduce((s, p) => s + Number(p.capacity || 0), 0), "place")}`; }
  if (o.type === "FLIGHT") return plural(Number(o.availableCapacity ?? future.reduce((s, p) => s + Number(p.capacity || 0), 0)), "place");
  if (o.type === "HOTEL" && o.roomTypes?.length) return `${plural(o.roomTypes.length, "type")} · ${plural(o.roomTypes.reduce((s, r) => s + Number(r.totalRooms || 0), 0), "chambre")}`;
  return plural(future.length, "période");
}
async function offersPage() {
  try { adminOffers = await api.get("/api/offers"); }
  catch (err) { adminOffers = []; return `${apiErrorBanner(err.message)}<div class="empty-state"><span class="round-icon">${icon("briefcase-business")}</span><h2>Offres indisponibles</h2><p>Vérifiez le backend et votre session administrateur.</p>${button("Réessayer", "refresh-cw", "primary", 'data-action="refresh-offers"')}</div>`; }
  const active = adminOffers.filter(o => o.active).length, inactive = adminOffers.length - active;
  const withoutAvailability = adminOffers.filter(o => !o.availabilities?.some(p => new Date(p.endAt) > new Date())).length;
  const suppliers = [...new Set(adminOffers.map(o => o.supplierName).filter(Boolean))].sort((a,b) => a.localeCompare(b, "fr"));
  const rows = adminOffers.map(o => {
    const [label, ico] = offerMeta(o.type), hasFuture = o.availabilities?.some(p => new Date(p.endAt) > new Date()), status = !o.active ? "Désactivée" : hasFuture ? "Disponible" : "Sans disponibilité";
    const search = `${o.title} ${label} ${o.supplierName} ${o.cityName} ${status}`.toLowerCase();
    return `<tr data-search="${escapeHtml(search)}" data-offer-type="${escapeHtml(label)}" data-offer-supplier="${escapeHtml(o.supplierName)}" data-offer-status="${status}"><td><div class="offer-cell"><img src="${escapeHtml(offerImage(o.images?.[0]))}" alt=""><div><strong>${escapeHtml(o.title)}</strong><span>#${o.id} · ${escapeHtml(o.cityName || "Ville non renseignée")}</span></div></div></td><td>${badge(label,"blue")}</td><td>${escapeHtml(o.supplierName || "—")}</td><td><strong>${offerMoney(o.basePrice)}</strong></td><td>${escapeHtml(offerCapacity(o))}</td><td>${badge(status, !o.active ? "red" : hasFuture ? "green" : "amber")}</td><td class="table-actions-cell"><div class="row-actions-group"><button class="action-btn action-view" data-offer-view="${o.id}" title="Voir le détail">${icon("eye")}</button><button class="action-btn ${o.active ? "action-delete" : "action-edit"}" data-offer-moderate="${o.id}" title="${o.active ? "Désactiver" : "Réactiver"}">${icon(o.active ? "circle-pause" : "circle-play")}</button></div></td></tr>`;
  }).join("");
  const kpis = `<div class="offer-kpis"><div class="offer-kpi"><span>${icon("briefcase-business")}</span><div><small>Total</small><strong>${adminOffers.length}</strong></div></div><div class="offer-kpi success"><span>${icon("circle-check")}</span><div><small>Actives</small><strong>${active}</strong></div></div><div class="offer-kpi danger"><span>${icon("circle-pause")}</span><div><small>Désactivées</small><strong>${inactive}</strong></div></div><div class="offer-kpi warning"><span>${icon("calendar-x")}</span><div><small>Sans disponibilité</small><strong>${withoutAvailability}</strong></div></div></div>`;
  const filterHtml = filters("Titre, ville ou fournisseur...", [["Tous les types", ...Object.values(offerTypes).map(x=>x[0])], ["Tous les fournisseurs", ...suppliers], ["Tous les statuts", "Disponibles", "Désactivées", "Sans disponibilité"]]);
  const content = adminOffers.length ? table(["Offre","Type","Fournisseur","Prix de base","Capacité","Statut","Actions"], rows, "") : `<div class="empty-state card"><span class="round-icon">${icon("package-open")}</span><h2>Aucune offre</h2><p>Les offres créées par les fournisseurs apparaîtront ici.</p></div>`;
  return `<div class="page-actions"><p>Consultez et modérez toutes les offres publiées par les fournisseurs.</p>${button("Actualiser", "refresh-cw", "secondary", 'data-action="refresh-offers"')}</div>${kpis}${filterHtml}${content}`;
}
let adminBundles = [];
const bundleStatus = (b) => b.active === false ? "Retiré" : !b.stock ? "Complet" : "En vente";
async function bundlesPage() {
  try { const r = await api.get("/api/bundles?size=200"); adminBundles = Array.isArray(r) ? r : (r.content || []); }
  catch (err) { adminBundles = []; return `${apiErrorBanner(err.message)}<div class="empty-state"><span class="round-icon">${icon("gift")}</span><h2>Packs indisponibles</h2><p>Impossible de charger les packs depuis l’API.</p>${button("Réessayer", "refresh-cw", "primary", 'data-action="refresh-bundles"')}</div>`; }
  const count = (st) => adminBundles.filter(b => bundleStatus(b) === st).length;
  const agents = [...new Set(adminBundles.map(b => b.createdByName).filter(Boolean))].sort((a, c) => a.localeCompare(c, "fr"));
  const rows = adminBundles.map(b => {
    const status = bundleStatus(b), tone = status === "En vente" ? "green" : status === "Complet" ? "amber" : "red";
    const parts = (b.offers || []).map(o => `<li>${icon(o.type === "FLIGHT" ? "plane" : "compass")} ${escapeHtml(o.title)}${o.active === false ? " " + badge("offre désactivée", "red") : ""}</li>`).join("");
    const search = `${b.title} ${b.createdByName || ""} ${(b.cities || []).join(" ")} ${(b.offers || []).map(o => o.title).join(" ")}`.toLowerCase();
    return `<tr data-search="${escapeHtml(search)}" data-bundle-status="${status}" data-bundle-agent="${escapeHtml(b.createdByName || "")}"><td><div class="offer-cell"><img src="${escapeHtml(offerImage((b.offers || []).find(o => o.image)?.image))}" alt=""><div><strong>${escapeHtml(b.title)}</strong><span>#${b.id} · ${escapeHtml((b.cities || []).join(" · ") || "—")}</span></div></div></td>
      <td>${escapeHtml(b.createdByName || "—")}</td><td><ul class="bundle-parts">${parts}</ul></td><td><strong>${b.discountPercentage ? "−" + Number(b.discountPercentage) + " %" : "—"}</strong></td>
      <td><div class="bundle-price">${b.discountPercentage ? `<s>${offerMoney(b.sumPrice)}</s>` : ""}<strong>${offerMoney(b.finalPrice)}</strong></div></td><td>${Number(b.stock || 0)}</td>
      <td>${badge(status, tone)}${b.active === false && b.moderationReason ? `<small class="bundle-reason" title="${escapeHtml(b.moderationReason)}">${escapeHtml(b.moderationReason)}</small>` : ""}</td>
      <td class="table-actions-cell"><div class="row-actions-group"><a class="action-btn action-view" href="../offre.html?pack=${b.id}" target="_blank" rel="noopener" title="Voir la fiche publique" aria-label="Voir la fiche publique">${icon("eye")}</a><button type="button" class="action-btn ${b.active === false ? "action-edit" : "action-delete"}" data-bundle-moderate="${b.id}" title="${b.active === false ? "Remettre en vente" : "Retirer de la vente"}" aria-label="${b.active === false ? "Remettre en vente" : "Retirer de la vente"}">${icon(b.active === false ? "circle-play" : "circle-pause")}</button><button type="button" class="action-btn action-delete" data-bundle-remove="${b.id}" title="Supprimer" aria-label="Supprimer">${icon("trash-2")}</button></div></td></tr>`;
  }).join("");
  const kpis = `<div class="offer-kpis"><div class="offer-kpi"><span>${icon("gift")}</span><div><small>Total</small><strong>${adminBundles.length}</strong></div></div><div class="offer-kpi success"><span>${icon("circle-check")}</span><div><small>En vente</small><strong>${count("En vente")}</strong></div></div><div class="offer-kpi warning"><span>${icon("calendar-x")}</span><div><small>Complets</small><strong>${count("Complet")}</strong></div></div><div class="offer-kpi danger"><span>${icon("circle-pause")}</span><div><small>Retirés</small><strong>${count("Retiré")}</strong></div></div></div>`;
  const content = adminBundles.length ? table(["Pack", "Agent", "Prestations", "Remise", "Prix adulte", "Places", "Statut", "Actions"], rows, "")
    : `<div class="empty-state card"><span class="round-icon">${icon("gift")}</span><h2>Aucun pack</h2><p>Les packs créés par les agents apparaîtront ici.</p></div>`;
  return `<div class="page-actions"><p>Supervisez les packs créés par les agents. La remise d’un pack est prise en charge par Atlas Voyage : chaque fournisseur reçoit son prix habituel.</p>${button("Actualiser", "refresh-cw", "secondary", 'data-action="refresh-bundles"')}</div>${kpis}${filters("Titre, agent, ville ou prestation...", [["Tous les statuts", "En vente", "Complet", "Retiré"], ["Tous les agents", ...agents]])}${content}`;
}

function openBundleModeration(b) {
  if (!b) return;
  const activate = b.active === false;
  const pills = ["Remise trop élevée", "Prestation indisponible", "Prix incohérent", "Contenu à revoir"];
  document.querySelector("#modal-root").innerHTML = `<div class="modal-backdrop"><div class="modal"><header class="modal-header"><span class="modal-symbol ${activate ? "" : "danger"}">${icon(activate ? "circle-play" : "triangle-alert")}</span><div><h2>${activate ? "Remettre en vente" : "Retirer de la vente"}</h2><p>${escapeHtml(b.title)} · ${escapeHtml(b.createdByName || "Agent")}</p></div><button data-close-modal>${icon("x")}</button></header>
    <div class="modal-body">${activate ? "" : `<div class="modal-warning">${icon("triangle-alert")}Le pack disparaîtra du site et ne pourra plus être réservé. Les réservations déjà faites ne sont pas modifiées.</div>`}
    <label class="field">Motif ${activate ? "(facultatif)" : "(obligatoire, transmis à l’agent)"}<textarea id="bundle-moderation-reason" rows="3" maxlength="500" placeholder="${activate ? "Ex. : remise corrigée" : "Expliquez à l’agent pourquoi le pack est retiré"}"></textarea></label>
    ${activate ? "" : `<div class="reason-pills">${pills.map(p => `<button type="button">${p}</button>`).join("")}</div>`}</div>
    <footer class="modal-actions">${button("Annuler", "", "ghost", "data-close-modal")}${button(activate ? "Remettre en vente" : "Retirer le pack", activate ? "circle-play" : "circle-pause", activate ? "primary" : "danger", "data-confirm-bundle-moderation")}</footer></div></div>`;
  lucide.createIcons();
  document.querySelectorAll("[data-close-modal]").forEach(x => x.addEventListener("click", closeModal));
  document.querySelector(".modal-backdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeModal(); });
  document.querySelectorAll(".reason-pills button").forEach(x => x.addEventListener("click", () => { document.querySelector("#bundle-moderation-reason").value = x.textContent; }));
  document.querySelector("[data-confirm-bundle-moderation]").addEventListener("click", async (event) => {
    const reason = document.querySelector("#bundle-moderation-reason").value.trim();
    if (!activate && !reason) { showToast("Motif requis", "Indiquez pourquoi ce pack est retiré de la vente."); return; }
    event.currentTarget.disabled = true;
    try { await api.post(`/api/bundles/${b.id}/moderation`, { active: activate, reason: reason || null }); }
    catch (err) { event.currentTarget.disabled = false; showToast("Action impossible", err.message); return; }
    closeModal(); showToast(activate ? "Pack remis en vente" : "Pack retiré", `« ${b.title} » a été mis à jour. L’agent est prévenu.`); renderPage("bundles");
  });
}

function bookingsPage() { return '<div class="page-actions"><p>Toutes les réservations des clients, tous fournisseurs confondus.</p></div><div id="booking-module" class="embedded-module"></div>';
}
function ticketsPage() { return '<div id="tickets-module"></div>'; }
function auditPage() { return '<div id="audit-module"></div>'; }
function settingsPage() { return '<div id="settings-module"></div>'; }
function notificationsPage() { return '<div id="notification-module" class="embedded-module"></div>'; }
function profilePage() { return '<div id="profile-module" class="embedded-module"></div>'; }

const renderers={dashboard:dashboardPage,users:usersPage,promos:promosPage,offers:offersPage,bundles:bundlesPage,bookings:bookingsPage,payments:()=>'<div id="payment-module"></div>',tickets:ticketsPage,audit:auditPage,settings:settingsPage,notifications:notificationsPage,profile:profilePage};

async function renderPage(page) {
  StatsUI.dispose(); AccountUI.dispose();
  if (!pages[page]) page = "dashboard";
  state.page = page;
  const params = new URLSearchParams(window.location.search);
  params.set("page", page);
  window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  const titleEl = document.querySelector("#page-title");
  if (titleEl) titleEl.textContent = pages[page];
  const breadcrumbEl = document.querySelector("#breadcrumb-page");
  if (breadcrumbEl) breadcrumbEl.textContent = pages[page];
  const pageHeader = document.querySelector("#page-header");
  if (pageHeader) pageHeader.innerHTML = page === "dashboard" ? "" : `<h1 class="page-title">${pages[page]}</h1>`;
  const container = document.querySelector("#page-content") || document.querySelector("#page-body");
  if (container) container.innerHTML = `<div class="card" style="padding:18px;color:var(--muted)">Chargement…</div>`;
  const renderer = renderers[page] || dashboardPage;
  const html = await renderer();
  if (container) container.innerHTML = html;
  if (page === "bookings") BookingsUI.list(document.getElementById("booking-module"), "ADMIN");
  if (page === "dashboard") StatsUI.mount(document.getElementById("stats-module"), "ADMIN");
  if (page === "payments") PaymentsUI.list(document.getElementById("payment-module"), "ADMIN");
  if (page === "notifications") NotificationsUI.page(document.getElementById("notification-module"));
  if (page === "tickets") TicketsUI.admin(document.getElementById("tickets-module"));
  if (page === "profile") AccountUI.mount(document.getElementById("profile-module"),"ADMIN");
  if (page === "audit") initAudit(document.getElementById("audit-module"));
  if (page === "settings") initSettings(document.getElementById("settings-module"));
  renderNav();
  closePopovers();
  bindDynamicEvents();
  lucide.createIcons();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function bindDynamicEvents() {
  document.querySelectorAll(".nav-link").forEach((el) => {
    if (!el.dataset.page) return;
    el.addEventListener("click", (e) => {
      e.preventDefault();
      renderPage(el.dataset.page);
    });
  });


  document.querySelectorAll("[data-user-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const user = adminUsers.find((x) => String(x.id) === btn.dataset.userEdit);
      if (user) openModal("edit-user", user);
    });
  });

  const bindUserAction = (attr, ask, run, successTitle, successText, errorTitle) => {
    document.querySelectorAll(`[${attr}]`).forEach((btn) => {
      btn.addEventListener("click", () => {
        const user = adminUsers.find((x) => String(x.id) === btn.getAttribute(attr));
        if (!user) return;
        const execute = async () => {
          try {
            await run(user);
            showToast(successTitle, successText(escapeHtml(user.fullName)));
          } catch (e) {
            showToast(errorTitle, escapeHtml(e.message));
          }
          renderPage("users");
        };
        if (ask) {
          confirmModal({ ...ask, message: ask.message(escapeHtml(user.fullName)), onConfirm: execute });
        } else {
          execute();
        }
      });
    });
  };
  // Avant d'archiver : afficher l'impact (réservations actives, offres, tickets) pour éviter un archivage aveugle.
  document.querySelectorAll("[data-user-archive]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const user = adminUsers.find((x) => String(x.id) === btn.getAttribute("data-user-archive"));
      if (!user) return;
      let impact = null;
      try { impact = await api.get(`/api/users/${user.id}/suspension-impact`); } catch { /* on continue sans aperçu */ }
      const line = (label, count) => `<li>${icon(count > 0 ? "triangle-alert" : "check")} <strong>${count}</strong> ${label}</li>`;
      const bullets = impact ? `<ul class="action-impact" style="margin:8px 0 0;padding-left:16px;line-height:1.6">
          ${line("réservation(s) active(s) en tant que client", impact.bookingsAsClient)}
          ${line("réservation(s) active(s) reçue(s) en tant que fournisseur", impact.bookingsAsSupplier)}
          ${line("offre(s) active(s) — seront retirées de la vente", impact.activeOffers)}
          ${line("ticket(s) de support ouvert(s)", impact.openTickets)}
        </ul><p style="margin:8px 0 0;color:var(--muted);font-size:12px">Les réservations déjà confirmées ne sont pas annulées. Le compte peut être restauré à tout moment.</p>` : "";
      const message = `Le compte de « ${escapeHtml(user.fullName)} » sera masqué de la liste et ne pourra plus se connecter.${bullets}`;
      confirmModal({
        title: "Archiver l’utilisateur",
        message,
        label: "Archiver",
        icon: "archive",
        onConfirm: async () => {
          try {
            await api.post(`/api/users/${user.id}/archive`);
            showToast("Utilisateur archivé", `Le compte de « ${escapeHtml(user.fullName)} » a été archivé.`);
          } catch (e) {
            showToast("Archivage impossible", escapeHtml(e.message));
          }
          renderPage("users");
        }
      });
    });
  });
  bindUserAction("data-user-restore", null,
    (u) => api.post(`/api/users/${u.id}/restore`), "Utilisateur restauré", (n) => `Le compte de « ${n} » est de nouveau actif.`, "Restauration impossible");
  bindUserAction("data-user-delete",
    { title: "Supprimer définitivement", message: (n) => `Le compte de « ${n} » sera supprimé définitivement. Cette action est irréversible.`, label: "Supprimer", icon: "trash-2", danger: true },
    (u) => api.delete(`/api/users/${u.id}`), "Utilisateur supprimé", (n) => `Le compte de « ${n} » a été supprimé définitivement.`, "Suppression impossible");

  document.querySelectorAll("[data-modal]").forEach(el=>el.addEventListener("click",()=>openModal(el.dataset.modal)));
  document.querySelectorAll("[data-promo-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const promo = adminPromos.find((x) => String(x.id) === btn.dataset.promoEdit);
      if (promo) openModal("edit-promo", promo);
    });
  });

  document.querySelectorAll("[data-toggle-promo]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const promo = adminPromos.find((x) => String(x.id) === btn.dataset.togglePromo);
      if (!promo) return;
      try {
        await api.put(`/api/promo-codes/${promo.id}`, promoPayload(promo, { active: !promo.active }));
        showToast(promo.active ? "Code désactivé" : "Code activé", `Le code ${escapeHtml(promo.code)} est maintenant ${promo.active ? "désactivé" : "actif"}.`);
      } catch (e) {
        showToast("Modification impossible", escapeHtml(e.message));
      }
      renderPage("promos");
    });
  });

  document.querySelectorAll("[data-promo-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const promo = adminPromos.find((x) => String(x.id) === btn.dataset.promoDelete);
      if (!promo) return;
      confirmModal({
        title: "Supprimer le code promo",
        message: `Le code ${escapeHtml(promo.code)} sera supprimé et retiré des paniers qui l’utilisent. Pour le suspendre seulement, désactivez-le.`,
        label: "Supprimer", icon: "trash-2", danger: true,
        onConfirm: async () => {
          try {
            await api.delete(`/api/promo-codes/${promo.id}`);
            showToast("Code supprimé", `Le code ${escapeHtml(promo.code)} a été supprimé.`);
          } catch (e) {
            showToast("Suppression impossible", escapeHtml(e.message));
          }
          renderPage("promos");
        },
      });
    });
  });


  const searchInput = document.querySelector(".table-search");
  const filterSelects = document.querySelectorAll(".filters select");
  const filterReset = document.querySelector(".filters .reset");

  let currentPage = 1;
  let pageSize = 10;

  function updateTableDisplay() {
    const q = searchInput ? searchInput.value.toLowerCase().trim() : "";
    const isUsersPage = state.page === "users";
    const isPromosPage = state.page === "promos";
    const isOffersPage = state.page === "offers";
    const isBundlesPage = state.page === "bundles";
    const bundleStatusFilter = isBundlesPage && filterSelects[0] ? filterSelects[0].value : "Tous les statuts";
    const bundleAgent = isBundlesPage && filterSelects[1] ? filterSelects[1].value : "Tous les agents";
    const role = isUsersPage && filterSelects[0] ? filterSelects[0].value : "Tous les rôles";
    const status = isUsersPage && filterSelects[1] ? filterSelects[1].value : "Tous les statuts";
    const promoStatus = isPromosPage && filterSelects[0] ? filterSelects[0].value : "Tous les statuts";
    const promoType = isPromosPage && filterSelects[1] ? filterSelects[1].value : "Tous les types";
    const offerType = isOffersPage && filterSelects[0] ? filterSelects[0].value : "Tous les types";
    const offerSupplier = isOffersPage && filterSelects[1] ? filterSelects[1].value : "Tous les fournisseurs";
    const offerStatus = isOffersPage && filterSelects[2] ? filterSelects[2].value : "Tous les statuts";

    const allRows = Array.from(document.querySelectorAll("tbody tr"));
    if (!allRows.length) return;

    // 1. Filtrer les lignes selon les critères
    const matchedRows = [];
    allRows.forEach((row) => {
      const rowSearch = (row.dataset.search || "").toLowerCase();

      const matchQ = !q || rowSearch.includes(q);
      const matchRole = role === "Tous les rôles" || (row.dataset.role || "") === role;
      const rowStatus = row.dataset.status || "";
      const matchStatus = status === "Tous les statuts" || (status === "Utilisateurs actifs" ? rowStatus === "active" : rowStatus === "archived");

      const matchPromo = (promoStatus === "Tous les statuts" || row.dataset.promoStatus === promoStatus)
        && (promoType === "Tous les types" || row.dataset.promoType === promoType);
      const rowOfferStatus = row.dataset.offerStatus || "";
      const matchOfferStatus = offerStatus === "Tous les statuts"
        || (offerStatus === "Disponibles" && rowOfferStatus === "Disponible")
        || (offerStatus === "Désactivées" && rowOfferStatus === "Désactivée")
        || (offerStatus === "Sans disponibilité" && rowOfferStatus === "Sans disponibilité");
      const matchOffer = (offerType === "Tous les types" || row.dataset.offerType === offerType)
        && (offerSupplier === "Tous les fournisseurs" || row.dataset.offerSupplier === offerSupplier)
        && matchOfferStatus;

      const matchBundle = (bundleStatusFilter === "Tous les statuts" || row.dataset.bundleStatus === bundleStatusFilter)
        && (bundleAgent === "Tous les agents" || row.dataset.bundleAgent === bundleAgent);
      if (matchQ && matchRole && matchStatus && matchPromo && matchOffer && matchBundle) {
        matchedRows.push(row);
      } else {
        row.classList.add("hidden");
      }
    });

    // 2. Calcul des pages
    const total = matchedRows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    // 3. Afficher uniquement les éléments de la page active
    matchedRows.forEach((row, idx) => {
      const onCurrentPage = idx >= (currentPage - 1) * pageSize && idx < currentPage * pageSize;
      row.classList.toggle("hidden", !onCurrentPage);
    });

    // 4. Pied de tableau commun à toute l'application (js/shared/pagination.js)
    const slot = document.querySelector(".atlas-pagination-slot");
    if (slot) {
      slot.innerHTML = AtlasTablePagination.render({ page: currentPage - 1, totalPages, totalElements: total, size: pageSize });
      AtlasTablePagination.bind(slot, {
        onPage: (page) => { if (page >= 0 && page < totalPages) { currentPage = page + 1; updateTableDisplay(); } },
        onSize: (size) => { pageSize = size; currentPage = 1; updateTableDisplay(); },
      });
    }
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      currentPage = 1;
      updateTableDisplay();
    });
  }
  filterSelects.forEach((sel) => {
    sel.addEventListener("change", () => {
      currentPage = 1;
      updateTableDisplay();
    });
  });
  if (filterReset) {
    filterReset.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      filterSelects.forEach((sel) => (sel.selectedIndex = 0));
      currentPage = 1;
      updateTableDisplay();
    });
  }

  updateTableDisplay();

  document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{ await navigator.clipboard?.writeText(btn.dataset.copy); showToast("Code copié",`${btn.dataset.copy} est dans le presse-papiers.`); }));
  document.querySelectorAll('[data-action="refresh"]').forEach(b=>b.addEventListener("click",()=>showToast("Données actualisées","Les indicateurs sont à jour.")));
  document.querySelectorAll('[data-action="refresh-offers"]').forEach(b=>b.addEventListener("click",()=>renderPage("offers")));
  document.querySelectorAll("[data-offer-view]").forEach(b=>b.addEventListener("click",()=>openOfferDetail(adminOffers.find(o=>String(o.id)===b.dataset.offerView))));
  document.querySelectorAll("[data-action='refresh-bundles'],[data-action=\"refresh-bundles\"]").forEach(b=>b.addEventListener("click",()=>renderPage("bundles")));
  document.querySelectorAll("[data-bundle-moderate]").forEach(b=>b.addEventListener("click",()=>openBundleModeration(adminBundles.find(x=>String(x.id)===b.dataset.bundleModerate))));
  document.querySelectorAll("[data-bundle-remove]").forEach(btn=>btn.addEventListener("click",()=>{
    const b=adminBundles.find(x=>String(x.id)===btn.dataset.bundleRemove); if(!b) return;
    confirmModal({ title:"Supprimer ce pack ?", message:`« ${escapeHtml(b.title)} » sera supprimé définitivement. Un pack déjà réservé ne peut pas être supprimé : retirez-le plutôt de la vente.`, label:"Supprimer", icon:"trash-2", danger:true,
      onConfirm: async ()=>{ try { await api.delete(`/api/bundles/${b.id}`); showToast("Pack supprimé", `« ${b.title} » a été supprimé.`); renderPage("bundles"); } catch(err) { showToast("Suppression impossible", err.message); } } });
  }));
  document.querySelectorAll("[data-offer-moderate]").forEach(b=>b.addEventListener("click",()=>openOfferModeration(adminOffers.find(o=>String(o.id)===b.dataset.offerModerate))));
}

function confirmModal({ title, message, label, icon: iconName = "triangle-alert", danger = false, onConfirm }) {
  document.querySelector("#modal-root").innerHTML = `<div class="modal-backdrop"><div class="modal"><header class="modal-header"><span class="modal-symbol ${danger ? "danger" : ""}">${icon(iconName)}</span><div><h2>${title}</h2><p>${message}</p></div><button data-close-modal>${icon("x")}</button></header><footer class="modal-actions">${button("Annuler", "", "ghost", "data-close-modal")}${button(label, "", danger ? "danger" : "primary", "data-confirm-modal")}</footer></div></div>`;
  lucide.createIcons();
  document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeModal));
  document.querySelector(".modal-backdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeModal(); });
  document.querySelector("[data-confirm-modal]").addEventListener("click", () => { closeModal(); onConfirm(); });
}

function userFormBody(user = null) {
  const roles = [["CLIENT", "Client"], ["SUPPLIER", "Fournisseur"], ["AGENT", "Agent"], ["ADMIN", "Administrateur"]];
  const options = roles.map(([value, label]) => `<option value="${value}" ${user?.role === value ? "selected" : ""}>${label}</option>`).join("");
  const categories = Object.entries(offerTypes).map(([value,[label]])=>`<option value="${value}" ${user?.supplierCategory===value?"selected":""}>${label}</option>`).join("");
  // En modification : l'e-mail et le mot de passe appartiennent à l'utilisateur et ne sont plus modifiables par l'administrateur.
  // Un bouton déclenche l'envoi d'un lien de réinitialisation ; l'e-mail reste en lecture seule (le changement passe par la personne elle-même).
  const emailField = user
    ? `<label class="field full">Email<input id="user-email" type="email" value="${escapeHtml(user.email)}" disabled readonly><small>L’e-mail ne peut être changé que par la personne depuis son profil.</small></label>`
    : `<label class="field full">Email<input id="user-email" type="email" placeholder="nom@exemple.ma" maxlength="180" value=""></label>`;
  const passwordField = user
    ? `<label class="field">Mot de passe<button type="button" id="user-password-reset" data-password-reset="${user.id}" class="button button-outline" style="justify-content:center">${icon("mail")} Envoyer un lien de réinitialisation</button><small>L’administrateur ne voit jamais le mot de passe. L’utilisateur reçoit un lien à usage unique.</small></label>`
    : `<label class="field">Mot de passe<input id="user-password" type="password" autocomplete="new-password" maxlength="100" placeholder="Mot de passe"><small>12 caractères minimum, majuscule, minuscule, chiffre et symbole ; 72 octets maximum, sans l’e-mail.</small></label>`;
  return `<div class="form-grid"><label class="field full">Nom complet<input id="user-fullname" placeholder="Prénom Nom" maxlength="120" value="${user ? escapeHtml(user.fullName) : ""}"></label>${emailField}<label class="field">Rôle<select id="user-role">${options}</select></label>${passwordField}<label class="field full" id="supplier-category-wrap" style="display:${user?.role==="SUPPLIER"?"flex":"none"}">Spécialité du fournisseur<select id="user-supplier-category"><option value="">Sélectionner une activité</option>${categories}</select><small>Ce compte pourra créer uniquement ce type d’offre.</small></label></div>`;
}

/** Corps de requête de l'API à partir d'un code existant, avec les champs à remplacer. */
function promoPayload(promo, overrides = {}) {
  return { code: promo.code, discountType: promo.discountType, value: promo.value, expiryDate: promo.expiryDate, active: promo.active, ...overrides };
}

const OFFER_LABELS_ADMIN = {
  cabin: { ECONOMY: "Économique", PREMIUM_ECONOMY: "Économique premium", BUSINESS: "Affaires", FIRST: "Première classe" },
  carCategory: { CITADINE: "Citadine", COMPACTE: "Compacte", BERLINE: "Berline", SUV: "SUV", "4X4": "4x4", MONOSPACE: "Monospace", UTILITAIRE: "Utilitaire", LUXE: "Luxe" },
  fuel: { ESSENCE: "Essence", DIESEL: "Diesel", HYBRIDE: "Hybride", ELECTRIQUE: "Électrique" },
  difficulty: { FACILE: "Facile", MODERE: "Modérée", DIFFICILE: "Difficile" },
};
function offerSpecificDetails(o) {
  const L = OFFER_LABELS_ADMIN, yes = (v) => v ? "Oui" : "Non", mad = (v) => v == null || v === "" ? null : offerMoney(v);
  const minutes = (m) => m == null || m === "" ? null : Number(m) >= 60 ? `${Math.floor(m / 60)} h${Number(m) % 60 ? " " + (Number(m) % 60) + " min" : ""}` : `${m} min`;
  const list = (v) => Array.isArray(v) ? v.join(" · ") : v;
  const amenities = (codes, map) => (codes || []).map(c => (map && map[c]) || c).join(" · ");
  const catalog = window.AtlasCatalog || {};
  const values = o.type === "HOTEL" ? [["Étoiles", o.stars ? `${o.stars}/5` : null], ["Adresse", o.address], ["Arrivée", o.checkInTime ? "à partir de " + String(o.checkInTime).slice(0, 5) : null], ["Départ", o.checkOutTime ? "avant " + String(o.checkOutTime).slice(0, 5) : null],
      ["Types de chambre", (o.roomTypes || []).map(r => `${r.name} (${r.totalRooms} ch. · ${offerMoney(r.pricePerNight)}/nuit)`).join(" · ")], ["Équipements", amenities(o.hotelAmenities, catalog.HOTEL_AMENITIES)], ["Annulation", o.cancellationPolicy], ["Enfants", o.childPolicy]]
    : o.type === "FLIGHT" ? [["Compagnie", o.airline], ["Vol", o.flightNumber], ["Trajet", `${o.departureAirport || "—"} → ${o.arrivalAirport || "—"}`], ["Type", o.roundTrip ? "Aller-retour" : "Aller simple"], ["Classe", L.cabin[o.cabinClass] || o.cabinClass], ["Départ aller", offerDate(o.departureDateTime)], ...(o.roundTrip ? [["Départ retour", offerDate(o.returnDepartureDateTime)]] : []),
      ["Escales", o.stops == null ? null : Number(o.stops) === 0 ? "Vol direct" : o.stops], ["Bagages", o.baggageAllowance], ["Prix enfant", mad(o.childPrice)], ["Prix bébé", mad(o.infantPrice)]]
    : o.type === "CAR" ? [["Véhicule", `${o.brand || ""} ${o.model || ""}`.trim()], ["Catégorie", L.carCategory[o.category] || o.category], ["Carburant", L.fuel[o.fuelType] || o.fuelType], ["Transmission", o.transmission], ["Places", o.seats], ["Portes", o.doors], ["Bagages", o.luggage],
      ["Climatisation", o.airConditioning == null ? null : yes(o.airConditioning)], ["Flotte", o.fleetSize ? `${o.fleetSize} véhicule${o.fleetSize > 1 ? "s" : ""}` : null], ["Prise en charge", o.pickupLocation], ["Restitutions autorisées", list(o.dropoffLocations)],
      ["Frais d’aller simple", mad(o.oneWayFee)], ["Kilométrage", o.mileageLimitKm ? `${o.mileageLimitKm} km/jour` : "Illimité"], ["Caution", mad(o.depositAmount)], ["Assurance", o.insurance], ["Durée minimale", o.minimumRentalDays ? `${o.minimumRentalDays} jour${o.minimumRentalDays > 1 ? "s" : ""}` : null]]
    : o.type === "TAXI_TRANSFER" ? [["Départ", o.pickupLocation], ["Arrivée", o.dropoffLocation], ["Véhicule", o.vehicleType], ["Flotte", o.fleetSize ? `${o.fleetSize} véhicule${o.fleetSize > 1 ? "s" : ""}` : null], ["Passagers max.", o.maxPassengers], ["Bagages max.", o.maxLuggage],
      ["Durée du trajet", minutes(o.tripMinutes)], ["Attente incluse", minutes(o.waitingMinutes)], ["Prix aller-retour", mad(o.roundTripPrice)]]
    : [["Durée", o.durationHours ? `${o.durationHours} h` : null], ["Prix enfant", mad(o.childPrice)], ["Point de rendez-vous", o.meetingPoint], ["Langues du guide", o.guideLanguages], ["Difficulté", L.difficulty[o.difficulty] || o.difficulty], ["Participants min.", o.minParticipants],
      ["Guide", o.includesGuide ? "Inclus" : "Non inclus"], ["Transport", o.includesTransport ? "Inclus" : "Non inclus"], ["Inclus", o.includedItems], ["Non inclus", o.excludedItems], ["Itinéraire", o.itinerary]];
  if (o.freeCancellationHours) values.push(["Annulation gratuite", `jusqu’à ${o.freeCancellationHours} h avant`]);
  return values.filter(([,v])=>v !== null && v !== undefined && v !== "").map(([k,v])=>`<div><small>${k}</small><strong>${escapeHtml(v)}</strong></div>`).join("");
}

/** Calendrier de la fiche : uniquement l'avenir ; places pour les départs (excursion) et le vol, simples dates sinon. */
function offerCalendar(o) {
  const now = new Date();
  const excursion = o.type === "EXCURSION", flight = o.type === "FLIGHT";
  let rows = (o.availabilities || []).filter(p => new Date(excursion ? p.startAt : p.endAt) > now);
  if (flight && o.departureDateTime) { const dep = new Date(o.departureDateTime); const own = rows.filter(p => new Date(p.startAt) <= dep && new Date(p.endAt) >= dep); if (own.length) rows = own; }
  rows.sort((x, y) => String(x.startAt).localeCompare(String(y.startAt)));
  const title = excursion ? "Départs à venir" : flight ? "Places du vol" : "Périodes d’ouverture à venir";
  const places = excursion || flight;
  const shown = rows.slice(0, 12).map(p => `<li><strong>${offerDate(p.startAt)}</strong> → <strong>${offerDate(p.endAt)}</strong>${places ? ` · ${p.capacity} place${p.capacity > 1 ? "s" : ""} restante${p.capacity > 1 ? "s" : ""}` : ""}</li>`).join("");
  const empty = excursion ? "Aucun départ à venir" : "Aucune période à venir";
  return `<strong>${title}</strong><ul>${shown || `<li>${empty}</li>`}${rows.length > 12 ? `<li>… et ${rows.length - 12} autre${rows.length - 12 > 1 ? "s" : ""}</li>` : ""}</ul>`;
}

function openOfferDetail(o) {
  if (!o) return;
  const [label] = offerMeta(o.type);
  document.querySelector("#modal-root").innerHTML = `<div class="modal-backdrop"><div class="modal large"><header class="modal-header"><span class="modal-symbol">${icon("briefcase-business")}</span><div><h2>${escapeHtml(o.title)}</h2><p>Offre #${o.id} · ${escapeHtml(label)}</p></div><button data-close-modal>${icon("x")}</button></header><div class="modal-body"><div class="offer-detail-hero"><img src="${escapeHtml(offerImage(o.images?.[0]))}" alt=""><div><div>${badge(o.active ? "Active" : "Désactivée", o.active ? "green" : "red")}</div><h3>${offerMoney(o.basePrice)}</h3><p>${escapeHtml(o.description || "Aucune description fournie.")}</p></div></div><div class="offer-detail-grid"><div><small>Fournisseur</small><strong>${escapeHtml(o.supplierName || "—")}</strong></div><div><small>Ville</small><strong>${escapeHtml(o.cityName || "—")}</strong></div><div><small>Capacité</small><strong>${escapeHtml(offerCapacity(o))}</strong></div><div><small>Paiement à l’arrivée</small><strong>${o.allowsPayOnArrival ? "Autorisé" : "Non autorisé"}</strong></div>${offerSpecificDetails(o)}</div><div class="offer-moderation-note">${offerCalendar(o)}</div>${o.moderatedAt ? `<div class="offer-moderation-note"><strong>Dernière modération</strong><span>${escapeHtml(o.moderatedByName || "Administrateur")} · ${offerDate(o.moderatedAt)}</span><p>${escapeHtml(o.moderationReason || "Aucun motif renseigné")}</p></div>` : ""}</div><footer class="modal-actions">${button("Fermer", "", "ghost", "data-close-modal")}${button(o.active ? "Désactiver" : "Réactiver", o.active ? "circle-pause" : "circle-play", o.active ? "danger" : "primary", `data-detail-moderate="${o.id}"`)}</footer></div></div>`;
  lucide.createIcons();
  document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",closeModal));
  document.querySelector("#user-role")?.addEventListener("change", event => { const wrap=document.querySelector("#supplier-category-wrap"); if(wrap) wrap.style.display=event.target.value==="SUPPLIER"?"flex":"none"; });
  document.querySelector("[data-detail-moderate]")?.addEventListener("click",()=>{ closeModal(); openOfferModeration(o); });
}

function openOfferModeration(o) {
  if (!o) return;
  const activate = !o.active;
  document.querySelector("#modal-root").innerHTML = `<div class="modal-backdrop"><div class="modal"><header class="modal-header"><span class="modal-symbol ${activate ? "" : "danger"}">${icon(activate ? "circle-play" : "triangle-alert")}</span><div><h2>${activate ? "Réactiver" : "Désactiver"} l’offre</h2><p>${escapeHtml(o.title)} · ${escapeHtml(o.supplierName || "Fournisseur")}</p></div><button data-close-modal>${icon("x")}</button></header><div class="modal-body">${activate ? "" : `<div class="modal-warning">${icon("triangle-alert")}L’offre disparaîtra immédiatement du catalogue public et ne pourra plus être ajoutée au panier.</div>`}<label class="field">Motif ${activate ? "de réactivation" : "obligatoire"}<textarea id="offer-moderation-reason" maxlength="1000" placeholder="Expliquez clairement la décision..."></textarea><small>Cette information est conservée dans l’historique de l’offre.</small></label><div class="reason-pills"><button type="button">Contenu inexact</button><button type="button">Prix non conforme</button><button type="button">Signalement client</button><button type="button">Informations corrigées</button></div></div><footer class="modal-actions">${button("Annuler", "", "ghost", "data-close-modal")}${button(activate ? "Réactiver" : "Désactiver", "", activate ? "primary" : "danger", "data-confirm-offer-moderation")}</footer></div></div>`;
  lucide.createIcons();
  document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",closeModal));
  document.querySelectorAll(".reason-pills button").forEach(b=>b.addEventListener("click",()=>{ document.querySelector("#offer-moderation-reason").value=b.textContent; }));
  document.querySelector("[data-confirm-offer-moderation]").addEventListener("click", async (event)=>{
    const reason = document.querySelector("#offer-moderation-reason").value.trim();
    if (!activate && !reason) { showToast("Motif requis", "Indiquez pourquoi cette offre doit être désactivée."); return; }
    event.currentTarget.disabled = true;
    try { await api.post(`/api/offers/${o.id}/moderation`, { active: activate, reason: reason || null }); }
    catch (err) { event.currentTarget.disabled = false; showToast("Modération impossible", err.message); return; }
    closeModal(); showToast(activate ? "Offre réactivée" : "Offre désactivée", `« ${o.title} » a été mise à jour.`); renderPage("offers");
  });
}

function promoFormBody(promo = null) {
  const types = [["PERCENTAGE", "Pourcentage (%)"], ["FIXED", "Montant fixe (MAD)"]];
  const typeOptions = types.map(([value, label]) => `<option value="${value}" ${promo?.discountType === value ? "selected" : ""}>${label}</option>`).join("");
  return `<div class="form-grid"><label class="field full">Code promotionnel<input id="promo-code" placeholder="EX. AUTOMNE25" maxlength="30" autocomplete="off" style="text-transform:uppercase" value="${promo ? escapeHtml(promo.code) : ""}"><small>3 à 30 caractères : lettres, chiffres, tirets ou underscores.</small></label><label class="field">Type de réduction<select id="promo-type">${typeOptions}</select></label><label class="field">Valeur<input id="promo-value" type="number" min="0.01" step="0.01" placeholder="10" value="${promo ? Number(promo.value) : ""}"><small>Pourcentage (max 100) ou montant en MAD.</small></label><label class="field">Date d’expiration<input id="promo-expiry" type="date" value="${promo?.expiryDate || ""}"><small>Laissez vide pour un code sans limite. Valable jusqu’à ce jour inclus.</small></label><label class="field">Statut<select id="promo-active"><option value="true" ${!promo || promo.active ? "selected" : ""}>Actif</option><option value="false" ${promo && !promo.active ? "selected" : ""}>Désactivé</option></select></label></div>`;
}

function openModal(type, extra = null) {
  const userObj = type.includes("user") && extra && typeof extra === "object" ? extra : null;
  const promoObj = type === "edit-promo" && extra && typeof extra === "object" ? extra : null;

  const configs={
    "create-user":{title:"Créer un compte",subtitle:"Ajoutez un membre à la plateforme.",icon:"user-plus",large:true,body:userFormBody(),confirm:"Créer le compte"},
    "edit-user":{title:`Modifier ${userObj ? escapeHtml(userObj.fullName) : "l’utilisateur"}`,subtitle:"Mettez à jour les informations et le rôle du compte.",icon:"pencil",large:true,body:userFormBody(userObj),confirm:"Enregistrer"},    city:{title:"Ajouter une ville",subtitle:"Tapez une ville : le pays, le code pays et les coordonnées se remplissent automatiquement via l’API.",icon:"map-pin",large:true,body:`<div class="form-grid"><label class="field full" style="position:relative;"><div style="display:flex;justify-content:space-between;align-items:center;"><span>Nom de la ville</span><span style="font-size:8px;color:var(--primary-700);font-weight:600;">✨ Recherche & Remplissage auto via API</span></div><div class="city-input-wrap"><input id="modal-city-name" placeholder="Ex. Marrakech, Agadir, Tanger, Paris, Madrid..." autocomplete="off" required><span id="modal-city-api-spinner" class="city-spinner hidden">${icon("loader-2")}</span></div><div id="modal-city-suggestions" class="city-suggestions hidden"></div></label><label class="field"><span>Pays (rempli automatiquement)</span><input id="modal-city-country" placeholder="Rempli via l'API" value="Maroc"></label><label class="field"><span>Code pays ISO-2 (rempli automatiquement)</span><input id="modal-city-code" placeholder="Ex. MA" value="MA" maxlength="4" style="text-transform:uppercase;"></label><label class="field"><span>Aéroport</span><select id="modal-city-airport"><option selected>Oui</option><option>Non</option></select></label><label class="field"><span>Latitude</span><input id="modal-city-lat" type="number" step="any" placeholder="31.6342"></label><label class="field"><span>Longitude</span><input id="modal-city-lng" type="number" step="any" placeholder="-7.9999"></label><div class="map-placeholder full" id="modal-city-geo-preview">${icon("map-pin")}<strong id="modal-city-geo-status">Coordonnées géographiques automatiques</strong><span id="modal-city-geo-desc">Tapez un nom de ville pour auto-compléter le pays, le code et la géolocalisation</span></div></div>`,confirm:"Ajouter la ville",message:"La ville a été ajoutée."},
    "create-promo":{title:"Créer un code promo",subtitle:"Le code s’applique au montant total du panier du client.",icon:"tags",large:true,body:promoFormBody(),confirm:"Créer le code"},
    "edit-promo":{title:`Modifier ${promoObj ? escapeHtml(promoObj.code) : "le code"}`,subtitle:"Mettez à jour la réduction, l’expiration ou le statut.",icon:"pencil",large:true,body:promoFormBody(promoObj),confirm:"Enregistrer"},
    offer:{title:"Désactiver l’offre",subtitle:"Cette action a un impact immédiat.",icon:"triangle-alert",danger:true,body:`<div class="modal-warning">${icon("triangle-alert")}Le fournisseur sera notifié. Les bundles contenant cette offre seront dépubliés automatiquement.</div><label class="field">Motif obligatoire<textarea placeholder="Décrivez précisément le motif..."></textarea></label><div class="reason-pills"><button>Contenu inexact</button><button>Prix abusif</button><button>Signalement client</button><button>Autre</button></div>`,confirm:"Désactiver",message:"L’offre a été désactivée et le fournisseur notifié."},
  };
  const c=configs[type]||actionConfig;
  const actionsHtml = `${button("Annuler", "", "ghost", "data-close-modal")}${button(c.confirm, "", c.danger ? "danger" : "primary", 'data-confirm-modal')}`;
  document.querySelector("#modal-root").innerHTML=`<div class="modal-backdrop"><div class="modal ${c.large?"large":""}"><header class="modal-header"><span class="modal-symbol ${c.danger?"danger":""}">${icon(c.icon)}</span><div><h2>${c.title}</h2><p>${c.subtitle}</p></div><button data-close-modal>${icon("x")}</button></header><div class="modal-body">${c.body}</div><footer class="modal-actions">${actionsHtml}</footer></div></div>`;
  lucide.createIcons();
  
  document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",closeModal));
  
  // Bouton « Envoyer un lien de réinitialisation » (uniquement présent dans le modal d'édition).
  document.querySelector("[data-password-reset]")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget; const uid = btn.getAttribute("data-password-reset");
    btn.disabled = true;
    try {
      const resp = await api.post(`/api/users/${uid}/password-reset`, {});
      showToast("Lien envoyé", resp?.message || "Un lien de réinitialisation a été envoyé.");
    } catch (e) {
      btn.disabled = false;
      showToast("Envoi impossible", escapeHtml(e.message));
    }
  });

  document.querySelector("[data-confirm-modal]").addEventListener("click", async () => {
    if (type === "create-user" || type === "edit-user") {
      const fullName = document.querySelector("#user-fullname").value.trim();
      const role = document.querySelector("#user-role").value;
      const supplierCategory = document.querySelector("#user-supplier-category")?.value || null;
      if (!fullName) {
        showToast("Champs requis", "Le nom complet est obligatoire.");
        return;
      }
      if (role === "SUPPLIER" && !supplierCategory) { showToast("Spécialité requise", "Choisissez l’activité autorisée pour ce fournisseur."); return; }
      let payload;
      if (type === "create-user") {
        const email = document.querySelector("#user-email").value.trim();
        const password = document.querySelector("#user-password").value;
        if (!email) { showToast("Champs requis", "L’e-mail est obligatoire."); return; }
        if (!password || AccountUI.rules(password,email).some(rule=>!rule[0])) {
          showToast("Mot de passe invalide", "Utilisez au moins 12 caractères, une minuscule, une majuscule, un chiffre et un symbole, sans l’e-mail (72 octets maximum).");
          return;
        }
        payload = { fullName, email, role, supplierCategory: role === "SUPPLIER" ? supplierCategory : null, password };
      } else {
        // En modification : e-mail et mot de passe sont exclus — ils restent à la main de l'utilisateur.
        payload = { fullName, email: userObj.email, role, supplierCategory: role === "SUPPLIER" ? supplierCategory : null };
      }
      try {
        if (type === "create-user") {
          await api.post("/api/users", payload);
        } else {
          await api.put(`/api/users/${userObj.id}`, payload);
        }
      } catch (e) {
        showToast("Enregistrement impossible", escapeHtml(e.message));
        return;
      }
      closeModal();
      showToast(type === "create-user" ? "Compte créé" : "Compte modifié", `Le compte de « ${escapeHtml(fullName)} » a été enregistré.`);
      renderPage("users");
      return;
    }

    if (type === "create-promo" || type === "edit-promo") {
      const code = document.querySelector("#promo-code").value.trim().toUpperCase();
      const value = document.querySelector("#promo-value").value;
      if (!code || !value) {
        showToast("Champs requis", "Le code et la valeur sont obligatoires.");
        return;
      }
      const payload = {
        code,
        discountType: document.querySelector("#promo-type").value,
        value: Number(value),
        expiryDate: document.querySelector("#promo-expiry").value || null,
        active: document.querySelector("#promo-active").value === "true",
      };
      try {
        if (type === "create-promo") {
          await api.post("/api/promo-codes", payload);
        } else {
          await api.put(`/api/promo-codes/${promoObj.id}`, payload);
        }
      } catch (e) {
        showToast("Enregistrement impossible", escapeHtml(e.message));
        return;
      }
      closeModal();
      showToast(type === "create-promo" ? "Code créé" : "Code modifié", `Le code ${escapeHtml(code)} a été enregistré.`);
      renderPage("promos");
      return;
    }

    closeModal();
    showToast("Modification enregistrée", c.message);
  });

  document.querySelector(".modal-backdrop").addEventListener("click",e=>{if(e.target===e.currentTarget)closeModal();});
  lucide.createIcons();
}
function closeModal(){document.querySelector("#modal-root").innerHTML="";}
function showToast(title,message){
  const id=`toast-${Date.now()}`;
  const error=/impossible|erreur|échec|requis|invalide|indisponible/i.test(title);
  document.querySelector("#toast-container").insertAdjacentHTML("beforeend",`<div id="${id}" class="toast${error?" toast-error":""}" role="${error?"alert":"status"}"><span class="toast-icon">${icon(error?"triangle-alert":"check")}</span><div><strong>${title}</strong><span>${message}</span></div><button onclick="this.parentElement.remove()">${icon("x")}</button></div>`);
  lucide.createIcons();
  setTimeout(()=>document.querySelector(`#${id}`)?.remove(),error?6000:3000);
}
function closePopovers(){NotificationsUI.close();document.querySelector("#account-popover").classList.add("hidden");}

// -------------------------------------------------------------
// PARTIE 2 : JOURNAL D'AUDIT (FRONTEND)
// -------------------------------------------------------------
let auditState = {
  page: 0,
  size: 20,
  action: "",
  resourceType: "",
  search: "",
  startDate: "",
  endDate: "",
  loading: false,
  error: null,
  data: null
};

const AUDIT_ACTIONS = [["LOGIN_SUCCESS", "Connexion réussie"], ["LOGIN_FAILURE", "Échec de connexion"], ["LOGOUT", "Déconnexion"], ["USER_CREATED", "Création utilisateur"], ["USER_UPDATED", "Mise à jour utilisateur"], ["USER_ARCHIVED", "Archivage utilisateur"], ["USER_RESTORED", "Restauration utilisateur"], ["USER_DELETED", "Suppression utilisateur"],
  ["OFFER_MODERATED", "Modération d’offre"], ["OFFER_DELETED", "Suppression d’offre"], ["BUNDLE_MODERATED", "Retrait / remise en vente d’un pack"], ["BUNDLE_DELETED", "Suppression d’un pack"], ["REVIEW_MODERATED", "Modération d’avis"],
  ["PROMO_CREATED", "Création code promo"], ["PROMO_UPDATED", "Mise à jour code promo"], ["PROMO_DELETED", "Suppression code promo"], ["PAYMENT_CREATED", "Paiement créé"], ["PAYMENT_STATUS_CHANGED", "Statut de paiement modifié"], ["PAYMENT_REFUND_REQUESTED", "Remboursement demandé"], ["PAYMENT_REFUNDED", "Remboursement effectué"], ["CASH_COLLECTED", "Encaissement au guichet"],
  ["SETTING_UPDATED", "Paramètre modifié"], ["AUDIT_EXPORTED", "Export du journal"]];
const auditLabel = (code) => (AUDIT_ACTIONS.find(([v]) => v === code) || [null, code])[1];
async function initAudit(container) {
  if (!container) return;

  function renderAuditLayout() {
    container.innerHTML = `
      <div class="page-actions" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <p style="margin:0;color:var(--muted);font-size:13px">Consultez et exportez la traçabilité complète des actions sensibles exécutées sur la plateforme.</p>
        <div style="display:flex;gap:8px">
          ${button("Exporter en CSV", "download", "secondary", 'id="btn-audit-export"')}
          ${button("Actualiser", "refresh-cw", "ghost", 'id="btn-audit-refresh"')}
        </div>
      </div>

      <div class="card" style="padding:14px;margin-bottom:16px;background:#fff;border:1px solid var(--border);border-radius:10px">
        <form id="audit-filter-form" class="grid grid-cols-1 items-end gap-3 md:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto_auto]">
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px">Recherche libre</label>
            <input id="audit-filter-search" class="field" style="width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 10px;font-size:12px" placeholder="Email, description, cible..." value="${escapeHtml(auditState.search)}">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px">Action</label>
            <select id="audit-filter-action" style="width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;font-size:12px">
              <option value="">Toutes les actions</option>${AUDIT_ACTIONS.map(([v, l]) => `<option value="${v}" ${auditState.action === v ? "selected" : ""}>${l}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px">Type de ressource</label>
            <select id="audit-filter-resource" style="width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;font-size:12px">
              <option value="">Tous les types</option>
              <option value="USER" ${auditState.resourceType === "USER" ? "selected" : ""}>Utilisateurs (USER)</option>
              <option value="OFFER" ${auditState.resourceType === "OFFER" ? "selected" : ""}>Offres (OFFER)</option>
              <option value="BUNDLE" ${auditState.resourceType === "BUNDLE" ? "selected" : ""}>Packs (BUNDLE)</option>
              <option value="REVIEW" ${auditState.resourceType === "REVIEW" ? "selected" : ""}>Avis (REVIEW)</option>
              <option value="PROMO_CODE" ${auditState.resourceType === "PROMO_CODE" ? "selected" : ""}>Codes promo (PROMO_CODE)</option>
              <option value="SETTING" ${auditState.resourceType === "SETTING" ? "selected" : ""}>Paramètres (SETTING)</option>
              <option value="PAYMENT" ${auditState.resourceType === "PAYMENT" ? "selected" : ""}>Paiements (PAYMENT)</option>
              <option value="TICKET" ${auditState.resourceType === "TICKET" ? "selected" : ""}>Tickets (TICKET)</option>
              <option value="AUTH" ${auditState.resourceType === "AUTH" ? "selected" : ""}>Authentification (AUTH)</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px">Du</label>
            <input type="date" id="audit-filter-start" style="width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;font-size:12px" value="${auditState.startDate}">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px">Au</label>
            <input type="date" id="audit-filter-end" style="width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;font-size:12px" value="${auditState.endDate}">
          </div>
          <div>
            ${button("Filtrer", "filter", "primary", 'type="submit"')}
          </div>
          <div>
            ${button("Réinitialiser", "rotate-ccw", "ghost", 'type="button" id="btn-audit-reset"')}
          </div>
        </form>
      </div>

      <div id="audit-table-area"></div>
    `;

    container.querySelector("#btn-audit-export")?.addEventListener("click", exportAuditCsv);
    container.querySelector("#btn-audit-refresh")?.addEventListener("click", () => fetchAuditLogs());

    const filterForm = container.querySelector("#audit-filter-form");
    filterForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      auditState.search = container.querySelector("#audit-filter-search").value.trim();
      auditState.action = container.querySelector("#audit-filter-action").value;
      auditState.resourceType = container.querySelector("#audit-filter-resource").value;
      auditState.startDate = container.querySelector("#audit-filter-start").value;
      auditState.endDate = container.querySelector("#audit-filter-end").value;
      auditState.page = 0;
      fetchAuditLogs();
    });

    container.querySelector("#btn-audit-reset")?.addEventListener("click", () => {
      auditState.search = "";
      auditState.action = "";
      auditState.resourceType = "";
      auditState.startDate = "";
      auditState.endDate = "";
      auditState.page = 0;
      renderAuditLayout();
      fetchAuditLogs();
    });

    lucide.createIcons();
  }

  async function fetchAuditLogs() {
    const area = container.querySelector("#audit-table-area");
    if (!area) return;
    area.innerHTML = `<div class="card" style="padding:28px;text-align:center;color:var(--muted)">Chargement du journal d'audit…</div>`;

    const params = new URLSearchParams({
      page: String(auditState.page),
      size: String(auditState.size)
    });
    if (auditState.search) params.set("search", auditState.search);
    if (auditState.action) params.set("action", auditState.action);
    if (auditState.resourceType) params.set("resourceType", auditState.resourceType);
    if (auditState.startDate) params.set("startDate", auditState.startDate);
    if (auditState.endDate) params.set("endDate", auditState.endDate);

    try {
      const data = await api.get(`/api/audit?${params.toString()}`);
      auditState.data = data;
      renderAuditTable(data);
    } catch (err) {
      area.innerHTML = `
        <div class="card" style="padding:28px;text-align:center;border-color:#fca5a5;background:#fff5f5">
          <p style="color:#b91c1c;font-weight:600;margin-bottom:8px">Impossible de charger le journal d'audit.</p>
          <p style="color:#7f1d1d;font-size:12px;margin-bottom:14px">${escapeHtml(err.message)}</p>
          ${button("Réessayer", "refresh-cw", "primary", 'id="btn-audit-retry"')}
        </div>
      `;
      area.querySelector("#btn-audit-retry")?.addEventListener("click", () => fetchAuditLogs());
      lucide.createIcons();
    }
  }

  function actionTone(action) {
    if (!action) return "gray";
    if (action.includes("DELETE") || action.includes("FAILURE") || action.includes("ARCHIVE") || action.includes("DEACTIVATE")) return "red";
    if (action.includes("SUCCESS") || action.includes("CREATE") || action.includes("RESTORE") || action.includes("ACTIVATE")) return "green";
    if (action.includes("UPDATE") || action.includes("CHANGE")) return "amber";
    return "blue";
  }

  function renderAuditTable(data) {
    const area = container.querySelector("#audit-table-area");
    if (!area) return;

    const items = data.content || [];
    const total = data.totalElements || 0;
    const totalPages = data.totalPages || 0;

    if (items.length === 0) {
      area.innerHTML = `
        <div class="empty-state card" style="padding:48px 18px;text-align:center">
          <span class="round-icon">${icon("history")}</span>
          <h2>Aucun événement d'audit</h2>
          <p style="color:var(--muted);font-size:12px;max-width:400px;margin:8px auto 0">Aucune entrée ne correspond aux critères de recherche actuels.</p>
        </div>
      `;
      lucide.createIcons();
      return;
    }

    const rows = items.map((row) => {
      const dateStr = row.createdAt ? new Date(row.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "medium" }) : "—";
      const targetStr = row.resourceType ? `${row.resourceType}${row.resourceId != null ? ` #${row.resourceId}` : ""}` : "—";
      const descStr = row.description ? escapeHtml(row.description) : "—";
      const roleStr = row.actorRole || "SYSTEM";

      return `<tr>
        <td style="white-space:nowrap;font-size:11px">${dateStr}</td>
        <td><strong style="font-size:11px">${escapeHtml(row.actorEmail || "Système")}</strong></td>
        <td>${badge(roleStr, roleTone(roleStr))}</td>
        <td>${badge(escapeHtml(auditLabel(row.action)), actionTone(row.action))}</td>
        <td><span class="booking-ref" style="font-size:11px">${escapeHtml(targetStr)}</span></td>
        <td style="max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px" title="${descStr}">${descStr}</td>
        <td style="text-align:right">
          <button type="button" class="btn btn-ghost btn-sm" data-audit-detail="${row.id}" title="Voir le détail complet" style="padding:4px 8px">
            ${icon("eye")}
          </button>
        </td>
      </tr>`;
    }).join("");

    area.innerHTML = `
      <div class="table-card">
        <div class="table-wrap"><table>
          <thead><tr>${["Date & Heure", "Acteur", "Rôle", "Action", "Cible", "Description", ""].map((heading, index, headings) => `<th class="${index === headings.length - 1 ? "th-center" : ""}">${heading}</th>`).join("")}</tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        ${AtlasTablePagination.render({ page: auditState.page, totalPages, totalElements: total, size: auditState.size })}
      </div>
    `;

    AtlasTablePagination.bind(area, {
      onPage: pageNumber => {
        auditState.page = pageNumber;
        fetchAuditLogs();
      },
      onSize: size => {
        auditState.size = size;
        auditState.page = 0;
        fetchAuditLogs();
      }
    });

    area.querySelectorAll("[data-audit-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.auditDetail);
        const log = (data.content || []).find((x) => x.id === id);
        if (log) showAuditDetailModal(log);
      });
    });

    lucide.createIcons();
  }

  async function exportAuditCsv() {
    const params = new URLSearchParams();
    if (auditState.action) params.set("action", auditState.action);
    if (auditState.resourceType) params.set("resourceType", auditState.resourceType);
    if (auditState.search) params.set("search", auditState.search);
    if (auditState.startDate) params.set("startDate", auditState.startDate);
    if (auditState.endDate) params.set("endDate", auditState.endDate);

    try {
      showToast("Exportation en cours", "Génération du fichier CSV...");
      const res = await fetch(`${api.baseUrl()}/api/audit/export?${params.toString()}`, {
        headers: {
          Accept: "text/csv",
          Authorization: `Bearer ${Auth.getToken()}`
        }
      });
      if (!res.ok) throw new Error(`Échec du téléchargement (${res.status})`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast("Export réussi", "Le fichier CSV a été téléchargé.");
    } catch (err) {
      showToast("Erreur export", err.message || "Impossible d'exporter le fichier CSV.");
    }
  }

  function showAuditDetailModal(log) {
    function formatJson(str) {
      if (!str) return "—";
      try {
        const obj = typeof str === "string" ? JSON.parse(str) : str;
        return escapeHtml(JSON.stringify(obj, null, 2));
      } catch {
        return escapeHtml(str);
      }
    }

    const dateStr = log.createdAt ? new Date(log.createdAt).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "medium" }) : "—";

    const modalBody = `
      <div style="display:flex;flex-direction:column;gap:14px;max-height:65vh;overflow-y:auto;padding-right:6px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0;font-size:12px">
          <div><strong style="color:var(--muted)">Identifiant d'événement :</strong> #${log.id}</div>
          <div><strong style="color:var(--muted)">Date :</strong> ${dateStr}</div>
          <div><strong style="color:var(--muted)">Acteur :</strong> ${escapeHtml(log.actorEmail || "Système")} (ID: ${log.actorId ?? "—"})</div>
          <div><strong style="color:var(--muted)">Rôle acteur :</strong> ${badge(log.actorRole || "SYSTEM", roleTone(log.actorRole || "SYSTEM"))}</div>
          <div><strong style="color:var(--muted)">Action exécutée :</strong> ${badge(escapeHtml(auditLabel(log.action)), actionTone(log.action))}</div>
          <div><strong style="color:var(--muted)">Cible :</strong> ${escapeHtml(log.resourceType || "—")}${log.resourceId != null ? ` #${log.resourceId}` : ""}</div>
          <div><strong style="color:var(--muted)">Adresse IP :</strong> <code>${escapeHtml(log.ipAddress || "127.0.0.1")}</code></div>
          <div style="grid-column:1 / -1"><strong style="color:var(--muted)">Navigateur / Agent :</strong> <span style="font-size:11px;word-break:break-all">${escapeHtml(log.userAgent || "—")}</span></div>
        </div>

        <div>
          <strong style="display:block;font-size:12px;margin-bottom:4px">Description :</strong>
          <p style="background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:8px 12px;font-size:13px;margin:0;color:#1e293b">${escapeHtml(log.description || "Aucune description fournie.")}</p>
        </div>

        <div style="display:grid;grid-template-columns:${log.beforeJson && log.afterJson ? "1fr 1fr" : "1fr"};gap:12px">
          ${log.beforeJson ? `
            <div>
              <strong style="display:block;font-size:12px;color:#b91c1c;margin-bottom:4px">État avant modification :</strong>
              <pre style="background:#fef2f2;border:1px solid #fecdd3;border-radius:6px;padding:10px;font-size:11px;font-family:monospace;white-space:pre-wrap;word-break:break-all;max-height:220px;overflow-y:auto;margin:0"><code>${formatJson(log.beforeJson)}</code></pre>
            </div>
          ` : ""}
          ${log.afterJson ? `
            <div>
              <strong style="display:block;font-size:12px;color:#15803d;margin-bottom:4px">État après modification :</strong>
              <pre style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:10px;font-size:11px;font-family:monospace;white-space:pre-wrap;word-break:break-all;max-height:220px;overflow-y:auto;margin:0"><code>${formatJson(log.afterJson)}</code></pre>
            </div>
          ` : ""}
        </div>
      </div>
    `;

    document.querySelector("#modal-root").innerHTML = `
      <div class="modal-backdrop">
        <div class="modal large" style="max-width:760px">
          <header class="modal-header">
            <span class="modal-symbol">${icon("history")}</span>
            <div>
              <h2>Détail de l'événement d'audit #${log.id}</h2>
              <p>${escapeHtml(auditLabel(log.action))} sur ${escapeHtml(log.resourceType || "ressource")}</p>
            </div>
            <button data-close-modal>${icon("x")}</button>
          </header>
          <div class="modal-body">${modalBody}</div>
          <footer class="modal-actions">
            ${button("Fermer", "", "secondary", "data-close-modal")}
          </footer>
        </div>
      </div>
    `;
    lucide.createIcons();
    document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeModal));
  }

  renderAuditLayout();
  await fetchAuditLogs();
}

// -------------------------------------------------------------
// PARTIE 3 : PARAMÈTRES GLOBAUX (FRONTEND)
// -------------------------------------------------------------
let settingsOriginalMap = {};
let settingsCurrentMap = {};
let settingsMetaList = [];

async function initSettings(container) {
  if (!container) return;

  container.innerHTML = `<div class="card" style="padding:28px;text-align:center;color:var(--muted)">Chargement des paramètres globaux…</div>`;

  try {
    settingsMetaList = (await api.get("/api/settings")).map((s) => ({ ...s, key: s.settingKey, value: s.settingValue }));
    settingsOriginalMap = {};
    settingsCurrentMap = {};
    settingsMetaList.forEach((s) => {
      settingsOriginalMap[s.key] = s.value;
      settingsCurrentMap[s.key] = s.value;
    });
    renderSettingsLayout();
  } catch (err) {
    container.innerHTML = `
      <div class="card" style="padding:28px;text-align:center;border-color:#fca5a5;background:#fff5f5">
        <p style="color:#b91c1c;font-weight:600;margin-bottom:8px">Impossible de charger les paramètres de la plateforme.</p>
        <p style="color:#7f1d1d;font-size:12px;margin-bottom:14px">${escapeHtml(err.message)}</p>
        ${button("Réessayer", "refresh-cw", "primary", 'id="btn-settings-retry"')}
      </div>
    `;
    container.querySelector("#btn-settings-retry")?.addEventListener("click", () => initSettings(container));
    lucide.createIcons();
  }

  function getDirtyKeys() {
    return Object.keys(settingsCurrentMap).filter((k) => settingsCurrentMap[k] !== settingsOriginalMap[k]);
  }

  function updateActionButtons() {
    const dirty = getDirtyKeys();
    const btnSave = container.querySelector("#btn-save-all-settings");
    const btnCancel = container.querySelector("#btn-cancel-settings");
    const countBadge = container.querySelector("#dirty-settings-count");

    if (btnSave) btnSave.disabled = dirty.length === 0;
    if (btnCancel) btnCancel.disabled = dirty.length === 0;
    if (countBadge) {
      countBadge.textContent = dirty.length > 0 ? `${dirty.length} modification${dirty.length > 1 ? "s" : ""}` : "";
      countBadge.style.display = dirty.length > 0 ? "inline-block" : "none";
    }
  }

  function renderSettingsLayout() {
    const dirty = getDirtyKeys();

    const sections = [
      {
        title: "Réservations",
        description: "Délai d'annulation accordé aux clients.",
        iconName: "calendar",
        keys: [
          { key: "booking.cancellation.hours", label: "Délai d'annulation client", icon: "clock-3", unit: "heures" }
        ]
      },
      {
        title: "Paiements",
        description: "Modes de règlement acceptés (tous les montants sont en MAD).",
        iconName: "wallet-cards",
        keys: [
          { key: "payment.cash.enabled", label: "Paiement à l'arrivée (Espèces)", icon: "banknote", type: "toggle" },
          { key: "commission.rate.default", label: "Commission plateforme (%)", icon: "percent", unit: "%" }
        ]
      },
      {
        title: "Offres & Catalogue",
        description: "Contraintes éditoriales appliquées aux fournisseurs.",
        iconName: "package",
        keys: [
          { key: "offers.images.max", label: "Nombre maximum d'images par offre", icon: "image", unit: "photos" }
        ]
      },
      {
        title: "Affichage & Maintenance",
        description: "Mode maintenance et message affiché aux visiteurs.",
        iconName: "shield-alert",
        keys: [
          { key: "maintenance.enabled", label: "Mode maintenance global", icon: "alert-triangle", type: "maintenance-toggle" },
          { key: "maintenance.message", label: "Message de maintenance", icon: "message-square", type: "textarea" }
        ]
      }
    ];

    let html = `
      <div class="page-actions" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <p style="margin:0;color:var(--muted);font-size:13px">Pilotez les règles métier de la plateforme. Toute modification s'applique immédiatement.</p>
        <div style="display:flex;align-items:center;gap:10px">
          <span id="dirty-settings-count" style="display:none;background:#fef3c7;color:#92400e;padding:4px 8px;border-radius:4px;font-size:12px;font-weight:600"></span>
          ${button("Annuler", "rotate-ccw", "ghost", 'id="btn-cancel-settings" disabled')}
          ${button("Enregistrer tout", "save", "primary", 'id="btn-save-all-settings" disabled')}
        </div>
      </div>

      <div class="settings-layout">
        <div style="display:flex;flex-direction:column;gap:20px">
    `;

    sections.forEach((sec) => {
      html += `
        <div class="settings-list">
          <div style="padding:14px 19px;background:#f8fafc;border-bottom:1px solid var(--border);font-size:13px;font-weight:700;color:var(--text);display:flex;align-items:center;gap:8px">
            ${icon(sec.iconName)}
            <span>${sec.title}</span>
            <small style="margin-left:auto;color:var(--muted);font-weight:400;font-size:11px">${sec.description}</small>
          </div>
      `;

      sec.keys.forEach((def) => {
        const meta = settingsMetaList.find((m) => m.key === def.key) || {
          key: def.key,
          value: settingsCurrentMap[def.key] ?? "",
          description: def.label,
          valueType: "STRING",
          updatedBy: "Admin",
          updatedAt: new Date().toISOString()
        };

        const val = settingsCurrentMap[def.key] ?? meta.value;
        const updatedDate = meta.updatedAt ? new Date(meta.updatedAt).toLocaleDateString("fr-FR") : "—";
        const updatedBy = meta.updatedBy || "Système";

        if (def.type === "toggle" || def.type === "maintenance-toggle") {
          const isActive = String(val).toLowerCase() === "true";
          html += `
            <div class="setting-row">
              <span class="round-icon">${icon(def.icon || "toggle-left")}</span>
              <div class="setting-copy">
                <strong>${escapeHtml(def.label)}</strong>
                <span>${escapeHtml(meta.description || "")}</span>
                <small>Dernière modification par ${escapeHtml(updatedBy)}, le ${updatedDate}</small>
              </div>
              <div style="display:flex;align-items:center;justify-content:center">
                <button type="button" class="toggle ${isActive ? "active" : ""}" data-setting-toggle="${def.key}" aria-label="Basculer">
                  <span></span>
                </button>
              </div>
              <div>
                ${button("Sauvegarder", "", "secondary", `data-setting-save="${def.key}"`)}
              </div>
            </div>
          `;
        } else if (def.type === "textarea") {
          html += `
            <div class="setting-row" style="grid-template-columns:40px 1fr 220px 100px">
              <span class="round-icon">${icon(def.icon || "align-left")}</span>
              <div class="setting-copy">
                <strong>${escapeHtml(def.label)}</strong>
                <span>${escapeHtml(meta.description || "")}</span>
                <small>Dernière modification par ${escapeHtml(updatedBy)}, le ${updatedDate}</small>
              </div>
              <div>
                <textarea data-setting-input="${def.key}" style="width:100%;height:60px;border:1px solid var(--border);border-radius:6px;padding:6px 8px;font-size:11px;resize:none">${escapeHtml(val)}</textarea>
              </div>
              <div>
                ${button("Sauvegarder", "", "secondary", `data-setting-save="${def.key}"`)}
              </div>
            </div>
          `;
        } else if (meta.valueType === "INTEGER") {
          const min = meta.minValue ?? 0;
          const max = meta.maxValue ?? 9999;
          html += `
            <div class="setting-row">
              <span class="round-icon">${icon(def.icon || "hash")}</span>
              <div class="setting-copy">
                <strong>${escapeHtml(def.label)}</strong>
                <span>${escapeHtml(meta.description || "")} (min ${min}, max ${max})</span>
                <small>Dernière modification par ${escapeHtml(updatedBy)}, le ${updatedDate}</small>
              </div>
              <div class="number-field">
                <input type="number" min="${min}" max="${max}" value="${escapeHtml(val)}" data-setting-input="${def.key}">
                <span>${def.unit || ""}</span>
              </div>
              <div>
                ${button("Sauvegarder", "", "secondary", `data-setting-save="${def.key}"`)}
              </div>
            </div>
          `;
        } else {
          html += `
            <div class="setting-row">
              <span class="round-icon">${icon(def.icon || "type")}</span>
              <div class="setting-copy">
                <strong>${escapeHtml(def.label)}</strong>
                <span>${escapeHtml(meta.description || "")}</span>
                <small>Dernière modification par ${escapeHtml(updatedBy)}, le ${updatedDate}</small>
              </div>
              <div>
                <input type="text" class="field" style="width:100%;height:38px;border:1px solid var(--border);border-radius:8px;padding:0 10px;font-size:12px;font-weight:700" value="${escapeHtml(val)}" data-setting-input="${def.key}">
              </div>
              <div>
                ${button("Sauvegarder", "", "secondary", `data-setting-save="${def.key}"`)}
              </div>
            </div>
          `;
        }
      });

      html += `</div>`;
    });

    html += `</div></div>`;
    container.innerHTML = html;

    container.querySelectorAll("[data-setting-input]").forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.settingInput;
        settingsCurrentMap[key] = input.value;
        updateActionButtons();
      });
    });

    container.querySelectorAll("[data-setting-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.settingToggle;
        const currentVal = String(settingsCurrentMap[key]).toLowerCase() === "true";
        const nextVal = !currentVal;

        if (key === "maintenance.enabled" && nextVal) {
          if (!confirm("Attention : Activer le mode maintenance bloquera l'accès à tous les utilisateurs (clients et fournisseurs). Seuls les administrateurs pourront continuer à naviguer. Confirmer l'activation ?")) {
            return;
          }
        }

        settingsCurrentMap[key] = String(nextVal);
        btn.classList.toggle("active", nextVal);
        updateActionButtons();
      });
    });

    container.querySelectorAll("[data-setting-save]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.settingSave;
        const value = settingsCurrentMap[key];

        if (key === "maintenance.enabled" && String(value).toLowerCase() === "true" && settingsOriginalMap[key] !== "true") {
          if (!confirm("Confirmez-vous le passage immédiat de la plateforme en mode maintenance ?")) {
            return;
          }
        }

        try {
          btn.disabled = true;
          await api.put(`/api/settings/${encodeURIComponent(key)}`, { value: String(value) });
          showToast("Paramètre enregistré", `« ${key} » a été mis à jour.`);
          settingsOriginalMap[key] = value;
          updateActionButtons();
          initSettings(container);
        } catch (err) {
          btn.disabled = false;
          showToast("Erreur d'enregistrement", err.message || "Impossible de sauvegarder ce paramètre.");
        }
      });
    });

    container.querySelector("#btn-save-all-settings")?.addEventListener("click", async () => {
      const dirty = getDirtyKeys();
      if (dirty.length === 0) return;

      if (dirty.includes("maintenance.enabled") && settingsCurrentMap["maintenance.enabled"] === "true" && settingsOriginalMap["maintenance.enabled"] !== "true") {
        if (!confirm("Attention : Vous êtes sur le point d'activer le mode maintenance pour toute la plateforme. Continuer ?")) {
          return;
        }
      }

      const payload = { settings: Object.fromEntries(dirty.map((k) => [k, String(settingsCurrentMap[k])])) };

      try {
        container.querySelector("#btn-save-all-settings").disabled = true;
        await api.put("/api/settings", payload);
        showToast("Paramètres sauvegardés", `${dirty.length} paramètre(s) mis à jour avec succès.`);
        initSettings(container);
      } catch (err) {
        container.querySelector("#btn-save-all-settings").disabled = false;
        showToast("Erreur d'enregistrement", err.message || "Impossible de sauvegarder les paramètres.");
      }
    });

    container.querySelector("#btn-cancel-settings")?.addEventListener("click", () => {
      initSettings(container);
    });

    updateActionButtons();
    lucide.createIcons();
  }
}

document.querySelector("#sidebar-toggle").addEventListener("click",()=>{
  state.collapsed=!state.collapsed;
  document.querySelector("#sidebar").classList.toggle("collapsed",state.collapsed);
  document.querySelector("#brand-area").classList.toggle("collapsed",state.collapsed);
  document.querySelector("#main-content").classList.toggle("expanded",state.collapsed);
});
document.querySelector("#account-toggle").addEventListener("click",e=>{e.stopPropagation();NotificationsUI.close();document.querySelector("#account-popover").classList.toggle("hidden");});
document.querySelector("#logout").addEventListener("click",()=>Auth.logout());
document.addEventListener("click",e=>{if(!e.target.closest(".popover-wrap"))closePopovers();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){document.querySelector("#account-popover").classList.add("hidden");closeModal();}});

const currentUser = Auth.getUser();
if (currentUser) {
  document.querySelector("#account-toggle .av-avatar").textContent = initialsFromName(currentUser.fullName);
  document.querySelector("#account-toggle strong").textContent = currentUser.fullName;
  AtlasProfile.mount(currentUser);
}
if (window.I18n) {
  I18n.init({ namespaces: ['common', 'nav', 'admin', 'status', 'errors'] }).then(() => {
    const c = document.getElementById("admin-i18n-container");
    if (c) {
      c.innerHTML = (window.AtlasCurrency ? AtlasCurrency.renderCurrencySwitcher() : "");
      if (window.AtlasCurrency) AtlasCurrency.bindCurrencySwitcher(c);
    }
  });
  window.addEventListener("i18n:change", () => {
    const c = document.getElementById("admin-i18n-container");
    if (c) {
      c.innerHTML = (window.AtlasCurrency ? AtlasCurrency.renderCurrencySwitcher() : "");
      if (window.AtlasCurrency) AtlasCurrency.bindCurrencySwitcher(c);
    }
    renderNav();
    const curr = new URLSearchParams(window.location.search).get("page") || "dashboard";
    renderPage(curr in pages ? curr : "dashboard");
  });
}

renderNav();
const requestedPage = new URLSearchParams(window.location.search).get("page") || "dashboard";
renderPage(requestedPage in pages ? requestedPage : "dashboard");

NotificationsUI.attach("#notification-toggle","#notification-popover");
