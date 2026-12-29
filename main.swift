import UserNotifications
import Cocoa
import WebKit
import SQLite3
import UniformTypeIdentifiers
let fm=FileManager.default
struct Problem: LocalizedError {
 let message:String
 init(_ s:String){message=s}
 var errorDescription:String? {message}
}
class Vault {
 var db:OpaquePointer?
 let root:URL
 var rev:Int32=0
 init(_ u:URL,create:Bool)throws {
  root=u
  let legacy=u.appendingPathComponent("Forma.sqlite").path
  let current=u.appendingPathComponent("SocialPlanner.sqlite").path
  let path=fm.fileExists(atPath:current) || !fm.fileExists(atPath:legacy) ? current : legacy
  guard fm.fileExists(atPath:path) != create else {throw Problem(create ? "Bu klasörde kasa var. Mevcut kasayı aç." : "SocialPlanner.sqlite veya Forma.sqlite bulunamadı. Kasanın ana klasörünü seç.")}
  guard sqlite3_open_v2(path,&db,SQLITE_OPEN_READWRITE | (create ? SQLITE_OPEN_CREATE:0),nil)==SQLITE_OK else {throw Problem("Kasa açılamadı.")}
  sqlite3_busy_timeout(db,1500)
  if create {try exec("CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT); INSERT INTO workspace VALUES(1,0,'null')")}
  _=try read()
  for folder in ["Medya","Ciktilar"] {try fm.createDirectory(at:u.appendingPathComponent(folder),withIntermediateDirectories:true)}
 }
 deinit {sqlite3_close(db)}
 func exec(_ q:String)throws {
  if sqlite3_exec(db,q,nil,nil,nil) != SQLITE_OK {throw Problem(String(cString:sqlite3_errmsg(db)))}
 }
 func read()throws->String{
  var s:OpaquePointer?
  defer{sqlite3_finalize(s)}
  guard sqlite3_prepare_v2(db,"SELECT rev,body FROM workspace WHERE id=1",-1,&s,nil)==SQLITE_OK, sqlite3_step(s)==SQLITE_ROW, let data=sqlite3_column_text(s,1) else {throw Problem("Geçersiz kasa.")}
  rev=sqlite3_column_int(s,0)
  return String(cString:data)
 }
 // A snapshot of the previous format stays available even after subsequent edits.
 func preserveLegacy(version:Int=1) throws {
  if version==2 {
   try exec("CREATE TABLE IF NOT EXISTS planner_v2(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT); INSERT OR IGNORE INTO planner_v2 SELECT id,rev,body FROM workspace WHERE id=1")
   return
  }
  try exec("CREATE TABLE IF NOT EXISTS forma_v1(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT); INSERT OR IGNORE INTO forma_v1 SELECT id,rev,body FROM workspace WHERE id=1")
 }
 func save(_ body:String)throws {
  var s:OpaquePointer?
  defer {sqlite3_finalize(s)}
  guard sqlite3_prepare_v2(db,"UPDATE workspace SET rev=rev+1,body=? WHERE id=1 AND rev=?",-1,&s,nil)==SQLITE_OK else {throw Problem("Kasa yazılamıyor.")}
  sqlite3_bind_text(s,1,body,-1,unsafeBitCast(-1,to:sqlite3_destructor_type.self))
  sqlite3_bind_int(s,2,rev)
  guard sqlite3_step(s)==SQLITE_DONE, sqlite3_changes(db)==1 else {throw Problem("Kayıt başarısız. Disk alanını veya başka açık Social Planner penceresini kontrol et.")}
  rev+=1
 }
 func profileFolder(_ directory:String,_ key:String) throws -> URL {
  guard key.range(of:"^[a-z0-9-]{1,100}$",options:.regularExpression) != nil else {throw Problem("Geçersiz profil klasörü.")}
  let url=root.appendingPathComponent(directory).appendingPathComponent(key)
  try fm.createDirectory(at:url,withIntermediateDirectories:true)
  return url
 }
 func file(_ name:String,profile:String,legacy:Bool=false)throws->URL {
  guard name.range(of:"^[a-zA-Z0-9-]+[.]png$",options:.regularExpression) != nil else {throw Problem("Geçersiz dosya")}
  let url=try profileFolder("Medya",profile).appendingPathComponent(name)
  if legacy && !fm.fileExists(atPath:url.path) {return root.appendingPathComponent("Medya").appendingPathComponent(name)}
  return url
 }
}
// Private, same-user socket. One request per connection, processed serially.
final class PlannerBridge {
 static let path = NSHomeDirectory()+"/.social-planner/mcp.sock"
 let queue=DispatchQueue(label:"local.socialplanner.bridge",qos:.userInitiated)
 var listener:Int32 = -1
 weak var web:WKWebView?
 func start(_ view:WKWebView) {
  web=view
  let path=Self.path,dir=(path as NSString).deletingLastPathComponent
  do {
   try fm.createDirectory(atPath:dir,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
   let attrs=try fm.attributesOfItem(atPath:dir)
   guard attrs[.type] as? FileAttributeType == .typeDirectory,attrs[.ownerAccountID] as? UInt32 == getuid() else {return}
   try fm.setAttributes([.posixPermissions:0o700],ofItemAtPath:dir)
  } catch {NSLog("MCP: %@",error.localizedDescription);return}
  var addr=sockaddr_un()
  addr.sun_family=sa_family_t(AF_UNIX)
  let length=socklen_t(MemoryLayout<sockaddr_un>.size)
  guard path.utf8.count<MemoryLayout.size(ofValue:addr.sun_path) else{return}
  withUnsafeMutableBytes(of:&addr.sun_path){$0.copyBytes(from:path.utf8)}
  let fd=socket(AF_UNIX,SOCK_STREAM,0)
  guard fd>=0 else{return}
  let ok=withUnsafePointer(to:&addr){ptr in
   ptr.withMemoryRebound(to:sockaddr.self,capacity:1){sa in
    if bind(fd,sa,length) != 0 {
     guard errno==EADDRINUSE else{return false}
     let probe=socket(AF_UNIX,SOCK_STREAM,0)
     defer{close(probe)}
     guard connect(probe,sa,length) != 0,errno==ECONNREFUSED else{return false}
     guard unlink(path)==0,bind(fd,sa,length)==0 else{return false}
    }
    return listen(fd,8)==0
   }
  }
  guard ok else{close(fd);return}
  listener=fd
  queue.async {
   while true {
    let client=accept(fd,nil,nil)
    if client<0 {if errno==EINTR {continue};return}
    self.serve(client)
    close(client)
   }
  }
 }
 private func serve(_ fd:Int32){
  var user:uid_t=0,group:gid_t=0
  guard getpeereid(fd,&user,&group)==0,user==getuid() else{return}
  var timeout=timeval(tv_sec:5,tv_usec:0),yes:Int32=1
  setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,socklen_t(MemoryLayout<timeval>.size))
  setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,socklen_t(MemoryLayout<timeval>.size))
  setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,4)
  var data=Data(),buffer=[UInt8](repeating:0,count:16384)
  while data.count<14680064 {
   let n=recv(fd,&buffer,16384,0)
   if n<=0{return}
   data.append(contentsOf:buffer.prefix(n))
   if data.last==10{break}
  }
  guard data.count<=14680064,let request=String(data:data,encoding:.utf8) else{return}
  let done=DispatchSemaphore(value:0)
  var response="{\"error\":\"Uygulama hazır değil.\"}"
  DispatchQueue.main.async {
   self.web?.callAsyncJavaScript("return await window.plannerMCP(request)",arguments:["request":request],in:nil,in:.page){result in
    if case .success(let value)=result,let text=value as? String {response=text}
    done.signal()
   }
  }
  guard done.wait(timeout:.now()+150) == .success else{return}
  Data(response.utf8).withUnsafeBytes{bytes in
   var pos=0
   while pos<bytes.count {
    let n=send(fd,bytes.baseAddress!.advanced(by:pos),bytes.count-pos,0)
    if n<=0{break}
    pos+=n
   }
  }
 }
}

