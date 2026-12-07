import type { NextFunction, Request, Response } from 'express';
import type { EvaluatorService } from '../services/evaluator.service.js';
import { AppError, sendCreated } from '../utils/apiResponse.js';

export class EvaluationController {
  constructor(private readonly evaluatorService: EvaluatorService) {}

  /**
   * Evalúa un currículum en PDF (vía multipart/form-data o JSON con pdfBase64),
   * almacena el resultado en SQLite y devuelve la recomendación en JSON.
   */
  evaluate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = (req.body ?? {}) as {
        profileId?: string | number;
        candidateName?: string;
        candidateEmail?: string;
        candidatePhone?: string;
        notes?: string;
        pdfBase64?: string;
        pdfFilename?: string;
      };

      const profileId = Number(body.profileId);

      let fileBuffer: Buffer | undefined = req.file?.buffer;
      let originalFilename = req.file?.originalname ?? '';

      if (!fileBuffer && body.pdfBase64) {
        const cleanBase64 = body.pdfBase64.replace(/^data:application\/pdf;base64,/, '');
        fileBuffer = Buffer.from(cleanBase64, 'base64');
        originalFilename = body.pdfFilename || 'curriculum.pdf';
      }

      if (!fileBuffer) {
        throw new AppError(
          400,
          'Debe adjuntar el currículum en formato PDF (campo "cvPdf" o "pdfBase64").',
          'MISSING_PDF'
        );
      }

      const evaluation = await this.evaluatorService.evaluateCandidatePdf({
        profileId,
        evaluatedBy: req.authUser!.id,
        candidateName: body.candidateName,
        candidateEmail: body.candidateEmail,
        candidatePhone: body.candidatePhone,
        notes: body.notes,
        fileBuffer,
        originalFilename,
      });

      sendCreated(
        res,
        { evaluation },
        `Evaluación completada: candidato ${evaluation.recommendationStatus}.`
      );
    } catch (err) {
      next(err);
    }
  };
}
