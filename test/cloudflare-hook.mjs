// `cloudflare:workers` is a runtime specifier: Node cannot load it, so a test
// that imports the Worker entry dies before its first assertion. This resolves
// that one specifier to a stub and leaves every other resolution alone.
//
// What it does not prove: that the entry loads in the Workers runtime. Nothing
// under `npm test` can prove that, and nothing here pretends to.
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') {
    return { url: new URL('./cloudflare-workers.mjs', import.meta.url).href, shortCircuit: true }
  }
  return next(specifier, context)
}
