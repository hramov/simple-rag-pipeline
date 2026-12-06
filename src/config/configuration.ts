export default () => ({
  port: parseInt(process.env.APP_PORT ?? '', 10) || 3000,
  database: {
    host: process.env.DATABASE_HOST,
    port: parseInt(process.env.DATABASE_PORT ?? '', 10) || 5432,
    db: process.env.DATABASE_NAME,
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
  },
  embedding: {
    url: process.env.EMBEDDING_URL,
    model: process.env.EMBEDDING_MODEL,
    timeout: process.env.EMBEDDING_TIMEOUT,
  },
  llm: {
    url: process.env.LLM_URL,
    model: process.env.LLM_MODEL,
    timeout: process.env.LLM_TIMEOUT,
  },
});
