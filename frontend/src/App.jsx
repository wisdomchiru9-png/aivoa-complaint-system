import React, { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { loadComplaints } from './store/complaintsSlice'
import ComplaintForm from './components/ComplaintForm'
import FileUpload from './components/FileUpload'
import ComplaintList from './components/ComplaintList'
import AICopilotPanel from './components/AICopilotPanel'
import CAPAManager from './components/CAPAManager'

export default function App() {
  const dispatch = useDispatch()

  useEffect(() => {
    dispatch(loadComplaints())
  }, [dispatch])

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.title}>AIVOA — Customer Complaint Management System</h1>
        <p style={styles.subtitle}>Pharmaceutical QMS · AI-Powered Complaint Copilot</p>
      </header>

      <div style={styles.grid}>
        <div style={styles.col}>
          <ComplaintForm />
          <FileUpload />
        </div>
        <div style={styles.col}>
          <ComplaintList />
        </div>
        <div style={styles.colWide}>
          <AICopilotPanel />
          <CAPAManager />
        </div>
      </div>
    </div>
  )
}

const styles = {
  page: { minHeight: '100vh', padding: '24px 32px', boxSizing: 'border-box' },
  header: { marginBottom: 24 },
  title: { margin: 0, fontSize: 22, fontWeight: 700, color: '#1e1b2e' },
  subtitle: { margin: '4px 0 0', fontSize: 13, color: '#666' },
  grid: { display: 'grid', gridTemplateColumns: '360px 300px 1fr', gap: 20, alignItems: 'start' },
  col: { display: 'flex', flexDirection: 'column', gap: 0 },
  colWide: {},
}
