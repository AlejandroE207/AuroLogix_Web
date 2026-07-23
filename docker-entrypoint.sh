#!/bin/sh
set -e

# Renders /usr/share/nginx/html/assets/env.js from the template baked into the image,
# substituting the API_URL environment variable given to `docker run` / compose.
# This lets you point the same image at a different backend (localhost, LAN IP, prod)
# without rebuilding.

TEMPLATE="/usr/share/nginx/html/assets/env.template.js"
OUTPUT="/usr/share/nginx/html/assets/env.js"

if [ -f "$TEMPLATE" ]; then
  # API_URL="${API_URL:-http://127.0.0.1:8000}" envsubst '${API_URL}' < "$TEMPLATE" > "$OUTPUT"
  API_URL="${API_URL:-http://192.168.100.251:8000}" envsubst '${API_URL}' < "$TEMPLATE" > "$OUTPUT"
  echo "aurologix-env: apiUrl set to ${API_URL}"
else
  echo "aurologix-env: WARNING - $TEMPLATE not found, skipping env injection"
fi
