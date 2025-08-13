# ComplianceMap AI - Phase 1 MVP

AI-powered compliance evidence mapping to CIS v8 security controls. Upload PDF documents and get automated assessments against Implementation Group 1 safeguards.

## 🚀 Features

- **PDF Document Upload**: Drag-and-drop interface with validation
- **AI-Powered Analysis**: Claude AI analyzes content against CIS v8 safeguards  
- **Compliance Dashboard**: Color-coded results with confidence scores
- **IG1 Focus**: Prioritizes essential cyber hygiene controls
- **Gap Analysis**: Identifies missing implementations with priority levels

## 🛠️ Technology Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API routes, Supabase database
- **AI**: Anthropic Claude API for evidence classification
- **Processing**: PDF text extraction and intelligent chunking

## 📋 Prerequisites

- Node.js 18+ 
- Supabase account
- Anthropic Claude API key

## ⚡ Quick Start

1. **Clone and Install**
   ```bash
   cd compliancemap-ai
   npm install
   ```

2. **Environment Setup**
   Update `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ANTHROPIC_API_KEY=your-claude-key
   ```

3. **Database Setup**
   - Create Supabase project
   - Run SQL from `db-schema.sql` in Supabase SQL editor
   - Load CIS v8 data: `npm run load-cis-data`

4. **Run Development Server**
   ```bash
   npm run dev
   ```

Visit `http://localhost:3000` to start using the application.

## 🔄 Usage Workflow

1. **Upload**: Go to `/upload` and drop a PDF compliance document
2. **Process**: System extracts text and creates analyzable chunks
3. **Analyze**: Click "Start Analysis" to run AI mapping against CIS v8
4. **Review**: View color-coded compliance results with confidence scores

## 🎯 CIS v8 Implementation Groups

- **IG1 (Essential)**: Basic cyber hygiene for all organizations
- **IG2 (Foundational)**: Additional controls for organizations with IT security staff  
- **IG3 (Organizational)**: Advanced controls for mature security programs

*Phase 1 focuses on IG1 safeguards to control API costs while proving the concept.*

## 📊 Color Coding System

- 🟢 **Green (≥90%)**: Compliant - Strong evidence of implementation
- 🟡 **Yellow (50-89%)**: Partially Compliant - Some evidence, gaps exist
- 🔴 **Red (<50%)**: Not Implemented - Insufficient or no evidence

## 🗂️ Project Structure

```
├── src/app/                    # Next.js pages and API routes
│   ├── api/upload/            # File upload handling
│   ├── api/process/           # PDF text extraction
│   ├── api/claude/            # AI analysis
│   ├── upload/                # Upload interface
│   └── results/[id]/          # Results dashboard
├── src/components/            # Reusable UI components
├── src/lib/                   # Utility libraries
├── data/                      # CIS v8 data and loader script
├── uploads/                   # File storage directory
└── docs/                      # Documentation
```

## 🔧 Development Commands

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run load-cis-data # Populate CIS v8 safeguards
```

## 📝 Current Limitations (Phase 1)

- Single document processing at a time
- IG1 safeguards only (18 controls) 
- No user authentication (single tenant)
- Basic error handling and retry logic
- Local file storage only

## 🚧 Future Enhancements (Phase 2+)

- Multi-document analysis
- Full IG2/IG3 support
- User authentication and multi-tenancy
- Advanced reporting and analytics
- Integration with security tools
- Automated remediation suggestions

## 🤝 Contributing

This is a Phase 1 MVP. For issues or feature requests, please refer to the project documentation.

## 📄 License

Private project - Phase 1 MVP implementation.
