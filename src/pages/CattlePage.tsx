import {
  AlertCircle,
  ArrowRight,
  ChevronRight,
  Download,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import type { Cow } from '../types'
import { CowGlyph } from '../components/CowGlyph'

export function CattlePage({
  cattle,
  search,
  onSearch,
  onSelect,
  onAdd,
  canAdd,
}: {
  cattle: Cow[]
  search: string
  onSearch: (value: string) => void
  onSelect: (id: string) => void
  onAdd: () => void
  canAdd: boolean
}) {
  return (
    <>
      <section className="card content-card">
        <div className="toolbar">
          <label className="search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Search by name or tag…"
            />
          </label>
          <button className="button button-quiet filter-button">
            <SlidersHorizontal size={15} /> Filters
          </button>
          <button className="button button-quiet filter-button">
            <Download size={15} /> Export
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>CATTLE</th>
                <th>BREED</th>
                <th>AGE</th>
                <th>COLLAR</th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cattle.map((item, index) => (
                <tr key={item.id} onClick={() => onSelect(item.id)}>
                  <td>
                    <div className="table-cow">
                      <div className={`cow-avatar cow-avatar-${(index % 3) + 1}`}>
                        <CowGlyph />
                      </div>
                      <span>
                        <strong>{item.name}</strong>
                        <small>{item.tag}</small>
                      </span>
                    </div>
                  </td>
                  <td>{item.breed}</td>
                  <td>{item.age}</td>
                  <td>{item.collar}</td>
                  <td>
                    <span className={`status-chip status-${item.status.toLowerCase()}`}>
                      <i />
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {cattle.length === 0 && (
            <div className="empty-state">
              <Search size={22} />
              <strong>No cattle found</strong>
              <span>Try a different name or tag.</span>
            </div>
          )}
        </div>
        <div className="table-foot">
          Showing <strong>{cattle.length}</strong> cattle <span>·</span> farm records
        </div>
      </section>
      <div className="info-callout">
        <AlertCircle size={16} />
        <span>
          Records are stored in Firestore. Access follows your farm membership and assigned cattle.
        </span>
        {canAdd && (
          <button onClick={onAdd}>
            Add a record <ArrowRight size={14} />
          </button>
        )}
      </div>
    </>
  )
}
