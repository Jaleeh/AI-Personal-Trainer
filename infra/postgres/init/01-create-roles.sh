#!/bin/sh
# Creates the local database roles. Production roles come from the infrastructure project.
set -eu

: "${APP_OWNER_PASSWORD:?APP_OWNER_PASSWORD must be set}"
: "${APP_API_PASSWORD:?APP_API_PASSWORD must be set}"

psql -v ON_ERROR_STOP=1 \
  --username "${POSTGRES_USER:-postgres}" \
  --dbname "${POSTGRES_DB:-postgres}" \
  --set owner_password="$APP_OWNER_PASSWORD" \
  --set api_password="$APP_API_PASSWORD" <<'SQL'
CREATE ROLE app_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE app_api LOGIN PASSWORD :'api_password';

ALTER SCHEMA public OWNER TO app_owner;
GRANT USAGE ON SCHEMA public TO app_api;
SQL
