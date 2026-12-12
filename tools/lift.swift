// Subject lifting with Apple Vision: lift.swift <in.png> <out.png>
// Keeps the foreground instance closest to the image centre (slightly below), transparent elsewhere.
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 3 else { print("usage: lift in out"); exit(1) }
let url = URL(fileURLWithPath: args[1])
guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("load fail"); exit(1) }
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
let req = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([req])
guard let res = req.results?.first else { print("NO_SUBJECT"); exit(2) }

// pick the instance label nearest to the centre
let mask = res.instanceMask
CVPixelBufferLockBaseAddress(mask, .readOnly)
let w = CVPixelBufferGetWidth(mask), h = CVPixelBufferGetHeight(mask)
let bpr = CVPixelBufferGetBytesPerRow(mask)
let base = CVPixelBufferGetBaseAddress(mask)!.assumingMemoryBound(to: UInt8.self)
var best: Int = 0; var bestD = Double.infinity
let cx = Double(w) / 2, cy = Double(h) * 0.55
for y in stride(from: 0, to: h, by: 2) {
  for x in stride(from: 0, to: w, by: 2) {
    let v = Int(base[y * bpr + x])
    if v == 0 { continue }
    let d = (Double(x) - cx) * (Double(x) - cx) + (Double(y) - cy) * (Double(y) - cy)
    if d < bestD { bestD = d; best = v }
  }
}
CVPixelBufferUnlockBaseAddress(mask, .readOnly)
if best == 0 { print("NO_SUBJECT"); exit(2) }
let buf = try res.generateMaskedImage(ofInstances: IndexSet(integer: best), from: handler, croppedToInstancesExtent: false)
let ci = CIImage(cvPixelBuffer: buf)
let ctx = CIContext()
guard let outCG = ctx.createCGImage(ci, from: ci.extent) else { exit(3) }
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: args[2]) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, outCG, nil)
CGImageDestinationFinalize(dest)
print("OK instances=\(res.allInstances.count) picked=\(best)")
