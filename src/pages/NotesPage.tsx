import { CalendarDays, MoreHorizontal, Plus, ShieldCheck } from 'lucide-react'
import type { Role } from '../types'
import type { DemoNote } from '../store/demoDb'

export function NotesPage({
  role,
  notes,
  onAdd,
  onRemove,
}: {
  role: Role
  notes: DemoNote[]
  onAdd: () => void
  onRemove: (id: string) => void
}) {
  return (
    <>
      <div className="info-callout">
        <ShieldCheck size={16} />
        <span>
          Sample notes are illustrative. Production notes require authenticated access and
          server-side role checks.
        </span>
      </div>
      <div className="notes-header">
        <div>
          <span className="section-kicker">OBSERVATION HISTORY</span>
          <h2>{notes.length} veterinary notes</h2>
        </div>
        {(role === 'Veterinarian' || role === 'Admin') && (
          <button className="button button-primary" onClick={onAdd}>
            <Plus size={15} /> Add note
          </button>
        )}
      </div>
      <div className="note-list">
        {notes.map((note) => (
          <article className="card note-card" key={note.id}>
            <div className="note-date">
              <div className="note-date-icon">
                <CalendarDays size={16} />
              </div>
              <span>{note.date}</span>
              <span className="note-kind">{note.kind}</span>
            </div>
            <h3>{note.cow}</h3>
            <p>{note.text}</p>
            <footer>
              Added by <strong>{note.author}</strong>
              {(role === 'Veterinarian' || role === 'Admin') && (
                <button
                  onClick={() => onRemove(note.id)}
                  aria-label={`Remove demo note for ${note.cow}`}
                >
                  <MoreHorizontal size={18} />
                </button>
              )}
            </footer>
          </article>
        ))}
      </div>
    </>
  )
}
