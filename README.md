# Firstmark

[Website](https://firstmark.fun/) · [Deployed source](website/) · [Explore launches](https://firstmark.fun/explore)

<img width="1272" height="535" alt="image" src="https://github.com/user-attachments/assets/b5a85e95-801f-421c-a21c-b5aa1d9de37d" />

Firstmark gives a pump.fun launch a place in a numbered Solana registry. Each ticker can appear once. The first coin registered gets **#00001**, the next gets **#00002**, and each record carries a post-quantum signature.

## Source for firstmark.fun

CA: 9XnaWS8rvrXodcvWmCcqmUUDq619kH8cy8pQvpNhWmw3

The [website directory](website/) contains the TypeScript app deployed through Lovable. The original standalone Node app remains at the repository root. Use the links below for the hosted version.

| Feature | Source |
| --- | --- |
| Home, launch, Explore and token pages | [Routes](website/src/routes/) |
| Confirmation and registration | [Registry server](website/src/lib/registry.server.ts) |
| Signed bytes and wallet checks | [Record](website/src/lib/record.ts) and [transaction](website/src/lib/transaction.ts) |
| Database | [Schema](website/drizzle/schema.ts) and [migrations](website/drizzle/migrations/) |
| Regression tests | [Tests](website/src/test/) |

Run these commands from the repository root with Node 24 and Bun installed.

```sh
cd website
bun install --frozen-lockfile
npm test
npm run build
```

The build and tests run without production credentials. Live features depend on hosted services. Use an isolated backend for development. Keep server credentials and the signing seed out of Git. Lovable serves the model and share image through the asset pointers in [src/assets](website/src/assets/).

### Checking the deployed version

Run `sh scripts/check-website.sh` from the repository root with Git and curl installed. It compares the tracked website tree to the saved snapshot and checks the revision reported by the homepage, Launch and Explore. A missing marker also fails the check.

This is a one-way source snapshot. Editing GitHub does not deploy the site. After publishing through Lovable, compare its deployed commit with [the saved revision](docs/website-revision), refresh the application files, and review additions and removals. Exclude environment files, private workspace notes and the internal roadmap. Test and build, stage the reviewed source, then record its Lovable commit in `docs/website-revision` and run `git rev-parse "$(git write-tree):website" > docs/website-tree`. Commit both markers with the source and rerun the check.

## What makes a number official?

Choosing a ticker reserves it for ten minutes. The creator reviews the transaction in their own wallet. After Solana confirms the launch, Firstmark checks the mint, creator and metadata against the reservation. The registry then assigns the next number and signs the record with ML-DSA-65.

Registration order decides the number. If two coins land in the same block, the first successful registration gets the lower number. Ticker uniqueness applies only within Firstmark.

On the coin page, **Verify signature** checks the record against the registry key. Changing even the number invalidates the signature. Solana still uses its normal wallet signatures to authorize transactions.

## Original standalone app · local preview

With Node.js 24 and npm installed, run these commands from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [the local site](http://127.0.0.1:3000). Drag the sculpture to inspect it, then open **Launch** and try a name, ticker and image. The preview works without credentials. Submitting a launch requires the [server configuration](docs/operations.md).

## Standalone app source

| Start here | What happens there |
| --- | --- |
| [Launch form](src/routes/launch.jsx) | Previews artwork and stores a transaction receipt for confirmation retries. |
| [Transaction checks](src/transaction.mjs) | Checks the wallet, mint, instructions and spending limits before approval. |
| [Registry](schema.sql) | Reserves tickers and serializes number assignment when launches arrive together. |
| [Signed fields](src/record.mjs) | Defines the exact bytes covered by the registry signature. |
| [Server](src/store.server.js) | Publishes metadata to IPFS, checks Solana confirmations and signs records. |
| [Tests](tests) | Covers signature tampering, unsigned launch requests and wallet cancellation. |

## The sculpture

The silver knot is a single closed curve with 280 ridges. [The generator](models/lattice.mjs) builds the geometry and exports both the [3D model](public/lattice.glb) and a [static illustration](public/lattice.svg). The [viewer](src/Model.jsx) handles the lights, motion and drag controls.

Run `npm run model` to rebuild the artwork. Run `npm test` to check the signature locally. The [operations guide](docs/operations.md) covers network tests, service credentials and current limitations.
