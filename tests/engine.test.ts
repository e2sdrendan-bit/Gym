import { describe, it, expect } from 'vitest';
import { answerCalibration, startCalibration, MAX_TRIALS } from '../src/core/calibration';
import { recommend, type ProgressionContext } from '../src/core/progression';
import { resolve } from '../src/core/decision';
import { computeReadiness, sleepHours } from '../src/core/readiness';
import { dayCounter, slotFor, projectUpcoming } from '../src/core/scheduler';
import { buildPrescriptions, volumeByMuscle, warmupSets } from '../src/core/session';
import { fatigueSignal } from '../src/core/fatigue';
import { EXERCISES, EXERCISE_BY_ID } from '../src/data/exercises';
import { TEMPLATES } from '../src/data/program';
import type { CheckIn } from '../src/core/types';

const P = { exerciseId: 'seated_cable_row', sets: 3, repMin: 8, repMax: 12, restSec: 120 };
const base = (o: Partial<ProgressionContext> = {}): ProgressionContext => ({
  prescription: P, increment: 10, calibratedLoad: 80, history: [], readiness: 'green', painActive: false, deload: false, daysSinceLast: 3, ...o,
});
const sess = (n: number, load: number, reps: number[], diff: 0 | 1 | 2 | 3 | 4 = 2) => ({
  sessionNumber: n, date: '2027-01-01', sets: reps.map((r) => ({ load, reps: r, difficulty: diff })),
});

describe('catalogue', () => {
  it('chaque exercice des séances existe et chaque remplacement aussi', () => {
    for (const t of Object.values(TEMPLATES)) for (const it of t.items) expect(EXERCISE_BY_ID[it.exerciseId]).toBeTruthy();
    for (const e of EXERCISES) for (const a of e.alternatives) expect(EXERCISE_BY_ID[a], `${e.id} → ${a}`).toBeTruthy();
  });
});

describe('calibration', () => {
  it('monte quand c’est facile et s’arrête à « parfait »', () => {
    let s = startCalibration('leg_press', 50, 10);
    s = answerCalibration(s, 'tres_facile');
    expect(s.currentLoad).toBe(70);
    s = answerCalibration(s, 'facile');
    expect(s.currentLoad).toBe(80);
    s = answerCalibration(s, 'parfait');
    expect(s.status).toBe('found');
    expect(s.workingLoad).toBe(80);
  });
  it('trop dur après un essai facile : charge entre les deux', () => {
    let s = startCalibration('leg_press', 100, 10);
    s = answerCalibration(s, 'facile'); // 100 → 120 (115 arrondi)
    s = answerCalibration(s, 'trop_dur');
    expect(s.status).toBe('found');
    expect(s.workingLoad).toBeGreaterThanOrEqual(100);
    expect(s.workingLoad).toBeLessThan(s.currentLoad);
  });
  it('limite à 5 essais', () => {
    let s = startCalibration('leg_press', 50, 10);
    for (let i = 0; i < MAX_TRIALS; i++) s = answerCalibration(s, 'facile');
    expect(s.status).toBe('found');
    expect(s.trials.length).toBe(MAX_TRIALS);
  });
  it('arrêt immédiat sur douleur', () => {
    let s = startCalibration('leg_press', 50, 10);
    s = answerCalibration(s, 'douleur');
    expect(s.status).toBe('stopped');
    expect(answerCalibration(s, 'facile')).toBe(s);
  });
  it('technique pas propre : on garde la dernière charge facile', () => {
    let s = startCalibration('leg_press', 50, 10);
    s = answerCalibration(s, 'facile');
    s = answerCalibration(s, 'technique');
    expect(s.workingLoad).toBe(50);
  });
  it('machine d’assistance : facile = moins d’aide', () => {
    let s = startCalibration('assisted_pullup', 100, 10, true);
    s = answerCalibration(s, 'facile');
    expect(s.currentLoad).toBeLessThan(100);
  });
});

