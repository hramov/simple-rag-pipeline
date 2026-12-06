<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>RAG Service — README</title>
<style>
  :root {
    --bg: #0d1117; --fg: #c9d1d9; --muted: #8b949e;
    --accent: #58a6ff; --border: #30363d; --code-bg: #161b22;
    --green: #3fb950; --yellow: #d29922;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.6;
  }
  .container { max-width: 860px; margin: 0 auto; padding: 40px 24px 80px; }
  h1, h2, h3 { color: #fff; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
  h1 { font-size: 2em; border-bottom: 2px solid var(--accent); }
  h2 { margin-top: 48px; font-size: 1.5em; }
  h3 { margin-top: 32px; font-size: 1.2em; border-bottom: none; }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }
  code {
    background: var(--code-bg); padding: 2px 6px; border-radius: 4px;
    font-family: "SF Mono", Consolas, Monaco, monospace; font-size: 0.9em;
    color: #f0c000;
  }
  pre {
    background: var(--code-bg); padding: 16px; border-radius: 8px;
    overflow-x: auto; border: 1px solid var(--border);
  }
  pre code { background: none; padding: 0; color: var(--fg); }
  ul, ol { padding-left: 24px; }
  li { margin: 6px 0; }
  table { border-collapse: collapse; width: 100%; margin: 16px 0; }
  th, td { border: 1px solid var(--border); padding: 8px 12px; text-align: left; }
  th { background: var(--code-bg); }
  .toc {
    background: var(--code-bg); border: 1px solid var(--border);
    border-radius: 8px; padding: 16px 24px; margin: 24px 0;
  }
  .toc ul { margin: 0; }
  hr { border: none; border-top: 1px solid var(--border); margin: 32px 0; }
  .badge {
    display: inline-block; padding: 2px 8px; border-radius: 12px;
    font-size: 0.75em; background: var(--green); color: #000;
    font-weight: 600; margin-left: 8px; vertical-align: middle;
  }
</style>
</head>
<body>
<div class="container">

<h1>RAG Service <span class="badge">NestJS</span></h1>

<p>Сервис для семантического поиска и генерации ответов по документации из внешних источников. Извлекает страницы через настраиваемые экстракторы, превращает их в векторные эмбеддинги, хранит в PostgreSQL с расширением <code>pgvector</code> и позволяет задавать вопросы по содержимому базы знаний.</p>

<div class="toc">
  <strong>Содержание</strong>
  <ul>
    <li><a href="#features">Что умеет</a></li>
    <li><a href="#architecture">Архитектура</a></li>
    <li><a href="#stack">Стек</a></li>
    <li><a href="#quickstart">Быстрый старт</a></li>
    <li><a href="#api">API</a></li>
    <li><a href="#components">Ключевые компоненты</a></li>
    <li><a href="#notes">Важные нюансы</a></li>
    <li><a href="#testing">Тестирование</a></li>
    <li><a href="#reading">Что почитать</a></li>
  </ul>
</div>

<h2 id="features">🎯 Что умеет</h2>
<ul>
  <li><strong>Извлекает</strong> страницы из внешних источников через фабрику экстракторов (Confluence, и другие — по мере добавления).</li>
  <li><strong>Конвертирует</strong> содержимое в Markdown (для Confluence — Storage Format в Markdown).</li>
  <li><strong>Режет</strong> страницы на чанки по структурным границам (заголовки, параграфы, таблицы) с сохранением контекста.</li>
  <li><strong>Векторизует</strong> чанки через локальный embedding-сервер и сохраняет в <code>pgvector</code>.</li>
  <li><strong>Ищет</strong> релевантные чанки по косинусному расстоянию (HNSW-индекс).</li>
  <li><strong>Генерирует</strong> ответ на вопрос, опираясь только на найденные документы (RAG).</li>
  <li><strong>Переиндексирует</strong> только изменившиеся страницы (по хэшу содержимого).</li>
</ul>

<h2 id="architecture">🏗️ Архитектура</h2>
<pre><code>┌─────────────────┐
│  Source (enum)  │
└────────┬────────┘
         │
         ▼
┌─────────────────────┐
│ ExtractorFactory    │──▶ ConfluenceExtractor
│ (getExtractor)      │──▶ ... (другие экстракторы)
└────────┬────────────┘
         │
         ▼
