import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Graceful shutdown — closes DB pool, Socket.IO, BullMQ workers on SIGINT/SIGTERM
  app.enableShutdownHooks();
  app.enableCors({
    origin: true,
    credentials: true,
  });
  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Global guards, pipes, interceptors, filters
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Swagger / OpenAPI
  const config = new DocumentBuilder()
    .setTitle('PetSpot API')
    .setDescription(
      '## PetSpot Backend API\n\n' +
      'All endpoints are prefixed with `/api/v1`.\n\n' +
      '**Authentication:** Use `Authorization: Bearer <access_token>` obtained from `POST /auth/login`.\n\n' +
      '**Response envelope:** All 2xx responses are wrapped: `{ status: "success", data: <payload> }`.\n\n' +
      '**Error envelope:** All errors return: `{ status: "error", code: string, message: string }`.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste the access_token from POST /auth/login',
      },
      'access-token',
    )
    .setContact('PetSpot Dev', '', 'dev@petspot.app')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api-docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,   // keeps the token between page refreshes
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
      docExpansion: 'none',         // start collapsed for clarity
      filter: true,                 // enables the endpoint search bar
      displayRequestDuration: true, // shows how long each request took
    },
    customSiteTitle: 'PetSpot API Docs',
  });

  await app.listen(process.env['PORT'] ?? 3001, '0.0.0.0');

  // Graceful shutdown (SIGINT / SIGTERM)
  process.on('SIGINT', async () => {
    console.log('Shutting down gracefully...');
    await app.close();
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await app.close();
    process.exit(0);
  });
}

bootstrap();
