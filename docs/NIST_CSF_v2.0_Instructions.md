| Fact            | Details                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Intent**      | Provide voluntary framework to help organizations manage and reduce cybersecurity risk through core functions and implementation tiers. |
| **Granularity** | 6 Core Functions with Categories and Subcategories, plus 4 Implementation Tiers for organizational maturity assessment.               |
| **Outcome**     | A subcategory is *complete* when the organization demonstrates **current state assessment, target state definition, and gap closure**. |

## Reading & Using nist_csf_v2.0.json

### 2.1 File Shape
```json
[
  {
    "name": "Asset Management Strategy",
    "description": "Organizational priorities, constraints, risk tolerance, and assumptions are established and used to support operational risk decisions on managing assets.",
    "ref_code": "GV.AM-01",
    "function": "Govern",
    "category": "Asset Management",
    "implementation_tier": "all",
    "dti": "medium",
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
  "control_id": "GV.AM-01",
  "control_name": "Asset Management Strategy",
  "requirement": "Organizational priorities, constraints, risk tolerance, and assumptions are established and used to support operational risk decisions on managing assets.",
  "function": "Govern",
  "category": "Asset Management",
  "implementation_tier": "all"
}
```

### 2.3 Readiness‑Analysis Workflow

**Ingest Controls**
```python
controls = {c["ref_code"]: c for c in json_data}
subcategory_list = [
  {"control_id": c["ref_code"],
   "control_name": c["name"],
   "requirement": c["description"],
   "function": c["function"],
   "category": c["category"],
   "implementation_tier": c["implementation_tier"]}
  for c in json_data
]
```

**Prioritize**
- Assess by **Core Function**: Govern → Identify → Protect → Detect → Respond → Recover
- Within functions, prioritize foundational categories first
- Consider **Implementation Tier** maturity level (Partial → Risk Informed → Repeatable → Adaptive)

| Column          | Value                                                                      |
| --------------- | -------------------------------------------------------------------------- |
| `status`        | `Achieved` / `Partially Achieved` / `Not Achieved` / `Not Applicable`     |
| `current_tier`  | `Partial` / `Risk Informed` / `Repeatable` / `Adaptive`                   |
| `target_tier`   | Organization's target implementation tier                                  |
| `evidence_refs` | Policies, procedures, risk assessments, incident reports, metrics        |
| `gap_summary`   | one‑line description of what's needed to reach target tier               |
| `priority`      | High / Medium / Low (based on risk and tier progression)                  |

**Ask Targeted Evidence Questions**

"Provide evidence of asset management strategy including organizational priorities documentation, risk tolerance statements, and operational risk decision processes that demonstrate achievement of NIST CSF subcategory GV.AM-01."

**Score Completeness**

% Subcategories achieved per Function → color code (Green ≥ 90%, Yellow 50‑89%, Red < 50%).

**Suggest Remediation**

Use subcategory outcomes + NIST CSF implementation guidance to outline tier progression and capability improvement.

**Produce Executive Output**

CSF profile comparison, implementation tier assessment, cybersecurity program maturity roadmap.

| Purpose                   | Template                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Evidence request**      | "For subcategory *${control_id} – ${control_name}*, supply evidence demonstrating: *${requirement}*. Include current state assessment and target state definition." |
| **Status classification** | "Given the evidence below, assess achievement of NIST CSF subcategory ${control_id}. Consider implementation tier maturity and cybersecurity outcome. Explain in ≤75 words." |
| **Remediation planning**  | "For each subcategory marked 'Not Achieved', draft implementation plan with tier progression, capability development, and measurement approach." |

## Pitfalls & Guard‑Rails

- **Core Functions** (6 total - updated in v2.0):
  - **Govern (GV)** - establish and monitor organization's cybersecurity risk strategy
  - **Identify (ID)** - develop understanding of asset management, business environment, governance, risk assessment, risk management strategy, supply chain risk management
  - **Protect (PR)** - develop and implement appropriate safeguards
  - **Detect (DE)** - develop and implement appropriate activities to identify cybersecurity events
  - **Respond (RS)** - develop and implement appropriate activities regarding detected cybersecurity incidents
  - **Recover (RC)** - develop and implement appropriate activities to restore services impaired by cybersecurity incidents
- **Implementation Tiers** (organizational maturity):
  - **Tier 1 (Partial)** - ad hoc, reactive approach
  - **Tier 2 (Risk Informed)** - risk management practices approved by management
  - **Tier 3 (Repeatable)** - formal policies, regular updates to practices
  - **Tier 4 (Adaptive)** - continuous improvement culture, advanced cybersecurity
- **Profiles** - alignment of CSF with business requirements, risk tolerance, resources
- **Categories** organize subcategories within each function
- **Informative References** map to other frameworks (ISO 27001, NIST 800-53, etc.)
- **Supply Chain** considerations integrated throughout framework
- **Outcomes Focus** rather than specific activities or technologies

### Example Compliance Record
```json
{
  "control_id": "GV.AM-01",
  "control_name": "Asset Management Strategy",
  "requirement": "Organizational priorities, constraints, risk tolerance, and assumptions are established and used to support operational risk decisions on managing assets.",
  "status": "Achieved",
  "current_tier": "Risk Informed",
  "target_tier": "Repeatable",
  "evidence_refs": ["Asset-Management-Strategy-2024.pdf", "Risk-Tolerance-Statement.pdf", "Asset-Risk-Decisions-Log.xlsx"],
  "gap_summary": "",
  "priority": "Medium",
  "remediation": "",
  "function": "Govern",
  "category": "Asset Management"
}
```