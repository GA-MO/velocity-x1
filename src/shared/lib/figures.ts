export const SPRINT_SECONDS = 2.1
export const HORSEPOWER = 1200
export const RANGE_KM = 680
export const BATTERY_KWH = 138

export const SPRINT_SPEED = 100 / 3.6
const KILOWATTS = HORSEPOWER * 0.7457
export const MINUTES_FLAT_OUT = (BATTERY_KWH / KILOWATTS) * 60
export const SPRINT_METRES = (SPRINT_SPEED * SPRINT_SECONDS) / 2

export const thousands = (value: number): string => String(value).replace(/(\d)(\d{3})$/, '$1,$2')
