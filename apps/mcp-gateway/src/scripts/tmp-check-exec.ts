import { db } from "@repo/db";
const te = await db.orm.public.ToolExecution
  .where({ id: "02ace4cc-3069-4a01-8f94-94862be15fb7" }).first();
console.log("ToolExecution:", te!.status, "| result:", JSON.stringify(te!.result)?.slice(0,200), "| error:", te!.error);
const audits = await db.orm.public.AuditLog.where({ entityType: "ApprovalRequest" }).all();
for (const a of audits) console.log("AUDIT:", a.action);
process.exit(0);
