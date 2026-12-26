import gsap from "gsap";

/**
 * Joint pose targets (in degrees / px) for Raju's 10 supported states.
 * All arm rotations pivot smoothly at overlapping shoulder/elbow/wrist sockets.
 */
export const STATE_POSES = {
  idle: {
    bodyY: 0,
    bodyR: 0,
    headX: 0,
    headY: 0,
    headR: 0,
    armR: -10,
    forearmR: -8,
    handR: 4,
    armL: 10,
    forearmL: 8,
    handL: -4,
  },
  greeting: {
    bodyY: -2,
    bodyR: -1,
    headX: 0,
    headY: -2,
    headR: 4,
    armR: -118,
    forearmR: -36,
    handR: 8,
    armL: 10,
    forearmL: 10,
    handL: -4,
  },
  listening: {
    bodyY: 3,
    bodyR: 1.5,
    headX: 2,
    headY: 2,
    headR: 6,
    armR: -12,
    forearmR: -14,
    handR: 4,
    armL: 12,
    forearmL: 14,
    handL: -4,
  },
  thinking: {
    bodyY: 0,
    bodyR: -1.5,
    headX: -3,
    headY: -1,
    headR: -5,
    armR: -10,
    forearmR: -8,
    handR: 0,
    armL: 48,
    forearmL: 122,
    handL: -10,
  },
  speaking: {
    bodyY: -2,
    bodyR: 0,
    headX: 0,
    headY: -1,
    headR: 2,
    armR: -28,
    forearmR: -44,
    handR: 8,
    armL: 18,
    forearmL: 24,
    handL: -6,
  },
  recommending: {
    bodyY: -2,
    bodyR: 2,
    headX: 4,
    headY: -2,
    headR: 5,
    armR: -62,
    forearmR: -28,
    handR: 10,
    armL: 10,
    forearmL: 10,
    handL: -4,
  },
  excited: {
    bodyY: -4,
    bodyR: 0,
    headX: 0,
    headY: -3,
    headR: -2,
    armR: -112,
    forearmR: -32,
    handR: 8,
    armL: 112,
    forearmL: 32,
    handL: -8,
  },
  success: {
    bodyY: -5,
    bodyR: 0,
    headX: 0,
    headY: -3,
    headR: 3,
    armR: -122,
    forearmR: -30,
    handR: 8,
    armL: 16,
    forearmL: 28,
    handL: -6,
  },
  error: {
    bodyY: 3,
    bodyR: -1,
    headX: 0,
    headY: 3,
    headR: -5,
    armR: -14,
    forearmR: -18,
    handR: -4,
    armL: 14,
    forearmL: 18,
    handL: 4,
  },
  farewell: {
    bodyY: 2,
    bodyR: 2,
    headX: 0,
    headY: 4,
    headR: 6,
    armR: -120,
    forearmR: -32,
    handR: 10,
    armL: 10,
    forearmL: 10,
    handL: -4,
  },
};

/**
 * Attaches GSAP ambient + state-specific sequences (breathing, blinking, waves, nods)
 * and cleans up cleanly on unmount or state change.
 */
export function runRajuAnimations(refs, state, reducedMotion) {
  if (!refs.root || reducedMotion) return () => {};

  const pose = STATE_POSES[state] ?? STATE_POSES.idle;
  const ctx = gsap.context(() => {
    // 1. Transition body, head, and arm joints smoothly
    gsap.to(refs.torso, {
      y: pose.bodyY,
      rotation: pose.bodyR,
      duration: 0.45,
      ease: "power2.out",
      transformOrigin: "200px 520px",
    });
    gsap.to(refs.head, {
      x: pose.headX,
      y: pose.headY,
      rotation: pose.headR,
      duration: 0.45,
      ease: "back.out(1.4)",
      transformOrigin: "0px 0px",
    });
    gsap.to(refs.armR, {
      rotation: pose.armR,
      duration: 0.48,
      ease: "back.out(1.3)",
      transformOrigin: "0px 0px",
    });
    gsap.to(refs.forearmR, {
      rotation: pose.forearmR,
      duration: 0.48,
      ease: "back.out(1.3)",
      transformOrigin: "0px 0px",
    });
    gsap.to(refs.handR, {
      rotation: pose.handR,
      duration: 0.42,
      ease: "power2.out",
      transformOrigin: "0px 0px",
    });
    gsap.to(refs.armL, {
      rotation: pose.armL,
      duration: 0.48,
      ease: "back.out(1.3)",
      transformOrigin: "0px 0px",
    });
    gsap.to(refs.forearmL, {
      rotation: pose.forearmL,
      duration: 0.48,
      ease: "back.out(1.3)",
      transformOrigin: "0px 0px",
    });
    gsap.to(refs.handL, {
      rotation: pose.handL,
      duration: 0.42,
      ease: "power2.out",
      transformOrigin: "0px 0px",
    });

    // 2. Subtle idle breathing on torso
    gsap.to(refs.breathe, {
      scaleY: 1.018,
      scaleX: 1.008,
      duration: 2.2,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      transformOrigin: "200px 520px",
    });

    // 3. Natural blinking loop on independent eyelids
    const blinkTl = gsap.timeline({ repeat: -1, repeatDelay: 2.8 });
    blinkTl
      .to([refs.eyelidL, refs.eyelidR], {
        scaleY: 1,
        duration: 0.08,
        ease: "power1.in",
        transformOrigin: "center top",
      })
      .to([refs.eyelidL, refs.eyelidR], {
        scaleY: 0,
        duration: 0.11,
        ease: "power1.out",
        transformOrigin: "center top",
      });

    // 4. State-specific expressive sequences
    if (state === "greeting" || state === "farewell") {
      gsap.to(refs.forearmR, {
        rotation: pose.forearmR + 24,
        duration: 0.32,
        repeat: 4,
        yoyo: true,
        ease: "sine.inOut",
        delay: 0.25,
      });
    } else if (state === "thinking") {
      gsap.to(refs.head, {
        rotation: pose.headR - 3,
        duration: 1.1,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    } else if (state === "recommending") {
      gsap.to(refs.handR, {
        rotation: pose.handR + 8,
        duration: 0.55,
        repeat: 2,
        yoyo: true,
        ease: "sine.inOut",
      });
    } else if (state === "excited" || state === "success") {
      gsap.to(refs.torso, {
        y: pose.bodyY - 6,
        duration: 0.35,
        repeat: 3,
        yoyo: true,
        ease: "sine.inOut",
      });
    } else if (state === "error") {
      gsap.to(refs.head, {
        x: -4,
        duration: 0.09,
        repeat: 5,
        yoyo: true,
        ease: "sine.inOut",
      });
    }
  }, refs.root);

  return () => ctx.revert();
}
