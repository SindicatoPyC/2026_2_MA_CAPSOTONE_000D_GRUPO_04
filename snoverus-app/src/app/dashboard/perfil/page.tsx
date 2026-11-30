'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';

function formatRut(raw?: string | null): string {
  const clean = String(raw || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (clean.length < 2) return raw || 'No registrado';
  const body = clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${body}-${clean.slice(-1)}`;
}

function getInitials(name?: string | null): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getEtiquetaRol(rol?: string | null): { label: string; badgeClass: string } {
  const r = String(rol || 'socio').trim().toLowerCase();
  if (r === 'superadmin') {
    return {
      label: 'SuperAdmin SaaS',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    };
  }
  if (['admin', 'administrador', 'directiva', 'presidente'].includes(r)) {
    return {
      label: 'Presidente / Directiva',
      badgeClass: 'bg-[#e5b32a]/15 text-[#f3c64f] border-[#e5b32a]/40',
    };
  }
  return {
    label: 'Socio Activo',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  };
}

export default function PerfilPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [sinSesion, setSinSesion] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [sindicato, setSindicato] = useState<any>(null);
  const [votosHistoricos, setVotosHistoricos] = useState<any[]>([]);
  const [asistenciasQR, setAsistenciasQR] = useState<any[]>([]);

  const cargarPerfilCompleto = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      // 1. Obtener usuario autenticado (con respaldo a getSession por hidratación)
      let user = (await supabase.auth.getUser()).data.user;
      if (!user) {
        const { data: sessData } = await supabase.auth.getSession();
        user = sessData.session?.user ?? null;
      }

      if (!user) {
        setSinSesion(true);
        setProfile(null);
        return;
      }

      setSinSesion(false);

      // 2. Traer perfil real desde public.profiles (por id y fallback por email)
      let { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!profileData && user.email) {
        const { data: byEmail } = await supabase
          .from('profiles')
          .select('*')
          .ilike('email', user.email)
          .maybeSingle();
        profileData = byEmail;
      }

      const perfilFinal = profileData || {
        id: user.id,
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Usuario',
        email: user.email || '',
        rut: '',
        telefono: '',
        role: 'socio',
        estado: 'activo',
        sindicato_id: null,
        created_at: user.created_at,
      };

      setProfile(perfilFinal);

      // Sincronizar cookies y tenant activo para mantener consistencia de sesión
      const rolActual = String(perfilFinal.role || 'socio').trim().toLowerCase();
      const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `sb-sindicato-session=${encodeURIComponent(
        perfilFinal.email || user.email || ''
      )}; path=/; max-age=86400; SameSite=Lax${secureFlag}`;
      document.cookie = `sb-sindicato-rol=${encodeURIComponent(
        rolActual
      )}; path=/; max-age=86400; SameSite=Lax${secureFlag}`;

      // 3. Resolver sindicato actual sin joins embebidos
      let targetSindId: number | null = perfilFinal.sindicato_id
        ? Number(perfilFinal.sindicato_id)
        : null;

      if (rolActual === 'superadmin') {
        const cached = localStorage.getItem('sindicato_activo');
        if (cached && !Number.isNaN(Number(cached))) {
          targetSindId = Number(cached);
        }
      } else if (targetSindId) {
        localStorage.setItem('sindicato_activo', String(targetSindId));
      }

      if (targetSindId) {
        const { data: sindData } = await supabase
          .from('sindicatos')
          .select('id, nombre, rut_sindicato, plan_activo, estado, logo_url')
          .eq('id', targetSindId)
          .maybeSingle();
        setSindicato(sindData || null);
      } else {
        setSindicato(null);
      }

      // 4. Traer historial de votos y asistencias QR tolerando todos los formatos de RUT
      const rutClean = String(perfilFinal.rut || '').replace(/[^0-9kK]/g, '').toUpperCase();
      if (rutClean.length >= 7) {
        const rutGuion = `${rutClean.slice(0, -1)}-${rutClean.slice(-1)}`;
        const rutPuntos = formatRut(rutClean);
        const variantes = Array.from(
          new Set([
            rutClean,
            rutClean.toLowerCase(),
            rutGuion,
            rutGuion.toLowerCase(),
            rutPuntos,
            rutPuntos.toLowerCase(),
          ])
        );
        const filtroRut = variantes.map((v) => `usuario_rut.eq.${v}`).join(',');

        const [votosRes, asistRes] = await Promise.all([
          supabase
            .from('votos_registrados')
            .select('id, asamblea_id, opcion_elegida, created_at')
            .or(filtroRut)
            .order('created_at', { ascending: false })
            .limit(25),
          supabase
            .from('asistencia_asambleas')
            .select('id, asamblea_titulo, hora_entrada, hora_salida')
            .or(filtroRut)
            .order('hora_entrada', { ascending: false })
            .limit(25),
        ]);

        const listaVotos = Array.isArray(votosRes.data) ? votosRes.data : [];

        // Enriquecer títulos de votaciones con consulta separada (0 errores de FK)
        if (listaVotos.length > 0) {
          const idsAsambleas = Array.from(
            new Set(listaVotos.map((v) => v.asamblea_id).filter(Boolean))
          );
          let mapaTitulos: Record<string, string> = {};

          if (idsAsambleas.length > 0) {
            const { data: asambleasData } = await supabase
              .from('asambleas_votaciones')
              .select('id, titulo')
              .in('id', idsAsambleas);

            if (Array.isArray(asambleasData)) {
              asambleasData.forEach((a) => {
                mapaTitulos[String(a.id)] = a.titulo;
              });
            }
          }

          setVotosHistoricos(
            listaVotos.map((v) => ({
              ...v,
              asamblea_titulo: mapaTitulos[String(v.asamblea_id)] || `Votación #${v.asamblea_id}`,
            }))
          );
        } else {
          setVotosHistoricos([]);
        }

        setAsistenciasQR(Array.isArray(asistRes.data) ? asistRes.data : []);
      } else {
        setVotosHistoricos([]);
        setAsistenciasQR([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    cargarPerfilCompleto();

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        cargarPerfilCompleto();
      } else if (event === 'SIGNED_OUT') {
        setSinSesion(true);
        setProfile(null);
      }
    });

    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, [cargarPerfilCompleto]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    localStorage.removeItem('sindicato_activo');
    document.cookie = 'sb-sindicato-session=; path=/; max-age=0;';
    document.cookie = 'sb-sindicato-rol=; path=/; max-age=0;';
    router.push('/');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] bg-[#090d16] flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-8 h-8 border-2 border-slate-700 border-t-[#e5b32a] rounded-full animate-spin" />
        <p className="text-slate-400 text-xs font-mono">Sincronizando perfil y sesión...</p>
      </div>
    );
  }

  if (sinSesion || !profile) {
    return (
      <div className="min-h-[70vh] bg-[#090d16] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#111625] border border-white/10 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-300 flex items-center justify-center mx-auto text-xl">
            🔒
          </div>
          <h1 className="text-xl font-bold text-white">No hay una sesión activa</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Tu sesión expiró o se cerró en otra pestaña. Inicia sesión nuevamente con tu RUT y
            contraseña para ver tu perfil y acceder a tu sindicato.
          </p>
          <Link
            href="/"
            className="inline-block w-full py-3 px-5 rounded-xl bg-[#e5b32a] hover:bg-[#f0c038] text-[#090d16] font-bold text-sm transition-colors"
          >
            Ir a Iniciar Sesión →
          </Link>
        </div>
      </div>
    );
  }

  const rol = String(profile.role || 'socio').trim().toLowerCase();
  const esAdmin = ['superadmin', 'admin', 'administrador', 'directiva', 'presidente'].includes(rol);
  const rolInfo = getEtiquetaRol(rol);
  const estadoCuenta = String(profile.estado || 'activo').trim().toLowerCase();

  return (
    <div className="min-h-screen bg-[#090d16] font-sans text-slate-100 pb-16">
      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Tarjeta de Identidad Real */}
        <section className="bg-[#111625] rounded-3xl border border-white/10 p-6 sm:p-8 relative overflow-hidden shadow-2xl">
          <div className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-[#e5b32a]/10 blur-3xl" />

          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <div className="bg-[#e5b32a]/15 border border-[#e5b32a]/40 text-[#e5b32a] font-black text-2xl w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center shadow-lg shrink-0">
                {getInitials(profile.full_name)}
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight truncate">
                  {profile.full_name || 'Usuario'}
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span
                    className={`text-[11px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${rolInfo.badgeClass}`}
                  >
                    {rolInfo.label}
                  </span>
                  {sindicato && (
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-white/[0.06] text-slate-200 border border-white/10">
                      #{sindicato.id} {sindicato.nombre}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-bold uppercase tracking-wider ${
                  estadoCuenta === 'activo'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    estadoCuenta === 'activo' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {estadoCuenta === 'activo' ? 'Vigente' : estadoCuenta}
              </span>

              {rol === 'superadmin' && (
                <Link
                  href="/superadmin"
                  className="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 text-xs font-bold transition-colors"
                >
                  🛡️ SuperAdmin
                </Link>
              )}

              {esAdmin && (
                <Link
                  href="/dashboard/admin"
                  className="px-4 py-2 rounded-xl bg-[#e5b32a] hover:bg-[#f0c038] text-[#090d16] text-xs font-bold transition-colors"
                >
                  ⚙️ Panel Admin
                </Link>
              )}
            </div>
          </div>

          {/* Datos de la cuenta */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-7 pt-6 border-t border-white/[0.08]">
            <div className="bg-[#0b0f1a] p-4 rounded-2xl border border-white/[0.07]">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                RUT Registrado
              </span>
              <span className="text-sm font-bold text-white font-mono">
                {formatRut(profile.rut)}
              </span>
            </div>

            <div className="bg-[#0b0f1a] p-4 rounded-2xl border border-white/[0.07]">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Correo Electrónico
              </span>
              <span className="text-sm font-semibold text-white truncate block" title={profile.email}>
                {profile.email || 'No registrado'}
              </span>
            </div>

            <div className="bg-[#0b0f1a] p-4 rounded-2xl border border-white/[0.07]">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Teléfono
              </span>
              <span className="text-sm font-semibold text-white font-mono">
                {profile.telefono || 'No informado'}
              </span>
            </div>

            <div className="bg-[#0b0f1a] p-4 rounded-2xl border border-white/[0.07]">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Fecha de Afiliación
              </span>
              <span className="text-sm font-semibold text-white">
                {profile.created_at
                  ? new Date(profile.created_at).toLocaleDateString('es-CL', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Registrado en sistema'}
              </span>
            </div>
          </div>

          {/* Accesos rápidos */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mt-5 pt-5 border-t border-white/[0.06]">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard"
                className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                ← Volver al Portal
              </Link>
              <Link
                href="/dashboard/credencial"
                className="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-semibold text-cyan-300 transition-colors"
              >
                🪪 Mi Credencial QR
              </Link>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-semibold text-rose-300 transition-colors cursor-pointer"
            >
              Cerrar Sesión
            </button>
          </div>
        </section>

        {/* Historial de Asistencias QR */}
        <section className="bg-[#111625] rounded-3xl border border-white/10 p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">
                Asistencias a Asambleas QR ({asistenciasQR.length})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Registro verificado de entrada y salida capturado con tu credencial digital.
              </p>
            </div>
            <Link
              href="/dashboard/asistencia"
              className="text-xs font-semibold text-[#e5b32a] hover:underline"
            >
              Ir a Asistencia →
            </Link>
          </div>

          {asistenciasQR.length === 0 ? (
            <div className="bg-[#0b0f1a] border border-white/[0.06] rounded-2xl p-6 text-center text-slate-400 text-xs">
              Aún no registras asistencias escaneadas con este RUT.
            </div>
          ) : (
            <div className="space-y-2.5">
              {asistenciasQR.map((asist) => (
                <div
                  key={asist.id}
                  className="p-4 rounded-2xl bg-[#0b0f1a] border border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-white">{asist.asamblea_titulo}</h3>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      Entrada:{' '}
                      {asist.hora_entrada
                        ? new Date(asist.hora_entrada).toLocaleString('es-CL')
                        : '—'}
                    </p>
                  </div>
                  <span
                    className={`self-start sm:self-center text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg border ${
                      asist.hora_salida
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                    }`}
                  >
                    {asist.hora_salida
                      ? `Salida ${new Date(asist.hora_salida).toLocaleTimeString('es-CL')}`
                      : 'Presente en sesión'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Historial y Auditoría de Votación */}
        <section className="bg-[#111625] rounded-3xl border border-white/10 p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-white">
              Historial y Auditoría de Participación ({votosHistoricos.length})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Registro inmutable de votos emitidos con tu RUT en la base de datos.
            </p>
          </div>

          {votosHistoricos.length === 0 ? (
            <div className="bg-[#0b0f1a] border border-white/[0.06] rounded-2xl p-6 text-center text-slate-400 text-xs">
              No registras votos históricos en asambleas pasadas con este RUT.
            </div>
          ) : (
            <div className="space-y-3">
              {votosHistoricos.map((voto) => (
                <div
                  key={voto.id}
                  className="p-4 sm:p-5 border border-white/[0.08] bg-[#0b0f1a] rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-mono text-slate-400">
                        ID VOTO: #{String(voto.id).toUpperCase()}
                      </span>
                      <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 rounded">
                        VERIFICADO
                      </span>
                    </div>
                    <h3 className="font-bold text-white text-sm sm:text-base">
                      {voto.asamblea_titulo}
                    </h3>
                    {voto.created_at && (
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {new Date(voto.created_at).toLocaleString('es-CL')}
                      </p>
                    )}
                  </div>
                  <div className="bg-[#111625] border border-white/10 px-4 py-2 rounded-xl text-left sm:text-right shrink-0">
                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                      Opción Registrada
                    </span>
                    <span className="text-sm font-extrabold text-[#e5b32a] uppercase">
                      {voto.opcion_elegida}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}