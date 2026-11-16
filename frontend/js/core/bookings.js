/* Écrans de réservation communs aux quatre espaces. Aucune réservation locale ou simulée. */
// Pagination des tableaux : voir js/shared/pagination.js (AtlasTablePagination).

const BookingsUI = (() => {
  const labels = { PENDING: "En attente", CONFIRMED: "Confirmée", COMPLETED: "Terminée", CANCELLED: "Annulée", EXPIRED: "Expirée", PROCESSING: "En cours", PARTIALLY_REFUNDED: "Partiellement remboursé", PAID: "Payé", FAILED: "Échec", REFUNDED: "Remboursé" };
  const lean = role => role === "CLIENT" || role === "SUPPLIER" || role === "AGENT" || role === "ADMIN";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = value => new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(Number(value || 0));
  const date = value => value ? new Date(value).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—";
  const clockDate = value => value ? date(value.endsWith("Z") ? value : value + "Z") : "—";
  const badge = status => `<span class="bk-badge bk-${esc(status)}">${esc(labels[status] || status)}</span>`;
  // Type de prestation (affiché à l'admin, à l'agent et au client ; jamais au fournisseur, qui n'a qu'une spécialité).
  const TYPES = { HOTEL: ["Hôtel", "bed"], FLIGHT: ["Vol", "plane"], CAR: ["Voiture", "car"], TAXI_TRANSFER: ["Taxi", "taxi"], EXCURSION: ["Excursion", "compass"] };
  const typeChip = code => { const [label, icon] = TYPES[code] || [code, "compass"]; return `<span class="bk-type">${window.AtlasIcons ? AtlasIcons.html(icon) : ""}<span>${esc(label)}</span></span>`; };
  const typesCell = types => (types && types.length ? types.map(typeChip).join("") : "—");
  const day = value => value ? new Date(value + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—";
  // Libellés propres au paiement (évite « Annulée / Annulée » dans la colonne Statut · paiement)
  const PAY_LABELS = { PENDING: "Paiement en attente", PROCESSING: "Paiement en cours", PAID: "Payé", FAILED: "Paiement échoué", CANCELLED: "Paiement annulé", REFUNDED: "Remboursé", PARTIALLY_REFUNDED: "Partiellement remboursé" };
  const payBadge = b => b.paymentMethod === "PAY_ON_ARRIVAL" && b.paymentStatus === "PENDING" ? '<span class="bk-badge bk-PENDING">Paiement à l’arrivée</span>' : b.paymentStatus ? `<span class="bk-badge bk-${esc(b.paymentStatus)}">${esc(PAY_LABELS[b.paymentStatus] || labels[b.paymentStatus] || b.paymentStatus)}</span>` : "";
  /** Noms des passagers d’un vol, enregistrés dans les critères de la ligne. */
  const PAX = { ADULT: "adulte", CHILD: "enfant", INFANT: "bébé" };
  const passengerNames = i => { try { const c = JSON.parse(i.travelCriteria || "{}"); if (Array.isArray(c.passengerDetails) && c.passengerDetails.length) return c.passengerDetails.map(p => `${p.name} (${PAX[p.category] || "adulte"})`); return Array.isArray(c.passengerNames) ? c.passengerNames : []; } catch { return []; } };
  const dayShort = value => value ? new Date(value + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "—";
  const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;
  const guests = (a, c) => [a ? plural(a, "adulte") : "", c ? plural(c, "enfant") : ""].filter(Boolean).join(", ") || "—";
  const isFlightSupplier = role => role === "SUPPLIER" && ((window.AtlasSupplierCategory || window.Auth?.getUser?.()?.supplierCategory) === "FLIGHT");
  /** Réservation de vol (libellés « passagers enregistrés » au lieu de « client arrivé »). */
  const isFlightBooking = b => (b.items || []).some(i => i.offerType === "FLIGHT") || (b.offerTypes || []).includes("FLIGHT");
  const isExcursionSupplier = role => role === "SUPPLIER" && ((window.AtlasSupplierCategory || window.Auth?.getUser?.()?.supplierCategory) === "EXCURSION");
  const isExcursionBooking = b => (b.items || []).some(i => i.offerType === "EXCURSION") || (b.offerTypes || []).includes("EXCURSION");
  /** Adultes / enfants d'une ligne d'excursion. */
  const groupOf = i => { try { const c = JSON.parse(i.travelCriteria || "{}"); const children = Number(c.children) || 0; return { adults: Number(c.adults) || Math.max(1, (i.quantity || 1) - children), children }; } catch { return { adults: i.quantity || 1, children: 0 }; } };
  const isTaxiSupplier = role => role === "SUPPLIER" && ((window.AtlasSupplierCategory || window.Auth?.getUser?.()?.supplierCategory) === "TAXI_TRANSFER");
  const isTaxiBooking = b => (b.items || []).some(i => i.offerType === "TAXI_TRANSFER") || (b.offerTypes || []).includes("TAXI_TRANSFER");
  /** Critères d'une ligne de transfert : trajet, aller-retour, passagers, vol. */
  const transferOf = i => { try { const c = JSON.parse(i.travelCriteria || "{}"); return { from: c.taxiFrom || "", to: c.taxiTo || "", round: c.taxiTrip === "round", back: c.taxiReturn || "", passengers: Number(c.taxiPassengers || c.passengers) || 1, flight: c.flightNumber || "" }; } catch { return {}; } };
  const isCarSupplier = role => role === "SUPPLIER" && ((window.AtlasSupplierCategory || window.Auth?.getUser?.()?.supplierCategory) === "CAR");
  const isCarBooking = b => (b.items || []).some(i => i.offerType === "CAR") || (b.offerTypes || []).includes("CAR");
  /** Critères d'une ligne de location : lieux et conducteur. */
  const rentalOf = i => { try { const c = JSON.parse(i.travelCriteria || "{}"); return { pickup: c.pickup || c.pickupLocation || "", dropoff: c.dropoff || c.dropoffLocation || "", driverName: c.driverName || "", driverAge: /^[0-9]{2}$/.test(String(c.driverAge || "")) ? c.driverAge : "" }; } catch { return {}; } };
  const rentalDaysOf = (a, b) => { const ms = new Date(b) - new Date(a); return ms > 0 ? Math.max(1, Math.ceil(ms / 86400000)) : 1; };
  /** Location remise, non restituée, heure de retour dépassée. */
  const isLateReturn = (checkedInAt, returnedAt, returnAt, status) => !!checkedInAt && !returnedAt && !!returnAt && new Date(returnAt) < new Date() && !["CANCELLED", "EXPIRED"].includes(status);
  const isHotelSupplier = role => role === "SUPPLIER" && ((window.AtlasSupplierCategory || window.Auth?.getUser?.()?.supplierCategory) === "HOTEL");
  const isoDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };
  const loading = root => { root.innerHTML = '<div class="bk-loading" role="status" aria-live="polite"><div></div><div></div><p>Chargement des réservations…</p></div>'; };
  function error(root, err, retry) {
    root.innerHTML = `<section class="bk-empty" role="alert"><h3>Chargement impossible</h3><p>${esc(err.message)}</p><button class="bk-button">Réessayer</button></section>`;
    root.querySelector("button").onclick = retry;
  }
  const url = (page, id) => `${location.pathname.includes("/client/") ? "./index.html" : "./client/index.html"}?page=${page}${id ? "&id=" + encodeURIComponent(id) : ""}`;
  function notify(message) {
    const el = document.createElement("div"); el.className = "bk-toast"; el.role = "status"; el.textContent = message;
    document.body.append(el); setTimeout(() => el.remove(), 4000);
  }
  async function download(id, reference) {
    const response = await fetch(api.baseUrl() + "/api/bookings/" + encodeURIComponent(id) + "/voucher", { headers: { Authorization: "Bearer " + Auth.getToken(), Accept: "application/pdf" } });
    if (response.status === 401) Auth.logout();
    if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || "Téléchargement impossible"); }
    const objectUrl = URL.createObjectURL(await response.blob());
    const a = document.createElement("a"); a.href = objectUrl; a.download = reference + ".pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
  /* Fiche de réservation fournisseur : document A4 autonome (bandeau Atlas Voyage, établissement, client, séjour, montants, signatures). */
  const ASSET_ROOT = new URL("../../", document.currentScript ? document.currentScript.src : location.href);
  const SHEET_CSS = 'table.state td{height:30px;border:1px solid #d6dce8}table.state td:first-child{width:70px}@page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}html{color-scheme:light;background:#fff}'
    + 'body{background:#fff;font:11.5px/1.5 "Segoe UI",Arial,sans-serif;color:#0f1b3d;margin:0}.page{min-height:297mm;display:flex;flex-direction:column}'
    + '.band{background:#0b2e6b;color:#fff;padding:22px 34px 20px;display:flex;justify-content:space-between;align-items:center;gap:24px;border-bottom:4px solid #ffbd00}'
    + '.band img{height:62px;display:block;margin-left:-8px}.band .doc{text-align:right}.band h2{margin:0;font-size:19px;letter-spacing:1.5px}.band .ref{color:#ffbd00;font-size:15px;font-weight:700;margin-top:2px}.band .muted{color:#c7d4ec}'
    + '.body{padding:22px 34px 0;flex:1}.muted{color:#667085}.small{font-size:10px}'
    + '.pill{display:inline-block;margin-top:6px;padding:2px 10px;border-radius:99px;font-size:10px;font-weight:700;background:#e7eefc;color:#0b4fa8}.pill.CONFIRMED,.pill.COMPLETED{background:#e3f6ec;color:#087353}.pill.CANCELLED,.pill.EXPIRED{background:#fde8e8;color:#b42318}.pill.PENDING{background:#fff3cf;color:#8a5a00}'
    + '.parties{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:12px}.box{border:1px solid #e3e8f0;border-radius:10px;padding:11px 13px;background:#fafbfd}.box h3{margin:0 0 6px;font-size:9px;letter-spacing:1.3px;text-transform:uppercase;color:#667085}.box strong{font-size:12.5px}'
    + '.est{display:flex;gap:10px;align-items:flex-start}.est img{width:44px;height:44px;object-fit:contain;border-radius:8px;background:#fff;border:1px solid #e3e8f0}'
    + 'h4{margin:20px 0 6px;font-size:10px;letter-spacing:1.3px;text-transform:uppercase;color:#0b2e6b}'
    + 'table{width:100%;border-collapse:collapse;font:inherit}td{font-size:11.5px}th{background:#0b2e6b;color:#fff;font-size:9.5px;text-transform:uppercase;letter-spacing:.7px;text-align:left;padding:8px 10px}th:first-child{border-radius:8px 0 0 0}th:last-child{border-radius:0 8px 0 0}'
    + 'td{padding:10px;border-bottom:1px solid #eef1f5;vertical-align:top}tbody tr:nth-child(even) td{background:#fafbfd}.r{text-align:right;white-space:nowrap}'
    + '.sum{display:grid;grid-template-columns:1fr 280px;gap:18px;margin-top:14px;align-items:start}.totals{border:1px solid #e3e8f0;border-radius:10px;padding:10px 14px}.totals p{display:flex;justify-content:space-between;margin:4px 0}'
    + '.totals .grand{font-size:15px;font-weight:800;color:#0b2e6b;border-top:2px solid #0b2e6b;padding-top:8px;margin-top:8px}'
    + '.due{padding:10px 14px;border-radius:10px;background:#fff3cf;color:#7a4f00;font-weight:700}.note{margin-top:10px;padding:10px 14px;border-left:3px solid #ffbd00;background:#fafbfd;border-radius:0 8px 8px 0}'
    + '.sign{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:24px}.sign div{border:1px dashed #c5cedb;border-radius:10px;height:84px;padding:10px;color:#667085;font-size:10px}'
    + 'footer{margin-top:22px;padding:12px 34px;background:#f4f6f9;color:#667085;font-size:9.5px;display:flex;justify-content:space-between;gap:16px}';
  const PAY_METHOD = { PAY_ON_ARRIVAL: "Paiement à l’arrivée", ONLINE: "Paiement en ligne", CARD: "Carte bancaire" };
  const absolute = url => !url ? "" : /^(https?:|data:)/.test(url) ? url : (url.startsWith("/") ? api.baseUrl() + url : new URL(url, ASSET_ROOT).href);
  async function printSheet(b) {
    const user = Auth.getUser() || {};
    const profile = await api.get("/api/suppliers/me/profile").catch(() => null) || {};
    const company = profile.companyName || user.fullName || "Fournisseur";
    const legal = [profile.legalForm, profile.registrationNumber && "RC " + profile.registrationNumber, profile.ice && "ICE " + profile.ice, profile.taxId && "IF " + profile.taxId].filter(Boolean).join(" · ");
    const address = [profile.address, profile.city?.name].filter(Boolean).join(", ");
    const hotel = b.items.some(i => i.checkInDate);
    const car = isCarBooking(b), transfer = isTaxiBooking(b) && !car, outing = isExcursionBooking(b) && !car && !transfer && !hotel;
    const rows = b.items.map(i => {
      if (i.offerType === "EXCURSION") {
        const g = groupOf(i);
        return "<tr><td><strong>" + esc(i.title) + "</strong><div class='muted small'>" + plural(g.adults, "adulte") + (g.children ? " · " + plural(g.children, "enfant") : "") + "</div></td>"
          + "<td><div><span class='muted small'>Départ</span> " + date(i.serviceStartAt) + "</div><div><span class='muted small'>Retour prévu</span> " + date(i.serviceEndAt) + "</div></td>"
          + "<td class='r'>" + money(i.unitPrice) + "<div class='muted small'>/ adulte</div></td><td class='r'><strong>" + money(i.lineTotal) + "</strong></td></tr>";
      }
      if (i.offerType === "TAXI_TRANSFER") {
        const t = transferOf(i);
        return "<tr><td><strong>" + esc(i.title) + "</strong><div class='muted small'>" + esc(t.from || "?") + " → " + esc(t.to || "?") + "</div><div class='small'>" + plural(t.passengers, "passager") + " · " + plural(i.quantity, "véhicule") + (t.flight ? " · Vol " + esc(t.flight) : "") + "</div></td>"
          + "<td><div><span class='muted small'>" + (t.round ? "Aller" : "Prise en charge") + "</span> " + date(i.serviceStartAt) + "</div>" + (t.round && t.back ? "<div><span class='muted small'>Retour</span> " + date(t.back) + "</div>" : "") + "</td>"
          + "<td class='r'>" + money(i.unitPrice) + "<div class='muted small'>/ véhicule" + (t.round ? " (aller-retour)" : "") + "</div></td><td class='r'><strong>" + money(i.lineTotal) + "</strong></td></tr>";
      }
      if (i.offerType === "CAR") {
        const r = rentalOf(i), days = rentalDaysOf(i.serviceStartAt, i.serviceEndAt);
        return "<tr><td><strong>" + esc(i.title) + "</strong><div class='muted small'>" + plural(i.quantity, "véhicule") + " · " + plural(days, "jour") + "</div>"
          + (r.driverName ? "<div class='small'>Conducteur : " + esc(r.driverName) + (r.driverAge ? " (" + r.driverAge + " ans)" : "") + "</div>" : "") + "</td>"
          + "<td><div><span class='muted small'>Prise en charge</span> " + date(i.serviceStartAt) + "</div>" + (r.pickup ? "<div class='muted small'>" + esc(r.pickup) + "</div>" : "")
          + "<div><span class='muted small'>Restitution</span> " + date(i.serviceEndAt) + "</div>" + (r.dropoff ? "<div class='muted small'>" + esc(r.dropoff) + "</div>" : "") + "</td>"
          + "<td class='r'>" + money(Number(i.lineTotal) / Math.max(1, days * (i.quantity || 1))) + "<div class='muted small'>/ véhicule / jour</div></td><td class='r'><strong>" + money(i.lineTotal) + "</strong></td></tr>";
      }
      const perNight = i.checkInDate && i.nights && i.rooms ? Number(i.lineTotal) / (i.nights * i.rooms) : null;
      const what = i.checkInDate
        ? "<strong>" + esc(i.title) + "</strong><div class='muted small'>" + plural(i.rooms, "chambre") + " · " + guests(i.adults, i.children) + "</div>"
        : i.offerType === "FLIGHT"
        ? "<strong>" + esc(i.title) + "</strong><div class='muted small'>" + plural(i.quantity, "passager") + "</div>" + (passengerNames(i).length ? "<div class='small'>" + passengerNames(i).map(n => esc(n)).join("<br>") + "</div>" : "")
        : "<strong>" + esc(i.title) + "</strong><div class='muted small'>Quantité : " + i.quantity + "</div>";
      const when = i.checkInDate
        ? "<div><span class='muted small'>Arrivée</span> " + day(i.checkInDate) + "</div><div><span class='muted small'>Départ</span> " + day(i.checkOutDate) + "</div><div class='muted small'>" + plural(i.nights, "nuit") + "</div>"
        : date(i.serviceStartAt) + "<br><span class='muted small'>au</span> " + date(i.serviceEndAt);
      return "<tr><td>" + what + "</td><td>" + when + "</td><td class='r'>" + (perNight !== null ? money(perNight) + "<div class='muted small'>/ chambre / nuit</div>" : money(i.unitPrice)) + "</td><td class='r'><strong>" + money(i.lineTotal) + "</strong></td></tr>";
    }).join("");
    const active = !["CANCELLED", "EXPIRED"].includes(b.status);
    const unpaid = active && !["PAID", "REFUNDED", "PARTIALLY_REFUNDED"].includes(b.paymentStatus);
    const supplierLogo = profile.logoUrl ? "<img src='" + esc(absolute(profile.logoUrl)) + "' alt=''>" : "";
    const html = "<!doctype html><html lang='fr'><head><meta charset='utf-8'><title>" + (outing ? "Bon d’excursion " : transfer ? "Bon de transfert " : car ? "Contrat de location " : hotel ? "Bon de séjour " : "Bon de réservation ") + esc(b.reference) + "</title><style>" + SHEET_CSS + "</style></head><body><div class='page'>"
      + "<div class='band'><img src='" + esc(new URL("images/logo.png", ASSET_ROOT).href) + "' alt='Atlas Voyage'>"
      + "<div class='doc'><h2>" + (outing ? "BON D’EXCURSION" : transfer ? "BON DE TRANSFERT" : car ? "CONTRAT DE LOCATION" : hotel ? "BON DE SÉJOUR" : "BON DE RÉSERVATION") + "</h2><div class='ref'>" + esc(b.reference) + "</div><div class='muted small'>Réservée le " + clockDate(b.createdAt) + "</div><span class='pill " + esc(b.status) + "'>" + esc(labels[b.status] || b.status) + "</span></div></div>"
      + "<div class='body'><div class='parties'>"
      + "<div class='box'><h3>" + (car ? "Loueur" : transfer ? "Transporteur" : outing ? "Prestataire" : "Établissement") + "</h3><div class='est'>" + supplierLogo + "<div><strong>" + esc(company) + "</strong>"
      + (address ? "<div>" + esc(address) + "</div>" : "") + (profile.contactPhone || user.phone ? "<div>Tél. " + esc(profile.contactPhone || user.phone) + "</div>" : "") + (user.email ? "<div>" + esc(user.email) + "</div>" : "")
      + (legal ? "<div class='muted small'>" + esc(legal) + "</div>" : "") + "</div></div></div>"
      + "<div class='box'><h3>Client</h3><strong>" + esc(b.clientName) + "</strong>" + (b.clientEmail ? "<div>" + esc(b.clientEmail) + "</div>" : "") + (b.contactPhone ? "<div>Tél. " + esc(b.contactPhone) + "</div>" : "") + "</div>"
      + "<div class='box'><h3>Règlement</h3><strong>" + esc(PAY_METHOD[b.paymentMethod] || b.paymentMethod || "—") + "</strong><div>" + esc(PAY_LABELS[b.paymentStatus] || labels[b.paymentStatus] || b.paymentStatus || "—") + "</div>" + (b.confirmedAt ? "<div class='muted small'>Confirmée le " + clockDate(b.confirmedAt) + "</div>" : "") + "</div></div>"
      + "<h4>" + (outing ? "Détail de l’excursion" : transfer ? "Détail du transfert" : car ? "Détail de la location" : hotel ? "Détail du séjour" : "Détail de la réservation") + "</h4>"
      + "<table><thead><tr><th>" + (outing ? "Excursion" : transfer ? "Trajet" : car ? "Véhicule" : hotel ? "Hébergement" : "Prestation") + "</th><th>" + (outing || transfer ? "Horaires" : car ? "Prise en charge · restitution" : hotel ? "Séjour" : "Dates") + "</th><th class='r'>Tarif</th><th class='r'>Montant TTC</th></tr></thead><tbody>" + rows + "</tbody></table>"
      + "<div class='sum'><div>" + (unpaid && b.paymentMethod === "PAY_ON_ARRIVAL" ? "<div class='due'>Montant à encaisser " + (car || transfer ? "à la prise en charge" : outing ? "au départ" : "à l’arrivée") + " : " + money(b.total) + "</div>" : "")
      + (b.notes ? "<div class='note'><strong>Demande du client :</strong> " + esc(b.notes) + "</div>" : "")
      + (b.cancellationReason ? "<div class='note'><strong>Motif d’annulation :</strong> " + esc(b.cancellationReason) + "</div>" : "") + "</div>"
      + "<div class='totals'><p><span>Sous-total TTC</span><span>" + money(b.subtotal) + "</span></p>" + (Number(b.packDiscount) > 0 ? "<p><span>Remise pack (Atlas Voyage)</span><span>− " + money(b.packDiscount) + "</span></p>" : "") + (Number(b.discount) > 0 ? "<p><span>Remise " + esc(b.promoCode || "") + "</span><span>− " + money(b.discount) + "</span></p>" : "") + "<p class='grand'><span>Total TTC</span><span>" + money(b.total) + "</span></p></div></div>"
      + (car ? "<h4>État du véhicule</h4><table class='state'><thead><tr><th></th><th>Kilométrage</th><th>Carburant</th><th>Observations (rayures, dégâts…)</th></tr></thead><tbody><tr><td><strong>Départ</strong></td><td></td><td></td><td></td></tr><tr><td><strong>Retour</strong></td><td></td><td></td><td></td></tr></tbody></table>" : "")
      + "<div class='sign'><div>" + (car ? "Signature du conducteur" : "Visa du client") + "</div><div>" + (outing ? "Nom et signature du guide" : transfer ? "Nom et signature du chauffeur" : "Cachet et signature " + (car ? "du loueur" : "de l’établissement")) + "</div></div></div>"
      + "<footer><span>Atlas Voyage · document émis pour " + esc(company) + " · montants en MAD, TTC.</span><span>Édité le " + new Date().toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) + "</span></footer></div></body></html>";
    const frame = document.createElement("iframe"); frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0"; document.body.append(frame);
    frame.contentDocument.open(); frame.contentDocument.write(html); frame.contentDocument.close();
    let printed = false;
    const go = () => { if (printed) return; printed = true; frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 1500); };
    const images = [...frame.contentDocument.images].filter(img => !img.complete);
    if (images.length) { let left = images.length; images.forEach(img => img.onload = img.onerror = () => { if (--left === 0) go(); }); setTimeout(go, 3000); } else setTimeout(go, 150);
  }
  function actions(booking, role) {
    const car = isCarBooking(booking);
    return `${booking.canCheckIn ? `<button class="bk-button" data-bk-action="check-in">${window.AtlasIcons ? AtlasIcons.html(car ? "car" : "circle-check") : ""}${car ? "Véhicule remis" : isTaxiBooking(booking) ? "Client pris en charge" : isExcursionBooking(booking) ? "Participants présents" : isFlightBooking(booking) ? "Passagers enregistrés" : "Client arrivé"}</button>` : ""}
      ${booking.canReturn ? `<button class="bk-button bk-success" data-bk-action="vehicle-returned">${window.AtlasIcons ? AtlasIcons.html("rotate-ccw") : ""}${car ? "Véhicule restitué" : "Retour effectué"}</button>` : ""}
      ${booking.canCollect ? `<button class="bk-button bk-success" data-bk-action="collect">${window.AtlasIcons ? AtlasIcons.html("banknote") : ""}Encaisser ${money(booking.total)}</button>` : ""}
      ${booking.canMarkNoShow ? `<button class="bk-button bk-danger" data-bk-action="no-show">${window.AtlasIcons ? AtlasIcons.html("user-x") : ""}${isFlightBooking(booking) ? "Passagers non présentés" : "Non présenté"}</button>` : ""}
      ${booking.voucherAvailable ? '<button class="bk-button" data-bk-action="voucher">Télécharger le voucher PDF</button>' : ""}
      ${["ADMIN", "AGENT"].includes(role) && booking.status === "PENDING" && booking.paymentStatus === "PAID" ? '<button class="bk-button" data-bk-action="confirm">Confirmer</button>' : ""}
      ${role === "AGENT" && ["PENDING", "CONFIRMED"].includes(booking.status) && !booking.checkedInAt && booking.paymentStatus !== "PAID" ? `<button class="bk-button bk-secondary" data-bk-action="modify">${window.AtlasIcons ? AtlasIcons.html("edit") : ""}Modifier</button>` : ""}
      ${booking.canCancel ? '<button class="bk-button bk-danger" data-bk-action="cancel">Annuler la réservation</button>' : ""}
      ${role === "CLIENT" ? `<a class="bk-button bk-secondary" href="?page=tickets&booking=${booking.id}">${window.AtlasIcons ? AtlasIcons.html("messages-square") : ""}Une question sur cette réservation ?</a>` : ""}
      ${role === "SUPPLIER" ? `<button class="bk-button bk-secondary" data-bk-action="print">${window.AtlasIcons ? AtlasIcons.html("printer") : ""}Imprimer / PDF</button>` : ""}`;
  }
  /** Après une annulation : remboursement effectué, partiel ou en cours de traitement par l'équipe. */
  function refundNote(b) {
    if (b.paymentStatus === "REFUNDED") return `<p class="bk-info bk-info--ok">Remboursement effectué : ${money(b.total)} seront recrédités sur votre carte sous quelques jours.</p>`;
    if (b.paymentStatus === "PARTIALLY_REFUNDED") return '<p class="bk-info">Remboursement partiel effectué. Pour toute question, contactez le support.</p>';
    if (b.paymentStatus === "PAID") return '<p class="bk-info">Remboursement en cours : l’équipe Atlas Voyage traite le remboursement de votre paiement.</p>';
    return "";
  }
  /** Règle d'annulation lisible : date limite précise, ou délai dépassé avec renvoi vers le support. */
  function cancellationNote(b) {
    if (b.scheduleChangedAt) return "Annulation sans frais possible jusqu’au départ (changement d’horaire).";
    if (b.cancellationHours < 0) return "Réservation non annulable (conditions de l’offre). Pour toute demande, contactez le support.";
    const deadline = b.serviceStartAt ? new Date(new Date(b.serviceStartAt).getTime() - b.cancellationHours * 3600000) : null;
    if (b.canCancel) return deadline ? `Annulation gratuite jusqu’au ${date(deadline)}.` : `Annulation gratuite jusqu’à ${b.cancellationHours} h avant le début du service.`;
    return `Le délai d’annulation gratuite est dépassé${deadline ? ` (jusqu’au ${date(deadline)})` : ""}. Pour toute demande, contactez le support.`;
  }
  function detailHtml(b, role) {
    return `<article class="bk-detail"><header><div><small>RÉSERVATION</small><h2>${esc(b.reference)}</h2><p>${esc(b.clientName)}${b.clientEmail && !lean(role) ? " · " + esc(b.clientEmail) : ""}</p></div>${badge(b.status)}</header>
${b.checkedInAt ? `<p class="bk-arrival bk-arrival--in">${window.AtlasIcons ? AtlasIcons.html("circle-check") : ""}${isCarBooking(b) ? "Véhicule remis" : isTaxiBooking(b) ? "Client pris en charge" : isExcursionBooking(b) ? "Participants présents" : isFlightBooking(b) ? "Passagers enregistrés" : "Client arrivé"} le ${clockDate(b.checkedInAt)}</p>` : ""}${isCarBooking(b) && isLateReturn(b.checkedInAt, b.returnedAt, b.serviceEndAt, b.status) ? `<p class="bk-arrival bk-arrival--noshow">${window.AtlasIcons ? AtlasIcons.html("clock") : ""}Retour en retard : le véhicule devait être restitué le ${clockDate(b.serviceEndAt)}.</p>` : ""}${b.returnedAt ? `<p class="bk-arrival bk-arrival--in">${window.AtlasIcons ? AtlasIcons.html("rotate-ccw") : ""}${isCarBooking(b) ? "Véhicule restitué" : "Trajet retour effectué"} le ${clockDate(b.returnedAt)}</p>` : ""}${b.noShowAt ? `<p class="bk-arrival bk-arrival--noshow">${window.AtlasIcons ? AtlasIcons.html("user-x") : ""}${isFlightBooking(b) ? "Passagers non présentés" : "Client non présenté"}, déclaré le ${clockDate(b.noShowAt)} : ${isFlightBooking(b) ? "les sièges ont été remis en vente" : isCarBooking(b) ? "les jours de location ont été remis en vente" : isTaxiBooking(b) ? "le véhicule a été libéré" : isExcursionBooking(b) ? "les places ont été remises en vente" : "les nuits ont été remises en vente"}.</p>` : ""}
${role === "CLIENT" && b.scheduleChangedAt && ["PENDING", "CONFIRMED"].includes(b.status) ? `<div class="bk-schedule-change" role="alert"><strong>${window.AtlasIcons ? AtlasIcons.html("clock") : ""}Votre vol a changé d’horaire</strong><p>Nouveau départ : <strong>${date(b.serviceStartAt)}</strong>. Acceptez ce nouvel horaire ou annulez sans frais.</p><div class="bk-actions"><button class="bk-button" data-bk-action="accept-change">Accepter le nouvel horaire</button><button class="bk-button bk-danger" data-bk-action="cancel">Annuler sans frais</button></div></div>` : ""}
      <ol class="bk-timeline"><li>Créée<small>${clockDate(b.createdAt)}</small></li>${b.confirmedAt ? `<li>Confirmée<small>${clockDate(b.confirmedAt)}</small></li>` : ""}${b.checkedInAt ? `<li>${isCarBooking(b) ? "Véhicule remis" : isTaxiBooking(b) ? "Prise en charge" : isExcursionBooking(b) ? "Participants présents" : "Arrivée"}<small>${clockDate(b.checkedInAt)}</small></li>` : ""}${b.returnedAt ? `<li>${isCarBooking(b) ? "Véhicule restitué" : "Retour effectué"}<small>${clockDate(b.returnedAt)}</small></li>` : ""}${["CANCELLED", "EXPIRED", "COMPLETED"].includes(b.status) ? `<li>${esc(labels[b.status])}<small>${b.cancelledAt ? clockDate(b.cancelledAt) : b.status === "EXPIRED" ? clockDate(b.expiresAt) : date(b.serviceEndAt)}</small></li>` : ""}</ol>
      ${(b.contactPhone || b.notes) && role !== "CLIENT" ? `<div class="bk-contact">${b.contactPhone ? `<p><span>Téléphone du client</span><a href="tel:${esc(b.contactPhone)}">${esc(b.contactPhone)}</a></p>` : ""}${b.notes ? `<p><span>Note du client</span><q>${esc(b.notes)}</q></p>` : ""}</div>` : ""}
      <div class="bk-items">${b.items.map(i => `<section class="bk-item ${i.parentItemId ? "bk-child" : ""}"><div>${role !== "SUPPLIER" && i.offerType ? typeChip(i.offerType) : ""}<h3>${esc(i.title)}</h3>${i.checkInDate
        ? `<p class="bk-stay"><span>Arrivée <strong>${day(i.checkInDate)}</strong></span><span>Départ <strong>${day(i.checkOutDate)}</strong></span></p><small>${plural(i.nights, "nuit")} · ${plural(i.rooms, "chambre")} · ${guests(i.adults, i.children)}${i.roomTypeName && !String(i.title || "").includes(i.roomTypeName) ? " · " + esc(i.roomTypeName) : ""}</small>`
        : i.offerType === "EXCURSION" ? (() => { const g = groupOf(i); return `<p class="bk-stay"><span>Départ <strong>${date(i.serviceStartAt)}</strong></span><span>Retour prévu <strong>${date(i.serviceEndAt)}</strong></span></p><small>${plural(g.adults, "adulte")}${g.children ? " · " + plural(g.children, "enfant") : ""}${i.parentItemId ? " · Prestation incluse dans le bundle" : ""}</small>`; })()
        : i.offerType === "TAXI_TRANSFER" ? (() => { const t = transferOf(i); return `<p class="bk-stay"><span>${t.round ? "Aller" : "Prise en charge"} <strong>${date(i.serviceStartAt)}</strong></span>${t.round && t.back ? `<span>Retour <strong>${date(t.back)}</strong></span>` : ""}</p><small>${t.from || t.to ? esc(t.from || "?") + " → " + esc(t.to || "?") + " · " : ""}${plural(t.passengers, "passager")} · ${plural(i.quantity, "véhicule")}${t.flight ? " · Vol " + esc(t.flight) : ""}${i.parentItemId ? " · Prestation incluse dans le bundle" : ""}</small>`; })()
        : i.offerType === "CAR" ? (() => { const r = rentalOf(i); return `<p class="bk-stay"><span>Prise en charge <strong>${date(i.serviceStartAt)}</strong>${r.pickup ? ` · ${esc(r.pickup)}` : ""}</span><span>Restitution <strong>${date(i.serviceEndAt)}</strong>${r.dropoff ? ` · ${esc(r.dropoff)}` : ""}</span></p><small>${plural(i.quantity, "véhicule")} · ${plural(rentalDaysOf(i.serviceStartAt, i.serviceEndAt), "jour")}${r.driverName ? " · Conducteur : " + esc(r.driverName) : ""}${r.driverAge ? " (" + r.driverAge + " ans)" : ""}${i.parentItemId ? " · Prestation incluse dans le bundle" : ""}</small>`; })()
        : `<p>${date(i.serviceStartAt)} → ${date(i.serviceEndAt)}</p><small>${i.offerType === "FLIGHT" ? plural(i.quantity, "passager") : i.offerType === "EXCURSION" ? plural(i.quantity, "participant") : "Quantité : " + i.quantity}${i.parentItemId ? " · Prestation incluse dans le bundle" : ""}</small>${passengerNames(i).length ? `<p class="bk-passengers"><span>Passagers</span>${passengerNames(i).map(n => esc(n)).join(" · ")}</p>` : ""}`}</div><strong>${money(i.lineTotal)}</strong></section>`).join("")}</div>
      <div class="bk-totals"><p><span>Sous-total TTC</span><strong>${money(b.subtotal)}</strong></p>${Number(b.packDiscount) > 0 ? `<p><span>Remise pack (offerte par Atlas Voyage)</span><strong>− ${money(b.packDiscount)}</strong></p>` : ""}${Number(b.discount) > 0 ? `<p><span>Remise ${esc(b.promoCode || "")}</span><strong>− ${money(b.discount)}</strong></p>` : ""}<p class="bk-total"><span>Total TTC</span><strong>${money(b.total)}</strong></p></div>
      ${role === "CLIENT" && ["PENDING", "CONFIRMED"].includes(b.status) && !b.checkedInAt ? `<p class="bk-note${b.canCancel || b.scheduleChangedAt ? "" : " bk-note--warn"}">${cancellationNote(b)}</p>` : ""}
      <p class="bk-payline"><span>Méthode : ${b.paymentMethod === "PAY_ON_ARRIVAL" ? "Paiement à l’arrivée" : "Paiement en ligne"}</span><span>Paiement : ${payBadge(b)}</span></p>
      ${b.status === "PENDING" && b.expiresAt ? `<p class="bk-info">À confirmer avant le ${clockDate(b.expiresAt)}. La capacité sera libérée après ce délai.${role === "CLIENT" ? " Finalisez votre paiement sandbox avant cette échéance." : ""}</p>` : ""}
      ${b.cancellationReason ? `<p>Motif d’annulation : ${esc(b.cancellationReason)}</p>` : ""}
      ${role === "CLIENT" && ["CANCELLED", "EXPIRED"].includes(b.status) ? refundNote(b) : ""}
      ${lean(role) ? "" : '<p class="bk-note">L’annulation client dépend du délai applicable avant le premier service ; les actions disponibles sont vérifiées par le serveur. Prix TTC en MAD.</p>'}
      <div class="bk-actions">${actions(b, role)}</div><p class="bk-feedback" role="status"></p></article>`;
  }
  /** Confirmation d'une action de l'établissement ; résout { note } ou null si l'utilisateur renonce. */
  function confirmAction({ title, text, confirm, danger = false, note = false }) {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog"); dialog.className = "bk-dialog";
      dialog.innerHTML = `<form><h2>${esc(title)}</h2><p>${text}</p>${note ? '<label>Note (facultatif)<textarea name="note" maxlength="500" placeholder="Ex. reçu n° 1234, espèces"></textarea></label>' : ""}<div class="bk-actions"><button type="button" class="bk-button bk-secondary">Annuler</button><button type="submit" class="bk-button ${danger ? "bk-danger" : ""}">${esc(confirm)}</button></div></form>`;
      document.body.append(dialog); let result = null;
      dialog.addEventListener("close", () => { dialog.remove(); resolve(result); }); dialog.showModal();
      dialog.querySelector('button[type="button"]').onclick = () => dialog.close();
      dialog.querySelector("form").onsubmit = event => { event.preventDefault(); result = { note: dialog.querySelector("textarea")?.value.trim() || null }; dialog.close(); };
    });
  }
  function cancelDialog(booking, role, onSuccess) {
    const required = ["ADMIN", "AGENT"].includes(role), dialog = document.createElement("dialog");
    dialog.className = "bk-dialog";
    dialog.innerHTML = `<form><h2>Annuler ${esc(booking.reference)} ?</h2><p>Les capacités réservées seront libérées.</p><label>Motif ${required ? "(obligatoire)" : "(facultatif)"}<textarea name="reason" maxlength="1000" ${required ? "required" : ""}></textarea></label><p role="alert" class="bk-feedback"></p><div class="bk-actions"><button type="button" class="bk-button bk-secondary">Conserver la réservation</button><button type="submit" class="bk-button bk-danger">Confirmer l’annulation</button></div></form>`;
    document.body.append(dialog); dialog.addEventListener("close", () => dialog.remove()); dialog.showModal();
    dialog.querySelector('button[type="button"]').onclick = () => dialog.close();
    dialog.querySelector("form").onsubmit = async event => {
      event.preventDefault(); const submit = dialog.querySelector('button[type="submit"]'); submit.disabled = true;
      try { await api.post("/api/bookings/" + booking.id + "/cancel", { reason: dialog.querySelector("textarea").value.trim() || null }); dialog.close(); notify("Réservation annulée et capacité libérée"); onSuccess(); }
      catch (err) { dialog.querySelector(".bk-feedback").textContent = err.message; submit.disabled = false; }
    };
  }
  /** Actions de l’établissement sur une réservation (avec confirmation) ; réutilisées par la page Réception. */
  async function arrivalAction(b, action, reload) {
    if (action === "check-in" && isCarBooking(b)) {
      if (await confirmAction({ title: "Remettre le véhicule ?", text: `Le véhicule de la réservation <strong>${esc(b.reference)}</strong> est remis à ${esc(b.clientName)}. Vérifiez le permis du conducteur et l’état du véhicule.`, confirm: "Confirmer la remise" })) {
        await api.post("/api/bookings/" + b.id + "/check-in", {}); notify("Remise du véhicule enregistrée"); reload();
      }
      return;
    }
    if (action === "check-in" && isExcursionBooking(b)) {
      if (await confirmAction({ title: "Participants présents ?", text: `Les participants de la réservation <strong>${esc(b.reference)}</strong> sont au rendez-vous.`, confirm: "Confirmer la présence" })) {
        await api.post("/api/bookings/" + b.id + "/check-in", {}); notify("Présence enregistrée"); reload();
      }
      return;
    }
    if (action === "check-in" && isTaxiBooking(b)) {
      if (await confirmAction({ title: "Client pris en charge ?", text: `Le chauffeur a pris en charge ${esc(b.clientName)} pour la réservation <strong>${esc(b.reference)}</strong>.`, confirm: "Confirmer la prise en charge" })) {
        await api.post("/api/bookings/" + b.id + "/check-in", {}); notify("Prise en charge enregistrée"); reload();
      }
      return;
    }
    if (action === "vehicle-returned" && isTaxiBooking(b) && !isCarBooking(b)) {
      if (await confirmAction({ title: "Trajet retour effectué ?", text: `Le trajet retour de la réservation <strong>${esc(b.reference)}</strong> a été assuré pour ${esc(b.clientName)}.`, confirm: "Confirmer le retour" })) {
        await api.post("/api/bookings/" + b.id + "/vehicle-returned", {}); notify("Trajet retour enregistré"); reload();
      }
      return;
    }
    if (action === "vehicle-returned") {
      if (await confirmAction({ title: "Enregistrer la restitution ?", text: `Le véhicule de la réservation <strong>${esc(b.reference)}</strong> a été rendu par ${esc(b.clientName)}.`, confirm: "Confirmer la restitution" })) {
        await api.post("/api/bookings/" + b.id + "/vehicle-returned", {}); notify("Restitution du véhicule enregistrée"); reload();
      }
      return;
    }
    if (action === "check-in") {
      const flight = isFlightBooking(b);
      if (await confirmAction(flight
        ? { title: "Enregistrer les passagers ?", text: `Les passagers de la réservation <strong>${esc(b.reference)}</strong> se sont présentés à l’enregistrement.`, confirm: "Confirmer l’enregistrement" }
        : { title: "Enregistrer l’arrivée ?", text: `${esc(b.clientName)} est arrivé(e) pour la réservation <strong>${esc(b.reference)}</strong>.`, confirm: "Confirmer l’arrivée" })) {
        await api.post("/api/bookings/" + b.id + "/check-in", {}); notify(flight ? "Passagers enregistrés" : "Arrivée enregistrée"); reload();
      }
    }
    if (action === "no-show") {
      const flightNoShow = isFlightBooking(b);
      if (await confirmAction({ title: flightNoShow ? "Déclarer les passagers non présentés ?" : "Déclarer le client non présenté ?", text: `La réservation <strong>${esc(b.reference)}</strong> sera annulée et ${flightNoShow ? "ses sièges remis en vente" : isCarBooking(b) ? "le véhicule remis en location" : isTaxiBooking(b) ? "le véhicule libéré" : isExcursionBooking(b) ? "ses places remises en vente" : "ses nuits remises en vente"}. Cette action est définitive.`, confirm: "Déclarer non présenté", danger: true })) {
        await api.post("/api/bookings/" + b.id + "/no-show", {}); notify(flightNoShow ? "Passagers déclarés non présentés, sièges remis en vente" : isCarBooking(b) ? "Client déclaré non présenté, véhicule remis en location" : "Client déclaré non présenté, nuits remises en vente"); reload();
      }
    }
    if (action === "collect") {
      const answer = await confirmAction({ title: "Encaisser le paiement ?", text: `Montant reçu du client : <strong>${money(b.total)}</strong> (montant exact de la réservation ${esc(b.reference)}).`, confirm: "Confirmer l’encaissement", note: true });
      if (answer) {
        const key = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random().toString(16).slice(2);
        await api.post("/api/payments/for-booking/" + b.id + "/collect-cash", { amount: Number(b.total), note: answer.note }, { headers: { "Idempotency-Key": key } });
        notify("Paiement encaissé"); reload();
      }
    }
  }
  function bindDetail(root, b, role, reload) {
    root.querySelectorAll("[data-bk-action]").forEach(button => button.onclick = async () => {
      const action = button.dataset.bkAction, feedback = root.querySelector(".bk-feedback");
      if (action === "cancel") { cancelDialog(b, role, reload); return; }
      button.disabled = true;
      try {
        if (action === "voucher") await download(b.id, b.reference);
        if (action === "confirm") { await api.post("/api/bookings/" + b.id + "/confirm", {}); notify("Réservation confirmée"); reload(); }
        if (action === "print") await printSheet(b);
        if (["check-in", "no-show", "collect", "vehicle-returned"].includes(action)) await arrivalAction(b, action, reload);
        if (action === "modify") { await modifyAtCounter(b); return; }
        if (action === "accept-change") { await api.post("/api/bookings/" + b.id + "/accept-schedule-change", {}); notify("Nouvel horaire accepté"); reload(); }
      } catch (err) { feedback.textContent = err.message; }
      finally { button.disabled = false; }
    });
  }
  async function detail(root, id, role = Auth.getUser()?.role, options = {}) {
    const load = () => detail(root, id, role, options); loading(root);
    if (!/^\d+$/.test(String(id || ""))) { error(root, new Error("Identifiant de réservation absent. Ouvrez une réservation depuis la liste."), () => location.href = url("reservations")); return; }
    try {
      const b = await api.get("/api/bookings/" + id); if (!root.isConnected) return;
      root.innerHTML = `${options.confirmation ? '<h1>Votre réservation est enregistrée</h1><p>Retrouvez ci-dessous sa référence et son état réel.</p>' : ""}${detailHtml(b, role)}${role !== "SUPPLIER" ? '<section class="pm-booking-summary"></section>' : ""}`;
      if (role !== "SUPPLIER") PaymentsUI.summary(root.querySelector(".pm-booking-summary"), b.id, role);
      bindDetail(root, b, role, () => { load(); options.onChange?.(); });
    } catch (err) { if (root.isConnected) error(root, err, load); }
  }
  function drawer(id, role, refresh) {
    const dialog = document.createElement("dialog"); dialog.className = "bk-dialog bk-wide";
    dialog.innerHTML = '<button class="bk-close" aria-label="Fermer">×</button><div class="bk-drawer-content"></div>';
    document.body.append(dialog); dialog.addEventListener("close", () => dialog.remove()); dialog.querySelector("button").onclick = () => dialog.close(); dialog.showModal();
    detail(dialog.querySelector("div"), id, role, { onChange: refresh });
  }
  function list(root, role = Auth.getUser()?.role) {
    const staff = ["ADMIN", "AGENT"].includes(role), scope = staff ? "/admin" : role === "SUPPLIER" ? "/supplier" : "";
    let currentPage = 0, pageSize = 10, revision = 0;
    root.classList.add("bk-module");
    root.innerHTML = `<header class="bk-heading"><div>${lean(role) ? "" : "<small>VOS VOYAGES ATLAS VOYAGE</small>"}${staff ? `<small>AGENCE ATLAS VOYAGE</small><h1>Réservations</h1><p class="bk-sub">Toutes les réservations des clients, tous fournisseurs confondus.</p>` : `<h1>${role === "SUPPLIER" ? "Réservations reçues" : "Mes réservations"}</h1>`}</div></header>
      <div class="bk-tabs" role="group" aria-label="Filtrer par statut">${[["", "Toutes"], ["PENDING", "En attente"], ["CONFIRMED", "Confirmées"], ["COMPLETED", "Terminées"], ["CANCELLED", "Annulées"], ["EXPIRED", "Expirées"]].map(([s, label]) => `<button type="button" data-bk-status="${s}" class="${s ? "" : "active"}">${label}</button>`).join("")}</div>
      <form class="bk-filters${staff ? " bk-filters--staff" : ""}"><input type="hidden" name="status"><label>${role === "CLIENT" ? "Référence ou prestation" : role === "SUPPLIER" ? "Référence ou client" : "Référence, client ou prestation"}<input name="search" placeholder="${role === "CLIENT" ? "Ex. BK-2026-000004 ou Riad" : "Rechercher…"}"></label>
      ${isHotelSupplier(role)
        ? '<label>Arrivée du<input type="date" name="arrivalFrom"></label><label>au<input type="date" name="arrivalTo"></label><label>Chambre<select name="roomTypeId"><option value="">Toutes</option></select></label>'
        : isFlightSupplier(role)
        ? '<label>Départ du<input type="date" name="arrivalFrom"></label><label>au<input type="date" name="arrivalTo"></label><label>Vol<select name="offerId"><option value="">Tous les vols</option></select></label>'
        : isExcursionSupplier(role)
        ? '<label>Départ du<input type="date" name="arrivalFrom"></label><label>au<input type="date" name="arrivalTo"></label><label>Excursion<select name="offerId"><option value="">Toutes les excursions</option></select></label>'
        : isTaxiSupplier(role)
        ? '<label>Courses du<input type="date" name="rideFrom"></label><label>au<input type="date" name="rideTo"></label><label>Transfert<select name="offerId"><option value="">Tous les transferts</option></select></label>'
        : isCarSupplier(role)
        ? '<label>Prise en charge du<input type="date" name="arrivalFrom"></label><label>au<input type="date" name="arrivalTo"></label><label>Retour du<input type="date" name="departureFrom"></label><label>au<input type="date" name="departureTo"></label><label>Véhicule<select name="offerId"><option value="">Tous les véhicules</option></select></label>'
        : staff
        ? '<label>Prestation<select name="offerType"><option value="">Toutes</option><option value="HOTEL">Hôtels & riads</option><option value="FLIGHT">Vols</option><option value="CAR">Location de voiture</option><option value="TAXI_TRANSFER">Taxis & transferts</option><option value="EXCURSION">Excursions</option></select></label>'
          + '<label>Fournisseur<select name="supplierId"><option value="">Tous</option></select></label>'
          + '<label>Paiement<select name="paymentStatus"><option value="">Tous</option><option value="PENDING">En attente</option><option value="PAID">Payé</option><option value="FAILED">Échec</option><option value="PROCESSING">En cours</option><option value="CANCELLED">Paiement annulé</option><option value="PARTIALLY_REFUNDED">Partiellement remboursé</option><option value="REFUNDED">Remboursé</option></select></label>'
          + '<fieldset class="bk-range"><legend>Date du service</legend><div class="bk-range__inputs"><input type="date" name="arrivalFrom" aria-label="Service du"><span aria-hidden="true">→</span><input type="date" name="arrivalTo" aria-label="Service au"></div></fieldset>'
          + '<fieldset class="bk-range"><legend>Date de réservation</legend><div class="bk-range__inputs"><input type="date" name="from" aria-label="Réservée du"><span aria-hidden="true">→</span><input type="date" name="to" aria-label="Réservée au"></div></fieldset>'
          + '<div class="bk-quick bk-filters__quick" role="group" aria-label="Raccourcis de date de service"><span>Service :</span><button type="button" data-bk-arrivals="0">Aujourd’hui</button><button type="button" data-bk-arrivals="1">Demain</button><button type="button" data-bk-arrivals="7">7 prochains jours</button></div>'
        : '<label>Réservée du<input type="date" name="from"></label><label>au<input type="date" name="to"></label>'}
      ${lean(role) ? "" : '<label>Tri<select name="sort"><option value="createdAt,desc">Plus récentes</option><option value="createdAt,asc">Plus anciennes</option><option value="serviceStartAt,asc">Date du service</option><option value="reference,asc">Référence</option></select></label>'}<div class="bk-filter-actions"><button class="bk-button">${window.AtlasIcons ? AtlasIcons.html("search") : ""}Rechercher</button><button type="reset" class="bk-button bk-secondary">${window.AtlasIcons ? AtlasIcons.html("rotate-ccw") : ""}Réinitialiser</button></div></form>
      ${isTaxiSupplier(role) ? '<div class="bk-quick" role="group" aria-label="Courses"><span>Courses (aller ou retour) :</span><button type="button" data-bk-rides="0">Aujourd’hui</button><button type="button" data-bk-rides="1">Demain</button><button type="button" data-bk-rides="7">7 prochains jours</button></div>' : ""}
      ${isHotelSupplier(role) || isFlightSupplier(role) || isCarSupplier(role) || isExcursionSupplier(role) ? '<div class="bk-quick" role="group" aria-label="Départs"><span>' + (isFlightSupplier(role) || isExcursionSupplier(role) ? "Départs" : isCarSupplier(role) || isTaxiSupplier(role) ? "Prises en charge" : "Arrivées") + ' :</span><button type="button" data-bk-arrivals="0">Aujourd’hui</button><button type="button" data-bk-arrivals="1">Demain</button><button type="button" data-bk-arrivals="7">7 prochains jours</button>' + (isCarSupplier(role) ? '<span>Retours :</span><button type="button" data-bk-returns="0">Aujourd’hui</button><button type="button" data-bk-returns="1">Demain</button>' : "") + '</div>' : ""}
      <div class="bk-results" aria-live="polite"></div>`;
    const form = root.querySelector("form"), results = root.querySelector(".bk-results");
    async function load() {
      const requestRevision = ++revision, params = new URLSearchParams(new FormData(form));
      [...params].forEach(([key, val]) => { if (!val) params.delete(key); }); params.set("page", currentPage); params.set("size", pageSize); loading(results);
      try {
        const page = await api.get("/api/bookings" + scope + "?" + params);
        if (!root.isConnected || requestRevision !== revision) return;
        if (!page.content.length) { const spec = role === "SUPPLIER" && window.AtlasProfile ? AtlasProfile.SPECIALTIES[window.AtlasSupplierCategory || Auth.getUser()?.supplierCategory] : null;
          const filtered = [...new FormData(form)].some(([k, v]) => v && k !== "sort");
          results.innerHTML = `<div class="bk-empty"><span aria-hidden="true">${window.AtlasIcons ? AtlasIcons.html(spec?.icon || "calendar") : ""}</span><h3>Aucune réservation</h3><p>${filtered ? "Aucune réservation ne correspond à ces critères." : role === "SUPPLIER" ? "Les réservations de vos clients apparaîtront ici." : "Aucune réservation pour le moment."}</p></div>`; return; }
        const hotel = isHotelSupplier(role), flight = isFlightSupplier(role), car = isCarSupplier(role), taxi = isTaxiSupplier(role), excursion = isExcursionSupplier(role), showType = role !== "SUPPLIER";
        const when = v => v ? new Date(v).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
        const head = excursion
          ? "<th>Référence</th><th>Client</th><th>Excursion</th><th>Départ</th><th>Participants</th><th>Total TTC</th><th>Statut · paiement</th><th>Détail</th>"
          : taxi
          ? "<th>Référence</th><th>Client</th><th>Trajet</th><th>Prise en charge</th><th>Passagers</th><th>Total TTC</th><th>Statut · paiement</th><th>Détail</th>"
          : car
          ? "<th>Référence</th><th>Client</th><th>Véhicule</th><th>Prise en charge</th><th>Restitution</th><th>Total TTC</th><th>Statut · paiement</th><th>Détail</th>"
          : flight
          ? "<th>Référence</th><th>Client</th><th>Vol</th><th>Départ</th><th>Passagers</th><th>Total TTC</th><th>Statut · paiement</th><th>Détail</th>"
          : hotel
          ? "<th>Référence</th><th>Client</th><th>Chambre</th><th>Séjour</th><th>Total TTC</th><th>Statut · paiement</th><th>Détail</th>"
          : `<th>Référence</th>${role === "CLIENT" ? "" : "<th>Client</th>"}${showType ? "<th>Prestation</th>" : ""}<th>Service</th><th>Total TTC</th><th>Statut · paiement</th><th>Détail</th>`;
        const middle = b => excursion
          ? (() => { const e = b.excursion; if (!e) return `<td>—</td><td>${date(b.serviceStartAt)}</td><td>—</td>`;
              return `<td class="bk-wrap-cell"><strong>${esc(e.title)}</strong></td><td class="whitespace-nowrap"><strong>${when(e.departureAt)}</strong></td><td><strong>${plural(e.adults + e.children, "participant")}</strong><small>${plural(e.adults, "adulte")}${e.children ? " · " + plural(e.children, "enfant") : ""}</small></td>`; })()
          : taxi
          ? (() => { const t = b.transfer; if (!t) return `<td>—</td><td>${date(b.serviceStartAt)}</td><td>—</td>`;
              return `<td class="bk-wrap-cell"><strong>${esc(t.from || "?")} → ${esc(t.to || "?")}</strong><small>${t.roundTrip ? "Aller-retour" : "Aller simple"} · ${esc(t.title)}</small></td><td class="whitespace-nowrap"><strong>${when(t.pickupAt)}</strong>${t.returnAt ? `<small>Retour ${when(t.returnAt)}</small>` : ""}</td><td><strong>${plural(t.passengers, "passager")}</strong><small>${plural(t.vehicles, "véhicule")}${t.flightNumber ? " · Vol " + esc(t.flightNumber) : ""}</small></td>`; })()
          : car
          ? (() => { const r = b.rental; if (!r) return `<td>—</td><td>${date(b.serviceStartAt)}</td><td>${date(b.serviceEndAt)}</td>`;
              return `<td class="bk-wrap-cell"><strong>${esc(r.title)}</strong><small>${plural(r.vehicles, "véhicule")} · ${plural(r.days, "jour")}${r.driverName ? " · " + esc(r.driverName) : ""}${r.driverAge ? " (" + r.driverAge + " ans)" : ""}</small></td><td class="whitespace-nowrap"><strong>${when(r.pickupAt)}</strong><small>${esc(r.pickup || "")}</small></td><td class="whitespace-nowrap"><strong>${when(r.returnAt)}</strong><small>${esc(r.dropoff || "")}</small></td>`; })()
          : flight
          ? `<td>${b.flight ? `<strong>${esc(b.flight.title)}</strong>` : "—"}</td><td class="whitespace-nowrap">${b.flight ? `<strong>${when(b.flight.departureAt)}</strong>` : date(b.serviceStartAt)}</td><td class="bk-wrap-cell">${b.flight ? `<strong>${plural(b.flight.passengers || 1, "passager")}</strong><small>${(b.flight.passengerNames || []).map(n => esc(n)).join(", ")}</small>` : "—"}</td>`
          : hotel
          ? `<td>${b.stay ? `<strong>${esc(b.stay.roomTypeName || "—")}</strong><small>${plural(b.stay.rooms, "chambre")} · ${guests(b.stay.adults, b.stay.children)}</small>` : "—"}</td><td class="whitespace-nowrap">${b.stay ? `<strong>${dayShort(b.stay.checkInDate)} → ${dayShort(b.stay.checkOutDate)}</strong><small>${plural(b.stay.nights, "nuit")}</small>` : date(b.serviceStartAt)}</td>`
          : `${role === "CLIENT" ? "" : `<td>${esc(b.clientName)}</td>`}${showType ? `<td>${typesCell(b.offerTypes)}</td>` : ""}<td>${b.stay ? `${dayShort(b.stay.checkInDate)} → ${dayShort(b.stay.checkOutDate)}<small>${plural(b.stay.nights, "nuit")}</small>` : date(b.serviceStartAt)}</td>`;
        results.innerHTML = `<div class="bk-table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${page.content.map(b => `<tr><td><strong>${esc(b.reference)}</strong><small>${clockDate(b.createdAt)}</small></td>${hotel || flight || car || taxi || excursion ? `<td>${esc(b.clientName)}</td>` : ""}${middle(b)}<td>${money(b.total)}</td><td><div class="bk-stack">${badge(b.status)}${b.checkedInAt ? `<span class="bk-badge bk-ARRIVED">${b.flight ? "Enregistrés" : b.rental ? (b.rental.returnedAt ? "Restitué" : "Remis") : b.transfer ? (b.transfer.returnedAt ? "Retour effectué" : "Pris en charge") : b.excursion ? "Présents" : "Arrivé"}</span>` : ""}${b.rental && isLateReturn(b.checkedInAt, b.rental.returnedAt, b.rental.returnAt, b.status) ? '<span class="bk-badge bk-NOSHOW">En retard</span>' : ""}${b.noShowAt ? '<span class="bk-badge bk-NOSHOW">Non présenté</span>' : ""}${payBadge(b)}</div></td><td><button class="bk-button bk-secondary" data-bk-id="${b.id}">Voir</button>${b.canPay && role === "CLIENT" ? `<a class="bk-button" href="${url("payment", b.id)}">Payer maintenant</a>` : ""}</td></tr>`).join("")}</tbody></table></div>
          ${AtlasTablePagination.render(page)}`;
        results.querySelectorAll("[data-bk-id]").forEach(button => button.onclick = () => drawer(button.dataset.bkId, role, load));
        AtlasTablePagination.bind(results, {
          onPage: pageNumber => { currentPage = pageNumber; load(); },
          onSize: size => { pageSize = size; currentPage = 0; load(); }
        });
      } catch (err) { if (root.isConnected && requestRevision === revision) error(results, err, load); }
    }
    form.onsubmit = event => { event.preventDefault(); currentPage = 0; load(); };
    form.onreset = () => setTimeout(() => { currentPage = 0; form.elements.status.value = ""; root.querySelectorAll("[data-bk-arrivals], [data-bk-returns], [data-bk-rides]").forEach(b => b.classList.remove("active")); root.querySelectorAll("[data-bk-status]").forEach(b => b.classList.toggle("active", !b.dataset.bkStatus)); load(); }, 0);
    root.querySelectorAll("[data-bk-arrivals]").forEach(button => button.onclick = () => {
      const span = Number(button.dataset.bkArrivals);
      form.elements.arrivalFrom.value = span === 1 ? isoDay(1) : isoDay(0);
      form.elements.arrivalTo.value = span === 7 ? isoDay(7) : span === 1 ? isoDay(1) : isoDay(0);
      if (form.elements.departureFrom) { form.elements.departureFrom.value = ""; form.elements.departureTo.value = ""; }
      root.querySelectorAll("[data-bk-arrivals], [data-bk-returns]").forEach(b => b.classList.toggle("active", b === button));
      currentPage = 0; load();
    });
    root.querySelectorAll("[data-bk-rides]").forEach(button => button.onclick = () => {
      const span = Number(button.dataset.bkRides);
      form.elements.rideFrom.value = span === 1 ? isoDay(1) : isoDay(0);
      form.elements.rideTo.value = span === 7 ? isoDay(7) : span === 1 ? isoDay(1) : isoDay(0);
      root.querySelectorAll("[data-bk-rides]").forEach(b => b.classList.toggle("active", b === button));
      currentPage = 0; load();
    });
    root.querySelectorAll("[data-bk-returns]").forEach(button => button.onclick = () => {
      const day = isoDay(Number(button.dataset.bkReturns));
      form.elements.departureFrom.value = day; form.elements.departureTo.value = day;
      form.elements.arrivalFrom.value = ""; form.elements.arrivalTo.value = "";
      root.querySelectorAll("[data-bk-arrivals], [data-bk-returns]").forEach(b => b.classList.toggle("active", b === button));
      currentPage = 0; load();
    });
    if ((isCarSupplier(role) || isTaxiSupplier(role) || isExcursionSupplier(role)) && form.elements.offerId) {
      api.get("/api/offers?supplierId=" + Auth.getUser().id).then(offers => {
        (Array.isArray(offers) ? offers : offers.content || []).filter(o => o.type === (isTaxiSupplier(role) ? "TAXI_TRANSFER" : isExcursionSupplier(role) ? "EXCURSION" : "CAR")).forEach(o => {
          const option = document.createElement("option"); option.value = o.id; option.textContent = o.title; form.elements.offerId.append(option);
        });
      }).catch(() => {});
    }
    if (isFlightSupplier(role) && form.elements.offerId) {
      api.get("/api/offers?supplierId=" + Auth.getUser().id).then(offers => {
        (Array.isArray(offers) ? offers : offers.content || []).filter(o => o.type === "FLIGHT").forEach(o => {
          const option = document.createElement("option"); option.value = o.id;
          option.textContent = `${o.flightNumber ? o.flightNumber + " · " : ""}${o.title}${o.departureDateTime ? " · " + new Date(o.departureDateTime).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : ""}`;
          form.elements.offerId.append(option);
        });
      }).catch(() => {});
    }
    if (isHotelSupplier(role) && form.elements.roomTypeId) {
      api.get("/api/offers?supplierId=" + Auth.getUser().id).then(offers => {
        (Array.isArray(offers) ? offers : offers.content || []).filter(o => o.type === "HOTEL").forEach(o => (o.roomTypes || []).forEach(rt => {
          const option = document.createElement("option"); option.value = rt.id; option.textContent = `${rt.name} — ${o.title}`; form.elements.roomTypeId.append(option);
        }));
      }).catch(() => {});
    }
    root.querySelectorAll("[data-bk-status]").forEach(button => button.onclick = () => {
      form.elements.status.value = button.dataset.bkStatus; currentPage = 0;
      root.querySelectorAll("[data-bk-status]").forEach(b => b.classList.toggle("active", b === button)); load();
    });
    if (staff) api.get("/api/offers").then(data => {
      const select = form.elements.supplierId;
      const suppliers = new Map((Array.isArray(data) ? data : data.content).map(o => [o.supplierId, o.supplierName]));
      suppliers.forEach((name, id) => { if (!id) return; const option = document.createElement("option"); option.value = id; option.textContent = name || "Fournisseur " + id; select.append(option); });
    }).catch(() => { const input = document.createElement("input"); input.name = "supplierId"; input.type = "number"; input.min = "1"; input.placeholder = "Identifiant fournisseur"; form.elements.supplierId.replaceWith(input); });
    load();
  }
  async function checkout(root) {
    root.classList.add("bk-module"); loading(root);
    if (Auth.getUser()?.role !== "CLIENT") { root.innerHTML = '<div class="bk-empty"><h2>Connectez-vous pour réserver</h2><p>Votre compte client est nécessaire pour créer une réservation.</p><a class="bk-button" href="./connexion.html?redirect=panier.html">Se connecter</a></div>'; return; }
    try {
      const cart = await api.get("/api/cart"); if (!root.isConnected) return;
      if (!cart.items.length) { root.innerHTML = '<div class="bk-empty"><h2>Votre panier est vide</h2><p>Choisissez une offre dans le catalogue pour préparer votre voyage.</p><a class="bk-button" href="' + (location.pathname.includes("/client/") ? "../" : "./") + 'accueil.html">Découvrir les offres</a></div>'; return; }
      root.innerHTML = `<h1>Finaliser ma réservation</h1><div class="bk-checkout"><form><h2>Mode de paiement</h2><label class="bk-method"><input type="radio" name="paymentMethod" value="ONLINE" checked> Paiement en ligne<small>La réservation restera en attente pendant 30 minutes. Aucun débit n’est effectué à cette étape.</small></label><label class="bk-method"><input type="radio" name="paymentMethod" value="PAY_ON_ARRIVAL" ${cart.payOnArrivalAllowed ? "" : "disabled"}> Paiement à l’arrivée<small>${cart.payOnArrivalAllowed ? "Réservation confirmée immédiatement, règlement sur place." : "Indisponible : au moins une offre de votre panier ne l’autorise pas."}</small></label>
      <label>Téléphone de contact<input name="contactPhone" type="tel" maxlength="40" autocomplete="tel"></label><label>Note pour l’équipe<textarea name="notes" maxlength="2000"></textarea></label>
      <p class="bk-feedback" role="alert"></p><button class="bk-button" type="submit" ${cart.hasUnavailableItems ? "disabled" : ""}>Créer ma réservation · ${money(cart.total)}</button>
      ${cart.hasUnavailableItems ? '<p role="alert">Une prestation est indisponible. Ajustez votre panier avant de réserver.</p>' : ""}<p>Prix TTC en MAD. Annulation selon le délai applicable avant le premier service.</p></form>
      <aside><h2>Récapitulatif</h2>${cart.items.map(i => `<div class="bk-item"><span>${esc(i.title)} × ${i.quantity}</span><strong>${money(i.lineTotal)}</strong></div>`).join("")}<div class="bk-totals"><p>Sous-total <strong>${money(cart.subtotal)}</strong></p>${Number(cart.packDiscount) > 0 ? `<p>Remise pack (offerte par Atlas Voyage)<strong>− ${money(cart.packDiscount)}</strong></p>` : ""}${Number(cart.discount) > 0 ? `<p>Remise ${esc(cart.promo?.code || "")}<strong>− ${money(cart.discount)}</strong></p>` : ""}<p class="bk-total">Total <strong>${money(cart.total)}</strong></p></div><a href="${url("panier")}">Retour au panier</a></aside></div>`;
      const form = root.querySelector("form"); let submitting = false;
      form.onsubmit = async event => {
        event.preventDefault(); if (submitting) return; submitting = true;
        const button = form.querySelector('[type="submit"]'); button.disabled = true;
        try {
          const data = Object.fromEntries(new FormData(form));
          const booking = await api.post("/api/bookings", data);
          location.href = url("payment", booking.id);
        } catch (err) {
          form.querySelector(".bk-feedback").textContent = err.message + (err.code === "CAPACITY_EXCEEDED" ? " Retournez au panier pour modifier votre sélection." : "");
          button.disabled = false; submitting = false;
        }
      };
    } catch (err) { error(root, err, () => checkout(root)); }
  }
  /** Modification au guichet : rouvre la fiche de l’offre (ou du pack) en mode guichet ; l’ancienne réservation sera remplacée. */
  async function modifyAtCounter(b) {
    const clients = await api.get("/api/agent/clients?q=" + encodeURIComponent(b.clientEmail || b.clientName));
    const client = clients.find(c => c.email === b.clientEmail) || clients[0];
    if (!client) throw new Error("Client introuvable dans l’annuaire.");
    const main = (b.items || []).find(i => !i.parentItemId) || {};
    const target = main.bundleId ? "pack=" + main.bundleId : main.offerId ? "id=" + main.offerId : null;
    if (!target) throw new Error("Prestation introuvable pour cette réservation.");
    const q = new URLSearchParams({ pourClient: client.id, clientName: client.fullName, remplace: b.id, remplaceRef: b.reference });
    location.href = "../offre.html?" + target + "&" + q.toString();
  }
  /** Action d’arrivée depuis une autre page : recharge la réservation puis applique l’action. */
  async function act(id, action, reload) { await arrivalAction(await api.get("/api/bookings/" + id), action, reload); }
  return { list, detail, checkout, download, drawer, act };
})();
