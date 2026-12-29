/**
 * Finds page metadata that is outside `<head>` or that a page has two times.
 * @param html The HTML of one page.
 * @returns One line for each fault.
 */
export function headFaults(html: string): string[];

/**
 * Removes the second title of a 404 page.
 * @param html The HTML of one page.
 * @returns The page with one title.
 */
export function oneTitle(html: string): string;
