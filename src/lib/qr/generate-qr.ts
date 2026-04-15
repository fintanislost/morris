import QRCode from "qrcode";

/**
 * Generate a QR code data URL for a location.
 * The QR payload is the full URL to the location detail page.
 */
export async function generateLocationQR(
  locationId: string,
  baseUrl = "http://localhost:3000",
): Promise<string> {
  const url = `${baseUrl}/locations/${locationId}`;
  return QRCode.toDataURL(url, {
    width: 200,
    margin: 1,
    color: { dark: "#2A1F14", light: "#FFFFFF" },
  });
}
