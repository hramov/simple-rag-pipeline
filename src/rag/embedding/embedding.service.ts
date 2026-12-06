import { Injectable } from '@nestjs/common';
import { type HttpClient, InjectHttpClient } from '@nestjs/http-client';
import { EmbeddingDto } from '../dto/embedding.dto';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EmbeddingService {
  constructor(
    @InjectHttpClient('embedding') private readonly embedding: HttpClient,
    private readonly configService: ConfigService,
  ) {}

  async process(chunks: string[]): Promise<number[][]> {
    const { data } = await this.embedding.post<EmbeddingDto>('', {
      json: {
        model: this.configService.getOrThrow<string>('embedding.model'),
        input: chunks,
      },
    });

    return data.embeddings;
  }
}
