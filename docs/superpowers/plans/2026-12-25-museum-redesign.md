# Sammlerraum Museumsarchiv Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Apply approved A+B archive theme to public and protected screens.
**Architecture:** Keep existing route/business code. Shared archive style imported in localized and share/scan layouts; public homepage uses a reflowed existing nav, hero, category shelf and editorial stories. SiteHeader gains public navigation elsewhere and existing login/notifications/search/locale links retained.
**Tech Stack:** Next.js, TypeScript, CSS, node:test.
**Spec:** docs/superpowers/specs/2026-12-25-museum-redesign.md

- [x] RED: assert theme loaded in every root layout and actual home category shelf precedes editorial stories; public header and mobile breakpoints exist; real links remain.
- [x] GREEN: add scoped archival styles, reorder existing category shelf, add museum image mosaic and bilingual headline, preserve existing content/links; public navigation available on every public page, protected shell keeps existing controls.
- [x] Run node tests, original non-mutating unit checks, build and signed-out HTTP route checks using local environment. Safari manual QA handled separately. No production DB/keys or external calls.
- [x] Commit only intended files; no push/deploy.

Verification: 8 local design contract tests; 344 existing pure unit tests in 20 files; Next.js production build/typecheck 83/83 generated pages; 28 German/English public routes and 36 authenticated workspace routes returned HTTP200, with signed-out redirects enforced. Existing Safari QA at 390 and 320 px confirmed by parent; no browser suite executed by this agent (user requested Safari, not Chromium). Synthetic local account only; new database contains no production catalog records, hence category API empty while real 36-area marketing list and existing routes/copy remain unmodified. No production DB/keys/provider calls/push/deploy.
