import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { DatabaseFramework, ApiResponse } from '@/lib/types';

/**
 * GET /api/frameworks
 * Retrieve all available compliance frameworks
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { data: frameworks, error } = await supabase
      .from('frameworks')
      .select('*')
      .order('name');

    if (error) {
      console.error('Error fetching frameworks:', error);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to fetch frameworks',
          timestamp: new Date().toISOString()
        } as ApiResponse<never>,
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: frameworks || [],
        timestamp: new Date().toISOString()
      } as ApiResponse<DatabaseFramework[]>,
      { status: 200 }
    );

  } catch (error) {
    console.error('Frameworks API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
        timestamp: new Date().toISOString()
      } as ApiResponse<never>,
      { status: 500 }
    );
  }
}

/**
 * POST /api/frameworks
 * Add or update a compliance framework
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    
    // Validate required fields
    const { id, name, version, description, total_controls } = body;
    
    if (!id || !name || !version || !description || total_controls === undefined) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: id, name, version, description, total_controls',
          timestamp: new Date().toISOString()
        } as ApiResponse<never>,
        { status: 400 }
      );
    }

    // Prepare framework data
    const frameworkData = {
      id,
      name,
      version,
      description,
      total_controls,
      implementation_levels: body.implementation_levels || null,
      categories: body.categories || []
    };

    const { data: framework, error } = await supabase
      .from('frameworks')
      .upsert(frameworkData, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      console.error('Error upserting framework:', error);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to save framework',
          timestamp: new Date().toISOString()
        } as ApiResponse<never>,
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: framework,
        timestamp: new Date().toISOString()
      } as ApiResponse<DatabaseFramework>,
      { status: 201 }
    );

  } catch (error) {
    console.error('Framework creation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
        timestamp: new Date().toISOString()
      } as ApiResponse<never>,
      { status: 500 }
    );
  }
}