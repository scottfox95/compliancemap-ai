| Fact            | Details                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Intent**      | Establish, implement, maintain and continually improve an Information Security Management System (ISMS) to protect information assets. |
| **Granularity** | 93 controls organized into 4 categories: Organizational, People, Physical, and Technological controls.                                   |
| **Outcome**     | A control is *complete* when the org can show evidence proving it's **implemented, documented, monitored, and reviewed**.             |

## Reading & Using iso27001.json

### 2.1 File Shape
```json
[
  {
    "name": "policies for information security",
    "description": "information security policy and topic-specific policies should be defined...",
    "ref_code": "a.5.1",
    "category": "organizational control",
    "control_type": "preventive",
    "operational_capability": "governance",
    "subcategory": "organizational control",
    "dti": "easy",
    "dtc": "easy",
    "meta": {},
    "subcontrols": []
  }
  // ...
]
```

### 2.2 Minimal Canonical Schema (Post‑Parse)
```json
{
  "control_id": "a.5.1",
  "control_name": "policies for information security",
  "requirement": "information security policy and topic-specific policies should be defined, approved by management, published, communicated to and acknowledged by relevant personnel and relevant interested parties, and reviewed at planned intervals and if significant changes occur.",
  "category": "organizational control",
  "control_type": "preventive",
  "operational_capability": "governance"
}
```

### 2.3 Readiness‑Analysis Workflow

**Ingest Controls**
```python
controls = {c["ref_code"]: c for c in json_data}
control_list = [
  {"control_id": c["ref_code"],
   "control_name": c["name"],
   "requirement": c["description"],
   "category": c["category"],
   "control_type": c["control_type"],
   "operational_capability": c["operational_capability"]}
  for c in json_data
]
```

**Prioritize**
- Assess all controls equally (no Implementation Groups like CIS)
- Sort controls by reference code (a.5.1, a.5.2, a.6.1, etc.)
- Focus on risk-based approach and PDCA methodology

| Column          | Value                                                                      |
| --------------- | -------------------------------------------------------------------------- |
| `status`        | `Compliant` / `Partially Compliant` / `Not Implemented` / `Not Applicable` |
| `evidence_refs` | Policy documents, procedures, audit reports, risk assessments             |
| `gap_summary`   | one‑line description of what's missing                                     |
| `priority`      | High / Medium / Low (based on risk assessment)                             |

**Ask Targeted Evidence Questions**

"Provide the current information security policy document and evidence of management approval that demonstrates compliance with ISO 27001 control a.5.1."

**Score Completeness**

% Controls compliant per category → color code (Green ≥ 90%, Yellow 50‑89%, Red < 50%).

**Suggest Remediation**

Use control description + ISO 27001 best practices to outline next steps, considering risk-based approach.

**Produce Executive Output**

Heat‑map dashboard, gap list, ISMS improvement plan.

| Purpose                   | Template                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Evidence request**      | "For control *${control_id} – ${control_name}*, supply documents or screenshots proving: *${requirement}*."                                |
| **Status classification** | "Given the evidence excerpts below, decide if the org fully, partially, or does not meet ISO 27001 control ${control_id}. Use ISMS principles and explain in ≤75 words." |
| **Remediation planning**  | "For each control marked 'Not Implemented', draft a risk-based action plan with owners, PDCA approach, and review checkpoints."            |

## Pitfalls & Guard‑Rails

- Focus on **risk-based approach** - controls should be implemented based on risk assessment
- Apply **PDCA methodology** (Plan-Do-Check-Act) for continuous improvement
- Consider **operational capabilities** (governance, asset management, identity management, etc.)
- Document **management commitment** and resource allocation
- Ensure **competence requirements** are met for personnel
- Regular **management review** and **internal audit** processes
- **Control types**: preventive, detective, corrective
- **Categories**: organizational control, people control, physical control, technological control

### Example Compliance Record
```json
{
  "control_id": "a.5.1",
  "control_name": "policies for information security",
  "requirement": "information security policy and topic-specific policies should be defined, approved by management, published, communicated to and acknowledged by relevant personnel and relevant interested parties, and reviewed at planned intervals and if significant changes occur.",
  "status": "Compliant",
  "evidence_refs": ["InfoSec-Policy-v2.1.pdf", "Board-Approval-2024.pdf", "Staff-Training-Records.xlsx"],
  "gap_summary": "",
  "priority": "High",
  "remediation": "",
  "category": "organizational control",
  "control_type": "preventive",
  "operational_capability": "governance"
}
```