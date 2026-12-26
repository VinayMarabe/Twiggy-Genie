import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  ChefHat,
  LogOut,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  ReceiptText,
  Sparkles,
  ShieldAlert,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { WAITER_NAME } from "@/lib/config";
import { ambient } from "@/lib/ambient";
import { blockedReason, restaurants } from "@/lib/api";
import { buildGroupShareUrl, createGroupOrderAsync } from "@/lib/group-order";
import { indiaClockTime, SKIN_TONES, usePrefs } from "@/lib/prefs";
import { useApp } from "@/lib/store";
import { browserVoiceOutput, type VoiceLang } from "@/lib/voice";
import { useVoice } from "@/lib/voice-state";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { stopSpeaking, useVoiceOutput } from "@/hooks/useVoiceOutput";
import { useWaiterState } from "@/hooks/useWaiterState";
import { Logo } from "../brand";
import { resetContextualHints } from "../ContextualHint";
import { BillSlip } from "./BillSlip";
import { CaptionBar } from "./CaptionBar";
import { KitchenWindow } from "./KitchenWindow";
import { MenuBoard } from "./MenuBoard";
import { MicButton, toggleMute } from "./MicButton";
import { MicWave } from "./MicWave";
import { ModeToggle, setMode } from "./ModeToggle";
import { NotepadCart, NotepadPill } from "./NotepadCart";
import { RajuCharacter } from "../../Raju/RajuCharacter";

const FirstLoginTour = lazy(() =>
  import("./FirstLoginTour").then((m) => ({ default: m.FirstLoginTour })),
);
const TranscriptDrawer = lazy(() =>
  import("./TranscriptDrawer").then((m) => ({ default: m.TranscriptDrawer })),
);
const KitchenNotesDrawer = lazy(() =>
  import("./KitchenNotesDrawer").then((m) => ({ default: m.KitchenNotesDrawer })),
);

function togglePause() {
  const paused = !useVoice.getState().paused;
  if (paused) {
    browserVoiceOutput.cancel();
    useVoice.setState({ speaking: false, say: null, spokenAt: Date.now() });
  }
  useVoice.setState({ paused });
}
/** Space mutes the mic, T switches to typing, Esc stops the waiter. */
function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target?.closest("input, textarea, select, [contenteditable='true']");
      if (event.key === "Escape") stopSpeaking();
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!useApp.getState().seated) return;
      if (event.code === "Space" && !target?.closest("button, a, [role='button']")) {
        event.preventDefault();
        if (usePrefs.getState().mode === "voice") toggleMute();
      } else if (event.key.toLowerCase() === "t")
        setMode(usePrefs.getState().mode === "voice" ? "type" : "voice");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
function useAmbience() {
  const on = usePrefs((s) => s.ambient);
  const seated = useApp((s) => s.seated);
  const orderId = useApp((s) => s.activeOrder?.id);
  useEffect(() => {
    ambient.setMurmur(on && seated);
    return () => ambient.setMurmur(false);
  }, [on, seated]);
  useEffect(() => {
    if (orderId && usePrefs.getState().ambient) ambient.bell();
  }, [orderId]);
}

