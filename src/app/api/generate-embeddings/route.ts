import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateEmbeddingsForChunks, storeEmbeddings } from '@/lib/embeddings';

export async function POST(request: NextRequest) {
  try {
    const { document_id } = await request.json();
    
    if (!document_id) {
      return NextResponse.json(
        { error: 'Document ID is required' },
        { status: 400 }
      );
    }
    
    // Get all text chunks for the document that don't have embeddings yet
    const { data: chunks, error: chunksError } = await supabase
      .from('text_chunks')
      .select('id, chunk_text')
      .eq('document_id', document_id)
      .not('id', 'in', 
        supabase
          .from('chunk_embeddings')
          .select('chunk_id')
      );
    
    if (chunksError) {
      console.error('Error fetching chunks:', chunksError);
      return NextResponse.json(
        { error: 'Failed to fetch chunks' },
        { status: 500 }
      );
    }
    
    if (!chunks || chunks.length === 0) {
      return NextResponse.json({
        message: 'No chunks found or all chunks already have embeddings',
        processed: 0
      });
    }
    
    // Generate embeddings
    const embeddingResults = await generateEmbeddingsForChunks(
      chunks.map(chunk => ({ id: chunk.id, text: chunk.chunk_text }))
    );
    
    // Store embeddings in database
    const storeSuccess = await storeEmbeddings(embeddingResults);
    
    if (!storeSuccess) {
      return NextResponse.json(
        { error: 'Failed to store embeddings' },
        { status: 500 }
      );
    }
    
    // Update document embedding status
    const { error: updateError } = await supabase
      .from('documents')
      .update({ embedding_status: 'completed' })
      .eq('id', document_id);
    
    if (updateError) {
      console.error('Error updating document status:', updateError);
    }
    
    const successCount = embeddingResults.filter(r => r.success).length;
    const failureCount = embeddingResults.filter(r => !r.success).length;
    
    return NextResponse.json({
      message: 'Embeddings generated successfully',
      processed: successCount,
      failed: failureCount,
      total: chunks.length
    });
    
  } catch (error) {
    console.error('Error in generate-embeddings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}