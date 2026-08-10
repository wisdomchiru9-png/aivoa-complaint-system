import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

const client = axios.create({
  baseURL: API_BASE_URL,
})

export const fetchComplaints = () => client.get('/complaints').then(r => r.data)

export const createComplaintManual = (payload) =>
  client.post('/complaints', payload).then(r => r.data)

export const createComplaintFromText = (rawText) =>
  client.post('/complaints/parse-text', { raw_text: rawText }).then(r => r.data)

export const createComplaintFromFile = (file) => {
  const formData = new FormData()
  formData.append('file', file)
  return client
    .post('/complaints/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then(r => r.data)
}

export const updateComplaintStatus = (id, status) =>
  client.patch(`/complaints/${id}/status`, { status }).then(r => r.data)

export const fetchCAPAActions = (complaintId) =>
  client.get(`/complaints/${complaintId}/capa-actions`).then(r => r.data)

export const createCAPAAction = (complaintId, payload) =>
  client.post(`/complaints/${complaintId}/capa-actions`, payload).then(r => r.data)

export const updateCAPAAction = (complaintId, actionId, payload) =>
  client.patch(`/complaints/${complaintId}/capa-actions/${actionId}`, payload).then(r => r.data)

export const deleteCAPAAction = (complaintId, actionId) =>
  client.delete(`/complaints/${complaintId}/capa-actions/${actionId}`).then(r => r.data)

export const generateCAPAActions = (complaintId) =>
  client.post(`/complaints/${complaintId}/capa-actions/generate`).then(r => r.data)
