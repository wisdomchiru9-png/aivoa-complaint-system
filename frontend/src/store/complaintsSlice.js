import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import {
  fetchComplaints,
  createComplaintManual,
  createComplaintFromText,
  createComplaintFromFile,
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

const complaintsSlice = createSlice({
  name: 'complaints',
  initialState: {
    items: [],
    selectedId: null,
    status: 'idle', // idle | loading | processing | succeeded | failed
    error: null,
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

    // All three creation paths behave the same way once they resolve:
    // add the new (AI-processed) complaint to the top of the list and select it.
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
  },
})

export const { selectComplaint } = complaintsSlice.actions
export default complaintsSlice.reducer
