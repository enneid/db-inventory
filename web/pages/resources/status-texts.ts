import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { ResourceStatus } from "app-services/cruds/resource-cruds";

export const STATUS_TEXTS: Record<ResourceStatus, MessageDescriptor> = {
  ACTIVE: msg`Active`,
  OBSOLETE: msg`Obsolete`,
  LOCKED: msg`Locked`,
}
