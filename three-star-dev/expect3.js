/* SPOILERS. Intended strategies per star tier, as sequences of first-contact target ids. */
module.exports = {
  t1: { minShots: 1, stars: { three: 1, two: 2 },
    three: [['wA']],
    two: [['wL1', 'hook'], ['hook', 'wL1']],
    one: [['wL1', 'wL2', 'wL3'], ['wL3', 'wL2', 'hook'], ['hook', 'wL2', 'wL3']],
    // plausible but non-winning: cutting the near weights first, then the hook only after the far one is gone, etc.
    losses: [['wL2', 'wL3'], ['hook'], ['wR2', 'wA'], ['wA2', 'wA']],
    jams: [['wL2', 'wR2', 'wA2'], ['wL3', 'wR1', 'wR2', 'wA']],
    tiersExpected: { three: 1, two: 1, one: 2 } },
  t2: { minShots: 2, stars: { three: 2, two: 3 },
    three: [['sw', 'gate']],
    two: [['lvl2', 'lvl1', 'gate'], ['gate', 'lvl2', 'lvl1'], ['lvl2', 'gate', 'lvl1']],
    one: [['wC', 'wB', 'wA', 'gate'], ['gate', 'wC', 'wB', 'wA']],
    losses: [['gate'], ['gate', 'sw'], ['lvl1'], ['wA', 'wC', 'gate'], ['lvl2', 'gate']],
    jams: [],
    tiersExpected: { three: 1, two: 1, one: 1 } },
  // Trapdoor, redrawn and simplified after the first playtest (Tabletop Workshop look, one mechanism chain)
  t3: { minShots: 2, stars: { three: 2, two: 3 },
    three: [['sw', 'gate']],
    two: [['wFar', 'wBig', 'gate'], ['gate', 'wBig', 'wFar']],
    one: [['wS2', 'wS1', 'wFar', 'gate'], ['gate', 'wS2', 'wS1', 'wBig']],
    losses: [['gate'], ['wS1', 'wS2', 'gate'], ['wFar', 'gate'], ['sw'], ['block', 'gate']],
    jams: [],
    tiersExpected: { three: 1, two: 1, one: 2 } }
};
