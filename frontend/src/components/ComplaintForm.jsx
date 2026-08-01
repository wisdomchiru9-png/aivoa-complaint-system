import React, { useState } from 'react'
import { useDispatch } from 'react-redux'
import { submitManualComplaint, submitTextComplaint } from '../store/complaintsSlice'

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

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (mode === 'manual') {
        await dispatch(submitManualComplaint(form)).unwrap()
        setForm(emptyForm)
      } else {
        await dispatch(submitTextComplaint(pastedText)).unwrap()
        setPastedText('')
      }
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
          onClick={() => setMode('manual')}
          type="button"
        >
          Manual Entry
        </button>
        <button
          style={mode === 'paste' ? styles.tabActive : styles.tab}
          onClick={() => setMode('paste')}
          type="button"
        >
          Paste Email Text
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {mode === 'manual' ? (
          <>
            <Field label="Customer Name" name="customer_name" value={form.customer_name} onChange={handleChange} />
            <Field label="Product Name" name="product_name" value={form.product_name} onChange={handleChange} />
            <Field label="Batch Number" name="batch_number" value={form.batch_number} onChange={handleChange} />
            <Field label="Complaint Type" name="complaint_type" value={form.complaint_type} onChange={handleChange} />
            <div style={styles.field}>
              <label style={styles.label}>Description</label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={4}
                style={styles.textarea}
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
              placeholder="Paste the full email text here — the AI Copilot will extract structured fields automatically."
            />
          </div>
        )}

        <button type="submit" disabled={submitting} style={styles.submitBtn}>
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
  field: { marginBottom: 14 },
  label: { display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4, color: '#444' },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box' },
  textarea: { width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box', fontFamily: 'inherit' },
  submitBtn: { background: '#5b21b6', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 },
}
