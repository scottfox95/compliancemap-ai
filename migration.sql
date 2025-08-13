-- Migration to update documents table for new upload system
-- Add new columns
ALTER TABLE documents 
ADD COLUMN file_type TEXT,
ADD COLUMN markdown_content TEXT;

-- Remove old columns (optional - you can keep them if you want to preserve existing data)
-- ALTER TABLE documents DROP COLUMN file_path;
-- ALTER TABLE documents DROP COLUMN total_chunks;

-- Update existing records to have a default file_type if any exist
UPDATE documents SET file_type = 'pdf' WHERE file_type IS NULL;

-- Make the new columns NOT NULL after setting defaults
ALTER TABLE documents ALTER COLUMN file_type SET NOT NULL;
ALTER TABLE documents ALTER COLUMN markdown_content SET NOT NULL;