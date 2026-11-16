/**
 * Atlas Voyage - Module Carte Géographique Accessible
 * Intègre Leaflet (auto-hébergé) avec tuiles OpenStreetMap, attribution conforme, et alternative textuelle
 */
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function initOfferMap(containerId, { lat, lng, title, address, zoom = 14 }) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  if (typeof L === 'undefined') {
    container.innerHTML = `
      <div class="av-map-fallback">
        <p><strong>Localisation :</strong> ${escapeHtml(address || title)}</p>
        <p>Coordonnées : ${lat.toFixed(4)}, ${lng.toFixed(4)}</p>
        <p><a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}" target="_blank" rel="noopener" class="av-btn av-btn--outline av-btn--sm">
          Ouvrir dans OpenStreetMap
        </a></p>
      </div>
    `;
    return null;
  }

  try {
    const map = L.map(containerId, {
      scrollWheelZoom: false, // Évite de bloquer le défilement de page
      attributionControl: true
    }).setView([lat, lng], zoom);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributeurs'
    }).addTo(map);

    // Épingle SVG aux couleurs d'Atlas Voyage : nette sur tous les écrans et indépendante des images de Leaflet
    // (l'icône par défaut charge marker-icon-2x.png sur les écrans haute densité, absent du dossier vendor).
    const pin = L.divIcon({
      className: 'av-map-pin',
      html: '<svg viewBox="0 0 32 44" width="32" height="44" aria-hidden="true" focusable="false">'
        + '<path d="M16 0C7.2 0 0 7.1 0 15.9 0 27.8 16 44 16 44s16-16.2 16-28.1C32 7.1 24.8 0 16 0z" fill="#0b3a8c"/>'
        + '<circle cx="16" cy="16" r="6.5" fill="#ffb800"/></svg>',
      iconSize: [32, 44],
      iconAnchor: [16, 44],
      popupAnchor: [0, -40]
    });
    const marker = L.marker([lat, lng], { icon: pin, title, alt: title, keyboard: true }).addTo(map);
    const popupContent = `
      <div style="font-family: inherit; font-size: 14px; line-height: 1.4;">
        <strong style="color: #0A2B66;">${escapeHtml(title)}</strong><br>
        <span style="color: #4B5563;">${escapeHtml(address || '')}</span>
      </div>
    `;
    marker.bindPopup(popupContent).openPopup();

    return map;
  } catch (err) {
    console.warn('Erreur initialisation Leaflet :', err);
    return null;
  }
}

if (typeof window !== 'undefined') {
  window.initOfferMap = initOfferMap;
}

