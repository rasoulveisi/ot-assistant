# Product Roadmap & Architectural Alignment: Future Therapy Concepts

This document analyzes the current **OT Assistant** codebase and provides a technical integration roadmap for the 5 innovative multidisciplinary therapy concepts: **KineticQuest**, **FocusOrbit**, **BioTune**, **MimicMirrors**, and **SpatialPlay**.

---

## 1. Deep Project Analysis & Current Architecture

The existing `ot-assistant` codebase provides a full-stack foundations layer:
* **User & Identity Layer**: Role-based access control (Therapist, Client, Admin) verified via Clerk JWTs.
* **Storage Layer (D1/SQLite)**: Lightweight relational tables storing user profiles, client intakes, generated plans, plan activities, completions, and messages.
* **Orchestration Layer (Cloudflare Workers / Hono)**: Backend-only logic handling AI generation logs and OpenRouter model routing.
* **Delivery Layer (Angular 21 / PrimeNG)**: A workflow-oriented single-page application with responsive layouts.

### Integration Compatibility Matrix

| Concept | Primary Tech Dependency | Backend/DB Impact | Frontend/UI Impact |
| :--- | :--- | :--- | :--- |
| **KineticQuest** | MediaPipe (JS) / iOS ARKit | Low (stores hand-motor activities/logs) | High (real-time Canvas overlays, camera access) |
| **FocusOrbit** | IoT integrations (HomeKit/Google Home) | High (OAuth connections, schedules) | Medium (AAC visual dashboard, routine editors) |
| **BioTune** | WatchKit (iOS) / Wear OS (Android) | High (telemetry API ingest, push notification triggers) | Low (Mobile companion, smartwatch UI) |
| **MimicMirrors** | TrueDepth APIs / Web FaceMesh / Web Speech | Low (speech phoneme exercises/logs) | High (3D face-mesh rendering, local mic/cam ASR) |
| **SpatialPlay** | WebXR / ARKit spatial mapping | Low (gross motor session logs) | High (3D spatial canvas, device rotation controls) |

---

## 2. Integrated Product Roadmap

To transition `ot-assistant` from a basic text-based activity tracker into a multidisciplinary interactive platform, we propose a 3-phased rollout.

### Phase 1: Interactive Screen-Based Interventions (Q1)
*Focus: Leverage web-native camera & sensor APIs to implement KineticQuest and MimicMirrors features inside the current Angular client.*

1. **Camera Permission & Local Processing Pipelines**:
   - Integrate Google MediaPipe Core and FaceMesh libs directly into the Angular build.
   - Build a reusable `CameraProcessingComponent` implementing client-side frame processing (avoiding cloud video latency/privacy risks).
2. **Activity & Session Database Schema Extensions**:
   - Update `plan_activities` to support structured game configuration JSON (e.g. `{"game_type": "pincer_quest", "target_joint_isolation": [4, 8], "required_reps": 10}`).
   - Update `activity_completions` to store rich telemetry (average hand-pose tracking confidence, articulation accuracy score, duration).
3. **Clinical Configuration UI**:
   - Expand the Therapist Plan Editor to let OTs prescribe specific gamified exercises alongside custom motion targets.

### Phase 2: Ambient Environment & Wearable Sensors (Q2)
*Focus: Implement FocusOrbit and BioTune by adding third-party integrations and background ingestion pipelines to the Cloudflare Worker API.*

1. **Sensory Ingest & Real-Time Telemetry API**:
   - Create Hono endpoints: `POST /api/v1/biometrics/telemetry` for smartwatch logs (HRV, heart rate spikes).
   - Implement basic threshold detection in the Worker to trigger reactive alerts (using Cloudflare Queues or WebSockets for real-time push notifications).
2. **IoT Integration Broker (FocusOrbit)**:
   - Introduce `user_integrations` D1 table for storing encrypted access tokens (e.g. Philips Hue/Google Home integrations).
   - Implement backend integration handlers in Hono to automate scene transitions (triggering dim-down actions on bedtimes).
3. **Dopamine-Friendly Reward Loop**:
   - Build a minor gamification engine (points, virtual stickers, streak counts) shared across the client portal.

### Phase 3: Spatial AR & Multidisciplinary Sandbox (Q3)
*Focus: Release SpatialPlay gross motor coordination tools using modern WebXR and hybrid app bindings.*

1. **WebXR spatial mapping implementation**:
   - Prototype flat-surface detection views using WebXR Device API or three.js in Angular.
   - Build balance tracking exercises utilizing mobile device gyroscope and accelerometer telemetry.
2. **Clinical Session Sharing & Export**:
   - Implement data exporters (CSV/PDF) on the Therapist dashboard compiling range-of-motion, phoneme accuracy, and gross motor balance duration into progress logs for clinical compliance.
