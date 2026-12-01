import './common/env.js';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());
  app.enableCors({
    origin: process.env.APP_URL ?? 'http://localhost:5180',
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
    .setTitle('WasteInEnergyOut Organic Feedstock Marketplace API')
    .setDescription('Supplier-first B2B organic waste-to-biogas marketplace REST API (Pune/PCMC MVP)')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT ?? 4100);
  await app.listen(port);
  console.log(`WasteInEnergyOut API listening on http://localhost:${port}/api/v1 (Docs: /api/docs)`);
}

bootstrap();
