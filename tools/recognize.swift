import CoreGraphics
import CoreML
import CoreText
import Foundation
import ImageIO
import Vision

private enum RecognitionError: Error {
    case unsupportedImage
    case oversizedImage
    case sampleFailed
}

private struct RecognitionResult: Encodable {
    let lines: [String]
}

private func readInput() throws -> Data {
    let byteLimit = 16 * 1024 * 1024
    let input = FileHandle.standardInput
    var data = Data()
    while let chunk = try input.read(upToCount: 64 * 1024), !chunk.isEmpty {
        guard chunk.count <= byteLimit - data.count else { throw RecognitionError.oversizedImage }
        data.append(chunk)
    }
    return data
}

private func recognize(_ data: Data) throws -> RecognitionResult {
    let options = [kCGImageSourceShouldCache: false] as CFDictionary
    guard let source = CGImageSourceCreateWithData(data as CFData, options),
          let type = CGImageSourceGetType(source),
          ["public.png", "public.jpeg", "org.webmproject.webp"].contains(type as String),
          let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let width = properties[kCGImagePropertyPixelWidth] as? Int,
          let height = properties[kCGImagePropertyPixelHeight] as? Int,
          width > 0, height > 0 else {
        throw RecognitionError.unsupportedImage
    }
    guard width <= 16_384, height <= 16_384, width * height <= 48_000_000 else {
        throw RecognitionError.oversizedImage
    }
    guard let image = CGImageSourceCreateImageAtIndex(source, 0, options) else {
        throw RecognitionError.unsupportedImage
    }

    let orientationValue = (properties[kCGImagePropertyOrientation] as? NSNumber)?.uint32Value ?? 1
    let orientation = CGImagePropertyOrientation(rawValue: orientationValue) ?? .up
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["en-US"]
    request.usesLanguageCorrection = false
    if #available(macOS 14.0, *) {
        if let supported = try? request.supportedComputeStageDevices {
            for (stage, devices) in supported {
                if let cpu = devices.first(where: { device in
                    guard case .cpu = device else { return false }
                    return true
                }) {
                    request.setComputeDevice(cpu, for: stage)
                }
            }
        }
    } else {
        request.usesCPUOnly = true
    }
    try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request])

    var seen = Set<String>()
    let hypotheses = (request.results ?? []).flatMap { observation in
        observation.topCandidates(3).map(\.string)
    }
    return RecognitionResult(lines: hypotheses.filter { seen.insert($0).inserted })
}

private func drawText(_ text: String, at position: CGPoint, font: String, size: CGFloat, color: CGColor, in context: CGContext) {
    let attributes = [
        kCTFontAttributeName: CTFontCreateWithName(font as CFString, size, nil),
        kCTForegroundColorAttributeName: color
    ] as CFDictionary
    let attributed = CFAttributedStringCreate(nil, text as CFString, attributes)!
    let line = CTLineCreateWithAttributedString(attributed)
    context.textPosition = position
    CTLineDraw(line, context)
}

private let markerColorSpace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()

private func markerColor(_ hex: Int) -> CGColor {
    let red = CGFloat((hex >> 16) & 255) / 255
    let green = CGFloat((hex >> 8) & 255) / 255
    let blue = CGFloat(hex & 255) / 255
    return CGColor(colorSpace: markerColorSpace, components: [red, green, blue, 1])!
}

private func drawMarker(number: Int, at origin: CGPoint, in context: CGContext) {
    let check = ((number * 4051) ^ ((number * 13) >> 5) ^ 0xa53) & 0xfff
    let pattern = (UInt64(number) << 16) | (UInt64(check) << 4) | 0b1011
    let cellSize: CGFloat = 14
    let quietZone: CGFloat = 7
    context.setFillColor(markerColor(0xf7f3e5))
    context.fill(CGRect(x: origin.x - quietZone, y: origin.y - quietZone,
                        width: cellSize * 8 + quietZone * 2, height: cellSize * 6 + quietZone * 2))
    for row in 0..<6 {
        for column in 0..<8 {
            let hex: Int
            switch (column, row) {
            case (0, 0): hex = 0xe72323
            case (7, 0): hex = 0x15983b
            case (0, 5): hex = 0x2059ed
            case (7, 5): hex = 0xb523cc
            case (1...6, _):
                let index = row * 6 + column - 1
                hex = ((pattern >> (35 - index)) & 1) == 1 ? 0x211936 : 0xf7f3e5
            default: hex = 0xf7f3e5
            }
            context.setFillColor(markerColor(hex))
            context.fill(CGRect(x: origin.x + CGFloat(column) * cellSize,
                                y: origin.y + CGFloat(5 - row) * cellSize,
                                width: cellSize, height: cellSize))
        }
    }
}

