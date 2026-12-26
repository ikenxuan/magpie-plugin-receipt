type Region = { left: number; top: number; right: number; bottom: number };
type Capture = {
  width: number;
  height: number;
  paper: number[];
  regions: Record<string, { bounds: Region; pixels: Uint8ClampedArray }>;
};
type PrintWindow = Window & {
  copiedPng?: Blob;
  printCaptures?: Map<string, Capture>;
};

export async function capturePrintPixels(key: string) {
  const state = window as PrintWindow;
  const receipt = document.querySelector<HTMLElement>("#receipt");
  if (!state.copiedPng || !receipt) throw new Error("No rendered receipt to compare");
  const image = await createImageBitmap(state.copiedPng);
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Cannot inspect the rendered receipt");
  context.drawImage(image, 0, 0);
  image.close();
  const bounds = receipt.getBoundingClientRect();
  const regions: Record<string, Region> = {};
  for (const [name, selector] of Object.entries({
    text: "#receipt-title-text",
    amount: ".total-cost",
    chart: ".trend-chart",
    barcode: "#barcode-svg",
    icon: ".receipt-stamp",
  })) {
    const element = receipt.querySelector(selector);
    if (!element) throw new Error(`Missing print region: ${name}`);
    const box = element.getBoundingClientRect();
    regions[name] = {
      left: Math.floor(((box.left - bounds.left) * canvas.width) / bounds.width),
      top: Math.floor(((box.top - bounds.top) * canvas.height) / bounds.height),
      right: Math.ceil(((box.right - bounds.left) * canvas.width) / bounds.width),
      bottom: Math.ceil(((box.bottom - bounds.top) * canvas.height) / bounds.height),
    };
  }
  regions.paper = { left: 8, top: 8, right: 40, bottom: 40 };
  state.printCaptures ??= new Map();
  state.printCaptures.set(key, {
    width: canvas.width,
    height: canvas.height,
    paper: (getComputedStyle(receipt).backgroundColor.match(/\d+(?:\.\d+)?/g) ?? [])
      .slice(0, 3)
      .map(Number),
    regions: Object.fromEntries(
      Object.entries(regions).map(([name, bounds]) => [
        name,
        {
          bounds,
          pixels: context.getImageData(
            bounds.left,
            bounds.top,
            bounds.right - bounds.left,
            bounds.bottom - bounds.top,
          ).data,
        },
      ]),
    ),
  });
  return { width: canvas.width, height: canvas.height };
}

export function comparePrintPixels(mode: string) {
  const captures = (window as PrintWindow).printCaptures;
  const plain = captures?.get(`${mode}-off`);
  const thermal = captures?.get(`${mode}-on`);
  if (!plain || !thermal) throw new Error(`Missing ${mode} captures`);
  captures!.delete(`${mode}-off`);
  captures!.delete(`${mode}-on`);
  return {
    sameSize: plain.width === thermal.width && plain.height === thermal.height,
    regions: Object.fromEntries(
      Object.entries(plain.regions).map(([name, { bounds, pixels }]) => {
        const printed = thermal.regions[name];
        let changed = 0;
        let sourceInk = 0;
        let retainedInk = 0;
        let unexpectedInk = 0;
        let opaque = true;
        for (let offset = 0; offset < pixels.length; offset += 4) {
          let originalDistance = 0;
          let printedDistance = 0;
          let difference = 0;
          for (let channel = 0; channel < 3; channel += 1) {
            originalDistance += (pixels[offset + channel] - plain.paper[channel]) ** 2;
            printedDistance += (printed.pixels[offset + channel] - plain.paper[channel]) ** 2;
            difference = Math.max(
              difference,
              Math.abs(pixels[offset + channel] - printed.pixels[offset + channel]),
            );
          }
          opaque &&= pixels[offset + 3] === 255 && printed.pixels[offset + 3] === 255;
          if (name === "paper") {
            if (difference > 0) changed += 1;
          } else if (originalDistance > 625) {
            sourceInk += 1;
            if (printedDistance > originalDistance * 0.49) retainedInk += 1;
            if (printedDistance < originalDistance && difference > 3) changed += 1;
            if (printedDistance > originalDistance * 1.05 + 64) unexpectedInk += 1;
          }
        }
        return [
          name,
          {
            sameBounds: JSON.stringify(bounds) === JSON.stringify(printed.bounds),
            changed,
            sourceInk,
            retainedInk,
            unexpectedInk,
            opaque,
          },
        ];
      }),
    ),
  };
}
