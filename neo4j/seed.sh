#!/bin/sh
set -eu

case "${NEO4J_USERNAME:-neo4j}" in
  *[!A-Za-z0-9_]*|"") echo "NEO4J_USERNAME contains unsupported characters." >&2; exit 1 ;;
esac

if [ -z "${NEO4J_PASSWORD:-}" ]; then
  echo "NEO4J_PASSWORD is required." >&2
  exit 1
fi

escaped_password=$(printf '%s' "$NEO4J_PASSWORD" | sed "s/'/\\\\'/g")
cypher-shell \
  -a bolt://neo4j:7687 \
  -u neo4j \
  -p "$NEO4J_PASSWORD" \
  "CREATE USER ${NEO4J_USERNAME} IF NOT EXISTS SET PASSWORD '${escaped_password}' CHANGE NOT REQUIRED"
cypher-shell \
  -a bolt://neo4j:7687 \
  -u neo4j \
  -p "$NEO4J_PASSWORD" \
  -f /seed.cypher
