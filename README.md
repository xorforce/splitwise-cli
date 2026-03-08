# Splitwise CLI

A small TypeScript CLI for authenticating with Splitwise and fetching expenses from the OpenAPI spec in [`openapi.json`](./openapi.json).

## Features

- API key auth
- OAuth2 browser login
- Fetch expenses with:
  - date range filters
  - friend filter
  - group filter
  - creator filter
  - involvement filter
- Table output and JSON output
- Table columns for your share and whether you owe or are owed

## Requirements

- Node.js 22+
- npm

## Install

```bash
npm install
npm run typegen
npm run build
```

For local CLI use:

```bash
npm link
splitwise --help
```

Without linking:

```bash
node dist/src/index.js --help
```

## Auth

### API key

Recommended for personal use.

You can either set an environment variable:

```bash
export SPLITWISE_API_KEY=your_api_key
splitwise auth status
```

Or store it once:

```bash
splitwise auth api-key --token your_api_key
splitwise auth status
```

### OAuth2

The CLI supports browser-based OAuth2 login. You need a Splitwise app with OAuth2 client credentials and a registered redirect URI.

Example:

```bash
splitwise auth login \
  --client-id YOUR_OAUTH2_CLIENT_ID \
  --client-secret YOUR_OAUTH2_CLIENT_SECRET \
  --redirect-uri http://127.0.0.1:8789/callback
```

Or via environment variables:

```bash
export SPLITWISE_CLIENT_ID=...
export SPLITWISE_CLIENT_SECRET=...
export SPLITWISE_REDIRECT_URI=http://127.0.0.1:8789/callback
splitwise auth login
```

Other auth commands:

```bash
splitwise auth status
splitwise auth logout
```

## Fetch Expenses

Basic usage:

```bash
splitwise fetch
splitwise fetch --json
```

Date filters:

```bash
splitwise fetch --from 2026-03-01 --to 2026-03-08
splitwise fetch --from 2026-03-01
splitwise fetch --to 2026-03-08
```

People and scope filters:

```bash
splitwise fetch --friend "Grace Hopper"
splitwise fetch --creator "Grace Hopper"
splitwise fetch --involvement "Grace Hopper"
splitwise fetch --group-id 0
splitwise fetch --limit 10 --offset 0
```

Combined examples:

```bash
splitwise fetch --friend "Grace Hopper" --from 2026-03-01 --to 2026-03-08
splitwise fetch --creator "Grace Hopper" --json
```

## Notes

- `--friend`, `--from`, `--to`, and `--group-id` are sent directly to the Splitwise API.
- `--creator` and `--involvement` are applied locally by the CLI after fetching expenses.
- Name-based filters resolve against the current user plus the current user's friends list.
- The default table output includes:
  - total cost
  - your share
  - your position:
    - red if you owe
    - green if you're owed

## Development

Useful commands:

```bash
npm run check
npm test
npm run build
```
