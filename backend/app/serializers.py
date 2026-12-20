from datetime import datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def _iso(d):
    return d.isoformat() if d else None


def time_status(start: datetime, end: datetime, now: datetime) -> str:
    if now < start:
        return "upcoming"
    if now <= end:
        return "live"
    return "completed"


def event_out(e, now: datetime) -> dict:
    ts = time_status(e.start_time, e.end_time, now)
    return {
        "id": e.id,
        "festival_id": e.festival_id,
        "title": e.title,
        "category": e.category,
        "start_time": _iso(e.start_time),
        "end_time": _iso(e.end_time),
        "venue": e.venue,
        "description": e.description,
        "rules": e.rules,
        "eligibility": e.eligibility,
        "registration_mode": e.registration_mode,
        "registration_open_at": _iso(e.registration_open_at),
        "registration_close_at": _iso(e.registration_close_at),
        "manual_status": e.manual_status,
        "status_note": e.status_note,
        "team_size_min": e.team_size_min,
        "team_size_max": e.team_size_max,
        "teams_published": e.teams_published,
        "time_status": ts,
        "status": ts if e.manual_status == "normal" else e.manual_status,
        "updated_at": _iso(e.updated_at),
        "updated_by": e.updated_by.name if e.updated_by else None,
    }


def festival_out(f) -> dict:
    return {
        "id": f.id,
        "name": f.name,
        "academic_year": f.academic_year,
        "semester": f.semester,
        "start_date": f.start_date.isoformat(),
        "end_date": f.end_date.isoformat(),
        "volunteer_open_at": _iso(f.volunteer_open_at),
        "volunteer_close_at": _iso(f.volunteer_close_at),
        "volunteer_override": f.volunteer_override,
    }