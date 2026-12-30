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
  if (/\/vendor\/three\.min\.js$/.test(url)) {
    // three.js makes every object's uuid from four Math.random() calls: the game's seeded stream. A game whose meshes,
    // materials and icons another game in the same process built already (module caches) drew fewer of them and got
    // another park than the same seed run alone (#210 item 11: hide.test part 10's seed 1, whole file against PART=10).
    // Here the uuids count on their own (node only; a page in the browser starts with empty caches every time).
    const r = await next(url, ctx), src = String(r.source);
    const re = /(function \w+\(\)\{let \w=)Math\.random\(\)(\*4294967295\|0,\w=)Math\.random\(\)(\*4294967295\|0,\w=)Math\.random\(\)(\*4294967295\|0,\w=)Math\.random\(\)(\*4294967295\|0)/;
    if (!re.test(src)) throw new Error('tools/sim/hooks.mjs: three.js\'s uuid maker not found (a new three.js?): node games would share its random stream');
    return { ...r, shortCircuit: true, source: 'let __uuidN=0;const __uuidR=()=>(__uuidN=(__uuidN+2654435769)>>>0)/4294967296;' + src.replace(re, '$1__uuidR()$2__uuidR()$3__uuidR()$4__uuidR()$5') };
  }
  return next(url, ctx);
}
