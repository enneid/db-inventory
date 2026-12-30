import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app import schemes
from app.cruds import ResourceCruds
from app.cruds.resource_cruds import NotEnoughResource, ResourceNotActive
from app.models import Department, Entry, Resource
from app.models.resource import ResourceOperation
from app.services.resource_setup import InvalidResourceParam

DEFINITIONS = {
    "types": [
        {"code": "SW", "name": "softwood", "required": ["species", "woodsize"]},
        {"code": "T", "name": "tool", "required": ["toolsubtype"]},
    ],
    "parameters": {
        "species": {"values": ["CEDAR", "BEECH"]},
        "woodsize": {"strict": True, "maxvaluelength": 3, "values": ["2X4", "3X2"], "disabledvalues": ["3X2"]},
        "toolsubtype": {"strict": False, "maxvaluelength": 5},
    },
}
CEDAR_2X4 = {"type": "softwood", "species": "cedar", "woodsize": "2x4"}


@pytest.fixture
def department(db) -> Department:
    department = Department(name="test carpentry", code="TST", jsondata={"definitions": DEFINITIONS})
    db.add(department)
    db.flush()
    return department


@pytest.fixture
def cruds(db) -> ResourceCruds:
    return ResourceCruds(db)


def create(cruds: ResourceCruds, department: Department, params=CEDAR_2X4, amount=5) -> Resource:
    return cruds.create(schemes.ResourceCreate(amount=amount, department_id=department.id, params=params))


def entries_of(db, resource: Resource) -> list[Entry]:
    return db.scalars(select(Entry).where(Entry.resource_id == resource.id).order_by(Entry.id)).all()


# --- ResourceCruds: create ------------------------------------------------

def test_create_builds_code_and_params(cruds, department):
    resource = create(cruds, department)

    assert resource.id is not None
    assert resource.code == "TST/SW/CEDAR/2X4"
    assert resource.params == "TYPE#SOFTWOOD SPECIES#CEDAR WOODSIZE#2X4"
    assert resource.amount == 5
    assert resource.department_id == department.id


def test_create_adds_initial_set_entry(db, cruds, department):
    resource = create(cruds, department, amount=7)

    [entry] = entries_of(db, resource)
    assert (entry.operation, entry.amount, entry.message) == ("SET", 7, "")
    assert (entry.resource_code, entry.department_code) == ("TST/SW/CEDAR/2X4", "TST")


def test_create_same_params_twice_violates_unique_code(cruds, department):
    create(cruds, department)
    with pytest.raises(IntegrityError):
        create(cruds, department)


# the rules themselves are tested in tests/services/test_resource_setup.py
def test_create_rejects_invalid_params(cruds, department):
    with pytest.raises(InvalidResourceParam) as raised:
        create(cruds, department, params={"type": "softwood", "color": "red"})
    assert [(problem.param, problem.rule) for problem in raised.value.problems] == [
        ("species", "required"), ("woodsize", "required"), ("color", "notAllowed")
    ]


def test_create_unknown_department(cruds):
    with pytest.raises(InvalidResourceParam) as raised:
        cruds.create(schemes.ResourceCreate(amount=1, department_id=999999, params=CEDAR_2X4))
    assert [(problem.param, problem.rule) for problem in raised.value.problems] == [("department_id", "notFound")]


# --- ResourceCruds: reading -----------------------------------------------

def test_get_and_count_records(cruds, department):
    before = cruds.count_records()
    resource = create(cruds, department)

    assert resource in cruds.get_records()
    assert cruds.count_records() == before + 1


def test_find_record(db, department):
    resource = create(ResourceCruds(db), department)
    assert ResourceCruds(db, record_id=resource.id).record is resource


def test_find_missing_record(db):
    with pytest.raises(LookupError, match="Resource 999999 not found"):
        ResourceCruds(db, record_id=999999).record


# --- ResourceCruds: stock operations --------------------------------------

@pytest.fixture
def resource(cruds, department) -> Resource:
    return create(cruds, department, amount=5)


def operate(db, resource, operation, amount, message=""):
    return ResourceCruds(db, record_id=resource.id).make_operation(operation, amount, message)


def test_push_increases_amount(db, resource):
    assert operate(db, resource, ResourceOperation.PUSH, 3).amount == 8


def test_pop_decreases_amount(db, resource):
    assert operate(db, resource, ResourceOperation.POP, 3).amount == 2


