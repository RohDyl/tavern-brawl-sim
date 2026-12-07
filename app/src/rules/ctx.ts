// The interaction context: the rules code is written as async flows that ask the players for decisions.
import type { Game } from '../game';
import type { Pt } from '../table';
import type { PathOpts } from './engine';

export interface Opt<T> { label: string; value: T; who?: number | null; disabled?: boolean; hint?: string; kind?: 'main' | 'alt' | 'ghost' | 'react'; }
export interface DieView { v: number; res: string; removed?: boolean; auto?: boolean; }
export interface AttackView {
  title: string; attId: string; defId: string; kind: 'ff' | 'ranged';
  mods: string[]; skill: number; critLo: number; critHi: number; defValue: number; nDice: number; nDef: number;
  atk: DieView[] | null; def: DieView[] | null; note?: string; result?: { net: number; text: string } | null;
}
export interface MoveReq { who: number; title: string; modelId: string; max: number; path?: PathOpts; mustEndUnoccupied?: boolean; validate?: (g: Game, p: Pt) => string | null; place?: boolean; }
export interface Overlay { ring?: { x: number; y: number; r: number }; lines?: { a: Pt; b: Pt; ok: boolean }[]; }
export interface PickReq { who: number; title: string; ids: string[]; cancel?: string | null; note?: Record<string, string>; overlay?: Overlay; }
export interface Ctx {
  g(): Game;
  commit(x: Game): void;
  /** clone the latest state, mutate, commit (one undo step) */
  update(fn: (x: Game) => void): Game;
  choose<T>(o: { who: number | null; title: string; text?: string; options: Opt<T>[]; cancel?: string | null }): Promise<T | null>;
  pickModel(o: PickReq): Promise<string | null>;
  pickCards(o: { who: number; title: string; text?: string; cards: string[]; min: number; max: number; cancel?: string | null }): Promise<string[] | null>;
  move(o: MoveReq): Promise<Pt | null>;
  /** attack panel: show the view and wait for a button (or a die tap when pickDie is set) */
  attack(v: AttackView, buttons: Opt<string>[], pickDie?: { side: 'atk' | 'def'; who: number; text: string }): Promise<string | { die: number }>;
  closeAttack(): void;
  fixMode(): boolean;
}
