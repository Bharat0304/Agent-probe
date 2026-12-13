import { db } from '@repo/db';
const interrupted = await db.orm.public.Scan.where({ id: '6f8fff22-d91e-4228-bc2f-6268e45d377c' }).first();
const runs = await db.orm.public.AttackRun.where({ scanId: interrupted!.id }).all();
const audit = (await db.orm.public.AuditLog.where({ action: 'SCAN_INTERRUPTED' }).all());
console.log('interrupted scan:', interrupted?.status, '| attackRuns:', runs.map(r => r.status).join(','), '| audit:', audit.length);
const queued = await db.orm.public.Scan.where({ id: '59dffd05-23fb-4262-acd7-c1f2573f47a1' }).first();
console.log('queued scan:', queued?.status, `${queued?.completedAttacks}/${queued?.totalAttacks}`);
process.exit(0);
