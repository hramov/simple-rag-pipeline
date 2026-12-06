import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Chunk, Document, ExtractorSettings, TaskQueue } from './entities';
import { RagController } from './rag.controller';
import { PipelineModule } from './pipeline/pipeline.module';
import { EmbeddingsModule } from './embedding/embeddings.module';
import { LlmModule } from './llm/llm.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TaskQueue, Document, Chunk, ExtractorSettings]),
    PipelineModule,
    EmbeddingsModule,
    LlmModule,
  ],
  controllers: [RagController],
})
export class RagModule {}
