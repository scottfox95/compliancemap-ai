import OpenAI from 'openai';
import { supabase } from './supabase';

function getOpenAIClient() {
  if (typeof window !== 'undefined') {
    throw new Error('OpenAI client should only be used on the server side');
  }
  
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY environment variable is not set');
  }
  
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

export interface EmbeddingResult {
  chunkId: string;
  embedding: number[];
  success: boolean;
  error?: string;
}

export async function generateEmbedding(text: string): Promise<number[] | null> {
  try {
    const openai = getOpenAIClient();
    const response = await openai.embeddings.create({
      model: 'text-embedding-ada-002',
      input: text,
    });

    return response.data[0].embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    return null;
  }
}

export async function generateEmbeddingsForChunks(chunks: { id: string; text: string }[]): Promise<EmbeddingResult[]> {
  const results: EmbeddingResult[] = [];
  
  // Process chunks in batches to respect rate limits
  const batchSize = 10;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    
    const batchPromises = batch.map(async (chunk) => {
      const embedding = await generateEmbedding(chunk.text);
      
      if (embedding) {
        return {
          chunkId: chunk.id,
          embedding,
          success: true,
        };
      } else {
        return {
          chunkId: chunk.id,
          embedding: [],
          success: false,
          error: 'Failed to generate embedding',
        };
      }
    });
    
    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);
    
    // Add delay between batches to respect rate limits
    if (i + batchSize < chunks.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  return results;
}

export async function storeEmbeddings(embeddingResults: EmbeddingResult[]): Promise<boolean> {
  try {
    const embeddingData = embeddingResults
      .filter(result => result.success)
      .map(result => ({
        chunk_id: result.chunkId,
        embedding: result.embedding,
      }));
    
    if (embeddingData.length === 0) {
      console.warn('No successful embeddings to store');
      return false;
    }
    
    const { error } = await supabase
      .from('chunk_embeddings')
      .insert(embeddingData);
    
    if (error) {
      console.error('Error storing embeddings:', error);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Error in storeEmbeddings:', error);
    return false;
  }
}

export async function findSimilarChunks(
  queryEmbedding: number[],
  threshold: number = 0.8,
  limit: number = 10
): Promise<Array<{
  chunk_id: string;
  similarity: number;
  chunk_text: string;
  document_id: string;
}>> {
  try {
    const { data, error } = await supabase.rpc('find_similar_chunks', {
      query_embedding: queryEmbedding,
      similarity_threshold: threshold,
      match_count: limit,
    });
    
    if (error) {
      console.error('Error finding similar chunks:', error);
      return [];
    }
    
    return data || [];
  } catch (error) {
    console.error('Error in findSimilarChunks:', error);
    return [];
  }
}

export async function generateQueryEmbedding(query: string): Promise<number[] | null> {
  return generateEmbedding(query);
}

export async function semanticSearch(
  query: string,
  threshold: number = 0.8,
  limit: number = 10
): Promise<Array<{
  chunk_id: string;
  similarity: number;
  chunk_text: string;
  document_id: string;
}>> {
  const queryEmbedding = await generateQueryEmbedding(query);
  
  if (!queryEmbedding) {
    console.error('Failed to generate query embedding');
    return [];
  }
  
  return findSimilarChunks(queryEmbedding, threshold, limit);
}