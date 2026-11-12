package com.agence.voyage.entity;

import jakarta.persistence.EntityManagerFactory;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@EnabledIfSystemProperty(named = "mariadb.validate", matches = "true")
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:mysql://localhost:3306/travel_agency_v16_validate_tmp?useSSL=false&serverTimezone=UTC",
    "spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver",
    "spring.datasource.username=root",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=false",
    "app.seed.enabled=false",
    "booking.jobs.enabled=false",
    "app.scheduling.enabled=false"
})
class MariaDbSchemaValidationTest {

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Test
    @DisplayName("Valide le schéma réel MariaDB avec Hibernate ddl-auto=validate sur la base V16")
    void testMariaDbRealSchemaValidation() {
        assertNotNull(entityManagerFactory, "EntityManagerFactory doit être instancié");
        assertTrue(entityManagerFactory.isOpen(), "Le schéma MariaDB doit être 100% conforme au mapping JPA en mode validate");
    }
}

