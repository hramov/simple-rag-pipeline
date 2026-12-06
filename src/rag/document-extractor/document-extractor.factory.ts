import { Injectable, NotFoundException } from '@nestjs/common';

import { ConfluenceDocumentExtractor } from './confluence.document-extractor';
import { Source } from '../entities';

@Injectable()
export class DocumentExtractorFactory {
  constructor(
    private readonly confluenceExtractor: ConfluenceDocumentExtractor,
  ) {}

  getExtractor(extractorType: Source) {
    switch (extractorType) {
      case Source.Confluence:
        return this.confluenceExtractor;
      default: {
        const _: never = extractorType;
        throw new NotFoundException(`Could not find extractor type`);
      }
    }
  }
}
