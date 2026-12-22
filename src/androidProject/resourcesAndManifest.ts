import type { AndroidProjectFile } from '../types/instants';

function widgetInfoXml(
  widthDp: number,
  heightDp: number,
  targetCellW: number,
  targetCellH: number,
  descriptionRes: string
): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="${widthDp}dp"
    android:minHeight="${heightDp}dp"
    android:targetCellWidth="${targetCellW}"
    android:targetCellHeight="${targetCellH}"
    android:minResizeWidth="40dp"
    android:minResizeHeight="40dp"
    android:maxResizeWidth="500dp"
    android:maxResizeHeight="500dp"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:updatePeriodMillis="0"
    android:initialLayout="@layout/widget_loading"
    android:description="@string/${descriptionRes}"
    android:configure="com.instantsnotes.app.widget.WidgetConfigActivity"
    android:widgetFeatures="reconfigurable|configuration_optional" />
`;
}

export function getResourcesAndManifestFiles(): AndroidProjectFile[] {
  return [
    {
      path: 'app/src/main/AndroidManifest.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Déclaration des activités, des 5 widgets natifs et du receiver post-redémarrage.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <application
        android:name=".InstantsNotesApplication"
        android:allowBackup="true"
        android:icon="@drawable/ic_launcher_foreground"
        android:label="@string/app_name"
        android:roundIcon="@drawable/ic_launcher_foreground"
        android:supportsRtl="true"
        android:theme="@style/Theme.InstantsNotes">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Écran de configuration affiché lors de l'ajout ou reconfiguration d'un widget -->
        <activity
            android:name=".widget.WidgetConfigActivity"
            android:exported="true"
            android:theme="@style/Theme.InstantsNotes">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" />
            </intent-filter>
        </activity>

        <!-- Mini-dialogue transparent pour l'édition rapide depuis le widget -->
        <activity
            android:name=".widget.QuickEditActivity"
            android:exported="false"
            android:excludeFromRecents="true"
            android:theme="@style/Theme.InstantsNotes.Dialog" />

        <!-- 5 formats de widgets indépendants -->
        <receiver
            android:name=".widget.InstantsWidget1x1Receiver"
            android:exported="true"
            android:label="@string/widget_label_1x1">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_1x1" />
        </receiver>

        <receiver
            android:name=".widget.InstantsWidget2x1Receiver"
            android:exported="true"
            android:label="@string/widget_label_2x1">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_2x1" />
        </receiver>

        <receiver
            android:name=".widget.InstantsWidget2x2Receiver"
            android:exported="true"
            android:label="@string/widget_label_2x2">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_2x2" />
        </receiver>

        <receiver
            android:name=".widget.InstantsWidget4x2Receiver"
            android:exported="true"
            android:label="@string/widget_label_4x2">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_4x2" />
        </receiver>

        <receiver
            android:name=".widget.InstantsWidget4x4Receiver"
            android:exported="true"
            android:label="@string/widget_label_4x4">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info_4x4" />
        </receiver>

        <!-- Restauration et rafraîchissement des widgets après redémarrage -->
        <receiver
            android:name=".widget.BootCompletedReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>

    </application>
</manifest>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Chaînes de caractères en français pour l’application et les 5 widgets.',
      content: `<resources>
    <string name="app_name">Instants Notes</string>
    <string name="widget_label_1x1">Instants Notes — 1 × 1</string>
    <string name="widget_label_2x1">Instants Notes — 2 × 1</string>
    <string name="widget_label_2x2">Instants Notes — 2 × 2</string>
    <string name="widget_label_4x2">Instants Notes — 4 × 2</string>
    <string name="widget_label_4x4">Instants Notes — 4 × 4</string>
    <string name="widget_desc_1x1">Pastille Liquid Glass rapide pour une note ou un compteur de tâches.</string>
    <string name="widget_desc_2x1">Bandeau compact Liquid Glass avec aperçu de note ou tâche prioritaire.</string>
    <string name="widget_desc_2x2">Widget carré Liquid Glass avec cases à cocher interactives.</string>
    <string name="widget_desc_4x2">Large widget Liquid Glass redimensionnable pour notes ou listes.</string>
    <string name="widget_desc_4x4">Grand widget Liquid Glass affichant une note complète ou toute la liste.</string>
    <string name="widget_loading">Chargement du widget…</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Thèmes Android Material 3 et dialogue transparent pour l’édition rapide.',
      content: `<resources>
    <style name="Theme.InstantsNotes" parent="android:Theme.Material.Light.NoActionBar" />

    <style name="Theme.InstantsNotes.Dialog" parent="android:Theme.Material.Light.Dialog.NoActionBar">
        <item name="android:windowIsTranslucent">true</item>
        <item name="android:windowBackground">@android:color/transparent</item>
        <item name="android:backgroundDimEnabled">true</item>
        <item name="android:backgroundDimAmount">0.45</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/src/main/res/layout/widget_loading.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Mise en page transitoire affichée avant le premier rendu Glance.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_loading_bg"
    android:padding="12dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_gravity="center"
        android:text="@string/widget_loading"
        android:textColor="#E6EDF7"
        android:textSize="13sp" />
</FrameLayout>
`,
    },
    {
      path: 'app/src/main/res/drawable/widget_loading_bg.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Fond translucide par défaut pendant l’initialisation.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="24dp" />
    <solid android:color="#A6101B2D" />
    <stroke android:width="1dp" android:color="#66FFFFFF" />
</shape>
`,
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Icône vectorielle sobre Liquid Glass d’Instants Notes.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0F5CE0"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#33FFFFFF"
        android:strokeColor="#CCFFFFFF"
        android:strokeWidth="2.5"
        android:pathData="M30,24 L78,24 A10,10 0 0 1 88,34 L88,74 A10,10 0 0 1 78,84 L30,84 A10,10 0 0 1 20,74 L20,34 A10,10 0 0 1 30,24 Z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M33,40h42v4.5h-42z M33,52h34v4.5h-34z M33,64h24v4.5h-24z" />
</vector>
`,
    },
    {
      path: 'app/src/main/res/xml/widget_info_1x1.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Métadonnées AppWidgetProvider format 1 × 1 redimensionnable.',
      content: widgetInfoXml(40, 40, 1, 1, 'widget_desc_1x1'),
    },
    {
      path: 'app/src/main/res/xml/widget_info_2x1.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Métadonnées AppWidgetProvider format 2 × 1 redimensionnable.',
      content: widgetInfoXml(110, 40, 2, 1, 'widget_desc_2x1'),
    },
    {
      path: 'app/src/main/res/xml/widget_info_2x2.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Métadonnées AppWidgetProvider format 2 × 2 redimensionnable.',
      content: widgetInfoXml(110, 110, 2, 2, 'widget_desc_2x2'),
    },
    {
      path: 'app/src/main/res/xml/widget_info_4x2.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Métadonnées AppWidgetProvider format 4 × 2 redimensionnable.',
      content: widgetInfoXml(250, 110, 4, 2, 'widget_desc_4x2'),
    },
    {
      path: 'app/src/main/res/xml/widget_info_4x4.xml',
      category: 'Ressources XML',
      language: 'xml',
      summary: 'Métadonnées AppWidgetProvider format 4 × 4 redimensionnable.',
      content: widgetInfoXml(250, 250, 4, 4, 'widget_desc_4x4'),
    },
  ];
}
