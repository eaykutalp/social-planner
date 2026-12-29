set -eu
dir=$(mktemp -d)
echo "$dir"
cp -R "Social Planner.app" "$dir/Check.app"
dest="$dir/Check.app/Contents"
sed -e 's/NSHomeDirectory()+"/CommandLine.arguments[1]+"/' -e 's/try schedule(a.*$/break/' -e 's/UserDefaults.standard/UserDefaults(suiteName:"SPTest-"+String(ProcessInfo.processInfo.processIdentifier)+"")!/g' -e 's/guard p.runModal().*$/let u=URL(fileURLWithPath:CommandLine.arguments[cmd=="create" \&\& vault != nil ? 2 : 1])/' -e 's/NSWorkspace.shared.open(dir)/print(dir.path)/' -e '/switch cmd {/a\
   case "pass":print("Native smoke OK");exit(0)\
   case "fail":print(a);exit(1)
' main.swift > "$dir/main.swift"
cp node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2 "$dir/test.woff2"
sed -i '' '/case "pickFont":/,/case "storeFont","getFont":/c\
   case "pickFont":reply(["Test Font","woff2",try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]).appendingPathComponent("test.woff2")).base64EncodedString()],nil);return\
   case "storeFont","getFont":
' "$dir/main.swift"
cat native-test.js >> "$dest/Resources/app.js"
swiftc -module-cache-path /tmp/formaswift "$dir/main.swift" -o "$dest/MacOS/Social Planner"
codesign -f -s - "$dir/Check.app"
mkdir "$dir/other"
"$dest/MacOS/Social Planner" "$dir" "$dir/other"
sips -g pixelWidth -g pixelHeight "$dir"/Ciktilar/*/*/*.png
for movie in "$dir"/Ciktilar/*/*/*.mp4; do
 ffprobe -v error -show_entries stream=nb_frames,duration,width,height "$movie"
done
mkdir -p "$dir/legacy/Medya"
cp SocialPlanner-icon.png "$dir/legacy/Medya/old.png"
sqlite3 "$dir/legacy/Forma.sqlite" <<'SQL'
CREATE TABLE workspace(id INTEGER PRIMARY KEY,rev INTEGER,body TEXT);
INSERT INTO workspace VALUES(1,1,'{"version":1,"posts":[{"id":"old","name":"Eski paylaşım","date":"","time":"12:00","status":0,"type":"Reels","caption":"Merhaba"}],"ideas":[],"media":["old.png"],"kit":{"font":"Helvetica Neue","colors":["Test","#ffffff","#000000","#999999"]}}');
SQL
sed -i '' 's/location.hash==="#legacy"/true/' "$dest/Resources/app.js"
codesign -f -s - "$dir/Check.app"
"$dest/MacOS/Social Planner" "$dir/legacy" "$dir/other"
test "$(sqlite3 "$dir/legacy/Forma.sqlite" 'select rev from forma_v1')" = 1
echo "Legacy migration OK"
mkdir "$dir/prev"
sqlite3 "$dir/prev/SocialPlanner.sqlite" <<'SQL'
CREATE TABLE workspace(id INTEGER PRIMARY KEY,rev INTEGER,body TEXT);
INSERT INTO workspace VALUES(1,5,'{"version":2,"active":"12345678-1234-4321-9876-123456789abc","profiles":[{"id":"12345678-1234-4321-9876-123456789abc","name":"Test","folder":"test","channels":["Instagram","LinkedIn"],"data":{"posts":[{"id":"p","name":"Test","plans":[{"net":"Instagram","date":"2026-12-02","time":"10:00","caption":"A","status":2,"type":"Reels"},{"net":"LinkedIn","date":"2026-12-03","time":"17:00","caption":"B","status":3,"type":"Post"}]}],"ideas":[],"media":[],"kit":{"font":"Helvetica Neue","colors":["Test","#ffffff","#000000","#aaaaaa"]}}}]}');
SQL
"$dest/MacOS/Social Planner" "$dir/prev" "$dir/other"
test "$(sqlite3 "$dir/prev/SocialPlanner.sqlite" 'select rev from planner_v2')" = 5
echo "Platform merge OK"
