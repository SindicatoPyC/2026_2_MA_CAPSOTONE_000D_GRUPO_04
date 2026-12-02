'use client';

import React from 'react';
import Link from 'next/link';

export default function PrivacidadPage() {
  const abrirConfigCookies = () => {
    window.dispatchEvent(new Event('snoverus:open-cookies'));
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-200 font-sans antialiased">
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07090f]/85 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-5 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-[#07090f] font-black text-xs">
              SN
            </div>
            <span className="font-semibold text-sm text-white tracking-tight">
              Snoverus<span className="text-cyan-400 text-xs align-top ml-0.5">®</span>
            </span>
          </Link>
          <Link
            href="/"
            className="text-xs font-medium text-slate-300 hover:text-white px-3.5 py-2 rounded-lg bg-white/[0.05] border border-white/10 transition-colors"
          >
            ← Volver al inicio
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-12 space-y-8">
        <div className="space-y-3 border-b border-white/10 pb-8">
          <span className="inline-block text-[11px] font-mono uppercase tracking-widest text-cyan-400">
            Protección de Datos Personales · Ley 19.628 & Ley 21.719
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Política de Privacidad y Uso de Cookies
          </h1>
          <p className="text-xs text-slate-400 font-mono">
            Última actualización: Noviembre 2026 · Snoverus Technologies SpA
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">1. Datos que Recolectamos</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Para operar los portales sindicales contratados, Snoverus procesa únicamente los datos
            necesarios para identificar a los miembros de cada organización: nombre completo, RUT,
            correo electrónico, teléfono de contacto, rol sindical, registros de asistencia QR a
            asambleas, solicitudes de beneficios y tickets de soporte.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">
            2. Aislamiento Multi-Tenant y Seguridad Técnica
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-300 leading-relaxed">
            <li>
              <strong>Aislamiento por organización (RLS):</strong> La base de datos PostgreSQL aplica
              políticas de seguridad a nivel de fila (<em>Row Level Security</em>) vinculadas al
              identificador del sindicato para impedir el acceso cruzado entre distintas
              organizaciones.
            </li>
            <li>
              <strong>Cifrado criptográfico:</strong> Las contraseñas y los códigos de verificación
              de un solo uso se almacenan exclusivamente como hashes irreversibles con algoritmo{' '}
              <strong>Bcrypt</strong>.
            </li>
            <li>
              <strong>Comunicaciones cifradas:</strong> Todo el tráfico viaja bajo protocolo HTTPS /
              TLS y los correos transaccionales se despachan mediante proveedores verificados
              (Brevo y EmailJS).
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">3. Uso de Cookies y Almacenamiento Local</h2>
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d121d]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] text-slate-300 border-b border-white/10">
                <tr>
                  <th className="p-3.5 font-semibold">Categoría</th>
                  <th className="p-3.5 font-semibold">Finalidad</th>
                  <th className="p-3.5 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-slate-300">
                <tr>
                  <td className="p-3.5 font-medium text-white">Cookies Esenciales</td>
                  <td className="p-3.5">
                    Mantener la sesión autenticada, el rol de acceso y la protección contra
                    suplantación.
                  </td>
                  <td className="p-3.5 text-emerald-400 font-mono">Obligatorias</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-white">Preferencias UI</td>
                  <td className="p-3.5">
                    Guardar la configuración visual del tenant y estado de consentimiento.
                  </td>
                  <td className="p-3.5 text-cyan-400 font-mono">Opcional</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-white">Métricas de Rendimiento</td>
                  <td className="p-3.5">
                    Medición agregada de tiempos de carga y estabilidad de módulos.
                  </td>
                  <td className="p-3.5 text-cyan-400 font-mono">Opcional</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={abrirConfigCookies}
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-cyan-300 cursor-pointer transition-colors"
          >
            ⚙️ Cambiar mis preferencias de cookies
          </button>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">
            4. Derechos de los Titulares (ARCO)
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Todo socio o administrador puede solicitar el acceso, rectificación, cancelación u
            oposición respecto de sus datos personales a través de la directiva de su sindicato o
            escribiendo al canal oficial de privacidad de Snoverus.
          </p>
        </section>

        <div className="pt-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <span>© 2026 Snoverus Technologies SpA</span>
          <Link href="/terminos" className="text-cyan-400 hover:underline font-medium">
            ← Volver a Términos y Condiciones
          </Link>
        </div>
      </main>
    </div>
  );
}