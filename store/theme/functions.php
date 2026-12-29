<?php
/** Sample Outdoor: theme setup and the home page sections. */

add_action('after_setup_theme', function () {
    add_theme_support('woocommerce');
    add_theme_support('wc-product-gallery-zoom');
    add_theme_support('wc-product-gallery-lightbox');
    add_theme_support('wc-product-gallery-slider');
});

add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style('sample-outdoor', get_stylesheet_uri(), [], (string) filemtime(__DIR__ . '/style.css'));
});

/** Home page: hero, all products, and a closer look at the bottle. Text and prices come from the catalogue. */
function sample_outdoor_home(): string
{
    if (!function_exists('wc_get_products')) {
        return '';
    }
    $products = wc_get_products(['status' => 'publish', 'limit' => 8, 'orderby' => 'ID', 'order' => 'DESC']);
    $hero = current(wc_get_products(['status' => 'publish', 'featured' => true, 'limit' => 1])) ?: ($products[0] ?? null);
    if (!$hero) {
        return '';
    }
    $bottle = wc_get_product(wc_get_product_id_by_sku('sri-103'));
    ob_start(); ?>
    <section class="so-hero">
        <div class="so-hero-copy">
            <h1>Gear for the way to work, and the way out of town</h1>
            <p><?php echo esc_html(wp_strip_all_tags($hero->get_short_description())); ?></p>
            <a class="so-btn" href="<?php echo esc_url($hero->get_permalink()); ?>">See the <?php echo esc_html($hero->get_name()); ?></a>
        </div>
        <?php echo $hero->get_image('full', ['loading' => 'eager']); // phpcs:ignore -- built by WooCommerce ?>
    </section>
    <h2 class="so-heading">All products</h2>
    <ul class="so-grid">
        <?php foreach ($products as $p) : ?>
            <li>
                <a class="so-card" href="<?php echo esc_url($p->get_permalink()); ?>">
                    <?php echo $p->get_image('large'); // phpcs:ignore ?>
                    <span class="so-name"><?php echo esc_html($p->get_name()); ?></span>
                    <span class="so-meta">
                        <b><?php echo wp_kses_post(wc_price($p->get_price())); ?></b>
                        <?php if ($p->get_review_count()) : ?>
                            <span><?php echo esc_html(sprintf('%s out of 5 (%d reviews)', number_format((float) $p->get_average_rating(), 1), $p->get_review_count())); ?></span>
                        <?php endif; ?>
                    </span>
                </a>
            </li>
        <?php endforeach; ?>
    </ul>
    <?php if ($bottle && ($gallery = $bottle->get_gallery_image_ids())) : ?>
        <section class="so-split">
            <?php echo wp_get_attachment_image(end($gallery), 'large'); // phpcs:ignore ?>
            <div>
                <h2>Two walls of steel, and nothing in between</h2>
                <p><?php echo esc_html(wp_strip_all_tags($bottle->get_short_description())); ?></p>
                <a class="so-btn" href="<?php echo esc_url($bottle->get_permalink()); ?>">See the bottle</a>
            </div>
        </section>
    <?php endif;
    return ob_get_clean();
}

// A block, not a shortcode: WordPress adds stray <p> tags to shortcode output.
add_action('init', function () {
    register_block_type('sample-outdoor/home', ['render_callback' => 'sample_outdoor_home']);
});
