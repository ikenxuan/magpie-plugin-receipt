async function copyImageDocument(png: Blob): Promise<boolean> {
  const previous = document.activeElement;
  const frame = document.createElement("iframe");
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  frame.className = "pointer-events-none fixed top-0 left-0 size-px border-0 opacity-0";
  const url = URL.createObjectURL(png);
  let timer: number | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      timer = window.setTimeout(reject, 5000);
      frame.onload = () => resolve();
      frame.onerror = reject;
      frame.src = url;
      document.body.append(frame);
    });
    const imageDocument = frame.contentDocument;
    const image = imageDocument?.images[0];
    if (imageDocument?.contentType !== "image/png" || !image?.naturalWidth) return false;
    await image.decode();
    frame.contentWindow?.focus();
    const copied = imageDocument.execCommand("copy");
    if (copied) await new Promise<void>((resolve) => window.setTimeout(resolve, 200));
    return copied;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
    frame.remove();
    URL.revokeObjectURL(url);
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
  }
}

export async function copyReceipt(png: Promise<Blob>, bridgeCopy?: (blob: Blob) => Promise<boolean>): Promise<Blob | null> {
  if (bridgeCopy) {
    const image = await png;
    try {
      if (await bridgeCopy(image)) return null;
    } catch {}
    png = Promise.resolve(image);
  }
  if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      return null;
    } catch {
      return png;
    }
  }
  const image = await png;
  return await copyImageDocument(image) ? null : image;
}
