import { Module } from '@nestjs/common';
import { RagPipelineWorker } from './rag-pipeline-worker.service';
import { ChunkerService } from './chunker.service';
import { EmbeddingsModule } from '../embedding/embeddings.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Chunk, Document, ExtractorSettings, TaskQueue } from '../entities';
import { DocumentExtractorModule } from '../document-extractor/document-extractor.module';

@Module({
  imports: [
    EmbeddingsModule,
    TypeOrmModule.forFeature([TaskQueue, Document, Chunk, ExtractorSettings]),
    DocumentExtractorModule,
  ],
  providers: [RagPipelineWorker, ChunkerService],
})
export class PipelineModule {}
