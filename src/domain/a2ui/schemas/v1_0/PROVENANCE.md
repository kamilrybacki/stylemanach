# Vendored A2UI v1.0 schemas

These files are unmodified copies from the published npm package
`@a2ui/web_core@0.17.0` (path `src/v1_0/schemas/`), repository
https://github.com/a2ui-project/a2ui, licensed Apache-2.0 (see `LICENSE`).
They were cross-checked as semantically identical (`jq -S`) to the same paths
on upstream `main` at commit `aaf3b14ece0688a1818bd968cf2991ed85899d8e`
(`specification/v1_0/json/*`, `catalogs/basic/v1/catalog.json`).

| File | SHA-256 |
| --- | --- |
| agent_to_renderer.json | 696e97459f708b0f88fd8df753b7e1ce8faee7bcf0460edfa1f1901f1f6e76db |
| common_types.json | f6af09717926133df99d7c5f42e1bfa309bc648617f6655984eb284640788712 |
| catalog_definition.json | 7dac9e3acf00453c6dceff2c2b89516e921c915e0bb53cdb51b4c79e199c66ef |
| catalogs/basic/catalog.json | 6db6dcb0e21403c996db708023960d14c5c114c82763c3a1dcedc16adb79269e |

The 43 official basic-catalog examples used as golden fixtures live in
`src/test/fixtures/a2ui/basic-examples/`.

Do not edit these files. To upgrade, replace them from a newer release, update
the hashes above, and let `schemas.test.ts` confirm the pipeline still accepts
the upstream examples.
