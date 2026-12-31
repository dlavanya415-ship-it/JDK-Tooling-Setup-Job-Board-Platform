#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

if ! command -v java >/dev/null 2>&1; then
  echo "Error: JDK 21 'java' executable was not found on PATH." >&2
  echo "Install Eclipse Temurin JDK 21 and re-run ./run.sh." >&2
  exit 1
fi

if ! command -v mvn >/dev/null 2>&1; then
  echo "Error: Apache Maven 'mvn' executable was not found on PATH." >&2
  echo "Install Maven 3.9+ and re-run ./run.sh." >&2
  exit 1
fi

JAVA_MAJOR="$(java -version 2>&1 | awk -F '"' '/version/ {print $2}' | awk -F '.' '{print $1}')"
if [[ -z "$JAVA_MAJOR" || "$JAVA_MAJOR" -lt 21 ]]; then
  echo "Error: JDK 21 or newer is required (detected major version: ${JAVA_MAJOR:-unknown})." >&2
  exit 1
fi

echo "[1/3] Running JUnit 5 test suite (including 85,000-record timing budgets)..."
mvn -B -ntp test

echo "[2/3] Building shaded executable JAR..."
mvn -B -ntp package -DskipTests

echo "[3/3] Running JobBoardApp CLI..."
exec java -jar target/job-board-platform-1.0.0.jar "$@"
