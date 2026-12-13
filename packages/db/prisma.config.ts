import 'dotenv/config';
import pgvector from '@prisma/orm-extension-pgvector/control';
import { defineConfig as ormConfig, postgres18, postgresDriver } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

export default definePrismaConfig({
  orm: ormConfig({
    contract: {
      path: "./src/prisma/contract.prisma",
      requiredCapabilities: [...postgres18, ...postgresDriver],
    },
    extensions: [pgvector],
    db: {
      connection: process.env['DATABASE_URL']!,
    },
  }),
});