function SceneHeader({ onTranscript, onNotes, onReplayTour }: { onTranscript: () => void; onNotes: () => void; onReplayTour: () => void }) {
  const navigate = useNavigate();
  const user = useApp((s) => s.user);
  const profile = useApp((s) => s.profile);
  const cart = useApp((s) => s.cart);
  const logout = useApp((s) => s.logout);
  const { ambient: sound, skin, voiceLang, currentTime, update } = usePrefs();

  const handleQuickGroupOrder = async () => {
    const rest = restaurants.find((r) => r.id === cart.restaurantId);
    const session = await createGroupOrderAsync({
      hostName: user?.name || "Host",
      city: profile.city || "Bengaluru",
      restaurantId: cart.restaurantId,
      restaurantName: rest?.name ?? null,
      initialItems: cart.items.map((item) => ({
        dish: item.dish,
        quantity: item.quantity,
        restaurantName: rest?.name,
      })),
    });
    try {
      await navigator.clipboard.writeText(buildGroupShareUrl(session));
      toast.success("Group link copied! Opening group table.");
    } catch {
      toast.success("Group table created!");
    }
    await navigate({ to: "/group/$groupId", params: { groupId: session.id } });
  };

  return (
    <header className="scene-top" data-tour="scene-header">
      <Link to="/chat" className="brand-link" aria-label="Twiggy Genie home">
        <Logo />
      </Link>
      <div className="scene-top-middle" data-tour="tracker-container">
        <KitchenWindow />
      </div>
      <nav aria-label="Scene tools">
        <button
          type="button"
          className="scene-icon"
          aria-label="Start group order"
          title="Start group order with friends"
          onClick={() => void handleQuickGroupOrder()}
        >
          <Users size={19} />
        </button>
        <button type="button" className="scene-icon" aria-label="Kitchen notes" data-tour="kitchen-notes" onClick={onNotes}>
          <ChefHat size={19} />
        </button>
        <button type="button" className="scene-icon" aria-label="Transcript" onClick={onTranscript}>
          <MessageSquareText size={19} />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="scene-icon avatar" aria-label="Account and settings" data-tour="profile-strip">
              {(user?.name ?? "Food lover").slice(0, 1).toUpperCase()}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="scene-menu">
            <DropdownMenuItem asChild>
              <Link to="/orders" data-tour="orders-reorder">
                <ReceiptText size={15} />
                Orders
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onReplayTour}>
              <Sparkles size={15} />
              Take a tour
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => {
              resetContextualHints();
              toast.success("Helpful tips restored");
            }}>
              <Sparkles size={15} />
              Reset helpful tips
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/profile" data-tour="profile-link">
                <UserRound size={15} />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div style={{ padding: "8px 10px", display: "grid", gap: 6 }} onKeyDown={(event) => event.stopPropagation()}>
              <label htmlFor="service-time" style={{ fontSize: 12, fontWeight: 600 }}>Restaurant time (India)</label>
              <input
                id="service-time"
                type="time"
                value={currentTime}
                onChange={(event) => update({ currentTime: event.target.value })}
                style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "1px solid #d8c9bb", background: "white" }}
              />
              <button type="button" onClick={() => update({ currentTime: indiaClockTime() })} style={{ textAlign: "left", fontSize: 12 }}>
                Use current time
              </button>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={sound}
              onCheckedChange={(checked) => {
                ambient.unlock();
                update({ ambient: checked });
              }}
            >
              Restaurant sounds
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>I’ll speak in</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={voiceLang}
              onValueChange={(value) => update({ voiceLang: value as VoiceLang })}
            >
              <DropdownMenuRadioItem value="en-IN">English / Hinglish</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="hi-IN">हिंदी</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{WAITER_NAME}’s look</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={String(skin)}
              onValueChange={(value) => update({ skin: Number(value) })}
            >
              {SKIN_TONES.map((tone, i) => (
                <DropdownMenuRadioItem value={String(i)} key={tone}>
                  <span className={`tone-swatch raju-skin-${i}`} />
                  {tone}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/login" onClick={() => logout()}>
                <LogOut size={15} />
                Log out
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </header>
  );
}

/** Things floating around the waiter: his thought bubble, the red shield, sparkles. */
function WaiterStage() {
  const view = useWaiterState();
  const { state, rajuState, longWait } = view;
  const flash = useApp((s) => s.blockedFlash);
  const dismiss = useApp((s) => s.dismissBlocked);
  const boardCount = useApp((s) => s.board.length);
  const micLive = useVoice((s) => s.micLive);
  const paused = useVoice((s) => s.paused);
  const puppetState =
    rajuState === "apologetic"
      ? "error"
      : rajuState === "idle" && boardCount > 0
        ? "recommending"
        : rajuState;
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(dismiss, 5000);
    return () => clearTimeout(timer);
  }, [flash, dismiss]);
  return (
    <section className={`waiter-stage state-${state}`} aria-label={`${WAITER_NAME} at your table`} data-tour="welcome">
      <div className="waiter-figure">
        <RajuCharacter state={puppetState} size="lg" paused={paused} />
        <AnimatePresence>
          {state === "thinking" && (
            <motion.div
              className="thought-bubble"
              key="thought"
              initial={{ opacity: 0, scale: 0.6, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.25 }}
            >
              {longWait ? "Checking the kitchen…" : "Hmm…"}
            </motion.div>
          )}
          {flash && (
            <motion.div
              className="shield-chip"
              role="alert"
              key={flash.id}
              initial={{ opacity: 0, scale: 0.8, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <ShieldAlert size={16} />
              Blocked: {flash.reason}
            </motion.div>
          )}
          {state === "celebrating" && (
            <motion.div
              className="sparkles"
              key="sparkles"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} style={{ "--i": i } as React.CSSProperties}>
                  ✦
                </span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        {micLive && state === "listening" && <MicWave className="by-notepad" />}
      </div>
    </section>
  );
}

function TypeDock() {
  const { draft, setDraft, send, busy } = useApp();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft.trim() && !busy) void send(draft);
  };
  return (
    <form className="type-dock" onSubmit={submit}>
      <input
        aria-label={`Tell ${WAITER_NAME} what you’d like`}
        placeholder={`Tell ${WAITER_NAME} what you’d like…`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        autoComplete="off"
      />
      <button
        type="submit"
        className="send-button"
        aria-label="Send message"
        disabled={busy || !draft.trim()}
      >
        <ArrowUp size={20} />
      </button>
    </form>
  );
}

function SpeaksToggle() {
  const rajuSpeaks = usePrefs((s) => s.rajuSpeaks);
  const update = usePrefs((s) => s.update);
  return (
    <label className="speaks-toggle">
      <input
        type="checkbox"
        checked={rajuSpeaks}
        onChange={(e) => {
          browserVoiceOutput.unlock();
          update({ rajuSpeaks: e.target.checked });
        }}
      />
      {WAITER_NAME} speaks
    </label>
  );
}

function SceneDialogs() {
  const { cart, replacement, replaceCart, keepCart, detail, setDetail, add, profile } = useApp();
  return (
    <>
      <Dialog
        open={!!replacement}
        onOpenChange={(open) => {
          if (!open) keepCart();
        }}
      >
        <DialogContent>
          <DialogTitle>Start a new order?</DialogTitle>
          <DialogDescription>
            {WAITER_NAME} has dishes from{" "}
            {restaurants.find((r) => r.id === cart.restaurantId)?.name} written down. Adding this
            dish will replace them.
          </DialogDescription>
          <div className="dialog-actions">
            <button className="secondary" onClick={keepCart}>
              Keep current
            </button>
            <button className="primary" onClick={replaceCart}>
              Replace order
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <Drawer
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        <DrawerContent className="detail-drawer">
          {detail && (
            <>
              <img className="detail-image" src={detail.image} alt={detail.name} />
              <DrawerTitle>{detail.name}</DrawerTitle>
              <DrawerDescription>{detail.description}</DrawerDescription>
              <p>
                {restaurants.find((r) => r.id === detail.restaurantId)?.name} · ★{" "}
                {detail.rating.toFixed(1)} · ₹{detail.price}
              </p>
              <p className="small muted">
                Prep time: {detail.prepMinutes} min · Allergens:{" "}
                {detail.allergens.join(", ") || "None listed"}
              </p>
              <button
                className="primary full"
                disabled={!!blockedReason(detail, profile)}
                onClick={() => {
                  if (add(detail)) {
                    setDetail(null);
                    toast.success("Added to your order");
                  }
                }}
              >
                Add to order <Plus size={16} />
              </button>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}

const preferenceNames: Record<string, string> = {
  diet: "Dietary preference",
  allergensConfirmed: "Allergen choice or No allergies",
  city: "Delivery city",
  address: "Delivery address",
  budget: "Usual budget",
  spice: "Spice preference",
  profile: "Profile details",
};

/** The restaurant table: the whole main experience. */
export function Scene() {
  const navigate = useNavigate();
  const seated = useApp((s) => s.seated);
  const user = useApp((s) => s.user);
  const userId = useApp((s) => s.user?.id);
  const profile = useApp((s) => s.profile);
  const completeTour = useApp((s) => s.completeTour);
  const hasProps = useApp((s) => s.board.length > 0 || !!s.pending);
  const mode = usePrefs((s) => s.mode);
  const doItForMe = usePrefs((s) => s.doItForMe);
  const updatePrefs = usePrefs((s) => s.update);
  const preferencesPromptOpen = useApp((s) => s.preferencesPromptOpen);
  const openPreferencesPrompt = useApp((s) => s.openPreferencesPrompt);
  const closePreferencesPrompt = useApp((s) => s.closePreferencesPrompt);
  const tourReplayRequested = useApp((s) => s.tourReplayRequested);
  const requestTourReplay = useApp((s) => s.requestTourReplay);
  const clearTourReplay = useApp((s) => s.clearTourReplay);
  const paused = useVoice((s) => s.paused);
  const orderHistoryRequested = useApp((s) => s.orderHistoryRequested);
  const clearOrderHistoryRequest = useApp((s) => s.clearOrderHistoryRequest);
  const [ready, setReady] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [notes, setNotes] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const tourStarted = useRef(false);
  const calculatedMissing = [
    ...(!profile.diet ? ["diet"] : []),
    ...(!profile.preferences.allergensConfirmed ? ["allergensConfirmed"] : []),
    ...(!profile.city ? ["city"] : []),
    ...(!profile.address.trim() ? ["address"] : []),
    ...(!Number.isFinite(profile.budget) || profile.budget < 0 ? ["budget"] : []),
    ...(!profile.preferences.spice ? ["spice"] : []),
  ];
  const missingPreferences = user?.missingPreferences?.length
    ? user.missingPreferences
    : calculatedMissing.length
      ? calculatedMissing
      : ["profile"];
  const preferencesComplete = user?.preferencesComplete ?? calculatedMissing.length === 0;
  useEffect(() => {
    usePrefs.getState().load(userId ?? "guest");
    setReady(true);
  }, [userId]);
  useEffect(() => {
    if (user && seated && !profile.tourCompleted && !tourStarted.current) {
      tourStarted.current = true;
      setTourOpen(true);
    }
  }, [user, seated, profile.tourCompleted]);
  useEffect(() => {
    if (!tourReplayRequested) return;
    setTourOpen(true);
    clearTourReplay();
  }, [tourReplayRequested, clearTourReplay]);
  useEffect(() => {
    if (user?.preferencesComplete === false && usePrefs.getState().doItForMe) {
      updatePrefs({ doItForMe: false });
    }
  }, [user?.preferencesComplete, updatePrefs]);
  useEffect(() => {
    if (!orderHistoryRequested) return;
    clearOrderHistoryRequest();
    void navigate({ to: "/orders" });
  }, [orderHistoryRequested, clearOrderHistoryRequest, navigate]);
  useVoiceOutput();
  useVoiceInput();
  useShortcuts();
  useAmbience();
  const toggleDoItForMe = () => {
    if (!doItForMe && !preferencesComplete) {
      openPreferencesPrompt();
      return;
    }
    updatePrefs({ doItForMe: !doItForMe });
  };
  return (
    <div
      className={`scene mode-${mode} ${hasProps ? "has-props" : ""} ${tourOpen ? "tour-active" : ""}`}
      data-testid={ready ? "app-ready" : "app-loading"}
    >
      <div className="scene-bg" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      <SceneHeader onTranscript={() => setTranscript(true)} onNotes={() => setNotes(true)} onReplayTour={requestTourReplay} />
      <main className="scene-main">
        <WaiterStage />
        <div className="scene-props" data-tour="scene-props">
          <NotepadCart />
          <BillSlip />
          <MenuBoard />
        </div>
      </main>
      <div className="tablecloth" aria-hidden="true" />
      <footer className="scene-foot">
        <NotepadPill />
        <CaptionBar />
        <div className="scene-dock" data-tour="scene-dock">
          <ModeToggle />
          {mode === "voice" ? <MicButton /> : <TypeDock />}
          {mode === "type" && <SpeaksToggle />}
          <div className="dock-side">
            <button
              type="button"
              className={`do-it-for-me-toggle ${doItForMe ? "active" : ""}`}
              aria-pressed={doItForMe}
              data-tour="do-it-for-me"
              title="Let Raju choose safe matches and show a preview for your confirmation"
              onClick={toggleDoItForMe}
            >
              Do it for me
            </button>
            <button
              type="button"
              className="pause-button"
              aria-pressed={paused}
              onClick={togglePause}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
              <span className="max-[480px]:sr-only">
                {paused ? `Resume ${WAITER_NAME}` : `Pause ${WAITER_NAME}`}
              </span>
            </button>
          </div>
        </div>
      </footer>
      {!seated && (
        <button
          type="button"
          className="sit-down"
          onClick={() => {
            browserVoiceOutput.unlock();
            ambient.unlock();
            useApp.getState().sit();
          }}
        >
          <span className="sit-down-card">
            <span className="hello-pill">A TABLE FOR YOU</span>
            <strong>Tap to sit down</strong>
            <span>
              {WAITER_NAME} will take your order by voice. Your browser will ask to use the
              microphone.
            </span>
          </span>
        </button>
      )}
      <Dialog open={preferencesPromptOpen} onOpenChange={(open) => { if (!open) closePreferencesPrompt(); }}>
        <DialogContent>
          <DialogTitle>Complete your preferences first</DialogTitle>
          <DialogDescription>Raju needs these details to choose a safe meal within your budget.</DialogDescription>
          <ul className="preferences-missing-list">
            {missingPreferences.map((preference) => (
              <li key={preference}>{preferenceNames[preference] ?? preference}</li>
            ))}
          </ul>
          <div className="dialog-actions">
            <button type="button" className="secondary" onClick={closePreferencesPrompt}>Not now</button>
            <Link to="/profile" className="primary" onClick={closePreferencesPrompt}>Update profile</Link>
          </div>
        </DialogContent>
      </Dialog>
      <Suspense fallback={null}>
        {tourOpen && (
          <FirstLoginTour
            open={tourOpen}
            userKey={userId ?? "guest"}
            onOpenChange={setTourOpen}
            onComplete={completeTour}
          />
        )}
        {transcript && <TranscriptDrawer open={transcript} onOpenChange={setTranscript} />}
        {notes && <KitchenNotesDrawer open={notes} onOpenChange={setNotes} />}
      </Suspense>
      <SceneDialogs />
    </div>
  );
}
