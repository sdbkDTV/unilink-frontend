import React from 'react'
import { TabType } from '../types'

export const PlaceholderView: React.FC<{ tab: TabType }> = ({ tab }) => (
  <div className="empty-placeholder">
    <h2>"{tab}" Özelliği Yakında Eklenecektir</h2>
    <p style={{ marginTop: '10px' }}>
      Bu bölüm ileride eklenecektir. Mevcut sürümde ilan akışı, ilan oluşturma, başvurular, kaydedilenler ve profil yönetimi aktiftir.
    </p>
  </div>
)
