'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../app/lib/supabase';
import Campanita from './Campanita';
import { motion, AnimatePresence } from 'framer-motion';
import { notificar } from '../app/lib/notificar';

// ─── Colores por rol ───────────────────────────────────────────────────────────
const ROL_COLORS: Record<string, { text: string; border: string; bg: string; glow: string }> = {
  superadmin:    { text: 'text-purple-400',  border: 'border-purple-400',  bg: 'bg-purple-500/10',  glow: 'shadow-[0_0_0_1px_rgba(168,85,247,0.4)]' },
  admin:         { text: 'text-yellow-400',  border: 'border-yellow-400',  bg: 'bg-yellow-500/10',  glow: 'shadow-[0_0_0_1px_rgba(234,179,8,0.4)]'  },
  administrador: { text: 'text-yellow-400',  border: 'border-yellow-400',  bg: 'bg-yellow-500/10',  glow: 'shadow-[0_0_0_1px_rgba(234,179,8,0.4)]'  },
  directiva:     { text: 'text-yellow-400',  border: 'border-yellow-400',  bg: 'bg-yellow-500/10',  glow: 'shadow-[0_0_0_1px_rgba(234,179,8,0.4)]'  },
  presidente:    { text: 'text-yellow-400',  border: 'border-yellow-400',  bg: 'bg-yellow-500/10',  glow: 'shadow-[0_0_0_1px_rgba(234,179,8,0.4)]'  },
  socio:         { text: 'text-emerald-400', border: 'border-emerald-400', bg: 'bg-emerald-500/10', glow: 'shadow-[0_0_0_1px_rgba(16,185,129,0.4)]' },
};

const MODULOS_DEFAULT = {
  beneficios: true,
  solidario: true,
  asistencia: true,
  finanzas: true,
  legal: true,
  actas: true,
  credencial: true,
  encuestas: true,
  negociacion: true,
  soporte: true,
};

function getRolColor(rol: string) {
  return ROL_COLORS[rol] ?? ROL_COLORS['socio'];
}

function getTenantInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Navbar() {
  const router = useRouter();
  const [userName, setUserName] = useState('Cargando...');
  const [userRole, setUserRole] = useState('socio');

  const [tenantId, setTenantId] = useState<number | null>(null);
  const [tenantName, setTenantName] = useState('Portal Sindical');
  const [tenantLogo, setTenantLogo] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const [modulosActivos, setModulosActivos] = useState<Record<string, boolean>>(MODULOS_DEFAULT);

  const [showTenantModal, setShowTenantModal] = useState(false);
  const [editTenantName, setEditTenantName] = useState('');
  const [editTenantLogo, setEditTenantLogo] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [savingTenant, setSavingTenant] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [modulosDropdown, setModulosDropdown] = useState(false);
  const [sindicatos, setSindicatos] = useState<any[]>([]);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  const getRoleNameUI = (rol: string | null | undefined) => {
    const r = String(rol || '').trim().toLowerCase();
    if (r === 'superadmin') return 'SuperAdmin';
    if (['admin', 'administrador', 'directiva', 'presidente'].includes(r)) return 'Presidente';
    return 'Socio';
  };

  const cargarSesionYTenant = useCallback(async () => {
    const supabase = createClient();

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setUserName('Sin sesión');
      setUserRole('socio');
      return;
    }

    // 1. Consultar perfil SIN join embebido para evitar errores de relación en PostgREST
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, role, email, rut, sindicato_id, estado')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile) {
      setUserName(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Usuario');
      return;
    }

    const rolActual = String(profile.role || 'socio').trim().toLowerCase();
    setUserName(profile.full_name || profile.email?.split('@')[0] || 'Usuario');
    setUserRole(rolActual);

    // Sincronizar cookies de sesión (necesario si entró desde /validar-sindicato o /validar-correo)
    const secureFlag = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `sb-sindicato-session=${encodeURIComponent(
      profile.email || user.email || ''
    )}; path=/; max-age=86400; SameSite=Lax${secureFlag}`;
    document.cookie = `sb-sindicato-rol=${encodeURIComponent(
      rolActual
    )}; path=/; max-age=86400; SameSite=Lax${secureFlag}`;

    // 2. Resolver el sindicato activo según el rol (sin cruzar sesiones viejas)
    let activeSindicato: any = null;

    if (rolActual === 'superadmin') {
      const { data: allSindicatos } = await supabase
        .from('sindicatos')
        .select('id, nombre, logo_url, config_ui, estado')
        .order('id', { ascending: true });

      const lista = Array.isArray(allSindicatos) ? allSindicatos : [];
      setSindicatos(lista);

      const cachedTenantId = localStorage.getItem('sindicato_activo');
      if (cachedTenantId) {
        activeSindicato = lista.find((s) => String(s.id) === String(cachedTenantId)) || null;
      }
      if (!activeSindicato && profile.sindicato_id) {
        activeSindicato = lista.find((s) => Number(s.id) === Number(profile.sindicato_id)) || null;
      }
      if (!activeSindicato && lista.length > 0) {
        activeSindicato = lista[0];
      }
    } else if (profile.sindicato_id) {
      // Para Admin y Socio, siempre fijar su sindicato real en localStorage
      localStorage.setItem('sindicato_activo', String(profile.sindicato_id));

      const { data: sindData } = await supabase
        .from('sindicatos')
        .select('id, nombre, logo_url, config_ui, estado')
        .eq('id', profile.sindicato_id)
        .maybeSingle();

      activeSindicato = sindData || null;
    }

    if (activeSindicato) {
      setTenantId(activeSindicato.id);
      setTenantName(activeSindicato.nombre || 'Organización Activa');
      setTenantLogo(activeSindicato.logo_url || null);
      setLogoError(false);
      setEditTenantName(activeSindicato.nombre || 'Organización Activa');
      setEditTenantLogo(activeSindicato.logo_url || '');

      if (activeSindicato.config_ui?.modulos_activos) {
        setModulosActivos({ ...MODULOS_DEFAULT, ...activeSindicato.config_ui.modulos_activos });
      } else {
        setModulosActivos(MODULOS_DEFAULT);
      }

      const channelName = `tenant-ui-${activeSindicato.id}-${Date.now()}`;
      channelRef.current = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'sindicatos',
            filter: `id=eq.${activeSindicato.id}`,
          },
          (payload: any) => {
            if (payload?.new?.nombre) {
              setTenantName(payload.new.nombre);
              setEditTenantName(payload.new.nombre);
            }
            setTenantLogo(payload?.new?.logo_url || null);
            setLogoError(false);
            setEditTenantLogo(payload?.new?.logo_url || '');
            if (payload?.new?.config_ui?.modulos_activos) {
              setModulosActivos({ ...MODULOS_DEFAULT, ...payload.new.config_ui.modulos_activos });
            }
          }
        )
        .subscribe();
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setModulosDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    cargarSesionYTenant();

    // Escuchar cambios de sesión (login, logout, cambio de usuario)
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        cargarSesionYTenant();
      } else if (event === 'SIGNED_OUT') {
        setUserName('Sin sesión');
        setUserRole('socio');
        setTenantId(null);
      }
    });

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      authListener?.subscription?.unsubscribe();
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [cargarSesionYTenant]);

  useEffect(() => {
    if (isMobileMenuOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'unset';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileMenuOpen]);

  const handleLogout = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}
    localStorage.removeItem('sindicato_activo');
    document.cookie = 'sb-sindicato-session=; path=/; max-age=0;';
    document.cookie = 'sb-sindicato-rol=; path=/; max-age=0;';
    router.push('/');
    router.refresh();
  };

  const seleccionarSindicato = (sindicato: any) => {
    localStorage.setItem('sindicato_activo', String(sindicato.id));
    setMenuOpen(false);
    window.location.reload();
  };

  const handleSaveTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSavingTenant(true);
    try {
      const supabase = createClient();
      let finalLogoUrl = editTenantLogo;

      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop();
        const fileName = `logo_${tenantId}_${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('logos').upload(fileName, logoFile);
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from('logos').getPublicUrl(fileName);
        finalLogoUrl = data.publicUrl;
      }

      const { error } = await supabase
        .from('sindicatos')
        .update({
          nombre: editTenantName.trim(),
          logo_url: finalLogoUrl.trim() !== '' ? finalLogoUrl.trim() : null,
        })
        .eq('id', tenantId);

      if (error) throw error;

      setTenantName(editTenantName.trim());
      setTenantLogo(finalLogoUrl.trim() !== '' ? finalLogoUrl.trim() : null);
      setLogoError(false);
      setShowTenantModal(false);
      setLogoFile(null);
      notificar('Identidad visual actualizada.');
    } catch (err: any) {
      notificar('Error al actualizar: ' + err.message);
    } finally {
      setSavingTenant(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name || name === 'Cargando...' || name === 'Sin sesión') return '..';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  const iniciales = getInitials(userName);
  const isAdminOrSuper = ['superadmin', 'admin', 'administrador', 'directiva', 'presidente'].includes(
    userRole
  );
  const rolColor = getRolColor(userRole);

  const modulosList = [
    { key: 'credencial', href: '/dashboard/credencial', icon: '🪪', title: 'Credencial', desc: 'ID Digital QR' },
    { key: 'asistencia', href: '/dashboard/asistencia', icon: '📅', title: 'Asistencia', desc: 'Registro y Escáner' },
    { key: 'actas', href: '/dashboard/actas', icon: '📜', title: 'Actas', desc: 'Documentos oficiales' },
    { key: 'finanzas', href: '/dashboard/finanzas', icon: '💰', title: 'Finanzas', desc: 'Transparencia' },
    { key: 'encuestas', href: '/dashboard/encuestas', icon: '📊', title: 'Votaciones', desc: 'Participación activa' },
    { key: 'negociacion', href: '/dashboard/negociacion', icon: '🤝', title: 'Negociación', desc: 'Contratos colectivos' },
    { key: 'solidario', href: '/dashboard/solidario', icon: '🫂', title: 'Solidario', desc: 'Aportes y ayudas' },
    { key: 'soporte', href: '/dashboard/soporte', icon: '🎧', title: 'Soporte', desc: 'Mesa de ayuda' },
  ];

  const modulosVisiblesDropdown = modulosList.filter((m) => modulosActivos[m.key] !== false);

  const renderLogoBox = () =>
    tenantLogo && !logoError ? (
      <div className="h-10 w-10 rounded-xl overflow-hidden bg-black border border-white/10 p-0.5 shadow-md shrink-0">
        <img
          src={tenantLogo}
          alt={tenantName}
          className="h-full w-full object-cover rounded-lg"
          onError={() => setLogoError(true)}
        />
      </div>
    ) : (
      <div className="h-10 w-10 rounded-xl bg-[#e5b32a]/15 border border-[#e5b32a]/40 text-[#e5b32a] font-bold text-xs flex items-center justify-center shadow-md shrink-0">
        {getTenantInitials(tenantName)}
      </div>
    );

  return (
    <>
      <motion.nav
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="sticky top-0 w-full z-[100] transition-colors duration-300 bg-[#090d16]/85 backdrop-blur-xl border-b border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.5)] m-0 p-0"
      >
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-[72px] sm:h-[76px] gap-3">
            {/* 1. LOGO & TENANT */}
            <div className="flex-shrink-0 flex items-center w-auto lg:w-1/4 min-w-0">
              {userRole === 'superadmin' ? (
                <div className="relative" ref={menuRef}>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setMenuOpen(!menuOpen)}
                    className="group flex items-center gap-3 text-left focus:outline-none p-1.5 rounded-2xl hover:bg-white/5 transition-all cursor-pointer"
                  >
                    {renderLogoBox()}
                    <div className="hidden sm:flex flex-col justify-center min-w-0">
                      <span className="font-bold text-[15px] tracking-tight text-white flex items-center gap-1.5 transition-colors group-hover:text-purple-400 truncate">
                        <span className="truncate">{tenantName}</span>
                        <svg
                          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-300 ${
                            menuOpen ? 'rotate-180' : ''
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                        </svg>
                      </span>
                    </div>
                  </motion.button>

                  <AnimatePresence>
                    {menuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 mt-2 w-[300px] bg-[#121216]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl p-2 z-50"
                      >
                        <div className="space-y-1 max-h-56 overflow-y-auto custom-scrollbar p-1">
                          {sindicatos.map((s) => (
                            <button
                              key={s.id}
                              onClick={() => seleccionarSindicato(s)}
                              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-between cursor-pointer ${
                                tenantId === s.id
                                  ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30'
                                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
                              }`}
                            >
                              <span className="truncate pr-2">
                                #{s.id} {s.nombre}
                              </span>
                            </button>
                          ))}
                        </div>
                        <div className="border-t border-white/10 mt-2 pt-2 px-1">
                          <button
                            onClick={() => {
                              setMenuOpen(false);
                              setShowTenantModal(true);
                            }}
                            className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-400 hover:bg-white/5 hover:text-white rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
                          >
                            ✏️ Modificar Identidad
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : isAdminOrSuper ? (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setShowTenantModal(true)}
                  className="group flex items-center gap-3 p-1.5 rounded-2xl hover:bg-white/5 transition-all focus:outline-none cursor-pointer min-w-0"
                >
                  {renderLogoBox()}
                  <div className="hidden sm:flex flex-col text-left min-w-0">
                    <span className="font-bold text-[15px] tracking-tight text-white group-hover:text-yellow-400 transition-colors truncate">
                      {tenantName}
                    </span>
                    {tenantId && (
                      <span className="text-[10px] font-mono text-slate-400">ID #{tenantId}</span>
                    )}
                  </div>
                </motion.button>
              ) : (
                <Link href="/dashboard" className="flex items-center gap-3 pl-1 min-w-0">
                  {renderLogoBox()}
                  <div className="hidden sm:flex flex-col min-w-0">
                    <span className="font-bold text-[15px] tracking-tight text-white hover:text-emerald-400 transition-colors truncate">
                      {tenantName}
                    </span>
                    {tenantId && (
                      <span className="text-[10px] font-mono text-slate-400">ID #{tenantId}</span>
                    )}
                  </div>
                </Link>
              )}
            </div>

            {/* 2. LINKS DE NAVEGACIÓN CENTRAL */}
            <div className="hidden lg:flex flex-1 items-center justify-center gap-1.5">
              <Link
                href="/dashboard"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-all"
              >
                Inicio
              </Link>

              {modulosActivos.beneficios !== false && (
                <Link
                  href="/dashboard/beneficios"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-all"
                >
                  Beneficios
                </Link>
              )}

              {modulosActivos.legal !== false && (
                <Link
                  href="/dashboard/chat-legal"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 transition-all flex items-center gap-2 border border-transparent hover:border-blue-500/20"
                >
                  🤖 Legal AI
                </Link>
              )}

              {modulosVisiblesDropdown.length > 0 && (
                <div
                  className="relative"
                  ref={dropdownRef}
                  onMouseEnter={() => setModulosDropdown(true)}
                  onMouseLeave={() => setModulosDropdown(false)}
                >
                  <button
                    onClick={() => setModulosDropdown(!modulosDropdown)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-all outline-none cursor-pointer"
                  >
                    Módulos
                    <motion.svg
                      animate={{ rotate: modulosDropdown ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="w-3.5 h-3.5 opacity-70"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                    </motion.svg>
                  </button>

                  <AnimatePresence>
                    {modulosDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.98 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="absolute top-full left-1/2 -translate-x-1/2 w-[480px] bg-[#0c101c]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] z-50 overflow-hidden mt-1"
                      >
                        <div className="p-3 grid grid-cols-2 gap-1.5">
                          {modulosVisiblesDropdown.map((item) => (
                            <Link
                              key={item.key}
                              href={item.href}
                              onClick={() => setModulosDropdown(false)}
                              className="flex items-center gap-3.5 p-3 rounded-xl hover:bg-white/5 transition-all group/item border border-transparent hover:border-white/5"
                            >
                              <span className="text-xl group-hover/item:scale-110 transition-transform">
                                {item.icon}
                              </span>
                              <div>
                                <h4 className="text-sm font-semibold text-white mb-0.5">{item.title}</h4>
                                <p className="text-[10px] text-slate-400 font-medium leading-tight">
                                  {item.desc}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* 3. LADO DERECHO: ACCESO ADMIN + PERFIL + LOGOUT */}
            <div className="flex items-center justify-end gap-2.5 sm:gap-4 w-auto shrink-0">
              <div className="hidden md:flex items-center gap-2">
                {userRole === 'superadmin' && (
                  <Link
                    href="/superadmin"
                    className="text-[11px] font-bold uppercase tracking-wider text-purple-300 hover:text-white bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 px-3 py-2 rounded-xl transition-colors"
                  >
                    SuperAdmin
                  </Link>
                )}
                {isAdminOrSuper && (
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Link
                      href="/dashboard/admin"
                      className="text-xs font-semibold text-yellow-200 hover:text-white flex items-center gap-1.5 bg-yellow-500/10 hover:bg-yellow-500/20 px-3.5 py-2 rounded-xl transition-all border border-yellow-500/35 shadow-sm whitespace-nowrap"
                    >
                      ⚙️ Panel Admin
                    </Link>
                  </motion.div>
                )}
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3.5">
                <Campanita />

                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="hidden sm:flex items-center gap-2.5 cursor-pointer group"
                  onClick={() => router.push('/dashboard/perfil')}
                >
                  <div className="flex flex-col items-end">
                    <span className="text-sm font-semibold text-white group-hover:text-blue-300 transition-colors leading-tight max-w-[140px] truncate">
                      {userName}
                    </span>
                    <span className={`text-[9px] font-bold tracking-widest uppercase ${rolColor.text}`}>
                      {getRoleNameUI(userRole)}
                    </span>
                  </div>

                  <div className="h-9 w-9 rounded-xl bg-black border border-white/15 flex items-center justify-center text-xs font-bold text-white shadow-md group-hover:border-blue-400 transition-all shrink-0">
                    {iniciales}
                  </div>
                </motion.div>

                <button
                  onClick={handleLogout}
                  className="hidden sm:block text-slate-400 hover:text-rose-400 transition-colors p-1.5 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                  title="Cerrar Sesión"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.5"
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                </button>

                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="lg:hidden text-slate-300 hover:text-white transition-colors p-2 rounded-xl bg-white/5 border border-white/10 cursor-pointer"
                >
                  {isMobileMenuOpen ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* --- MENÚ MÓVIL FULLSCREEN --- */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden fixed inset-0 top-[72px] z-[90] bg-[#090d16]/95 backdrop-blur-2xl flex flex-col overflow-y-auto"
          >
            <div className="flex flex-col px-6 py-6 space-y-2.5 pb-32">
              <Link
                onClick={() => setIsMobileMenuOpen(false)}
                href="/dashboard/perfil"
                className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{userName}</p>
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${rolColor.text}`}>
                    {getRoleNameUI(userRole)} · {tenantName}
                  </p>
                </div>
                <span className="text-xs text-slate-400">Mi Perfil →</span>
              </Link>

              <Link
                onClick={() => setIsMobileMenuOpen(false)}
                href="/dashboard"
                className="text-sm font-semibold text-white p-3.5 rounded-xl bg-white/5 border border-white/5 flex items-center gap-3"
              >
                <span>🏠</span> Inicio
              </Link>

              {modulosActivos.beneficios !== false && (
                <Link
                  onClick={() => setIsMobileMenuOpen(false)}
                  href="/dashboard/beneficios"
                  className="text-sm font-semibold text-white p-3.5 rounded-xl bg-white/5 border border-white/5 flex items-center gap-3"
                >
                  <span>🎁</span> Beneficios
                </Link>
              )}

              {modulosActivos.legal !== false && (
                <Link
                  onClick={() => setIsMobileMenuOpen(false)}
                  href="/dashboard/chat-legal"
                  className="text-sm font-semibold text-blue-300 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center gap-3"
                >
                  <span>🤖</span> Asistente Legal AI
                </Link>
              )}

              {modulosVisiblesDropdown.map((item) => (
                <Link
                  key={item.key}
                  onClick={() => setIsMobileMenuOpen(false)}
                  href={item.href}
                  className="text-sm font-semibold text-white p-3.5 rounded-xl bg-white/5 border border-white/5 flex items-center gap-3"
                >
                  <span>{item.icon}</span> {item.title}
                </Link>
              ))}

              <div className="my-2 border-t border-white/10" />

              {userRole === 'superadmin' && (
                <Link
                  onClick={() => setIsMobileMenuOpen(false)}
                  href="/superadmin"
                  className="text-xs font-semibold text-purple-200 p-3.5 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center gap-2"
                >
                  🛡️ Panel SuperAdmin SaaS
                </Link>
              )}

              {isAdminOrSuper && (
                <Link
                  onClick={() => setIsMobileMenuOpen(false)}
                  href="/dashboard/admin"
                  className="text-xs font-semibold text-yellow-200 p-3.5 rounded-xl bg-yellow-500/15 border border-yellow-500/30 flex items-center justify-center gap-2"
                >
                  ⚙️ Panel Administrativo
                </Link>
              )}

              <button
                onClick={handleLogout}
                className="text-xs font-semibold text-rose-400 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                🚪 Cerrar Sesión
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL EDICIÓN SINDICATO */}
      <AnimatePresence>
        {showTenantModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setShowTenantModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#101424] rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-white/10 flex justify-between items-center">
                <h3 className="text-base font-bold text-white">Identidad Visual</h3>
                <button
                  onClick={() => {
                    setShowTenantModal(false);
                    setLogoFile(null);
                  }}
                  className="text-slate-400 hover:text-white transition-colors bg-white/5 h-8 w-8 rounded-xl flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <form onSubmit={handleSaveTenant} className="p-6 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-2 uppercase tracking-widest">
                    Nombre Oficial
                  </label>
                  <input
                    type="text"
                    value={editTenantName}
                    onChange={(e) => setEditTenantName(e.target.value)}
                    required
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm font-medium text-white focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <label className="block text-[10px] font-bold text-slate-400 mb-2 uppercase tracking-widest">
                    Logo / Emblema
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      setLogoFile(e.target.files ? e.target.files[0] : null);
                      if (e.target.files && e.target.files.length > 0) setEditTenantLogo('');
                    }}
                    className="w-full text-xs font-medium text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600/20 file:text-blue-400 hover:file:bg-blue-600/30 cursor-pointer transition-colors"
                  />
                  <div className="flex items-center gap-3 my-3">
                    <div className="h-px bg-white/10 flex-1" />
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">
                      O Enlace Web
                    </span>
                    <div className="h-px bg-white/10 flex-1" />
                  </div>
                  <input
                    type="url"
                    value={editTenantLogo}
                    onChange={(e) => {
                      setEditTenantLogo(e.target.value);
                      setLogoFile(null);
                    }}
                    placeholder="https://..."
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTenantModal(false);
                      setLogoFile(null);
                    }}
                    className="flex-1 bg-white/5 text-slate-300 py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingTenant}
                    className="flex-1 bg-blue-600 text-white py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-blue-500 transition-colors shadow-md cursor-pointer"
                  >
                    {savingTenant ? 'Guardando...' : 'Aplicar'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}