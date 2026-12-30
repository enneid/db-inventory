// null, not NaN, for an empty or unfinished number ("-")
export const numberOf = (input: HTMLInputElement) => Number.isNaN(input.valueAsNumber) ? null : input.valueAsNumber
