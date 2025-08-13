'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Upload, FileText, CheckCircle, XCircle, File, FileSpreadsheet, FileImage } from 'lucide-react'
import { validateMultiFileType } from '@/lib/file-validation'

interface FileUploadStatus {
  file: File
  status: 'pending' | 'uploading' | 'completed' | 'error'
  progress: number
  documentId?: string
  error?: string
}

interface UploadDropzoneProps {
  onUploadComplete?: (documentIds: string[]) => void
}

export default function UploadDropzone({ onUploadComplete }: UploadDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false)
  const [fileUploads, setFileUploads] = useState<FileUploadStatus[]>([])
  const [globalError, setGlobalError] = useState<string | null>(null)
  const router = useRouter()

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleMultiFileUpload(files)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handleMultiFileUpload(Array.from(files))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const getFileIcon = (fileType: string) => {
    if (fileType.includes('pdf')) return <FileText className="h-5 w-5" />
    if (fileType.includes('spreadsheet') || fileType.includes('excel')) return <FileSpreadsheet className="h-5 w-5" />
    if (fileType.includes('word') || fileType.includes('document')) return <FileImage className="h-5 w-5" />
    return <File className="h-5 w-5" />
  }

  const handleMultiFileUpload = async (files: File[]) => {
    setGlobalError(null)
    
    // Validate all files first
    const validatedFiles: FileUploadStatus[] = []
    
    for (const file of files) {
      const validation = validateMultiFileType(file)
      
      if (!validation.isValid) {
        setGlobalError(`Invalid file type for "${file.name}". Supported formats: PDF, DOCX, XLSX, TXT, MD`)
        return
      }
      
      if (file.size > 10 * 1024 * 1024) {
        setGlobalError(`File "${file.name}" exceeds 10MB limit`)
        return
      }
      
      validatedFiles.push({
        file,
        status: 'pending',
        progress: 0
      })
    }
    
    setFileUploads(validatedFiles)
    
    // Process files concurrently but with a limit
    const CONCURRENT_UPLOADS = 2
    const completedDocuments: string[] = []
    
    for (let i = 0; i < validatedFiles.length; i += CONCURRENT_UPLOADS) {
      const batch = validatedFiles.slice(i, i + CONCURRENT_UPLOADS)
      
      const batchPromises = batch.map(async (fileStatus, index) => {
        const actualIndex = i + index
        return uploadSingleFile(fileStatus.file, actualIndex)
      })
      
      const batchResults = await Promise.all(batchPromises)
      completedDocuments.push(...batchResults.filter(id => id !== null) as string[])
    }
    
    // Notify completion and redirect
    if (completedDocuments.length > 0) {
      if (onUploadComplete) {
        onUploadComplete(completedDocuments)
      }
      
      // Redirect to first document's results page after delay
      setTimeout(() => {
        router.push(`/results/${completedDocuments[0]}`)
      }, 2000)
    }
  }
  
  const uploadSingleFile = async (file: File, index: number): Promise<string | null> => {
    try {
      // Update status to uploading
      setFileUploads(prev => 
        prev.map((item, i) => 
          i === index ? { ...item, status: 'uploading' as const, progress: 10 } : item
        )
      )
      
      const formData = new FormData()
      formData.append('file', file)
      
      // Update progress
      setFileUploads(prev => 
        prev.map((item, i) => 
          i === index ? { ...item, progress: 50 } : item
        )
      )
      
      const response = await fetch('/api/upload-multi', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Upload failed')
      }
      
      const result = await response.json()
      
      // Update to completed
      setFileUploads(prev => 
        prev.map((item, i) => 
          i === index ? { 
            ...item, 
            status: 'completed' as const, 
            progress: 100,
            documentId: result.document.id 
          } : item
        )
      )
      
      return result.document.id
      
    } catch (error) {
      // Update to error status
      setFileUploads(prev => 
        prev.map((item, i) => 
          i === index ? { 
            ...item, 
            status: 'error' as const, 
            error: error instanceof Error ? error.message : 'Upload failed' 
          } : item
        )
      )
      return null
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <Card 
        className={`transition-all duration-200 ${
          isDragOver ? 'border-blue-500 bg-blue-50' : ''
        } ${fileUploads.some(f => f.status === 'uploading') ? 'border-gray-300' : 'border-dashed border-2'}`}
      >
        <CardContent className="p-8">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className="text-center"
          >
            <div className="flex flex-col items-center space-y-4">
              {fileUploads.length > 0 ? (
                <div className="w-full space-y-4">
                  <p className="text-lg font-medium">Processing {fileUploads.length} file{fileUploads.length > 1 ? 's' : ''}...</p>
                  
                  <div className="space-y-3">
                    {fileUploads.map((fileStatus, index) => (
                      <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                        <div className="flex-shrink-0">
                          {fileStatus.status === 'completed' ? (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          ) : fileStatus.status === 'error' ? (
                            <XCircle className="h-5 w-5 text-red-500" />
                          ) : (
                            getFileIcon(fileStatus.file.type)
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {fileStatus.file.name}
                          </p>
                          <div className="mt-1">
                            <Progress 
                              value={fileStatus.progress} 
                              className={`h-2 ${
                                fileStatus.status === 'error' ? 'bg-red-100' :
                                fileStatus.status === 'completed' ? 'bg-green-100' : ''
                              }`}
                            />
                          </div>
                          {fileStatus.error && (
                            <p className="text-xs text-red-600 mt-1">{fileStatus.error}</p>
                          )}
                        </div>
                        
                        <div className="flex-shrink-0 text-xs text-gray-500">
                          {fileStatus.status === 'completed' ? 'Done' :
                           fileStatus.status === 'error' ? 'Failed' :
                           fileStatus.status === 'uploading' ? `${fileStatus.progress}%` : 'Pending'}
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  {fileUploads.every(f => f.status === 'completed') && (
                    <div className="text-center">
                      <p className="text-green-700 font-medium">All files processed successfully!</p>
                      <p className="text-sm text-gray-600">Redirecting to results...</p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Upload className="h-12 w-12 text-gray-400" />
                  <div>
                    <p className="text-lg font-medium">Drop your files here</p>
                    <p className="text-gray-500">or click to browse files</p>
                  </div>
                  <div className="text-sm text-gray-400">
                    <p>Maximum file size: 10MB per file</p>
                    <p>Supported formats: PDF, DOCX, XLSX, TXT, MD</p>
                    <p>Multiple files supported</p>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.docx,.xlsx,.txt,.md"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                    id="file-upload"
                    disabled={fileUploads.some(f => f.status === 'uploading')}
                  />
                  <Button asChild disabled={fileUploads.some(f => f.status === 'uploading')}>
                    <label htmlFor="file-upload" className="cursor-pointer">
                      Choose Files
                    </label>
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {globalError && (
        <Alert className="mt-4 border-red-200 bg-red-50">
          <XCircle className="h-4 w-4 text-red-500" />
          <AlertDescription className="text-red-700">
            {globalError}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}