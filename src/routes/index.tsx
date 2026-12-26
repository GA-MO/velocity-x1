import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { choiceSchema, DEFAULT_CHOICE } from '../features/configurator'
import { Film } from '../features/film'

export const Route = createFileRoute('/')({
  validateSearch: choiceSchema,
  search: { middlewares: [stripSearchParams(DEFAULT_CHOICE)] },
  component: FilmPage
})

function FilmPage() {
  const choice = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <main>
      <h1 className='sr-only'>Velocity X1, a fictional electric hypercar</h1>
      <Film
        choice={choice}
        onChoose={(patch) => {
          void navigate({
            search: (prev) => choiceSchema.parse({ ...prev, ...patch }),
            replace: true,
            resetScroll: false
          })
        }}
      />
    </main>
  )
}
