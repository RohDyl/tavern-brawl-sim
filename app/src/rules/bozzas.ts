// Big Bozza cards — text from BBRefCard.html / FullRules §11 (v9.2).
export type Archetype = 'Bruiser' | 'Barfly' | 'Mob Boss' | 'Grifter';
export const ARCH_ICON: Record<Archetype, string> = { Bruiser: '👊', Barfly: '🍺', 'Mob Boss': '🤜', Grifter: '🃏' };
export interface Ability { name: string; text: string; }
export interface BozzaDef {
  id: string; name: string; arch: Archetype; skill: number; blood: number; speed: number; atk: number; def: number; defCover: number;
  passive: Ability; active: Ability; da: Ability & { cost: string; costBloodied: string; reaction?: boolean };
  sig: Ability & { timing: string };
}
const B = (d: BozzaDef) => d;
export const BOZZAS: BozzaDef[] = [
  B({ id: 'sal', name: 'Big Sal', arch: 'Bruiser', skill: 14, blood: 7, speed: 3, atk: 2, def: 6, defCover: 10,
    passive: { name: 'Dead Weight', text: 'Cannot be pushed or moved by any card effect.' },
    active: { name: 'Table Flip', text: 'Push all enemy models within 3" back 2". Each loses 1 blood token.' },
    da: { name: "You're All Getting It", cost: '2 blood', costBloodied: '1 blood', text: 'Push all enemy models within 3" back 2" (Bloodied: 4"). Each loses 2 blood.' },
    sig: { name: 'Last Warning', timing: 'Reaction', text: 'Play when Sal takes damage. All attacks against Sal roll 1 fewer die this turn. Minimum 1.' } }),
  B({ id: 'maggie', name: 'Mad Maggie', arch: 'Bruiser', skill: 12, blood: 5, speed: 3, atk: 2, def: 6, defCover: 10,
    passive: { name: 'The More It Hurts', text: 'For every 2 blood below her max (5), Maggie rolls +1 attack die on Fist Fights. Maximum +2 bonus dice.' },
    active: { name: 'Frenzy', text: 'Make 2 Fist Fight attacks this activation. The More It Hurts, buff cards and Come On Then! apply to the first Fist Fight only. Cannot use Get Out of My Way this turn.' },
    da: { name: 'Feed the Rage', cost: '1 blood', costBloodied: '1 blood', text: '+2 attack dice on next Fist Fight. Bloodied: on a hit, push target 2".' },
    sig: { name: "Won't Stay Down", timing: 'Reaction · Once per game', text: 'When Maggie would lose her last blood token, she keeps 1 instead. If another effect would also save her, her owner picks one; the rest are not used up.' } }),
  B({ id: 'barry', name: 'Brickhouse Barry', arch: 'Bruiser', skill: 13, blood: 8, speed: 3, atk: 2, def: 6, defCover: 10,
    passive: { name: 'Thick Skull', text: 'Enemies reroll 1 die on ranged attacks against Barry.' },
    active: { name: 'Running Start', text: 'Instead of your normal Move, move up to 6" toward an enemy. Does not provoke Retaliation. If you end engaged, make a free Fist Fight.' },
    da: { name: 'Run Through', cost: '2 blood', costBloodied: '1 blood', text: 'Move Speed straight. Free Fist Fight vs the first enemy passed within 1". Bloodied: +1 attack die.' },
    sig: { name: "You're In My Seat", timing: 'Reaction', text: 'When an enemy moves within 1" of Barry, make a free Fist Fight against it before it finishes moving. On a hit, its movement ends.' } }),
  B({ id: 'bessie', name: 'Barmaid Bessie', arch: 'Barfly', skill: 12, blood: 8, speed: 4, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Knows Every Corner', text: 'Move through Clutter without stopping. Ignores movement penalties from card effects, including effects that reduce movement to 0. Greasy Floor has no effect on Bessie.' },
    active: { name: "This One's On Me", text: 'One friendly model within 4" draws 2 cards.' },
    da: { name: 'Behind the Bar', cost: '1 blood', costBloodied: '1 blood', text: 'Draw 2 cards immediately. Bloodied: Draw 3 instead.' },
    sig: { name: 'I Know This Place', timing: 'Free', text: 'Place Bessie next to any Clutter on the table regardless of distance, not within 3" of a Prize Token. Does not count as movement; does not provoke Retaliation. Cannot attack this turn.' } }),
  B({ id: 'lenny', name: 'Lucky Lenny', arch: 'Barfly', skill: 11, blood: 5, speed: 4, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Always Near a Drink', text: 'Start of each turn: draw 1 card.' },
    active: { name: 'Bottle Collection', text: 'Draw 3 cards. Play 1 ranged card from them as part of this Action (normal ranged rules apply). Keep the rest.' },
    da: { name: 'On the House', cost: '2 blood', costBloodied: '1 blood', text: 'One die in your next roll automatically succeeds. Roll the remaining dice as normal.' },
    sig: { name: "Didn't See That Coming", timing: 'Free', text: 'Before a ranged attack this turn: ignore cover and opponent cannot play Reaction cards.' } }),
  B({ id: 'mcgee', name: 'One-Eyed McGee', arch: 'Barfly', skill: 13, blood: 6, speed: 4, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Low Tactics', text: '+1 attack die when attacking a damaged model.' },
    active: { name: 'Headbutt', text: 'Target engaged enemy loses 1 blood token. That enemy cannot use Desperate Acts until the end of this turn.' },
    da: { name: 'Dirty Work', cost: '2 blood', costBloodied: '1 blood', text: "Roll McGee's normal attack dice (2) against any enemy model within 6\" in LoS (Bloodied: 9\"). No Reactions allowed." },
    sig: { name: 'Sucker Punch', timing: 'Reaction', text: 'When an enemy moves within 1" of McGee, make a free Fist Fight against it before it finishes moving.' } }),
  B({ id: 'colonel', name: 'The Colonel', arch: 'Mob Boss', skill: 11, blood: 6, speed: 4, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Calculated', text: 'Once per turn, reroll 1 die from any roll the Colonel makes.' },
    active: { name: 'Tactical Genius', text: "Gain 1 extra Command Token this turn. Both Command Tokens may be spent on the same model, on top of that model's Order Token activations. There is no activation cap — a Brute can reach four (its two Order Tokens, plus both Command Tokens)." },
    da: { name: 'Fall In', cost: '2 blood', costBloodied: '1 blood', text: 'One friendly model within 6" activates for free, even if it has already activated this turn. Bloodied: any model on the table.' },
    sig: { name: 'Flanking Manoeuvre', timing: 'Order', text: 'Move up to 2 friendly Scrappers within 6" up to 4" each for free. No Retaliation.' } }),
  B({ id: 'malone', name: 'Mother Malone', arch: 'Mob Boss', skill: 13, blood: 7, speed: 5, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Everyone Listens to Mam', text: "Friendly Scrappers within 4\" use Malone's Skill 13 for all their attacks (Fist Fight and ranged)." },
    active: { name: 'Get In There', text: 'Move one friendly Scrapper within 6" their full Speed. No Retaliation.' },
    da: { name: "Mother's Wrath", cost: '2 blood', costBloodied: '1 blood', text: 'Scrappers within 4" roll +1 attack die this turn. Bloodied: range extends to 6".' },
    sig: { name: 'Back Me Up, Lads', timing: 'Reaction', text: 'When Malone is attacked, every friendly Scrapper within 4" makes a free Fist Fight against the attacker if it is engaged with that Scrapper; otherwise no effect. (Free Fist Fights — no Gang Up.)' } }),
  B({ id: 'tiny', name: 'Tiny', arch: 'Mob Boss', skill: 10, blood: 7, speed: 5, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Underestimated', text: 'Enemies cannot use Gang Up against Tiny.' },
    active: { name: 'Ankle Biter', text: 'Engaged enemy loses 1 Order Token. If the target has no Order Tokens remaining, this has no effect.' },
    da: { name: 'You Missed', cost: '1 blood', costBloodied: '1 blood', reaction: true, text: 'When targeted by a ranged attack: move 2" (Bloodied: 4") before it resolves.' },
    sig: { name: 'Not So Tiny', timing: 'Reaction', text: 'After Tiny is attacked, immediately make a free Fist Fight against the attacker if it is engaged with Tiny; otherwise no effect.' } }),
  B({ id: 'vince', name: 'Slick Vince', arch: 'Grifter', skill: 12, blood: 5, speed: 4, atk: 2, def: 10, defCover: 14,
    passive: { name: 'Hard to Read', text: 'Enemies must fully declare their action before you decide whether to play a Reaction.' },
    active: { name: 'Palmed Card', text: "Set 1 card from your hand aside face down. During one later friendly activation this turn you may play it as that activation's Free Action (replacing its buff slot), even if it is an Order card. If it is unused by the End Phase, discard it." },
    da: { name: "I'll Have That", cost: '2 blood', costBloodied: '1 blood', text: 'When opponent plays a Gear card, add it to your hand after it resolves. Bloodied: also draw 1 card.' },
    sig: { name: "That's My Card", timing: 'Reaction', text: 'Discard 1 card from your hand. Cancel any Gear card your opponent just played.' } }),
];
export const BOZZA_BY_ID: Record<string, BozzaDef> = Object.fromEntries(BOZZAS.map(b => [b.id, b]));

export const CREW = {
  scrapper: { name: 'Scrapper', cost: 1, skill: 10, blood: 4, speed: 4, atk: 2, def: 10, defCover: 14, bloodiedAt: 2, koPts: 1 },
  brute: { name: 'Brute', cost: 2, skill: 14, blood: 7, speed: 3, atk: 3, def: 6, defCover: 10, bloodiedAt: 3, koPts: 2 },
} as const;
export const CREW_COMBOS: { id: string; label: string; crew: ('scrapper' | 'brute')[] }[] = [
  { id: '4s', label: '4 Scrappers', crew: ['scrapper', 'scrapper', 'scrapper', 'scrapper'] },
  { id: '1b2s', label: '1 Brute + 2 Scrappers', crew: ['brute', 'scrapper', 'scrapper'] },
  { id: '2b', label: '2 Brutes', crew: ['brute', 'brute'] },
];
