package com.agence.voyage.repository;

import com.agence.voyage.entity.HotelRoomType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface HotelRoomTypeRepository extends JpaRepository<HotelRoomType, Long> {

    List<HotelRoomType> findByHotelId(Long hotelId);

    List<HotelRoomType> findByHotelIdAndActiveTrue(Long hotelId);

    Optional<HotelRoomType> findByIdAndActiveTrue(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM HotelRoomType r WHERE r.id = :id")
    Optional<HotelRoomType> findByIdWithLock(@Param("id") Long id);
}

