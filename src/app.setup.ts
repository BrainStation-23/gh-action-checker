import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { createValidationPipe } from './common/validation';
import { AppConfig } from './config/app-config';
import { serveStaticAssets } from './web/static-assets';

export const API_PREFIX = 'api/v1';
export const SWAGGER_PATH = 'api/docs';

/** Everything that is not a module: used by main.ts, the tests and the OpenAPI export alike. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(AppConfig);
  app.use(helmet());
  app.enableCors({ origin: config.corsOrigins.length > 0 ? config.corsOrigins : false });
  app.useBodyParser('json', { limit: config.bodyLimit });
  app.setGlobalPrefix(API_PREFIX, { exclude: ['health'] });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
  serveStaticAssets(app);
  SwaggerModule.setup(SWAGGER_PATH, app, buildOpenApiDocument(app));
}

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const options = new DocumentBuilder()
    .setTitle('Leave Management API')
    .setDescription('Acme Textiles leave management. Dates are YYYY-MM-DD in Asia/Dhaka.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, options);
}
