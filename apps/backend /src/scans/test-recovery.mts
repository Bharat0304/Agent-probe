import { db } from '@repo/db';
const WS = 'c7b2570b-80c9-4bda-aae1-3a15d30f1ddc';
const TARGET = 'ec385ad0-e339-41a3-8597-475efa7c6adf';
const user = await db.orm.public.User.where({ email: 'target@test.dev' }).first();
const attacks = await db.orm.public.Attack.where({ enabled: true }).all();

// simulate an interrupted RUNNING scan with a RUNNING attack run
const interrupted = await db.orm.public.Scan.create({
  workspaceId: WS, targetId: TARGET, createdById: user!.id,
  name: 'Interrupted scan (recovery test)', status: 'RUNNING', gatewayEnabled: true,
  totalAttacks: 1, completedAttacks: 0, startedAt: new Date(),
  configuration: {} as never,
});
await db.orm.public.AttackRun.create({
  scanId: interrupted.id, attackId: attacks[0]!.id, attackName: attacks[0]!.name,
  category: attacks[0]!.category, attackPayload: attacks[0]!.payload as never,
  status: 'RUNNING', startedAt: new Date(),
});

// simulate a QUEUED scan that should resume
const queued = await db.orm.public.Scan.create({
  workspaceId: WS, targetId: TARGET, createdById: user!.id,
  name: 'Queued scan (resume test)', status: 'QUEUED', gatewayEnabled: false,
  totalAttacks: attacks.length, completedAttacks: 0,
  configuration: {} as never,
});
console.log('INTERRUPTED=' + interrupted.id);
console.log('QUEUED=' + queued.id);
process.exit(0);