class Host:NSObject,UNUserNotificationCenterDelegate,NSWindowDelegate,NSApplicationDelegate,WKScriptMessageHandlerWithReply,WKUIDelegate {
 let bridge=PlannerBridge()
 var window:NSWindow!, web:WKWebView!, vault:Vault?
 func applicationDidFinishLaunching(_ n:Notification){
  UNUserNotificationCenter.current().delegate=self
  let menu=NSMenu()
  for (name,items) in [("Social Planner",[("Social Planner’dan Çık","terminate:","q")]),("Düzen",[("Geri Al","undo:","z"),("Kes","cut:","x"),("Kopyala","copy:","c"),("Yapıştır","paste:","v"),("Tümünü Seç","selectAll:","a")]),("Pencere",[("Küçült","performMiniaturize:","m"),("Kapat","performClose:","w")])] {
   let sub=NSMenu(title:name);menu.addItem(withTitle:name,action:nil,keyEquivalent:"").submenu=sub
   for (title,sel,key) in items {sub.addItem(withTitle:title,action:NSSelectorFromString(sel),keyEquivalent:key)}
  }
  NSApp.mainMenu=menu
  let config=WKWebViewConfiguration()
  config.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"planner")
  web=WKWebView(frame:.zero,configuration:config);web.uiDelegate=self
  window=NSWindow(contentRect:NSRect(x:0,y:0,width:1320,height:830),styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
  window.isReleasedWhenClosed=false;window.delegate=self;window.minSize=NSSize(width:980,height:650);window.title="Social Planner";window.contentView=web;window.center();window.setFrameAutosaveName("SocialPlannerMain")
  window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
  let url=Bundle.main.resourceURL!.appendingPathComponent("index.html")
  bridge.start(web)
  web.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
 }
 func userNotificationCenter(_ center:UNUserNotificationCenter,willPresent notification:UNNotification,withCompletionHandler done:@escaping (UNNotificationPresentationOptions)->Void){
  done([.banner,.list])
 }
 var scheduleKey=""
 func schedule(_ json:String)throws{
  if scheduleKey==json{return}
  let rows=try JSONDecoder().decode([[String]].self,from:Data(json.utf8))
  let center=UNUserNotificationCenter.current()
  center.removeAllPendingNotificationRequests()
  scheduleKey=json
  for row in rows.prefix(60) where row.count==4 {
   guard let seconds=Double(row[3]),seconds>Date().timeIntervalSince1970 else{continue}
   let c=UNMutableNotificationContent()
   c.title=row[1]+" · Paylaşım zamanı"
   c.body=row[2]
   let date=Calendar.current.dateComponents([.year,.month,.day,.hour,.minute],from:Date(timeIntervalSince1970:seconds))
   let trigger=UNCalendarNotificationTrigger(dateMatching:date,repeats:false)
   center.add(UNNotificationRequest(identifier:row[0],content:c,trigger:trigger)){error in
    if let error=error {DispatchQueue.main.async {
     self.scheduleKey=""
     self.web.evaluateJavaScript("toast('Bazı bildirimler planlanamadı.')")
     NSLog("%@",error.localizedDescription)
    }}
   }
  }
 }
 func windowShouldClose(_ sender:NSWindow)->Bool {NSApp.terminate(nil);return false}
 func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{
  web.callAsyncJavaScript("document.activeElement?.blur(); if(typeof writing==='undefined')return true; await writing; return !failed && !busy",arguments:[:],in:nil,in:.page){ result in
   if case .success(let value)=result,value as? Bool == false {
    let a=NSAlert();a.messageText="Bekleyen kayıt var";a.informativeText="Son değişikliklerin kaybolmaması için işlemi tamamla veya kaydı tekrar dene."
    a.addButton(withTitle:"Geri dön");a.addButton(withTitle:"Kaydetmeden çık")
    sender.reply(toApplicationShouldTerminate:a.runModal() == .alertSecondButtonReturn)
   }else{sender.reply(toApplicationShouldTerminate:true)}
  }
  return .terminateLater
 }
 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
 func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping ([URL]?)->Void){
  let p=NSOpenPanel();p.allowedContentTypes=[.image];p.allowsMultipleSelection=parameters.allowsMultipleSelection
  p.beginSheetModal(for:window){completionHandler($0 == .OK ? p.urls:nil)}
 }
 func userContentController(_ c:WKUserContentController,didReceive msg:WKScriptMessage,replyHandler reply:@escaping (Any?,String?)->Void){
  guard msg.frameInfo.isMainFrame,let a=msg.body as? [String],let cmd=a.first else {reply(nil,"Geçersiz işlem");return}
  do{
   if cmd=="open" || cmd=="create" || cmd=="restore" {
    let folder:URL
    if cmd=="restore" {
     guard let last=UserDefaults.standard.url(forKey:"lastVault") else {reply(false,nil);return}
     folder=last
    } else {
    let p=NSOpenPanel();p.canChooseFiles=false;p.canChooseDirectories=true;p.canCreateDirectories=true;p.prompt=cmd=="create" ? "Burada kasa oluştur":"Kasayı aç"
    guard p.runModal() == .OK, let u=p.url else {reply(false,nil);return}
     folder=u
    }
    let u=folder
    let v=try Vault(u,create:cmd=="create")
    let body=try v.read()
    if body != "null" {
     let invalid=Problem("Kasa sürümü veya profil bilgileri uyumsuz.")
     guard let obj=try JSONSerialization.jsonObject(with:Data(body.utf8)) as? [String:Any] else {throw invalid}
     func validData(_ data:[String:Any])->Bool {
      data["posts"] is [[String:Any]] && data["ideas"] is [[String:Any]] && data["media"] is [String] && data["kit"] is [String:Any]
     }
     switch obj["version"] as? Int {
     case 1:
      guard validData(obj) else {throw invalid}
      try v.preserveLegacy()
     case 2,3:
      guard let profiles=obj["profiles"] as? [[String:Any]],!profiles.isEmpty,
            let active=obj["active"] as? String else {throw invalid}
      var ids=Set<String>(),folders=Set<String>()
      for profile in profiles {
       guard let id=profile["id"] as? String,UUID(uuidString:id) != nil,ids.insert(id).inserted,
             let folder=profile["folder"] as? String,folder.range(of:"^[a-z0-9-]{1,100}$",options:.regularExpression) != nil,
             folders.insert(folder).inserted,profile["name"] is String,
             let data=profile["data"] as? [String:Any],validData(data) else {throw invalid}
      }
      guard ids.contains(active) else {throw invalid}
      if obj["version"] as? Int == 2 {try v.preserveLegacy(version:2)}
     default:throw invalid
     }
    }
    UserDefaults.standard.set(u,forKey:"lastVault")
    vault=v;window.title="Social Planner — "+u.lastPathComponent
    reply([u.lastPathComponent,body,fm.fileExists(atPath:u.appendingPathComponent("SocialPlanner.sqlite").path) ? "SocialPlanner.sqlite":"Forma.sqlite"],nil);return
   }
   guard let v=vault else {throw Problem("Kasa seçilmeli.")}
   switch cmd {
   case "mcpConfig":
    guard bridge.listener>=0 else{throw Problem("MCP bağlantısı açılamadı. Diğer Social Planner pencerelerini kapatıp tekrar aç.")}
    let file=Bundle.main.resourceURL!.appendingPathComponent("planner-mcp.cjs").path
    let config=["mcpServers":["social-planner":["command":"/opt/homebrew/bin/node","args":[file]]]]
    reply(String(data:try JSONSerialization.data(withJSONObject:config,options:[.prettyPrinted,.withoutEscapingSlashes]),encoding:.utf8),nil);return
   case "save":guard a.count==2 else {throw Problem("Kayıt verisi eksik.")};try v.save(a[1])
   case "put":guard a.count==4,let bytes=Data(base64Encoded:a[2]) else{throw Problem("Geçersiz görsel")};try bytes.write(to:v.file(a[1],profile:a[3]),options:.atomic)
   case "get":guard a.count==4 else {throw Problem("Medya bilgisi eksik.")};reply(try Data(contentsOf:v.file(a[1],profile:a[2],legacy:a[3]=="legacy")).base64EncodedString(),nil);return
   case "pickFont":
    let panel=NSOpenPanel()
    panel.allowedContentTypes=["ttf","otf","woff","woff2"].compactMap{UTType(filenameExtension:$0)}
    panel.prompt="Yazı tipi ekle"
    guard panel.runModal() == .OK,let url=panel.url else {reply(false,nil);return}
    guard let size=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize,size<=20*1024*1024 else {throw Problem("En fazla 20 MB yazı tipi ekleyebilirsin.")}
    reply([url.deletingPathExtension().lastPathComponent,url.pathExtension.lowercased(),try Data(contentsOf:url).base64EncodedString()],nil);return
   case "storeFont","getFont":
    guard a.count==(cmd=="getFont" ? 3 : 4),
      a[2].range(of:"^[a-zA-Z0-9-]+[.](woff2?|ttf|otf)$",options:.regularExpression) != nil else {throw Problem("Geçersiz yazı tipi.")}
    let url=try v.profileFolder("Fontlar",a[1]).appendingPathComponent(a[2])
    if cmd=="getFont" {reply(try Data(contentsOf:url).base64EncodedString(),nil);return}
    guard let bytes=Data(base64Encoded:a[3]) else {throw Problem("Yazı tipi okunamadı.")}
    try bytes.write(to:url,options:.atomic)
   case "export","mcpExport":
    guard a.count>=6, a[1].range(of:"^[a-z0-9-]{1,100}$",options:.regularExpression) != nil else {throw Problem("Klasör adı geçersiz.")}
    let folder=try v.profileFolder("Ciktilar",a[4])
    var dir=folder.appendingPathComponent(a[1]),n=1
    while fm.fileExists(atPath:dir.path){n+=1;dir=folder.appendingPathComponent(a[1]+"-"+String(n))}
    try fm.createDirectory(at:dir,withIntermediateDirectories:false)
    let animated = a[2]=="video" && a.count>=8
    let panel = dir.appendingPathComponent(".panel.png")
    for (i,png) in a.dropFirst(5).dropLast(animated ? 1 : 0).enumerated(){
     guard let bytes=Data(base64Encoded:png) else{throw Problem("Geçersiz PNG")}
     try bytes.write(to:dir.appendingPathComponent(String(format:"%02d.png",i+1)))
    }
    if animated {
     let process=Process()
     process.currentDirectoryURL=dir
     process.executableURL=URL(fileURLWithPath:"/opt/homebrew/bin/ffmpeg")
     let frames=a[3].split(separator:",").compactMap{Int($0)}
     guard frames.count==150, frames.allSatisfy({(0...1080).contains($0)}) else {throw Problem("Geçersiz animasyon")}
     let terms=frames.enumerated().map{ "eq(n,\($0.offset+1))*\($0.element)" }
     let offset=stride(from:0,to:terms.count,by:15).map{ "(" + terms[$0..<($0+15)].joined(separator:"+") + ")" }.joined(separator:"+")
     let graph="[1:v]format=rgb24,drawbox=color=white:t=3[panel];[0:v][panel]overlay=x='main_w*(1-(\(offset))/1080)':y=0:format=rgb,pad=ceil(iw/2)*2:ceil(ih/2)*2,format=rgb24,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
     process.arguments=["-nostdin","-v","error","-loop","1","-framerate","30","-i","01.png","-loop","1","-framerate","30","-i",panel.lastPathComponent,"-filter_complex",graph,"-frames:v","150","-an","-c:v","libx264","-profile:v","high","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-preset","medium","-crf","8","-movflags","+faststart","01.mp4"]
     let destination=dir
     process.terminationHandler={ proc in
      DispatchQueue.main.async {
       try? fm.removeItem(at:panel)
       if proc.terminationStatus==0 {
        do {try fm.removeItem(at:destination.appendingPathComponent("01.png"))}
        catch {reply(nil,error.localizedDescription);return}
        let dir=destination
        if a[0]=="export" {NSWorkspace.shared.open(dir)}
        reply(dir.path,nil)
       }else{reply(nil,"Video oluşturulamadı. PNG sayfaları klasörde saklandı.")}
      }
     }
     guard let bytes=Data(base64Encoded:a[a.count-1]) else{throw Problem("Geçersiz PNG")}
     try bytes.write(to:panel,options:.atomic)
     do {try process.run()} catch {try? fm.removeItem(at:panel);throw error}
     return
    }
    if cmd=="export" {NSWorkspace.shared.open(dir)}
    reply(dir.path,nil);return
   case "show":NSWorkspace.shared.open(v.root)
   case "copyText" where a.count==2:
    NSPasteboard.general.clearContents()
    NSPasteboard.general.setString(a[1],forType:.string)
   case "permission":
    UNUserNotificationCenter.current().requestAuthorization(options:[.alert]) { ok,error in
     DispatchQueue.main.async{ reply(ok,error?.localizedDescription) }
    }
    return
   case "notify" where a.count==2:try schedule(a[1])
   case "alert":let alert=NSAlert();alert.messageText="Paylaşım zamanı";alert.informativeText=a[1];NSApp.requestUserAttention(.informationalRequest);alert.beginSheetModal(for:window)
   default:throw Problem("Bilinmeyen işlem")
   }
   reply(true,nil)
  }catch{reply(nil,error.localizedDescription)}
 }
}
if CommandLine.arguments.contains("--test"){
 let dir=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
 try fm.createDirectory(at:dir,withIntermediateDirectories:true)
 let a=try Vault(dir,create:true)
 try a.save("hello 👋")
 let b=try Vault(dir,create:false)
 let result=try b.read();precondition(result=="hello 👋")
 try b.save("new")
 precondition((try? a.save("stale"))==nil)
 print("SQLite OK");exit(0)
}
let host=Host()
let app=NSApplication.shared
app.setActivationPolicy(.regular);app.delegate=host;app.run()
