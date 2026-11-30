import os
from datetime import UTC, datetime

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./solargrid.db")
SECRET_KEY = os.environ.get("SESSION_SECRET", "solargrid-demo-secret-not-for-production")
ALGORITHM = "HS256"
TOKEN_MINUTES = 60 * 24  # a demo day; the UI still says 30 min
AUTO_APPROVE_MAX_KWP = 10.8
DEFAULT_SLA_DAYS = 14
DISCLAIMER = "Rule citations are not legally verified and are not legal advice."

OSM_TILE_URL = os.environ.get("OSM_TILE_URL", "https://tile.openstreetmap.org/{z}/{x}/{y}.png")

# Built SPA directory. When present the API serves the single-page app, so the
# preview URL (which opens this service at /) lands on the sign-in screen.
SPA_DIR = os.environ.get("SPA_DIR", os.path.join(os.path.dirname(__file__), "..", "static"))
NOMINATIM_URL = os.environ.get("NOMINATIM_URL", "https://nominatim.openstreetmap.org/search")
LLM_PROVIDER_URL = os.environ.get("LLM_PROVIDER_URL", "")


class Clock:
    """Injectable clock: tests freeze it to travel across SLA deadlines."""

    def __init__(self):
        self._frozen = None

    def now(self) -> datetime:
        if self._frozen is not None:
            return self._frozen
        return datetime.now(UTC).replace(tzinfo=None)

    def freeze(self, value: datetime):
        self._frozen = value

    def reset(self):
        self._frozen = None


clock = Clock()


def utcnow() -> datetime:
    return clock.now()
