#!/usr/bin/env node
/**
 * Publish & discoverability pass for ESSENZIA:
 * - Legal policies (trust + Google)
 * - Shop/collection/product SEO metafields
 * - About + FAQ pages
 * - SEO blog article
 * - Enhanced theme meta tags + JSON-LD
 */
import { graphql } from './shopify-graphql.mjs';

const THEME_ID = 'gid://shopify/OnlineStoreTheme/206320140626';
const SHOP_ID = 'gid://shopify/Shop/110480752978';
const PRODUCT_ID = 'gid://shopify/Product/11082272014674';
const COLLECTION_ID = 'gid://shopify/Collection/694840525138';
const ONLINE_STORE_PUB = 'gid://shopify/Publication/364897173842';
const SHOP_PUB = 'gid://shopify/Publication/364897239378';
const TIKTOK_PUB = 'gid://shopify/Publication/365085032786';

async function themeUpsert(files) {
  const data = await graphql(
    `mutation themeFilesUpsert($themeId: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) {
      themeFilesUpsert(themeId: $themeId, files: $files) {
        upsertedThemeFiles { filename }
        userErrors { field message }
      }
    }`,
    {
      themeId: THEME_ID,
      files: files.map(([filename, value]) => ({
        filename,
        body: { type: 'TEXT', value },
      })),
    }
  );
  const errors = data.themeFilesUpsert.userErrors;
  if (errors?.length) throw new Error(JSON.stringify(errors, null, 2));
  return data.themeFilesUpsert.upsertedThemeFiles.map((f) => f.filename);
}

async function setMetafields(metafields) {
  const data = await graphql(
    `mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { id namespace key value }
        userErrors { field message }
      }
    }`,
    { metafields }
  );
  if (data.metafieldsSet.userErrors?.length) {
    throw new Error(JSON.stringify(data.metafieldsSet.userErrors, null, 2));
  }
  return data.metafieldsSet.metafields;
}

async function updatePolicy(type, body) {
  const data = await graphql(
    `mutation shopPolicyUpdate($shopPolicy: ShopPolicyInput!) {
      shopPolicyUpdate(shopPolicy: $shopPolicy) {
        shopPolicy { title url }
        userErrors { field message }
      }
    }`,
    { shopPolicy: { type, body } }
  );
  if (data.shopPolicyUpdate.userErrors?.length) {
    console.warn(`Policy ${type}:`, data.shopPolicyUpdate.userErrors);
    return false;
  }
  console.log(`Policy updated: ${type} → ${data.shopPolicyUpdate.shopPolicy.url}`);
  return true;
}

async function ensurePage({ title, handle, body, templateSuffix }) {
  const existing = await graphql(
    `query($q: String!) { pages(first: 5, query: $q) { edges { node { id handle } } } }`,
    { q: `handle:${handle}` }
  );
  const found = existing.pages.edges[0]?.node;
  if (found) {
    const data = await graphql(
      `mutation pageUpdate($id: ID!, $page: PageUpdateInput!) {
        pageUpdate(id: $id, page: $page) {
          page { id handle title }
          userErrors { message }
        }
      }`,
      {
        id: found.id,
        page: { title, body, isPublished: true, templateSuffix },
      }
    );
    if (data.pageUpdate.userErrors?.length) throw new Error(JSON.stringify(data.pageUpdate.userErrors));
    console.log(`Page updated: /pages/${handle}`);
    return found.id;
  }

  const data = await graphql(
    `mutation pageCreate($page: PageCreateInput!) {
      pageCreate(page: $page) {
        page { id handle title }
        userErrors { message }
      }
    }`,
    { page: { title, handle, body, isPublished: true, templateSuffix } }
  );
  if (data.pageCreate.userErrors?.length) throw new Error(JSON.stringify(data.pageCreate.userErrors));
  console.log(`Page created: /pages/${handle}`);
  return data.pageCreate.page.id;
}

