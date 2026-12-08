#!/usr/bin/env bash
# Creates a verified user in the local trainer realm, or resets its password if it exists.
# Usage: infra/keycloak/seed-user.sh [email] [password]
# Needs the Compose stack running. For local development only.
set -euo pipefail

EMAIL="${1:-testuser@email.com}"
PASSWORD="${2:-password123}"

cd "$(dirname "$0")/../.."

docker compose exec -T \
  -e SEED_EMAIL="$EMAIL" \
  -e SEED_PASSWORD="$PASSWORD" \
  keycloak bash -s <<'EOF'
set -euo pipefail
KCADM=/opt/keycloak/bin/kcadm.sh
REALM=trainer

"$KCADM" config credentials --server http://localhost:8080 --realm master \
  --user admin --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" >/dev/null

USER_ID=$("$KCADM" get users -r "$REALM" -q email="$SEED_EMAIL" -q exact=true \
  --fields id --format csv --noquotes)

if [ -z "$USER_ID" ]; then
  "$KCADM" create users -r "$REALM" -s username="$SEED_EMAIL" -s email="$SEED_EMAIL" \
    -s enabled=true -s emailVerified=true >/dev/null
fi

"$KCADM" set-password -r "$REALM" --username "$SEED_EMAIL" --new-password "$SEED_PASSWORD"
EOF

echo "Sign in at http://localhost:9080 as $EMAIL"
