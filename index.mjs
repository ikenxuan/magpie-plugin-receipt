import { setTimeout as delay } from "node:timers/promises";
import { startReceiptServer } from "./server.mjs";

// Magpie calls the named PageService export when it starts this page's
// local service. Keeping the server handle alive keeps the HTTP service
// available for as long as the plugin host is running.
export async function PageService(input, options = {}) {
  for (;;) {
    try {
      await startReceiptServer({
        directory: input.directory,
        port: options.servicePort ?? 46137,
      });
      return {};
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
      await delay(200);
    }
  }
}
