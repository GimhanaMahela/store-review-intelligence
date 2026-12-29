<?php
/**
 * Create a read-only WooCommerce REST API key for the agent and print it.
 * The key saved in store/.store-key is kept while it still works, so running
 * setup again does not disconnect the agent. Otherwise a new key replaces it
 * (WooCommerce stores only a hash, so an old key cannot be shown again).
 */
global $wpdb;
$table = $wpdb->prefix . 'woocommerce_api_keys';
$description = 'Store Review Intelligence (read-only)';

$saved = is_readable('/store/.store-key') ? file_get_contents('/store/.store-key') : '';
if (preg_match('/^CONSUMER_KEY=(ck_\w+)$/m', $saved, $m)
    && $wpdb->get_var($wpdb->prepare("SELECT 1 FROM $table WHERE consumer_key = %s", wc_api_hash($m[1])))) {
    echo $saved;
    return;
}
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
