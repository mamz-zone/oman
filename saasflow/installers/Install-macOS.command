#!/bin/bash
# SaaSFlow - install for macOS (Intel and Apple Silicon). Double-click this file.
# If macOS says it cannot verify the file: System Settings > Privacy & Security > Open Anyway
# (macOS 14 and earlier: right-click the file > Open). Or type "bash " in Terminal, drag this file in, press Return.
cd "$(dirname "$0")" || exit 1
SRC="$PWD/com.saasflow.ae"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.saasflow.ae"
echo
echo "  SaaSFlow 1.1 - free motion toolkit for After Effects"
echo
if [ ! -f "$SRC/CSXS/manifest.xml" ]; then
  echo "  The folder com.saasflow.ae was not found next to this file. Extract the whole ZIP first."
  echo "  If macOS asked to let Terminal open this folder (Downloads, Desktop...), allow it and run this file again."
  read -r -p "  Press Enter to close. " _
  exit 1
fi
echo "  1/2  Allowing unsigned panels in After Effects (PlayerDebugMode)..."
for v in 9 10 11 12 13 14 15 16; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
echo "  2/2  Copying the panel to:"
echo "       $DEST"
mkdir -p "$(dirname "$DEST")"
rm -rf "$DEST"
cp -R "$SRC" "$DEST" || { echo "  The copy failed. If macOS asked to let Terminal open this folder, allow it and run this file again."; read -r -p "  Press Enter to close. " _; exit 1; }
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null
echo
echo "  Done. Restart After Effects, then open Window > Extensions > SaaSFlow."
read -r -p "  Press Enter to close. " _
