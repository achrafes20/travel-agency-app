# syntax=docker/dockerfile:1
# Image Backend Atlas Voyage (contexte de build : racine du dépôt).

# ---- Étape 1 : compilation Maven ----
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY backend/pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline
COPY backend/src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -q -DskipTests package \
    && cp target/*.jar /build/app.jar

# ---- Étape 2 : scripts SQL manuels convertis en migrations Flyway ----
# La chaîne Flyway du projet s'arrête à V9 ; les évolutions suivantes sont livrées
# sous forme de scripts manuels (scripts/migrations). Pour qu'une base Docker vide
# démarre avec ddl-auto=validate, ils sont renumérotés V1xx et exécutés par Flyway
# juste après V9. V1, V2 et V8 sont identiques aux migrations Flyway et sont ignorés.
FROM alpine:3.20 AS manual-migrations
COPY scripts/migrations /src
RUN mkdir /out && cd /src && for f in V*__*.sql; do \
      n="${f%%__*}"; n="${n#V}"; \
      case "$n" in 1|2|8) continue ;; esac; \
      cp "$f" "/out/V$((100 + n))__manual_${f#*__}"; \
    done && ls /out

# ---- Étape 3 : exécution ----
FROM eclipse-temurin:21-jre
RUN useradd --system --create-home atlas && mkdir -p /app/uploads && chown atlas /app/uploads
WORKDIR /app
COPY --from=build /build/app.jar app.jar
COPY --from=manual-migrations /out /app/db/manual
USER atlas
EXPOSE 8080
ENV SPRING_FLYWAY_LOCATIONS=classpath:db/migration,filesystem:/app/db/manual \
    UPLOAD_ROOT=/app/uploads \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
