"""German-language mock documents for seeded DE applications.

Each builder returns a single-page PDF built from the application's own data,
using only the standard library. Kept deterministic: no timestamps, no randomness.
"""

from __future__ import annotations

from .mock_pdf import pdf_bytes
from .shared import DEFAULT_RULES, DISCLAIMER, GRID_OPERATORS

COS_PHI_LIMIT = next(r for r in DEFAULT_RULES if r.code == "DE-02").threshold
LEGAL_REF = next(r for r in DEFAULT_RULES if r.code == "DE-02").legal_ref
NOT_VERIFIED = "nicht rechtlich geprüft / keine Rechtsberatung"

PROOF = "Proof of ownership"
SITE = "Site plan"
INVERTER = "Inverter datasheet"
NOTIFY = "Operator notification (DE-02)"

GERMAN_LABELS = (PROOF, SITE, INVERTER, NOTIFY)


def _address(app) -> str:
    return f"{app.address}, {app.postcode} {app.city}"


def _fmt(value: float) -> str:
    return f"{value:.2f}".replace(".", ",")


def _proof(app) -> bytes:
    return pdf_bytes("Grundbuchauszug - Eigentümererklärung", [
        "Grundbuchauszug (Muster, zur Veranschaulichung)",
        "",
        f"Eingetragenes Grundstück: {_address(app)}",
        f"Eigentümerin / Eigentümer: {app.full_name}",
        f"Gemarkung: {app.city}, Flurstück: {app.reference}",
        f"Geplante Anlage: Photovoltaik, {_fmt(app.peak_capacity_kwp)} kWp",
        f"Anschlussnetzbetreiber: {GRID_OPERATORS['DE']}",
        "",
        "Hiermit versichert die Eigentümerin bzw. der Eigentümer, dass die oben",
        "genannte Immobilie im Eigentum der antragstellenden Person steht und die",
        "Errichtung sowie der Betrieb der Photovoltaikanlage genehmigt sind.",
        "",
        "Hinweis: Mustervorlage zu Demonstrationszwecken.",
        NOT_VERIFIED + ".",
    ])


def _site(app) -> bytes:
    return pdf_bytes("Lageplan - Photovoltaikanlage", [
        "Lageplan (Muster, zur Veranschaulichung)",
        "",
        f"Anschrift: {_address(app)}",
        f"Koordinaten: {app.lat:.4f}, {app.lng:.4f}",
        f"Dachfläche: {_fmt(app.roof_area_m2)} m²",
        f"Modulfläche belegt, Ausrichtung: {app.installation_type}",
        f"Anlagenleistung: {_fmt(app.peak_capacity_kwp)} kWp",
        "",
        "Darstellung des Grundstücks mit Dachfläche, Zufahrt und geplantem",
        "Wechselrichterstandort. Nordpfeil oben, Maßstab 1:500.",
        "",
        "Hinweis: Schematischer Lageplan zu Demonstrationszwecken.",
        NOT_VERIFIED + ".",
    ])


def _inverter(app) -> bytes:
    return pdf_bytes("Datenblatt Wechselrichter", [
        "Wechselrichter-Datenblatt (Muster, zur Veranschaulichung)",
        "",
        f"Standort: {_address(app)}",
        f"Wechselrichterleistung: {_fmt(app.inverter_capacity_kva)} kVA",
        f"Modulleistung: {_fmt(app.peak_capacity_kwp)} kWp",
        f"Blindleistungsreserve (cos phi): {_fmt(app.cos_phi)}",
        f"Erklärte Reserve für das Netz: cos phi >= {_fmt(COS_PHI_LIMIT)}",
        f"Rechtsgrundlage: {LEGAL_REF}",
        "Netzrückwirkung: netzverträglich, einphasige Einspeisung ausgeschlossen",
        "",
        "Der Wechselrichter stellt die geforderte Blindleistungsreserve dauerhaft",
        "bereit und erfüllt die Anforderungen des Netzanschlusses.",
        "",
        "Hinweis: Technische Musterangaben zu Demonstrationszwecken.",
        NOT_VERIFIED + ".",
    ])


def _notify(app) -> bytes:
    return pdf_bytes("Netzbetreibermeldung DE-02", [
        "Meldung an den Netzbetreiber (Muster, zur Veranschaulichung)",
        "",
        f"Netzbetreiber: {GRID_OPERATORS['DE']}",
        f"Anlage: {_address(app)}",
        f"Antragstellende Person: {app.full_name}",
        (f"Anlagenleistung: {_fmt(app.peak_capacity_kwp)} kWp, "
         f"Wechselrichter {_fmt(app.inverter_capacity_kva)} kVA"),
        f"Regel DE-02: cos phi >= {_fmt(COS_PHI_LIMIT)}",
        f"Rechtsgrundlage: {LEGAL_REF}",
        "",
        "Hiermit wird die geplante Photovoltaikanlage beim Netzbetreiber gemeldet.",
        f"Die Blindleistungsreserve von cos phi >= {_fmt(COS_PHI_LIMIT)} wird",
        "gemäß " + LEGAL_REF + " zugesagt und im Wechselrichter parametriert.",
        "",
        f"Status: {NOT_VERIFIED}.",
        DISCLAIMER,
    ])


_BUILDERS = {PROOF: _proof, SITE: _site, INVERTER: _inverter, NOTIFY: _notify}


def german_document(app, label: str) -> bytes | None:
    """Mock PDF bytes for a German document label, or None if not generated."""
    builder = _BUILDERS.get(label)
    return builder(app) if builder else None
