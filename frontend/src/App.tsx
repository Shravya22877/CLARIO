
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from 'react'

import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import {
  ChevronDown,
  Send,
  ArrowLeft,
  Paperclip,
  X,
  Image as ImageIcon,
  RefreshCw,
  Ticket as TicketIcon,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

import api from './services/api'
import AdminDashboard from './pages/AdminDashboard'
import './App.css'

type Language = 'en' | 'kn' | 'hi'
type Page = 'home' | 'updates' | 'login' | 'register'

interface AdminUser {
  id: number
  full_name: string
  email: string
  usn: string | null
  role: string
}

interface Student {
  id: number
  full_name: string
  email: string
  usn: string
  role: string
}

interface AuthResponse {
  access_token: string
  token_type: string
  user: Student
}

interface AdminAuthResponse {
  access_token: string
  token_type: string
  user: AdminUser
}

interface ChatTurn {
  role: 'user' | 'model'
  content: string
}

interface ChatResponse {
  reply: string
  student_name: string
}

interface EscalationDraft {
  category: 'examination' | 'fees' | 'attendance' | 'certificates' | 'other'
  subject: string
  description: string
  ai_summary: string
}

interface Ticket {
  id: number
  ticket_number: string
  student_id: number
  category: string
  subject: string
  description: string
  ai_summary: string | null
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  admin_response: string | null
  created_at: string
  updated_at: string
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png']
const ADMIN_ACCESS_TOKEN_KEY = 'clario_admin_access_token'

async function fetchAdminProfile(token: string) {
  const response = await axios.get<AdminUser>(
    api.getUri({ url: '/auth/me' }),
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  )

  return response.data
}

const translations = {
  en: {
    subtitle: 'Student Support Assistant',
    home: 'Home',
    updates: 'Updates',
    login: 'Login',
    register: 'Register',
    heading: 'How can we help you today?',
    placeholder: 'Type your request here...',
    categories: [
      'Exam & Hall Tickets',
      'Fee Issues',
      'Attendance',
      'Certificates',
    ],
    email: 'Student email',
    password: 'Password',
    fullName: 'Full name',
    usn: 'USN / Roll number',
    confirmPassword: 'Confirm password',
    welcome: 'Welcome back',
    create: 'Create your student account',
    signIn: 'Sign in to continue to CLARIO.',
    join: 'Register to access personalised student support.',
    noAccount: "Don't have an account?",
    haveAccount: 'Already have an account?',
    back: 'Back to home',
    submitLogin: 'Login',
    submitRegister: 'Create account',
    updatesText: 'Your support requests and campus updates will appear here.',
    myTickets: 'My Support Tickets',
    refresh: 'Refresh',
    noTickets: 'No support tickets yet.',
    noTicketsText: 'Your submitted support requests will appear here.',
    loading: 'Loading your tickets...',
    ticketNumber: 'Ticket number',
    submitted: 'Submitted',
    adminResponse: 'Admin response',
    description: 'Description',
    open: 'Open',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    closed: 'Closed',
    ticketError: 'Unable to load your tickets.',
    retry: 'Try again',
  },

  kn: {
    subtitle: 'ವಿದ್ಯಾರ್ಥಿ ಸಹಾಯ ಸಹಾಯಕ',
    home: 'ಮುಖಪುಟ',
    updates: 'ಅಪ್‌ಡೇಟ್‌ಗಳು',
    login: 'ಲಾಗಿನ್',
    register: 'ನೋಂದಣಿ',
    heading: 'ಇಂದು ನಾವು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?',
    placeholder: 'ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಇಲ್ಲಿ ನಮೂದಿಸಿ...',
    categories: [
      'ಪರೀಕ್ಷೆ ಮತ್ತು ಹಾಲ್ ಟಿಕೆಟ್',
      'ಶುಲ್ಕ ಸಮಸ್ಯೆಗಳು',
      'ಹಾಜರಾತಿ',
      'ಪ್ರಮಾಣಪತ್ರಗಳು',
    ],
    email: 'ವಿದ್ಯಾರ್ಥಿ ಇಮೇಲ್',
    password: 'ಪಾಸ್‌ವರ್ಡ್',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    usn: 'USN / ರೋಲ್ ಸಂಖ್ಯೆ',
    confirmPassword: 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ',
    welcome: 'ಮರಳಿ ಸ್ವಾಗತ',
    create: 'ವಿದ್ಯಾರ್ಥಿ ಖಾತೆ ರಚಿಸಿ',
    signIn: 'CLARIO ಗೆ ಮುಂದುವರಿಯಲು ಲಾಗಿನ್ ಮಾಡಿ.',
    join: 'ವೈಯಕ್ತಿಕ ವಿದ್ಯಾರ್ಥಿ ಸಹಾಯಕ್ಕಾಗಿ ನೋಂದಣಿ ಮಾಡಿ.',
    noAccount: 'ಖಾತೆ ಇಲ್ಲವೇ?',
    haveAccount: 'ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?',
    back: 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
    submitLogin: 'ಲಾಗಿನ್',
    submitRegister: 'ಖಾತೆ ರಚಿಸಿ',
    updatesText: 'ನಿಮ್ಮ ಸಹಾಯ ವಿನಂತಿಗಳು ಮತ್ತು ಕ್ಯಾಂಪಸ್ ಅಪ್‌ಡೇಟ್‌ಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    myTickets: 'ನನ್ನ ಸಹಾಯ ಟಿಕೆಟ್‌ಗಳು',
    refresh: 'ಮರುಲೋಡ್',
    noTickets: 'ಇನ್ನೂ ಯಾವುದೇ ಟಿಕೆಟ್‌ಗಳಿಲ್ಲ.',
    noTicketsText: 'ನಿಮ್ಮ ಸಹಾಯ ವಿನಂತಿಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    loading: 'ಟಿಕೆಟ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
    ticketNumber: 'ಟಿಕೆಟ್ ಸಂಖ್ಯೆ',
    submitted: 'ಸಲ್ಲಿಸಿದ ದಿನಾಂಕ',
    adminResponse: 'ನಿರ್ವಾಹಕರ ಪ್ರತಿಕ್ರಿಯೆ',
    description: 'ವಿವರಣೆ',
    open: 'ತೆರೆದಿದೆ',
    in_progress: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
    resolved: 'ಪರಿಹರಿಸಲಾಗಿದೆ',
    closed: 'ಮುಚ್ಚಲಾಗಿದೆ',
    ticketError: 'ಟಿಕೆಟ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
    retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  },

  hi: {
    subtitle: 'छात्र सहायता सहायक',
    home: 'होम',
    updates: 'अपडेट',
    login: 'लॉगिन',
    register: 'रजिस्टर',
    heading: 'आज हम आपकी कैसे मदद कर सकते हैं?',
    placeholder: 'अपनी समस्या यहां लिखें...',
    categories: [
      'परीक्षा और हॉल टिकट',
      'फीस संबंधी समस्याएं',
      'उपस्थिति',
      'प्रमाणपत्र',
    ],
    email: 'छात्र ईमेल',
    password: 'पासवर्ड',
    fullName: 'पूरा नाम',
    usn: 'USN / रोल नंबर',
    confirmPassword: 'पासवर्ड की पुष्टि करें',
    welcome: 'वापसी पर स्वागत',
    create: 'अपना छात्र खाता बनाएं',
    signIn: 'CLARIO जारी रखने के लिए लॉगिन करें।',
    join: 'छात्र सहायता प्राप्त करने के लिए रजिस्टर करें।',
    noAccount: 'खाता नहीं है?',
    haveAccount: 'पहले से खाता है?',
    back: 'होम पर वापस जाएं',
    submitLogin: 'लॉगिन',
    submitRegister: 'खाता बनाएं',
    updatesText: 'आपके सहायता अनुरोध और कैंपस अपडेट यहां दिखाई देंगे।',
    myTickets: 'मेरे सहायता टिकट',
    refresh: 'रिफ्रेश',
    noTickets: 'अभी तक कोई टिकट नहीं है।',
    noTicketsText: 'आपके सहायता अनुरोध यहां दिखाई देंगे।',
    loading: 'टिकट लोड हो रहे हैं...',
    ticketNumber: 'टिकट नंबर',
    submitted: 'जमा करने की तारीख',
    adminResponse: 'एडमिन का जवाब',
    description: 'विवरण',
    open: 'खुला',
    in_progress: 'प्रगति में',
    resolved: 'हल हो गया',
    closed: 'बंद',
    ticketError: 'टिकट लोड नहीं हो सके।',
    retry: 'फिर कोशिश करें',
  },
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail

    if (typeof detail === 'string') return detail

    if (Array.isArray(detail)) {
      return detail.map((item) => item.msg).join(', ')
    }

    if (!error.response) {
      return 'Unable to connect to CLARIO. Check that the backend is running.'
    }

    return 'Unable to process your request. Please try again.'
  }

  return 'Something went wrong. Please try again.'
}

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString()
}

