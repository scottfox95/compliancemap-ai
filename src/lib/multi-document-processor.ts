import pdf2md from '@opendocsg/pdf2md'
import mammoth from 'mammoth'
import * as XLSX from 'xlsx'
import { semanticChunk, SemanticChunk } from './semantic-chunking'
import { supabase } from './supabase'
import { generateEmbeddingsForChunks, storeEmbeddings } from './embeddings'

import { SUPPORTED_FILES, SupportedFileType, FileExtension, validateMultiFileType } from './file-validation'

export interface ProcessedDocument {
  markdown: string
  fileType: FileExtension
  originalName: string
  size: number
  documentId?: string
  chunks?: SemanticChunk[]
}


async function convertPdfToMarkdown(buffer: Buffer): Promise<string> {
  try {
    const markdown = await pdf2md(buffer)
    return markdown
  } catch (error) {
    console.error('Error converting PDF to markdown:', error)
    throw new Error('Failed to convert PDF to markdown')
  }
}

async function convertDocxToMarkdown(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.convertToHtml({ buffer })
    // Convert HTML to basic markdown-like format
    const markdown = result.value
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n\n')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
      .replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, '$1\n')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, '') // Remove remaining HTML tags
      .replace(/\n{3,}/g, '\n\n') // Clean up excessive newlines
      .trim()
    
    return markdown
  } catch (error) {
    console.error('Error converting DOCX to markdown:', error)
    throw new Error('Failed to convert DOCX to markdown')
  }
}

async function convertXlsxToMarkdown(buffer: Buffer): Promise<string> {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    let markdown = ''
    
    workbook.SheetNames.forEach((sheetName, index) => {
      const worksheet = workbook.Sheets[sheetName]
      
      if (index > 0) markdown += '\n\n'
      markdown += `## ${sheetName}\n\n`
      
      // Convert sheet to CSV first, then format as markdown table
      const csvData = XLSX.utils.sheet_to_csv(worksheet)
      
      if (csvData.trim()) {
        const rows = csvData.split('\n').filter(row => row.trim())
        
        if (rows.length > 0) {
          // Create markdown table
          const headers = rows[0].split(',').map(h => h.trim().replace(/"/g, ''))
          
          // Table header
          markdown += '| ' + headers.join(' | ') + ' |\n'
          markdown += '| ' + headers.map(() => '---').join(' | ') + ' |\n'
          
          // Table rows
          for (let i = 1; i < rows.length; i++) {
            const cells = rows[i].split(',').map(c => c.trim().replace(/"/g, ''))
            markdown += '| ' + cells.join(' | ') + ' |\n'
          }
        }
      }
    })
    
    return markdown || 'Empty spreadsheet'
  } catch (error) {
    console.error('Error converting XLSX to markdown:', error)
    throw new Error('Failed to convert XLSX to markdown')
  }
}

export async function processMultiDocument(file: File): Promise<ProcessedDocument> {
  const validation = validateMultiFileType(file)
  
  if (!validation.isValid || !validation.fileType) {
    const supportedTypes = Object.values(SUPPORTED_FILES).map(config => config.ext).join(', ')
    throw new Error(`Invalid file type. Supported formats: ${supportedTypes}`)
  }
  
  const buffer = Buffer.from(await file.arrayBuffer())
  let markdown: string
  
  switch (validation.fileType) {
    case 'pdf':
      markdown = await convertPdfToMarkdown(buffer)
      break
      
    case 'docx':
    case 'doc':
      markdown = await convertDocxToMarkdown(buffer)
      break
      
    case 'xlsx':
    case 'xls':
      markdown = await convertXlsxToMarkdown(buffer)
      break
      
    case 'txt':
    case 'md':
      markdown = buffer.toString('utf-8')
      break
      
    default:
      throw new Error(`Unsupported file type: ${validation.fileType}`)
  }
  
  return {
    markdown,
    fileType: validation.fileType,
    originalName: file.name,
    size: file.size
  }
}

export async function processDocumentWithEmbeddings(file: File): Promise<ProcessedDocument> {
  const processedDoc = await processMultiDocument(file)
  
  // Store document in database
  const { data: document, error: docError } = await supabase
    .from('documents')
    .insert({
      filename: processedDoc.originalName,
      file_type: processedDoc.fileType,
      markdown_content: processedDoc.markdown,
      processing_status: 'processing',
      embedding_status: 'pending'
    })
    .select()
    .single()
    
  if (docError || !document) {
    throw new Error(`Failed to store document: ${docError?.message}`)
  }
  
  // Generate semantic chunks
  const chunks = semanticChunk(processedDoc.markdown)
  
  // Store chunks in database
  const chunkData = chunks.map(chunk => ({
    document_id: document.id,
    chunk_text: chunk.text,
    chunk_index: chunk.index,
    sentence_count: chunk.sentenceCount,
    token_count: chunk.tokenCount,
    processed: false
  }))
  
  const { data: storedChunks, error: chunksError } = await supabase
    .from('text_chunks')
    .insert(chunkData)
    .select()
    
  if (chunksError || !storedChunks) {
    throw new Error(`Failed to store chunks: ${chunksError?.message}`)
  }
  
  // Generate embeddings for chunks
  const chunkTexts = storedChunks.map(chunk => ({
    id: chunk.id,
    text: chunk.chunk_text
  }))
  
  const embeddingResults = await generateEmbeddingsForChunks(chunkTexts)
  await storeEmbeddings(embeddingResults)
  
  // Update document status
  await supabase
    .from('documents')
    .update({ 
      processing_status: 'completed',
      embedding_status: 'completed'
    })
    .eq('id', document.id)
    
  return {
    ...processedDoc,
    documentId: document.id,
    chunks
  }
}

export async function processBatchDocuments(files: File[]): Promise<ProcessedDocument[]> {
  const results: ProcessedDocument[] = []
  const errors: { file: string; error: string }[] = []
  
  // Process files concurrently with a reasonable limit
  const BATCH_SIZE = 3
  
  for (let i = 0; i < files.length; i += BATCH_SIZE) {
    const batch = files.slice(i, i + BATCH_SIZE)
    
    const batchPromises = batch.map(async (file) => {
      try {
        return await processMultiDocument(file)
      } catch (error) {
        errors.push({
          file: file.name,
          error: error instanceof Error ? error.message : 'Unknown error'
        })
        return null
      }
    })
    
    const batchResults = await Promise.all(batchPromises)
    results.push(...batchResults.filter((result): result is ProcessedDocument => result !== null))
  }
  
  if (errors.length > 0) {
    console.warn('Some files failed to process:', errors)
  }
  
  return results
}

export async function processBatchDocumentsWithEmbeddings(files: File[]): Promise<ProcessedDocument[]> {
  const results: ProcessedDocument[] = []
  const errors: { file: string; error: string }[] = []
  
  // Process files sequentially to avoid overwhelming the OpenAI API
  for (const file of files) {
    try {
      const result = await processDocumentWithEmbeddings(file)
      results.push(result)
    } catch (error) {
      errors.push({
        file: file.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }
  
  if (errors.length > 0) {
    console.warn('Some files failed to process:', errors)
  }
  
  return results
}