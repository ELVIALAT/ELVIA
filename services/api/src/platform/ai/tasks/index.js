// Barrel de todas las tasks de IA, agrupadas por dominio (espejo de modules/).
const cv = require('./cv');
const interview = require('./interview');
const linkedin = require('./linkedin');
const mentor = require('./mentor');
const jobs = require('./jobs');
const entrepreneurship = require('./entrepreneurship');
const competencies = require('./competencies');
const ikigai = require('./ikigai');

module.exports = { ...cv, ...interview, ...linkedin, ...mentor, ...jobs, ...entrepreneurship, ...competencies, ...ikigai };
