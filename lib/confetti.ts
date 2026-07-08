"use client";

export async function launchConfetti() {
  const confetti = (await import("canvas-confetti")).default;

  confetti({
    particleCount: 80,
    spread: 58,
    startVelocity: 28,
    gravity: 1.05,
    scalar: 0.95,
    origin: { y: 0.72 },
    colors: ["#2563eb", "#14b8a6", "#f59e0b", "#ef4444"],
  });
}
