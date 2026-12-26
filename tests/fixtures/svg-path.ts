export function sampleSvgPathFill(
  element: SVGPathElement,
  points: Record<string, readonly number[]>,
): Record<string, boolean> {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("Cannot create a canvas for SVG geometry checks");
  const geometry = new Path2D(element.getAttribute("d") || "");
  const fillRule = getComputedStyle(element).fillRule === "evenodd" ? "evenodd" : "nonzero";
  return Object.fromEntries(
    Object.entries(points).map(([name, point]) => {
      const [column, row] = point;
      return [name, context.isPointInPath(geometry, column, row, fillRule)];
    }),
  );
}
