import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  BookOpen,
  CalendarCheck,
  ChartBar,
  CheckCircle,
  CircleNotch,
  Copy,
  EnvelopeSimple,
  Eye,
  Funnel,
  Globe,
  Megaphone,
  PaperPlaneTilt,
  Plus,
  RocketLaunch,
  Sparkle,
  Ticket,
  TrendUp,
  UsersThree,
  Warning,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import KpiCard from '../shared/KpiCard'
import InfographicCardView from '../../marketing/InfographicCardView'
import { hasStaffPermission } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const STUDIO_TABS = [
  { id: 'funnel', label: 'Funnel y Campañas', icon: Funnel },
  { id: 'editorial', label: 'Fábrica Editorial', icon: BookOpen },
  { id: 'social', label: 'Calendario y Director IA', icon: CalendarCheck },
  { id: 'leads', label: 'CRM Leads B2B', icon: UsersThree },
  { id: 'gtm', label: 'Email B2B, Playbooks y SEO', icon: RocketLaunch },
]

const CONTENT_CATEGORIES = ['LinkedIn', 'CV', 'Entrevistas', 'Networking', 'Empleabilidad', 'Bienestar']
const SOCIAL_CHANNELS = ['linkedin', 'instagram', 'youtube', 'newsletter', 'webinar']
const SOCIAL_FORMATS = ['post', 'carousel', 'video_script', 'article', 'event']
const SOCIAL_STATUSES = [
  { id: 'idea', label: 'Idea' },
  { id: 'draft', label: 'Borrador' },
  { id: 'approved', label: 'Aprobado' },
  { id: 'scheduled', label: 'Programado' },
  { id: 'published', label: 'Publicado' },
]

const LEAD_STAGES = [
  { id: 'new', label: 'Nuevos' },
  { id: 'contacted', label: 'Contactados' },
  { id: 'demo', label: 'Demo' },
  { id: 'proposal', label: 'Propuesta' },
  { id: 'won', label: 'Ganados' },
  { id: 'lost', label: 'Perdidos' },
]

const EMPTY_CONTENT_FORM = {
  kind: 'article',
  category: 'LinkedIn',
  title_es: '',
  title_en: '',
  summary_es: '',
  summary_en: '',
  slug: '',
  tags: '',
  status: 'draft',
  read_minutes: 5,
  sections_es: [],
  sections_en: [],
  infographic_spec: null,
  citations: [],
}

const EMPTY_SOCIAL_FORM = {
  channel: 'linkedin',
  format: 'post',
  title: '',
  body_copy: '',
  scheduled_for: '',
  campaign_tag: '',
  status: 'draft',
  slides: [],
}

const EMPTY_LEAD_FORM = {
  company_name: '',
  contact_name: '',
  contact_email: '',
  country: 'MX',
  estimated_seats: 25,
  source: 'outbound',
  assigned_kam_id: '',
  notes: '',
}

const EMPTY_EMAIL_CAMPAIGN_FORM = {
  name: '',
  subject: '',
  body_markdown: '',
  cta_label: 'Agendar demo B2B',
  cta_url: 'https://elvia.lat/acceso-empresas',
  locale: 'es',
  target_stages: ['new', 'contacted', 'demo'],
}

const EMPTY_PLAYBOOK_FORM = {
  title: '',
  segment: 'RR. HH. Enterprise',
  channel: 'LinkedIn / Email',
  script_body: '',
}

function getSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