def test_pop_takes_everything_but_not_more(db, resource):
    with pytest.raises(NotEnoughResource):
        operate(db, resource, ResourceOperation.POP, 6)
    assert len(entries_of(db, resource)) == 1  # only the initial one
    assert operate(db, resource, ResourceOperation.POP, 5).amount == 0


def test_set_replaces_amount(db, resource):
    assert operate(db, resource, ResourceOperation.SET, 10).amount == 10


def test_report_keeps_amount(db, resource):
    assert operate(db, resource, ResourceOperation.REPORT, 4).amount == 5


def test_remove_not_supported(db, resource):
    with pytest.raises(Exception, match="remove not supported"):
        operate(db, resource, ResourceOperation.REMOVE, 1)


def test_operation_adds_entry_without_message(db, resource):
    operate(db, resource, ResourceOperation.PUSH, 3)

    entry = entries_of(db, resource)[-1]
    assert (entry.operation, entry.amount, entry.username) == ("PUSH", 3, "ANONYMOUS")
    assert entry.message == ""


def test_operation_keeps_custom_message(db, resource):
    operate(db, resource, ResourceOperation.PUSH, 3, "  delivery  ")
    assert entries_of(db, resource)[-1].message == "delivery"


@pytest.mark.parametrize("operation", [ResourceOperation.PUSH, ResourceOperation.POP, ResourceOperation.SET])
@pytest.mark.parametrize("status", ["OBSOLETE", "LOCKED"])
def test_only_active_resource_changes_amount(db, resource, status, operation):
    resource.status = status
    db.flush()
    with pytest.raises(ResourceNotActive):
        operate(db, resource, operation, 1)
    assert resource.amount == 5
    assert len(entries_of(db, resource)) == 1  # only the initial one


# --- HTTP /resources (admin) ----------------------------------------------

@pytest.fixture
def admin(login_as, db):
    return login_as("ADMIN")


def post_resource(client, department, params=CEDAR_2X4, amount=5):
    return client.post("/resources/", json={"amount": amount, "department_id": department.id, "params": params})


def resource_id(db, code="TST/SW/CEDAR/2X4") -> int:
    return db.scalar(select(Resource.id).where(Resource.code == code))


def test_http_create(admin, db, department):
    response = post_resource(admin, department)

    assert response.status_code == 200
    assert resource_id(db) is not None


def test_http_create_returns_resource(admin, department):
    assert post_resource(admin, department).json()["code"] == "TST/SW/CEDAR/2X4"


def test_http_create_invalid_params(admin, db, department):
    response = post_resource(admin, department, params={"type": "softwood", "color": "red"})

    assert response.status_code == 422
    assert response.json() == {"detail": [
        {"param": "species", "rule": "required"}, {"param": "woodsize", "rule": "required"}, {"param": "color", "rule": "notAllowed"}
    ]}
    assert db.scalar(select(func.count()).select_from(Resource).where(Resource.department_id == department.id)) == 0


def test_http_get(admin, db, department):
    post_resource(admin, department)
    response = admin.get(f"/resources/{resource_id(db)}")

    assert response.status_code == 200
    assert response.json()["code"] == "TST/SW/CEDAR/2X4"
    assert response.json()["amount"] == 5


def test_http_get_missing(admin):
    assert admin.get("/resources/999999").status_code == 404


def test_http_index_and_count(admin, db, department):
    before = admin.get("/resources/count").json()
    post_resource(admin, department)

    assert admin.get("/resources/count").json() == before + 1
    assert "TST/SW/CEDAR/2X4" in [r["code"] for r in admin.get("/resources/").json()]


@pytest.mark.parametrize("operation, expected", [("push", 8), ("pop", 2), ("set", 3)])
def test_http_operations(admin, db, department, operation, expected):
    post_resource(admin, department)
    response = admin.put(f"/resources/{resource_id(db)}/{operation}", json={"amount": 3})

    assert response.status_code == 200
    assert response.json()["amount"] == expected


def test_http_pop_more_than_left(admin, db, department):
    post_resource(admin, department)
    response = admin.put(f"/resources/{resource_id(db)}/pop", json={"amount": 6})

    assert response.status_code == 409
    assert response.json() == {"detail": "only 5 of TST/SW/CEDAR/2X4 left"}


@pytest.mark.parametrize("operation", ["push", "pop", "set"])
def test_http_operations_reject_negative_amount(admin, db, department, operation):
    post_resource(admin, department)
    assert admin.put(f"/resources/{resource_id(db)}/{operation}", json={"amount": -1}).status_code == 422


