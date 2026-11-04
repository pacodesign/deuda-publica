import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Text, TextField, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { InlineNotice } from '@/components/ui/States'
import { siguienteIdDemo, validarAlta, type EntradaCredito } from '@/data/simulacion/contrato'
import { cargarEscenario, datosAltaDemo, ID_ESCENARIO_001, ID_ESCENARIO_002 } from '@/data/simulacion/escenario'
import { TIPOS_FINANCIAMIENTO, type TipoFinanciamientoDemo } from '@/data/simulacion/tipos'
import { AvisoAlmacen, MarcaDemo, hrefExpedienteDemo, useSimulacion } from './comun'

const VACIO = (id: string): EntradaCredito => ({
  id,
  nombre: '',
  acreedor: '',
  tipoFinanciamiento: 'Crédito simple',
  moneda: 'MXN',
  descripcion: '',
  referenciaContractual: '',
  fechaContratacion: '',
  fechaVencimiento: '',
  montoContratado: '',
  fechaPrimeraDisposicion: '',
  tipoTasa: 'variable',
  numeroDisposiciones: '1',
})

/**
 * Alta de un crédito DEMO (IT07). Identificador ficticio DEMO-…; ningún registro SHCP. El crédito queda en
 * «Borrador de configuración» hasta confirmar su contrato DEMO en el expediente.
 */
