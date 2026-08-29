#!/usr/bin/env node
/**
 * Apply Essenzia store polish: theme, product, menus, pages, cleanup.
 */
import { graphql } from './shopify-graphql.mjs';

const THEME_ID = 'gid://shopify/OnlineStoreTheme/206320140626';
const PRODUCT_ID = 'gid://shopify/Product/11082272014674';
const CONTACT_PAGE_ID = 'gid://shopify/Page/177945903442';
const MAIN_MENU_ID = 'gid://shopify/Menu/338083774802';
const FOOTER_MENU_ID = 'gid://shopify/Menu/338083807570';
const HIJ_COLLECTION_ID = 'gid://shopify/Collection/694857105746';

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
  console.log(
    'Theme upserted:',
    data.themeFilesUpsert.upsertedThemeFiles.map((f) => f.filename).join(', ')
  );
}

const MAIN_PRODUCT = `<section class="section main-product" {{ section.shopify_attributes }}>
  <div class="container product-layout">
    <div class="product-layout__media">
      {% render 'product-media', product: product, loading: 'eager', enable_gallery: true %}
    </div>
    <div class="product-info" data-reveal>
      <p class="eyebrow">{{ shop.name }}</p>
      <h1>{{ product.title }}</h1>
      <p class="lead product-info__lead">
        {%- if product.metafields.custom.short_description != blank -%}
          {{ product.metafields.custom.short_description }}
        {%- else -%}
          Complete essential amino acids in one orange formula. 10&nbsp;g per serving · 50 servings · No proprietary blends.
        {%- endif -%}
      </p>
      {% render 'product-form', product: product %}
      <dl class="spec-list">
        <div><dt>Flavor</dt><dd>Orange</dd></div>
        <div><dt>Servings</dt><dd>50</dd></div>
        <div><dt>EAAs / serving</dt><dd>10 g</dd></div>
        <div><dt>Format</dt><dd>Powder</dd></div>
      </dl>
      {%- if product.description != blank -%}
        <details class="product-details" open>
          <summary>About this formula</summary>
          <div class="rte">{{ product.description }}</div>
        </details>
      {%- endif -%}
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Product",
  "settings": []
}
{% endschema %}
`;

const HERO = `{%- assign featured = collections.all.products.first -%}
<section class="hero" data-reveal {{ section.shopify_attributes }}>
  <div class="hero__grid container">
    <div class="hero__copy">
      {%- if section.settings.eyebrow != blank -%}
        <p class="eyebrow">{{ section.settings.eyebrow }}</p>
      {%- endif -%}
      <h1 class="display">{{ section.settings.heading }}</h1>
      <p class="lead">{{ section.settings.subheading }}</p>
      <div class="hero__actions">
        <a class="btn btn-primary" href="{% if featured %}{{ featured.url }}{% else %}{{ routes.all_products_collection_url }}{% endif %}">
          {{ section.settings.primary_label }}
        </a>
        <a class="btn btn-ghost" href="#science">{{ section.settings.secondary_label }}</a>
      </div>
      <ul class="hero__stats">
        <li><strong>9</strong><span>essential aminos</span></li>
        <li><strong>1</strong><span>flavor · Orange</span></li>
        <li><strong>0</strong><span>proprietary blends</span></li>
      </ul>
    </div>
    <div class="hero__visual">
      <div class="orb" aria-hidden="true"></div>
      {% render 'product-media', product: featured, loading: 'eager' %}
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Hero",
  "tag": "div",
  "settings": [
    { "type": "text", "id": "eyebrow", "label": "Eyebrow", "default": "Single-product laboratory" },
    { "type": "text", "id": "heading", "label": "Heading", "default": "Essenzia Amino Complex" },
    { "type": "textarea", "id": "subheading", "label": "Subheading", "default": "Essential amino acids in one daily 10 g serving. Orange flavor. 500 g." },
    { "type": "text", "id": "primary_label", "label": "Primary button", "default": "Shop the formula" },
    { "type": "text", "id": "secondary_label", "label": "Secondary button", "default": "The science" }
  ],
  "presets": [{ "name": "Hero" }]
}
{% endschema %}
`;

