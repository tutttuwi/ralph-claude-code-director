# Plan: 認証フロー骨格

## Metadata

- slug: auth-flow
- status: ready
- source: backlog
- created: 2026-05-21
- updated: 2026-05-21

## Human Decisions

### D1: Firebase 導入前のセッショントークン保存方式は？

- Status: pending
- Options:
  - A: flutter_secure_storage + Riverpod セッション provider
  - B: メモリ内セッションのみ（dev/stg）
- Recommendation: A
- Chosen:

### D2: backend スタブ方針は？

- Status: pending
- Options:
  - A: in-memory mock
  - B: file-based fixture
- Recommendation: A
- Chosen:

## Implementation Plan

### Goal

Sample plan for tests.
