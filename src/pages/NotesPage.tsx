import { CalendarDays, Plus, ShieldCheck } from 'lucide-react'
import type { Role } from '../types'
import type { CloudNote } from '../lib/api'

export function NotesPage({
  role,
  notes,
  onAdd,
  canAdd,
}: {
  role: Role
  notes: (CloudNote & { date: string })[]
  onAdd: () => void
  canAdd: boolean
}) {
  return (
    <>
      <div className="info-callout">
        <ShieldCheck size={16} />
        <span>
          Notes are stored in Firestore. Access follows your farm membership and assigned cattle.
        </span>
      </div>
      <div className="notes-header">
        <div>
          <span className="section-kicker">OBSERVATION HISTORY</span>
          <h2>{notes.length} veterinary notes</h2>
        </div>
        {canAdd && (role === 'Veterinarian' || role === 'Admin') && (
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
            </footer>
          </article>
        ))}
      </div>
    </>
  )
}
