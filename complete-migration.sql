-- Complete migration - removes old columns entirely
-- First drop the NOT NULL constraints
ALTER TABLE documents ALTER COLUMN file_path DROP NOT NULL;
ALTER TABLE documents ALTER COLUMN total_chunks DROP NOT NULL;

-- Then drop the old columns
ALTER TABLE documents DROP COLUMN file_path;
ALTER TABLE documents DROP COLUMN total_chunks;

-- Ensure new columns exist and are properly constrained
ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS file_type TEXT DEFAULT 'pdf',
ADD COLUMN IF NOT EXISTS markdown_content TEXT DEFAULT '';

-- Make new columns NOT NULL
ALTER TABLE documents ALTER COLUMN file_type SET NOT NULL;
ALTER TABLE documents ALTER COLUMN markdown_content SET NOT NULL;