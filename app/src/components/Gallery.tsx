import { GEAR } from '../rules/gear';
import { GEAR_ART } from '../rules/gearArt';
import { GearCard, GearBack } from './GearCard';

// Hidden QA page: add ?cards to the URL to see every Gear card as the sim draws it.
export function Gallery() {
  const missing = GEAR.filter(g => !GEAR_ART[g.id]).map(g => g.name);
  return <div className="gallery">
    <h2>Gear deck — {GEAR.length} cards, {GEAR.reduce((n, g) => n + g.count, 0)} in the deck · art for {GEAR.length - missing.length}, missing: {missing.join(', ') || 'none'}</h2>
    <div className="gallery-grid">
      {GEAR.map(g => <div key={g.id} className="gallery-item"><GearCard d={g} /></div>)}
      <div className="gallery-item"><GearBack /></div>
    </div>
  </div>;
}
