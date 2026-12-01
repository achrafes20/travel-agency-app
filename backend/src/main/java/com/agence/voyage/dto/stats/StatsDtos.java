package com.agence.voyage.dto.stats;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
/** Projections scalaires uniquement ; aucun objet JPA ne quitte le service. */
public final class StatsDtos {
 private StatsDtos(){}
 public record Kpi(BigDecimal value,BigDecimal previous,BigDecimal changePercent){}
 public record Point(String key,String label,long bookings,BigDecimal revenue){}
 public record UserStats(Kpi total,Kpi newUsers,Map<String,Long> byRole,long active,long archived,long estimatedCreationDates){}
 public record BookingStats(Kpi total,Map<String,Long> byStatus,List<Point> series){}
 /** total : volume brut TTC des réservations (indicatif).
  *  commissionRevenue : chiffre d'affaires réel de la plateforme = total × commissionRate / 100.
  *  commissionRate : taux (%) appliqué, lisible depuis Paramètres > « commission.rate.default ». */
 public record RevenueStats(Kpi total,Kpi pendingRevenue,Kpi averageOrder,Kpi commissionRevenue,BigDecimal commissionRate,List<Point> series){}
 public record Destination(Long cityId,String name,long bookings,BigDecimal revenue){}
 public record TopOffer(Long id,String title,String type,String city,long bookings,BigDecimal revenue){}
 public record PromoWatch(Long id,String code,String reason,long uses,LocalDate expiryDate,boolean active){}
 public record Alert(String code,String message,long count,String link){}
 public record OfferCounts(long total,long active,long inactive){}
 public record AvailabilityCheck(Long offerId,String title,String city,boolean noFuturePeriod,boolean lowCapacity,boolean endingSoon,LocalDateTime lastEndAt){}
 public record AvailabilityStats(long count,List<AvailabilityCheck> items){}
 public record RecentBooking(Long id,String reference,String status,String paymentStatus,String clientName,BigDecimal total,
  String currency,LocalDateTime createdAt,LocalDateTime serviceStartAt,LocalDateTime serviceEndAt){}
 public record CashPayment(Long id,Long bookingId,String reference,String clientName,BigDecimal amount,LocalDateTime serviceStartAt){}
 public record Activity(Long id,String type,String title,String message,LocalDateTime createdAt,String link){}
 public record TicketStats(boolean available,long count,List<String> items){}
 public record UnreadNotifications(boolean available,long count,List<Activity> items){}
 public record ClientTotals(long bookings,BigDecimal spent){}
 /** Remises des packs prises en charge par l'agence (réservations confirmées ou terminées). */
 public record PackStats(Kpi discount,Kpi bookings){}
 public record Admin(String period,LocalDate from,LocalDate to,OffsetDateTime generatedAt,String timezone,String currency,
  UserStats users,BookingStats bookings,RevenueStats revenue,List<Destination> topDestinations,List<TopOffer> topOffers,
  List<PromoWatch> promoCodes,List<Alert> alerts,PackStats packs){}
 public record Supplier(String period,LocalDate from,LocalDate to,OffsetDateTime generatedAt,String timezone,String currency,
  String fullName,OfferCounts offers,Kpi bookings,Kpi bookingsThisMonth,Kpi revenue,List<Point> revenueSixMonths,
  AvailabilityStats availabilityChecks,List<RecentBooking> recentBookings,List<Activity> recentActivity,HotelStats hotel,FlightStats flight,CarStats car,TaxiStats taxi,ExcursionStats excursion){}
 /** Indicateurs d'un prestataire d'excursions : départs, places vendues / offertes, remplissage, participants à 7 jours. */
 public record ExcursionStats(int departures,int departuresToday,long seatsSold,long seatsOffered,BigDecimal fillRate,long participantsNext7Days,List<ExcursionDeparture> upcoming){}
 /** belowMinimum : moins de participants que le minimum annoncé pour maintenir le départ. */
 public record ExcursionDeparture(Long offerId,Long departureId,String title,LocalDateTime startAt,long sold,long remaining,boolean active,boolean belowMinimum){}
 /** Indicateurs d'un transporteur : courses du jour et du lendemain, prochaines courses, utilisation de la flotte (30 jours). */
 public record TaxiStats(int ridesToday,int ridesTomorrow,int ridesNext7Days,long passengersNext7Days,int fleetSize,int routes,
  BigDecimal utilizationRate,List<Ride> upcoming,List<DayUtilization> days){}
 /** Un trajet (aller ou retour) : prise en charge, lieux, passagers, véhicules, vol, statut. */
 public record Ride(Long bookingId,String reference,String clientName,String title,String leg,LocalDateTime at,String from,String to,
  int passengers,int vehicles,String flightNumber,String status,boolean pickedUp){}
 /** Indicateurs d'un loueur de voitures : utilisation de la flotte, revenu par jour loué, départs et retours à venir. */
 public record CarStats(BigDecimal utilizationRate,long rentalDaysSold,long vehicleDaysOpen,BigDecimal revenuePerRentalDay,
  int pickupsToday,int returnsToday,int vehicleModels,int fleetSize,List<RentalMove> upcoming,List<DayUtilization> days,List<RentalMove> late){}
 /** kind : PICKUP (remise du véhicule) ou RETURN (restitution). */
 public record RentalMove(Long bookingId,String reference,String clientName,String title,String kind,LocalDateTime at,String place,int vehicles){}
 public record DayUtilization(LocalDate date,long rented,long open){}
 /** Indicateurs d’une compagnie : départs, sièges vendus / offerts et taux de remplissage des 30 prochains jours. */
 public record FlightStats(int departures,long seatsSold,long seatsOffered,BigDecimal loadFactor,List<FlightDeparture> upcoming){}
 public record FlightDeparture(Long offerId,String title,String flightNumber,String leg,LocalDateTime departureAt,String route,long sold,long remaining){}
 /** Indicateurs d'un fournisseur hôtelier : occupation sur la période, nuitées vendues, arrivées imminentes. */
 public record HotelStats(BigDecimal occupancyRate,long roomNightsSold,long roomNightsAvailable,long arrivalsNext7Days,List<Arrival> upcomingArrivals,
  BigDecimal averageDailyRate,BigDecimal revPar,List<NightOccupancy> nights){}
 /** Occupation d'une nuit : chambres vendues / chambres ouvertes. */
 public record NightOccupancy(LocalDate date,long sold,long available){}
 public record Arrival(Long bookingId,String reference,String clientName,String hotel,String roomTypeName,LocalDate checkInDate,LocalDate checkOutDate,
  int nights,int rooms,String status){}
 public record Agent(String period,LocalDate from,LocalDate to,OffsetDateTime generatedAt,String timezone,String currency,
  Kpi pendingBookings,long cashPendingCount,BigDecimal cashPendingAmount,TicketStats tickets,Kpi bookingsToday,
  List<RecentBooking> recentBookings,List<CashPayment> upcomingPayments){}
 public record Client(String period,LocalDate from,LocalDate to,OffsetDateTime generatedAt,String timezone,String currency,
  String fullName,RecentBooking nextTrip,List<RecentBooking> recentBookings,UnreadNotifications notifications,
  ClientTotals totals,Kpi bookingsInPeriod,Kpi spentInPeriod){}
}
