export class ChunkerService {
  /**
   * Режет страницу на чанки по структурным границам.
   * @param title - заголовок страницы (для контекстного префикса)
   * @param content - Markdown-текст страницы
   * @param maxTokens - максимальный размер чанка в токенах (грубая оценка)
   * @returns массив текстов чанков
   */
  chunk(title: string, content: string, maxTokens = 512): string[] {
    if (!content.trim()) return [];

    const chunks: string[] = [];
    const estimateTokens = (s: string) => Math.ceil(s.length / 3.5);

    const headerRegex = /^(#{2,3})\s+(.+)$/gm;
    const sections: Array<{ header: string; body: string }> = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = headerRegex.exec(content)) !== null) {
      if (lastIndex === 0 && match.index > 0) {
        sections.push({
          header: '',
          body: content.slice(0, match.index).trim(),
        });
      }
      const nextHeaderStart = (() => {
        const saved = headerRegex.lastIndex;
        const next = headerRegex.exec(content);
        headerRegex.lastIndex = saved;
        return next ? next.index : content.length;
      })();

      const headerLine = match[0].trim();
      const bodyStart = match.index + match[0].length;
      const body = content.slice(bodyStart, nextHeaderStart).trim();
      sections.push({ header: headerLine, body });
      lastIndex = nextHeaderStart;
      headerRegex.lastIndex = nextHeaderStart;
    }

    if (sections.length === 0) {
      sections.push({ header: '', body: content.trim() });
    }

    for (const section of sections) {
      const prefix = this.buildPrefix(title, section.header);
      const fullText = section.header
        ? `${section.header}\n${section.body}`
        : section.body;

      if (!fullText.trim()) continue;

      if (estimateTokens(prefix + fullText) <= maxTokens) {
        chunks.push(prefix + fullText);
        continue;
      }

      const paragraphs = fullText.split(/\n{2,}/);
      let buffer = prefix + (section.header ? `${section.header}\n` : '');

      for (const para of paragraphs) {
        const trimmed = para.trim();
        if (!trimmed) continue;

        if (trimmed.startsWith('|')) {
          if (buffer.trim() !== prefix.trim()) {
            chunks.push(buffer.trim());
            buffer = prefix;
          }
          chunks.push(prefix + trimmed);
          continue;
        }

        if (
          estimateTokens(buffer + '\n' + trimmed) > maxTokens &&
          buffer.trim().length > prefix.length + (section.header?.length ?? 0)
        ) {
          chunks.push(buffer.trim());
          buffer = prefix + (section.header ? `${section.header}\n` : '');
        }

        buffer += trimmed + '\n';
      }

      const remainder = buffer.trim();
      const minHeaderBuffer = (prefix + (section.header ?? '')).trim();
      if (remainder && remainder !== minHeaderBuffer) {
        chunks.push(remainder);
      }
    }

    return chunks.filter((c) => c.trim().length > 0);
  }

  private buildPrefix(title: string, header: string): string {
    const section = header ? header.replace(/^#{2,3}\s+/, '').trim() : '';
    return section
      ? `[Страница: ${title} > ${section}]\n`
      : `[Страница: ${title}]\n`;
  }
}
