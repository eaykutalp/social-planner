import AppKit
import CoreGraphics
import Foundation

// Render the Social Planner mark in a 1024-unit design space.
// Run with: swift -sdk /Library/Developer/CommandLineTools/SDKs/MacOSX15.4.sdk -module-cache-path /private/tmp/social-swift-cache Icon.swift
let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let ui = root.appendingPathComponent("ui")
let fm = FileManager.default

func color(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(red: CGFloat((hex >> 16) & 255)/255, green: CGFloat((hex >> 8) & 255)/255, blue: CGFloat(hex & 255)/255, alpha: alpha)
}
func mark() -> CGPath {
    let p = CGMutablePath()
    p.move(to: CGPoint(x: 730,y: 252))
    p.addLine(to: CGPoint(x: 433,y: 252))
    p.addCurve(to: CGPoint(x: 278,y: 390), control1: CGPoint(x: 334,y: 252), control2: CGPoint(x: 278,y: 305))
    p.addCurve(to: CGPoint(x: 405,y: 522), control1: CGPoint(x: 278,y: 461), control2: CGPoint(x: 322,y: 505))
    p.addLine(to: CGPoint(x: 585,y: 560))
    p.addCurve(to: CGPoint(x: 612,y: 581), control1: CGPoint(x: 605,y: 564), control2: CGPoint(x: 612,y: 570))
    p.addCurve(to: CGPoint(x: 578,y: 604), control1: CGPoint(x: 612,y: 596), control2: CGPoint(x: 598,y: 604))
    p.addLine(to: CGPoint(x: 294,y: 604))
    p.addLine(to: CGPoint(x: 294,y: 752))
    p.addLine(to: CGPoint(x: 584,y: 752))
    p.addCurve(to: CGPoint(x: 754,y: 583), control1: CGPoint(x: 694,y: 752), control2: CGPoint(x: 754,y: 692))
    p.addCurve(to: CGPoint(x: 621,y: 435), control1: CGPoint(x: 754,y: 503), control2: CGPoint(x: 709,y: 453))
    p.addLine(to: CGPoint(x: 445,y: 398))
    p.addCurve(to: CGPoint(x: 419,y: 378), control1: CGPoint(x: 426,y: 394), control2: CGPoint(x: 419,y: 389))
    p.addCurve(to: CGPoint(x: 451,y: 357), control1: CGPoint(x: 419,y: 364), control2: CGPoint(x: 432,y: 357))
    p.addLine(to: CGPoint(x: 730,y: 357))
    p.closeSubpath()
    return p
}
func gradient(_ ctx: CGContext, _ colors: [CGColor], _ start: CGPoint, _ end: CGPoint) {
    let g = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors as CFArray, locations: nil)!
    ctx.drawLinearGradient(g, start: start, end: end, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
}
func render(_ size: Int) -> Data {
    let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: size*4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.scaleBy(x: CGFloat(size)/1024, y: CGFloat(size)/1024)
    ctx.translateBy(x: 0, y: 1024)
    ctx.scaleBy(x: 1, y: -1)
    let tile = CGPath(roundedRect: CGRect(x: 82,y: 82,width: 860,height: 860), cornerWidth: 192, cornerHeight: 192, transform: nil)
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0,height: 15), blur: 28, color: color(0x071B16,0.32))
    ctx.setFillColor(color(0x102D24)); ctx.addPath(tile); ctx.fillPath()
    ctx.restoreGState()
    ctx.saveGState(); ctx.addPath(tile); ctx.clip()
    gradient(ctx, [color(0x244B39),color(0x102D24),color(0x0B241D)], CGPoint(x: 135,y: 70), CGPoint(x: 900,y: 980))
    ctx.restoreGState()
    ctx.setStrokeColor(color(0xA7D2A4,0.22)); ctx.setLineWidth(2)
    ctx.addPath(CGPath(roundedRect: CGRect(x: 84,y: 84,width: 856,height: 856), cornerWidth: 190, cornerHeight: 190, transform: nil)); ctx.strokePath()
    ctx.saveGState(); ctx.addPath(mark()); ctx.clip()
    gradient(ctx, [color(0xE0FF82),color(0xB9F34B),color(0x8CD32F)], CGPoint(x: 320,y: 245), CGPoint(x: 708,y: 768))
    // A subtle fold across the diagonal gives the ribbon depth.
    let fold = CGMutablePath()
    fold.move(to: CGPoint(x: 278,y: 390)); fold.addLine(to: CGPoint(x: 419,y: 378))
    fold.addLine(to: CGPoint(x: 754,y: 487)); fold.addLine(to: CGPoint(x: 754,y: 583))
    fold.addLine(to: CGPoint(x: 612,y: 581)); fold.addLine(to: CGPoint(x: 278,y: 472)); fold.closeSubpath()
    ctx.addPath(fold); ctx.setFillColor(color(0x599B22,0.23)); ctx.fillPath()
    ctx.restoreGState()
    return NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!
}
let svg = """
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0.06" y1="0" x2="0.93" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#244b39"/><stop offset=".5" stop-color="#102d24"/><stop offset="1" stop-color="#0b241d"/></linearGradient>
    <linearGradient id="lime" x1="0.1" y1="0" x2="0.95" y2="1"><stop stop-color="#e0ff82"/><stop offset=".5" stop-color="#b9f34b"/><stop offset="1" stop-color="#8cd32f"/></linearGradient>
    <clipPath id="ribbon"><path d="M730 252H433C334 252 278 305 278 390C278 461 322 505 405 522L585 560C605 564 612 570 612 581C612 596 598 604 578 604H294V752H584C694 752 754 692 754 583C754 503 709 453 621 435L445 398C426 394 419 389 419 378C419 364 432 357 451 357H730Z"/></clipPath>
  </defs>
  <rect x="82" y="82" width="860" height="860" rx="192" fill="url(#bg)"/>
  <rect x="84" y="84" width="856" height="856" rx="190" fill="none" stroke="#a7d2a4" stroke-opacity=".22" stroke-width="2"/>
  <g clip-path="url(#ribbon)">
    <rect x="270" y="245" width="490" height="515" fill="url(#lime)"/>
    <path d="M278 390L419 378 754 487V583L612 581 278 472Z" fill="#599b22" fill-opacity=".23"/>
  </g>
</svg>
"""
try fm.createDirectory(at: ui, withIntermediateDirectories: true)
try svg.write(to: ui.appendingPathComponent("mark.svg"), atomically: true, encoding: .utf8)
try render(1024).write(to: root.appendingPathComponent("SocialPlanner-icon.png"))
// Package PNG representations in the standard ICNS container.
func bigEndian(_ value: Int) -> Data {
    var n = UInt32(value).bigEndian
    return withUnsafeBytes(of: &n) { Data($0) }
}
var chunks = Data()
for (type, pixels) in [("icp4",16),("icp5",32),("icp6",64),("ic07",128),("ic08",256),("ic09",512),("ic10",1024),("ic11",32),("ic12",64),("ic13",256),("ic14",512)] {
    let png = render(pixels)
    chunks.append(contentsOf: type.utf8)
    chunks.append(bigEndian(png.count + 8))
    chunks.append(png)
}
var icon = Data("icns".utf8)
icon.append(bigEndian(chunks.count + 8))
icon.append(chunks)
try icon.write(to: ui.appendingPathComponent("SocialPlanner.icns"))
