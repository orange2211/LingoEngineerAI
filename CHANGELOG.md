# Changelog

## 1.0.3-beta - 2026-05-24
### Added
- Word morphology analysis for translated and manually looked-up words.
- Word detail fields for part of speech, tense/aspect, grammatical number, base form, and inflection/derivation notes.
- SQLite migration `003_word_morphology.sql` to extend the vocabulary table.

### Improved
- Translation word-detail prompts now request morphology metadata and provide backward-compatible defaults for older records.
- Translation detail and vocabulary cards now display word-form metadata.

### Fixed
- None.

## 1.0.2-beta - 2026-05-24
### Added
- Translation domain selector with Banking and General modes; Banking is the default.
- Excel glossary import based on the first worksheet of the bilingual term-root workbook.
- Glossary template download for the required Chinese/English column layout.
- SQLite `glossary_terms` table with schema migration `002_glossary_terms.sql` and Tauri commands for glossary CRUD.
- Matched glossary term preview in the translation screen.

### Improved
- Translation prompts now include banking-domain terminology guidance, identifier preservation rules, and stricter quality constraints.
- Translation requests inject only glossary terms matched in the current source text, avoiding full-glossary token usage.
- OpenAI-compatible translation temperature is lowered for more stable terminology output.

### Fixed
- Glossary data is no longer stored as a large settings value in the desktop client; it now follows the existing SQLite schema versioning flow.

## 1.0.1-beta - 2026-01-26
### Added
- SQLite schema versioning with startup migration flow.
- Migration SQL organization under `src-tauri/migrations` with script-based initialization.

### Improved
- Directory-based DB selection now defaults to `lingoengineer.db` and supports reuse or upgrade.

### Fixed
- None.
