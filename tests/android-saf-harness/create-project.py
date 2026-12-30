from pathlib import Path
import os, shutil
here = Path(__file__).resolve().parent
repo = here.parents[1]
p = Path(os.environ['TMPDIR']) / 'kochfreude-saf-harness-build'
p.mkdir(parents=True, exist_ok=True)
shutil.copytree(repo/'node_modules/@capacitor/android/capacitor', p/'capacitor', dirs_exist_ok=True, ignore=shutil.ignore_patterns('build', '.gradle'))
shutil.copytree(repo/'android/gradle', p/'gradle', dirs_exist_ok=True)
shutil.copy2(repo/'android/gradlew', p/'gradlew')
for d in ['app/src/main/java/de/kochfreude/app', 'app/src/main/assets/public']:
    (p/d).mkdir(parents=True, exist_ok=True)
shutil.copy2(repo/'android/app/src/main/java/de/kochfreude/app/BackupExportPlugin.java', p/'app/src/main/java/de/kochfreude/app/BackupExportPlugin.java')
shutil.copy2(here/'MainActivity.java', p/'app/src/main/java/de/kochfreude/app/MainActivity.java')
shutil.copy2(here/'index.html', p/'app/src/main/assets/public/index.html')
shutil.copy2(here/'harness.js', p/'app/src/main/assets/public/harness.js')
(p/'app/src/main/assets/capacitor.config.json').write_text('{"appId":"de.kochfreude.saftest","appName":"SAF Test","webDir":"public"}\n')
(p/'settings.gradle').write_text("pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }\nrootProject.name = 'SafHarness'\ninclude ':app', ':capacitor'\n")
(p/'build.gradle').write_text("buildscript { repositories { google(); mavenCentral() }; dependencies { classpath 'com.android.tools.build:gradle:8.2.1' } }\nallprojects { repositories { google(); mavenCentral() } }\n")
(p/'gradle.properties').write_text('android.useAndroidX=true\norg.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\n')
(p/'app/build.gradle').write_text('''apply plugin: 'com.android.application'
android {
 namespace 'de.kochfreude.app'
 compileSdk 34
 defaultConfig { applicationId 'de.kochfreude.saftest'; minSdk 24; targetSdk 34; versionCode 1; versionName '1.0' }
 compileOptions { sourceCompatibility JavaVersion.VERSION_17; targetCompatibility JavaVersion.VERSION_17 }
}
dependencies { implementation project(':capacitor'); implementation 'androidx.appcompat:appcompat:1.6.1'; implementation 'androidx.activity:activity:1.8.0' }
''')
(p/'app/src/main/res/values').mkdir(parents=True, exist_ok=True)
(p/'app/src/main/res/values/styles.xml').write_text('<resources><style name="AppTheme" parent="Theme.AppCompat.Light.NoActionBar"/></resources>\n')
(p/'app/src/main/assets/capacitor.plugins.json').write_text('[]\n')
(p/'app/src/main/AndroidManifest.xml').write_text('''<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />
<application android:label="SAF Test (synthetisch)" android:allowBackup="false" android:theme="@style/AppTheme">
<activity android:name="de.kochfreude.app.MainActivity" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity>
</application></manifest>\n''')
print(p)
