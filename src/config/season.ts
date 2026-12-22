/**
 * Seasonal background: snow falls behind the page content in winter and stops by itself.
 * Months are 1 to 12. Set `enabled` to false to switch the snow off early.
 */
export const snow = {
  enabled: true,
  months: [12, 1, 2],
  /** Pages without snow (path after the language): order forms and the staff studio stay calm. */
  hiddenOn: ["checkout", "payment", "studio"],
};

/**
 * New Year extras: a Santa hat on the header logo and fireworks after an order. Both dates are included (month, day),
 * and the period may run over the end of the year. Set `enabled` to false to switch them off early.
 */
export const newYear = {
  enabled: true,
  from: [12, 1],
  to: [1, 14],
};
