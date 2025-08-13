| Fact            | Details                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Intent**      | Provide comprehensive catalog of security and privacy controls for federal information systems based on Risk Management Framework (RMF). |
| **Granularity** | Controls organized into 18 families with Low, Moderate, and High baselines plus control enhancements.                                   |
| **Outcome**     | A control is *complete* when it's **implemented, assessed, authorized, and continuously monitored** per RMF lifecycle.                |

## Reading & Using nist_800_53_v4.json

### 2.1 File Shape
```json
[
  {
    "name": "Access Control Policy and Procedures",
    "description": "The organization develops, documents, and disseminates to [Assignment: organization-defined personnel or roles] an access control policy...",
    "ref_code": "AC-1",
    "family": "Access Control",
    "control_type": "Administrative",
    "baseline_low": true,
    "baseline_moderate": true,
    "baseline_high": true,
    "dti": "easy",
    "dtc": "medium",
    "meta": {},
    "subcontrols": []
  }
  // ...
]
```

### 2.2 Minimal Canonical Schema (Post‑Parse)
```json
{
  "control_id": "AC-1",
  "control_name": "Access Control Policy and Procedures",
  "requirement": "The organization develops, documents, and disseminates to [Assignment: organization-defined personnel or roles] an access control policy...",
  "family": "Access Control",
  "control_type": "Administrative",
  "baseline_low": true,
  "baseline_moderate": true,
  "baseline_high": true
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
   "family": c["family"],
   "control_type": c["control_type"],
   "baseline_low": c.get("baseline_low", False),
   "baseline_moderate": c.get("baseline_moderate", False),
   "baseline_high": c.get("baseline_high", False)}
  for c in json_data
]
```

**Prioritize**
- Assess controls by **security categorization** (Low → Moderate → High impact)
- Start with **Policy and Procedures** controls (-1 controls) in each family
- Sort by control family and identifier (AC-1, AC-2, AU-1, etc.)

| Column          | Value                                                                      |
| --------------- | -------------------------------------------------------------------------- |
| `status`        | `Implemented` / `Partially Implemented` / `Planned` / `Not Implemented`   |
| `baseline_requirement` | `Low` / `Moderate` / `High` based on system categorization          |
| `evidence_refs` | Control implementation evidence, assessment reports, POA&Ms              |
| `gap_summary`   | one‑line description of implementation gaps                                |
| `priority`      | High / Medium / Low (based on baseline and risk)                          |

**Ask Targeted Evidence Questions**

"Provide control implementation evidence for NIST 800-53 control AC-1 including access control policy, procedures, and evidence of organizational dissemination and periodic review."

**Score Completeness**

% Controls implemented per family → color code (Green ≥ 90%, Yellow 50‑89%, Red < 50%).

**Suggest Remediation**

Use control guidance + NIST SP 800-53A assessment procedures to outline implementation and assessment approach.

**Produce Executive Output**

RMF compliance dashboard, control family gaps, authorization readiness assessment.

| Purpose                   | Template                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Evidence request**      | "For control *${control_id} – ${control_name}*, supply implementation evidence proving: *${requirement}*. Include assessment evidence per SP 800-53A." |
| **Status classification** | "Given the evidence below, assess NIST 800-53 control ${control_id} implementation status per RMF guidance. Consider control objectives and assessment procedures. Explain in ≤75 words." |
| **Remediation planning**  | "For each control marked 'Not Implemented', draft RMF-aligned action plan with implementation approach, assessment strategy, and authorization timeline." |

## Pitfalls & Guard‑Rails

- **Risk Management Framework (RMF)** - controls are part of 6-step process:
  1. **Categorize** - determine system security category
  2. **Select** - choose baseline controls + tailoring
  3. **Implement** - deploy controls with organizational parameters
  4. **Assess** - evaluate effectiveness per SP 800-53A
  5. **Authorize** - make risk-based authorization decision
  6. **Monitor** - continuous monitoring and control assessment
- **Security Baselines**:
  - **Low** - limited adverse impact
  - **Moderate** - serious adverse impact  
  - **High** - severe or catastrophic adverse impact
- **Control Families** (18 total):
  - AC (Access Control), AT (Awareness and Training), AU (Audit and Accountability)
  - CA (Security Assessment and Authorization), CM (Configuration Management)
  - CP (Contingency Planning), IA (Identification and Authentication)
  - IR (Incident Response), MA (Maintenance), MP (Media Protection)
  - PE (Physical and Environmental Protection), PL (Planning), PS (Personnel Security)
  - RA (Risk Assessment), SA (System and Services Acquisition)
  - SC (System and Communications Protection), SI (System and Information Integrity)
  - PM (Program Management)
- **Control Enhancements** - numbered extensions (e.g., AC-2(1), AC-2(2))
- **Organizational Parameters** - assignment and selection statements need customization
- **Tailoring** - controls may be modified based on organizational needs
- **Common Controls** - inherited from organizational level vs system-specific

### Example Compliance Record
```json
{
  "control_id": "AC-1",
  "control_name": "Access Control Policy and Procedures",
  "requirement": "The organization develops, documents, and disseminates to [Assignment: organization-defined personnel or roles] an access control policy...",
  "status": "Implemented",
  "baseline_requirement": "Low",
  "evidence_refs": ["Access-Control-Policy-v3.2.pdf", "AC-Procedures-2024.pdf", "Policy-Dissemination-Log.xlsx", "Annual-Review-2024.pdf"],
  "gap_summary": "",
  "priority": "High",
  "remediation": "",
  "family": "Access Control",
  "control_type": "Administrative"
}
```