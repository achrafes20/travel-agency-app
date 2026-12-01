package com.agence.voyage.repository;

import com.agence.voyage.entity.Booking;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long>, org.springframework.data.jpa.repository.JpaSpecificationExecutor<Booking> {
    @Override
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths="client")
    org.springframework.data.domain.Page<Booking> findAll(org.springframework.data.jpa.domain.Specification<Booking> spec, org.springframework.data.domain.Pageable pageable);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select b from Booking b where b.id=:id")
    java.util.Optional<Booking> lockById(Long id);
    org.springframework.data.domain.Page<Booking> findByStatusAndExpiresAtBefore(com.agence.voyage.entity.BookingStatus status, java.time.LocalDateTime now, org.springframework.data.domain.Pageable pageable);
    org.springframework.data.domain.Page<Booking> findByStatusAndServiceEndAtBefore(com.agence.voyage.entity.BookingStatus status, java.time.LocalDateTime now, org.springframework.data.domain.Pageable pageable);
    boolean existsByNotes(String notes);

    /** Réservations actives d'une offre dont l'horaire vient de changer (le client pourra accepter ou annuler sans frais). */
    @org.springframework.data.jpa.repository.Query("select distinct b from Booking b join b.items bi where bi.offer.id=:offerId and b.status in (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)")
    java.util.List<Booking> findActiveByOffer(@org.springframework.data.repository.query.Param("offerId") Long offerId);

    /** Compte les réservations actives (en attente ou confirmées) d'un client. Utilisé par l'écran d'impact d'une suspension. */
    @org.springframework.data.jpa.repository.Query("select count(b) from Booking b where b.client.id=:clientId and b.status in (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)")
    long countActiveAsClient(@org.springframework.data.repository.query.Param("clientId") Long clientId);

    /** Compte les réservations actives (en attente ou confirmées) servies par un fournisseur (via ses lignes). */
    @org.springframework.data.jpa.repository.Query("select count(distinct b) from Booking b join b.items bi where bi.supplier.id=:supplierId and b.status in (com.agence.voyage.entity.BookingStatus.PENDING, com.agence.voyage.entity.BookingStatus.CONFIRMED)")
    long countActiveAsSupplier(@org.springframework.data.repository.query.Param("supplierId") Long supplierId);

    boolean existsByPromoCodeId(Long promoCodeId);
}
