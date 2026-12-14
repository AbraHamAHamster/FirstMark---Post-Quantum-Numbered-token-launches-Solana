# Running Firstmark

The local preview needs no accounts or keys. Live launches require a Node 24 server, Supabase, Pinata, a Solana mainnet RPC endpoint and a browser wallet.

## Registry and secrets

Run [schema.sql](../schema.sql) once in a fresh Supabase database. Anonymous visitors can read launches. Only the server role can reserve tickers and register a launch.

Run `npm run setup` from the project root. This creates a private `.env` file and a random signing seed. The script refuses to overwrite an existing file. Back up the seed securely. Changing it breaks verification of earlier records against the current key.

| Server setting | Purpose |
| --- | --- |
| `REGISTRY_SEED` | The 32-byte signing seed generated during setup, encoded as 64 hexadecimal characters. |
| `PINATA_JWT` | A Pinata credential restricted to the uploads needed for artwork and metadata. |
| `SUPABASE_URL` | Project URL for the registry database. |
| `SUPABASE_PUBLISHABLE_KEY` | Public read access to registered launches. |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server access to reservations and registration. |
| `SITE_URL` | The site's canonical origin, used for links in public coin metadata. |
| `SOLANA_RPC` | A mainnet RPC URL with transaction history. The default uses Solana's public endpoint. |

Store production values in the hosting provider's secret manager. Keep secrets out of Git, browser code and variables prefixed with `VITE_`. The server never needs a wallet recovery phrase.

## Start the server

Run `npm ci`, `npm run build` and `npm start`. The server listens on 127.0.0.1 and port 3000 by default. For a hosted container behind HTTPS, set `HOST=0.0.0.0` and use the provider's port. Allow 6 MB request bodies and enough time for confirmation polling. Restart after changing settings.

## When confirmation takes longer

A successful wallet submission produces a receipt in the same browser. Keep the mint and transaction signature. Check Solscan and use **Retry confirmation** before launching again. Once the ten-minute hold expires, a new reservation can claim the ticker. An on-chain coin can therefore exist without a Firstmark record.

## Verification

- `npm test` checks that changing a signed number invalidates the proof.
- `LIVE_UNSIGNED=1 npm test` also requests unsigned templates for zero and 0.01 SOL from [PumpPortal](https://pumpportal.fun/creation/). It checks the expected transaction against altered fields. No transaction is sent to Solana.
- For browser testing, build the app and run `npx playwright install chromium`. Start `node tests/mock.mjs` in one terminal and `node tests/preview.mjs` in another. The test uses simulated storage, real unsigned templates and a rejecting wallet. Keep the mock server local.

## Before accepting live launches

- Verify [Pump instructions](https://github.com/pump-fun/pump-public-docs/blob/main/idl/pump.json), wallet simulation and fallback submission. The requested slippage is 10%. The routed buy check permits up to 1.22 times the entered amount, plus fees and rent. Program checks alone cannot guarantee downstream behavior.
- Test Pinata retrieval, RPC limits and confirmation with the configured services. Public IPFS uploads can persist after a wallet cancellation. Replace the process-local IP limiter with durable abuse controls before exposing uploads to the public.
- Publish the registry public key through an independent trusted channel. Back up Supabase and the signing seed separately. The registry controls numbering.
- Review the four moderate audit findings reported through the Solana 1.x dependency chain. A major dependency migration requires transaction retesting.
- The progress display reads cumulative SOL from `launches.creator_fees`. There is no automatic indexer. Leave it unset until verified fee data is available.
