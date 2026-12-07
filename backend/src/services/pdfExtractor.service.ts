import { PDFParse } from 'pdf-parse';
import { AppError } from '../utils/apiResponse.js';

/**
 * Servicio dedicado a validar y extraer texto plano desde archivos PDF.
 */
export class PdfExtractorService {
  async extractText(buffer: Buffer, originalFilename: string): Promise<{ text: string; pages: number }> {
    if (!buffer || buffer.length < 5) {
      throw new AppError(400, 'El archivo PDF está vacío o corrupto.', 'INVALID_PDF');
    }

    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new AppError(
        400,
        `El archivo "${originalFilename}" no posee una firma PDF válida.`,
        'INVALID_PDF_SIGNATURE'
      );
    }

    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const parsed = await parser.getText();
      const cleanText = (parsed.text ?? '').replace(/\u0000/g, '').trim();

      if (cleanText.length < 20) {
        throw new AppError(
          422,
          'No se pudo extraer texto legible del PDF. Verifique que no sea un documento escaneado como imagen.',
          'EMPTY_PDF_TEXT'
        );
      }

      return {
        text: cleanText,
        pages: parsed.total ?? parsed.pages?.length ?? 1,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        422,
        'No fue posible procesar el archivo PDF proporcionado.',
        'PDF_PARSE_ERROR'
      );
    } finally {
      await parser.destroy().catch(() => {});
    }
  }
}
