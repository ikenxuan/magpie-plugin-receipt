(async () => {
  const message = document.querySelector("#startup-message");
  try {
    if (!window.magpie) throw new Error("请在 Magpie 中安装并打开此页面插件。");
    await magpie.ready;
    const options = await magpie.options.get();
    const port = Number(options.servicePort) || 46137;
    const service = magpie.service || `http://127.0.0.1:${port}/`;
    const bridge = new URL("_magpie/bridge.js", location.href);
    const destination = new URL(service);
    destination.searchParams.set("bridge", bridge.href);
    location.replace(destination.href);
  } catch (error) {
    message.textContent = error.message || String(error);
  }
})();
