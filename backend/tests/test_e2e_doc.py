"""Structural checks for the manual E2E suite (docs/e2e-manual-testcases.md).

The document is the deliverable of CHG-002: eight area sections, unique
E2E-<AREA>-<NN> ids each with all eight fields, an index table listing every id,
and both verdict paths stated explicitly.
"""

import re
from pathlib import Path

DOC = Path(__file__).resolve().parents[2] / "docs" / "e2e-manual-testcases.md"

AREAS = {
    "SIGNIN": "Sign-in",
    "ACCESS": "Access control",
    "APPS": "My applications",
    "FORM": "New application",
    "DETAIL": "Application detail",
    "QUEUE": "Review queue",
    "DOSSIER": "Dossier review",
    "RULES": "Rules settings",
}
FIELDS = ["ID", "Title", "Role", "Preconditions", "Test data", "Steps",
          "Expected result", "Priority"]


def text() -> str:
    assert DOC.exists(), "docs/e2e-manual-testcases.md is missing"
    return DOC.read_text(encoding="utf-8")


def cases() -> dict[str, str]:
    body = text()
    parts = re.split(r"\n### (E2E-[A-Z]+-\d+)\b[^\n]*\n", body)
    found = {}
    for i in range(1, len(parts), 2):
        # A case body is one markdown table: it ends at the first blank line.
        block = parts[i + 1].split("\n\n", 1)[0]
        found[parts[i]] = block
    return found


def test_every_area_has_a_section():
    body = text()
    for number, (area, title) in enumerate(AREAS.items(), start=1):
        assert re.search(rf"^## {number}\. {re.escape(title)}", body, re.M), area


def test_ids_are_unique_and_well_formed():
    ids = list(cases())
    assert len(ids) == len(set(ids)), "duplicate case ids"
    for cid in ids:
        area = cid.split("-")[1]
        assert area in AREAS, f"{cid} uses an unknown area code"


def test_every_case_has_all_eight_fields():
    for cid, block in cases().items():
        seen = re.findall(r"^\| (ID|Title|Role|Preconditions|Test data|Steps|"
                          r"Expected result|Priority) \|", block, re.M)
        assert seen == FIELDS, f"{cid} fields: {seen}"


def test_index_lists_every_case():
    body = text()
    index = re.search(r"## Case index\n(.*?)\n---", body, re.S).group(1)
    listed = set(re.findall(r"^\| (E2E-[A-Z]+-\d+) \|", index, re.M))
    assert listed == set(cases()), "case index and case headings disagree"


def test_both_verdict_paths_are_explicit():
    body = text()
    assert "Approved – decided by AI agent" in body
    assert "E2E-FORM-07" in body and "E2E-FORM-08" in body and "E2E-FORM-09" in body
    assert "the AI never auto-rejects" in body.lower() or "never rejects" in body.lower()


def test_access_control_covers_ui_and_api_and_403():
    body = cases()
    api_cases = [c for c in body if c.startswith("E2E-ACCESS")]
    assert any("403" in body[c] for c in api_cases)
    assert any("401" in body[c] for c in api_cases)


def test_traceability_and_deviations_sections_exist():
    body = text()
    assert "## Traceability" in body
    assert "## Known deviations" in body
    assert "AC-3.4" in body and "NFR-1" in body
