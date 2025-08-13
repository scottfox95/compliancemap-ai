# ComplianceMap AI - Setup Instructions

## Prerequisites
- Node.js 18+ installed
- Supabase account
- Anthropic Claude API key

## Setup Steps

### 1. Environment Variables
Update `.env.local` with your actual API keys:

```env
# Get these from your Supabase project settings
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Get this from Anthropic Console
ANTHROPIC_API_KEY=your-claude-api-key
```

### 2. Database Setup
1. Create a new Supabase project
2. Run the SQL from `db-schema.sql` in the Supabase SQL editor
3. Load CIS v8 data by running:
   ```bash
   npm run load-cis-data
   ```

### 3. Install Dependencies
```bash
npm install
```

### 4. Run Development Server
```bash
npm run dev
```

## Project Structure
```
├── src/app/                    # Next.js app router pages
│   ├── api/                   # API routes
│   │   ├── upload/            # File upload handler
│   │   ├── process/           # PDF processing
│   │   └── claude/            # AI analysis
│   ├── upload/                # Upload page
│   └── results/[id]/          # Results page
├── src/components/            # React components
├── src/lib/                   # Utility libraries
├── data/                      # CIS v8 data and loader
├── uploads/                   # Uploaded files storage
└── docs/                      # Documentation
```

## Usage Flow
1. Visit `/upload` and drop a PDF compliance document
2. System processes the PDF and extracts text chunks
3. Click "Start Analysis" to run AI mapping against CIS v8 safeguards
4. View results with color-coded compliance status

## Troubleshooting
- Make sure all environment variables are set correctly
- Ensure Supabase database schema is created
- Check that the uploads directory has write permissions
- Verify your Claude API key has sufficient credits

## Current Limitations (Phase 1)
- Only processes IG1 safeguards to control API costs
- Single document processing at a time
- No user authentication (single tenant)
- Basic error handling and retry logic