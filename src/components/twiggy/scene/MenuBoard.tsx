import { AnimatePresence, motion } from "framer-motion";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { ContextualHint } from "../ContextualHint";
import { DishCard } from "../chat";

/** The dishes the waiter is offering, as a board of cards beside him. */
export function MenuBoard() {
  const board = useApp((s) => s.board);
  return (
    <AnimatePresence>
      {board.length > 0 && (
        <motion.section
          className="menu-board"
          aria-label="Menu board"
          data-tour="dish-cards"
          key={board.map((d) => d.id).join()}
          initial={{ opacity: 0, x: 60, rotate: 2 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          exit={{ opacity: 0, x: 40 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <h2>
            {WAITER_NAME}’s picks{" "}
            <span>
              {board.length} on the board
              {board.length > 1 && <em className="menu-board-swipe"> · Swipe →</em>}
            </span>
          </h2>
          <ContextualHint id="favourites" />
          <div className="menu-board-tray">
            {board.map((dish) => (
              <DishCard dish={dish} key={dish.id} />
            ))}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
