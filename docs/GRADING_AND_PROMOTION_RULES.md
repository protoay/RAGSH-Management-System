# Grading and Promotion Rules (Spec Part C + Mandatory Overrides)

## Effective Subject Marks (C1 + Mandatory Exam Override)
- Supported exams: **Half-Yearly (অর্ধবার্ষিক)** and **Annual (বার্ষিক)** only (`monthlyCaEnabled: false` enforced by default; no monthly/weekly tests or 80%/20% CA conversion).
- `baseMax = writtenMax + mcqMax + practicalMax`
- `baseObtained = written + mcq + practical`
- `subjectFullMarks = baseMax`
- `subjectObtained = baseObtained`
- Subject presets:
  - Standard (100): Written/CQ 70 + MCQ 30 = 100
  - Language / Writing (100): Written 100 = 100
  - ICT (Classes 6–8, 50): Written/CQ 10 + MCQ 15 + Practical 25 = 50
  - ICT & Science (Classes 9–10, 50): MCQ 25 + Practical 25 = 50 (no Written/CQ)

## Mandatory Pass Rules Override (C3 — Supersedes Legacy Compatibility Rules)
- **Absent**: Always **Failed** (`F`, GP `0.00`) regardless of numerical marks entered.
- **Classes 6–8 (Combined Pass)**:
  - Combine `Written + MCQ + Practical` (if configured) for the subject.
  - Pass if `combinedObtained >= combinedFullMarks * 0.33` (and not marked Absent).
  - For example, on a 50-mark subject (`16.5` = 33%), `16.5` passes and `16` fails; on a 100-mark subject, `33` passes and `32.9` fails.
  - Paired subjects (Bangla 1st+2nd, English 1st+2nd) check `combinedBaseObtained >= combinedBaseMax * 0.33`.
- **Classes 9–10 (Strict Component-Wise Pass)**:
  - Evaluate every configured active component with `max > 0` separately: **Written**, **MCQ**, and **Practical**.
  - Every active component must independently achieve **`>= 33%` of its own max marks** (`obtained >= max * 0.33`):
    - Max `100` -> `>= 33`
    - Max `70` -> `>= 23.1` (`23` fails!)
    - Max `50` -> `>= 16.5` (`16` fails!)
    - Max `30` -> `>= 9.9` (`9` fails!)
    - Max `25` -> `>= 8.25` (`8` fails!)
  - If **ANY** active component is below 33% (or Absent), mark the subject as **Failed** (`F`, GP `0.00`).
  - Legacy compatibility pass/D overrides (`seniorMinPassGradeD`) are **disabled and ignored** — never award Grade `D` via combined total or when any component/overall percentage is below 33%.
  - Paired subjects (Bangla 1st+2nd, English 1st+2nd) check `>= 33%` on every combined active component across the pair.
- **Combined Final Result (Half-Yearly + Annual Only)**:
  - Uses weighted marks from Half-Yearly (`w1%`) + Annual (`w2%`, default `50% / 50%`) and applies the exact same Class 6–8 combined 33% and Class 9–10 strict component-wise 33% pass rules.

## Grade Table (C4)
| Percentage | Letter | GP |
|---|---|---|
| >= 80% | A+ | 5.00 |
| >= 70% | A | 4.00 |
| >= 60% | A- | 3.50 |
| >= 50% | B | 3.00 |
| >= 40% | C | 2.00 |
| >= 33% | D | 1.00 |
| < 33% | F | 0.00 |

## Paired Subjects (C5) & Fourth Subject (C6)
- Subjects sharing the same `pairedSubjectGroup` (e.g., `BANGLA`, `ENGLISH`) display separately on marksheets with a merged/shared Grade Point & Letter Grade cell and combine for pass/grade as one compulsory GPA unit.
- Fourth/optional subject surplus = `max(obtained - 40, 0)` added to total marks; GPA bonus = `max(GP - 2.00, 0)`. Never causes overall fail. Overall GPA = `(sum(compulsoryGP) + bonusGP) / compulsoryUnits`, capped at `5.00`.

## Ranking & Promotion (C8)
- **Results module**: Competition ranking (`1, 1, 3`) by total marks descending.
- **Promotion merit**: Total marks desc -> GPA desc -> roll asc. Cross-section for Classes 6–8; section-wise for Classes 9–10.
- **Merit roll mode**: Promoted first in merit order, then retained in previous roll order, starting from roll `1`.
- **Keep roll mode**: Keeps previous roll unless conflicting in destination class/section, then assigns next available roll.
