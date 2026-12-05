import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { apiFetch } from '../hooks/useApi'
import { useSeitentitel } from '../store/seitentitel'
import { useSeo } from '../lib/seo'

/* ── Markdown, so weit die Rechtstexte es brauchen ───────────────────────
   Die Texte kommen aus rechtstexte/*.md und standen bisher roh auf der
   Seite: „## Angaben gemäß § 5 DDG", „**Vertreten durch:**", Tabellen als
   Zeilen voller senkrechter Striche. Hier wird genau das umgesetzt, was in
   den Dateien vorkommt — Überschriften, Fett, Links, Listen, Tabellen und
   Zeilenumbrüche innerhalb eines Absatzes. Mehr nicht; eine Bibliothek
   dafür wäre mehr Gewicht als Nutzen. */
function Zeile({ text }) {
  // **fett**, [Text](https://…), `code` — in dieser Reihenfolge erkannt.
  const teile = []
  const muster = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:[^)\s]+|mailto:[^)\s]+)\)|`([^`]+)`/g
  let rest = 0
  let m
  while ((m = muster.exec(text))) {
    if (m.index > rest) teile.push(text.slice(rest, m.index))
    if (m[1]) teile.push(<strong key={m.index} className="font-medium text-black">{m[1]}</strong>)
    else if (m[2]) teile.push(<a key={m.index} href={m[3]} className="underline underline-offset-2 text-black" rel="noopener noreferrer" target={m[3].startsWith('http') ? '_blank' : undefined}>{m[2]}</a>)
    else teile.push(m[4])
    rest = m.index + m[0].length
  }
  if (rest < text.length) teile.push(text.slice(rest))
  return teile
}

function Block({ text }) {
  const zeilen = text.split('\n')
  const erste = zeilen[0]
  const ueber = erste.match(/^(#{1,4})\s+(.*)$/)
  if (ueber && zeilen.length === 1) {
    const stufe = ueber[1].length
    return stufe <= 2
      ? <h2 className="satz-titel text-[18px] !font-normal text-black mt-8 first:mt-0"><Zeile text={ueber[2]} /></h2>
      : <h3 className="satz-titel text-[15px] !font-normal text-black mt-5"><Zeile text={ueber[2]} /></h3>
  }
  if (zeilen.every(z => z.trim().startsWith('|'))) {
    const reihen = zeilen
      .filter(z => !/^\s*\|[\s:|-]+\|\s*$/.test(z))
      .map(z => z.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
    const [kopf, ...rumpf] = reihen
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] text-black/70 border-collapse">
          <thead>
            <tr>{kopf.map((c, i) => <th key={i} className="text-left font-medium text-black py-2 pr-4 border-b border-black/10 align-top"><Zeile text={c} /></th>)}</tr>
          </thead>
          <tbody>
            {rumpf.map((r, i) => (
              <tr key={i}>{r.map((c, j) => <td key={j} className="py-2 pr-4 border-b border-black/5 align-top"><Zeile text={c} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if (/^\s*([-*]|\d+\.)\s/.test(erste)) {
    // Ein Punkt beginnt mit „- " oder „1. "; eingerückte Folgezeilen gehören
    // zum vorigen Punkt.
    const punkte = []
    for (const z of zeilen) {
      const neu = z.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/)
      if (neu) punkte.push(neu[1])
      else if (punkte.length) punkte[punkte.length - 1] += ' ' + z.trim()
    }
    const Liste = /^\s*\d+\./.test(erste) ? 'ol' : 'ul'
    return (
      <Liste className={`text-[13px] text-black/60 leading-relaxed pl-5 space-y-1 ${Liste === 'ol' ? 'list-decimal' : 'list-disc'}`}>
        {punkte.map((t, i) => <li key={i}><Zeile text={t} /></li>)}
      </Liste>
    )
  }
  // Überschrift mit Text direkt darunter (ohne Leerzeile)
  if (ueber) {
    return (
      <>
        <Block text={erste} />
        <Block text={zeilen.slice(1).join('\n')} />
      </>
    )
  }
  return (
    <p className="text-[13px] text-black/60 leading-relaxed">
      {zeilen.map((z, i) => (
        <span key={i}>{i > 0 && <br />}<Zeile text={z} /></span>
      ))}
    </p>
  )
}

const TITLES = {
  datenschutz: 'Datenschutzrichtlinie',
  agb:         'Allgemeine Geschäftsbedingungen',
  impressum:   'Impressum',
}

export default function LegalDoc() {
  const { type }  = useParams()
  const [doc,     setDoc]     = useState(null)
  const [loading, setLoading] = useState(true)

  const title = TITLES[type] || type
  // Die Überschrift steht in der oberen Leiste, zusammen mit dem Zurück-Pfeil.
  useSeitentitel(title)
  // Und noch einmal für Reiter und Suchergebnis: Ohne das hießen alle drei
  // Rechtstexte gleich, und eine Suchmaschine bekäme dreimal denselben Namen.
  useSeo({ titel: title, pfad: `/legal/${type}` })

  useEffect(() => {
    setLoading(true)
    apiFetch(`/api/legal/${type}`)
      .then(data => setDoc(data))
      .catch(() => setDoc(null))
      .finally(() => setLoading(false))
  }, [type])

  return (
    <div className="flex flex-col min-h-full bg-white">

      <div className="flex-1 px-5 py-5">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 rounded-full border-2 border-black/10 border-t-black animate-spin" />
          </div>
        ) : !doc?.content ? (
          <div className="text-center py-20">
            <FileText size={36} className="text-black/10 mx-auto mb-3" />
            <p className="text-sm font-semibold text-black">Noch nicht verfügbar</p>
            <p className="text-[11px] text-black/35 mt-1">Dieses Dokument wird in Kürze bereitgestellt.</p>
          </div>
        ) : (
          <>
            {/* Nur, wenn das Dokument anders heißt als die Seite — sonst stünde
                dieselbe Überschrift zweimal untereinander, einmal in der Leiste
                und einmal hier. */}
            {doc.title && doc.title.trim().toLowerCase() !== title.trim().toLowerCase() && (
              <h1 className="text-xl font-bold text-black leading-tight mb-4">{doc.title}</h1>
            )}
            <div className="space-y-3 max-w-3xl">
              {doc.content.split(/\n\s*\n/).map(b => b.replace(/^\n+|\s+$/g, '')).filter(Boolean).map((b, i) => (
                <Block key={i} text={b} />
              ))}
            </div>
            {doc.updated_at && (
              <p className="text-[9px] text-black/35 uppercase tracking-widest mt-8 pb-4 border-t border-black/5 pt-4">
                Zuletzt aktualisiert: {new Date(doc.updated_at).toLocaleDateString('de-DE')}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
