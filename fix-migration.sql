-- Fix the NOT NULL constraint on file_path column
ALTER TABLE documents ALTER COLUMN file_path DROP NOT NULL;

-- Optionally, you can also drop the total_chunks NOT NULL constraint if it exists
ALTER TABLE documents ALTER COLUMN total_chunks DROP NOT NULL;