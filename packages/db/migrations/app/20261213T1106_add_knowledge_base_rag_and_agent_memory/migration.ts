#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/38fda7d553a2546299324ca9ed8a8c4e2c011e2fc4a56235cae31bc0c3bc7015/contract';
import endContract from '../../snapshots/38fda7d553a2546299324ca9ed8a8c4e2c011e2fc4a56235cae31bc0c3bc7015/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f85294f5ac6932084c2d497db56218a5cadf67e18147a40d50aec5cfba91fda0/contract';
import startContract from '../../snapshots/f85294f5ac6932084c2d497db56218a5cadf67e18147a40d50aec5cfba91fda0/contract.json' with { type: 'json' };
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
        table: 'agent_memories',
        columns: [
          col('content', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('embedding', 'vector(1536)', {
            codecRef: { codecId: 'pg/vector@1', typeParams: { length: 1536 } },
          }),
          col('expiresAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('importance', 'float8', {
            notNull: true,
            default: lit(0.5),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('memoryType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('metadata', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('targetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workspaceId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'agent_memories_memoryType_check_794aaa26',
            sql`"memoryType" IN ('GENERAL', 'SECURITY_FINDING', 'TARGET_CONTEXT', 'SECURITY_PATTERN', 'PREFERENCE')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'document_chunks',
        columns: [
          col('chunkIndex', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('content', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('documentId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('embedding', 'vector(1536)', {
            codecRef: { codecId: 'pg/vector@1', typeParams: { length: 1536 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('metadata', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('tokenCount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'knowledge_bases',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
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
        table: 'knowledge_documents',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('filePath', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('knowledgeBaseId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('metadata', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('mimeType', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sourceType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sourceUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'knowledge_documents_sourceType_check_3145991e',
            sql`"sourceType" IN ('FILE_UPLOAD', 'URL_IMPORT', 'MANUAL_ENTRY')`,
          ),
          checkExpression(
            'knowledge_documents_status_check_48358bb5',
            sql`"status" IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'document_chunks',
        constraint: 'document_chunks_documentId_chunkIndex_key',
        columns: ['documentId', 'chunkIndex'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'knowledge_bases',
        constraint: 'knowledge_bases_workspaceId_name_key',
        columns: ['workspaceId', 'name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'agent_memories',
        index: 'agent_memories_expiresAt_idx_6b6b8c10',
        columns: ['expiresAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'agent_memories',
        index: 'agent_memories_importance_idx_d8c1c450',
        columns: ['importance'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'agent_memories',
        index: 'agent_memories_memoryType_idx_bd6c3516',
        columns: ['memoryType'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'agent_memories',
        index: 'agent_memories_targetId_idx_9852d518',
        columns: ['targetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'agent_memories',
        index: 'agent_memories_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'document_chunks',
        index: 'document_chunks_documentId_idx_825ef746',
        columns: ['documentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'knowledge_bases',
        index: 'knowledge_bases_workspaceId_idx_ba65f874',
        columns: ['workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'knowledge_documents',
        index: 'knowledge_documents_knowledgeBaseId_idx_270cbc2b',
        columns: ['knowledgeBaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'knowledge_documents',
        index: 'knowledge_documents_sourceType_idx_d8b2a801',
        columns: ['sourceType'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'knowledge_documents',
        index: 'knowledge_documents_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'agent_memories',
        foreignKey: {
          name: 'agent_memories_targetId_fkey',
          columns: ['targetId'],
          references: { schema: 'public', table: 'targets', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'agent_memories',
        foreignKey: {
          name: 'agent_memories_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'document_chunks',
        foreignKey: {
          name: 'document_chunks_documentId_fkey',
          columns: ['documentId'],
          references: { schema: 'public', table: 'knowledge_documents', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'knowledge_bases',
        foreignKey: {
          name: 'knowledge_bases_workspaceId_fkey',
          columns: ['workspaceId'],
          references: { schema: 'public', table: 'workspaces', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'knowledge_documents',
        foreignKey: {
          name: 'knowledge_documents_knowledgeBaseId_fkey',
          columns: ['knowledgeBaseId'],
          references: { schema: 'public', table: 'knowledge_bases', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
