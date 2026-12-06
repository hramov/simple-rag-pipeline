import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Query,
} from '@nestjs/common';
import { AddDocumentDto } from './dto/document.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractorSettings, TaskQueue, TaskStatus } from './entities';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DocumentAddedEvent } from './events/document-added.event';
import { AddSettingsDto } from './dto/add-settings.dto';
import { EmbeddingService } from './embedding';
import { normalizeVector } from './utils';
import { LlmService } from './llm';

@Controller('/rag')
export class RagController {
  constructor(
    @InjectRepository(TaskQueue)
    private taskQueueRepository: Repository<TaskQueue>,
    private eventEmitter: EventEmitter2,
    @InjectRepository(ExtractorSettings)
    private extractorSettingsRepository: Repository<ExtractorSettings>,
    private readonly embedding: EmbeddingService,
    private readonly dataSource: DataSource,
    private readonly llmService: LlmService,
  ) {}

  @Get('/related')
  async getRelated(@Query('query') query: string) {
    if (!query?.trim()) {
      return [];
    }

    const vectors = await this.embedding.process([`search_query: ${query}`]);

    const normalized = normalizeVector(vectors[0]);

    const rows = await this.dataSource.query<
      {
        id: number;
        documentId: string;
        documentTitle: string;
        similarity: number;
        text: string;
        chunkIndex: number;
      }[]
    >(
      `
          SELECT c.id,
                 c.text,
                 c."chunkIndex",
                 c."documentId",
                 d.title                       AS "documentTitle",
                 1 - (c.vector <=> $1::vector) AS similarity
          FROM chunk c
                   JOIN document d ON d.id = c."documentId"
          ORDER BY c.vector <=> $1::vector
              LIMIT 10
      `,
      [JSON.stringify(normalized)],
    );

    return rows.map((row) => ({
      id: row.id,
      text: row.text,
      chunkIndex: row.chunkIndex,
      documentId: row.documentId,
      documentTitle: row.documentTitle,
      similarity: Number(row.similarity),
    }));
  }

  @Get('/search')
  async search(@Query('query') query: string) {
    const topRelated = await this.getRelated(query);
    if (!topRelated.length) {
      throw new NotFoundException(`Could not find any related documents`);
    }

    const context = topRelated
      .map(
        (chunk, i) =>
          `[Документ ${i + 1}: ${chunk.documentTitle}]\n${chunk.text}`,
      )
      .join('\n\n');

    return this.llmService.generateAnswer(query, context);
  }

  @Post('/add')
  async addDocument(@Body() params: AddDocumentDto) {
    const task = this.taskQueueRepository.create({
      url: params.url,
      source: params.source,
      status: TaskStatus.Pending,
      createdAt: new Date(),
    });
    await this.taskQueueRepository.insert(task);
    this.eventEmitter.emit('document.added', new DocumentAddedEvent());
  }

  @Post('/add-settings')
  async addSettings(@Body() params: AddSettingsDto) {
    const settings = this.extractorSettingsRepository.create(params);
    await this.extractorSettingsRepository.upsert(settings, {
      upsertType: 'on-conflict-do-update',
      conflictPaths: ['type'],
    });
  }
}
