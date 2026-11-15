package com.agence.voyage.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "bundles")
public class Bundle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;

    @Column(length = 2000)
    private String description;

    /**
     * Discount applied by the agent relative to the sum of the individual offer prices (§5.3).
     * Bundle stock is intentionally not stored here: it is computed dynamically from the
     * lowest stock among the linked offers.
     */
    private Double discountPercentage;

    @ManyToMany
    @JoinTable(
            name = "bundle_offers",
            joinColumns = @JoinColumn(name = "bundle_id"),
            inverseJoinColumns = @JoinColumn(name = "offer_id"),
            uniqueConstraints = @UniqueConstraint(
                    name = "uk_bundle_offer",
                    columnNames = {"bundle_id", "offer_id"}))
    private List<Offer> offers = new ArrayList<>();

    @ManyToOne(optional = false)
    @JoinColumn(name = "created_by_agent_id", nullable = false)
    private User createdBy;

    /** Un pack retiré par l'administration n'est plus proposé ni réservable. */
    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "moderation_reason", length = 500)
    private String moderationReason;

    @Column(name = "moderated_at")
    private java.time.LocalDateTime moderatedAt;

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getModerationReason() { return moderationReason; }
    public void setModerationReason(String moderationReason) { this.moderationReason = moderationReason; }
    public java.time.LocalDateTime getModeratedAt() { return moderatedAt; }
    public void setModeratedAt(java.time.LocalDateTime moderatedAt) { this.moderatedAt = moderatedAt; }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Double getDiscountPercentage() {
        return discountPercentage;
    }

    public void setDiscountPercentage(Double discountPercentage) {
        this.discountPercentage = discountPercentage;
    }

    public List<Offer> getOffers() {
        return offers;
    }

    public void setOffers(List<Offer> offers) {
        this.offers = offers;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(User createdBy) {
        this.createdBy = createdBy;
    }
}
