# -*- coding: utf-8 -*-
"""Запускати ПІСЛЯ `npx cap add android`: підключає плагін друку, горизонтальну орієнтацію і видимість програм."""
import os, re, shutil, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app = os.path.join(root, "android", "app", "src", "main")
if not os.path.isdir(app):
    sys.exit("Немає папки android/. Спочатку виконайте: npx cap add android")
pkg_dir = os.path.join(app, "java", "com", "siotorg", "app")
os.makedirs(pkg_dir, exist_ok=True)
for f in ("MainActivity.java", "ShareToAppPlugin.java"):
    shutil.copy(os.path.join(root, "android-src", f), os.path.join(pkg_dir, f))
# FileProvider paths (кеш для чеків)
xml = os.path.join(app, "res", "xml"); os.makedirs(xml, exist_ok=True)
open(os.path.join(xml, "file_paths.xml"), "w", encoding="utf-8").write(
    '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '  <external-path name="my_images" path="." />\n  <cache-path name="my_cache_images" path="." />\n</paths>\n')
# Manifest
mp = os.path.join(app, "AndroidManifest.xml")
m = open(mp, encoding="utf-8").read()
if "screenOrientation" not in m:
    m = m.replace("<activity", '<activity\n            android:screenOrientation="sensorLandscape"', 1)
if "<queries>" not in m:
    m = m.replace("<application", '<queries>\n        <intent>\n            <action android:name="android.intent.action.SEND" />\n'
                  '            <data android:mimeType="image/*" />\n        </intent>\n    </queries>\n\n    <application', 1)
open(mp, "w", encoding="utf-8").write(m)
print("Android-проєкт підготовлено")
