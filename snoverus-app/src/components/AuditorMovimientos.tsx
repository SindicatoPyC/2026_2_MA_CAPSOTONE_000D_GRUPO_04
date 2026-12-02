'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createClient } from '../app/lib/supabase';

interface AuditLog {
  id: number;
  created_at: string;
  sindicato_id: number | null;
  sindicato_nombre: string | null;
  actor_id: string | null;
  actor_nombre: string;
  actor_email: string | null;
  actor_rol: string;
  tabla: string;
  modulo: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE';
  registro_id: string | null;
  resumen: string;
  datos_anteriores: Record<string, any> | null;
  datos_nuevos: Record<string, any> | null;
}

interface SindicatoBasico {
  id: number;
  nombre: string;
}

interface Props {
  sindicatos: SindicatoBasico[];
}

function obtenerDiferencias(
  antes: Record<string, any> | null,
  despues: Record<string, any> | null
): Array<{ campo: string; antes: any; despues: any }> {
  const keys = Array.from(
    new Set([...Object.keys(antes || {}), ...Object.keys(despues || {})])
  );
  return keys
    .filter((k) => JSON.stringify(antes?.[k]) !== JSON.stringify(despues?.[k]))
    .map((campo) => ({
      campo,
      antes: antes?.[campo],
      despues: despues?.[campo],
    }));
}

