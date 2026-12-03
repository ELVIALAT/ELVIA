// CompanyAdmin — Panel del HR Director / Gestor de programa B2B
// Ruta: /empresa-admin · Solo accesible si profile.role === 'company_admin'
// Fase 3: descompuesto en features/company-admin/. El estado/guard/fetch/handlers
// viven en useCompanyAdmin() y se proveen por CompanyAdminContext; cada tab/header
// consume con useCompanyAdminCtx(). Los modales son props-puros (no context).
import { useCompanyAdmin } from '../features/company-admin/useCompanyAdmin'
import { CompanyAdminContext } from '../features/company-admin/CompanyAdminContext'
import CompanyAdminHeader from '../features/company-admin/components/CompanyAdminHeader'
import TabResumen from '../features/company-admin/components/TabResumen'
import TabPersonas from '../features/company-admin/components/TabPersonas'
import TabInvitaciones from '../features/company-admin/components/TabInvitaciones'
import TabConfig from '../features/company-admin/components/TabConfig'
import InviteModal from '../features/company-admin/components/InviteModal'
import CsvUploadModal from '../features/company-admin/components/CsvUploadModal'
import { ShieldWarning } from '@phosphor-icons/react'

export default function CompanyAdmin() {
  const ca = useCompanyAdmin()

  if (ca.authLoading || (ca.loading && !ca.company && !ca.accessError)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-10 h-10 border-2 border-gray-200 border-t-gray-700 rounded-full animate-spin" />
      </div>
    )
  }

  if (ca.accessError) {
    const isMfa = ca.accessError.code === 'MFA_REQUIRED'
    const sectorPath = ca.tenant?.sector === 'university' ? 'universidades' : 'empresas'
    const hrPath = ca.tenant?.slug ? `/${sectorPath}/${ca.tenant.slug}/hr` : '/auth'
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-6">
        <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
          <ShieldWarning size={48} weight="duotone" className="text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-gray-900">
            {isMfa ? 'Verificación en dos pasos requerida' : 'Acceso al portal corporativo restringido'}
          </h1>
          <p className="text-sm text-gray-600 leading-relaxed">
            {ca.accessError.message}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            {isMfa ? (
              <button
                type="button"
                onClick={() => ca.navigate(hrPath, { replace: true })}
                className="w-full py-3 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition-opacity"
                style={{ backgroundColor: ca.primary }}
              >
                Completar verificación 2FA
              </button>
            ) : (
              <button
                type="button"
                onClick={() => ca.navigate(ca.perfil?.role === 'super_admin' ? '/admin' : '/', { replace: true })}
                className="w-full py-3 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors"
              >
                {ca.perfil?.role === 'super_admin' ? 'Ir al Panel Super Admin' : 'Volver al inicio'}
              </button>
            )}
            <button
              type="button"
              onClick={() => ca.logout()}
              className="w-full py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <CompanyAdminContext.Provider value={ca}>
      <div className="min-h-screen bg-gray-50">
        <CompanyAdminHeader />

        <main className="max-w-7xl mx-auto px-6 lg:px-10 py-8 md:py-12">
          {ca.tab === 'resumen' && <TabResumen />}
          {ca.tab === 'personas' && <TabPersonas />}
          {ca.tab === 'invitaciones' && <TabInvitaciones />}
          {ca.tab === 'config' && <TabConfig />}
        </main>

        {ca.showInviteModal && (
          <InviteModal
            onClose={() => ca.setShowInviteModal(false)}
            onSubmit={ca.handleInvite}
            primary={ca.primary}
            defaultLicenseDays={ca.company?.default_license_days || 90}
          />
        )}

        {ca.showCsvModal && (
          <CsvUploadModal
            onClose={() => ca.setShowCsvModal(false)}
            onSubmit={ca.handleCsvBulk}
            primary={ca.primary}
            defaultCohort={ca.cohort || ''}
            defaultLicenseDays={ca.company?.default_license_days || 90}
          />
        )}
      </div>
    </CompanyAdminContext.Provider>
  )
}
