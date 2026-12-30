from pathlib import Path
import shutil, os
repo=Path(__file__).resolve().parents[2]; p=Path(os.environ['TMPDIR'])/'kochfreude-ocr-harness-build'; p.mkdir(parents=True,exist_ok=True)
for d in ['app/src/main/java/de/kochfreude/app','app/src/androidTest/java/de/kochfreude/app','app/src/androidTest/assets/scan']: (p/d).mkdir(parents=True,exist_ok=True)
shutil.copytree(repo/'node_modules/@capacitor/android/capacitor',p/'capacitor',dirs_exist_ok=True,ignore=shutil.ignore_patterns('build','.gradle'))
shutil.copytree(repo/'android/gradle',p/'gradle',dirs_exist_ok=True); shutil.copy2(repo/'android/gradlew',p/'gradlew')
shutil.copy2(repo/'android/app/src/main/java/de/kochfreude/app/OcrPlugin.java',p/'app/src/main/java/de/kochfreude/app/OcrPlugin.java')
shutil.copy2(repo/'tests/android-ocr-harness/OcrDeviceTest.java',p/'app/src/androidTest/java/de/kochfreude/app/OcrDeviceTest.java')
for n in ['gerade.png','schraeg.png','schatten.png','zweispaltig.png','mengen.png']: shutil.copy2(repo/'tests/fixtures/scan'/n,p/'app/src/androidTest/assets/scan'/n)
(p/'settings.gradle').write_text("pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }\nrootProject.name = 'OcrHarness'\ninclude ':app', ':capacitor'\n")
(p/'build.gradle').write_text("buildscript { repositories { google(); mavenCentral() }; dependencies { classpath 'com.android.tools.build:gradle:8.2.1' } }\nallprojects { repositories { google(); mavenCentral() } }\n")
(p/'gradle.properties').write_text('android.useAndroidX=true\norg.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\n')
(p/'app/build.gradle').write_text('''apply plugin: 'com.android.application'
android {
 namespace 'de.kochfreude.app'
 compileSdk 34
 defaultConfig { applicationId 'de.kochfreude.ocrharness'; testApplicationId 'de.kochfreude.ocrharness.test'; minSdk 24; targetSdk 34; versionCode 1; versionName '1.0'; testInstrumentationRunner 'androidx.test.runner.AndroidJUnitRunner' }
 compileOptions { sourceCompatibility JavaVersion.VERSION_17; targetCompatibility JavaVersion.VERSION_17 }
}
dependencies {
 implementation project(':capacitor')
 implementation 'com.google.mlkit:text-recognition:16.0.1'
 androidTestImplementation 'androidx.test.ext:junit:1.1.5'
 androidTestImplementation 'androidx.test:runner:1.5.2'
}
''')
(p/'app/src/main/AndroidManifest.xml').write_text('<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:label="OCR Harness" /></manifest>\n')
print(p)
