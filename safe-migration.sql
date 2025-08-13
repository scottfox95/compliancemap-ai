-- Safe migration - adds new columns without dropping old ones
ALTER TABLE documents 
ADD COLUMN file_type TEXT DEFAULT 'pdf',
ADD COLUMN markdown_content TEXT DEFAULT '';

-- Update file_type and markdown_content to be NOT NULL after adding defaults
ALTER TABLE documents ALTER COLUMN file_type SET NOT NULL;
ALTER TABLE documents ALTER COLUMN markdown_content SET NOT NULL;