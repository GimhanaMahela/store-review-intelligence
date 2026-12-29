#!/bin/sh
# Runs inside the store-cli container (called by setup.sh). Safe to run again.
set -eu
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
wp option update blogdescription "Everyday gear for the city and the trail" --quiet
wp theme activate sample-outdoor --quiet
# Cash on delivery lets you try the checkout without a payment provider.
wp option update woocommerce_cod_settings --format=json --quiet \
  '{"enabled":"yes","title":"Test payment","description":"Demo store: no money is taken and nothing is shipped.","instructions":"","enable_for_methods":[],"enable_for_virtual":"yes"}'
# WordPress's own placeholder post and page.
for slug in hello-world sample-page; do
  id=$(wp post list --post_type=post,page --name="$slug" --post_status=publish --field=ID)
  if [ -n "$id" ]; then wp post delete "$id" --quiet; fi
done
wp option update woocommerce_store_address "1 Sample Street" --quiet
wp eval-file /store/seed.php
wp rewrite flush --quiet
