# ALAASMART repair branch

This branch contains isolated build and Android packaging fixes. The original `main` branch remains unchanged while the APK pipeline is verified.

Android SDK package list is passed as separate lines to sdkmanager.

CI now uses the current Android SDK setup action and installs API 35 build tools separately.
