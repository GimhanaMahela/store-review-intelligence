<?php
/**
 * Create a read-only WooCommerce REST API key for the agent and print it.
 * WooCommerce stores only a hash of the consumer key, so an old key cannot be
 * shown again: any earlier key with this description is replaced.
 */
global $wpdb;
$table = $wpdb->prefix . 'woocommerce_api_keys';
$description = 'Store Review Intelligence (read-only)';
$wpdb->delete($table, ['description' => $description]);

$key = 'ck_' . wc_rand_hash();
$secret = 'cs_' . wc_rand_hash();
$wpdb->insert($table, [
    'user_id' => 1,
    'description' => $description,
    'permissions' => 'read',
    'consumer_key' => wc_api_hash($key),
    'consumer_secret' => $secret,
    'truncated_key' => substr($key, -7),
]);
echo "STORE_URL=http://localhost:8088\nCONSUMER_KEY=$key\nCONSUMER_SECRET=$secret\n";
