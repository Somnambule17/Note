# Instants Notes — Projet Android & compilation APK

Ce dossier contient l'application Android native Kotlin correspondante au studio web **Instants Notes**, basée sur la même architecture et le même pipeline de build que **Somnambule17/Instants**.

## Compiler automatiquement l'APK via GitHub Actions

1. Poussez ce dépôt sur GitHub (via le bouton **GitHub** dans AI Studio).
2. Ouvrez l'onglet **Actions** sur votre dépôt GitHub.
3. Le workflow **Build Android APK** (`.github/workflows/build-apk.yml`) compile automatiquement l'application avec JDK 17, Android SDK API 35 et Gradle 8.9 (avec miroir GCS Maven Central).
4. Téléchargez l'artefact **`instants-notes-debug-apk`** puis installez `app-debug.apk` sur votre appareil Android.
5. *(Optionnel)* Créez un tag Git (`v0.1.0`, `v0.2.0`...) pour publier automatiquement l'APK dans **Releases**.

## Synchroniser un réglage depuis le visuel Web

1. Dans le studio web Instants Notes, ouvrez **Projet Android** puis cliquez sur **Exporter JSON** (ou **Copier JSON**).
2. Dans l'application Android Instants Notes, collez ce JSON dans **Personnalisation → Importer JSON** et appuyez sur **Importer la configuration**.
3. Tous les widgets placés sur l'écran d'accueil se mettent à jour immédiatement.

## Structure Android

- `app/src/main/java/com/instantsnotes/app/model/WidgetConfig.kt` — Modèles `@Serializable` identiques au studio web.
- `app/src/main/java/com/instantsnotes/app/data/NoteDatabase.kt` — Base locale Room (`notes`, `checklist_items`, `widget_configs`).
- `app/src/main/java/com/instantsnotes/app/data/ConfigStore.kt` — Préférences DataStore et import/export JSON.
- `app/src/main/java/com/instantsnotes/app/data/NotesRepository.kt` — Source unique de vérité + rafraîchissement automatique des widgets.
- `app/src/main/java/com/instantsnotes/app/widget/GlassWidgetRenderer.kt` — Rendu Canvas haute densité Liquid Glass (même moteur que **Instants**).
- `app/src/main/java/com/instantsnotes/app/widget/NotesWidgetProvider.kt` — Les 5 widgets natifs indépendants (`1×1`, `2×1`, `2×2`, `4×2`, `4×4`) redimensionnables avec cases à cocher interactives.
- `app/src/main/java/com/instantsnotes/app/widget/BootReceiver.kt` — Resynchronisation des widgets après redémarrage.
- `app/src/main/java/com/instantsnotes/app/QuickNoteActivity.kt` — Popup translucide d'édition directe depuis un widget (même pattern que `DayDetailActivity`).
- `app/src/main/java/com/instantsnotes/app/WidgetConfigActivity.kt` — Configuration initiale lors de l'ajout d'un widget.
- `app/src/main/java/com/instantsnotes/app/MainActivity.kt` — Application Jetpack Compose Material 3 en français (Accueil, Éditeur, Mes widgets, Personnalisation + import JSON).
