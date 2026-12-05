// Fixture: bad seed stub for seed-acceptance.sh --self-test.
//
// It mirrors the current demo-seed.ts: it writes no articles and has no
// content, translation, or question step. The check must fail on it with a
// real zero observation.
export async function seedDemoArticles() {
  const nothing = 0;
  void nothing;
}
