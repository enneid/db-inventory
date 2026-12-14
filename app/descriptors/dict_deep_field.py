from sqlalchemy.orm.attributes import flag_modified

import app.libs.dict_helper


class DictDeepField():
    """Exposes a (possibly nested) key of a JSON dict column as an attribute.

    `path` is a dotted key path ("a.b.c"); it defaults to the attribute name.
    """
    path = None

    def __init__(self, path=None, dictfield="metadata"):
        self.dictfield = dictfield
        self.path = path

    def __get__(self, instance, objtype=None):
        if instance is None: #required for getattr(Class, "param")
            return self
        dict = getattr(instance, self.dictfield)
        if(dict is None): return None
        return app.libs.dict_helper.get_travers(dict, self.path)

    def __set__(self, instance, value):
        dict = getattr(instance, self.dictfield)
        if(dict is None):
            setattr(instance, self.dictfield, {})
            dict = getattr(instance, self.dictfield)
        app.libs.dict_helper.set_travers(dict, self.path, value)
        # The dict was changed in place, possibly below the top level where
        # MutableDict cannot see it: tell SQLAlchemy the column needs an UPDATE.
        flag_modified(instance, self.dictfield)

    def __set_name__(self, owner, name):
        if(self.path == None): self.path = name
