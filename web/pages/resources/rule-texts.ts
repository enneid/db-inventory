import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { ResourceRule } from "app-services/resource-validator";

// The rules come from ResourceValidator and from the API.
export const RULE_TEXTS: Record<ResourceRule, MessageDescriptor> = {
  required: msg`This value is required`,
  unknownType: msg`This department does not have this type`,
  undefinedParam: msg`This parameter is not defined in the department`,
  disabled: msg`This value is disabled`,
  notInValues: msg`This value is not on the list`,
  tooLong: msg`This value is too long`,
  notAllowed: msg`This type does not have this parameter`,
  codeTooLong: msg`The code of the resource would be too long: use shorter values`,
  notFound: msg`This department does not exist`,
}
