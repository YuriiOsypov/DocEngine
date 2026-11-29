/** Rejects work past the cap. Slots are not queued, so request bodies are not buffered. */
export function createRenderGate(maxConcurrency: number) {
  let active = 0;
  return {
    tryAcquire(): boolean {
      if (active >= maxConcurrency) return false;
      active += 1;
      return true;
    },
    release(): void {
      active = Math.max(0, active - 1);
    },
  };
}

export type RenderGate = ReturnType<typeof createRenderGate>;
