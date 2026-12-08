#!/bin/sh
# Writes the browser's runtime settings and the CSP that allows the issuer, so one image serves every environment.
set -eu

CONFIG_FILE=/usr/share/nginx/html/config.json
CSP_FILE=/etc/nginx/snippets/csp.conf

fail() {
  echo "40-write-config.sh: $1" >&2
  exit 1
}

require() {
  name=$1
  value=$2

  if [ -z "$value" ]; then
    fail "$name must be set"
  fi

  case $value in
    *[[:cntrl:]]*) fail "$name must not contain control characters" ;;
  esac
}

to_json_string() {
  printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')"
}

# Only scheme, host and port can pass, so nothing in the origin can break out of the nginx directive.
to_origin() {
  printf '%s' "$1" | sed -n -E 's#^(https?://[A-Za-z0-9.-]+(:[0-9]+)?)(/.*)?$#\1#p'
}

require OIDC_ISSUER_URL "${OIDC_ISSUER_URL:-}"
require OIDC_CLIENT_ID "${OIDC_CLIENT_ID:-}"

issuer_origin=$(to_origin "$OIDC_ISSUER_URL")
if [ -z "$issuer_origin" ]; then
  fail "OIDC_ISSUER_URL must be an http or https URL"
fi

printf '{"oidcIssuerUrl":%s,"oidcClientId":%s}\n' \
  "$(to_json_string "$OIDC_ISSUER_URL")" \
  "$(to_json_string "$OIDC_CLIENT_ID")" > "$CONFIG_FILE"

printf '%s\n' "add_header Content-Security-Policy \"default-src 'self'; connect-src 'self' $issuer_origin; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\" always;" > "$CSP_FILE"
