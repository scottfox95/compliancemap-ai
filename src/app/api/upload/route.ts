import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { processUploadedFile } from '@/lib/pdf-to-markdown'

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

    // Process the file (convert PDF to markdown or read markdown content)
    const { markdown, fileType } = await processUploadedFile(file)

    // Save document record with markdown content to database
    const { data: document, error } = await supabase
      .from('documents')
      .insert({
        filename: file.name,
        file_type: fileType,
        markdown_content: markdown,
        processing_status: 'completed'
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
      document: document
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