import { setTimeout } from "node:timers/promises";
import { t as startReceiptServer } from "./server-DWIKLjuH.mjs";
// src/index.ts
async function PageService(input, options = {}) {
	for (;;) try {
		await startReceiptServer({
			directory: input.directory,
			port: options.servicePort ?? 46137,
			gateway: {
				address: process.env.MAGPIE_ADDR,
				key: process.env.MAGPIE_KEY
			}
		});
		return {};
	} catch (error) {
		if (!(error instanceof Error && "code" in error && error.code === "EADDRINUSE")) throw error;
		await setTimeout(200);
	}
}
export { PageService };
