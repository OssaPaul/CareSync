-- Migración: Agregar modalidad a citas (presencial, ambulatoria, domiciliaria, telemedicina)
-- Ejecutar en Supabase Dashboard > SQL Editor

-- 1. Crear tipo enum
CREATE TYPE appointment_modality AS ENUM (
  'presencial',
  'ambulatoria',
  'domiciliaria',
  'telemedicina'
);

-- 2. Agregar columna a la tabla existente con valor por defecto 'presencial'
ALTER TABLE appointments_and_authorizations
ADD COLUMN modality appointment_modality NOT NULL DEFAULT 'presencial';

-- 3. Índice opcional para filtrar por modalidad
CREATE INDEX idx_appointments_modality ON appointments_and_authorizations(modality);

-- 4. Comentario para documentación
COMMENT ON COLUMN appointments_and_authorizations.modality IS 'Modalidad de la cita: presencial (IPS/clínica), ambulatoria (centro de salud), domiciliaria (en casa), telemedicina (virtual)';