/**
 * Carte de profil du menu latéral (même présentation dans tous les espaces) :
 * avatar, nom, rôle et, pour un fournisseur, sa spécialité (Hôtels & Riads, Vols…).
 *
 *   AtlasProfile.mount(user)   -> remplit #sidebar-profile et le sous-titre du bouton de compte
 *   AtlasProfile.roleLine(user) -> « Fournisseur · Hôtels & Riads », « Agent de voyage »…
 */
(function () {
  const SPECIALTIES = {
    HOTEL: { label: "Hôtels & Riads", icon: "hotel" },
    FLIGHT: { label: "Vols", icon: "plane" },
    CAR: { label: "Location de voiture", icon: "car" },
    TAXI_TRANSFER: { label: "Taxis & transferts", icon: "taxi" },
    EXCURSION: { label: "Excursions", icon: "compass" },
  };
  const ROLES = { CLIENT: "Client", SUPPLIER: "Fournisseur", AGENT: "Agent de voyage", ADMIN: "Administrateur" };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const initials = (name) => String(name || "?").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  function specialty(user) {
    return user?.role === "SUPPLIER" ? SPECIALTIES[user.supplierCategory] || null : null;
  }

  function roleLine(user) {
    const spec = specialty(user);
    const role = ROLES[user?.role] || "";
    return spec ? `${role} · ${spec.label}` : role;
  }

  function mount(user) {
    if (!user) return;
    const sidebar = document.querySelector(".av-sidebar");
    if (sidebar) {
      let card = document.getElementById("sidebar-profile");
      if (!card) {
        card = document.createElement("div");
        card.id = "sidebar-profile";
        card.className = "av-sidebar__profile";
        const label = sidebar.querySelector(".av-sidebar__label");
        label ? label.insertAdjacentElement("afterend", card) : sidebar.prepend(card);
      }
      const spec = specialty(user);
      const icon = (name) => (window.AtlasIcons ? AtlasIcons.html(name) : "");
      card.title = `${user.fullName} — ${roleLine(user)}`;
      card.innerHTML = `<span class="av-avatar">${esc(initials(user.fullName))}</span>
        <div class="min-w-0">
          <strong>${esc(user.fullName)}</strong>
          <small>${esc(ROLES[user.role] || "")}</small>
          ${spec ? `<span class="av-sidebar__specialty">${icon(spec.icon)}<span>${esc(spec.label)}</span></span>` : ""}
        </div>`;
    }
    // Sous-titre du bouton de compte (barre du haut)
    document.querySelectorAll(".av-account small").forEach((el) => { el.textContent = roleLine(user); });
    document.querySelectorAll(".av-account .av-avatar").forEach((el) => { el.textContent = initials(user.fullName); });
  }

  window.AtlasProfile = { mount, roleLine, specialty, SPECIALTIES };
})();
