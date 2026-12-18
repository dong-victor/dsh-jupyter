/**
 * Host half of the dsh-better-sidebar Jupyter plugin: mounts the
 * session-scoped jupyter routes (/api/dsh-better-sidebar-jupyter/*) and the
 * kernel WebSocket upgrade, owning one Python bridge kernel per notebook
 * path. The kernel writes finished executions back into the .ipynb file even
 * while no editor is attached (background execution log).
 * @module dsh-better-sidebar-jupyter
 */

import type { IncomingMessage } from 'node:http'
import type { PluginConnection, PluginContext } from './host/context.ts'
import { NotebookFs } from './host/jupyter/notebook.ts'
import { KernelManager } from './host/jupyter/kernel.ts'
import { isTrustedApiRequest } from './host/fence.ts'
import { makeRoutes } from './host/routes.ts'

/** Plugin identity for cordis.yml rows / the bundle patch. */
export const name = 'dsh-better-sidebar-jupyter'

/** Services required before mounting: the webserver routes and the session
 *  store (authoritative cwd for the path gate).
 *
 *  `webRuntime` was removed in DSH 0.2.1; `connection` is resolved via child
 *  `inject(['connection.authentication'])` (DSH 0.2.3+ / 0.3.x) or lazily
 *  through `ctx.get('connection')` so an absent service degrades the fence
 *  instead of disabling the plugin. */
export const inject = ['webServer', 'sessions']

/** Plugin body: mount the fenced jupyter routes and the kernel lifecycle. */
export function apply(ctx: PluginContext): void {
  const admitted = (verdict: unknown): boolean =>
    !(verdict !== null && typeof verdict === 'object' && 'rejection' in verdict)
  let admit: ((req: IncomingMessage) => boolean) | undefined
  if (typeof ctx.inject === 'function') {
    try {
      ctx.inject(['connection.authentication'], (providerCtx) => {
        const connection = providerCtx.connection ?? (providerCtx.get?.('connection') as PluginConnection | undefined)
        const call = connection?.admit
        if (typeof call === 'function') {
          admit = (req) => admitted(call.call(connection, req))
        }
      })
    } catch {
      admit = undefined
    }
  }
  const fence = (req: IncomingMessage): boolean => {
    if (admit !== undefined) return admit(req)
    const connection = ctx.get?.('connection') as PluginConnection | undefined
    if (typeof connection?.requestRejection === 'function') {
      return connection.requestRejection(req) === undefined
    }
    if (Array.isArray(connection?.trustedHosts)) {
      return isTrustedApiRequest(req, connection.trustedHosts)
    }
    if (Array.isArray(ctx.webRuntime?.trustedHosts)) {
      return isTrustedApiRequest(req, ctx.webRuntime.trustedHosts)
    }
    return isTrustedApiRequest(req, [])
  }
  const fs = new NotebookFs()
  // Kernels persist finished executions into the notebook file in the
  // background (best-effort; the client's explicit save covers the rest).
  const kernels = new KernelManager((path, cellId, index, source, outputs, executionCount) =>
    fs.applyOutputs(path, cellId, index, source, outputs, executionCount).then(() => undefined),
  )

  ctx.effect(() => {
    const { routes, upgrade } = makeRoutes({ ctx, fs, kernels, fence })
    const disposers = routes.map(route => ctx.webServer.register(route))
    disposers.push(ctx.webServer.registerUpgrade(upgrade))
    return () => {
      for (const dispose of disposers) {
        try { dispose() } catch { /* already disposed */ }
      }
    }
  }, 'dsh-better-sidebar-jupyter: routes')

  ctx.effect(() => () => {
    kernels.dispose()
  }, 'dsh-better-sidebar-jupyter: teardown')
}
