/**
 * Client half of @dong-victor/dsh-jupyter (standalone DSH plugin):
 * registers an `extension`-priority right-sidebar resource tab type matching
 * `*.ipynb` directly via `ctx.sidebarRightTabs` + `sidebar.right.pane.tab`
 * (outranks the shipped fallback text previewer, with zero dependency on
 * dsh-better-sidebar).
 * @module dsh-jupyter/client
 */

import { createElement, type ReactNode } from 'react'
import { PANEL_CSS } from './jupyter/panel/styles.ts'
import { NotebookView } from './NotebookView.tsx'
import { startKernelDotPoller } from './explorerDot.ts'
import { basenameOf, parseFileAddress } from './fileAddress.ts'

const PLUGIN_ID = '@dong-victor/dsh-jupyter'
const STYLE_ID = 'dsh-jupyter-styles'

interface SidebarRightTabInfo {
  readonly tab: {
    readonly id: string
    readonly navigation: {
      readonly address: string
    }
  }
}

interface JupyterClientContext {
  effect(fn: () => void | (() => void), label?: string): void
  sessions?: unknown
  slots: {
    inject(slotName: string, factory: () => () => void): () => void
    register(descriptor: Record<string, unknown>, component: unknown): () => void
  }
  sidebarRightTabs: {
    register(definition: {
      readonly id: string
      readonly kind: string
      readonly keepMounted?: boolean
      readonly patterns?: readonly string[]
      readonly priority?: 'extension' | 'builtin' | 'fallback'
      readonly canOpen?: (address: string) => boolean
      readonly title: (address: string) => string
    }): () => void
  }
}

/** Services required before mounting. */
export const inject = ['slots', 'sidebarRightTabs']

function JupyterTabBody(props: {
  sessionId: string
  useTabInfo?: () => SidebarRightTabInfo
}): ReactNode {
  const address = props.useTabInfo?.().tab.navigation.address ?? ''
  const parsed = parseFileAddress(address)
  if (parsed === undefined) {
    return createElement(
      'div',
      { style: { padding: '16px', opacity: 0.7, fontSize: '13px' } },
      `无法解析 Notebook 路径：${address}`,
    )
  }
  const targetSessionId = parsed.scope === 'session' ? parsed.sessionId : props.sessionId
  return createElement(NotebookView, {
    scope: { sessionId: targetSessionId },
    path: parsed.path,
  })
}

/** Plugin body. */
export function apply(ctx: JupyterClientContext): void {
  // 1. Notebook editor styles: one <style data-plugin> tag.
  ctx.effect(() => {
    document.getElementById(STYLE_ID)?.remove()
    const tag = document.createElement('style')
    tag.id = STYLE_ID
    tag.setAttribute('data-plugin', PLUGIN_ID)
    tag.textContent = PANEL_CSS
    document.head.appendChild(tag)
    return () => { document.getElementById(STYLE_ID)?.remove() }
  }, 'dsh-jupyter: styles')

  // 2. Claim *.ipynb session file addresses in DSH's native right sidebar.
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: PLUGIN_ID,
    kind: 'jupyter',
    keepMounted: true,
    patterns: ['*.ipynb'],
    priority: 'extension',
    canOpen: (address: string) => {
      const parsed = parseFileAddress(address)
      return parsed?.scope === 'session' && parsed.path.toLowerCase().endsWith('.ipynb')
    },
    title: basenameOf,
  }), 'dsh-jupyter: tab type')

  // 3. Render NotebookView in `sidebar.right.pane.tab`.
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab',
    key: PLUGIN_ID,
    inject: (sessionId: string) => ({ sessionId }),
  }, JupyterTabBody)), 'dsh-jupyter: ipynb viewer')

  // 4. Optional explorer running-kernel dot poller (no-ops cleanly if absent).
  ctx.effect(() => startKernelDotPoller(ctx), 'dsh-jupyter: explorer kernel dots')
}
