'use client';

import React from 'react';
import Link from 'next/link';

export default function TerminosPage() {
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
            Marco Legal & Licenciamiento SaaS
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Términos y Condiciones del Servicio
          </h1>
          <p className="text-xs text-slate-400 font-mono">
            Última actualización: Noviembre 2026 · Snoverus Technologies SpA · Santiago, Chile
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">1. Objeto y Naturaleza de la Plataforma</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            <strong>Snoverus®</strong> es una plataforma de software como servicio (SaaS) de
            arquitectura <em>multi-tenant</em> diseñada para la gestión administrativa, operativa y
            comunicacional de sindicatos y organizaciones gremiales en Chile. Cada organización
            contratante (&ldquo;Cliente&rdquo; o &ldquo;Tenant&rdquo;) opera dentro de un espacio
            lógico aislado identificado por su propio código institucional, administrado por sus
            dirigentes autorizados.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">
            2. Propiedad Intelectual, Marca y Derechos Reservados
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Todo el código fuente, arquitectura de base de datos multi-tenant, interfaces UI/UX,
            flujos de verificación criptográfica, diseños, logotipos, signos distintivos y
            documentación técnica asociados a <strong>Snoverus®</strong> son propiedad exclusiva de{' '}
            <strong>Snoverus Technologies SpA</strong> y se encuentran protegidos conforme a la Ley
            N.º 17.336 sobre Propiedad Intelectual y la Ley N.º 19.039 sobre Propiedad Industrial en
            Chile (con registro de marca y arquitectura en tramitación ante INAPI). Queda prohibida
            la reproducción, ingeniería inversa, sublicenciamiento o distribución no autorizada de
            cualquier componente de la plataforma.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">
            3. Planes, Periodo de Prueba (Trial 30 días) y Pagos
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-300 leading-relaxed">
            <li>
              El acceso a los módulos funcionales depende del plan contratado (Básico, Estándar,
              Premium) o de la modalidad promocional <strong>Trial de 30 días</strong>.
            </li>
            <li>
              Los pagos electrónicos se procesan mediante la pasarela certificada{' '}
              <strong>Webpay Plus (Transbank)</strong>. Snoverus no almacena números completos de
              tarjetas de crédito o débito en sus servidores.
            </li>
            <li>
              Al finalizar el periodo Trial sin renovación a un plan de pago, el acceso operativo del
              sindicato se suspenderá temporalmente resguardando sus registros históricos para una
              eventual reactivación.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">
            4. Cuentas, Roles y Seguridad de Credenciales
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Cada sindicato cuenta con un Administrador Único inicial validado mediante código
            criptográfico de un solo uso (Bcrypt) y aprobación administrativa. La directiva de cada
            organización es responsable de la veracidad del padrón de socios que apruebe, del
            resguardo de sus credenciales y del cumplimiento de los estatutos internos del
            sindicato.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">
            5. Disponibilidad, Asistencia Legal IA y Limitación de Responsabilidad
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Las herramientas de orientación laboral asistida por inteligencia artificial disponibles
            en Snoverus tienen carácter estrictamente informativo y referencial conforme al Código
            del Trabajo vigente en Chile, y no sustituyen el patrocinio formal de un abogado
            habilitado ni los dictámenes oficiales de la Dirección del Trabajo.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">6. Legislación Aplicable y Jurisdicción</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Estos Términos y Condiciones se rigen íntegramente por las leyes de la República de
            Chile. Cualquier controversia derivada de su interpretación o ejecución se someterá a la
            competencia de los tribunales ordinarios de justicia de la ciudad de Santiago.
          </p>
        </section>

        <div className="pt-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <span>© 2026 Snoverus Technologies SpA · Todos los derechos reservados.</span>
          <Link href="/privacidad" className="text-cyan-400 hover:underline font-medium">
            Ver Política de Privacidad y Cookies →
          </Link>
        </div>
      </main>
    </div>
  );
}