from app.models.user import User
from app.errors import PermissionDenied


class Role:
    def check_role(self, user: User, department_id: int | None = None) -> bool:
        return False

    def auth(self, user: User, department_id: int | None = None):
        if(self.check_role(user, department_id)): return
        raise PermissionDenied()


class AdminRole(Role):
    def check_role(self, user: User, department_id: int | None = None) -> bool:
        return user.role == "ADMIN"

class SupervisorRole(AdminRole):
    def check_role(self, user: User, department_id: int | None = None) -> bool:
        if(super().check_role(user, department_id)): return True
        return user.role == "SUPERVISOR" and self.check_department(user, department_id)

    def check_department(self, user: User, department_id: int | None = None) -> bool:
        return department_id is not None and user.department_id == department_id


class DepartmentUserRole(SupervisorRole):
    def check_role(self, user: User, department_id: int | None = None) -> bool:
        if(super().check_role(user, department_id)): return True
        return user.role == "USER" and self.check_department(user, department_id)
      


class BaseRole(DepartmentUserRole):
    def check_role(self, user: User, department_id: int | None = None) -> bool:
        return True
