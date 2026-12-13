#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/035a2fbca44ddc1a8def8b658b4561359aab795897ac5cdceb26330d97bc3606/contract';
import startContract from '../../snapshots/035a2fbca44ddc1a8def8b658b4561359aab795897ac5cdceb26330d97bc3606/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f85294f5ac6932084c2d497db56218a5cadf67e18147a40d50aec5cfba91fda0/contract';
import endContract from '../../snapshots/f85294f5ac6932084c2d497db56218a5cadf67e18147a40d50aec5cfba91fda0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'approval_requests',
        constraint: 'approval_requests_toolExecutionId_fkey',
        kind: 'foreignKey',
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'approval_requests',
        foreignKey: {
          name: 'approval_requests_toolExecutionId_fkey',
          columns: ['toolExecutionId'],
          references: { schema: 'public', table: 'tool_executions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
