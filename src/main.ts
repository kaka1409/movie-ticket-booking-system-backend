import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Api prefix
  app.setGlobalPrefix('api/v1')

  // CORs Config
  app.enableCors({
    origin: ['http://localhost:3000'],
    Credential: true
  })
  
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
  }))
  
  await app.listen(process.env.PORT ?? 8080);
}
bootstrap();
