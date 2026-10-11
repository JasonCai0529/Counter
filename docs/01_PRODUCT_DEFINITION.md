# 01 — Product Definition

## Purpose

This document defines what Counter V1 is. It translates the philosophy into concrete product scope while leaving exact UI behavior, architecture, and implementation details to later documents.

## Product

Counter is an **iPhone progress-tracking application** for activities where meaningful results emerge gradually.

Users create **Counters** representing something they want to accumulate progress toward. A Counter may represent workouts, calories, questions, practice time, pages, applications, miles, sessions, or any other user-defined measure.

The central loop is:

> **Do something → record it → experience immediate feedback → see it accumulate.**

Counter combines:

1. satisfying acknowledgment of individual progress;
2. a useful historical record of accumulated effort.

## Positioning

Counter is not primarily a:

- habit tracker;
- streak tracker;
- to-do list;
- calendar;
- fitness app;
- general productivity manager.

It is a **progress tracker designed to make long-term effort tangible**.

## Core object: Counter

A Counter is one category of progress the user wants to record and observe over time.

Each Counter owns its own:

- title;
- counting mode;
- optional target;
- optional unit;
- period;
- progress history;
- statistics;
- reminder configuration;
- optional reward media;
- lifecycle state.

## Counting modes

### Tap

One deliberate tap records one unit. Examples: workout, application, question, session, book.

### Amount

The user records a positive numerical quantity. Examples: 60 minutes, 3.5 miles, 320 calories, 1,200 words.

Amount entries may include an optional short note.

## Targets

Targets are optional.

When present, Counter visualizes movement toward the target and triggers CEREMONY when progress genuinely crosses it. Progress after the target remains valid and returns to ordinary MICRO feedback.

A Counter with no target is a first-class experience.

## Periods

V1 supports:

- Daily;
- Weekly;
- Monthly;
- Lifetime.

Daily follows standard local calendar days. Weekly and Monthly preserve creation-anchored behavior. Lifetime never resets.

## Corrections

Users can correct mistakes.

- Tap: immediate Undo for the latest tap, plus historical deletion of any entry.
- Amount: each amount is logged with time and optional note and can be deleted later.
- Negative progress values are not used.

## Lifecycle

### Active

Visible on Dashboard, accepts progress, eligible for reminders.

### Completed

The user considers the pursuit finished. History remains. Reminders stop. The Counter moves to Past Counters and may be reopened.

### Archived

The user wants to preserve the Counter without calling it completed. History remains. Reminders stop. It may be restored.

### Deleted

Permanent removal of Counter-owned data. Requires deliberate confirmation.

## History and statistics

History is a primary product capability. V1 should provide useful perspective such as:

- current-period progress;
- lifetime total;
- entry count;
- active days;
- tracking duration;
- historical periods;
- average per comparable period;
- best period;
- target hits and hit rate where meaningful;
- simple progress-over-time charts.

The Counter interaction remains primary. Detailed statistics live in a separate but visible Statistics destination.

## Rewards

V1 supports an optional **per-Counter** reward:

- video; or
- audio.

The reward participates in CEREMONY only. Targetless Counters do not automatically trigger CEREMONY.

## Dashboard

The main screen is a dashboard, not a long list. It provides:

- a compact cross-Counter summary using semantically compatible metrics;
- a well-designed collection of active Counter cards;
- recent activity;
- direct access to create, reorder, open, and manage Counters.

Never create a meaningless grand total by adding calories + minutes + sessions + questions.

## Manual ordering

Users manually control the order of active Counters. Ordering reflects personal importance, not an algorithm's guess.

## Reminders

V1 supports optional inactivity reminders per Counter:

- default Off;
- when enabled, provisional default time 8:00 PM local;
- only if nothing was recorded for that Counter on the current calendar day;
- maximum one reminder per Counter per day;
- maximum five reminder notifications per day app-wide;
- group same-time reminders where reasonable;
- no guilt/streak-threat language.

## Onboarding

V1 has lightweight onboarding, approximately three screens, then directs the user to create the first Counter.

No account, questionnaire, or permission request during initial onboarding.

## Platform

V1 target:

> **Apple iPhone / Apple App Store**

Android is outside the initial release scope.

## Data model philosophy

V1 is local-first and local-only:

- no account;
- no backend;
- no cloud database;
- no multi-device sync;
- no social identity.

The architecture should not gratuitously prevent future sync, but V1 must not build speculative cloud infrastructure.

## Data safety

Because progress can represent months or years of effort, production V1 must provide explicit backup and restore rather than accepting prototype-level "uninstall loses everything" behavior.

## Explicit V1 non-goals

- accounts/login;
- cloud synchronization;
- Android release;
- social graph/feed/leaderboard;
- shared Counters;
- coins/XP/complex gamification;
- complex recurring habit schedules;
- AI coaching;
- Apple Health integration;
- automatic activity tracking;
- web/desktop app;
- dark mode as a release requirement;
- subscriptions.

## Product priority

1. reliable progress recording;
2. MICRO interaction quality;
3. historical integrity;
4. CEREMONY/reward quality;
5. current-progress clarity;
6. useful history/statistics;
7. Counter management;
8. reminders/onboarding;
9. secondary convenience.

## Definition of V1

V1 is complete when a user can install Counter, understand it, create several Counters, record progress naturally for months, correct mistakes, inspect history and statistics, receive restrained reminders, experience personal target rewards, preserve old pursuits through archive/completion, back up their data, restore it, and trust that Counter remembers what they did.
