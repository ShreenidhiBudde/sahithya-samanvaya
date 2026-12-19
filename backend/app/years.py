import re
from datetime import datetime

from app.serializers import IST


def academic_start(now: datetime | None = None) -> int:
    """Calendar year in which the current academic year began (July start)."""
    now = (now or datetime.now(IST)).astimezone(IST)
    return now.year if now.month >= 7 else now.year - 1


def year_of_study(admission_year: int | None) -> int | None:
    return None if admission_year is None else academic_start() - admission_year + 1


def parse_student_email(email: str) -> tuple[int, str] | None:
    """b24123@ / im23045@ / d24007@students.iitmandi.ac.in -> (admission_year, ROLL).
    Returns None if the pattern doesn't match or the year is implausible."""
    m = re.match(r"^([a-z]{1,3})(\d{2})(\d{2,})@students\.iitmandi\.ac\.in$", email.lower())
    if not m:
        return None
    year = 2000 + int(m.group(2))
    start = academic_start()
    if not (start - 6 <= year <= start):
        return None  # looks wrong, so fall back to the manual form
    return year, email.split("@")[0].upper()