import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Storefront, SealCheck, ArrowSquareOut, Compass, CurrencyDollar, Clock } from '@phosphor-icons/react'

const SECTORS = ['todos', 'Alimentos y Bebidas', 'Salud y Bienestar', 'Educación', 'Servicios B2B', 'Retail', 'Tecnología', 'Otros']
const COUNTRY_CODES = ['todos', 'MX', 'CO', 'CL', 'PE', 'ES', 'US']

function fmtUsd(val) {
  if (val == null || val === '') return null
  return `USD $${Number(val).toLocaleString('en-US')}`
}

export default function FranchisesTabCandidate({ franchises, loading, onFilter }) {
  const { t } = useTranslation('modules')
  const [sector, setSector] = useState('todos')
  const [country, setCountry] = useState('todos')
  const [maxInvestment, setMaxInvestment] = useState('')

  const applyFilter = (next) => {
    const merged = { sector, country, maxInvestment, ...next }
    if (next.sector !== undefined) setSector(next.sector)
    if (next.country !== undefined) setCountry(next.country)
    if (next.maxInvestment !== undefined) setMaxInvestment(next.maxInvestment)
    onFilter(merged)
  }

  return (
    <div className="space-y-5">
      {/* Encabezado + filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Storefront size={20} weight="duotone" className="text-amber-600" />
            {t('entrepreneurship.franchises.title')}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            <Trans i18nKey="entrepreneurship.franchises.subtitle" ns="modules" components={{ b: <strong /> }} />
          </p>
        </div>

        {(() => {
          const filtersDisabled = !loading && (franchises || []).length === 0 && sector === 'todos' && country === 'todos' && !maxInvestment
          return (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={sector}
                disabled={filtersDisabled}
                onChange={(e) => applyFilter({ sector: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                {SECTORS.map((s) => (
                  <option key={s} value={s}>{t(`entrepreneurship.franchises.sectors.${s}`)}</option>
                ))}
              </select>

              <select
                value={country}
                disabled={filtersDisabled}
                onChange={(e) => applyFilter({ country: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                {COUNTRY_CODES.map((code) => (
                  <option key={code} value={code}>{t(`entrepreneurship.franchises.countries.${code}`)}</option>
                ))}
              </select>

              <select
                value={maxInvestment}
                disabled={filtersDisabled}
                onChange={(e) => applyFilter({ maxInvestment: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <option value="">{t('entrepreneurship.franchises.investment.any')}</option>
                <option value="25000">{t('entrepreneurship.franchises.investment.upTo25k')}</option>
                <option value="50000">{t('entrepreneurship.franchises.investment.upTo50k')}</option>
                <option value="100000">{t('entrepreneurship.franchises.investment.upTo100k')}</option>
                <option value="250000">{t('entrepreneurship.franchises.investment.upTo250k')}</option>
              </select>
            </div>
          )
        })()}
      </div>

      {/* Catálogo o guía educativa MVP en estado vacío */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {t('entrepreneurship.franchises.loading')}
        </div>
      ) : (franchises || []).length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <Compass size={24} weight="duotone" className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-slate-900">{t('entrepreneurship.franchises.empty.title')}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {t('entrepreneurship.franchises.empty.body')}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <p className="font-bold text-slate-900">{t('entrepreneurship.franchises.empty.step1Title')}</p>
              <p className="text-slate-600 leading-relaxed">
                {t('entrepreneurship.franchises.empty.step1Body')}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <p className="font-bold text-slate-900">{t('entrepreneurship.franchises.empty.step2Title')}</p>
              <p className="text-slate-600 leading-relaxed">
                {t('entrepreneurship.franchises.empty.step2Body')}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <p className="font-bold text-slate-900">{t('entrepreneurship.franchises.empty.step3Title')}</p>
              <p className="text-slate-600 leading-relaxed">
                {t('entrepreneurship.franchises.empty.step3Body')}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {franchises.map((f) => (
            <div key={f.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-amber-300 transition-colors">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-extrabold text-slate-900">{f.name}</h3>
                      {f.partner_verified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <SealCheck size={12} weight="fill" /> {t('entrepreneurship.franchises.verified')} {f.partner_name ? `· ${f.partner_name}` : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{f.sector} · {f.country}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{f.summary}</p>

                <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-700">
                  {f.investment_min_usd != null && (
                    <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <CurrencyDollar size={13} />
                      {t('entrepreneurship.franchises.investmentLabel')} {fmtUsd(f.investment_min_usd)}{f.investment_max_usd ? ` – ${fmtUsd(f.investment_max_usd)}` : '+'}
                    </span>
                  )}
                  {f.estimated_roi_months && (
                    <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <Clock size={13} />
                      {t('entrepreneurship.franchises.roiLabel', { months: f.estimated_roi_months })}
                    </span>
                  )}
                </div>

                {Array.isArray(f.highlights) && f.highlights.length > 0 && (
                  <ul className="text-xs text-slate-600 space-y-0.5 pt-1">
                    {f.highlights.slice(0, 4).map((h, i) => <li key={i}>• {h}</li>)}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">{f.royalty_info || t('entrepreneurship.franchises.royaltyFallback')}</span>
                {f.info_url && (
                  <a
                    href={f.info_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900"
                  >
                    {t('entrepreneurship.franchises.officialInfo')} <ArrowSquareOut size={14} weight="bold" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
