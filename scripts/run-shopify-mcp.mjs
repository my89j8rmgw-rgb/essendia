#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

if (existsSync(join(root, '.env'))) {
  process.chdir(root);
  process.loadEnvFile('.env');
}

const { SHOPIFY_STORE_NAME, SHOPIFY_ACCESS_TOKEN, SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET } =
  process.env;

if (!SHOPIFY_STORE_NAME) {
  console.error('Missing SHOPIFY_STORE_NAME in .env');
  process.exit(1);
}

if (!SHOPIFY_ACCESS_TOKEN && !(SHOPIFY_CLIENT_ID && SHOPIFY_CLIENT_SECRET)) {
  console.error(
    'Missing credentials. Set SHOPIFY_ACCESS_TOKEN or SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET in .env'
  );
  process.exit(1);
}

const child = spawn('npx', ['-y', '@kockatoos/shopify-mcp'], {
  stdio: 'inherit',
  env: process.env,
  cwd: root,
});

child.on('exit', (code) => process.exit(code ?? 1));
