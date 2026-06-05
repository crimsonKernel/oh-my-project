from sqlmodel import SQLModel, create_engine
from ohmyproduct.settings import settings

_engine = None


def get_engine():
    global _engine
    if _engine is None:
        db_path = settings.get_db_path()
        db_path.parent.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{db_path}", echo=False)
        SQLModel.metadata.create_all(_engine)
    return _engine


def set_engine(engine) -> None:
    global _engine
    _engine = engine
