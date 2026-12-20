from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("end_time > start_time", name="ck_events_times"),
        CheckConstraint("manual_status IN ('normal','cancelled','rescheduled','delayed')", name="ck_events_manual_status"),
        CheckConstraint("registration_mode IN ('none','individual','core_teams','self_teams')", name="ck_events_reg_mode"),
        CheckConstraint("category IN ('game','competition','cultural','food','puja','other')", name="ck_events_category"),
        CheckConstraint("eligibility IN ('open','freshers_only')", name="ck_events_eligibility"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    festival_id: Mapped[int] = mapped_column(ForeignKey("festivals.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(20))
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    venue: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    rules: Mapped[str] = mapped_column(Text, default="", server_default="")
    eligibility: Mapped[str] = mapped_column(String(20), default="open", server_default="open")

    registration_mode: Mapped[str] = mapped_column(String(12), default="none", server_default="none")
    registration_open_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    registration_close_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    manual_status: Mapped[str] = mapped_column(String(12), default="normal", server_default="normal")
    status_note: Mapped[str | None] = mapped_column(String(300))

    team_size_min: Mapped[int | None]   # self_teams only, counts the captain
    team_size_max: Mapped[int | None]
    teams_seed: Mapped[int | None]      # core_teams only
    teams_published: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")

    teams_seed: Mapped[int | None]
    teams_published: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")

    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    updated_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    updated_by = relationship("User", foreign_keys=[updated_by_id])