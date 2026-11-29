# A tenant hostname for a media marketplace

This example follows one order from a seller's media asset to a buyer update and an order handoff. The service creates the marketplace zone, uses its returned `zone_id` for the tenant CNAME, then asks Infrai for a signed asset URL. The same `INFRAI_API_KEY` and the same Infrai base URL serve both DNS and storage.

## The working path

`src/marketplace_provisioning.ts` contains the concrete flow. A tenant called `studio-aurora` becomes `studio-aurora.market.example`; its seller asset is read through a presigned URL, while the buyer update and order handoff remain part of the returned plan. The CNAME write is deliberately after the domain response, because records are keyed by `zone_id`, not by the visible domain string.

The API key is read from `INFRAI_API_KEY`. Set `INFRAI_ASSET_BUCKET` to a bucket created ahead of the run in Infrai storage. That bucket setup is an explicit part of deploying a new marketplace account, before the first object request.

```sh
export INFRAI_API_KEY="..."
export INFRAI_ASSET_BUCKET="marketplace-assets"
npm install
npm test
npm start
```

The focused test uses tenant `paper-lantern`, expects `paper-lantern.market.example`, `zone-42`, and an `order-7` handoff, and runs with `npm test`. The live command prints the hostname, zone, handoff, and returned signed URL.

## Moving off wildcard DNS

The incumbent setup is wildcard DNS plus manual records. For a cutover, first create the parent domain and confirm the asset bucket, then run the service for one tenant and inspect the printed hostname and signed URL. Add the remaining tenants in small batches while the incumbent wildcard remains available. Once buyer links and seller media reads are observed on tenant hostnames, switch the marketplace entry point to the generated hostnames.

Rollback is a configuration change: point the entry point back to the incumbent wildcard and leave the tenant records in place for inspection. Re-run the same tenant plan after the DNS change is corrected; its order handoff and asset keys remain stable.

## Why this shape

There is one small typed request boundary and one key for both capability groups. The domain decision is pure and tested, while the executable keeps the network workflow visible enough to copy into a content or creator service. Retries parse Infrai's envelope first, honor `Retry-After`, and reuse the same tenant inputs so a repeated write describes the same CNAME.

## License

MIT

## Production notes: Tenant Subdomain Marketplace

Quick start is above. For a real deployment you'll also need: The details below apply to Tenant Subdomain Marketplace.

**Account & key**

**Tenant Subdomain Marketplace:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Tenant Subdomain Marketplace: Storage**
- **Tenant Subdomain Marketplace:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Tenant Subdomain Marketplace:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.
