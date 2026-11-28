import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({ origin: process.env.FRONTEND_URL });
  // KHÔNG bật `enableImplicitConversion`: nó ép mọi giá trị theo kiểu khai báo
  // của DTO, nên `price: 3500000` (số) bị đổi thành chuỗi `"3500000"` và lọt
  // qua `@Matches` — tức là tiền vẫn nhận số thực ngược với `BR-MONEY-002`.
  // Các trường số (`page`, `limit`, `area`…) đã có `@Type(() => Number)`.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Phòng trọ VN API')
    .setDescription('Room rental platform API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(process.env.PORT ?? 8080);
  console.log(`Backend running at PORT: ${process.env.PORT ?? 8080}`);
}
void bootstrap();
