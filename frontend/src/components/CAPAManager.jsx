import React, { useEffect, useState, useMemo } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import {
  generateCAPAActions,
  createCAPAAction,
  updateCAPAAction,
  deleteCAPAAction,
} from '../store/complaintsSlice'

const OWNER_OPTIONS = [
  'Quality Assurance',
  'Production',
  'Regulatory Affairs',
  'Warehouse',
  'Customer Service',
  'Supplier Quality Engineering',
  'Marketing',
  'R&D',
  'Lab',
  'Other',
]

const STATUS_OPTIONS = ['open', 'in_progress', 'completed', 'cancelled']

const statusColors = {
  open: '#6b7280',
  in_progress: '#2563eb',
  completed: '#16a34a',
  cancelled: '#9ca3af',
}

const typeColors = {
  corrective: '#dc2626',
  preventive: '#7c3aed',
}

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function dueStatus(dueIso, status) {
  if (!dueIso || status === 'completed' || status === 'cancelled') return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dueIso)
  due.setHours(0, 0, 0, 0)
  const diff = Math.round((due - today) / (1000 * 60 * 60 * 24))
  if (diff < 0) return { label: `Overdue ${Math.abs(diff)}d`, color: '#dc2626' }
  if (diff === 0) return { label: 'Due today', color: '#ea580c' }
  if (diff <= 7) return { label: `Due in ${diff}d`, color: '#ca8a04' }
  return null
}

