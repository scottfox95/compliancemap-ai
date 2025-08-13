-- Enhanced Confidence Scoring Migration
-- Add columns to safeguard_mappings table for detailed confidence factors

ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS confidence_factors JSONB;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS evidence_quality TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS partial_evidence BOOLEAN DEFAULT FALSE;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS confidence_reasoning TEXT;

-- Add columns to documents table for enhanced metadata
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size INTEGER;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS conversion_status TEXT DEFAULT 'completed';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS conversion_error TEXT;

-- Update existing records to have proper file_type values
UPDATE documents SET file_type = 'pdf' WHERE file_type IS NULL OR file_type = '';

-- Add index for better performance on confidence queries
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_confidence ON safeguard_mappings(confidence_score DESC);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_quality ON safeguard_mappings(evidence_quality);

-- Example confidence_factors JSONB structure:
-- {
--   "textSpecificity": 0.85,
--   "keywordMatches": 0.70,
--   "contextRelevance": 0.90,
--   "evidenceLength": 0.60,
--   "multipleReferences": 0.40,
--   "technicalDetail": 0.75,
--   "policyAlignment": 0.50
-- }