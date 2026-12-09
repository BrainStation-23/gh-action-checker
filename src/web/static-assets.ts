import type { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';

/** Same relative depth from src/web and dist/web, so it works in tests and in the build. */
export const PUBLIC_DIR = join(__dirname, '..', '..', 'public');

export function serveStaticAssets(app: NestExpressApplication): void {
  app.useStaticAssets(PUBLIC_DIR);
}
