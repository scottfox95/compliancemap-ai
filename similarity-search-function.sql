-- Create function for similarity search
CREATE OR REPLACE FUNCTION find_similar_chunks(
  query_embedding vector(1536),
  similarity_threshold float DEFAULT 0.8,
  match_count int DEFAULT 10
)
RETURNS TABLE (
  chunk_id uuid,
  similarity float,
  chunk_text text,
  document_id uuid
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    tc.id as chunk_id,
    1 - (ce.embedding <=> query_embedding) as similarity,
    tc.chunk_text,
    tc.document_id
  FROM chunk_embeddings ce
  JOIN text_chunks tc ON ce.chunk_id = tc.id
  WHERE 1 - (ce.embedding <=> query_embedding) > similarity_threshold
  ORDER BY ce.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;