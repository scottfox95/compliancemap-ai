import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { processMultiDocument } from '@/lib/multi-document-processor'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 10MB limit' },
        { status: 400 }
      )
    }

    // Process the file using the new multi-document processor
    const processedDoc = await processMultiDocument(file)

    // Save document record with enhanced metadata
    const { data: document, error } = await supabase
      .from('documents')
      .insert({
        filename: processedDoc.originalName,
        file_type: processedDoc.fileType,
        markdown_content: processedDoc.markdown,
        processing_status: 'completed',
        file_size: processedDoc.size,
        conversion_status: 'completed'
      })
      .select()
      .single()

    if (error) {
      console.error('Database error:', error)
      return NextResponse.json(
        { error: 'Failed to save document record' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: 'File uploaded and processed successfully',
      document: document,
      fileType: processedDoc.fileType
    })

  } catch (error) {
    console.error('Upload error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}