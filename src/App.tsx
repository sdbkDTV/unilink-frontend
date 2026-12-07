import { useState, useEffect, useCallback } from 'react'
import type { TabType, User, ProjectCard as ProjectCardType, Application } from './types'
import type { PostingSummary, PostingType, Technology, Application as ApiApplication } from './api/types'
import {
  tokens,
  getMyProfile,
  getFeed,
  createPosting,
  cancelPosting,
  applyToPosting,
  getMyApplications,
  withdrawApplication,
  savePosting,
  unsavePosting,
  getSavedPostings,
  getPendingCount,
  authApi,
  parseError,
  hasAdminRole,
  type FeedParams
} from './api'

import { Navbar } from './components/Navbar'
import { ProjectDetailModal } from './components/ProjectDetailModal'
import { IncomingApplicationsModal } from './components/IncomingApplicationsModal'

import { AuthView } from './views/AuthView'
import { VerifyEmailView } from './views/VerifyEmailView'
import { ResetPasswordView } from './views/ResetPasswordView'
import { HomeView } from './views/HomeView'
import { CreateProjectView } from './views/CreateProjectView'
import { ProfileView } from './views/ProfileView'
import { SavedProjectsView } from './views/SavedProjectsView'
import { ApplicationsView } from './views/ApplicationsView'
import { MyPostingsView } from './views/MyPostingsView'
import { SettingsView } from './views/SettingsView'
import { AdminSecurityView } from './views/AdminSecurityView'
import { PlaceholderView } from './views/PlaceholderView'

import './styles/global.css'

