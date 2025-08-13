| Fact            | Details                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Intent**      | Reduce the most common real‑world cyber‑attacks through 18 prioritized controls, each broken into actionable Safeguards (sub‑controls). |
| **Granularity** | Safeguards map to **Implementation Groups (IG1 → IG3)** so smaller orgs begin with IG1 “essential cyber hygiene.”                       |
| **Outcome**     | A safeguard is *complete* when the org can show evidence proving it’s **implemented, documented, monitored, and reviewed**.             |

Reading & Using cisv8.json
2.1 File Shape
json
Copy
Edit
[
  {
    "name": "Inventory and Control of Enterprise Assets",
    "ref_code": "cis1",
    "description": "",
    "system_level": false,
    "category": "Inventory and Control of Enterprise Assets",
    "subcategory": "Devices",
    "dti": "easy",
    "dtc": "easy",
    "meta": {},
    "subcontrols": [
      {
        "name": "Establish and Maintain Detailed Enterprise Asset Inventory",
        "description": "Establish and maintain an accurate, detailed …",
        "ref_code": "1.1",
        "implementation_group": 1,
        "mitigation": "",
        "meta": {}
      }
      // …
    ]
  }
]
2.2 Minimal Canonical Schema (Post‑Parse)
json
Copy
Edit
{
  "control_id":   "cis1",
  "control_name": "Inventory and Control of Enterprise Assets",
  "safeguard_id": "1.1",
  "safeguard_name": "Establish and Maintain Detailed Enterprise Asset Inventory",
  "ig": 1,
  "requirement": "Establish and maintain an accurate, detailed, and up‑to‑date ..."
}
2.3 Readiness‑Analysis Workflow
Ingest Controls

python
Copy
Edit
controls = {c["ref_code"]: c for c in json_data}
safeguards = [
  {**s,
   "control_id": c["ref_code"],
   "control_name": c["name"]}
  for c in json_data for s in c["subcontrols"]
]
Prioritize

Assess all ig == 1 safeguards first, then IG2, IG3.

Within each IG, sort safeguards numerically (1.1, 1.2, …).
| Column          | Value                                                                      |
| --------------- | -------------------------------------------------------------------------- |
| `status`        | `Compliant` / `Partially Compliant` / `Not Implemented` / `Not Applicable` |
| `evidence_refs` | filenames, ticket numbers, policy URLs                                     |
| `gap_summary`   | one‑line description of what’s missing                                     |
| `priority`      | High / Medium / Low (derive from IG & risk)                                |

Ask Targeted Evidence Questions

“Provide the current asset‐inventory export (CSV) or CMDB API endpoint that demonstrates compliance with CIS v8 safeguard 1.1 (IG1).”

Score Completeness

% Safeguards compliant per control → color code (Green ≥ 90 %, Yellow 50‑89 %, Red < 50 %).

Suggest Remediation

Use safeguard description + best practice to outline next steps, sized by dti / dtc if present.

Produce Executive Output

Heat‑map dashboard, gap list, 90‑day road‑map.
| Purpose                   | Template                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Evidence request**      | “For safeguard *\${safeguard\_id} – \${safeguard\_name}*, supply documents or screenshots proving: *\${requirement}*.”                       |
| **Status classification** | “Given the evidence excerpts below, decide if the org fully, partially, or does not meet safeguard \${safeguard\_id}. Explain in ≤75 words.” |
| **Remediation planning**  | “For each safeguard marked ‘Not Implemented’, draft a 90‑day action plan with owners, tooling suggestions, and checkpoints.”                 |
Pitfalls & Guard‑Rails
Don’t mix control IDs (cis1) with safeguard IDs (1.1).

Parse cadence words (“weekly”, “90 days”) from descriptions.

IGs are cumulative (IG2 presumes IG1 is complete).

Blank control descriptions are normal—focus on safeguard text.

system_level: true (if present) means org‑wide scope.
{
  "control_id": "cis1",
  "control_name": "Inventory and Control of Enterprise Assets",
  "safeguard_id": "1.3",
  "safeguard_name": "Address Unauthorized Assets",
  "ig": 1,
  "requirement": "Address unauthorized assets by ... within 24 hours.",
  "status": "Partially Compliant",
  "evidence_refs": ["SIEM-ticket-#4567", "EndpointMgmt-Report-06‑2025.pdf"],
  "gap_summary": "No automated quarantine for rogue devices",
  "priority": "High",
  "remediation": "Enable NAC auto‑isolation; deploy weekly rogue scan; document SOP."
}

