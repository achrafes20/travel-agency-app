package com.agence.voyage.service;

import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.dto.OfferResponse;
import com.agence.voyage.dto.OfferSearchResponse;
import com.agence.voyage.entity.Car;
import com.agence.voyage.entity.City;
import com.agence.voyage.entity.Excursion;
import com.agence.voyage.entity.Flight;
import com.agence.voyage.entity.Hotel;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.MealPlan;
import com.agence.voyage.entity.Offer;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.entity.OfferType;
import com.agence.voyage.entity.AuditAction;
import com.agence.voyage.entity.OfferTranslation;
import com.agence.voyage.repository.OfferTranslationRepository;
import com.agence.voyage.entity.Role;
import com.agence.voyage.entity.SettingKeys;
import com.agence.voyage.repository.FavoriteRepository;
import org.springframework.lang.Nullable;
import com.agence.voyage.entity.TaxiTransfer;
import com.agence.voyage.entity.User;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ForbiddenException;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.OfferRepository;
import com.agence.voyage.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.time.LocalDateTime;

@Service
public class OfferService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(OfferService.class);

    private static final int MAX_IMAGES = 5;
    private static final int MAX_PAGE_SIZE = 100;

    private final OfferRepository offerRepository;
    private final CityRepository cityRepository;
    private final UserRepository userRepository;
    private final NotificationEvents notifications;
    private final AssetAttachmentService assets;
    private final FavoriteRepository favoriteRepository;
    private final AuditService auditService;
    private final SettingService settingService;
    /** Occupation des hôtels (null dans les tests unitaires qui construisent le service à la main). */
    private HotelOccupancy hotelOccupancy;

    @Autowired(required = false)
    public void setHotelOccupancy(HotelOccupancy hotelOccupancy) { this.hotelOccupancy = hotelOccupancy; }

    private com.agence.voyage.repository.HotelRoomTypeRepository hotelRoomTypeRepository;

    @Autowired(required = false)
    public void setHotelRoomTypeRepository(com.agence.voyage.repository.HotelRoomTypeRepository repository) { this.hotelRoomTypeRepository = repository; }
    @Autowired(required = false)
    private OfferTranslationRepository offerTranslationRepository;

    @Autowired
    public OfferService(OfferRepository offerRepository, CityRepository cityRepository, UserRepository userRepository,
                        org.springframework.context.ApplicationEventPublisher publisher, AssetAttachmentService assets,
                        @Nullable FavoriteRepository favoriteRepository,
                        @Nullable AuditService auditService,
                        @Nullable SettingService settingService) {
        this.offerRepository = offerRepository;
        this.cityRepository = cityRepository;
        this.userRepository = userRepository;
        this.notifications=new NotificationEvents(publisher);
        this.assets = assets;
        this.favoriteRepository = favoriteRepository;
        this.auditService = auditService;
        this.settingService = settingService;
    }

    public OfferService(OfferRepository offerRepository, CityRepository cityRepository, UserRepository userRepository,
                        org.springframework.context.ApplicationEventPublisher publisher, AssetAttachmentService assets) {
        this(offerRepository, cityRepository, userRepository, publisher, assets, null, null, null);
    }

    public List<Offer> findAll(Long supplierId, OfferType type) {
        log.debug("list resource=offer");
        List<Offer> offers = supplierId != null
                ? offerRepository.findBySupplierId(supplierId)
                : offerRepository.findAll();
        if (type == null) {
            return offers;
        }
        return offers.stream().filter(o -> typeOf(o) == type).toList();
    }

    /**
     * Construit les DTO pendant que la session JPA est encore ouverte. Les collections
     * d'une offre sont volontairement lazy et ne doivent pas être parcourues par le contrôleur.
     */
    @Transactional(readOnly = true)
    public List<OfferResponse> findAllResponses(Long supplierId, OfferType type) {
        // Hôtels : types de chambre et périodes chargés pour le résumé d'inventaire des listes.
        return findAll(supplierId, type).stream().peek(this::initializeHotelIfPresent).map(OfferResponse::from).toList();
    }

    /**
     * Catalogue public : seules les offres actives et en stock sont proposées.
     * Le filtre de type n'entre pas dans {@code typeCounts}, pour que chaque case à cocher affiche son propre total.
     */
    @Transactional(readOnly = true)
    public OfferSearchResponse search(Long cityId, List<OfferType> types, Double maxPrice, Boolean payOnArrival,
                                      LocalDateTime startAt, LocalDateTime endAt, String sort, int page, int size) {
        return search(cityId, types, maxPrice, payOnArrival, startAt, endAt, null, null, null, sort, page, size);
    }

    /**
     * Recherche avec critères de séjour hôtelier : un hôtel n'est proposé que si un de ses types de chambre
     * accueille les voyageurs (adultes / enfants / chambres) et a assez de chambres libres sur chaque nuit,
     * réservations existantes déduites.
     */
    @Transactional(readOnly = true)
    public OfferSearchResponse search(Long cityId, List<OfferType> types, Double maxPrice, Boolean payOnArrival,
                                      LocalDateTime startAt, LocalDateTime endAt, Integer adults, Integer children, Integer rooms,
                                      String sort, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String normalizedSort = PaginationSupport.offerSort(sort);

        List<Offer> available = offerRepository.findAll().stream()
                .filter(o -> Boolean.TRUE.equals(o.getActive()))
                .filter(o -> o instanceof Hotel h && !h.getRoomTypes().isEmpty()
                        ? hotelMatches(h, startAt, endAt, adults, children, rooms)
                        : isAvailable(o, startAt, endAt, 1))
                .toList();
        double catalogueMax = available.stream().mapToDouble(Offer::getBasePrice).max().orElse(0);

        List<Offer> matching = available.stream()
                .filter(o -> cityId == null || o.getCity().getId().equals(cityId))
                .filter(o -> maxPrice == null || o.getBasePrice() <= maxPrice)
                .filter(o -> !Boolean.TRUE.equals(payOnArrival) || Boolean.TRUE.equals(o.getAllowsPayOnArrival()))
                .toList();

        Map<OfferType, Long> typeCounts = new EnumMap<>(OfferType.class);
        for (OfferType type : OfferType.values()) {
            typeCounts.put(type, 0L);
        }
        matching.forEach(o -> typeCounts.merge(typeOf(o), 1L, Long::sum));

        Comparator<Offer> order = PaginationSupport.comparator(normalizedSort);
        List<Offer> filtered = matching.stream()
                .filter(o -> types == null || types.isEmpty() || types.contains(typeOf(o)))
                .sorted(order)
                .toList();

        int totalPages = (int) Math.ceil(filtered.size() / (double) safeSize);
        int from = (int) Math.min((long) safePage * safeSize, filtered.size());
        int to = Math.min(from + safeSize, filtered.size());
        List<OfferResponse> content = filtered.subList(from, to).stream().map(OfferResponse::from).toList();
        return new OfferSearchResponse(content, filtered.size(), totalPages, safePage, safeSize, typeCounts, catalogueMax, normalizedSort);
    }

    public OfferSearchResponse search(Long cityId, List<OfferType> types, Double maxPrice, Boolean payOnArrival,
                                      String sort, int page, int size) {
        return search(cityId, types, maxPrice, payOnArrival, null, null, sort, page, size);
    }

    /** Types de chambre d'un hôtel capables d'accueillir le séjour demandé (dates facultatives). */
    public List<HotelRoomType> matchingRoomTypes(Hotel hotel, LocalDateTime startAt, LocalDateTime endAt,
                                                 Integer adultsParam, Integer childrenParam, Integer roomsParam) {
        if (!Boolean.TRUE.equals(hotel.getActive()) || hotel.getRoomTypes() == null) return List.of();
        int rooms = roomsParam != null && roomsParam > 0 ? roomsParam : 1;
        int adults = adultsParam != null && adultsParam > 0 ? adultsParam : rooms;
        int children = childrenParam != null && childrenParam > 0 ? childrenParam : 0;
        if (adults < rooms) return List.of();
        java.time.LocalDate today = java.time.LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        int maxStay = settingService != null ? settingService.getInt(SettingKeys.HOTEL_MAX_STAY_NIGHTS) : 30;
        return hotel.getRoomTypes().stream()
                .filter(rt -> Boolean.TRUE.equals(rt.getActive()))
                .filter(rt -> rt.getTotalRooms() != null && rt.getTotalRooms() >= rooms)
                .filter(rt -> (rt.getMaxAdults() != null ? rt.getMaxAdults() : 2) * rooms >= adults)
                .filter(rt -> (rt.getMaxChildren() != null ? rt.getMaxChildren() : 0) * rooms >= children)
                .filter(rt -> {
                    if (startAt == null) {
                        // Ancien modèle (stock sans période) : disponible tant que la chambre existe en nombre suffisant.
                        if (rt.getAvailabilities() == null || rt.getAvailabilities().isEmpty()) return true;
                        return hotelOccupancy != null ? hotelOccupancy.hasFutureAvailability(rt, rooms, today)
                                : rt.getAvailabilities().stream().anyMatch(a -> a.getCapacity() != null && a.getCapacity() >= rooms
                                        && a.getEndAt().toLocalDate().isAfter(today));
                    }
                    java.time.LocalDate checkIn = startAt.toLocalDate();
                    java.time.LocalDate checkOut = endAt != null && endAt.toLocalDate().isAfter(checkIn) ? endAt.toLocalDate() : checkIn.plusDays(1);
                    try {
                        // Mêmes règles que la réservation : couverture de chaque nuit, séjour minimum, durée maximale.
                        BookingPricing.calculateHotelStay(rt, checkIn, checkOut, rooms, adults, children, maxStay, today);
                    } catch (BusinessException notBookable) {
                        return false;
                    }
                    return hotelOccupancy == null || hotelOccupancy.availableRooms(rt, checkIn, checkOut) >= rooms;
                })
                .toList();
    }

    private boolean hotelMatches(Hotel hotel, LocalDateTime startAt, LocalDateTime endAt, Integer adults, Integer children, Integer rooms) {
        return !matchingRoomTypes(hotel, startAt, endAt, adults, children, rooms).isEmpty();
    }

    public static boolean isAvailable(Offer offer, LocalDateTime startAt, LocalDateTime endAt, int quantity) {
        if (!Boolean.TRUE.equals(offer.getActive())) return false;
        if (offer instanceof Hotel hotel && hotel.getRoomTypes() != null && !hotel.getRoomTypes().isEmpty()) {
            List<HotelRoomType> activeRooms = hotel.getRoomTypes().stream()
                    .filter(r -> Boolean.TRUE.equals(r.getActive()))
                    .toList();
            if (activeRooms.isEmpty()) return false;
            boolean hasAnyAvailabilities = activeRooms.stream().anyMatch(rt -> rt.getAvailabilities() != null && !rt.getAvailabilities().isEmpty());
            if (!hasAnyAvailabilities) {
                // Ancien modèle (stock sans période), comme les autres catégories : le stock vaut pour toute date.
                // La recherche datée du catalogue applique, elle, les règles hôtelières complètes (matchingRoomTypes).
                return activeRooms.stream().anyMatch(rt -> (rt.getTotalRooms() != null ? rt.getTotalRooms() : 0) >= quantity);
            }
            if (startAt == null && endAt == null) {
                LocalDateTime now = LocalDateTime.now();
                return activeRooms.stream().anyMatch(rt -> rt.getAvailabilities() != null && rt.getAvailabilities().stream()
                        .anyMatch(a -> a.getCapacity() != null && a.getCapacity() >= quantity && a.getEndAt().isAfter(now)));
            }
            java.time.LocalDate checkIn = startAt.toLocalDate();
            java.time.LocalDate checkOut = endAt != null && !endAt.toLocalDate().equals(checkIn)
                    ? endAt.toLocalDate()
                    : checkIn.plusDays(1);
            if (!checkOut.isAfter(checkIn)) return false;
            long nights = java.time.temporal.ChronoUnit.DAYS.between(checkIn, checkOut);
            return activeRooms.stream().anyMatch(rt -> {
                List<OfferAvailability> avs = rt.getAvailabilities() != null ? rt.getAvailabilities() : List.of();
                for (int i = 0; i < nights; i++) {
                    java.time.LocalDate night = checkIn.plusDays(i);
                    boolean covered = avs.stream().anyMatch(a -> BookingPricing.coversNight(a, night) && a.getCapacity() != null && a.getCapacity() >= quantity);
                    if (!covered) return false;
                }
                return true;
            });
        }
        if (offer.getAvailabilities() == null || offer.getAvailabilities().isEmpty()) {
            return offer.getStock() != null && offer.getStock() >= quantity;
        }
        if (startAt == null && endAt == null) {
            LocalDateTime now = LocalDateTime.now();
            return offer.getAvailabilities().stream().anyMatch(a -> a.getCapacity() != null && a.getCapacity() >= quantity && a.getEndAt().isAfter(now));
        }
        if (offer instanceof Flight) {
            boolean outbound = offer.getAvailabilities().stream().anyMatch(a -> a.getCapacity() >= quantity
                    && !startAt.toLocalDate().isBefore(a.getStartAt().toLocalDate()) && !startAt.toLocalDate().isAfter(a.getEndAt().toLocalDate()));
            boolean inbound = endAt == null || endAt.toLocalDate().equals(startAt.toLocalDate()) || offer.getAvailabilities().stream().anyMatch(a -> a.getCapacity() >= quantity
                    && !endAt.toLocalDate().isBefore(a.getStartAt().toLocalDate()) && !endAt.toLocalDate().isAfter(a.getEndAt().toLocalDate()));
            return outbound && inbound;
        }
        LocalDateTime requestedStart = startAt == null ? LocalDateTime.now() : startAt;
        LocalDateTime requestedEnd = endAt == null ? requestedStart : endAt;
        return offer.getAvailabilities().stream().anyMatch(a -> a.getCapacity() != null && a.getCapacity() >= quantity
                && !requestedStart.isBefore(a.getStartAt()) && !requestedEnd.isAfter(a.getEndAt()));
    }

    public Offer findById(Long id) {
        return offerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Offre introuvable : id=" + id));
    }

    @Transactional(readOnly = true)
    public OfferResponse findResponseById(Long id, String locale) {
        return toLocalizedResponse(findById(id), locale);
    }

    @Transactional
    public Offer moderate(Long id, boolean active, String reason, Long adminId) {
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Administrateur introuvable : id=" + adminId));
        if (admin.getRole() != Role.ADMIN || admin.isArchived()) {
            throw new ForbiddenException("Seul un administrateur actif peut modérer une offre");
        }
        String cleanReason = blankToNull(reason);
        if (!active && cleanReason == null) {
            throw new BusinessException("Le motif de désactivation est obligatoire");
        }
        Offer offer = findById(id);
        boolean oldActive = Boolean.TRUE.equals(offer.getActive());
        offer.setActive(active);
        offer.setModerationReason(cleanReason);
        offer.setModeratedAt(LocalDateTime.now());
        offer.setModeratedBy(admin);
        notifications.publish(new com.agence.voyage.event.OfferModerationChangedEvent("moderation:"+java.util.UUID.randomUUID(),
            offer.getId(),offer.getSupplier().getId(),offer.getTitle(),active,cleanReason));
        if (auditService != null) {
            auditService.log(AuditAction.OFFER_MODERATED, "Offer", offer.getId(),
                (active ? "Réactivation" : "Désactivation") + " de l'offre #" + offer.getId() + " (" + offer.getTitle() + ")",
                Map.of("active", oldActive),
                Map.of("active", active, "reason", cleanReason != null ? cleanReason : ""));
        }
        Offer saved = offerRepository.save(offer);
        // La réponse est construite par le contrôleur, hors transaction : collections chargées ici.
        org.hibernate.Hibernate.initialize(saved.getAvailabilities());
        org.hibernate.Hibernate.initialize(saved.getImages());
        initializeHotelIfPresent(saved);
        return saved;
    }

    @Transactional
    public Offer create(OfferRequest request) {
        Offer offer = newInstance(request.getType());
        apply(offer, request);
        Offer saved=offerRepository.saveAndFlush(offer);
        assets.replaceOfferImages(saved.getSupplier().getId(),saved.getId(),saved.getImages(),java.util.Set.of());
        initializeHotelIfPresent(saved);
        return saved;
    }

    @Transactional
    public Offer update(Long id, OfferRequest request) {
        Offer offer = findById(id);
        java.util.Set<String> previousImages=new java.util.HashSet<>(offer.getImages());
        if (typeOf(offer) != request.getType()) {
            throw new BusinessException("Le type d'une offre ne peut pas être modifié");
        }
        apply(offer, request);
        assets.replaceOfferImages(offer.getSupplier().getId(),offer.getId(),offer.getImages(),previousImages);
        Offer saved = offerRepository.save(offer);
        initializeHotelIfPresent(saved);
        return saved;
    }

    /** Modification par un fournisseur : refusée (403) si l'offre appartient à un autre fournisseur. */
    @Transactional
    public Offer update(Long id, OfferRequest request, Long actingUserId) {
        Offer current = findById(id);
        assertOwner(current, actingUserId);
        boolean adminDisabled = !Boolean.TRUE.equals(current.getActive()) && current.getModeratedBy() != null;
        String scheduleBefore = flightSchedule(current);
        boolean activeBefore = Boolean.TRUE.equals(current.getActive());
        Offer updated = update(id, request);
        if (adminDisabled) {
            updated.setActive(false);
            updated = offerRepository.save(updated);
        }
        warnFlightPassengers(updated, scheduleBefore, activeBefore);
        return updated;
    }

    private com.agence.voyage.service.NotificationService passengerNotifications;
    private com.agence.voyage.repository.BookingItemRepository bookingItems;
    @Autowired(required = false)
    public void setPassengerNotifications(com.agence.voyage.service.NotificationService n) { this.passengerNotifications = n; }
    @Autowired(required = false)
    public void setBookingItems(com.agence.voyage.repository.BookingItemRepository r) { this.bookingItems = r; }
    private com.agence.voyage.repository.BookingRepository bookingsRepository;
    @Autowired(required = false)
    public void setBookingsRepository(com.agence.voyage.repository.BookingRepository r) { this.bookingsRepository = r; }

    private static final java.time.format.DateTimeFormatter FLIGHT_TIME = java.time.format.DateTimeFormatter.ofPattern("EEEE d MMMM yyyy 'à' HH:mm", java.util.Locale.FRANCE);

    /** Horaires d'un vol sous forme comparable (null pour une autre prestation). */
    private static String flightSchedule(Offer offer) {
        if (!(org.hibernate.Hibernate.unproxy(offer) instanceof Flight f)) return null;
        return f.getDepartureDateTime() + "|" + f.getArrivalDateTime() + "|" + f.getRoundTrip() + "|" + f.getReturnDepartureDateTime() + "|" + f.getReturnArrivalDateTime();
    }

    /** Prévient les passagers ayant une réservation active si le vol change d'horaire ou n'est plus proposé. */
    private void warnFlightPassengers(Offer offer, String scheduleBefore, boolean activeBefore) {
        if (scheduleBefore == null || passengerNotifications == null || bookingItems == null) return;
        if (!(org.hibernate.Hibernate.unproxy(offer) instanceof Flight f)) return;
        boolean rescheduled = !scheduleBefore.equals(flightSchedule(f));
        boolean withdrawn = activeBefore && !Boolean.TRUE.equals(f.getActive());
        if (!rescheduled && !withdrawn) return;
        List<Long> clients = bookingItems.activeClientIdsForOffer(f.getId());
        if (clients.isEmpty()) return;
        if (rescheduled && bookingsRepository != null) {
            LocalDateTime at = LocalDateTime.now();
            LocalDateTime start = f.getDepartureDateTime();
            LocalDateTime end = Boolean.TRUE.equals(f.getRoundTrip()) && f.getReturnArrivalDateTime() != null ? f.getReturnArrivalDateTime()
                    : f.getArrivalDateTime() != null ? f.getArrivalDateTime() : start;
            bookingsRepository.findActiveByOffer(f.getId()).forEach(b -> {
                b.setScheduleChangedAt(at);
                // Les lignes de ce vol prennent les nouveaux horaires ; la réservation recalcule ses bornes.
                b.getItems().stream().filter(i -> i.getOffer() != null && f.getId().equals(i.getOffer().getId())).forEach(i -> {
                    if (start != null) i.setServiceStartAt(start);
                    if (end != null) i.setServiceEndAt(end);
                });
                b.getItems().stream().map(com.agence.voyage.entity.BookingItem::getServiceStartAt).filter(java.util.Objects::nonNull).min(java.util.Comparator.naturalOrder()).ifPresent(b::setServiceStartAt);
                b.getItems().stream().map(com.agence.voyage.entity.BookingItem::getServiceEndAt).filter(java.util.Objects::nonNull).max(java.util.Comparator.naturalOrder()).ifPresent(b::setServiceEndAt);
            });
        }
        String flight = f.getTitle() + (f.getFlightNumber() == null ? "" : " (" + f.getFlightNumber() + ")");
        String title = withdrawn ? "Vol retiré de la vente : " + flight : "Changement d'horaire : " + flight;
        String message = withdrawn
                ? "La compagnie a retiré ce vol de la vente. Votre réservation reste enregistrée : contactez le support Atlas Voyage pour la suite (report ou remboursement)."
                : "Nouvel horaire de départ : " + (f.getDepartureDateTime() == null ? "à confirmer" : FLIGHT_TIME.format(f.getDepartureDateTime()))
                  + (Boolean.TRUE.equals(f.getRoundTrip()) && f.getReturnDepartureDateTime() != null ? ". Retour : " + FLIGHT_TIME.format(f.getReturnDepartureDateTime()) : "")
                  + ". Ouvrez votre réservation pour accepter ce nouvel horaire ou annuler sans frais.";
        passengerNotifications.notifyMany(clients, com.agence.voyage.entity.NotificationType.SYSTEM, title, message,
                "client/index.html?page=reservations", "OFFER", f.getId(), "flight-change:" + f.getId() + ":" + flightSchedule(f) + ":" + f.getActive());
    }

    @Transactional
    public void delete(Long id, Long actingUserId) {
        assertOwner(findById(id), actingUserId);
        delete(id);
    }

    private static void assertOwner(Offer offer, Long userId) {
        if (offer.getSupplier() == null || !offer.getSupplier().getId().equals(userId)) {
            throw new ForbiddenException(com.agence.voyage.exception.ErrorCode.NOT_OWNER, "Cette offre appartient à un autre fournisseur");
        }
    }

    @Transactional
    public void delete(Long id) {
        Offer offer = findById(id);
        if (favoriteRepository != null) {
            favoriteRepository.deleteByOffer(offer);
        }
        try {
            assets.replaceOfferImages(offer.getSupplier().getId(),offer.getId(),List.of(),java.util.Set.of());
            offerRepository.delete(offer);
            offerRepository.flush();
            if (auditService != null) {
                auditService.log(AuditAction.OFFER_DELETED, "Offer", offer.getId(),
                    "Suppression de l'offre #" + offer.getId() + " (" + offer.getTitle() + ")",
                    Map.of("id", offer.getId(), "title", offer.getTitle()), null);
            }
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(
                    "Impossible de supprimer cette offre : elle est utilisée dans des paniers, bundles ou réservations. "
                            + "Désactivez-la à la place.");
        }
    }

    public static OfferType typeOf(Offer offer) {
        if (offer == null) throw new IllegalArgumentException("L'offre ne peut pas être null");
        Offer real = (Offer) org.hibernate.Hibernate.unproxy(offer);
        if (real instanceof Flight) return OfferType.FLIGHT;
        if (real instanceof Hotel) return OfferType.HOTEL;
        if (real instanceof Car) return OfferType.CAR;
        if (real instanceof TaxiTransfer) return OfferType.TAXI_TRANSFER;
        if (real instanceof Excursion) return OfferType.EXCURSION;
        throw new IllegalStateException("Type d'offre inconnu : " + real.getClass().getSimpleName());
    }

    private static Offer newInstance(OfferType type) {
        return switch (type) {
            case FLIGHT -> new Flight();
            case HOTEL -> new Hotel();
            case CAR -> new Car();
            case TAXI_TRANSFER -> new TaxiTransfer();
            case EXCURSION -> new Excursion();
        };
    }

    private void apply(Offer offer, OfferRequest r) {
        City city = resolveCity(r);
        User supplier = userRepository.findById(r.getSupplierId())
                .orElseThrow(() -> new ResourceNotFoundException("Fournisseur introuvable : id=" + r.getSupplierId()));
        if (supplier.getRole() != Role.SUPPLIER || supplier.isArchived()) {
            throw new BusinessException("L'utilisateur indiqué n'est pas un fournisseur actif");
        }
        if (supplier.getSupplierCategory() != null && supplier.getSupplierCategory() != r.getType()) {
            throw new ForbiddenException(com.agence.voyage.exception.ErrorCode.SUPPLIER_CATEGORY_MISMATCH, "Ce compte fournisseur est autorisé uniquement pour les offres de type " + supplier.getSupplierCategory());
        }

        offer.setTitle(r.getTitle().trim());
        offer.setDescription(blankToNull(r.getDescription()));
        offer.setBasePrice(r.getBasePrice());
        // Hôtels : les périodes appartiennent aux types de chambre (voir applyHotel), jamais remplacées en bloc.
        List<OfferAvailability> periods = offer instanceof Hotel ? List.of() : syncAvailabilities(offer, cleanAvailabilities(r.getAvailabilities()), r.getAvailabilities());
        if (!(offer instanceof Hotel)) {
            offer.setAvailabilities(periods);
            offer.setStock(periods.isEmpty() ? (r.getStock() == null ? 0 : r.getStock())
                    : periods.stream().mapToInt(OfferAvailability::getCapacity).max().orElse(0));
        }
        if (Boolean.TRUE.equals(r.getAllowsPayOnArrival()) && settingService != null && !settingService.getBoolean(SettingKeys.PAYMENT_CASH_ENABLED)) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.PAY_ON_ARRIVAL_NOT_ALLOWED, "Le paiement à l'arrivée est actuellement désactivé sur la plateforme");
        }
        offer.setAllowsPayOnArrival(Boolean.TRUE.equals(r.getAllowsPayOnArrival()));
        Integer cancellation = r.getFreeCancellationHours();
        if (cancellation != null && cancellation != -1 && (cancellation < 0 || cancellation > 720)) {
            throw new BusinessException("Le délai d'annulation gratuite doit être compris entre 0 et 720 heures (ou « non annulable »)");
        }
        offer.setFreeCancellationHours(cancellation);
        offer.setActive(r.getActive() == null || r.getActive());
        offer.setImages(cleanImages(r.getImages()));
        offer.setCity(city);
        offer.setSupplier(supplier);

        if (offer instanceof Flight f) {
            f.setAirline(required(r.getAirline(), "La compagnie aérienne est obligatoire"));
            f.setFlightNumber(blankToNull(r.getFlightNumber()));
            f.setDepartureAirport(required(r.getDepartureAirport(), "L'aéroport de départ est obligatoire"));
            f.setArrivalAirport(required(r.getArrivalAirport(), "L'aéroport d'arrivée est obligatoire"));
            if (r.getDepartureDateTime() != null && r.getArrivalDateTime() != null
                    && !r.getArrivalDateTime().isAfter(r.getDepartureDateTime())) {
                throw new BusinessException("L'arrivée doit être postérieure au départ");
            }
            f.setDepartureDateTime(r.getDepartureDateTime());
            f.setArrivalDateTime(r.getArrivalDateTime());
            boolean roundTrip = Boolean.TRUE.equals(r.getRoundTrip());
            f.setRoundTrip(roundTrip);
            f.setCabinClass(r.getCabinClass() == null || r.getCabinClass().isBlank() ? "ECONOMY" : r.getCabinClass().trim().toUpperCase());
            f.setBaggageAllowance(blankToNull(r.getBaggageAllowance()));
            if ((r.getChildPrice() != null && r.getChildPrice() < 0) || (r.getInfantPrice() != null && r.getInfantPrice() < 0)) {
                throw new BusinessException("Les prix enfant et bébé ne peuvent pas être négatifs");
            }
            f.setChildPrice(r.getChildPrice());
            f.setInfantPrice(r.getInfantPrice());
            int stops = r.getStops() == null ? 0 : r.getStops();
            if (stops < 0 || stops > 3) throw new BusinessException("Le nombre d’escales doit être compris entre 0 et 3");
            f.setStops(stops);
            if (!List.of("ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST").contains(f.getCabinClass())) {
                throw new BusinessException("Classe de voyage invalide");
            }
            if (roundTrip) {
                if (r.getReturnDepartureDateTime() == null || r.getReturnArrivalDateTime() == null) {
                    throw new BusinessException("Les dates du vol retour sont obligatoires pour un aller-retour");
                }
                if (!r.getReturnDepartureDateTime().isAfter(r.getArrivalDateTime())
                        || !r.getReturnArrivalDateTime().isAfter(r.getReturnDepartureDateTime())) {
                    throw new BusinessException("Les dates du retour doivent suivre l'arrivée du vol aller");
                }
                f.setReturnDepartureDateTime(r.getReturnDepartureDateTime());
                f.setReturnArrivalDateTime(r.getReturnArrivalDateTime());
            } else {
                f.setReturnDepartureDateTime(null); f.setReturnArrivalDateTime(null);
            }
            if (!periods.isEmpty() && periods.stream().noneMatch(p -> !f.getDepartureDateTime().isBefore(p.getStartAt()) && !f.getDepartureDateTime().isAfter(p.getEndAt()))) {
                throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_NOT_AVAILABLE, "Une disponibilité doit couvrir le départ du vol aller");
            }
            if (roundTrip && !periods.isEmpty() && periods.stream().noneMatch(p -> !f.getReturnDepartureDateTime().isBefore(p.getStartAt()) && !f.getReturnDepartureDateTime().isAfter(p.getEndAt()))) {
                throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_NOT_AVAILABLE, "Une disponibilité doit couvrir le départ du vol retour");
            }
        } else if (offer instanceof Hotel h) {
            applyHotel(h, r);
        } else if (offer instanceof Car c) {
            if (r.getSeats() != null && r.getSeats() < 1) {
                throw new BusinessException("Le nombre de places doit être supérieur à 0");
            }
            c.setBrand(required(r.getBrand(), "La marque est obligatoire"));
            c.setModel(blankToNull(r.getModel()));
            c.setTransmission(blankToNull(r.getTransmission()));
            c.setSeats(r.getSeats());
            c.setPickupLocation(required(r.getPickupLocation(), "Le lieu de prise en charge est obligatoire"));
            c.setAllowsDifferentDropoff(Boolean.TRUE.equals(r.getAllowsDifferentDropoff()));
            List<String> dropoffLocations = cleanLocations(r.getDropoffLocations());
            // Compatibilité avec les anciens clients qui envoyaient un seul lieu.
            if (dropoffLocations.isEmpty() && r.getDropoffLocation() != null && !r.getDropoffLocation().isBlank()) {
                dropoffLocations = List.of(r.getDropoffLocation().trim());
            }
            if (c.getAllowsDifferentDropoff() && dropoffLocations.isEmpty()) {
                throw new BusinessException("Ajoutez au moins un lieu de restitution autorisé");
            }
            c.setDropoffLocations(c.getAllowsDifferentDropoff() ? dropoffLocations : List.of(c.getPickupLocation()));
            int minimumAge = r.getMinimumDriverAge() == null ? 21 : r.getMinimumDriverAge();
            int maximumAge = r.getMaximumDriverAge() == null ? 75 : r.getMaximumDriverAge();
            if (minimumAge < 18 || maximumAge > 99 || maximumAge < minimumAge) {
                throw new BusinessException("La plage d'âge du conducteur doit être comprise entre 18 et 99 ans");
            }
            c.setMinimumDriverAge(minimumAge);
            c.setMaximumDriverAge(maximumAge);
        } else if (offer instanceof TaxiTransfer t) {
            t.setPickupLocation(required(r.getPickupLocation(), "Le lieu de prise en charge est obligatoire"));
            t.setDropoffLocation(required(r.getDropoffLocation(), "Le lieu de dépose est obligatoire"));
            t.setVehicleType(blankToNull(r.getVehicleType()));
        } else if (offer instanceof Excursion e) {
            if (r.getDurationHours() == null || r.getDurationHours() < 1) {
                throw new BusinessException("La durée de l'excursion doit être d'au moins 1 heure");
            }
            e.setDurationHours(r.getDurationHours());
            e.setIncludesGuide(Boolean.TRUE.equals(r.getIncludesGuide()));
            e.setIncludesTransport(Boolean.TRUE.equals(r.getIncludesTransport()));
            e.setItinerary(blankToNull(r.getItinerary()));
        }
    }

    private City resolveCity(OfferRequest request) {
        if (request.getCityId() != null) {
            return cityRepository.findById(request.getCityId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Ville introuvable : id=" + request.getCityId()));
        }
        String name = required(request.getCityName(),
                "Recherchez puis sélectionnez une ville dans les suggestions");
        return resolveOrCreateCity(name, request);
    }

    private City resolveOrCreateCity(String name, OfferRequest request) {
        String normalized = com.agence.voyage.util.CityNormalizer.normalizeForComparison(name);
        java.util.Optional<City> existing = cityRepository.findByNormalizedName(normalized)
                .or(() -> cityRepository.findByNameIgnoreCase(name.trim()));
        if (existing.isPresent()) {
            City city = existing.get();
            boolean updated = false;
            if (city.getLatitude() == null && request.getCityLatitude() != null) {
                city.setLatitude(com.agence.voyage.util.CityNormalizer.roundCoordinate(request.getCityLatitude()));
                updated = true;
            }
            if (city.getLongitude() == null && request.getCityLongitude() != null) {
                city.setLongitude(com.agence.voyage.util.CityNormalizer.roundCoordinate(request.getCityLongitude()));
                updated = true;
            }
            if (Boolean.TRUE.equals(request.getCityHasAirport()) && !Boolean.TRUE.equals(city.getHasAirport())) {
                city.setHasAirport(true);
                updated = true;
            }
            if (updated) {
                cityRepository.save(city);
            }
            return city;
        }

        String country = (request.getCityCountry() != null && !request.getCityCountry().isBlank())
                ? request.getCityCountry().trim()
                : "Maroc";
        String countryCode = (request.getCityCountryCode() != null && !request.getCityCountryCode().isBlank())
                ? request.getCityCountryCode().trim().toUpperCase(java.util.Locale.ROOT)
                : "MA";
        Boolean hasAirport = Boolean.TRUE.equals(request.getCityHasAirport());

        City newCity = new City(
                name.trim(),
                com.agence.voyage.util.CityNormalizer.roundCoordinate(request.getCityLatitude()),
                com.agence.voyage.util.CityNormalizer.roundCoordinate(request.getCityLongitude()),
                country,
                countryCode,
                hasAirport
        );

        try {
            return cityRepository.saveAndFlush(newCity);
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            return cityRepository.findByNormalizedName(normalized)
                    .or(() -> cityRepository.findByNameIgnoreCase(name.trim()))
                    .orElseThrow(() -> ex);
        }
    }

    private List<String> cleanImages(List<String> images) {
        List<String> cleaned = new ArrayList<>();
        if (images != null) {
            for (String image : images) {
                if (image != null && !image.isBlank()) {
                    cleaned.add(image.trim());
                }
            }
        }
        int maxAllowed = MAX_IMAGES;
        if (settingService != null) {
            int dynamicMax = settingService.getInt(SettingKeys.OFFERS_IMAGES_MAX);
            if (dynamicMax > 0) {
                maxAllowed = dynamicMax;
            }
        }
        if (cleaned.size() > maxAllowed) {
            throw new BusinessException("Une offre ne peut pas avoir plus de " + maxAllowed + " images");
        }
        return cleaned;
    }

    private static List<String> cleanLocations(List<String> locations) {
        if (locations == null) return new ArrayList<>();
        List<String> cleaned = locations.stream().filter(v -> v != null && !v.isBlank()).map(String::trim).distinct().toList();
        if (cleaned.size() > 20) throw new BusinessException("Une voiture ne peut pas avoir plus de 20 lieux de restitution");
        return new ArrayList<>(cleaned);
    }

    /**
     * Établissement + types de chambre + périodes par type de chambre.
     * Les chambres absentes de la requête sont supprimées (ou désactivées si une réservation les référence) ;
     * aucune nuit déjà réservée ne peut être supprimée ni réduite.
     */
    private void applyHotel(Hotel h, OfferRequest r) {
        if (r.getStars() == null || r.getStars() < 1 || r.getStars() > 5) {
            throw new BusinessException("Le classement doit être compris entre 1 et 5 étoiles");
        }
        h.setStars(r.getStars());
        h.setAddress(blankToNull(r.getAddress()));
        java.time.LocalTime checkIn = HotelInventoryRules.parseTime(r.getCheckInTime(), "Heure d'arrivée");
        java.time.LocalTime checkOut = HotelInventoryRules.parseTime(r.getCheckOutTime(), "Heure de départ");
        if (checkIn != null) h.setCheckInTime(checkIn);
        if (checkOut != null) h.setCheckOutTime(checkOut);
        if (r.getCancellationPolicy() != null) h.setCancellationNotes(blankToNull(r.getCancellationPolicy()));
        if (r.getChildPolicy() != null) h.setChildrenPolicy(blankToNull(r.getChildPolicy()));
        if (r.getHotelAmenities() != null) h.setAmenities(new java.util.HashSet<>(r.getHotelAmenities()));

        if (r.getRoomTypes() != null && !r.getRoomTypes().isEmpty()) {
            java.util.Set<HotelRoomType> kept = new java.util.HashSet<>();
            java.util.Set<String> names = new java.util.HashSet<>();
            int index = 0;
            for (OfferRequest.RoomTypeInput in : r.getRoomTypes()) {
                index++;
                HotelInventoryRules.validateRoomType(in, "#" + index);
                if (!names.add(in.getName().trim().toLowerCase(java.util.Locale.ROOT))) {
                    throw new BusinessException("Deux types de chambre portent le même nom : « " + in.getName().trim() + " »");
                }
                HotelRoomType target = null;
                if (in.getId() != null) {
                    target = h.getRoomTypes().stream().filter(x -> in.getId().equals(x.getId())).findFirst()
                            .orElseThrow(() -> new BusinessException("Type de chambre inconnu pour cet établissement : id=" + in.getId()));
                }
                if (target == null) {
                    target = new HotelRoomType();
                    target.setHotel(h);
                    h.getRoomTypes().add(target);
                }
                int totalRooms = in.getTotalRooms();
                HotelInventoryRules.applyRoomFields(target, in);
                // Établissement déjà enregistré : la nouvelle chambre doit exister avant ses périodes.
                if (target.getId() == null && h.getId() != null && hotelRoomTypeRepository != null) {
                    target = hotelRoomTypeRepository.save(target);
                }
                HotelInventoryRules.applyTotalRooms(target, totalRooms, hotelOccupancy);
                if (in.getAvailabilities() != null) {
                    HotelInventoryRules.syncPeriods(h, target, in.getAvailabilities(), hotelOccupancy);
                }
                kept.add(target);
            }
            for (HotelRoomType removed : new ArrayList<>(h.getRoomTypes())) {
                if (!kept.contains(removed)) HotelInventoryRules.removeRoomType(h, removed, hotelOccupancy);
            }
            if (h.getRoomTypes().stream().noneMatch(rt -> Boolean.TRUE.equals(rt.getActive()))) {
                throw new BusinessException("Au moins un type de chambre doit être actif à la vente");
            }
        } else if (h.getRoomTypes().size() <= 1) {
            applyLegacySingleRoom(h, r);
        }
        // Sinon (modification sans types de chambre dans la requête) : l'inventaire existant est conservé.
        // Périodes orphelines (sans type de chambre, créées par d'anciennes versions) : retirées si non réservées.
        if (!h.getRoomTypes().isEmpty()) {
            h.getAvailabilities().removeIf(p -> p.getRoomType() == null && !p.hasAllocations());
        }
        h.setRoomType(h.getRoomTypes().stream().filter(rt -> Boolean.TRUE.equals(rt.getActive())).map(HotelRoomType::getName)
                .findFirst().orElse(h.getRoomTypes().isEmpty() ? "Chambre Standard" : h.getRoomTypes().get(0).getName()));
        h.setStock(HotelInventoryRules.totalRooms(h));
        h.syncBasePrice();
    }

    /**
     * Ancienne API (sans types de chambre) : l'établissement a une chambre standard unique dont le stock, le prix
     * et les périodes suivent la requête. Stock 0 sans période : aucune chambre vendable (comme auparavant).
     * Mêmes protections que l'assistant : pas de chevauchement, nuits réservées intactes.
     */
    private void applyLegacySingleRoom(Hotel h, OfferRequest r) {
        List<OfferRequest.AvailabilityInput> legacy = (r.getAvailabilities() != null ? r.getAvailabilities() : List.<OfferRequest.AvailabilityInput>of())
                .stream().filter(p -> p.getCapacity() == null || p.getCapacity() > 0).toList();
        HotelRoomType standard = h.getRoomTypes().isEmpty() ? null : h.getRoomTypes().get(0);
        boolean soldOut = legacy.isEmpty() && r.getStock() != null && r.getStock() <= 0;
        if (soldOut) {
            if (standard != null) standard.setActive(false);
            return;
        }
        if (r.getBasePrice() == null || r.getBasePrice() <= 0) {
            throw new BusinessException("Le prix par nuit doit être supérieur à 0");
        }
        if (standard == null) {
            standard = new HotelRoomType();
            standard.setHotel(h);
            standard.setMaxAdults(2);
            standard.setMaxChildren(0);
            standard.setMealPlan(MealPlan.ROOM_ONLY);
            h.getRoomTypes().add(standard);
        }
        standard.setName(r.getRoomType() != null && !r.getRoomType().isBlank() ? r.getRoomType().trim()
                : standard.getName() != null ? standard.getName() : "Chambre Standard");
        standard.setPricePerNight(java.math.BigDecimal.valueOf(r.getBasePrice()));
        standard.setActive(true);
        int rooms = Math.max(1, legacy.stream().map(OfferRequest.AvailabilityInput::getCapacity).filter(java.util.Objects::nonNull)
                .max(Integer::compareTo).orElse(r.getStock() != null ? r.getStock() : 1));
        if (standard.getTotalRooms() == null) standard.setTotalRooms(rooms);
        if (standard.getId() == null && h.getId() != null && hotelRoomTypeRepository != null) {
            standard = hotelRoomTypeRepository.save(standard);
        }
        HotelInventoryRules.applyTotalRooms(standard, rooms, hotelOccupancy);
        HotelInventoryRules.syncPeriods(h, standard, legacy, hotelOccupancy);
    }

    /**
     * Modification d’une offre (hors hôtel) : une période existante désignée par son identifiant est mise à jour
     * sur place (ses réservations restent rattachées) ; une période réservée ne peut pas disparaître.
     */
    private static List<OfferAvailability> syncAvailabilities(Offer offer, List<OfferAvailability> cleaned, List<OfferRequest.AvailabilityInput> inputs) {
        if (offer.getId() == null || offer.getAvailabilities() == null || offer.getAvailabilities().isEmpty() || inputs == null) return cleaned;
        java.util.Map<Long, OfferAvailability> existing = new java.util.HashMap<>();
        offer.getAvailabilities().forEach(a -> { if (a.getId() != null) existing.put(a.getId(), a); });
        java.util.Map<String, Long> idByKey = new java.util.HashMap<>();
        for (OfferRequest.AvailabilityInput in : inputs) {
            if (in.getId() != null && in.getStartAt() != null) idByKey.put(in.getStartAt() + "|" + in.getEndAt() + "|" + in.getCapacity(), in.getId());
        }
        List<OfferAvailability> result = new ArrayList<>();
        java.util.Set<Long> kept = new java.util.HashSet<>();
        for (OfferAvailability c : cleaned) {
            Long id = idByKey.get(c.getStartAt() + "|" + c.getEndAt() + "|" + c.getCapacity());
            OfferAvailability current = id == null ? null : existing.get(id);
            if (current != null && kept.add(id)) {
                current.setStartAt(c.getStartAt()); current.setEndAt(c.getEndAt()); current.setCapacity(c.getCapacity());
                result.add(current);
            } else result.add(c);
        }
        for (OfferAvailability old : existing.values()) {
            if (!kept.contains(old.getId()) && old.hasAllocations()) {
                throw new BusinessException("La période du " + old.getStartAt().toLocalDate() + " comporte des réservations : elle ne peut pas être supprimée");
            }
        }
        return result;
    }

    private static List<OfferAvailability> cleanAvailabilities(List<OfferRequest.AvailabilityInput> inputs) {
        if (inputs == null) return new ArrayList<>();
        List<OfferAvailability> result = new ArrayList<>();
        for (OfferRequest.AvailabilityInput input : inputs) {
            if (input.getStartAt() == null || input.getEndAt() == null || !input.getEndAt().isAfter(input.getStartAt())) {
                throw new BusinessException("Chaque disponibilité doit avoir une fin postérieure au début");
            }
            if (input.getCapacity() == null || input.getCapacity() < 0) {
                throw new BusinessException("La capacité d'une disponibilité ne peut pas être négative");
            }
            result.add(new OfferAvailability(input.getStartAt(), input.getEndAt(), input.getCapacity()));
        }
        result.sort(Comparator.comparing(OfferAvailability::getStartAt));
        for (int i=1; i<result.size(); i++) {
            if (result.get(i).getStartAt().isBefore(result.get(i-1).getEndAt())) {
                throw new BusinessException(com.agence.voyage.exception.ErrorCode.AVAILABILITY_OVERLAP, "Les périodes de disponibilité d'une offre ne doivent pas se chevaucher");
            }
        }
        return result;
    }

    private static String required(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new BusinessException(message);
        }
        return value.trim();
    }

    public List<OfferTranslation> getTranslations(Long offerId) {
        if (offerTranslationRepository == null) return List.of();
        return offerTranslationRepository.findByOfferId(offerId);
    }

    @Transactional
    public OfferTranslation saveTranslation(Long offerId, String locale, com.agence.voyage.dto.OfferTranslationRequest req, Long userId, boolean isAdmin) {
        Offer offer = findById(offerId);
        if (!isAdmin && (offer.getSupplier() == null || !offer.getSupplier().getId().equals(userId))) {
            throw new ForbiddenException(com.agence.voyage.exception.ErrorCode.FORBIDDEN, "Seul le fournisseur propriétaire ou l'administrateur peut modifier les traductions de cette offre");
        }
        String cleanLocale = locale.trim().toLowerCase();
        if (!cleanLocale.equals("en") && !cleanLocale.equals("ar")) {
            throw new BusinessException("Langue de traduction non supportée : " + locale);
        }
        OfferTranslation translation = offerTranslationRepository.findByOfferIdAndLocale(offerId, cleanLocale)
                .orElse(new OfferTranslation(offer, cleanLocale, req.getTitle(), req.getDescription()));
        translation.setTitle(req.getTitle().trim());
        if (req.getDescription() != null) translation.setDescription(req.getDescription().trim());
        if (req.getItinerary() != null) translation.setItinerary(req.getItinerary().trim());
        return offerTranslationRepository.save(translation);
    }

    @Transactional
    public void deleteTranslation(Long offerId, String locale, Long userId, boolean isAdmin) {
        Offer offer = findById(offerId);
        if (!isAdmin && (offer.getSupplier() == null || !offer.getSupplier().getId().equals(userId))) {
            throw new ForbiddenException(com.agence.voyage.exception.ErrorCode.FORBIDDEN, "Seul le fournisseur propriétaire ou l'administrateur peut supprimer les traductions de cette offre");
        }
        if (offerTranslationRepository != null) {
            offerTranslationRepository.deleteByOfferIdAndLocale(offerId, locale.trim().toLowerCase());
        }
    }

    private void initializeHotelIfPresent(Offer offer) {
        if (offer instanceof Hotel h) {
            org.hibernate.Hibernate.initialize(h.getAmenities());
            org.hibernate.Hibernate.initialize(h.getRoomTypes());
            if (h.getRoomTypes() != null) {
                for (var rt : h.getRoomTypes()) {
                    org.hibernate.Hibernate.initialize(rt.getAmenities());
                    org.hibernate.Hibernate.initialize(rt.getImages());
                    org.hibernate.Hibernate.initialize(rt.getAvailabilities());
                }
            }
        }
    }

    public OfferResponse toLocalizedResponse(Offer offer, String locale) {
        initializeHotelIfPresent(offer);
        OfferResponse resp = OfferResponse.from(offer);
        if (offerTranslationRepository != null && offer != null) {
            List<OfferTranslation> translations = offerTranslationRepository.findByOfferId(offer.getId());
            List<String> langs = new ArrayList<>();
            langs.add("fr");
            for (OfferTranslation t : translations) {
                langs.add(t.getLocale());
                if (locale != null && locale.equalsIgnoreCase(t.getLocale())) {
                    resp.applyTranslation(t);
                }
            }
            resp.setAvailableLanguages(langs);
        }
        return resp;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
