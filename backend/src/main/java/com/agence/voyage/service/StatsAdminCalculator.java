package com.agence.voyage.service;
import com.agence.voyage.dto.stats.StatsDtos.*;
import com.agence.voyage.repository.StatsRepository;
import com.agence.voyage.config.BookingModuleProperties;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
@Service
public class StatsAdminCalculator {
 private final StatsRepository repository;private final Clock clock;private final BookingModuleProperties booking;private final SettingService settings;
 public StatsAdminCalculator(StatsRepository repository,Clock clock,BookingModuleProperties booking,SettingService settings){this.repository=repository;this.clock=clock;this.booking=booking;this.settings=settings;}
 @Transactional(readOnly=true)
 public Admin calculate(String code){
  StatsPeriod p=StatsPeriod.resolve(code,clock),previous=p.previous();
  var users=repository.users(p);var previousUsers=repository.users(previous);
  var current=repository.totals(p,null,null);var before=repository.totals(previous,null,null);
  var points=StatsService.round(repository.series(p,null,null));
  var userStats=new UserStats(StatsService.kpi(users.total(),users.estimated()>0?null:users.previousPopulation()),
   StatsService.kpi(users.newUsers(),previousUsers.newUsers()),repository.roles(),users.active(),users.archived(),users.estimated());
  var bookingStats=new BookingStats(StatsService.kpi(current.count(),before.count()),repository.statuses(p,null,null),points);
  // Chiffre d'affaires réel de la plateforme : volume brut × taux de commission.
  java.math.BigDecimal rate=java.math.BigDecimal.valueOf(settings.getDecimal(com.agence.voyage.entity.SettingKeys.COMMISSION_RATE_DEFAULT));
  java.util.function.Function<java.math.BigDecimal,java.math.BigDecimal> commission=g->g==null?java.math.BigDecimal.ZERO:StatsService.money(g.multiply(rate).divide(java.math.BigDecimal.valueOf(100)));
  var revenueStats=new RevenueStats(StatsService.kpi(current.revenue(),before.revenue()),
   StatsService.kpi(current.pending(),before.pending()),StatsService.kpi(StatsService.average(current),StatsService.average(before)),
   StatsService.kpi(commission.apply(current.revenue()),commission.apply(before.revenue())),rate,points);
  List<Alert> alerts=new ArrayList<>();
  long unavailable=repository.withoutAvailability(null,LocalDateTime.now(clock));
  if(unavailable>0)alerts.add(new Alert("NO_AVAILABILITY","Offres actives sans capacité future",unavailable,"/frontend/admin/index.html?page=offers"));
  long late=repository.oldPending(LocalDateTime.now(clock).minusMinutes(booking.pendingExpirationMinutes()));
  if(late>0)alerts.add(new Alert("OLD_PENDING","Réservations en attente au-delà du délai de paiement",late,"/frontend/admin/index.html?page=bookings"));
  var destinations=repository.destinations(p).stream().map(d->new Destination(d.cityId(),d.name(),d.bookings(),StatsService.money(d.revenue()))).toList();
  var offers=repository.topOffers(p).stream().map(o->new TopOffer(o.id(),o.title(),o.type(),o.city(),o.bookings(),StatsService.money(o.revenue()))).toList();
  var packs=repository.packs(p);var packsBefore=repository.packs(previous);
  var packStats=new PackStats(StatsService.kpi(StatsService.money(packs.discount()),StatsService.money(packsBefore.discount())),StatsService.kpi(packs.bookings(),packsBefore.bookings()));
  return new Admin(p.code(),p.from(),p.to(),StatsService.generated(clock),"Africa/Casablanca","MAD",userStats,bookingStats,revenueStats,
   destinations,offers,repository.promoWatch(p,LocalDate.now(clock.withZone(StatsPeriod.ZONE))),List.copyOf(alerts),packStats);
 }
}
