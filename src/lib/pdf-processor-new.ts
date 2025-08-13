import fs from 'fs'
import path from 'path'

export async function extractTextFromPDF(filePath: string): Promise<string> {
  try {
    console.log('NEW extractTextFromPDF called with filePath:', filePath)
    
    // Convert relative path to absolute path
    const absolutePath = path.resolve(filePath)
    console.log('Resolved absolute path:', absolutePath)
    console.log('File exists:', fs.existsSync(absolutePath))
    
    // Dynamic import to avoid any potential caching issues
    const pdfParse = await import('pdf-parse')
    const pdf = pdfParse.default
    
    console.log('About to read file...')
    const dataBuffer = fs.readFileSync(absolutePath)
    console.log('File read successfully, buffer size:', dataBuffer.length)
    
    const data = await pdf(dataBuffer)
    console.log('PDF parsed successfully, text length:', data.text.length)
    return data.text
  } catch (error) {
    console.error('Error in NEW extractTextFromPDF:', error)
    throw new Error('Failed to extract text from PDF')
  }
}

export interface TextChunk {
  text: string
  index: number
}

export function chunkText(text: string, chunkSize: number = 1500, overlap: number = 150): TextChunk[] {
  const chunks: TextChunk[] = []
  let index = 0
  let start = 0

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length)
    const chunk = text.slice(start, end)
    
    chunks.push({
      text: chunk,
      index: index++
    })

    // Move start position with overlap consideration
    start = end - overlap
    if (start >= text.length) break
  }

  return chunks
}