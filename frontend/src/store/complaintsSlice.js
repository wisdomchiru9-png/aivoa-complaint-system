import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import {
  fetchComplaints,
  createComplaintManual,
  createComplaintFromText,
  createComplaintFromFile,
  updateComplaintStatus as apiUpdateComplaintStatus,
  fetchCAPAActions,
  createCAPAAction as apiCreateCAPAAction,
  updateCAPAAction as apiUpdateCAPAAction,
  deleteCAPAAction as apiDeleteCAPAAction,
  generateCAPAActions as apiGenerateCAPAActions,
} from '../api/api'

export const loadComplaints = createAsyncThunk('complaints/load', async () => {
  return await fetchComplaints()
})

export const submitManualComplaint = createAsyncThunk(
  'complaints/submitManual',
  async (payload) => await createComplaintManual(payload)
)

export const submitTextComplaint = createAsyncThunk(
  'complaints/submitText',
  async (rawText) => await createComplaintFromText(rawText)
)

export const submitFileComplaint = createAsyncThunk(
  'complaints/submitFile',
  async (file) => await createComplaintFromFile(file)
)

export const changeComplaintStatus = createAsyncThunk(
  'complaints/changeStatus',
  async ({ complaintId, status }) => {
    await apiUpdateComplaintStatus(complaintId, status)
    return { complaintId, status }
  }
)

export const loadCAPAActions = createAsyncThunk(
  'complaints/loadCAPA',
  async (complaintId) => ({ complaintId, actions: await fetchCAPAActions(complaintId) })
)

export const generateCAPAActions = createAsyncThunk(
  'complaints/generateCAPA',
  async (complaintId) => ({ complaintId, actions: await apiGenerateCAPAActions(complaintId) })
)

export const createCAPAAction = createAsyncThunk(
  'complaints/createCAPA',
  async ({ complaintId, payload }) => ({
    complaintId,
    action: await apiCreateCAPAAction(complaintId, payload),
  })
)

export const updateCAPAAction = createAsyncThunk(
  'complaints/updateCAPA',
  async ({ complaintId, actionId, payload }) => ({
    complaintId,
    action: await apiUpdateCAPAAction(complaintId, actionId, payload),
  })
)

export const deleteCAPAAction = createAsyncThunk(
  'complaints/deleteCAPA',
  async ({ complaintId, actionId }) => {
    await apiDeleteCAPAAction(complaintId, actionId)
    return { complaintId, actionId }
  }
)

const mergeCAPAIntoComplaint = (items, complaintId, merger) =>
  items.map((c) =>
    c.id === complaintId ? { ...c, capa_actions: merger(c.capa_actions || []) } : c
  )

const complaintsSlice = createSlice({
  name: 'complaints',
  initialState: {
    items: [],
    selectedId: null,
    status: 'idle', // idle | loading | processing | succeeded | failed
    error: null,
    capaStatus: 'idle',
    capaError: null,
  },
  reducers: {
    selectComplaint(state, action) {
      state.selectedId = action.payload
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadComplaints.pending, (state) => { state.status = 'loading' })
      .addCase(loadComplaints.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.items = action.payload
      })
      .addCase(loadComplaints.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message
      })

    for (const thunk of [submitManualComplaint, submitTextComplaint, submitFileComplaint]) {
      builder
        .addCase(thunk.pending, (state) => { state.status = 'processing' })
        .addCase(thunk.fulfilled, (state, action) => {
          state.status = 'succeeded'
          state.items.unshift(action.payload)
          state.selectedId = action.payload.id
        })
        .addCase(thunk.rejected, (state, action) => {
          state.status = 'failed'
          state.error = action.error.message
        })
    }

    builder
      .addCase(changeComplaintStatus.pending, (state) => { state.status = 'processing' })
      .addCase(changeComplaintStatus.fulfilled, (state, action) => {
        state.status = 'succeeded'
        const { complaintId, status } = action.payload
        state.items = state.items.map((c) =>
          c.id === complaintId ? { ...c, status } : c
        )
      })
      .addCase(changeComplaintStatus.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message
      })

    builder
      .addCase(loadCAPAActions.pending, (state) => { state.capaStatus = 'loading' })
      .addCase(loadCAPAActions.fulfilled, (state, action) => {
        state.capaStatus = 'succeeded'
        const { complaintId, actions } = action.payload
        state.items = mergeCAPAIntoComplaint(state.items, complaintId, () => actions)
      })
      .addCase(loadCAPAActions.rejected, (state, action) => {
        state.capaStatus = 'failed'
        state.capaError = action.error.message
      })

    for (const thunk of [generateCAPAActions]) {
      builder
        .addCase(thunk.pending, (state) => { state.capaStatus = 'processing' })
        .addCase(thunk.fulfilled, (state, action) => {
          state.capaStatus = 'succeeded'
          const { complaintId, actions } = action.payload
          state.items = mergeCAPAIntoComplaint(state.items, complaintId, (existing) => [
            ...existing,
            ...actions.filter((a) => !existing.find((e) => e.id === a.id)),
          ])
        })
        .addCase(thunk.rejected, (state, action) => {
          state.capaStatus = 'failed'
          state.capaError = action.error.message
        })
    }

    builder
      .addCase(createCAPAAction.pending, (state) => { state.capaStatus = 'processing' })
      .addCase(createCAPAAction.fulfilled, (state, action) => {
        state.capaStatus = 'succeeded'
        const { complaintId, action: created } = action.payload
        state.items = mergeCAPAIntoComplaint(state.items, complaintId, (existing) => [...existing, created])
      })
      .addCase(createCAPAAction.rejected, (state, action) => {
        state.capaStatus = 'failed'
        state.capaError = action.error.message
      })

    builder
      .addCase(updateCAPAAction.pending, (state) => { state.capaStatus = 'processing' })
      .addCase(updateCAPAAction.fulfilled, (state, action) => {
        state.capaStatus = 'succeeded'
        const { complaintId, action: updated } = action.payload
        state.items = mergeCAPAIntoComplaint(state.items, complaintId, (existing) =>
          existing.map((e) => (e.id === updated.id ? updated : e))
        )
      })
      .addCase(updateCAPAAction.rejected, (state, action) => {
        state.capaStatus = 'failed'
        state.capaError = action.error.message
      })

    builder
      .addCase(deleteCAPAAction.pending, (state) => { state.capaStatus = 'processing' })
      .addCase(deleteCAPAAction.fulfilled, (state, action) => {
        state.capaStatus = 'succeeded'
        const { complaintId, actionId } = action.payload
        state.items = mergeCAPAIntoComplaint(state.items, complaintId, (existing) =>
          existing.filter((e) => e.id !== actionId)
        )
      })
      .addCase(deleteCAPAAction.rejected, (state, action) => {
        state.capaStatus = 'failed'
        state.capaError = action.error.message
      })
  },
})

export const { selectComplaint } = complaintsSlice.actions
export default complaintsSlice.reducer
