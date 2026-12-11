/** Stored with every vector. A type alias, because the Pinecone SDK needs an index signature. */
export type ChunkMetadata = {
  userId: string;
  documentId: string;
  documentVersionId: string;
  chunkId: string;
  /** Omitted for formats without pages, such as plain text. */
  pageNumber?: number;
};

export interface ChunkVector {
  documentId: string;
  documentVersionId: string;
  /** Unique within its document version. */
  chunkId: string;
  pageNumber?: number;
  /** The text to search by meaning. */
  content: string;
}

export interface VectorSearch {
  question: string;
  topK: number;
  /** The only versions to search. An empty list finds nothing. */
  documentVersionIds: string[];
}

export interface VectorMatch extends ChunkMetadata {
  score: number;
}