def test_http_create_rejects_negative_amount(admin, department):
    assert post_resource(admin, department, amount=-1).status_code == 422


def test_http_returns_department_code(admin, department):
    assert post_resource(admin, department).json()["department_code"] == "TST"


# --- HTTP /departments/{id}/definitions -----------------------------------

def test_http_definitions(admin, department):
    response = admin.get(f"/departments/{department.id}/definitions")

    assert response.status_code == 200
    body = response.json()
    assert [(type["name"], type["required"]) for type in body["types"]] == [("softwood", ["species", "woodsize"]), ("tool", ["toolsubtype"])]
    assert body["parameters"]["woodsize"] == {
        "description": None, "strict": True, "maxvaluelength": 3, "values": ["2X4", "3X2"], "disabledvalues": ["3X2"]
    }


def test_http_definitions_empty(admin, db):
    department = Department(name="test empty", code="EMP")
    db.add(department)
    db.flush()
    assert admin.get(f"/departments/{department.id}/definitions").json() == {"types": [], "parameters": {}}


def test_http_definitions_missing_department(admin):
    assert admin.get("/departments/999999/definitions").status_code == 404


# --- HTTP: description, status and deleting ---------------------------------

@pytest.fixture
def path(admin, department) -> str:
    return f"/resources/{post_resource(admin, department).json()['id']}"


def operations(db, code="TST/SW/CEDAR/2X4") -> list[str]:
    return list(db.scalars(select(Entry.operation).where(Entry.resource_code == code).order_by(Entry.id)))


def test_new_resource_is_active(admin, department):
    body = {"amount": 1, "department_id": department.id, "params": CEDAR_2X4, "description": "from the old shelf"}
    created = admin.post("/resources/", json=body).json()
    assert (created["status"], created["description"]) == ("ACTIVE", "from the old shelf")


def test_update_changes_only_description_and_status(admin, db, path):
    response = admin.put(path, json={"description": "new", "status": "LOCKED", "amount": 99, "code": "X", "department_id": 1})

    assert response.status_code == 200
    changed = response.json()
    assert (changed["description"], changed["status"]) == ("new", "LOCKED")
    assert (changed["amount"], changed["code"]) == (5, "TST/SW/CEDAR/2X4")
    assert admin.put(path, json={"description": None}).json()["description"] is None


@pytest.mark.parametrize("body", [{"status": "wrong"}, {"status": None}, {"description": "x" * 501}])
def test_update_rejects_wrong_values(admin, path, body):
    assert admin.put(path, json=body).status_code == 422


def test_status_changes_are_in_the_history(admin, db, path):
    for status in ["LOCKED", "LOCKED", "ACTIVE", "OBSOLETE"]:
        assert admin.put(path, json={"status": status, "description": status}).status_code == 200
    # the second LOCKED changes nothing
    assert operations(db) == ["SET", "LOCK", "UNLOCK", "OBSOLETE"]


@pytest.mark.parametrize("status, expected", [("ACTIVE", 200), ("OBSOLETE", 423), ("LOCKED", 423)])
def test_http_operation_needs_active_resource(admin, path, status, expected):
    admin.put(path, json={"status": status})
    for operation in ["push", "pop", "set"]:
        assert admin.put(f"{path}/{operation}", json={"amount": 1}).status_code == expected


@pytest.mark.parametrize("status", ["ACTIVE", "LOCKED"])
def test_only_obsolete_resource_can_be_deleted(admin, path, status):
    admin.put(path, json={"status": status})
    assert admin.delete(path).status_code == 409
    assert admin.get(path).status_code == 200


def test_delete_keeps_the_history(admin, db, path):
    admin.put(path, json={"status": "OBSOLETE"})

    assert admin.delete(path).status_code == 200
    assert admin.get(path).status_code == 404
    assert operations(db) == ["SET", "OBSOLETE", "REMOVE"]
    db.expire_all()
    assert set(db.scalars(select(Entry.resource_id).where(Entry.resource_code == "TST/SW/CEDAR/2X4"))) == {None}


def test_delete_after_the_department_is_gone(admin, db, department, path):
    admin.put(path, json={"status": "OBSOLETE"})
    assert admin.delete(f"/departments/{department.id}").status_code == 200
    db.expire_all()

    assert admin.delete(path).status_code == 200
    assert db.scalars(select(Entry.department_code).where(Entry.operation == "REMOVE").order_by(Entry.id.desc())).first() == "TST"
