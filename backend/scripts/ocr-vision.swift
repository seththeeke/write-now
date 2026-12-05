// Reads the text in an image with macOS Vision and prints its lines as JSON:
// [{ "text", "confidence" (0 to 1), "top", "height" (fractions of the page, top down) }].
// Built by `npm run setup:ocr` into .local/bin/ocr-vision; the local server's OCR runs it.
import Foundation
import Vision

guard CommandLine.arguments.count == 2 else {
  FileHandle.standardError.write("usage: ocr-vision <image>\n".data(using: .utf8)!)
  exit(2)
}
let url = URL(fileURLWithPath: CommandLine.arguments[1])
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true
do {
  try VNImageRequestHandler(url: url).perform([request])
} catch {
  FileHandle.standardError.write("\(error.localizedDescription)\n".data(using: .utf8)!)
  exit(1)
}
var lines: [[String: Any]] = []
for observation in request.results ?? [] {
  guard let candidate = observation.topCandidates(1).first else { continue }
  let box = observation.boundingBox
  lines.append([
    "text": candidate.string,
    "confidence": candidate.confidence,
    "top": 1 - box.origin.y - box.size.height,
    "height": box.size.height,
  ])
}
let data = try JSONSerialization.data(withJSONObject: lines)
FileHandle.standardOutput.write(data)
