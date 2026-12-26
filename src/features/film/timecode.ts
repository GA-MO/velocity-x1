export const pad = (value: number, size = 2): string =>
  String(Math.floor(value)).padStart(size, '0')

export const timecode = (seconds: number): string =>
  `${pad(seconds / 60)}:${pad(seconds % 60)}:${pad((seconds % 1) * 24)}`
