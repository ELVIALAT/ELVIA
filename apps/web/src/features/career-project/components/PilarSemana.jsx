// features/career-project/components/PilarSemana.jsx
// Extraído verbatim desde pages/ProyectoLaboral.jsx (Fase 3, paso 3).
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { CheckCircle, CheckFat, WarningCircle } from '@phosphor-icons/react'
import { DIAS, HORARIOS } from '../constants'
import WeeklyFocusCard from '../../competencies/WeeklyFocusCard'

export default function PilarSemana({ data, onChange, onSave, justSaved, refreshKey = 0, hideEmbeddedWeeklyPlan = false, onboardingNotice = null }) {
  const { t } = useTranslation('career')
  const daysDict = t('schedule.days', { returnObjects: true, defaultValue: {} })
  const dayLabel = (dia) => (daysDict && typeof daysDict === 'object' && daysDict[dia]) || dia
  const d = data||{}
  const rawDias = Array.isArray(d.dias) ? d.dias : []
  const bloques = d.bloques||{}
  const activeBlockDays = DIAS.filter((dia) =>
    Object.entries(bloques).some(([k, v]) => Boolean(v) && k.startsWith(`${dia}_`))
  )
  const dias = rawDias.length > 0 ? Array.from(new Set([...rawDias, ...activeBlockDays])) : activeBlockDays
  const toggleDia = function(dia){ onChange(Object.assign({},d,{dias:dias.includes(dia)?dias.filter(function(x){return x!==dia}):dias.concat([dia])})) }
  const toggleB = function(dia,h){
    const k=dia+'_'+h
    const nextBloques=Object.assign({},bloques,{[k]:!bloques[k]})
    const nextDias=DIAS.filter((item)=>dias.includes(item)||Object.entries(nextBloques).some(([bk,bv])=>Boolean(bv)&&bk.startsWith(`${item}_`)))
    onChange(Object.assign({},d,{dias:nextDias,bloques:nextBloques}))
  }
  const totalH = Object.values(bloques).filter(Boolean).length*2
  const bench = totalH>=15?'green':totalH>=8?'amber':'red'
  const [modalIncompleto, setModalIncompleto] = useState(null)

  function handleSave() {
    const bN = Object.values(bloques).filter(Boolean).length
    if (bN < 1) { setModalIncompleto([t('page.validation.scheduleMin1', 'Agrega al menos 1 bloque de horas en tu horario semanal')]) }
    else { onSave(d) }
  }
  return (
    <div className="space-y-8">
      <div className="p-5 rounded-2xl bg-teal-50 border border-teal-100">
        <p className="text-sm text-slate-700 leading-relaxed">
          <Trans
            i18nKey="career:schedule.callout"
            defaults="<b>Trátalo como un trabajo de medio tiempo.</b> Los candidatos exitosos dedican consistentemente <b>15+ horas/semana</b> a su búsqueda."
            components={{ b: <strong className="text-teal-700 font-bold" /> }}
          />
        </p>
      </div>
      <div>
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">{t('schedule.activeDays', 'Días activos de búsqueda')}</h3>
        <div className="flex flex-wrap gap-2">
          {DIAS.map(function(dia){ const sel=dias.includes(dia); return (
            <button key={dia} onClick={function(){toggleDia(dia)}} className={'w-14 h-14 rounded-2xl font-bold text-sm transition-all border-2 cursor-pointer '+(sel?'bg-teal-600 text-white border-teal-600 shadow-sm':'border-slate-200 text-slate-500 hover:border-teal-400')}>{dayLabel(dia)}</button>
          )})}
        </div>
      </div>
      {dias.length>0&&(
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('schedule.blocksTitle', 'Bloques de 2 horas por día')}</h3>

          {/* Móvil (<768px): tarjetas verticales por día con chips >= 48px */}
          <div className="md:hidden space-y-3" data-testid="schedule-mobile-cards">
            {dias.map(function(dia){
              const activeCount = HORARIOS.filter((h) => Boolean(bloques[dia + '_' + h])).length
              return (
                <div key={dia} className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#0B1F36]">{dayLabel(dia)}</span>
                    <span className="text-xs font-bold text-[#007A7D]">
                      {activeCount * 2}h
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {HORARIOS.map(function(h){
                      const k = dia + '_' + h
                      const act = Boolean(bloques[k])
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={function(){ toggleB(dia, h) }}
                          aria-pressed={act}
                          className={
                            'min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center justify-between gap-1.5 cursor-pointer ' +
                            (act
                              ? 'bg-[#007A7D] text-white border-[#007A7D]'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#00B4B8]')
                          }
                        >
                          <span className="truncate">{h}</span>
                          {act && <CheckCircle size={15} weight="fill" className="shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Desktop (>=768px): matriz horaria */}
          <div className="hidden md:block overflow-x-auto">
            <table className="min-w-[480px]">
              <thead><tr>
                <th className="text-left text-[10px] text-slate-400 pb-2 pr-4 font-semibold">{t('schedule.timeHeader', 'Horario')}</th>
                {dias.map(function(dia){return <th key={dia} className="text-center text-xs text-slate-600 pb-2 px-2 font-bold">{dayLabel(dia)}</th>})}
              </tr></thead>
              <tbody>
                {HORARIOS.map(function(h){return(
                  <tr key={h}>
                    <td className="text-xs text-slate-500 pr-4 py-1.5 whitespace-nowrap">{h}</td>
                    {dias.map(function(dia){ const k=dia+'_'+h; const act=bloques[k]; return(
                      <td key={dia} className="px-2 py-1.5 text-center">
                        <button type="button" onClick={function(){toggleB(dia,h)}} className={'w-8 h-8 rounded-lg mx-auto block transition-all border-2 cursor-pointer '+(act?'bg-teal-500 border-teal-500':'border-slate-200 hover:border-teal-400')}>
                          {act&&<CheckCircle size={16} weight="fill" className="text-white mx-auto"/>}
                        </button>
                      </td>
                    )})}
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {totalH>0&&(
        <div className={'p-5 rounded-2xl border-2 flex items-center justify-between '+(bench==='green'?'bg-teal-50 border-teal-200':bench==='amber'?'bg-amber-50 border-amber-200':'bg-red-50 border-red-200')}>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{t('schedule.hoursPerWeek', 'Horas por semana')}</p>
            <p className={'text-sm font-semibold mt-0.5 '+(bench==='green'?'text-teal-700':bench==='amber'?'text-amber-700':'text-red-600')}>
              {bench==='green'
                ? t('schedule.benchGreen', 'Excelente — en la zona de éxito')
                : bench==='amber'
                  ? t('schedule.benchAmber', 'Bien, agrega algunos bloques más')
                  : t('schedule.benchRed', 'Muy poco — el proceso tomará más tiempo')}
            </p>
          </div>
          <p className={'text-3xl font-black '+(bench==='green'?'text-teal-600':bench==='amber'?'text-amber-600':'text-red-500')}>{totalH}h</p>
        </div>
      )}

      {/* Botón de guardar */}
      <div className="mt-8 pt-6 border-t border-slate-200 flex justify-end">
        <button onClick={handleSave}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all cursor-pointer ${justSaved?'bg-emerald-600 text-white':'bg-teal-600 hover:bg-teal-700 text-white'}`}>
          {justSaved ? (<><CheckFat size={16} weight="fill"/> {t('schedule.saved', 'Guardado')}</>) : t('schedule.save', 'Guardar')}
        </button>
      </div>

      {/* Plan semanal conectado con brechas de Competencias 2.0 */}
      {onboardingNotice && (
        <div className="rounded-xl border border-[#00B4B8]/30 bg-[#EBF8F8]/60 px-4 py-3 text-xs text-[#0B1F36] leading-relaxed">
          {onboardingNotice}
        </div>
      )}
      {!hideEmbeddedWeeklyPlan && (
        <div className="pt-6 border-t border-slate-200">
          <WeeklyFocusCard embeddedInSchedule refreshKey={refreshKey} />
        </div>
      )}

      {modalIncompleto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{backgroundColor:'rgba(15,10,40,0.55)',backdropFilter:'blur(4px)'}} onClick={function(e){if(e.target===e.currentTarget)setModalIncompleto(null)}}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-teal-500 to-teal-600 rounded-t-3xl flex items-center gap-3">
              <WarningCircle size={24} className="text-white" weight="fill"/>
              <div><h2 className="text-white font-bold text-base leading-tight">{t('page.modals.incomplete.title', 'Sección incompleta')}</h2><p className="text-teal-100 text-xs mt-0.5">{t('schedule.modalSubtitle', 'Horario semanal no tiene bloques definidos')}</p></div>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm text-slate-600 mb-4">{t('schedule.modalBody', 'Para guardar correctamente y reflejar tu progreso, completa:')}</p>
              <ul className="space-y-2 mb-6">{modalIncompleto.map(function(item,i){return(<li key={i} className="flex items-start gap-2 text-sm text-slate-700"><span className="w-5 h-5 rounded-full bg-teal-100 text-teal-600 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">!</span>{item}</li>)})}</ul>
              <div className="flex gap-3">
                <button onClick={function(){setModalIncompleto(null)}} className="flex-1 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition-colors cursor-pointer">{t('schedule.modalBack', 'Volver a completar')}</button>
                <button onClick={function(){setModalIncompleto(null);onSave(d)}} className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer">{t('schedule.modalSaveAnyway', 'Guardar así')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
