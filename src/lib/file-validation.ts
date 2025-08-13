// Client-safe file validation utilities
export const SUPPORTED_FILES = {
  'application/pdf': { ext: 'pdf', processor: 'pdf-parse' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: 'docx', processor: 'mammoth' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { ext: 'xlsx', processor: 'xlsx' },
  'text/plain': { ext: 'txt', processor: 'direct' },
  'text/markdown': { ext: 'md', processor: 'direct' },
  'application/vnd.ms-excel': { ext: 'xls', processor: 'xlsx' },
  'application/msword': { ext: 'doc', processor: 'mammoth' }
} as const

export type SupportedFileType = keyof typeof SUPPORTED_FILES
export type FileExtension = typeof SUPPORTED_FILES[SupportedFileType]['ext']

export function validateMultiFileType(file: File): { 
  isValid: boolean 
  fileType: FileExtension | null
  mimeType: string | null 
} {
  // Check by MIME type first
  if (file.type in SUPPORTED_FILES) {
    const config = SUPPORTED_FILES[file.type as SupportedFileType]
    return { 
      isValid: true, 
      fileType: config.ext, 
      mimeType: file.type 
    }
  }
  
  // Fallback to file extension check
  const extension = file.name.split('.').pop()?.toLowerCase()
  
  for (const [mimeType, config] of Object.entries(SUPPORTED_FILES)) {
    if (config.ext === extension) {
      return { 
        isValid: true, 
        fileType: config.ext, 
        mimeType 
      }
    }
  }
  
  return { isValid: false, fileType: null, mimeType: null }
}