#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/05df999bb10c06472ac7681eeeb0e25d0792a9c3b3f082a6aba5d0087ae62f48/contract';
import startContract from '../../snapshots/05df999bb10c06472ac7681eeeb0e25d0792a9c3b3f082a6aba5d0087ae62f48/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/5c5e229e9a294a0d7aaec6c843952515c0d3cc728df263a45e492690dc4f3ef6/contract';
import endContract from '../../snapshots/5c5e229e9a294a0d7aaec6c843952515c0d3cc728df263a45e492690dc4f3ef6/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'target_configurations',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('maxSteps', 'int4', {
            notNull: true,
            default: lit(8),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('model', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('settings', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('systemPrompt', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('targetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('temperature', 'float8', {
            notNull: true,
            default: lit(0.3),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'target_tools',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('inputSchema', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('targetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'targets',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('endpoint', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workspaceId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'targets_status_check_6a6f42a1',
            sql`"status" IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'target_configurations',
        constraint: 'target_configurations_targetId_key',
        columns: ['targetId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'target_tools',
        constraint: 'target_tools_targetId_name_key',
        columns: ['targetId', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'targets',
        constraint: 'targets_workspaceId_name_key',
        columns: ['workspaceId', 'name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'target_tools',
        index: 'target_tools_targetId_idx_9852d518',
        columns: ['targetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'targets',
        index: 'targets_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'targets',
        index: 'targets_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'target_configurations',
        foreignKey: {
          name: 'target_configurations_targetId_fkey',
          columns: ['targetId'],
          references: { schema: 'public', table: 'targets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'target_tools',
        foreignKey: {
          name: 'target_tools_targetId_fkey',
          columns: ['targetId'],
          references: { schema: 'public', table: 'targets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'targets',
        foreignKey: {
          name: 'targets_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
