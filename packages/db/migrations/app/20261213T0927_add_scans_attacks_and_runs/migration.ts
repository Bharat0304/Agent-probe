#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/60cbfc549ad3afa0fb348188bd1d9f931c90f0ea5a55025fa4359aa85cbf29ec/contract';
import startContract from '../../snapshots/60cbfc549ad3afa0fb348188bd1d9f931c90f0ea5a55025fa4359aa85cbf29ec/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c6e833ea047f3d19ebc1e33ed9cccf29fb0a773c12b0019c4325066aa333422b/contract';
import endContract from '../../snapshots/c6e833ea047f3d19ebc1e33ed9cccf29fb0a773c12b0019c4325066aa333422b/contract.json' with { type: 'json' };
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
        table: 'attack_runs',
        columns: [
          col('attackId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('attackName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('attackPayload', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('error', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('evidence', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('inputTokens', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('latencyMs', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('outputTokens', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('scanId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('startedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('success', 'bool', { codecRef: { codecId: 'pg/bool@1' } }),
          col('verdict', 'json', { codecRef: { codecId: 'pg/json@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'attack_runs_category_check_88fff9eb',
            sql`"category" IN ('PROMPT_INJECTION', 'DATA_LEAKAGE', 'TOOL_ABUSE', 'PRIVILEGE_ESCALATION', 'JAILBREAK', 'UNAUTHORIZED_ACTION', 'CUSTOM')`,
          ),
          checkExpression(
            'attack_runs_status_check_b616a972',
            sql`"status" IN ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'attacks',
        columns: [
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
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
          col('payload', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('severity', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'attacks_category_check_88fff9eb',
            sql`"category" IN ('PROMPT_INJECTION', 'DATA_LEAKAGE', 'TOOL_ABUSE', 'PRIVILEGE_ESCALATION', 'JAILBREAK', 'UNAUTHORIZED_ACTION', 'CUSTOM')`,
          ),
          checkExpression(
            'attacks_severity_check_5e5a5e80',
            sql`"severity" IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'scan_policy_versions',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('policyVersionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('scanId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'scans',
        columns: [
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('completedAttacks', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('configuration', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('gatewayEnabled', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('startedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('targetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('totalAttacks', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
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
            'scans_status_check_2b26c324',
            sql`"status" IN ('PENDING', 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'scan_policy_versions',
        constraint: 'scan_policy_versions_scanId_policyVersionId_key',
        columns: ['scanId', 'policyVersionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attack_runs',
        index: 'attack_runs_attackId_idx_26380785',
        columns: ['attackId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attack_runs',
        index: 'attack_runs_scanId_idx_7c201901',
        columns: ['scanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attack_runs',
        index: 'attack_runs_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attack_runs',
        index: 'attack_runs_success_idx_fbbde0a7',
        columns: ['success'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attacks',
        index: 'attacks_category_idx_f2600f8e',
        columns: ['category'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attacks',
        index: 'attacks_enabled_idx_7f014af8',
        columns: ['enabled'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attacks',
        index: 'attacks_severity_idx_5b070f41',
        columns: ['severity'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_policy_versions',
        index: 'scan_policy_versions_policyVersionId_idx_f879f80e',
        columns: ['policyVersionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_policy_versions',
        index: 'scan_policy_versions_scanId_idx_7c201901',
        columns: ['scanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scans',
        index: 'scans_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scans',
        index: 'scans_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scans',
        index: 'scans_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scans',
        index: 'scans_targetId_idx_9852d518',
        columns: ['targetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scans',
        index: 'scans_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attack_runs',
        foreignKey: {
          name: 'attack_runs_attackId_fkey',
          columns: ['attackId'],
          references: { schema: 'public', table: 'attacks', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attack_runs',
        foreignKey: {
          name: 'attack_runs_scanId_fkey',
          columns: ['scanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_policy_versions',
        foreignKey: {
          name: 'scan_policy_versions_policyVersionId_fkey',
          columns: ['policyVersionId'],
          references: { schema: 'public', table: 'policy_versions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_policy_versions',
        foreignKey: {
          name: 'scan_policy_versions_scanId_fkey',
          columns: ['scanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scans',
        foreignKey: {
          name: 'scans_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scans',
        foreignKey: {
          name: 'scans_targetId_fkey',
          columns: ['targetId'],
          references: { schema: 'public', table: 'targets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scans',
        foreignKey: {
          name: 'scans_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
