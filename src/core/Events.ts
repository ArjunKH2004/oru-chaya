type Handler = (payload?: any) => void;

/** Tiny global event bus so systems stay decoupled. */
class EventBus {
  private map = new Map<string, Set<Handler>>();
  on(ev: string, fn: Handler): () => void {
    if (!this.map.has(ev)) this.map.set(ev, new Set());
    this.map.get(ev)!.add(fn);
    return () => this.map.get(ev)?.delete(fn);
  }
  emit(ev: string, payload?: any) {
    this.map.get(ev)?.forEach((fn) => fn(payload));
  }
}
export const events = new EventBus();
