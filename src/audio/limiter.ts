/** Sliding-window rate limit: at most `maxEvents` within any `windowMs`. */
export function createLimiter(maxEvents: number, windowMs: number, now: () => number = () => performance.now()) {
  let times: number[] = [];
  return {
    allow(): boolean {
      const t = now();
      times = times.filter((x) => t - x < windowMs);
      if (times.length >= maxEvents) return false;
      times = [...times, t];
      return true;
    },
  };
}
