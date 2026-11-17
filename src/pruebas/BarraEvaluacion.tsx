/**
 * Barra discreta de evaluación: solo aparece en una pestaña que está en modo de evaluación. Ofrece
 * reiniciar el escenario y terminar/volver al cuestionario (siempre disponible, aunque la tarea no se
 * haya cumplido). No muestra al participante si cumplió: eso lo registra la bitácora para el facilitador.
 */
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Button, Dialog, Icon, Text } from '@ds/index'
import { corridaPorId } from './bitacora'
import { espacioActivo, EVENTO_PRUEBA } from './espacio'
import { evaluarCumplimiento, reiniciar, terminar } from './sesion'
import { tareaPorId } from './tareas'
import styles from './BarraEvaluacion.module.css'

export default function BarraEvaluacion() {
  const esp = espacioActivo()
  const { pathname } = useLocation()
  const tarea = esp ? tareaPorId(esp.tarea) : null
  const [confirmar, setConfirmar] = useState<null | 'reiniciar' | 'terminar'>(null)

  // Cumplimiento automático: tras cada evento del dominio y, por si acaso, cada pocos segundos.
  useEffect(() => {
    if (!esp || !tarea) return
    const evaluar = () => evaluarCumplimiento(tarea, esp.corrida)
    evaluar()
    window.addEventListener(EVENTO_PRUEBA, evaluar)
    const t = window.setInterval(evaluar, 4000)
    return () => {
      window.removeEventListener(EVENTO_PRUEBA, evaluar)
      window.clearInterval(t)
    }
  }, [esp, tarea])

  if (!esp || !tarea || pathname.startsWith('/pruebas')) return null
  const corrida = corridaPorId(esp.corrida)
  if (!corrida?.iniciadaEn || corrida.terminadaEn) return null

  const alReiniciar = () => {
    reiniciar(esp)
    window.location.replace(`${window.location.pathname}#/pruebas/${tarea.id}?reinicio=1&_e=${encodeURIComponent(esp.corrida)}`)
    window.location.reload()
  }
  const alTerminar = () => {
    const url = terminar(tarea, esp, 'retorno-cuestionario')
    if (url) window.location.assign(url)
    else {
      window.location.replace(`${window.location.pathname}#/pruebas/fin?tarea=${tarea.id}`)
      window.location.reload()
    }
  }

  return (
    <>
      <aside className={styles.barra} aria-label="Modo de evaluación">
        <Text variant="label-medium" as="span" className={styles.etiqueta}>
          <Icon name="science" size={18} /> Tarea {tarea.id}
        </Text>
        <Button variant="text" size="small" icon="restart_alt" onClick={() => setConfirmar('reiniciar')}>
          Reiniciar
        </Button>
        <Button variant="filled" size="small" icon="assignment_return" onClick={() => setConfirmar('terminar')}>
          Terminar y volver al cuestionario
        </Button>
      </aside>
      <Dialog
        open={confirmar !== null}
        onClose={() => setConfirmar(null)}
        icon={confirmar === 'reiniciar' ? 'restart_alt' : 'assignment_return'}
        headline={confirmar === 'reiniciar' ? '¿Reiniciar el escenario?' : '¿Terminar esta tarea?'}
        actions={
          <>
            <Button variant="text" onClick={() => setConfirmar(null)}>
              Cancelar
            </Button>
            <Button variant="filled" onClick={confirmar === 'reiniciar' ? alReiniciar : alTerminar}>
              {confirmar === 'reiniciar' ? 'Reiniciar' : 'Terminar y volver'}
            </Button>
          </>
        }
      >
        {confirmar === 'reiniciar'
          ? 'Se descartan los cambios hechos en esta tarea y el escenario vuelve a su estado inicial. Otras tareas no se modifican.'
          : 'Volverás al cuestionario. Puedes terminar aunque no hayas completado la tarea.'}
      </Dialog>
    </>
  )
}