const INGREDIENTS = `<section class="section ingredients" id="ingredients" {{ section.shopify_attributes }}>
  <div class="container ingredients__grid">
    <header class="section-head" data-reveal>
      <p class="eyebrow">{{ section.settings.eyebrow }}</p>
      <h2>{{ section.settings.heading }}</h2>
      <p class="lead">{{ section.settings.body }}</p>
    </header>

    <ol class="amino-list">
      {%- assign default_aminos = "L-Leucine|1.19 g,L-Valine|994 mg,L-Isoleucine|889 mg,L-Lysine|857 mg,L-Phenylalanine|773 mg,L-Threonine|666 mg,L-Histidine|420 mg,L-Methionine|419 mg,L-Tryptophan|220 mg" | split: "," -%}
      {%- if section.blocks.size > 0 -%}
        {%- for block in section.blocks -%}
          <li data-reveal {{ block.shopify_attributes }}>
            <span>{{ block.settings.name }}</span>
            <strong>{{ block.settings.dose }}</strong>
          </li>
        {%- endfor -%}
      {%- else -%}
        {%- for item in default_aminos -%}
          {%- assign parts = item | split: "|" -%}
          <li data-reveal>
            <span>{{ parts[0] }}</span>
            <strong>{{ parts[1] }}</strong>
          </li>
        {%- endfor -%}
      {%- endif -%}
    </ol>
  </div>
</section>

{% schema %}
{
  "name": "Ingredients",
  "settings": [
    { "type": "text", "id": "eyebrow", "label": "Eyebrow", "default": "The formula" },
    { "type": "text", "id": "heading", "label": "Heading", "default": "The formula on the tub." },
    { "type": "textarea", "id": "body", "label": "Body", "default": "Same milligrams as the label. Mix 10 g in 350 ml of water. 50 servings per 500 g tub. Orange flavor." }
  ],
  "blocks": [
    {
      "type": "amino",
      "name": "Amino acid",
      "settings": [
        { "type": "text", "id": "name", "label": "Name", "default": "L-Leucine" },
        { "type": "text", "id": "dose", "label": "Dose", "default": "2,500 mg" }
      ]
    }
  ],
  "presets": [{ "name": "Ingredients" }]
}
{% endschema %}
`;

const CONTACT_FORM = `<section class="section contact-section" {{ section.shopify_attributes }}>
  <div class="container contact-grid">
    <header class="section-head" data-reveal>
      <p class="eyebrow">{{ section.settings.eyebrow }}</p>
      <h1>{{ page.title }}</h1>
      <p class="lead">{{ section.settings.intro }}</p>
      <ul class="contact-meta">
        <li>
          <span>Email</span>
          <a href="mailto:{{ shop.email }}">{{ shop.email }}</a>
        </li>
        <li>
          <span>Based in</span>
          <strong>Belgium · EU shipping</strong>
        </li>
        <li>
          <span>Response</span>
          <strong>Within 1–2 business days</strong>
        </li>
      </ul>
    </header>

    <div class="contact-card" data-reveal>
      {% form 'contact', class: 'contact-form' %}
        {%- if form.posted_successfully? -%}
          <p class="form-success" role="status">Thanks — your message is on its way. We’ll reply soon.</p>
        {%- endif -%}
        {%- if form.errors -%}
          <div class="form-errors" role="alert">{{ form.errors | default_errors }}</div>
        {%- endif -%}

        <label for="ContactName">Name</label>
        <input id="ContactName" type="text" name="contact[name]" value="{{ form.name }}" required autocomplete="name">

        <label for="ContactEmail">Email</label>
        <input id="ContactEmail" type="email" name="contact[email]" value="{{ form.email }}" required autocomplete="email">

        <label for="ContactMessage">Message</label>
        <textarea id="ContactMessage" name="contact[body]" rows="6" required>{{ form.body }}</textarea>

        <button class="btn btn-primary btn-block" type="submit">Send message</button>
      {% endform %}
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Contact",
  "settings": [
    { "type": "text", "id": "eyebrow", "label": "Eyebrow", "default": "Support" },
    {
      "type": "textarea",
      "id": "intro",
      "label": "Intro",
      "default": "Questions about the formula, an order, or shipping? Write us — we read every message."
    }
  ]
}
{% endschema %}
`;

