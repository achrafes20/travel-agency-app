package com.agence.voyage.service;

import com.agence.voyage.dto.BundleRequest;
import com.agence.voyage.entity.Bundle;
import com.agence.voyage.entity.Offer;
import com.agence.voyage.entity.Role;
import com.agence.voyage.entity.User;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ForbiddenException;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.BundleRepository;
import com.agence.voyage.repository.OfferRepository;
import com.agence.voyage.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

@Service
public class BundleService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(BundleService.class);

    private static final int MIN_OFFERS = 2;

    private final BundleRepository bundleRepository;
    private final OfferRepository offerRepository;
    private final UserRepository userRepository;

    public BundleService(BundleRepository bundleRepository, OfferRepository offerRepository, UserRepository userRepository) {
        this.bundleRepository = bundleRepository;
        this.offerRepository = offerRepository;
        this.userRepository = userRepository;
    }

    private AuditService auditService;
    private NotificationEvents notifications;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setAuditService(AuditService auditService) { this.auditService = auditService; }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setNotifications(NotificationEvents notifications) { this.notifications = notifications; }

    /** Retrait ou remise en ligne d'un pack par un administrateur (motif obligatoire pour un retrait). */
    @Transactional
    public Bundle moderate(Long id, boolean active, String reason, Long adminId) {
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Administrateur introuvable : id=" + adminId));
        if (admin.getRole() != Role.ADMIN || admin.isArchived()) {
            throw new ForbiddenException("Seul un administrateur actif peut retirer un pack");
        }
        String clean = reason == null || reason.isBlank() ? null : reason.trim();
        if (!active && clean == null) {
            throw new BusinessException("Le motif du retrait est obligatoire");
        }
        Bundle bundle = findById(id);
        boolean before = bundle.isActive();
        bundle.setActive(active);
        bundle.setModerationReason(clean);
        bundle.setModeratedAt(java.time.LocalDateTime.now());
        Bundle saved = bundleRepository.save(bundle);
        if (auditService != null) {
            auditService.log(com.agence.voyage.entity.AuditAction.BUNDLE_MODERATED, "Bundle", saved.getId(),
                    (active ? "Remise en ligne" : "Retrait") + " du pack #" + saved.getId() + " (" + saved.getTitle() + ")",
                    java.util.Map.of("active", before),
                    java.util.Map.of("active", active, "reason", clean != null ? clean : ""));
        }
        if (notifications != null && before != active && saved.getCreatedBy() != null) {
            notifications.publish(new com.agence.voyage.event.BundleModerationChangedEvent("bundle-moderation:" + java.util.UUID.randomUUID(),
                    saved.getId(), saved.getCreatedBy().getId(), saved.getTitle(), active, clean));
        }
        return saved;
    }

    /** Suppression par un administrateur : possible tant que le pack n'a été ni réservé ni mis au panier. */
    @Transactional
    public void deleteAsAdmin(Long id) {
        Bundle bundle = findById(id);
        String title = bundle.getTitle();
        delete(id);
        if (auditService != null) {
            auditService.log(com.agence.voyage.entity.AuditAction.BUNDLE_DELETED, "Bundle", id,
                    "Suppression du pack #" + id + " (" + title + ")", java.util.Map.of("title", title), java.util.Map.of());
        }
    }

    public List<Bundle> findAll(Long agentId) {
        log.debug("list resource=bundle");
        return agentId != null ? bundleRepository.findByCreatedById(agentId) : bundleRepository.findAll();
    }

    public Bundle findById(Long id) {
        return bundleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bundle introuvable : id=" + id));
    }

    @Transactional
    public Bundle create(BundleRequest request) {
        Bundle bundle = new Bundle();
        apply(bundle, request);
        return bundleRepository.save(bundle);
    }

    @Transactional
    public Bundle update(Long id, BundleRequest request) {
        Bundle bundle = findById(id);
        apply(bundle, request);
        return bundleRepository.save(bundle);
    }

    /** Modification par un agent : refusée (403) si le bundle a été créé par un autre agent. */
    @Transactional
    public Bundle update(Long id, BundleRequest request, Long actingUserId) {
        assertOwner(findById(id), actingUserId);
        return update(id, request);
    }

    @Transactional
    public void delete(Long id, Long actingUserId) {
        assertOwner(findById(id), actingUserId);
        delete(id);
    }

    private static void assertOwner(Bundle bundle, Long userId) {
        if (bundle.getCreatedBy() == null || !bundle.getCreatedBy().getId().equals(userId)) {
            throw new ForbiddenException(com.agence.voyage.exception.ErrorCode.NOT_OWNER, "Ce bundle a été créé par un autre agent");
        }
    }

    @Transactional
    public void delete(Long id) {
        Bundle bundle = findById(id);
        try {
            bundleRepository.delete(bundle);
            bundleRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException("Impossible de supprimer ce pack : il figure dans des paniers ou des réservations. Retirez-le plutôt de la vente.");
        }
    }

    private void apply(Bundle bundle, BundleRequest r) {
        User agent = userRepository.findById(r.getCreatedById())
                .orElseThrow(() -> new ResourceNotFoundException("Agent introuvable : id=" + r.getCreatedById()));
        if (agent.getRole() != Role.AGENT || agent.isArchived()) {
            throw new BusinessException("L'utilisateur indiqué n'est pas un agent actif");
        }

        LinkedHashSet<Long> offerIds = new LinkedHashSet<>(r.getOfferIds());
        if (offerIds.size() < MIN_OFFERS) {
            throw new BusinessException("Un bundle doit contenir au moins " + MIN_OFFERS + " offres différentes");
        }
        List<Offer> offers = new ArrayList<>();
        for (Long offerId : offerIds) {
            Offer offer = offerRepository.findById(offerId)
                    .orElseThrow(() -> new ResourceNotFoundException("Offre introuvable : id=" + offerId));
            // Un pack se réserve en une fois : seules les offres à date fixe (vols, départs d'excursion) s'y prêtent.
            Object real = org.hibernate.Hibernate.unproxy(offer);
            if (!(real instanceof com.agence.voyage.entity.Flight) && !(real instanceof com.agence.voyage.entity.Excursion)) {
                throw new BusinessException("« " + offer.getTitle() + " » ne peut pas entrer dans un pack : seuls les vols et les excursions (offres à date fixe) sont acceptés");
            }
            offers.add(offer);
        }

        bundle.setTitle(r.getTitle().trim());
        bundle.setDescription(r.getDescription() == null || r.getDescription().isBlank() ? null : r.getDescription().trim());
        bundle.setDiscountPercentage(r.getDiscountPercentage() == null ? 0.0 : r.getDiscountPercentage());
        bundle.setOffers(offers);
        bundle.setCreatedBy(agent);
    }
}
