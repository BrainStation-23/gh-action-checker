import { Global, Module } from '@nestjs/common';
import { Clock } from '../common/clock';
import { AppConfig, loadAppConfig } from './app-config';

/** Provides validated settings and the clock. Tests override both providers. */
@Global()
@Module({
  providers: [
    { provide: AppConfig, useFactory: () => loadAppConfig(process.env) },
    {
      provide: Clock,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => new Clock(config.timeZone),
    },
  ],
  exports: [AppConfig, Clock],
})
export class ConfigModule {}
