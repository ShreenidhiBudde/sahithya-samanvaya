import sys

from sqlalchemy import delete, select

from app.database import SessionLocal
from app.models import EventRegistration, Result, Team, TeamMember, User
from app.years import academic_start

DOMAIN = "@students.iitmandi.ac.in"


def clean(db):
    ids = db.scalars(select(User.id).where(User.email.like("fake%" + DOMAIN))).all()
    tids = db.scalars(select(Team.id).where(Team.captain_id.in_(ids))).all() if ids else []
    if tids:
        db.execute(delete(Result).where(Result.team_id.in_(tids)))
    if ids:
        db.execute(delete(Result).where(Result.user_id.in_(ids)))
        db.execute(delete(TeamMember).where(TeamMember.user_id.in_(ids)))
    if tids:
        db.execute(delete(Team).where(Team.id.in_(tids)))
    if ids:
        db.execute(delete(EventRegistration).where(EventRegistration.user_id.in_(ids)))
        db.execute(delete(User).where(User.id.in_(ids)))
    print(f"removed {len(ids)} fake users")


def seed(db, eid: int):
    start = academic_start()
    for i in range(1, 18):
        email = f"fake{i:02d}{DOMAIN}"
        u = db.scalar(select(User).where(User.email == email))
        if not u:
            u = User(email=email, name=f"Test Student {i:02d}", admission_year=start - (i % 4))
            db.add(u)
            db.flush()
        if not db.scalar(select(EventRegistration.id).where(
                EventRegistration.event_id == eid, EventRegistration.user_id == u.id)):
            db.add(EventRegistration(event_id=eid, user_id=u.id))
    print("seeded 17 fake registrations")


with SessionLocal() as db:
    if sys.argv[1] == "clean":
        clean(db)
    else:
        seed(db, int(sys.argv[1]))
    db.commit()