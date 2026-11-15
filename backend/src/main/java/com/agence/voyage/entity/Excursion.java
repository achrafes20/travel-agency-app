package com.agence.voyage.entity;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;

@Entity
@DiscriminatorValue("EXCURSION")
public class Excursion extends Offer {

    private Integer durationHours;

    private Boolean includesGuide = false;

    private Boolean includesTransport = false;

    @Column(length = 2000)
    private String itinerary;

    /** Prix enfant (2 à 11 ans) ; null = prix adulte. Colonne partagée avec les vols. */
    private Double childPrice;

    /** Lieu et consigne du rendez-vous (ex. « Place Jemaa el-Fna, devant le café de France »). */
    @Column(length = 300)
    private String meetingPoint;

    /** Inclus / non inclus : une prestation par ligne. */
    @Column(length = 1000)
    private String includedItems;

    @Column(length = 1000)
    private String excludedItems;

    /** Langues du guide (ex. « Français, Anglais, Arabe »). */
    private String guideLanguages;

    /** FACILE, MODERE ou DIFFICILE. */
    private String difficulty;

    /** Participants minimum pour maintenir un départ (information affichée). */
    private Integer minParticipants;

    public Double getChildPrice() { return childPrice; }
    public void setChildPrice(Double v) { this.childPrice = v; }
    public String getMeetingPoint() { return meetingPoint; }
    public void setMeetingPoint(String v) { this.meetingPoint = v; }
    public String getIncludedItems() { return includedItems; }
    public void setIncludedItems(String v) { this.includedItems = v; }
    public String getExcludedItems() { return excludedItems; }
    public void setExcludedItems(String v) { this.excludedItems = v; }
    public String getGuideLanguages() { return guideLanguages; }
    public void setGuideLanguages(String v) { this.guideLanguages = v; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String v) { this.difficulty = v; }
    public Integer getMinParticipants() { return minParticipants; }
    public void setMinParticipants(Integer v) { this.minParticipants = v; }

    public Integer getDurationHours() {
        return durationHours;
    }

    public void setDurationHours(Integer durationHours) {
        this.durationHours = durationHours;
    }

    public Boolean getIncludesGuide() {
        return includesGuide;
    }

    public void setIncludesGuide(Boolean includesGuide) {
        this.includesGuide = includesGuide;
    }

    public Boolean getIncludesTransport() {
        return includesTransport;
    }

    public void setIncludesTransport(Boolean includesTransport) {
        this.includesTransport = includesTransport;
    }

    public String getItinerary() {
        return itinerary;
    }

    public void setItinerary(String itinerary) {
        this.itinerary = itinerary;
    }
}
