import React, { useState } from 'react';

interface PromoPageProps {
  onGoToApp?: () => void;
}

export const PromoPage: React.FC<PromoPageProps> = ({ onGoToApp }) => {
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get('utm_source') || 'directo';

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [plan, setPlan] = useState('Plan Familiar (hasta 2 pacientes · $20.000/mes)');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, email, whatsapp, plan, utm: utmSource }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo registrar tu solicitud.');
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        {/* Cabecera */}
        <div className="text-center">
          <img
            src="/icon-512.png"
            alt="CareSync"
            className="mx-auto mb-4 h-20 w-20 object-contain drop-shadow-md"
          />
          <span className="inline-block rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-400">
            Prueba Gratis por 7 Días · Sin compromiso
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            El control clínico de tu hogar en un solo lugar
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Deja atrás los chats sueltos y las notas volantes. Organiza Kardex de medicamentos,
            citas, autorizaciones, bitácora de signos vitales y bóveda de historias clínicas.
          </p>
        </div>

        {/* Grid principal: Video + Formulario de captura */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Columna Video (5 cols) */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
              <div className="aspect-[9/16] w-full bg-black">
                <iframe
                  src="https://www.youtube.com/embed/sU8lYpmkHls"
                  title="CareSync — Video Promocional"
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
            <p className="mt-2 text-center text-xs text-slate-400">
              Mira cómo funciona CareSync en tu celular o computador.
            </p>
          </div>
		  
          {/* Columna Formulario (7 cols) */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl lg:col-span-7">
            {!sent ? (
              <>
                <h2 className="text-xl font-bold text-white">
                  Activa tus 7 días GRATIS hoy
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Déjanos tus datos de contacto, recibe tu guía de inicio inmediato y entra a la app.
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. María Fernanda Gómez"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300">
                        Correo electrónico
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="tu@correo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300">
                        WhatsApp / Celular
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="Ej. 300 123 4567"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Plan que te interesa tras los 7 días gratis
                    </label>
                    <select
                      value={plan}
                      onChange={(e) => setPlan(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                    >
                      <option value="Plan Familiar (hasta 2 pacientes · $20.000/mes)">
                        Plan Familiar — Hasta 2 pacientes ($20.000 COP/mes)
                      </option>
                      <option value="Plan Cuidador-Enfermero (hasta 5 pacientes · $30.000/mes)">
                        Plan Cuidador-Enfermero — Hasta 5 pacientes ($30.000 COP/mes)
                      </option>
                      <option value="Plan Premium (pacientes ilimitados · $50.000/mes)">
                        Plan Premium — Pacientes ilimitados ($50.000 COP/mes)
                      </option>
                    </select>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[46px] w-full rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg hover:bg-sky-400 disabled:opacity-50"
                  >
                    {loading ? 'Activando tu acceso...' : 'Comenzar mis 7 días GRATIS →'}
                  </button>
                </form>
              </>
            ) : (
              <div className="py-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-xl text-emerald-400">
                  ✓
                </div>
                <h3 className="text-xl font-bold text-white">
                  ¡Listo, {nombre}! Tu prueba de 7 días está activa
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  Te enviamos un correo a <strong>{email}</strong> con los pasos rápidos. Ahora
                  crea tu contraseña en la app para empezar a registrar tu hogar:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (onGoToApp) onGoToApp();
                    else window.location.href = '/';
                  }}
                  className="mt-6 inline-block rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Ingresar y crear mi cuenta en CareSync →
                </button>
              </div>
            )}

            {/* Resumen visual de los 3 planes */}
            <div className="mt-6 border-t border-slate-800 pt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Planes disponibles después de tu prueba gratuita
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-xs font-bold text-sky-400">Plan Familiar</p>
                  <p className="mt-1 text-lg font-extrabold text-white">$20.000<span className="text-xs font-normal text-slate-400">/mes</span></p>
                  <p className="mt-1 text-xs text-slate-400">Hasta 2 pacientes en casa</p>
                </div>
                <div className="rounded-xl border border-sky-500/40 bg-sky-500/5 p-3">
                  <p className="text-xs font-bold text-sky-400">Cuidador-Enfermero</p>
                  <p className="mt-1 text-lg font-extrabold text-white">$30.000<span className="text-xs font-normal text-slate-400">/mes</span></p>
                  <p className="mt-1 text-xs text-slate-400">Hasta 5 pacientes</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-xs font-bold text-emerald-400">Plan Premium</p>
                  <p className="mt-1 text-lg font-extrabold text-white">$50.000<span className="text-xs font-normal text-slate-400">/mes</span></p>
                  <p className="mt-1 text-xs text-slate-400">Pacientes ilimitados</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};