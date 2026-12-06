import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EmbeddingService } from '../embedding';
import { ChunkerService } from './chunker.service';
import {
  Chunk,
  Document,
  ExtractorSettings,
  Source,
  TaskQueue,
  TaskStatus,
} from '../entities';
import { DocumentExtractorFactory } from '../document-extractor/document-extractor.factory';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, LessThan, Not, Repository } from 'typeorm';
import { createHash } from 'node:crypto';
import { Cron, CronExpression } from '@nestjs/schedule';
import { normalizeVector } from '../utils';

@Injectable()
export class RagPipelineWorker implements OnApplicationBootstrap {
  private workerCount = 5;
  private readonly abortController: AbortController;
  private readonly abortSignal: AbortSignal;
  private readonly batchSize: number;
  private readonly tasksSize: number;
  private extractorSettings: Map<Source, ExtractorSettings>;
  private readonly maxAttempts = 3;
  private readonly staleThreshold = new Date(Date.now() - 10 * 60 * 1000);

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly chunkerService: ChunkerService,
    @InjectRepository(Document)
    private documentRepository: Repository<Document>,
    @InjectRepository(ExtractorSettings)
    private extractorSettingsRepository: Repository<ExtractorSettings>,
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
    private readonly documentExtractorFactory: DocumentExtractorFactory,
  ) {
    this.abortController = new AbortController();
    this.abortSignal = this.abortController.signal;
    this.batchSize = 500;
    this.tasksSize = 1;
  }

  async onApplicationBootstrap() {
    this.extractorSettings = (
      await this.extractorSettingsRepository.find()
    ).reduce(
      (acc, curr) => acc.set(curr.type, curr),
      new Map<Source, ExtractorSettings>(),
    );

    for (let i = 0; i < this.workerCount; i++) {
      this.pipeline().catch((err) => console.log('Unexpected error', err));
    }
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  private async taskReaper() {
    await this.dataSource.transaction(async (manager) => {
      const orphanedTasks = await manager.find(TaskQueue, {
        where: {
          status: TaskStatus.Pending,
          claimedAt: LessThan(this.staleThreshold),
        },
        lock: {
          mode: 'pessimistic_write',
          onLocked: 'skip_locked',
        },
        order: {
          createdAt: 'ASC',
        },
        take: this.tasksSize,
      });

      for (const task of orphanedTasks) {
        task.claimedAt = undefined;
        task.finishedAt = undefined;
        task.status = TaskStatus.Pending;
      }

      if (orphanedTasks.length > 0) {
        await manager.save(orphanedTasks);
      }
    });
  }

  private async pipeline() {
    while (!this.abortSignal.aborted) {
      await this.dataSource.transaction(async (manager) => {
        const tasks = await manager.find(TaskQueue, {
          where: [
            {
              status: TaskStatus.Pending,
              claimedAt: IsNull(),
            },
            {
              status: TaskStatus.Error,
              finishedAt: Not(IsNull()),
            },
          ],
          lock: {
            mode: 'pessimistic_write',
            onLocked: 'skip_locked',
          },
          order: {
            createdAt: 'ASC',
          },
          take: this.tasksSize,
        });

        for (const task of tasks) {
          try {
            task.claimedAt = new Date();
            const { document, content } = await this.loadDocumentContent(task);
            const chunks = this.chunksOf(document.title, content);
            const embeddings = await this.getEmbeddingsForChunks(chunks);
            await this.loadChunksToDatabase(chunks, embeddings, document.id);
            task.status = TaskStatus.Success;
            task.error = undefined;
          } catch (err: any) {
            if (task.attempts > this.maxAttempts) {
              task.status = TaskStatus.Terminate;
            } else {
              task.attempts += 1;
              task.status = TaskStatus.Error;
              task.error = err instanceof Error ? err.message : String(err);
            }
          } finally {
            task.finishedAt = new Date();
          }
        }

        if (tasks.length > 0) {
          await manager.save(tasks);
        } else {
          await this.eventEmitter.waitFor('document.added');
        }
      });
    }
  }

  private async loadChunksToDatabase(
    chunks: string[],
    embeddings: number[][],
    documentId: number,
  ): Promise<void> {
    if (chunks.length !== embeddings.length) {
      throw new BadRequestException(
        `Unmatched: ${chunks.length} chunks against ${embeddings.length} vectors`,
      );
    }

    const document = await this.documentRepository.findOne({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException(`Document ${documentId} not found`);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(Chunk, { document: { id: documentId } });

      const entities = chunks.map((content, index) =>
        manager.create(Chunk, {
          text: content,
          vector: normalizeVector(embeddings[index]),
          chunkIndex: index,
          document,
        }),
      );

      for (let i = 0; i < entities.length; i += this.batchSize) {
        await manager.save(entities.slice(i, i + this.batchSize));
      }
    });
  }

  private async loadDocumentContent(
    task: TaskQueue,
  ): Promise<{ document: Document; content: string }> {
    const extractor = this.documentExtractorFactory.getExtractor(task.source);
    const settings = this.extractorSettings.get(task.source);

    if (!settings) {
      throw new BadRequestException(
        `Could not find settings for source "${task.source}"`,
      );
    }

    if (!extractor.isCorrectSettings(settings.settings)) {
      throw new BadRequestException(
        `Settings for source "${task.source}" incorrect`,
      );
    }

    const { externalId, title, content } = await extractor.extract(
      task.url,
      settings.settings,
    );

    const document = this.documentRepository.create({
      externalId,
      title,
      source: task.source,
      updatedAt: new Date(),
      url: task.url,
      hash: this.contentHash(content),
    });

    await this.documentRepository.upsert(document, {
      conflictPaths: ['source', 'externalId'],
      upsertType: 'on-conflict-do-update',
    });

    return {
      document,
      content,
    };
  }

  private chunksOf(title: string, content: string): string[] {
    return this.chunkerService.chunk(title, content);
  }

  private async getEmbeddingsForChunks(chunks: string[]): Promise<number[][]> {
    return this.embeddingService.process(chunks);
  }

  private contentHash(markdown: string): string {
    const normalized = markdown
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return createHash('sha256').update(normalized, 'utf8').digest('hex');
  }
}
