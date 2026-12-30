import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";

// REPORT is missing, because the API does not use it yet
export const OPERATION_TEXTS: Record<string, MessageDescriptor> = {
  PUSH: msg`Added`,
  POP: msg`Taken`,
  SET: msg`Amount set`,
  LOCK: msg({ message: "Locked", context: "operation" }),
  UNLOCK: msg`Activated`,
  OBSOLETE: msg`Marked as obsolete`,
  REMOVE: msg`Deleted`,
}