const PAGE_CONTACT_JSON = `{
  "sections": {
    "main": {
      "type": "contact-form",
      "settings": {
        "eyebrow": "Support",
        "intro": "Questions about the formula, an order, or shipping? Write us — we read every message."
      }
    }
  },
  "order": ["main"]
}
`;

const INDEX_JSON = `{
  "sections": {
    "hero": {
      "type": "hero",
      "settings": {
        "eyebrow": "Single-product laboratory",
        "heading": "Essenzia Amino Complex",
        "subheading": "Essential amino acids in one daily 10 g serving. Orange flavor. 500 g.",
        "primary_label": "Shop the formula",
        "secondary_label": "The science"
      }
    },
    "benefits": {
      "type": "benefits",
      "blocks": {
        "b1": {
          "type": "benefit",
          "settings": {
            "title": "Clinically dosed EAAs",
            "text": "A full essential amino acid profile — not a watered-down BCAA blend."
          }
        },
        "b2": {
          "type": "benefit",
          "settings": {
            "title": "One flavor. Zero noise.",
            "text": "Orange only. No rainbow SKUs, no fillers, no decision fatigue."
          }
        },
        "b3": {
          "type": "benefit",
          "settings": {
            "title": "Third-party tested",
            "text": "Each lot is screened for identity, purity, and heavy metals."
          }
        },
        "b4": {
          "type": "benefit",
          "settings": {
            "title": "Daily ritual",
            "text": "Mixes clear. Tastes clean. Designed to sit next to water, not hype."
          }
        }
      },
      "block_order": ["b1", "b2", "b3", "b4"],
      "settings": {
        "eyebrow": "Why Essenzia",
        "heading": "Built for recovery, focus, and daily protein completeness."
      }
    },
    "ingredients": {
      "type": "ingredients",
      "settings": {
        "eyebrow": "The formula",
        "heading": "The formula on the tub.",
        "body": "Same milligrams as the label. Leucine-forward, orange flavour, 10 g daily. All 9 essential amino acids. 50 servings in a 500 g tub."
      }
    },
    "science": {
      "type": "science",
      "settings": {
        "eyebrow": "The science",
        "heading": "Amino acids are the language of muscle protein synthesis.",
        "body": "When dietary protein is incomplete or delayed, free-form essential amino acids can still trigger mTOR signaling and net protein balance. Essenzia is formulated around that mechanism — not around marketing claims."
      }
    },
    "reviews": {
      "type": "reviews",
      "blocks": {
        "r1": {
          "type": "review",
          "settings": {
            "quote": "I stopped stacking three powders. This is the only amino I keep on the counter.",
            "author": "Mara K.",
            "meta": "Strength coach · 12 weeks"
          }
        },
        "r2": {
          "type": "review",
          "settings": {
            "quote": "Orange is actually drinkable. No sucralose punch. Recovery between sessions felt cleaner.",
            "author": "Jonah P.",
            "meta": "Endurance · daily use"
          }
        },
        "r3": {
          "type": "review",
          "settings": {
            "quote": "Finally a brand that sells one thing and explains why. The label matches the science section.",
            "author": "Dr. Elise V.",
            "meta": "Sports nutrition"
          }
        }
      },
      "block_order": ["r1", "r2", "r3"],
      "settings": {
        "eyebrow": "Field notes",
        "heading": "Quiet results. Loud consistency."
      }
    }
  },
  "order": ["hero", "benefits", "ingredients", "science", "reviews"]
}
`;

const SETTINGS_DATA = `{
  "current": {
    "logo_width": 152,
    "brand_tagline": "Essential amino acids. Precisely formulated.",
    "color_background": "#050507",
    "color_surface": "#0c0c10",
    "color_text": "#f4f6fb",
    "color_muted": "#9aa3b5",
    "color_line": "#1c2230",
    "color_neon": "#3df2ff",
    "color_neon_deep": "#1488ff",
    "type_heading": "syne_n7",
    "type_body": "inter_n4",
    "cart_drawer_enabled": true,
    "cart_empty_message": "Your cart is empty. Add Essenzia Amino Complex to begin.",
    "free_shipping_threshold": "50",
    "sections": {
      "announcement-bar": {
        "type": "announcement-bar",
        "settings": {
          "text": "Free shipping on orders over €50 · Clinically dosed EAAs · One formula. One flavor."
        }
      },
      "header": {
        "type": "header",
        "settings": {
          "menu": "main-menu"
        }
      },
      "footer": {
        "type": "footer",
        "settings": {
          "menu": "footer",
          "show_newsletter": true,
          "heading": "Stay in the formula",
          "subheading": "Science notes, restock alerts, and nothing else."
        }
      },
      "cart-drawer": {
        "type": "cart-drawer",
        "settings": {}
      }
    },
    "content_for_index": []
  }
}
`;

