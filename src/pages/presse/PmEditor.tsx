import type { ReactNode } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { FontSize, TextStyle } from '@tiptap/extension-text-style'
import { TextAlign } from '@tiptap/extension-text-align'
import type { PmKnoten } from '../../lib/presse/dokument'
import { sichererLink } from '../../lib/sicherheit'

/**
 * Texteditor für Pressemitteilungen (TipTap), sieht aus wie die fertige PDF.
 * Eingeschaltet ist nur, was der PDF-Export auch kann (siehe src/lib/presse/pdfInhalt.ts).
 * Mit `nurLesen` dient er als Lesansicht.
 */
const ERWEITERUNGEN = [
  StarterKit.configure({
    heading: { levels: [2] },
    blockquote: false,
    code: false,
    codeBlock: false,
    strike: false,
    link: { openOnClick: false, defaultProtocol: 'https' },
  }),
  TextStyle,
  FontSize,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
]

const STANDARD = '11pt'
const GROESSEN = [8, 9, 10, 11, 12, 14, 16, 18, 24].map((g) => `${g}pt`)

export function PmEditor({
  inhalt,
  geaendert,
  nurLesen = false,
}: {
  inhalt: PmKnoten
  geaendert?: (dokument: PmKnoten) => void
  nurLesen?: boolean
}) {
  const editor = useEditor({
    extensions: ERWEITERUNGEN,
    content: inhalt, // nur der Startinhalt – danach verwaltet der Editor den Text selbst
    editable: !nurLesen,
    onUpdate: ({ editor: e }) => geaendert?.(e.getJSON() as PmKnoten),
    editorProps: { attributes: { class: 'pm-text', 'aria-label': 'Text der Pressemitteilung', lang: 'de' } },
  })

  if (nurLesen) return <EditorContent editor={editor} />
  return (
    <div className="rounded border border-gray-300">
      <Werkzeugleiste editor={editor} />
      <div className="bg-gray-100 p-2 sm:p-4">
        <EditorContent editor={editor} className="pm-blatt" />
      </div>
    </div>
  )
}

function Knopf({
  titel,
  aktiv,
  gesperrt = false,
  onClick,
  children,
}: {
  titel: string
  aktiv?: boolean
  gesperrt?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={titel}
      aria-label={titel}
      aria-pressed={aktiv}
      disabled={gesperrt}
      onMouseDown={(e) => e.preventDefault()} // Markierung im Text behalten
      onClick={onClick}
      className={`h-9 min-w-9 rounded px-2 text-sm disabled:opacity-30 ${aktiv ? 'bg-schwarz text-white' : 'hover:bg-gray-200'}`}
    >
      {children}
    </button>
  )
}

const Trenner = () => <span className="mx-1 h-6 w-px bg-gray-300" />

/** Ausrichtungen mit Symbol: vier Linien, je [x-Anfang, x-Ende] */
const AUSRICHTUNGEN = [
  {
    wert: 'justify',
    titel: 'Blocksatz (Standard)',
    linien: [
      [1, 15],
      [1, 15],
      [1, 15],
      [1, 15],
    ],
  },
  {
    wert: 'left',
    titel: 'Linksbündig',
    linien: [
      [1, 15],
      [1, 9],
      [1, 13],
      [1, 7],
    ],
  },
  {
    wert: 'center',
    titel: 'Zentriert',
    linien: [
      [1, 15],
      [4, 12],
      [2, 14],
      [5, 11],
    ],
  },
  {
    wert: 'right',
    titel: 'Rechtsbündig',
    linien: [
      [1, 15],
      [7, 15],
      [3, 15],
      [9, 15],
    ],
  },
]

