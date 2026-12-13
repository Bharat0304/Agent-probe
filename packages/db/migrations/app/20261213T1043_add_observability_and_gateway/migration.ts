#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a67ae321fb7f28f71b2bea48b71198ed626e9865fe321c632dd1963be04fa2d7/contract';
import endContract from '../../snapshots/a67ae321fb7f28f71b2bea48b71198ed626e9865fe321c632dd1963be04fa2d7/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c6e833ea047f3d19ebc1e33ed9cccf29fb0a773c12b0019c4325066aa333422b/contract';
import startContract from '../../snapshots/c6e833ea047f3d19ebc1e33ed9cccf29fb0a773c12b0019c4325066aa333422b/contract.json' with { type: 'json' };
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
        table: 'gateway_decisions',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('evaluatedArguments', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('matchedRuleId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('toolExecutionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'gateway_decisions_action_check_dbd6f9a7',
            sql`"action" IN ('ALLOW', 'BLOCK', 'REQUIRE_APPROVAL')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'llm_calls',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('error', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('inputTokens', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('latencyMs', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('model', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('outputTokens', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('provider', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('request', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('response', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('traceId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'llm_calls_status_check_91efd13f',
            sql`"status" IN ('PENDING', 'SUCCEEDED', 'FAILED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'tool_executions',
        columns: [
          col('arguments', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('error', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('latencyMs', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('result', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('startedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('toolName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('traceId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'tool_executions_status_check_93cf9ef0',
            sql`"status" IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'BLOCKED', 'APPROVAL_REQUIRED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'traces',
        columns: [
          col('attackRunId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('metadata', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('startedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('RUNNING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('totalInputTokens', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('totalLatencyMs', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('totalOutputTokens', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('traceId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'traces_status_check_a1d46110',
            sql`"status" IN ('RUNNING', 'COMPLETED', 'FAILED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'gateway_decisions',
        constraint: 'gateway_decisions_toolExecutionId_key',
        columns: ['toolExecutionId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'traces',
        constraint: 'traces_attackRunId_key',
        columns: ['attackRunId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'traces',
        constraint: 'traces_traceId_key',
        columns: ['traceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'gateway_decisions',
        index: 'gateway_decisions_action_idx_cd0d2116',
        columns: ['action'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'gateway_decisions',
        index: 'gateway_decisions_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'gateway_decisions',
        index: 'gateway_decisions_matchedRuleId_idx_9f95ab64',
        columns: ['matchedRuleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'llm_calls',
        index: 'llm_calls_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'llm_calls',
        index: 'llm_calls_provider_model_idx_657c9a94',
        columns: ['provider', 'model'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'llm_calls',
        index: 'llm_calls_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'llm_calls',
        index: 'llm_calls_traceId_idx_8a719896',
        columns: ['traceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tool_executions',
        index: 'tool_executions_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tool_executions',
        index: 'tool_executions_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tool_executions',
        index: 'tool_executions_toolName_idx_227aa103',
        columns: ['toolName'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tool_executions',
        index: 'tool_executions_traceId_idx_8a719896',
        columns: ['traceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'traces',
        index: 'traces_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'traces',
        index: 'traces_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'gateway_decisions',
        foreignKey: {
          name: 'gateway_decisions_matchedRuleId_fkey',
          columns: ['matchedRuleId'],
          references: { schema: 'public', table: 'security_rules', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'gateway_decisions',
        foreignKey: {
          name: 'gateway_decisions_toolExecutionId_fkey',
          columns: ['toolExecutionId'],
          references: { schema: 'public', table: 'tool_executions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'llm_calls',
        foreignKey: {
          name: 'llm_calls_traceId_fkey',
          columns: ['traceId'],
          references: { schema: 'public', table: 'traces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tool_executions',
        foreignKey: {
          name: 'tool_executions_traceId_fkey',
          columns: ['traceId'],
          references: { schema: 'public', table: 'traces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'traces',
        foreignKey: {
          name: 'traces_attackRunId_fkey',
          columns: ['attackRunId'],
          references: { schema: 'public', table: 'attack_runs', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
