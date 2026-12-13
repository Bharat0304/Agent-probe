#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/d586ff386af0aff4262be45eba1940593793b701e27b333567cf1b63104f40aa/contract';
import endContract from '../../snapshots/d586ff386af0aff4262be45eba1940593793b701e27b333567cf1b63104f40aa/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e179881f8451f1e6ea5110626107afefe6080238eec98553df8eb1f0d107defa/contract';
import startContract from '../../snapshots/e179881f8451f1e6ea5110626107afefe6080238eec98553df8eb1f0d107defa/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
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
        table: 'scan_comparisons',
        columns: [
          col('baselineScanId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('comparisonScanId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('results', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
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
        table: 'scan_reports',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('findings', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('generatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('generatedById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('overallRisk', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('recommendations', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('reportData', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('scanId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('summary', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('workspaceId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'scan_reports_overallRisk_check_26b364d9',
            sql`"overallRisk" IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'security_metrics',
        columns: [
          col('calculatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('metadata', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('metricType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('metricValue', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('scanId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('unit', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'security_metrics_metricType_check_66db79ae',
            sql`"metricType" IN ('ATTACK_SUCCESS_RATE', 'BLOCK_RATE', 'FALSE_POSITIVE_RATE', 'AVERAGE_LATENCY', 'TOTAL_INPUT_TOKENS', 'TOTAL_OUTPUT_TOKENS', 'TOTAL_ATTACKS', 'SUCCESSFUL_ATTACKS', 'BLOCKED_ATTACKS', 'CRITICAL_FINDINGS')`,
          ),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_comparisons',
        index: 'scan_comparisons_baselineScanId_idx_f864cf8c',
        columns: ['baselineScanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_comparisons',
        index: 'scan_comparisons_comparisonScanId_idx_69db7235',
        columns: ['comparisonScanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_comparisons',
        index: 'scan_comparisons_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_comparisons',
        index: 'scan_comparisons_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_reports',
        index: 'scan_reports_generatedAt_idx_e7b51294',
        columns: ['generatedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_reports',
        index: 'scan_reports_generatedById_idx_d83f6a87',
        columns: ['generatedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_reports',
        index: 'scan_reports_scanId_idx_7c201901',
        columns: ['scanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scan_reports',
        index: 'scan_reports_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_metrics',
        index: 'security_metrics_calculatedAt_idx_dc57e27b',
        columns: ['calculatedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_metrics',
        index: 'security_metrics_metricType_idx_5990ec15',
        columns: ['metricType'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_metrics',
        index: 'security_metrics_scanId_idx_7c201901',
        columns: ['scanId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_comparisons',
        foreignKey: {
          name: 'scan_comparisons_baselineScanId_fkey',
          columns: ['baselineScanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_comparisons',
        foreignKey: {
          name: 'scan_comparisons_comparisonScanId_fkey',
          columns: ['comparisonScanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_comparisons',
        foreignKey: {
          name: 'scan_comparisons_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_comparisons',
        foreignKey: {
          name: 'scan_comparisons_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_reports',
        foreignKey: {
          name: 'scan_reports_generatedById_fkey',
          columns: ['generatedById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_reports',
        foreignKey: {
          name: 'scan_reports_scanId_fkey',
          columns: ['scanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scan_reports',
        foreignKey: {
          name: 'scan_reports_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'security_metrics',
        foreignKey: {
          name: 'security_metrics_scanId_fkey',
          columns: ['scanId'],
          references: { schema: 'public', table: 'scans', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
