import { ShieldCheck } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { ToolTrace } from "../chat";

/** Behind the scenes: every tool call and every blocked or flagged action. */
export function KitchenNotesDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const messages = useApp((s) => s.messages);
  const notes = messages.filter((m) => m.tools.length || m.blocked.length);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scene-drawer">
        <SheetHeader>
          <SheetTitle>Kitchen notes</SheetTitle>
          <SheetDescription>
            What {WAITER_NAME} checked behind the scenes, and anything he refused.
          </SheetDescription>
        </SheetHeader>
        <ol className="kitchen-notes" data-tour="tool-trace">
          {notes.map((m) => (
            <li key={m.id}>
              <ToolTrace tools={m.tools} />
              {m.blocked.map((reason, i) => (
                <div
                  className={`blocked-chip ${reason.startsWith("Flagged") ? "flagged" : ""}`}
                  key={i}
                >
                  <ShieldCheck size={15} />
                  {reason.startsWith("Flagged") ? reason : `Blocked: ${reason}`}
                </div>
              ))}
            </li>
          ))}
          {!notes.length && <li className="empty">No kitchen activity yet.</li>}
        </ol>
      </SheetContent>
    </Sheet>
  );
}
