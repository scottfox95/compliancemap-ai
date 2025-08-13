| Fact            | Details                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Intent**      | Protect the confidentiality, integrity, and availability of Protected Health Information (PHI) through technical, physical, and administrative safeguards. |
| **Granularity** | Controls organized into Administrative, Physical, and Technical safeguards with required and addressable implementation specifications. |
| **Outcome**     | A safeguard is *complete* when the covered entity has **implemented, documented, assigned accountability, and conducts periodic evaluation**. |

## Reading & Using hipaa_v2.json

### 2.1 File Shape
```json
[
  {
    "name": "Assigned Security Responsibility",
    "description": "Assign responsibility for the development and implementation of policies and procedures to protect the confidentiality, integrity, and availability of electronic protected health information for the covered entity or business associate.",
    "ref_code": "164.308(a)(2)",
    "category": "Administrative Safeguards",
    "implementation_spec": "Required",
    "safeguard_type": "administrative",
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
  "control_id": "164.308(a)(2)",
  "control_name": "Assigned Security Responsibility",
  "requirement": "Assign responsibility for the development and implementation of policies and procedures to protect the confidentiality, integrity, and availability of electronic protected health information for the covered entity or business associate.",
  "category": "Administrative Safeguards",
  "implementation_spec": "Required",
  "safeguard_type": "administrative"
}
```

### 2.3 Readiness‑Analysis Workflow

**Ingest Controls**
```python
controls = {c["ref_code"]: c for c in json_data}
safeguard_list = [
  {"control_id": c["ref_code"],
   "control_name": c["name"],
   "requirement": c["description"],
   "category": c["category"],
   "implementation_spec": c["implementation_spec"],
   "safeguard_type": c["safeguard_type"]}
  for c in json_data
]
```

**Prioritize**
- Assess **Required** implementation specifications first (mandatory)
- Then assess **Addressable** specifications (implement or document alternative)
- Sort by safeguard type: Administrative → Physical → Technical

| Column          | Value                                                                      |
| --------------- | -------------------------------------------------------------------------- |
| `status`        | `Compliant` / `Partially Compliant` / `Not Implemented` / `Not Applicable` |
| `implementation_spec` | `Required` / `Addressable`                                           |
| `evidence_refs` | Policies, procedures, access logs, risk assessments, PHI inventories     |
| `gap_summary`   | one‑line description of what's missing                                     |
| `priority`      | High / Medium / Low (Required specs are always High priority)             |

**Ask Targeted Evidence Questions**

"Provide evidence of assigned security responsibility including job descriptions, organizational charts, and documentation of security officer authority that demonstrates compliance with HIPAA safeguard 164.308(a)(2)."

**Score Completeness**

% Safeguards compliant per category → color code (Green ≥ 90%, Yellow 50‑89%, Red < 50%).

**Suggest Remediation**

Use safeguard requirements + HIPAA Security Rule guidance to outline implementation steps, considering PHI risk assessment.

**Produce Executive Output**

HIPAA compliance dashboard, PHI risk gaps, security improvement plan.

| Purpose                   | Template                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Evidence request**      | "For safeguard *${control_id} – ${control_name}*, supply documentation proving PHI protection measures: *${requirement}*."                |
| **Status classification** | "Given the evidence below, assess if HIPAA safeguard ${control_id} adequately protects PHI confidentiality, integrity, and availability. Consider required vs addressable specifications. Explain in ≤75 words." |
| **Remediation planning**  | "For each safeguard marked 'Not Implemented', draft PHI-focused action plan with risk mitigation, policy development, and staff training." |

## Pitfalls & Guard‑Rails

- **PHI Focus** - all safeguards must specifically protect electronic Protected Health Information (ePHI)
- **Implementation Specifications**:
  - **Required** - must be implemented (no alternatives)
  - **Addressable** - must implement OR document why not applicable and implement alternative
- **Entity Types**:
  - **Covered Entities** - healthcare providers, health plans, healthcare clearinghouses
  - **Business Associates** - vendors that create, receive, maintain, or transmit PHI
- **Safeguard Categories**:
  - **Administrative** - policies, procedures, workforce training
  - **Physical** - facility access, workstation controls, media controls
  - **Technical** - access control, audit controls, integrity, encryption
- **Risk Assessment** required as foundation for all safeguards
- **Workforce Training** essential for administrative safeguards
- **Documentation** requirements for all policies and procedures
- **Periodic Evaluation** of security measures effectiveness

### Example Compliance Record
```json
{
  "control_id": "164.308(a)(2)",
  "control_name": "Assigned Security Responsibility",
  "requirement": "Assign responsibility for the development and implementation of policies and procedures to protect the confidentiality, integrity, and availability of electronic protected health information for the covered entity or business associate.",
  "status": "Compliant",
  "implementation_spec": "Required",
  "evidence_refs": ["HIPAA-Security-Officer-Job-Description.pdf", "Organization-Chart-2024.pdf", "Security-Responsibility-Policy.pdf"],
  "gap_summary": "",
  "priority": "High",
  "remediation": "",
  "category": "Administrative Safeguards",
  "safeguard_type": "administrative"
}
```