async function getThemeCss() {
  const data = await graphql(`{
    theme(id: "${THEME_ID}") {
      files(filenames: ["assets/theme.css"], first: 1) {
        nodes { body { ... on OnlineStoreThemeFileBodyText { content } } }
      }
    }
  }`);
  return data.theme.files.nodes[0].body.content;
}

function patchCss(css) {
  if (!css.includes('.product-layout__media')) {
    css = css.replace(
      `.product-media {
  position: relative;
  background: #050507;
  border: 1px solid var(--color-line);
  border-radius: calc(var(--radius) + 0.4rem);
  overflow: hidden;
  min-height: 0;
  display: grid;
  place-items: center;
  padding: 0;
  aspect-ratio: 1;
}`,
      `.product-layout__media {
  position: relative;
}

@media (min-width: 900px) {
  .product-layout__media {
    position: sticky;
    top: calc(var(--header-height) + 1.25rem);
    align-self: start;
  }
}

.product-media {
  position: relative;
  background: #0a0a0e;
  border: 1px solid var(--color-line);
  border-radius: calc(var(--radius) + 0.4rem);
  overflow: hidden;
  min-height: 0;
  display: grid;
  place-items: center;
  padding: 0;
  aspect-ratio: 1;
}`
    );
  }

  if (!css.includes('.product-details')) {
    css += `

/* Product buy box polish */
.product-info__lead {
  margin-bottom: 1.4rem;
}

.product-details {
  margin-top: 1.75rem;
  border-top: 1px solid var(--color-line);
  padding-top: 1rem;
}

.product-details summary {
  cursor: pointer;
  list-style: none;
  font-family: var(--font-heading);
  letter-spacing: -0.02em;
  font-size: 1.05rem;
  color: var(--color-text);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.product-details summary::-webkit-details-marker {
  display: none;
}

.product-details summary::after {
  content: "+";
  color: var(--color-neon);
  font-size: 1.2rem;
  line-height: 1;
}

.product-details[open] summary::after {
  content: "–";
}

.product-details .rte {
  margin-top: 1rem;
  color: var(--color-muted);
  font-size: 0.98rem;
}

.product-details .rte h2,
.product-details .rte h3 {
  color: var(--color-text);
  font-size: 1.05rem;
  margin-top: 1.2rem;
}

.product-media img {
  object-fit: contain;
  background: linear-gradient(160deg, #1a1b20 0%, #0a0a0e 100%);
}

/* Contact */
.contact-grid {
  display: grid;
  gap: 2rem;
}

@media (min-width: 900px) {
  .contact-grid {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
}

.contact-meta {
  list-style: none;
  margin: 2rem 0 0;
  padding: 0;
  display: grid;
  gap: 1rem;
}

.contact-meta li {
  display: grid;
  gap: 0.2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--color-line);
}

.contact-meta span {
  color: var(--color-neon);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 0.7rem;
  font-weight: 600;
}

.contact-meta a {
  color: var(--color-text);
  border-bottom: 1px solid color-mix(in srgb, var(--color-neon) 40%, transparent);
  width: fit-content;
}

.contact-card {
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: var(--radius);
  padding: 1.6rem;
}

.contact-form {
  display: grid;
  gap: 0.55rem;
}

.contact-form label {
  font-size: 0.78rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-muted);
  margin-top: 0.4rem;
}

.contact-form input,
.contact-form textarea {
  width: 100%;
  background: #050507;
  border: 1px solid var(--color-line);
  border-radius: 0.85rem;
  padding: 0.85rem 1rem;
  margin-bottom: 0.35rem;
}

.contact-form input:focus,
.contact-form textarea:focus {
  outline: none;
  border-color: var(--color-neon);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-neon) 40%, transparent);
}

.form-success {
  color: var(--color-neon);
  margin-bottom: 0.8rem;
}

.form-errors {
  color: #ff8f8f;
  margin-bottom: 0.8rem;
}

/* Tighten empty disabled-block gaps */
.shopify-section:empty {
  display: none;
}
`;
  }

  // Slightly tighter section rhythm
  css = css.replace(
    `.section {
  padding: clamp(4rem, 8vw, 7rem) 0;
}`,
    `.section {
  padding: clamp(3.25rem, 6.5vw, 5.5rem) 0;
}`
  );

  return css;
}

