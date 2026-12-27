import { setTimeout as delay } from "node:timers/promises";
import { startReceiptServer } from "./server.ts";

// Magpie calls the named PageService export when it starts this page's
// local service. Keeping the server handle alive keeps the HTTP service
// available for as long as the plugin host is running.
export async function PageService(
  input: { directory: string },
  options: { servicePort?: number } = {},
): Promise<Record<string, never>> {
  for (;;) {
    try {
      await startReceiptServer({
        directory: input.directory,
        port: options.servicePort ?? 46137,
        gateway: { address: process.env.MAGPIE_ADDR, key: process.env.MAGPIE_KEY },
      });
      return {};
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EADDRINUSE")) throw error;
      await delay(200);
    }
  }
}
