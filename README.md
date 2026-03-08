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
- Add expenses with equal split or explicit shares
- List groups with outstanding balances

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

## Add Expenses

Simple equal split in a group:

```bash
splitwise add \
  --description "Dinner" \
  --cost 48.00 \
  --group-id 123456 \
  --split-equally
```

Explicit shares with repeated `--participant` flags:

```bash
splitwise add \
  --description "Dinner" \
  --cost 48.00 \
  --participant 111:48.00:24.00 \
  --participant 222:0.00:24.00
```

Participant format is:

```text
userId:paidShare:owedShare
```

Advanced participants via JSON file:

```bash
splitwise add \
  --description "Trip tickets" \
  --cost 90.00 \
  --participants-file participants.json
```

Example `participants.json`:

```json
[
  { "userId": 111, "paidShare": "90.00", "owedShare": "30.00" },
  { "userId": 222, "paidShare": "0.00", "owedShare": "30.00" },
  {
    "email": "alex@example.com",
    "firstName": "Alex",
    "lastName": "Doe",
    "paidShare": "0.00",
    "owedShare": "30.00"
  }
]
```

Optional expense metadata:

```bash
splitwise add \
  --description "Cab" \
  --cost 18.50 \
  --participant 111:18.50:9.25 \
  --participant 222:0.00:9.25 \
  --date 2026-03-08 \
  --currency USD \
  --details "Airport to hotel" \
  --category-id 15
```

## Groups

List your current groups:

```bash
splitwise groups
```

The groups table shows:

- group id
- group name
- group type
- member count
- your outstanding balance in that group

Outstanding is colorized:

- red when you owe
- green when you are owed
- yellow when settled

## Notes

- `--friend`, `--from`, `--to`, and `--group-id` are sent directly to the Splitwise API.
- `--creator` and `--involvement` are applied locally by the CLI after fetching expenses.
- Expense attachment upload is not implemented because the current `openapi.json` only documents JSON expense creation, not media upload on create.
- Name-based filters resolve against the current user plus the current user's friends list.
- The default expense table includes total cost, your share, and your net position.

## Development

Useful commands:

```bash
npm run check
npm test
npm run build
```
