-- Clear all existing data to start fresh
DELETE FROM text_chunks;
DELETE FROM documents;

-- Reset sequences if using PostgreSQL
-- ALTER SEQUENCE documents_id_seq RESTART WITH 1;
-- ALTER SEQUENCE text_chunks_id_seq RESTART WITH 1;