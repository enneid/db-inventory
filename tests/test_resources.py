import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app import schemes
from app.cruds import ResourceCruds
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
    assert (entry.operation, entry.amount, entry.message) == ("SET", 7, "initial")
    assert (entry.resource_code, entry.department_code) == ("TST/SW/CEDAR/2X4", "TST")


def test_create_same_params_twice_violates_unique_code(cruds, department):
    create(cruds, department)
    with pytest.raises(IntegrityError):
        create(cruds, department)


@pytest.mark.parametrize("params, error", [
    ({"species": "cedar", "woodsize": "2x4"},                         "type is required"),
    ({"type": "SW", "species": "cedar", "woodsize": "2x4"},           "invalid type SW"),
    ({"type": "softwood", "woodsize": "2x4"},                         "species is required"),
    ({"type": "softwood", "species": "", "woodsize": "2x4"},          "species is empty"),
    ({"type": "softwood", "species": "cedar", "woodsize": "9x9"},     "woodsize: 9X9 not ['2X4', '3X2']"),
    ({"type": "softwood", "species": "cedar", "woodsize": "3x2"},     "woodsize: 3X2 is disabled"),
    ({"type": "tool", "toolsubtype": "hammer"},                       "toolsubtype: HAMMER is too long"),
    ({**CEDAR_2X4, "color": "red"},                                   "color not allowed"),
])
def test_create_rejects_invalid_params(cruds, department, params, error):
    with pytest.raises(InvalidResourceParam) as raised:
        create(cruds, department, params=params)
    assert error in str(raised.value)


def test_create_collects_all_errors(cruds, department):
    with pytest.raises(InvalidResourceParam) as raised:
        create(cruds, department, params={"type": "softwood", "color": "red"})
    assert raised.value.args[0] == ["species is required", "woodsize is required", "color not allowed"]


def test_create_unknown_department(cruds):
    with pytest.raises(InvalidResourceParam, match="department 999999 not found"):
        cruds.create(schemes.ResourceCreate(amount=1, department_id=999999, params=CEDAR_2X4))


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


@pytest.mark.xfail(strict=True, reason="POP adds the amount instead of subtracting it (_change_amount)")
def test_pop_decreases_amount(db, resource):
    assert operate(db, resource, ResourceOperation.POP, 3).amount == 2


def test_set_replaces_amount(db, resource):
    assert operate(db, resource, ResourceOperation.SET, 10).amount == 10


def test_report_keeps_amount(db, resource):
    assert operate(db, resource, ResourceOperation.REPORT, 4).amount == 5


def test_remove_not_supported(db, resource):
    with pytest.raises(Exception, match="remove not supported"):
        operate(db, resource, ResourceOperation.REMOVE, 1)


def test_operation_adds_entry_with_default_message(db, resource):
    operate(db, resource, ResourceOperation.PUSH, 3)

    entry = entries_of(db, resource)[-1]
    assert (entry.operation, entry.amount, entry.username) == ("PUSH", 3, "ANONYMOUS")
    assert entry.message == "Resource TST/SW/CEDAR/2X4 from TEST CARPENTRY has been pushed by anonymous with amount 3"


def test_operation_keeps_custom_message(db, resource):
    operate(db, resource, ResourceOperation.PUSH, 3, "  delivery  ")
    assert entries_of(db, resource)[-1].message == "delivery"


# --- HTTP /resources (admin) ----------------------------------------------

@pytest.fixture
def admin(login_as, db):
    return login_as("ADMIN")


def post_resource(client, department, params=CEDAR_2X4, amount=5):
    return client.post("/resources/", params={"amount": amount, "department_id": department.id}, json=params)


def resource_id(db, code="TST/SW/CEDAR/2X4") -> int:
    return db.scalar(select(Resource.id).where(Resource.code == code))


def test_http_create(admin, db, department):
    response = post_resource(admin, department)

    assert response.status_code == 200
    assert resource_id(db) is not None


@pytest.mark.xfail(strict=True, reason="POST / has no response_model and returns {}")
def test_http_create_returns_resource(admin, department):
    assert post_resource(admin, department).json()["code"] == "TST/SW/CEDAR/2X4"


def test_http_create_invalid_params(admin, db, department):
    response = post_resource(admin, department, params={"type": "softwood", "color": "red"})

    assert response.status_code == 422
    assert response.json() == {"detail": ["species is required", "woodsize is required", "color not allowed"]}
    assert db.scalar(select(func.count()).select_from(Resource).where(Resource.department_id == department.id)) == 0


def test_http_get(admin, db, department):
    post_resource(admin, department)
    response = admin.get(f"/resources/{resource_id(db)}")

    assert response.status_code == 200
    assert response.json()["code"] == "TST/SW/CEDAR/2X4"
    assert response.json()["amount"] == 5


@pytest.mark.xfail(strict=True, reason="LookupError is not mapped to 404")
def test_http_get_missing(admin):
    assert admin.get("/resources/999999").status_code == 404


def test_http_index_and_count(admin, db, department):
    before = admin.get("/resources/count").json()
    post_resource(admin, department)

    assert admin.get("/resources/count").json() == before + 1
    assert "TST/SW/CEDAR/2X4" in [r["code"] for r in admin.get("/resources/").json()]


@pytest.mark.xfail(strict=True, reason='operation paths are "/${id}/push" instead of "/{id}/push"')
@pytest.mark.parametrize("operation, expected", [("push", 8), ("pop", 2), ("set", 3)])
def test_http_operations(admin, db, department, operation, expected):
    post_resource(admin, department)
    response = admin.put(f"/resources/{resource_id(db)}/{operation}", params={"amount": 3})

    assert response.status_code == 200
    assert response.json()["amount"] == expected
