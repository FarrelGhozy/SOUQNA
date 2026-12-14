function timeStamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

export const logger = {
  info(message: string): void {
    console.log(`[${timeStamp()}] INFO ${message}`);
  },
  warn(message: string): void {
    console.warn(`[${timeStamp()}] WARN ${message}`);
  },
  error(message: string, err?: unknown): void {
    console.error(`[${timeStamp()}] ERROR ${message}`, err ?? '');
  },
  httpRequest(method: string, route: string, status: number, durationMs: number): void {
    console.log(`[${timeStamp()}] ${method} ${route} ${status} (${durationMs}ms)`);
  },
};
