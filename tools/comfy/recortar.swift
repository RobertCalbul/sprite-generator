// Recorta el sujeto de una imagen con Vision (lo mismo que «levantar sujeto» en Fotos) y guarda un PNG con alfa.
// Local y gratis: el ComfyUI no tiene modelo para quitar fondos.
//
//     swift recortar-sujeto.swift <entrada.png> <salida.png>
import AppKit
import CoreImage
import Vision

let arguments = CommandLine.arguments
guard arguments.count == 3 else {
    FileHandle.standardError.write("Uso: swift recortar-sujeto.swift <entrada.png> <salida.png>\n".data(using: .utf8)!)
    exit(1)
}
let input = URL(fileURLWithPath: arguments[1])
let output = URL(fileURLWithPath: arguments[2])

let handler = VNImageRequestHandler(url: input)
let request = VNGenerateForegroundInstanceMaskRequest()
do {
    try handler.perform([request])
    guard let observation = request.results?.first else {
        FileHandle.standardError.write("No encontré un sujeto en \(input.lastPathComponent)\n".data(using: .utf8)!)
        exit(2)
    }
    let buffer = try observation.generateMaskedImage(ofInstances: observation.allInstances, from: handler,
                                                     croppedToInstancesExtent: false)
    let image = CIImage(cvPixelBuffer: buffer)
    let context = CIContext()
    try context.writePNGRepresentation(of: image, to: output, format: .RGBA8,
                                       colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
    print("✓ \(output.lastPathComponent): \(observation.allInstances.count) sujeto(s)")
} catch {
    FileHandle.standardError.write("Error: \(error)\n".data(using: .utf8)!)
    exit(3)
}
