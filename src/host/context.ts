/**
 * Structural faces of the host services this plugin consumes. The plugin
 * resolves outside the DSH monorepo's single cordis instance, so the upstream
 * `declare module '@deepseek-ai/cordis'` augmentations do not reliably reach
 * this Context — the members below mirror the actual runtime shapes (the same
 * approach dsh-better-sidebar takes in its own context-types.ts). The real
 * `ctx` passed by the loader satisfies these structurally.
 * @module dsh-better-sidebar-jupyter/host/context
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'

/** A published session's header slice (authoritative cwd). */
export interface PluginSessionHeader {
  cwd?: string
}

/** The host session store face (`ctx.sessions.get(id)`). */
export interface PluginSessionStore {
  get(id: string): { header: PluginSessionHeader } | undefined
}

/** The connection face (`ctx.connection` — the /api gateway's owner). */
export interface PluginConnection {
  /** DSH 0.2.3+ / 0.3.x admission: returns `{ rejection }` when refused. */
  admit?(req: IncomingMessage): unknown
  /** Non-loopback authorities this deployment serves (may be absent). */
  trustedHosts?: readonly string[]
  /** Legacy gateway fence (removed in DSH 0.2.3): 403/401 when refused, undefined when admitted. */
  requestRejection?(req: IncomingMessage): number | undefined
}

/** Legacy web runtime face (removed in DSH 0.2.1; kept optional for older tests). */
export interface PluginWebRuntime {
  trustedHosts: readonly string[]
}

/** One named webserver route (mirror of @deepseek-ai/dsh-host-webserver WebRoute). */
export interface PluginWebRoute {
  kind: 'exact' | 'prefix'
  path: string
  /** Host admission policy; DSH 0.2.3+ defaults to `required`. */
  auth?: 'anonymous' | 'required' | 'deny' | ((request: never) => 'anonymous' | 'required' | 'deny')
  handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
}

/** One exact-path HTTP upgrade registration (mirror of WebUpgradeRoute). */
export interface PluginWebUpgradeRoute {
  path: string
  /** Host admission policy; DSH 0.2.3+ defaults to `required`. */
  auth?: 'anonymous' | 'required' | 'deny' | ((request: never) => 'anonymous' | 'required' | 'deny')
  handler: (req: IncomingMessage, socket: Duplex, head: Buffer) => void | Promise<void>
}

/** The webserver service face (`ctx.webServer.register` / `registerUpgrade`). */
export interface PluginWebServer {
  register(route: PluginWebRoute): () => void
  registerUpgrade(route: PluginWebUpgradeRoute): () => void
}

/** The host context face this plugin's host half reads. */
export interface PluginContext {
  webServer: PluginWebServer
  sessions: PluginSessionStore
  connection?: PluginConnection
  webRuntime?: PluginWebRuntime
  /** cordis' non-throwing service lookup. */
  get?(name: string): unknown
  /** Child-fiber injection for nested services like `connection.authentication`. */
  inject?(deps: readonly string[], callback: (ctx: PluginContext) => void): unknown
  /** Register a lifecycle callback (DSH-vendored cordis): runs at plugin
   *  activation; its returned cleanup runs at disposal. */
  effect(fn: () => void | (() => void), label?: string): void
}
