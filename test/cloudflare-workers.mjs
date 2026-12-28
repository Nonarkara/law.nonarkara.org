// The one thing the Worker entry takes from the Workers runtime. Nothing under
// test constructs a Durable Object — the request path only reads env.BUDGET —
// so this stands in for the base class and nothing else.
export class DurableObject {
  constructor(ctx, env) { this.ctx = ctx; this.env = env }
}
