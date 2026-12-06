import { Module } from '@nestjs/common';
import { type Duration, HttpClientModule } from '@nestjs/http-client';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LlmService } from './llm.service';

@Module({
  imports: [
    ConfigModule,
    HttpClientModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      name: 'llm',
      useFactory: (configService: ConfigService) => ({
        baseUrl: configService.getOrThrow<string>('llm.url'),
        timeout: configService.get<Duration>('llm.timeout', '30s'),
      }),
    }),
  ],
  providers: [LlmService],
  exports: [LlmService],
})
export class LlmModule {}
