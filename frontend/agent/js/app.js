
const icon = (name) => AtlasIcons.html(name);
const badge = (text, tone = "amber") => `<span class="badge badge-${tone}">${text}</span>`;
const button = (text, type = "primary", attrs = "") => `<button class="button button-${type}" ${attrs}>${text}</button>`;
const pageHead = (eyebrow, title, subtitle, actions = "") => `
  <div class="page-head">
    <div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${subtitle}</p></div>
    <div class="page-actions">${actions}</div>
  </div>`;

const navItems = [
  ["dashboard", "Tableau de bord", "grid", ""],
  ["clients", "Clients & guichet", "users", ""],
  ["bookings", "Réservations", "calendar", ""],
  ["catalogue", "Offres & disponibilités", "search", ""],
  ["payments", "Paiements à l'arrivée", "wallet", ""],
  ["tickets", "Tickets de support", "message", ""],
  ["profile", "Mon profil", "user", ""],
];

const bookingRows = [];

let currentPage = "dashboard";

function hydrateIcons(root = document) {
  AtlasIcons.hydrate(root);
}

function renderNav() {
  document.querySelector("#main-nav").innerHTML = navItems.map(([id, label, iconName, count]) => `
    <button class="av-nav-item ${currentPage === id || (currentPage === "booking" && id === "bookings") || (currentPage === "client" && id === "clients") ? "active" : ""}" data-page="${id}" title="${label}">
      ${icon(iconName)}<span>${label}</span>${count ? `<b class="av-nav-count">${count}</b>` : ""}
    </button>`).join("");
}

function dashboardPage() { return '<div id="stats-module"></div>';
}

function bookingsPage() { return '<div id="booking-module"></div>';
}

function bookingPage() { return '<div id="booking-module"></div>';
}

/* ---------- Utilitaires ---------- */

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (value) => `${Number(value || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD`;

function paymentsPage() { return '<div id="payment-module"></div>';
}

