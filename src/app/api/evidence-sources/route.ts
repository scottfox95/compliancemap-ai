import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const documentId = searchParams.get('documentId');
    const mappingId = searchParams.get('mappingId');
    const safeguardId = searchParams.get('safeguardId');
    
    if (!documentId && !mappingId && !safeguardId) {
      return NextResponse.json(
        { error: 'At least one of documentId, mappingId, or safeguardId is required' },
        { status: 400 }
      );
    }

    // Build dynamic query based on provided parameters
    let query = supabase
      .from('evidence_sources_view')
      .select('*');

    if (documentId) {
      // Get evidence sources for a specific document
      query = supabase
        .from('safeguard_mappings')
        .select(`
          *,
          cis_safeguards (
            control_id,
            control_name,
            safeguard_id,
            safeguard_name,
            requirement
          ),
          documents (
            filename,
            file_type,
            original_filename
          )
        `)
        .eq('document_id', documentId)
        .not('evidence_locations', 'is', null);
    } else if (mappingId) {
      // Get evidence sources for a specific mapping
      query = supabase
        .from('safeguard_mappings')
        .select(`
          *,
          cis_safeguards (
            control_id,
            control_name,
            safeguard_id,
            safeguard_name,
            requirement
          ),
          documents (
            filename,
            file_type,
            original_filename
          )
        `)
        .eq('id', mappingId);
    } else if (safeguardId) {
      // Get evidence sources for a specific safeguard across all documents
      query = supabase
        .from('safeguard_mappings')
        .select(`
          *,
          cis_safeguards!inner (
            control_id,
            control_name,
            safeguard_id,
            safeguard_name,
            requirement
          ),
          documents (
            filename,
            file_type,
            original_filename
          )
        `)
        .eq('cis_safeguards.safeguard_id', safeguardId)
        .not('evidence_locations', 'is', null);
    }

    const { data: evidenceSources, error } = await query;

    if (error) {
      console.error('Error fetching evidence sources:', error);
      return NextResponse.json(
        { error: 'Failed to fetch evidence sources' },
        { status: 500 }
      );
    }

    // Transform the data to include parsed evidence locations
    const transformedSources = evidenceSources?.map(source => ({
      ...source,
      evidence_locations: typeof source.evidence_locations === 'string' 
        ? JSON.parse(source.evidence_locations)
        : source.evidence_locations,
      source_chunks: source.source_chunks || []
    })) || [];

    return NextResponse.json({
      evidence_sources: transformedSources,
      count: transformedSources.length
    });

  } catch (error) {
    console.error('Error in evidence sources API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      mappingId,
      evidenceLocations,
      sourceChunks,
      reasoning
    } = await request.json();

    if (!mappingId) {
      return NextResponse.json(
        { error: 'Mapping ID is required' },
        { status: 400 }
      );
    }

    // Update the safeguard mapping with evidence source information
    const { data, error } = await supabase
      .from('safeguard_mappings')
      .update({
        evidence_locations: evidenceLocations,
        source_chunks: sourceChunks,
        reasoning: reasoning
      })
      .eq('id', mappingId)
      .select();

    if (error) {
      console.error('Error updating evidence sources:', error);
      return NextResponse.json(
        { error: 'Failed to update evidence sources' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Evidence sources updated successfully',
      updated_mapping: data?.[0]
    });

  } catch (error) {
    console.error('Error in evidence sources update:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Get detailed source information for a specific chunk
export async function PUT(request: NextRequest) {
  try {
    const { chunkIds } = await request.json();

    if (!chunkIds || !Array.isArray(chunkIds) || chunkIds.length === 0) {
      return NextResponse.json(
        { error: 'Chunk IDs array is required' },
        { status: 400 }
      );
    }

    // Get detailed chunk information
    const { data: chunks, error } = await supabase
      .from('text_chunks')
      .select(`
        *,
        documents (
          filename,
          file_type,
          original_filename
        )
      `)
      .in('id', chunkIds);

    if (error) {
      console.error('Error fetching chunk details:', error);
      return NextResponse.json(
        { error: 'Failed to fetch chunk details' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      chunks: chunks || [],
      count: chunks?.length || 0
    });

  } catch (error) {
    console.error('Error in chunk details API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}