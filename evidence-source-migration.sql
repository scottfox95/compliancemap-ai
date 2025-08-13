-- Evidence Source Tracking Migration
-- Phase 2 Task 6: Track where evidence was found for audit trails

-- Add evidence source tracking columns to safeguard_mappings table
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS evidence_locations JSONB;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS reasoning TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS source_chunks UUID[];

-- Add metadata to text_chunks for better source tracking
ALTER TABLE text_chunks ADD COLUMN IF NOT EXISTS section_title TEXT;
ALTER TABLE text_chunks ADD COLUMN IF NOT EXISTS page_number INTEGER;
ALTER TABLE text_chunks ADD COLUMN IF NOT EXISTS chunk_metadata JSONB;

-- Add source document metadata for better tracking
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_path TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS original_filename TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS document_metadata JSONB;

-- Create indexes for efficient evidence source queries
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_evidence_locations ON safeguard_mappings USING GIN (evidence_locations);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_source_chunks ON safeguard_mappings USING GIN (source_chunks);
CREATE INDEX IF NOT EXISTS idx_text_chunks_metadata ON text_chunks USING GIN (chunk_metadata);
CREATE INDEX IF NOT EXISTS idx_documents_metadata ON documents USING GIN (document_metadata);

-- Create a view for easy evidence source lookups
CREATE OR REPLACE VIEW evidence_sources_view AS
SELECT 
    sm.id as mapping_id,
    sm.status,
    sm.confidence_score,
    sm.evidence_text,
    sm.evidence_locations,
    sm.reasoning,
    sm.source_chunks,
    d.filename,
    d.original_filename,
    d.file_type,
    cs.control_id,
    cs.control_name,
    cs.safeguard_id,
    cs.safeguard_name,
    cs.requirement
FROM safeguard_mappings sm
JOIN documents d ON sm.document_id = d.id
JOIN cis_safeguards cs ON sm.safeguard_id = cs.id
WHERE sm.evidence_locations IS NOT NULL;

-- Example evidence_locations JSONB structure:
-- {
--   "sources": [
--     {
--       "document": "security-policy.pdf",
--       "page": 5,
--       "section": "Access Control",
--       "text_span": "Users must use multi-factor authentication...",
--       "chunk_id": "uuid-here",
--       "confidence": 85,
--       "start_char": 1250,
--       "end_char": 1380,
--       "context": "Additional surrounding text for context..."
--     }
--   ],
--   "summary": "Evidence found in multiple sections discussing MFA implementation",
--   "quality_score": 92
-- }

COMMENT ON COLUMN safeguard_mappings.evidence_locations IS 'JSONB containing detailed source information for audit trails';
COMMENT ON COLUMN safeguard_mappings.reasoning IS 'Human-readable explanation of the compliance assessment';
COMMENT ON COLUMN safeguard_mappings.source_chunks IS 'Array of text_chunk UUIDs that provided evidence';
COMMENT ON COLUMN text_chunks.section_title IS 'Title/heading of the document section containing this chunk';
COMMENT ON COLUMN text_chunks.page_number IS 'Page number in original document (if applicable)';
COMMENT ON COLUMN text_chunks.chunk_metadata IS 'Additional metadata about the chunk location and context';