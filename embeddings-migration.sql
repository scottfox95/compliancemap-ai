-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Embeddings table for storing vector embeddings
CREATE TABLE chunk_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chunk_id UUID REFERENCES text_chunks(id) ON DELETE CASCADE,
  embedding vector(1536), -- OpenAI ada-002 embedding dimension
  created_at TIMESTAMP DEFAULT NOW()
);

-- Add embedding index for fast similarity search
CREATE INDEX ON chunk_embeddings USING ivfflat (embedding vector_cosine_ops);

-- Update documents table to track embedding generation status
ALTER TABLE documents ADD COLUMN IF NOT EXISTS embedding_status TEXT DEFAULT 'pending';

-- Add metadata columns for enhanced tracking
ALTER TABLE text_chunks ADD COLUMN IF NOT EXISTS sentence_count INTEGER DEFAULT 0;
ALTER TABLE text_chunks ADD COLUMN IF NOT EXISTS token_count INTEGER DEFAULT 0;