async function updateProduct() {
  const descriptionHtml = `
<p>Essenzia Amino Complex is a complete essential amino acid formula — all 9 EAAs your body cannot make — in one clean orange flavour.</p>
<p>Each 10&nbsp;g serving is leucine-forward and free of proprietary blends. Mix in 300–400&nbsp;ml cold water before, during, or after training.</p>
<ul>
<li><strong>Complete EAA profile</strong> — all 9 essential amino acids</li>
<li><strong>Transparent dosing</strong> — milligrams published on the tub and on this site</li>
<li><strong>One flavour</strong> — orange only, lightly sweetened, mixes clear</li>
<li><strong>50 servings</strong> — 500&nbsp;g tub for daily training support</li>
</ul>
`.trim();

  const data = await graphql(
    `mutation productUpdate($product: ProductUpdateInput!) {
      productUpdate(product: $product) {
        product { id title handle descriptionHtml productType tags }
        userErrors { field message }
      }
    }`,
    {
      product: {
        id: PRODUCT_ID,
        title: 'Essenzia Amino Complex — Orange 500g',
        descriptionHtml,
        productType: 'Amino Acids',
        vendor: 'ESSENZIA',
        tags: ['EAA', 'Orange', '500g', 'Amino Complex'],
        seo: {
          title: 'Essenzia Amino Complex — Orange EAA 500g',
          description:
            'Complete essential amino acids in one orange formula. 10 g per serving, 50 servings, transparent milligrams. Free shipping over €50.',
        },
      },
    }
  );
  if (data.productUpdate.userErrors?.length) {
    throw new Error(JSON.stringify(data.productUpdate.userErrors, null, 2));
  }
  console.log('Product updated:', data.productUpdate.product.title);
}

async function updateMenus() {
  const main = await graphql(
    `mutation menuUpdate($id: ID!, $title: String!, $items: [MenuItemUpdateInput!]!) {
      menuUpdate(id: $id, title: $title, handle: "main-menu", items: $items) {
        menu { id handle items { title url } }
        userErrors { field message }
      }
    }`,
    {
      id: MAIN_MENU_ID,
      title: 'Main menu',
      items: [
        { title: 'Home', type: 'FRONTPAGE' },
        { title: 'Shop', type: 'CATALOG' },
        {
          title: 'Contact',
          type: 'PAGE',
          resourceId: CONTACT_PAGE_ID,
        },
      ],
    }
  );
  if (main.menuUpdate.userErrors?.length) {
    throw new Error(JSON.stringify(main.menuUpdate.userErrors, null, 2));
  }
  console.log(
    'Main menu:',
    main.menuUpdate.menu.items.map((i) => i.title).join(' · ')
  );

  // Ensure shipping page exists for footer
  let shippingPageId;
  const existing = await graphql(`{
    pages(first: 20, query: "title:Shipping") {
      edges { node { id title handle } }
    }
  }`);
  const found = existing.pages.edges.find((e) => e.node.handle === 'shipping');
  if (found) {
    shippingPageId = found.node.id;
  } else {
    const created = await graphql(
      `mutation pageCreate($page: PageCreateInput!) {
        pageCreate(page: $page) {
          page { id handle }
          userErrors { field message }
        }
      }`,
      {
        page: {
          title: 'Shipping',
          handle: 'shipping',
          body: `<p>We ship from Belgium across the EU.</p>
<ul>
<li><strong>Free shipping</strong> on orders over €50</li>
<li><strong>Standard delivery</strong> 2–5 business days within the EU</li>
<li><strong>Belgium</strong> usually 1–3 business days</li>
</ul>
<p>You’ll receive tracking as soon as your order leaves our fulfilment partner. Questions? <a href="/pages/contact">Contact us</a>.</p>`,
          isPublished: true,
        },
      }
    );
    if (created.pageCreate.userErrors?.length) {
      throw new Error(JSON.stringify(created.pageCreate.userErrors, null, 2));
    }
    shippingPageId = created.pageCreate.page.id;
    console.log('Created shipping page');
  }

  const footer = await graphql(
    `mutation menuUpdate($id: ID!, $title: String!, $items: [MenuItemUpdateInput!]!) {
      menuUpdate(id: $id, title: $title, handle: "footer", items: $items) {
        menu { id items { title url } }
        userErrors { field message }
      }
    }`,
    {
      id: FOOTER_MENU_ID,
      title: 'Footer',
      items: [
        { title: 'Shop', type: 'CATALOG' },
        { title: 'Shipping', type: 'PAGE', resourceId: shippingPageId },
        { title: 'Contact', type: 'PAGE', resourceId: CONTACT_PAGE_ID },
        {
          title: 'Privacy choices',
          type: 'PAGE',
          resourceId: 'gid://shopify/Page/177950458194',
        },
      ],
    }
  );
  if (footer.menuUpdate.userErrors?.length) {
    throw new Error(JSON.stringify(footer.menuUpdate.userErrors, null, 2));
  }
  console.log(
    'Footer menu:',
    footer.menuUpdate.menu.items.map((i) => i.title).join(' · ')
  );
}

