#!/bin/bash
# SaaSFlow - uninstall for macOS
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.saasflow.ae"
if [ -d "$DEST" ]; then rm -rf "$DEST"; echo "  SaaSFlow was removed. Restart After Effects."; else echo "  SaaSFlow is not installed for this user."; fi
echo "  Layers you already animated keep working: their expressions do not need the panel."
read -r -p "  Press Enter to close. " _
