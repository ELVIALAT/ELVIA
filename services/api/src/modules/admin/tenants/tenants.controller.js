// tenants.controller — capa HTTP del sub-módulo tenants (super_admin).
// Traduce DomainError → HTTP y conserva los shapes del routes/admin.js original.

const service = require('./tenants.service')
const { DomainError } = service

function sendError(res, err, fallbackMsg) {
  if (err instanceof DomainError) {
    const body = { error: err.message }
    if (err.code) body.code = err.code
    return res.status(err.status).json(body)
  }
  console.error('[admin/tenants]', fallbackMsg, err?.message || err)
  return res.status(500).json({ error: fallbackMsg })
}

async function listCompanies(req, res) {
  try {
    const companies = await service.listCompanies({
      staffRole: req.staffRole,
      actorId: req.user?.id,
    })
    res.json({ companies })
  } catch (err) {
    sendError(res, err, 'Error listando empresas')
  }
}

async function patchCompany(req, res) {
  try {
    const company = await service.patchCompany(req.params.id, req.body, req.user.id)
    res.json({ company })
  } catch (err) {
    sendError(res, err, 'Error actualizando empresa')
  }
}

async function uploadLogo(req, res) {
  try {
    const which = req.query.which === 'secondary' ? 'secondary' : 'primary'
    const result = await service.uploadLogo(req.params.id, req.file, which, req.user.id)
    res.json({ ok: true, ...result })
  } catch (err) {
    sendError(res, err, 'Error procesando logo')
  }
}

async function checkSlug(req, res) {
  try {
    const result = await service.checkSlug(req.params.slug)
    res.json(result)
  } catch (err) {
    sendError(res, err, 'Error validando disponibilidad del slug')
  }
}

async function createTenant(req, res) {
  try {
    const result = await service.createTenant(req.body, req.user.id)
    res.status(201).json(result)
  } catch (err) {
    sendError(res, err, 'Error creando tenant')
  }
}

async function listHrAdmins(req, res) {
  try {
    const admins = await service.listCompanyHrAdmins(req.params.id)
    res.json({ admins })
  } catch (err) {
    sendError(res, err, 'Error consultando responsables HR')
  }
}

async function addHrAdmin(req, res) {
  try {
    const admin = await service.addCompanyHrAdmin(req.params.id, req.body, req.user.id)
    res.status(201).json({ admin })
  } catch (err) {
    sendError(res, err, 'Error agregando responsable HR')
  }
}

async function patchHrAdmin(req, res) {
  try {
    const admin = await service.toggleCompanyHrAdmin(req.params.id, req.params.adminId, req.body.suspended, req.user.id)
    res.json({ admin })
  } catch (err) {
    sendError(res, err, 'Error actualizando estado del responsable HR')
  }
}

async function deleteHrAdmin(req, res) {
  try {
    const result = await service.removeCompanyHrAdmin(req.params.id, req.params.adminId, req.user.id)
    res.json(result)
  } catch (err) {
    sendError(res, err, 'Error eliminando responsable HR')
  }
}

module.exports = {
  listCompanies,
  patchCompany,
  uploadLogo,
  checkSlug,
  createTenant,
  listHrAdmins,
  addHrAdmin,
  patchHrAdmin,
  deleteHrAdmin,
}
