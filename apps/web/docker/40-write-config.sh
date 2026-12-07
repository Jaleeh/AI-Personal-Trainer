#!/bin/sh
# Writes the browser's runtime settings, so one image serves every environment.
set -eu

CONFIG_FILE=/usr/share/nginx/html/config.json

require() {
  name=$1
  value=$2

  if [ -z "$value" ]; then
    echo "40-write-config.sh: $name must be set" >&2
    exit 1
  fi

  case $value in
    *[[:cntrl:]]*)
      echo "40-write-config.sh: $name must not contain control characters" >&2
      exit 1
      ;;
  esac
}

to_json_string() {
  printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')"
}

require OIDC_ISSUER_URL "${OIDC_ISSUER_URL:-}"
require OIDC_CLIENT_ID "${OIDC_CLIENT_ID:-}"

printf '{"oidcIssuerUrl":%s,"oidcClientId":%s}\n' \
  "$(to_json_string "$OIDC_ISSUER_URL")" \
  "$(to_json_string "$OIDC_CLIENT_ID")" > "$CONFIG_FILE"
