export function advanceTimer(durations: number[], index: number, remaining: number, delta: number) {
  let seconds = Math.max(0, Math.floor(delta)), consumed = 0;
  while (seconds > 0 && index < durations.length) {
    const take = Math.min(seconds, remaining); consumed += take; seconds -= take; remaining -= take;
    if (remaining <= 0) { index += 1; remaining = durations[index] || 0; }
  }
  return { index, remaining, consumed, done: index >= durations.length };
}
