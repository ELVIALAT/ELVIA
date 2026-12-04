module.exports = function requireKam(req, res) {
  return res.status(403).json({
    code: 'KAM_MANAGED',
    error: 'La operación de licencias corresponde al KAM de ELVIA.',
  })
}