describe('progression', () => {
  it('première séance : charge de la calibration', () => {
    const r = recommend(base());
    expect(r.load).toBe(80);
    expect(r.applied?.code).toBe('depart');
  });
  it('haut de fourchette sur toutes les séries : hausse', () => {
    const r = recommend(base({ history: [sess(2, 80, [12, 12, 12])] }));
    expect(r.load).toBe(90);
  });
  it('pas de hausse si une seule série atteint le haut', () => {
    const r = recommend(base({ history: [sess(2, 80, [12, 10, 9])] }));
    expect(r.load).toBe(80);
    expect(r.repTarget).toBe(12);
  });
  it('une seule mauvaise séance ne baisse pas la charge', () => {
    const r = recommend(base({ history: [sess(3, 80, [6, 6, 5]), sess(2, 80, [10, 9, 9])] }));
    expect(r.load).toBe(80);
  });
  it('deux séances sous la fourchette : baisse', () => {
    const r = recommend(base({ history: [sess(3, 80, [6, 6, 5]), sess(2, 80, [7, 6, 6])] }));
    expect(r.load).toBeLessThan(80);
  });
  it('HIÉRARCHIE : douleur > progression (pas de hausse même au haut de fourchette)', () => {
    const r = recommend(base({ painActive: true, history: [sess(2, 80, [12, 12, 12])] }));
    expect(r.load).toBe(80);
    expect(r.applied?.rank).toBe(1);
    expect(r.deferred.some((p) => p.code === 'hausse')).toBe(true);
  });
  it('HIÉRARCHIE : récupération jaune > progression, une série de moins', () => {
    const r = recommend(base({ readiness: 'yellow', history: [sess(2, 80, [12, 12, 12])] }));
    expect(r.load).toBe(80);
    expect(r.sets).toBe(2);
    expect(r.applied?.rank).toBe(2);
  });
  it('HIÉRARCHIE : douleur > récupération', () => {
    expect(recommend(base({ painActive: true, readiness: 'red' })).applied?.code).toBe('douleur');
  });
  it('reprise après 7 jours ou plus : −10 %', () => {
    const r = recommend(base({ daysSinceLast: 12, history: [sess(2, 100, [12, 12, 12])] }));
    expect(r.load).toBe(90);
  });
  it('semaine allégée : moitié des séries, même charge', () => {
    const r = recommend(base({ deload: true, history: [sess(2, 80, [12, 12, 12])] }));
    expect(r.load).toBe(80);
    expect(r.sets).toBe(2);
  });
  it('machine d’assistance : la « hausse » réduit l’aide', () => {
    const r = recommend(base({ inverted: true, history: [sess(2, 80, [12, 12, 12])] }));
    expect(r.load).toBe(70);
  });
});

describe('décision', () => {
  it('le rang le plus prioritaire gagne, ordre stable', () => {
    const r = resolve([
      { rank: 4, code: 'a', message: '' },
      { rank: 2, code: 'b', message: '' },
      { rank: 2, code: 'c', message: '' },
    ]);
    expect(r.applied?.code).toBe('b');
    expect(r.deferred.map((p) => p.code)).toEqual(['c', 'a']);
  });
});

describe('disponibilité', () => {
  const c = (o: Partial<CheckIn>): CheckIn => ({ date: '2027-01-01', sleepBucket: 3, energy: 1, soreness: 0, stress: 0, pain: false, ...o });
  it('bonne nuit = vert', () => expect(computeReadiness(c({})).level).toBe('green'));
  it('nuit blanche = rouge, même si le reste va bien', () => expect(computeReadiness(c({ sleepBucket: 0, energy: 0 })).level).toBe('red'));
  it('malade = rouge', () => expect(computeReadiness(c({ sick: true })).level).toBe('red'));
  it('douleur = au moins jaune', () => expect(computeReadiness(c({ pain: true })).level).toBe('yellow'));
  it('durée de sommeil qui passe minuit', () => expect(sleepHours('23:30', '07:15')).toBe(7.8));
});

