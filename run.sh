#!/usr/bin/env bash
set -euo pipefail

# One-command test, package, and run script for the Student Attendance Portal (Java 21 / Maven)
# Usage:
#   ./run.sh                 # tests + packages + starts Spring Boot app on port 8080
#   ./run.sh --no-run        # tests + packages only (useful for CI)
#   SPRING_PROFILES_ACTIVE=postgres DB_URL=... DB_USERNAME=... DB_PASSWORD=... ./run.sh

NO_RUN=false
for arg in "$@"; do
  case "$arg" in
    --no-run) NO_RUN=true ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: ./run.sh [--no-run]" >&2
      exit 1
      ;;
  esac
done

command -v java >/dev/null 2>&1 || { echo "Error: Java 21 is required on PATH." >&2; exit 1; }
command -v mvn >/dev/null 2>&1 || { echo "Error: Maven 3.9+ is required on PATH." >&2; exit 1; }

echo "==> [1/3] Running JUnit 5 tests & 55,000-record timing-budget checks..."
mvn -B test

echo "==> [2/3] Packaging executable Spring Boot JAR..."
mvn -B -DskipTests package

JAR_PATH="target/student-attendance-jpa.jar"
if [[ ! -f "$JAR_PATH" ]]; then
  echo "Error: Expected packaged JAR not found at $JAR_PATH" >&2
  exit 1
fi

if [[ "$NO_RUN" == "true" ]]; then
  echo "==> Packaged cleanly at $JAR_PATH (--no-run specified)."
  exit 0
fi

echo "==> [3/3] Starting Student Attendance JPA Portal on port ${SERVER_PORT:-8080}..."
exec java -Xms256m -Xmx1024m -jar "$JAR_PATH"
