import { removeTempDir } from '../../src/tools/sqlite-database';
import { TEMPLATE_DIR_ENV } from './template';

export default function globalTeardown(): void {
  const dir = process.env[TEMPLATE_DIR_ENV];
  if (dir) removeTempDir(dir);
}
