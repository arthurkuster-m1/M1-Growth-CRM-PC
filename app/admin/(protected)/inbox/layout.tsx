import type { ReactNode } from "react";
import { ColunasDoInbox } from "./_components/ColunasDoInbox";
import { InboxList } from "./_components/InboxList";

/**
 * 3-column layout: list (360px fixed) | thread (flex) | side panel (320px fixed)
 * Thread+side are rendered by child pages via `children`. No celular aparece uma coisa por vez (ColunasDoInbox).
 */
export default function AdminInboxLayout({ children }: { children: ReactNode }) {
  return <ColunasDoInbox lista={<InboxList />}>{children}</ColunasDoInbox>;
}
