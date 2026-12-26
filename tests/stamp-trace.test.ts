import assert from "node:assert/strict";
import test from "node:test";
import { STAMP_GRID, traceStamp } from "../web/receipt/stamp-trace.ts";

type Pixel = readonly [number, number, number, number];
const CLEAR: Pixel = [0, 0, 0, 0];
const WHITE: Pixel = [255, 255, 255, 255];
const BLACK: Pixel = [0, 0, 0, 255];

function bitmap(width: number, height: number, color: (column: number, row: number) => Pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      data.set(color(column, row), (row * width + column) * 4);
    }
  }
  return { width, height, data };
}

function pixels(path: string) {
  const printed = new Set<string>();
  const runs = [...path.matchAll(/M(\d+) (\d+)H(\d+)v1H(\d+)Z/g)];
  assert.equal(runs.map(([run]) => run).join(""), path);
  for (const [, start, row, end, close] of runs) {
    assert.equal(start, close);
    for (let column = Number(start); column < Number(end); column++) {
      printed.add(`${column},${row}`);
    }
  }
  return printed;
}

test("transparent circular badges preserve opposite-color line art in both polarities", () => {
  const paths = [
    [WHITE, BLACK],
    [BLACK, WHITE],
    [
      [250, 247, 239, 255],
      [40, 76, 149, 255],
    ],
    [
      [32, 44, 67, 255],
      [255, 249, 238, 255],
    ],
  ].map(([background, foreground]) =>
    traceStamp(
      bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
        const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
        if (radius > 15) return CLEAR;
        return radius >= 7.5 && radius <= 10.5 ? (foreground as Pixel) : (background as Pixel);
      }),
    ),
  );
  assert.ok(paths[0]);
  for (const path of paths) {
    assert.equal(path, paths[0]);
    const printed = pixels(path);
    assert.ok(printed.has("24,16"));
    assert.ok(!printed.has("16,16"));
    assert.ok(!printed.has("3,16"));
    assert.ok(!printed.has("0,0"));
  }
});

test("transparent rounded badges remove their plate without filling an outlined symbol", () => {
  const paths = [
    [WHITE, BLACK],
    [BLACK, WHITE],
  ].map(([background, foreground]) =>
    traceStamp(
      bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
        const cornerColumn = Math.max(8 - (column + 0.5), 0, column + 0.5 - 24);
        const cornerRow = Math.max(8 - (row + 0.5), 0, row + 0.5 - 24);
        if (Math.hypot(cornerColumn, cornerRow) > 7) return CLEAR;
        const diamond = Math.abs(column + 0.5 - 16) + Math.abs(row + 0.5 - 16);
        return diamond >= 7 && diamond <= 11 ? foreground : background;
      }),
    ),
  );
  assert.ok(paths[0]);
  assert.equal(paths[0], paths[1]);
  const printed = pixels(paths[0]);
  assert.ok(printed.has("24,16"));
  assert.ok(!printed.has("16,16"));
  assert.ok(!printed.has("3,16"));
  assert.ok(!printed.has("0,0"));
});

test("opaque color backgrounds are removed by color contrast rather than brightness", () => {
  const paths = [
    [
      [255, 0, 0, 255],
      [0, 255, 0, 255],
    ],
    [
      [0, 255, 0, 255],
      [255, 0, 0, 255],
    ],
    [WHITE, BLACK],
    [BLACK, WHITE],
  ].map(([background, foreground]) =>
    traceStamp(
      bitmap(STAMP_GRID, STAMP_GRID, (column, row) =>
        Math.hypot(column + 0.5 - 16, row + 0.5 - 16) <= 10
          ? (foreground as Pixel)
          : (background as Pixel),
      ),
    ),
  );
  for (const path of paths) {
    assert.equal(path, paths[0]);
    const printed = pixels(path);
    assert.ok(printed.has("16,16"));
    assert.ok(printed.has("7,16"));
    assert.ok(!printed.has("1,1"));
  }
});

test("transparent monochrome logos retain their contours, thin strokes and holes", () => {
  const paths = [WHITE, BLACK, [0, 80, 255, 255] as Pixel].map((foreground) =>
    traceStamp(
      bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
        const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
        const ring = radius >= 7.5 && radius <= 8.5;
        const stroke = column === 16 && row >= 2 && row <= 5;
        return ring || stroke ? foreground : CLEAR;
      }),
    ),
  );
  assert.ok(paths[0]);
  for (const path of paths) {
    assert.equal(path, paths[0]);
    const printed = pixels(path);
    assert.ok(printed.has("23,16"));
    assert.ok(printed.has("16,2"));
    assert.ok(!printed.has("16,16"));
    assert.ok(!printed.has("3,16"));
  }
});

test("solid squares on transparent canvases are not rejected by their bounding-box area", () => {
  const path = traceStamp(
    bitmap(STAMP_GRID, STAMP_GRID, (column, row) =>
      column >= 1 && column < 31 && row >= 1 && row < 31 ? BLACK : CLEAR,
    ),
  );
  const printed = pixels(path);
  assert.equal(printed.size, 900);
  assert.ok(printed.has("1,1"));
  assert.ok(printed.has("30,30"));
  assert.ok(!printed.has("0,0"));
  const nearlyFull = pixels(
    traceStamp(
      bitmap(STAMP_GRID, STAMP_GRID, (column, row) =>
        (column === 0 || column === 31) && (row === 0 || row === 31) ? CLEAR : BLACK,
      ),
    ),
  );
  assert.equal(nearlyFull.size, 1020);
});

