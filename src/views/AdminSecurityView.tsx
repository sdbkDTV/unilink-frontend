import React, { useState, useEffect } from 'react'
import {
  getRiskyClients,
  getSecuritySummary,
  parseError,
  type RiskyClient,
  type SecurityBand,
  type SecurityCountItem,
  type SecuritySummary,
} from '../api'

function parseIdentity(identity: string): { kind: string; value: string } {
  if (identity.startsWith('ip:')) {
    return { kind: 'IP', value: identity.slice(3) }
  }
  if (identity.startsWith('user:')) {
    return { kind: 'Kullanıcı', value: identity.slice(5) }
  }
  if (identity.startsWith('account:')) {
    return { kind: 'Hesap kilidi', value: identity.slice(8) }
  }
  return { kind: 'Diğer', value: identity }
}

function formatRemainingBlock(blockedUntilMs: number, nowMs: number): string {
  if (!blockedUntilMs || blockedUntilMs <= nowMs) {
    return 'engelli değil'
  }
  const totalSec = Math.ceil((blockedUntilMs - nowMs) / 1000)
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60

  if (hours > 0) {
    return `${hours} sa ${mins} dk kaldı`
  }
  if (mins > 0) {
    return `${mins} dk ${secs} sn kaldı`
  }
  return `${secs} sn kaldı`
}

