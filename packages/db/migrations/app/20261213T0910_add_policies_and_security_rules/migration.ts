#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/5c5e229e9a294a0d7aaec6c843952515c0d3cc728df263a45e492690dc4f3ef6/contract';
import startContract from '../../snapshots/5c5e229e9a294a0d7aaec6c843952515c0d3cc728df263a45e492690dc4f3ef6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/60cbfc549ad3afa0fb348188bd1d9f931c90f0ea5a55025fa4359aa85cbf29ec/contract';
import endContract from '../../snapshots/60cbfc549ad3afa0fb348188bd1d9f931c90f0ea5a55025fa4359aa85cbf29ec/contract.json' with { type: 'json' };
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
        table: 'policies',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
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
            'policies_status_check_29df5947',
            sql`"status" IN ('DRAFT', 'ACTIVE', 'ARCHIVED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'policy_versions',
        columns: [
          col('changelog', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('policyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('publishedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('version', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'policy_versions_status_check_bc64f66b',
            sql`"status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'security_rules',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('conditions', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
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
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('policyVersionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('priority', 'int4', {
            notNull: true,
            default: lit(100),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('ruleType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'security_rules_action_check_dbd6f9a7',
            sql`"action" IN ('ALLOW', 'BLOCK', 'REQUIRE_APPROVAL')`,
          ),
          checkExpression(
            'security_rules_ruleType_check_ff08dc40',
            sql`"ruleType" IN ('TOOL_PERMISSION', 'ARGUMENT_VALIDATION', 'RATE_LIMIT', 'DATA_PROTECTION', 'PROMPT_INJECTION', 'CUSTOM')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'target_policies',
        columns: [
          col('assignedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('assignedById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('policyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('targetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'policies',
        constraint: 'policies_workspaceId_name_key',
        columns: ['workspaceId', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'policy_versions',
        constraint: 'policy_versions_policyId_version_key',
        columns: ['policyId', 'version'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'target_policies',
        constraint: 'target_policies_targetId_policyId_key',
        columns: ['targetId', 'policyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'policies',
        index: 'policies_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'policies',
        index: 'policies_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'policy_versions',
        index: 'policy_versions_policyId_idx_17c369b7',
        columns: ['policyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_rules',
        index: 'security_rules_policyVersionId_idx_f879f80e',
        columns: ['policyVersionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_rules',
        index: 'security_rules_priority_idx_745dc344',
        columns: ['priority'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'target_policies',
        index: 'target_policies_policyId_idx_17c369b7',
        columns: ['policyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'target_policies',
        index: 'target_policies_targetId_idx_9852d518',
        columns: ['targetId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'policies',
        foreignKey: {
          name: 'policies_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'policies',
        foreignKey: {
          name: 'policies_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'policy_versions',
        foreignKey: {
          name: 'policy_versions_policyId_fkey',
          columns: ['policyId'],
          references: { schema: 'public', table: 'policies', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'security_rules',
        foreignKey: {
          name: 'security_rules_policyVersionId_fkey',
          columns: ['policyVersionId'],
          references: { schema: 'public', table: 'policy_versions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'target_policies',
        foreignKey: {
          name: 'target_policies_policyId_fkey',
          columns: ['policyId'],
          references: { schema: 'public', table: 'policies', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'target_policies',
        foreignKey: {
          name: 'target_policies_targetId_fkey',
          columns: ['targetId'],
          references: { schema: 'public', table: 'targets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
