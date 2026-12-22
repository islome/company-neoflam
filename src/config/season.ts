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