private func samplePNG(code: String) throws -> Data {
    guard let number = Int(code.dropFirst(3)),
          let context = CGContext(data: nil, width: 1500, height: 1040, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: markerColorSpace, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
        throw RecognitionError.sampleFailed
    }
    let ink = CGColor(red: 0.17, green: 0.16, blue: 0.14, alpha: 1)
    let mark = CGColor(red: 0.43, green: 0.27, blue: 0.32, alpha: 0.95)
    context.setFillColor(CGColor(red: 0.09, green: 0.12, blue: 0.15, alpha: 1))
    context.fill(CGRect(x: 0, y: 0, width: 1500, height: 1040))
    context.translateBy(x: 182, y: 110)
    context.rotate(by: 0.045)
    context.setFillColor(CGColor(red: 0.91, green: 0.86, blue: 0.72, alpha: 1))
    context.fill(CGRect(x: 0, y: 0, width: 1130, height: 810))
    for y in stride(from: 22, to: 810, by: 7) {
        context.setFillColor(CGColor(gray: 0, alpha: 0.017 + CGFloat(y % 9) / 800))
        context.fill(CGRect(x: 0, y: y, width: 1130, height: 2))
    }
    context.setStrokeColor(CGColor(red: 0.44, green: 0.32, blue: 0.20, alpha: 0.8))
    context.setLineWidth(2)
    context.stroke(CGRect(x: 35, y: 35, width: 1060, height: 740))
    drawText("BIBLIOTHECA  VALLENRODIANA", at: CGPoint(x: 125, y: 665), font: "Georgia-Bold", size: 47, color: ink, in: context)
    drawText("SPECIMEN  ARCHIVI", at: CGPoint(x: 365, y: 586), font: "Georgia", size: 38, color: ink, in: context)
    drawText(code, at: CGPoint(x: 210, y: 371), font: "Menlo-Bold", size: 116, color: mark, in: context)
    drawText("Imaginem testis  ·  Exemplar fictum", at: CGPoint(x: 230, y: 230), font: "Georgia-Italic", size: 35, color: ink, in: context)
    drawText(code, at: CGPoint(x: 338, y: 105), font: "Menlo-Bold", size: 73, color: mark, in: context)
    drawMarker(number: number, at: CGPoint(x: 929, y: 73), in: context)

    let png = NSMutableData()
    guard let image = context.makeImage(),
          let destination = CGImageDestinationCreateWithData(png, "public.png" as CFString, 1, nil) else {
        throw RecognitionError.sampleFailed
    }
    CGImageDestinationAddImage(destination, image, nil)
    guard CGImageDestinationFinalize(destination) else { throw RecognitionError.sampleFailed }
    return png as Data
}

do {
    if CommandLine.arguments.dropFirst().first == "--sample" {
        let code = CommandLine.arguments.dropFirst(2).first ?? "VC-483216"
        guard code.range(of: #"\AVC-[0-9]{6}\z"#, options: .regularExpression) != nil else {
            throw RecognitionError.sampleFailed
        }
        let sample = try samplePNG(code: code)
        if let path = CommandLine.arguments.dropFirst(3).first {
            try sample.write(to: URL(fileURLWithPath: path), options: .atomic)
        } else {
            try FileHandle.standardOutput.write(contentsOf: sample)
        }
        exit(0)
    }
    let result = try recognize(readInput())
    let output = try JSONEncoder().encode(result)
    try FileHandle.standardOutput.write(contentsOf: output)
    try FileHandle.standardOutput.write(contentsOf: Data([10]))
} catch {
    let message: String
    switch error {
    case RecognitionError.unsupportedImage:
        message = "Provide a valid PNG, JPEG, or WebP image."
    case RecognitionError.oversizedImage:
        message = "Image exceeds the OCR size limit."
    case RecognitionError.sampleFailed:
        message = "Could not render the sample image."
    default:
        let details = error as NSError
        message = "Vision text recognition failed (\(details.domain), code \(details.code))."
    }
    try? FileHandle.standardError.write(contentsOf: Data((message + "\n").utf8))
    exit(1)
}
