// Real art from Dyl's cards.pdf (ref/cards). One webp per unique card, keyed by gear id.
// Cards the PDF does not contain have no entry — GearCard draws a placeholder for those.
const files = import.meta.glob('../assets/cards/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const GEAR_ART: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const id = path.split('/').pop()!.replace('.webp', '');
  if (id !== 'card-back') GEAR_ART[id] = url;
}
export const CARD_BACK_ART: string = Object.entries(files).find(([p]) => p.endsWith('/card-back.webp'))![1];
