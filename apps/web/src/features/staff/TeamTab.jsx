import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowClockwise,
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  PaperPlaneTilt,
  Prohibit,
  ShieldCheck,
  UserPlus,
  UsersThree,
  Warning,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import { staffRequest } from './api'
import {
  MANAGEABLE_STAFF_ROLES,
  STAFF_ROLE_DESCRIPTIONS,
  STAFF_ROLE_LABELS,
} from './permissions'

const empty = { nombre: '', email: '', role: 'kam' }

export default function TeamTab({
  db,
  theme = 'dark',
  adminUser = null,
  refreshSignal = 0,
  onRefreshingChange,
}) {
  const isLight = theme === 'light'
  const [form, setForm] = useState(empty)
  const [offset, setOffset] = useState(0)
  const [revision, refresh] = useState(0)
  const [rows, setRows] = useState(null)
  const [fetching, setFetching] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const prevSignal = useRef(refreshSignal)

  useEffect(() => {
    const manual = refreshSignal !== prevSignal.current
    prevSignal.current = refreshSignal
    const controller = new AbortController()
    setLoadError('')
    setFetching(true)
    onRefreshingChange?.(true)
    staffRequest(db, `team?offset=${offset}`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        setRows(data)
        if (manual) toast.success('Equipo actualizado')
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setLoadError(error.message)
        if (manual) toast.error('No se pudo actualizar el equipo')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setFetching(false)
          onRefreshingChange?.(false)
        }
      })
    return () => {
      controller.abort()
      setFetching(false)
      onRefreshingChange?.(false)
    }
  }, [db, offset, revision, refreshSignal, onRefreshingChange])

  async function run(path, method, body) {
    setBusy(true)
    setNotice('')
    try {
      const data = await staffRequest(db, path, { method, body })
      const msg =
        data?.message ||
        (method === 'POST' ? 'Correo de acceso enviado.' : 'Permisos actualizados.')
      setNotice(msg)
      toast.success(msg)
      if (path === 'team') setForm(empty)
      refresh((value) => value + 1)
    } catch (e) {
      setNotice(e.message)
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
    : 'bg-[#111827] border-slate-800 text-slate-100 shadow-2xl'
  const subSurface = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-700'
    : 'bg-slate-950/60 border-slate-800 text-slate-300'
  const inputCls = isLight
    ? 'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
    : 'w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const borderLine = isLight ? 'border-slate-200' : 'border-slate-800'

  return (
    <section className="space-y-8 max-w-7xl animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <ShieldCheck size={28} weight="duotone" />
          </div>
          <div>
            <h1 className={`text-2xl font-black tracking-tight uppercase italic ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Equipo ELVIA
            </h1>
            <p className={`text-xs font-bold uppercase tracking-widest mt-0.5 ${mutedText}`}>
              Gestión de roles internos, accesos y permisos RBAC
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => refresh((v) => v + 1)}
          disabled={fetching || busy}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <ArrowClockwise size={16} weight="bold" className={fetching ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* Formulario de invitación */}
      <form
        className={`rounded-3xl border p-6 md:p-8 space-y-5 ${cardSurface}`}
        onSubmit={(event) => {
          event.preventDefault()
          run('team', 'POST', form)
        }}
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <UserPlus size={20} weight="duotone" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider">Invitar al equipo</h2>
            <p className={`text-xs ${mutedText}`}>
              Asigna uno de los perfiles operativos y envía un enlace de acceso seguro.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <label className="grid gap-1.5 text-xs font-bold">
            <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Nombre completo</span>
            <input
              className={inputCls}
              required
              maxLength={100}
              placeholder="Ej. Laura Méndez"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold">
            <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Correo interno</span>
            <input
              className={inputCls}
              type="email"
              required
              maxLength={255}
              placeholder="nombre@elvia.lat"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold">
            <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Perfil operativo</span>
            <select
              className={`${inputCls} cursor-pointer`}
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              {MANAGEABLE_STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {STAFF_ROLE_LABELS[r] || r}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 shadow-lg shadow-indigo-900/20"
          >
            {busy ? <CircleNotch size={16} className="animate-spin" /> : <PaperPlaneTilt size={16} weight="bold" />}
            Enviar invitación
          </button>
        </div>

        <div className={`rounded-2xl border px-4 py-3 text-xs leading-relaxed ${subSurface}`}>
          <span className="font-black uppercase tracking-wider text-indigo-400 mr-2">
            {STAFF_ROLE_LABELS[form.role] || form.role}:
          </span>
          {STAFF_ROLE_DESCRIPTIONS[form.role] || 'Acceso operativo asignado según permisos del perfil.'}
        </div>
      </form>

      {notice && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            isLight
              ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
              : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-200'
          }`}
        >
          <CheckCircle size={16} weight="duotone" className="text-indigo-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loadError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-4 text-xs text-rose-400 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2 font-semibold">
            <Warning size={18} weight="bold" className="shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg border border-rose-500/30 font-bold uppercase tracking-wider hover:bg-rose-500/20 cursor-pointer"
            onClick={() => refresh((value) => value + 1)}
          >
            Reintentar
          </button>
        </div>
      ) : !rows ? (
        <div role="status" className={`rounded-3xl border p-12 text-center text-xs font-bold uppercase tracking-widest ${cardSurface} ${mutedText}`}>
          <CircleNotch size={24} className="animate-spin text-indigo-400 mx-auto mb-3" />
          Cargando equipo…
        </div>
      ) : (
        <div
          className={`rounded-3xl border overflow-hidden transition-opacity ${cardSurface} ${fetching ? 'opacity-60' : ''}`}
          aria-busy={fetching}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className={isLight ? 'bg-slate-50 border-b border-slate-200' : 'bg-slate-900/60 border-b border-slate-800'}>
                <tr className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                  <th className="px-6 py-4">Persona</th>
                  <th className="px-6 py-4">Perfil</th>
                  <th className="px-6 py-4">Estado</th>
                  <th className="px-6 py-4">Gestión</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${borderLine}`}>
                {rows.map((member) => {
                  const isSelf = Boolean(adminUser?.id && member.id === adminUser.id)
                  const editable = MANAGEABLE_STAFF_ROLES.includes(member.role) && !isSelf
                  return (
                    <tr
                      key={member.id}
                      className={isLight ? 'hover:bg-slate-50 transition-colors' : 'hover:bg-slate-800/30 transition-colors'}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-black text-xs shrink-0">
                            {(member.nombre || member.email || '?')[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-sm flex items-center gap-2">
                              <span>{member.nombre}</span>
                              {isSelf && (
                                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                                  Tu cuenta
                                </span>
                              )}
                            </p>
                            <p className={`text-xs ${mutedText}`}>{member.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {editable ? (
                          <select
                            aria-label={`Perfil de ${member.nombre}`}
                            className={`${inputCls} max-w-[230px] py-1.5 text-xs font-semibold cursor-pointer`}
                            disabled={busy}
                            value={member.role}
                            onChange={(event) =>
                              run(`team/${member.id}`, 'PATCH', { role: event.target.value })
                            }
                          >
                            {MANAGEABLE_STAFF_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {STAFF_ROLE_LABELS[r] || r}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 text-xs font-bold">
                            <ShieldCheck size={14} weight="duotone" />
                            {STAFF_ROLE_LABELS[member.role] || member.role}
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            member.is_active
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${member.is_active ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                          {member.is_active ? 'Habilitado' : 'Desactivado'}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        {editable ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                run(`team/${member.id}`, 'PATCH', { is_active: !member.is_active })
                              }
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                                member.is_active
                                  ? 'border-rose-500/30 text-rose-400 hover:bg-rose-500/10'
                                  : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                              }`}
                            >
                              {member.is_active ? (
                                <Prohibit size={14} weight="bold" />
                              ) : (
                                <CheckCircle size={14} weight="bold" />
                              )}
                              {member.is_active ? 'Desactivar' : 'Habilitar'}
                            </button>

                            {member.is_active && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => run(`team/${member.id}/invitation`, 'POST')}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                              >
                                <EnvelopeSimple size={14} weight="bold" />
                                Reenviar acceso
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className={`text-xs ${mutedText}`}>Protegido</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {rows.length === 0 && (
            <div className={`p-10 text-center text-xs ${mutedText}`}>
              <UsersThree size={28} className="mx-auto mb-2 opacity-50" weight="duotone" />
              Sin personas en esta página.
            </div>
          )}
        </div>
      )}

      <nav aria-label="Paginación del equipo" className="flex gap-3">
        {offset > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setOffset(offset - 50)}
            className="rounded-xl border border-indigo-500/30 px-4 py-2 text-xs font-bold text-indigo-400 hover:bg-indigo-500/10 cursor-pointer disabled:opacity-50"
          >
            Anterior
          </button>
        )}
        {rows?.length === 50 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setOffset(offset + 50)}
            className="rounded-xl border border-indigo-500/30 px-4 py-2 text-xs font-bold text-indigo-400 hover:bg-indigo-500/10 cursor-pointer disabled:opacity-50"
          >
            Siguiente
          </button>
        )}
      </nav>
    </section>
  )
}