async function updateContactPage() {
  const data = await graphql(
    `mutation pageUpdate($id: ID!, $page: PageUpdateInput!) {
      pageUpdate(id: $id, page: $page) {
        page { id title handle }
        userErrors { field message }
      }
    }`,
    {
      id: CONTACT_PAGE_ID,
      page: {
        title: 'Contact',
        body: '',
        isPublished: true,
        templateSuffix: 'contact',
      },
    }
  );
  if (data.pageUpdate.userErrors?.length) {
    throw new Error(JSON.stringify(data.pageUpdate.userErrors, null, 2));
  }
  console.log('Contact page template set to contact');
}

async function deleteHijCollection() {
  const data = await graphql(
    `mutation collectionDelete($input: CollectionDeleteInput!) {
      collectionDelete(input: $input) {
        deletedCollectionId
        userErrors { field message }
      }
    }`,
    { input: { id: HIJ_COLLECTION_ID } }
  );
  if (data.collectionDelete.userErrors?.length) {
    console.warn('Collection delete:', data.collectionDelete.userErrors);
  } else {
    console.log('Deleted dummy collection "hij"');
  }
}

async function updateFrontpageCollection() {
  const data = await graphql(
    `mutation collectionUpdate($input: CollectionInput!) {
      collectionUpdate(input: $input) {
        collection { id title descriptionHtml }
        userErrors { field message }
      }
    }`,
    {
      input: {
        id: 'gid://shopify/Collection/694840525138',
        title: 'Shop',
        descriptionHtml:
          '<p>Essenzia Amino Complex — one formula, one flavour, complete EAAs.</p>',
      },
    }
  );
  if (data.collectionUpdate.userErrors?.length) {
    console.warn(data.collectionUpdate.userErrors);
  } else {
    console.log('Frontpage collection retitled to Shop');
  }
}

async function main() {
  console.log('—— Theme files ——');
  const css = patchCss(await getThemeCss());
  await themeUpsert([
    ['sections/main-product.liquid', MAIN_PRODUCT],
    ['sections/hero.liquid', HERO],
    ['sections/ingredients.liquid', INGREDIENTS],
    ['sections/contact-form.liquid', CONTACT_FORM],
    ['templates/page.contact.json', PAGE_CONTACT_JSON],
    ['templates/index.json', INDEX_JSON],
    ['config/settings_data.json', SETTINGS_DATA],
    ['assets/theme.css', css],
  ]);

  console.log('—— Product ——');
  await updateProduct();

  console.log('—— Menus & pages ——');
  await updateMenus();
  await updateContactPage();

  console.log('—— Cleanup ——');
  await deleteHijCollection();
  await updateFrontpageCollection();

  console.log('\\nDone. Store polish applied.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
