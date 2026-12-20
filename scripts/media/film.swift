// Native macOS rendering of the same transaction snapshots used by the HTML rehearsal.
import AppKit
import AVFoundation
struct Condition: Decodable { let key:String;let why:String;let done:Bool }
struct Scene: Decodable {
    let caption:String;let status:String;let met:Int;let conditions:[Condition];let events:[String]
}
let path = URL(fileURLWithPath:"release/media",isDirectory:true)
let scenes = try JSONDecoder().decode([Scene].self,from:Data(contentsOf:URL(fileURLWithPath:"release/screens/story.json")))
let width=1600, height=900, fps:Int32=12, seconds=8
let blue=0x0C66E4, ink=0x12294C, muted=0x44546F, soft=0xEAF2FF, green=0x126B4B
let headings = ["What held up\nthe launch?", "The last blocker\ncloses.", "Maya opens\na review.", "Payments\nreopens.", "The launch\nstays on hold."]
let lines = ["One decision. Three conditions.", "The team can reconsider.", "The evidence stays with the draft.", "The current evidence changed.", "A new condition is on record."]
let phases = ["Original decision", "Ready for review", "Review opened", "Evidence changed", "Outcome recorded"]
let notes = ["Waiting on legal review","All three conditions met","REVIEW-1 opened by Maya","Recheck PAY-103 before deciding","Keep  •  Verify sync after reconnect"]
func color(_ n:Int)->NSColor {
    NSColor(srgbRed:CGFloat((n>>16)&255)/255, green:CGFloat((n>>8)&255)/255,blue:CGFloat(n&255)/255,alpha:1)
}
func box(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat,_ r:CGFloat,_ c:Int) {
    color(c).setFill()
    NSBezierPath(roundedRect:CGRect(x:x,y:y,width:w,height:h),xRadius:r,yRadius:r).fill()
}
func text(_ s:String,_ x:CGFloat,_ y:CGFloat,_ size:CGFloat,_ c:Int=0x12294C,_ weight:NSFont.Weight = .regular,_ max:CGFloat=1600) {
    var font=NSFont.systemFont(ofSize:size,weight:weight)
    while (s as NSString).size(withAttributes:[.font:font]).width > max && font.pointSize>12 {
        font=NSFont.systemFont(ofSize:font.pointSize-1,weight:weight)
    }
    (s as NSString).draw(at:NSPoint(x:x,y:y),withAttributes:[.font:font,.foregroundColor:color(c)])
}
func line(_ x:CGFloat,_ y:CGFloat,_ x2:CGFloat,_ y2:CGFloat,_ w:CGFloat,_ c:Int) {
    let p=NSBezierPath();p.lineWidth=w;p.lineCapStyle = .round
    p.move(to:NSPoint(x:x,y:y));p.line(to:NSPoint(x:x2,y:y2));color(c).setStroke();p.stroke()
}
func logo(_ x:CGFloat,_ y:CGFloat,_ k:CGFloat) {
    for j in 0...2 {
        let a=y+CGFloat(j)*k*10
        line(x,a,x+20*k,a+10*k,5*k,blue);line(x+20*k,a+10*k,x+40*k,a,5*k,blue)
        if j==0 {line(x,a,x+20*k,a-10*k,5*k,blue);line(x+20*k,a-10*k,x+40*k,a,5*k,blue)}
    }
}
func draw(_ i:Int, _ fraction:CGFloat) {
    let scene=scenes[i], n=scene.conditions.count
    box(0,0,1600,900,0,0xF5F8FE)
    box(1090,-390,1100,1100,550,0xE2ECFC)
    box(0,0,1600,104,0,0xFFFFFF)
    line(0,104,1600,104,1,0xCCD8ED)
    logo(70,41,1)
    text("Continuity",128,29,36,ink,.bold)
    text("OFFLINE DEMO     /     SAMPLE WORKSPACE",1040,40,19,muted,.semibold,484)
    text("0"+String(i+1)+"    /    "+phases[i].uppercased(),74,222,20,blue,.bold)
    for (j,s) in headings[i].components(separatedBy:"\n").enumerated() {
        text(s,70,282+CGFloat(j)*83,70,ink,.bold,530)
    }
    text(lines[i],74,493,29,muted,.medium,510)
    for j in 0...4 {
        let x=CGFloat(j)*87+78
        box(x,610,77,6,3,0xCBD8EC)
        if j<=i {box(x,610,77*(j==i ? fraction:1),6,3,blue)}
    }
    box(636,169,894,552,24,0xDBE6F9)
    box(630,158,898,554,24,0xffffff)
    text("LAUNCH-14",671,194,21,blue,.bold)
    text("Postpone the European launch",670,234,36,ink,.semibold)
    let state=scene.status.uppercased(), fill = i==1 ? 0xD6F9E9 : (i==2||i==3 ? soft:0xFFF1BF)
    let stateColor = i==1 ? green : (i==2||i==3 ? 0x064EBC : 0x795504)
    let sw:CGFloat=i==1 ? 223:145
    box(1484-sw,187,sw,38,6,fill);text(state,1498-sw,194,19,stateColor,.bold,sw-28)
    text("Review conditions",672,309,22,ink,.semibold)
    text("\(scene.met) of \(n) met",1362,311,21,muted,.medium)
    let w=CGFloat(812-6*(n-1))/CGFloat(n)
    for j in 0..<n {box(672+CGFloat(j)*(w+6),354,w,8,4,j<scene.met ? 0x22A06B:0xDFE1E6)}
    for (j,c) in scene.conditions.enumerated() {
        let y=395+CGFloat(j)*53
        if (i==1 && j==2)||(i==3 && j==1)||(i==4 && j==3) {
            box(655,y-11,844,48,6,i==1 ? 0xE3FCEF:0xFFF7D6)
        }
        if c.done {
            box(674,y+2,22,22,4,green)
            line(679,y+13,683,y+17,2,0xffffff);line(683,y+17,691,y+8,2,0xffffff)
        } else {
            box(674,y+2,22,22,11,blue); box(677,y+5,16,16,8,0xffffff)
        }
        text(c.key,710,y-1,20,0x0055CC,.semibold)
        text(c.why,860,y-2,21,ink,.regular,436)
        let tw:CGFloat=c.done ? 82:151
        box(1480-tw,y-2,tw,31,4,c.done ? 0xDCFFF1:soft)
        text(c.done ? "DONE":"IN PROGRESS",1492-tw,y+2,17,c.done ? green:0x0055CC,.bold)
    }
    line(672,611,1484,611,1,0xDBE1EA)
    box(672,652,11,11,5.5,blue);text(notes[i],699,642,22,ink,.semibold)
    text("Maya",1411,641,21,muted,.medium)
    box(0,776,1600,124,0,0x092957)
    let caption=scene.caption
    let font=NSFont.systemFont(ofSize:29,weight:.medium)
    let length=(caption as NSString).size(withAttributes:[.font:font]).width
    text(caption,max(48,(1600-length)/2),818,29,0xFFFFFF,.medium,1504)
}
func render(_ i:Int,_ progress:CGFloat)->CGImage {
    let ctx=CGContext(data:nil,width:width,height:height,bitsPerComponent:8,bytesPerRow:width*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x:0,y:CGFloat(height));ctx.scaleBy(x:1,y:-1)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current=NSGraphicsContext(cgContext:ctx,flipped:true)
    draw(i,progress)
    NSGraphicsContext.restoreGraphicsState()
    return ctx.makeImage()!
}
var srt=""
func stamp(_ second:Int)->String { String(format:"00:%02d:%02d,000",second/60,second%60) }
for (i,s) in scenes.enumerated() {
    let png=NSBitmapImageRep(cgImage:render(i,1)).representation(using:.png,properties:[:])!
    try png.write(to:path.appendingPathComponent("scene-0\(i+1).png"))
    srt+="\(i+1)\n\(stamp(i*seconds)) --> \(stamp((i+1)*seconds))\n\(s.caption)\n\n"
}
try srt.write(to:path.appendingPathComponent("Continuity.srt"),atomically:true,encoding:.utf8)
if CommandLine.arguments.contains("--images") {exit(0)}
let temp=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString+".mov")
let writer=try AVAssetWriter(outputURL:temp,fileType:.mov)
let input=AVAssetWriterInput(mediaType:.video,outputSettings:[AVVideoCodecKey:AVVideoCodecType.h264,AVVideoWidthKey:width,AVVideoHeightKey:height,AVVideoCompressionPropertiesKey:[AVVideoAverageBitRateKey:3500000]])
let adapter=AVAssetWriterInputPixelBufferAdaptor(assetWriterInput:input,sourcePixelBufferAttributes:[kCVPixelBufferPixelFormatTypeKey as String:kCVPixelFormatType_32BGRA,kCVPixelBufferWidthKey as String:width,kCVPixelBufferHeightKey as String:height])
writer.add(input)
func fail(_ error:Error?)->Never { print("Encoding failed",error as Any);exit(1) }
guard writer.startWriting() else {fail(writer.error)}
writer.startSession(atSourceTime:.zero)
let total=scenes.count*seconds*Int(fps)
for frame in 0..<total {
    autoreleasepool {
        while !input.isReadyForMoreMediaData {
            if writer.status == .failed {fail(writer.error)}
            Thread.sleep(forTimeInterval:0.005)
        }
        var raw:CVPixelBuffer?
        guard let pool=adapter.pixelBufferPool,CVPixelBufferPoolCreatePixelBuffer(nil,pool,&raw)==0,let buf=raw else {fail(writer.error)}
        let t=CGFloat(frame)/CGFloat(fps*Int32(seconds))
        let img=render(Int(t),t-CGFloat(Int(t)))
        CVPixelBufferLockBaseAddress(buf,[])
        let ctx=CGContext(data:CVPixelBufferGetBaseAddress(buf),width:width,height:height,bitsPerComponent:8,bytesPerRow:CVPixelBufferGetBytesPerRow(buf),space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGBitmapInfo.byteOrder32Little.rawValue|CGImageAlphaInfo.premultipliedFirst.rawValue)!
        ctx.draw(img,in:CGRect(x:0,y:0,width:width,height:height))
        CVPixelBufferUnlockBaseAddress(buf,[])
        if !adapter.append(buf,withPresentationTime:CMTime(value:Int64(frame),timescale:fps)) {fail(writer.error)}
    }
}
input.markAsFinished()
writer.endSession(atSourceTime:CMTime(value:Int64(total),timescale:fps))
let done=DispatchSemaphore(value:0)
writer.finishWriting{done.signal()};done.wait()
guard writer.status == .completed else {fail(writer.error)}
let mix=AVMutableComposition()
let clip=AVURLAsset(url:temp)
try mix.insertTimeRange(CMTimeRange(start:.zero,duration:clip.duration),of:clip,at:.zero)
let track=mix.addMutableTrack(withMediaType:.audio,preferredTrackID:kCMPersistentTrackID_Invalid)!
for i in scenes.indices {
    let asset=AVURLAsset(url:path.appendingPathComponent("audio/\(i).aiff"))
    guard asset.duration.seconds>2,asset.duration.seconds<7.6,let voice=asset.tracks(withMediaType:.audio).first else {fail(nil)}
    try track.insertTimeRange(CMTimeRange(start:.zero,duration:asset.duration),of:voice,at:CMTime(seconds:Double(i*seconds)+0.35,preferredTimescale:600))
}
let export=AVAssetExportSession(asset:mix,presetName:AVAssetExportPresetHighestQuality)!
let out=path.appendingPathComponent("Continuity.mp4")
let target=path.appendingPathComponent(UUID().uuidString+".mp4")
export.outputURL=target;export.outputFileType = .mp4
export.exportAsynchronously {done.signal()};done.wait()
guard export.status == .completed else {fail(export.error)}
let video=AVURLAsset(url:target)
guard video.tracks(withMediaType:.video).count==1 && video.tracks(withMediaType:.audio).count==1 && abs(video.duration.seconds-40)<0.1 else {fail(nil)}
for i in scenes.indices {
    let gen=AVAssetImageGenerator(asset:video)
    gen.maximumSize=CGSize(width:800,height:450)
    let image=try gen.copyCGImage(at:CMTime(seconds:Double(i*seconds)+4,preferredTimescale:600),actualTime:nil)
    if i==scenes.count-1 {try NSBitmapImageRep(cgImage:image).representation(using:.png,properties:[:])!.write(to:path.appendingPathComponent("preview.png"))}
}
try Data(contentsOf:target).write(to:out,options:.atomic)
try FileManager.default.removeItem(at:target)
try FileManager.default.removeItem(at:temp)
print("Verified",video.duration.seconds,"seconds with video, audio and five decoded scenes.")
