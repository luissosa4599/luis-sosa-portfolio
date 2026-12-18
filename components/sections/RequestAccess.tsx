"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Lock, X } from "lucide-react"
import { contact } from "@/lib/data/contact"

/**
 * "Pedir acceso al código" de un proyecto con repo privado: botón + <dialog> modal con un
 * formulario que llega por correo vía Web3Forms (sin servidor propio).
 * - Web3Forms solo acepta envíos desde el navegador (desde un servidor pide el plan Pro).
 * - La clave es pública por diseño: solo sirve para mandar correos a la cuenta que la creó.
 * - Antispam: casilla `botcheck` oculta; si un bot la marca, Web3Forms descarta el envío.
 * - Mientras está abierto: la página no se desplaza (overflow en <html>) y Lenis ignora la
 *   rueda sobre el diálogo (`data-lenis-prevent`).
 * - Sin animación: es un formulario (se lee, no cuenta la historia).
 */

export interface RequestAccessLabels {
  trigger: string
  title: string
  intro: string
  name: string
  email: string
  company: string
  github: string
  githubHint: string
  message: string
  optional: string
  send: string
  sending: string
  close: string
  sentTitle: string
  sentBody: string
  error: string
}

type Estado = "idle" | "sending" | "sent" | "error"

// El `!` es necesario: `* { border-color }` de globals.css va fuera de @layer y le gana a
// cualquier utilidad border-<color>. Sin él, el borde quedaba en 1.2:1 contra el diálogo.
const inputClass =
  "w-full rounded-2xl border border-muted-2/70! bg-surface px-4 py-2.5 text-body text-foreground " +
  "placeholder:text-muted-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"

export function RequestAccess({ project, labels }: { project: string; labels: RequestAccessLabels }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [estado, setEstado] = useState<Estado>("idle")
  const id = useId()

  function abrir() {
    setEstado("idle")
    dialogRef.current?.showModal()
    document.documentElement.style.overflow = "hidden"
  }

  function cerrar() {
    dialogRef.current?.close()
  }

  // Cierre por Esc, por el botón o al enviar: siempre pasa por el evento "close"
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const alCerrar = () => { document.documentElement.style.overflow = "" }
    dialog.addEventListener("close", alCerrar)
    return () => {
      dialog.removeEventListener("close", alCerrar)
      document.documentElement.style.overflow = ""
    }
  }, [])

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // FormData y sin cabeceras propias: es una petición "simple", sin preflight de CORS.
    // Con JSON (Content-Type: application/json) Web3Forms rechaza el preflight con 403.
    const datos = new FormData(e.currentTarget)
    datos.append("access_key", contact.accessRequestKey)
    datos.append("subject", `Solicitud de acceso al código: ${project}`)
    datos.append("from_name", "Portafolio")
    datos.append("project", project)
    setEstado("sending")
    try {
      const res = await fetch("https://api.web3forms.com/submit", { method: "POST", body: datos })
      const json = await res.json()
      setEstado(json.success ? "sent" : "error")
    } catch {
      setEstado("error")
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors"
      >
        <Lock size={14} aria-hidden="true" />
        {labels.trigger}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-titulo`}
        data-lenis-prevent
        onClick={(e) => { if (e.target === e.currentTarget) cerrar() }}
        className="glass-menu m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl p-0 text-foreground backdrop:bg-black/55"
      >
        <div className="relative p-6 sm:p-8">
          <button
            type="button"
            onClick={cerrar}
            aria-label={labels.close}
            className="absolute right-4 top-4 inline-flex size-9 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>

          <h2 id={`${id}-titulo`} className="pr-10 text-2xl font-semibold tracking-tight">
            {estado === "sent" ? labels.sentTitle : labels.title}
          </h2>

          {estado === "sent" ? (
            <div role="status" className="mt-3">
              <p className="text-body text-muted">{labels.sentBody}</p>
              <button
                type="button"
                onClick={cerrar}
                className="mt-6 inline-flex items-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent"
              >
                {labels.close}
              </button>
            </div>
          ) : (
            <form onSubmit={enviar} className="mt-3">
              <p className="text-body text-muted">{labels.intro}</p>

              <div className="mt-6 grid gap-4">
                <Campo id={`${id}-nombre`} label={labels.name}>
                  <input id={`${id}-nombre`} name="name" type="text" required autoComplete="name" className={inputClass} autoFocus />
                </Campo>
                <Campo id={`${id}-correo`} label={labels.email}>
                  <input id={`${id}-correo`} name="email" type="email" required autoComplete="email" className={inputClass} />
                </Campo>
                <Campo id={`${id}-empresa`} label={labels.company} opcional={labels.optional}>
                  <input id={`${id}-empresa`} name="company" type="text" autoComplete="organization" className={inputClass} />
                </Campo>
                <Campo id={`${id}-github`} label={labels.github} opcional={labels.optional} ayuda={labels.githubHint}>
                  <input id={`${id}-github`} name="github" type="text" autoComplete="username" spellCheck={false} aria-describedby={`${id}-github-ayuda`} className={inputClass} />
                </Campo>
                <Campo id={`${id}-mensaje`} label={labels.message} opcional={labels.optional}>
                  <textarea id={`${id}-mensaje`} name="message" rows={3} className={`${inputClass} resize-y`} />
                </Campo>
                {/* Antispam: invisible para personas y lectores de pantalla */}
                <input type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" className="hidden" />
              </div>

              <p role="alert" className="mt-4 min-h-6 text-sm text-foreground">
                {estado === "error" && (
                  <>
                    {labels.error}{" "}
                    <a href={`mailto:${contact.email}`} className="text-accent-fg underline underline-offset-2">
                      {contact.email}
                    </a>
                  </>
                )}
              </p>

              <button
                type="submit"
                disabled={estado === "sending"}
                className="mt-2 inline-flex items-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent disabled:opacity-70"
              >
                {estado === "sending" ? labels.sending : labels.send}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  )
}

function Campo({ id, label, opcional, ayuda, children }: {
  id: string
  label: string
  opcional?: string
  ayuda?: string
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {opcional && <span className="ml-1.5 font-normal text-muted-2">({opcional})</span>}
      </label>
      {children}
      {ayuda && <p id={`${id}-ayuda`} className="text-meta text-muted-2">{ayuda}</p>}
    </div>
  )
}
