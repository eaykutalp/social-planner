set -eu
cd "$(dirname "$0")"
dest="Social Planner.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources"
swiftc -module-cache-path /tmp/formaswift main.swift -o "$dest/MacOS/Social Planner"
cat > "$dest/Info.plist" <<'XML'
<plist version="1.0"><dict><key>CFBundleName</key><string>Social Planner</string><key>CFBundleIdentifier</key><string>local.socialplanner.studio</string><key>CFBundleExecutable</key><string>Social Planner</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleIconFile</key><string>SocialPlanner</string><key>CFBundleShortVersionString</key><string>1.0.0</string><key>CFBundleVersion</key><string>1</string></dict></plist>
XML
for file in ui/*; do cp "$file" "$dest/Resources/"; done
cp node_modules/konva/konva.min.js node_modules/lucide/dist/umd/lucide.min.js "$dest/Resources/"
for dep in konva lucide simple-icons; do cp node_modules/$dep/LICENSE* "$dest/Resources/$dep.txt"; done
codesign --force --sign - "Social Planner.app"
