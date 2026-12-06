import { Module } from '@nestjs/common';
import { type Duration, HttpClientModule } from '@nestjs/http-client';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EmbeddingService } from './embedding.service';

@Module({
  imports: [
    ConfigModule,
    HttpClientModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      name: 'embedding',
      useFactory: (configService: ConfigService) => ({
        baseUrl: configService.getOrThrow<string>('embedding.url'),
        timeout: configService.get<Duration>('embedding.timeout', '30s'),
      }),
    }),
  ],
  providers: [EmbeddingService],
  exports: [EmbeddingService],
})
export class EmbeddingsModule {}
