import { DocumentExtractorStrategy } from './document-extractor.strategy';
import { Injectable, NotFoundException } from '@nestjs/common';
import { type HttpClient, InjectHttpClient } from '@nestjs/http-client';
import TurndownService from 'turndown';

export interface ConfluenceDocumentExtractorSettings {
  apiKey: string;
  baseUrl: string;
}

@Injectable()
export class ConfluenceDocumentExtractor implements DocumentExtractorStrategy<ConfluenceDocumentExtractorSettings> {
  constructor(@InjectHttpClient() private readonly http: HttpClient) {}

  isCorrectSettings(
    settings: unknown,
  ): settings is ConfluenceDocumentExtractorSettings {
    return !!(settings && typeof settings === 'object' && 'apiKey' in settings);
  }

  async extract(
    url: string,
    settings: ConfluenceDocumentExtractorSettings,
  ): Promise<{ title: string; content: string; externalId: string }> {
    const pageId = this.extractPageIdFromUrl(url);
    if (!pageId) {
      throw new NotFoundException(`Could not find page id from ${url}`);
    }

    const { data } = await this.http.get<{
      title: string;
      id: string;
      body: { storage: { value: string } };
    }>(this.buildUrl(settings.baseUrl, pageId), {
      headers: {
        Authorization: 'Bearer ' + settings.apiKey,
      },
    });

    const turndownService = new TurndownService();
    const content = turndownService.turndown(data.body.storage.value) as string;

    return { title: data.title, content, externalId: data.id };
  }

  private extractPageIdFromUrl(url: string): string | null {
    try {
      const parsed = new URL(url);
      const pagesMatch = parsed.pathname.match(/\/pages\/(\d+)(?:\/|$)/);
      if (pagesMatch) {
        return pagesMatch[1];
      }
      return null;
    } catch {
      return null;
    }
  }

  private buildUrl(
    baseUrl: string,
    pageId: string,
    expand: string[] = ['body.storage'],
  ): string {
    const url = new URL(
      `/rest/api/content/${encodeURIComponent(pageId)}`,
      baseUrl,
    );

    url.searchParams.set('expand', expand.join(','));

    return url.toString();
  }
}
