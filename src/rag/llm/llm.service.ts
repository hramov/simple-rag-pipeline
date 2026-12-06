import { Injectable } from '@nestjs/common';
import { type HttpClient, InjectHttpClient } from '@nestjs/http-client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LlmService {
  private readonly prefix = `Ответь на вопрос, опираясь ТОЛЬКО на документы ниже. Если в документах нет ответа — скажи, чего не хватает. Не используй свои знания. Указывай источники в формате [Документ N]`;

  constructor(
    @InjectHttpClient('llm') private readonly llm: HttpClient,
    private readonly configService: ConfigService,
  ) {}

  async generateAnswer(question: string, context: string): Promise<string> {
    const prompt = `
${this.prefix}

Документы:
${context}

Вопрос: ${question}`;

    const { data } = await this.llm.post<{ response: string }>('', {
      json: {
        model: this.configService.getOrThrow<string>('llm.model'),
        prompt,
        stream: false,
        options: {
          temperature: 0.1,
        },
      },
    });

    return data.response;
  }
}
