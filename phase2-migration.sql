-- Phase 2 Migration: Add support for multi-file uploads
-- Run this to update the database schema for enhanced file processing

-- Add file_size column to documents table
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size BIGINT;

-- Update file_type column comment to reflect new supported types
COMMENT ON COLUMN documents.file_type IS 'Supported types: pdf, docx, xlsx, txt, md, doc, xls';

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_documents_file_type ON documents(file_type);
CREATE INDEX IF NOT EXISTS idx_documents_processing_status ON documents(processing_status);
CREATE INDEX IF NOT EXISTS idx_documents_upload_date ON documents(upload_date);

-- Future columns for Phase 2 enhancements (ready for next features)
ALTER TABLE documents ADD COLUMN IF NOT EXISTS markdown_path TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS conversion_status TEXT DEFAULT 'completed';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS conversion_error TEXT;