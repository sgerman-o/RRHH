import type { EducationLevel } from '../types/index.js';

const EDUCATION_RANK: Record<EducationLevel, number> = {
  ninguno: 0,
  bachiller: 1,
  tecnico: 2,
  licenciatura: 3,
  maestria: 4,
  doctorado: 5,
};

/**
 * Normaliza texto eliminando diacríticos, saltos múltiples y pasando a minúsculas.
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Busca qué palabras clave (separadas por coma) aparecen en el texto normalizado del CV.
 */
export function findMatchedKeywords(normalizedCvText: string, rawKeywords: string): {
  expected: string[];
  matched: string[];
} {
  const expected = rawKeywords
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const matched: string[] = [];
  for (const keyword of expected) {
    const normKeyword = normalizeText(keyword);
    if (!normKeyword) continue;

    // Si es término corto alfanumérico (ej. "ts", "c#", "js", "sql"), cuidar falsos positivos
    const isShortAlpha = /^[a-z0-9]{1,3}$/.test(normKeyword);
    if (isShortAlpha) {
      const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(normKeyword)}([^a-z0-9]|$)`, 'i');
      if (pattern.test(normalizedCvText)) {
        matched.push(keyword);
      }
    } else if (normalizedCvText.includes(normKeyword)) {
      matched.push(keyword);
    }
  }

  return { expected, matched };
}

/**
 * Estima años de experiencia detectados en el CV mediante menciones explícitas o rangos de fechas.
 */
export function extractExperienceYears(rawText: string): number {
  const normalized = normalizeText(rawText);
  let maxYears = 0;

  // 1. Menciones explícitas: "5 años de experiencia", "+3 years experience", "experiencia: 4 años"
  const explicitPatterns = [
    /(\d{1,2})\s*\+?\s*(?:anos|ano|years|year)\s+(?:de\s+)?experiencia/g,
    /experiencia\s*(?:laboral|profesional)?\s*[:de]*\s*(?:mas\s+de\s+)?(\d{1,2})\s*\+?\s*(?:anos|ano|years)/g,
  ];

  for (const regex of explicitPatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(normalized)) !== null) {
      const years = Number(match[1]);
      if (Number.isFinite(years) && years > 0 && years <= 45) {
        maxYears = Math.max(maxYears, years);
      }
    }
  }

  // 2. Rangos de años laborales: "2019 - 2024", "2021 - actualidad", "2018 - presente"
  const currentYear = new Date().getFullYear();
  const rangeRegex = /\b(19\d{2}|20\d{2})\s*[-–—a]\s*(19\d{2}|20\d{2}|actualidad|presente|actual|current|present)\b/g;
  const intervals: Array<[number, number]> = [];

  let rangeMatch: RegExpExecArray | null;
  while ((rangeMatch = rangeRegex.exec(normalized)) !== null) {
    const start = Number(rangeMatch[1]);
    const endRaw = rangeMatch[2];
    const end = /^\d{4}$/.test(endRaw) ? Number(endRaw) : currentYear;

    if (start >= 1980 && start <= currentYear && end >= start && end <= currentYear + 1) {
      // Filtrar rangos típicos de educación si superan coherencia o sumarlos si son razonables
      if (end - start <= 35) {
        intervals.push([start, end]);
      }
    }
  }

  if (intervals.length > 0) {
    intervals.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [intervals[0]];
    for (let i = 1; i < intervals.length; i++) {
      const prev = merged[merged.length - 1];
      const curr = intervals[i];
      if (curr[0] <= prev[1]) {
        prev[1] = Math.max(prev[1], curr[1]);
      } else {
        merged.push(curr);
      }
    }
    const totalFromRanges = merged.reduce((sum, [s, e]) => sum + Math.max(1, e - s), 0);
    maxYears = Math.max(maxYears, Math.min(totalFromRanges, 40));
  }

  return maxYears;
}

/**
 * Detecta el nivel educativo máximo mencionado en el texto del CV.
 */
export function extractEducationLevel(rawText: string): EducationLevel {
  const norm = normalizeText(rawText);

  if (/\b(doctorado|phd|ph\.d\.|doctor en)\b/.test(norm)) return 'doctorado';
  if (/\b(maestria|master|mba|magister|posgrado|postgrado|especializacion)\b/.test(norm)) {
    return 'maestria';
  }
  if (
    /\b(licenciatura|licenciado|licenciada|ingenieria|ingeniero|ingeniera|universitario|grado en|bachelor|grado universitario|titulo profesional)\b/.test(
      norm
    )
  ) {
    return 'licenciatura';
  }
  if (/\b(tecnico|tecnologa|tecnologo|tsu|tecnicatura|formacion profesional)\b/.test(norm)) {
    return 'tecnico';
  }
  if (/\b(bachiller|bachillerato|secundaria|preparatoria|high school)\b/.test(norm)) {
    return 'bachiller';
  }
  return 'ninguno';
}

export function meetsEducationRequirement(
  detected: EducationLevel,
  required: EducationLevel
): boolean {
  return EDUCATION_RANK[detected] >= EDUCATION_RANK[required];
}

export function getEducationLabel(level: EducationLevel): string {
  const labels: Record<EducationLevel, string> = {
    ninguno: 'Sin requisito específico',
    bachiller: 'Bachiller / Secundaria',
    tecnico: 'Técnico / Tecnólogo',
    licenciatura: 'Licenciatura / Ingeniería',
    maestria: 'Maestría / Posgrado',
    doctorado: 'Doctorado',
  };
  return labels[level] ?? level;
}

/**
 * Extrae email, teléfono y posible nombre del candidato desde las primeras líneas del CV.
 */
export function extractCandidateInfo(rawText: string): {
  email: string;
  phone: string;
  suggestedName: string;
} {
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}/);

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && l.length <= 60);

  let suggestedName = '';
  for (const line of lines.slice(0, 6)) {
    const lower = normalizeText(line);
    if (
      lower.includes('curriculum') ||
      lower.includes('resume') ||
      lower.includes('hoja de vida') ||
      lower.includes('@') ||
      /\d{3,}/.test(line)
    ) {
      continue;
    }
    if (/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s.'-]{4,55}$/.test(line)) {
      suggestedName = line;
      break;
    }
  }

  return {
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    suggestedName,
  };
}
