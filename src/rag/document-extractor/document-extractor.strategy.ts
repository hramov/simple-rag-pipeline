export interface DocumentExtractorStrategy<Settings> {
  extract(
    url: string,
    settings: Settings,
  ): Promise<{ title: string; content: string; externalId: string }>;

  isCorrectSettings(settings: unknown): settings is Settings;
}
