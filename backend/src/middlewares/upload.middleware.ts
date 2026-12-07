import multer from 'multer';
import path from 'node:path';
import { AppError } from '../utils/apiResponse.js';

export function createPdfUploadMiddleware(maxPdfBytes: number) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxPdfBytes,
      files: 1,
    },
    fileFilter(_req, file, callback) {
      const ext = path.extname(file.originalname).toLowerCase();
      const isPdfMime =
        file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
      if (ext !== '.pdf' && !isPdfMime) {
        callback(
          new AppError(400, 'Solo se permiten archivos en formato PDF (.pdf).', 'INVALID_FILE_TYPE')
        );
        return;
      }
      callback(null, true);
    },
  });
}
