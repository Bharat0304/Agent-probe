#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/d586ff386af0aff4262be45eba1940593793b701e27b333567cf1b63104f40aa/contract';
import startContract from '../../snapshots/d586ff386af0aff4262be45eba1940593793b701e27b333567cf1b63104f40aa/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e19934d15c3ba74b3f34347ebc416e04a05b59c27914c9edff387a2b0bade983/contract';
import endContract from '../../snapshots/e19934d15c3ba74b3f34347ebc416e04a05b59c27914c9edff387a2b0bade983/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [this.dropNotNull({ schema: 'public', table: 'users', column: 'passwordHash' })];
  }
}

MigrationCLI.run(import.meta.url, M);
