export async function copyReceipt(
  png: Promise<Blob>,
  bridgeCopy?: (blob: Blob) => Promise<boolean>,
): Promise<Blob | null> {
  if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      return null;
    } catch {}
  }

  const image = await png;
  if (bridgeCopy) {
    try {
      if (await bridgeCopy(image)) return null;
    } catch {}
  }

  return image;
}