const MarketingTab = ({
  config = [],
  onRefresh,
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
}) => {
  const isLight = theme === 'light'
  const canManageMarketing = hasStaffPermission(role, 'marketing:manage')
  const canViewAssigned = hasStaffPermission(role, 'marketing:view_assigned')
  const isKam = role === 'kam'

  const [activeTab, setActiveTab] = useState('funnel')

  // Tab 1: Funnel & Campaigns
  const [overview, setOverview] = useState(null)
  const [campaigns, setCampaigns] = useState([])
  const [loadingCampaigns, setLoadingCampaigns] = useState(true)
  const [campaignsError, setCampaignsError] = useState('')

  // Tab 2: Editorial Factory
  const [contentItems, setContentItems] = useState([])
  const [loadingContent, setLoadingContent] = useState(false)
  const [aiTopic, setAiTopic] = useState('')
  const [aiUseFirecrawl, setAiUseFirecrawl] = useState(true)
  const [generatingContent, setGeneratingContent] = useState(false)
  const [savingContent, setSavingContent] = useState(false)
  const [contentForm, setContentForm] = useState(EMPTY_CONTENT_FORM)
  const [previewItem, setPreviewItem] = useState(null)

  // Tab 3: Social Calendar & Creative Director AI
  const [socialItems, setSocialItems] = useState([])
  const [loadingSocial, setLoadingSocial] = useState(false)
  const [directorBrief, setDirectorBrief] = useState('')
  const [generatingSocial, setGeneratingSocial] = useState(false)
  const [savingSocial, setSavingSocial] = useState(false)
  const [socialForm, setSocialForm] = useState(EMPTY_SOCIAL_FORM)

  // Tab 4: CRM Leads B2B
  const [leads, setLeads] = useState([])
  const [kamAssignees, setKamAssignees] = useState([])
  const [loadingLeads, setLoadingLeads] = useState(false)
  const [leadStageFilter, setLeadStageFilter] = useState('all')
  const [showNewLeadForm, setShowNewLeadForm] = useState(false)
  const [newLeadForm, setNewLeadForm] = useState(EMPTY_LEAD_FORM)
  const [savingLead, setSavingLead] = useState(false)
  const [leadNoteDrafts, setLeadNoteDrafts] = useState({})

  // Tab 5: GTM Email, Playbooks & SEO
  const [playbooks, setPlaybooks] = useState([])
  const [loadingPlaybooks, setLoadingPlaybooks] = useState(false)
  const [playbookForm, setPlaybookForm] = useState(EMPTY_PLAYBOOK_FORM)
  const [savingPlaybook, setSavingPlaybook] = useState(false)

  const [emailCampaigns, setEmailCampaigns] = useState([])
  const [loadingEmailCampaigns, setLoadingEmailCampaigns] = useState(false)
  const [emailCampaignForm, setEmailCampaignForm] = useState(EMPTY_EMAIL_CAMPAIGN_FORM)
  const [savingEmailCampaign, setSavingEmailCampaign] = useState(false)
  const [confirmSendId, setConfirmSendId] = useState(null)
  const [sendingCampaignId, setSendingCampaignId] = useState(null)

  const [seoForm, setSeoForm] = useState(() => ({
    seo_title: config?.find((c) => c.config_key === 'seo_title')?.config_value || '',
    seo_meta_description: config?.find((c) => c.config_key === 'seo_meta_description')?.config_value || '',
  }))
  const [savingSeo, setSavingSeo] = useState(false)

  const [landingExperience, setLandingExperience] = useState(() => ({
    landing_edition: config?.find((c) => c.config_key === 'landing_edition')?.config_value || 'editorial',
    landing_focus: config?.find((c) => c.config_key === 'landing_focus')?.config_value || 'hr_corporate',
  }))
  const [savingExperience, setSavingExperience] = useState(false)

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const apiRequest = useCallback(async (path, { method = 'GET', body } = {}) => {
    const token = await getToken()
    const res = await fetch(`${API_URL}${path}`, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok) {
      throw new Error(json?.error || 'Operación de marketing no disponible.')
    }
    return json
  }, [API_URL, getToken])

  const loadOverviewAndCampaigns = useCallback(async () => {
    if (!canViewAssigned) return
    setLoadingCampaigns(true)
    setCampaignsError('')
    try {
      const token = await getToken()
      const requests = [
        fetch(`${API_URL}/api/admin/marketing/campaigns-summary`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/admin/marketing/overview`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ]
      if (canManageMarketing) {
        requests.push(
          fetch(`${API_URL}/api/admin/marketing/seo`, {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      }

      const [campRes, overviewRes, seoRes] = await Promise.all(requests)
      const campJson = await campRes.json().catch(() => null)
      if (!campRes.ok) {
        throw new Error(campJson?.error || 'No se pudo consultar el resumen de campañas por cliente.')
      }
      setCampaigns(Array.isArray(campJson?.campaigns) ? campJson.campaigns : [])

      if (overviewRes && overviewRes.ok) {
        const ovJson = await overviewRes.json().catch(() => null)
        if (ovJson && typeof ovJson === 'object') setOverview(ovJson)
      }

      if (seoRes && seoRes.ok) {
        const seoRows = await seoRes.json().catch(() => [])
        if (Array.isArray(seoRows)) {
          setSeoForm({
            seo_title: seoRows.find((c) => c.config_key === 'seo_title')?.config_value || '',
            seo_meta_description: seoRows.find((c) => c.config_key === 'seo_meta_description')?.config_value || '',
          })
        }
      }
    } catch (err) {
      setCampaignsError(err?.message || 'Error consultando campañas de activación')
    } finally {
      setLoadingCampaigns(false)
    }
  }, [API_URL, canManageMarketing, canViewAssigned, getToken])

  const loadEditorial = useCallback(async () => {
    if (!canViewAssigned) return
    setLoadingContent(true)
    try {
      const json = await apiRequest('/api/admin/marketing/content')
      const list = Array.isArray(json?.items) ? json.items : Array.isArray(json) ? json : []
      setContentItems(list)
    } catch (err) {
      toast.error(err?.message || 'Error cargando contenido editorial')
    } finally {
      setLoadingContent(false)
    }
  }, [apiRequest, canViewAssigned])

  const loadSocial = useCallback(async () => {
    if (!canViewAssigned) return
    setLoadingSocial(true)
    try {
      const json = await apiRequest('/api/admin/marketing/social')
      const list = Array.isArray(json?.items) ? json.items : Array.isArray(json) ? json : []
      setSocialItems(list)
    } catch (err) {
      toast.error(err?.message || 'Error cargando calendario social')
    } finally {
      setLoadingSocial(false)
    }
  }, [apiRequest, canViewAssigned])

  const loadLeads = useCallback(async () => {
    if (!canViewAssigned) return
    setLoadingLeads(true)
    try {
      const [leadsJson, kamsJson] = await Promise.all([
        apiRequest('/api/admin/marketing/leads'),
        apiRequest('/api/admin/marketing/kam-assignees').catch(() => ({ assignees: [] })),
      ])
      const list = Array.isArray(leadsJson?.leads)
        ? leadsJson.leads
        : Array.isArray(leadsJson?.items)
          ? leadsJson.items
          : Array.isArray(leadsJson)
            ? leadsJson
            : []
      setLeads(list)
      const drafts = {}
      list.forEach((l) => { drafts[l.id] = l.notes || '' })
      setLeadNoteDrafts(drafts)

      const kamList = Array.isArray(kamsJson?.assignees)
        ? kamsJson.assignees
        : Array.isArray(kamsJson?.items)
          ? kamsJson.items
          : Array.isArray(kamsJson)
            ? kamsJson
            : []
      setKamAssignees(kamList)
    } catch (err) {
      toast.error(err?.message || 'Error cargando prospectos B2B')
    } finally {
      setLoadingLeads(false)
    }
  }, [apiRequest, canViewAssigned])

  const loadGtm = useCallback(async () => {
    if (!canViewAssigned) return
    setLoadingPlaybooks(true)
    if (canManageMarketing) setLoadingEmailCampaigns(true)
    try {
      const [pbJson, ecJson, expJson] = await Promise.all([
        apiRequest('/api/admin/marketing/playbooks'),
        canManageMarketing ? apiRequest('/api/admin/marketing/email-campaigns') : Promise.resolve(null),
        apiRequest('/api/admin/marketing/landing-experience').catch(() => null),
      ])
      const pbList = Array.isArray(pbJson?.items)
        ? pbJson.items
        : Array.isArray(pbJson?.playbooks)
          ? pbJson.playbooks
          : Array.isArray(pbJson)
            ? pbJson
            : []
      setPlaybooks(pbList)

      if (ecJson) {
        const ecList = Array.isArray(ecJson?.campaigns)
          ? ecJson.campaigns
          : Array.isArray(ecJson?.items)
            ? ecJson.items
            : Array.isArray(ecJson)
              ? ecJson
              : []
        setEmailCampaigns(ecList)
      }

      if (expJson && typeof expJson === 'object') {
        setLandingExperience((prev) => ({
          landing_edition:
            expJson.landing_edition === 'editorial' || expJson.landing_edition === 'executive'
              ? expJson.landing_edition
              : prev.landing_edition,
          landing_focus:
            expJson.landing_focus === 'hr_corporate' || expJson.landing_focus === 'exec_transition'
              ? expJson.landing_focus
              : prev.landing_focus,
        }))
      }
    } catch (err) {
      toast.error(err?.message || 'Error cargando herramientas GTM')
    } finally {
      setLoadingPlaybooks(false)
      setLoadingEmailCampaigns(false)
    }
  }, [apiRequest, canManageMarketing, canViewAssigned])

  useEffect(() => {
    loadOverviewAndCampaigns()
  }, [loadOverviewAndCampaigns, refreshSignal])

  useEffect(() => {
    if (activeTab === 'editorial') loadEditorial()
    if (activeTab === 'social') loadSocial()
    if (activeTab === 'leads') loadLeads()
    if (activeTab === 'gtm') loadGtm()
  }, [activeTab, loadEditorial, loadGtm, loadLeads, loadSocial, refreshSignal])

  const handleRefreshAll = () => {
    loadOverviewAndCampaigns()
    if (activeTab === 'editorial') loadEditorial()
    if (activeTab === 'social') loadSocial()
    if (activeTab === 'leads') loadLeads()
    if (activeTab === 'gtm') loadGtm()
  }

  const stats = useMemo(() => {
    const totalSeats = campaigns.reduce((acc, c) => acc + (Number(c.seat_count) || 0), 0)
    const activated = campaigns.reduce((acc, c) => acc + (Number(c.activated) || 0), 0)
    const pending = campaigns.reduce((acc, c) => acc + (Number(c.pending) || 0), 0)
    const conversionPct = totalSeats > 0 ? Math.round((activated / totalSeats) * 100) : 0
    return { totalSeats, activated, pending, conversionPct }
  }, [campaigns])

  const funnelStats = useMemo(() => {
    const f = overview?.funnel || {}
    return [
      { id: 'new', label: 'Nuevos', count: Number(f.new ?? f.nuevos ?? 0), color: 'bg-sky-500' },
      { id: 'contacted', label: 'Contactados', count: Number(f.contacted ?? f.contactados ?? 0), color: 'bg-indigo-500' },
      { id: 'demo', label: 'Demo', count: Number(f.demo ?? 0), color: 'bg-violet-500' },
      { id: 'proposal', label: 'Propuesta', count: Number(f.proposal ?? f.propuesta ?? 0), color: 'bg-amber-500' },
      { id: 'won', label: 'Ganados', count: Number(f.won ?? f.ganados ?? 0), color: 'bg-emerald-500' },
      { id: 'lost', label: 'Perdidos', count: Number(f.lost ?? f.perdidos ?? 0), color: 'bg-rose-500' },
    ]
  }, [overview])

  const studioKpis = useMemo(() => {
    const k = overview?.kpis || overview || {}
    return {
      activeLeads: Number(k.active_leads ?? k.activeLeads ?? 0),
      publishedContent: Number(k.published_content ?? k.publishedContent ?? 0),
      scheduledSocial: Number(k.scheduled_social ?? k.scheduledSocial ?? 0),
      activationRate: k.activation_rate ?? k.b2bActivationRate ?? stats.conversionPct,
    }
  }, [overview, stats.conversionPct])

  const readiness = useMemo(() => {
    const r = overview?.readiness || {}
    return {
      emailB2B: Boolean(r.resend_b2b ?? r.resendB2B ?? r.email_b2b ?? r.marketing_email),
      firecrawl: Boolean(r.firecrawl),
      webhook: Boolean(r.lead_webhook ?? r.leadWebhook ?? r.meta_webhook ?? r.webhook),
    }
  }, [overview])

  // ── Editorial Handlers ──────────────────────────────────────────────────────
  const handleAiGenerateContent = async () => {
    if (!canManageMarketing) return
    if (!aiTopic.trim()) {
      toast.error('Ingresa un tema para generar el borrador con IA.')
      return
    }
    setGeneratingContent(true)
    try {
      const json = await apiRequest('/api/admin/marketing/content/ai-generate', {
        method: 'POST',
        body: {
          kind: contentForm.kind,
          category: contentForm.category,
          topic: aiTopic.trim(),
          use_firecrawl: aiUseFirecrawl,
          useFirecrawl: aiUseFirecrawl,
        },
      })
      const draft = json?.draft || json || {}
      setContentForm((prev) => ({
        ...prev,
        kind: draft.kind || prev.kind,
        category: draft.category || prev.category,
        title_es: draft.title_es || '',
        title_en: draft.title_en || '',
        summary_es: draft.summary_es || '',
        summary_en: draft.summary_en || '',
        slug: draft.slug || '',
        tags: Array.isArray(draft.tags) ? draft.tags.join(', ') : (draft.tags || ''),
        read_minutes: draft.read_minutes || prev.read_minutes,
        sections_es: Array.isArray(draft.sections_es) ? draft.sections_es : [],
        sections_en: Array.isArray(draft.sections_en) ? draft.sections_en : [],
        infographic_spec: draft.infographic_spec || null,
        citations: Array.isArray(draft.citations) ? draft.citations : [],
      }))
      toast.success('Borrador generado con IA')
    } catch (err) {
      toast.error(err?.message || 'Error generando borrador con IA')
    } finally {
      setGeneratingContent(false)
    }
  }

  const handleSaveContent = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    if (!contentForm.title_es.trim()) {
      toast.error('El título en español es obligatorio.')
      return
    }
    setSavingContent(true)
    try {
      const tagsArray = typeof contentForm.tags === 'string'
        ? contentForm.tags.split(',').map((s) => s.trim()).filter(Boolean)
        : Array.isArray(contentForm.tags)
          ? contentForm.tags
          : []
      const payload = {
        kind: contentForm.kind,
        category: contentForm.category,
        title_es: contentForm.title_es.trim(),
        title_en: contentForm.title_en.trim() || undefined,
        summary_es: contentForm.summary_es.trim(),
        summary_en: contentForm.summary_en.trim() || undefined,
        slug: contentForm.slug.trim() || undefined,
        tags: tagsArray,
        status: contentForm.status,
        read_minutes: Number(contentForm.read_minutes) || 5,
        sections_es: contentForm.sections_es,
        sections_en: contentForm.sections_en,
        infographic_spec: contentForm.infographic_spec,
        citations: contentForm.citations,
      }
      const created = await apiRequest('/api/admin/marketing/content', {
        method: 'POST',
        body: payload,
      })
      const savedItem = created?.item || created
      if (savedItem && savedItem.id) {
        setContentItems((prev) => [savedItem, ...prev])
      } else {
        await loadEditorial()
      }
      setContentForm({ ...EMPTY_CONTENT_FORM, kind: contentForm.kind, category: contentForm.category })
      setAiTopic('')
      toast.success('Contenido guardado en Biblioteca / Infografías')
    } catch (err) {
      toast.error(err?.message || 'Error guardando contenido')
    } finally {
      setSavingContent(false)
    }
  }

  const handleUpdateContentStatus = async (item, nextStatus) => {
    if (!canManageMarketing) return
    try {
      const updated = await apiRequest(`/api/admin/marketing/content/${item.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      })
      const nextItem = updated?.item || { ...item, status: nextStatus }
      setContentItems((prev) => prev.map((c) => (c.id === item.id ? { ...c, ...nextItem } : c)))
      toast.success(nextStatus === 'published' ? 'Pieza publicada en vivo' : 'Estado actualizado')
    } catch (err) {
      toast.error(err?.message || 'No se pudo actualizar el estado')
    }
  }

  // ── Social Handlers ─────────────────────────────────────────────────────────
  const handleCreativeDirector = async () => {
    if (!canManageMarketing) return
    if (!directorBrief.trim()) {
      toast.error('Describe el brief para el Director Creativo IA.')
      return
    }
    setGeneratingSocial(true)
    try {
      const json = await apiRequest('/api/admin/marketing/creative-director', {
        method: 'POST',
        body: {
          channel: socialForm.channel,
          format: socialForm.format,
          brief: directorBrief.trim(),
        },
      })
      const idea = json?.piece || json?.draft || json || {}
      setSocialForm((prev) => ({
        ...prev,
        title: idea.title || prev.title,
        body_copy: idea.body_copy || idea.copy || '',
        campaign_tag: idea.campaign_tag || prev.campaign_tag,
        scheduled_for: idea.scheduled_for || prev.scheduled_for,
        slides: Array.isArray(idea.slides) ? idea.slides : [],
      }))
      toast.success('Propuesta creativa generada')
    } catch (err) {
      toast.error(err?.message || 'Error consultando Director Creativo IA')
    } finally {
      setGeneratingSocial(false)
    }
  }

  const handleSaveSocial = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    if (!socialForm.title.trim() || !socialForm.body_copy.trim()) {
      toast.error('Título y copy son obligatorios para guardar en calendario.')
      return
    }
    setSavingSocial(true)
    try {
      const created = await apiRequest('/api/admin/marketing/social', {
        method: 'POST',
        body: {
          channel: socialForm.channel,
          format: socialForm.format,
          title: socialForm.title.trim(),
          body_copy: socialForm.body_copy.trim(),
          scheduled_for: socialForm.scheduled_for || null,
          campaign_tag: socialForm.campaign_tag.trim() || null,
          status: socialForm.status,
          slides: socialForm.slides,
        },
      })
      const saved = created?.item || created
      if (saved && saved.id) {
        setSocialItems((prev) => [saved, ...prev])
      } else {
        await loadSocial()
      }
      setSocialForm({ ...EMPTY_SOCIAL_FORM, channel: socialForm.channel, format: socialForm.format })
      setDirectorBrief('')
      toast.success('Pieza guardada en calendario social')
    } catch (err) {
      toast.error(err?.message || 'Error guardando pieza social')
    } finally {
      setSavingSocial(false)
    }
  }

  const handleUpdateSocialStatus = async (item, status) => {
    if (!canManageMarketing) return
    try {
      const updated = await apiRequest(`/api/admin/marketing/social/${item.id}`, {
        method: 'PATCH',
        body: { status },
      })
      const next = updated?.item || { ...item, status }
      setSocialItems((prev) => prev.map((s) => (s.id === item.id ? { ...s, ...next } : s)))
      toast.success('Estado del calendario actualizado')
    } catch (err) {
      toast.error(err?.message || 'Error actualizando publicación')
    }
  }

  // ── Leads Handlers ──────────────────────────────────────────────────────────
  const handleCreateLead = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    if (!newLeadForm.company_name.trim() || !newLeadForm.contact_email.trim()) {
      toast.error('Empresa y correo de contacto son obligatorios.')
      return
    }
    setSavingLead(true)
    try {
      const created = await apiRequest('/api/admin/marketing/leads', {
        method: 'POST',
        body: {
          ...newLeadForm,
          estimated_seats: Number(newLeadForm.estimated_seats) || 10,
          assigned_kam_id: newLeadForm.assigned_kam_id || null,
        },
      })
      const saved = created?.lead || created?.item || created
      if (saved && saved.id) {
        setLeads((prev) => [saved, ...prev])
        setLeadNoteDrafts((prev) => ({ ...prev, [saved.id]: saved.notes || '' }))
      } else {
        await loadLeads()
      }
      setNewLeadForm(EMPTY_LEAD_FORM)
      setShowNewLeadForm(false)
      toast.success('Prospecto B2B registrado')
    } catch (err) {
      toast.error(err?.message || 'Error creando prospecto B2B')
    } finally {
      setSavingLead(false)
    }
  }

  const handleUpdateLead = async (leadId, patch) => {
    try {
      const updated = await apiRequest(`/api/admin/marketing/leads/${leadId}`, {
        method: 'PATCH',
        body: patch,
      })
      const next = updated?.lead || updated?.item || patch
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...next } : l)))
      toast.success('Prospecto B2B actualizado')
    } catch (err) {
      toast.error(err?.message || 'Error actualizando prospecto')
    }
  }

  const filteredLeads = useMemo(() => {
    if (leadStageFilter === 'all') return leads
    return leads.filter((l) => l.stage === leadStageFilter)
  }, [leadStageFilter, leads])

  // ── GTM: Playbooks, Email Campaigns & SEO Handlers ──────────────────────────
  const handleCopyPlaybook = async (pb) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(pb.script_body || pb.body || '')
      }
      toast.success('Guion copiado al portapapeles')
    } catch {
      toast.error('No se pudo copiar el guion')
    }
  }

  const handleCreatePlaybook = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    if (!playbookForm.title.trim() || !playbookForm.script_body.trim()) {
      toast.error('Título y guion son obligatorios.')
      return
    }
    setSavingPlaybook(true)
    try {
      const created = await apiRequest('/api/admin/marketing/playbooks', {
        method: 'POST',
        body: playbookForm,
      })
      const saved = created?.playbook || created?.item || created
      if (saved && saved.id) {
        setPlaybooks((prev) => [saved, ...prev])
      } else {
        await loadGtm()
      }
      setPlaybookForm(EMPTY_PLAYBOOK_FORM)
      toast.success('Playbook GTM creado')
    } catch (err) {
      toast.error(err?.message || 'Error creando playbook')
    } finally {
      setSavingPlaybook(false)
    }
  }

  const handleCreateEmailCampaign = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    if (!emailCampaignForm.name.trim() || !emailCampaignForm.subject.trim()) {
      toast.error('Nombre y asunto de campaña son obligatorios.')
      return
    }
    setSavingEmailCampaign(true)
    try {
      const created = await apiRequest('/api/admin/marketing/email-campaigns', {
        method: 'POST',
        body: emailCampaignForm,
      })
      const saved = created?.campaign || created?.item || created
      if (saved && saved.id) {
        setEmailCampaigns((prev) => [saved, ...prev])
      } else {
        await loadGtm()
      }
      setEmailCampaignForm(EMPTY_EMAIL_CAMPAIGN_FORM)
      toast.success('Borrador de campaña B2B creado')
    } catch (err) {
      toast.error(err?.message || 'Error creando campaña email B2B')
    } finally {
      setSavingEmailCampaign(false)
    }
  }

  const handleSendEmailCampaign = async (campaignId) => {
    if (!canManageMarketing) return
    setSendingCampaignId(campaignId)
    try {
      const res = await apiRequest(`/api/admin/marketing/email-campaigns/${campaignId}/send`, {
        method: 'POST',
      })
      const updatedCamp = res?.campaign
      setEmailCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaignId
            ? updatedCamp
              ? { ...c, ...updatedCamp }
              : { ...c, status: 'sent', sent_count: res?.sentCount ?? res?.sent_count ?? c.sent_count }
            : c
        )
      )
      setConfirmSendId(null)
      if (updatedCamp?.status === 'failed') {
        toast.error('No se pudo entregar la campaña a los destinatarios')
      } else {
        toast.success('Campaña B2B enviada')
      }
    } catch (err) {
      toast.error(err?.message || 'Error enviando campaña B2B')
    } finally {
      setSendingCampaignId(null)
    }
  }

  const handleSaveSeo = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    setSavingSeo(true)
    try {
      const entries = [
        { config_key: 'seo_title', config_value: seoForm.seo_title },
        { config_key: 'seo_meta_description', config_value: seoForm.seo_meta_description },
      ]
      for (const payload of entries) {
        await apiRequest('/api/admin/marketing/seo', {
          method: 'PUT',
          body: payload,
        })
      }
      toast.success('Configuración SEO guardada')
      onRefresh?.()
    } catch (err) {
      toast.error(err?.message || 'Error guardando SEO')
    } finally {
      setSavingSeo(false)
    }
  }

  const handleSaveLandingExperience = async (e) => {
    e?.preventDefault?.()
    if (!canManageMarketing) return
    setSavingExperience(true)
    try {
      await apiRequest('/api/admin/marketing/landing-experience', {
        method: 'PUT',
        body: {
          landing_edition: landingExperience.landing_edition,
          landing_focus: landingExperience.landing_focus,
        },
      })
      toast.success('Apariencia y enfoque de Landing guardados')
      onRefresh?.()
    } catch (err) {
      toast.error(err?.message || 'Error guardando apariencia de Landing')
    } finally {
      setSavingExperience(false)
    }
  }

  // ── Shared styling ──────────────────────────────────────────────────────────
  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
    : 'bg-[#111827] border-slate-800 text-slate-100 shadow-2xl'
  const subCardSurface = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : 'bg-slate-950/70 border-slate-800 text-slate-100'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const borderLine = isLight ? 'divide-slate-200' : 'divide-slate-800/60'
  const inputCls = isLight
    ? 'w-full bg-white border border-slate-300 rounded-2xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 font-semibold'
    : 'w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 font-semibold'

  if (!canViewAssigned) return null

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl">
      {/* Preview Modal for Editorial Content */}
      {previewItem && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-start justify-center p-4 overflow-y-auto"
          onClick={() => setPreviewItem(null)}
        >
          <div className="relative w-full max-w-3xl my-8" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Cerrar vista previa"
              className="mb-3 ml-auto flex items-center gap-1.5 text-xs font-bold text-white/80 hover:text-white cursor-pointer"
            >
              <X size={16} /> Cerrar vista previa
            </button>
            {previewItem.kind === 'infographic' || previewItem.infographic_spec ? (
              <InfographicCardView
                spec={previewItem.infographic_spec}
                title={previewItem.title_es}
                summary={previewItem.summary_es}
                citations={previewItem.citations}
                showPdfDownload
              />
            ) : (
              <div className={`rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
                <span className="inline-block px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-[10px] font-black uppercase">
                  {previewItem.category || 'Artículo'}
                </span>
                <h3 className="text-xl font-black">{previewItem.title_es}</h3>
                {previewItem.summary_es && <p className={`text-sm ${mutedText}`}>{previewItem.summary_es}</p>}
                <div className="space-y-3 pt-2">
                  {(Array.isArray(previewItem.sections_es) ? previewItem.sections_es : []).map((s, idx) => (
                    <div key={idx} className="text-sm">
                      {s.t === 'h2' ? (
                        <h4 className="font-bold text-base mt-3">{s.v}</h4>
                      ) : Array.isArray(s.v) ? (
                        <ul className="list-disc pl-5 space-y-1">
                          {s.v.map((li, j) => <li key={j}>{li}</li>)}
                        </ul>
                      ) : (
                        <p className={mutedText}>{s.v}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <SectionHeading
        title="ELVIA Marketing & GTM Studio"
        subtitle="Fábrica editorial IA, calendario multicanal, CRM B2B y activación de licencias"
        icon={TrendUp}
      >
        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={loadingCampaigns}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <ArrowClockwise size={16} weight="bold" className={loadingCampaigns ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </SectionHeading>

      {/* Studio 5-Tab Navigation */}
      <div
        role="tablist"
        aria-label="Secciones de Marketing & GTM Studio"
        className={`flex flex-wrap gap-2 p-1.5 rounded-2xl border ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/80 border-slate-800'
        }`}
      >
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                selected
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/30'
                  : isLight
                    ? 'text-slate-600 hover:bg-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Icon size={15} weight={selected ? 'fill' : 'duotone'} />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: FUNNEL Y CAMPAÑAS                                                */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'funnel' && (
        <div role="tabpanel" className="space-y-8">
          {/* Top KPI strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <KpiCard
              label="Prospectos B2B activos"
              value={loadingCampaigns ? '—' : studioKpis.activeLeads.toLocaleString()}
              sub="Pipeline comercial abierto"
              icon={UsersThree}
              color="blue"
            />
            <KpiCard
              label="Piezas publicadas"
              value={loadingCampaigns ? '—' : studioKpis.publishedContent.toLocaleString()}
              sub="Biblioteca e Infografías"
              icon={BookOpen}
              color="cyan"
            />
            <KpiCard
              label="Publicaciones sociales"
              value={loadingCampaigns ? '—' : studioKpis.scheduledSocial.toLocaleString()}
              sub="Programadas en calendario"
              icon={CalendarCheck}
              color="purple"
            />
            <KpiCard
              label="Tasa de activación B2B"
              value={loadingCampaigns ? '—' : `${studioKpis.activationRate}%`}
              sub="Conversión de cupos"
              icon={ChartBar}
              color="green"
            />
          </div>

          {/* Integration Readiness Badges & B2B Lead Funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className={`lg:col-span-2 rounded-3xl border p-6 space-y-5 ${cardSurface}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-tight">Funnel de Leads B2B</h3>
                  <p className={`text-xs ${mutedText}`}>Distribución del pipeline comercial por etapa.</p>
                </div>
                <Funnel size={20} weight="duotone" className="text-indigo-400" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {funnelStats.map((stage) => {
                  const maxVal = Math.max(1, ...funnelStats.map((s) => s.count))
                  const pct = Math.round((stage.count / maxVal) * 100)
                  return (
                    <div key={stage.id} className={`rounded-2xl border p-3.5 space-y-2 ${subCardSurface}`}>
                      <p className={`text-[10px] font-black uppercase tracking-wider ${mutedText}`}>
                        {stage.label}
                      </p>
                      <p className="text-2xl font-black tabular-nums">{stage.count}</p>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${stage.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className={`rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
              <h3 className="text-sm font-black uppercase tracking-tight">Readiness de Integraciones</h3>
              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'Subdominio Email B2B', ready: readiness.emailB2B, detail: 'MARKETING_FROM_EMAIL' },
                  { label: 'Investigación verificada Firecrawl', ready: readiness.firecrawl, detail: 'Citas B2B en vivo' },
                  { label: 'Webhook Meta / WhatsApp', ready: readiness.webhook, detail: '/api/public/webhooks/leads' },
                ].map((item) => (
                  <div key={item.label} className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${subCardSurface}`}>
                    <div>
                      <p className="font-bold">{item.label}</p>
                      <p className={`text-[10px] ${mutedText}`}>{item.detail}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                        item.ready
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                      }`}
                    >
                      {item.ready ? 'Activo' : 'Listo / Config'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Existing B2B Client Activation Section */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                <Megaphone size={20} weight="duotone" />
              </div>
              <div>
                <h3 className={`text-base font-black uppercase tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Campañas de Activación y Adopción por Cliente
                </h3>
                <p className={`text-xs ${mutedText}`}>
                  Seguimiento operativo de cupos contratados, invitaciones enviadas y conversión de participantes.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <KpiCard
                label="Cupos en Campaña"
                value={loadingCampaigns ? '—' : stats.totalSeats.toLocaleString()}
                sub="Licencias totales asignadas"
                icon={Ticket}
                color="blue"
              />
              <KpiCard
                label="Activados"
                value={loadingCampaigns ? '—' : stats.activated.toLocaleString()}
                sub="Participantes con cuenta activa"
                icon={CheckCircle}
                color="green"
              />
              <KpiCard
                label="Invitaciones Pendientes"
                value={loadingCampaigns ? '—' : stats.pending.toLocaleString()}
                sub="Por completar activación"
                icon={EnvelopeSimple}
                color="amber"
              />
              <KpiCard
                label="Conversión de Activación"
                value={loadingCampaigns ? '—' : `${stats.conversionPct}%`}
                sub="Tasa promedio sobre cupos"
                icon={ChartBar}
                color="purple"
              />
            </div>

            {campaignsError && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center gap-3 text-rose-400 text-xs font-semibold">
                <Warning size={18} weight="bold" className="shrink-0" />
                <span>{campaignsError}</span>
              </div>
            )}

            <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className={isLight ? 'bg-slate-50 border-b border-slate-200' : 'bg-slate-900/60 border-b border-slate-800'}>
                    <tr className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                      <th className="px-6 py-4">Empresa</th>
                      <th className="px-6 py-4">Cupos</th>
                      <th className="px-6 py-4">Activados</th>
                      <th className="px-6 py-4">Pendientes</th>
                      <th className="px-6 py-4">% Conversión</th>
                      <th className="px-6 py-4">Idioma</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${borderLine}`}>
                    {loadingCampaigns && campaigns.length === 0 ? (
                      <tr>
                        <td colSpan={6} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                          Cargando campañas por cliente...
                        </td>
                      </tr>
                    ) : campaigns.length === 0 ? (
                      <tr>
                        <td colSpan={6} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                          No hay campañas activas asignadas a tu cartera.
                        </td>
                      </tr>
                    ) : (
                      campaigns.map((c) => {
                        const seatCount = Number(c.seat_count) || 0
                        const activated = Number(c.activated) || 0
                        const pending = Number(c.pending) || 0
                        const pct = seatCount > 0 ? Math.round((activated / seatCount) * 100) : 0
                        return (
                          <tr key={c.company_id} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/30'}>
                            <td className="px-6 py-4">
                              <p className="font-bold">{c.name}</p>
                              {c.slug && <p className={`text-xs ${mutedText}`}>{c.slug}</p>}
                            </td>
                            <td className="px-6 py-4 tabular-nums font-bold">{seatCount}</td>
                            <td className="px-6 py-4 tabular-nums font-bold text-emerald-400">{activated}</td>
                            <td className="px-6 py-4 tabular-nums font-bold text-amber-400">{pending}</td>
                            <td className="px-6 py-4 tabular-nums font-black">{pct}%</td>
                            <td className="px-6 py-4">
                              <span className="px-2.5 py-1 rounded-lg border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 text-[10px] font-black uppercase">
                                {c.default_locale || 'es'}
                              </span>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: FÁBRICA EDITORIAL (Biblioteca & Infografías)                     */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'editorial' && (
        <div role="tabpanel" className="space-y-8">
          {canManageMarketing && (
            <div className={`rounded-3xl border p-6 md:p-8 space-y-6 ${cardSurface}`}>
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                  <Sparkle size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight">
                    Generador Editorial e Infografías IA
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    Crea artículos bilingües y pósteres ejecutivos para Biblioteca e Infografías con fuentes verificadas.
                  </p>
                </div>
              </div>

              {/* AI Prompt Controls */}
              <div className={`rounded-2xl border p-5 space-y-4 ${subCardSurface}`}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="block space-y-1.5">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Tipo de pieza</span>
                    <select
                      aria-label="Tipo de pieza"
                      value={contentForm.kind}
                      onChange={(e) => setContentForm((f) => ({ ...f, kind: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="article">Artículo Biblioteca</option>
                      <option value="infographic">Infografía Ejecutiva</option>
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Categoría</span>
                    <select
                      aria-label="Categoría editorial"
                      value={contentForm.category}
                      onChange={(e) => setContentForm((f) => ({ ...f, category: e.target.value }))}
                      className={inputCls}
                    >
                      {CONTENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Tema o ángulo B2B</span>
                    <input
                      type="text"
                      aria-label="Tema editorial"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder="Ej. Tendencias de outplacement ejecutivo en LATAM 2026"
                      className={inputCls}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiUseFirecrawl}
                      onChange={(e) => setAiUseFirecrawl(e.target.checked)}
                      className="rounded border-slate-600 text-teal-500 focus:ring-teal-500"
                    />
                    Investigar fuentes verificadas (Firecrawl)
                  </label>
                  <button
                    type="button"
                    onClick={handleAiGenerateContent}
                    disabled={generatingContent}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                  >
                    {generatingContent ? <CircleNotch size={15} className="animate-spin" /> : <Sparkle size={15} weight="fill" />}
                    Generar borrador con IA
                  </button>
                </div>
              </div>

              {/* Editable Form + Live Infographic Preview */}
              <form onSubmit={handleSaveContent} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Título (ES)</span>
                    <input
                      type="text"
                      value={contentForm.title_es}
                      onChange={(e) => setContentForm((f) => ({ ...f, title_es: e.target.value }))}
                      placeholder="Título en español neutro"
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Title (EN)</span>
                    <input
                      type="text"
                      value={contentForm.title_en}
                      onChange={(e) => setContentForm((f) => ({ ...f, title_en: e.target.value }))}
                      placeholder="English headline"
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Resumen (ES)</span>
                    <textarea
                      rows={2}
                      value={contentForm.summary_es}
                      onChange={(e) => setContentForm((f) => ({ ...f, summary_es: e.target.value }))}
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Summary (EN)</span>
                    <textarea
                      rows={2}
                      value={contentForm.summary_en}
                      onChange={(e) => setContentForm((f) => ({ ...f, summary_en: e.target.value }))}
                      className={inputCls}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Slug</span>
                    <input
                      type="text"
                      value={contentForm.slug}
                      onChange={(e) => setContentForm((f) => ({ ...f, slug: e.target.value }))}
                      placeholder="outplacement-ejecutivo-2026"
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Tags (separados por coma)</span>
                    <input
                      type="text"
                      value={contentForm.tags}
                      onChange={(e) => setContentForm((f) => ({ ...f, tags: e.target.value }))}
                      placeholder="linkedin, ats, liderazgo"
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Estado inicial</span>
                    <select
                      aria-label="Estado inicial"
                      value={contentForm.status}
                      onChange={(e) => setContentForm((f) => ({ ...f, status: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="draft">Borrador</option>
                      <option value="published">Publicado</option>
                    </select>
                  </label>
                </div>

                {contentForm.kind === 'infographic' && contentForm.infographic_spec && (
                  <div className="space-y-3 pt-2">
                    <p className="text-[11px] font-black uppercase tracking-widest text-teal-400">
                      Vista previa interactiva de Infografía
                    </p>
                    <InfographicCardView
                      spec={contentForm.infographic_spec}
                      title={contentForm.title_es}
                      summary={contentForm.summary_es}
                      citations={contentForm.citations}
                      showPdfDownload
                    />
                  </div>
                )}

                {Array.isArray(contentForm.citations) && contentForm.citations.length > 0 && (
                  <div className={`rounded-2xl border p-4 space-y-1.5 ${subCardSurface}`}>
                    <p className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
                      Fuentes verificadas ({contentForm.citations.length})
                    </p>
                    <ul className="space-y-1 text-xs">
                      {contentForm.citations.map((cit, i) => {
                        const safeUrl = getSafeHttpsUrl(cit?.url)
                        return (
                          <li key={i} className={mutedText}>
                            {safeUrl ? (
                              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">
                                {cit?.title || safeUrl}
                              </a>
                            ) : (
                              <span>{cit?.title || cit?.publisher || 'Fuente verificada'}</span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingContent}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                >
                  {savingContent && <CircleNotch size={15} className="animate-spin" />}
                  Guardar en Biblioteca / Infografías
                </button>
              </form>
            </div>
          )}

          {/* Content List */}
          <div className={`rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-tight">Catálogo Editorial ({contentItems.length})</h3>
              {loadingContent && <CircleNotch size={18} className="animate-spin text-indigo-400" />}
            </div>

            {contentItems.length === 0 && !loadingContent ? (
              <p className={`text-xs py-8 text-center ${mutedText}`}>
                Aún no hay piezas creadas en la Fábrica Editorial.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {contentItems.map((item) => {
                  const isInfographic = item.kind === 'infographic'
                  const statusLabel =
                    item.status === 'published' ? 'Publicado' : item.status === 'archived' ? 'Archivado' : 'Borrador'
                  const statusCls =
                    item.status === 'published'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : item.status === 'archived'
                        ? 'bg-slate-500/10 text-slate-400 border-slate-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  return (
                    <div key={item.id} className={`rounded-2xl border p-5 space-y-3 ${subCardSurface}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase">
                            {isInfographic ? 'Infografía' : 'Artículo'}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase ${statusCls}`}>
                            {statusLabel}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold uppercase ${mutedText}`}>{item.category}</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-sm">{item.title_es}</h4>
                        {item.summary_es && <p className={`text-xs mt-1 line-clamp-2 ${mutedText}`}>{item.summary_es}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-[11px] font-bold hover:border-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
                        >
                          <Eye size={13} /> Vista previa
                        </button>
                        {canManageMarketing && (
                          item.status !== 'published' ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateContentStatus(item, 'published')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Publicar en vivo
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUpdateContentStatus(item, 'archived')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Archivar
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: CALENDARIO Y DIRECTOR IA                                         */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'social' && (
        <div role="tabpanel" className="space-y-8">
          {canManageMarketing && (
            <div className={`rounded-3xl border p-6 md:p-8 space-y-6 ${cardSurface}`}>
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
                  <Sparkle size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight">Agente Director Creativo B2B</h3>
                  <p className={`text-xs ${mutedText}`}>
                    Diseña campañas sociales para LinkedIn® Pro, carruseles y guiones ejecutivos listos para programar.
                  </p>
                </div>
              </div>

              <div className={`rounded-2xl border p-5 space-y-4 ${subCardSurface}`}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Canal</span>
                    <select
                      aria-label="Canal social"
                      value={socialForm.channel}
                      onChange={(e) => setSocialForm((f) => ({ ...f, channel: e.target.value }))}
                      className={inputCls}
                    >
                      {SOCIAL_CHANNELS.map((ch) => (
                        <option key={ch} value={ch}>{ch}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Formato</span>
                    <select
                      aria-label="Formato social"
                      value={socialForm.format}
                      onChange={(e) => setSocialForm((f) => ({ ...f, format: e.target.value }))}
                      className={inputCls}
                    >
                      {SOCIAL_FORMATS.map((fmt) => (
                        <option key={fmt} value={fmt}>{fmt}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Brief creativo</span>
                  <textarea
                    rows={3}
                    aria-label="Brief creativo"
                    value={directorBrief}
                    onChange={(e) => setDirectorBrief(e.target.value)}
                    placeholder="Ej. Carrusel para directores de RR. HH. sobre ROI de outplacement ético con LinkedIn® Pro"
                    className={inputCls}
                  />
                </label>

                <button
                  type="button"
                  onClick={handleCreativeDirector}
                  disabled={generatingSocial}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                >
                  {generatingSocial ? <CircleNotch size={15} className="animate-spin" /> : <Sparkle size={15} weight="fill" />}
                  Idear pieza con Director IA
                </button>
              </div>

              <form onSubmit={handleSaveSocial} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="block space-y-1 md:col-span-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Título de la pieza</span>
                    <input
                      type="text"
                      value={socialForm.title}
                      onChange={(e) => setSocialForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="Título de campaña o publicación"
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Etiqueta de campaña</span>
                    <input
                      type="text"
                      value={socialForm.campaign_tag}
                      onChange={(e) => setSocialForm((f) => ({ ...f, campaign_tag: e.target.value }))}
                      placeholder="q4-hr-outplacement"
                      className={inputCls}
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Copy principal</span>
                  <textarea
                    rows={4}
                    value={socialForm.body_copy}
                    onChange={(e) => setSocialForm((f) => ({ ...f, body_copy: e.target.value }))}
                    placeholder="Texto completo de la publicación..."
                    className={inputCls}
                  />
                </label>

                {Array.isArray(socialForm.slides) && socialForm.slides.length > 0 && (
                  <div className={`rounded-2xl border p-4 space-y-2 ${subCardSurface}`}>
                    <p className="text-[10px] font-black uppercase tracking-widest text-violet-400">
                      Slides sugeridos ({socialForm.slides.length})
                    </p>
                    <ol className="space-y-1.5 text-xs">
                      {socialForm.slides.map((sl, i) => (
                        <li key={i} className={mutedText}>
                          <strong className="text-slate-200">{i + 1}.</strong> {typeof sl === 'string' ? sl : sl?.headline || sl?.text || JSON.stringify(sl)}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Fecha programada</span>
                    <input
                      type="datetime-local"
                      value={socialForm.scheduled_for}
                      onChange={(e) => setSocialForm((f) => ({ ...f, scheduled_for: e.target.value }))}
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Estado</span>
                    <select
                      aria-label="Estado social inicial"
                      value={socialForm.status}
                      onChange={(e) => setSocialForm((f) => ({ ...f, status: e.target.value }))}
                      className={inputCls}
                    >
                      {SOCIAL_STATUSES.map((st) => (
                        <option key={st.id} value={st.id}>{st.label}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingSocial}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                >
                  {savingSocial && <CircleNotch size={15} className="animate-spin" />}
                  Guardar en calendario
                </button>
              </form>
            </div>
          )}

          {/* Social Calendar List */}
          <div className={`rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-tight">Calendario Social ({socialItems.length})</h3>
              {loadingSocial && <CircleNotch size={18} className="animate-spin text-indigo-400" />}
            </div>

            {socialItems.length === 0 && !loadingSocial ? (
              <p className={`text-xs py-8 text-center ${mutedText}`}>No hay publicaciones programadas todavía.</p>
            ) : (
              <div className="space-y-3">
                {socialItems.map((post) => (
                  <div key={post.id} className={`rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${subCardSurface}`}>
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase">
                          {post.channel}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-[10px] font-black uppercase">
                          {post.format}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-[10px] font-black uppercase">
                          {post.status}
                        </span>
                        {post.campaign_tag && (
                          <span className={`text-[10px] font-semibold ${mutedText}`}>#{post.campaign_tag}</span>
                        )}
                      </div>
                      <h4 className="font-bold text-sm">{post.title}</h4>
                      <p className={`text-xs line-clamp-2 ${mutedText}`}>{post.body_copy}</p>
                    </div>

                    {canManageMarketing && (
                      <div className="shrink-0">
                        <select
                          aria-label={`Estado de ${post.title}`}
                          value={post.status || 'draft'}
                          onChange={(e) => handleUpdateSocialStatus(post, e.target.value)}
                          className={inputCls}
                        >
                          {SOCIAL_STATUSES.map((st) => (
                            <option key={st.id} value={st.id}>{st.label}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: CRM LEADS B2B                                                    */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'leads' && (
        <div role="tabpanel" className="space-y-6">
          {canManageMarketing && (
            <div className={`rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-tight">Pipeline Comercial B2B</h3>
                  <p className={`text-xs ${mutedText}`}>
                    Webhook automático Meta / WhatsApp Lead Ads:{' '}
                    <code className="px-2 py-0.5 rounded bg-slate-900 text-cyan-300 text-[11px]">
                      /api/public/webhooks/leads
                    </code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewLeadForm((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                >
                  <Plus size={15} weight="bold" /> Nuevo prospecto B2B
                </button>
              </div>

              {showNewLeadForm && (
                <form onSubmit={handleCreateLead} className={`rounded-2xl border p-5 space-y-4 ${subCardSurface}`}>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Empresa</span>
                      <input
                        type="text"
                        aria-label="Empresa prospecto"
                        value={newLeadForm.company_name}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, company_name: e.target.value }))}
                        placeholder="Corporativo Andino"
                        className={inputCls}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Contacto</span>
                      <input
                        type="text"
                        aria-label="Nombre de contacto"
                        value={newLeadForm.contact_name}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, contact_name: e.target.value }))}
                        placeholder="Valeria Ruiz"
                        className={inputCls}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Correo</span>
                      <input
                        type="email"
                        aria-label="Correo de contacto"
                        value={newLeadForm.contact_email}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, contact_email: e.target.value }))}
                        placeholder="vruiz@andino.com"
                        className={inputCls}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>País</span>
                      <input
                        type="text"
                        value={newLeadForm.country}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, country: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Cupos estimados</span>
                      <input
                        type="number"
                        min={1}
                        value={newLeadForm.estimated_seats}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, estimated_seats: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Origen</span>
                      <select
                        aria-label="Origen del lead"
                        value={newLeadForm.source}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, source: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="outbound">Outbound</option>
                        <option value="linkedin">LinkedIn</option>
                        <option value="meta_ads">Meta Lead Ads</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="webinar">Webinar</option>
                        <option value="referral">Referido</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>KAM asignado</span>
                      <select
                        aria-label="Asignar KAM"
                        value={newLeadForm.assigned_kam_id}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, assigned_kam_id: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">Sin asignar</option>
                        {kamAssignees.map((k) => (
                          <option key={k.id} value={k.id}>{k.nombre || k.email}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1 md:col-span-2">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Notas</span>
                      <input
                        type="text"
                        value={newLeadForm.notes}
                        onChange={(e) => setNewLeadForm((f) => ({ ...f, notes: e.target.value }))}
                        placeholder="Contexto inicial de la cuenta"
                        className={inputCls}
                      />
                    </label>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={savingLead}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {savingLead && <CircleNotch size={14} className="animate-spin" />}
                      Guardar prospecto
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewLeadForm(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Stage filter pills */}
          <div className="flex flex-wrap gap-2">
            {[{ id: 'all', label: 'Todos' }, ...LEAD_STAGES].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setLeadStageFilter(st.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  leadStageFilter === st.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : isLight
                      ? 'bg-white border-slate-200 text-slate-600'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Leads Table */}
          <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className={isLight ? 'bg-slate-50 border-b border-slate-200' : 'bg-slate-900/60 border-b border-slate-800'}>
                  <tr className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                    <th className="px-5 py-4">Empresa / Contacto</th>
                    <th className="px-5 py-4">Cupos / País</th>
                    <th className="px-5 py-4">Etapa</th>
                    <th className="px-5 py-4">KAM Asignado</th>
                    <th className="px-5 py-4">Notas</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${borderLine}`}>
                  {loadingLeads && filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={`px-5 py-10 text-center text-xs ${mutedText}`}>
                        Cargando prospectos B2B...
                      </td>
                    </tr>
                  ) : filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={`px-5 py-10 text-center text-xs ${mutedText}`}>
                        No hay prospectos B2B en esta etapa.
                      </td>
                    </tr>
                  ) : (
                    filteredLeads.map((lead) => {
                      const stageLabel = LEAD_STAGES.find((s) => s.id === lead.stage)?.label || lead.stage
                      const kamName =
                        kamAssignees.find((k) => k.id === lead.assigned_kam_id)?.nombre ||
                        lead.assigned_kam?.nombre ||
                        'Sin asignar'
                      const canEditStage = canManageMarketing || isKam
                      return (
                        <tr key={lead.id}>
                          <td className="px-5 py-4">
                            <p className="font-bold">{lead.company_name}</p>
                            <p className={`text-xs ${mutedText}`}>
                              {lead.contact_name} · {lead.contact_email}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-xs">
                            <span className="font-bold">{lead.estimated_seats || 0} cupos</span>
                            <span className={`block ${mutedText}`}>{lead.country || 'LATAM'} · {lead.source || 'direct'}</span>
                          </td>
                          <td className="px-5 py-4">
                            {canEditStage ? (
                              <select
                                aria-label={`Etapa de ${lead.company_name}`}
                                value={lead.stage || 'new'}
                                onChange={(e) => handleUpdateLead(lead.id, { stage: e.target.value })}
                                className={inputCls}
                              >
                                {LEAD_STAGES.map((st) => (
                                  <option key={st.id} value={st.id}>{st.label}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase">
                                {stageLabel}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            {canManageMarketing ? (
                              <select
                                aria-label={`KAM de ${lead.company_name}`}
                                value={lead.assigned_kam_id || ''}
                                onChange={(e) => handleUpdateLead(lead.id, { assigned_kam_id: e.target.value || null })}
                                className={inputCls}
                              >
                                <option value="">Sin asignar</option>
                                {kamAssignees.map((k) => (
                                  <option key={k.id} value={k.id}>{k.nombre || k.email}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs font-semibold">{kamName}</span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            {isKam ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  aria-label={`Notas de ${lead.company_name}`}
                                  value={leadNoteDrafts[lead.id] ?? lead.notes ?? ''}
                                  onChange={(e) =>
                                    setLeadNoteDrafts((d) => ({ ...d, [lead.id]: e.target.value }))
                                  }
                                  className={inputCls}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateLead(lead.id, {
                                      notes: leadNoteDrafts[lead.id] ?? lead.notes ?? '',
                                    })
                                  }
                                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase cursor-pointer"
                                >
                                  Guardar
                                </button>
                              </div>
                            ) : (
                              <span className={`text-xs ${mutedText}`}>{lead.notes || '—'}</span>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 5: EMAIL B2B, PLAYBOOKS Y SEO                                       */}
      {/* (Mantiene clase `hidden` cuando inactivo para compatibilidad con suite) */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <div role="tabpanel" className={activeTab === 'gtm' ? 'space-y-8' : 'hidden'}>
        {/* Playbooks GTM (visible para todos los roles con marketing:view_assigned) */}
        <section className={`rounded-3xl border p-6 md:p-8 space-y-6 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black uppercase tracking-tight">Playbooks GTM y Guiones Comerciales</h3>
              <p className={`text-xs ${mutedText}`}>
                Argumentarios listos para prospección B2B de RR. HH. y seguimiento de cuentas.
              </p>
            </div>
            {loadingPlaybooks && <CircleNotch size={18} className="animate-spin text-indigo-400" />}
          </div>

          {canManageMarketing && (
            <form onSubmit={handleCreatePlaybook} className={`rounded-2xl border p-5 space-y-4 ${subCardSurface}`}>
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Nuevo Playbook</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  aria-label="Título del playbook"
                  value={playbookForm.title}
                  onChange={(e) => setPlaybookForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Título del playbook"
                  className={inputCls}
                />
                <input
                  type="text"
                  aria-label="Segmento del playbook"
                  value={playbookForm.segment}
                  onChange={(e) => setPlaybookForm((f) => ({ ...f, segment: e.target.value }))}
                  placeholder="Segmento"
                  className={inputCls}
                />
                <input
                  type="text"
                  aria-label="Canal del playbook"
                  value={playbookForm.channel}
                  onChange={(e) => setPlaybookForm((f) => ({ ...f, channel: e.target.value }))}
                  placeholder="Canal"
                  className={inputCls}
                />
              </div>
              <textarea
                rows={3}
                aria-label="Guion del playbook"
                value={playbookForm.script_body}
                onChange={(e) => setPlaybookForm((f) => ({ ...f, script_body: e.target.value }))}
                placeholder="Guion o secuencia recomendada..."
                className={inputCls}
              />
              <button
                type="submit"
                disabled={savingPlaybook}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {savingPlaybook && <CircleNotch size={14} className="animate-spin" />}
                Crear Playbook
              </button>
            </form>
          )}

          {playbooks.length === 0 && !loadingPlaybooks ? (
            <p className={`text-xs ${mutedText}`}>No hay playbooks GTM publicados todavía.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {playbooks.map((pb) => (
                <div key={pb.id} className={`rounded-2xl border p-5 space-y-3 ${subCardSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-[10px] font-black uppercase">
                      {pb.segment || 'B2B'}
                    </span>
                    <span className={`text-[10px] font-bold uppercase ${mutedText}`}>{pb.channel || 'Multicanal'}</span>
                  </div>
                  <h4 className="font-bold text-sm">{pb.title}</h4>
                  <p className={`text-xs whitespace-pre-line ${mutedText}`}>{pb.script_body || pb.body}</p>
                  <button
                    type="button"
                    onClick={() => handleCopyPlaybook(pb)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-[11px] font-bold hover:border-teal-400 hover:text-teal-300 transition-colors cursor-pointer"
                  >
                    <Copy size={13} /> Copiar guion
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Campañas de Email Comercial B2B (solo marketing:manage) */}
        {canManageMarketing && (
          <section className={`rounded-3xl border p-6 md:p-8 space-y-6 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <PaperPlaneTilt size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight">Campañas de Email Comercial B2B</h3>
                  <p className={`text-xs ${mutedText}`}>
                    Remitente dedicado <code className="text-cyan-300">MARKETING_FROM_EMAIL</code> con protección automática de opt-out.
                  </p>
                </div>
              </div>
              {loadingEmailCampaigns && <CircleNotch size={18} className="animate-spin text-indigo-400" />}
            </div>

            <form onSubmit={handleCreateEmailCampaign} className={`rounded-2xl border p-5 space-y-4 ${subCardSurface}`}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Nombre de campaña</span>
                  <input
                    type="text"
                    aria-label="Nombre campaña email"
                    value={emailCampaignForm.name}
                    onChange={(e) => setEmailCampaignForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Secuencia Q4 Directores HR"
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Asunto</span>
                  <input
                    type="text"
                    aria-label="Asunto campaña email"
                    value={emailCampaignForm.subject}
                    onChange={(e) => setEmailCampaignForm((f) => ({ ...f, subject: e.target.value }))}
                    placeholder="Transición laboral humana y medible para tu equipo"
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Idioma</span>
                  <select
                    aria-label="Idioma campaña email"
                    value={emailCampaignForm.locale}
                    onChange={(e) => setEmailCampaignForm((f) => ({ ...f, locale: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="es">Español neutro (es)</option>
                    <option value="en">English (en)</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Cuerpo del correo (Markdown)</span>
                <textarea
                  rows={3}
                  aria-label="Cuerpo campaña email"
                  value={emailCampaignForm.body_markdown}
                  onChange={(e) => setEmailCampaignForm((f) => ({ ...f, body_markdown: e.target.value }))}
                  placeholder="Hola, conoce cómo ELVIA acompaña la transición de tu talento..."
                  className={inputCls}
                />
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Texto CTA</span>
                  <input
                    type="text"
                    value={emailCampaignForm.cta_label}
                    onChange={(e) => setEmailCampaignForm((f) => ({ ...f, cta_label: e.target.value }))}
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>URL CTA</span>
                  <input
                    type="url"
                    value={emailCampaignForm.cta_url}
                    onChange={(e) => setEmailCampaignForm((f) => ({ ...f, cta_url: e.target.value }))}
                    className={inputCls}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Etapas objetivo:</span>
                {LEAD_STAGES.filter((s) => s.id !== 'lost').map((st) => {
                  const checked = emailCampaignForm.target_stages.includes(st.id)
                  return (
                    <label key={st.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEmailCampaignForm((f) => ({
                            ...f,
                            target_stages: checked
                              ? f.target_stages.filter((x) => x !== st.id)
                              : [...f.target_stages, st.id],
                          }))
                        }
                      />
                      {st.label}
                    </label>
                  )
                })}
              </div>

              <button
                type="submit"
                disabled={savingEmailCampaign}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {savingEmailCampaign && <CircleNotch size={14} className="animate-spin" />}
                Crear borrador de campaña
              </button>
            </form>

            {/* Email Campaigns List */}
            <div className="space-y-3">
              {emailCampaigns.map((camp) => (
                <div key={camp.id} className={`rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${subCardSurface}`}>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase">
                        {camp.status || 'draft'}
                      </span>
                      <span className={`text-[10px] uppercase font-bold ${mutedText}`}>
                        {camp.locale || 'es'}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm">{camp.name}</h4>
                    <p className={`text-xs ${mutedText}`}>{camp.subject}</p>
                  </div>

                  {camp.status !== 'sent' && (
                    <div className="flex items-center gap-2">
                      {confirmSendId === camp.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSendEmailCampaign(camp.id)}
                            disabled={sendingCampaignId === camp.id}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase cursor-pointer disabled:opacity-50"
                          >
                            {sendingCampaignId === camp.id && <CircleNotch size={14} className="animate-spin" />}
                            Confirmar envío B2B
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmSendId(null)}
                            className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmSendId(camp.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase cursor-pointer"
                        >
                          <PaperPlaneTilt size={14} /> Enviar campaña B2B
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Apariencia y Enfoque de Landing Pública (visible a todos en GTM; guardado habilitado para marketing:manage) */}
        <section>
          <form
            onSubmit={handleSaveLandingExperience}
            className={`rounded-3xl p-6 md:p-8 border space-y-6 ${cardSurface}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <Sparkle size={24} weight="duotone" />
                </div>
                <div>
                  <h3 className="font-black text-base uppercase tracking-tight">
                    Apariencia y Enfoque de Landing Pública
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    Gobernanza en vivo de edición visual luminosa y narrativa principal del hero en elvia.lat.
                  </p>
                </div>
              </div>
              {savingExperience && <CircleNotch size={20} className="animate-spin text-indigo-500" />}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 1. Edición Visual Luminosa */}
              <div className="space-y-3">
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                  1. Edición Visual Luminosa
                </p>
                <div className="space-y-2.5">
                  {[
                    {
                      value: 'editorial',
                      title: 'Luz Cálida Editorial (Predeterminada)',
                      desc: 'Marfil luminoso (#FAF9F6), estilo editorial humano y sereno.',
                    },
                    {
                      value: 'executive',
                      title: 'Claridad Ejecutiva B2B',
                      desc: 'Bruma clara (#F4F8FB) con anclas en Azul Profundo ELVIA (#0B1F36).',
                    },
                  ].map((opt) => {
                    const checked = landingExperience.landing_edition === opt.value
                    return (
                      <label
                        key={opt.value}
                        className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                          checked
                            ? 'border-indigo-500 bg-indigo-500/10'
                            : isLight
                              ? 'border-slate-200 bg-slate-50 hover:border-slate-300'
                              : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="landing_edition"
                          value={opt.value}
                          checked={checked}
                          onChange={() =>
                            setLandingExperience((prev) => ({ ...prev, landing_edition: opt.value }))
                          }
                          className="mt-1 accent-indigo-600"
                        />
                        <div className="space-y-0.5">
                          <span className="block text-xs font-black">{opt.title}</span>
                          <span className={`block text-[11px] leading-relaxed ${mutedText}`}>{opt.desc}</span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* 2. Enfoque Narrativo del Hero */}
              <div className="space-y-3">
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                  2. Enfoque Narrativo del Hero
                </p>
                <div className="space-y-2.5">
                  {[
                    {
                      value: 'hr_corporate',
                      title: 'Outplacement Corporativo (RR. HH. / CHRO)',
                      desc: 'Prioriza reputación empleadora, cuidado humano y tablero anonimizado.',
                    },
                    {
                      value: 'exec_transition',
                      title: 'Empleabilidad Institucional y Transición',
                      desc: 'Prioriza ruta de autoconocimiento, recolocación y centros de carrera.',
                    },
                  ].map((opt) => {
                    const checked = landingExperience.landing_focus === opt.value
                    return (
                      <label
                        key={opt.value}
                        className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                          checked
                            ? 'border-teal-500 bg-teal-500/10'
                            : isLight
                              ? 'border-slate-200 bg-slate-50 hover:border-slate-300'
                              : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="landing_focus"
                          value={opt.value}
                          checked={checked}
                          onChange={() =>
                            setLandingExperience((prev) => ({ ...prev, landing_focus: opt.value }))
                          }
                          className="mt-1 accent-teal-600"
                        />
                        <div className="space-y-0.5">
                          <span className="block text-xs font-black">{opt.title}</span>
                          <span className={`block text-[11px] leading-relaxed ${mutedText}`}>{opt.desc}</span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`/?preview_edition=${landingExperience.landing_edition}&preview_focus=${landingExperience.landing_focus}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Eye size={16} /> Abrir vista previa
                </a>

                <button
                  type="submit"
                  disabled={!canManageMarketing || savingExperience}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingExperience && <CircleNotch size={16} className="animate-spin" />}
                  Guardar apariencia de Landing
                </button>
              </div>
              {!canManageMarketing && (
                <p className={`text-[11px] font-semibold ${mutedText}`}>
                  Solo roles con permiso de gestión pueden guardar cambios en la landing pública.
                </p>
              )}
            </div>
          </form>
        </section>

        {/* Posicionamiento y SEO Global (solo roles con marketing:manage) */}
        {canManageMarketing && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={handleSaveSeo}
              className={`lg:col-span-2 rounded-3xl p-6 md:p-8 border space-y-6 ${cardSurface}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                    <Globe size={24} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="font-black text-base uppercase tracking-tight">
                      Posicionamiento y SEO Global (elvia.lat)
                    </h3>
                    <p className={`text-xs ${mutedText}`}>
                      Metadatos públicos indexados por buscadores y redes corporativas.
                    </p>
                  </div>
                </div>
                {savingSeo && <CircleNotch size={20} className="animate-spin text-teal-500" />}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className={`block text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                      Título de Página (SEO)
                    </span>
                    <input
                      type="text"
                      value={seoForm.seo_title}
                      onChange={(e) => setSeoForm((f) => ({ ...f, seo_title: e.target.value }))}
                      placeholder="ELVIA | Plataforma de Transición Laboral B2B"
                      className={inputCls}
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className={`block text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                      Meta Descripción Global
                    </span>
                    <textarea
                      rows={4}
                      value={seoForm.seo_meta_description}
                      onChange={(e) => setSeoForm((f) => ({ ...f, seo_meta_description: e.target.value }))}
                      placeholder="Acompañamiento estratégico de outplacement y empleabilidad para empresas en Hispanoamérica."
                      className={`${inputCls} resize-none`}
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={savingSeo}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                  >
                    {savingSeo && <CircleNotch size={16} className="animate-spin" />}
                    Guardar SEO
                  </button>
                </div>

                <div
                  className={`rounded-2xl p-6 border flex flex-col justify-center ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
                  }`}
                >
                  <p className={`text-[10px] font-black uppercase tracking-widest mb-4 ${mutedText}`}>
                    Vista previa en buscadores
                  </p>
                  <p className="text-indigo-400 text-base font-bold truncate">
                    {seoForm.seo_title || 'ELVIA | Transición Laboral B2B'}
                  </p>
                  <p className="text-emerald-500 text-xs font-semibold truncate mt-1">
                    https://elvia.lat
                  </p>
                  <p className={`text-xs line-clamp-3 leading-relaxed mt-2 ${mutedText}`}>
                    {seoForm.seo_meta_description ||
                      'Plataforma B2B de outplacement y mentoría estratégica asistida por IA para Hispanoamérica.'}
                  </p>
                </div>
              </div>
            </form>

            <div className={`rounded-3xl p-6 md:p-8 border flex flex-col justify-between space-y-6 ${cardSurface}`}>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <RocketLaunch size={24} weight="duotone" />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase tracking-wider">
                      <Sparkle size={12} weight="fill" /> Fase 5 Activa
                    </span>
                    <h3 className="font-black text-base uppercase tracking-tight mt-1">
                      ELVIA Marketing &amp; GTM Studio
                    </h3>
                  </div>
                </div>
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  Suite operativa para producción editorial con fuentes verificadas, calendario social IA, CRM B2B y campañas vía Resend.
                </p>
              </div>
              <div className={`rounded-2xl border p-4 text-xs space-y-2 ${subCardSurface}`}>
                <p className="font-bold text-indigo-400 uppercase tracking-wider text-[10px]">
                  Capacidades operativas
                </p>
                <ul className={`space-y-1.5 ${mutedText}`}>
                  <li>• Publicación directa en Biblioteca e Infografías</li>
                  <li>• Pipeline comercial B2B con asignación KAM</li>
                  <li>• Analítica web sin cookies ni PII</li>
                </ul>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

export default MarketingTab
