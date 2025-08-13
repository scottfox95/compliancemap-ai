-- Multi-Framework Support Migration
-- Phase 3.1: Transform from CIS-only to multi-framework compliance platform

-- Create frameworks table
CREATE TABLE IF NOT EXISTS frameworks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  description TEXT,
  total_controls INTEGER NOT NULL,
  implementation_levels JSONB, -- ['IG1', 'IG2', 'IG3'] for CIS, null for others
  categories JSONB, -- Framework-specific category structure
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert framework metadata
INSERT INTO frameworks (id, name, version, description, total_controls, implementation_levels, categories) VALUES
('cisv8', 'CIS Controls v8', '8.0', 'Essential cyber hygiene practices', 18, '["IG1", "IG2", "IG3"]', '["Inventory and Control of Enterprise Assets", "Inventory and Control of Software Assets", "Data Protection", "Secure Configuration of Enterprise Assets and Software", "Account Management", "Access Control Management", "Continuous Vulnerability Management", "Audit Log Management", "Email and Web Browser Protections", "Malware Defenses", "Data Recovery", "Network Infrastructure Management", "Network Monitoring and Defense", "Security Awareness and Skills Training", "Service Provider Management", "Application Software Security", "Incident Response Management", "Penetration Testing"]'),
('iso27001', 'ISO 27001:2022', '2022', 'Information security management systems', 93, null, '["organizational control", "people control", "physical control", "technological control"]'),
('soc2', 'SOC 2 Type II', 'Type II', 'Service organization controls', 64, null, '["Common Criteria", "Security", "Availability", "Processing Integrity", "Confidentiality", "Privacy"]'),
('hipaa_v2', 'HIPAA Security Rule v2', 'v2', 'Protected Health Information safeguards', 45, null, '["Administrative Safeguards", "Physical Safeguards", "Technical Safeguards"]'),
('nist_800_53_v4', 'NIST 800-53 v4', 'Revision 4', 'Security controls for federal information systems', 540, null, '["Access Control", "Awareness and Training", "Audit and Accountability", "Security Assessment and Authorization", "Configuration Management", "Contingency Planning", "Identification and Authentication", "Incident Response", "Maintenance", "Media Protection", "Physical and Environmental Protection", "Planning", "Personnel Security", "Risk Assessment", "System and Services Acquisition", "System and Communications Protection", "System and Information Integrity", "Program Management"]'),
('nist_csf_v2', 'NIST Cybersecurity Framework v2.0', '2.0', 'Cybersecurity risk management framework', 106, null, '["Govern", "Identify", "Protect", "Detect", "Respond", "Recover"]')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  version = EXCLUDED.version,
  description = EXCLUDED.description,
  total_controls = EXCLUDED.total_controls,
  implementation_levels = EXCLUDED.implementation_levels,
  categories = EXCLUDED.categories,
  updated_at = NOW();

-- Create unified framework controls table (replaces cis_safeguards)
CREATE TABLE IF NOT EXISTS framework_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  control_id TEXT NOT NULL, -- e.g., 'cis1', 'a.5.1', 'CC1.1', '164.308(a)(2)', 'AC-1', 'GV.AM-01'
  control_name TEXT NOT NULL,
  subcontrol_id TEXT, -- CIS has subcontrols (1.1, 1.2), others may not
  subcontrol_name TEXT,
  requirement TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  implementation_level TEXT, -- CIS: 'IG1'/'IG2'/'IG3', others: null or framework-specific
  priority TEXT DEFAULT 'Medium',
  control_type TEXT, -- ISO: 'preventive'/'detective', SOC2: varies, HIPAA: 'administrative'/'physical'/'technical'
  operational_capability TEXT, -- ISO specific
  implementation_spec TEXT, -- HIPAA: 'Required'/'Addressable'
  baseline_low BOOLEAN DEFAULT FALSE, -- NIST 800-53 baselines
  baseline_moderate BOOLEAN DEFAULT FALSE,
  baseline_high BOOLEAN DEFAULT FALSE,
  function_category TEXT, -- NIST CSF: 'Govern', 'Identify', etc.
  trust_service_principle TEXT, -- SOC 2: 'Security', 'Availability', etc.
  safeguard_type TEXT, -- HIPAA: 'administrative', 'physical', 'technical'
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(framework_id, control_id, subcontrol_id)
);

-- Create project frameworks junction table (many-to-many)
CREATE TABLE IF NOT EXISTS project_frameworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(project_id, framework_id)
);

-- Migrate existing CIS v8 data to new structure
-- First, ensure all projects have CIS v8 enabled by default
INSERT INTO project_frameworks (project_id, framework_id, enabled)
SELECT d.id, 'cisv8', TRUE
FROM documents d
ON CONFLICT (project_id, framework_id) DO NOTHING;

