<?php
/**
 * Load the sample products and reviews into the local WooCommerce store.
 * Safe to run again: products are matched by SKU, reviews by a meta key.
 * Run: docker compose --profile store run --rm store-cli eval-file /store/seed.php
 */

$rows = array_map('json_decode', array_filter(file('/data/sample_reviews.jsonl', FILE_IGNORE_NEW_LINES)));
$prices = ['101' => '24.00', '102' => '59.00', '103' => '29.00', '104' => '89.00'];
$products = [];
$added = 0;

foreach ($rows as $r) {
    $sku = 'sri-' . $r->product_id;
    if (!isset($products[$sku])) {
        $id = wc_get_product_id_by_sku($sku);
        if (!$id) {
            $p = new WC_Product_Simple();
            $p->set_name($r->product_name);
            $p->set_sku($sku);
            $p->set_regular_price($prices[$r->product_id] ?? '19.00');
            $p->set_status('publish');
            $p->set_reviews_allowed(true);
            $id = $p->save();
        }
        $products[$sku] = $id;
    }
    $post_id = $products[$sku];

    $exists = get_comments(['meta_key' => 'sri_external_id', 'meta_value' => $r->external_id, 'count' => true]);
    if ($exists) {
        continue;
    }
    $date_gmt = gmdate('Y-m-d H:i:s', strtotime($r->reviewed_at));
    $comment_id = wp_insert_comment([
        'comment_post_ID' => $post_id,
        'comment_author' => 'Sample Customer',
        'comment_author_email' => $r->reviewer_email,
        'comment_content' => $r->text,
        'comment_type' => 'review',
        'comment_approved' => 1,
        'comment_date' => get_date_from_gmt($date_gmt),
        'comment_date_gmt' => $date_gmt,
    ]);
    add_comment_meta($comment_id, 'rating', (int) $r->rating);
    add_comment_meta($comment_id, 'verified', 0);
    add_comment_meta($comment_id, 'sri_external_id', $r->external_id);
    $added++;
}

foreach ($products as $id) {
    WC_Comments::clear_transients($id);
}
WP_CLI::success(sprintf('%d products, %d new reviews (%d in file).', count($products), $added, count($rows)));
