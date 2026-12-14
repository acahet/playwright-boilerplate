# Changelog

## [2.0.0](https://github.com/acahet/playwright-boilerplate/compare/playwright-boilerplate-v1.0.0...playwright-boilerplate-v2.0.0) (2026-12-14)


### ⚠ BREAKING CHANGES

* remove the accessibility layer (available on ui-a11y)
* remove the ZAP passive-scan suite (available on ui-a11y-dast)

### Features

* **a11y:** add Audit Existing Accessibility Tests mode ([#16](https://github.com/acahet/playwright-boilerplate/issues/16)) ([f87adbe](https://github.com/acahet/playwright-boilerplate/commit/f87adbeb738b56b95c19b6d3041b6f6dedf111e7))
* **a11y:** functional a11y helpers and desktop-only 320px reflow guidance ([#15](https://github.com/acahet/playwright-boilerplate/issues/15)) ([6b44694](https://github.com/acahet/playwright-boilerplate/commit/6b4469485097ba0e4cb44c8c9a4b6e035b604b0c))
* add autonomous agent harness (verify:agent, Graphify gate, failure extractor, graphify-sync, autonomous-task skill) ([#6](https://github.com/acahet/playwright-boilerplate/issues/6)) ([f112be4](https://github.com/acahet/playwright-boilerplate/commit/f112be45fc5c27972b79fca9e607b37a0a5fd8e4))
* add dependabot, stricter lint, test tags, contributor docs ([cab950d](https://github.com/acahet/playwright-boilerplate/commit/cab950d798b51b52ffb2f32c5ae12dde28ebedd2))
* add failure reasons and types for improved error handling ([#3](https://github.com/acahet/playwright-boilerplate/issues/3)) ([cb79b46](https://github.com/acahet/playwright-boilerplate/commit/cb79b46958e58fe9f8bdca01695aca7bc2bc5134))
* add optional cross-repo test scenario discovery ([#7](https://github.com/acahet/playwright-boilerplate/issues/7)) ([fbe5f44](https://github.com/acahet/playwright-boilerplate/commit/fbe5f4402326a1bd24c4e984647ccc84d5770ffa))
* add QA practice skills and gate review-scenarios on them ([#8](https://github.com/acahet/playwright-boilerplate/issues/8)) ([796796c](https://github.com/acahet/playwright-boilerplate/commit/796796c592017a050eacf078ec6810734c071d42))
* add tooling scripts, file naming lint, faker test data and licence ([45eee96](https://github.com/acahet/playwright-boilerplate/commit/45eee96be9630a566a36f424f125c62f7192ecdb))
* browser install check and opt-in setup-a11y / setup-zap-passive skills ([#11](https://github.com/acahet/playwright-boilerplate/issues/11)) ([753c1f2](https://github.com/acahet/playwright-boilerplate/commit/753c1f24e68b32f8a2ea41bf90cdb2503e649cd9))
* enhance repository guidelines with Constitution section and rules ([#1](https://github.com/acahet/playwright-boilerplate/issues/1)) ([4202566](https://github.com/acahet/playwright-boilerplate/commit/42025668f6777d90ef574439ebf8e1e1e3320771))
* **hooks:** block agent edits to the repository's own guards ([f33ee19](https://github.com/acahet/playwright-boilerplate/commit/f33ee194925bd4cc620c485453eb9635cf0d5e61))
* human approval checkpoints and ARIA snapshot on failure ([#10](https://github.com/acahet/playwright-boilerplate/issues/10)) ([3641a3c](https://github.com/acahet/playwright-boilerplate/commit/3641a3c2d78b62977589b9f699cecd5c5fcc5237))
* implement guideline enforcement checks and update repository guidelines ([#5](https://github.com/acahet/playwright-boilerplate/issues/5)) ([1d4632a](https://github.com/acahet/playwright-boilerplate/commit/1d4632a6f54dbddf7dc7f17e97ba7140127df9e6))
* initialize Playwright boilerplate with typed configuration and structured tests ([91a8d56](https://github.com/acahet/playwright-boilerplate/commit/91a8d56ec1923f51a8c7cb19f7e26d0bd86c8e04))
* Playwright-native contract mock helper, audit guidance; manual release ([#22](https://github.com/acahet/playwright-boilerplate/issues/22)) ([820b03e](https://github.com/acahet/playwright-boilerplate/commit/820b03e5c43c1ff7f7ab37605a7b8a377cbd3cec))
* sync guideline rules, test-data convention and unit test ([#6](https://github.com/acahet/playwright-boilerplate/issues/6)) ([f813ed2](https://github.com/acahet/playwright-boilerplate/commit/f813ed2dfa235d4a85604575e3eaaa4e093f0818))
* **zap:** add ZAP passive-scan proxy suite with pinned baseline ([fab2f1b](https://github.com/acahet/playwright-boilerplate/commit/fab2f1b008f1c11da1d9e74408d1666588235ec8))
* **zap:** add ZAP passive-scan proxy suite with pinned baseline ([7393b63](https://github.com/acahet/playwright-boilerplate/commit/7393b631db0cd93adfecfc0dd884bc3f54a38611))
* **zap:** add ZAP passive-scan proxy suite with pinned baseline ([2677fa6](https://github.com/acahet/playwright-boilerplate/commit/2677fa645449a9195c08dd879884b14e8923a6eb))
* **zap:** add ZAP passive-scan proxy suite with pinned baseline ([ff7a14f](https://github.com/acahet/playwright-boilerplate/commit/ff7a14fe16a481ab9e1b5ec82f104af8e9b1b977))


### Bug Fixes

* **ci:** run browser tests in the Playwright container ([#16](https://github.com/acahet/playwright-boilerplate/issues/16)) ([47790b3](https://github.com/acahet/playwright-boilerplate/commit/47790b33bd6f814097a080792e0c46987cb9fe2b))


### Documentation

* add step-by-step onboarding walkthroughs (EN/IT) ([#17](https://github.com/acahet/playwright-boilerplate/issues/17)) ([81b0e5e](https://github.com/acahet/playwright-boilerplate/commit/81b0e5eb8113482f3537bf835165ef2bdd4d9556))
* add the variants table and run CI on the variant branches ([682ace8](https://github.com/acahet/playwright-boilerplate/commit/682ace80ab7f38a7a7945d0dcfcae04b8a7be9db))
* drop obsolete ui-a11y/ui-a11y-dast variant branches ([#13](https://github.com/acahet/playwright-boilerplate/issues/13)) ([a5a6755](https://github.com/acahet/playwright-boilerplate/commit/a5a6755efb7cf33582d5e190789239e852221a14))
* **readme:** document the ZAP passive-scan suite ([437fe56](https://github.com/acahet/playwright-boilerplate/commit/437fe56d7bbc90e4b415f2ac58a0c2f691a31818))
* **readme:** document the ZAP passive-scan suite ([140a49b](https://github.com/acahet/playwright-boilerplate/commit/140a49b2f5e1dfd0fb875c031c7150fc083630c7))


### Maintenance

* add release-please git-only versioning ([#18](https://github.com/acahet/playwright-boilerplate/issues/18)) ([f3cd4f4](https://github.com/acahet/playwright-boilerplate/commit/f3cd4f413fa1438430f256fd7c5701278009d78c))
* ci speedup and path alias rule ([#2](https://github.com/acahet/playwright-boilerplate/issues/2)) ([da8e588](https://github.com/acahet/playwright-boilerplate/commit/da8e5887b959eec8b03b8af0df61f3b6cff1a2c1))
* **deps-dev:** bump @playwright/test and the CI image to 1.65.0 ([#19](https://github.com/acahet/playwright-boilerplate/issues/19)) ([321a45d](https://github.com/acahet/playwright-boilerplate/commit/321a45d8cb11779068bb54919daf41b0fff4600f))
* **deps-dev:** bump @playwright/test from 1.65.0 to 1.65.1 ([bedb85c](https://github.com/acahet/playwright-boilerplate/commit/bedb85c2805e87e72fa39b5b21f9c4f6e137bf58))
* **deps-dev:** bump @playwright/test from 1.65.1 to 1.65.2 ([#4](https://github.com/acahet/playwright-boilerplate/issues/4)) ([a03cfcd](https://github.com/acahet/playwright-boilerplate/commit/a03cfcd20bdc314253fe202d358e7ed7e0f042fd))
* **deps-dev:** bump lint-staged from 16.4.0 to 17.6.0 ([#15](https://github.com/acahet/playwright-boilerplate/issues/15)) ([3efb0ba](https://github.com/acahet/playwright-boilerplate/commit/3efb0badfec463e29510632696f2618be1f0c7f8))
* **deps-dev:** bump the dev-dependencies group across 1 directory with 6 updates ([#5](https://github.com/acahet/playwright-boilerplate/issues/5)) ([c97dfa3](https://github.com/acahet/playwright-boilerplate/commit/c97dfa34c00149ede244cc2343809cbabf9f4d75))
* **deps-dev:** bump the dev-dependencies group across 1 directory with 8 updates ([#18](https://github.com/acahet/playwright-boilerplate/issues/18)) ([36f9214](https://github.com/acahet/playwright-boilerplate/commit/36f92140494b0a00f57e463e12134fd5c4f55727))
* **deps-dev:** bump the dev-dependencies group with 5 updates ([7c4a3ca](https://github.com/acahet/playwright-boilerplate/commit/7c4a3cad90473f00fa14f87a4926e333de03dd2f))
* **deps:** bump actions/cache from 4 to 6 ([76cf65a](https://github.com/acahet/playwright-boilerplate/commit/76cf65ad683f91d2a42d4ee9aae24327800722c9))
* **deps:** bump actions/checkout from 4 to 7 ([#11](https://github.com/acahet/playwright-boilerplate/issues/11)) ([14f6efd](https://github.com/acahet/playwright-boilerplate/commit/14f6efdf8d2555e2eab59cd335d9b868d4d920ba))
* **deps:** bump actions/setup-node from 4 to 7 ([#12](https://github.com/acahet/playwright-boilerplate/issues/12)) ([f19ad0f](https://github.com/acahet/playwright-boilerplate/commit/f19ad0fc09a5bcafd4a37072bb515a6803b8dffc))
* **deps:** bump actions/upload-artifact from 4 to 7 ([db1ecdb](https://github.com/acahet/playwright-boilerplate/commit/db1ecdb98744f11f82a8946bca561a6d3bc6db17))
* **deps:** bump actions/upload-artifact from 4 to 7 ([ff24465](https://github.com/acahet/playwright-boilerplate/commit/ff244659309212d9baa488df1e7880912c4abcb3))
* harden cleanup matrix tests, Windows path handling, CI browser cache and release token ([#19](https://github.com/acahet/playwright-boilerplate/issues/19)) ([54d493b](https://github.com/acahet/playwright-boilerplate/commit/54d493bdefe544db041b3936cd8b77aec1470f1a))
* record the licence in package-lock.json ([bd1b0f0](https://github.com/acahet/playwright-boilerplate/commit/bd1b0f0a801df19a3dea071a95fd489b01a945b0))
* remove the accessibility layer (available on ui-a11y) ([ca50348](https://github.com/acahet/playwright-boilerplate/commit/ca503488d2b2111d498cac5c295683e86d7422ba))
* remove the ZAP passive-scan suite (available on ui-a11y-dast) ([5edae10](https://github.com/acahet/playwright-boilerplate/commit/5edae10197ee9e576ee13c1d2faea97cc9c7c2ff))
* rename test-design skills to plain-English names ([#14](https://github.com/acahet/playwright-boilerplate/issues/14)) ([3842c13](https://github.com/acahet/playwright-boilerplate/commit/3842c13be3822d57cac5798d0bbaf1f9a475ac85))
* update dependencies in package.json ([#4](https://github.com/acahet/playwright-boilerplate/issues/4)) ([afba872](https://github.com/acahet/playwright-boilerplate/commit/afba872bc595f7d8d0587f92ae645de5a7bb2636))
