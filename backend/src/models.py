from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .config import DEFAULT_SLA_DAYS, utcnow
from .db import Base
from .shared import SUBMITTED


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160))
    role: Mapped[str] = mapped_column(String(20), default="applicant")
    password_hash: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    applications: Mapped[list["Application"]] = relationship(back_populates="applicant")


class Application(Base):
    __tablename__ = "applications"
    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    applicant_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)

    country: Mapped[str] = mapped_column(String(2))
    grid_operator: Mapped[str] = mapped_column(String(120), default="")
    full_name: Mapped[str] = mapped_column(String(120), default="")
    email: Mapped[str] = mapped_column(String(160), default="")
    address: Mapped[str] = mapped_column(String(200), default="")
    postcode: Mapped[str] = mapped_column(String(16), default="")
    city: Mapped[str] = mapped_column(String(120), default="")
    lat: Mapped[float] = mapped_column(Float, default=0.0)
    lng: Mapped[float] = mapped_column(Float, default=0.0)
    installation_type: Mapped[str] = mapped_column(String(80), default="Rooftop · residential")

    peak_capacity_kwp: Mapped[float] = mapped_column(Float, default=0.0)
    inverter_capacity_kva: Mapped[float] = mapped_column(Float, default=0.0)
    roof_area_m2: Mapped[float] = mapped_column(Float, default=0.0)
    roof_load_kg_m2: Mapped[float] = mapped_column(Float, default=0.0)
    ridge_setback_m: Mapped[float] = mapped_column(Float, default=0.0)
    voltage_rise_pct: Mapped[float] = mapped_column(Float, default=0.0)
    cos_phi: Mapped[float] = mapped_column(Float, default=0.95)
    feed_in_mode: Mapped[str] = mapped_column(String(40), default="surplus")
    planned_commissioning: Mapped[str] = mapped_column(String(10), default="")

    status: Mapped[str] = mapped_column(String(32), default=SUBMITTED, index=True)
    sla_days: Mapped[int] = mapped_column(Integer, default=DEFAULT_SLA_DAYS)
    submitted_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    consent_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    decided_by: Mapped[str | None] = mapped_column(String(40), nullable=True)
    decision_rationale: Mapped[str | None] = mapped_column(Text, nullable=True)
    conditions_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    override_of_ai: Mapped[bool] = mapped_column(Boolean, default=False)

    ai: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    applicant: Mapped[User] = relationship(back_populates="applications")
    documents: Mapped[list["Document"]] = relationship(back_populates="application",
                                                      cascade="all, delete-orphan")
    events: Mapped[list["AuditEvent"]] = relationship(back_populates="application",
                                                      cascade="all, delete-orphan")


class Document(Base):
    __tablename__ = "documents"
    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("applications.id"), index=True)
    label: Mapped[str] = mapped_column(String(120), default="")
    filename: Mapped[str] = mapped_column(String(200), default="")
    size_kb: Mapped[int] = mapped_column(Integer, default=0)
    content_type: Mapped[str] = mapped_column(String(80), default="application/pdf")
    content: Mapped[str] = mapped_column(Text, default="")
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    application: Mapped[Application] = relationship(back_populates="documents")


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("applications.id"), index=True)
    kind: Mapped[str] = mapped_column(String(32))
    title: Mapped[str] = mapped_column(String(240))
    detail: Mapped[str] = mapped_column(Text, default="")
    actor: Mapped[str] = mapped_column(String(80), default="system")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    application: Mapped[Application] = relationship(back_populates="events")


class RuleSetting(Base):
    __tablename__ = "rule_settings"
    code: Mapped[str] = mapped_column(String(12), primary_key=True)
    threshold: Mapped[float] = mapped_column(Float)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class RuleSetMeta(Base):
    __tablename__ = "rule_set_meta"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    version: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_by: Mapped[str] = mapped_column(String(80), default="seed")
