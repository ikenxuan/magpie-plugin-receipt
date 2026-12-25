type MagpieOptions = {
  get: () => Promise<{ servicePort?: number }>;
};

type MagpieBridge = {
  ready: Promise<unknown>;
  options: MagpieOptions;
  service?: string;
};

const message = document.querySelector<HTMLElement>("#startup-message");

async function launchPage(): Promise<void> {
  try {
    const magpie = (window as unknown as { magpie?: MagpieBridge }).magpie;
    if (!magpie) throw new Error("请在 Magpie 中安装并打开此页面插件。");
    await magpie.ready;
    const options = await magpie.options.get();
    const port = Number(options.servicePort) || 46137;
    const service = magpie.service || `http://127.0.0.1:${port}/`;
    const bridge = new URL("_magpie/bridge.js", location.href);
    const destination = new URL(service);
    destination.searchParams.set("bridge", bridge.href);
    location.replace(destination.href);
  } catch (error) {
    if (message) message.textContent = error instanceof Error ? error.message : String(error);
  }
}

void launchPage();
