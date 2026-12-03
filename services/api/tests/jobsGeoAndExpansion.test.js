const {
  detectarGL,
  normalizarUbicacionProvider,
  expandirConsultasCargo,
  esResultadoUSA,
} = require('../src/modules/jobs/jobs.providers');

describe('jobs.providers — geo LATAM y expansión ejecutiva', () => {
  test('normalizarUbicacionProvider evita que "Ciudad de México" sea leído como DE (Delaware)', () => {
    expect(normalizarUbicacionProvider('Ciudad de México, México')).toBe('Mexico City, Mexico');
    expect(normalizarUbicacionProvider('Bogotá, Colombia')).toBe('Bogota, Colombia');
    expect(normalizarUbicacionProvider('México')).toBe('Mexico');
  });

  test('esResultadoUSA detecta "Delaware State" y todos los estados de EE. UU.', () => {
    expect(esResultadoUSA({ location: 'Delaware State' })).toBe(true);
    expect(esResultadoUSA({ location: 'Austin, Texas' })).toBe(true);
    expect(esResultadoUSA({ location: 'Ciudad de México, CDMX' })).toBe(false);
    expect(esResultadoUSA({ location: 'Mexico' })).toBe(false);
  });

  test('expandirConsultasCargo limpia C-Level y traduce Dirección General a cargos reales', () => {
    expect(expandirConsultasCargo('C-Level Dirección General')).toEqual(['Director General', 'Country Manager']);
    expect(expandirConsultasCargo('Dirección Comercial')).toEqual(['Director Comercial', 'Head of Sales']);
  });

  test('detectarGL maneja acentos y países LATAM/US', () => {
    expect(detectarGL('Ciudad de México, México')).toBe('mx');
    expect(detectarGL('Miami, USA')).toBe('us');
  });
});
