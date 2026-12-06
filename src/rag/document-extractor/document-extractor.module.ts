import { Module } from '@nestjs/common';
import { ConfluenceDocumentExtractor } from './confluence.document-extractor';
import { ConfigModule } from '@nestjs/config';
import { HttpClientModule } from '@nestjs/http-client';
import { DocumentExtractorFactory } from './document-extractor.factory';

@Module({
  providers: [ConfluenceDocumentExtractor, DocumentExtractorFactory],
  imports: [ConfigModule, HttpClientModule.register()],
  exports: [DocumentExtractorFactory],
})
export class DocumentExtractorModule {}
