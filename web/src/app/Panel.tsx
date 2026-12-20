import { createContext, useContext, type PropsWithChildren } from 'react'
export const StorageWarning = createContext(false)

export function Panel({children}: PropsWithChildren) {
  const warning = useContext(StorageWarning)
  return <aside className="panel">
    {warning && <p role="status" className="warning">Storage is unavailable. Reloading can lose progress.</p>}
    {children}
  </aside>
}
