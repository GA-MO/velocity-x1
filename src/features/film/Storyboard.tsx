import { DISCLAIMER } from '../../shared/lib/disclaimer'
import { filmUrl } from '../../shared/lib/filmUrl'
import { CUES } from './cues'
import { SCENES, type SceneId } from './scenes'

interface Panel {
  image: string
  scene: SceneId
  alt: string
  cue?: string
}

const PANELS: Panel[] = [
  { image: 'title', scene: 'opening', alt: 'The X1 head on, its name on the wall behind it' },
  {
    image: 'side',
    scene: 'exterior',
    cue: 'roof',
    alt: 'The X1 from the side, its length on the floor'
  },
  { image: 'tail', scene: 'exterior', cue: 'tail', alt: 'The tail, four red blades in an X' },
  { image: 'air', scene: 'aero', cue: 'sits', alt: 'Lines of air wrapping the body' },
  { image: 'flap', scene: 'aero', cue: 'flap', alt: 'The rear flap standing up in the air' },
  {
    image: 'motors',
    scene: 'powertrain',
    cue: 'motors',
    alt: 'The body turned to glass over four lit motors'
  },
  {
    image: 'coils',
    scene: 'powertrain',
    cue: 'flat',
    alt: 'One motor pulled apart along its shaft in a white studio'
  },
  { image: 'inside', scene: 'battery', cue: 'battery', alt: 'The seat between the cells' },
  { image: 'cells', scene: 'battery', cue: 'cells', alt: 'Glowing layers of battery cells' },
  { image: 'seat', scene: 'cockpit', cue: 'seat', alt: 'The open canopy over one central seat' },
  { image: 'speed', scene: 'performance', cue: 'sprint', alt: 'The X1 leaving down a lit tunnel' },
  {
    image: 'power',
    scene: 'performance',
    cue: 'power',
    alt: 'The number 1,200 standing behind the X1'
  },
  {
    image: 'range',
    scene: 'performance',
    cue: 'range',
    alt: 'The number 680 over a salt flat at dusk'
  }
]

export function Storyboard() {
  return (
    <div className='px-gutter pt-24 pb-16 lg:pt-32'>
      <p className='font-display text-headline font-black uppercase italic'>Velocity X1</p>
      <output className='mt-6 block max-w-md text-lg leading-snug text-pretty text-fg-muted'>
        The film is drawn live and needs WebGL 2. Turn on hardware acceleration in the browser
        settings to watch it move. Until then, here is the storyboard.
      </output>
      <ol className='mt-16 flex flex-col gap-12 lg:mt-24 lg:gap-20'>
        {PANELS.map(({ image, scene, alt, cue }) => {
          const caption = CUES.find(({ id }) => id === cue)
          return (
            <li key={image} className='grid gap-5 lg:grid-cols-4 lg:items-end lg:gap-10'>
              <img
                src={filmUrl(`stills/${image}.webp`)}
                alt={alt}
                width='1600'
                height='900'
                loading='lazy'
                className='w-full bg-surface lg:order-last lg:col-span-3'
              />
              <div>
                <p className='text-sm text-fg-muted'>
                  {SCENES.find(({ id }) => id === scene)?.name}
                </p>
                {caption?.title && (
                  <h2 className='mt-3 font-display text-row font-black text-balance uppercase italic'>
                    {[caption.number, ...caption.title].join(' ')}
                  </h2>
                )}
                {caption && (
                  <p className='mt-3 text-lg leading-snug text-pretty text-fg-muted'>
                    {caption.body}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <p className='mt-16 max-w-md text-base leading-snug text-fg-muted lg:mt-24'>{DISCLAIMER}</p>
    </div>
  )
}
