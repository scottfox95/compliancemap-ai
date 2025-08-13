import { NextRequest, NextResponse } from 'next/server';
import { performGapAnalysis } from '@/lib/gap-analysis';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const documentId = searchParams.get('document_id');
    
    if (!documentId) {
      return NextResponse.json(
        { error: 'Document ID is required' },
        { status: 400 }
      );
    }

    const gapAnalysis = await performGapAnalysis(documentId);
    
    return NextResponse.json({
      success: true,
      data: gapAnalysis
    });

  } catch (error) {
    console.error('Error in gap analysis:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { document_id } = await request.json();
    
    if (!document_id) {
      return NextResponse.json(
        { error: 'Document ID is required in request body' },
        { status: 400 }
      );
    }

    const gapAnalysis = await performGapAnalysis(document_id);
    
    return NextResponse.json({
      success: true,
      data: gapAnalysis
    });

  } catch (error) {
    console.error('Error in gap analysis:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}