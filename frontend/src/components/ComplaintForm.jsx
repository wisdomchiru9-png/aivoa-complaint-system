import React, { useState } from 'react'
import { useDispatch } from 'react-redux'
import { submitManualComplaint, submitTextComplaint } from '../store/complaintsSlice'

const COMPLAINT_TYPE_OPTIONS = [
  { value: '', label: '— select type —' },
  { value: 'quality', label: 'Quality / Product Defect' },
  { value: 'packaging', label: 'Packaging / Container' },
  { value: 'efficacy', label: 'Efficacy / Lack of Effect' },
  { value: 'adverse_event', label: 'Adverse Event / Safety' },
  { value: 'labeling', label: 'Labeling / Instructions' },
  { value: 'other', label: 'Other' },
]

const emptyForm = {
  customer_name: '',
  product_name: '',
  batch_number: '',
  complaint_type: '',
  description: '',
}

export default function ComplaintForm() {
  const dispatch = useDispatch()
  const [mode, setMode] = useState('manual') // 'manual' | 'paste'
  const [form, setForm] = useState(emptyForm)
  const [pastedText, setPastedText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'manual') {
        await dispatch(submitManualComplaint(form)).unwrap()
        setForm(emptyForm)
      } else {
        await dispatch(submitTextComplaint(pastedText)).unwrap()
        setPastedText('')
      }
    } catch (err) {
      setError(err?.message || 'Failed to submit complaint')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={styles.card}>
      <h2 style={styles.heading}>Log Customer Complaint</h2>

      <div style={styles.tabs}>
        <button
          style={mode === 'manual' ? styles.tabActive : styles.tab}
          onClick={() => { setMode('manual'); setError(null) }}
          type="button"
        >
          Manual Entry
        </button>
        <button
          style={mode === 'paste' ? styles.tabActive : styles.tab}
          onClick={() => { setMode('paste'); setError(null) }}
          type="button"
        >
          Paste Email Text
        </button>
      </div>

      {error && <div style={styles.error}>⚠ {error}</div>}

      <form onSubmit={handleSubmit}>
        {mode === 'manual' ? (
          <>
            <Field label="Customer Name" name="customer_name" value={form.customer_name} onChange={handleChange} />
            <Field label="Product Name" name="product_name" value={form.product_name} onChange={handleChange} />
            <Field label="Batch Number" name="batch_number" value={form.batch_number} onChange={handleChange} />

            <div style={styles.field}>
              <label style={styles.label}>Complaint Type</label>
              <select
                name="complaint_type"
                value={form.complaint_type}
                onChange={handleChange}
                style={styles.select}
              >
                {COMPLAINT_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Description</label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={4}
                style={styles.textarea}
                placeholder="Describe the complaint clearly — include patient/customer impact, quantity affected, and any supporting observations."
              />
            </div>
          </>
        ) : (
          <div style={styles.field}>
            <label style={styles.label}>Paste raw complaint email</label>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={10}
              style={styles.textarea}
              placeholder="Paste the full email text here — the AI Copilot will extract structured fields (customer, product, batch, type, description) automatically."
            />
          </div>
        )}

        <button
          type="submit"
          disabled={
            submitting ||
            (mode === 'manual' && !form.description.trim()) ||
            (mode === 'paste' && !pastedText.trim())
          }
          style={{
            ...styles.submitBtn,
            opacity:
              (submitting ||
                (mode === 'manual' && !form.description.trim()) ||
                (mode === 'paste' && !pastedText.trim()))
                ? 0.6
                : 1,
            cursor:
              (submitting ||
                (mode === 'manual' && !form.description.trim()) ||
                (mode === 'paste' && !pastedText.trim()))
                ? 'not-allowed'
                : 'pointer',
          }}
        >
          {submitting ? 'Running AI Copilot…' : 'Submit Complaint'}
        </button>
      </form>
    </div>
  )
}

function Field({ label, name, value, onChange }) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>{label}</label>
      <input name={name} value={value} onChange={onChange} style={styles.input} />
    </div>
  )
}

const styles = {
  card: { background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  heading: { margin: '0 0 16px', fontSize: 18, fontWeight: 600 },
  tabs: { display: 'flex', gap: 8, marginBottom: 16 },
  tab: { padding: '8px 14px', border: '1px solid #ddd', background: '#fafafa', borderRadius: 8, cursor: 'pointer' },
  tabActive: { padding: '8px 14px', border: '1px solid #5b21b6', background: '#5b21b6', color: '#fff', borderRadius: 8, cursor: 'pointer' },
  error: {
    background: '#fee2e2',
    color: '#991b1b',
    padding: '8px 10px',
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 12,
  },
  field: { marginBottom: 14 },
  label: { display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4, color: '#444' },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box' },
  select: { width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box', background: '#fff' },
  textarea: { width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box', fontFamily: 'inherit' },
  submitBtn: { background: '#5b21b6', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 },
}
