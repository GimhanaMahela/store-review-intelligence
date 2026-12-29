#!/usr/bin/env bash
# Set up the local WooCommerce test store on http://localhost:8088 and print a
# read-only API key for the agent. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
wp() { docker compose --progress quiet --profile store run --rm -T store-cli "$@"; }

docker compose --progress quiet --profile store up -d --wait store
until wp core version >/dev/null 2>&1; do sleep 2; done  # WordPress files copied

if ! wp core is-installed 2>/dev/null; then
  wp core install --url=http://localhost:8088 --title="Sample Outdoor Store" \
    --admin_user=admin --admin_password=admin --admin_email=admin@example.com --skip-email
fi
wp rewrite structure '/%postname%/' --quiet
if ! wp plugin is-active woocommerce 2>/dev/null; then
  wp plugin install woocommerce --activate --quiet
fi
wp option update woocommerce_coming_soon no --quiet
wp option update woocommerce_store_address "1 Sample Street" --quiet
wp eval-file /store/seed.php
echo
echo "Store:  http://localhost:8088   (admin: http://localhost:8088/wp-admin, admin / admin)"
echo "Connect the agent with these values (key shown once):"
wp eval-file /store/create-key.php | tee store/.store-key
