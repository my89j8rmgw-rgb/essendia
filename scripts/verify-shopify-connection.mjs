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
const token = process.env.SHOPIFY_ACCESS_TOKEN;
const clientId = process.env.SHOPIFY_CLIENT_ID;
const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
const apiVersion = process.env.SHOPIFY_API_VERSION ?? '2026-01';

if (!shop) {
  console.error('Set SHOPIFY_STORE_NAME in .env');
  process.exit(1);
}

async function getAccessToken() {
  if (token) return token;

  if (!clientId || !clientSecret) {
    console.error('Set SHOPIFY_ACCESS_TOKEN or SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET in .env');
    process.exit(1);
  }

  const response = await fetch(`https://${shop}.myshopify.com/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Token request failed (${response.status}): ${body}`);
  }

  const { access_token: accessToken } = await response.json();
  return accessToken;
}

async function main() {
  const accessToken = await getAccessToken();

  const response = await fetch(`https://${shop}.myshopify.com/admin/api/${apiVersion}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': accessToken,
    },
    body: JSON.stringify({
      query: '{ shop { name myshopifyDomain email currencyCode plan { displayName } } }',
    }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL request failed (${response.status})`);
  }

  const { data, errors } = await response.json();
  if (errors?.length) {
    throw new Error(JSON.stringify(errors, null, 2));
  }

  console.log('Connected to Shopify store:');
  console.log(JSON.stringify(data.shop, null, 2));
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
