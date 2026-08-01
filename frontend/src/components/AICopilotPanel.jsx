import React from 'react'
import { useSelector } from 'react-redux'

const riskColor = {
  low: '#16a34a',
  medium: '#ca8a04',
  high: '#ea580c',
  critical: '#dc2626',
}

export default function AICopilotPanel() {
  const { items, selectedId } = useSelector((s) => s.complaints)
  const complaint = items.find((c) => c.id === selectedId)

  if (!complaint) {
    return (
      <div style={styles.card}>
        <h3 style={styles.heading}>AI Copilot Risk Assessment</h3>
        <p style={styles.empty}>Select or submit a complaint to see AI Copilot analysis.</p>
      </div>
    )
  }

  const missing = (complaint.ai_missing_fields || '').split(',').filter(Boolean)

  return (
    <div style={styles.card}>
      <div style={styles.headerRow}>
        <h3 style={styles.heading}>AI Copilot Risk Assessment</h3>
        {complaint.ai_risk_level && (
          <span style={{ ...styles.riskBadge, background: riskColor[complaint.ai_risk_level] }}>
            {complaint.ai_risk_level.toUpperCase()} RISK
          </span>
        )}
      </div>

      <Section title="Summary">
        <p style={styles.text}>{complaint.ai_summary || '—'}</p>
      </Section>

      <Section title="Completeness Check">
        <div style={styles.completenessRow}>
          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressFill,
                width: `${complaint.ai_completeness_score || 0}%`,
                background: (complaint.ai_completeness_score || 0) >= 80 ? '#16a34a' : '#ea580c',
              }}
            />
          </div>
          <span style={styles.progressLabel}>{complaint.ai_completeness_score ?? '—'}%</span>
        </div>
        {missing.length > 0 && (
          <p style={styles.missing}>Missing: {missing.join(', ')}</p>
        )}
      </Section>

      <Section title="Root Cause Suggestion">
        <p style={styles.text}>{complaint.ai_root_cause_suggestion || '—'}</p>
      </Section>

      <Section title="CAPA Recommendation">
        <p style={{ ...styles.text, whiteSpace: 'pre-line' }}>{complaint.ai_capa_recommendation || '—'}</p>
      </Section>

      <Section title="Risk Rationale">
        <p style={styles.text}>{complaint.ai_risk_rationale || '—'}</p>
      </Section>

      {complaint.is_possible_duplicate && (
        <div style={styles.dupBox}>
          Possible duplicate detected (confidence {Math.round((complaint.duplicate_confidence || 0) * 100)}%)
          — linked complaint ID: {complaint.duplicate_of_complaint_id}
        </div>
      )}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={styles.section}>
      <div style={styles.sectionTitle}>{title}</div>
      {children}
    </div>
  )
}

const styles = {
  card: { background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  heading: { margin: 0, fontSize: 18, fontWeight: 600 },
  riskBadge: { color: '#fff', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999 },
  empty: { fontSize: 13, color: '#888' },
  section: { marginTop: 16 },
  sectionTitle: { fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#5b21b6', marginBottom: 4 },
  text: { fontSize: 14, color: '#333', margin: 0, lineHeight: 1.5 },
  completenessRow: { display: 'flex', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1, height: 8, background: '#eee', borderRadius: 999 },
  progressFill: { height: 8, borderRadius: 999 },
  progressLabel: { fontSize: 13, fontWeight: 600 },
  missing: { fontSize: 12, color: '#b91c1c', marginTop: 6 },
  dupBox: { marginTop: 16, background: '#fef3c7', color: '#92400e', padding: 10, borderRadius: 8, fontSize: 13 },
}
