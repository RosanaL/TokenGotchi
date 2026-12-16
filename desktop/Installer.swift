import AppKit

// The two Finder icon centers are (163, 211) and (497, 211), from the top left.
let size = NSSize(width: 660, height: 416)
let image = NSImage(size: size)
func color(_ hex:Int) -> NSColor {
    NSColor(srgbRed:CGFloat(hex >> 16)/255, green:CGFloat((hex >> 8)&255)/255,
            blue:CGFloat(hex&255)/255, alpha:1)
}
func box(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat,_ r:CGFloat,_ top:Int,_ bottom:Int) {
    let path=NSBezierPath(roundedRect:NSRect(x:x,y:416-y-h,width:w,height:h),xRadius:r,yRadius:r)
    NSGradient(starting:color(bottom),ending:color(top))!.draw(in:path,angle:90)
}
func star(_ x:CGFloat,_ y:CGFloat,_ r:CGFloat,_ fill:Int) {
    let p=NSBezierPath()
    for i in 0..<8 {
        let angle=CGFloat(i)*CGFloat.pi/4
        let radius=i%2==0 ? r : r*0.36
        let v=NSPoint(x:x+radius*cos(angle), y:416-y+radius*sin(angle))
        if i==0 {p.move(to:v)} else {p.line(to:v)}
    }
    p.close()
    color(fill).setFill()
    p.fill()
}
func text(_ string:String,_ center:CGFloat,_ points:CGFloat,_ ink:Int,_ stroke:CGFloat=0,_ edge:Int=0) {
    let font=NSFont(name:"Arial Rounded MT Bold",size:points) ?? NSFont.boldSystemFont(ofSize:points)
    let title=NSAttributedString(string:string,attributes:[.font:font,.foregroundColor:color(ink),
        .strokeColor:color(edge),.strokeWidth:-stroke])
    title.draw(at:NSPoint(x:(size.width-title.size().width)/2,y:416-center-title.size().height/2))
}
func pet(_ filename:String,_ x:Int,_ y:Int,_ w:Int,_ h:Int) {
    let art=NSImage(contentsOfFile:"web/art/pets/"+filename+".png")!
    NSGraphicsContext.current!.imageInterpolation = .none
    art.draw(in:NSRect(x:x,y:416-y-h,width:w,height:h))
    NSGraphicsContext.current!.imageInterpolation = .high
}
image.lockFocus()
box(0,0,660,416,0,0x59dfff,0xe0fff1)
for i in 0..<24 {
    let x=CGFloat(i*31-24), y=CGFloat(405-i%4*6)
    box(x,y-18,63,60,29,0xffffff,0xe7faff)
}
for (x,y,r) in [(26,80,8),(45,139,14),(610,120,7),(630,171,13),(286,128,7),
                (364,281,9),(312,267,5),(627,342,9),(29,346,10),(330,315,4),
                (402,85,6),(575,34,7),(65,293,8),(593,293,9)] {
    star(CGFloat(x),CGFloat(y),CGFloat(r),0xffffff)
}
text("TokenGotchi",61,53,0x0c2460,25,0xffffff)
text("TokenGotchi",62,53,0x074dce,17,0x123780)
text("TokenGotchi",57,53,0xffffff,8,0x075cbf)
text("TokenGotchi",57,53,0xfaffff)
star(505,36,19,0xffda34)
pet("pip",72,27,72,72)
pet("momo",524,19,64,80)
for x:CGFloat in [163,497] {
    box(x-106,111,212,203,35,0x1488d8,0x1187c5)
    box(x-106,106,212,202,35,0x08419b,0x08419b)
    box(x-103,109,206,196,32,0xffffff,0xf7ffff)
    box(x-97,115,194,184,27,0xdcf6ff,0xf7ffff)
}
let arrow=NSBezierPath()
arrow.move(to:NSPoint(x:299,y:219))
for (x,y) in [(333,219),(333,239),(372,205),(333,171),(333,191),(299,191)] {
    arrow.line(to:NSPoint(x:x,y:y))
}
arrow.close()
arrow.lineJoinStyle = .round
for (width,ink) in [(CGFloat(13),0xffffff),(7,0x0b367f)] {
    arrow.lineWidth=width
    color(ink).setStroke()
    arrow.stroke()
}
NSGradient(starting:color(0xff9f18),ending:color(0xffed54))!.draw(in:arrow,angle:90)
star(311,184,8,0xffffff)
box(117,339,426,47,24,0x0953aa,0x094592)
box(117,335,426,46,23,0x0d3b8c,0x0b3c89)
box(120,338,420,40,20,0xffffff,0xe3f9ff)
text("Drag TokenGotchi into Applications",358,20,0x0a3471)
star(140,358,8,0xffb320)
star(520,358,8,0xffb320)
image.unlockFocus()
for n in [1,2] {
    let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:660*n,pixelsHigh:416*n,bitsPerSample:8,
        samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    rep.size=size
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
    NSGraphicsContext.current!.imageInterpolation = .high
    image.draw(in:NSRect(origin:.zero,size:size))
    NSGraphicsContext.restoreGraphicsState()
    let output="dist/Install"+(n==1 ? "" : "@2x")+".png"
    try rep.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:output))
}
