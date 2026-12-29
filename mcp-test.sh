set -eu
dir=$(mktemp -d /tmp/spmcp.XXXXXXXX)
echo "$dir"
cp -R "Social Planner.app" "$dir/Check.app"
dest="$dir/Check.app/Contents"
sed -e 's/NSHomeDirectory()+"/CommandLine.arguments[1]+"/' \
 -e 's/try schedule(a.*$/break/' \
 -e 's/UserDefaults.standard/UserDefaults(suiteName:"SPTest-"+String(ProcessInfo.processInfo.processIdentifier))!/g' \
 -e 's/guard p.runModal().*$/let u=URL(fileURLWithPath:CommandLine.arguments[1])/' main.swift > "$dir/main.swift"
cat >> "$dest/Resources/mcp.js" <<'TEST'
setTimeout(async()=>{
 await choose(true)
 workspace.profiles.push(newProfile('Test Studio'))
 await save()
},650)
TEST
swiftc -module-cache-path /tmp/formaswift "$dir/main.swift" -o "$dest/MacOS/Social Planner"
codesign -f -s - "$dir/Check.app"
"$dest/MacOS/Social Planner" "$dir" &
app=$!
trap 'kill "$app" 2>/dev/null || true' EXIT
SOCIAL_PLANNER_SOCKET="$dir/.social-planner/mcp.sock" node mcp-test.cjs "$dest/Resources/planner-mcp.cjs"
sqlite3 "$dir/SocialPlanner.sqlite" "SELECT rev,json_extract(body,'$.profiles[0].data.posts[0].name') FROM workspace"
