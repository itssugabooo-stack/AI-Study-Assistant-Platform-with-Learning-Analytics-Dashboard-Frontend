export const decimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })
export const sum = (days, field) => days.reduce((n, day) => n + day[field], 0)
