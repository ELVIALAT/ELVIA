import i18n from '../../i18n'
import { API } from '../company-admin/constants'

export async function programRequest(token,path,body,method) {
  const isEn = i18n?.language?.startsWith('en')
  if (!token) throw new Error(isEn ? 'Sign in to continue.' : 'Inicia sesión para continuar.')
  const res=await fetch(API+'/api/program/'+path,{method:method || (body?'POST':'GET'),
    cache:'no-store',
    headers:{
      Authorization:'Bearer '+token,
      'X-ELVIA-Locale': i18n?.language === 'en' ? 'en' : 'es',
      ...(body && {'Content-Type':'application/json'}),
    }, body:body && JSON.stringify(body)})
  const data=await res.json().catch(()=>null)
  if (!res.ok) throw new Error(typeof data?.error==='string'?data.error:(isEn ? 'Could not complete the request.' : 'No se pudo completar la consulta.'))
  return data
}