export default function CAPAManager() {
  const dispatch = useDispatch()
  const { items, selectedId, capaStatus, capaError } = useSelector((s) => s.complaints)
  const complaint = items.find((c) => c.id === selectedId)

  const [showAdd, setShowAdd] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [newForm, setNewForm] = useState({
    action_type: 'corrective',
    description: '',
    owner: '',
    due_date: '',
  })

  const actions = complaint?.capa_actions || []

  const corrective = actions.filter((a) => a.action_type === 'corrective')
  const preventive = actions.filter((a) => a.action_type === 'preventive')
  const other = actions.filter(
    (a) => a.action_type !== 'corrective' && a.action_type !== 'preventive'
  )

  const counts = useMemo(() => {
    const total = actions.length
    const completed = actions.filter((a) => a.status === 'completed').length
    const overdue = actions.filter((a) => dueStatus(a.due_date, a.status)?.color === '#dc2626').length
    return { total, completed, overdue }
  }, [actions])

  const canGenerate =
    !!complaint?.ai_capa_recommendation && complaint.ai_capa_recommendation.trim().length > 0

  const handleGenerate = () => {
    if (!selectedId || !canGenerate) return
    dispatch(generateCAPAActions(selectedId))
  }

  const handleSubmitNew = (e) => {
    e.preventDefault()
    if (!selectedId || !newForm.description.trim()) return
    const payload = { ...newForm }
    if (!payload.owner) delete payload.owner
    if (!payload.due_date) delete payload.due_date
    dispatch(createCAPAAction({ complaintId: selectedId, payload }))
    setNewForm({ action_type: 'corrective', description: '', owner: '', due_date: '' })
    setShowAdd(false)
  }

  const handleDelete = (actionId) => {
    if (!selectedId) return
    if (!window.confirm('Delete this CAPA action?')) return
    dispatch(deleteCAPAAction({ complaintId: selectedId, actionId }))
  }

  const handleUpdateField = (actionId, field, value) => {
    if (!selectedId) return
    const patch = value === '' ? { [field]: null } : { [field]: value }
    dispatch(updateCAPAAction({ complaintId: selectedId, actionId, payload: patch }))
  }

  if (!complaint) {
    return (
      <div style={styles.card}>
        <h3 style={styles.heading}>CAPA Action Plan</h3>
        <p style={styles.empty}>Select a complaint to manage Corrective & Preventive Actions.</p>
      </div>
    )
  }

  const busy = capaStatus === 'processing' || capaStatus === 'loading'

  return (
    <div style={styles.card}>
      <div style={styles.headerRow}>
        <div>
          <h3 style={styles.heading}>CAPA Action Plan</h3>
          {counts.total > 0 && (
            <div style={styles.countRow}>
              <span style={styles.countChip}>
                {counts.total} action{counts.total === 1 ? '' : 's'}
              </span>
              <span style={{ ...styles.countChip, background: '#dcfce7', color: '#166534' }}>
                {counts.completed} completed
              </span>
              {counts.overdue > 0 && (
                <span style={{ ...styles.countChip, background: '#fee2e2', color: '#991b1b' }}>
                  {counts.overdue} overdue
                </span>
              )}
            </div>
          )}
        </div>
        <div style={styles.btnRow}>
          <button
            style={{
              ...styles.btn,
              ...styles.btnAIPrimary,
              opacity: !canGenerate || busy ? 0.5 : 1,
              cursor: !canGenerate || busy ? 'not-allowed' : 'pointer',
            }}
            onClick={handleGenerate}
            disabled={!canGenerate || busy}
            title={
              !canGenerate
                ? 'Run AI analysis on the complaint first to get a CAPA recommendation'
                : undefined
            }
          >
            ⚡ AI Generate Actions
          </button>
          <button
            style={{ ...styles.btn, ...styles.btnSecondary, opacity: busy ? 0.5 : 1 }}
            onClick={() => setShowAdd((v) => !v)}
            disabled={busy}
          >
            {showAdd ? '✕ Cancel' : '+ Add Action'}
          </button>
        </div>
      </div>

      {capaError && <div style={styles.errorBox}>Error: {capaError}</div>}

      {showAdd && (
        <form onSubmit={handleSubmitNew} style={styles.addForm}>
          <div style={styles.addFormTitle}>New CAPA Action</div>
          <div style={styles.formGrid}>
            <div>
              <label style={styles.label}>Type</label>
              <select
                style={styles.select}
                value={newForm.action_type}
                onChange={(e) => setNewForm({ ...newForm, action_type: e.target.value })}
              >
                <option value="corrective">Corrective</option>
                <option value="preventive">Preventive</option>
              </select>
            </div>
            <div>
              <label style={styles.label}>Owner</label>
              <select
                style={styles.select}
                value={newForm.owner}
                onChange={(e) => setNewForm({ ...newForm, owner: e.target.value })}
              >
                <option value="">— assign —</option>
                {OWNER_OPTIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.label}>Due date</label>
              <input
                type="date"
                style={styles.input}
                value={newForm.due_date}
                onChange={(e) => setNewForm({ ...newForm, due_date: e.target.value })}
              />
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <label style={styles.label}>Description</label>
            <textarea
              style={styles.textarea}
              rows={2}
              required
              placeholder="Concrete, actionable step (GMP-compliant)..."
              value={newForm.description}
              onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
            />
          </div>
          <div style={{ marginTop: 10, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button
              type="button"
              style={{ ...styles.btn, ...styles.btnGhost }}
              onClick={() => setShowAdd(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{ ...styles.btn, ...styles.btnPrimary }}
              disabled={!newForm.description.trim()}
            >
              Create Action
            </button>
          </div>
        </form>
      )}

      {actions.length === 0 && !showAdd && (
        <div style={styles.emptyBox}>
          <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
            No CAPA actions yet.
            {canGenerate
              ? ' Click ⚡ AI Generate Actions to auto-create them from the CAPA recommendation, or add a manual action.'
              : complaint.ai_summary
                ? ' AI has not yet produced a CAPA recommendation for this complaint.'
                : ' Submit the complaint for AI analysis first, or add manual actions below.'}
          </p>
        </div>
      )}

      {corrective.length > 0 && (
        <ActionGroup
          title="Corrective Actions"
          subtitle="Fix the immediate issue"
          actions={corrective}
          editingId={editingId}
          setEditingId={setEditingId}
          onUpdateField={handleUpdateField}
          onDelete={handleDelete}
        />
      )}

      {preventive.length > 0 && (
        <ActionGroup
          title="Preventive Actions"
          subtitle="Stop recurrence long-term"
          actions={preventive}
          editingId={editingId}
          setEditingId={setEditingId}
          onUpdateField={handleUpdateField}
          onDelete={handleDelete}
        />
      )}

      {other.length > 0 && (
        <ActionGroup
          title="Other Actions"
          actions={other}
          editingId={editingId}
          setEditingId={setEditingId}
          onUpdateField={handleUpdateField}
          onDelete={handleDelete}
        />
      )}
    </div>
  )
}

function ActionGroup({ title, subtitle, actions, editingId, setEditingId, onUpdateField, onDelete }) {
  return (
    <div style={styles.group}>
      <div style={styles.groupHeader}>
        <div>
          <div style={styles.groupTitle}>{title}</div>
          {subtitle && <div style={styles.groupSubtitle}>{subtitle}</div>}
        </div>
        <div style={styles.groupCount}>{actions.length}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {actions.map((a) => (
          <ActionRow
            key={a.id}
            action={a}
            editing={editingId === a.id}
            setEditing={(v) => setEditingId(v ? a.id : null)}
            onUpdateField={(field, value) => onUpdateField(a.id, field, value)}
            onDelete={() => onDelete(a.id)}
          />
        ))}
      </div>
    </div>
  )
}

function ActionRow({ action, editing, setEditing, onUpdateField, onDelete }) {
  const due = dueStatus(action.due_date, action.status)
  const typeBadgeBg = typeColors[action.action_type] || '#6b7280'

  return (
    <div style={{
      ...styles.row,
      opacity: action.status === 'completed' ? 0.75 : 1,
      borderLeft: `4px solid ${typeBadgeBg}`,
    }}>
      <div style={styles.rowTop}>
        <div style={styles.rowBadges}>
          <span style={{
            ...styles.typeBadge,
            background: typeBadgeBg,
            textTransform: 'capitalize',
          }}>
            {action.action_type}
          </span>
          <span style={{
            ...styles.statusBadge,
            background: statusColors[action.status] || '#6b7280',
            textTransform: 'capitalize',
          }}>
            {action.status?.replace('_', ' ') || 'open'}
          </span>
          {action.ai_generated && (
            <span style={styles.aiBadge}>AI</span>
          )}
          {due && (
            <span style={{ ...styles.dueBadge, color: due.color, borderColor: due.color }}>
              {due.label}
            </span>
          )}
        </div>
        <div style={styles.rowActions}>
          <button
            style={styles.iconBtn}
            onClick={() => setEditing(!editing)}
            title={editing ? 'Done editing' : 'Edit'}
          >
            {editing ? '✓' : '✎'}
          </button>
          <button
            style={{ ...styles.iconBtn, color: '#dc2626' }}
            onClick={onDelete}
            title="Delete"
          >
            🗑
          </button>
        </div>
      </div>

      {editing ? (
        <div style={styles.editForm}>
          <textarea
            style={styles.textarea}
            rows={2}
            defaultValue={action.description || ''}
            onBlur={(e) => {
              if (e.target.value !== (action.description || '')) onUpdateField('description', e.target.value)
            }}
          />
          <div style={styles.formGrid}>
            <div>
              <label style={styles.label}>Status</label>
              <select
                style={styles.select}
                defaultValue={action.status || 'open'}
                onChange={(e) => onUpdateField('status', e.target.value)}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.label}>Owner</label>
              <select
                style={styles.select}
                value={action.owner || ''}
                onChange={(e) => onUpdateField('owner', e.target.value)}
              >
                <option value="">—</option>
                {OWNER_OPTIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.label}>Due</label>
              <input
                type="date"
                style={styles.input}
                value={action.due_date ? action.due_date.slice(0, 10) : ''}
                onChange={(e) => onUpdateField('due_date', e.target.value)}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <p style={{
            ...styles.rowText,
            textDecoration: action.status === 'completed' ? 'line-through' : 'none',
          }}>
            {action.description}
          </p>
          <div style={styles.rowMeta}>
            {action.owner && <span style={styles.metaItem}>👤 {action.owner}</span>}
            {action.due_date && (
              <span style={styles.metaItem}>📅 {formatDate(action.due_date)}</span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

const styles = {
  card: {
    background: '#fff',
    borderRadius: 12,
    padding: 24,
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
    marginTop: 16,
  },
  heading: { margin: 0, fontSize: 18, fontWeight: 600, color: '#1e1b2e' },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  btnRow: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  btn: {
    padding: '8px 14px',
    border: 'none',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'filter 0.15s',
  },
  btnPrimary: { background: '#5b21b6', color: '#fff' },
  btnAIPrimary: { background: 'linear-gradient(135deg,#7c3aed,#2563eb)', color: '#fff' },
  btnSecondary: { background: '#eef2ff', color: '#4338ca' },
  btnGhost: { background: '#f3f4f6', color: '#374151' },
  countRow: { display: 'flex', gap: 6, marginTop: 6 },
  countChip: {
    fontSize: 11,
    fontWeight: 700,
    padding: '3px 9px',
    borderRadius: 999,
    background: '#ede9fe',
    color: '#5b21b6',
  },
  empty: { fontSize: 13, color: '#888' },
  emptyBox: {
    marginTop: 8,
    background: '#f9fafb',
    border: '1px dashed #d1d5db',
    borderRadius: 8,
    padding: 16,
  },
  errorBox: {
    marginTop: 8,
    background: '#fee2e2',
    color: '#991b1b',
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
  },
  addForm: {
    marginTop: 8,
    background: '#f5f3ff',
    border: '1px solid #ddd6fe',
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
  },
  addFormTitle: { fontWeight: 700, fontSize: 13, color: '#4c1d95', marginBottom: 10 },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 },
  label: { display: 'block', fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 4 },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '7px 9px',
    border: '1px solid #d1d5db',
    borderRadius: 6,
    fontSize: 13,
    background: '#fff',
  },
  select: {
    width: '100%',
    padding: '7px 9px',
    border: '1px solid #d1d5db',
    borderRadius: 6,
    fontSize: 13,
    background: '#fff',
  },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '8px 10px',
    border: '1px solid #d1d5db',
    borderRadius: 6,
    fontSize: 13,
    fontFamily: 'inherit',
    resize: 'vertical',
    background: '#fff',
  },
  group: { marginTop: 16 },
  groupHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: '1px solid #f3f4f6',
  },
  groupTitle: { fontWeight: 700, fontSize: 13, color: '#374151', textTransform: 'uppercase', letterSpacing: 0.4 },
  groupSubtitle: { fontSize: 11, color: '#6b7280', marginTop: 1 },
  groupCount: {
    background: '#eef2ff',
    color: '#4338ca',
    fontSize: 11,
    fontWeight: 800,
    padding: '2px 10px',
    borderRadius: 999,
  },
  row: {
    background: '#fafafa',
    border: '1px solid #f0f0f0',
    borderRadius: 10,
    padding: '12px 14px',
  },
  rowTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  rowBadges: { display: 'flex', gap: 5, flexWrap: 'wrap' },
  typeBadge: { color: '#fff', fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 999 },
  statusBadge: { color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999 },
  aiBadge: {
    fontSize: 10,
    fontWeight: 800,
    color: '#7c3aed',
    padding: '2px 7px',
    borderRadius: 999,
    background: 'linear-gradient(135deg,#f5f3ff,#e0e7ff)',
    border: '1px solid #ddd6fe',
  },
  dueBadge: {
    fontSize: 11,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 999,
    border: '1px solid',
    background: '#fff',
  },
  rowActions: { display: 'flex', gap: 4 },
  iconBtn: {
    background: 'transparent',
    border: '1px solid #e5e7eb',
    borderRadius: 6,
    width: 28,
    height: 28,
    cursor: 'pointer',
    fontSize: 13,
    color: '#4b5563',
  },
  rowText: {
    margin: '6px 0',
    fontSize: 13.5,
    color: '#1f2937',
    lineHeight: 1.45,
    whiteSpace: 'pre-wrap',
  },
  rowMeta: { display: 'flex', gap: 14, flexWrap: 'wrap' },
  metaItem: { fontSize: 12, color: '#6b7280' },
  editForm: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 },
}
