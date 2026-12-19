import sys

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User


def main(email: str):
    email = email.strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user:
            user.role = "admin"
        else:
            db.add(User(email=email, name="Admin", role="admin"))
        db.commit()
    print(f"{email} is now an admin")


if __name__ == "__main__":
    main(sys.argv[1])