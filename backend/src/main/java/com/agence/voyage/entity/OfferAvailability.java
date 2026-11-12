package com.agence.voyage.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@org.hibernate.annotations.Check(constraints="capacity >= 0 and available_until > available_from")
@Table(
    name = "offer_availabilities",
    indexes = {
        @Index(name = "idx_availability_offer_end", columnList = "offer_id, available_until"),
        @Index(name = "idx_avail_room_period", columnList = "room_type_id, available_from, available_until")
    }
)
public class OfferAvailability {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_type_id")
    private HotelRoomType roomType;

    @OneToMany(mappedBy="availability")
    private java.util.List<BookingItemAllocation> allocations = new java.util.ArrayList<>();

    @Column(name = "available_from", nullable = false)
    private LocalDateTime startAt;

    @Column(name = "available_until", nullable = false)
    private LocalDateTime endAt;

    @Column(name = "capacity", nullable = false)
    private Integer capacity = 1;

    @Column(name = "custom_price_per_night", precision = 12, scale = 2)
    private BigDecimal customPricePerNight;

    @Column(name = "min_stay_nights", nullable = false)
    private Integer minStayNights = 1;

    public OfferAvailability() {}

    public OfferAvailability(LocalDateTime startAt, LocalDateTime endAt, Integer capacity) {
        this.startAt = startAt;
        this.endAt = endAt;
        this.capacity = capacity;
    }

    public OfferAvailability(HotelRoomType roomType, LocalDateTime startAt, LocalDateTime endAt, Integer capacity, BigDecimal customPricePerNight, Integer minStayNights) {
        this.roomType = roomType;
        this.startAt = startAt;
        this.endAt = endAt;
        this.capacity = capacity;
        this.customPricePerNight = customPricePerNight;
        this.minStayNights = minStayNights != null ? minStayNights : 1;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public HotelRoomType getRoomType() { return roomType; }
    public void setRoomType(HotelRoomType roomType) { this.roomType = roomType; }

    public boolean hasAllocations() { return !allocations.isEmpty(); }

    public LocalDateTime getStartAt() { return startAt; }
    public void setStartAt(LocalDateTime startAt) { this.startAt = startAt; }

    public LocalDateTime getEndAt() { return endAt; }
    public void setEndAt(LocalDateTime endAt) { this.endAt = endAt; }

    public Integer getCapacity() { return capacity; }
    public void setCapacity(Integer capacity) { this.capacity = capacity; }

    public BigDecimal getCustomPricePerNight() { return customPricePerNight; }
    public void setCustomPricePerNight(BigDecimal customPricePerNight) { this.customPricePerNight = customPricePerNight; }

    public Integer getMinStayNights() { return minStayNights; }
    public void setMinStayNights(Integer minStayNights) { this.minStayNights = minStayNights; }
}
