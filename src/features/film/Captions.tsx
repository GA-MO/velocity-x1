import { cx } from '../../shared/lib/cx'
import { CUES } from './cues'
import { SCENES } from './scenes'
import { SHUT_LEFT } from './wipe'

export function Captions() {
  return SCENES.map((scene) => {
    const cues = CUES.filter((cue) => cue.scene === scene.id)
    if (cues.length === 0) return null
    return (
      <section key={scene.id} aria-label={scene.name}>
        {cues.map(({ id, title, number, body, hang }) => (
          <div
            key={id}
            data-caption={id}
            style={{ clipPath: SHUT_LEFT }}
            className='absolute bottom-24 left-gutter max-w-xl pr-gutter lg:bottom-28 short:bottom-14 short:max-w-60 short:pr-0'
          >
            {title && (
              <h2
                className={cx(
                  hang ? 'sr-only' : 'font-display text-row font-black uppercase italic'
                )}
              >
                {number && <span className='sr-only'>{number} </span>}
                {title.join(' ')}
              </h2>
            )}
            <p
              className={cx(
                'max-w-md text-xl leading-snug text-pretty text-fg lg:text-2xl 2xl:max-w-xl 2xl:text-3xl short:text-base',
                title && !hang && 'mt-3'
              )}
            >
              {body}
            </p>
          </div>
        ))}
      </section>
    )
  })
}
