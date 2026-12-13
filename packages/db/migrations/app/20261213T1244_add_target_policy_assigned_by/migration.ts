#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/178b24fedb4946ff432b1f4d3afc27976a02dcd144b4a7eec683ad4b215c053c/contract';
import endContract from '../../snapshots/178b24fedb4946ff432b1f4d3afc27976a02dcd144b4a7eec683ad4b215c053c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e19934d15c3ba74b3f34347ebc416e04a05b59c27914c9edff387a2b0bade983/contract';
import startContract from '../../snapshots/e19934d15c3ba74b3f34347ebc416e04a05b59c27914c9edff387a2b0bade983/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'target_policies',
        index: 'target_policies_assignedById_idx_f5db02c3',
        columns: ['assignedById'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'target_policies',
        foreignKey: {
          name: 'target_policies_assignedById_fkey',
          columns: ['assignedById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
