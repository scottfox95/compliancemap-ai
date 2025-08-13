import fs from 'fs'
import pdf from 'pdf-parse'

export async function extractTextFromPDF(filePath: string): Promise<string> {
  try {
    console.log('extractTextFromPDF called with filePath:', filePath)
    
    // Convert relative path to absolute path
    const absolutePath = filePath.startsWith('./') 
      ? filePath.replace('./', process.cwd() + '/')
      : filePath
    
    console.log('Attempting to read file from:', absolutePath)
    console.log('File exists check:', fs.existsSync(absolutePath))
    const dataBuffer = fs.readFileSync(absolutePath)
    const data = await pdf(dataBuffer)
    return data.text
  } catch (error) {
    console.error('Error extracting PDF text:', error)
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