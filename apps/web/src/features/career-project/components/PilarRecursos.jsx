// features/career-project/components/PilarRecursos.jsx
// Reformulado a Finanzas Personales (Liquidación, P&L personal, Gastos de búsqueda, Runway y Capital Emprendedor).
// Comparte exactamente el mismo motor y formulario que /finanzas para mantener ambos 100% sincronizados.
import EditorDiagnosticoFinanciero from '../../finance/components/EditorDiagnosticoFinanciero'
import { toLegacyRecursos } from '../../finance/calculos'

export default function PilarRecursos({
  data,
  finanzasData,
  onChange,
  onSave,
  justSaved,
  pais,
  saving = false,
  onSubStepChange,
}) {
  const handleChange = (nextFinanzas) => {
    onChange({
      finanzas: nextFinanzas,
      recursos: toLegacyRecursos(nextFinanzas),
    })
  }

  const handleSave = (nextFinanzas) => {
    onSave({
      finanzas: nextFinanzas,
      recursos: toLegacyRecursos(nextFinanzas),
    })
  }

  return (
    <EditorDiagnosticoFinanciero
      value={finanzasData}
      legacyRecursos={data}
      pais={pais}
      onChange={handleChange}
      onSave={handleSave}
      saving={saving}
      justSaved={justSaved}
      mode="autoconocimiento"
      stepped
      onSubStepChange={onSubStepChange}
    />
  )
}
