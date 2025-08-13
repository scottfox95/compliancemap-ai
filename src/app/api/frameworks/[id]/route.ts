import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { DatabaseFramework, DatabaseFrameworkControl, ApiResponse } from '@/lib/types';

/**
 * GET /api/frameworks/[id]
 * Retrieve a specific framework with its controls
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    const frameworkId = params.id;

    // Fetch framework metadata
    const { data: framework, error: frameworkError } = await supabase
      .from('frameworks')
      .select('*')
      .eq('id', frameworkId)
      .single();

    if (frameworkError) {
      if (frameworkError.code === 'PGRST116') {
        return NextResponse.json(
          {
            success: false,
            error: 'Framework not found',
            timestamp: new Date().toISOString()
          } as ApiResponse<never>,
          { status: 404 }
        );
      }
      
      console.error('Error fetching framework:', frameworkError);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to fetch framework',
          timestamp: new Date().toISOString()
        } as ApiResponse<never>,
        { status: 500 }
      );
    }

    // Check if controls should be included
    const includeControls = request.nextUrl.searchParams.get('include') === 'controls';
    
    if (includeControls) {
      // Fetch framework controls
      const { data: controls, error: controlsError } = await supabase
        .from('framework_controls')
        .select('*')
        .eq('framework_id', frameworkId)
        .order('control_id, subcontrol_id');

      if (controlsError) {
        console.error('Error fetching framework controls:', controlsError);
        return NextResponse.json(
          {
            success: false,
            error: 'Failed to fetch framework controls',
            timestamp: new Date().toISOString()
          } as ApiResponse<never>,
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          data: {
            framework,
            controls: controls || []
          },
          timestamp: new Date().toISOString()
        } as ApiResponse<{ framework: DatabaseFramework; controls: DatabaseFrameworkControl[] }>,
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: framework,
        timestamp: new Date().toISOString()
      } as ApiResponse<DatabaseFramework>,
      { status: 200 }
    );

  } catch (error) {
    console.error('Framework details API error:', error);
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
 * PUT /api/frameworks/[id]
 * Update a specific framework
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    const frameworkId = params.id;
    const body = await request.json();

    // Prepare update data (exclude id from body)
    const { id, created_at, updated_at, ...updateData } = body;

    const { data: framework, error } = await supabase
      .from('frameworks')
      .update(updateData)
      .eq('id', frameworkId)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          {
            success: false,
            error: 'Framework not found',
            timestamp: new Date().toISOString()
          } as ApiResponse<never>,
          { status: 404 }
        );
      }
      
      console.error('Error updating framework:', error);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to update framework',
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
      { status: 200 }
    );

  } catch (error) {
    console.error('Framework update error:', error);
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
 * DELETE /api/frameworks/[id]
 * Delete a specific framework and all its controls
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    const frameworkId = params.id;

    // Delete framework (controls will be cascade deleted due to foreign key constraint)
    const { error } = await supabase
      .from('frameworks')
      .delete()
      .eq('id', frameworkId);

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          {
            success: false,
            error: 'Framework not found',
            timestamp: new Date().toISOString()
          } as ApiResponse<never>,
          { status: 404 }
        );
      }
      
      console.error('Error deleting framework:', error);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to delete framework',
          timestamp: new Date().toISOString()
        } as ApiResponse<never>,
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: { id: frameworkId, deleted: true },
        timestamp: new Date().toISOString()
      } as ApiResponse<{ id: string; deleted: boolean }>,
      { status: 200 }
    );

  } catch (error) {
    console.error('Framework deletion error:', error);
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