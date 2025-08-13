import pdf2md from '@opendocsg/pdf2md'

export async function convertPdfToMarkdown(pdfBuffer: Buffer): Promise<string> {
  try {
    const markdown = await pdf2md(pdfBuffer)
    return markdown
  } catch (error) {
    console.error('Error converting PDF to markdown:', error)
    throw new Error('Failed to convert PDF to markdown')
  }
}

export function validateFileType(file: File): { isValid: boolean; fileType: 'pdf' | 'md' | null } {
  if (file.type === 'application/pdf') {
    return { isValid: true, fileType: 'pdf' }
  }
  
  if (file.type === 'text/markdown' || file.name.endsWith('.md')) {
    return { isValid: true, fileType: 'md' }
  }
  
  return { isValid: false, fileType: null }
}

export async function processUploadedFile(file: File): Promise<{ markdown: string; fileType: 'pdf' | 'md' }> {
  const validation = validateFileType(file)
  
  if (!validation.isValid || !validation.fileType) {
    throw new Error('Invalid file type. Only PDF and Markdown files are supported.')
  }
  
  const buffer = Buffer.from(await file.arrayBuffer())
  
  if (validation.fileType === 'pdf') {
    const markdown = await convertPdfToMarkdown(buffer)
    return { markdown, fileType: 'pdf' }
  } else {
    const markdown = buffer.toString('utf-8')
    return { markdown, fileType: 'md' }
  }
}