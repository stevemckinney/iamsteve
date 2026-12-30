import { RouterProvider } from 'react-aria-components'
import { Moved, useMove } from './moved'
import { goBack, navigate, useLocation } from './router'
import { parseRoute } from './routes'
import { NoteScreen } from './screens/note'
import { Notes } from './screens/notes'

declare module 'react-aria-components' {
  interface RouterConfig {
    routerOptions: { back?: boolean }
  }
}

export function App() {
  const { path, visit } = useLocation()
  const route = parseRoute(path)
  const move = useMove()
  if (move !== 'stay') return <Moved ready={move === 'go'} />
  return (
    <RouterProvider
      navigate={(href, options) => (options?.back ? goBack() : navigate(href))}
    >
      {route.name === 'note' ? (
        <NoteScreen key={visit} route={route} />
      ) : (
        <Notes kind={route.kind} />
      )}
    </RouterProvider>
  )
}
