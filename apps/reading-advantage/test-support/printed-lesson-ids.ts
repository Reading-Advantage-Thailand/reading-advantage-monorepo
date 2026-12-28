/** Older article ids from printed lesson addresses, each with the id of the same article today. */
export const PRINTED_LESSON_IDS: ReadonlyArray<readonly [older: string, current: string]> = [
  ["cmjfm919v0232s60eo0tzv1x8", "ffa542e8-2af7-53b9-b2e1-02339f3f99c7"],
  ["i4iNzw6AArWrTOU0SE6f", "95c02013-5fa3-590a-b006-aa14d3181571"],
  ["cmixr8kil000us60esgwguw0z", "0fe35067-1264-5948-aa71-7ebcb05de5a4"],
  ["mQBtacaks53c7Djci9n6", "02fb7ab0-15bc-5509-97a8-cf85391b4ec6"],
  ["cmgu0xb0i00rqs60e2djeq0xt", "19cb3669-6ca6-573c-a3b3-3ff71c763e3b"],
  ["h31ImmMoHtDQS3jxOuOy", "0d570cfd-7045-51a8-93d4-d23c3f8f0151"],
  ["PfzjAu0eSyuUokFK2rnk", "d48ea940-99fd-509e-bbe3-ba8fc45cca98"],
  ["7UQDbGLuIPZbE7yYa33x", "2e95ea69-0953-5350-ac88-3aee53374c7a"],
  ["5a3MFFCMZSJLOc2CXiy2", "029bb6c6-9f4a-52f2-b15a-8097fc6d8429"],
  ["ok5b5Be1QOBPzX2as2S4", "82666404-6d17-5fd1-af0a-b16152bcd91d"],
  ["BHusTKr0h8i6vOhbrfpx", "fea27138-e18d-564a-b78b-84b098acf955"],
  ["rY1QKnciUBBhE9MyadbF", "52778390-ea9f-57b6-b4e9-3cadbd8a93fe"],
  ["cmitgx6xd000ts60ew7qdd5a4", "591a7514-d8ad-55d7-bfb2-d4ac0f06934c"],
  ["AEh9oRp1WDa8CApSdrCr", "2ee040f2-3c9b-5dee-b9dd-967f5a58df22"],
];

/** Every printed id in both printed locales. */
export const PRINTED_LESSON_CASES = (["th", "en"] as const).flatMap((locale) =>
  PRINTED_LESSON_IDS.map(([older, current]) => [locale, older, current] as const),
);
