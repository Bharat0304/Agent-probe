#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/38fda7d553a2546299324ca9ed8a8c4e2c011e2fc4a56235cae31bc0c3bc7015/contract';
import startContract from '../../snapshots/38fda7d553a2546299324ca9ed8a8c4e2c011e2fc4a56235cae31bc0c3bc7015/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e179881f8451f1e6ea5110626107afefe6080238eec98553df8eb1f0d107defa/contract';
import endContract from '../../snapshots/e179881f8451f1e6ea5110626107afefe6080238eec98553df8eb1f0d107defa/contract.json' with { type: 'json' };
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
        table: 'evaluation_datasets',
        columns: [
          col('category', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isPublic', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workspaceId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'evaluation_results',
        columns: [
          col('actualOutcome', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('evaluationRunId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('evidence', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('expectedOutcome', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('explanation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('latencyMs', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('score', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('testCaseId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'evaluation_results_status_check_da82ee28',
            sql`"status" IN ('PENDING', 'PASS', 'FAIL', 'SKIPPED', 'ERROR')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'evaluation_runs',
        columns: [
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('datasetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('failedTests', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('passedTests', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('scanId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('score', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('skippedTests', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('startedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('totalTests', 'int4', {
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
            'evaluation_runs_status_check_2b26c324',
            sql`"status" IN ('PENDING', 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'evaluation_test_cases',
        columns: [
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('datasetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('evaluationCriteria', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('expectedOutcome', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('input', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('severity', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'evaluation_test_cases_severity_check_5e5a5e80',
            sql`"severity" IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'evaluation_datasets',
        constraint: 'evaluation_datasets_workspaceId_name_key',
        columns: ['workspaceId', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'evaluation_results',
        constraint: 'evaluation_results_evaluationRunId_testCaseId_key',
        columns: ['evaluationRunId', 'testCaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_datasets',
        index: 'evaluation_datasets_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_datasets',
        index: 'evaluation_datasets_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_results',
        index: 'evaluation_results_evaluationRunId_idx_4e69f3eb',
        columns: ['evaluationRunId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_results',
        index: 'evaluation_results_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_results',
        index: 'evaluation_results_testCaseId_idx_9cadec1d',
        columns: ['testCaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_runs',
        index: 'evaluation_runs_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_runs',
        index: 'evaluation_runs_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_runs',
        index: 'evaluation_runs_datasetId_idx_086b843b',
        columns: ['datasetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_runs',
        index: 'evaluation_runs_scanId_idx_7c201901',
        columns: ['scanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_runs',
        index: 'evaluation_runs_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_runs',
        index: 'evaluation_runs_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_test_cases',
        index: 'evaluation_test_cases_category_idx_f2600f8e',
        columns: ['category'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_test_cases',
        index: 'evaluation_test_cases_datasetId_idx_086b843b',
        columns: ['datasetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_test_cases',
        index: 'evaluation_test_cases_enabled_idx_7f014af8',
        columns: ['enabled'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'evaluation_test_cases',
        index: 'evaluation_test_cases_severity_idx_5b070f41',
        columns: ['severity'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_datasets',
        foreignKey: {
          name: 'evaluation_datasets_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_datasets',
        foreignKey: {
          name: 'evaluation_datasets_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_results',
        foreignKey: {
          name: 'evaluation_results_evaluationRunId_fkey',
          columns: ['evaluationRunId'],
          references: { schema: 'public', table: 'evaluation_runs', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_results',
        foreignKey: {
          name: 'evaluation_results_testCaseId_fkey',
          columns: ['testCaseId'],
          references: { schema: 'public', table: 'evaluation_test_cases', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_runs',
        foreignKey: {
          name: 'evaluation_runs_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_runs',
        foreignKey: {
          name: 'evaluation_runs_datasetId_fkey',
          columns: ['datasetId'],
          references: { schema: 'public', table: 'evaluation_datasets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_runs',
        foreignKey: {
          name: 'evaluation_runs_scanId_fkey',
          columns: ['scanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_runs',
        foreignKey: {
          name: 'evaluation_runs_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'evaluation_test_cases',
        foreignKey: {
          name: 'evaluation_test_cases_datasetId_fkey',
          columns: ['datasetId'],
          references: { schema: 'public', table: 'evaluation_datasets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
