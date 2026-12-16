# Firstmark

- Registry writes (reserve_launch, commit_launch, intents) go only through supabaseAdmin in src/lib/registry.server.ts; anon may only read launches. Why: numbering and ticker uniqueness must be server-serialized.
- Never change the field order in src/lib/record.ts `record()`. Why: it defines the signed bytes; changes break verification of every existing record.
- Wallet transactions must pass `inspect()` in src/lib/transaction.ts before signing. Why: blocks unexpected instructions from PumpPortal.
- Solana `getTransaction` confirmation lookups use `maxSupportedTransactionVersion: 1`. Why: PumpPortal launch transactions may use v1, and requesting only v0 leaves confirmed launches unregistered.
- Solana web3 is loaded only in the browser via `solana()`. Why: it needs a Buffer polyfill and is heavy for the worker.
- Map `buffer` and `node:buffer` to the npm `buffer` polyfill in the client build via the vite.config.ts pre plugin. Why: the production build rewrites `buffer` to `node:buffer` and an alias alone leaves Solana with an empty stub.
- Display legacy `ipfs.io` artwork through `artworkUrl()` in src/lib/media.ts without rewriting signed launch fields. Why: the Pinata gateway allows the images to load, while changing stored URIs would invalidate existing ML-DSA proofs.
- The 3D sculpture is a CDN asset pointer (src/assets/lattice.glb.asset.json); models/lattice.mjs regenerates it. Why: keeps the 1.6 MB binary out of the repo.
