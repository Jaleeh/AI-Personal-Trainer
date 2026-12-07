#!/bin/sh
# Creates a local certificate authority and a Keycloak server certificate signed by it.
# The CA key is thrown away after signing, so nothing that reads the volume can sign more certificates.
set -eu

CERTS_DIR=/certs
CA_DIR="$CERTS_DIR/ca"
SERVER_DIR="$CERTS_DIR/server"
# Keycloak and app-api's node user both run as uid 1000.
OWNER_UID=1000
OWNER_GID=0
DAYS=825

if [ -f "$CA_DIR/ca.crt" ] && [ -f "$SERVER_DIR/tls.crt" ] && [ -f "$SERVER_DIR/tls.key" ]; then
  echo "Certificates already exist"
  exit 0
fi

WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT

openssl req -quiet -x509 -newkey rsa:2048 -nodes -days "$DAYS" \
  -subj "/CN=Trainer local CA" \
  -keyout "$WORK_DIR/ca.key" -out "$WORK_DIR/ca.crt"

openssl req -quiet -newkey rsa:2048 -nodes \
  -subj "/CN=keycloak" \
  -keyout "$WORK_DIR/tls.key" -out "$WORK_DIR/tls.csr"

printf 'subjectAltName=DNS:keycloak,DNS:localhost\nextendedKeyUsage=serverAuth\n' > "$WORK_DIR/ext.cnf"

openssl x509 -req -days "$DAYS" -in "$WORK_DIR/tls.csr" \
  -CA "$WORK_DIR/ca.crt" -CAkey "$WORK_DIR/ca.key" -CAcreateserial \
  -extfile "$WORK_DIR/ext.cnf" -out "$WORK_DIR/tls.crt"

mkdir -p "$CA_DIR" "$SERVER_DIR"
install -m 0644 -o "$OWNER_UID" -g "$OWNER_GID" "$WORK_DIR/ca.crt" "$CA_DIR/ca.crt"
install -m 0644 -o "$OWNER_UID" -g "$OWNER_GID" "$WORK_DIR/tls.crt" "$SERVER_DIR/tls.crt"
install -m 0600 -o "$OWNER_UID" -g "$OWNER_GID" "$WORK_DIR/tls.key" "$SERVER_DIR/tls.key"
chown "$OWNER_UID:$OWNER_GID" "$CA_DIR" "$SERVER_DIR"

echo "Certificates created"
