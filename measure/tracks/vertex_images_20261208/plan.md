# Plan — Vertex images

PM outcome: reading-live-ai, rank 1. Track vertex_models_20261208 is in the same outcome.

Why: Image generation fails. imagen-4.0-generate-001 retired 2026-06-30. Article and story generation fail on the image step.

Rules: The PM runs every cloud step. Tests use fakes. Each role uses its own ra-quota pick route with independent families.

Gates: Light gates. One Red stage. One Green stage. One Review A pass.

## Phase 1

- [ ] 1.1 Read image-generator.ts and its callers. List what the replacement model needs. The candidates are gemini-2.5-flash-image and gemini-3.1-flash-lite-image. Both need generateContent with image output. Both need responseModalities in the installed @ai-sdk/google-vertex.
- [ ] 1.2 PM step. The PM calls the candidate image models in global. The PM names one served name.
- [ ] 1.3 Red then Green (light gates). Tests use fakes and assert the new name and request shape.
- [ ] 1.4 One Review A pass. PR with the change and tests. Merge.
- [ ] 1.5 Include it in the next release sheet.
