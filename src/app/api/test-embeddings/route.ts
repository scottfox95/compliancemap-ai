import { NextRequest, NextResponse } from 'next/server';
import { generateEmbedding } from '@/lib/embeddings';

export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json();
    
    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: 'Text string is required' },
        { status: 400 }
      );
    }
    
    const embedding = await generateEmbedding(text);
    
    if (!embedding) {
      return NextResponse.json(
        { error: 'Failed to generate embedding' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({
      success: true,
      text,
      embeddingDimension: embedding.length,
      sample: embedding.slice(0, 5) // Show first 5 values as sample
    });
    
  } catch (error) {
    console.error('Error in test-embeddings:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}