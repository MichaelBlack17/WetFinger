export const models = ['ecmwf_ifs025','gfs_global','icon_global'] as const
export const fields = ['wind_speed_10m','wind_direction_10m','temperature_2m'] as const
export const spots = {
  dahab: [28.476, 34.506],
  lake: [56.76, 38.8]
} as const
export type Spot = keyof typeof spots
export type Cell = 'nearest' | 'sea'
export function forecastUrl(spot: Spot, cell: Cell) {
  const [lat, lon] = spots[spot]
  const params = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), cell_selection: cell,
    hourly: fields.join(','), models: models.join(','), wind_speed_unit: 'ms',
    temperature_unit: 'celsius', timezone: 'auto', timeformat: 'unixtime', forecast_days: '7'
  })
  return 'https://api.open-meteo.com/v1/forecast?' + params
}
export function language(saved: string | null, browser: string): 'ru' | 'en' {
  return saved === 'ru' || saved === 'en' ? saved : /^ru(-|$)/i.test(browser) ? 'ru' : 'en'
}
