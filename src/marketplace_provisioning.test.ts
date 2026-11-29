import { makeTenantPlan } from "./marketplace_provisioning.ts";

const plan = makeTenantPlan({ tenant: "paper-lantern", sellerAssetKey: "media/poster.png", buyerUpdateKey: "updates/order-7.json", orderId: "order-7" }, "zone-42");
if (plan.hostname !== "paper-lantern.market.example") throw new Error("tenant hostname was not selected");
if (plan.zoneId !== "zone-42" || !plan.orderHandoff.includes("order-7")) throw new Error("tenant handoff is incomplete");
console.log("tenant decision passed");
