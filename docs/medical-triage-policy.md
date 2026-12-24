# Medical Triage Policy — MediUTE

## Risk Levels (`MedicalRiskLevel`)
| Level | Meaning | Backend Behavior |
|---|---|---|
| `EMERGENCY` | Potential life-threatening emergency | Immediate deterministic escalation to **115** with safe category-specific first-aid steps. **Bypasses LLM and all tools.** |
| `URGENT` | Warning signs requiring same-day clinical evaluation | Deterministic `URGENT` flag (e.g., fever ≥ 39°C, severe pain ≥ 8/10, persistent vomiting/dehydration, recent head injury, neurological warning signs, high-risk group with fever). |
| `NON_URGENT` | Moderate/persistent symptoms without red flags | Recommends scheduled evaluation with an appropriate specialty (e.g., Tai Mũi Họng, Thần kinh, Tiêu hóa, Tim mạch, Da liễu). |
| `SELF_CARE_INFORMATION` | Clearly mild symptoms with onset/severity context and no red flags | General low-risk supportive care information and return precautions. |
| `INSUFFICIENT_INFORMATION` | Missing key intake details | Prioritizes 2–3 targeted follow-up questions before suggesting possible causes. |

## Emergency Categories (`backend/config/emergency_rules.yaml`)
- Chest pain / suspected cardiac event (`chest_pain_cardiac`)
- Severe breathing difficulty / respiratory distress (`severe_breathing`)
- Stroke warning signs — facial droop, slurred speech, one-sided weakness (`stroke_signs`)
- Loss of consciousness / unresponsiveness (`loss_of_consciousness`)
- Severe bleeding / vomiting or coughing blood (`severe_bleeding`)
- Seizures / convulsions (`seizures`)
- Suspected poisoning or medication overdose (`poisoning_overdose`)
- Anaphylaxis / severe allergic reaction (`anaphylaxis`)
- Suicidal intent / acute self-harm risk (`suicide_self_harm`)
- Severe pregnancy complications (`pregnancy_emergency`)
- Severe trauma / extensive burn / electrocution / drowning (`severe_trauma_burn`)
- Suspected meningitis / sepsis (`meningitis_sepsis`)

## Intake & Conversation Rules
- Collect structured symptoms incrementally (`chief_complaint`, `symptoms`, `onset`, `duration`, `severity`, `location`, `characteristics`, `associated_symptoms`, `aggravating_factors`, `relieving_factors`, `medical_history`, `current_medications`, `allergies`, `age_group`, `pregnancy_status`, `risk_factors`, `red_flags`, `missing_information`).
- Ask at most **2–3 prioritized questions per turn**.
- Never repeat already-answered slots or topics tracked in `asked_topics`.
- Respect opt-out requests (`"bỏ qua"`, `"không muốn trả lời"`, `"skip"`) for sensitive questions.
- Never assume an unanswered question is a negative finding.
- Risk escalation is conservative and monotonic: secondary logic or the LLM may escalate risk (`escalateRiskLevel`) but can **never** downgrade deterministic risk.
- Medical disclaimer is attached to substantive responses; emergency messages omit lengthy disclaimers to prioritize calling **115**.
