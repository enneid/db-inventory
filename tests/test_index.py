"""Pages, order and filters of the lists."""
import pytest

from app.models import Department, Resource

RESOURCES = [
    ("TI/SW/CEDAR/2X4", "TYPE#SOFTWOOD SPECIES#CEDAR WOODSIZE#2X4"),
    ("TI/HW/BEECH/3X2", "TYPE#HARDWOOD SPECIES#BEECH HARDWOODSIZE#3X2"),
    ("TI/EL/RUTILE/2.5", "TYPE#ELECTRODE COATING#RUTILE ELECTRODEDIAMETER#2.5"),
    ("TI/SH/STEEL/2", "TYPE#SHEET METAL#STEEL THICKNESS#2"),
    ("TI/TH/POLYESTER/BLACK", "TYPE#THREAD THREADTYPE#POLYESTER COLOR#BLACK"),
]
CODES = sorted(code for code, _ in RESOURCES)


@pytest.fixture
def department(db) -> Department:
    department = Department(name="test index", code="TI", jsondata={})
    db.add(department)
    db.flush()
    db.add_all([Resource(code=code, params=params, department_id=department.id, amount=1) for code, params in RESOURCES])
    db.flush()
    return department


@pytest.fixture
def index(login_as, department):
    """Codes from the list; checks on the way that count gives the number of the records on all pages."""
    client = login_as("USER", department.id)

    def _index(**params) -> list[str]:
        params = {"department_id": department.id, **params}
        response = client.get("/resources/", params=params)
        assert response.status_code == 200
        everything = client.get("/resources/", params={**params, "limit": -1, "offset": 0}).json()
        assert client.get("/resources/count", params=params).json() == len(everything)
        return [resource["code"] for resource in response.json()]

    return _index


# --- pages ------------------------------------------------------------------

def test_pages(index):
    assert index(limit=2) == CODES[:2]
    assert index(limit=2, offset=2) == CODES[2:4]
    assert index(limit=2, offset=4) == CODES[4:]
    assert index(limit=2, offset=6) == []


def test_all_records(index):
    assert index() == CODES
    assert index(limit=-1) == CODES


@pytest.mark.parametrize("params", [{"limit": -2}, {"offset": -1}, {"search": "x" * 101}])
def test_wrong_params(login_as, params):
    assert login_as("ADMIN").get("/resources/", params=params).status_code == 422


def test_order_does_not_change_after_an_operation(index, db, login_as, department):
    first = db.query(Resource).filter_by(code=CODES[0]).one()
    assert login_as("USER", department.id).put(f"/resources/{first.id}/push", json={"amount": 1}).status_code == 200
    assert index() == CODES


def test_default_order_with_the_same_date(db, login_as):
    """The other lists are ordered by updated_at, and the id decides when it is the same."""
    departments = [Department(name=f"test order {i}", code=f"TO{i}", jsondata={}) for i in range(5)]
    db.add_all(departments)
    db.flush()
    for department in departments: department.updated_at = departments[0].updated_at.replace(year=2999)
    db.flush()
    client = login_as("ADMIN")
    total = client.get("/departments/count").json()

    pages = [client.get("/departments/", params={"limit": 1, "offset": total - 5 + i}).json() for i in range(5)]

    assert [department["id"] for [department] in pages] == sorted(department.id for department in departments)


# --- fuzzy search -----------------------------------------------------------

@pytest.mark.parametrize("search, code", [
    ("cedar", "TI/SW/CEDAR/2X4"),
    ("ceder", "TI/SW/CEDAR/2X4"),
    ("poliester", "TI/TH/POLYESTER/BLACK"),
    ("  BLAK ", "TI/TH/POLYESTER/BLACK"),
    ("electrode", "TI/EL/RUTILE/2.5"),        # only in params
    ("2x4 ceder", "TI/SW/CEDAR/2X4"),         # any order, each word on its own
    ("ti/sw", "TI/SW/CEDAR/2X4"),             # separators: only a fragment
    ("2.5", "TI/EL/RUTILE/2.5"),              # digits: only a fragment, so not THICKNESS#2
    ("sw", "TI/SW/CEDAR/2X4"),                # short: only a fragment
])
def test_search_finds_one(index, search, code):
    assert index(search=search) == [code]


@pytest.mark.parametrize("search", ["xyz", "cedar steel", "9x9", "%", "_"])
def test_search_finds_nothing(index, search):
    assert index(search=search) == []


@pytest.mark.parametrize("search", ["", "   "])
def test_empty_search_finds_everything(index, search):
    assert index(search=search) == CODES


def test_search_puts_the_best_first(index):
    # HARDWOOD is only similar, and its code is earlier
    assert index(search="softwood") == ["TI/SW/CEDAR/2X4", "TI/HW/BEECH/3X2"]
    assert index(search="softwood", limit=1, offset=1) == ["TI/HW/BEECH/3X2"]


def test_search_stays_in_the_department(login_as, department):
    client = login_as("USER", department.id + 1)
    assert client.get("/resources/", params={"search": "cedar"}).status_code == 403
    assert client.get("/resources/", params={"search": "cedar", "department_id": department.id}).status_code == 403