const mapPostingSummaryToCard = (p: PostingSummary): ProjectCardType => ({
  id: p.id,
  title: p.title,
  department: p.owner.department,
  technology: p.technologies.map((t: Technology) => t.name),
  company: p.organizationName || p.owner.university,
  description: p.shortDescription,
  authorName: p.owner.fullName,
  ownerId: p.owner.id,
  type: p.type,
  open: p.open,
  deadline: p.deadline,
  roles: p.roles?.map((r) => ({
    id: r.id,
    role: r.role,
    requiredCount: r.requiredCount,
    remainingCount: r.remainingCount,
    acceptedCount: r.acceptedCount,
  })),
})

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(tokens.getAccess())
  })

  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [activeTab, setActiveTab] = useState<TabType>(() =>
    window.location.pathname === '/admin' ? 'Admin' : 'Anasayfa'
  )

  // Sunucu tek veri kaynağı: başlangıçta boş listeler
  const [projects, setProjects] = useState<ProjectCardType[]>([])
  const [savedProjectIds, setSavedProjectIds] = useState<(string | number)[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [pendingCount, setPendingCount] = useState<number>(0)

  // Akış filtreleme ve sayfalama durumları
  const [feedParams, setFeedParams] = useState<FeedParams>({})
  const [feedPage, setFeedPage] = useState<number>(0)
  const [hasMoreFeed, setHasMoreFeed] = useState<boolean>(false)
  const [isLoadingFeed, setIsLoadingFeed] = useState<boolean>(() => Boolean(tokens.getAccess()))
  const [isLoadingMoreFeed, setIsLoadingMoreFeed] = useState<boolean>(false)

  // Modallar
  const [inspectingProject, setInspectingProject] = useState<ProjectCardType | null>(null)
  const [incomingModalProject, setIncomingModalProject] = useState<ProjectCardType | null>(null)

  // Kullanıcıya özel yan verileri çek (rozet, başvurular, kaydedilenler)
  const loadUserSideData = useCallback(() => {
    getPendingCount()
      .then((count) => setPendingCount(count))
      .catch(() => {})

    getMyApplications()
      .then((page) => {
        if (page && page.content) {
          const mappedApps: Application[] = page.content.map((app: ApiApplication) => ({
            id: app.id,
            projectId: app.posting.id,
            projectTitle: app.posting.title,
            company: 'UniLink Ekibi',
            appliedAt: new Date(app.createdAt).toLocaleDateString('tr-TR'),
            status:
              app.status === 'ACCEPTED'
                ? 'Kabul Edildi'
                : app.status === 'REJECTED'
                ? 'Reddedildi'
                : app.status === 'WITHDRAWN'
                ? 'Geri çekildi'
                : 'Beklemede',
          }))
          setApplications(mappedApps)
        }
      })
      .catch(() => {})

    getSavedPostings(0, 50)
      .then((page) => {
        if (page && page.content) {
          const ids = page.content.map((p) => p.id)
          setSavedProjectIds(ids)
        }
      })
      .catch(() => {})
  }, [])

  // 1. Sayfa ilk açıldığında: Token varsa kullanıcı profilini çek
  useEffect(() => {
    if (!tokens.getAccess()) return

    let cancelled = false
    getMyProfile()
      .then((profile) => {
        if (cancelled) return
        setCurrentUser({
          id: profile.userId,
          name: profile.fullName,
          email: profile.email,
          department: profile.department,
          university: profile.university,
          bio: profile.bio,
          githubUrl: profile.githubUrl,
          linkedinUrl: profile.linkedinUrl,
        })
        setIsAuthenticated(true)
      })
      .catch(() => {
        if (cancelled) return
        tokens.clear()
        setCurrentUser(null)
        setIsAuthenticated(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  // 2. Oturum açıldığında yan verileri yükle
  useEffect(() => {
    if (isAuthenticated) {
      loadUserSideData()
    }
  }, [isAuthenticated, loadUserSideData])

  // 3. İlan akışını filtrelerle sunucudan çek
  useEffect(() => {
    if (!isAuthenticated) return

    let cancelled = false

    getFeed({ ...feedParams, page: 0, size: 12 })
      .then((page) => {
        if (cancelled) return
        if (page && page.content) {
          setProjects(page.content.map(mapPostingSummaryToCard))
          setFeedPage(page.page ?? 0)
          setHasMoreFeed(Boolean(page.hasNext))
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const parsed = parseError(err)
        console.warn('Backend akışı alınamadı:', parsed.message)
      })
      .finally(() => {
        if (!cancelled) setIsLoadingFeed(false)
      })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, feedParams])

  // 4. Bekleyen başvuru rozetini 60 saniyede bir güncelle (rate limit korumalı)
  useEffect(() => {
    if (!isAuthenticated) return

    const intervalId = setInterval(() => {
      getPendingCount()
        .then((count) => setPendingCount(count))
        .catch(() => {})
    }, 60000)

    return () => clearInterval(intervalId)
  }, [isAuthenticated])

  const handleFiltersChange = useCallback((next: FeedParams) => {
    setIsLoadingFeed(true)
    setFeedParams(next)
  }, [])

  // Daha fazla ilan yükle (sayfalama)
  const handleLoadMoreFeed = async () => {
    if (isLoadingMoreFeed || !hasMoreFeed) return
    setIsLoadingMoreFeed(true)
    try {
      const nextPage = feedPage + 1
      const page = await getFeed({ ...feedParams, page: nextPage, size: 12 })
      if (page && page.content) {
        const mapped = page.content.map(mapPostingSummaryToCard)
        setProjects((prev) => [...prev, ...mapped])
        setFeedPage(page.page ?? nextPage)
        setHasMoreFeed(Boolean(page.hasNext))
      }
    } catch (err: unknown) {
      const parsed = parseError(err)
      console.warn('Sonraki sayfa yüklenemedi:', parsed.message)
    } finally {
      setIsLoadingMoreFeed(false)
    }
  }

  // Yeni ilan oluşturma
  const handleCreateProject = async (newProject: ProjectCardType) => {
    const postingType: PostingType =
      newProject.type === 'COMPETITION' || newProject.type === 'STARTUP'
        ? newProject.type
        : 'PROJECT'

    const created = await createPosting({
      type: postingType,
      title: newProject.title,
      description: newProject.description,
      deadline: newProject.deadline || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      roles:
        newProject.roles && newProject.roles.length > 0
          ? newProject.roles.map((r) => ({ role: r.role, requiredCount: r.requiredCount }))
          : [{ role: 'Geliştirici', requiredCount: 1 }],
      technologies: newProject.technology,
      organizationName: newProject.company,
    })

    const mapped: ProjectCardType = {
      id: created.id,
      title: created.title,
      department: created.owner.department,
      technology: created.technologies.map((t: Technology) => t.name),
      company: created.organizationName || created.owner.university,
      description: created.description,
      authorName: created.owner.fullName,
      ownerId: created.owner.id,
      type: created.type,
      open: created.open,
      deadline: created.deadline,
      roles: created.roles?.map((r) => ({
        id: r.id,
        role: r.role,
        requiredCount: r.requiredCount,
        remainingCount: r.remainingCount,
        acceptedCount: r.acceptedCount,
      })),
    }
    setProjects((prev) => [mapped, ...prev])
    setActiveTab('Anasayfa')
  }

  const isIdSaved = (id: string | number) =>
    savedProjectIds.some((favId) => String(favId) === String(id))

  // Favorilere ekle / çıkar
  const toggleSaveProject = async (id: string | number) => {
    const isSaved = isIdSaved(id)
    if (isSaved) {
      setSavedProjectIds((prev) => prev.filter((favId) => String(favId) !== String(id)))
      if (typeof id === 'string') {
        unsavePosting(id).catch(() => {})
      }
    } else {
      setSavedProjectIds((prev) => [...prev, id])
      if (typeof id === 'string') {
        savePosting(id).catch(() => {})
      }
    }
  }

  // Başvuru yapma
  const handleApply = async (project: ProjectCardType, roleIds: string[] = [], message?: string) => {
    if (applications.some((a) => a.projectId === project.id)) return

    try {
      if (typeof project.id === 'string') {
        await applyToPosting(project.id, {
          message: message || 'Projeye katılmak istiyorum.',
          roleIds,
        })
      }
    } catch (err: unknown) {
      const parsed = parseError(err)
      console.warn('Backend başvurusu başarısız:', parsed.message)
      throw new Error(parsed.message, { cause: err })
    }

    const newApp: Application = {
      id: Date.now(),
      projectId: project.id,
      projectTitle: project.title,
      company: project.company,
      appliedAt: new Date().toLocaleDateString('tr-TR'),
      status: 'Beklemede',
    }
    setApplications((prev) => [newApp, ...prev])
  }

  // Başvuru iptal etme / geri çekme
  const handleCancelApplication = async (id: string | number) => {
    if (typeof id === 'string') {
      withdrawApplication(id).catch(() => {})
    }
    setApplications((prev) => prev.filter((a) => a.id !== id))
  }

  // İlan iptal etme (silme)
  const handleDeleteProject = async (id: string | number) => {
    try {
      if (typeof id === 'string') {
        await cancelPosting(id)
      }
    } catch (err: unknown) {
      console.warn('Backend ilan iptali başarısız:', err)
    }
    setProjects((prev) => prev.filter((p) => p.id !== id))
    setSavedProjectIds((prev) => prev.filter((favId) => favId !== id))
  }

  // Çıkış yapma
  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch {
      // Çıkış hatası olsa bile token'ları temizle
    }
    tokens.clear()
    localStorage.removeItem('unilink_projects')
    localStorage.removeItem('unilink_saved_ids')
    localStorage.removeItem('unilink_applications')
    setProjects([])
    setSavedProjectIds([])
    setApplications([])
    setPendingCount(0)
    setFeedParams({})
    setCurrentUser(null)
    setIsAuthenticated(false)
    setActiveTab('Anasayfa')
  }

  // --- E-posta doğrulama sayfası ---
  if (window.location.pathname === '/verify-email') {
    return (
      <VerifyEmailView
        onGoLogin={() => {
          window.history.replaceState({}, '', '/')
          window.location.href = '/'
        }}
      />
    )
  }

  // --- Şifre sıfırlama sayfası ---
  if (window.location.pathname === '/reset-password') {
    return (
      <ResetPasswordView
        onGoLogin={() => {
          window.history.replaceState({}, '', '/')
          window.location.href = '/'
        }}
      />
    )
  }

  // --- Giriş sayfası ---
  if (!isAuthenticated) {
    return (
      <AuthView
        onSuccess={(u) => {
          setCurrentUser(u)
          setIsLoadingFeed(true)
          setIsAuthenticated(true)
        }}
      />
    )
  }

  // Profil yüklenene kadar iskelet ekranı göster
  if (!currentUser) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center', color: '#64748b' }}>
          <div style={{ fontSize: '28px', marginBottom: '12px' }}>⏳</div>
          <p style={{ fontSize: '15px', fontWeight: 500 }}>Profiliniz yükleniyor...</p>
        </div>
      </div>
    )
  }

  const savedProjects = projects.filter((p) => isIdSaved(p.id))
  const userProjects = projects.filter((p) =>
    currentUser.id && p.ownerId ? p.ownerId === currentUser.id : p.authorName === currentUser.name
  )

  const isAdmin = hasAdminRole()

  return (
    <div className="app-container">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        savedCount={savedProjects.length}
        pendingCount={pendingCount}
        isAdmin={isAdmin}
        onLogout={handleLogout}
      />

      <main className="main-content">
        {activeTab === 'Anasayfa' && (
          <HomeView
            projects={projects}
            savedProjectIds={savedProjectIds}
            filters={feedParams}
            onFiltersChange={handleFiltersChange}
            isLoading={isLoadingFeed}
            isLoadingMore={isLoadingMoreFeed}
            hasMore={hasMoreFeed}
            onLoadMore={handleLoadMoreFeed}
            onToggleSave={toggleSaveProject}
            onInspect={setInspectingProject}
          />
        )}
        {activeTab === 'İlan aç' && (
          <CreateProjectView
            authorName={currentUser.name}
            defaultUniversity={currentUser.university}
            onCreate={handleCreateProject}
          />
        )}
        {activeTab === 'Profil' && (
          <ProfileView
            user={currentUser}
            userProjects={userProjects}
            onInspect={setInspectingProject}
            onUserUpdated={setCurrentUser}
          />
        )}
        {activeTab === 'İlanlarım' && (
          <MyPostingsView
            currentUserId={currentUser.id}
            currentUserName={currentUser.name}
            allProjects={projects}
            onInspect={setInspectingProject}
            onOpenIncomingApplications={(proj) => {
              setInspectingProject(null)
              setIncomingModalProject(proj)
            }}
            onDeleteProject={handleDeleteProject}
          />
        )}
        {activeTab === 'Kaydedilenler' && (
          <SavedProjectsView savedProjects={savedProjects} onToggleSave={toggleSaveProject} onInspect={setInspectingProject} />
        )}
        {activeTab === 'Başvurular' && (
          <ApplicationsView applications={applications} onCancelApplication={handleCancelApplication} />
        )}
        {activeTab === 'Settings' && (
          <SettingsView user={currentUser} />
        )}
        {activeTab === 'Admin' && (
          <AdminSecurityView />
        )}
        {activeTab !== 'Anasayfa' &&
          activeTab !== 'İlan aç' &&
          activeTab !== 'Profil' &&
          activeTab !== 'İlanlarım' &&
          activeTab !== 'Kaydedilenler' &&
          activeTab !== 'Başvurular' &&
          activeTab !== 'Settings' &&
          activeTab !== 'Admin' && <PlaceholderView tab={activeTab} />}
      </main>

      {inspectingProject && (
        <ProjectDetailModal
          project={inspectingProject}
          currentUserId={currentUser.id}
          currentUserName={currentUser.name}
          onClose={() => setInspectingProject(null)}
          isSaved={isIdSaved(inspectingProject.id)}
          onToggleSave={toggleSaveProject}
          isApplied={applications.some((a) => a.projectId === inspectingProject.id)}
          onApply={handleApply}
          onDeleteProject={handleDeleteProject}
          onOpenIncomingApplications={(proj) => {
            setInspectingProject(null)
            setIncomingModalProject(proj)
          }}
        />
      )}

      {incomingModalProject && (
        <IncomingApplicationsModal
          project={incomingModalProject}
          onClose={() => setIncomingModalProject(null)}
          onActionComplete={() => {
            getPendingCount().then((count) => setPendingCount(count)).catch(() => {})
          }}
        />
      )}
    </div>
  )
}