function getBandStyle(band: SecurityBand): { bg: string; color: string; border: string } {
  switch (band) {
    case 'CRITICAL':
      return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' }
    case 'HIGH':
      return { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' }
    case 'MEDIUM':
      return { bg: '#fefce8', color: '#a16207', border: '#fef08a' }
    case 'LOW':
    default:
      return { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' }
  }
}

function formatTimeHHMM(date: Date): string {
  return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}

export const AdminSecurityView: React.FC = () => {
  const [hours, setHours] = useState<1 | 24 | 168>(24)
  const [clients, setClients] = useState<RiskyClient[]>([])
  const [summary, setSummary] = useState<SecuritySummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [isForbidden, setIsForbidden] = useState(false)
  const [lastRefreshed, setLastRefreshed] = useState<string>('')
  const [snapshotNowMs, setSnapshotNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    let cancelled = false

    Promise.all([getRiskyClients(), getSecuritySummary(hours)])
      .then(([clientsData, summaryData]) => {
        if (cancelled) return
        const sorted = [...clientsData].sort((a, b) => b.score - a.score)
        setClients(sorted)
        setSummary(summaryData)
        setErrorMsg('')
        setIsForbidden(false)
        setSnapshotNowMs(Date.now())
        setLastRefreshed(formatTimeHHMM(new Date()))
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const parsed = parseError(err)
        if (parsed.status === 403) {
          setIsForbidden(true)
          setErrorMsg('Bu sayfaya erişim yetkiniz yok. Yalnızca ADMIN rolüne sahip kullanıcılar görüntüleyebilir.')
        } else {
          setErrorMsg(parsed.message)
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [hours])

  const handleManualRefresh = () => {
    setIsLoading(true)
    setErrorMsg('')

    Promise.all([getRiskyClients(), getSecuritySummary(hours)])
      .then(([clientsData, summaryData]) => {
        const sorted = [...clientsData].sort((a, b) => b.score - a.score)
        setClients(sorted)
        setSummary(summaryData)
        setIsForbidden(false)
        setSnapshotNowMs(Date.now())
        setLastRefreshed(formatTimeHHMM(new Date()))
      })
      .catch((err: unknown) => {
        const parsed = parseError(err)
        if (parsed.status === 403) {
          setIsForbidden(true)
          setErrorMsg('Bu sayfaya erişim yetkiniz yok. Yalnızca ADMIN rolüne sahip kullanıcılar görüntüleyebilir.')
        } else {
          setErrorMsg(parsed.message)
        }
      })
      .finally(() => {
        setIsLoading(false)
      })
  }

  const handleHoursChange = (nextHours: 1 | 24 | 168) => {
    setIsLoading(true)
    setHours(nextHours)
  }

  const renderSummaryList = (title: string, items: SecurityCountItem[]) => (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '16px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      }}
    >
      <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>{title}</h3>
      {items.length === 0 ? (
        <p style={{ fontSize: '13px', color: '#94a3b8' }}>Kayıt yok</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {items.map((item) => (
            <li
              key={item.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '13px',
                padding: '6px 8px',
                backgroundColor: '#f8fafc',
                borderRadius: '6px',
              }}
            >
              <span style={{ color: '#334155', fontFamily: 'monospace', wordBreak: 'break-all' }}>{item.key}</span>
              <span style={{ fontWeight: 700, color: '#2563eb', marginLeft: '12px' }}>{item.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '16px 0' }}>
      {/* Üst Başlık ve Kontroller */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
            🛡️ Güvenlik İzleme Paneli (Admin)
          </h1>
          <p style={{ fontSize: '14px', color: '#64748b' }}>
            Kural tabanlı + ML hibrit risk skorları ve güvenlik olay özeti
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <select
            value={hours}
            onChange={(e) => handleHoursChange(Number(e.target.value) as 1 | 24 | 168)}
            disabled={isLoading}
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '14px',
              fontWeight: 500,
              color: '#1e293b',
              cursor: 'pointer',
            }}
          >
            <option value={1}>Son 1 Saat</option>
            <option value={24}>Son 24 Saat</option>
            <option value={168}>Son 7 Gün (168 Saat)</option>
          </select>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isLoading}
            style={{
              padding: '8px 16px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '14px',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              opacity: isLoading ? 0.7 : 1,
            }}
          >
            {isLoading ? 'Yenileniyor...' : '🔄 Yenile'}
          </button>

          {lastRefreshed && (
            <span style={{ fontSize: '13px', color: '#64748b' }}>
              son yenileme {lastRefreshed}
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '16px',
            borderRadius: '10px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '14px',
            marginBottom: '20px',
          }}
        >
          {isForbidden ? '⛔ ' : '⚠️ '}
          {errorMsg}
        </div>
      )}

      {!isForbidden && (
        <>
          {/* Olay Özeti */}
          {summary && (
            <div style={{ marginBottom: '28px' }}>
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '20px',
                  marginBottom: '16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                <div>
                  <span style={{ fontSize: '13px', color: '#64748b', display: 'block', marginBottom: '4px' }}>
                    Toplam Güvenlik Olayı (Son {summary.windowHours} saat)
                  </span>
                  <span style={{ fontSize: '32px', fontWeight: 800, color: '#0f172a' }}>
                    {summary.totalEvents}
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    padding: '6px 12px',
                    borderRadius: '999px',
                    backgroundColor: '#eff6ff',
                    color: '#2563eb',
                  }}
                >
                  Manuel Yenileme Aktif
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '16px',
                }}
              >
                {renderSummaryList('Türe Göre Olaylar', summary.byType)}
                {renderSummaryList('Durum Koduna Göre', summary.byStatus)}
                {renderSummaryList("En Çok İstek Atan IP'ler", summary.topIps)}
              </div>
            </div>
          )}

          {/* Riskli İstemciler Tablosu */}
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              overflowX: 'auto',
            }}
          >
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>
              Riskli İstemciler
            </h2>

            {isLoading && clients.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '14px' }}>Yükleniyor...</p>
            ) : clients.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                Şu an riskli istemci yok
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px 12px' }}>Tür</th>
                    <th style={{ padding: '10px 12px' }}>Kimlik</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Skor</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Kural Skoru</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>ML Skoru</th>
                    <th style={{ padding: '10px 12px' }}>Bant</th>
                    <th style={{ padding: '10px 12px' }}>Engel Durumu</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => {
                    const { kind, value } = parseIdentity(client.identity)
                    const bandStyle = getBandStyle(client.band)
                    const blockText = formatRemainingBlock(client.blockedUntilMs, snapshotNowMs)
                    const isBlocked = blockText !== 'engelli değil'

                    return (
                      <tr key={client.identity} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '12px', fontWeight: 600, color: '#334155' }}>{kind}</td>
                        <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '13px', color: '#0f172a' }}>
                          {value}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                          {client.score.toFixed(2)}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', color: '#475569' }}>
                          {client.ruleScore.toFixed(2)}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', color: '#475569' }}>
                          {client.mlScore.toFixed(2)}
                        </td>
                        <td style={{ padding: '12px' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 700,
                              backgroundColor: bandStyle.bg,
                              color: bandStyle.color,
                              border: `1px solid ${bandStyle.border}`,
                            }}
                          >
                            {client.band}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: '12px',
                            fontSize: '13px',
                            fontWeight: isBlocked ? 600 : 400,
                            color: isBlocked ? '#dc2626' : '#64748b',
                          }}
                        >
                          {blockText}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  )
}
