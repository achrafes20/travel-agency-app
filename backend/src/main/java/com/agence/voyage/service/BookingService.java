package com.agence.voyage.service;

import com.agence.voyage.config.BookingModuleProperties;
import com.agence.voyage.dto.*;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.*;
import com.agence.voyage.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.*;
import jakarta.persistence.criteria.*;
import org.slf4j.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.*;
import java.time.*;
import java.util.*;

@Service
@Transactional
public class BookingService {
 private static final Logger log=LoggerFactory.getLogger(BookingService.class);
 private final BookingRepository bookings;
 private final BookingItemRepository items;
 private final BookingAllocationRepository allocations;
 private final OfferAvailabilityRepository periods;
 private final OfferRepository offers;
 private final CartRepository carts;
 private final UserRepository users;
 private final PromoCodeRepository promos;
 private final BookingSequenceRepository sequences;
 private final BookingTravelCriteria criteria;
 private final BookingModuleProperties properties;
 private final Clock clock;
 private final JdbcTemplate jdbc;
 private final EntityManager em;
 private final PaymentLedger paymentLedger;
 private final NotificationEvents notifications;
 private final HotelRoomTypeRepository hotelRoomTypes;
 private final SettingService settingService;
 private final ObjectMapper objectMapper;

 public BookingService(BookingRepository bookings,BookingItemRepository items,BookingAllocationRepository allocations,
   OfferAvailabilityRepository periods,OfferRepository offers,CartRepository carts,UserRepository users,
   PromoCodeRepository promos,BookingSequenceRepository sequences,BookingTravelCriteria criteria,
   BookingModuleProperties properties,Clock clock,JdbcTemplate jdbc,EntityManager em,
   PaymentLedger paymentLedger,NotificationEvents notifications,
   HotelRoomTypeRepository hotelRoomTypes,
   @org.springframework.lang.Nullable SettingService settingService,
   @org.springframework.lang.Nullable ObjectMapper objectMapper) {
  this.bookings=bookings;this.items=items;this.allocations=allocations;this.periods=periods;this.offers=offers;
  this.carts=carts;this.users=users;this.promos=promos;this.sequences=sequences;this.criteria=criteria;
  this.properties=properties;this.clock=clock;this.jdbc=jdbc;this.em=em;this.paymentLedger=paymentLedger;
  this.notifications=notifications;this.hotelRoomTypes=hotelRoomTypes;this.settingService=settingService;
  this.objectMapper=objectMapper!=null?objectMapper:new ObjectMapper();
  this.carFleet=new CarFleet(items);
  this.taxiFleet=new TaxiFleet(items);
 }
 private final CarFleet carFleet;
 private final TaxiFleet taxiFleet;
 private static TaxiTransfer taxiOf(Offer o){return o!=null&&org.hibernate.Hibernate.unproxy(o) instanceof TaxiTransfer t?t:null;}
 private static List<BookingItem> sameTaxiLines(Booking b,BookingItem self,TaxiTransfer t){
  return b.getItems().stream().filter(i->i!=self&&i.getOffer()!=null&&Objects.equals(i.getOffer().getId(),t.getId())&&i.getServiceStartAt()!=null).toList();
 }
 private static Car carOf(Offer o){return o!=null&&org.hibernate.Hibernate.unproxy(o) instanceof Car c?c:null;}
 /** Autres lignes de location de la même voiture dans la réservation en cours de création. */
 private static List<BookingItem> sameCarLines(Booking b,BookingItem self,Car car){
  return b.getItems().stream().filter(i->i!=self&&i.getOffer()!=null&&Objects.equals(i.getOffer().getId(),car.getId())&&i.getServiceStartAt()!=null).toList();
 }
 /** Horodatage des événements (création, confirmation, arrivée…) : UTC, comme le reste des journaux. */
 private LocalDateTime now(){return LocalDateTime.now(clock);}
 /** Heure locale au Maroc : seule référence valable face aux horaires de service (arrivée, départ, prise en charge). */
 private LocalDateTime localNow(){return LocalDateTime.now(clock.withZone(BookingPricing.CASABLANCA_ZONE));}
 private BusinessException fail(ErrorCode code,String text){return new BusinessException(code,HttpStatus.CONFLICT,text);}
 private User actor(Long id){return users.findById(id).orElseThrow(()->new ResourceNotFoundException("Utilisateur introuvable"));}
 private static boolean staff(User u){return u.getRole()==Role.ADMIN||u.getRole()==Role.AGENT;}
 private void requireStaff(User u){if(!staff(u))throw new ForbiddenException("Action réservée aux agents et administrateurs");}
 private record Demand(BookingItem item,OfferAvailability availability,int quantity,int people) {}

 public BookingResponse createFromCart(Long clientId,CreateBookingRequest request) {
  User client=actor(clientId);
  if(client.getRole()!=Role.CLIENT)throw new ForbiddenException("Seul un client peut réserver");
  Cart cart=carts.lockByClientId(clientId).orElseThrow(()->fail(ErrorCode.CART_EMPTY,"Votre panier est vide"));
  if(cart.getItems().isEmpty())throw fail(ErrorCode.CART_EMPTY,"Votre panier est vide");
  return create(client,cart,request,null);
 }

