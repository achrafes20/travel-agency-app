/**
 * Pagination unique de tous les tableaux de l'application (réservations, paiements, tickets,
 * utilisateurs, codes promo, offres, audit, disponibilités…).
 *
 *   container.innerHTML = table + AtlasTablePagination.render({ page, totalPages, totalElements, size });
 *   AtlasTablePagination.bind(container, { onPage: p => …, onSize: s => … });
 *   const view = AtlasTablePagination.slice(liste, page, size);   // listes chargées en une fois
 *
 * Les pages sont numérotées à partir de 0. Rendu : css/tailwind/components.css (.atlas-table-pagination).
 */
window.AtlasTablePagination = (() => {
  function pageNumbers(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, index) => index);
    const pages = new Set([0, total - 1, current - 1, current, current + 1]);
    return [...pages].filter(page => page >= 0 && page < total).sort((a, b) => a - b);
  }

  function render({ page = 0, totalPages = 1, totalElements = 0, size = 10 }) {
    const pages = pageNumbers(page, Math.max(totalPages, 1));
    let previous = -1;
    const numbered = pages.map(value => {
      const dots = previous >= 0 && value - previous > 1 ? '<span class="atlas-pagination-dots">…</span>' : '';
      previous = value;
      return `${dots}<button type="button" class="atlas-page-number ${value === page ? "active" : ""}" data-atlas-page="${value}" ${value === page ? 'aria-current="page"' : ''}>${value + 1}</button>`;
    }).join("");
    const start = totalElements === 0 ? 0 : page * size + 1;
    const end = Math.min(totalElements, (page + 1) * size);
    const sizes = [5, 10, 20, 50].includes(size) ? [5, 10, 20, 50] : [5, 10, 20, 50, size].sort((a, b) => a - b);
    return `<nav class="atlas-table-pagination" aria-label="Pagination du tableau">
      <span class="atlas-pagination-info">Affichage ${start}–${end} sur ${totalElements} élément${totalElements > 1 ? "s" : ""}</span>
      <div class="atlas-pagination-controls"><label>Lignes par page <select data-atlas-page-size>${sizes.map(value => `<option value="${value}" ${value === size ? "selected" : ""}>${value}</option>`).join("")}</select></label>
      <div class="atlas-page-buttons"><button type="button" data-atlas-page="${page - 1}" ${page <= 0 ? "disabled" : ""} aria-label="Page précédente">‹</button>${numbered}<button type="button" data-atlas-page="${page + 1}" ${page >= totalPages - 1 ? "disabled" : ""} aria-label="Page suivante">›</button></div></div>
    </nav>`;
  }

  function bind(container, { onPage, onSize }) {
    container.querySelectorAll("[data-atlas-page]").forEach(button => {
      button.onclick = () => { if (!button.disabled) onPage(Number(button.dataset.atlasPage)); };
    });
    const size = container.querySelector("[data-atlas-page-size]");
    if (size) size.onchange = () => onSize(Number(size.value));
  }
  /** Découpe une liste déjà chargée : renvoie la page demandée (bornée) et ses éléments. */
  function slice(items, page = 0, size = 10) {
    const totalElements = items.length;
    const totalPages = Math.max(1, Math.ceil(totalElements / size));
    const current = Math.min(Math.max(0, page), totalPages - 1);
    return { page: current, size, totalPages, totalElements, items: items.slice(current * size, (current + 1) * size) };
  }

  return { render, bind, slice };
})();
