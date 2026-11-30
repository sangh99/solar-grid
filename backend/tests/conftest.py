import os
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"

import pytest
from fastapi.testclient import TestClient

from src.db import Base, SessionLocal, engine
from src.main import app
from src.seed import reset_and_seed


@pytest.fixture(scope="session", autouse=True)
def prepared_db():
    Base.metadata.create_all(engine)
    reset_and_seed()
    yield


@pytest.fixture()
def fresh():
    """Reset to the seeded 42-dossier dataset for tests that assert exact counts."""
    reset_and_seed()


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def login(client, username, password="solargrid-demo"):
    r = client.post("/api/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}