 /** Demande de réservation au guichet : une offre ou un pack, avec les mêmes critères que le panier du client. */
 public record CounterRequest(Long clientId,Long offerId,Long bundleId,Integer quantity,String travelCriteria,Long roomTypeId,
  LocalDate checkInDate,LocalDate checkOutDate,Integer rooms,String contactPhone,String notes,Long replacesBookingId){
  public CounterRequest(Long clientId,Long offerId,Long bundleId,Integer quantity,String travelCriteria,Long roomTypeId,
   LocalDate checkInDate,LocalDate checkOutDate,Integer rooms,String contactPhone,String notes){
   this(clientId,offerId,bundleId,quantity,travelCriteria,roomTypeId,checkInDate,checkOutDate,rooms,contactPhone,notes,null);
  }
 }
 /**
  * Un agent réserve au nom d'un client venu au guichet ou au téléphone : mêmes contrôles et mêmes prix qu'une réservation en ligne,
  * paiement au guichet (réservation confirmée, encaissement dans « Paiements à l'arrivée »), même si l'offre n'accepte pas le paiement à l'arrivée en ligne.
  */
 public BookingResponse createForClient(Long agentId,CounterRequest r){
  User agent=actor(agentId);requireStaff(agent);
  if(r==null||r.clientId()==null)throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Choisissez le client");
  if((r.offerId()==null)==(r.bundleId()==null))throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Indiquez une offre ou un pack");
  User client=actor(r.clientId());
  if(client.getRole()!=Role.CLIENT||client.isArchived())throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Le client choisi n'est pas un compte client actif");
  Cart cart=new Cart();cart.setClient(client);
  CartItem item=new CartItem();item.setCart(cart);
  if(r.offerId()!=null)item.setOffer(offers.findById(r.offerId()).orElseThrow(()->new ResourceNotFoundException("Offre introuvable")));
  else item.setBundle(em.find(Bundle.class,r.bundleId()));
  if(item.getOffer()==null&&item.getBundle()==null)throw new ResourceNotFoundException("Pack introuvable");
  item.setQuantity(r.quantity()==null||r.quantity()<1?1:r.quantity());
  item.setTravelCriteria(r.travelCriteria());
  if(r.roomTypeId()!=null)item.setHotelRoomType(hotelRoomTypes.findById(r.roomTypeId()).orElseThrow(()->new ResourceNotFoundException("Type de chambre introuvable")));
  item.setCheckInDate(r.checkInDate());item.setCheckOutDate(r.checkOutDate());item.setRooms(r.rooms());
  cart.getItems().add(item);
  // Modification : l'ancienne réservation libère d'abord ses places (même transaction : tout est annulé si la nouvelle échoue).
  Booking replaced=null;
  if(r.replacesBookingId()!=null){
   replaced=locked(r.replacesBookingId());
   if(!replaced.getClient().getId().equals(client.getId()))throw fail(ErrorCode.INVALID_BOOKING_STATE,"La réservation à modifier appartient à un autre client");
   if(replaced.getStatus()!=BookingStatus.PENDING&&replaced.getStatus()!=BookingStatus.CONFIRMED)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Seule une réservation en attente ou confirmée peut être modifiée");
   if(replaced.getCheckedInAt()!=null)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Le service a déjà commencé : la réservation ne peut plus être modifiée");
   if(paymentLedger.hasCaptured(replaced))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Cette réservation est déjà payée en ligne : faites-la rembourser par l'administration avant de la modifier");
   restore(replaced);replaced.setStatus(BookingStatus.CANCELLED);replaced.setCancelledAt(now());replaced.setCancelledBy(agent.getId());replaced.setExpiresAt(null);
   replaced.setCancellationReason("Modifiée au guichet");
   paymentLedger.cancelActive(replaced,agent,"CANCELLED");
   em.flush();
  }
  String note="Réservation au guichet par "+agent.getFullName()+(replaced==null?"":" (remplace "+replaced.getReference()+")")+(r.notes()==null||r.notes().isBlank()?"":" — "+r.notes().trim());
  BookingResponse created=create(client,cart,new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL,r.contactPhone()==null||r.contactPhone().isBlank()?client.getPhone():r.contactPhone(),note),agent);
  if(replaced!=null){
   replaced.setCancellationReason("Modifiée au guichet : remplacée par "+created.reference());
   notifications.cancelled(replaced,agent.getFullName());
  }
  log.info("booking_counter reference={} agent={} replaces={}",created.reference(),agentId,replaced==null?null:replaced.getReference());
  return created;
 }

 /** Création commune : panier du client (agent null) ou panier transitoire du guichet (agent renseigné, panier non persisté). */
 private BookingResponse create(User client,Cart cart,CreateBookingRequest request,User agent){
  Long clientId=client.getId();
  if(request.paymentMethod()!=PaymentMethod.ONLINE&&request.paymentMethod()!=PaymentMethod.PAY_ON_ARRIVAL)
   throw new BusinessException(ErrorCode.BAD_REQUEST,"Méthode attendue : ONLINE ou PAY_ON_ARRIVAL");
  // Au guichet, l'agent encaisse lui-même : la règle « paiement à l'arrivée autorisé » de l'offre ne s'applique pas.
  PaymentMethod checked=agent!=null?PaymentMethod.ONLINE:request.paymentMethod();
  List<Long> offerIds=cart.getItems().stream().flatMap(i->(i.getOffer()!=null?List.of(i.getOffer()):i.getBundle().getOffers()).stream()).map(Offer::getId).distinct().sorted().toList();
  // Ordre global : panier, offres croissantes, disponibilités croissantes, séquence annuelle.
  for(Offer o:offers.lockAll(offerIds))em.refresh(o,LockModeType.PESSIMISTIC_WRITE);
  Booking booking=new Booking(); booking.setClient(client);booking.setCreatedAt(now());booking.setPaymentMethod(request.paymentMethod());
  booking.setContactPhone(request.contactPhone());booking.setNotes(request.notes());
  List<Demand> demands=new ArrayList<>();BigDecimal subtotal=BigDecimal.ZERO;BigDecimal packDiscount=BigDecimal.ZERO;
  for(CartItem line:cart.getItems()){
   int qty=line.getQuantity();if(qty<1)throw new BusinessException(ErrorCode.BAD_REQUEST,"Quantité invalide");
   if(line.getOffer() instanceof Hotel hotel && (line.getHotelRoomType() != null || !hotel.getRoomTypes().isEmpty())) {
    if(!Boolean.TRUE.equals(hotel.getActive())||(hotel.getModeratedBy()!=null&&!Boolean.TRUE.equals(hotel.getActive())))
     throw fail(ErrorCode.OFFER_INACTIVE,"Offre inactive : "+hotel.getTitle());
    if(checked==PaymentMethod.PAY_ON_ARRIVAL&&!Boolean.TRUE.equals(hotel.getAllowsPayOnArrival()))
     throw fail(ErrorCode.PAY_ON_ARRIVAL_NOT_ALLOWED,"Paiement à l'arrivée indisponible pour « "+hotel.getTitle()+" »");

    HotelRoomType roomType=line.getHotelRoomType();
    if(roomType==null) {
     Long roomTypeId=parseJsonLong(line.getTravelCriteria(),"roomTypeId");
     if(roomTypeId!=null) roomType=hotelRoomTypes.findById(roomTypeId).orElse(null);
     if(roomType==null) roomType=hotel.getRoomTypes().stream().filter(HotelRoomType::getActive).findFirst().orElseThrow(()->fail(ErrorCode.OFFER_NOT_AVAILABLE,"Type de chambre indisponible"));
    }
    // Le type de chambre doit appartenir à l'hôtel réservé.
    if(roomType.getHotel()==null||!Objects.equals(roomType.getHotel().getId(),hotel.getId()))
     throw fail(ErrorCode.OFFER_NOT_AVAILABLE,"Ce type de chambre n'appartient pas à l'établissement « "+hotel.getTitle()+" »");
    LocalDate checkIn=line.getCheckInDate()!=null?line.getCheckInDate():parseJsonDate(line.getTravelCriteria(),"checkIn","startDate","hotelArrival");
    LocalDate checkOut=line.getCheckOutDate()!=null?line.getCheckOutDate():parseJsonDate(line.getTravelCriteria(),"checkOut","endDate","hotelDeparture");
    int rooms=line.getRooms()!=null?line.getRooms():qty;
    int adults=parseJsonInt(line.getTravelCriteria(),Math.max(rooms,1),"adults","hotelAdults","travelers","voyageurs");
    int children=parseJsonInt(line.getTravelCriteria(),0,"children","hotelChildren","enfants");

    // Verrou FOR UPDATE pessimiste sur le type de chambre
    HotelRoomType lockedRoom=hotelRoomTypes.findByIdWithLock(roomType.getId()).orElseThrow(()->fail(ErrorCode.OFFER_NOT_AVAILABLE,"Type de chambre introuvable"));
    em.refresh(lockedRoom,LockModeType.PESSIMISTIC_WRITE);

    // Calcul de la tarification par nuit et validation stricte (today en Africa/Casablanca)
    LocalDate today=LocalDate.now(BookingPricing.CASABLANCA_ZONE);
    int maxStayNights=settingService!=null?settingService.getInt(SettingKeys.HOTEL_MAX_STAY_NIGHTS):30;
    BookingPricing.HotelStayPricing stay=BookingPricing.calculateHotelStay(lockedRoom,checkIn,checkOut,rooms,adults,children,maxStayNights,today);

    // Vérification de la capacité nuit par nuit contre les réservations actives qui se chevauchent
    List<BookingItem> overlapping=items.findOverlappingBookings(lockedRoom.getId(),checkIn,checkOut);
    for(int i=0;i<stay.nights();i++){
     LocalDate night=checkIn.plusDays(i);
     OfferAvailability period=lockedRoom.getAvailabilities().stream()
      .filter(a->BookingPricing.coversNight(a,night))
      .findFirst()
      .orElseThrow(()->fail(ErrorCode.AVAILABILITY_NOT_COVERED,"La nuit du "+night+" n'est pas couverte pour « "+lockedRoom.getName()+" »"));
     int periodCapacity=period.getCapacity();
     int bookedRooms=overlapping.stream()
      .filter(bi->!bi.getCheckInDate().isAfter(night)&&bi.getCheckOutDate().isAfter(night))
      .mapToInt(BookingItem::getRooms)
      .sum();
     int availableRooms=periodCapacity-bookedRooms;
     if(availableRooms<rooms){
      throw new InsufficientCapacityException("Capacité insuffisante pour « "+lockedRoom.getName()+" » pour la nuit du "+night+" : "+availableRooms+" chambre(s) restante(s), demandées : "+rooms);
     }
    }

    BookingItem hotelItem=new BookingItem();
    hotelItem.setBooking(booking);
    hotelItem.setOffer(hotel);
    hotelItem.setSupplier(hotel.getSupplier());
    hotelItem.setHotelRoomType(lockedRoom);
    hotelItem.setCheckInDate(checkIn);
    hotelItem.setCheckOutDate(checkOut);
    hotelItem.setRooms(rooms);
    hotelItem.setNights(stay.nights());
    hotelItem.setQuantity(rooms);
    hotelItem.setTitleSnapshot(hotel.getTitle()+" - "+lockedRoom.getName());
    hotelItem.setUnitPrice(stay.pricePerRoom());
    hotelItem.setLineTotal(stay.totalPrice());
    hotelItem.setServiceStartAt(checkIn.atTime(14,0));
    hotelItem.setServiceEndAt(checkOut.atTime(12,0));
    hotelItem.setTravelCriteria(line.getTravelCriteria());
    booking.getItems().add(hotelItem);
    subtotal=subtotal.add(hotelItem.getLineTotal());
   } else {
    if(line.getBundle()!=null&&!line.getBundle().isActive())throw fail(ErrorCode.OFFER_INACTIVE,"Le pack « "+line.getBundle().getTitle()+" » n'est plus proposé");
    BigDecimal price=line.getOffer()!=null?BookingPricing.offer(line.getOffer()):BookingPricing.bundle(line.getBundle());
    // Vol : un siège et un prix par passager, quelle que soit la quantité enregistrée au panier.
    int units=qty;
    FlightFares.Party party=null;Flight flightOffer=null;
    if(line.getOffer()!=null&&org.hibernate.Hibernate.unproxy(line.getOffer()) instanceof Flight flight){
     flightOffer=flight;party=FlightFares.validate(FlightFares.party(criteria.scope(flight,line.getTravelCriteria())));units=party.seats();
    }
    Excursion excursionOffer=line.getOffer()!=null&&org.hibernate.Hibernate.unproxy(line.getOffer()) instanceof Excursion ex?ex:null;
    ExcursionFares.Party group=null;
    if(excursionOffer!=null){group=ExcursionFares.validate(ExcursionFares.party(criteria.scope(excursionOffer,line.getTravelCriteria())));units=group.seats();}
    TaxiTransfer taxiOffer=taxiOf(line.getOffer());
    if(taxiOffer!=null)units=TaxiFleet.vehiclesFor(taxiOffer,Math.max(1,parseJsonInt(criteria.scope(taxiOffer,line.getTravelCriteria()),1,"taxiPassengers","passengers","travelers")));
    BookingItem parent=newItem(booking,line.getOffer(),line.getBundle(),null,units,price,line.getTravelCriteria());
    // Vol : adultes et enfants occupent un siège ; le total applique le prix de chaque catégorie (bébé sans siège).
    if(flightOffer!=null)parent.setLineTotal(FlightFares.total(flightOffer,party));
    // Excursion : adultes au prix de base, enfants au prix enfant.
    if(excursionOffer!=null)parent.setLineTotal(ExcursionFares.total(excursionOffer,group));
    if(line.getOffer()!=null) {
     demands.addAll(demand(parent,line.getOffer(),checked));
     // Location de voiture : prix par véhicule = somme des prix de chaque jour facturé (+ supplément de restitution).
     Car car=carOf(line.getOffer());
     if(car!=null){
      CarFleet.Quote q=carFleet.quote(car,parent.getServiceStartAt(),parent.getServiceEndAt(),parent.getQuantity(),carFleet.differentDropoff(parent.getTravelCriteria()),sameCarLines(booking,parent,car));
      parent.setUnitPrice(q.perVehicle());parent.setLineTotal(q.total(parent.getQuantity()));
     }
     // Transfert : prix par véhicule d'un trajet ou de l'aller-retour.
     if(taxiOffer!=null){
      BigDecimal per=TaxiFleet.pricePerVehicle(taxiOffer,TaxiFleet.roundTrip(taxiOffer,parent.getServiceStartAt(),parent.getServiceEndAt()));
      parent.setUnitPrice(per);parent.setLineTotal(BookingPricing.money(per.multiply(BigDecimal.valueOf(parent.getQuantity()))));
     }
     subtotal=subtotal.add(parent.getLineTotal());
    }
    else {
     List<Offer> components=line.getBundle().getOffers().stream().sorted(Comparator.comparing(Offer::getId)).toList();
     if(components.isEmpty())throw fail(ErrorCode.OFFER_INACTIVE,"Ce pack ne contient aucune offre");
     // Cascade des horaires : si l'une des prestations du pack est désactivée (retrait d'un vol, modération d'une offre)
     // depuis l'ajout au panier, le pack n'est plus réservable — on refuse avant d'épuiser la capacité restante.
     for(Offer o:components){
      if(!Boolean.TRUE.equals(o.getActive())||(o.getModeratedBy()!=null&&!Boolean.TRUE.equals(o.getActive())))
       throw fail(ErrorCode.OFFER_INACTIVE,"La prestation « "+o.getTitle()+" » du pack « "+line.getBundle().getTitle()+" » n'est plus disponible");
     }
     // Pack : chaque fournisseur reçoit son prix (adulte / enfant) ; la remise du pack est financée par l'agence
     // et inscrite à part sur la réservation (packDiscount), comme un code promo.
     ExcursionFares.Party packParty=ExcursionFares.party(line.getTravelCriteria());
     int packChildren=packParty.seats()==qty?packParty.children():0;
     if(packChildren>=qty)throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,"Un adulte au moins doit participer au pack");
     int packAdults=qty-packChildren;
     BigDecimal packFull=BigDecimal.ZERO;
     for(Offer o:components){
      BookingItem child=newItem(booking,o,null,parent,qty,BookingPricing.offer(o),line.getTravelCriteria());
      child.setLineTotal(BookingPricing.money(BookingPricing.offer(o).multiply(BigDecimal.valueOf(packAdults)).add(BookingPricing.childBase(o).multiply(BigDecimal.valueOf(packChildren)))));
      packFull=packFull.add(child.getLineTotal());
      demands.addAll(demand(child,o,checked));
     }
     parent.setUnitPrice(BookingPricing.money(components.stream().map(BookingPricing::offer).reduce(BigDecimal.ZERO,BigDecimal::add)));
     parent.setLineTotal(BookingPricing.money(packFull));
     subtotal=subtotal.add(parent.getLineTotal());
     packDiscount=packDiscount.add(BookingPricing.bundleDiscount(line.getBundle(),packAdults,packChildren));
     parent.setServiceStartAt(booking.getItems().stream().filter(i->i.getParentItem()==parent).map(BookingItem::getServiceStartAt).min(Comparator.naturalOrder()).orElseThrow());
     parent.setServiceEndAt(booking.getItems().stream().filter(i->i.getParentItem()==parent).map(BookingItem::getServiceEndAt).max(Comparator.naturalOrder()).orElseThrow());
    }
   }
  }
  Map<Long,Integer> quantities=new TreeMap<>(), people=new TreeMap<>();
  for(Demand d:demands){quantities.merge(d.availability().getId(),d.quantity(),Math::addExact);people.merge(d.availability().getId(),d.people(),Math::max);}
  for(OfferAvailability a:periods.lockAll(quantities.keySet())){
   em.refresh(a,LockModeType.PESSIMISTIC_WRITE);
   if(a.getCapacity()<quantities.get(a.getId())||a.getCapacity()<people.get(a.getId())) {
    String title=demands.stream().filter(d->d.availability().getId().equals(a.getId())).findFirst().orElseThrow().item().getTitleSnapshot();
    throw fail(ErrorCode.CAPACITY_EXCEEDED,"Capacité insuffisante pour « "+title+" ». Retournez au panier pour ajuster votre sélection.");
   }
   a.setCapacity(a.getCapacity()-quantities.get(a.getId()));
  }
  PromoCode promo=cart.getPromoCode();
  if(promo!=null){
   promo=promos.findById(promo.getId()).orElseThrow(()->fail(ErrorCode.PROMO_CODE_INVALID,"Code promo introuvable"));
   em.refresh(promo,LockModeType.PESSIMISTIC_WRITE);
   if(!Boolean.TRUE.equals(promo.getActive())||(promo.getExpiryDate()!=null&&promo.getExpiryDate().isBefore(now().toLocalDate())))
    throw fail(ErrorCode.PROMO_CODE_INVALID,"Le code promo a expiré ou n'est plus actif");
   booking.setPromoCode(promo);booking.setPromoCodeSnapshot(promo.getCode());booking.setPromoTypeSnapshot(promo.getDiscountType());booking.setPromoValueSnapshot(promo.getValue());
  }
  // Remise pack (agence) d'abord, puis code promo sur le montant restant.
  booking.setSubtotal(BookingPricing.money(subtotal));booking.setPackDiscount(BookingPricing.money(packDiscount));
  booking.setDiscount(BookingPricing.discount(promo,subtotal.subtract(packDiscount)));
  booking.setTotal(booking.getSubtotal().subtract(booking.getPackDiscount()).subtract(booking.getDiscount()));
  booking.setServiceStartAt(booking.getItems().stream().map(BookingItem::getServiceStartAt).filter(Objects::nonNull).min(Comparator.naturalOrder()).orElse(now()));
  booking.setServiceEndAt(booking.getItems().stream().map(BookingItem::getServiceEndAt).filter(Objects::nonNull).max(Comparator.naturalOrder()).orElse(now()));
  if(request.paymentMethod()==PaymentMethod.PAY_ON_ARRIVAL){booking.setStatus(BookingStatus.CONFIRMED);booking.setConfirmedAt(now());}
  else booking.setExpiresAt(now().plusMinutes(properties.pendingExpirationMinutes()));
  booking.setReference(nextReference());
  for(Demand d:demands){
   BookingItemAllocation allocation=new BookingItemAllocation();allocation.setBookingItem(d.item());allocation.setAvailability(d.availability());allocation.setQuantity(d.quantity());d.item().getAllocations().add(allocation);
  }
  bookings.saveAndFlush(booking);
  paymentLedger.initialize(booking);
  notifications.created(booking);
  if(booking.getStatus()==BookingStatus.CONFIRMED)notifications.confirmed(booking);
  if(agent==null){cart.getItems().clear();cart.setPromoCode(null);carts.flush();}
  log.info("booking_created reference={} status={}",booking.getReference(),booking.getStatus());
  return response(booking,client,booking.getItems());
 }
 private String nextReference(){
  int year=now().getYear();
  // Upsert atomique : initialise l'année sans écraser une valeur concurrente (MySQL et H2 MODE=MySQL).
  jdbc.update("INSERT INTO booking_sequence(sequence_year,last_value) VALUES (?,0) ON DUPLICATE KEY UPDATE sequence_year=sequence_year",year);
  BookingSequence sequence=sequences.lockYear(year).orElseThrow();
  long next=sequence.getLastValue()+1;
  if(next>999999)throw fail(ErrorCode.CONFLICT,"Séquence annuelle épuisée");
  sequence.setLastValue(next);return String.format(Locale.ROOT,"BK-%d-%06d",year,next);
 }
 private BookingItem newItem(Booking b,Offer o,Bundle bundle,BookingItem parent,int qty,BigDecimal price,String travel){
  BookingItem i=new BookingItem();i.setBooking(b);i.setOffer(o);i.setBundle(bundle);i.setParentItem(parent);i.setSupplier(o==null?null:o.getSupplier());
  i.setTitleSnapshot(o==null?bundle.getTitle():o.getTitle());i.setQuantity(qty);i.setUnitPrice(price);i.setLineTotal(BookingPricing.money(price.multiply(BigDecimal.valueOf(qty))));i.setTravelCriteria(o==null?travel:criteria.scope(o,travel));b.getItems().add(i);return i;
 }
 private List<Demand> demand(BookingItem item,Offer offer,PaymentMethod method){
  if(!Boolean.TRUE.equals(offer.getActive())||offer.getModeratedBy()!=null&&!Boolean.TRUE.equals(offer.getActive()))
   throw fail(ErrorCode.OFFER_INACTIVE,"Offre inactive : "+offer.getTitle());
  if(method==PaymentMethod.PAY_ON_ARRIVAL&&!Boolean.TRUE.equals(offer.getAllowsPayOnArrival()))
   throw fail(ErrorCode.PAY_ON_ARRIVAL_NOT_ALLOWED,"Paiement à l'arrivée indisponible pour « "+offer.getTitle()+" »");
  BookingTravelCriteria.Period p=criteria.parse(offer,item.getTravelCriteria(),localNow());
  item.setServiceStartAt(p.start());item.setServiceEndAt(p.end());
  // Location de voiture : aucune capacité décrémentée ; chaque jour doit compter assez de véhicules libres.
  Car car=carOf(offer);
  if(car!=null){
   CarFleet.require(carFleet.quote(car,p.start(),p.end(),item.getQuantity(),carFleet.differentDropoff(item.getTravelCriteria()),sameCarLines(item.getBooking(),item,car)));
   return List.of();
  }
  // Transfert : aucune capacité décrémentée ; chaque trajet doit trouver assez de véhicules libres à son horaire.
  TaxiTransfer taxi=taxiOf(offer);
  if(taxi!=null){
   boolean round=TaxiFleet.roundTrip(taxi,p.start(),p.end());
   TaxiFleet.Quote q=taxiFleet.quote(taxi,p.start(),round?p.end().minusMinutes(TaxiFleet.minutes(taxi)):null,p.people(),sameTaxiLines(item.getBooking(),item,taxi));
   if(q.vehicles()>item.getQuantity())throw fail(ErrorCode.CAPACITY_EXCEEDED,q.vehicles()+" véhicule(s) sont nécessaires pour "+p.people()+" passager(s) : retournez au panier pour ajuster");
   TaxiFleet.require(q);
   return List.of();
  }
  List<LocalDateTime[]> requested=new ArrayList<>();
  if(offer instanceof Flight f && Boolean.TRUE.equals(f.getRoundTrip())) {
   requested.add(new LocalDateTime[]{f.getDepartureDateTime(),f.getArrivalDateTime()});
   requested.add(new LocalDateTime[]{f.getReturnDepartureDateTime(),f.getReturnArrivalDateTime()});
  } else requested.add(new LocalDateTime[]{p.start(),p.end()});
  Map<Long,Demand> unique=new LinkedHashMap<>();
  for(LocalDateTime[] range:requested){
   LocalDateTime end=range[1]==null?range[0].plusHours(1):range[1];
   OfferAvailability availability=offer.getAvailabilities().stream().filter(a->!a.getStartAt().isAfter(range[0])&&!a.getEndAt().isBefore(end)).findFirst()
    .orElseThrow(()->fail(ErrorCode.AVAILABILITY_NOT_COVERED,"La période demandée n'est pas couverte pour « "+offer.getTitle()+" »"));
   unique.putIfAbsent(availability.getId(),new Demand(item,availability,item.getQuantity(),offer instanceof Flight||offer instanceof TaxiTransfer||offer instanceof Excursion?p.people():1));
  }
  return new ArrayList<>(unique.values());
 }
 private Booking locked(Long id){return bookings.lockById(id).orElseThrow(()->notFound());}
 private BusinessException notFound(){return new BusinessException(ErrorCode.BOOKING_NOT_FOUND,HttpStatus.NOT_FOUND,"Réservation introuvable");}
 private boolean owns(User u,Booking b){return b.getClient().getId().equals(u.getId());}
 /**
  * Délai d'annulation gratuite d'une réservation : le plus long des délais de ses offres (null = règle de la plateforme) ;
  * -1 si une offre n'est pas annulable par le client.
  */
 private int cancellationHours(Booking b){
  int hours=properties.cancellationDeadlineHours();boolean any=false;int max=0;
  for(BookingItem i:b.getItems()){
   if(i.getOffer()==null)continue;
   Integer h=i.getOffer().getFreeCancellationHours();
   if(h!=null&&h==-1)return -1;
   max=Math.max(max,h==null?hours:h);any=true;
  }
  return any?max:hours;
 }
 private boolean cancellable(Booking b,User u){
  if(b.getStatus()!=BookingStatus.PENDING&&b.getStatus()!=BookingStatus.CONFIRMED)return false;
  // Service commencé (véhicule remis, client arrivé, passagers enregistrés) : plus d'annulation, seul un remboursement admin reste possible.
  if(b.getCheckedInAt()!=null)return false;
  if(staff(u))return true;
  if(u.getRole()!=Role.CLIENT||!owns(u,b)||b.getServiceStartAt()==null)return false;
  // Après un changement d'horaire imposé, le client peut toujours annuler sans frais avant le départ.
  if(b.getScheduleChangedAt()!=null)return localNow().isBefore(b.getServiceStartAt());
  int hours=cancellationHours(b);
  return hours>=0&&!localNow().isAfter(b.getServiceStartAt().minusHours(hours));
 }
 /** Le client accepte le nouvel horaire de son vol. */
 public BookingResponse acceptScheduleChange(Long actorId,Long id){
  User u=actor(actorId);Booking b=locked(id);
  if(u.getRole()!=Role.CLIENT||!owns(u,b))throw notFound();
  if(b.getScheduleChangedAt()==null)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Aucun changement d'horaire en attente pour cette réservation");
  b.setScheduleChangedAt(null);
  return response(b,u,b.getItems());
 }
 public BookingResponse cancel(Long actorId,Long id,CancelBookingRequest request){
  User u=actor(actorId);Booking b=locked(id);
  if(!staff(u)&&!(u.getRole()==Role.CLIENT&&owns(u,b)))throw notFound();
  if(b.getStatus()!=BookingStatus.PENDING&&b.getStatus()!=BookingStatus.CONFIRMED)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Cette réservation ne peut plus être annulée");
  String reason=request==null?null:request.reason();
  if(staff(u)&&(reason==null||reason.isBlank()))throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Un motif d'annulation est obligatoire pour les agents et administrateurs");
  if(b.getCheckedInAt()!=null)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Le service a déjà commencé (arrivée, remise du véhicule ou enregistrement) : la réservation ne peut plus être annulée");
  if(!cancellable(b,u))throw fail(ErrorCode.CANCELLATION_DEADLINE_PASSED,cancellationHours(b)<0?"Cette réservation n'est pas annulable (conditions de l'offre)":"L'annulation client est possible jusqu'à "+cancellationHours(b)+" heures avant le début du service");
  restore(b);b.setStatus(BookingStatus.CANCELLED);b.setCancelledAt(now());b.setCancellationReason(reason);b.setCancelledBy(u.getId());b.setExpiresAt(null);
  // Un paiement capturé reste payé jusqu'au remboursement effectif réservé à l'admin.
  paymentLedger.cancelActive(b,u,"CANCELLED");
  notifications.cancelled(b,u.getFullName());
  log.info("booking_cancelled reference={}",b.getReference());return response(b,u,b.getItems());
 }
 public BookingResponse confirm(Long actorId,Long id){
  User u=actor(actorId);requireStaff(u);Booking b=locked(id);
  if(b.getStatus()!=BookingStatus.PENDING)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Seule une réservation en attente peut être confirmée");
  if(b.getPaymentMethod()==PaymentMethod.ONLINE&&!paymentLedger.hasCaptured(b))
   throw fail(ErrorCode.BOOKING_NOT_PAYABLE,"Le paiement en ligne doit être reçu avant la confirmation");
  if(b.getExpiresAt()!=null&&b.getExpiresAt().isBefore(now()))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Le délai de confirmation est expiré");
  b.setStatus(BookingStatus.CONFIRMED);b.setConfirmedAt(now());b.setExpiresAt(null);notifications.confirmed(b);return response(b,u,b.getItems());
 }
 private void restore(Booking booking){
  List<BookingItemAllocation> outstanding=allocations.outstanding(booking.getId());
  Map<Long,Integer> sums=new TreeMap<>();outstanding.forEach(a->sums.merge(a.getAvailability().getId(),a.getQuantity(),Math::addExact));
  if(!sums.isEmpty())for(OfferAvailability a:periods.lockAll(sums.keySet())){em.refresh(a,LockModeType.PESSIMISTIC_WRITE);a.setCapacity(Math.addExact(a.getCapacity(),sums.get(a.getId())));}
  outstanding.forEach(a->a.setRestored(true));
 }
 public boolean expire(Long id){
  Booking b=locked(id);
  if(b.getStatus()!=BookingStatus.PENDING||b.getPaymentMethod()!=PaymentMethod.ONLINE||paymentLedger.hasCaptured(b)||b.getExpiresAt()==null||!b.getExpiresAt().isBefore(now()))return false;
  restore(b);b.setStatus(BookingStatus.EXPIRED);paymentLedger.cancelActive(b,null,"EXPIRED");log.info("booking_expired reference={}",b.getReference());return true;
 }
 public void cancelAfterRefund(Booking b,User admin,String reason){
  if(admin!=null&&admin.getRole()!=Role.ADMIN)throw new ForbiddenException("Remboursement réservé aux administrateurs");
  if(b.getStatus()==BookingStatus.CANCELLED||b.getStatus()==BookingStatus.EXPIRED)return;
  restore(b);b.setStatus(BookingStatus.CANCELLED);b.setCancelledAt(now());b.setCancelledBy(admin==null?null:admin.getId());
  b.setCancellationReason(reason);b.setExpiresAt(null);
  notifications.cancelled(b,admin==null?"Système de remboursement":admin.getFullName());
 }
 @org.springframework.cache.annotation.CacheEvict(cacheNames="adminStats",allEntries=true)
 public boolean complete(Long id){
  Booking b=locked(id);
  if(b.getStatus()!=BookingStatus.CONFIRMED||b.getServiceEndAt()==null||!b.getServiceEndAt().isBefore(localNow()))return false;
  b.setStatus(BookingStatus.COMPLETED);return true;
 }
 @Transactional(readOnly=true)
 public BookingResponse get(Long actorId,Long id){
  User u=actor(actorId);Booking b=bookings.findById(id).orElseThrow(()->notFound());
  List<BookingItem> lines=items.findByBookingIdIn(List.of(id));
  if(!staff(u)&&!(u.getRole()==Role.CLIENT&&owns(u,b))&&!(u.getRole()==Role.SUPPLIER&&lines.stream().anyMatch(i->i.getSupplier()!=null&&i.getSupplier().getId().equals(u.getId()))))throw notFound();
  return response(b,u,lines);
 }
 /** from/to : date de création ; arrivalFrom/arrivalTo : début de prestation (arrivée) ; roomTypeId : type de chambre réservé. */
 public record Filters(BookingStatus status,PaymentStatus paymentStatus,LocalDate from,LocalDate to,String reference,String client,Long supplierId,String search,
  LocalDate arrivalFrom,LocalDate arrivalTo,Long roomTypeId,LocalDate departureFrom,LocalDate departureTo,Long offerId,LocalDate rideFrom,LocalDate rideTo,OfferType offerType){
  public Filters(BookingStatus status,PaymentStatus paymentStatus,LocalDate from,LocalDate to,String reference,String client,Long supplierId,String search,
   LocalDate arrivalFrom,LocalDate arrivalTo,Long roomTypeId,LocalDate departureFrom,LocalDate departureTo,Long offerId,LocalDate rideFrom,LocalDate rideTo){
   this(status,paymentStatus,from,to,reference,client,supplierId,search,arrivalFrom,arrivalTo,roomTypeId,departureFrom,departureTo,offerId,rideFrom,rideTo,null);
  }
  public Filters(BookingStatus status,PaymentStatus paymentStatus,LocalDate from,LocalDate to,String reference,String client,Long supplierId,String search,
   LocalDate arrivalFrom,LocalDate arrivalTo,Long roomTypeId,LocalDate departureFrom,LocalDate departureTo,Long offerId){
   this(status,paymentStatus,from,to,reference,client,supplierId,search,arrivalFrom,arrivalTo,roomTypeId,departureFrom,departureTo,offerId,null,null,null);
  }
  public Filters(BookingStatus status,PaymentStatus paymentStatus,LocalDate from,LocalDate to,String reference,String client,Long supplierId,String search,
   LocalDate arrivalFrom,LocalDate arrivalTo,Long roomTypeId,LocalDate departureFrom,LocalDate departureTo){
   this(status,paymentStatus,from,to,reference,client,supplierId,search,arrivalFrom,arrivalTo,roomTypeId,departureFrom,departureTo,null);
  }
  public Filters(BookingStatus status,PaymentStatus paymentStatus,LocalDate from,LocalDate to,String reference,String client,Long supplierId,String search){
   this(status,paymentStatus,from,to,reference,client,supplierId,search,null,null,null,null,null,null);
  }
  public Filters(BookingStatus status,PaymentStatus paymentStatus,LocalDate from,LocalDate to,String reference,String client,Long supplierId,String search,
   LocalDate arrivalFrom,LocalDate arrivalTo,Long roomTypeId){
   this(status,paymentStatus,from,to,reference,client,supplierId,search,arrivalFrom,arrivalTo,roomTypeId,null,null,null);
  }
 }
 @Transactional(readOnly=true)
 public PageResponse<BookingSummaryResponse> list(Long actorId,String scope,Filters f,int page,int size,String sort) {
  if(f.from()!=null&&f.to()!=null&&f.from().isAfter(f.to()))throw new BusinessException(ErrorCode.BAD_REQUEST,"La date de fin doit suivre la date de début");
  User u=actor(actorId);
  if(scope.equals("admin"))requireStaff(u);
  else if(scope.equals("supplier")&&u.getRole()!=Role.SUPPLIER)throw new ForbiddenException("Espace fournisseur requis");
  else if(scope.equals("client")&&u.getRole()!=Role.CLIENT)throw new ForbiddenException("Espace client requis");
  String normalized=PaginationSupport.sort(sort==null?"createdAt,desc":sort,Set.of("id","reference","createdAt","serviceStartAt","total","status"));
  String[] parts=normalized.split(",");
  Specification<Booking> specification=(root,query,cb)->{
   List<Predicate> where=new ArrayList<>();
   if(scope.equals("client"))where.add(cb.equal(root.get("client").get("id"),u.getId()));
   Long supplier=scope.equals("supplier")?u.getId():f.supplierId();
   if(supplier!=null){
    Subquery<Long> sub=query.subquery(Long.class);Root<BookingItem> i=sub.from(BookingItem.class);sub.select(i.get("booking").get("id")).where(cb.equal(i.get("supplier").get("id"),supplier));where.add(root.get("id").in(sub));
   }
   if(f.status()!=null)where.add(cb.equal(root.get("status"),f.status()));
   if(f.paymentStatus()!=null)where.add(cb.equal(root.get("paymentStatus"),f.paymentStatus()));
   if(f.arrivalFrom()!=null)where.add(cb.greaterThanOrEqualTo(root.get("serviceStartAt"),f.arrivalFrom().atStartOfDay()));
   if(f.arrivalTo()!=null)where.add(cb.lessThan(root.get("serviceStartAt"),f.arrivalTo().plusDays(1).atStartOfDay()));
   if(f.departureFrom()!=null)where.add(cb.greaterThanOrEqualTo(root.get("serviceEndAt"),f.departureFrom().atStartOfDay()));
   if(f.departureTo()!=null)where.add(cb.lessThan(root.get("serviceEndAt"),f.departureTo().plusDays(1).atStartOfDay()));
   // Transferts : un aller-retour compte le jour de l'aller et le jour du retour.
   if(f.rideFrom()!=null||f.rideTo()!=null){
    LocalDateTime a=(f.rideFrom()!=null?f.rideFrom():f.rideTo()).atStartOfDay(),z=(f.rideTo()!=null?f.rideTo():f.rideFrom()).plusDays(1).atStartOfDay();
    where.add(cb.or(cb.and(cb.greaterThanOrEqualTo(root.get("serviceStartAt"),a),cb.lessThan(root.get("serviceStartAt"),z)),
     cb.and(cb.greaterThanOrEqualTo(root.get("serviceEndAt"),a),cb.lessThan(root.get("serviceEndAt"),z))));
   }
   if(f.offerType()!=null){
    Class<? extends Offer> kind=switch(f.offerType()){case HOTEL->Hotel.class;case FLIGHT->Flight.class;case CAR->Car.class;case TAXI_TRANSFER->TaxiTransfer.class;case EXCURSION->Excursion.class;};
    Subquery<Long> byType=query.subquery(Long.class);Root<BookingItem> ti=byType.from(BookingItem.class);
    byType.select(ti.get("booking").get("id")).where(cb.equal(ti.get("offer").type(),kind));where.add(root.get("id").in(byType));
   }
   if(f.offerId()!=null){
    Subquery<Long> byOffer=query.subquery(Long.class);Root<BookingItem> oi=byOffer.from(BookingItem.class);
    byOffer.select(oi.get("booking").get("id")).where(cb.equal(oi.get("offer").get("id"),f.offerId()));where.add(root.get("id").in(byOffer));
   }
   if(f.roomTypeId()!=null){
    Subquery<Long> rooms=query.subquery(Long.class);Root<BookingItem> ri=rooms.from(BookingItem.class);
    rooms.select(ri.get("booking").get("id")).where(cb.equal(ri.get("hotelRoomType").get("id"),f.roomTypeId()));where.add(root.get("id").in(rooms));
   }
   if(f.from()!=null)where.add(cb.greaterThanOrEqualTo(root.get("createdAt"),f.from().atStartOfDay()));
   if(f.to()!=null)where.add(cb.lessThan(root.get("createdAt"),f.to().plusDays(1).atStartOfDay()));
   if(f.reference()!=null&&!f.reference().isBlank())where.add(cb.like(cb.lower(root.get("reference")),like(f.reference())));
   if(f.client()!=null&&!f.client().isBlank())where.add(cb.or(cb.like(cb.lower(root.get("client").get("email")),like(f.client())),cb.like(cb.lower(root.get("client").get("fullName")),like(f.client()))));
   if(f.search()!=null&&!f.search().isBlank()){
    // Référence, nom du client ou intitulé d'une prestation réservée (« Riad », « Vol »…).
    Subquery<Long> byTitle=query.subquery(Long.class);Root<BookingItem> ti2=byTitle.from(BookingItem.class);
    byTitle.select(ti2.get("booking").get("id")).where(cb.like(cb.lower(ti2.get("titleSnapshot")),like(f.search())));
    where.add(cb.or(cb.like(cb.lower(root.get("reference")),like(f.search())),cb.like(cb.lower(root.get("client").get("fullName")),like(f.search())),root.get("id").in(byTitle)));
   }
   return cb.and(where.toArray(Predicate[]::new));
  };
  Page<Booking> result=bookings.findAll(specification,PageRequest.of(PaginationSupport.page(page),PaginationSupport.size(size),Sort.by(Sort.Direction.fromString(parts[1]),parts[0]).and(Sort.by("id"))));
  Map<Long,List<BookingItem>> grouped=new HashMap<>();
  if(!result.isEmpty())for(BookingItem i:items.findByBookingIdIn(result.map(Booking::getId).getContent()))grouped.computeIfAbsent(i.getBooking().getId(),k->new ArrayList<>()).add(i);
  List<BookingSummaryResponse> views=result.getContent().stream().map(b->{
   BookingResponse r=response(b,u,grouped.getOrDefault(b.getId(),List.of()));
   return new BookingSummaryResponse(r.id(),r.reference(),r.clientName(),r.clientEmail(),r.status(),r.paymentStatus(),r.paymentMethod(),r.total(),r.currency(),r.createdAt(),r.serviceStartAt(),r.serviceEndAt(),r.canCancel(),r.voucherAvailable(),u.getRole()==Role.CLIENT&&b.getStatus()==BookingStatus.PENDING&&b.getPaymentMethod()==PaymentMethod.ONLINE&&b.getExpiresAt()!=null&&!b.getExpiresAt().isBefore(now()),
    r.offerTypes(),stayOf(r.items()),r.checkedInAt(),r.noShowAt(),tripOf(r.items()),rentalOf(r.items(),b.getReturnedAt()),transferOf(r.items(),b.getReturnedAt()),outingOf(r.items()));
  }).toList();
  return new PageResponse<>(views,result.getNumber(),result.getSize(),result.getTotalElements(),normalized);
 }
 private Long parseJsonLong(String json,String key){
  if(json==null||json.isBlank())return null;
  try{JsonNode n=objectMapper.readTree(json);if(n.hasNonNull(key))return n.path(key).asLong();}catch(Exception ignored){}
  return null;
 }
 private LocalDate parseJsonDate(String json,String...keys){
  if(json==null||json.isBlank())return null;
  try{
   JsonNode n=objectMapper.readTree(json);
   for(String k:keys){if(n.hasNonNull(k)){String s=n.path(k).asText().trim();if(s.length()>=10)return LocalDate.parse(s.substring(0,10));}}
  }catch(Exception ignored){}
  return null;
 }
 private int parseJsonInt(String json,int fallback,String...keys){
  if(json==null||json.isBlank())return fallback;
  try{
   JsonNode n=objectMapper.readTree(json);
   for(String k:keys){if(n.hasNonNull(k))return n.path(k).asInt(fallback);}
  }catch(Exception ignored){}
  return fallback;
 }
 private static String like(String value){return "%"+value.trim().toLowerCase(Locale.ROOT).replace("%","\\%").replace("_","\\_")+"%";}
 private BookingResponse response(Booking b,User u,List<BookingItem> all){
  boolean scoped=u.getRole()==Role.SUPPLIER;
  List<BookingItem> selected=scoped?all.stream().filter(i->i.getSupplier()!=null&&i.getSupplier().getId().equals(u.getId())).toList():all;
  BigDecimal sub=scoped?selected.stream().map(BookingItem::getLineTotal).reduce(BigDecimal.ZERO,BigDecimal::add):b.getSubtotal();
  BigDecimal discount=scoped?(b.getSubtotal().signum()==0?BigDecimal.ZERO:BookingPricing.money(b.getDiscount().multiply(sub).divide(b.getSubtotal(),8,RoundingMode.HALF_UP))):b.getDiscount();
  List<BookingItemResponse> views=selected.stream().map(this::itemView).map(v->scoped?withoutParent(v):v).toList();
  LocalDateTime start=scoped?selected.stream().map(BookingItem::getServiceStartAt).min(Comparator.naturalOrder()).orElse(null):b.getServiceStartAt();
  LocalDateTime end=scoped?selected.stream().map(BookingItem::getServiceEndAt).max(Comparator.naturalOrder()).orElse(null):b.getServiceEndAt();
  boolean voucher=!scoped&&(b.getStatus()==BookingStatus.CONFIRMED||b.getStatus()==BookingStatus.COMPLETED);
  return new BookingResponse(b.getId(),b.getReference(),b.getStatus(),b.getPaymentStatus(),b.getPaymentMethod(),b.getClient().getFullName(),scoped?null:b.getClient().getEmail(),BookingPricing.money(sub),BookingPricing.money(discount),scoped?BookingPricing.money(sub.subtract(discount)):b.getTotal(),b.getCurrency(),scoped?null:b.getPromoCodeSnapshot(),scoped?null:b.getPromoTypeSnapshot(),scoped?null:b.getPromoValueSnapshot(),b.getCreatedAt(),b.getConfirmedAt(),b.getCancelledAt(),scoped?null:b.getCancellationReason(),scoped?null:b.getCancelledBy(),b.getExpiresAt(),start,end,cancellable(b,u),voucher,scoped,views,!scoped&&all.stream().anyMatch(i->i.getOffer()!=null)&&all.stream().filter(i->i.getOffer()!=null).allMatch(i->Boolean.TRUE.equals(i.getOffer().getAllowsPayOnArrival())),
   b.getContactPhone(),b.getNotes(),views.stream().map(BookingItemResponse::offerType).filter(Objects::nonNull).distinct().toList(),
   b.getCheckedInAt(),b.getNoShowAt(),canCheckIn(b,u,all),canMarkNoShow(b,u,all),canCollect(b,u,all),b.getScheduleChangedAt(),cancellationHours(b),
   b.getReturnedAt(),canReturn(b,u,all),scoped?BigDecimal.ZERO:b.getPackDiscount());
 }

 /* ---------------------------------------------------------------- arrivée des clients (établissement) */
 /** L'établissement agit sur une réservation dont il fournit toutes les prestations ; l'agence et l'admin sur toutes. */
 private boolean operates(User u,Booking b,List<BookingItem> lines){
  if(staff(u))return true;
  return u.getRole()==Role.SUPPLIER&&!lines.isEmpty()&&lines.stream().allMatch(i->i.getSupplier()!=null&&i.getSupplier().getId().equals(u.getId()));
 }
 private LocalDate arrivalDay(Booking b){return b.getServiceStartAt()==null?null:b.getServiceStartAt().toLocalDate();}
 private LocalDate departureDay(Booking b){return b.getServiceEndAt()==null?null:b.getServiceEndAt().toLocalDate();}
 private boolean canCheckIn(Booking b,User u,List<BookingItem> lines){
  LocalDate today=localNow().toLocalDate(),arrival=arrivalDay(b),departure=departureDay(b);
  return b.getStatus()==BookingStatus.CONFIRMED&&b.getCheckedInAt()==null&&b.getNoShowAt()==null&&arrival!=null&&operates(u,b,lines)
   &&!today.isBefore(arrival)&&(departure==null||today.isBefore(departure)||today.equals(arrival));
 }
 private boolean canMarkNoShow(Booking b,User u,List<BookingItem> lines){
  LocalDate arrival=arrivalDay(b);
  return b.getStatus()==BookingStatus.CONFIRMED&&b.getCheckedInAt()==null&&b.getNoShowAt()==null&&arrival!=null&&operates(u,b,lines)&&!localNow().toLocalDate().isBefore(arrival);
 }
 private boolean canCollect(Booking b,User u,List<BookingItem> lines){
  return b.getStatus()==BookingStatus.CONFIRMED&&b.getPaymentMethod()==PaymentMethod.PAY_ON_ARRIVAL&&b.getPaymentStatus()==PaymentStatus.PENDING&&operates(u,b,lines);
 }
 private static boolean rental(List<BookingItem> lines){
  return lines.stream().anyMatch(i->carOf(i.getOffer())!=null
   ||(taxiOf(i.getOffer())!=null&&TaxiFleet.roundTrip(taxiOf(i.getOffer()),i.getServiceStartAt(),i.getServiceEndAt())));
 }
 /** Location : véhicule remis (checkedInAt) et pas encore restitué. */
 private boolean canReturn(Booking b,User u,List<BookingItem> lines){
  return (b.getStatus()==BookingStatus.CONFIRMED||b.getStatus()==BookingStatus.COMPLETED)&&b.getCheckedInAt()!=null&&b.getReturnedAt()==null
   &&rental(lines)&&operates(u,b,lines);
 }
 /** Location de voiture : le loueur enregistre la restitution du véhicule. */
 public BookingResponse returnVehicle(Long actorId,Long id){
  User u=actor(actorId);Booking b=locked(id);List<BookingItem> lines=items.findByBookingIdIn(List.of(id));
  if(!operates(u,b,lines))throw notFound();
  if(!rental(lines))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Cette réservation ne comporte ni location de voiture ni transfert aller-retour");
  if(b.getReturnedAt()!=null)throw fail(ErrorCode.INVALID_BOOKING_STATE,"Le retour est déjà enregistré pour cette réservation");
  if(!canReturn(b,u,lines))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Le retour ne peut être enregistré qu'après la prise en charge (aller ou remise du véhicule)");
  b.setReturnedAt(now());
  log.info("booking_vehicle_returned reference={}",b.getReference());return response(b,u,lines);
 }
 /** Résultat de l'annulation d'un départ : réservations annulées et participants prévenus. */
 public record DepartureCancellation(int bookings,int participants){}
 /**
  * Le prestataire annule un départ (météo, groupe insuffisant…) : chaque réservation encore active sur ce départ est annulée,
  * ses places rendues, son paiement en attente annulé, et le client prévenu avec le motif. Le départ est ensuite fermé (0 place).
  * Un paiement déjà encaissé reste à rembourser par l'administrateur.
  */
 public DepartureCancellation cancelDeparture(Long actorId,Long periodId,String reason){
  User u=actor(actorId);
  if(reason==null||reason.isBlank())throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Indiquez le motif de l'annulation du départ");
  OfferAvailability period=periods.findById(periodId).orElseThrow(()->new ResourceNotFoundException("Départ introuvable"));
  Offer offer=offers.findAll().stream().filter(o->o.getAvailabilities().stream().anyMatch(a->periodId.equals(a.getId()))).findFirst()
   .orElseThrow(()->new ResourceNotFoundException("Départ introuvable"));
  if(!(org.hibernate.Hibernate.unproxy(offer) instanceof Excursion))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Seul un départ d'excursion peut être annulé ainsi");
  if(!staff(u)&&(offer.getSupplier()==null||!offer.getSupplier().getId().equals(u.getId())))throw new ForbiddenException("Ce départ appartient à un autre prestataire");
  if(!period.getStartAt().isAfter(localNow()))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Ce départ a déjà commencé : il ne peut plus être annulé");
  String why="Départ annulé par le prestataire : "+reason.trim();
  int count=0,people=0;
  for(Long id:allocations.bookingIdsOn(periodId)){
   Booking b=locked(id);
   if(b.getStatus()!=BookingStatus.PENDING&&b.getStatus()!=BookingStatus.CONFIRMED)continue;
   people+=items.findByBookingIdIn(List.of(id)).stream().filter(i->i.getOffer()!=null&&offer.getId().equals(i.getOffer().getId())).mapToInt(BookingItem::getQuantity).sum();
   restore(b);b.setStatus(BookingStatus.CANCELLED);b.setCancelledAt(now());b.setCancelledBy(u.getId());b.setCancellationReason(why);b.setExpiresAt(null);
   paymentLedger.cancelActive(b,u,"CANCELLED");
   notifications.cancelled(b,u.getFullName());
   count++;
  }
  em.refresh(period,LockModeType.PESSIMISTIC_WRITE);
  period.setCapacity(0);
  log.info("departure_cancelled period={} bookings={}",periodId,count);
  return new DepartureCancellation(count,people);
 }
 /** Client arrivé : constaté par l'établissement le jour de l'arrivée (ou pendant le séjour). */
 public BookingResponse checkIn(Long actorId,Long id){
  User u=actor(actorId);Booking b=locked(id);List<BookingItem> lines=items.findByBookingIdIn(List.of(id));
  if(!operates(u,b,lines))throw notFound();
  if(b.getCheckedInAt()!=null)throw fail(ErrorCode.INVALID_BOOKING_STATE,"L'arrivée de ce client est déjà enregistrée");
  if(!canCheckIn(b,u,lines))throw fail(ErrorCode.INVALID_BOOKING_STATE,"L'arrivée ne peut être enregistrée que pour une réservation confirmée, à partir du jour d'arrivée et avant le départ");
  b.setCheckedInAt(now());
  log.info("booking_checked_in reference={}",b.getReference());return response(b,u,lines);
 }
 /** Client non présenté : la réservation est annulée et ses nuits sont remises en vente. */
 public BookingResponse noShow(Long actorId,Long id){
  User u=actor(actorId);Booking b=locked(id);List<BookingItem> lines=items.findByBookingIdIn(List.of(id));
  if(!operates(u,b,lines))throw notFound();
  if(!canMarkNoShow(b,u,lines))throw fail(ErrorCode.INVALID_BOOKING_STATE,"Un client ne peut être déclaré non présenté qu'à partir du jour d'arrivée, pour une réservation confirmée sans arrivée enregistrée");
  restore(b);b.setNoShowAt(now());b.setStatus(BookingStatus.CANCELLED);b.setCancelledAt(now());b.setCancelledBy(u.getId());
  b.setCancellationReason("Client non présenté (no-show)");b.setExpiresAt(null);
  paymentLedger.cancelActive(b,u,"CANCELLED");
  notifications.cancelled(b,u.getFullName());
  log.info("booking_no_show reference={}",b.getReference());return response(b,u,lines);
 }
 /** Ligne + détail de séjour pour un hôtel (chambre, dates, nuits, chambres, voyageurs). */
 private BookingItemResponse itemView(BookingItem i){
  String type=i.getOffer()==null?null:OfferService.typeOf(i.getOffer()).name();
  boolean hotel="HOTEL".equals(type)&&i.getCheckInDate()!=null&&i.getCheckOutDate()!=null;
  Integer adults=null,children=null;
  if(hotel){adults=parseJsonInt(i.getTravelCriteria(),Math.max(i.getRooms()!=null?i.getRooms():1,1),"adults","hotelAdults","travelers","voyageurs");children=parseJsonInt(i.getTravelCriteria(),0,"children","hotelChildren","enfants");}
  return new BookingItemResponse(i.getId(),i.getParentItem()==null?null:i.getParentItem().getId(),i.getOffer()==null?null:i.getOffer().getId(),
   i.getBundle()==null?null:i.getBundle().getId(),i.getSupplier()==null?null:i.getSupplier().getId(),i.getTitleSnapshot(),i.getQuantity(),i.getUnitPrice(),
   i.getLineTotal(),i.getTravelCriteria(),i.getServiceStartAt(),i.getServiceEndAt(),type,
   hotel&&i.getHotelRoomType()!=null?i.getHotelRoomType().getName():null,hotel?i.getCheckInDate():null,hotel?i.getCheckOutDate():null,
   hotel?(i.getNights()!=null?i.getNights():(int)java.time.temporal.ChronoUnit.DAYS.between(i.getCheckInDate(),i.getCheckOutDate())):null,
   hotel?(i.getRooms()!=null?i.getRooms():i.getQuantity()):null,adults,children);
 }
 private static BookingItemResponse withoutParent(BookingItemResponse v){
  return new BookingItemResponse(v.id(),null,v.offerId(),v.bundleId(),v.supplierId(),v.title(),v.quantity(),v.unitPrice(),v.lineTotal(),v.travelCriteria(),
   v.serviceStartAt(),v.serviceEndAt(),v.offerType(),v.roomTypeName(),v.checkInDate(),v.checkOutDate(),v.nights(),v.rooms(),v.adults(),v.children());
 }
 private BookingSummaryResponse.Trip tripOf(List<BookingItemResponse> items){
  return items.stream().filter(v->"FLIGHT".equals(v.offerType())).findFirst().map(v->{
   List<String> names=new ArrayList<>();
   try{com.fasterxml.jackson.databind.JsonNode n=new com.fasterxml.jackson.databind.ObjectMapper().readTree(v.travelCriteria()==null?"{}":v.travelCriteria()).path("passengerNames");
    if(n.isArray())n.forEach(x->{if(x.isTextual()&&!x.asText().isBlank())names.add(x.asText());});}catch(Exception ignored){}
   return new BookingSummaryResponse.Trip(v.offerId(),v.title(),v.serviceStartAt(),v.serviceEndAt(),v.quantity(),names);
  }).orElse(null);
 }
 private BookingSummaryResponse.Rental rentalOf(List<BookingItemResponse> items,LocalDateTime returnedAt){
  return items.stream().filter(v->"CAR".equals(v.offerType())).findFirst().map(v->{
   String pickup=null,dropoff=null,driver=null;Integer age=null;
   try{JsonNode n=objectMapper.readTree(v.travelCriteria()==null?"{}":v.travelCriteria());
    pickup=text(n,"pickup","pickupLocation");dropoff=text(n,"dropoff","dropoffLocation");driver=text(n,"driverName");
    String a=text(n,"driverAge","age");if(a!=null&&a.matches("[0-9]{2}"))age=Integer.valueOf(a);}catch(Exception ignored){}
   return new BookingSummaryResponse.Rental(v.offerId(),v.title(),v.serviceStartAt(),v.serviceEndAt(),pickup,dropoff==null?pickup:dropoff,driver,age,
    CarFleet.days(v.serviceStartAt(),v.serviceEndAt()),v.quantity(),returnedAt);
  }).orElse(null);
 }
 private BookingSummaryResponse.Transfer transferOf(List<BookingItemResponse> items,LocalDateTime returnedAt){
  return items.stream().filter(v->"TAXI_TRANSFER".equals(v.offerType())).findFirst().map(v->{
   String from=null,to=null,flight=null;int pax=1;
   try{JsonNode n=objectMapper.readTree(v.travelCriteria()==null?"{}":v.travelCriteria());
    from=text(n,"taxiFrom","pickup");to=text(n,"taxiTo","dropoff");flight=text(n,"flightNumber");
    String p=text(n,"taxiPassengers","passengers","travelers");if(p!=null&&p.matches("[0-9]{1,3}"))pax=Integer.parseInt(p);}catch(Exception ignored){}
   TaxiTransfer t=v.offerId()==null?null:offers.findById(v.offerId()).map(o->org.hibernate.Hibernate.unproxy(o)).filter(o->o instanceof TaxiTransfer).map(TaxiTransfer.class::cast).orElse(null);
   if(t!=null){if(from==null)from=t.getPickupLocation();if(to==null)to=t.getDropoffLocation();}
   boolean round=t!=null&&TaxiFleet.roundTrip(t,v.serviceStartAt(),v.serviceEndAt());
   LocalDateTime back=round?v.serviceEndAt().minusMinutes(TaxiFleet.minutes(t)):null;
   return new BookingSummaryResponse.Transfer(v.offerId(),v.title(),from,to,v.serviceStartAt(),back,pax,v.quantity(),flight,round,returnedAt);
  }).orElse(null);
 }
 private static BookingSummaryResponse.Outing outingOf(List<BookingItemResponse> items){
  return items.stream().filter(v->"EXCURSION".equals(v.offerType())).findFirst().map(v->{
   ExcursionFares.Party p=ExcursionFares.party(v.travelCriteria());
   int adults=p.seats()==v.quantity()?p.adults():Math.max(1,v.quantity()-p.children());
   return new BookingSummaryResponse.Outing(v.offerId(),v.title(),v.serviceStartAt(),adults,p.children());
  }).orElse(null);
 }
 private static String text(JsonNode n,String...keys){for(String k:keys){String s=n.path(k).asText("").trim();if(!s.isEmpty())return s;}return null;}
 private static BookingSummaryResponse.Stay stayOf(List<BookingItemResponse> items){
  return items.stream().filter(v->v.checkInDate()!=null).findFirst()
   .map(v->new BookingSummaryResponse.Stay(v.roomTypeName(),v.checkInDate(),v.checkOutDate(),v.nights(),v.rooms(),v.adults(),v.children())).orElse(null);
 }
}

