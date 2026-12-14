from sqlalchemy.orm import Mapped, mapped_column
import datetime
from ..setup.database import Base


def utcnow() -> datetime.datetime:
    # naive UTC, like the deprecated datetime.utcnow(); the columns are TIMESTAMP WITHOUT TIME ZONE
    return datetime.datetime.now(datetime.UTC).replace(tzinfo=None)

class AppModel(Base):
    __abstract__ = True

    def __init__(self, *args, **kwargs):
        kwargs, hash =self.__init_extract___compute_fields____(**kwargs)
        Base.__init__(self, *args, **kwargs)
        self.__init___compute_fields____(hash)

    def __init_extract___compute_fields____(self, **kwargs):
        hash = dict() 
        for field in self.__compute_fields__:
            if field in kwargs:
                hash[field] = kwargs.pop(field)
        return kwargs, hash

    def __init___compute_fields____(self, hash):
        for key, value in hash.items():
           setattr(self, key, value)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    created_at: Mapped[datetime.datetime] = mapped_column(index=True, default=utcnow)
    updated_at: Mapped[datetime.datetime] = mapped_column(index=True, default=utcnow, onupdate=utcnow)
        
    __compute_fields__ = []

    # class Meta:
    #     abstract = True