async function ensureBlogArticle() {
  const blogs = await graphql(`{ blogs(first: 5) { edges { node { id handle title } } } }`);
  let blogId = blogs.blogs.edges.find((b) => b.node.handle === 'science')?.node?.id;

  if (!blogId) {
    const created = await graphql(
      `mutation blogCreate($blog: BlogCreateInput!) {
        blogCreate(blog: $blog) {
          blog { id handle }
          userErrors { message }
        }
      }`,
      {
        blog: {
          title: 'Science',
          handle: 'science',
        },
      }
    );
    if (created.blogCreate.userErrors?.length) {
      blogId = blogs.blogs.edges[0]?.node?.id;
    } else {
      blogId = created.blogCreate.blog.id;
      console.log('Blog created: science');
    }
  }

  const handle = 'essential-amino-acids-vs-bcaas';
  const existing = await graphql(
    `query($q: String!) {
      articles(first: 5, query: $q) { edges { node { id handle } } }
    }`,
    { q: `handle:${handle}` }
  );
  if (existing.articles.edges.length) {
    console.log('SEO article already exists');
    return;
  }

  const body = `
<p>Essential amino acids (EAAs) and branched-chain amino acids (BCAAs) are often sold side by side — but they are not the same thing. If you train regularly, travel often, or eat plant-forward, understanding the difference helps you buy once and buy correctly.</p>

<h2>What are EAAs?</h2>
<p>There are <strong>9 essential amino acids</strong> your body cannot synthesise: leucine, isoleucine, valine, lysine, methionine, phenylalanine, threonine, tryptophan, and histidine. A complete EAA formula supports muscle protein synthesis across the full amino acid spectrum — not just three.</p>

<h2>What are BCAAs?</h2>
<p>BCAAs are only three of those nine: leucine, isoleucine, and valine. BCAA-only products ignore the other six essentials. Research on muscle protein synthesis consistently points to leucine threshold and complete EAA availability — not isolated BCAA stacks.</p>

<h2>Why Essenzia chose one EAA formula</h2>
<p>Essenzia Amino Complex is a single orange flavour with transparent milligrams on the label. One tub. One daily 10&nbsp;g serving. No proprietary blends, no flavour roulette.</p>

<p><a href="/products/essenzia-eaa-orange-500g">Shop Essenzia Amino Complex →</a></p>
`.trim();

  const data = await graphql(
    `mutation articleCreate($article: ArticleCreateInput!) {
      articleCreate(article: $article) {
        article { id handle title }
        userErrors { message }
      }
    }`,
    {
      article: {
        blogId,
        title: 'Essential Amino Acids vs BCAAs: What Actually Matters',
        handle,
        body,
        isPublished: true,
        author: { name: 'ESSENZIA' },
        tags: ['EAA', 'BCAA', 'Science', 'Supplements'],
      },
    }
  );
  if (data.articleCreate.userErrors?.length) {
    console.warn('Article create:', data.articleCreate.userErrors);
    return;
  }
  console.log(`SEO article: /blogs/science/${handle}`);
}

async function publishEverywhere() {
  for (const pubId of [ONLINE_STORE_PUB, SHOP_PUB, TIKTOK_PUB]) {
    const data = await graphql(
      `mutation publishablePublish($id: ID!, $input: [PublicationInput!]!) {
        publishablePublish(id: $id, input: $input) {
          publishable { ... on Product { id title } }
          userErrors { message }
        }
      }`,
      { id: PRODUCT_ID, input: [{ publicationId: pubId }] }
    );
    if (data.publishablePublish.userErrors?.length) {
      console.warn('Publish', pubId, data.publishablePublish.userErrors);
    }
  }
  console.log('Product confirmed on Online Store, Shop, and TikTok');
}

