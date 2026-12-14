import React, { useMemo } from 'react';
import { Percent } from 'lucide-react';
 
// Lit une date de l'API comme une date LOCALE à minuit (sans décalage UTC)
const parseLocalDate = (value) => {
  if (!value) return null;
  const str = String(value).trim();
  if (/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};
 
// Liste des références de supports d'un contrat, quel que soit le format renvoyé par l'API
const getSupportRefs = (c) => {
  const refs = [];
  const list = Array.isArray(c.supports_details) && c.supports_details.length > 0
    ? c.supports_details
    : (Array.isArray(c.supports) ? c.supports : []);
  list.forEach(s => {
    const r = typeof s === 'string' ? s : (s?.reference_support || s?.reference);
    if (r) refs.push(String(r).trim().toLowerCase());
  });
  String(c.supports_associes || '')
    .split(/[,;]+/)
    .forEach(s => { if (s.trim()) refs.push(s.trim().toLowerCase()); });
  if (c.reference_emplacement) refs.push(String(c.reference_emplacement).trim().toLowerCase());
  return refs;
};
 
export default function TauxOccupationWidget({
  emplacements = [],
  userContracts = []
}) {
  const statsOccupation = useMemo(() => {
    const totalSupports = emplacements.length || 1;
 
    // Repère : aujourd'hui (de 00:00 à 23:59:59)
    const now = new Date();
    const debutJour = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const finJour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
 
    const occupiedRefs = new Set();
    const reservedRefs = new Set();
    const availableRefs = new Set();
 
    // Contrats en cours AUJOURD'HUI (on ignore résiliés, annulés, archivés, expirés)
    const contratsDuJour = userContracts.filter(c => {
      const statut = (c.statut_abonnement || c.nom_statut || c.statut || '').toLowerCase();
      if (
        statut.includes('résili') || statut.includes('resili') ||
        statut.includes('annul') ||
        statut.includes('archiv') ||
        statut.includes('expir')
      ) return false;
 
      const cDebut = parseLocalDate(c.date_debut);
      const cFin = parseLocalDate(c.date_echeance || c.date_fin);
      if (!cDebut || !cFin) return false;
      cFin.setHours(23, 59, 59, 999); // le jour d'échéance est inclus
      return cDebut <= finJour && cFin >= debutJour;
    });
 
    emplacements.forEach(emp => {
      const ref = emp.reference;
      const targetRef = String(ref || '').trim().toLowerCase();
 
      const contrat = contratsDuJour.find(c => getSupportRefs(c).includes(targetRef));
 
      if (contrat) {
        const cStatut = (contrat.statut_abonnement || contrat.nom_statut || contrat.statut || '').toLowerCase();
        if (cStatut.includes('brouillon') || cStatut.includes('valid')) {
          reservedRefs.add(ref);
        } else {
          occupiedRefs.add(ref);
        }
      } else if (userContracts.length === 0) {
        // Pas de contrats fournis : on se fie à l'état actuel du support en base
        const st = (emp.statut || emp.etat || '').toLowerCase();
        if (st === 'occupé' || st === 'occupe' || emp.id_type_etat === 3) {
          occupiedRefs.add(ref);
        } else if (st === 'réservé' || st === 'reserve' || emp.id_type_etat === 2) {
          reservedRefs.add(ref);
        } else {
          availableRefs.add(ref);
        }
      } else {
        availableRefs.add(ref);
      }
    });
 
    const occupesCount = occupiedRefs.size;
    const reservedCount = reservedRefs.size;
    const disponiblesCount = availableRefs.size;
    const taux = Math.min(100, Math.round((occupesCount / totalSupports) * 100));
 
    return {
      totalSupports,
      occupesCount,
      reservedCount,
      disponiblesCount,
      taux,
      occupiedList: Array.from(occupiedRefs),
      availableList: Array.from(availableRefs),
      reservedList: Array.from(reservedRefs)
    };
  }, [emplacements, userContracts]);
 
  const dateDuJour = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
 
  return (
    <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border-glass)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Percent size={20} style={{ color: '#10b981' }} />
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-main, #fff)' }}>
              Taux d'occupation des supports
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Supports occupés / capacité totale
            </span>
          </div>
        </div>
 
        {/* Repère fixe : aujourd'hui */}
        <span style={{
          background: 'var(--border-glass, rgba(148, 163, 184, 0.15))',
          color: 'var(--text-muted)',
          borderRadius: '10px',
          fontSize: '0.75rem',
          fontWeight: 700,
          padding: '0.35rem 0.75rem'
        }}>
          Aujourd'hui · {dateDuJour}
        </span>
      </div>
 
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginTop: '0.75rem' }}>
        <div style={{
          fontSize: '2.5rem',
          fontWeight: 900,
          color: statsOccupation.taux >= 70 ? '#10b981' : statsOccupation.taux >= 40 ? '#06b6d4' : '#ef4444',
          minWidth: '95px'
        }}>
          {statsOccupation.taux}%
        </div>
 
        <div style={{ flex: 1 }}>
          <div style={{
            width: '100%',
            height: '12px',
            background: 'var(--border-glass, rgba(148, 163, 184, 0.2))',
            borderRadius: '9999px',
            overflow: 'hidden',
            marginBottom: '0.6rem'
          }}>
            <div style={{
              width: `${statsOccupation.taux}%`,
              height: '100%',
              background: statsOccupation.taux >= 70
                ? 'linear-gradient(90deg, #06b6d4, #10b981)'
                : statsOccupation.taux >= 40
                ? 'linear-gradient(90deg, #06b6d4, #3b82f6)'
                : 'linear-gradient(90deg, #ef4444, #f43f5e)',
              borderRadius: '9999px',
              transition: 'width 0.5s ease'
            }} />
          </div>
 
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <span>Occupés : <strong style={{ color: 'var(--text-main, #fff)' }}>{statsOccupation.occupesCount}</strong></span>
            <span>Disponibles : <strong style={{ color: '#10b981' }}>{statsOccupation.disponiblesCount}</strong></span>
            <span>Capacité totale : <strong style={{ color: 'var(--text-main, #fff)' }}>{statsOccupation.totalSupports}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}