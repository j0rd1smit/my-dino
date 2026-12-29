// Node loader hook for the node harness (#184, notes/testing.md): src/three.js becomes three.js with a stub WebGLRenderer
// (node has no GPU). Everything else of the game loads as it is. Registered by tools/sim/register.mjs.
export async function load(url, ctx, next) {
  if (/\/src\/three\.js$/.test(url)) {
    const vendor = new URL('../vendor/three.min.js', url).href;
    return { format: 'module', shortCircuit: true, source: `export * from ${JSON.stringify(vendor)};
export class WebGLRenderer {
  constructor(o = {}) { this.domElement = o.canvas ?? { width: 300, height: 150, addEventListener() {}, style: {} }; this.shadowMap = {}; this.info = { render: {} }; this._pr = 1; }
  setPixelRatio(p) { this._pr = p; } getPixelRatio() { return this._pr; } setSize(w, h) { this.domElement.width = w; this.domElement.height = h; }
  render() { this.renders = (this.renders ?? 0) + 1; } setAnimationLoop(f) { this.loop = f; } setClearColor() {} setRenderTarget() {}
  getContext() { return { isContextLost: () => false, readPixels() {}, getExtension() { return null; } }; }
  compile() {} dispose() {} clear() {} readRenderTargetPixels() {}
  getDrawingBufferSize(v) { return v.set(this.domElement.width, this.domElement.height); } getSize(v) { return v.set(this.domElement.width, this.domElement.height); }
}` };
  }
  return next(url, ctx);
}
