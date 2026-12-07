import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Certificate, DownloadSimple } from '@phosphor-icons/react'
import { generarPdf } from '../../utils/pdf'

export default function DiplomaCard({ participantName, companyName, completedDate, outcomeLabel }) {
  const { t } = useTranslation('modules')
  const certRef = useRef(null)
  const [downloading, setDownloading] = useState(false)

  const handleDownload = async () => {
    if (!certRef.current || downloading) return
    setDownloading(true)
    try {
      const safeName = String(participantName || 'ELVIA')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 40)
      await generarPdf(certRef.current, {
        filename: `Diploma_ELVIA_${safeName}.pdf`,
        format: 'a4',
        margin: 10,
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="rounded-2xl border border-[#0B1F36]/12 bg-white p-5 sm:p-7 space-y-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#0B1F36] text-white flex items-center justify-center shrink-0">
            <Certificate size={22} weight="duotone" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0B1F36]">
              {t('placement.diploma.sectionTitle')}
            </h2>
            <p className="text-xs text-[#4A5B6D]">
              {t('placement.diploma.sectionSubtitle')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#0B1F36] text-white text-sm font-semibold hover:bg-[#132C4A] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
        >
          <DownloadSimple size={18} weight="bold" />
          <span>{downloading ? t('placement.diploma.downloading') : t('placement.diploma.downloadCta')}</span>
        </button>
      </div>

      {/* Área capturable para PDF A4 */}
      <div
        ref={certRef}
        className="relative rounded-2xl border-2 border-[#0B1F36] bg-[#FAF9F6] p-6 sm:p-10 text-center overflow-hidden"
      >
        <div className="h-1.5 w-28 mx-auto rounded-full bg-[#00B4B8] mb-5" />
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#007A7D]">
          {t('placement.diploma.eyebrow')}
        </p>
        <h3 className="mt-2 text-lg sm:text-2xl font-bold text-[#0B1F36] tracking-[-0.02em]">
          {t('placement.diploma.programName')}
        </h3>
        <p className="mt-5 text-xs uppercase tracking-[0.12em] text-[#64748B] font-semibold">
          {t('placement.diploma.awardedTo')}
        </p>
        <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#0B1F36] tracking-[-0.025em]">
          {participantName}
        </p>
        <p className="mt-4 max-w-xl mx-auto text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
          {t('placement.diploma.recognitionText', { outcome: outcomeLabel })}
        </p>

        <div className="mt-6 pt-5 border-t border-[#0B1F36]/12 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#4A5B6D]">
          <span>
            {companyName
              ? t('placement.diploma.sponsoredBy', { company: companyName })
              : t('placement.diploma.alumniNetwork')}
          </span>
          <span className="font-semibold text-[#0B1F36]">
            {t('placement.diploma.completedOn', { date: completedDate })}
          </span>
        </div>

        <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#007A7D]">
          {t('placement.diploma.slogan')}
        </p>
      </div>
    </section>
  )
}
