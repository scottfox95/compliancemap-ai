import { NextRequest, NextResponse } from 'next/server';
import { semanticSearch } from '@/lib/embeddings';

export async function POST(request: NextRequest) {
  try {
    const { query, threshold = 0.8, limit = 10 } = await request.json();
    
    if (!query || typeof query !== 'string') {
      return NextResponse.json(
        { error: 'Query string is required' },
        { status: 400 }
      );
    }
    
    const results = await semanticSearch(query, threshold, limit);
    
    return NextResponse.json({
      query,
      results,
      count: results.length
    });
    
  } catch (error) {
    console.error('Error in semantic search:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q');
  const threshold = parseFloat(searchParams.get('threshold') || '0.8');
  const limit = parseInt(searchParams.get('limit') || '10');
  
  if (!query) {
    return NextResponse.json(
      { error: 'Query parameter "q" is required' },
      { status: 400 }
    );
  }
  
  try {
    const results = await semanticSearch(query, threshold, limit);
    
    return NextResponse.json({
      query,
      results,
      count: results.length
    });
    
  } catch (error) {
    console.error('Error in semantic search:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}