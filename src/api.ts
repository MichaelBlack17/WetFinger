export const models = ['ecmwf_ifs025','gfs_global','icon_global'] as const
export const fields = ['wind_speed_10m','wind_direction_10m','temperature_2m','wind_gusts_10m','is_day'] as const
export const spots = {
  dahab: [28.476, 34.506],
  lake: [56.76, 38.8]
} as const
export type Spot = keyof typeof spots
export type Cell = 'nearest' | 'sea'
export function forecastUrl(spot: Spot | readonly [number,number], cell: Cell) {
  const [lat, lon] = typeof spot === 'string' ? spots[spot] : spot
  const params = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), cell_selection: cell,
    hourly: fields.join(','), models: models.join(','), wind_speed_unit: 'ms',
    temperature_unit: 'celsius', timezone: 'auto', timeformat: 'unixtime', past_days: '1', forecast_days: '8'
  })
  return 'https://api.open-meteo.com/v1/forecast?' + params
}
export function language(saved: string | null, browser: string): 'ru' | 'en' {
  return saved === 'ru' || saved === 'en' ? saved : /^ru(-|$)/i.test(browser) ? 'ru' : 'en'
}
