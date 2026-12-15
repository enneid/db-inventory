from datetime import datetime
import typing
from pydantic import BaseModel, computed_field


class SchemeBase(BaseModel):
    pass

class TimestampScheme(SchemeBase):
    created_at: datetime
    updated_at: datetime

    # pydantic v2: @computed_field serializes properties
    # (replaces the v1 workaround overriding dict()/json(), pydantic#935)
    @computed_field
    @property
    def created_at_no(self) -> typing.Optional[float]:
        return self._get_timestamp("created_at")

    @computed_field
    @property
    def updated_at_no(self) -> typing.Optional[float]:
        return self._get_timestamp("updated_at")

    def _get_timestamp(self, field) -> typing.Optional[float]:
        attr: datetime = getattr(self, field, None)
        if(attr is None): return None
        return attr.timestamp()
