export const STAMP_GRID = 32;

type StampBitmap = Pick<ImageData, "width" | "height" | "data">;

const ALPHA_THRESHOLD = 128;
const EDGE_COLOR_TOLERANCE = 24;
const FOREGROUND_CONTRAST = 48;

function colorDistance(data: StampBitmap["data"], pixel: number, reference: number): number {
  return Math.max(
    Math.abs(data[pixel * 4] - data[reference * 4]),
    Math.abs(data[pixel * 4 + 1] - data[reference * 4 + 1]),
    Math.abs(data[pixel * 4 + 2] - data[reference * 4 + 2]),
  );
}

function neighbors(pixel: number, width: number, count: number): number[] {
  const adjacent: number[] = [];
  if (pixel % width > 0) adjacent.push(pixel - 1);
  if (pixel % width < width - 1) adjacent.push(pixel + 1);
  if (pixel >= width) adjacent.push(pixel - width);
  if (pixel + width < count) adjacent.push(pixel + width);
  return adjacent;
}

function hasTransparentHole({ width, height }: StampBitmap, opaque: Uint8Array): boolean {
  const exterior = new Uint8Array(opaque.length);
  const queue: number[] = [];
  for (let pixel = 0; pixel < opaque.length; pixel++) {
    const column = pixel % width;
    const row = Math.floor(pixel / width);
    if (!opaque[pixel] && (!column || !row || column === width - 1 || row === height - 1)) {
      exterior[pixel] = 1;
      queue.push(pixel);
    }
  }
  for (let index = 0; index < queue.length; index++) {
    const pixel = queue[index];
    for (const neighbor of neighbors(pixel, width, opaque.length)) {
      if (opaque[neighbor] || exterior[neighbor]) continue;
      exterior[neighbor] = 1;
      queue.push(neighbor);
    }
  }
  return opaque.some((ink, pixel) => !ink && !exterior[pixel]);
}

function gradientDistance({ width, data }: StampBitmap, edges: number[]) {
  const centerColumn = edges.reduce((sum, pixel) => sum + (pixel % width), 0) / edges.length;
  const centerRow = edges.reduce((sum, pixel) => sum + Math.floor(pixel / width), 0) / edges.length;
  const offsets = edges.map((pixel) => ({
    pixel,
    column: (pixel % width) - centerColumn,
    row: Math.floor(pixel / width) - centerRow,
  }));
  const horizontal = offsets.reduce((sum, point) => sum + point.column ** 2, 0);
  const vertical = offsets.reduce((sum, point) => sum + point.row ** 2, 0);
  const covariance = offsets.reduce((sum, point) => sum + point.column * point.row, 0);
  const determinant = horizontal * vertical - covariance ** 2;
  if (determinant <= 0) return undefined;
  const channels = [0, 1, 2].map((channel) => {
    const mean = edges.reduce((sum, pixel) => sum + data[pixel * 4 + channel], 0) / edges.length;
    const horizontalColor = offsets.reduce(
      (sum, point) => sum + point.column * data[point.pixel * 4 + channel],
      0,
    );
    const verticalColor = offsets.reduce(
      (sum, point) => sum + point.row * data[point.pixel * 4 + channel],
      0,
    );
    return [
      mean,
      (horizontalColor * vertical - verticalColor * covariance) / determinant,
      (verticalColor * horizontal - horizontalColor * covariance) / determinant,
    ];
  });
  const distance = (pixel: number) =>
    Math.max(
      ...channels.map(([mean, column, row], channel) =>
        Math.abs(
          data[pixel * 4 + channel] -
            mean -
            column * ((pixel % width) - centerColumn) -
            row * (Math.floor(pixel / width) - centerRow),
        ),
      ),
    );
  return edges.every((pixel) => distance(pixel) <= EDGE_COLOR_TOLERANCE) ? distance : undefined;
}

function backgroundDistance(bitmap: StampBitmap, opaque: Uint8Array) {
  const { width, height, data } = bitmap;
  const edges = new Set<number>();
  for (let row = 0; row < height; row++) {
    let first = -1;
    let last = -1;
    for (let column = 0; column < width; column++) {
      const pixel = row * width + column;
      if (!opaque[pixel]) continue;
      if (first < 0) first = pixel;
      last = pixel;
    }
    if (first >= 0) edges.add(first).add(last);
  }
  for (let column = 0; column < width; column++) {
    let first = -1;
    let last = -1;
    for (let row = 0; row < height; row++) {
      const pixel = row * width + column;
      if (!opaque[pixel]) continue;
      if (first < 0) first = pixel;
      last = pixel;
    }
    if (first >= 0) edges.add(first).add(last);
  }
  const gradient = gradientDistance(bitmap, [...edges]);
  if (gradient) return gradient;
  let background: number | undefined;
  let votes = 0;
  for (const candidate of edges) {
    let matches = 0;
    for (const pixel of edges) {
      if (colorDistance(data, pixel, candidate) <= EDGE_COLOR_TOLERANCE) matches++;
    }
    if (matches > votes) {
      background = candidate;
      votes = matches;
    }
  }
  const reference = background;
  return reference !== undefined && votes >= edges.size * 0.75
    ? (pixel: number) => colorDistance(data, pixel, reference)
    : undefined;
}

export function traceStamp({ width, height, data }: StampBitmap): string {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > STAMP_GRID ||
    height > STAMP_GRID ||
    data?.length !== width * height * 4
  )
    return "";

  const opaque = new Uint8Array(width * height);
  let area = 0;
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const pixel = row * width + column;
      if (data[pixel * 4 + 3] < ALPHA_THRESHOLD) continue;
      opaque[pixel] = 1;
      area++;
      left = Math.min(left, column);
      right = Math.max(right, column);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row);
    }
  }
  if (!area) return "";

  const transparent = area < width * height;
  const plateCoverage = area / ((right - left + 1) * (bottom - top + 1));
  const bitmap = { width, height, data };
  const background =
    transparent && (plateCoverage < 0.7 || hasTransparentHole(bitmap, opaque))
      ? undefined
      : backgroundDistance(bitmap, opaque);
  const foreground =
    background === undefined
      ? undefined
      : opaque.map((ink, pixel) => (ink && background(pixel) >= FOREGROUND_CONTRAST ? 1 : 0));
  const foregroundEdge = foreground?.some(
    (ink, pixel) =>
      ink &&
      neighbors(pixel, width, opaque.length).some(
        (neighbor) =>
          opaque[neighbor] && colorDistance(data, pixel, neighbor) >= FOREGROUND_CONTRAST / 2,
      ),
  );
  const ink = foregroundEdge ? foreground : transparent ? opaque : undefined;
  if (!ink) return "";

  const offsetLeft = Math.floor((STAMP_GRID - width) / 2);
  const offsetTop = Math.floor((STAMP_GRID - height) / 2);
  let path = "";
  for (let row = 0; row < height; row++) {
    let start = -1;
    for (let column = 0; column <= width; column++) {
      const printed = column < width && ink[row * width + column];
      if (printed && start < 0) start = column;
      if (!printed && start >= 0) {
        path += `M${start + offsetLeft} ${row + offsetTop}H${column + offsetLeft}v1H${start + offsetLeft}Z`;
        start = -1;
      }
    }
  }
  return path;
}