-- Migrate cis_safeguards to framework_controls
INSERT INTO framework_controls (
  framework_id, 
  control_id, 
  control_name, 
  subcontrol_id, 
  subcontrol_name, 
  requirement, 
  category, 
  implementation_level
)
SELECT 
  'cisv8',
  cs.control_id,
  cs.control_name,
  cs.safeguard_id,
  cs.safeguard_name,
  cs.requirement,
  cs.control_name, -- Use control_name as category for CIS
  CASE 
    WHEN cs.implementation_group = 1 THEN 'IG1'
    WHEN cs.implementation_group = 2 THEN 'IG2'
    WHEN cs.implementation_group = 3 THEN 'IG3'
    ELSE NULL
  END
FROM cis_safeguards cs
ON CONFLICT (framework_id, control_id, subcontrol_id) DO NOTHING;

-- Enhance safeguard_mappings for multi-framework support
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS framework_id TEXT REFERENCES frameworks(id);
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS control_ref TEXT; -- unified reference like 'cis1.1', 'a.5.1'
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS manual_override BOOLEAN DEFAULT FALSE;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS override_reason TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS override_by TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS override_at TIMESTAMP;

-- Update existing mappings with framework_id and control_ref
UPDATE safeguard_mappings 
SET framework_id = 'cisv8',
    control_ref = cs.control_id || '.' || cs.safeguard_id
FROM cis_safeguards cs
WHERE safeguard_mappings.safeguard_id = cs.id
  AND safeguard_mappings.framework_id IS NULL;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_framework_controls_framework_id ON framework_controls(framework_id);
CREATE INDEX IF NOT EXISTS idx_framework_controls_control_id ON framework_controls(control_id);
CREATE INDEX IF NOT EXISTS idx_framework_controls_category ON framework_controls(category);
CREATE INDEX IF NOT EXISTS idx_framework_controls_implementation_level ON framework_controls(implementation_level);
CREATE INDEX IF NOT EXISTS idx_project_frameworks_project_id ON project_frameworks(project_id);
CREATE INDEX IF NOT EXISTS idx_project_frameworks_framework_id ON project_frameworks(framework_id);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_framework_id ON safeguard_mappings(framework_id);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_control_ref ON safeguard_mappings(control_ref);

-- Create control scoring table for per-control compliance percentages
CREATE TABLE IF NOT EXISTS control_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  control_id TEXT NOT NULL,
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  confidence_level TEXT NOT NULL CHECK (confidence_level IN ('High', 'Medium', 'Low')),
  evidence_count INTEGER DEFAULT 0,
  subcontrol_scores JSONB, -- Array of subcontrol scoring details
  last_updated TIMESTAMP DEFAULT NOW(),
  UNIQUE(project_id, framework_id, control_id)
);

-- Create framework scoring table for overall framework compliance
CREATE TABLE IF NOT EXISTS framework_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  category_scores JSONB, -- Scores by framework category
  implementation_group_scores JSONB, -- CIS-specific IG scoring
  maturity_level TEXT CHECK (maturity_level IN ('Initial', 'Developing', 'Defined', 'Managed', 'Optimizing')),
  benchmark_percentile INTEGER CHECK (benchmark_percentile >= 0 AND benchmark_percentile <= 100),
  last_calculated TIMESTAMP DEFAULT NOW(),
  UNIQUE(project_id, framework_id)
);

-- Create manual overrides audit table
CREATE TABLE IF NOT EXISTS manual_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mapping_id UUID REFERENCES safeguard_mappings(id) ON DELETE CASCADE,
  original_status TEXT NOT NULL,
  override_status TEXT NOT NULL,
  original_confidence INTEGER,
  override_confidence INTEGER,
  reason TEXT NOT NULL,
  justification TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  approved_at TIMESTAMP DEFAULT NOW(),
  evidence_attachments TEXT[], -- Array of file paths or URLs
  status TEXT DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected', 'needs_review'))
);

-- Create updated evidence sources view for multi-framework
CREATE OR REPLACE VIEW multi_framework_evidence_view AS
SELECT 
    sm.id as mapping_id,
    sm.framework_id,
    sm.control_ref,
    sm.status,
    sm.confidence_score,
    sm.evidence_text,
    sm.evidence_locations,
    sm.reasoning,
    sm.source_chunks,
    sm.manual_override,
    sm.override_reason,
    sm.override_by,
    sm.override_at,
    d.filename,
    d.original_filename,
    d.file_type,
    fc.control_id,
    fc.control_name,
    fc.subcontrol_id,
    fc.subcontrol_name,
    fc.requirement,
    fc.category,
    fc.implementation_level,
    f.name as framework_name,
    f.version as framework_version
