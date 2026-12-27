# The Android app
A small shell around the web version. `scripts/apk.sh` builds `out/the-magpie-room.apk` with the tools Ubuntu ships:

    sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
    KEYSTORE=/path/to/key.jks KEYPASS=... bash scripts/apk.sh

Every update has to be signed with the same key, or phones refuse to install it over the old one. Never commit the key. Raise `CODE` in the script with every version.
