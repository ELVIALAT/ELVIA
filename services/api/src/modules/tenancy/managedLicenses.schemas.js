const { z } = require('zod')

const params = z.object({ companyId: z.string().uuid('Identificador de empresa inválido.') })
const assignment = params.extend({ licenseId: z.string().uuid('Identificador de licencia inválido.') })

const person = z.object({
  email: z.string({ error: 'Ingresa un correo electrónico.' }).trim().email('Correo electrónico inválido.').max(254).transform(email => email.toLowerCase()),
  nombre: z.string({ error: 'Ingresa el nombre.' }).trim().min(1, 'El nombre es obligatorio.').max(100),
  apellido: z.string({ error: 'Ingresa el apellido.' }).trim().min(1, 'El apellido es obligatorio.').max(100),
  area: z.string().trim().max(100).optional().default(''),
}).strict()

const proof = z.object({
  token: z.string({ error: 'Falta el enlace de activación.' }).min(1, 'Falta el enlace de activación.').max(200, 'El enlace de activación es demasiado largo.'),
})

const prepareSchema = proof.extend({
  password: z.string({ error: 'Ingresa una contraseña.' })
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(128, 'La contraseña no puede superar los 128 caracteres.'),
}).strict()

const activateSchema = proof.extend({
  preferredLocale: z.enum(['es', 'en'], { error: 'Idioma no soportado.' }).optional(),
}).strict()

module.exports = {
  params,
  assignment,
  person,
  proof,
  prepareSchema,
  activateSchema,
}
