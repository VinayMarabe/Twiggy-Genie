import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/lib/store";
import { ContextualHint } from "../ContextualHint";
import { CartPreviewCard } from "../cart";

/** The order preview as a paper bill: total, ETA, warnings, Confirm and Edit. */
export function BillSlip() {
  const pending = useApp((s) => s.pending);
  return (
    <AnimatePresence>
      {pending && (
        <motion.section
          className="bill-slip"
          aria-label="Your bill"
          data-tour="preview-confirm"
          key={pending.confirmationId}
          initial={{ opacity: 0, y: -40, rotate: -3 }}
          animate={{ opacity: 1, y: 0, rotate: -0.6 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <ContextualHint id="checkout" />
          <CartPreviewCard preview={pending} />
        </motion.section>
      )}
    </AnimatePresence>
  );
}