┌─────────────┐    ┌──────────────┐    ┌─────────────┐
│  Extractor  │───▶│   Chunker    │───▶│  Embedding  │
│ (HTTP-клиент│    │ (структурный │    │  (локальный │
│  к источнику│    │   чанкинг)   │    │   сервер)   │
└─────────────┘    └──────────────┘    └─────────────┘
                                              │
                                              ▼
                                       ┌─────────────┐
                                       │  PostgreSQL │
                                       │  + pgvector │
                                       └─────────────┘
                                              │
                                              ▼
┌─────────────┐    ┌──────────────┐    ┌─────────────┐
│  LLM (RAG)  │◀───│   Retriever  │◀───│  Query API  │
│             │    │ (cosine top-k)│    │  (NestJS)   │
└─────────────┘    └──────────────┘    └─────────────┘</code></pre>

<h2 id="stack">📦 Стек</h2>
<ul>
  <li><strong>NestJS</strong> — фреймворк для API.</li>
  <li><strong>TypeORM</strong> — ORM для PostgreSQL.</li>
  <li><strong>PostgreSQL 15+</strong> с расширением <code>pgvector</code>.</li>
  <li><strong>Ollama</strong> — локальный сервер для эмбеддингов и генерации (модели задаются в конфиге).</li>
  <li><strong>HTTP-клиент</strong> (<code>@nestjs/http-client</code>) — для вызовов внешних источников, embedding- и LLM-серверов.</li>
  <li><strong>turndown</strong> — конвертер Confluence Storage Format в Markdown (для Confluence-экстрактора).</li>
</ul>

<h2 id="quickstart">🚀 Быстрый старт</h2>

<h3>1. Поднимите PostgreSQL с pgvector</h3>
<pre><code>docker run -d --name pgvector \
  -e POSTGRES_PASSWORD=password \
  -v pgdata:/var/lib/postgresql/data \
  -p 5432:5432 \
  pgvector/pgvector:pg15</code></pre>
<p>Включите расширение:</p>
<pre><code>CREATE EXTENSION IF NOT EXISTS vector;</code></pre>

<h3>2. Поднимите Ollama и скачайте модели</h3>
<pre><code>docker run -d --name ollama -p 11434:11434 -v ollama:/root/.ollama ollama/ollama</code></pre>
<p>Имена моделей задаются в конфиге, а не в коде. Скачайте те, что указаны в вашем <code>.env</code>:</p>
<pre><code>docker exec -it ollama ollama pull &lt;embedding-модель&gt;
docker exec -it ollama ollama pull &lt;llm-модель&gt;</code></pre>

<h3>3. Настройте переменные окружения</h3>
<p>Создайте <code>.env</code>. Имена моделей, URL и таймауты задаются здесь:</p>
<pre><code># Database
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=password
DATABASE_DB=rag

EMBEDDING_URL=&lt;адрес embedding модели (/api/embed)&gt;
EMBEDDING_MODEL=&lt;имя-embedding-модели&gt;
LLM_URL=&lt;адрес LLM модели (/api/generate)&gt;
LLM_MODEL=&lt;имя-llm-модели&gt;</code></pre>

<h3>4. Запустите приложение</h3>
<pre><code>npm install
npm run start:dev</code></pre>

<h3>5. Добавьте параметры для экстрактора</h3>
См. описание API

<h2 id="api">API</h2>

<h3>POST /rag/add-settings</h3>
<p>Добавляет настройку для экстрактора</p>
<pre><code>
{
    "type": "confluence",
    "settings": {
        "apiKey": "API_KEY"
    }
}
</code></pre>

<h3>GET /rag/related?query=&lt;текст&gt;</h3>
<p>Семантический поиск по документации. Возвращает top-10 чанков с similarity.</p>
<pre><code>curl "http://localhost:3000/chunks/related?query=как%20сменить%20email"</code></pre>
<p>Ответ:</p>
<pre><code>[
  {
    "id": 42,
    "content": "[Страница: Настройка профиля > Изменение email]\n...",
    "chunkIndex": 0,
    "documentId": 5,
    "documentTitle": "Настройка профиля",
    "similarity": 0.87
  }
]</code></pre>

<h3>GET /rag/search?query=&lt;текст&gt;</h3>
<p>RAG-ответ на вопрос. Находит релевантные чанки и генерирует ответ через LLM.</p>

<h2 id="components">🔧 Ключевые компоненты</h2>

<h3>ExtractorFactory</h3>
<p>Фабрика, которая по типу источника (<code>Source</code>) возвращает нужный экстрактор. Реализована как <code>@Injectable</code> и внедряется в сервисы. Добавление нового источника — это новый экстрактор + ветка в <code>switch</code> фабрики, без изменения остального пайплайна.</p>
<pre><code>@Injectable()
export class DocumentExtractorFactory {
  constructor(private readonly confluenceExtractor: ConfluenceExtractor) {}

    getExtractor(type: Source) {
        switch (type) {
            case Source.Confluence:
                return this.confluenceExtractor;
            default:
                throw new NotFoundException(`Unknown extractor type: ${type}`);
        }
    }

}</code></pre>

<h3>ConfluenceExtractor</h3>
<p>Извлекает страницы через простой HTTP-клиент (<code>@nestjs/http-client</code>), без специализированных библиотек. Аутентификация — Basic Auth (email + API-токен) для Cloud или Bearer Token (PAT) для Data Center. Тело запрашивается с <code>expand=body.storage</code>, затем конвертируется в Markdown через <code>cf2md</code>.</p>

<h3>ChunkerService</h3>
<p>Режет Markdown на чанки по структурным границам:</p>
<ul>
  <li>Заголовки <code>H2/H3</code> — естественные границы секций.</li>
  <li>Параграфы — fallback, если секция слишком длинная.</li>
  <li>Таблицы не разрываются.</li>
  <li>Каждый чанк получает префикс <code>[Страница: ... &gt; Секция]</code> для контекста.</li>
</ul>
<p>Размер чанка по умолчанию — <strong>512 токенов</strong>, перекрытие — 10–15%.</p>

<h3>EmbeddingService</h3>
<p>Векторизует текст через локальный embedding-сервер. Модель задаётся в конфиге (<code>EMBEDDING_MODEL</code>), а не в коде. Для моделей, требующих префиксы (например, <code>nomic-embed-text</code>), используйте <code>search_document: </code> при индексации и <code>search_query: </code> для запросов — иначе качество поиска падает.</p>

<h3>RetrieverService</h3>
<p>Ищет top-k чанков по косинусному расстоянию через <code>pgvector</code>. Использует HNSW-индекс с <code>vector_cosine_ops</code> — <strong>оператор в запросе (<code>&lt;=&gt;</code>) должен совпадать с оператором в индексе</strong>, иначе индекс не будет использован.</p>

<h3>GenerateService</h3>
<p>Собирает промпт из найденных чанков и вопроса, отправляет в LLM. Модель задаётся в конфиге (<code>LLM_MODEL</code>). Промпт содержит жёсткую инструкцию: «отвечай только на основе документов, если ответа нет — скажи Не знаю».</p>

<h2 id="notes">⚠️ Важные нюансы</h2>

<h3>Нормализация векторов</h3>
<p>Векторы нормализуются <strong>до</strong> сохранения в БД (приведение к длине 1). Это позволяет использовать скалярное произведение вместо косинуса и ускоряет поиск. Нормализуйте и документы, и запросы <strong>одинаково</strong> — один раз.</p>

<h3>Инкрементальная переиндексация</h3>
<p>Для каждой страницы считается <code>content_hash</code> (SHA-256 от нормализованного Markdown). При переиндексации сравнивайте новый хэш с сохранённым: если совпал — пропускайте страницу. Это экономит токены и время.</p>

<h3>Смена embedding-модели</h3>
<p>Если вы меняете модель эмбеддингов, <strong>все векторы нужно пересчитать</strong> — они в разных пространствах. Размерность колонки <code>vector(N)</code> должна совпадать с размерностью новой модели.</p>

<h3>Метрика индекса и запроса</h3>
<p>Если индекс создан с <code>vector_cosine_ops</code>, а вы ищете через <code>&lt;-&gt;</code> (L2), PostgreSQL сделает seq scan вместо index scan. Метрика в <code>ORDER BY</code> и в индексе должны совпадать.</p>

<h3>Добавление нового источника</h3>
<p>Пайплайн не привязан к Confluence. Чтобы добавить новый источник, реализуйте экстрактор с общим интерфейсом (например, <code>extract(url): Promise&lt;Page&gt;</code>) и добавьте ветку в <code>DocumentExtractorFactory</code>. Остальные компоненты (чанкер, эмбеддинги, ретривер, генератор) остаются без изменений.</p>

<h2 id="reading">📚 Что почитать</h2>
<ul>
  <li><a href="https://github.com/pgvector/pgvector">pgvector README</a> — операторы, индексы, тюнинг.</li>
  <li><a href="https://github.com/ollama/ollama/blob/main/docs/api.md">Ollama API</a> — эндпоинты для эмбеддингов и генерации.</li>
  <li><a href="https://developer.atlassian.com/cloud/confluence/rest/">Confluence REST API</a> — content, expand, body.storage.</li>
  <li><a href="https://github.com/nestjs/http-client">@nestjs/http-client</a> — именованные клиенты и динамическая конфигурация.</li>
</ul>

<h2>Доделать</h2>
<ul>
    <li>Авторизация</li>
    <li>Rate-limiting</li>
    <li>Billing</li>
</ul>

<hr>
<p style="color: var(--muted); font-size: 0.9em;">Лицензия: MIT</p>

</div>
</body>
</html>