function AdminPortal() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isCheckingSession, setIsCheckingSession] = useState(
    () => Boolean(sessionStorage.getItem(ADMIN_ACCESS_TOKEN_KEY)),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const token = sessionStorage.getItem(ADMIN_ACCESS_TOKEN_KEY)

    if (!token) return

    let active = true

    const restoreAdminSession = async () => {
      try {
        const profile = await fetchAdminProfile(token)

        if (profile.role !== 'admin') {
          sessionStorage.removeItem(ADMIN_ACCESS_TOKEN_KEY)
          if (active) {
            setError('Administrator access is required. Please log in with an admin account.')
          }
          return
        }

        if (active) setAdmin(profile)
      } catch (sessionError) {
        if (
          axios.isAxiosError(sessionError) &&
          (sessionError.response?.status === 401 ||
            sessionError.response?.status === 403)
        ) {
          sessionStorage.removeItem(ADMIN_ACCESS_TOKEN_KEY)
          if (active) {
            setError('Your admin session has expired. Please log in again.')
          }
        } else if (active) {
          setError(getErrorMessage(sessionError))
        }
      } finally {
        if (active) setIsCheckingSession(false)
      }
    }

    void restoreAdminSession()

    return () => {
      active = false
    }
  }, [])

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await axios.post<AdminAuthResponse>(
        api.getUri({ url: '/auth/admin/login' }),
        {
          email: email.trim().toLowerCase(),
          password,
        },
      )
      const profile = await fetchAdminProfile(response.data.access_token)

      if (profile.role !== 'admin') {
        throw new Error('Administrator access is required.')
      }

      sessionStorage.setItem(
        ADMIN_ACCESS_TOKEN_KEY,
        response.data.access_token,
      )
      setAdmin(profile)
      setPassword('')
    } catch (loginError) {
      setError(
        loginError instanceof Error && !axios.isAxiosError(loginError)
          ? loginError.message
          : getErrorMessage(loginError),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLogout = useCallback(() => {
    sessionStorage.removeItem(ADMIN_ACCESS_TOKEN_KEY)
    setAdmin(null)
    setPassword('')
    setError('')
  }, [])

  if (isCheckingSession) {
    return (
      <main className="admin-login-page">
        <p className="admin-login-loading">Checking admin session...</p>
      </main>
    )
  }

  if (admin) {
    const token = sessionStorage.getItem(ADMIN_ACCESS_TOKEN_KEY)

    if (token) {
      return (
        <AdminDashboard
          accessToken={token}
          adminName={admin.full_name}
          onLogout={handleLogout}
        />
      )
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <div className="admin-login-brand">CLARIO</div>
        <p className="admin-login-subtitle">Administration Portal</p>
        <h1>Admin sign in</h1>
        <p className="admin-login-description">
          Sign in to manage student support requests.
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="admin-email">Admin email</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <p className="admin-login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <a className="admin-login-back" href="/">
          Return to student portal
        </a>
      </section>
    </main>
  )
}

function StudentApp() {
  const [language, setLanguage] = useState<Language>('en')
  const [page, setPage] = useState<Page>('home')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [message, setMessage] = useState('')

  const [student, setStudent] = useState<Student | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [usn, setUsn] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const [chatMessages, setChatMessages] = useState<ChatTurn[]>([])
  const [pendingEscalation, setPendingEscalation] = useState<EscalationDraft | null>(null)
  const [escalationSubmitting, setEscalationSubmitting] = useState(false)
  const [escalationError, setEscalationError] = useState('')
  const [lastCreatedTicket, setLastCreatedTicket] = useState<Ticket | null>(null)

  // Ticket states
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [ticketsLoading, setTicketsLoading] = useState(false)
  const [ticketsError, setTicketsError] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)

  const t = translations[language]

  // Restore authenticated student session.
  useEffect(() => {
    const token = sessionStorage.getItem('clario_access_token')

    if (!token) return

    let active = true

    api
      .get<Student>('/auth/me')
      .then((response) => {
        if (active) setStudent(response.data)
      })
      .catch(() => {
        sessionStorage.removeItem('clario_access_token')

        if (active) setStudent(null)
      })

    return () => {
      active = false
    }
  }, [])

  // Fetch tickets whenever the authenticated student opens Updates.
  useEffect(() => {
    if (page !== 'updates' || !student) return

    let active = true

    const fetchTickets = async () => {
      setTicketsLoading(true)
      setTicketsError('')

      try {
        const response = await api.get<Ticket[]>('/tickets/my')

        if (active) {
          setTickets(response.data)
        }
      } catch (error) {
        if (active) {
          setTicketsError(getErrorMessage(error))
        }
      } finally {
        if (active) setTicketsLoading(false)
      }
    }

    fetchTickets()

    return () => {
      active = false
    }
  }, [page, student])

  // Clean up image preview URLs.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const refreshTickets = async () => {
    setTicketsLoading(true)
    setTicketsError('')

    try {
      const response = await api.get<Ticket[]>('/tickets/my')
      setTickets(response.data)
    } catch (error) {
      setTicketsError(getErrorMessage(error))
    } finally {
      setTicketsLoading(false)
    }
  }

  const navigate = (nextPage: Page) => {
    setAuthError('')
    setPage(nextPage)
  }

  const chooseCategory = (category: string) => {
    setSelectedCategory(category)
    setMessage(`${category}: `)
  }

  const handleImageSelection = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]

    event.target.value = ''

    if (!file) return

    setUploadError('')

    const extension = file.name.split('.').pop()?.toLowerCase()
    const expectedMimeType =
      extension === 'png' ? 'image/png' : 'image/jpeg'

    if (
      !['jpg', 'jpeg', 'png'].includes(extension || '') ||
      !ALLOWED_IMAGE_TYPES.includes(file.type) ||
      file.type !== expectedMimeType
    ) {
      setUploadError('Choose a JPG, JPEG, or PNG image.')
      return
    }

    if (file.size === 0) {
      setUploadError('The selected image is empty.')
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setUploadError('Image size must not exceed 5 MB.')
      return
    }

    setSelectedImage(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const removeSelectedImage = () => {
    setSelectedImage(null)
    setPreviewUrl('')
    setUploadError('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const inferTicketCategory = (text: string): EscalationDraft['category'] => {
    const value = text.toLowerCase()
    if (/hall.?ticket|exam|examination|timetable|registration/.test(value)) return 'examination'
    if (/fee|payment|receipt|transaction|refund/.test(value)) return 'fees'
    if (/attendance|absent|present|attendence/.test(value)) return 'attendance'
    if (/certificate|transcript|bonafide|marks card|provisional/.test(value)) return 'certificates'
    return 'other'
  }

  const buildEscalationDraft = (
    turns: ChatTurn[],
    latestReply: string,
  ): EscalationDraft => {
    const userMessages = turns
      .filter((turn) => turn.role === 'user')
      .map((turn) => turn.content.trim())
      .filter(Boolean)
    const assistantMessages = turns
      .filter((turn) => turn.role === 'model')
      .map((turn) => turn.content.trim())
      .filter(Boolean)

    const originalIssue = userMessages[0] || 'Student support request'
    const description = userMessages.join('\n\n').slice(0, 5000)
    const summary = [...assistantMessages, latestReply]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 5000)

    return {
      category: inferTicketCategory(`${selectedCategory} ${description}`),
      subject: originalIssue.replace(/\s+/g, ' ').slice(0, 200).length >= 5
        ? originalIssue.replace(/\s+/g, ' ').slice(0, 200)
        : 'Student support request',
      description: description.length >= 10
        ? description
        : `${description} Student requested further assistance.`,
      ai_summary: summary,
    }
  }

  // Send a message to Gemini.
  const handleMessage = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    const userMessage = message.trim()

    if (!userMessage && !selectedImage) return

    if (!student) {
      navigate('login')
      return
    }

    setUploading(true)
    setUploadError('')
    setEscalationError('')
    setPendingEscalation(null)
    setLastCreatedTicket(null)

    try {
      if (selectedImage) {
        const formData = new FormData()
        formData.append('file', selectedImage)
        formData.append('message', userMessage)
        formData.append(
          'conversation_history',
          JSON.stringify(chatMessages.slice(-10)),
        )
        formData.append('language', language)

        const response = await api.post<ChatResponse>(
          '/chat/analyze-image',
          formData,
        )
        const userTurn: ChatTurn = {
          role: 'user',
          content: userMessage || 'Image attached for analysis.',
        }
        const updatedHistory = [...chatMessages, userTurn]
        const assistantTurn: ChatTurn = {
          role: 'model',
          content: response.data.reply,
        }

        setChatMessages([...updatedHistory, assistantTurn])
        setPendingEscalation(
          buildEscalationDraft(updatedHistory, response.data.reply),
        )
        setMessage('')
        setSelectedCategory('')
        setSelectedImage(null)
        setPreviewUrl('')
        return
      }

      const userTurn: ChatTurn = {
        role: 'user',
        content: userMessage,
      }
      const updatedHistory = [...chatMessages, userTurn]
      const previousHistory = chatMessages.slice(-10)

      setChatMessages(updatedHistory)
      setMessage('')
      setSelectedCategory('')

      const response = await api.post<ChatResponse>('/chat/message', {
        message: userMessage,
        conversation_history: previousHistory,
        language,
      })

      const assistantTurn: ChatTurn = {
        role: 'model',
        content: response.data.reply,
      }

      setChatMessages((previous) => [...previous, assistantTurn])
      setPendingEscalation(buildEscalationDraft(updatedHistory, response.data.reply))
    } catch (error) {
      setUploadError(getErrorMessage(error))
    } finally {
      setUploading(false)
    }
  }

  const confirmIssueResolved = () => {
    setPendingEscalation(null)
    setEscalationError('')
    setChatMessages((previous) => [
      ...previous,
      {
        role: 'model',
        content:
          language === 'kn'
            ? 'ಸಮಸ್ಯೆ ಪರಿಹಾರವಾಗಿದೆ ಎಂದು ತಿಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ಇನ್ನೇನಾದರೂ ಸಹಾಯ ಬೇಕಿದ್ದರೆ ಕೇಳಿ.'
            : language === 'hi'
              ? 'समस्या हल होने की पुष्टि के लिए धन्यवाद। किसी और सहायता की आवश्यकता हो तो बताएं।'
              : 'Thanks for confirming. If you need help with anything else, send another message.',
      },
    ])
  }

  const escalateIssue = async () => {
    if (!pendingEscalation || escalationSubmitting) return

    setEscalationSubmitting(true)
    setEscalationError('')

    try {
      const response = await api.post<Ticket>('/tickets/', pendingEscalation)
      setLastCreatedTicket(response.data)
      setPendingEscalation(null)
      setChatMessages((previous) => [
        ...previous,
        {
          role: 'model',
          content:
            language === 'kn'
              ? `ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಬೆಂಬಲ ತಂಡಕ್ಕೆ ಕಳುಹಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಟಿಕೆಟ್ ಸಂಖ್ಯೆ: **${response.data.ticket_number}**. Updates ವಿಭಾಗದಲ್ಲಿ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಬಹುದು.`
              : language === 'hi'
                ? `आपकी समस्या सहायता टीम को भेज दी गई है। आपका टिकट नंबर: **${response.data.ticket_number}**। आप Updates में इसकी स्थिति देख सकते हैं।`
                : `Your issue has been submitted to the student support team. Your ticket number is **${response.data.ticket_number}**. You can track its status in Updates.`,
        },
      ])
      try {
        const ticketsResponse = await api.get<Ticket[]>('/tickets/my')
        setTickets(ticketsResponse.data)
      } catch {
        // Ticket creation succeeded; Updates can be refreshed separately.
      }
    } catch (error) {
      setEscalationError(getErrorMessage(error))
    } finally {
      setEscalationSubmitting(false)
    }
  }

  // Login and registration.
  const handleAuth = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setAuthError('')

    if (page === 'register' && password !== confirmPassword) {
      setAuthError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      let response

      if (page === 'register') {
        response = await api.post<AuthResponse>(
          '/auth/register',
          {
            full_name: fullName.trim(),
            email: email.trim().toLowerCase(),
            usn: usn.trim().toUpperCase(),
            password,
          },
        )
      } else {
        response = await api.post<AuthResponse>(
          '/auth/login',
          {
            email: email.trim().toLowerCase(),
            password,
          },
        )
      }

      const { access_token, user } = response.data

      sessionStorage.setItem(
        'clario_access_token',
        access_token,
      )

      setStudent(user)
      setPassword('')
      setConfirmPassword('')
      setAuthError('')
      setPage('home')
    } catch (error) {
      setAuthError(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLogout = () => {
    sessionStorage.removeItem('clario_access_token')

    setStudent(null)
    setTickets([])
    setMessage('')
    setSelectedCategory('')
    setSelectedImage(null)
    setPreviewUrl('')
    setAuthError('')
    setChatMessages([])
    setPendingEscalation(null)
    setLastCreatedTicket(null)
    setEscalationError('')
    setPage('home')
  }

  const getStatusColor = (status: Ticket['status']) => {
    switch (status) {
      case 'open':
        return {
          background: '#FFF4E5',
          color: '#9A6700',
        }
      case 'in_progress':
        return {
          background: '#EAF2FF',
          color: '#2457A7',
        }
      case 'resolved':
        return {
          background: '#E7F6EC',
          color: '#18743A',
        }
      case 'closed':
        return {
          background: '#F0F1F3',
          color: '#555B65',
        }
      default:
        return {
          background: '#F0F1F3',
          color: '#555B65',
        }
    }
  }

  const getStatusIcon = (status: Ticket['status']) => {
    switch (status) {
      case 'open':
        return <Clock size={15} />
      case 'in_progress':
        return <RefreshCw size={15} />
      case 'resolved':
        return <CheckCircle2 size={15} />
      case 'closed':
        return <CheckCircle2 size={15} />
      default:
        return <AlertCircle size={15} />
    }
  }

  return (
    <div className="clario-app">
      <header className="navbar">
        <button
          className="brand"
          onClick={() => navigate('home')}
        >
          <span className="brand-name">CLARIO</span>
          <span className="brand-divider" />
          <span className="brand-subtitle">{t.subtitle}</span>
        </button>

        <nav className="nav-links">
          <button
            className={
              page === 'home' ? 'nav-link active' : 'nav-link'
            }
            onClick={() => navigate('home')}
          >
            {t.home}
          </button>

          <button
            className={
              page === 'updates'
                ? 'nav-link active'
                : 'nav-link'
            }
            onClick={() => navigate(student ? 'updates' : 'login')}
          >
            {t.updates}
          </button>
        </nav>

        <div className="header-actions">
          <label className="language-control">
            <select
              aria-label="Choose language"
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as Language)
              }
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>
            <ChevronDown size={16} />
          </label>

          {student ? (
            <>
              <span>{student.full_name}</span>
              <button
                className="register-button"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                className="login-button"
                onClick={() => navigate('login')}
              >
                {t.login}
              </button>

              <button
                className="register-button"
                onClick={() => navigate('register')}
              >
                {t.register}
              </button>
            </>
          )}
        </div>
      </header>

      <main className="main-content">
        {page === 'home' && (
          <section className="chat-home">
            <h1>{t.heading}</h1>

            <div className="category-row">
              {t.categories.map((category) => (
                <button
                  key={category}
                  className={
                    selectedCategory === category
                      ? 'category-link selected'
                      : 'category-link'
                  }
                  onClick={() => chooseCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            {chatMessages.length > 0 && (
              <div
                style={{
                  width: '100%',
                  maxWidth: '850px',
                  margin: '25px auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  textAlign: 'left',
                }}
              >
                {chatMessages.map((item, index) => (
                  <div
                    key={index}
                    style={{
                      alignSelf:
                        item.role === 'user'
                          ? 'flex-end'
                          : 'flex-start',
                      maxWidth: '85%',
                      padding: '14px 18px',
                      borderRadius: '12px',
                      background:
                        item.role === 'user'
                          ? '#172240'
                          : '#D5DAE6',
                      color:
                        item.role === 'user'
                          ? '#FFFFFF'
                          : '#172240',
                      whiteSpace: 'pre-wrap',
                      lineHeight: 1.6,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        marginBottom: '6px',
                        opacity: 0.75,
                      }}
                    >
                      {item.role === 'user' ? 'You' : 'CLARIO AI'}
                    </div>

                    <ReactMarkdown
                      components={{
                        a: ({ children, href }) => (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {item.content}
                    </ReactMarkdown>
                  </div>
                ))}
              </div>
            )}

            {pendingEscalation && (
              <div
                role="group"
                aria-label="Confirm whether the issue is resolved"
                style={{
                  width: '100%',
                  maxWidth: '850px',
                  margin: '0 auto 18px',
                  padding: '18px 20px',
                  border: '1px solid #D5DAE6',
                  borderRadius: '12px',
                  background: '#FFFFFF',
                  textAlign: 'left',
                }}
              >
                <p style={{ margin: '0 0 13px', color: '#172240', fontWeight: 600 }}>
                  {language === 'kn'
                    ? 'ನಿಮ್ಮ ಸಮಸ್ಯೆ ಪರಿಹಾರವಾಗಿದೆಯೇ?'
                    : language === 'hi'
                      ? 'क्या आपकी समस्या हल हो गई है?'
                      : 'Did these steps resolve your issue?'}
                </p>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={confirmIssueResolved}
                    disabled={escalationSubmitting}
                    style={{
                      padding: '10px 20px',
                      border: '1px solid #172240',
                      borderRadius: '7px',
                      background: '#172240',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                    }}
                  >
                    {language === 'kn' ? 'ಹೌದು' : language === 'hi' ? 'हाँ' : 'Yes, resolved'}
                  </button>
                  <button
                    type="button"
                    onClick={escalateIssue}
                    disabled={escalationSubmitting}
                    style={{
                      padding: '10px 20px',
                      border: '1px solid #D5DAE6',
                      borderRadius: '7px',
                      background: '#FFFFFF',
                      color: '#172240',
                      cursor: escalationSubmitting ? 'wait' : 'pointer',
                    }}
                  >
                    {escalationSubmitting
                      ? (language === 'kn' ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...' : language === 'hi' ? 'भेजा जा रहा है...' : 'Submitting...')
                      : (language === 'kn' ? 'ಇಲ್ಲ, ಸಹಾಯ ಬೇಕು' : language === 'hi' ? 'नहीं, सहायता चाहिए' : 'No, create a support ticket')}
                  </button>
                </div>
                {escalationError && (
                  <p role="alert" style={{ color: '#172240', margin: '12px 0 0' }}>
                    {escalationError}
                  </p>
                )}
              </div>
            )}

            {lastCreatedTicket && (
              <div
                style={{
                  width: '100%',
                  maxWidth: '850px',
                  margin: '0 auto 16px',
                  padding: '12px 16px',
                  borderRadius: '9px',
                  background: '#D5DAE6',
                  color: '#172240',
                  fontSize: '13px',
                }}
              >
                Ticket created: <strong>{lastCreatedTicket.ticket_number}</strong>
              </div>
            )}

            {uploading && (
              <p
                style={{
                  textAlign: 'center',
                  color: '#858990',
                }}
              >
                CLARIO is preparing your response...
              </p>
            )}

            {previewUrl && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  margin: '12px 0',
                  padding: '10px',
                  border: '1px solid #D5DAE6',
                  borderRadius: '10px',
                  width: 'fit-content',
                }}
              >
                <img
                  src={previewUrl}
                  alt="Selected attachment preview"
                  style={{
                    width: '90px',
                    height: '75px',
                    objectFit: 'cover',
                    borderRadius: '7px',
                  }}
                />

                <div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                    }}
                  >
                    {selectedImage?.name}
                  </div>

                  <div
                    style={{
                      fontSize: '12px',
                      color: '#858990',
                    }}
                  >
                    {selectedImage
                      ? `${(selectedImage.size / 1024).toFixed(1)} KB`
                      : ''}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeSelectedImage}
                  aria-label="Remove selected image"
                  title="Remove image"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#172240',
                    padding: '6px',
                  }}
                >
                  <X size={19} />
                </button>
              </div>
            )}

            <form
              className="message-form"
              onSubmit={handleMessage}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                onChange={handleImageSelection}
                style={{ display: 'none' }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach image"
                title="Attach JPG or PNG image (maximum 5 MB)"
                disabled={uploading}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#172240',
                  cursor: 'pointer',
                  padding: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Paperclip size={21} />
              </button>

              <input
                type="text"
                value={message}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
                placeholder={t.placeholder}
                aria-label="Describe your issue"
                disabled={uploading}
              />

              <button
                type="submit"
                className="send-button"
                disabled={
                  uploading ||
                  (!message.trim() && !selectedImage)
                }
                aria-label="Send request"
              >
                {uploading ? (
                  <span style={{ fontSize: '12px' }}>...</span>
                ) : (
                  <Send size={21} />
                )}
              </button>
            </form>

            <div
              style={{
                fontSize: '12px',
                color: '#858990',
                marginTop: '8px',
              }}
            >
              <ImageIcon
                size={13}
                style={{
                  verticalAlign: 'middle',
                  marginRight: '5px',
                }}
              />
              JPG or PNG only · Maximum 5 MB
            </div>

            {uploadError && (
              <p
                role="alert"
                style={{
                  color: '#172240',
                  marginTop: '10px',
                }}
              >
                {uploadError}
              </p>
            )}
          </section>
        )}

        {/* LOGIN */}
        {page === 'login' && (
          <section className="auth-section">
            <button
              className="back-button"
              onClick={() => navigate('home')}
            >
              <ArrowLeft size={17} /> {t.back}
            </button>

            <div className="auth-card">
              <h1>{t.welcome}</h1>
              <p>{t.signIn}</p>

              <form onSubmit={handleAuth}>
                <label>{t.email}</label>
                <input
                  type="email"
                  placeholder="student@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />

                <label>{t.password}</label>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  required
                />

                {authError && (
                  <p role="alert">{authError}</p>
                )}

                <button
                  className="auth-submit"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Please wait...'
                    : t.submitLogin}
                </button>
              </form>

              <div className="auth-switch">
                {t.noAccount}{' '}
                <button onClick={() => navigate('register')}>
                  {t.register}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* REGISTER */}
        {page === 'register' && (
          <section className="auth-section">
            <button
              className="back-button"
              onClick={() => navigate('home')}
            >
              <ArrowLeft size={17} /> {t.back}
            </button>

            <div className="auth-card">
              <h1>{t.create}</h1>
              <p>{t.join}</p>

              <form onSubmit={handleAuth}>
                <label>{t.fullName}</label>
                <input
                  type="text"
                  placeholder="Enter full name"
                  value={fullName}
                  onChange={(event) =>
                    setFullName(event.target.value)
                  }
                  required
                />

                <label>{t.email}</label>
                <input
                  type="email"
                  placeholder="student@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />

                <label>{t.usn}</label>
                <input
                  type="text"
                  placeholder="Enter USN"
                  value={usn}
                  onChange={(event) => setUsn(event.target.value)}
                  required
                />

                <label>{t.password}</label>
                <input
                  type="password"
                  placeholder="Create password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  minLength={8}
                  required
                />

                <label>{t.confirmPassword}</label>
                <input
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(event.target.value)
                  }
                  minLength={8}
                  required
                />

                {authError && (
                  <p role="alert">{authError}</p>
                )}

                <button
                  className="auth-submit"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Please wait...'
                    : t.submitRegister}
                </button>
              </form>

              <div className="auth-switch">
                {t.haveAccount}{' '}
                <button onClick={() => navigate('login')}>
                  {t.login}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* STUDENT UPDATES AND TICKETS */}
        {page === 'updates' && (
          <section className="secondary-section">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                marginBottom: '12px',
              }}
            >
              <h1>{t.updates}</h1>

              <button
                type="button"
                onClick={refreshTickets}
                disabled={ticketsLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 15px',
                  border: '1px solid #D5DAE6',
                  borderRadius: '8px',
                  background: '#FFFFFF',
                  color: '#172240',
                  cursor: ticketsLoading ? 'wait' : 'pointer',
                }}
              >
                <RefreshCw size={15} />
                {t.refresh}
              </button>
            </div>

            <p>{t.updatesText}</p>

            {student && (
              <p>Signed in as {student.full_name}</p>
            )}

            <div
              style={{
                width: '100%',
                maxWidth: '850px',
                margin: '28px auto',
                textAlign: 'left',
              }}
            >
              <h2
                style={{
                  fontSize: '21px',
                  color: '#172240',
                  marginBottom: '20px',
                }}
              >
                {t.myTickets}
              </h2>

              {ticketsLoading && (
                <p style={{ color: '#858990' }}>
                  {t.loading}
                </p>
              )}

              {ticketsError && (
                <div
                  role="alert"
                  style={{
                    padding: '16px',
                    border: '1px solid #D5DAE6',
                    borderRadius: '10px',
                    color: '#172240',
                    background: '#D5DAE6',
                    marginBottom: '16px',
                  }}
                >
                  <p>{t.ticketError}</p>
                  <p>{ticketsError}</p>

                  <button
                    type="button"
                    onClick={refreshTickets}
                    style={{
                      marginTop: '8px',
                      padding: '8px 14px',
                      borderRadius: '7px',
                      border: '1px solid #D5DAE6',
                      background: '#FFFFFF',
                      cursor: 'pointer',
                    }}
                  >
                    {t.retry}
                  </button>
                </div>
              )}

              {!ticketsLoading &&
                !ticketsError &&
                tickets.length === 0 && (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '42px 20px',
                      border: '1px solid #D5DAE6',
                      borderRadius: '12px',
                      background: '#FFFFFF',
                    }}
                  >
                    <TicketIcon
                      size={34}
                      color="#858990"
                    />
                    <h3
                      style={{
                        color: '#172240',
                        marginTop: '12px',
                      }}
                    >
                      {t.noTickets}
                    </h3>
                    <p style={{ color: '#858990' }}>
                      {t.noTicketsText}
                    </p>
                  </div>
                )}

              {!ticketsLoading &&
                tickets.map((ticket) => {
                  const statusStyle = getStatusColor(ticket.status)

                  return (
                    <article
                      key={ticket.id}
                      style={{
                        background: '#FFFFFF',
                        border: '1px solid #D5DAE6',
                        borderRadius: '12px',
                        padding: '20px',
                        marginBottom: '16px',
                        boxShadow: '0 2px 8px rgba(23,34,64,0.04)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          flexWrap: 'wrap',
                          gap: '12px',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontSize: '12px',
                              color: '#858990',
                              marginBottom: '5px',
                            }}
                          >
                            {t.ticketNumber}
                          </div>

                          <strong
                            style={{
                              color: '#172240',
                              fontSize: '15px',
                            }}
                          >
                            {ticket.ticket_number}
                          </strong>
                        </div>

                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '7px 11px',
                            borderRadius: '20px',
                            fontSize: '12px',
                            fontWeight: 600,
                            background: statusStyle.background,
                            color: statusStyle.color,
                          }}
                        >
                          {getStatusIcon(ticket.status)}
                          {t[ticket.status]}
                        </span>
                      </div>

                      <h3
                        style={{
                          color: '#172240',
                          fontSize: '17px',
                          margin: '17px 0 9px',
                        }}
                      >
                        {ticket.subject}
                      </h3>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '12px',
                          color: '#858990',
                          fontSize: '12px',
                          marginBottom: '15px',
                        }}
                      >
                        <span>
                          Category: {ticket.category}
                        </span>
                        <span>
                          {t.submitted}: {formatDate(ticket.created_at)}
                        </span>
                      </div>

                      <div
                        style={{
                          color: '#172240',
                          fontSize: '14px',
                          lineHeight: 1.6,
                        }}
                      >
                        <strong>{t.description}</strong>
                        <p style={{ marginTop: '5px' }}>
                          {ticket.description}
                        </p>
                      </div>

                      {ticket.ai_summary && (
                        <div
                          style={{
                            marginTop: '14px',
                            padding: '12px',
                            background: '#D5DAE6',
                            borderRadius: '8px',
                            fontSize: '13px',
                            lineHeight: 1.6,
                          }}
                        >
                          <strong>AI Summary</strong>
                          <p style={{ marginTop: '5px' }}>
                            {ticket.ai_summary}
                          </p>
                        </div>
                      )}

                      {ticket.admin_response && (
                        <div
                          style={{
                            marginTop: '14px',
                            padding: '13px',
                            borderLeft: '3px solid #172240',
                            background: '#D5DAE6',
                            borderRadius: '5px',
                            fontSize: '13px',
                            lineHeight: 1.6,
                          }}
                        >
                          <strong>{t.adminResponse}</strong>
                          <p style={{ marginTop: '5px' }}>
                            {ticket.admin_response}
                          </p>
                        </div>
                      )}

                      <div
                        style={{
                          marginTop: '14px',
                          paddingTop: '10px',
                          borderTop: '1px solid #D5DAE6',
                          color: '#858990',
                          fontSize: '11px',
                        }}
                      >
                        Last updated: {formatDate(ticket.updated_at)}
                      </div>
                    </article>
                  )
                })}
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <span>CLARIO</span>
        <span>Student Support Assistant</span>
        <a className="admin-access-link" href="/admin">Admin access</a>
        <span>© 2026 CLARIO</span>
      </footer>
    </div>
  )
}

function App() {
  const isAdminPath = window.location.pathname.replace(/\/+$/, '') === '/admin'

  return isAdminPath ? <AdminPortal /> : <StudentApp />
}

export default App
