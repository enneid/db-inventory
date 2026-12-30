from enum import Enum


class ResourceStatus(str, Enum):
    ACTIVE = "ACTIVE"      # the only one that lets the amount change
    OBSOLETE = "OBSOLETE"  # the only one that can be deleted
    LOCKED = "LOCKED"
