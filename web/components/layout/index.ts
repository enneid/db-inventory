// Elements of the layout. The only file to import from outside: "app-components/layout".
// The layout built from them is in web/pages/layout.

// Slots: places in the layout that an open page can fill. An empty one takes no space.
//
//   header   in the header: filters, "Add..."
//   side     under the menu; on a narrow screen in the drawer with the menu
//   mainTop  above the page: messages, warnings
//
//   <SlotContent name="header"><AddButton /></SlotContent>             // in a page
//   <Slot name="header" />                                             // in the layout, once on the screen
//
// A new slot: add its name to SlotName and one <Slot> to the layout.
export { LayoutSlots, Slot, SlotContent } from "./slots";
export type { SlotName } from "./slots";

export { HomeLink } from "./home-link";
export { NavItem } from "./nav-item";
export { UserMenu } from "./user-menu";