FROM safeguard_mappings sm
JOIN documents d ON sm.document_id = d.id
JOIN framework_controls fc ON (
    sm.framework_id = fc.framework_id AND 
    sm.control_ref = COALESCE(fc.control_id || '.' || fc.subcontrol_id, fc.control_id)
)
JOIN frameworks f ON sm.framework_id = f.id
WHERE sm.evidence_locations IS NOT NULL;

-- Add comments for documentation
COMMENT ON TABLE frameworks IS 'Master table of supported compliance frameworks';
COMMENT ON TABLE framework_controls IS 'Unified table for all framework controls and subcontrols';
COMMENT ON TABLE project_frameworks IS 'Many-to-many relationship between projects and frameworks';
COMMENT ON TABLE control_scores IS 'Per-control compliance scoring with confidence levels';
COMMENT ON TABLE framework_scores IS 'Overall framework compliance scores and analytics';
COMMENT ON TABLE manual_overrides IS 'Audit trail for manual compliance assessment overrides';

COMMENT ON COLUMN framework_controls.control_id IS 'Framework-specific control identifier (cis1, a.5.1, CC1.1, etc.)';
COMMENT ON COLUMN framework_controls.subcontrol_id IS 'Sub-control identifier where applicable (1.1, 1.2 for CIS)';
COMMENT ON COLUMN framework_controls.implementation_level IS 'CIS Implementation Groups (IG1-3) or framework-specific levels';
COMMENT ON COLUMN framework_controls.control_type IS 'Type classification (preventive, detective, corrective, etc.)';
COMMENT ON COLUMN framework_controls.operational_capability IS 'ISO 27001 operational capability mapping';
COMMENT ON COLUMN framework_controls.implementation_spec IS 'HIPAA implementation specification type (Required/Addressable)';
COMMENT ON COLUMN framework_controls.baseline_low IS 'NIST 800-53 Low impact baseline inclusion';
COMMENT ON COLUMN framework_controls.baseline_moderate IS 'NIST 800-53 Moderate impact baseline inclusion';
COMMENT ON COLUMN framework_controls.baseline_high IS 'NIST 800-53 High impact baseline inclusion';
COMMENT ON COLUMN framework_controls.function_category IS 'NIST CSF core function (Govern, Identify, Protect, etc.)';
COMMENT ON COLUMN framework_controls.trust_service_principle IS 'SOC 2 trust service principle';
COMMENT ON COLUMN framework_controls.safeguard_type IS 'HIPAA safeguard type (administrative, physical, technical)';

COMMENT ON COLUMN safeguard_mappings.framework_id IS 'Reference to the compliance framework being assessed';
COMMENT ON COLUMN safeguard_mappings.control_ref IS 'Unified control reference for easy lookup (e.g., cis1.1, a.5.1)';
COMMENT ON COLUMN safeguard_mappings.manual_override IS 'Flag indicating manual expert override of AI assessment';
COMMENT ON COLUMN safeguard_mappings.override_reason IS 'Business reason for manual override';
COMMENT ON COLUMN safeguard_mappings.override_by IS 'User who performed the manual override';
COMMENT ON COLUMN safeguard_mappings.override_at IS 'Timestamp of manual override';

-- Create function to calculate control scores
CREATE OR REPLACE FUNCTION calculate_control_score(
    p_project_id UUID,
    p_framework_id TEXT,
    p_control_id TEXT
) RETURNS INTEGER AS $$
DECLARE
    avg_score INTEGER;
    control_count INTEGER;
BEGIN
    -- Calculate average score for all subcontrols of this control
    SELECT 
        COALESCE(ROUND(AVG(
            CASE 
                WHEN sm.manual_override THEN 
                    CASE sm.status
                        WHEN 'Compliant' THEN 100
                        WHEN 'Partially Compliant' THEN 50
                        WHEN 'Not Implemented' THEN 0
                        ELSE 0
                    END
                ELSE 
                    CASE sm.status
                        WHEN 'Compliant' THEN sm.confidence_score
                        WHEN 'Partially Compliant' THEN sm.confidence_score * 0.5
                        WHEN 'Not Implemented' THEN 0
                        ELSE 0
                    END
            END
        )), 0),
        COUNT(*)
    INTO avg_score, control_count
    FROM safeguard_mappings sm
    JOIN framework_controls fc ON (
        sm.framework_id = fc.framework_id AND
        sm.control_ref = COALESCE(fc.control_id || '.' || fc.subcontrol_id, fc.control_id)
    )
    WHERE sm.document_id = p_project_id
      AND sm.framework_id = p_framework_id
      AND fc.control_id = p_control_id
      AND sm.status != 'Not Applicable';
    
    -- Return 0 if no applicable controls found
    IF control_count = 0 THEN
        RETURN 0;
    END IF;
    
    RETURN avg_score;
END;
$$ LANGUAGE plpgsql;