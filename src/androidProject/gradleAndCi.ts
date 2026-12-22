import type { AndroidProjectFile } from '../types/instants';

export function getGradleAndCiFiles(): AndroidProjectFile[] {
  return [
    {
      path: 'settings.gradle.kts',
      category: 'Gradle & CI',
      language: 'kotlin',
      summary: 'Configuration racine Gradle et dépôts Maven.',
      content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "InstantsNotes"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      category: 'Gradle & CI',
      language: 'kotlin',
      summary: 'Déclaration des plugins Android, Kotlin, Compose et KSP.',
      content: `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.ksp) apply false
}
`,
    },
    {
      path: 'gradle.properties',
      category: 'Gradle & CI',
      language: 'properties',
      summary: 'Options JVM et AndroidX recommandées.',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      path: 'gradle/libs.versions.toml',
      category: 'Gradle & CI',
      language: 'toml',
      summary: 'Catalogue de versions (Compose BOM, Room, DataStore, Glance, Material 3).',
      content: `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
ksp = "2.0.21-1.0.28"
coreKtx = "1.15.0"
lifecycle = "2.8.7"
activityCompose = "1.9.3"
composeBom = "2024.12.01"
navigationCompose = "2.8.5"
room = "2.6.1"
datastore = "1.1.1"
glance = "1.1.1"
coroutines = "1.9.0"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycle" }
androidx-lifecycle-runtime-compose = { group = "androidx.lifecycle", name = "lifecycle-runtime-compose", version.ref = "lifecycle" }
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycle" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }

androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-ui-graphics = { group = "androidx.compose.ui", name = "ui-graphics" }
androidx-ui-tooling = { group = "androidx.compose.ui", name = "ui-tooling" }
androidx-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-material-icons-extended = { group = "androidx.compose.material", name = "material-icons-extended" }
androidx-navigation-compose = { group = "androidx.navigation", name = "navigation-compose", version.ref = "navigationCompose" }

androidx-room-runtime = { group = "androidx.room", name = "room-runtime", version.ref = "room" }
androidx-room-ktx = { group = "androidx.room", name = "room-ktx", version.ref = "room" }
androidx-room-compiler = { group = "androidx.room", name = "room-compiler", version.ref = "room" }

androidx-datastore-preferences = { group = "androidx.datastore", name = "datastore-preferences", version.ref = "datastore" }

androidx-glance-appwidget = { group = "androidx.glance", name = "glance-appwidget", version.ref = "glance" }
androidx-glance-material3 = { group = "androidx.glance", name = "glance-material3", version.ref = "glance" }

kotlinx-coroutines-android = { group = "org.jetbrains.kotlinx", name = "kotlinx-coroutines-android", version.ref = "coroutines" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
ksp = { id = "com.google.devtools.ksp", version.ref = "ksp" }
`,
    },
    {
      path: 'app/build.gradle.kts',
      category: 'Gradle & CI',
      language: 'kotlin',
      summary: 'Configuration du module :app (minSdk 26, targetSdk 35, Compose, KSP Room, Glance).',
      content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
}

android {
    namespace = "com.instantsnotes.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.instantsnotes.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

ksp {
    arg("room.schemaLocation", "\$projectDir/schemas")
    arg("room.incremental", "true")
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)
    implementation(libs.androidx.navigation.compose)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.datastore.preferences)

    implementation(libs.androidx.glance.appwidget)
    implementation(libs.androidx.glance.material3)

    implementation(libs.kotlinx.coroutines.android)

    debugImplementation(libs.androidx.ui.tooling)
}
`,
    },
    {
      path: 'app/proguard-rules.pro',
      category: 'Gradle & CI',
      language: 'proguard',
      summary: 'Règles de conservation Room et Jetpack Glance pour les builds release.',
      content: `# Room
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class *
-dontwarn androidx.room.paging.**

# Glance AppWidget
-keep class com.instantsnotes.app.widget.** { *; }
`,
    },
    {
      path: '.github/workflows/build-apk.yml',
      category: 'Gradle & CI',
      language: 'yaml',
      summary: 'Compilation automatique d’un APK installable via GitHub Actions.',
      content: `name: Compiler APK Instants Notes

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Récupérer le code source
        uses: actions/checkout@v4

      - name: Installer JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Configurer Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: "8.10.2"

      - name: Générer l'APK debug installable
        run: gradle :app:assembleDebug --stacktrace

      - name: Publier l'APK téléchargeable
        uses: actions/upload-artifact@v4
        with:
          name: instants-notes-debug-apk
          path: app/build/outputs/apk/debug/*.apk
`,
    },
    {
      path: 'README.md',
      category: 'Gradle & CI',
      language: 'markdown',
      summary: 'Guide complet en français : compilation APK et contraintes natives Liquid Glass.',
      content: `# Instants Notes — Projet Android natif (Kotlin + Jetpack Compose + Glance)

Application de prise de notes hors-ligne à widgets **Liquid Glass** indépendants, sans compte, sans abonnement et sans publicité.

## Technologies utilisées
- **Kotlin 2.0** & **Jetpack Compose (Material 3)**
- **Jetpack Glance AppWidget 1.1.1** (5 formats redimensionnables : \`1×1\`, \`2×1\`, \`2×2\`, \`4×2\`, \`4×4\`)
- **Room 2.6.1** (KSP) — notes, listes à cocher et réglages visuels indépendants par \`appWidgetId\`
- **DataStore Preferences** — thème et préférences globales
- **BootCompletedReceiver** — synchronisation automatique des widgets après redémarrage

## Générer l’APK installable

### Option 1 — Via Android Studio (recommandé)
1. Décompressez cette archive et ouvrez le dossier dans **Android Studio Ladybug (2024.2+)**.
2. Laissez Gradle synchroniser les dépendances (JDK 17 requis).
3. Allez dans **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. L’APK se trouve dans \`app/build/outputs/apk/debug/app-debug.apk\`.

### Option 2 — Sans installer Android Studio (GitHub Actions)
1. Créez un dépôt GitHub et importez tous les fichiers de ce projet.
2. Ouvrez l’onglet **Actions** → lancez **Compiler APK Instants Notes**.
3. Téléchargez l’artefact \`instants-notes-debug-apk\` puis installez-le sur votre téléphone Android.

## Note technique honnête sur l’effet Liquid Glass
- **Dans l’application (Compose)** : le flou en temps réel utilise \`Modifier.blur\` / \`RenderEffect.createBlurEffect\` (natif sur **Android 12 / API 31+**).
- **Dans les widgets natifs (RemoteViews / Glance)** : Android interdit aux widgets tiers d’échantillonner et de flouter le fond d’écran du lanceur en direct. \`LiquidGlassRenderer.kt\` génère donc un rendu natif adaptatif haute fidélité (bitmap ARGB avec transparence réelle \`0–100%\`, reflet spéculaire doux, bordure lumineuse paramétrable \`0–100%\`, coins arrondis exacts en \`dp\` et ombre portée).
`,
    },
  ];
}
