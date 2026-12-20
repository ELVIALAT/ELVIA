// features/career-project/components/PanelCompensacion.jsx
// Sub-panel de PilarMiPerfil (tab Compensación). Extraído verbatim (Fase 3 refinamiento).
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { CheckCircle, SpinnerGap, TrendUp, ArrowRight } from '@phosphor-icons/react'
import { MEXICO_DETALLE, MONEDAS_LIST, MONEDAS_US, PAISES_LATAM } from '../constants'
import { detectarMoneda, formatearMonto, getPrestaciones, parseMonto, soloNumericos } from '../utils'
import { calcularCompensacion } from '../compensacion'
import HelpBadge from '../../../components/common/HelpBadge'

export default function PanelCompensacion({ d, justSaved, lp, onSavePerfilLocal, saving, setLP }) {
  const { t } = useTranslation('career')
  const countriesDict = t('catalogs.countries', { returnObjects: true, defaultValue: {} })
  const benefitsDict = t('catalogs.benefits', { returnObjects: true, defaultValue: {} })
  const benefitLabelsDict = t('catalogs.benefitDetailLabels', { returnObjects: true, defaultValue: {} })
  const benefitOptsDict = t('catalogs.benefitDetailOptions', { returnObjects: true, defaultValue: {} })
  const bonusTypesDict = t('catalogs.bonusTypes', { returnObjects: true, defaultValue: {} })
  const bonusFreqDict = t('catalogs.bonusFrequencies', { returnObjects: true, defaultValue: {} })
  const expectationsDict = t('catalogs.benefitExpectations', { returnObjects: true, defaultValue: {} })
  const tr = (dict, k) => (dict && typeof dict === 'object' && dict[k]) || k

  return (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-800">{t('profilePillar.comp.title', 'Compensación del Proyecto')}</h3>
              <HelpBadge id="proyecto.comp" />
            </div>
            <Link
              to="/guia-salarial"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF8F8] border border-[#8BE1E3] px-3 py-1.5 text-xs font-bold text-[#007A7D] hover:bg-[#00B4B8] hover:text-white transition-colors"
            >
              <TrendUp size={13} weight="bold" />
              {t('profilePillar.comp.compareSalaryGuide', 'Comparar con la Guía Salarial ELVIA')}
              <ArrowRight size={12} weight="bold" />
            </Link>
          </div>
          {/* País para prestaciones */}
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">{t('profilePillar.comp.benefitsCountry', 'País (para prestaciones)')}</label>
            <select value={lp.pais_prestaciones||''} onChange={e=>{
              const p=e.target.value
              setLP(f=>({...f,pais_prestaciones:p,moneda:detectarMoneda(p)||f.moneda,prestaciones:[],prestaciones_detalle:{}}))
            }} className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40">
              <option value="">{t('profilePillar.comp.select', 'Selecciona')}</option>
              {PAISES_LATAM.map(p=><option key={p} value={p}>{tr(countriesDict, p)}</option>)}
            </select>
          </div>

          {/* Salario */}
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">{t('profilePillar.comp.grossMonthlySalary', 'Salario bruto mensual')}</label>
            <div className="flex gap-2">
              <select value={lp.moneda||''} onChange={e=>setLP(f=>({...f,moneda:e.target.value}))}
                className="border border-slate-300 rounded-xl px-2 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 shrink-0">
                <option value="">{t('profilePillar.comp.currency', 'Moneda')}</option>
                {MONEDAS_LIST.map(m=><option key={m.code} value={m.code}>{m.code}</option>)}
              </select>
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 select-none">
                  {MONEDAS_LIST.find(m=>m.code===lp.moneda)?.symbol||'$'}
                </span>
                <input type="text" value={lp.salario_monto||''}
                  onChange={e=>setLP(f=>({...f,salario_monto:soloNumericos(e.target.value,f.moneda)}))}
                  onBlur={()=>setLP(f=>({...f,salario_monto:formatearMonto(f.salario_monto,f.moneda)}))}
                  placeholder={MONEDAS_US.includes(lp.moneda)?'50,000':'50.000'}
                  className="w-full border border-slate-300 rounded-xl pl-7 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40"/>
              </div>
            </div>
          </div>

          {/* Prestaciones */}
          {lp.pais_prestaciones&&(
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 block">
                {t('profilePillar.comp.benefits', 'Prestaciones')}{lp.pais_prestaciones?` — ${tr(countriesDict, lp.pais_prestaciones)}`:''}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {getPrestaciones(lp.pais_prestaciones).map(p=>{
                  const salarioNum=parseMonto(lp.salario_monto,lp.moneda)
                  const detailCfg=lp.pais_prestaciones==='México'?MEXICO_DETALLE[p]:null
                  const isChecked=lp.prestaciones.includes(p)
                  const updateDetalle=(key,val)=>setLP(f=>({...f,prestaciones_detalle:{...f.prestaciones_detalle,[key]:val}}))
                  return(
                    <div key={p}>
                      {p==='Días de vacaciones' ? (
                        <>
                          <div className="flex items-center gap-2 p-2 rounded-lg border border-indigo-200 bg-indigo-50 text-xs text-indigo-800 font-medium">
                            {tr(benefitsDict, p)}
                          </div>
                          <div className="mt-1 px-1">
                            <div className="flex items-center gap-1">
                              <input type="text" inputMode="numeric"
                                value={lp.prestaciones_detalle[p]!==undefined?lp.prestaciones_detalle[p]:'12'}
                                onChange={e=>updateDetalle(p,e.target.value.replace(/[^0-9]/g,''))}
                                placeholder="12"
                                className="flex-1 border border-slate-200 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                              <span className="text-xs text-slate-400 shrink-0">{t('profilePillar.comp.daysUnit', 'días')}</span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <label className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors text-xs ${isChecked?'bg-indigo-50 border-indigo-300 text-indigo-800 font-medium':'border-slate-200 text-slate-600 hover:border-slate-400'}`}>
                            <input type="checkbox" checked={isChecked} onChange={()=>setLP(f=>({...f,prestaciones:f.prestaciones.includes(p)?f.prestaciones.filter(x=>x!==p):[...f.prestaciones,p]}))}
                              className="accent-indigo-600 shrink-0"/>
                            {tr(benefitsDict, p)}
                          </label>
                          {isChecked&&detailCfg&&(
                            <div className="mt-1 px-1">
                              {detailCfg.tipo==='selector'?(
                                <select value={lp.prestaciones_detalle[p]??detailCfg.default} onChange={e=>updateDetalle(p,e.target.value)}
                                  className="w-full border border-slate-200 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
                                  {detailCfg.opciones.map(o=><option key={o} value={o}>{tr(benefitOptsDict, o)}</option>)}
                                </select>
                              ):(
                                <div className="flex items-center gap-1">
                                  <input type="text" inputMode="decimal"
                                    value={lp.prestaciones_detalle[p]??detailCfg.default}
                                    onChange={e=>{
                                      const val=detailCfg.tipo==='monto'?soloNumericos(e.target.value,lp.moneda):e.target.value.replace(/[^0-9.]/g,'')
                                      updateDetalle(p,val)
                                    }}
                                    onBlur={()=>{
                                      if(detailCfg.tipo==='monto'){
                                        const val=lp.prestaciones_detalle[p]??''
                                        updateDetalle(p,formatearMonto(String(val),lp.moneda))
                                      }
                                    }}
                                    placeholder={detailCfg.tipo==='monto'?(MONEDAS_US.includes(lp.moneda)?'10,000':'10.000'):tr(benefitLabelsDict, detailCfg.label)}
                                    className="flex-1 border border-slate-200 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                                  {detailCfg.tipo==='pct'&&<span className="text-xs text-slate-400 shrink-0">%</span>}
                                  {detailCfg.tipo==='dias'&&<span className="text-xs text-slate-400 shrink-0">{t('profilePillar.comp.daysUnit', 'días')}</span>}
                                </div>
                              )}
                              {/* Calculation display for Aguinaldo */}
                              {p==='Aguinaldo'&&salarioNum>0&&(()=>{
                                const dias=parseFloat(lp.prestaciones_detalle[p]||detailCfg.default||'30')||30
                                const calc=Math.round(salarioNum/30*dias)
                                const amt=formatearMonto(String(calc),lp.moneda)
                                return <div className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-2 py-1 font-semibold mt-1">{t('profilePillar.comp.annualEstimate', { amount: amt, currency: lp.moneda, defaultValue: `≈ ${amt} ${lp.moneda} anuales` })}</div>
                              })()}
                              {/* Calculation display for Prima vacacional */}
                              {p==='Prima vacacional'&&salarioNum>0&&(()=>{
                                const pct=parseFloat(lp.prestaciones_detalle[p]||detailCfg.default||'25')||25
                                const diasVac=parseInt(lp.prestaciones_detalle['Días de vacaciones']||d.dias_vacaciones||'12')||12
                                const calc=Math.round(salarioNum/30*diasVac*(pct/100))
                                const amt=formatearMonto(String(calc),lp.moneda)
                                return <div className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-2 py-1 font-semibold mt-1">{t('profilePillar.comp.annualEstimate', { amount: amt, currency: lp.moneda, defaultValue: `≈ ${amt} ${lp.moneda} anuales` })}</div>
                              })()}
                              {/* Monto field for Fondo de ahorro */}
                              {p==='Fondo de ahorro'&&(
                                <div className="mt-1">
                                  <label className="block text-[10px] text-slate-500 mb-0.5">{t('profilePillar.comp.monthlyAmount', { currency: lp.moneda||'$', defaultValue: `Monto mensual (${lp.moneda||'$'})` })}</label>
                                  <input type="text" inputMode="decimal"
                                    value={lp.fondo_ahorro_monto||''}
                                    onChange={e=>setLP(f=>({...f,fondo_ahorro_monto: soloNumericos(e.target.value, lp.moneda)}))}
                                    onBlur={()=>setLP(f=>({...f,fondo_ahorro_monto: formatearMonto(lp.fondo_ahorro_monto||'', lp.moneda)}))}
                                    placeholder={MONEDAS_US.includes(lp.moneda)?'2,000':'2.000'}
                                    className="w-full border border-slate-200 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}



          {/* Bonos / Variables — múltiples */}
          {(()=>{
            const salarioNum = parseMonto(lp.salario_monto, lp.moneda)
            const bonosExtra = Array.isArray(lp.bonos_extra) ? lp.bonos_extra : []

            const calcBonoMonto = function(b) {
              const mult={'Mensual':1,'Trimestral':3,'Semestral':6,'Anual':12}[b.frecuencia]||1
              if (b.esquema==='%'&&b.pct&&b.frecuencia) return salarioNum*mult*(parseFloat(b.pct)/100)
              if (b.esquema==='Número de salarios'&&b.num_salarios) return parseFloat(b.num_salarios)*salarioNum
              return null
            }

            const BonoCard = function({bono, isMain, idx}) {
              const calc = calcBonoMonto(bono)
              const fmtCalc = calc !== null ? formatearMonto(String(Math.round(calc)), lp.moneda) : null
              const upField = isMain
                ? function(key,val){ setLP(function(f){ return {...f,['bono_'+key]:val} }) }
                : function(key,val){ setLP(function(f){ return {...f, bonos_extra: f.bonos_extra.map(function(b,i){ return i===idx?{...b,[key]:val}:b }) } }) }
              const resetTipo = isMain
                ? function(tipo){ setLP(function(f){ return {...f,bono_tipo:tipo,bono_esquema:'',bono_pct:'',bono_num_salarios:'',bono_monto:''} }) }
                : function(tipo){ setLP(function(f){ return {...f, bonos_extra: f.bonos_extra.map(function(b,i){ return i===idx?{...b,tipo,esquema:'',frecuencia:'',pct:'',num_salarios:'',monto:'',variable_monto:''}:b }) } }) }
              const resetEsq = isMain
                ? function(e){ setLP(function(f){ return {...f,bono_esquema:e,bono_pct:'',bono_num_salarios:'',bono_monto:''} }) }
                : function(e){ setLP(function(f){ return {...f, bonos_extra: f.bonos_extra.map(function(b,i){ return i===idx?{...b,esquema:e,pct:'',num_salarios:'',monto:''}:b }) } }) }

              return (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  {!isMain&&(
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-600">{t('profilePillar.comp.bonusCardTitle', { index: idx + 2, defaultValue: `Bono / Variable ${idx+2}` })}</span>
                      <button onClick={function(){ setLP(function(f){ return {...f, bonos_extra: f.bonos_extra.filter(function(_,i){ return i!==idx })} }) }}
                        className="text-xs text-red-500 hover:text-red-700 cursor-pointer">{t('profilePillar.comp.remove', '✕ Eliminar')}</button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    {['Bono','Variable mensual'].map(function(tipo){
                      return (
                        <button key={tipo} onClick={function(){ resetTipo(tipo) }}
                          className={`flex-1 text-xs font-semibold py-2 rounded-lg border transition-colors cursor-pointer ${bono.tipo===tipo?'bg-indigo-600 text-white border-indigo-600':'border-slate-300 text-slate-600 hover:border-indigo-400'}`}>
                          {tr(bonusTypesDict, tipo)}
                        </button>
                      )
                    })}
                  </div>
                  {bono.tipo==='Bono'&&(
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.frequency', 'Frecuencia')}</label>
                          <select value={bono.frecuencia||''} onChange={function(e){ upField('frecuencia',e.target.value) }}
                            className="w-full border border-slate-300 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
                            <option value="">{t('profilePillar.comp.select', 'Selecciona')}</option>
                            {['Mensual','Trimestral','Semestral','Anual'].map(function(f){ return <option key={f} value={f}>{tr(bonusFreqDict, f)}</option> })}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.scheme', 'Esquema')}</label>
                          <select value={bono.esquema||''} onChange={function(e){ resetEsq(e.target.value) }}
                            className="w-full border border-slate-300 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
                            <option value="">{t('profilePillar.comp.select', 'Selecciona')}</option>
                            <option value="%">{t('profilePillar.comp.schemePct', '% del salario anual')}</option>
                            <option value="Número de salarios">{t('profilePillar.comp.schemeSalaries', 'Número de salarios')}</option>
                            <option value="Valor">{t('profilePillar.comp.schemeFixed', 'Valor fijo')}</option>
                          </select>
                        </div>
                      </div>
                      {bono.esquema==='%'&&(
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.percentageLabel', 'Porcentaje %')}</label>
                            <input type="text" value={bono.pct||''} onChange={function(e){ upField('pct',e.target.value.replace(/[^0-9.]/g,'')) }} placeholder="10"
                              className="w-full border border-slate-300 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.estimatedLabel', { currency: lp.moneda, defaultValue: `Estimado (${lp.moneda})` })}</label>
                            <input type="text" readOnly value={fmtCalc||''} placeholder={t('profilePillar.comp.autoPlaceholder', 'Automático')}
                              className="w-full border border-slate-200 rounded-lg px-2 py-2 text-xs bg-slate-100 text-slate-500 focus:outline-none"/>
                          </div>
                        </div>
                      )}
                      {bono.esquema==='Número de salarios'&&(
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.numSalariesLabel', 'Núm. de salarios')}</label>
                            <input type="text" value={bono.num_salarios||''} onChange={function(e){ upField('num_salarios',e.target.value.replace(/[^0-9.]/g,'')) }} placeholder="3"
                              className="w-full border border-slate-300 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.estimatedLabel', { currency: lp.moneda, defaultValue: `Estimado (${lp.moneda})` })}</label>
                            <input type="text" readOnly value={fmtCalc||''} placeholder={t('profilePillar.comp.autoPlaceholder', 'Automático')}
                              className="w-full border border-slate-200 rounded-lg px-2 py-2 text-xs bg-slate-100 text-slate-500 focus:outline-none"/>
                          </div>
                        </div>
                      )}
                      {bono.esquema==='Valor'&&(
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.amountLabel', { currency: lp.moneda, defaultValue: `Monto (${lp.moneda})` })}</label>
                          <input type="text" value={bono.monto||''}
                            onChange={function(e){ upField('monto',soloNumericos(e.target.value,lp.moneda)) }}
                            onBlur={function(){ upField('monto',formatearMonto(bono.monto||'',lp.moneda)) }}
                            placeholder={MONEDAS_US.includes(lp.moneda)?'50,000':'50.000'}
                            className="w-full border border-slate-300 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                        </div>
                      )}
                    </div>
                  )}
                  {bono.tipo==='Variable mensual'&&(
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">{t('profilePillar.comp.monthlyAmount', { currency: lp.moneda, defaultValue: `Monto mensual (${lp.moneda})` })}</label>
                      <input type="text" value={bono.variable_monto||''}
                        onChange={function(e){ upField('variable_monto',soloNumericos(e.target.value,lp.moneda)) }}
                        onBlur={function(){ upField('variable_monto',formatearMonto(bono.variable_monto||'',lp.moneda)) }}
                        placeholder={MONEDAS_US.includes(lp.moneda)?'10,000':'10.000'}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"/>
                    </div>
                  )}
                </div>
              )
            }

            return (
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('profilePillar.comp.bonusesTitle', 'Bonos / Variables')}</label>
                  <button onClick={function(){ setLP(function(f){ return {...f,bono_activo:!f.bono_activo,...(!f.bono_activo?{}:{bono_tipo:'',bono_esquema:'',bono_pct:'',bono_num_salarios:'',bono_monto:'',variable_monto:''})} }) }}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${lp.bono_activo?'bg-indigo-600 text-white border-indigo-600':'border-slate-300 text-slate-600 hover:border-indigo-400'}`}>
                    {lp.bono_activo ? t('profilePillar.comp.applies', '✓ Aplica') : t('profilePillar.comp.add', '+ Agregar')}
                  </button>
                </div>
                {lp.bono_activo&&(
                  <BonoCard bono={{tipo:lp.bono_tipo,esquema:lp.bono_esquema,frecuencia:lp.bono_frecuencia,pct:lp.bono_pct,num_salarios:lp.bono_num_salarios,monto:lp.bono_monto,variable_monto:lp.variable_monto}} isMain={true} idx={0}/>
                )}
                {bonosExtra.map(function(b,i){
                  return (
                    <div key={i} className="mt-2">
                      <BonoCard bono={b} isMain={false} idx={i}/>
                    </div>
                  )
                })}
                {(lp.bono_activo||bonosExtra.length>0)&&(
                  <button onClick={function(){ setLP(function(f){ return {...f, bonos_extra: [...(f.bonos_extra||[]), {tipo:'',esquema:'',frecuencia:'',pct:'',num_salarios:'',monto:'',variable_monto:''}]} }) }}
                    className="mt-2 w-full text-xs font-semibold py-2 rounded-lg border border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer">
                    {t('profilePillar.comp.addAnotherBonus', '+ Otro Bono / Variable')}
                  </button>
                )}
              </div>
            )
          })()}

          {/* Otros beneficios */}
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">
              {t('profilePillar.comp.otherBenefits', 'Otros beneficios')} <span className="text-slate-400 font-normal">{t('profilePillar.comp.freeField', '(campo libre)')}</span>
            </label>
            <textarea value={lp.prestaciones_otros||''} onChange={function(e){ setLP(function(f){ return {...f,prestaciones_otros:e.target.value} }) }}
              placeholder={t('profilePillar.comp.otherBenefitsPlaceholder', 'Ej. Seguro dental, días adicionales de vacaciones, plan de carrera, acciones de la empresa...')}
              rows={2} className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 resize-none"/>
          </div>

          {/* ── Expectativa salarial — sección light azul ── */}
          <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-5">
            <div className="flex items-center gap-2 pb-2 border-b border-blue-100">
              <span className="text-xs font-black text-blue-700 uppercase tracking-widest">{t('profilePillar.comp.expectationTitle', 'Mi Expectativa Salarial')}</span>
              <span className="text-[10px] text-blue-500 font-medium">{t('profilePillar.comp.expectationSubtitle', '(para tu próxima posición)')}</span>
            </div>
            <div>
              <label className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-1 block">{t('profilePillar.comp.grossMonthlyExpectation', 'Expectativa mensual bruta')}</label>
              <div className="flex gap-2">
                <select value={lp.moneda||''} onChange={function(e){ setLP(function(f){ return {...f,moneda:e.target.value} }) }}
                  className="border border-blue-200 rounded-xl px-2 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300/40 shrink-0 bg-white">
                  <option value="">{t('profilePillar.comp.currency', 'Moneda')}</option>
                  {MONEDAS_LIST.map(function(m){ return <option key={m.code} value={m.code}>{m.code}</option> })}
                </select>
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-blue-300 select-none">
                    {MONEDAS_LIST.find(function(m){ return m.code===lp.moneda })?.symbol||'$'}
                  </span>
                  <input type="text"
                    value={lp.expectativa_salarial_monto||''}
                    onChange={function(e){ setLP(function(f){ return {...f, expectativa_salarial_monto: soloNumericos(e.target.value, f.moneda)} }) }}
                    onBlur={function(){ setLP(function(f){ return {...f, expectativa_salarial_monto: formatearMonto(lp.expectativa_salarial_monto||'', f.moneda)} }) }}
                    placeholder={MONEDAS_US.includes(lp.moneda)?'70,000':'70.000'}
                    className="w-full border border-blue-200 rounded-xl pl-7 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300/40 bg-white"/>
                </div>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-2 block">{t('profilePillar.comp.benefitsExpectation', 'Expectativa de prestaciones')}</label>
              <div className="flex flex-col gap-2">
                {['Prestaciones superiores','Prestaciones similares','Abierto a prestaciones inferiores'].map(function(opt){
                  const sel = lp.expectativa_prestaciones === opt
                  return (
                    <label key={opt} className={'flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors text-sm ' + (sel ? 'bg-blue-100 border-blue-400 text-blue-800 font-medium' : 'border-blue-100 bg-white text-slate-600 hover:border-blue-300')}>
                      <input type="radio" name="expectativa_prestaciones" checked={sel} onChange={function(){ setLP(function(f){ return {...f, expectativa_prestaciones: opt} }) }} className="accent-blue-600 shrink-0"/>
                      {tr(expectationsDict, opt)}
                    </label>
                  )
                })}
              </div>
            </div>
          </div>

          {/* ── Salario Anualizado (motor compartido con ReporteCompensacion) ── */}
          {(()=>{
            const calc = calcularCompensacion(lp, d)
            if (!calc.salarioMensual) return null
            return (
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-xs font-black text-emerald-700 uppercase tracking-widest mb-4">{t('profilePillar.comp.annualizedTitle', 'Salario Anualizado Total')}</div>
                <div className="space-y-1.5 mb-4">
                  {calc.lineasAnuales.map(function(ln, i){
                    return (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">{ln.label}</span>
                        <span className="font-semibold text-slate-700">{calc.moneda} {formatearMonto(String(Math.round(ln.v)), calc.moneda)}</span>
                      </div>
                    )
                  })}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-emerald-200">
                  <span className="text-sm font-black text-emerald-800">{t('profilePillar.comp.annualTotal', 'Total Anual')}</span>
                  <span className="text-xl font-black text-emerald-700">{calc.totalAnualTexto}</span>
                </div>
              </div>
            )
          })()}

          <button onClick={function(){ onSavePerfilLocal(lp) }} disabled={saving}
            className={`flex items-center gap-2 font-bold text-sm px-6 py-3 rounded-xl transition-all cursor-pointer disabled:opacity-60 ${justSaved ? 'bg-emerald-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`}>
            {saving ? <SpinnerGap size={16} className="animate-spin"/> : <CheckCircle size={16} weight="fill"/>}
            {justSaved ? t('profilePillar.comp.saved', 'Guardado') : t('profilePillar.comp.saveAndContinue', 'Guardar y continuar')}
          </button>
        </div>
  )
}