function Werkzeugleiste({ editor }: { editor: Editor }) {
  // Zustand der Knöpfe – wird bei jeder Änderung im Text neu gelesen
  const z = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const ueberschrift = e.isActive('heading')
      const ausrichtung = e.getAttributes(ueberschrift ? 'heading' : 'paragraph').textAlign as string | null
      return {
        ueberschrift,
        fett: e.isActive('bold'),
        kursiv: e.isActive('italic'),
        unterstrichen: e.isActive('underline'),
        link: e.isActive('link'),
        punkte: e.isActive('bulletList'),
        nummern: e.isActive('orderedList'),
        groesse: (e.getAttributes('textStyle').fontSize as string | null) ?? STANDARD,
        ausrichtung: ausrichtung ?? (ueberschrift ? 'left' : 'justify'),
        zurueck: e.can().undo(),
        vor: e.can().redo(),
      }
    },
  })
  const befehl = () => editor.chain().focus()

  function linkSetzen() {
    const alt = (editor.getAttributes('link').href as string | undefined) ?? 'https://'
    const antwort = prompt('Link- oder E-Mail-Adresse (leer = Link entfernen):', alt)
    if (antwort === null) return
    const adresse = antwort.trim()
    if (!adresse || adresse === 'https://') {
      befehl().extendMarkRange('link').unsetLink().run()
      return
    }
    const istMail = /^(mailto:)?[^\s@/:]+@[^\s@/:]+$/.test(adresse)
    const ziel = istMail ? `mailto:${adresse.replace(/^mailto:/, '')}` : sichererLink(adresse)
    if (!ziel) return alert('Links müssen mit https:// oder http:// beginnen (oder eine E-Mail-Adresse sein).')

    if (editor.state.selection.empty && !editor.isActive('link')) {
      // Nichts markiert → Adresse selbst als Text einfügen
      const text = adresse.replace(/^mailto:/, '')
      befehl()
        .insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href: ziel } }] })
        .run()
    } else befehl().extendMarkRange('link').setLink({ href: ziel }).run()
  }

  const auswahl = 'h-9 rounded border border-gray-300 bg-white px-2 text-sm'
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 rounded-t border-b border-gray-300 bg-white p-1.5">
      <Knopf titel="Rückgängig (Strg+Z)" gesperrt={!z.zurueck} onClick={() => befehl().undo().run()}>
        ↶
      </Knopf>
      <Knopf titel="Wiederholen (Strg+Y)" gesperrt={!z.vor} onClick={() => befehl().redo().run()}>
        ↷
      </Knopf>
      <Trenner />
      <select
        aria-label="Format"
        value={z.ueberschrift ? 'ueberschrift' : 'text'}
        onChange={(e) => {
          if (e.target.value === 'ueberschrift') befehl().setHeading({ level: 2 }).run()
          else befehl().setParagraph().run()
        }}
        className={auswahl}
      >
        <option value="text">Standardtext</option>
        <option value="ueberschrift">Zwischenüberschrift</option>
      </select>
      <select
        aria-label="Schriftgröße"
        value={z.groesse}
        onChange={(e) => {
          if (e.target.value === STANDARD) befehl().unsetFontSize().run()
          else befehl().setFontSize(e.target.value).run()
        }}
        className={`${auswahl} ml-1`}
      >
        {/* Eingefügter Text kann andere Größen mitbringen */}
        {!GROESSEN.includes(z.groesse) && <option value={z.groesse}>{z.groesse}</option>}
        {GROESSEN.map((g) => (
          <option key={g} value={g}>
            {g.replace('pt', '')}
          </option>
        ))}
      </select>
      <Trenner />
      <Knopf titel="Fett (Strg+B)" aktiv={z.fett} onClick={() => befehl().toggleBold().run()}>
        <strong>F</strong>
      </Knopf>
      <Knopf titel="Kursiv (Strg+I)" aktiv={z.kursiv} onClick={() => befehl().toggleItalic().run()}>
        <em>K</em>
      </Knopf>
      <Knopf titel="Unterstrichen (Strg+U)" aktiv={z.unterstrichen} onClick={() => befehl().toggleUnderline().run()}>
        <u>U</u>
      </Knopf>
      <Trenner />
      {AUSRICHTUNGEN.map((a) => (
        <Knopf
          key={a.wert}
          titel={a.titel}
          aktiv={z.ausrichtung === a.wert}
          onClick={() => befehl().setTextAlign(a.wert).run()}
        >
          <svg viewBox="0 0 16 16" className="mx-auto h-4 w-4" stroke="currentColor" strokeWidth="1.5">
            {a.linien.map(([von, bis], i) => (
              <line key={i} x1={von} x2={bis} y1={3 + i * 3.3} y2={3 + i * 3.3} />
            ))}
          </svg>
        </Knopf>
      ))}
      <Trenner />
      <Knopf titel="Aufzählung" aktiv={z.punkte} onClick={() => befehl().toggleBulletList().run()}>
        • Liste
      </Knopf>
      <Knopf titel="Nummerierte Liste" aktiv={z.nummern} onClick={() => befehl().toggleOrderedList().run()}>
        1. Liste
      </Knopf>
      <Knopf titel="Link einfügen oder ändern" aktiv={z.link} onClick={linkSetzen}>
        Link
      </Knopf>
      <Knopf titel="Trennlinie einfügen" onClick={() => befehl().setHorizontalRule().run()}>
        —
      </Knopf>
      <Trenner />
      <Knopf
        titel="Formatierung der Markierung entfernen"
        onClick={() => befehl().unsetAllMarks().unsetTextAlign().run()}
      >
        Format löschen
      </Knopf>
    </div>
  )
}
