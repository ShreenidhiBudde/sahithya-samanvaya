from datetime import date

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Complaint(Base):
    __tablename__ = "complaints"
    __table_args__ = (
        CheckConstraint("target IN ('event','volunteering','general','core_member','other')",
                        name="ck_complaints_target"),
        CheckConstraint("status IN ('new','reviewing','resolved','dismissed')",
                        name="ck_complaints_status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))  # NULL = anonymous
    target: Mapped[str] = mapped_column(String(20))
    text: Mapped[str] = mapped_column(Text)
    created_on: Mapped[date] = mapped_column(Date)  # date only, so anonymous ones can't be matched by time
    status: Mapped[str] = mapped_column(String(12), default="new", server_default="new")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")