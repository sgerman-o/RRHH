import type { ProfileRepository } from '../repositories/profile.repository.js';
import type {
  CreateProfileInput,
  CriterionCategory,
  EducationLevel,
  JobProfile,
  ProfileCriterion,
} from '../types/index.js';
import { AppError } from '../utils/apiResponse.js';

const VALID_EDUCATION_LEVELS: EducationLevel[] = [
  'ninguno',
  'bachiller',
  'tecnico',
  'licenciatura',
  'maestria',
  'doctorado',
];

const VALID_CATEGORIES: CriterionCategory[] = [
  'habilidad_tecnica',
  'idioma',
  'educacion',
  'experiencia',
  'habilidad_blanda',
  'certificacion',
];

export class ProfileService {
  constructor(private readonly profileRepo: ProfileRepository) {}

  list(onlyActive = false): JobProfile[] {
    return this.profileRepo.list(onlyActive);
  }

  getById(id: number): JobProfile {
    const profile = this.profileRepo.findById(id);
    if (!profile) {
      throw new AppError(404, 'Perfil de cargo no encontrado.', 'PROFILE_NOT_FOUND');
    }
    return profile;
  }

  create(rawInput: CreateProfileInput, userId: number): JobProfile {
    const validated = this.validateProfileInput(rawInput);
    return this.profileRepo.create(validated, userId);
  }

  update(id: number, rawInput: CreateProfileInput): JobProfile {
    const validated = this.validateProfileInput(rawInput);
    const updated = this.profileRepo.update(id, validated);
    if (!updated) {
      throw new AppError(404, 'Perfil de cargo no encontrado.', 'PROFILE_NOT_FOUND');
    }
    return updated;
  }

  setActive(id: number, isActive: boolean): JobProfile {
    const updated = this.profileRepo.setActive(id, isActive);
    if (!updated) {
      throw new AppError(404, 'Perfil de cargo no encontrado.', 'PROFILE_NOT_FOUND');
    }
    return updated;
  }

  delete(id: number): void {
    const deleted = this.profileRepo.delete(id);
    if (!deleted) {
      throw new AppError(404, 'Perfil de cargo no encontrado.', 'PROFILE_NOT_FOUND');
    }
  }

  private validateProfileInput(input: CreateProfileInput): CreateProfileInput {
    const title = (input.title ?? '').trim();
    const department = (input.department ?? '').trim();
    const description = (input.description ?? '').trim();
    const minExperienceYears = Number(input.minExperienceYears ?? 0);
    const passingScore = Number(input.passingScore ?? 70);
    const requiredEducationLevel = input.requiredEducationLevel ?? 'ninguno';

    if (title.length < 3) {
      throw new AppError(400, 'El nombre del cargo debe tener al menos 3 caracteres.', 'VALIDATION_ERROR');
    }
    if (department.length < 2) {
      throw new AppError(400, 'El departamento o área es obligatorio.', 'VALIDATION_ERROR');
    }
    if (!Number.isFinite(minExperienceYears) || minExperienceYears < 0 || minExperienceYears > 40) {
      throw new AppError(400, 'Los años mínimos de experiencia deben estar entre 0 y 40.', 'VALIDATION_ERROR');
    }
    if (!Number.isFinite(passingScore) || passingScore < 1 || passingScore > 100) {
      throw new AppError(400, 'El puntaje mínimo de aprobación debe estar entre 1 y 100.', 'VALIDATION_ERROR');
    }
    if (!VALID_EDUCATION_LEVELS.includes(requiredEducationLevel)) {
      throw new AppError(400, 'Nivel educativo requerido inválido.', 'VALIDATION_ERROR');
    }
    if (!Array.isArray(input.criteria) || input.criteria.length === 0) {
      throw new AppError(400, 'Debe definir al menos un criterio de evaluación para el perfil.', 'VALIDATION_ERROR');
    }

    const sanitizedCriteria: ProfileCriterion[] = input.criteria.map((c, idx) => {
      const name = (c.name ?? '').trim();
      const keywords = (c.keywords ?? '').trim();
      const weight = Number(c.weight ?? 0);
      const category = c.category ?? 'habilidad_tecnica';

      if (name.length < 2) {
        throw new AppError(
          400,
          `El criterio #${idx + 1} requiere un nombre válido.`,
          'VALIDATION_ERROR'
        );
      }
      if (!keywords) {
        throw new AppError(
          400,
          `El criterio "${name}" debe incluir al menos una palabra clave.`,
          'VALIDATION_ERROR'
        );
      }
      if (!Number.isFinite(weight) || weight <= 0 || weight > 1000) {
        throw new AppError(
          400,
          `El peso del criterio "${name}" debe ser mayor a 0.`,
          'VALIDATION_ERROR'
        );
      }
      if (!VALID_CATEGORIES.includes(category)) {
        throw new AppError(
          400,
          `Categoría inválida en el criterio "${name}".`,
          'VALIDATION_ERROR'
        );
      }

      return {
        name,
        category,
        keywords,
        weight,
        isMandatory: Boolean(c.isMandatory),
      };
    });

    return {
      title,
      department,
      description,
      minExperienceYears: Math.round(minExperienceYears),
      requiredEducationLevel,
      passingScore: Math.round(passingScore),
      isActive: input.isActive !== false,
      criteria: sanitizedCriteria,
    };
  }
}
