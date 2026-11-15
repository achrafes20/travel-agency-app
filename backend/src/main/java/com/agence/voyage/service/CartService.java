package com.agence.voyage.service;

import com.agence.voyage.dto.CartItemRequest;
import com.agence.voyage.dto.CartResponse;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.BundleRepository;
import com.agence.voyage.repository.CartRepository;
import com.agence.voyage.repository.HotelRoomTypeRepository;
import com.agence.voyage.repository.OfferRepository;
import com.agence.voyage.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Service gérant le panier client.
 * La tarification par nuit pour les hôtels est calculée via {@link BookingPricing#calculateHotelStay}.
 */
@Service
public class CartService {
    private static final Logger log = LoggerFactory.getLogger(CartService.class);

    private final CartRepository cartRepository;
    private final UserRepository userRepository;
    private final OfferRepository offerRepository;
    private final BundleRepository bundleRepository;
    private final PromoCodeService promoCodeService;
    private final HotelRoomTypeRepository hotelRoomTypeRepository;
    private final SettingService settingService;
    private final ObjectMapper objectMapper;
    private HotelOccupancy hotelOccupancy;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setHotelOccupancy(HotelOccupancy hotelOccupancy) { this.hotelOccupancy = hotelOccupancy; }

    private CarFleet carFleet;
    private BookingTravelCriteria travelCriteria;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setCarFleet(CarFleet carFleet) { this.carFleet = carFleet; }
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setTravelCriteria(BookingTravelCriteria travelCriteria) { this.travelCriteria = travelCriteria; }

    private static Car carOf(Offer o) { return o != null && org.hibernate.Hibernate.unproxy(o) instanceof Car c ? c : null; }

    /** Autres lignes du panier sur la même voiture, sous forme de locations (pour déduire leurs véhicules). */
    private List<com.agence.voyage.entity.BookingItem> otherCarLines(Cart cart, CartItem self, Car car) {
        List<com.agence.voyage.entity.BookingItem> out = new java.util.ArrayList<>();
        for (CartItem other : cart.getItems()) {
            if (other == self || other.getOffer() == null || !Objects.equals(other.getOffer().getId(), car.getId())) continue;
            try {
                BookingTravelCriteria.Period p = travelCriteria.parse(car, other.getTravelCriteria(), LocalDateTime.now(BookingPricing.CASABLANCA_ZONE));
                com.agence.voyage.entity.BookingItem fake = new com.agence.voyage.entity.BookingItem();
                fake.setServiceStartAt(p.start());
                fake.setServiceEndAt(p.end());
                fake.setQuantity(other.getQuantity());
                out.add(fake);
            } catch (BusinessException ignored) { /* ligne invalide : signalée sur sa propre ligne */ }
        }
        return out;
    }

    /** Devis d'une ligne de location (lève une erreur si les critères sont invalides). */
    private CarFleet.Quote carQuote(CartItem item, Car car, int vehicles) {
        BookingTravelCriteria.Period p = travelCriteria.parse(car, item.getTravelCriteria(), LocalDateTime.now(BookingPricing.CASABLANCA_ZONE));
        return carFleet.quote(car, p.start(), p.end(), vehicles, carFleet.differentDropoff(item.getTravelCriteria()),
                item.getCart() == null ? List.of() : otherCarLines(item.getCart(), item, car));
    }

    private TaxiFleet taxiFleet;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setTaxiFleet(TaxiFleet taxiFleet) { this.taxiFleet = taxiFleet; }
    private static TaxiTransfer taxiOf(Offer o) { return o != null && org.hibernate.Hibernate.unproxy(o) instanceof TaxiTransfer t ? t : null; }

    /** Autres lignes du panier sur le même transfert, sous forme de courses. */
    private List<com.agence.voyage.entity.BookingItem> otherTaxiLines(Cart cart, CartItem self, TaxiTransfer t) {
        List<com.agence.voyage.entity.BookingItem> out = new java.util.ArrayList<>();
        for (CartItem other : cart.getItems()) {
            if (other == self || other.getOffer() == null || !Objects.equals(other.getOffer().getId(), t.getId())) continue;
            try {
                BookingTravelCriteria.Period p = travelCriteria.parse(t, other.getTravelCriteria(), LocalDateTime.now(BookingPricing.CASABLANCA_ZONE));
                com.agence.voyage.entity.BookingItem fake = new com.agence.voyage.entity.BookingItem();
                fake.setServiceStartAt(p.start()); fake.setServiceEndAt(p.end()); fake.setQuantity(other.getQuantity());
                out.add(fake);
            } catch (BusinessException ignored) { /* signalée sur sa propre ligne */ }
        }
        return out;
    }

    /** Devis d'une ligne de transfert (lève une erreur si les critères sont invalides). */
    private TaxiFleet.Quote taxiQuote(CartItem item, TaxiTransfer t) {
        BookingTravelCriteria.Period p = travelCriteria.parse(t, item.getTravelCriteria(), LocalDateTime.now(BookingPricing.CASABLANCA_ZONE));
        boolean round = TaxiFleet.roundTrip(t, p.start(), p.end());
        return taxiFleet.quote(t, p.start(), round ? p.end().minusMinutes(TaxiFleet.minutes(t)) : null, p.people(),
                item.getCart() == null ? List.of() : otherTaxiLines(item.getCart(), item, t));
    }

    private CartResponse.CarLine carLine(CartItem item) {
        TaxiTransfer taxi = taxiOf(item.getOffer());
        if (taxi != null && taxiFleet != null && travelCriteria != null) {
            try {
                TaxiFleet.Quote q = taxiQuote(item, taxi);
                return new CartResponse.CarLine(q.perVehicle().doubleValue(), q.available(), q.problem(), 0);
            } catch (BusinessException invalid) {
                return new CartResponse.CarLine(taxi.getBasePrice() == null ? 0 : taxi.getBasePrice(), 0, "Horaires ou trajet à revoir pour ce transfert", 0);
            }
        }
        Car car = carOf(item.getOffer());
        if (car == null || carFleet == null || travelCriteria == null) return null;
        try {
            CarFleet.Quote q = carQuote(item, car, item.getQuantity());
            return new CartResponse.CarLine(q.perVehicle().doubleValue(), q.available(), q.problem(), q.days());
        } catch (BusinessException invalid) {
            return new CartResponse.CarLine(car.getBasePrice() == null ? 0 : car.getBasePrice(), 0,
                    "Dates, lieux ou âge du conducteur à revoir pour cette location", 1);
        }
    }

    public CartService(CartRepository cartRepository, UserRepository userRepository, OfferRepository offerRepository,
                       BundleRepository bundleRepository, PromoCodeService promoCodeService,
                       HotelRoomTypeRepository hotelRoomTypeRepository,
                       @org.springframework.lang.Nullable SettingService settingService,
                       @org.springframework.lang.Nullable ObjectMapper objectMapper) {
        this.cartRepository = cartRepository;
        this.userRepository = userRepository;
        this.offerRepository = offerRepository;
        this.bundleRepository = bundleRepository;
        this.promoCodeService = promoCodeService;
        this.hotelRoomTypeRepository = hotelRoomTypeRepository;
        this.settingService = settingService;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @Transactional
    public CartResponse getCart(Long clientId) {
        return view(findOrCreate(clientId));
    }

    @Transactional
    public CartResponse addItem(Long clientId, CartItemRequest request) {
        if ((request.getOfferId() == null) == (request.getBundleId() == null)) {
            throw new BusinessException("Indiquez une offre ou un bundle (un seul des deux)");
        }

        if (request.getOfferId() != null) {
            Offer offer = offerRepository.findById(request.getOfferId()).orElseThrow(() ->
                    new ResourceNotFoundException("Offre introuvable : id=" + request.getOfferId()));

            boolean hasExplicitHotelParams = request.getRoomTypeId() != null
                    || request.getCheckInDate() != null
                    || request.getCheckOutDate() != null
                    || request.getRooms() != null
                    || hasHotelDatesInJson(request.getTravelCriteria());

            if (offer instanceof Hotel hotel && (!hotel.getRoomTypes().isEmpty() || request.getRoomTypeId() != null) && hasExplicitHotelParams) {
                return addHotelItem(clientId, hotel, request);
            }
        }

        int quantity = request.getQuantity() == null ? 1 : request.getQuantity();
        // Vol : une place et un prix par passager ; la quantité suit le nombre de passagers des critères.
        boolean flight = request.getOfferId() != null && offerRepository.findById(request.getOfferId())
                .map(o -> org.hibernate.Hibernate.unproxy(o) instanceof Flight).orElse(false);
        if (flight) quantity = FlightFares.validate(FlightFares.party(request.getTravelCriteria())).seats();
        TaxiTransfer taxiOffer = request.getOfferId() == null ? null : offerRepository.findById(request.getOfferId()).map(CartService::taxiOf).orElse(null);
        if (taxiOffer != null) quantity = TaxiFleet.vehiclesFor(taxiOffer, Math.max(1, passengersOf(request.getTravelCriteria())));
        boolean excursion = request.getOfferId() != null && offerRepository.findById(request.getOfferId())
                .map(o -> org.hibernate.Hibernate.unproxy(o) instanceof Excursion).orElse(false);
        if (excursion) quantity = ExcursionFares.validate(ExcursionFares.party(request.getTravelCriteria())).seats();
        Cart cart = findOrCreate(clientId);

        CartItem item = cart.getItems().stream()
                .filter(i -> request.getOfferId() != null
                        ? i.getOffer() != null && i.getOffer().getId().equals(request.getOfferId())
                        : i.getBundle() != null && i.getBundle().getId().equals(request.getBundleId()))
                .filter(i -> Objects.equals(i.getTravelCriteria(), request.getTravelCriteria()))
                .findFirst().orElse(null);
        if (item == null) {
            item = new CartItem();
            item.setCart(cart);
            if (request.getOfferId() != null) {
                item.setOffer(offerRepository.findById(request.getOfferId()).orElseThrow(() ->
                        new ResourceNotFoundException("Offre introuvable : id=" + request.getOfferId())));
            } else {
                item.setBundle(bundleRepository.findById(request.getBundleId()).orElseThrow(() ->
                        new ResourceNotFoundException("Bundle introuvable : id=" + request.getBundleId())));
            }
            item.setQuantity(0);
            cart.getItems().add(item);
        }
        int wanted = flight || taxiOffer != null || excursion ? quantity : item.getQuantity() + quantity;
        if (request.getTravelCriteria() != null) item.setTravelCriteria(request.getTravelCriteria());
        assertAvailable(item, wanted);
        item.setQuantity(wanted);
        return save(cart);
    }

    private CartResponse addHotelItem(Long clientId, Hotel hotel, CartItemRequest request) {
        Cart cart = findOrCreate(clientId);
        HotelRoomType roomType = resolveRoomType(hotel, request);
        LocalDate checkIn = resolveCheckInDate(request);
        LocalDate checkOut = resolveCheckOutDate(request);
        int rooms = resolveRooms(request);
        int adults = resolveAdults(request, rooms);
        int children = resolveChildren(request);

        int maxStayNights = settingService != null ? settingService.getInt(SettingKeys.HOTEL_MAX_STAY_NIGHTS) : 30;
        LocalDate today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);

        BookingPricing.HotelStayPricing stay = BookingPricing.calculateHotelStay(
                roomType, checkIn, checkOut, rooms, adults, children, maxStayNights, today
        );

        if (hotelOccupancy != null) {
            int free = hotelOccupancy.availableRooms(roomType, checkIn, checkOut);
            if (free < rooms) {
                throw new com.agence.voyage.exception.InsufficientCapacityException(free == 0
                        ? "« " + roomType.getName() + " » est complet pour ces dates. Essayez d'autres dates ou un autre type de chambre."
                        : "Il ne reste que " + free + " chambre(s) « " + roomType.getName() + " » pour ces dates (demandées : " + rooms + ").");
            }
        }

        String normalizedJson = buildHotelTravelCriteria(roomType, checkIn, checkOut, rooms, adults, children, stay);

        CartItem item = cart.getItems().stream()
                .filter(i -> i.getOffer() != null && i.getOffer().getId().equals(hotel.getId()))
                .filter(i -> i.getHotelRoomType() != null && Objects.equals(i.getHotelRoomType().getId(), roomType.getId()))
                .filter(i -> Objects.equals(i.getCheckInDate(), checkIn) && Objects.equals(i.getCheckOutDate(), checkOut))
                .findFirst().orElse(null);

        if (item == null) {
            item = new CartItem();
            item.setCart(cart);
            item.setOffer(hotel);
            item.setHotelRoomType(roomType);
            item.setCheckInDate(checkIn);
            item.setCheckOutDate(checkOut);
            item.setRooms(rooms);
            item.setQuantity(rooms);
            item.setTravelCriteria(normalizedJson);
            cart.getItems().add(item);
        } else {
            item.setHotelRoomType(roomType);
            item.setCheckInDate(checkIn);
            item.setCheckOutDate(checkOut);
            item.setRooms(rooms);
            item.setQuantity(rooms);
            item.setTravelCriteria(normalizedJson);
        }

        return save(cart);
    }

    private boolean hasHotelDatesInJson(String json) {
        if (json == null || json.isBlank() || objectMapper == null) return false;
        try {
            JsonNode n = objectMapper.readTree(json);
            return (n.has("hotelArrival") && n.has("hotelDeparture"))
                    || (n.has("checkIn") && n.has("checkOut"))
                    || (n.has("checkInDate") && n.has("checkOutDate"))
                    || (n.has("startDate") && n.has("endDate"));
        } catch (Exception e) {
            return false;
        }
    }

    /** Le type de chambre doit appartenir à l'hôtel réservé (sinon on pourrait payer le prix d'un autre hôtel). */
    private HotelRoomType resolveRoomType(Hotel hotel, CartItemRequest request) {
        HotelRoomType roomType = findRoomType(hotel, request);
        if (roomType == null || roomType.getHotel() == null || !Objects.equals(roomType.getHotel().getId(), hotel.getId())) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_NOT_AVAILABLE,
                    "Ce type de chambre n'appartient pas à l'établissement « " + hotel.getTitle() + " »");
        }
        return roomType;
    }

    private HotelRoomType findRoomType(Hotel hotel, CartItemRequest request) {
        if (request.getRoomTypeId() != null) {
            return hotelRoomTypeRepository.findById(request.getRoomTypeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + request.getRoomTypeId()));
        }
        if (request.getTravelCriteria() != null && !request.getTravelCriteria().isBlank()) {
            try {
                JsonNode n = objectMapper.readTree(request.getTravelCriteria());
                if (n.has("roomTypeId")) {
                    return hotelRoomTypeRepository.findById(n.path("roomTypeId").asLong())
                            .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable"));
                }
                if (n.has("roomType")) {
                    String name = n.path("roomType").asText();
                    return hotel.getRoomTypes().stream()
                            .filter(r -> r.getName().equalsIgnoreCase(name))
                            .findFirst()
                            .orElse(hotel.getRoomTypes().isEmpty() ? null : hotel.getRoomTypes().get(0));
                }
            } catch (Exception ignored) {}
        }
        return hotel.getRoomTypes().stream()
                .filter(r -> Boolean.TRUE.equals(r.getActive()))
                .findFirst()
                .orElseThrow(() -> new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_NOT_AVAILABLE, "Aucun type de chambre disponible pour cet hôtel"));
    }

    private LocalDate resolveCheckInDate(CartItemRequest request) {
        if (request.getCheckInDate() != null) return request.getCheckInDate();
        return extractLocalDate(request.getTravelCriteria(), "checkIn", "checkInDate", "startDate", "hotelArrival", "start");
    }

    private LocalDate resolveCheckOutDate(CartItemRequest request) {
        if (request.getCheckOutDate() != null) return request.getCheckOutDate();
        return extractLocalDate(request.getTravelCriteria(), "checkOut", "checkOutDate", "endDate", "hotelDeparture", "end");
    }

    private int resolveRooms(CartItemRequest request) {
        if (request.getRooms() != null && request.getRooms() >= 1) return request.getRooms();
        if (request.getQuantity() != null && request.getQuantity() >= 1) return request.getQuantity();
        return extractInt(request.getTravelCriteria(), 1, "rooms", "chambres");
    }

    private int resolveAdults(CartItemRequest request, int rooms) {
        return extractInt(request.getTravelCriteria(), Math.max(rooms, 1), "adults", "hotelAdults", "travelers", "voyageurs");
    }

    private int resolveChildren(CartItemRequest request) {
        return extractInt(request.getTravelCriteria(), 0, "children", "hotelChildren", "enfants");
    }

    private LocalDate extractLocalDate(String json, String... keys) {
        if (json == null || json.isBlank()) return null;
        try {
            JsonNode n = objectMapper.readTree(json);
            for (String k : keys) {
                if (n.hasNonNull(k)) {
                    String text = n.path(k).asText().trim();
                    if (!text.isEmpty()) {
                        if (text.length() >= 10) return LocalDate.parse(text.substring(0, 10));
                    }
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private int extractInt(String json, int fallback, String... keys) {
        if (json == null || json.isBlank()) return fallback;
        try {
            JsonNode n = objectMapper.readTree(json);
            for (String k : keys) {
                if (n.hasNonNull(k)) {
                    return n.path(k).asInt(fallback);
                }
            }
        } catch (Exception ignored) {}
        return fallback;
    }

    private String buildHotelTravelCriteria(HotelRoomType roomType, LocalDate checkIn, LocalDate checkOut,
                                           int rooms, int adults, int children, BookingPricing.HotelStayPricing stay) {
        try {
            var node = objectMapper.createObjectNode();
            node.put("hotelArrival", checkIn.toString());
            node.put("hotelDeparture", checkOut.toString());
            node.put("startDate", checkIn.toString());
            node.put("endDate", checkOut.toString());
            node.put("rooms", rooms);
            node.put("adults", adults);
            node.put("children", children);
            node.put("travelers", adults + children);
            node.put("roomTypeId", roomType.getId());
            node.put("roomTypeName", roomType.getName());
            node.put("nights", stay.nights());
            node.put("pricePerRoom", stay.pricePerRoom());
            node.put("totalPrice", stay.totalPrice());
            return objectMapper.writeValueAsString(node);
        } catch (Exception e) {
            return "{}";
        }
    }

    @Transactional
    public CartResponse updateItem(Long clientId, Long itemId, CartItemRequest request) {
        if (request.getQuantity() == null) {
            throw new BusinessException("La quantité est obligatoire");
        }
        Cart cart = findOrCreate(clientId);
        CartItem item = findItem(cart, itemId);
        if (item.getOffer() instanceof Hotel) {
            item.setQuantity(request.getQuantity());
            item.setRooms(request.getQuantity());
            return save(cart);
        }
        if (taxiOf(item.getOffer()) != null) {
            throw new BusinessException("Le nombre de véhicules d'un transfert dépend du nombre de passagers : modifiez-le depuis la fiche du transfert");
        }
        if (item.getOffer() != null && org.hibernate.Hibernate.unproxy(item.getOffer()) instanceof Excursion) {
            // Excursion : la quantité est le nombre de participants ; les enfants restent, les adultes s'ajustent.
            ExcursionFares.Party party = ExcursionFares.party(item.getTravelCriteria());
            ExcursionFares.validate(new ExcursionFares.Party(request.getQuantity() - party.children(), party.children()));
            assertAvailable(item, request.getQuantity());
            item.setTravelCriteria(withPassengers(item.getTravelCriteria(), request.getQuantity()));
            item.setQuantity(request.getQuantity());
            return save(cart);
        }
        assertAvailable(item, request.getQuantity());
        if (item.getOffer() != null && org.hibernate.Hibernate.unproxy(item.getOffer()) instanceof Flight) {
            FlightFares.Party party = FlightFares.party(item.getTravelCriteria());
            FlightFares.validate(new FlightFares.Party(Math.max(1, request.getQuantity() - party.children()), party.children(), party.infants()));
            item.setTravelCriteria(withPassengers(item.getTravelCriteria(), request.getQuantity()));
        }
        item.setQuantity(request.getQuantity());
        return save(cart);
    }

    /** Passagers d'un transfert lus dans les critères (taxiPassengers, passengers ou travelers). */
    private int passengersOf(String criteria) {
        try {
            JsonNode n = objectMapper.readTree(criteria == null ? "{}" : criteria);
            for (String k : List.of("taxiPassengers", "passengers", "travelers")) {
                String v = n.path(k).asText("").trim();
                if (v.matches("[0-9]{1,3}")) return Integer.parseInt(v);
            }
        } catch (Exception ignored) { /* critères illisibles */ }
        return 1;
    }

    /** Met à jour le nombre de passagers d'un vol dans ses critères quand la quantité change au panier. */
    private String withPassengers(String criteria, int passengers) {
        try {
            com.fasterxml.jackson.databind.node.ObjectNode n = objectMapper.readTree(criteria == null ? "{}" : criteria) instanceof com.fasterxml.jackson.databind.node.ObjectNode o
                    ? o : objectMapper.createObjectNode();
            int children = n.path("children").asInt(0);
            n.put("adults", Math.max(1, passengers - children));
            n.put("passengers", passengers);
            n.put("travelers", passengers);
            n.put("participants", passengers);
            return objectMapper.writeValueAsString(n);
        } catch (Exception e) { return criteria; }
    }

    @Transactional
    public CartResponse removeItem(Long clientId, Long itemId) {
        Cart cart = findOrCreate(clientId);
        cart.getItems().remove(findItem(cart, itemId));
        if (cart.getItems().isEmpty()) {
            cart.setPromoCode(null);
        }
        return save(cart);
    }

    @Transactional
    public CartResponse clear(Long clientId) {
        Cart cart = findOrCreate(clientId);
        cart.getItems().clear();
        cart.setPromoCode(null);
        return save(cart);
    }

    @Transactional
    public CartResponse applyPromo(Long clientId, String code) {
        Cart cart = findOrCreate(clientId);
        if (cart.getItems().isEmpty()) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.CART_EMPTY, "Votre panier est vide : ajoutez une offre avant d'appliquer un code promo");
        }
        PromoCode promo = promoCodeService.validate(code);
        cart.setPromoCode(promo);
        return save(cart);
    }

    @Transactional
    public CartResponse removePromo(Long clientId) {
        Cart cart = findOrCreate(clientId);
        cart.setPromoCode(null);
        return save(cart);
    }

    private Cart findOrCreate(Long clientId) {
        Optional<Cart> existing = cartRepository.lockByClientId(clientId);
        if (existing.isPresent()) {
            return existing.get();
        }
        User client = userRepository.findById(clientId)
                .orElseThrow(() -> new ResourceNotFoundException("Client introuvable : id=" + clientId));
        if (client.getRole() != Role.CLIENT) {
            throw new BusinessException("Seul un client possède un panier");
        }
        Cart cart = new Cart();
        cart.setClient(client);
        return cartRepository.save(cart);
    }

    private CartItem findItem(Cart cart, Long itemId) {
        return cart.getItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Ligne de panier introuvable : id=" + itemId));
    }

    private CartResponse save(Cart cart) {
        log.debug("save_cart cartId={} itemCount={}", cart.getId(), cart.getItems().size());
        return view(cartRepository.saveAndFlush(cart));
    }

    private CartResponse view(Cart cart) {
        String warning = null;
        PromoCode promo = cart.getPromoCode();
        if (promo != null) {
            String reason = PromoCodeService.unusableReason(promo);
            if (reason != null) {
                cart.setPromoCode(null);
                cartRepository.save(cart);
                warning = "Le code " + promo.getCode() + " a été retiré du panier : "
                        + Character.toLowerCase(reason.charAt(0)) + reason.substring(1);
            }
        }
        return CartResponse.from(cart, warning, this::carLine);
    }

    /** Contrôle l'offre (ou chaque offre du bundle) pour les dates demandées. */
    private void assertAvailable(CartItem item, int wanted) {
        TaxiTransfer taxi = taxiOf(item.getOffer());
        if (taxi != null && taxiFleet != null && travelCriteria != null) {
            if (!Boolean.TRUE.equals(taxi.getActive())) throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_INACTIVE, "Cette offre n'est plus disponible");
            TaxiFleet.require(taxiQuote(item, taxi));
            return;
        }
        Car car = carOf(item.getOffer());
        if (car != null && carFleet != null && travelCriteria != null) {
            if (!Boolean.TRUE.equals(car.getActive())) throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_INACTIVE, "Cette offre n'est plus disponible");
            CarFleet.require(carQuote(item, car, wanted));
            return;
        }
        LocalDateTime[] period = requestedPeriod(item.getTravelCriteria());
        if (item.getOffer() != null) {
            Offer offer = item.getOffer();
            if (!OfferService.isAvailable(offer, period[0], period[1], wanted)) {
                if (offer.getAvailabilities() == null || offer.getAvailabilities().isEmpty()) {
                    int legacyCapacity = offer.getStock() == null ? 0 : offer.getStock();
                    if (!Boolean.TRUE.equals(offer.getActive())) throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_INACTIVE, "Cette offre n'est plus disponible");
                    if (legacyCapacity <= 0) throw new BusinessException(com.agence.voyage.exception.ErrorCode.CAPACITY_EXCEEDED, "Cette offre est épuisée");
                    throw new BusinessException(com.agence.voyage.exception.ErrorCode.CAPACITY_EXCEEDED, "Stock insuffisant : " + legacyCapacity + " disponible(s)");
                }
                throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_NOT_AVAILABLE, "Cette offre n'est pas disponible pour la période et le nombre de voyageurs demandés");
            }
        } else {
            Bundle bundle = item.getBundle();
            if (!bundle.isActive()) {
                throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_INACTIVE, "Ce pack n'est plus proposé");
            }
            // Chaque offre d'un pack lit ses propres critères (offers.<id>) : dates du vol, départ de l'excursion.
            if (bundle.getOffers().stream().anyMatch(o -> { LocalDateTime[] own = requestedPeriod(scopedCriteria(item.getTravelCriteria(), o.getId()));
                    return !OfferService.isAvailable(o, own[0], own[1], wanted); })) {
                throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_NOT_AVAILABLE, "Une offre de ce bundle n'est pas disponible pour la période demandée");
            }
        }
    }

    private static final ObjectMapper SCOPE_MAPPER = new ObjectMapper();
    /** Critères propres à une offre d'un pack (offers.<id>), sinon les critères communs. */
    public static String scopedCriteria(String json, Long offerId) {
        try {
            JsonNode n = SCOPE_MAPPER.readTree(json == null ? "{}" : json);
            JsonNode own = n.path("offers").path(String.valueOf(offerId));
            return own.isObject() ? SCOPE_MAPPER.writeValueAsString(own) : json;
        } catch (Exception e) {
            return json;
        }
    }

    public static LocalDateTime[] requestedPeriod(String json) {
        if (json == null || json.isBlank()) return new LocalDateTime[]{null, null};
        LocalDateTime start = extractDate(json, "startDate", "start", "hotelArrival", "flightDepart", "departDate", "pickupDate", "dateFrom", "taxiDeparture", "excursionDate");
        LocalDateTime end = extractDate(json, "endDate", "end", "hotelDeparture", "flightReturn", "returnDate", "dateTo", "taxiReturn");
        if (start != null && end == null) end = start;
        return new LocalDateTime[]{start, end};
    }

    private static LocalDateTime extractDate(String json, String... keys) {
        for (String key : keys) {
            Matcher matcher = Pattern.compile("\\\"" + key + "\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"").matcher(json);
            if (matcher.find()) {
                String value = matcher.group(1);
                try { return LocalDateTime.parse(value); } catch (Exception ignored) {
                    try { return LocalDate.parse(value).atStartOfDay(); } catch (Exception ignoredAgain) { /* autre clé */ }
                }
            }
        }
        return null;
    }
}
