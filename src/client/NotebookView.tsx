/**
 * Standalone .ipynb viewer: a full notebook editor (run / save / syntax
 * highlighting) rendered inline in DSH's native right sidebar tab.
 * @module dsh-jupyter/client/NotebookView
 */

import { useMemo } from 'react'
import { JupyterApi, type SessionScope } from './jupyter/api.ts'
import { EditorView } from './jupyter/panel/EditorView.tsx'

export interface NotebookViewProps {
  scope: SessionScope
  path: string
}

export function NotebookView(props: NotebookViewProps): React.ReactNode {
  const { scope, path } = props
  const api = useMemo(
    () => new JupyterApi(scope),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope.sessionId, scope.cwd],
  )
  return (
    <div className="dsh-bs-jp" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <EditorView path={path} api={api} />
    </div>
  )
}
