-- MANUAL EVIDENCE SOURCE TRACKING MIGRATION
-- Copy and paste this into the Supabase SQL Editor to add evidence source tracking

-- Step 1: Add evidence source tracking columns to safeguard_mappings table
ALTER TABLE safeguard_mappings 
ADD COLUMN IF NOT EXISTS evidence_locations JSONB,
ADD COLUMN IF NOT EXISTS reasoning TEXT,
ADD COLUMN IF NOT EXISTS source_chunks TEXT[];

-- Step 2: Add metadata columns to text_chunks for better source tracking
ALTER TABLE text_chunks 
ADD COLUMN IF NOT EXISTS section_title TEXT,
ADD COLUMN IF NOT EXISTS page_number INTEGER,
ADD COLUMN IF NOT EXISTS chunk_metadata JSONB;

-- Step 3: Add source document metadata for better tracking
ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS file_path TEXT,
ADD COLUMN IF NOT EXISTS original_filename TEXT,
ADD COLUMN IF NOT EXISTS document_metadata JSONB;

-- Step 4: Create indexes for efficient evidence source queries
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_evidence_locations ON safeguard_mappings USING GIN (evidence_locations);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_source_chunks ON safeguard_mappings USING GIN (source_chunks);
CREATE INDEX IF NOT EXISTS idx_text_chunks_metadata ON text_chunks USING GIN (chunk_metadata);
CREATE INDEX IF NOT EXISTS idx_documents_metadata ON documents USING GIN (document_metadata);

-- Step 5: Create a view for easy evidence source lookups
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

-- Step 6: Add helpful comments
COMMENT ON COLUMN safeguard_mappings.evidence_locations IS 'JSONB containing detailed source information for audit trails';
COMMENT ON COLUMN safeguard_mappings.reasoning IS 'Human-readable explanation of the compliance assessment';
COMMENT ON COLUMN safeguard_mappings.source_chunks IS 'Array of text_chunk UUIDs that provided evidence';
COMMENT ON COLUMN text_chunks.section_title IS 'Title/heading of the document section containing this chunk';
COMMENT ON COLUMN text_chunks.page_number IS 'Page number in original document (if applicable)';
COMMENT ON COLUMN text_chunks.chunk_metadata IS 'Additional metadata about the chunk location and context';

-- Verification query - run this after the migration to confirm it worked
SELECT 'Migration successful - evidence source tracking enabled' as status;