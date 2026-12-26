export interface Room {
  aspect: number
  isBeside: boolean
  lift: number
}

const HEADER = 64
const CONTROLS = 330

export function measureRoom(width: number, height: number): Room {
  const aspect = width / height
  const isWide = width >= 1024
  if (!isWide && aspect > 1.2) return { aspect, isBeside: true, lift: 0 }
  return { aspect, isBeside: false, lift: isWide ? -0.2 : (HEADER - CONTROLS) / height }
}
