package com.agence.voyage.service;

import com.agence.voyage.dto.UserRequest;
import com.agence.voyage.entity.AuditAction;
import com.agence.voyage.entity.Offer;
import com.agence.voyage.entity.Role;
import com.agence.voyage.entity.User;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.BookingRepository;
import com.agence.voyage.repository.OfferRepository;
import com.agence.voyage.repository.TicketRepository;
import com.agence.voyage.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.lang.Nullable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class UserService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final BookingRepository bookingRepository;
    private final OfferRepository offerRepository;
    private final TicketRepository ticketRepository;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       @Nullable AuditService auditService,
                       @Nullable BookingRepository bookingRepository,
                       @Nullable OfferRepository offerRepository,
                       @Nullable TicketRepository ticketRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.bookingRepository = bookingRepository;
        this.offerRepository = offerRepository;
        this.ticketRepository = ticketRepository;
    }

    /** Résumé de l'impact d'une suspension : réservations actives, offres actives, tickets ouverts.
     *  L'écran admin l'affiche avant la confirmation pour éviter les archivages aveugles. */
    public java.util.Map<String, Object> suspensionImpact(Long id) {
        User user = findById(id);
        long bookingsAsClient = bookingRepository != null ? bookingRepository.countActiveAsClient(id) : 0L;
        long bookingsAsSupplier = bookingRepository != null ? bookingRepository.countActiveAsSupplier(id) : 0L;
        long activeOffers = offerRepository != null
                ? offerRepository.findBySupplierId(id).stream().filter(o -> Boolean.TRUE.equals(o.getActive())).count()
                : 0L;
        long openTickets = ticketRepository != null ? ticketRepository.countOpenInvolving(id) : 0L;
        java.util.Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("fullName", user.getFullName());
        m.put("email", user.getEmail());
        m.put("role", user.getRole() == null ? null : user.getRole().name());
        m.put("archived", user.isArchived());
        m.put("bookingsAsClient", bookingsAsClient);
        m.put("bookingsAsSupplier", bookingsAsSupplier);
        m.put("activeOffers", activeOffers);
        m.put("openTickets", openTickets);
        return m;
    }

    public List<User> getAllUsers() {
        log.debug("list resource=user");
        return userRepository.findAll();
    }

    public User findById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable : id=" + id));
    }

    /** Même verrou que change/reset : aucune écriture admin ne doit perdre une révocation JWT concurrente. */
    private User lockForUpdate(Long id) {
        return userRepository.lockNotificationRecipient(id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable : id=" + id));
    }

    @Transactional
    public User create(UserRequest request) {
        String email = request.getEmail().trim();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.DUPLICATE_RESOURCE, "Un utilisateur avec cet email existe déjà : " + email);
        }
        if (request.getPassword() == null || request.getPassword().isBlank()) {
            throw new BusinessException("Le mot de passe est obligatoire");
        }
        com.agence.voyage.security.PasswordPolicy.require(request.getPassword(), email);
        User user = new User(
                request.getFullName().trim(),
                email,
                passwordEncoder.encode(request.getPassword()),
                request.getRole());
        user.setEmailVerified(true);
        user.setPasswordChangedAt(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC));
        applySupplierCategory(user, request);
        User saved = userRepository.save(user);

        if (auditService != null) {
            auditService.log(AuditAction.USER_CREATED.name(), "USER", saved.getId(),
                    "Création de l'utilisateur " + saved.getEmail(), null, reducedUser(saved));
        }

        return saved;
    }

    @Transactional
    public User update(Long id, UserRequest request) {
        User user = lockForUpdate(id);
        Map<String, Object> before = reducedUser(user);

        String email = request.getEmail().trim();
        if (!user.getEmail().equalsIgnoreCase(email)) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.BAD_REQUEST,
                    "L'adresse e-mail d'un utilisateur ne peut pas être modifiée par un administrateur. "
                            + "Elle doit être changée par la personne elle-même depuis son profil.");
        }
        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.BAD_REQUEST,
                    "Le mot de passe d'un utilisateur ne peut pas être modifié par un administrateur. "
                            + "Déclenchez un lien de réinitialisation ou invitez la personne à utiliser « Mot de passe oublié ».");
        }
        user.setFullName(request.getFullName().trim());
        user.setRole(request.getRole());
        applySupplierCategory(user, request);
        user.setUpdatedAt(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC));
        User saved = userRepository.save(user);

        if (auditService != null) {
            auditService.log(AuditAction.USER_UPDATED.name(), "USER", saved.getId(),
                    "Mise à jour de l'utilisateur " + saved.getEmail(), before, reducedUser(saved));
        }

        return saved;
    }

    private static void applySupplierCategory(User user, UserRequest request) {
        if (request.getRole() == Role.SUPPLIER) {
            if (request.getSupplierCategory() == null) throw new BusinessException("La spécialité du fournisseur est obligatoire");
            user.setSupplierCategory(request.getSupplierCategory());
        } else user.setSupplierCategory(null);
    }

    @Transactional
    public User archive(Long id) {
        User user = lockForUpdate(id);
        Map<String, Object> before = reducedUser(user);

        user.setArchived(true);
        user.setTokenVersion(Math.addExact(user.getTokenVersion(), 1));
        // Suspension d'un fournisseur : ses offres actives sont retirées de la vente (plus de nouvelles réservations)
        // tout en laissant les réservations déjà confirmées se dérouler normalement.
        int frozenOffers = 0;
        if (user.getRole() == Role.SUPPLIER && offerRepository != null) {
            for (Offer o : offerRepository.findBySupplierId(id)) {
                if (Boolean.TRUE.equals(o.getActive())) {
                    o.setActive(false);
                    offerRepository.save(o);
                    frozenOffers++;
                }
            }
        }
        User saved = userRepository.save(user);

        if (auditService != null) {
            Map<String, Object> after = reducedUser(saved);
            if (frozenOffers > 0) after.put("frozenOffers", frozenOffers);
            auditService.log(AuditAction.USER_ARCHIVED.name(), "USER", saved.getId(),
                    "Archivage de l'utilisateur " + saved.getEmail()
                            + (frozenOffers > 0 ? " (" + frozenOffers + " offre(s) retirée(s) de la vente)" : ""),
                    before, after);
        }

        return saved;
    }

    @Transactional
    public User restore(Long id) {
        User user = lockForUpdate(id);
        Map<String, Object> before = reducedUser(user);

        user.setArchived(false);
        User saved = userRepository.save(user);

        if (auditService != null) {
            auditService.log(AuditAction.USER_RESTORED.name(), "USER", saved.getId(),
                    "Restauration de l'utilisateur " + saved.getEmail(), before, reducedUser(saved));
        }

        return saved;
    }

    @Transactional
    public void delete(Long id) {
        User user = lockForUpdate(id);
        if (!user.isArchived()) {
            throw new BusinessException("Archivez l'utilisateur avant de le supprimer définitivement");
        }
        Map<String, Object> before = reducedUser(user);
        try {
            userRepository.delete(user);
            userRepository.flush();

            if (auditService != null) {
                // Journalisé après la validation : pendant la suppression, MariaDB verrouille l'index
                // audit_logs.actor_id (contrôle de clé étrangère) et l'écriture du journal attendrait ce verrou.
                String email = user.getEmail();
                Runnable audit = () -> auditService.log(AuditAction.USER_DELETED.name(), "USER", id,
                        "Suppression définitive de l'utilisateur " + email, before, null);
                if (org.springframework.transaction.support.TransactionSynchronizationManager.isSynchronizationActive()) {
                    org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                            new org.springframework.transaction.support.TransactionSynchronization() {
                                @Override
                                public void afterCommit() { audit.run(); }
                            });
                } else {
                    audit.run();
                }
            }
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(
                    "Impossible de supprimer cet utilisateur : il est lié à des offres, paniers ou réservations");
        }
    }

    @Transactional
    public User updatePreferences(Long userId, com.agence.voyage.dto.UserPreferencesRequest request) {
        User user = findById(userId);
        if (request.getPreferredLanguage() != null && !request.getPreferredLanguage().isBlank()) {
            user.setPreferredLanguage(request.getPreferredLanguage().trim().toLowerCase());
        }
        if (request.getPreferredCurrency() != null && !request.getPreferredCurrency().isBlank()) {
            user.setPreferredCurrency(request.getPreferredCurrency().trim().toUpperCase());
        }
        return userRepository.save(user);
    }

    private Map<String, Object> reducedUser(User u) {
        if (u == null) return null;
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.getId());
        map.put("fullName", u.getFullName());
        map.put("email", u.getEmail());
        map.put("role", u.getRole() != null ? u.getRole().name() : null);
        map.put("archived", u.isArchived());
        return map;
    }
}
