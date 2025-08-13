| Fact            | Details                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Intent**      | Demonstrate effective controls over service organization's systems relevant to security, availability, processing integrity, confidentiality, and privacy. |
| **Granularity** | Controls organized by 5 Trust Service Principles with criteria for design and operating effectiveness.                                   |
| **Outcome**     | A control is *complete* when it's **designed effectively** and **operating effectively** over the examination period (Type II).        |

## Reading & Using soc2.json

### 2.1 File Shape
```json
[
  {
    "name": "Control Environment",
    "description": "The entity demonstrates a commitment to integrity and ethical values...",
    "ref_code": "CC1.1",
    "category": "Common Criteria",
    "trust_service_principle": "Security",
    "control_activity": "Entity Level Controls",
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
  "control_id": "CC1.1",
  "control_name": "Control Environment",
  "requirement": "The entity demonstrates a commitment to integrity and ethical values...",
  "trust_service_principle": "Security",
  "category": "Common Criteria",
  "control_activity": "Entity Level Controls"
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
   "trust_service_principle": c["trust_service_principle"],
   "category": c["category"],
   "control_activity": c["control_activity"]}
  for c in json_data
]
```

**Prioritize**
- Assess Common Criteria (CC) controls first (foundational)
- Then assess principle-specific controls (Security, Availability, etc.)
- Sort by control reference (CC1.1, CC1.2, A1.1, etc.)

| Column          | Value                                                                      |
| --------------- | -------------------------------------------------------------------------- |
| `status`        | `Effective` / `Partially Effective` / `Ineffective` / `Not Applicable`    |
| `design_effectiveness` | Whether control is appropriately designed                           |
| `operating_effectiveness` | Whether control operated effectively during period               |
| `evidence_refs` | Policies, procedures, system configurations, testing results             |
| `gap_summary`   | one‑line description of what's missing                                     |
| `priority`      | High / Medium / Low (based on risk and materiality)                       |

**Ask Targeted Evidence Questions**

"Provide evidence of design and operating effectiveness for SOC 2 control CC1.1 including governance documentation and evidence of management oversight during the examination period."

**Score Completeness**

% Controls effective per Trust Service Principle → color code (Green ≥ 90%, Yellow 50‑89%, Red < 50%).

**Suggest Remediation**

Use control criteria + SOC 2 best practices to outline remediation for both design and operating effectiveness gaps.

**Produce Executive Output**

Trust Service Principle dashboard, control effectiveness summary, remediation roadmap.

| Purpose                   | Template                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Evidence request**      | "For control *${control_id} – ${control_name}*, supply evidence of design and operating effectiveness proving: *${requirement}*."          |
| **Status classification** | "Given the evidence below, assess if SOC 2 control ${control_id} is designed effectively and operating effectively. Consider both design adequacy and operational consistency over the examination period. Explain in ≤75 words." |
| **Remediation planning**  | "For each control marked 'Ineffective', draft remediation plan addressing design gaps and/or operating deficiencies with testing approach." |

## Pitfalls & Guard‑Rails

- **Design vs Operating Effectiveness** - controls must be both appropriately designed AND operating effectively
- **Examination Period** - Type II requires evidence over time (minimum 6 months), not point-in-time
- **Trust Service Principles** apply different criteria:
  - **Security** - foundational for all engagements
  - **Availability** - system operational and usable as agreed
  - **Processing Integrity** - complete, valid, accurate, timely, authorized processing
  - **Confidentiality** - designated confidential information protected
  - **Privacy** - personal information collected, used, retained, disclosed per privacy notice
- **Common Criteria (CC)** controls are foundational and apply to all principles
- **Control Activities** range from entity-level to application-level controls
- **Complementary User Entity Controls (CUECs)** may apply for some services
- **Subservice Organizations** controls may need to be considered

### Example Compliance Record
```json
{
  "control_id": "CC1.1",
  "control_name": "Control Environment",
  "requirement": "The entity demonstrates a commitment to integrity and ethical values...",
  "status": "Effective",
  "design_effectiveness": true,
  "operating_effectiveness": true,
  "evidence_refs": ["Code-of-Conduct-2024.pdf", "Board-Meeting-Minutes.pdf", "Ethics-Training-Records.xlsx", "Quarterly-Risk-Reports.pdf"],
  "gap_summary": "",
  "priority": "High",
  "remediation": "",
  "trust_service_principle": "Security",
  "category": "Common Criteria",
  "control_activity": "Entity Level Controls"
}
```