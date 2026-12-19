from datetime import date, datetime

from sqlalchemy.orm import Session

from app.models import AuditLog, User


def _s(v) -> str | None:
    if v is None:
        return None
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    return str(v)


def log_create(db: Session, user: User, entity_type: str, obj, summary: str):
    db.flush()  # so obj.id exists
    db.add(AuditLog(user_id=user.id, entity_type=entity_type, entity_id=obj.id,
                    action="create", new_value=summary))


def log_delete(db: Session, user: User, entity_type: str, obj, summary: str):
    db.add(AuditLog(user_id=user.id, entity_type=entity_type, entity_id=obj.id,
                    action="delete", old_value=summary))


def apply_update(db: Session, user: User, entity_type: str, obj, changes: dict) -> bool:
    """Set changed fields on obj and write one audit row per changed field."""
    changed = False
    for field, new in changes.items():
        old = getattr(obj, field)
        if old == new:
            continue
        db.add(AuditLog(user_id=user.id, entity_type=entity_type, entity_id=obj.id,
                        action="update", field=field, old_value=_s(old), new_value=_s(new)))
        setattr(obj, field, new)
        changed = True
    if changed:
        obj.updated_by_id = user.id
    return changed