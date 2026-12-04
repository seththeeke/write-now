import type { ReactNode } from "react";
import { Dialog, type DialogProps } from "./Dialog";

/** A side panel: a dialog from the right on wide screens and from the bottom on small ones. */
export function Sheet(props: Omit<DialogProps, "placement">): ReactNode {
  return <Dialog {...props} placement="side" />;
}
