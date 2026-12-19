from sqlalchemy import select

from app.database import SessionLocal
from app.models import User
from app.years import parse_student_email

with SessionLocal() as db:
    for u in db.scalars(select(User)):
        parsed = parse_student_email(u.email)
        if not parsed:
            continue
        if u.admission_year is None:
            u.admission_year, u.roll_number = parsed
            print("set     ", u.email, parsed[0])
        elif u.admission_year != parsed[0]:
            print("MISMATCH", u.email, "typed:", u.admission_year, "email says:", parsed[0])
    db.commit()