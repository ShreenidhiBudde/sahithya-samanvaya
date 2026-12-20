from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Category = Literal["game", "competition", "cultural", "food", "puja", "other"]
Eligibility = Literal["open", "freshers_only"]
RegMode = Literal["none", "individual", "core_teams", "self_teams"]
ManualStatus = Literal["normal", "cancelled", "rescheduled", "delayed"]
Semester = Literal["odd", "even"]
VolOverride = Literal["auto", "open", "closed"]

_DT_FIELDS = ("start_time", "end_time", "registration_open_at", "registration_close_at",
              "volunteer_open_at", "volunteer_close_at")


class _TZBase(BaseModel):
    @field_validator(*_DT_FIELDS, check_fields=False)
    @classmethod
    def must_have_timezone(cls, v):
        if v is not None and v.tzinfo is None:
            raise ValueError("datetime needs a timezone offset, e.g. 2027-03-29T17:00:00+05:30")
        return v


class FestivalIn(_TZBase):
    name: str = Field(min_length=1, max_length=200)
    academic_year: str = Field(pattern=r"^\d{4}-\d{2}$")
    semester: Semester
    start_date: date
    end_date: date
    volunteer_open_at: datetime | None = None
    volunteer_close_at: datetime | None = None
    volunteer_override: VolOverride = "auto"


class FestivalPatch(_TZBase):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    academic_year: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}$")
    semester: Semester | None = None
    start_date: date | None = None
    end_date: date | None = None
    volunteer_open_at: datetime | None = None
    volunteer_close_at: datetime | None = None
    volunteer_override: VolOverride | None = None


class EventIn(_TZBase):
    title: str = Field(min_length=1, max_length=200)
    category: Category
    start_time: datetime
    end_time: datetime
    venue: str = Field(min_length=1, max_length=200)
    description: str = ""
    rules: str = ""
    eligibility: Eligibility = "open"
    registration_mode: RegMode = "none"
    registration_open_at: datetime | None = None
    registration_close_at: datetime | None = None
    manual_status: ManualStatus = "normal"
    status_note: str | None = Field(default=None, max_length=300)
    team_size_min: int | None = Field(default=None, ge=2, le=30)
    team_size_max: int | None = Field(default=None, ge=2, le=30)


class EventPatch(_TZBase):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    category: Category | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    venue: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    rules: str | None = None
    eligibility: Eligibility | None = None
    registration_mode: RegMode | None = None
    registration_open_at: datetime | None = None
    registration_close_at: datetime | None = None
    manual_status: ManualStatus | None = None
    status_note: str | None = Field(default=None, max_length=300)
    team_size_min: int | None = Field(default=None, ge=2, le=30)
    team_size_max: int | None = Field(default=None, ge=2, le=30)
    
class ProfileIn(BaseModel):
    admission_year: int
    roll_number: str | None = Field(default=None, pattern=r"^[A-Za-z0-9]{4,20}$")