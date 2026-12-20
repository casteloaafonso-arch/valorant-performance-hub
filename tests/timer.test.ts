import { it, expect } from 'vitest';
import { advanceTimer } from '../src/lib/timer';
it('recupera tempo real após suspensão da aba, atravessando exercícios', () => expect(advanceTimer([60, 120, 60], 0, 30, 100)).toEqual({ index: 1, remaining: 50, consumed: 100, done: false }));
it('não atribui minutos para além da duração efetivamente restante', () => expect(advanceTimer([60, 60], 0, 60, 3600)).toEqual({ index: 2, remaining: 0, consumed: 120, done: true }));
it('não avança quando pausado (delta zero)', () => expect(advanceTimer([60], 0, 40, 0).remaining).toBe(40));
