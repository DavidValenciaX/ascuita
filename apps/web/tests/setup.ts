// jsdom has no canvas/WebGL and prints a "Not implemented" error whenever
// getContext is called. Behave like a browser without WebGL support instead.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
}
