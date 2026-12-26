export type FilmFile =
  'x1.glb' | 'ground.png' | 'flow.bin' | `stills/${string}.webp` | `swatches/${string}.webp`

export function filmUrl(file: FilmFile): string {
  return `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}film/${file}`
}