describe('calendrier et file', () => {
  it('compteur de jours et années au-delà de 365', () => {
    expect(dayCounter('2026-12-14', '2026-12-14')).toMatchObject({ day: 1, year: 1 });
    expect(dayCounter('2026-12-14', '2027-12-14')).toMatchObject({ day: 366, year: 2, dayInYear: 1 });
    expect(dayCounter('2026-12-14', '2026-12-10')).toMatchObject({ started: false, daysUntilStart: 4 });
  });
  it('séances 1–10 = apprentissage A/B, puis fondation', () => {
    expect(slotFor(1, 3)).toMatchObject({ templateId: 'FB_A', block: { kind: 'apprentissage' } });
    expect(slotFor(2, 3).templateId).toBe('FB_B');
    expect(slotFor(11, 3).block.kind).toBe('fondation');
  });
  it('semaine allégée en fin de bloc de fondation (3 séances/sem)', () => {
    // fondation = 15 séances de travail + 3 allégées : séances 11 à 28
    expect(slotFor(25, 3).isDeload).toBe(false);
    expect(slotFor(26, 3).isDeload).toBe(true);
    expect(slotFor(29, 3).block.kind).toBe('hypertrophie');
    expect(slotFor(29, 3).templateId).toBe('UP_A');
  });
  it('le programme continue indéfiniment (séance 500)', () => {
    const s = slotFor(500, 3);
    expect(['hypertrophie', 'force']).toContain(s.block.kind);
  });
  it('projection : pas deux jours de suite en corps complet, vacances respectées', () => {
    const p = projectUpcoming({
      from: '2027-01-05', count: 4, nextSessionNumber: 3, sessionsPerWeek: 3, doneDates: ['2027-01-04'],
      blocked: [{ start: '2027-01-08', end: '2027-01-17' }],
    });
    expect(p[0].date).toBe('2027-01-06');
    expect(p.map((x) => x.date)).not.toContain('2027-01-10');
    for (const x of p) expect(x.date < '2027-01-08' || x.date > '2027-01-17').toBe(true);
    expect(p.map((x) => x.sessionNumber)).toEqual([3, 4, 5, 6]);
  });
  it('au plus 3 séances sur 7 jours glissants', () => {
    const p = projectUpcoming({ from: '2027-03-01', count: 6, nextSessionNumber: 40, sessionsPerWeek: 3, doneDates: [], blocked: [] });
    for (const x of p) {
      const within = p.filter((y) => y.date <= x.date && y.date > addDaysStr(x.date, -7));
      expect(within.length).toBeLessThanOrEqual(3);
    }
  });
});

function addDaysStr(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

describe('séance', () => {
  it('apprentissage : une série de moins (minimum 2)', () => {
    const items = buildPrescriptions(slotFor(1, 3));
    expect(items[0].sets).toBe(2);
  });
  it('bloc de force : 5–8 reps sur les mouvements polyarticulaires', () => {
    let n = 1;
    while (slotFor(n, 3).block.kind !== 'force') n++;
    const items = buildPrescriptions(slotFor(n, 3));
    const compound = items.find((i) => i.compound && EXERCISE_BY_ID[i.exerciseId].kind !== 'bodyweight')!;
    expect(compound.repMin).toBe(5);
  });
  it('remplacement permanent appliqué', () => {
    const items = buildPrescriptions(slotFor(1, 3), { leg_press: 'hack_squat' });
    expect(items[0].exerciseId).toBe('hack_squat');
  });
  it('échauffement seulement avec une charge suffisante', () => {
    expect(warmupSets(100, 10, false)).toEqual([{ load: 50, reps: 8 }, { load: 80, reps: 4 }]);
    expect(warmupSets(10, 5, false)).toEqual([]);
  });
  it('volume : principal 1, secondaire 0,5, échauffement exclu', () => {
    const v = volumeByMuscle([
      { exerciseId: 'seated_cable_row', kind: 'work' },
      { exerciseId: 'seated_cable_row', kind: 'warmup' },
    ]);
    expect(v.dos).toBe(1);
    expect(v.biceps).toBe(0.5);
  });
});

describe('fatigue', () => {
  const ci = (date: string, sleepBucket: CheckIn['sleepBucket']): CheckIn => ({ date, sleepBucket, energy: 1, soreness: 1, stress: 1, pain: false });
  it('pas déclenché par une seule mauvaise séance', () => {
    const r = fatigueSignal([ci('2027-01-01', 3)], [
      { sessionNumber: 3, score: 80, templateId: 'A' }, { sessionNumber: 2, score: 100, templateId: 'A' }, { sessionNumber: 1, score: 100, templateId: 'A' },
    ]);
    expect(r.triggered).toBe(false);
  });
  it('déclenché si récupération moyenne répétée ET baisse de performance', () => {
    const r = fatigueSignal(
      [ci('2027-01-01', 1), ci('2027-01-02', 1), ci('2027-01-03', 2)],
      [{ sessionNumber: 3, score: 80, templateId: 'A' }, { sessionNumber: 2, score: 85, templateId: 'A' }, { sessionNumber: 1, score: 100, templateId: 'A' }],
    );
    expect(r.triggered).toBe(true);
  });
});
