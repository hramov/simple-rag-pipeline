import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { ScheduleModule } from '@nestjs/schedule';
import { RagModule } from './rag/rag.module';
import configuration from './config/configuration';
import { Chunk, Document, ExtractorSettings, TaskQueue } from './rag/entities';

@Module({
  imports: [
    // Dependencies
    ConfigModule.forRoot({
      load: [configuration],
    }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get<string>('database.user'),
        password: configService.get<string>('database.password'),
        database: configService.get<string>('database.db'),
        entities: [TaskQueue, Document, Chunk, ExtractorSettings],
        synchronize: true,
      }),
    }),
    EventEmitterModule.forRoot(),
    // App modules
    RagModule,
  ],
})
export class AppModule {}
