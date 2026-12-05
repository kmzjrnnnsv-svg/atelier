/**
 * BaldDa — was artisansole.com zeigt, solange der Laden geschlossen ist.
 *
 * Eine Fläche, die Marke, „Coming soon". Nichts, das man anklicken und
 * dabei auf eine halbe Seite stoßen könnte. Unten die drei Rechtstexte:
 * Das Impressum muss auch hier einen Klick entfernt sein.
 *
 * Nicht für Suchmaschinen: `noindex`, damit „Coming soon" nicht als Text
 * des Ladens im Index stehen bleibt, wenn er öffnet.
 *
 * Geschaltet in lib/freigaben.js (LADEN_OFFEN).
 */
import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'

export default function BaldDa() {
  useSeo({
    titel: 'Coming soon',
    beschreibung: 'Rahmengenähte Schuhe, custom made in Almansa. Bald.',
    pfad: '/',
    indexieren: false,
  })

  return (
    // Farben direkt gesetzt: `.haus` setzt seinen hellen Grund außerhalb der
    // Ebenen und schlüge `g-dunkel` sonst.
    <div
      className="haus fixed inset-0 flex flex-col"
      style={{ background: 'var(--grund-dunkel)', color: 'var(--hell)' }}
    >
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <p className="text-[22px] sm:text-[28px] tracking-[0.42em] pl-[0.42em] font-light uppercase">
          Artisan Sole
        </p>
        <p className="t-klein mt-7 tracking-[0.3em] pl-[0.3em] uppercase" style={{ color: 'var(--hell-leise)' }}>
          Coming soon
        </p>
      </main>
      <footer className="pb-8 px-6 flex justify-center gap-6 t-klein" style={{ color: 'var(--hell-leise)' }}>
        <Link to="/legal/impressum" className="hover:text-white no-underline text-inherit">Impressum</Link>
        <Link to="/legal/datenschutz" className="hover:text-white no-underline text-inherit">Datenschutz</Link>
        <Link to="/legal/agb" className="hover:text-white no-underline text-inherit">AGB</Link>
      </footer>
    </div>
  )
}
