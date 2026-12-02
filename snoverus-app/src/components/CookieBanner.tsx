'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';

interface CookiePrefs {
  esenciales: true;
  preferencias: boolean;
  analitica: boolean;
  estado: 'accepted' | 'rejected' | 'custom';
  fecha: string;
}

const STORAGE_KEY = 'snoverus_cookie_consent_v1';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [configurando, setConfigurando] = useState(false);
  const [preferencias, setPreferencias] = useState(true);
  const [analitica, setAnalitica] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const timer = setTimeout(() => setVisible(true), 450);
        return () => clearTimeout(timer);
      } else {
        const parsed = JSON.parse(saved) as CookiePrefs;
        setPreferencias(Boolean(parsed.preferencias));
        setAnalitica(Boolean(parsed.analitica));
      }
    } catch {
      setVisible(true);
    }
  }, []);

  // Permite reabrir el panel desde el botón "Gestionar Cookies" del footer durante la demo
  useEffect(() => {
    const handleReopen = () => {
      setConfigurando(true);
      setVisible(true);
    };
    window.addEventListener('snoverus:open-cookies', handleReopen);
    return () => window.removeEventListener('snoverus:open-cookies', handleReopen);
  }, []);

  const guardarConsentimiento = (prefs: Omit<CookiePrefs, 'esenciales' | 'fecha'>) => {
    const payload: CookiePrefs = {
      esenciales: true,
      preferencias: prefs.preferencias,
      analitica: prefs.analitica,
      estado: prefs.estado,
      fecha: new Date().toISOString(),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `snoverus-consent=${prefs.estado}; path=/; max-age=15552000; SameSite=Lax${secure}`;
    } catch {
      // Ignorar errores de almacenamiento privado
    }

    setPreferencias(prefs.preferencias);
    setAnalitica(prefs.analitica);
    setConfigurando(false);
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 sm:max-w-md"
        >
          <div className="bg-[#0e131e]/95 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl shadow-black/70 text-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)] shrink-0" />
                <h3 className="text-sm font-semibold text-white tracking-tight">
                  Privacidad y Cookies de Snoverus
                </h3>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/[0.06] text-slate-400 border border-white/10">
                Ley 21.719
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
              Utilizamos cookies técnicas estrictamente necesarias para mantener tu sesión segura
              y aislar el acceso de cada organización. Puedes aceptar las cookies opcionales o
              rechazarlas cuando quieras. Consulta nuestra{' '}
              <Link href="/privacidad" className="text-cyan-400 hover:underline font-medium">
                Política de Privacidad
              </Link>{' '}
              y{' '}
              <Link href="/terminos" className="text-cyan-400 hover:underline font-medium">
                Términos del Servicio
              </Link>
              .
            </p>

            {/* Panel desplegable de configuración */}
            <AnimatePresence>
              {configurando && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 pt-3.5 border-t border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                      <div>
                        <p className="text-xs font-semibold text-white">Esenciales y Sesión</p>
                        <p className="text-[11px] text-slate-400">
                          Autenticación por RUT, rol y protección CSRF.
                        </p>
                      </div>
                      <span className="text-[10px] font-mono font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 rounded-md shrink-0">
                        Siempre activas
                      </span>
                    </div>

                    <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] cursor-pointer">
                      <div>
                        <p className="text-xs font-semibold text-white">Preferencias de Interfaz</p>
                        <p className="text-[11px] text-slate-400">
                          Recuerda tema visual y organización activa.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={preferencias}
                        onChange={(e) => setPreferencias(e.target.checked)}
                        className="w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] cursor-pointer">
                      <div>
                        <p className="text-xs font-semibold text-white">Métricas de Rendimiento</p>
                        <p className="text-[11px] text-slate-400">
                          Telemetría anónima para mejorar estabilidad.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={analitica}
                        onChange={(e) => setAnalitica(e.target.checked)}
                        className="w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
                      />
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Acciones */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {configurando ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      guardarConsentimiento({
                        preferencias,
                        analitica,
                        estado: 'custom',
                      })
                    }
                    className="flex-1 py-2.5 px-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#070a10] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Guardar preferencias
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      guardarConsentimiento({
                        preferencias: false,
                        analitica: false,
                        estado: 'rejected',
                      })
                    }
                    className="py-2.5 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Rechazar opcionales
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      guardarConsentimiento({
                        preferencias: true,
                        analitica: true,
                        estado: 'accepted',
                      })
                    }
                    className="flex-1 py-2.5 px-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#070a10] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Aceptar todas
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      guardarConsentimiento({
                        preferencias: false,
                        analitica: false,
                        estado: 'rejected',
                      })
                    }
                    className="flex-1 py-2.5 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Rechazar opcionales
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigurando(true)}
                    className="w-full py-2 px-3 rounded-xl text-[11px] font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Configurar cookies manualmente
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}