import { FileText, HeartPulse, X } from 'lucide-react'
import type { Cow } from '../types'

export function RecordDialog({
  type,
  value,
  onValue,
  onClose,
  onCow,
  onNote,
  cattle,
  selectedCow,
  onSelectCow,
}: {
  type: 'cow' | 'notes'
  value: string
  onValue: (value: string) => void
  onClose: () => void
  onCow: () => void
  onNote: () => void
  cattle: Cow[]
  selectedCow: string
  onSelectCow: (id: string) => void
}) {
  const submit = type === 'cow' ? onCow : onNote
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-top">
          <div className="modal-icon">
            {type === 'cow' ? <HeartPulse size={19} /> : <FileText size={19} />}
          </div>
          <button className="icon-btn" aria-label="Close dialog" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <h2 id="modal-title">{type === 'cow' ? 'Add cattle record' : 'Add veterinary note'}</h2>
        <p>
          {type === 'cow'
            ? 'Register a cattle record for this farm.'
            : 'Notes are saved to this farm.'}
        </p>
        {type === 'notes' && (
          <label className="field-label">
            Cattle
            <select value={selectedCow} onChange={(event) => onSelectCow(event.target.value)}>
              {cattle.map((cow) => (
                <option key={cow.id} value={cow.id}>
                  {cow.name} · {cow.tag}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field-label">
          {type === 'cow' ? 'Cattle name' : 'Observation'}
          <input
            autoFocus
            value={value}
            onChange={(event) => onValue(event.target.value)}
            placeholder={type === 'cow' ? 'e.g. Buttercup' : 'Enter a brief observation'}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit()
            }}
          />
        </label>
        <div className="modal-actions">
          <button className="button button-quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button button-primary" onClick={submit}>
            {type === 'cow' ? 'Add record' : 'Save note'}
          </button>
        </div>
      </section>
    </div>
  )
}
