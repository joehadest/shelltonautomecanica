"use client";

import { extractPlate, extractVin, readVehicleQr } from "./utils";

async function imageData(file: File): Promise<ImageData> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  ) {
    throw new Error("Use uma fotografia JPG, PNG ou WebP de até 10 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Leitura de imagem indisponível.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function scanQr(file: File): Promise<string> {
  const { default: jsQR } = await import("jsqr");
  const data = await imageData(file);
  const code = jsQR(data.data, data.width, data.height);
  const id = code && readVehicleQr(code.data, window.location.origin);
  if (!id)
    throw new Error(
      "QR da oficina não encontrado. Tente uma foto mais próxima e nítida.",
    );
  return id;
}
export async function readDocument(
  file: File,
  kind: "placa" | "chassi",
  signal?: AbortSignal,
): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
    throw new Error("Use uma fotografia JPG, PNG ou WebP de até 10 MB.");
  }
  const pixels = await imageData(file);
  const canvas = document.createElement("canvas");
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Leitura de imagem indisponível.");
  context.putImageData(pixels, 0, 0);
  const { createWorker } = await import("tesseract.js");
  signal?.throwIfAborted();
  const worker = await createWorker("eng");
  const stop = () => {
    void worker.terminate().catch(() => {});
  };
  signal?.addEventListener("abort", stop, { once: true });
  try {
    signal?.throwIfAborted();
    const { data } = await worker.recognize(canvas);
    const found =
      kind === "placa" ? extractPlate(data.text) : extractVin(data.text);
    if (!found)
      throw new Error(
        "Leitura inconclusiva. Tente outra foto ou digite o código.",
      );
    return found;
  } finally {
    signal?.removeEventListener("abort", stop);
    await worker.terminate().catch(() => {});
  }
}
export async function downloadSticker(
  vehicle: { id: string; placa: string; modelo: string },
  date: string,
  km: string,
) {
  const QRCode = await import("qrcode");
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(
    qr,
    `${window.location.origin}/admin/dashboard/recepcao?veiculo=${vehicle.id}`,
    {
      width: 300,
      margin: 2,
      errorCorrectionLevel: "M",
    },
  );
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 420;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível gerar o adesivo.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 900, 420);
  context.fillStyle = "#d71b2d";
  context.fillRect(0, 0, 900, 12);
  context.fillStyle = "#111";
  context.font = "bold 32px Arial";
  context.fillText("SHELLTON AUTO MECÂNICA", 35, 65);
  context.font = "bold 46px Arial";
  context.fillText(vehicle.placa, 35, 135);
  context.font = "24px Arial";
  context.fillText(vehicle.modelo.slice(0, 30), 35, 178);
  context.font = "bold 25px Arial";
  context.fillText("PRÓXIMA TROCA / REVISÃO", 35, 250);
  context.font = "24px Arial";
  context.fillText("Data: " + (date || "A definir"), 35, 295);
  context.fillText("Km: " + (km || "A definir"), 35, 335);
  context.font = "18px Arial";
  context.fillText(
    "Retorno pelo prazo ou quilometragem, o que ocorrer primeiro.",
    35,
    390,
  );
  context.drawImage(qr, 580, 80);
  const link = document.createElement("a");
  link.download = `shellton-${vehicle.placa}.png`;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  link.remove();
}
