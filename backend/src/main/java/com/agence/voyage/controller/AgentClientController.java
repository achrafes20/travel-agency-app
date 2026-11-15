package com.agence.voyage.controller;

import com.agence.voyage.entity.Role;
import com.agence.voyage.entity.User;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

/**
 * Annuaire des clients pour l'agence (AGENT, ADMIN) : recherche, fiche et création d'un compte client au guichet.
 * Le client créé au guichet reçoit un mot de passe aléatoire : il le choisit lui-même via « Mot de passe oublié ».
 */
@RestController
@RequestMapping("/api/agent/clients")
@Tag(name = "Agence · clients", description = "AGENT ou ADMIN.")
public class AgentClientController {

    public record ClientView(Long id, String fullName, String email, String phone, String country, LocalDateTime createdAt, boolean archived) {
        static ClientView of(User u) {
            return new ClientView(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getCountry(), u.getCreatedAt(), u.isArchived());
        }
    }
    public record NewClient(String fullName, String email, String phone) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;

    public AgentClientController(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @GetMapping
    @Operation(summary = "Rechercher des clients", description = "Nom, e-mail ou téléphone ; 50 résultats au plus.")
    @Transactional(readOnly = true)
    public List<ClientView> search(@RequestParam(required = false) String q) {
        String needle = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        return users.findAll().stream()
                .filter(u -> u.getRole() == Role.CLIENT)
                .filter(u -> needle.isEmpty() || contains(u.getFullName(), needle) || contains(u.getEmail(), needle) || contains(u.getPhone(), needle))
                .sorted((a, b) -> b.getId().compareTo(a.getId()))
                .limit(50).map(ClientView::of).toList();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Fiche d'un client")
    @Transactional(readOnly = true)
    public ClientView get(@PathVariable Long id) {
        User u = users.findById(id).filter(x -> x.getRole() == Role.CLIENT).orElseThrow(() -> new ResourceNotFoundException("Client introuvable"));
        return ClientView.of(u);
    }

    @PostMapping
    @Operation(summary = "Créer un compte client au guichet")
    @Transactional
    public ClientView create(@RequestBody NewClient r) {
        String name = r == null || r.fullName() == null ? "" : r.fullName().trim();
        String email = r == null || r.email() == null ? "" : r.email().trim().toLowerCase(Locale.ROOT);
        if (name.length() < 3) throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Indiquez le nom complet du client");
        if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Adresse e-mail invalide");
        if (users.existsByEmailIgnoreCase(email)) throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Un compte existe déjà avec cet e-mail : recherchez-le");
        byte[] secret = new byte[24];
        new SecureRandom().nextBytes(secret);
        User u = new User(name, email, encoder.encode(Base64.getUrlEncoder().encodeToString(secret)), Role.CLIENT);
        if (r.phone() != null && !r.phone().isBlank()) u.setPhone(r.phone().trim());
        return ClientView.of(users.save(u));
    }

    private static boolean contains(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle);
    }
}
