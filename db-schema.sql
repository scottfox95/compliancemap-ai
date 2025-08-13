-- Documents table
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename TEXT NOT NULL,
  file_type TEXT NOT NULL, -- 'pdf' or 'md'
  markdown_content TEXT NOT NULL,
  upload_date TIMESTAMP DEFAULT NOW(),
  processing_status TEXT DEFAULT 'pending'
);

-- Text chunks table  
CREATE TABLE text_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id),
  chunk_text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  processed BOOLEAN DEFAULT FALSE
);

-- CIS v8 safeguards table (populate from cisv8.json)
CREATE TABLE cis_safeguards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  control_id TEXT NOT NULL,
  control_name TEXT NOT NULL,
  safeguard_id TEXT NOT NULL,
  safeguard_name TEXT NOT NULL,
  requirement TEXT NOT NULL,
  implementation_group INTEGER NOT NULL
);

-- Safeguard mappings table
CREATE TABLE safeguard_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id),
  safeguard_id UUID REFERENCES cis_safeguards(id),
  status TEXT NOT NULL,
  confidence_score INTEGER NOT NULL,
  evidence_text TEXT,
  gap_summary TEXT,
  priority TEXT DEFAULT 'Medium'
);