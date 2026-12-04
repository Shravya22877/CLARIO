import './AdminDashboard.css';
import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  RefreshCw,
  Search,
  Ticket,
  Clock,
  CheckCircle2,
  AlertCircle,
  Users,
  LogOut,
  X,
  Send,
} from 'lucide-react'

interface AdminDashboardProps {
  accessToken: string
  adminName: string
  onLogout: () => void
}

interface AdminTicket {
  id: number
  ticket_number: string
  student_id: number
  student_full_name: string
  student_email: string
  student_usn: string | null
  category: string
  subject: string
  description: string
  ai_summary: string | null
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  admin_response: string | null
  created_at: string
  updated_at: string
}

interface AdminAuditEntry {
  id: number
  actor_id: number
  actor_role: string
  action_type: string
  ticket_id: number | null
  ticket_number: string | null
  previous_value: string | null
  new_value: string | null
  occurred_at: string
  metadata: Record<string, string | number | boolean>
}

const API_URL = 'http://127.0.0.1:8001'

const api = axios.create({
  baseURL: API_URL,
})

const statusLabels: Record<AdminTicket['status'], string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
}

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString()
}

function auditActionLabel(entry: AdminAuditEntry) {
  if (entry.action_type === 'ticket.created') return 'Ticket created'
  if (entry.action_type === 'ticket.admin_response_added') {
    return 'Admin response added'
  }
  if (entry.action_type === 'ticket.admin_response_edited') {
    return 'Admin response edited'
  }
  if (entry.action_type === 'ticket.status_changed') {
    if (entry.new_value === 'resolved') return 'Ticket resolved'
    if (entry.new_value === 'closed') return 'Ticket closed'
    return 'Ticket status changed'
  }
  return entry.action_type
}

function auditChangeDescription(entry: AdminAuditEntry) {
  if (entry.action_type === 'ticket.status_changed') {
    return `${entry.previous_value || 'unknown'} to ${entry.new_value || 'unknown'}`
  }
  if (entry.action_type === 'ticket.created') {
    return `Initial status: ${entry.new_value || 'unknown'}`
  }
  if (
    entry.action_type === 'ticket.admin_response_added' ||
    entry.action_type === 'ticket.admin_response_edited'
  ) {
    const responseAction = entry.metadata.response_action
    return typeof responseAction === 'string'
      ? `Response ${responseAction}`
      : 'Response updated'
  }
  return '—'
}