/* ---------- Clients & guichet ---------- */
function clientsPage() {
  return pageHead("Guichet", "Clients & guichet", "Retrouvez un client, consultez ses réservations ou réservez en son nom.", button(`${icon("plus")} Nouveau client`, "primary", 'data-action="new-client"'))
    + `<section class="card padded-card"><label class="agent-search">${icon("search")}<input id="client-search" placeholder="Nom, e-mail ou téléphone…" autocomplete="off"></label><div id="client-list" class="mt-4"></div></section>`;
}
async function loadClients() {
  const input = document.getElementById("client-search"), list = document.getElementById("client-list");
  if (!input) return;
  let timer = null;
  const draw = async () => {
    list.innerHTML = '<p class="agent-muted">Recherche…</p>';
    try {
      const rows = await api.get("/api/agent/clients?q=" + encodeURIComponent(input.value.trim()));
      list.innerHTML = rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Client</th><th>E-mail</th><th>Téléphone</th><th>Inscrit le</th><th></th></tr></thead><tbody>${rows.map((c) => `<tr><td><strong>${esc(c.fullName)}</strong>${c.archived ? ' <span class="badge">Archivé</span>' : ""}</td><td>${esc(c.email)}</td><td>${esc(c.phone || "—")}</td><td>${c.createdAt ? new Date(c.createdAt + "Z").toLocaleDateString("fr-FR") : "—"}</td><td class="table-actions-cell">${button("Ouvrir", "outline", `data-open-client="${c.id}"`)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="agent-muted">Aucun client ne correspond. Créez-le avec « Nouveau client ».</p>';
    } catch (err) { list.innerHTML = `<p class="agent-error">${esc(err.message)}</p>`; }
  };
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
  draw();
}
function newClientModal() {
  document.querySelector("#modal-root").innerHTML = `<div class="modal-backdrop" data-action="close-modal"><form class="modal agent-form" style="width:460px;max-width:94vw" id="new-client-form" onclick="event.stopPropagation()"><h2>Nouveau client</h2><p class="agent-muted">Le client recevra ses identifiants en choisissant son mot de passe avec « Mot de passe oublié ».</p>
    <label>Nom complet<input name="fullName" required minlength="3"></label><label>E-mail<input name="email" type="email" required></label><label>Téléphone<input name="phone" type="tel"></label>
    <p class="agent-error" role="alert"></p><div class="modal-actions">${button("Annuler", "outline", 'type="button" data-action="close-modal"')}${button("Créer le client", "primary", 'type="submit"')}</div></form></div>`;
  document.getElementById("new-client-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, data = Object.fromEntries(new FormData(f));
    try { const c = await api.post("/api/agent/clients", data); document.querySelector("#modal-root").innerHTML = ""; showToast("Client créé"); openClient(c.id); }
    catch (err) { f.querySelector(".agent-error").textContent = err.message; }
  });
}
function openClient(id) {
  const params = new URLSearchParams(window.location.search); params.set("id", id);
  window.history.replaceState({}, "", `${window.location.pathname}?${params}`);
  renderPage("client");
}
function clientPage() { return '<div id="client-detail"><p class="agent-muted">Chargement…</p></div>'; }
async function loadClient() {
  const box = document.getElementById("client-detail"), id = new URLSearchParams(window.location.search).get("id");
  if (!box || !id) return;
  try {
    const c = await api.get(`/api/agent/clients/${id}`);
    const page = await api.get(`/api/bookings/admin?client=${encodeURIComponent(c.email)}&size=20&sort=createdAt,desc`);
    const labels = { PENDING: "En attente", CONFIRMED: "Confirmée", COMPLETED: "Terminée", CANCELLED: "Annulée", EXPIRED: "Expirée" };
    const start = (q) => `../catalogue.html?pourClient=${c.id}&clientName=${encodeURIComponent(c.fullName)}${q || ""}`;
    box.innerHTML = `<button class="back-link" data-page="clients">← Retour aux clients</button>`
      + pageHead("Client", esc(c.fullName), `${esc(c.email)}${c.phone ? " · " + esc(c.phone) : ""}`, `<a class="button button-primary" href="${start("")}">${icon("plus")} Nouvelle réservation</a>`)
      + `<section class="card padded-card"><h2>Réserver au guichet</h2><p class="agent-muted">Choisissez la prestation : le site s’ouvre en mode guichet et la réservation est créée au nom de ${esc(c.fullName)}, paiement au guichet.</p>
        <div class="agent-quick">${[["Hôtels & Riads", "bed"], ["Vols", "plane"], ["Location de voiture", "car"], ["Taxi/Transferts", "taxi"], ["Excursions", "compass"]].map(([t, ic]) => `<a class="button button-outline" href="${start("&type=" + encodeURIComponent(t))}">${icon(ic)} ${t}</a>`).join("")}</div></section>
      <section class="card padded-card mt-4"><h2>Réservations (${page.totalElements})</h2>${page.content.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Référence</th><th>Service</th><th>Total TTC</th><th>Statut</th><th></th></tr></thead><tbody>${page.content.map((b) => `<tr><td><strong>${esc(b.reference)}</strong></td><td>${b.serviceStartAt ? new Date(b.serviceStartAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—"}</td><td>${money(b.total)}</td><td><span class="bk-badge bk-${esc(b.status)}">${labels[b.status] || b.status}</span></td><td class="table-actions-cell"><a class="button button-outline" href="?page=booking&id=${b.id}">Voir</a></td></tr>`).join("")}</tbody></table></div>` : '<p class="agent-muted">Aucune réservation pour ce client.</p>'}</section>`;
    hydrateIcons(box);
  } catch (err) { box.innerHTML = `<p class="agent-error">${esc(err.message)}</p>`; }
}
function cataloguePage() {
  const types = [["Hôtels & Riads", "bed", "Chambres libres nuit par nuit selon les dates et voyageurs."], ["Vols", "plane", "Places restantes par vol et par classe."], ["Location de voiture", "car", "Véhicules libres et prix au jour."], ["Taxi/Transferts", "taxi", "Véhicules libres à l’horaire demandé."], ["Excursions", "compass", "Départs et places restantes."]];
  return pageHead("Catalogue", "Offres & disponibilités", "Consultez les disponibilités réelles pour répondre à un client (le catalogue public s’ouvre dans un nouvel onglet).")
    + `<div class="agent-cat-grid">${types.map(([t, ic, text]) => `<a class="card padded-card agent-cat" href="../catalogue.html?type=${encodeURIComponent(t)}" target="_blank" rel="noopener"><span>${icon(ic)}</span><strong>${t}</strong><small>${text}</small></a>`).join("")}</div>
      <p class="agent-muted mt-4">Pour réserver au nom d’un client, passez par sa fiche dans « Clients & guichet » : le site s’ouvre alors en mode guichet.</p>`;
}

function ticketsPage() {
  return '<div id="tickets-module"></div>';
}

function notificationsPage() { return '<div id="notification-module"></div>'; }

function profilePage() { return '<div id="profile-module"></div>'; }

const pageHooks = { clients: loadClients, client: loadClient };

const pageRenderers = {
  dashboard: dashboardPage,
  bookings: bookingsPage,
  booking: bookingPage,
  clients: clientsPage,
  client: clientPage,
  catalogue: cataloguePage,
  payments: paymentsPage,
  tickets: ticketsPage,
  notifications: notificationsPage,
  profile: profilePage,
};

function renderPage(page) {
  StatsUI.dispose(); AccountUI.dispose();
  if (!pageRenderers[page]) page = "dashboard";
  currentPage = page;
  const params = new URLSearchParams(window.location.search);
  params.set("page", page);
  window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  const renderer = pageRenderers[page] || dashboardPage;
  document.querySelector("#page-content").innerHTML = renderer();
  renderNav();
  hydrateIcons(document.querySelector("#page-content"));
  if (page === "bookings") BookingsUI.list(document.getElementById("booking-module"), "AGENT");
  if (page === "dashboard") StatsUI.mount(document.getElementById("stats-module"), "AGENT");
  if (page === "booking") BookingsUI.detail(document.getElementById("booking-module"), params.get("id"), "AGENT");
  if (page === "payments") PaymentsUI.list(document.getElementById("payment-module"), "AGENT", true);
  if (page === "notifications") NotificationsUI.page(document.getElementById("notification-module"));
  if (page === "tickets") TicketsUI.agent(document.getElementById("tickets-module"));
  if (page === "profile") AccountUI.mount(document.getElementById("profile-module"),"AGENT");
  pageHooks[page]?.();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showToast(message, error = false) {
  const root = document.querySelector("#toast-root");
  root.innerHTML = `<div class="toast ${error ? "toast-error" : ""}"><span>${icon(error ? "alert" : "check")}</span><div><strong>${error ? "Action impossible" : "Action réussie"}</strong><p>${esc(message)}</p></div><button data-action="close-toast">×</button></div>`;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => { root.innerHTML = ""; }, error ? 5000 : 3200);
}

document.addEventListener("click", (event) => {
  const clientButton = event.target.closest("[data-open-client]");
  if (clientButton) { openClient(clientButton.dataset.openClient); return; }
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    renderPage(pageButton.dataset.page);
    NotificationsUI.close();
    closeAccountMenu();
    return;
  }
  const toastButton = event.target.closest("[data-toast]");
  if (toastButton) showToast(toastButton.dataset.toast);
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  if (actionButton.dataset.action === "close-modal" && (event.target === actionButton || actionButton.tagName === "BUTTON")) document.querySelector("#modal-root").innerHTML = "";

  if (actionButton.dataset.action === "close-toast") document.querySelector("#toast-root").innerHTML = "";
  if (actionButton.dataset.action === "new-client") newClientModal();
  if (actionButton.dataset.action === "send-reply") {
    const reply = document.querySelector("#ticket-reply");
    if (reply.value.trim()) {
      showToast("Réponse envoyée à Youssef");
      reply.value = "";
    } else {
      reply.focus();
    }
  }
});

document.querySelector("#sidebar-toggle").addEventListener("click", () => {
  const collapsed = document.querySelector("#sidebar").classList.toggle("collapsed");
  document.querySelector("#workspace").classList.toggle("expanded", collapsed);
  document.querySelector("#sidebar-toggle").setAttribute("aria-label", collapsed ? "Déplier le menu" : "Replier le menu");
});

function closeAccountMenu() {
  document.querySelector("#account-menu").classList.add("hidden");
  document.querySelector("#account-toggle").setAttribute("aria-expanded", "false");
}
document.querySelector("#account-toggle").addEventListener("click", (event) => {
  event.stopPropagation();
  const open = document.querySelector("#account-menu").classList.toggle("hidden") === false;
  document.querySelector("#account-toggle").setAttribute("aria-expanded", String(open));
  if (open) NotificationsUI.close();
});
document.addEventListener("click", (event) => {
  if (!event.target.closest("#account-menu")) closeAccountMenu();
});
document.querySelector("#notification-button").addEventListener("click", closeAccountMenu);
document.querySelector("#logout-button").addEventListener("click", () => Auth.logout());

const currentUser = Auth.getUser();
if (currentUser) {
  const initials = currentUser.fullName.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  document.querySelector("#account-initials").textContent = initials;
  document.querySelector("#account-name").textContent = currentUser.fullName;
  AtlasProfile.mount(currentUser);
}

renderNav();
hydrateIcons();

if (window.I18n) {
  I18n.init({ namespaces: ['common', 'nav', 'agent', 'status', 'errors'] }).then(() => {
    const c = document.getElementById("agent-i18n-container");
    if (c) {
      c.innerHTML = (window.AtlasCurrency ? AtlasCurrency.renderCurrencySwitcher() : "");
      I18n.bindLanguageSwitcher(c);
      if (window.AtlasCurrency) AtlasCurrency.bindCurrencySwitcher(c);
    }
  });
  window.addEventListener("i18n:change", () => {
    const c = document.getElementById("agent-i18n-container");
    if (c) {
      c.innerHTML = (window.AtlasCurrency ? AtlasCurrency.renderCurrencySwitcher() : "");
      I18n.bindLanguageSwitcher(c);
      if (window.AtlasCurrency) AtlasCurrency.bindCurrencySwitcher(c);
    }
    renderNav();
    hydrateIcons();
    const curr = new URLSearchParams(window.location.search).get("page") || "dashboard";
    renderPage(curr in pageRenderers ? curr : "dashboard");
  });
}

const requestedPage = new URLSearchParams(window.location.search).get("page") || "dashboard";
renderPage(requestedPage in pageRenderers ? requestedPage : "dashboard");

NotificationsUI.attach("#notification-button","#notification-dropdown");
