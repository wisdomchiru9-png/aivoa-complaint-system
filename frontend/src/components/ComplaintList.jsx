import React from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectComplaint } from '../store/complaintsSlice'

const riskColor = {
  low: '#16a34a',
  medium: '#ca8a04',
  high: '#ea580c',
  critical: '#dc2626',
}

export default function ComplaintList() {
  const dispatch = useDispatch()
  const { items, selectedId } = useSelector((s) => s.complaints)

  return (
    <div style={styles.card}>
      <h3 style={styles.heading}>Complaints ({items.length})</h3>
      {items.length === 0 && <p style={styles.empty}>No complaints logged yet.</p>}
      <ul style={styles.list}>
        {items.map((c) => (
          <li
            key={c.id}
            onClick={() => dispatch(selectComplaint(c.id))}
            style={{
              ...styles.item,
              background: c.id === selectedId ? '#f3eefc' : '#fff',
              borderLeft: `4px solid ${riskColor[c.ai_risk_level] || '#ccc'}`,
            }}
          >
            <div style={styles.itemTitle}>{c.complaint_number}</div>
            <div style={styles.itemSub}>{c.product_name || 'Pending extraction…'}</div>
            <div style={styles.itemMeta}>
              {c.ai_risk_level && (
                <span style={{ color: riskColor[c.ai_risk_level], fontWeight: 600 }}>
                  {c.ai_risk_level.toUpperCase()}
                </span>
              )}
              {c.is_possible_duplicate && <span style={styles.dupBadge}>Possible duplicate</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

const styles = {
  card: { background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  heading: { margin: '0 0 12px', fontSize: 16, fontWeight: 600 },
  empty: { fontSize: 13, color: '#888' },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 },
  item: { padding: 10, borderRadius: 8, cursor: 'pointer', border: '1px solid #eee' },
  itemTitle: { fontWeight: 600, fontSize: 13 },
  itemSub: { fontSize: 12, color: '#666', margin: '2px 0' },
  itemMeta: { display: 'flex', gap: 8, fontSize: 11 },
  dupBadge: { background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 4 },
}
