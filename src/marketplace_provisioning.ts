import { z } from "zod";

type Envelope<T> = { ok: boolean; data?: T; error?: { code: string; message?: string } };

const tenantRequestSchema = z.object({
  tenant: z.string().min(1),
  sellerAssetKey: z.string().min(1),
  buyerUpdateKey: z.string().min(1),
  orderId: z.string().min(1)
});
type TenantRequest = z.infer<typeof tenantRequestSchema>;

export type TenantPlan = {
  hostname: string;
  zoneId: string;
  sellerAsset: string;
  buyerUpdate: string;
  orderHandoff: string;
};

export function makeTenantPlan(input: TenantRequest, zoneId: string): TenantPlan {
  const hostname = `${input.tenant}.market.example`;
  return {
    hostname,
    zoneId,
    sellerAsset: input.sellerAssetKey,
    buyerUpdate: input.buyerUpdateKey,
    orderHandoff: `${input.orderId} -> ${hostname}/orders/handoff`
  };
}

class InfraiClient {
  private readonly key: string;
  private readonly baseUrl = "https://api.infrai.cc";

  constructor(key: string) { this.key = key; }

  async request<T>(path: string, method: "GET" | "POST" | "PUT", body?: unknown): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const envelope = await response.json() as Envelope<T>;
      if (envelope.ok) return envelope.data as T;
      if (response.status === 429 && attempt < 2) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "1");
        await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter * 1000, 4000)));
        continue;
      }
      throw new Error(envelope.error?.message ?? envelope.error?.code ?? "Infrai request rejected");
    }
    throw new Error("Infrai request rejected after retries");
  }
}

async function provision(): Promise<void> {
  const key = process.env.INFRAI_API_KEY;
  const bucket = process.env.INFRAI_ASSET_BUCKET;
  if (!key || !bucket) throw new Error("Set INFRAI_API_KEY and INFRAI_ASSET_BUCKET");
  const client = new InfraiClient(key);
  const input = tenantRequestSchema.parse({ tenant: "studio-aurora", sellerAssetKey: "media/cover.jpg", buyerUpdateKey: "updates/order-1842.json", orderId: "order-1842" });
  const zone = await client.request<{ zone_id: string }>("/v1/dns/domain/add", "POST", { domain: "market.example" });
  const plan = makeTenantPlan(input, zone.zone_id);
  await client.request("/v1/dns/record/upsert", "PUT", { zone_id: plan.zoneId, record_type: "CNAME", name: input.tenant, content: "market.example" });
  const asset = await client.request<{ url: string }>(`/v1/storage/object/presign/${encodeURIComponent(bucket)}/${encodeURIComponent(input.sellerAssetKey)}`, "POST", { op: "get", expires_seconds: 900 });
  console.log(JSON.stringify({ ...plan, sellerAssetUrl: asset.url }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) void provision();
