export interface Chunk {
  documentId: string;
  documentTitle: string;
  seq: number;
  text: string;
  embeddings: number[];
}

export interface Document {
  id: string;
  lastUpdated: Date;
}

export interface RagPipeline {
  getUpdatedDocuments(batchSize: number): Promise<Document[]>;

  loadDocument(documentId: string): Promise<string>;

  chunksOf(document: string): string[];

  getEmbeddingsForChunks(chunks: string[]): Promise<number[][]>;

  loadChunksToDatabase(chunks: Chunk[]): Promise<void>;
}