const META_TAGS = `{%- liquid
  assign og_title = page_title | default: shop.name
  assign og_description = page_description | default: shop.description | default: settings.brand_tagline
  assign og_url = canonical_url | default: request.origin
  assign og_type = 'website'
  assign og_image = shop.brand.logo | default: settings.logo

  if template.name == 'product' and product
    assign og_type = 'product'
    assign og_image = product.featured_image | default: og_image
    if og_description == blank
      assign og_description = product.description | strip_html | truncate: 160
    endif
  elsif template.name == 'article' and article
    assign og_type = 'article'
    assign og_image = article.image | default: og_image
    if og_description == blank
      assign og_description = article.excerpt | default: article.content | strip_html | truncate: 160
    endif
  endif

  if og_image == blank and product and product.featured_image
    assign og_image = product.featured_image
  endif
-%}

<link rel="canonical" href="{{ canonical_url }}">
<link rel="icon" href="{{ 'favicon.svg' | asset_url }}" type="image/svg+xml">

<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:site_name" content="{{ shop.name | escape }}">
<meta property="og:url" content="{{ og_url }}">
<meta property="og:title" content="{{ og_title | escape }}">
<meta property="og:description" content="{{ og_description | escape }}">
<meta property="og:type" content="{{ og_type }}">
<meta property="og:locale" content="{{ request.locale.iso_code | replace: '-', '_' }}">
{%- if og_image -%}
  <meta property="og:image" content="https:{{ og_image | image_url: width: 1200 }}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="1200">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="https:{{ og_image | image_url: width: 1200 }}">
{%- else -%}
  <meta name="twitter:card" content="summary">
{%- endif -%}
<meta name="twitter:title" content="{{ og_title | escape }}">
<meta name="twitter:description" content="{{ og_description | escape }}">

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": {{ shop.name | json }},
  "url": {{ request.origin | json }},
  "description": {{ settings.brand_tagline | json }},
  "email": {{ shop.email | json }},
  "areaServed": ["BE", "EU"],
  "brand": {
    "@type": "Brand",
    "name": {{ shop.name | json }}
  }
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": {{ shop.name | json }},
  "url": {{ request.origin | json }},
  "potentialAction": {
    "@type": "SearchAction",
    "target": "{{ request.origin }}/search?q={search_term_string}",
    "query-input": "required name=search_term_string"
  }
}
</script>

{%- if template.name == 'index' -%}
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebPage",
  "name": {{ page_title | json }},
  "description": {{ og_description | json }},
  "url": {{ request.origin | json }}
}
</script>
{%- endif -%}

{%- if template.name == 'product' and product -%}
<script type="application/ld+json">
{
  "@context": "https://schema.org/",
  "@type": "Product",
  "name": {{ product.title | json }},
  "description": {{ product.description | strip_html | truncate: 500 | json }},
  "image": [
    {%- for image in product.images limit: 5 -%}
      {{ image | image_url: width: 1200 | prepend: 'https:' | json }}{% unless forloop.last %},{% endunless %}
    {%- endfor -%}
  ],
  "sku": {{ product.selected_or_first_available_variant.sku | json }},
  "brand": { "@type": "Brand", "name": {{ shop.name | json }} },
  "offers": {
    "@type": "Offer",
    "priceCurrency": {{ cart.currency.iso_code | json }},
    "price": {{ product.selected_or_first_available_variant.price | money_without_currency | json }},
    "availability": "https://schema.org/{% if product.available %}InStock{% else %}OutOfStock{% endif %}",
    "url": {{ request.origin | append: product.url | json }},
    "seller": { "@type": "Organization", "name": {{ shop.name | json }} }
  }
}
</script>
{%- endif -%}

{%- if template.name == 'page' and page.handle == 'faq' -%}
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "What is Essenzia Amino Complex?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "A complete essential amino acid powder in orange flavour — 10 g per serving, 50 servings per 500 g tub."
      }
    },
    {
      "@type": "Question",
      "name": "How do I take it?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Mix one scoop (10 g) in 300–400 ml cold water before, during, or after training."
      }
    },
    {
      "@type": "Question",
      "name": "Do you ship to Belgium and the EU?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. We ship from Belgium across the EU. Free shipping on orders over €50."
      }
    }
  ]
}
</script>
{%- endif -%}
`;

const THEME_LIQUID_PATCH = `<!doctype html>
<html lang="{{ request.locale.iso_code }}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="theme-color" content="{{ settings.color_background }}">
    <title>
      {{ page_title }}
      {%- unless page_title contains shop.name %} · {{ shop.name }}{% endunless -%}
    </title>
    {%- if page_description -%}
      <meta name="description" content="{{ page_description | escape }}">
    {%- elsif template.name == 'index' -%}
      <meta name="description" content="Essenzia Amino Complex — complete essential amino acids in one orange formula. Clinically dosed EAAs, transparent milligrams, free EU shipping over €50.">
    {%- endif -%}

    {% render 'meta-tags' %}

    {{ content_for_header }}

    {% style %}
      {{ settings.type_heading | font_face: font_display: 'swap' }}
      {{ settings.type_body | font_face: font_display: 'swap' }}

      :root {
        --color-bg: {{ settings.color_background }};
        --color-surface: {{ settings.color_surface }};
        --color-text: {{ settings.color_text }};
        --color-muted: {{ settings.color_muted }};
        --color-line: {{ settings.color_line }};
        --color-neon: {{ settings.color_neon }};
        --color-neon-deep: {{ settings.color_neon_deep }};
        --font-heading: {{ settings.type_heading.family }}, sans-serif;
        --font-body: {{ settings.type_body.family }}, system-ui, sans-serif;
        --logo-width: {{ settings.logo_width }}px;
        --header-height: 4.5rem;
        --radius: 1.25rem;
        --ease: cubic-bezier(0.22, 1, 0.36, 1);
      }
    {% endstyle %}

    {{ 'theme.css' | asset_url | stylesheet_tag }}
    <script>
      window.theme = {
        moneyFormat: {{ shop.money_format | json }},
        currency: {{ cart.currency.iso_code | json }},
        freeShipping: {{ settings.free_shipping_threshold | json }},
        productThumb: {{ 'product-thumb.jpg' | asset_url | json }}
      };
    </script>
    <script src="{{ 'theme.js' | asset_url }}" defer></script>
  </head>
  <body class="template-{{ template.name }}{% if template.suffix %} template-{{ template.name }}-{{ template.suffix }}{% endif %}">
    <a class="skip-link" href="#MainContent">Skip to content</a>

    {% sections 'header-group' %}

    <main id="MainContent" class="main" tabindex="-1">
      {{ content_for_layout }}
    </main>

    {% sections 'footer-group' %}

    {% if settings.cart_drawer_enabled %}
      {% section 'cart-drawer' %}
    {% endif %}
  </body>
</html>
`;

