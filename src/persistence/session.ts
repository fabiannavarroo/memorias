import type { Project } from "../domain/project.js";
import type { ProjectRepository } from "./repository.js";
export type SaveState = {
  status: "saved" | "saving" | "error";
  error?: unknown;
};
/** Una cola por documento. Solo la última transacción confirmada avanza la revisión. */
export class DocumentSession {
  current: Project;
  state: SaveState = { status: "saved" };
  private revision: number;
  private pending: Project | null = null;
  private running: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  constructor(
    initial: Project,
    private repo: ProjectRepository,
  ) {
    this.current = initial;
    this.revision = initial.revision;
  }
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit() {
    for (const listener of this.listeners) listener();
  }
  update(next: Project): void {
    this.current = { ...next, updatedAt: new Date().toISOString() };
    this.pending = this.current;
    if (this.state.status === "error" || this.running) {
      if (this.running && this.state.status === "saved")
        this.state = { status: "saving" };
      this.emit();
    } else this.start();
  }
  private start(): void {
    if (this.running) return;
    this.state = { status: "saving" };
    // Set the worker before notifying subscribers: a notification may enqueue another edit.
    this.running = Promise.resolve()
      .then(() => this.drain())
      .finally(() => {
        this.running = null;
        if (this.pending && this.state.status !== "error") this.start();
      });
    this.emit();
  }
  private async drain(): Promise<void> {
    try {
      while (this.pending) {
        const snapshot = this.pending;
        this.pending = null;
        const saved = await this.repo.save(snapshot, this.revision);
        this.revision = saved.revision;
        // Never replace a newer in-memory edit with the just-finished save.
        this.current = { ...this.current, revision: this.revision };
      }
      this.state = { status: "saved" };
    } catch (error) {
      this.pending = this.current;
      this.state = { status: "error", error };
    }
    this.emit();
  }
  async flush(): Promise<void> {
    do {
      if (this.running) await this.running;
      if (this.state.status === "error") throw this.state.error;
      if (this.pending && !this.running) this.start();
    } while (this.running || this.pending);
  }
  async retry(): Promise<void> {
    if (this.running) await this.running;
    this.start();
    await this.flush();
  }
}
