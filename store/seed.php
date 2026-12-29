<?php
/**
 * Load the sample products (store/catalog.json, store/images) and reviews into the local WooCommerce store.
 * Safe to run again: products are matched by SKU, reviews by a meta key.
 * Run: docker compose --profile store run --rm store-cli eval-file /store/seed.php
 */

$rows = array_map('json_decode', array_filter(file('/data/sample_reviews.jsonl', FILE_IGNORE_NEW_LINES)));
$catalog = json_decode(file_get_contents('/store/catalog.json'), true);
$products = [];
$added = 0;

/** Add an image from store/images to the media library once; replace it if the file changed. */
function sri_image(string $name, string $alt): int
{
    $file = "/store/images/$name.jpg";
    $hash = md5_file($file);
    $found = get_posts(['post_type' => 'attachment', 'post_status' => 'any', 'numberposts' => 1, 'meta_key' => 'sri_image', 'meta_value' => $name]);
    if ($found) {
        if (get_post_meta($found[0]->ID, 'sri_image_hash', true) === $hash) {
            update_post_meta($found[0]->ID, '_wp_attachment_image_alt', $alt);
            return $found[0]->ID;
        }
        wp_delete_attachment($found[0]->ID, true);
    }
    require_once ABSPATH . 'wp-admin/includes/image.php';
    $upload = wp_upload_bits("$name.jpg", null, file_get_contents($file));
    if ($upload['error']) {
        WP_CLI::error("Image $name: " . $upload['error']);
    }
    $id = wp_insert_attachment(['post_title' => $alt, 'post_mime_type' => 'image/jpeg', 'post_status' => 'inherit'], $upload['file']);
    wp_update_attachment_metadata($id, wp_generate_attachment_metadata($id, $upload['file']));
    update_post_meta($id, '_wp_attachment_image_alt', $alt);
    update_post_meta($id, 'sri_image', $name);
    update_post_meta($id, 'sri_image_hash', $hash);
    return $id;
}

function sri_attribute(string $name, array $options, bool $variation, int $position): WC_Product_Attribute
{
    $a = new WC_Product_Attribute();
    $a->set_name($name);
    $a->set_options($options);
    $a->set_position($position);
    $a->set_visible(true);
    $a->set_variation($variation);
    return $a;
}

// Products keep their id (matched by SKU), so reviews already synced to the agent stay linked.
foreach ($catalog as $c) {
    $vary = $c['vary_by'] ?? [];
    $id = wc_get_product_id_by_sku($c['sku']);
    if ($id) {
        wp_set_object_terms($id, $vary ? 'variable' : 'simple', 'product_type');
        clean_post_cache($id);
        WC_Cache_Helper::invalidate_cache_group('product_' . $id);
    }
    $p = $vary ? new WC_Product_Variable($id) : new WC_Product_Simple($id);
    $p->set_name($c['name']);
    $p->set_sku($c['sku']);
    $p->set_short_description($c['short']);
    $p->set_description($c['description']);
    $p->set_weight($c['weight']);
    if (isset($c['size'])) {
        [$l, $w, $h] = $c['size'];
        $p->set_length($l);
        $p->set_width($w);
        $p->set_height($h);
    }
    $p->set_featured($c['featured'] ?? false);
    $p->set_status('publish');
    $p->set_reviews_allowed(true);
    if (!$vary) {
        $p->set_regular_price($c['price']);
    }

    $term = term_exists($c['category'], 'product_cat') ?: wp_insert_term($c['category'], 'product_cat');
    $p->set_category_ids([(int) $term['term_id']]);

    $images = [];
    foreach ($c['images'] as [$name, $alt]) {
        $images[$name] = sri_image($name, $alt);
    }
    $ids = array_values($images);
    $p->set_image_id($ids[0]);
    $p->set_gallery_image_ids(array_slice($ids, 1));

    $attributes = [];
    foreach ($c['attributes'] ?? [] as $name => $options) {
        $attributes[] = sri_attribute($name, $options, in_array($name, $vary, true), count($attributes));
    }
    foreach ($c['info'] ?? [] as $name => $options) {
        $attributes[] = sri_attribute($name, $options, false, count($attributes));
    }
    $p->set_attributes($attributes);
    $id = $p->save();

    // One variation for each combination, for example Blue + M.
    $combos = $vary ? [[]] : [];
    foreach ($vary as $name) {
        $next = [];
        foreach ($combos as $combo) {
            foreach ($c['attributes'][$name] as $value) {
                $next[] = $combo + [$name => $value];
            }
        }
        $combos = $next;
    }
    foreach ($combos as $combo) {
        $sku = $c['sku'] . '-' . strtolower(implode('-', $combo));
        $v = new WC_Product_Variation(wc_get_product_id_by_sku($sku));
        $v->set_parent_id($id);
        $v->set_sku($sku);
        $v->set_regular_price($c['price']);
        $v->set_attributes(array_combine(array_map('sanitize_title', array_keys($combo)), array_values($combo)));
        foreach ($combo as $value) {
            if (isset($c['variation_images'][$value])) {
                $v->set_image_id($images[$c['variation_images'][$value]]);
            }
        }
        $v->save();
    }
    if ($vary) {
        WC_Product_Variable::sync($id);
    }
    $products[$c['sku']] = $id;
}

foreach ($rows as $r) {
    $sku = 'sri-' . $r->product_id;
    if (!isset($products[$sku])) {
        WP_CLI::error("Product $sku is in the reviews but not in store/catalog.json.");
    }
    $post_id = $products[$sku];

    // WooCommerce hides reviews from get_comments() unless the type is given.
    $exists = get_comments(['type' => 'review', 'status' => 'all', 'meta_key' => 'sri_external_id', 'meta_value' => $r->external_id, 'count' => true]);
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
