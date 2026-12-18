import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

export const LoginPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const normalizeWhatsapp = (raw: string) => raw.replace(/[^\d]/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw new Error(error.message);
      } else {
        const cleanName = fullName.trim();
        const cleanWhatsapp = normalizeWhatsapp(whatsapp);

        if (!cleanName) {
          throw new Error('Ingresa tu nombre completo.');
        }
        if (cleanWhatsapp.length < 10) {
          throw new Error('Ingresa un número de WhatsApp válido (incluyendo código de país).');
        }

        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: cleanName,
              whatsapp: cleanWhatsapp,
            },
          },
        });
        if (error) throw new Error(error.message);

        setFeedback({
          type: 'ok',
          text: 'Cuenta creada con tu WhatsApp. Revisa tu correo si tienes confirmación activa o inicia sesión.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error de autenticación',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <div className="mb-4 flex justify-center">
          <img
            src="/icon-512.png"
            alt="CareSync — Gestión Familiar de Salud"
            className="h-24 w-24 object-contain drop-shadow-md"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.fallbackTried) {
                target.dataset.fallbackTried = '1';
                target.src = '/icon.svg';
              } else {
                target.style.display = 'none';
              }
            }}
          />
        </div>

        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-sky-400">
            CareSync · Cuidado Familiar
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta en CareSync'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Administra medicamentos, citas, autorizaciones, turnos e historias clínicas de tu hogar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300">Nombre completo</label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ej. María Gómez"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  WhatsApp (con código de país)
                </label>
                <input
                  type="tel"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Ej. +57 300 123 4567"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300">Correo electrónico</label>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
          >
            {submitting
              ? 'Procesando...'
              : mode === 'login'
              ? 'Entrar a CareSync'
              : 'Registrar cuenta'}
          </button>
        </form>

        <div className="mt-5 border-t border-slate-800 pt-4 text-center text-xs text-slate-400">
          {mode === 'login' ? (
            <>
              ¿Aún no tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setFeedback(null);
                }}
                className="font-semibold text-sky-400 hover:text-sky-300"
              >
                Regístrate aquí
              </button>
            </>
          ) : (
            <>
              ¿Ya tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setFeedback(null);
                }}
                className="font-semibold text-sky-400 hover:text-sky-300"
              >
                Inicia sesión
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};