import axios from 'axios'

const client = axios.create({
  baseURL: 'http://localhost:8000/api',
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
  client.patch(`/complaints/${id}/status`, null, { params: { status } }).then(r => r.data)
