import React from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectComplaint, changeComplaintStatus } from '../store/complaintsSlice'

const COMPLAINT_STATUSES = ['new', 'under_review', 'investigating', 'capa_assigned', 'closed']

const statusLabel = (s) =>
  (s || 'new').replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const statusColor = {
  new: '#2563eb',
  under_review: '#7c3aed',
  investigating: '#ca8a04',
  capa_assigned: '#0891b2',
  closed: '#16a34a',
}

const riskColor = {
  low: '#16a34a',
  medium: '#ca8a04',
  high: '#ea580c',
  critical: '#dc2626',
}

export default function ComplaintList() {
  const dispatch = useDispatch()
  const { items, selectedId, status, error } = useSelector((s) => s.complaints)

  return (
    <div style={styles.card}>
      <h3 style={styles.heading}>Complaints ({items.length})</h3>

      {error && <div style={styles.error}>⚠ {error}</div>}
      {status === 'loading' && <div style={styles.info}>Loading complaints…</div>}
      {status === 'processing' && <div style={styles.info}>Running AI analysis…</div>}

      {items.length === 0 && status !== 'loading' && status !== 'processing' && (
        <p style={styles.empty}>No complaints logged yet.</p>
      )}

      <ul style={styles.list}>
        {items.map((c) => {
          const isSelected = c.id === selectedId
          return (
            <li
              key={c.id}
              onClick={(e) => {
                if (e.target.tagName === 'SELECT') return
                dispatch(selectComplaint(c.id))
              }}
              style={{
                ...styles.item,
                background: isSelected ? '#f3eefc' : '#fff',
                borderLeft: `4px solid ${riskColor[c.ai_risk_level] || '#ccc'}`,
              }}
            >
              <div style={styles.itemTitle}>
                <span>{c.complaint_number}</span>
                <span
                  style={{
                    ...styles.statusPill,
                    background: statusColor[c.status] || '#999',
                  }}
                >
                  {statusLabel(c.status)}
                </span>
              </div>
              <div style={styles.itemSub}>{c.product_name || 'Pending extraction…'}</div>

              <div style={styles.itemMeta}>
                {c.ai_risk_level && (
                  <span style={{ color: riskColor[c.ai_risk_level], fontWeight: 600 }}>
                    {c.ai_risk_level.toUpperCase()}
                  </span>
                )}
                {c.is_possible_duplicate && <span style={styles.dupBadge}>Possible duplicate</span>}
              </div>

              <label style={styles.statusField}>
                Status
                <select
                  value={c.status || 'new'}
                  style={styles.statusSelect}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    dispatch(
                      changeComplaintStatus({ complaintId: c.id, status: e.target.value })
                    )
                  }
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>{statusLabel(s)}</option>
                  ))}
                </select>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const styles = {
  card: { background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  heading: { margin: '0 0 12px', fontSize: 16, fontWeight: 600 },
  error: {
    background: '#fee2e2',
    color: '#991b1b',
    padding: '8px 10px',
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 12,
  },
  info: {
    background: '#eff6ff',
    color: '#1d4ed8',
    padding: '8px 10px',
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 12,
  },
  empty: { fontSize: 13, color: '#888' },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 },
  item: {
    padding: 10,
    borderRadius: 8,
    cursor: 'pointer',
    border: '1px solid #eee',
    userSelect: 'none',
  },
  itemTitle: {
    fontWeight: 600,
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  itemSub: { fontSize: 12, color: '#666', margin: '2px 0' },
  itemMeta: { display: 'flex', gap: 8, fontSize: 11, marginBottom: 8 },
  dupBadge: { background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 4 },
  statusPill: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 999,
    textTransform: 'capitalize',
    letterSpacing: 0.2,
  },
  statusField: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 11,
    fontWeight: 600,
    color: '#374151',
  },
  statusSelect: {
    flex: 1,
    padding: '5px 8px',
    border: '1px solid #d1d5db',
    borderRadius: 6,
    fontSize: 12,
    background: '#fff',
  },
}
