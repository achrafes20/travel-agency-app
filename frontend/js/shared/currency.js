/**
 * Atlas Voyage — Devise unique
 * frontend/js/shared/currency.js
 *
 * L'application affiche et facture tous les montants en dirhams marocains (MAD).
 * Il n'existe plus de sélecteur de devise ni de conversion indicative : ce module conserve
 * la même API (formatPrice, renderCurrencySwitcher…) pour les écrans existants, toujours en MAD.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AtlasCurrency = factory();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const MAD = { code: 'MAD', symbol: 'MAD', name: 'Dirham marocain' };

  /** Supprime l'ancienne préférence de devise d'affichage (EUR, USD…) laissée par une version précédente. */
  function init() {
    try { localStorage.removeItem('atlas-cur'); } catch (e) { /* stockage indisponible */ }
  }

  /** Montant en MAD, ex. « 1.092,50 MAD ». */
  function formatPrice(amountMad, _ignored, options = {}) {
    const value = Number(amountMad) || 0;
    const locale = options.locale || (typeof window !== 'undefined' && window.I18n ? window.I18n.lang : 'fr');
    if (typeof window !== 'undefined' && window.FormatUtils) {
      return window.FormatUtils.formatMoney(value, 'MAD', locale, false);
    }
    return `${new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} MAD`;
  }

  init();

  return {
    init,
    formatPrice,
    convertFromMad: (amount) => Number(amount) || 0,
    setCurrency: () => {},
    getCurrency: () => 'MAD',
    renderCurrencySwitcher: () => '',
    bindCurrencySwitcher: () => {},
    get currency() { return 'MAD'; },
    get rates() { return { MAD: 1 }; },
    get lastUpdated() { return null; },
    get supportedCurrencies() { return [MAD]; }
  };
});
