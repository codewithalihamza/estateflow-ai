import './load-env';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app/app.module';
import { env } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: env.CORS_ORIGIN });
  await app.listen(env.API_PORT, env.API_HOST);
  console.log(`API listening on http://${env.API_HOST}:${env.API_PORT}`);
}

bootstrap();