function formatearValor(val: any): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export default function AuditorMovimientos({ sindicatos }: Props) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [cargando, setCargando] = useState(true);
  const [enVivo, setEnVivo] = useState(false);
  const [expandidoId, setExpandidoId] = useState<number | null>(null);

  // Filtros
  const [filtroSindicato, setFiltroSindicato] = useState<string>('todos');
  const [filtroModulo, setFiltroModulo] = useState<string>('todos');
  const [filtroAccion, setFiltroAccion] = useState<string>('todas');
  const [filtroRol, setFiltroRol] = useState<string>('todos');
  const [busqueda, setBusqueda] = useState('');

  const cargarLogs = useCallback(async () => {
    setCargando(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (!error && Array.isArray(data)) {
        setLogs(data as AuditLog[]);
      }
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarLogs();

    const supabase = createClient();
    const channel = supabase
      .channel(`superadmin-audit-live-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'audit_logs' },
        (payload) => {
          const nuevo = payload.new as AuditLog;
          setLogs((prev) => [nuevo, ...prev.slice(0, 299)]);
        }
      )
      .subscribe((status) => {
        setEnVivo(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [cargarLogs]);

  const modulosUnicos = useMemo(
    () => Array.from(new Set(logs.map((l) => l.modulo))).sort(),
    [logs]
  );

  const logsFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return logs.filter((log) => {
      if (filtroSindicato !== 'todos') {
        if (filtroSindicato === 'global' && log.sindicato_id !== null) return false;
        if (filtroSindicato !== 'global' && String(log.sindicato_id) !== filtroSindicato) {
          return false;
        }
      }
      if (filtroModulo !== 'todos' && log.modulo !== filtroModulo) return false;
      if (filtroAccion !== 'todas' && log.accion !== filtroAccion) return false;
      if (filtroRol !== 'todos' && log.actor_rol !== filtroRol) return false;

      if (q) {
        const texto = [
          log.actor_nombre,
          log.actor_email,
          log.sindicato_nombre,
          log.modulo,
          log.resumen,
          log.registro_id,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [logs, filtroSindicato, filtroModulo, filtroAccion, filtroRol, busqueda]);

  const exportarCSV = () => {
    const encabezados = [
      'ID',
      'Fecha',
      'Sindicato ID',
      'Sindicato',
      'Usuario',
      'Correo',
      'Rol',
      'Módulo',
      'Acción',
      'Resumen',
    ];
    const filas = logsFiltrados.map((l) => [
      l.id,
      new Date(l.created_at).toLocaleString('es-CL'),
      l.sindicato_id ?? 'Global',
      l.sindicato_nombre || 'Global SaaS',
      l.actor_nombre,
      l.actor_email || '',
      l.actor_rol,
      l.modulo,
      l.accion,
      l.resumen,
    ]);

    const csv = [encabezados, ...filas]
      .map((row) =>
        row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auditoria_movimientos_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const badgeAccion = (accion: AuditLog['accion']) => {
    if (accion === 'INSERT') {
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    }
    if (accion === 'UPDATE') {
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    }
    return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  };

  const etiquetaAccion = (accion: AuditLog['accion']) => {
    if (accion === 'INSERT') return 'CREACIÓN';
    if (accion === 'UPDATE') return 'EDICIÓN';
    return 'ELIMINACIÓN';
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Auditor de Movimientos Multi-Tenant
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full border ${
                enVivo
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  enVivo ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              {enVivo ? 'En vivo' : 'Conectando'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Bitácora inmutable capturada directamente en PostgreSQL para todos los sindicatos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cargarLogs}
            className="px-3.5 py-2 rounded-xl bg-[#161d2e] hover:bg-[#1e273d] border border-[#2a344c] text-xs font-medium text-slate-200 cursor-pointer"
          >
            Actualizar
          </button>
          <button
            type="button"
            onClick={exportarCSV}
            disabled={logsFiltrados.length === 0}
            className="px-4 py-2 rounded-xl bg-[#e5b32a] hover:bg-[#f0c038] disabled:opacity-40 text-[#0b0e14] text-xs font-bold cursor-pointer"
          >
            Exportar CSV ({logsFiltrados.length})
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-[#121722] border border-[#252e42] rounded-2xl p-4">
        <select
          value={filtroSindicato}
          onChange={(e) => setFiltroSindicato(e.target.value)}
          className="bg-[#0b0e14] border border-[#2c354b] rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="todos">Todos los sindicatos</option>
          <option value="global">Global SaaS (sin sindicato)</option>
          {sindicatos.map((s) => (
            <option key={s.id} value={String(s.id)}>
              #{s.id} {s.nombre}
            </option>
          ))}
        </select>

        <select
          value={filtroModulo}
          onChange={(e) => setFiltroModulo(e.target.value)}
          className="bg-[#0b0e14] border border-[#2c354b] rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="todos">Todos los módulos</option>
          {modulosUnicos.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          value={filtroAccion}
          onChange={(e) => setFiltroAccion(e.target.value)}
          className="bg-[#0b0e14] border border-[#2c354b] rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="todas">Todas las acciones</option>
          <option value="INSERT">Creaciones (INSERT)</option>
          <option value="UPDATE">Ediciones (UPDATE)</option>
          <option value="DELETE">Eliminaciones (DELETE)</option>
        </select>

        <select
          value={filtroRol}
          onChange={(e) => setFiltroRol(e.target.value)}
          className="bg-[#0b0e14] border border-[#2c354b] rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="todos">Todos los roles</option>
          <option value="superadmin">SuperAdmin</option>
          <option value="admin">Admin / Directiva</option>
          <option value="socio">Socio</option>
          <option value="sistema">Sistema / Público</option>
        </select>

        <input
          type="text"
          placeholder="Buscar usuario, correo o detalle..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="bg-[#0b0e14] border border-[#2c354b] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#e5b32a]"
        />
      </div>

      {/* Listado de eventos */}
      <div className="bg-[#121722] border border-[#252e42] rounded-2xl overflow-hidden">
        {cargando ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Cargando bitácora de auditoría...
          </div>
        ) : logsFiltrados.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No hay movimientos registrados con los filtros seleccionados.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {logsFiltrados.map((log) => {
              const abierto = expandidoId === log.id;
              const diffs =
                abierto && log.accion === 'UPDATE'
                  ? obtenerDiferencias(log.datos_anteriores, log.datos_nuevos)
                  : [];

              return (
                <div key={log.id} className="p-4 hover:bg-white/[0.02] transition-colors">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${badgeAccion(
                            log.accion
                          )}`}
                        >
                          {etiquetaAccion(log.accion)}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#e5b32a]/10 border border-[#e5b32a]/30 text-[#f3c64f]">
                          {log.sindicato_id ? `#${log.sindicato_id} ` : ''}
                          {log.sindicato_nombre || 'Global SaaS'}
                        </span>
                        <span className="text-[11px] font-medium text-slate-300 bg-white/[0.05] px-2 py-0.5 rounded">
                          {log.modulo}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-white">{log.resumen}</p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                        <span>
                          Actor: <strong className="text-slate-200">{log.actor_nombre}</strong>
                        </span>
                        {log.actor_email && <span className="font-mono">{log.actor_email}</span>}
                        <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-300">
                          {log.actor_rol}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-slate-400">
                        {new Date(log.created_at).toLocaleString('es-CL')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandidoId(abierto ? null : log.id)}
                        className="text-[11px] font-semibold text-[#e5b32a] hover:underline cursor-pointer"
                      >
                        {abierto ? 'Ocultar detalle ▲' : 'Ver cambios ▼'}
                      </button>
                    </div>
                  </div>

                  {/* Detalle de cambios (Diff) */}
                  {abierto && (
                    <div className="mt-3 pt-3 border-t border-white/[0.07] text-xs space-y-2">
                      {log.accion === 'UPDATE' && diffs.length > 0 ? (
                        <div className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0b0e14]">
                          <table className="w-full text-left text-[11px] font-mono">
                            <thead className="bg-white/[0.04] text-slate-400">
                              <tr>
                                <th className="p-2.5">Campo</th>
                                <th className="p-2.5">Antes</th>
                                <th className="p-2.5">Después</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.05]">
                              {diffs.map((d) => (
                                <tr key={d.campo}>
                                  <td className="p-2.5 text-slate-300 font-semibold">{d.campo}</td>
                                  <td className="p-2.5 text-rose-300 break-all">
                                    {formatearValor(d.antes)}
                                  </td>
                                  <td className="p-2.5 text-emerald-300 break-all">
                                    {formatearValor(d.despues)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <pre className="p-3 rounded-xl bg-[#0b0e14] border border-white/[0.07] text-[11px] text-slate-300 overflow-x-auto max-h-64">
                          {JSON.stringify(log.datos_nuevos || log.datos_anteriores, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}