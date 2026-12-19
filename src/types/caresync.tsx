export type HouseholdRole = 'admin' | 'caregiver' | 'viewer';

export type DocumentType = 'CC' | 'TI' | 'RC' | 'CE' | 'PA' | 'PPT' | 'OTRO';

export type BloodType = 'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-';

export type EpsAffiliationType = 'cotizante' | 'beneficiario';

export type PathologyStatus = 'activa' | 'controlada' | 'remision' | 'antecedente';

export type ProviderType = 'eps_ips' | 'pharmacy' | 'lab' | 'specialist' | 'other';

export type MedicationAuthorizationStatus =
  | 'no_requiere'
  | 'pendiente_solicitud'
  | 'en_tramite'
  | 'aprobada'
  | 'vencida';

export type MedicationLogStatus = 'pending' | 'administered' | 'missed' | 'skipped';

export type AppointmentEventType =
  | 'cita_medica'
  | 'examen_laboratorio'
  | 'procedimiento'
  | 'autorizacion'
  | 'terapia';

export type AppointmentModality =
  | 'presencial'
  | 'ambulatoria'
  | 'domiciliaria'
  | 'telemedicina';

export type AppointmentAuthorizationStatus =
  | 'no_requiere'
  | 'pendiente'
  | 'en_tramite'
  | 'aprobada'
  | 'rechazada'
  | 'vencida';

export type AppointmentStatus =
  | 'programada'
  | 'confirmada'
  | 'realizada'
  | 'cancelada'
  | 'reprogramada';

export type CareLogEntryType =
  | 'shift_start'
  | 'shift_end'
  | 'vital_signs'
  | 'feeding_nutrition'
  | 'incident_note'
  | 'daily_summary';

export type ClinicalDocumentCategory =
  | 'historia_clinica'
  | 'epicrisis'
  | 'orden_medica'
  | 'autorizacion'
  | 'resultado_laboratorio'
  | 'formula_medica'
  | 'tutela_soporte'
  | 'otro';

export interface Household {
  id: string;
  name: string;
  city: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface HouseholdMember {
  id: string;
  household_id: string;
  user_id: string;
  full_name: string;
  role: HouseholdRole;
  is_active: boolean;
  whatsapp?: string | null;
  is_billable?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  household_id: string;
  full_name: string;
  birth_date: string; // YYYY-MM-DD
  document_type: DocumentType | null;
  document_number: string | null;
  blood_type: BloodType | null;
  eps_name: string;
  eps_affiliation_type: EpsAffiliationType;
  cotizante_name: string | null;
  email: string | null;
  whatsapp: string | null;
  allergies: string | null;
  general_notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PatientPathology {
  id: string;
  patient_id: string;
  name: string;
  diagnosed_date: string | null; // YYYY-MM-DD
  status: PathologyStatus;
  treating_specialty: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceProvider {
  id: string;
  household_id: string;
  name: string;
  provider_type: ProviderType;
  specialty: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Medication {
  id: string;
  patient_id: string;
  pathology_id: string | null;
  pharmacy_provider_id: string | null;
  medication_name: string;
  dosage: string;
  route: string;
  frequency_hours: number | null;
  schedule_times: string[] | null; // Ej. ['08:00', '20:00']
  start_date: string; // YYYY-MM-DD
  end_date: string | null; // YYYY-MM-DD
  stock_quantity: number;
  stock_unit: string;
  low_stock_threshold: number;
  expiration_date: string | null; // YYYY-MM-DD
  requires_authorization: boolean;
  authorization_status: MedicationAuthorizationStatus;
  requires_alert_control: boolean;
  renewal_alert_date: string | null; // YYYY-MM-DD
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MedicationLog {
  id: string;
  medication_id: string;
  patient_id: string;
  scheduled_for: string; // ISO timestamptz
  administered_at: string | null; // ISO timestamptz
  status: MedicationLogStatus;
  administered_by_member_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface AppointmentAndAuthorization {
  id: string;
  patient_id: string;
  pathology_id: string | null;
  provider_id: string | null;
  event_type: AppointmentEventType;
  modality: AppointmentModality;
  title: string;
  scheduled_at: string; // ISO timestamptz
  authorization_code: string | null;
  authorization_status: AppointmentAuthorizationStatus;
  authorization_due_date: string | null; // YYYY-MM-DD
  dietary_or_prep_instructions: string | null;
  prep_reminder_at: string | null; // ISO timestamptz
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareShiftAndLog {
  id: string;
  patient_id: string;
  caregiver_member_id: string | null;
  entry_type: CareLogEntryType;
  event_date: string; // YYYY-MM-DD
  occurred_at: string; // ISO timestamptz
  systolic_bp: number | null;
  diastolic_bp: number | null;
  heart_rate: number | null;
  oxygen_saturation: number | null;
  glucose_mg_dl: number | null;
  temperature_c: number | null;
  weight_kg: number | null;
  feeding_notes: string | null;
  description: string;
  requires_urgent_attention: boolean;
  created_at: string;
}

export interface ClinicalRecordAndDocument {
  id: string;
  patient_id: string;
  pathology_id: string | null;
  provider_id: string | null;
  category: ClinicalDocumentCategory;
  title: string;
  document_date: string; // YYYY-MM-DD
  valid_until: string | null; // YYYY-MM-DD
  clinical_summary: string | null;
  storage_bucket: string;
  storage_path: string;
  uploaded_by_member_id: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface FieldHelpItem {
  key: string;
  title: string;
  shortHint: string;
  details: string;
  example?: string;
  dateTip?: string;
}

export type SubscriptionPlanCode = 'familiar_20k' | 'cuidador_30k' | 'premium_50k';

export type SubscriptionStatus =
  | 'trialing'
  | 'grace_period'
  | 'active'
  | 'past_due'
  | 'canceled';

export type SubscriptionPaymentStatus =
  | 'pending_verification'
  | 'approved'
  | 'rejected';

export interface SubscriptionPlanCatalogItem {
  plan_code: SubscriptionPlanCode;
  plan_name: string;
  monthly_price_cop: number;
  max_active_patients: number | null;
}

export interface HouseholdSubscription {
  id: string;
  household_id: string;
  owner_user_id: string;
  billing_email: string;
  plan_code: SubscriptionPlanCode;
  plan_name: string;
  monthly_price_cop: number;
  max_active_patients: number | null;
  status: SubscriptionStatus;
  trial_started_at: string;
  trial_ends_at: string;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_until: string | null;
  last_notice_key: string | null;
  last_notice_sent_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SubscriptionPayment {
  id: string;
  subscription_id: string;
  household_id: string;
  plan_code: SubscriptionPlanCode;
  amount_cop: number;
  payment_method: string;
  payment_reference: string | null;
  proof_url: string | null;
  status: SubscriptionPaymentStatus;
  period_days: number;
  paid_at: string;
  verified_at: string | null;
  verified_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface SubscriptionApiResponse {
  ok: boolean;
  subscription: HouseholdSubscription | null;
  active_patients: number;
  recommended_plan: SubscriptionPlanCatalogItem;
}

export interface SubscriptionSummary {
  subscription: HouseholdSubscription | null;
  activePatients: number;
  recommendedPlan: SubscriptionPlanCatalogItem;
  daysRemaining: number | null;
  graceDaysRemaining: number | null;
  isOverQuota: boolean;
  needsUpgrade: boolean;
  isBlocked: boolean;
  isReadOnly: boolean;
  canAddPatient: boolean;
  statusLabel: string;
}