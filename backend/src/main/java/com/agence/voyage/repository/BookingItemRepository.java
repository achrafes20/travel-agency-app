package com.agence.voyage.repository;

import com.agence.voyage.entity.BookingItem;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface BookingItemRepository extends JpaRepository<BookingItem, Long> {

    @EntityGraph(attributePaths = {"offer", "bundle", "supplier", "parentItem"})
    List<BookingItem> findByBookingIdIn(Collection<Long> ids);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT bi
        FROM BookingItem bi
        JOIN bi.booking b
        WHERE bi.hotelRoomType.id = :roomTypeId
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)
          AND bi.checkInDate < :checkOutDate
          AND bi.checkOutDate > :checkInDate
    """)
    List<BookingItem> findOverlappingBookings(
            @Param("roomTypeId") Long roomTypeId,
            @Param("checkInDate") LocalDate checkInDate,
            @Param("checkOutDate") LocalDate checkOutDate
    );

    @Query("""
        SELECT COALESCE(SUM(bi.rooms), 0)
        FROM BookingItem bi
        JOIN bi.booking b
        WHERE bi.hotelRoomType.id = :roomTypeId
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)
          AND bi.checkInDate <= :nightDate
          AND bi.checkOutDate > :nightDate
    """)
    int countBookedRooms(
            @Param("roomTypeId") Long roomTypeId,
            @Param("nightDate") LocalDate nightDate
    );

    /** Séjours actifs (en attente ou confirmés) d'un type de chambre chevauchant [from, to[ — lecture seule, sans verrou. */
    @Query("""
        SELECT bi
        FROM BookingItem bi
        JOIN bi.booking b
        WHERE bi.hotelRoomType.id = :roomTypeId
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)
          AND bi.checkInDate < :to
          AND bi.checkOutDate > :from
    """)
    List<BookingItem> findActiveStays(
            @Param("roomTypeId") Long roomTypeId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to
    );

    /** Séjours d'hôtel d'un fournisseur (en attente, confirmés ou terminés) chevauchant [from, to[. */
    @Query("""
        SELECT bi
        FROM BookingItem bi
        JOIN FETCH bi.booking b
        LEFT JOIN FETCH bi.hotelRoomType rt
        WHERE bi.supplier.id = :supplierId
          AND bi.hotelRoomType IS NOT NULL
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED, com.agence.voyage.entity.BookingStatus.COMPLETED)
          AND bi.checkInDate < :to
          AND bi.checkOutDate > :from
        ORDER BY bi.checkInDate ASC
    """)
    List<BookingItem> findSupplierHotelStays(@Param("supplierId") Long supplierId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** Clients ayant une réservation en attente ou confirmée sur cette offre (avertissement d'un changement de vol). */
    @Query("""
        SELECT DISTINCT b.client.id FROM BookingItem bi JOIN bi.booking b
        WHERE bi.offer.id = :offerId
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)
    """)
    List<Long> activeClientIdsForOffer(@Param("offerId") Long offerId);

    /** Locations actives (en attente ou confirmées) d'une offre dont la période chevauche [from, to[. */
    @Query("""
        SELECT bi FROM BookingItem bi JOIN FETCH bi.booking b
        WHERE bi.offer.id = :offerId
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)
          AND bi.serviceStartAt < :to
          AND bi.serviceEndAt > :from
    """)
    List<BookingItem> findActiveRentals(@Param("offerId") Long offerId, @Param("from") java.time.LocalDateTime from, @Param("to") java.time.LocalDateTime to);

    /** Locations d'un ensemble d'offres (en attente, confirmées ou terminées) chevauchant [from, to[ : planning et statistiques. */
    @Query("""
        SELECT bi FROM BookingItem bi JOIN FETCH bi.booking b
        WHERE bi.offer.id IN :offerIds
          AND b.status IN (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED, com.agence.voyage.entity.BookingStatus.COMPLETED)
          AND bi.serviceStartAt < :to
          AND bi.serviceEndAt > :from
        ORDER BY bi.serviceStartAt ASC
    """)
    List<BookingItem> findRentalsForOffers(@Param("offerIds") java.util.Collection<Long> offerIds, @Param("from") java.time.LocalDateTime from, @Param("to") java.time.LocalDateTime to);

    /** Vrai si au moins une réservation (quel que soit son statut) référence ce type de chambre. */
    boolean existsByHotelRoomTypeId(Long roomTypeId);
}
