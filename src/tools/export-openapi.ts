/** Writes docs/api/openapi.yaml from the Swagger document, on a throw-away SQLite file. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { stringify } from 'yaml';
import { buildOpenApiDocument } from '../app.setup';
import { buildAppOnSqlite } from './app-factory';
import { createTempDir, removeTempDir } from './sqlite-database';

const OUTPUT_FILE = resolve(process.cwd(), 'docs', 'api', 'openapi.yaml');
const NO_LINE_WRAP = 0;

async function exportOpenApi(): Promise<void> {
  const tempDir = createTempDir();
  try {
    const app = await buildAppOnSqlite({ databaseFile: join(tempDir, 'export.db') });
    const yaml = stringify(buildOpenApiDocument(app), {
      lineWidth: NO_LINE_WRAP,
      aliasDuplicateObjects: false,
    });
    mkdirSync(dirname(OUTPUT_FILE), { recursive: true });
    writeFileSync(OUTPUT_FILE, yaml, 'utf8');
    await app.close();
    console.log(`Wrote ${OUTPUT_FILE}`);
  } finally {
    removeTempDir(tempDir);
  }
}

exportOpenApi().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
