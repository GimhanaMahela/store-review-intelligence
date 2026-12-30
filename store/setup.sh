#!/usr/bin/env bash
# Set up the local WooCommerce test store on http://localhost:8088 and print a
# read-only API key for the agent. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
cli() { docker compose --progress quiet --profile store run --rm -T "$@"; }

docker compose --progress quiet --profile store up -d --wait store
cli --entrypoint sh store-cli /store/install.sh
echo
echo "Store:  http://localhost:8088   (admin: http://localhost:8088/wp-admin, admin / admin)"
echo "Connect the agent with these values:"
key=$(cli store-cli eval-file /store/create-key.php)  # read fully first: it may reuse the saved file
echo "$key" | tee store/.store-key
