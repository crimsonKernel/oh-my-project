import pytest
from sqlmodel import SQLModel, create_engine, Session
from ohmyproduct.db._session import set_engine
import ohmyproduct.db.models  # ensure SQLModel metadata contains app tables before create_all

@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    SQLModel.metadata.create_all(engine)
    set_engine(engine)
    with Session(engine) as s:
        yield s
