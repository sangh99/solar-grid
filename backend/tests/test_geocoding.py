"""Coordinates must come from the address on the server, never from the client,
and must survive the geocoder being unreachable (NFR-2 / AC-4.3)."""

import math

import pytest

from src import config, services
from src.seed import reset_and_seed
from src.shared import CITIES
from tests.conftest import auth, login
from tests.test_api import _payload

# Rough country bounding boxes (lat_min, lat_max, lng_min, lng_max).
BBOX = {"DE": (47.2, 55.1, 5.8, 15.1), "FR": (41.3, 51.1, -5.2, 9.6),
        "ES": (35.9, 43.8, -9.4, 3.4), "NL": (50.7, 53.6, 3.3, 7.3)}


@pytest.fixture(autouse=True)
def offline(tmp_path, monkeypatch):
    """No network in tests: point Nominatim at a closed port and isolate the cache."""
    monkeypatch.setattr(config, "NOMINATIM_URL", "http://127.0.0.1:9/search")
    monkeypatch.setattr(config, "GEOCODE_TIMEOUT", 0.5)
    monkeypatch.setattr(config, "GEOCODE_CACHE_PATH", str(tmp_path / "geocode.json"))
    return tmp_path / "geocode.json"


def _inside(country, lat, lng):
    lat_min, lat_max, lng_min, lng_max = BBOX[country]
    return lat_min <= lat <= lat_max and lng_min <= lng <= lng_max


def test_submission_stores_a_coordinate_inside_the_country(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(), headers=auth(token))
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["lat"] != 0.0 and created["lng"] != 0.0
    assert _inside("DE", created["lat"], created["lng"]), (created["lat"], created["lng"])


def test_geocoding_unavailable_still_returns_201_with_city_centroid(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(), headers=auth(token))
    assert r.status_code == 201, r.text
    lat, lng, _ = CITIES["Berlin"]
    assert (r.json()["lat"], r.json()["lng"]) == (lat, lng)


def test_client_supplied_coordinates_are_ignored(client):
    token = login(client, "anna.schmidt")
    body = _payload(lat=1.0, lng=2.0)
    r = client.post("/api/applications", json=body, headers=auth(token))
    assert r.status_code == 201, r.text
    assert (r.json()["lat"], r.json()["lng"]) != (1.0, 2.0)


def test_unknown_city_is_a_field_level_validation_error(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(city="Atlantis"),
                    headers=auth(token))
    assert r.status_code == 422
    assert "city" in r.json()["error"]["fields"]


def test_nominatim_result_is_used_and_cached(offline, monkeypatch):
    calls = []

    def fake_lookup(query):
        calls.append(query)
        return (52.53, 13.41)

    monkeypatch.setattr(services, "_nominatim_lookup", fake_lookup)
    assert services.geocode("Musterstraße 14", "10115", "Berlin", "DE") == (52.53, 13.41)
    assert calls == ["Musterstraße 14, 10115, Berlin, DE"]

    def boom(query):
        raise AssertionError("network must not be used for a cached address")

    monkeypatch.setattr(services, "_nominatim_lookup", boom)
    assert services.geocode("musterstraße 14", "10115", "BERLIN", "de") == (52.53, 13.41)
    assert offline.exists()


def test_seeded_markers_are_distinct_and_never_at_the_origin(client, fresh):
    queue = client.get("/api/admin/queue", headers=auth(login(client, "admin"))).json()
    markers = queue["markers"]
    assert len(markers) == 42
    coords = [(m["lat"], m["lng"]) for m in markers]
    assert len(set(coords)) == 42
    assert all(math.isfinite(lat) and math.isfinite(lng) for lat, lng in coords)
    assert (0.0, 0.0) not in coords
    for m in markers:
        assert _inside(m["country"], m["lat"], m["lng"]), m["reference"]


def test_seed_coordinates_are_deterministic(client):
    def snapshot():
        reset_and_seed()
        rows = client.get("/api/admin/queue", headers=auth(login(client, "admin"))).json()
        return [(m["reference"], m["lat"], m["lng"]) for m in rows["markers"]]

    assert snapshot() == snapshot()
