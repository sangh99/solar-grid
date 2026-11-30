from src.db import SessionLocal
from src.doc_mocks import GERMAN_LABELS, german_document
from src.models import Application, Document
from src.shared import required_documents
from tests.conftest import auth, login


def _de_application(reference: str = "SG-2026-1042") -> Application:
    with SessionLocal() as db:
        return db.query(Application).filter(Application.reference == reference).one()


def test_seeded_german_documents_are_real_pdfs(client, fresh):
    admin = login(client, "admin")
    app = _de_application()

    docs = client.get(f"/api/applications/{app.id}", headers=auth(admin)).json()["documents"]
    labels = [d["label"] for d in docs]
    assert sorted(labels) == sorted(required_documents("DE"))
    assert len(labels) == len(set(labels)) == 4

    for doc in docs:
        r = client.get(f"/api/applications/{app.id}/documents/{doc['id']}", headers=auth(admin))
        assert r.status_code == 200
        assert r.headers["content-type"] == "application/pdf"
        assert r.content.startswith(b"%PDF-")
        assert len(r.content) < 100 * 1024

    proof = client.get(f"/api/applications/{app.id}/documents/{docs[0]['id']}",
                       headers=auth(admin)).content.decode("latin-1")
    assert app.address in proof and app.postcode in proof and app.city in proof


def test_german_document_content_covers_each_category():
    app = _de_application()
    bodies = {label: german_document(app, label).decode("latin-1") for label in GERMAN_LABELS}

    assert app.postcode in bodies["Proof of ownership"] and app.city in bodies["Proof of ownership"]
    site = bodies["Site plan"]
    assert "Lageplan" in site and app.address in site and f"{app.roof_area_m2:.2f}".replace(".", ",") in site
    inverter = bodies["Inverter datasheet"]
    assert f"{app.inverter_capacity_kva:.2f}".replace(".", ",") in inverter and "cos phi" in inverter
    notice = bodies["Operator notification (DE-02)"]
    assert "Stromnetz Berlin" in notice
    assert "cos phi >= 0,95" in notice
    assert "VDE-AR-N 4105 §5.2" in notice
    assert "nicht rechtlich geprüft / keine Rechtsberatung" in notice


def test_german_document_generation_is_deterministic():
    app = _de_application()
    for label in GERMAN_LABELS:
        assert german_document(app, label) == german_document(app, label)


def test_fr_es_nl_documents_stay_placeholders_and_sg_1024_skips_de02(client, fresh):
    with SessionLocal() as db:
        placeholder = (db.query(Document).join(Application)
                       .filter(Application.country == "FR").first().content)
        assert placeholder == "%PDF-1.4 demo placeholder"
        hero = db.query(Application).filter(Application.reference == "SG-2026-1024").one()
        assert "Operator notification (DE-02)" not in {d.label for d in hero.documents}
