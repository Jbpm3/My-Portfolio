import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PROFILE } from '../data/portfolio';
import {
  createChoreographerState,
  isNameHovered,
  onBeatComplete,
  onBeatTick,
  onClickCta,
  onClickRole,
  onEnvironmentChange,
  onHoverCta,
  onHoverNameLine,
  onHoverRole,
  splitRoleTitle,
  type ChoreographerState,
} from '../lib/choreographer';

type Event =
  | { readonly kind: 'tick' }
  | { readonly kind: 'done' }
  | { readonly kind: 'hoverName'; readonly line: 'top' | 'bottom'; readonly on: boolean }
  | { readonly kind: 'hoverCta'; readonly on: boolean }
  | { readonly kind: 'clickCta' }
  | { readonly kind: 'hoverRole'; readonly on: boolean }
  | { readonly kind: 'clickRole' }
  | { readonly kind: 'env'; readonly visible?: boolean; readonly inView?: boolean };

const eventArb: fc.Arbitrary<Event> = fc.oneof(
  fc.constant<Event>({ kind: 'tick' }),
  fc.constant<Event>({ kind: 'done' }),
  fc.record({ kind: fc.constant('hoverName' as const), line: fc.constantFrom<'top' | 'bottom'>('top', 'bottom'), on: fc.boolean() }),
  fc.record({ kind: fc.constant('hoverCta' as const), on: fc.boolean() }),
  fc.constant<Event>({ kind: 'clickCta' }),
  fc.record({ kind: fc.constant('hoverRole' as const), on: fc.boolean() }),
  fc.constant<Event>({ kind: 'clickRole' }),
  fc.record({ kind: fc.constant('env' as const), visible: fc.boolean(), inView: fc.boolean() }),
);

function applyEvent(s: ChoreographerState, ev: Event): ChoreographerState {
  switch (ev.kind) {
    case 'tick': {
      const { state, start } = onBeatTick(s);
      if (start !== null) {
        // Mutual exclusion & eligibility invariants
        expect(s.active).toBe('none');
        expect(state.active).toBe(start);
        expect(s.visible && s.inView && !s.reducedMotion).toBe(true);
        if (start === 'name') expect(isNameHovered(s)).toBe(false);
        if (start === 'cta') expect(s.ctaClicked || s.ctaHover).toBe(false);
        if (start === 'role') expect(s.roleHover).toBe(false);
      }
      return state;
    }
    case 'done': return onBeatComplete(s);
    case 'hoverName': return onHoverNameLine(s, ev.line, ev.on).state;
    case 'hoverCta': return onHoverCta(s, ev.on).state;
    case 'clickCta': return onClickCta(s).state;
    case 'hoverRole': return onHoverRole(s, ev.on).state;
    case 'clickRole': return onClickRole(s);
    case 'env': return onEnvironmentChange(s, { visible: ev.visible, inView: ev.inView }).state;
  }
}

describe('Hero choreographer invariants (O-21, O-26, O-38, O-39, O-55)', () => {
  it('never leaks hover state under arbitrary repeated enter/leave sequences', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ line: fc.constantFrom<'top' | 'bottom'>('top', 'bottom'), on: fc.boolean() }), { maxLength: 60 }),
        (ops) => {
          let s = createChoreographerState(false);
          for (const op of ops) s = onHoverNameLine(s, op.line, op.on).state;
          s = onHoverNameLine(s, 'top', false).state;
          s = onHoverNameLine(s, 'bottom', false).state;
          expect(isNameHovered(s)).toBe(false);
        },
      ),
    );
  });

  it('maintains mutual exclusion and constant-cadence liveness (zero deadlock) from any reachable state', () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 80 }), (events) => {
        let s = createChoreographerState(false);
        for (const ev of events) {
          s = applyEvent(s, ev);
          expect(['none', 'name', 'cta', 'role']).toContain(s.active);
        }

        // Recover to visible, in-view, unhovered idle state and prove a beat fires within 2 ticks
        s = onEnvironmentChange(s, { visible: true, inView: true, reducedMotion: false }).state;
        s = onHoverNameLine(s, 'top', false).state;
        s = onHoverNameLine(s, 'bottom', false).state;
        s = onHoverCta(s, false).state;
        s = onHoverRole(s, false).state;
        s = onBeatComplete(s);

        const t1 = onBeatTick(s);
        const t2 = t1.start ? t1 : onBeatTick(t1.state);
        expect(t2.start).not.toBeNull();
      }),
    );
  });

  it('never fires beats when reducedMotion is enabled', () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 40 }), (events) => {
        let s = createChoreographerState(true);
        for (const ev of events) {
          const prev = s;
          if (ev.kind === 'tick') {
            expect(onBeatTick(prev).start).toBeNull();
          }
          s = applyEvent(prev, ev);
          expect(s.active).toBe('none');
        }
      }),
    );
  });

  it('preserves exact round-trip for splitRoleTitle on arbitrary strings and canonical workTitles', () => {
    fc.assert(
      fc.property(fc.string(), (title) => {
        const { prefix, suffix } = splitRoleTitle(title);
        const rebuilt = suffix ? `${prefix} ${suffix}` : prefix;
        expect(rebuilt).toBe(title);
      }),
    );
    for (const title of PROFILE.workTitles) {
      const { prefix, suffix } = splitRoleTitle(title);
      expect(suffix).toBe('engineer');
      expect(`${prefix} ${suffix}`).toBe(title);
    }
  });
});
