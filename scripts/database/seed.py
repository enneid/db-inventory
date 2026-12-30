from pyaml_env import parse_config
from sqlalchemy import select
import app.setup.base
from app.setup.database import SessionLocal
import app.schemes
import app.models
from app.cruds import ResourceCruds
from app.libs.crypto import create_hash

config = parse_config('config/seed.yml', raise_if_na=True)
inventory = config["inventory"]
with SessionLocal.begin() as db:
    resources = []
    for department in inventory["departments"]:
        department_resources = department.pop("resources", [])
        model = app.models.Department(**department)
        db.add(model)
        resources += [(model, resource) for resource in department_resources]
    db.flush()   
    administration_id = db.scalar(select(app.models.Department.id).where(app.models.Department.code == "AD"))
    
    password =  create_hash("admin")
    user = app.models.User(username='admin', encrypted_password=password, department_id=administration_id, role="admin")
    db.add(user)
    db.flush()

    # the same way as in the API: validates the parameters, builds the code and writes an entry
    for department, resource in resources:
        params = app.schemes.ResourceCreate(department_id=department.id, **resource)
        ResourceCruds(db, user).create(params, commit=False)
    # SessionLocal.begin() commits and closes on exit
     