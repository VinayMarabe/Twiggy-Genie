import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";

/** The full conversation, kept out of the main view. */
export function TranscriptDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const messages = useApp((s) => s.messages);
  const spoken = messages.filter((m) => m.text);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scene-drawer">
        <SheetHeader>
          <SheetTitle>Transcript</SheetTitle>
          <SheetDescription>Everything you and {WAITER_NAME} have said so far.</SheetDescription>
        </SheetHeader>
        <ol className="transcript">
          {spoken.map((m) => (
            <li key={m.id} className={m.role}>
              <span>{m.role === "user" ? "You" : WAITER_NAME}</span>
              <p>{m.text}</p>
            </li>
          ))}
          {!spoken.length && <li className="empty">Nothing said yet.</li>}
        </ol>
      </SheetContent>
    </Sheet>
  );
}
