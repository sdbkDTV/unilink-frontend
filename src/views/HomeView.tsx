import React, { useState, useEffect, useRef } from 'react'
import type { ProjectCard as ProjectCardType } from '../types'
import type { FeedParams, PostingType } from '../api'
import { ProjectCard } from '../components/ProjectCard'
import { useClickOutside } from '../hooks/useClickOutside'

const PREDEFINED_DEPARTMENTS = [
  'Bilgisayar Mühendisliği',
  'Yazılım Mühendisliği',
  'Yapay Zeka ve Veri Mühendisliği',
  'Elektrik-Elektronik Mühendisliği',
  'Endüstri Mühendisliği',
  'Makine Mühendisliği',
  'Mimarlık',
  'Grafik Tasarım',
  'İşletme',
  'Yönetim Bilişim Sistemleri',
]

interface HomeViewProps {
  projects: ProjectCardType[]
  savedProjectIds: (string | number)[]
  filters: FeedParams
  onFiltersChange: (next: FeedParams) => void
  isLoading: boolean
  isLoadingMore: boolean
  hasMore: boolean
  onLoadMore: () => void
  onToggleSave: (id: string | number) => void
  onInspect: (project: ProjectCardType) => void
}

export const HomeView: React.FC<HomeViewProps> = ({
  projects,
  savedProjectIds,
  filters,
  onFiltersChange,
  isLoading,
  isLoadingMore,
  hasMore,
  onLoadMore,
  onToggleSave,
  onInspect,
}) => {
  const [searchInput, setSearchInput] = useState(filters.query ?? '')
  const [roleInput, setRoleInput] = useState(filters.role ?? '')
  const [techInput, setTechInput] = useState(filters.technologies?.join(', ') ?? '')
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const filterRef = useRef<HTMLDivElement>(null)

  useClickOutside(filterRef, () => {
    if (isFilterOpen) setIsFilterOpen(false)
  })

  // Debounced server-side search for query, role, and technologies (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      const nextQuery = searchInput.trim() || undefined
      const nextRole = roleInput.trim() || undefined
      const parsedTechs = techInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10)
      const nextTechs = parsedTechs.length > 0 ? parsedTechs : undefined

      const currentTechKey = filters.technologies?.join(',') ?? ''
      const nextTechKey = nextTechs?.join(',') ?? ''

      if (
        nextQuery !== filters.query ||
        nextRole !== filters.role ||
        nextTechKey !== currentTechKey
      ) {
        onFiltersChange({
          ...filters,
          query: nextQuery,
          role: nextRole,
          technologies: nextTechs,
        })
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchInput, roleInput, techInput, filters, onFiltersChange])

  const activeFilterCount = [
    filters.department,
    filters.type,
    filters.role,
    filters.technologies?.length ? 'tech' : undefined,
    filters.hasVacancy ? 'vacancy' : undefined,
    filters.sort && filters.sort !== 'NEWEST' ? filters.sort : undefined,
  ].filter(Boolean).length

  const hasAnyFilter = Boolean(filters.query || activeFilterCount > 0)

  const handleClearFilters = () => {
    setSearchInput('')
    setRoleInput('')
    setTechInput('')
    onFiltersChange({})
    setIsFilterOpen(false)
  }

  return (
    <div>
      <div className="top-bar" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <div ref={filterRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className={`filter-btn ${activeFilterCount > 0 ? 'active' : ''}`}
            onClick={() => setIsFilterOpen(!isFilterOpen)}
          >
            Filtrele ⚙️ {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>

          {isFilterOpen && (
            <div className="filter-dropdown" style={{ minWidth: '280px', padding: '16px', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#4b5563', marginBottom: '4px' }}>
                  Bölüm
                </label>
                <select
                  value={filters.department ?? ''}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      department: e.target.value || undefined,
                    })
                  }
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '13px' }}
                >
                  <option value="">Tüm Bölümler</option>
                  {PREDEFINED_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#4b5563', marginBottom: '4px' }}>
                  Aranan Rol
                </label>
                <input
                  type="text"
                  placeholder="Örn: Backend, UI/UX"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#4b5563', marginBottom: '4px' }}>
                  Teknolojiler (virgülle ayırın)
                </label>
                <input
                  type="text"
                  placeholder="Örn: Java, React"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#4b5563', marginBottom: '4px' }}>
                  Sıralama
                </label>
                <select
                  value={filters.sort ?? 'NEWEST'}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      sort: e.target.value as 'NEWEST' | 'DEADLINE',
                    })
                  }
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '13px' }}
                >
                  <option value="NEWEST">En Yeni İlanlar</option>
                  <option value="DEADLINE">Son Tarihi En Yakın</option>
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#374151', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(filters.hasVacancy)}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      hasVacancy: e.target.checked ? true : undefined,
                    })
                  }
                />
                Sadece boş yeri olanlar
              </label>

              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  style={{
                    padding: '8px',
                    borderRadius: '6px',
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Filtreleri Temizle
                </button>
              )}
            </div>
          )}
        </div>

        <select
          value={filters.type ?? ''}
          onChange={(e) =>
            onFiltersChange({
              ...filters,
              type: (e.target.value || undefined) as PostingType | undefined,
            })
          }
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            border: '1px solid #d1d5db',
            backgroundColor: '#ffffff',
            fontSize: '14px',
            fontWeight: 500,
            color: '#374151',
            cursor: 'pointer',
          }}
        >
          <option value="">Tüm Türler</option>
          <option value="PROJECT">🎓 Proje</option>
          <option value="COMPETITION">🏆 Yarışma</option>
          <option value="STARTUP">🚀 Girişim</option>
        </select>

        <input
          type="text"
          className="search-input"
          placeholder="Ara (Başlık, organizasyon adı...)"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="cards-grid">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              style={{
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: '14px',
                padding: '20px',
                height: '220px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                opacity: 0.7,
              }}
            >
              <div style={{ height: '20px', width: '65%', background: '#e5e7eb', borderRadius: '6px' }} />
              <div style={{ height: '14px', width: '40%', background: '#f3f4f6', borderRadius: '6px' }} />
              <div style={{ height: '60px', width: '100%', background: '#f3f4f6', borderRadius: '6px', marginTop: '8px' }} />
              <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                <div style={{ height: '24px', width: '60px', background: '#e5e7eb', borderRadius: '12px' }} />
                <div style={{ height: '24px', width: '70px', background: '#e5e7eb', borderRadius: '12px' }} />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="empty-placeholder">
          <h3>{hasAnyFilter ? 'Aramanıza uygun ilan bulunamadı' : 'Henüz ilan yok'}</h3>
          <p style={{ marginTop: '8px', color: '#6b7280' }}>
            {hasAnyFilter
              ? 'Farklı anahtar kelimeler veya filtreler deneyebilirsiniz.'
              : 'İlk proje ilanını oluşturarak ekip arkadaşları bulmaya başlayabilirsiniz.'}
          </p>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleClearFilters}
              style={{
                marginTop: '14px',
                padding: '8px 18px',
                background: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Filtreleri Temizle
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="cards-grid">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isSaved={savedProjectIds.some((favId) => String(favId) === String(project.id))}
                onToggleSave={onToggleSave}
                onInspect={onInspect}
              />
            ))}
          </div>

          {hasMore && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '28px' }}>
              <button
                type="button"
                onClick={onLoadMore}
                disabled={isLoadingMore}
                style={{
                  padding: '10px 28px',
                  backgroundColor: '#ffffff',
                  color: '#2563eb',
                  border: '1px solid #bfdbfe',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: isLoadingMore ? 'not-allowed' : 'pointer',
                  opacity: isLoadingMore ? 0.7 : 1,
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                }}
              >
                {isLoadingMore ? 'Yükleniyor...' : 'Daha fazla yükle'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
