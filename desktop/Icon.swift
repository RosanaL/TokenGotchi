import AppKit

let output = URL(fileURLWithPath:CommandLine.arguments[1])
let pet = NSImage(contentsOfFile:"web/art/pets/mochi-idle.png")!
let image = NSImage(size: NSSize(width:1024,height:1024))
func color(_ hex: Int) -> NSColor {
    NSColor(srgbRed:CGFloat((hex >> 16)&255)/255, green:CGFloat((hex >> 8)&255)/255, blue:CGFloat(hex&255)/255, alpha:1)
}
func plate(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat,_ radius:CGFloat,_ bottom:Int,_ top:Int) {
    let path=NSBezierPath(roundedRect:NSRect(x:x,y:y,width:w,height:h),xRadius:radius,yRadius:radius)
    NSGradient(starting:color(bottom),ending:color(top))!.draw(in:path,angle:90)
}
image.lockFocus()
plate(70,55,884,895,215,0x041559,0x1649ae)
plate(84,85,856,851,201,0x0464e7,0x7ef8ff)
plate(100,108,824,811,186,0x0157d4,0x10c8ff)
plate(126,275,772,617,153,0x70eaff,0xf7ffff)
plate(138,288,748,592,145,0x092271,0x062968)
plate(163,311,698,545,124,0x84f2be,0xe1ffcf)
plate(303,337,418,62,31,0x41cead,0x59dcba)
func star(_ x: CGFloat,_ y:CGFloat,_ n:CGFloat){
    let path=NSBezierPath()
    path.move(to: NSPoint(x:x,y:y+n))
    for (u,v) in [(0.26,0.28),(0.82,0.0),(0.26,-0.28),(0.0,-1.0),(-0.26,-0.28),(-0.82,0.0),(-0.26,0.28)]{
        path.line(to: NSPoint(x:x+n*u,y:y+n*v))
    }
    path.close()
    color(0xffffff).setFill()
    path.fill()
}
star(244,650,59)
star(790,525,50)
NSGraphicsContext.current!.imageInterpolation = .none
pet.draw(in:NSRect(x:296,y:360,width:432,height:480))
for (i,x) in [CGFloat(311),512,713].enumerated(){
    plate(x-72,122,144,138,69,0x091853,0x062978)
    plate(x-55,148,110,100,50,[0xff872c,0xf63874,0x08b887][i],[0xffef51,0xffabc3,0x9bff88][i])
    plate(x-28,212,48,22,11,0xfff4e3,0xffffff)
}
image.unlockFocus()
for size in [16,32,128,256,512] {
    for scale in [1,2] {
        let side=size*scale
        let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:side,pixelsHigh:side,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:bitmap)
        NSGraphicsContext.current!.imageInterpolation = .high
        image.draw(in:NSRect(x:0,y:0,width:side,height:side))
        NSGraphicsContext.restoreGraphicsState()
        let filename="icon_\(size)x\(size)"+(scale==2 ? "@2x" : "")+".png"
        try bitmap.representation(using:.png,properties:[:])!.write(to:output.appendingPathComponent(filename))
    }
}
