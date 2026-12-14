# Cloudflare deployment

The production Worker `zfb-example-webshop` serves `https://zfb-example-webshop.zudolab.dev/`. The existing `zfb-example-webshop.takazudomodular.com` alias remains attached during cutover. Manage both domain mappings in the Cloudflare dashboard rather than applying them with the deployment token.

## Deploy from GitHub Actions

1. Use the existing account's `CLOUDFLARE_ACCOUNT_ID` and a `CLOUDFLARE_API_TOKEN` authorized to deploy the Worker and migrate its D1 database. No domain writes are needed by CI.
2. Confirm the existing production and preview D1 IDs in `cloudflare.config.ts`. Update both configurations if a database intentionally changes: `wrangler.toml` is used only by the local seeded dev loop/manual bootstrap.
3. Main commits build with ZFB and package the tested output using `pnpm package:cf --mode production`. CI applies the selected D1 migration set and deploys with `cf deploy --prebuilt --mode production`. The post-deploy smoke requires the new host to render the seeded catalogue.
4. Same-repository PR previews use mode `preview`, the separate preview Worker and D1, and an aliased `cf workers versions create`. They do not replace production traffic.

## Credential-free verification

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm package:cf --mode preview
D1_ID=$(node scripts/cf-db-id.mjs preview)
pnpm exec cf d1 migrations apply "$D1_ID" --mode preview --local
pnpm exec cf workers versions create --prebuilt --mode preview --dry-run
pnpm preview
```

Run `SMOKE_URL=http://localhost:4321/ node scripts/smoke.mjs` in a second terminal. Confirm the D1 catalogue, CSS, and that private Worker source is not served. The production smoke uses the verified custom host by default.