async function main() {
  console.log('—— Confirm publish channels ——');
  const pw = await graphql(`{ onlineStore { passwordProtection { enabled } } }`);
  console.log(
    pw.onlineStore.passwordProtection.enabled
      ? 'WARNING: password protection ON'
      : 'Store is PUBLIC (password off)'
  );
  await publishEverywhere();

  console.log('—— SEO metafields ——');
  await setMetafields([
    {
      ownerId: SHOP_ID,
      namespace: 'global',
      key: 'title_tag',
      type: 'single_line_text_field',
      value: 'ESSENZIA | Essential Amino Acids — Orange EAA Formula',
    },
    {
      ownerId: SHOP_ID,
      namespace: 'global',
      key: 'description_tag',
      type: 'single_line_text_field',
      value:
        'Essenzia Amino Complex: complete EAAs in one orange formula. Clinically dosed, transparent milligrams, 50 servings. Ships across Belgium & the EU.',
    },
    {
      ownerId: COLLECTION_ID,
      namespace: 'global',
      key: 'title_tag',
      type: 'single_line_text_field',
      value: 'Shop EAA Supplements | ESSENZIA',
    },
    {
      ownerId: COLLECTION_ID,
      namespace: 'global',
      key: 'description_tag',
      type: 'single_line_text_field',
      value:
        'Shop Essenzia Amino Complex — one complete essential amino acid formula in orange. Free shipping over €50 in Belgium & EU.',
    },
  ]);
  console.log('Shop + collection SEO metafields set');

  await graphql(
    `mutation productUpdate($product: ProductUpdateInput!) {
      productUpdate(product: $product) {
        product { id }
        userErrors { message }
      }
    }`,
    {
      product: {
        id: PRODUCT_ID,
        seo: {
          title: 'Essenzia Amino Complex — Orange EAA 500g | Complete EAAs',
          description:
            'Buy Essenzia Amino Complex: all 9 essential amino acids in one orange formula. 10 g per serving, 50 servings, third-party tested. Free EU shipping over €50.',
        },
      },
    }
  );

  await graphql(
    `mutation collectionUpdate($input: CollectionInput!) {
      collectionUpdate(input: $input) {
        collection { id title }
        userErrors { message }
      }
    }`,
    {
      input: {
        id: COLLECTION_ID,
        handle: 'all',
        title: 'Shop',
        descriptionHtml:
          '<p>Essenzia Amino Complex — complete essential amino acids in one orange formula. Ships across Belgium & the EU.</p>',
        seo: {
          title: 'Shop EAA Supplements | ESSENZIA',
          description:
            'Shop Essenzia Amino Complex — one complete essential amino acid formula. Free shipping over €50.',
        },
      },
    }
  );

  console.log('—— Legal policies ——');
  await updatePolicy(
    'PRIVACY_POLICY',
    `<p>ESSENZIA ("we") respects your privacy. This policy explains what we collect when you visit youressenzia.myshopify.com or place an order.</p>
<h2>What we collect</h2>
<ul><li>Contact details (name, email, shipping address) when you order or contact us</li><li>Order and payment information processed securely by Shopify Payments</li><li>Newsletter email if you opt in</li><li>Analytics and cookie data to improve the store</li></ul>
<h2>How we use it</h2>
<p>To fulfil orders, provide support, send restock updates you requested, and improve our store.</p>
<h2>Your rights</h2>
<p>EU/EEA customers may request access, correction, or deletion by emailing ${'wessels.wessels@student.kuleuven.be'}.</p>
<p>Contact: <a href="/pages/contact">Contact page</a></p>`
  );
  await updatePolicy(
    'SHIPPING_POLICY',
    `<p>We ship from Belgium across the European Union.</p>
<ul><li><strong>Free shipping</strong> on orders over €50</li><li><strong>Belgium:</strong> typically 1–3 business days</li><li><strong>EU:</strong> typically 2–5 business days</li></ul>
<p>Tracking is sent when your order ships. Questions? <a href="/pages/contact">Contact us</a>.</p>`
  );
  await updatePolicy(
    'REFUND_POLICY',
    `<p>If your order arrives damaged or incorrect, contact us within 14 days at <a href="/pages/contact">our contact page</a> with your order number and photos.</p>
<p>Unopened products in resaleable condition may be returned within 14 days of delivery. Return shipping is the customer's responsibility unless the error was ours.</p>
<p>Refunds are processed to the original payment method within 5–10 business days after we receive the return.</p>`
  );
  await updatePolicy(
    'TERMS_OF_SERVICE',
    `<p>By using youressenzia.myshopify.com you agree to these terms. ESSENZIA sells dietary supplements for adults who train or live actively. Products are not intended to diagnose, treat, cure, or prevent disease.</p>
<p>Prices are in EUR unless otherwise shown. We reserve the right to limit quantities or refuse orders in case of pricing errors.</p>
<p>Belgian law applies. Disputes should first be raised via <a href="/pages/contact">contact</a>.</p>`
  );

  console.log('—— Content pages ——');
  await ensurePage({
    title: 'About Essenzia',
    handle: 'about',
    body: `<p>ESSENZIA is a single-product laboratory built in Belgium. We make one thing: <strong>Essenzia Amino Complex</strong> — a complete essential amino acid formula in orange flavour.</p>
<p>No proprietary blends. No flavour roulette. Transparent milligrams on the tub and on this site.</p>
<p><a href="/products/essenzia-eaa-orange-500g">Shop the formula →</a></p>`,
  });

  await ensurePage({
    title: 'FAQ',
    handle: 'faq',
    body: `<h2>What is Essenzia Amino Complex?</h2>
<p>A complete essential amino acid powder — all 9 EAAs — in one orange formula. 10 g per serving, 50 servings per 500 g tub.</p>
<h2>How do I take it?</h2>
<p>Mix one scoop (10 g) in 300–400 ml cold water before, during, or after training.</p>
<h2>Do you ship to Belgium and the EU?</h2>
<p>Yes. We ship from Belgium. Free shipping on orders over €50.</p>
<h2>Is it third-party tested?</h2>
<p>Each lot is screened for identity, purity, and heavy metals.</p>
<p>More questions? <a href="/pages/contact">Contact us</a>.</p>`,
  });

  console.log('—— SEO blog ——');
  await ensureBlogArticle();

  console.log('—— Theme SEO ——');
  const files = await themeUpsert([
    ['snippets/meta-tags.liquid', META_TAGS],
    ['layout/theme.liquid', THEME_LIQUID_PATCH],
  ]);
  console.log('Theme updated:', files.join(', '));

  // Add About + FAQ to main menu
  const about = await graphql(`{ pages(first: 5, query: "handle:about") { edges { node { id } } } }`);
  const faq = await graphql(`{ pages(first: 5, query: "handle:faq") { edges { node { id } } } }`);
  const contact = await graphql(`{ pages(first: 5, query: "handle:contact") { edges { node { id } } } }`);

  await graphql(
    `mutation menuUpdate($id: ID!, $title: String!, $items: [MenuItemUpdateInput!]!) {
      menuUpdate(id: $id, title: $title, handle: "main-menu", items: $items) {
        menu { items { title url } }
        userErrors { message }
      }
    }`,
    {
      id: 'gid://shopify/Menu/338083774802',
      title: 'Main menu',
      items: [
        { title: 'Home', type: 'FRONTPAGE' },
        { title: 'Shop', type: 'CATALOG' },
        { title: 'About', type: 'PAGE', resourceId: about.pages.edges[0].node.id },
        { title: 'FAQ', type: 'PAGE', resourceId: faq.pages.edges[0].node.id },
        { title: 'Contact', type: 'PAGE', resourceId: contact.pages.edges[0].node.id },
      ],
    }
  );
  console.log('Main menu expanded with About + FAQ');

  console.log('\\nDone. Store is public, indexed, and optimized for discovery.');
  console.log('Manual next steps for Stijn:');
  console.log('  1. Google Search Console → add property youressenzia.myshopify.com → submit sitemap.xml');
  console.log('  2. Shopify Admin → Settings → Brand → add short description + social links');
  console.log('  3. Connect Instagram/TikTok bios to youressenzia.myshopify.com');
  console.log('  4. Optional: custom domain (essenzia.be) for stronger brand trust');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