function AdminDashboard({
  accessToken,
  adminName,
  onLogout,
}: AdminDashboardProps) {
  const [tickets, setTickets] = useState<AdminTicket[]>([])
  const [auditEntries, setAuditEntries] = useState<AdminAuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [auditLoading, setAuditLoading] = useState(true)
  const [error, setError] = useState('')
  const [auditError, setAuditError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [selectedTicket, setSelectedTicket] =
    useState<AdminTicket | null>(null)

  const [newStatus, setNewStatus] =
    useState<AdminTicket['status']>('open')

  const [adminResponse, setAdminResponse] = useState('')
  const [saving, setSaving] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const authConfig = useMemo(() => ({
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  }), [accessToken])

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get<AdminTicket[]>(
        '/tickets/admin/all',
        authConfig,
      )

      setTickets(response.data)
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401) {
          setError('Your admin session has expired. Please log in again.')
          onLogout()
        } else if (err.response?.status === 403) {
          setError('Administrator access is required.')
          onLogout()
        } else {
          setError(
            err.response?.data?.detail ||
            'Unable to load tickets. Please try again.',
          )
        }
      } else {
        setError('An unexpected error occurred.')
      }
    } finally {
      setLoading(false)
    }
  }, [authConfig, onLogout])

  const fetchAuditHistory = useCallback(async () => {
    setAuditLoading(true)
    setAuditError('')

    try {
      const response = await api.get<AdminAuditEntry[]>(
        '/tickets/admin/audit',
        authConfig,
      )
      setAuditEntries(response.data)
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          onLogout()
          setAuditError('Administrator access is required.')
        } else {
          setAuditError(
            err.response?.data?.detail ||
            'Unable to load audit history. Please try again.',
          )
        }
      } else {
        setAuditError('An unexpected error occurred.')
      }
    } finally {
      setAuditLoading(false)
    }
  }, [authConfig, onLogout])

  useEffect(() => {
    const request = window.setTimeout(() => {
      void fetchTickets()
      void fetchAuditHistory()
    }, 0)

    return () => window.clearTimeout(request)
  }, [fetchAuditHistory, fetchTickets])

  const refreshDashboard = () => {
    void fetchTickets()
    void fetchAuditHistory()
  }

  const statistics = useMemo(() => ({
    total: tickets.length,
    open: tickets.filter((ticket) => ticket.status === 'open').length,
    processing: tickets.filter(
      (ticket) => ticket.status === 'in_progress',
    ).length,
    resolved: tickets.filter(
      (ticket) => ticket.status === 'resolved',
    ).length,
  }), [tickets])

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase()

    return tickets.filter((ticket) => {
      const matchesSearch = !query || [
        ticket.ticket_number,
        ticket.student_full_name,
        ticket.student_email,
        ticket.student_usn || '',
        ticket.subject,
      ].some((value) => value.toLowerCase().includes(query))

      const matchesStatus =
        statusFilter === 'all' || ticket.status === statusFilter

      const matchesCategory =
        categoryFilter === 'all' ||
        ticket.category === categoryFilter

      return matchesSearch && matchesStatus && matchesCategory
    })
  }, [tickets, search, statusFilter, categoryFilter])

  const openTicket = (ticket: AdminTicket) => {
    setSelectedTicket(ticket)
    setNewStatus(ticket.status)
    setAdminResponse(ticket.admin_response || '')
    setUpdateError('')
    setSuccessMessage('')
  }

  const updateTicket = async () => {
    if (!selectedTicket || saving) return

    setSaving(true)
    setUpdateError('')
    setSuccessMessage('')

    try {
      const response = await api.patch<AdminTicket>(
        `/tickets/admin/${selectedTicket.id}`,
        {
          status: newStatus,
          admin_response: adminResponse,
        },
        authConfig,
      )

      setTickets((previous) =>
        previous.map((ticket) =>
          ticket.id === response.data.id
            ? response.data
            : ticket,
        ),
      )

      setSelectedTicket(response.data)
      setNewStatus(response.data.status)
      setAdminResponse(response.data.admin_response || '')
      setSuccessMessage('Ticket updated successfully.')
      await fetchAuditHistory()
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          onLogout()
          setUpdateError(
            err.response.status === 401
              ? 'Your admin session has expired. Please log in again.'
              : 'Administrator access is required.',
          )
        } else {
          setUpdateError(
            err.response?.data?.detail ||
            'Unable to update ticket. Please try again.',
          )
        }
      } else {
        setUpdateError('An unexpected error occurred.')
      }
    } finally {
      setSaving(false)
    }
  }

  const statusColor = (status: AdminTicket['status']) => {
    switch (status) {
      case 'open':
        return { background: '#FFF4E5', color: '#9A6700' }
      case 'in_progress':
        return { background: '#EAF2FF', color: '#2457A7' }
      case 'resolved':
        return { background: '#E7F6EC', color: '#18743A' }
      default:
        return { background: '#F0F1F3', color: '#555B65' }
    }
  }

  return (
    <div className="admin-dashboard">

      <header className="admin-header">
        <div>
          <div className="admin-brand">CLARIO</div>
          <div className="admin-subtitle">Administration Portal</div>
        </div>

        <div className="admin-header-right">
          <span>Welcome, {adminName}</span>

          <button
            className="admin-logout"
            onClick={onLogout}
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </header>

      <main className="admin-main">

        <div className="admin-page-heading">
          <div>
            <h1>Support Dashboard</h1>
            <p>Manage student support requests and resolutions.</p>
          </div>

          <button
            className="admin-refresh"
            onClick={refreshDashboard}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="admin-error" role="alert">
            {error}
            <button onClick={fetchTickets}>Retry</button>
          </div>
        )}

        <section className="admin-stat-grid">

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <Ticket size={20} />
            </div>
            <span>Total Tickets</span>
            <strong>{statistics.total}</strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <AlertCircle size={20} />
            </div>
            <span>Open</span>
            <strong>{statistics.open}</strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <Clock size={20} />
            </div>
            <span>In Progress</span>
            <strong>{statistics.processing}</strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <CheckCircle2 size={20} />
            </div>
            <span>Resolved</span>
            <strong>{statistics.resolved}</strong>
          </div>

        </section>

        <section className="admin-ticket-section">

          <div className="admin-ticket-heading">
            <div>
              <h2>Student Support Tickets</h2>
              <p>
                {filteredTickets.length} ticket(s) found
              </p>
            </div>
          </div>

          <div className="admin-filters">

            <div className="admin-search">
              <Search size={18} />

              <input
                type="search"
                placeholder="Search name, USN, email or ticket number"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              <option value="examination">Examination</option>
              <option value="fees">Fees</option>
              <option value="attendance">Attendance</option>
              <option value="certificates">Certificates</option>
              <option value="other">Other</option>
            </select>

          </div>

          {loading ? (
            <div className="admin-empty">
              Loading support tickets...
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="admin-empty">
              <Users size={32} />
              <h3>No tickets found</h3>
              <p>Try changing your search or filters.</p>
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-ticket-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Student</th>
                    <th>Category</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTickets.map((ticket) => (
                    <tr key={ticket.id}>
                      <td>
                        <strong>{ticket.ticket_number}</strong>
                        <span className="admin-subject">
                          {ticket.subject}
                        </span>
                      </td>

                      <td>
                        <strong>{ticket.student_full_name}</strong>
                        <span className="admin-subject">
                          {ticket.student_usn || 'USN not provided'}
                        </span>
                        <span className="admin-subject">
                          {ticket.student_email}
                        </span>
                      </td>

                      <td>
                        {ticket.category}
                      </td>

                      <td>
                        {formatDate(ticket.created_at)}
                      </td>

                      <td>
                        <span
                          className="admin-status"
                          style={statusColor(ticket.status)}
                        >
                          {statusLabels[ticket.status]}
                        </span>
                      </td>

                      <td>
                        <button
                          className="admin-view-button"
                          onClick={() => openTicket(ticket)}
                        >
                          View details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </section>

        <section className="admin-ticket-section admin-audit-section">
          <div className="admin-page-heading">
            <div>
              <h2>Audit history</h2>
              <p>Recent ticket and administrator actions.</p>
            </div>
            <button
              className="admin-refresh"
              onClick={fetchAuditHistory}
              disabled={auditLoading}
            >
              <RefreshCw size={16} />
              Refresh history
            </button>
          </div>

          {auditError && (
            <div className="admin-error" role="alert">
              {auditError}
              <button onClick={fetchAuditHistory}>Retry</button>
            </div>
          )}

          {auditLoading ? (
            <div className="admin-empty">Loading audit history...</div>
          ) : auditEntries.length === 0 ? (
            <div className="admin-empty">
              No ticket or administrator actions recorded yet.
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-ticket-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Ticket</th>
                    <th>Previous / new value</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {auditEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{auditActionLabel(entry)}</td>
                      <td>
                        {entry.actor_role} #{entry.actor_id}
                      </td>
                      <td>
                        {entry.ticket_number ||
                          (entry.ticket_id
                            ? `Ticket #${entry.ticket_id}`
                            : '—')}
                      </td>
                      <td>{auditChangeDescription(entry)}</td>
                      <td>{formatDate(entry.occurred_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {selectedTicket && (
        <div className="admin-modal-backdrop">
          <section
            className="admin-ticket-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span>Ticket details</span>
                <h2 id="admin-modal-title">
                  {selectedTicket.ticket_number}
                </h2>
              </div>

              <button
                className="admin-close"
                onClick={() => setSelectedTicket(null)}
                aria-label="Close ticket details"
              >
                <X size={21} />
              </button>
            </div>

            <div className="admin-modal-body">

              <div className="admin-detail-block">
                <h3>Student information</h3>
                <p><strong>Name:</strong> {selectedTicket.student_full_name}</p>
                <p><strong>USN:</strong> {selectedTicket.student_usn || 'Not provided'}</p>
                <p><strong>Email:</strong> {selectedTicket.student_email}</p>
              </div>

              <div className="admin-detail-block">
                <h3>Issue information</h3>
                <p><strong>Subject:</strong> {selectedTicket.subject}</p>
                <p><strong>Category:</strong> {selectedTicket.category}</p>
                <p><strong>Submitted:</strong> {formatDate(selectedTicket.created_at)}</p>
                <p><strong>Description:</strong></p>
                <p>{selectedTicket.description}</p>
              </div>

              {selectedTicket.ai_summary && (
                <div className="admin-detail-block">
                  <h3>AI Summary</h3>
                  <p>{selectedTicket.ai_summary}</p>
                </div>
              )}

              <div className="admin-detail-block">
                <h3>Manage ticket</h3>

                <label htmlFor="admin-ticket-status">
                  Ticket status
                </label>

                <select
                  id="admin-ticket-status"
                  value={newStatus}
                  onChange={(event) =>
                    setNewStatus(
                      event.target.value as AdminTicket['status'],
                    )
                  }
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>

                <label htmlFor="admin-ticket-response">
                  Response to student
                </label>

                <textarea
                  id="admin-ticket-response"
                  rows={5}
                  maxLength={5000}
                  placeholder="Write an explanation or resolution for the student..."
                  value={adminResponse}
                  onChange={(event) => setAdminResponse(event.target.value)}
                />

                <div className="admin-character-count">
                  {adminResponse.length}/5000 characters
                </div>

                {updateError && (
                  <p className="admin-error" role="alert">
                    {updateError}
                  </p>
                )}

                {successMessage && (
                  <p className="admin-success" role="status">
                    {successMessage}
                  </p>
                )}

                <button
                  className="admin-save-button"
                  onClick={updateTicket}
                  disabled={saving}
                >
                  <Send size={16} />
                  {saving ? 'Saving...' : 'Save ticket update'}
                </button>

              </div>
            </div>
          </section>
        </div>
      )}

    </div>
  )
}

export default AdminDashboard
