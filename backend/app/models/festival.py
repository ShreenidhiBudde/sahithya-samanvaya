from datetime import date, datetime

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Festival(Base):
    __tablename__ = "festivals"
    __table_args__ = (
        CheckConstraint("semester IN ('odd','even')", name="ck_festivals_semester"),
        CheckConstraint("volunteer_override IN ('auto','open','closed')", name="ck_festivals_vol_override"),
        CheckConstraint("end_date >= start_date", name="ck_festivals_dates"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    academic_year: Mapped[str] = mapped_column(String(9))
    semester: Mapped[str] = mapped_column(String(4))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    volunteer_open_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    volunteer_close_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    volunteer_override: Mapped[str] = mapped_column(String(10), default="auto", server_default="auto")
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    updated_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))