export default function NuevoCreditoDemo() {
  const navigate = useNavigate()
  const { estado, repo, refrescar } = useSimulacion()
  const [f, setF] = useState<EntradaCredito>(() => VACIO(siguienteIdDemo(estado.idsOcupados)))
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [aviso, setAviso] = useState<string | null>(null)
  const [rellenado, setRellenado] = useState(false)
  const campo = (k: keyof EntradaCredito) => ({
    value: String(f[k] ?? ''),
    onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })),
    errorText: errores[k],
  })

  function crear(ev: React.FormEvent) {
    ev.preventDefault()
    const v = validarAlta(f, estado.idsOcupados)
    if ('errores' in v) {
      setErrores(v.errores)
      setAviso('Revisa los campos marcados.')
      return
    }
    const r = repo.crearCredito(v.credito)
    if (!r.ok) {
      setErrores(r.errores ?? {})
      setAviso(r.motivo)
      return
    }
    refrescar()
    navigate(hrefExpedienteDemo(r.valor.id, 'condiciones'))
  }

  function escenario(cual: '001' | '002') {
    const r = cargarEscenario(repo, cual)
    refrescar()
    if (r.ok) navigate(hrefExpedienteDemo(r.valor))
    else setAviso(r.motivo)
  }

  const fechaProps = { type: 'date', placeholder: 'aaaa-mm-dd' } as const
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <MarcaDemo />
        <Text variant="body-medium" color="on-surface-variant" className="max-w-3xl">
          Crea un financiamiento hipotético para practicar la operación mensual completa dentro de la plataforma. No se solicita ni se usa ningún registro SHCP real: el
          identificador es local y ficticio.
        </Text>
      </div>
      <AvisoAlmacen estado={estado} />
      <Tile
        as="section"
        title="Nuevo crédito DEMO"
        icon="add_card"
        aria-label="Alta de crédito DEMO"
        actions={
          <Button
            variant="tonal"
            size="small"
            icon="auto_fix_high"
            onClick={() => {
              setF(datosAltaDemo(siguienteIdDemo(estado.idsOcupados)))
              setErrores({})
              setAviso(null)
              setRellenado(true)
            }}
          >
            Rellenar con datos demo
          </Button>
        }
      >
        {rellenado && (
          <InlineNotice tone="info">
            Formulario rellenado con datos DEMO hipotéticos (escenario de referencia). Revísalos y pulsa «Crear crédito DEMO»; nada se guarda hasta entonces.
          </InlineNotice>
        )}
        <form className="flex flex-col gap-6" onSubmit={crear} noValidate>
          <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">Identificación</legend>
            <TextField label="Identificador local" required supportingText="Ficticio: empieza con DEMO-." {...campo('id')} />
            <TextField label="Nombre del financiamiento" required {...campo('nombre')} />
            <TextField label="Acreedor" required supportingText="Nombre hipotético (p. ej. Banco Ejemplo)." {...campo('acreedor')} />
            <Select label="Tipo de financiamiento" value={f.tipoFinanciamiento} onChange={(e) => setF((x) => ({ ...x, tipoFinanciamiento: e.target.value as TipoFinanciamientoDemo }))}>
              {TIPOS_FINANCIAMIENTO.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
            <Select label="Moneda" value={f.moneda} onChange={(e) => setF((x) => ({ ...x, moneda: e.target.value }))}>
              <option value="MXN">MXN · peso mexicano</option>
            </Select>
            <TextField label="Referencia contractual simulada" supportingText="Opcional; se mostrará como simulada." {...campo('referenciaContractual')} />
            <TextField label="Descripción" multiline rows={2} className="md:col-span-2" {...campo('descripcion')} />
          </fieldset>
          <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">Contratación</legend>
            <TextField label="Fecha de contratación" required {...fechaProps} {...campo('fechaContratacion')} />
            <TextField label="Fecha de vencimiento" required {...fechaProps} {...campo('fechaVencimiento')} />
            <TextField label="Monto contratado (MXN)" required inputMode="decimal" supportingText="Positivo, máximo dos decimales; no se redondea." {...campo('montoContratado')} />
            <TextField label="Fecha de primera disposición" required {...fechaProps} {...campo('fechaPrimeraDisposicion')} />
          </fieldset>
          <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <legend className="mb-2 text-sm font-medium">Clasificación</legend>
            <Select label="Tipo de tasa" value={f.tipoTasa} onChange={(e) => setF((x) => ({ ...x, tipoTasa: e.target.value as 'variable' | 'fija' }))}>
              <option value="variable">Variable (TIIE + sobretasa)</option>
              <option value="fija">Fija</option>
            </Select>
            <Select label="Periodicidad de pago" value="mensual" onChange={() => undefined}>
              <option value="mensual">Mensual</option>
            </Select>
            <TextField label="Número de disposiciones" type="number" min={1} max={10} required {...campo('numeroDisposiciones')} />
          </fieldset>
          {aviso && (
            <Text variant="body-small" role="status" className="text-error">
              {aviso}
            </Text>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="filled" icon="add" disabled={!!estado.bloqueado}>
              Crear crédito DEMO
            </Button>
            <Text variant="body-small" color="on-surface-variant">
              Estado inicial: «Borrador de configuración». Se guarda solo en este navegador.
            </Text>
          </div>
        </form>
      </Tile>
      <Tile as="section" variant="tonal" title="Escenarios de referencia" icon="playlist_add" subtitle="Cargan solo datos de entrada (contrato, calendario y TIIE ficticias); los importes los calcula el motor al operar cada mes.">
        <div className="flex flex-wrap gap-3">
          <Button variant="outlined" icon="upload" onClick={() => escenario('001')} disabled={estado.idsOcupados.has(ID_ESCENARIO_001) || !!estado.bloqueado}>
            Cargar escenario {ID_ESCENARIO_001}
          </Button>
          <Button variant="outlined" icon="upload" onClick={() => escenario('002')} disabled={estado.idsOcupados.has(ID_ESCENARIO_002) || !!estado.bloqueado}>
            Cargar escenario {ID_ESCENARIO_002} (dos disposiciones)
          </Button>
        </div>
        {(estado.idsOcupados.has(ID_ESCENARIO_001) || estado.idsOcupados.has(ID_ESCENARIO_002)) && (
          <InlineNotice tone="info">Un escenario ya cargado no se vuelve a crear: los identificadores locales no se reutilizan.</InlineNotice>
        )}
      </Tile>
    </div>
  )
}
