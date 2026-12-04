import { FieldHelpItem } from '../types/caresync';

export const FIELD_HELP_CONTENT: Record<string, FieldHelpItem> = {
  eps_affiliation_type: {
    key: 'eps_affiliation_type',
    title: 'Tipo de vinculación a la EPS',
    shortHint: 'Indica si el paciente es cotizante o beneficiario.',
    details:
      'En un mismo hogar puede haber dos pacientes con EPS distintas o distintos tipos de afiliación. Seleccionar "beneficiario" permite registrar el nombre del cotizante titular para trámites, autorizaciones o reclamaciones.',
    example: 'Beneficiario — Cotizante titular: María Rendón',
  },
  blood_type: {
    key: 'blood_type',
    title: 'Tipo de sangre y factor RH',
    shortHint: 'Dato crítico ante urgencias médicas o traslados.',
    details:
      'Mantén verificado el grupo sanguíneo (O+, O-, A+, A-, B+, B-, AB+, AB-) a partir de un soporte clínico o documento oficial.',
    example: 'O+',
  },
  renewal_alert_date: {
    key: 'renewal_alert_date',
    title: 'Fecha de alerta para renovación o autorización',
    shortHint: 'Cuándo pedir fórmula o trámite antes de agotarse.',
    details:
      'Programa esta fecha varios días antes de que se acabe el inventario o venza la fórmula/autorización, considerando demoras de EPS o farmacia.',
    dateTip: 'Úsala como recordatorio preventivo, no el día exacto en que queda en cero.',
    example: 'Si el tratamiento alcanza hasta el 20, alerta el 12.',
  },
  dietary_or_prep_instructions: {
    key: 'dietary_or_prep_instructions',
    title: 'Preparación previa o restricción alimentaria',
    shortHint: 'Ayuno, dieta o pasos antes de cita o examen.',
    details:
      'Registra si el paciente requiere ayuno, suspender algún medicamento previo o llevar documentos/muestras para que aparezca destacado antes del evento.',
    dateTip: 'Combínalo con la fecha y hora de la cita para evitar cancelaciones.',
    example: 'Ayuno de 8 horas; llevar orden impresa y autorización vigente.',
  },
  document_date: {
    key: 'document_date',
    title: 'Fecha del documento o atención clínica',
    shortHint: 'Fecha en que se emitió la historia, orden o examen.',
    details:
      'Las historias clínicas y soportes nunca se borran; se ordenan por fecha de emisión o consulta para reconstruir fácilmente la evolución del paciente.',
    dateTip: 'Si el documento tiene vigencia o caducidad, regístrala en "Válido hasta".',
    example: 'Fecha del documento: 2026-11-18',
  },
  patient_full_name: {
    key: 'patient_full_name',
    title: 'Nombre completo del paciente',
    shortHint: 'Tal como aparece en el documento de identidad y EPS.',
    details:
      'Usar el nombre legal exacto evita inconsistencias al generar reportes médicos, autorizaciones de EPS o soportes de entrega de medicamentos.',
    example: 'Carlos Alberto Rendón Gómez',
  },
  birth_date: {
    key: 'birth_date',
    title: 'Fecha de nacimiento',
    shortHint: 'Permite calcular la edad exacta en reportes y consultas.',
    details:
      'La edad se calcula automáticamente a partir de esta fecha para mostrarla en la cabecera del paciente y en los resúmenes clínicos.',
    dateTip: 'Verifica día, mes y año según la cédula o tarjeta de identidad.',
    example: '1948-05-14',
  },
  document_number: {
    key: 'document_number',
    title: 'Número de identificación',
    shortHint: 'Documento usado para validar citas, laboratorio y farmacia.',
    details:
      'Tener el número de documento a la mano agiliza llamadas a la EPS, reclamo de medicamentos y admisiones en urgencias o consulta externa.',
    example: 'CC 70.123.456',
  },
  eps_name: {
    key: 'eps_name',
    title: 'EPS o entidad de salud asignada',
    shortHint: 'Cada paciente del hogar puede pertenecer a una EPS distinta.',
    details:
      'Registra la EPS actual del paciente (ej. Sura, Sanitas, Nueva EPS, Salud Total, Compensar, Coosalud). Esto define dónde se tramitan autorizaciones, citas y entregas.',
    example: 'EPS Sura',
  },
  cotizante_name: {
    key: 'cotizante_name',
    title: 'Nombre del cotizante titular',
    shortHint: 'Requerido cuando el paciente está afiliado como beneficiario.',
    details:
      'Muchas EPS solicitan los datos del cotizante principal para autorizar servicios, certificados de afiliación o radicar solicitudes.',
    example: 'Paul Ossa Rendón',
  },
  allergies: {
    key: 'allergies',
    title: 'Alergias conocidas',
    shortHint: 'Alerta visible en todo momento para cuidadores y médicos.',
    details:
      'Registra alergias a medicamentos (ej. Penicilina, Dipirona, AINEs), alimentos o medios de contraste. Aparecerá destacada en el perfil del paciente.',
    example: 'Alergia a Penicilina y mariscos',
  },
  pathology_name: {
    key: 'pathology_name',
    title: 'Patología o condición médica',
    shortHint: 'Diagnóstico al que luego podrás vincular medicamentos y citas.',
    details:
      'Registrar cada enfermedad por separado permite asociar qué medicamentos, exámenes y especialistas corresponden a cada patología.',
    dateTip: 'Si recuerdas la fecha aproximada de diagnóstico, regístrala para ordenar el historial.',
    example: 'Hipertensión arterial crónica',
  },
  medication_name: {
    key: 'medication_name',
    title: 'Nombre del medicamento',
    shortHint: 'Nombre genérico o comercial y concentración de referencia.',
    details:
      'Indica con claridad el fármaco y, si aplica, la presentación para evitar confusiones cuando hay varios medicamentos o cuidadores.',
    example: 'Losartán 50 mg',
  },
  medication_schedule_times: {
    key: 'medication_schedule_times',
    title: 'Horarios programados del día',
    shortHint: 'Horas exactas separadas por coma en formato 24h (HH:MM).',
    details:
      'Si el medicamento tiene horas fijas, escríbelas separadas por coma. Desde aquí podrás generar las tomas programadas del día en el Kardex.',
    dateTip: 'Revisa los intervalos de horas para no cruzar dosis ni olvidar tomas nocturnas.',
    example: '08:00, 20:00',
  },
  medication_stock_threshold: {
    key: 'medication_stock_threshold',
    title: 'Inventario actual y umbral de alerta',
    shortHint: 'Cantidad disponible y cuándo avisar que se está agotando.',
    details:
      'Cada toma marcada como administrada puede descontar inventario. El umbral define a partir de cuántas unidades se dispara la alerta de reposición.',
    example: 'Stock: 14 tabletas · Alerta desde: 5 tabletas',
  },
  medication_expiration_date: {
    key: 'medication_expiration_date',
    title: 'Fecha de vencimiento del lote o caja',
    shortHint: 'Caducidad física del medicamento almacenado.',
    details:
      'Ayuda a detectar medicamentos vencidos o próximos a vencer antes de administrarlos al paciente.',
    dateTip: 'Revisa siempre el empaque físico y actualízala al recibir una nueva entrega.',
    example: '2027-08-31',
  },
  appointment_provider: {
    key: 'appointment_provider',
    title: 'IPS, clínica, laboratorio o especialista',
    shortHint: 'Entidad prestadora asociada al evento con su dirección.',
    details:
      'Registra o selecciona la IPS, laboratorio o médico especialista del hogar para tener su dirección y teléfono a la mano el día de la cita o examen.',
    example: 'IPS Universitaria · Calle 64 # 51D-154',
  },
  authorization_code_due: {
    key: 'authorization_code_due',
    title: 'Código y fecha de vencimiento de autorización',
    shortHint: 'Radicado o autorización de la EPS y hasta cuándo aplica.',
    details:
      'Controla si la autorización ya fue aprobada o está pendiente/en trámite, y registra su fecha límite para evitar que caduque antes de la cita o examen.',
    dateTip: 'Verifica siempre la vigencia antes de agendar o asistir a la entidad prestadora.',
    example: 'AUT-984321 · Vence: 2026-12-20',
  },
  appointment_prep_reminder: {
    key: 'appointment_prep_reminder',
    title: 'Recordatorio previo de preparación',
    shortHint: 'Fecha y hora en que conviene destacar ayuno o alistamiento.',
    details:
      'Útil cuando la preparación inicia horas antes de la cita (por ejemplo, ayuno nocturno o suspensión previa de algún medicamento).',
    dateTip: 'Configúrala horas antes del turno para que el cuidador o familia actúe a tiempo.',
    example: 'El día anterior a las 20:00 para ayuno de 8 horas',
  },
  care_entry_type: {
    key: 'care_entry_type',
    title: 'Tipo de registro en bitácora',
    shortHint: 'Clasifica inicio/fin de turno, signos vitales, comida o novedad.',
    details:
      'Separa los movimientos operativos del día para que el familiar o el médico encuentren rápido lo que busca: relevos de turno, tensión/glucemia/saturación, alimentación o incidentes.',
    example: 'vital_signs (Signos vitales) o shift_start (Inicio de turno)',
  },
  vital_signs_fields: {
    key: 'vital_signs_fields',
    title: 'Signos vitales y controles del día',
    shortHint: 'Llena solo los valores medidos en el momento del control.',
    details:
      'Puedes registrar tensión arterial sistólica/diastólica, frecuencia cardíaca, saturación de oxígeno (SpO2), glucometría, temperatura o peso según lo que indique el plan de cuidado.',
    dateTip: 'Registra la fecha y hora exacta en que se tomó la medición.',
    example: 'TA: 128/82 mmHg · FC: 74 lpm · SpO2: 96%',
  },
  feeding_nutrition_notes: {
    key: 'feeding_nutrition_notes',
    title: 'Alimentación y nutrición',
    shortHint: 'Tolerancia, porciones, líquidos o dieta indicada.',
    details:
      'Anota qué comió o bebió el paciente, si hubo buena tolerancia, inapetencia o si se respetó alguna restricción nutricional.',
    example: 'Desayuno completo con buena tolerancia; dieta baja en sodio',
  },
  requires_urgent_attention: {
    key: 'requires_urgent_attention',
    title: 'Marcar como atención urgente',
    shortHint: 'Destaca la novedad en el tablero "Estado del Día".',
    details:
      'Actívalo si observas síntomas anormales, caída, fiebre, desorientación, rechazo de medicamentos o cualquier evento que requiera revisión pronta del administrador o médico.',
    example: 'Mareos persistentes tras la toma de la mañana',
  },
  clinical_doc_category: {
    key: 'clinical_doc_category',
    title: 'Categoría del documento clínico',
    shortHint: 'Clasifica historias clínicas, epicrisis, órdenes, exámenes o soportes.',
    details:
      'Organiza los archivos médicos para ubicarlos en segundos durante una consulta, trámite de EPS o revisión familiar.',
    example: 'historia_clinica, epicrisis, orden_medica, resultado_laboratorio',
  },
  clinical_doc_valid_until: {
    key: 'clinical_doc_valid_until',
    title: 'Válido hasta (fecha de vencimiento del soporte)',
    shortHint: 'Opcional: útil para órdenes médicas, fórmulas o autorizaciones con vigencia.',
    details:
      'Las historias clínicas y epicrisis quedan como registro histórico permanente; si el documento tiene fecha de caducidad o vigencia, regístrala aquí.',
    dateTip: 'Usa esta fecha para saber si una orden o autorización sigue vigente.',
    example: '2027-01-15',
  },
  clinical_summary_notes: {
    key: 'clinical_summary_notes',
    title: 'Resumen clínico o hallazgos clave',
    shortHint: 'Puntos esenciales para consultar rápido sin abrir todo el archivo.',
    details:
      'Resume diagnósticos, ajustes de tratamiento, resultados relevantes o indicaciones del especialista para tener el contexto inmediato en consulta.',
    example: 'Ajuste de dosis y control de laboratorios en 3 meses',
  },

};