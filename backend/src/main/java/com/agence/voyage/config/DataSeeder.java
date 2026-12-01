package com.agence.voyage.config;

import com.agence.voyage.entity.Car;
import com.agence.voyage.entity.City;
import com.agence.voyage.entity.Excursion;
import com.agence.voyage.entity.Flight;
import com.agence.voyage.entity.Hotel;
import com.agence.voyage.entity.HotelAmenity;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.MealPlan;
import com.agence.voyage.entity.Offer;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.entity.OfferType;
import com.agence.voyage.entity.Role;
import com.agence.voyage.entity.RoomAmenity;
import com.agence.voyage.entity.Setting;
import com.agence.voyage.entity.SettingKeys;
import com.agence.voyage.entity.SettingType;
import com.agence.voyage.entity.TaxiTransfer;
import com.agence.voyage.entity.User;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.OfferRepository;
import com.agence.voyage.repository.SettingRepository;
import com.agence.voyage.repository.UserRepository;
import com.agence.voyage.service.NotificationDemoSeeder;
import com.agence.voyage.util.CityNormalizer;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Component
@Order(0)
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CityRepository cityRepository;
    private final PasswordEncoder passwordEncoder;
    private final OfferRepository offerRepository;
    private final SettingRepository settingRepository;
    private final AppProperties properties;
    private final NotificationDemoSeeder notifications;

    public DataSeeder(UserRepository userRepository, CityRepository cityRepository, PasswordEncoder passwordEncoder,
                      OfferRepository offerRepository, SettingRepository settingRepository, AppProperties properties,
                      NotificationDemoSeeder notifications) {
        this.userRepository = userRepository;
        this.cityRepository = cityRepository;
        this.passwordEncoder = passwordEncoder;
        this.offerRepository = offerRepository;
        this.settingRepository = settingRepository;
        this.properties = properties;
        this.notifications = notifications;
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void run(String... args) {
        // L'historique statistique dev est ajouté ensuite par StatsDemoSeeder (@Order(20)).
        seedUsers();
        seedCities();
        seedOffers();
        if (properties.seed().extended()) {
            seedExtendedOffers();
        }
        seedSettings();
        notifications.seed();
    }

    private void seedUsers() {
        String encoded = passwordEncoder.encode(properties.seed().password());
        seedUser("Sarah Benali", "sarah.benali@example.com", encoded, Role.CLIENT, null);
        seedUser("Karim Riads", "karim.idrissi@atlasvoyage.ma", encoded, Role.SUPPLIER, OfferType.HOTEL);
        seedUser("Yassine Aviation", "vols@atlasvoyage.ma", encoded, Role.SUPPLIER, OfferType.FLIGHT);
        seedUser("Salma Auto", "voitures@atlasvoyage.ma", encoded, Role.SUPPLIER, OfferType.CAR);
        seedUser("Hamza Transferts", "transferts@atlasvoyage.ma", encoded, Role.SUPPLIER, OfferType.TAXI_TRANSFER);
        seedUser("Leila Expériences", "excursions@atlasvoyage.ma", encoded, Role.SUPPLIER, OfferType.EXCURSION);
        seedUser("Nadia El Fassi", "nadia.elfassi@atlasvoyage.ma", encoded, Role.AGENT, null);
        seedUser("Omar Tazi", "omar.tazi@atlasvoyage.ma", encoded, Role.ADMIN, null);
        // Comptes de démonstration supplémentaires (même mot de passe de démo)
        seedUser("Hicham Amrani", "hicham.amrani@atlasvoyage.ma", encoded, Role.AGENT, null, "MA", "+212661234590");
        seedUser("Youssef Alaoui", "youssef.alaoui@example.com", encoded, Role.CLIENT, null, "MA", "+212662345671");
        seedUser("Inès Martin", "ines.martin@example.com", encoded, Role.CLIENT, null, "FR", "+33612345678");
        seedUser("Mehdi Bennani", "mehdi.bennani@example.com", encoded, Role.CLIENT, null, "MA", "+212663456782");
        seedUser("Claire Dubois", "claire.dubois@example.com", encoded, Role.CLIENT, null, "BE", "+32470123456");
        hashLegacyPasswords();
    }

    private void seedUser(String name, String email, String password, Role role, OfferType category) {
        seedUser(name, email, password, role, category, "MA", "+212612345678");
    }

    private void seedUser(String name, String email, String password, Role role, OfferType category, String country, String phone) {
        User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            User created = new User(name, email, password, role);
            created.setCountry(country);
            created.setPhone(phone);
            return created;
        });
        user.setSupplierCategory(role == Role.SUPPLIER ? category : null);
        user.setEmailVerified(true);
        userRepository.save(user);
    }

    private void hashLegacyPasswords() {
        for (User user : userRepository.findAll()) {
            String password = user.getPassword();
            if (password != null && !password.startsWith("$2")) {
                user.setPassword(passwordEncoder.encode(password));
                userRepository.save(user);
            }
        }
    }

    private void seedCities() {
        seedCity("Chefchaouen", 35.1688, -5.2697, "Maroc", "MA", false);
        seedCity("Marrakech", 31.6295, -7.9811, "Maroc", "MA", true);
        seedCity("Fès", 34.0181, -5.0078, "Maroc", "MA", true);
        seedCity("Essaouira", 31.5085, -9.7595, "Maroc", "MA", false);
        seedCity("Tanger", 35.7595, -5.8340, "Maroc", "MA", true);
        seedCity("Casablanca", 33.5731, -7.5898, "Maroc", "MA", true);
        seedCity("Agadir", 30.4278, -9.5981, "Maroc", "MA", true);
        seedCity("Ouarzazate", 30.9189, -6.8934, "Maroc", "MA", true);
        seedCity("Rabat", 34.0209, -6.8416, "Maroc", "MA", true);
    }

    private void seedCity(String name, Double lat, Double lon, String country, String code, boolean airport) {
        String normalized = CityNormalizer.normalizeForComparison(name);
        cityRepository.findByNormalizedName(normalized)
                .or(() -> cityRepository.findByNameIgnoreCase(name))
                .ifPresentOrElse(c -> {
            boolean updated = false;
            if (c.getNormalizedName() == null || c.getNormalizedName().isBlank()) {
                c.setNormalizedName(normalized);
                updated = true;
            }
            if (c.getCountry() == null || c.getCountry().isBlank()) {
                c.setCountry(country);
                updated = true;
            }
            if (c.getCountryCode() == null || c.getCountryCode().isBlank()) {
                c.setCountryCode(code);
                updated = true;
            }
            if (!Boolean.TRUE.equals(c.getHasAirport()) && airport) {
                c.setHasAirport(true);
                updated = true;
            }
            if (updated) {
                cityRepository.save(c);
            }
        }, () -> {
            City c = new City(name, lat, lon, country, code, airport);
            cityRepository.save(c);
        });
    }

    private City city(String name) {
        String norm = CityNormalizer.normalizeForComparison(name);
        return cityRepository.findByNormalizedName(norm)
                .or(() -> cityRepository.findByNameIgnoreCase(name))
                .orElseThrow(() -> new IllegalStateException("Ville introuvable : " + name));
    }

    private void seedOffers() {
        User hotelSupplier = supplier("karim.idrissi@atlasvoyage.ma");
        User flightSupplier = supplier("vols@atlasvoyage.ma");
        User carSupplier = supplier("voitures@atlasvoyage.ma");
        User transferSupplier = supplier("transferts@atlasvoyage.ma");
        User excursionSupplier = supplier("excursions@atlasvoyage.ma");
        if (cityRepository.count() == 0) return;

        City marrakech = city("Marrakech");
        City fes = city("Fès");
        City chefchaouen = city("Chefchaouen");
        City essaouira = city("Essaouira");
        City tanger = city("Tanger");
        City casablancaCity = city("Casablanca");
        LocalDate today = LocalDate.now();

        Hotel riad = base(new Hotel(), "Riad Atlas Prestige", "Riad traditionnel avec patio, petit-déjeuner et terrasse panoramique.", 950d, marrakech, hotelSupplier,
                List.of("http://localhost:5500/frontend/images/marrakech.jpg"), new java.util.ArrayList<>());
        riad.setStars(5); riad.setAddress("Médina, Marrakech"); riad.setAllowsPayOnArrival(true);
        setupHotel(riad, List.of(
                makeRoom("Chambre Deluxe Vue Patio", "Chambre double avec vue sur le patio andalou et fontaine.", 2, 0, 8, 950d, MealPlan.BREAKFAST_INCLUDED, 28, "Queen Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.PRIVATE_BATHROOM)),
                makeRoom("Suite Double Supérieure", "Suite royale avec salon marocain et baignoire en tadelakt.", 2, 1, 4, 1450d, MealPlan.BREAKFAST_INCLUDED, 45, "King Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.BALCONY, RoomAmenity.SAFE, RoomAmenity.MINIBAR))
        ), java.util.Set.of(HotelAmenity.WIFI, HotelAmenity.SWIMMING_POOL, HotelAmenity.SPA, HotelAmenity.RESTAURANT, HotelAmenity.RECEPTION_24H), today);

        Hotel dar = base(new Hotel(), "Dar Zitoune Fès", "Séjour authentique au cœur de la médina de Fès.", 980d, fes, hotelSupplier,
                List.of("http://localhost:5500/frontend/images/fes.jpg"), new java.util.ArrayList<>());
        dar.setStars(4); dar.setAddress("Fès El Bali"); dar.setAllowsPayOnArrival(true);
        setupHotel(dar, List.of(
                makeRoom("Chambre Traditionnelle", "Chambre sculptée au plâtre ciselé avec zelliges.", 2, 0, 6, 980d, MealPlan.ROOM_ONLY, 24, "Double Standard", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.PRIVATE_BATHROOM)),
                makeRoom("Suite Riad Fès", "Spacieuse suite avec coin salon et vue sur les toits de la médina.", 3, 1, 3, 1500d, MealPlan.BREAKFAST_INCLUDED, 42, "King Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.BALCONY, RoomAmenity.SAFE))
        ), java.util.Set.of(HotelAmenity.WIFI, HotelAmenity.TERRACE, HotelAmenity.RESTAURANT, HotelAmenity.ROOM_SERVICE), today);

        Flight flight1 = base(new Flight(), "Vol Casablanca vers Marrakech", "Vol direct intérieur opéré par Royal Air Maroc.", 890d, marrakech, flightSupplier,
                List.of("http://localhost:5500/frontend/images/offers/vol-casablanca-marrakech.jpg"), flightPeriod(today.plusDays(10), 9, 30, 24));
        flight1.setAirline("Royal Air Maroc"); flight1.setFlightNumber("AT-401"); flight1.setDepartureAirport("Casablanca (CMN)"); flight1.setArrivalAirport("Marrakech (RAK)");
        flight1.setDepartureDateTime(today.plusDays(10).atTime(9, 30)); flight1.setArrivalDateTime(today.plusDays(10).atTime(10, 20));
        flight1.setRoundTrip(false); flight1.setCabinClass("ECONOMY");
        flight1.setStops(0); flight1.setBaggageAllowance("1 bagage cabine 10 kg + 1 bagage en soute 23 kg");
        Flight flight2 = base(new Flight(), "Vol Tanger vers Casablanca", "Liaison rapide entre Tanger et Casablanca.", 760d, casablancaCity, flightSupplier,
                List.of("http://localhost:5500/frontend/images/offers/vol-paris-casablanca.jpg"), flightRoundTripPeriods(today.plusDays(18), today.plusDays(22), 18));
        flight2.setAirline("Royal Air Maroc"); flight2.setFlightNumber("AT-471"); flight2.setDepartureAirport("Tanger (TNG)"); flight2.setArrivalAirport("Casablanca (CMN)");
        flight2.setDepartureDateTime(today.plusDays(18).atTime(16, 0)); flight2.setArrivalDateTime(today.plusDays(18).atTime(17, 5));
        flight2.setRoundTrip(true); flight2.setReturnDepartureDateTime(today.plusDays(22).atTime(18, 0)); flight2.setReturnArrivalDateTime(today.plusDays(22).atTime(19, 5)); flight2.setCabinClass("BUSINESS");
        flight2.setStops(0); flight2.setBaggageAllowance("1 bagage cabine 12 kg + 2 bagages en soute 32 kg");

        Car duster = base(new Car(), "Dacia Duster automatique", "SUV confortable adapté aux routes et excursions marocaines.", 520d, marrakech, carSupplier,
                List.of("http://localhost:5500/frontend/images/offers/dacia-logan.jpg"), openPeriod(today, 120, 2));
        duster.setBrand("Dacia"); duster.setModel("Duster"); duster.setTransmission("Automatique"); duster.setSeats(5);
        duster.setPickupLocation("Marrakech, aéroport ou gare"); duster.setDropoffLocations(List.of("Marrakech Menara (MA)", "Gare de Marrakech (MA)", "Médina de Marrakech (MA)"));
        duster.setAllowsDifferentDropoff(true); duster.setMinimumDriverAge(21); duster.setMaximumDriverAge(75);
        carDetails(duster, 2, "SUV", "DIESEL", 5, 3, null, 5000d, "Assurance tous risques, franchise 8 000 MAD", 1, 150d);
        Car clio = base(new Car(), "Renault Clio économique", "Citadine économique avec kilométrage inclus.", 340d, essaouira, carSupplier,
                List.of("http://localhost:5500/frontend/images/offers/renault-clio.jpg"), openPeriod(today, 120, 3));
        clio.setBrand("Renault"); clio.setModel("Clio"); clio.setTransmission("Manuelle"); clio.setSeats(5);
        clio.setPickupLocation("Essaouira, aéroport ou gare"); clio.setDropoffLocations(List.of("Essaouira (MA)"));
        clio.setAllowsDifferentDropoff(false); clio.setMinimumDriverAge(23); clio.setMaximumDriverAge(70);
        carDetails(clio, 3, "CITADINE", "ESSENCE", 5, 2, null, 3000d, "Assurance au tiers et vol, franchise 5 000 MAD", 1, null);

        TaxiTransfer taxi1 = base(new TaxiTransfer(), "Transfert aéroport Marrakech", "Accueil à l'aéroport et transfert privé vers votre hébergement.", 280d, marrakech, transferSupplier,
                List.of("http://localhost:5500/frontend/images/offers/taxi-marrakech-mercedes.jpg"), openPeriod(today, 120, 4));
        taxi1.setPickupLocation("Aéroport Marrakech-Menara"); taxi1.setDropoffLocation("Médina de Marrakech"); taxi1.setVehicleType("Berline");
        taxiDetails(taxi1, 4, 4, 3, 25, 60, 500d);
        TaxiTransfer taxi2 = base(new TaxiTransfer(), "Transfert Tanger vers Chefchaouen", "Transfert privé porte-à-porte avec chauffeur professionnel.", 650d, chefchaouen, transferSupplier,
                List.of("http://localhost:5500/frontend/images/offers/taxi-tanger-bleu.jpg"), openPeriod(today, 120, 2));
        taxi2.setPickupLocation("Aéroport Tanger Ibn Battouta"); taxi2.setDropoffLocation("Chefchaouen"); taxi2.setVehicleType("Van");
        taxiDetails(taxi2, 2, 7, 6, 120, 60, 1200d);

        Excursion desert = base(new Excursion(), "Journée désert et kasbah", "Découverte des paysages du Sud, kasbahs et déjeuner traditionnel.", 850d, marrakech, excursionSupplier,
                List.of("http://localhost:5500/frontend/images/offers/kasbah-ouarzazate.jpg"), excursionPeriods(today.plusDays(2), 30, 12));
        desert.setDurationHours(10); desert.setIncludesGuide(true); desert.setIncludesTransport(true); desert.setItinerary("Marrakech — Aït-Ben-Haddou — Ouarzazate — Marrakech");
        excursionDetails(desert, 450d, "Place Jemaa el-Fna, devant le café de France (07:00)", "Transport en minibus climatisé\nGuide francophone\nDéjeuner traditionnel", "Boissons\nPourboires\nEntrées des monuments", "Français, Anglais, Arabe", "FACILE", 4);
        Excursion akchour = base(new Excursion(), "Randonnée aux cascades d'Akchour", "Randonnée guidée dans le parc naturel de Talassemtane.", 390d, chefchaouen, excursionSupplier,
                List.of("http://localhost:5500/frontend/images/chefchaouen.jpg"), excursionPeriods(today.plusDays(1), 30, 10));
        akchour.setDurationHours(7); akchour.setIncludesGuide(true); akchour.setIncludesTransport(false); akchour.setItinerary("Chefchaouen — Akchour — Pont de Dieu");
        excursionDetails(akchour, 250d, "Place Outa el Hammam, Chefchaouen (07:30)", "Guide de montagne\nPique-nique", "Transport\nChaussures de randonnée", "Français, Espagnol, Arabe", "MODERE", 2);

        // ---------- Offres complémentaires de démonstration (photos présentes dans frontend/images) ----------
        City agadir = city("Agadir");

        Hotel darChaouen = base(new Hotel(), "Dar Echchaouen", "Maison d'hôtes aux murs bleus au cœur de la médina, terrasse avec vue sur le Rif.", 620d, chefchaouen, hotelSupplier,
                List.of("http://localhost:5500/frontend/images/chefchaouen.jpg"), new java.util.ArrayList<>());
        darChaouen.setStars(3); darChaouen.setAddress("Médina, près de la place Outa el Hammam, Chefchaouen"); darChaouen.setAllowsPayOnArrival(true);
        darChaouen.setCheckInTime(LocalTime.of(14, 0)); darChaouen.setCheckOutTime(LocalTime.of(11, 0));
        darChaouen.setCancellationNotes("Annulation gratuite jusqu'à 48 h avant l'arrivée.");
        darChaouen.setChildrenPolicy("Enfants bienvenus ; lit bébé sur demande.");
        setupHotel(darChaouen, List.of(
                makeRoom("Chambre Bleue", "Chambre double aux tons bleus, décor artisanal et vue sur la médina.", 2, 0, 6, 620d, MealPlan.BREAKFAST_INCLUDED, 20, "Double", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.PRIVATE_BATHROOM, RoomAmenity.MOUNTAIN_VIEW)),
                makeRoom("Suite Terrasse", "Suite familiale avec accès privé à la terrasse panoramique.", 2, 2, 3, 890d, MealPlan.BREAKFAST_INCLUDED, 34, "Queen Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.PRIVATE_BATHROOM, RoomAmenity.BALCONY, RoomAmenity.MOUNTAIN_VIEW))
        ), java.util.Set.of(HotelAmenity.WIFI, HotelAmenity.TERRACE, HotelAmenity.RESTAURANT, HotelAmenity.GARDEN), today);

        Hotel mogador = base(new Hotel(), "Riad Mogador Essaouira", "Riad lumineux à deux pas des remparts et de la plage d'Essaouira.", 780d, essaouira, hotelSupplier,
                List.of("http://localhost:5500/frontend/images/essaouira.jpg"), new java.util.ArrayList<>());
        mogador.setStars(4); mogador.setAddress("Rue Skala, médina d'Essaouira"); mogador.setAllowsPayOnArrival(false);
        mogador.setCheckInTime(LocalTime.of(15, 0)); mogador.setCheckOutTime(LocalTime.of(12, 0));
        mogador.setCancellationNotes("Annulation gratuite jusqu'à 72 h avant l'arrivée.");
        mogador.setChildrenPolicy("Enfants de moins de 6 ans logés gratuitement dans la chambre des parents.");
        setupHotel(mogador, List.of(
                makeRoom("Chambre Océan", "Chambre double avec vue sur l'océan et les remparts.", 2, 0, 8, 780d, MealPlan.HALF_BOARD, 26, "Queen Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.PRIVATE_BATHROOM, RoomAmenity.SEA_VIEW, RoomAmenity.AIR_CONDITIONING)),
                makeRoom("Suite Familiale", "Suite de deux pièces pour les familles, salon marocain.", 2, 2, 4, 1250d, MealPlan.BREAKFAST_INCLUDED, 48, "King Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.PRIVATE_BATHROOM, RoomAmenity.SEA_VIEW, RoomAmenity.TV, RoomAmenity.SAFE))
        ), java.util.Set.of(HotelAmenity.WIFI, HotelAmenity.TERRACE, HotelAmenity.SPA, HotelAmenity.RESTAURANT, HotelAmenity.AIRPORT_SHUTTLE), today);

        Flight flightAgadir = base(new Flight(), "Vol Casablanca vers Agadir", "Vol direct vers la capitale du Souss et ses plages.", 690d, agadir, flightSupplier,
                List.of("http://localhost:5500/frontend/images/offers/vol-casablanca-agadir.jpg"), flightPeriod(today.plusDays(12), 7, 45, 30));
        flightAgadir.setAirline("Royal Air Maroc"); flightAgadir.setFlightNumber("AT-405"); flightAgadir.setDepartureAirport("Casablanca (CMN)"); flightAgadir.setArrivalAirport("Agadir (AGA)");
        flightAgadir.setDepartureDateTime(today.plusDays(12).atTime(7, 45)); flightAgadir.setArrivalDateTime(today.plusDays(12).atTime(9, 0));
        flightAgadir.setRoundTrip(false); flightAgadir.setCabinClass("ECONOMY");
        flightAgadir.setStops(0); flightAgadir.setBaggageAllowance("1 bagage cabine 10 kg + 1 bagage en soute 23 kg");
        flightAgadir.setChildPrice(520d); flightAgadir.setInfantPrice(0d);

        Flight flightBack = base(new Flight(), "Vol Marrakech vers Casablanca", "Retour direct en fin de journée vers Casablanca.", 820d, casablancaCity, flightSupplier,
                List.of("http://localhost:5500/frontend/images/offers/vol-casablanca-marrakech.jpg"), flightPeriod(today.plusDays(15), 18, 10, 24));
        flightBack.setAirline("Royal Air Maroc"); flightBack.setFlightNumber("AT-402"); flightBack.setDepartureAirport("Marrakech (RAK)"); flightBack.setArrivalAirport("Casablanca (CMN)");
        flightBack.setDepartureDateTime(today.plusDays(15).atTime(18, 10)); flightBack.setArrivalDateTime(today.plusDays(15).atTime(19, 0));
        flightBack.setRoundTrip(false); flightBack.setCabinClass("ECONOMY");
        flightBack.setStops(0); flightBack.setBaggageAllowance("1 bagage cabine 10 kg");

        Car yaris = base(new Car(), "Toyota Yaris hybride Casablanca", "Citadine hybride économique, idéale pour la ville et les trajets vers Rabat.", 420d, casablancaCity, carSupplier,
                List.of("http://localhost:5500/frontend/images/offers/toyota-yaris.jpg"), openPeriod(today, 120, 3));
        yaris.setBrand("Toyota"); yaris.setModel("Yaris hybride"); yaris.setTransmission("Automatique"); yaris.setSeats(5);
        yaris.setPickupLocation("Casablanca, aéroport Mohammed V"); yaris.setDropoffLocations(List.of("Aéroport Mohammed V (MA)", "Casablanca Centre (MA)", "Rabat (MA)"));
        yaris.setAllowsDifferentDropoff(true); yaris.setMinimumDriverAge(21); yaris.setMaximumDriverAge(75); yaris.setAllowsPayOnArrival(true);
        carDetails(yaris, 3, "CITADINE", "HYBRIDE", 5, 2, null, 4000d, "Assurance tous risques, franchise 6 000 MAD", 2, 250d);

        TaxiTransfer taxiCasa = base(new TaxiTransfer(), "Transfert aéroport Casablanca", "Prise en charge à l'arrivée de votre vol et dépose au centre-ville.", 300d, casablancaCity, transferSupplier,
                List.of("http://localhost:5500/frontend/images/offers/taxi-casablanca.jpg"), openPeriod(today, 120, 5));
        taxiCasa.setPickupLocation("Aéroport Mohammed V"); taxiCasa.setDropoffLocation("Centre-ville de Casablanca"); taxiCasa.setVehicleType("Berline");
        taxiCasa.setAllowsPayOnArrival(true);
        taxiDetails(taxiCasa, 5, 4, 3, 45, 60, 520d);

        Excursion essaouiraTour = base(new Excursion(), "Médina d'Essaouira et port de pêche", "Balade guidée dans la médina classée et au port aux barques bleues.", 320d, essaouira, excursionSupplier,
                List.of("http://localhost:5500/frontend/images/essaouira.jpg"), excursionPeriods(today.plusDays(1), 30, 12));
        essaouiraTour.setDurationHours(4); essaouiraTour.setIncludesGuide(true); essaouiraTour.setIncludesTransport(false); essaouiraTour.setItinerary("Bab Sbaâ — Skala de la Ville — Mellah — Port de pêche");
        excursionDetails(essaouiraTour, 180d, "Bab Sbaâ, Essaouira (09:30)", "Guide local francophone\nDégustation de poisson grillé", "Transport\nAchats personnels", "Français, Anglais, Arabe", "FACILE", 2);

        Excursion fesTour = base(new Excursion(), "Visite guidée de la médina de Fès", "Découverte de Fès el-Bali, de ses souks et des tanneries Chouara.", 350d, fes, excursionSupplier,
                List.of("http://localhost:5500/frontend/images/fes.jpg"), excursionPeriods(today.plusDays(2), 30, 10));
        fesTour.setDurationHours(5); fesTour.setIncludesGuide(true); fesTour.setIncludesTransport(false); fesTour.setItinerary("Bab Boujloud — Médersa Bou Inania — Souks — Tanneries Chouara");
        excursionDetails(fesTour, 200d, "Bab Boujloud, Fès (09:00)", "Guide officiel\nVisite des tanneries Chouara\nThé à la menthe", "Déjeuner\nPourboires", "Français, Anglais, Espagnol", "FACILE", 1);

        List<Offer> seeded = List.of(riad, dar, flight1, flight2, duster, clio, taxi1, taxi2, desert, akchour,
                darChaouen, mogador, flightAgadir, flightBack, yaris, taxiCasa, essaouiraTour, fesTour);
        saveOrUpdateOffers(seeded);
    }

    private void seedExtendedOffers() {
        User hotelSupplier = supplier("karim.idrissi@atlasvoyage.ma");
        User carSupplier = supplier("voitures@atlasvoyage.ma");
        User excursionSupplier = supplier("excursions@atlasvoyage.ma");

        City casablanca = city("Casablanca");
        City agadir = city("Agadir");
        City ouarzazate = city("Ouarzazate");
        LocalDate today = LocalDate.now();

        Hotel hotelCasa = base(new Hotel(), "Grand Hôtel Casablanca Port", "Hôtel d'affaires moderne proche de la marina de Casablanca.", 1200d, casablanca, hotelSupplier,
                List.of("http://localhost:5500/frontend/images/offers/hotel-casablanca.jpg"), new java.util.ArrayList<>());
        hotelCasa.setStars(4); hotelCasa.setAddress("Boulevard des Almohades, Casablanca"); hotelCasa.setAllowsPayOnArrival(true);
        setupHotel(hotelCasa, List.of(
                makeRoom("Chambre Deluxe", "Chambre moderne insonorisée avec espace de travail.", 2, 0, 12, 1200d, MealPlan.ROOM_ONLY, 32, "Queen Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.DESK, RoomAmenity.SOUNDPROOFING)),
                makeRoom("Executive Suite Marina", "Suite panoramique avec vue sur le port et la marina.", 2, 1, 5, 2100d, MealPlan.BREAKFAST_INCLUDED, 55, "King Size", java.util.Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.SEA_VIEW, RoomAmenity.MINIBAR, RoomAmenity.SAFE))
        ), java.util.Set.of(HotelAmenity.WIFI, HotelAmenity.PARKING, HotelAmenity.FITNESS_CENTER, HotelAmenity.BAR, HotelAmenity.RESTAURANT, HotelAmenity.RECEPTION_24H), today);

        Car suvAgadir = base(new Car(), "Toyota Prado 4x4 Agadir", "Véhicule tout-terrain idéal pour sillonner la côte et le Souss.", 750d, agadir, carSupplier,
                List.of("http://localhost:5500/frontend/images/offers/toyota-prado.jpg"), periods(today.plusDays(2), 7, 3));
        suvAgadir.setBrand("Toyota"); suvAgadir.setModel("Land Cruiser Prado"); suvAgadir.setTransmission("Automatique"); suvAgadir.setSeats(7);
        suvAgadir.setPickupLocation("Aéroport Agadir Al Massira"); suvAgadir.setDropoffLocations(List.of("Agadir (MA)"));
        suvAgadir.setAllowsDifferentDropoff(false); suvAgadir.setMinimumDriverAge(25); suvAgadir.setMaximumDriverAge(75);
        carDetails(suvAgadir, 3, "4X4", "DIESEL", 5, 4, 300, 10000d, "Assurance tous risques, franchise 15 000 MAD", 2, null);

        Excursion kasbahOuarzazate = base(new Excursion(), "Kasbahs et Studios de Cinéma Ouarzazate", "Visite des célèbres studios Atlas et de la Kasbah de Taourirt.", 480d, ouarzazate, excursionSupplier,
                List.of("http://localhost:5500/frontend/images/offers/ouarzazate-cinema.jpg"), excursionPeriods(today.plusDays(3), 6, 8));
        kasbahOuarzazate.setDurationHours(5); kasbahOuarzazate.setIncludesGuide(true); kasbahOuarzazate.setIncludesTransport(true); kasbahOuarzazate.setItinerary("Ouarzazate — Kasbah Taourirt — Atlas Film Studios");
        excursionDetails(kasbahOuarzazate, 300d, "Hall de votre hôtel à Ouarzazate", "Transport\nGuide\nEntrée des studios Atlas", "Déjeuner\nBoissons", "Français, Anglais", "FACILE", 2);

        saveOrUpdateOffers(List.of(hotelCasa, suvAgadir, kasbahOuarzazate));
    }

    private static void excursionDetails(Excursion e, Double childPrice, String meeting, String included, String excluded, String languages, String difficulty, int min) {
        e.setChildPrice(childPrice); e.setMeetingPoint(meeting); e.setIncludedItems(included); e.setExcludedItems(excluded);
        e.setGuideLanguages(languages); e.setDifficulty(difficulty); e.setMinParticipants(min);
    }

    private static void taxiDetails(TaxiTransfer t, int fleet, int passengers, int luggage, int minutes, int waiting, Double roundTrip) {
        t.setFleetSize(fleet); t.setMaxPassengers(passengers); t.setMaxLuggage(luggage); t.setTripMinutes(minutes);
        t.setWaitingMinutes(waiting); t.setRoundTripPrice(roundTrip);
    }

    private static void carDetails(Car c, int fleet, String category, String fuel, int doors, int luggage, Integer mileage,
                                   Double deposit, String insurance, int minDays, Double oneWayFee) {
        c.setFleetSize(fleet); c.setCategory(category); c.setFuelType(fuel); c.setAirConditioning(true);
        c.setDoors(doors); c.setLuggage(luggage); c.setMileageLimitKm(mileage); c.setDepositAmount(deposit);
        c.setInsurance(insurance); c.setMinimumRentalDays(minDays); c.setOneWayFee(oneWayFee);
    }

    private void saveOrUpdateOffers(List<Offer> offers) {
        for (Offer desired : offers) {
            Offer existing = offerRepository.findByTitleIgnoreCase(desired.getTitle()).orElse(null);
            if (existing == null) {
                offerRepository.save(desired);
            } else {
                boolean changed = false;
                if (!existing.getSupplier().getId().equals(desired.getSupplier().getId())) {
                    existing.setSupplier(desired.getSupplier());
                    changed = true;
                }
                if (existing instanceof Excursion current && desired instanceof Excursion template && current.getMeetingPoint() == null) {
                    // Informations pratiques ajoutées après coup : complétées si le prestataire ne les a pas encore saisies.
                    current.setChildPrice(template.getChildPrice()); current.setMeetingPoint(template.getMeetingPoint());
                    current.setIncludedItems(template.getIncludedItems()); current.setExcludedItems(template.getExcludedItems());
                    current.setGuideLanguages(template.getGuideLanguages()); current.setDifficulty(template.getDifficulty());
                    current.setMinParticipants(template.getMinParticipants());
                    changed = true;
                }
                if (existing instanceof TaxiTransfer current && desired instanceof TaxiTransfer template && current.getMaxLuggage() == null) {
                    // Caractéristiques ajoutées après coup : complétées si le transporteur ne les a pas encore saisies.
                    LocalDateTime nowSeed = LocalDateTime.now();
                    int open = current.getAvailabilities().stream().filter(a -> a.getEndAt().isAfter(nowSeed)).mapToInt(OfferAvailability::getCapacity).max().orElse(1);
                    current.setFleetSize(Math.max(open, template.getFleetSize()));
                    current.setMaxPassengers(template.getMaxPassengers()); current.setMaxLuggage(template.getMaxLuggage());
                    current.setTripMinutes(template.getTripMinutes()); current.setWaitingMinutes(template.getWaitingMinutes());
                    current.setRoundTripPrice(template.getRoundTripPrice()); current.setVehicleType(template.getVehicleType());
                    changed = true;
                }
                if (existing instanceof Car current && desired instanceof Car template) {
                    current.setPickupLocation(template.getPickupLocation());
                    current.setDropoffLocations(template.getDropoffLocations());
                    current.setAllowsDifferentDropoff(template.getAllowsDifferentDropoff());
                    current.setMinimumDriverAge(template.getMinimumDriverAge());
                    current.setMaximumDriverAge(template.getMaximumDriverAge());
                    // Caractéristiques ajoutées après coup : complétées seulement si le loueur ne les a pas encore saisies.
                    if (current.getCategory() == null) {
                        current.setCategory(template.getCategory()); current.setFuelType(template.getFuelType());
                        current.setDoors(template.getDoors()); current.setLuggage(template.getLuggage());
                        current.setMileageLimitKm(template.getMileageLimitKm()); current.setDepositAmount(template.getDepositAmount());
                        current.setInsurance(template.getInsurance()); current.setMinimumRentalDays(template.getMinimumRentalDays());
                        current.setOneWayFee(template.getOneWayFee()); current.setAirConditioning(true);
                        LocalDateTime nowSeed = LocalDateTime.now();
                        int open = current.getAvailabilities().stream().filter(a -> a.getEndAt().isAfter(nowSeed)).mapToInt(OfferAvailability::getCapacity).max().orElse(1);
                        current.setFleetSize(Math.max(open, current.getFleetSize() == null ? 1 : current.getFleetSize()));
                    }
                    changed = true;
                }
                if (existing instanceof Hotel current && desired instanceof Hotel template) {
                    if (current.getRoomTypes() == null || current.getRoomTypes().isEmpty()) {
                        for (HotelRoomType r : template.getRoomTypes()) {
                            r.setHotel(current);
                            current.getRoomTypes().add(r);
                        }
                        for (OfferAvailability a : template.getAvailabilities()) {
                            current.getAvailabilities().add(a);
                        }
                        current.setBasePrice(template.getBasePrice());
                        current.setAmenities(template.getAmenities());
                        changed = true;
                    } else {
                        // MISE À NIVEAU DES HÔTELS EXISTANTS :
                        // Pour chaque type de chambre actif sans période future, créer les 2 périodes
                        // (standard 6 mois puis haute saison 6 mois). Ne rien créer s'il existe déjà une période future.
                        LocalDateTime now = LocalDateTime.now(java.time.ZoneId.of("Africa/Casablanca"));
                        LocalDate startDate = now.toLocalDate();
                        for (HotelRoomType room : current.getRoomTypes()) {
                            if (!Boolean.TRUE.equals(room.getActive())) continue;
                            boolean hasFuturePeriod = current.getAvailabilities().stream()
                                    .anyMatch(a -> a.getRoomType() != null
                                            && (java.util.Objects.equals(a.getRoomType().getId(), room.getId()) || a.getRoomType() == room)
                                            && a.getEndAt() != null
                                            && a.getEndAt().isAfter(now));
                            if (!hasFuturePeriod) {
                                LocalDateTime p1Start = startDate.atTime(14, 0);
                                LocalDateTime p1End = startDate.plusMonths(6).atTime(12, 0);
                                OfferAvailability a1 = new OfferAvailability(room, p1Start, p1End, room.getTotalRooms(), room.getPricePerNight(), 1);

                                LocalDateTime p2Start = startDate.plusMonths(6).atTime(14, 0);
                                LocalDateTime p2End = startDate.plusMonths(12).atTime(12, 0);
                                java.math.BigDecimal highSeasonPrice = room.getPricePerNight().multiply(java.math.BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP);
                                OfferAvailability a2 = new OfferAvailability(room, p2Start, p2End, room.getTotalRooms(), highSeasonPrice, 2);

                                current.getAvailabilities().add(a1);
                                current.getAvailabilities().add(a2);
                                changed = true;
                            }
                        }
                        if (current.getAmenities() == null || current.getAmenities().isEmpty()) {
                            current.setAmenities(new java.util.HashSet<>(template.getAmenities()));
                            changed = true;
                        }
                        current.syncBasePrice();
                    }
                }
                if (changed) {
                    offerRepository.save(existing);
                }
            }
        }
    }

    private HotelRoomType makeRoom(String name, String desc, int adults, int children, int totalRooms,
                                   double price, MealPlan meal, int sqm, String bed, java.util.Set<RoomAmenity> amenities) {
        HotelRoomType r = new HotelRoomType();
        r.setName(name);
        r.setDescription(desc);
        r.setMaxAdults(adults);
        r.setMaxChildren(children);
        r.setTotalRooms(totalRooms);
        r.setPricePerNight(java.math.BigDecimal.valueOf(price).setScale(2, java.math.RoundingMode.HALF_UP));
        r.setMealPlan(meal);
        r.setRoomSizeSqm(sqm);
        r.setBedType(bed);
        r.setActive(true);
        r.setAmenities(new java.util.HashSet<>(amenities));
        return r;
    }

    private void setupHotel(Hotel hotel, List<HotelRoomType> rooms, java.util.Set<HotelAmenity> amenities, LocalDate startDate) {
        hotel.setAmenities(new java.util.HashSet<>(amenities));
        hotel.getRoomTypes().clear();
        hotel.getAvailabilities().clear();
        for (HotelRoomType room : rooms) {
            room.setHotel(hotel);
            hotel.getRoomTypes().add(room);
            // Périodes continues couvrant les 12 prochains mois (365 jours)
            LocalDateTime p1Start = startDate.atTime(14, 0);
            LocalDateTime p1End = startDate.plusMonths(6).atTime(12, 0);
            OfferAvailability a1 = new OfferAvailability(room, p1Start, p1End, room.getTotalRooms(), room.getPricePerNight(), 1);

            LocalDateTime p2Start = startDate.plusMonths(6).atTime(14, 0);
            LocalDateTime p2End = startDate.plusMonths(12).atTime(12, 0);
            java.math.BigDecimal highSeasonPrice = room.getPricePerNight().multiply(java.math.BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP);
            OfferAvailability a2 = new OfferAvailability(room, p2Start, p2End, room.getTotalRooms(), highSeasonPrice, 2);

            hotel.getAvailabilities().add(a1);
            hotel.getAvailabilities().add(a2);
        }
        hotel.getRoomTypes().stream()
                .filter(r -> Boolean.TRUE.equals(r.getActive()))
                .map(HotelRoomType::getPricePerNight)
                .min(java.math.BigDecimal::compareTo)
                .ifPresent(min -> hotel.setBasePrice(min.doubleValue()));
    }

    private User supplier(String email) {
        return userRepository.findByEmailIgnoreCase(email).orElseThrow();
    }

    private <T extends Offer> T base(T offer, String title, String description, double price, City city, User supplier,
                                     List<String> images, List<OfferAvailability> availabilities) {
        offer.setTitle(title);
        offer.setDescription(description);
        offer.setBasePrice(price);
        offer.setCity(city);
        offer.setSupplier(supplier);
        offer.setImages(images);
        offer.setAvailabilities(availabilities);
        offer.setActive(true);
        offer.setAllowsPayOnArrival(false);
        return offer;
    }

    private List<OfferAvailability> periods(LocalDate start, int days, int capacity) {
        return List.of(
                new OfferAvailability(start.atStartOfDay(), start.plusDays(days).atTime(LocalTime.MAX), capacity),
                new OfferAvailability(start.plusDays(days + 3).atStartOfDay(), start.plusDays(days * 2L + 3).atTime(LocalTime.MAX), capacity));
    }

    /** Une seule période continue (voitures, transferts) : les recherches sur les prochains mois trouvent des résultats. */
    private List<OfferAvailability> openPeriod(LocalDate start, int days, int capacity) {
        return List.of(new OfferAvailability(start.atStartOfDay(), start.plusDays(days).atTime(LocalTime.MAX), capacity));
    }

    private List<OfferAvailability> flightPeriod(LocalDate date, int hour, int minute, int capacity) {
        LocalDateTime departure = date.atTime(hour, minute);
        return List.of(new OfferAvailability(departure.minusHours(2), departure.plusHours(4), capacity));
    }

    private List<OfferAvailability> flightRoundTripPeriods(LocalDate outbound, LocalDate inbound, int capacity) {
        return List.of(new OfferAvailability(outbound.atTime(14, 0), outbound.atTime(22, 0), capacity),
                new OfferAvailability(inbound.atTime(16, 0), inbound.atTime(23, 0), capacity));
    }

    private List<OfferAvailability> excursionPeriods(LocalDate firstDate, int occurrences, int capacity) {
        return java.util.stream.IntStream.range(0, occurrences)
                .mapToObj(i -> new OfferAvailability(firstDate.plusDays(i * 3L).atTime(7, 0), firstDate.plusDays(i * 3L).atTime(20, 0), capacity))
                .toList();
    }

    private void seedSettings() {
        seedSetting(SettingKeys.BOOKING_CANCELLATION_HOURS, "48", SettingType.INTEGER, "Délai d'annulation client (heures)", 0.0, 720.0);
        seedSetting(SettingKeys.PAYMENT_EXPIRATION_MINUTES, "30", SettingType.INTEGER, "Délai d'expiration du paiement (minutes)", 5.0, 1440.0);
        seedSetting(SettingKeys.OFFERS_IMAGES_MAX, "5", SettingType.INTEGER, "Nombre maximum d'images par offre", 1.0, 10.0);
        seedSetting(SettingKeys.CURRENCY_DEFAULT, "MAD", SettingType.STRING, "Devise par défaut de la plateforme", null, null);
        seedSetting(SettingKeys.PAYMENT_CASH_ENABLED, "true", SettingType.BOOLEAN, "Autoriser le paiement en espèces à l'arrivée", null, null);
        seedSetting(SettingKeys.MAINTENANCE_ENABLED, "false", SettingType.BOOLEAN, "Activer le mode maintenance", null, null);
        seedSetting(SettingKeys.MAINTENANCE_MESSAGE, "Atlas Voyage est actuellement en maintenance. Nous serons de retour très bientôt.", SettingType.STRING, "Message affiché aux visiteurs pendant la maintenance", null, null);
        seedSetting(SettingKeys.HOTEL_MAX_STAY_NIGHTS, "30", SettingType.INTEGER, "Durée maximale d'un séjour à l'hôtel (nuits)", 1.0, 365.0);
        seedSetting(SettingKeys.COMMISSION_RATE_DEFAULT, "10", SettingType.DECIMAL, "Commission (%) retenue par la plateforme sur chaque réservation", 0.0, 100.0);
    }

    private void seedSetting(String key, String defaultValue, SettingType type, String description, Double min, Double max) {
        if (!settingRepository.existsBySettingKey(key)) {
            Setting setting = new Setting(key, defaultValue, type, description, min, max, "SYSTEM");
            settingRepository.save(setting);
        }
    }
}
