import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { classifyEvidenceEnhanced, classifyEvidenceWithSourceTracking } from '@/lib/claude'

// Global abort controller to allow stopping analysis
let globalAbortController: AbortController | null = null

export async function POST(request: NextRequest) {
  try {
    const { documentId, action, selectedFrameworks } = await request.json()

    // Handle abort request
    if (action === 'abort') {
      if (globalAbortController) {
        globalAbortController.abort()
        globalAbortController = null
      }
      return NextResponse.json({ message: 'Analysis aborted' })
    }

    if (!documentId) {
      return NextResponse.json(
        { error: 'Document ID is required' },
        { status: 400 }
      )
    }

    // Create new abort controller for this analysis
    globalAbortController = new AbortController()

    // Get the document with its markdown content
    const { data: document, error: docError } = await supabase
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .single()

    if (docError || !document) {
      return NextResponse.json(
        { error: 'Failed to retrieve document' },
        { status: 500 }
      )
    }

    // Use selected frameworks from request, or fall back to CIS v8 if none provided
    const frameworkIds = selectedFrameworks && selectedFrameworks.length > 0 
      ? selectedFrameworks 
      : ['cisv8']
    console.log(`Analyzing for frameworks: ${frameworkIds.join(', ')}`)
    
    // Get controls for selected frameworks
    const { data: controls, error: controlsError } = await supabase
      .from('framework_controls')
      .select('*')
      .in('framework_id', frameworkIds)
      .order('framework_id, control_id')

    if (controlsError || !controls) {
      return NextResponse.json(
        { error: 'Failed to retrieve framework controls' },
        { status: 500 }
      )
    }

    // Get text chunks for source tracking
    const { data: textChunks, error: chunksError } = await supabase
      .from('text_chunks')
      .select('*')
      .eq('document_id', documentId)
      .order('chunk_index')

    if (chunksError) {
      console.warn('Failed to retrieve text chunks for source tracking:', chunksError)
    }

    // Use the document's markdown content as evidence
    const evidenceText = document.markdown_content || ''
    const documentInfo = {
      filename: document.filename,
      id: document.id,
      file_type: document.file_type
    }

    const mappings = []
    let processedCount = 0

    // For development/testing: limit controls to save costs
    const isDevelopment = process.env.NODE_ENV === 'development'
    const devLimit = parseInt(process.env.DEV_TEST_LIMIT || '3')
    
    // Filter to highest priority controls for each framework
    const highPriorityControls = controls.filter(control => {
      if (control.framework_id === 'cisv8') {
        return control.implementation_level === 1 || control.implementation_group === 1
      }
      // For other frameworks, in development mode be more inclusive
      const priority = control.priority || 'Medium'
      if (isDevelopment) {
        // In dev mode, include Medium priority controls too
        return ['Critical', 'High', 'Required', 'Mandatory', 'Medium'].includes(priority)
      }
      return ['Critical', 'High', 'Required', 'Mandatory'].includes(priority)
    })
    
    const testControls = isDevelopment ? highPriorityControls.slice(0, devLimit) : highPriorityControls
    
    if (isDevelopment) {
      console.log(`[DEV MODE] Total controls found: ${controls?.length || 0}`)
      console.log(`[DEV MODE] High priority controls: ${highPriorityControls.length}`)
      console.log(`[DEV MODE] Testing ${testControls.length} controls (limit: ${devLimit})`)
      console.log(`[DEV MODE] Frameworks: ${frameworkIds.join(', ')}`)
      console.log(`[DEV MODE] Mock responses: ${process.env.USE_MOCK_CLAUDE === 'true' ? 'ENABLED' : 'DISABLED'}`)
      console.log(`[DEV MODE] Text chunks available: ${textChunks?.length || 0}`)
      if (testControls.length > 0) {
        console.log(`[DEV MODE] Sample controls to analyze:`)
        testControls.slice(0, 3).forEach(c => {
          console.log(`  - ${c.framework_id}:${c.control_id}: ${c.control_name} (priority: ${c.priority})`)
        })
      }
    }
    
    for (const control of testControls) {
      // Check if analysis was aborted
      if (globalAbortController?.signal.aborted) {
        return NextResponse.json(
          { error: 'Analysis was aborted', processedControls: processedCount },
          { status: 499 }
        )
      }

      try {
        // Always use source tracking - create virtual chunks if none exist
        const chunksToUse = textChunks && textChunks.length > 0 
          ? textChunks 
          : [{
              id: `virtual-chunk-${document.id}`,
              chunk_text: evidenceText,
              section_title: 'Full Document',
              page_number: null,
              chunk_index: 0
            }];
            
        // Get framework display name for context
        const frameworkName = control.framework_id === 'cisv8' ? 'CIS Controls v8' : 
          control.framework_id === 'iso27001' ? 'ISO 27001:2022' :
          control.framework_id === 'nist_csf_v2' ? 'NIST CSF v2.0' :
          control.framework_id === 'soc2' ? 'SOC 2' :
          control.framework_id === 'hipaa_v2' ? 'HIPAA Security Rule' :
          control.framework_id === 'nist_800_53' ? 'NIST 800-53' : control.framework_id
        
        const result = await classifyEvidenceWithSourceTracking(
          control.control_id,
          control.control_name,
          control.requirement,
          evidenceText,
          documentInfo,
          chunksToUse,
          frameworkName
        )

        console.log(`Saving mapping for control:`, control.framework_id, control.control_id)
        
        const mapping = {
          document_id: documentId,
          framework_id: control.framework_id,
          safeguard_id: control.framework_id === 'cisv8' ? control.id : null, // Only use safeguard_id for CIS controls
          control_ref: control.control_id, // Store the actual control reference (A.5.1, etc.)
          status: result.status,
          confidence_score: result.confidence_score,
          evidence_text: evidenceText.substring(0, 2000), // Store first 2000 chars as sample
          gap_summary: result.gap_summary,
          priority: result.priority,
          // Add source tracking fields
          evidence_locations: result.evidence_locations,
          reasoning: result.reasoning,
          source_chunks: result.source_chunks,
          // Enhanced confidence fields
          confidence_factors: result.confidence_factors,
          evidence_quality: result.evidence_quality,
          partial_evidence: result.partial_evidence,
          confidence_reasoning: result.confidence_reasoning
        }

        mappings.push(mapping)
        processedCount++

        // Add small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100))

      } catch (error) {
        console.error(`Error processing control ${control.framework_id}:${control.control_id}:`, error)
        // Continue with other controls
      }
    }

    // Save all mappings to database
    if (mappings.length > 0) {
      console.log(`Attempting to save ${mappings.length} mappings:`, mappings[0])
      
      const { data: insertedData, error: mappingsError } = await supabase
        .from('safeguard_mappings')
        .insert(mappings)
        .select()

      if (mappingsError) {
        console.error('Database insertion error:', mappingsError)
        return NextResponse.json(
          { error: `Failed to save safeguard mappings: ${mappingsError.message}` },
          { status: 500 }
        )
      }
      
      console.log(`Successfully saved ${insertedData?.length || 0} mappings`)
    }

    return NextResponse.json({
      message: 'Document analyzed successfully',
      processedControls: processedCount,
      totalMappings: mappings.length
    })

  } catch (error) {
    console.error('Claude processing error:', error)
    // Clean up abort controller
    globalAbortController = null
    return NextResponse.json(
      { error: 'Failed to analyze document' },
      { status: 500 }
    )
  } finally {
    // Clean up abort controller when done
    globalAbortController = null
  }
}