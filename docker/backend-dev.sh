#!/bin/sh
# Mode développement du backend : le code de l'hôte (/backend, monté) est recopié
# dans /work (disque du conteneur, bien plus rapide pour Maven que le montage Windows),
# recompilé à chaque sauvegarde, puis Spring Boot DevTools redémarre l'application.
set -e
SRC=/backend
WORK=/work

# Scripts manuels -> migrations Flyway V1xx (même logique que backend.Dockerfile).
rm -rf /tmp/manual && mkdir -p /tmp/manual
for f in /migrations/V*__*.sql; do
  name=$(basename "$f"); n="${name%%__*}"; n="${n#V}"
  case "$n" in 1|2|8) continue ;; esac
  cp "$f" "/tmp/manual/V$((100 + n))__manual_${name#*__}"
done

# Synchronise /backend -> /work : copie les fichiers plus récents, supprime ceux
# qui n'existent plus sur l'hôte (le volume /work conserve target/ entre deux lancements).
sync_sources() {
  mkdir -p "$WORK"
  cp -u "$SRC/pom.xml" "$WORK/pom.xml"
  cp -ru "$SRC/src" "$WORK/"
  (cd "$WORK" && find src -type f) | while read -r f; do
    [ -e "$SRC/$f" ] || { rm -f "$WORK/$f"; echo "[dev] supprimé : $f"; }
  done
}

echo "[dev] Synchronisation et compilation initiale..."
touch /tmp/last-build
sync_sources
cd "$WORK"
mvn -B -q compile

# Les événements inotify ne traversent pas les montages Windows -> Linux :
# on compare donc les dates de modification toutes les 2 secondes.
(
  while true; do
    sleep 2
    changed=$(find "$SRC/src/main" "$SRC/pom.xml" -newer /tmp/last-build 2>/dev/null | head -n 1)
    if [ -n "$changed" ]; then
      touch /tmp/last-build
      echo "[dev] Modification détectée ($changed), recompilation..."
      sync_sources
      if mvn -B -q -o compile; then
        echo "[dev] Compilation OK, DevTools redémarre l'application."
      else
        echo "[dev] ÉCHEC de compilation : l'application continue avec la version précédente."
      fi
    fi
  done
) &

exec mvn -B -o spring-boot:run
