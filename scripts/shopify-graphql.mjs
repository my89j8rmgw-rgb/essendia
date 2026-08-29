#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(root, '.env'))) {
  process.chdir(root);
  process.loadEnvFile('.env');
}

const shop = process.env.SHOPIFY_STORE_NAME;
const clientId = process.env.SHOPIFY_CLIENT_ID;
const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
const token = process.env.SHOPIFY_ACCESS_TOKEN;
const apiVersion = process.env.SHOPIFY_API_VERSION ?? '2026-01';

async function getAccessToken() {
  if (token) return token;
  const response = await fetch(`https://${shop}.myshopify.com/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  if (!response.ok) throw new Error(`Token failed: ${response.status} ${await response.text()}`);
  return (await response.json()).access_token;
}

export async function graphql(query, variables = {}) {
  const accessToken = await getAccessToken();
  const response = await fetch(`https://${shop}.myshopify.com/admin/api/${apiVersion}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`GraphQL HTTP ${response.status}`);
  const json = await response.json();
  if (json.errors?.length) throw new Error(JSON.stringify(json.errors, null, 2));
  return json.data;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = await graphql(`{
    shop {
      name
      description
      primaryDomain { url host }
      currencyCode
      contactEmail
      billingAddress { city country }
    }
    products(first: 50) {
      edges {
        node {
          id
          title
          handle
          status
          productType
          vendor
          tags
          descriptionHtml
          featuredImage { url altText }
          images(first: 5) { edges { node { url altText } } }
          priceRangeV2 {
            minVariantPrice { amount currencyCode }
            maxVariantPrice { amount currencyCode }
          }
          variants(first: 10) {
            edges {
              node {
                id
                title
                sku
                price
                inventoryQuantity
                availableForSale
              }
            }
          }
        }
      }
    }
    collections(first: 20) {
      edges {
        node {
          id
          title
          handle
          descriptionHtml
          productsCount { count }
        }
      }
    }
    pages(first: 20) {
      edges {
        node { id title handle bodySummary isPublished }
      }
    }
    blogs(first: 5) {
      edges {
        node {
          id
          title
          handle
          articles(first: 10) {
            edges { node { id title handle } }
          }
        }
      }
    }
    menus(first: 10) {
      edges {
        node {
          id
          title
          handle
          items {
            id
            title
            url
            type
            items { id title url type }
          }
        }
      }
    }
    themes(first: 20) {
      edges {
        node {
          id
          name
          role
          themeStoreId
        }
      }
    }
  }`);
  console.log(JSON.stringify(data, null, 2));
}