test("small monochrome and opaque-background images keep even a single foreground pixel", () => {
  const transparent = traceStamp(
    bitmap(3, 3, (column, row) => (column === 1 && row === 1 ? WHITE : CLEAR)),
  );
  const opaque = traceStamp(
    bitmap(3, 3, (column, row) => (column === 1 && row === 1 ? BLACK : WHITE)),
  );
  assert.equal(transparent, "M15 15H16v1H15Z");
  assert.equal(opaque, transparent);
  assert.equal(
    traceStamp(bitmap(1, 2, (_column, row) => (row === 0 ? BLACK : CLEAR))),
    "M15 15H16v1H15Z",
  );
});

test("antialiasing and invisible RGB values do not create a solid background", () => {
  const path = traceStamp(
    bitmap(5, 5, (column, row) => {
      if (column === 2 && row === 2) return BLACK;
      if (column === 2 && row === 1) return [0, 0, 0, 200];
      if (column === 2 && row === 0) return [0, 0, 0, 60];
      return [255, 255, 255, 0];
    }),
  );
  assert.deepEqual([...pixels(path)], ["15,14", "15,15"]);
});

test("transparent and opaque affine gradient plates preserve multicolor outlined symbols", () => {
  for (const shape of ["circle", "rounded", "opaque"]) {
    const silhouette = bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
      const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
      return radius >= 7.5 && radius <= 9.5 ? WHITE : CLEAR;
    });
    const expected = traceStamp(silhouette);
    for (const inverted of [false, true]) {
      const sample = bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
        const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
        const cornerColumn = Math.max(8 - (column + 0.5), 0, column + 0.5 - 24);
        const cornerRow = Math.max(8 - (row + 0.5), 0, row + 0.5 - 24);
        if (
          (shape === "circle" && radius > 15) ||
          (shape === "rounded" && Math.hypot(cornerColumn, cornerRow) > 7)
        )
          return CLEAR;
        const channels =
          radius >= 7.5 && radius <= 9.5
            ? row < 16
              ? [255, 250, 249]
              : [255, 210, 88]
            : [20 + column * 4, 40 + row * 2, 155 - column];
        const [red, green, blue] = inverted ? channels.map((channel) => 255 - channel) : channels;
        return [red, green, blue, 255];
      });
      assert.equal(traceStamp(sample), expected, `${shape} gradient ${inverted}`);
    }
  }
});

test("true transparent holes preserve the complete radial gradient logo geometry", () => {
  const expected = traceStamp(
    bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
      const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
      return radius >= 4 && radius <= 15 ? WHITE : CLEAR;
    }),
  );
  for (const inverted of [false, true]) {
    const sample = bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
      const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
      if (radius < 4 || radius > 15) return CLEAR;
      const channels = [25 + radius * 12, 100, 190];
      const [red, green, blue] = inverted ? channels.map((channel) => 255 - channel) : channels;
      return [red, green, blue, 255];
    });
    assert.equal(traceStamp(sample), expected);
    const printed = pixels(traceStamp(sample));
    assert.ok(printed.has("2,16"));
    assert.ok(!printed.has("16,16"));
  }
  const twoTone = bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
    const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
    if (radius < 4 || radius > 15) return CLEAR;
    return radius < 10 ? BLACK : WHITE;
  });
  assert.equal(traceStamp(twoTone), expected);
});

test("smooth gradient logos without high-contrast linework keep their original silhouette", () => {
  const expected = traceStamp(
    bitmap(STAMP_GRID, STAMP_GRID, (column, row) =>
      Math.hypot(column + 0.5 - 16, row + 0.5 - 16) <= 15 ? WHITE : CLEAR,
    ),
  );
  const sample = bitmap(STAMP_GRID, STAMP_GRID, (column, row) => {
    const radius = Math.hypot(column + 0.5 - 16, row + 0.5 - 16);
    return radius <= 15 ? [25 + radius * 12, 100, 190, 255] : CLEAR;
  });
  assert.equal(traceStamp(sample), expected);
  assert.equal(
    traceStamp(
      bitmap(STAMP_GRID, STAMP_GRID, (column, row) => [
        20 + column * 4,
        40 + row * 2,
        155 - column,
        255,
      ]),
    ),
    "",
  );
});

test("empty, indecipherable and malformed image data returns an empty fallback path", () => {
  assert.equal(traceStamp(bitmap(32, 32, () => CLEAR)), "");
  assert.equal(traceStamp(bitmap(32, 32, () => WHITE)), "");
  assert.equal(traceStamp(bitmap(1, 1, () => BLACK)), "");
  assert.equal(traceStamp({ width: 0, height: 0, data: new Uint8ClampedArray() }), "");
  assert.equal(traceStamp({ width: -1, height: 2, data: new Uint8ClampedArray(8) }), "");
  assert.equal(traceStamp({ width: 1.5, height: 2, data: new Uint8ClampedArray(12) }), "");
  assert.equal(traceStamp({ width: 2, height: 2, data: new Uint8ClampedArray(4) }), "");
  assert.equal(traceStamp(bitmap(STAMP_GRID + 1, 1, () => BLACK)), "");
});
