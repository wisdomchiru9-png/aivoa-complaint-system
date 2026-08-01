import React, { useState } from 'react'
import { useDispatch } from 'react-redux'
import { submitFileComplaint } from '../store/complaintsSlice'

export default function FileUpload() {
  const dispatch = useDispatch()
  const [fileName, setFileName] = useState(null)
  const [uploading, setUploading] = useState(false)

  const handleFile = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setFileName(file.name)
    setUploading(true)
    try {
      await dispatch(submitFileComplaint(file)).unwrap()
    } finally {
      setUploading(false)
    }
  }

  return (
    <div style={styles.card}>
      <h3 style={styles.heading}>Upload Complaint Document (PDF)</h3>
      <p style={styles.hint}>
        Upload a complaint letter or scanned PDF. The AI Copilot will extract fields,
        summarize, assess risk, and recommend CAPA automatically.
      </p>
      <label style={styles.uploadBtn}>
        {uploading ? 'Processing with AI Copilot…' : 'Choose PDF'}
        <input type="file" accept=".pdf,.txt" onChange={handleFile} style={{ display: 'none' }} />
      </label>
      {fileName && <div style={styles.fileName}>{fileName}</div>}
    </div>
  )
}

const styles = {
  card: { background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', marginTop: 16 },
  heading: { margin: '0 0 8px', fontSize: 16, fontWeight: 600 },
  hint: { fontSize: 13, color: '#666', marginBottom: 12 },
  uploadBtn: { display: 'inline-block', padding: '8px 16px', border: '1px solid #5b21b6', color: '#5b21b6', borderRadius: 8, cursor: 'pointer', fontWeight: 600 },
  fileName: { marginTop: 8, fontSize: 13, color: '#444' },
}
