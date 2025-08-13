-- Create Multi-Framework Tables Only
-- Run this first in Supabase SQL Editor

-- Create frameworks table
CREATE TABLE IF NOT EXISTS frameworks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  description TEXT,
  total_controls INTEGER NOT NULL,
  implementation_levels JSONB,
  categories JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create unified framework controls table
CREATE TABLE IF NOT EXISTS framework_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  control_id TEXT NOT NULL,
  control_name TEXT NOT NULL,
  subcontrol_id TEXT,
  subcontrol_name TEXT,
  requirement TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  implementation_level TEXT,
  priority TEXT DEFAULT 'Medium',
  control_type TEXT,
  operational_capability TEXT,
  implementation_spec TEXT,
  baseline_low BOOLEAN DEFAULT FALSE,
  baseline_moderate BOOLEAN DEFAULT FALSE,
  baseline_high BOOLEAN DEFAULT FALSE,
  function_category TEXT,
  trust_service_principle TEXT,
  safeguard_type TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(framework_id, control_id, subcontrol_id)
);

-- Create project frameworks junction table
CREATE TABLE IF NOT EXISTS project_frameworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(project_id, framework_id)
);

-- Enhance safeguard_mappings for multi-framework support
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS framework_id TEXT REFERENCES frameworks(id);
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS control_ref TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS manual_override BOOLEAN DEFAULT FALSE;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS override_reason TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS override_by TEXT;
ALTER TABLE safeguard_mappings ADD COLUMN IF NOT EXISTS override_at TIMESTAMP;

-- Create control scoring table
CREATE TABLE IF NOT EXISTS control_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  control_id TEXT NOT NULL,
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  confidence_level TEXT NOT NULL CHECK (confidence_level IN ('High', 'Medium', 'Low')),
  evidence_count INTEGER DEFAULT 0,
  subcontrol_scores JSONB,
  last_updated TIMESTAMP DEFAULT NOW(),
  UNIQUE(project_id, framework_id, control_id)
);

-- Create framework scoring table
CREATE TABLE IF NOT EXISTS framework_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  framework_id TEXT REFERENCES frameworks(id) ON DELETE CASCADE,
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  category_scores JSONB,
  implementation_group_scores JSONB,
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
  evidence_attachments TEXT[],
  status TEXT DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected', 'needs_review'))
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_framework_controls_framework_id ON framework_controls(framework_id);
CREATE INDEX IF NOT EXISTS idx_framework_controls_control_id ON framework_controls(control_id);
CREATE INDEX IF NOT EXISTS idx_framework_controls_category ON framework_controls(category);
CREATE INDEX IF NOT EXISTS idx_framework_controls_implementation_level ON framework_controls(implementation_level);
CREATE INDEX IF NOT EXISTS idx_project_frameworks_project_id ON project_frameworks(project_id);
CREATE INDEX IF NOT EXISTS idx_project_frameworks_framework_id ON project_frameworks(framework_id);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_framework_id ON safeguard_mappings(framework_id);
CREATE INDEX IF NOT EXISTS idx_safeguard_mappings_control_ref ON safeguard_mappings(control_ref);