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
}
