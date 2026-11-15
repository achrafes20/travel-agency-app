(function exposeCatalogConfig(global) {
  "use strict";

  const OFFER_LABELS = Object.freeze({
    FLIGHT: "Vols",
    HOTEL: "Hôtels & Riads",
    CAR: "Location de voiture",
    TAXI_TRANSFER: "Taxi/Transferts",
    EXCURSION: "Excursions",
  });

  const NAV = Object.freeze([
    Object.freeze([OFFER_LABELS.HOTEL, "bed"]),
    Object.freeze([OFFER_LABELS.FLIGHT, "plane"]),
    Object.freeze([OFFER_LABELS.CAR, "car"]),
    Object.freeze([OFFER_LABELS.TAXI_TRANSFER, "taxi"]),
    Object.freeze([OFFER_LABELS.EXCURSION, "compass"]),
  ]);

  // Hôtellerie : mêmes codes que le backend (HotelAmenity, RoomAmenity, MealPlan).
  const HOTEL_AMENITIES = Object.freeze({
    WIFI: "Wi-Fi", SWIMMING_POOL: "Piscine", SPA: "Spa & bien-être", PARKING: "Parking", RESTAURANT: "Restaurant",
    BAR: "Bar / lounge", FITNESS_CENTER: "Salle de sport", AIRPORT_SHUTTLE: "Navette aéroport", RECEPTION_24H: "Réception 24h/24", ROOM_SERVICE: "Service en chambre",
    GARDEN: "Jardin", TERRACE: "Terrasse",
  });
  const ROOM_AMENITIES = Object.freeze({
    WIFI: "Wi-Fi", AIR_CONDITIONING: "Climatisation", BALCONY: "Balcon", TV: "Télévision", MINIBAR: "Minibar", SAFE: "Coffre-fort",
    PRIVATE_BATHROOM: "Salle de bain privée", HAIR_DRYER: "Sèche-cheveux", SEA_VIEW: "Vue mer", MOUNTAIN_VIEW: "Vue montagne",
    SOUNDPROOFING: "Insonorisation", DESK: "Bureau",
  });
  const MEAL_PLANS = Object.freeze({
    ROOM_ONLY: "Hébergement seul", BREAKFAST_INCLUDED: "Petit-déjeuner inclus", HALF_BOARD: "Demi-pension",
    FULL_BOARD: "Pension complète", ALL_INCLUSIVE: "Tout inclus",
  });

  global.AtlasCatalog = Object.freeze({ OFFER_LABELS, NAV, HOTEL_AMENITIES, ROOM_AMENITIES, MEAL_PLANS });
})(window);
