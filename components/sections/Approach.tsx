"use client"

import { FadeIn } from "@/components/primitives/FadeIn"
import { SectionHeading } from "@/components/primitives/SectionHeading"
import { SectionWrapper } from "@/components/layout/SectionWrapper"
import { getApproach } from "@/lib/data/approach"
import { useLanguage } from "@/lib/i18n"

export function Approach() {
  const { language } = useLanguage()
  const approach = getApproach(language)

  return (
    // Sección de lectura, a propósito sin tarjetas ni escena fija: entre Research (la más
    // animada) y Testimonios da un respiro. Cada principio es texto con una línea fina arriba
    // y entra con la escena estándar del sitio (la columna derecha, un paso después).
    <SectionWrapper id="approach" containerSize="md" className="section-scope">
      <SectionHeading title={language === "es" ? "Cómo trabajo" : "How I work"} />

      <ol className="grid md:grid-cols-2 gap-x-12 gap-y-10 md:gap-y-12">
        {approach.map((principle, i) => (
          <FadeIn as="li" key={principle.index} stagger={i % 2} className="border-t border-border pt-6">
            <span className="font-mono text-meta text-accent-fg">{principle.index}</span>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
              {principle.heading}
            </h3>
            <p className="mt-2.5 text-body text-muted max-w-[60ch]">{principle.body}</p>
          </FadeIn>
        ))}
      </ol>
    </SectionWrapper>
  )
}
