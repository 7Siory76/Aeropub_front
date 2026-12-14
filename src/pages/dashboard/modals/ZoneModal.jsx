import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, X, Check, Loader2, Plane, Compass } from 'lucide-react';
import { zonesApi } from '../../../api';
import { useFeedback } from '../../../context/FeedbackContext';
import { sanitizeUserError } from '../../../utils/errorHandler';

export default function ZoneModal({
  isOpen,
  zone = null,
  aeroports = [],
  perimetres = [],
  onClose,
  onRefresh
}) {
  const { showSuccess, showError } = useFeedback();
  const isEditing = Boolean(zone);

  const [nomZone, setNomZone] = useState('');
  const [idAeroport, setIdAeroport] = useState('');
  const [idPerimetre, setIdPerimetre] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNomZone(zone?.nom_zone || zone?.nom_lieu || zone?.type_zone || '');
      setIdAeroport(zone?.id_aeroport ? String(zone.id_aeroport) : (aeroports[0]?.id ? String(aeroports[0].id) : ''));
      setIdPerimetre(zone?.id_perimetre ? String(zone.id_perimetre) : (perimetres[0]?.id ? String(perimetres[0].id) : ''));
      setModalError('');
    }
  }, [isOpen, zone, aeroports, perimetres]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    const trimmedNom = nomZone.trim();
    if (!trimmedNom) {
      setModalError('Le nom de la zone terminale est obligatoire.');
      return;
    }

    if (!idAeroport) {
      setModalError("Veuillez sélectionner un aéroport de rattachement.");
      return;
    }

    if (!idPerimetre) {
      setModalError("Veuillez sélectionner un périmètre d'exploitation.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        nom_zone: trimmedNom,
        id_aeroport: parseInt(idAeroport, 10),
        id_perimetre: parseInt(idPerimetre, 10)
      };

      if (isEditing) {
        await zonesApi.update(zone.id, payload);
        showSuccess(`Zone « ${trimmedNom} » mise à jour avec succès !`);
      } else {
        await zonesApi.create(payload);
        showSuccess(`Zone « ${trimmedNom} » créée avec succès !`);
      }

      if (onRefresh) await onRefresh();
      onClose();
    } catch (err) {
      const errMsg = sanitizeUserError(err, `Erreur lors de ${isEditing ? 'la mise à jour' : 'la création'} de la zone.`);
      setModalError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="modal-backdrop-portal"
      onClick={!loading ? onClose : undefined}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 10, 24, 0.8)',
        backdropFilter: 'blur(6px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
    >
      <div
        className="glass-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '500px',
          background: 'var(--bg-secondary, #0f172a)',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '16px',
          padding: '1.75rem',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 30px rgba(99, 102, 241, 0.15)',
          color: 'var(--text-main, #f8fafc)'
        }}
      >
        {/* En-tête */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(99, 102, 241, 0.15)',
                border: '1px solid rgba(99, 102, 241, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#818cf8'
              }}
            >
              <MapPin size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {isEditing ? 'Modifier la zone' : 'Nouvelle zone terminale'}
              </h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {isEditing ? `Identifiant zone : #${zone?.id}` : 'Localisation des supports publicitaires'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              padding: '0.4rem',
              color: 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Message d'erreur */}
        {modalError && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#fca5a5',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            fontSize: '0.84rem',
            marginBottom: '1rem'
          }}>
            {modalError}
          </div>
        )}

        {/* Formulaire */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1.2rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
              Nom de la zone terminale <span style={{ color: '#f87171' }}>*</span>
            </label>
            <input
              type="text"
              className="ts-filter-input"
              placeholder="ex: Hall Arrivée International, Salle d'embarquement..."
              value={nomZone}
              onChange={(e) => setNomZone(e.target.value)}
              autoFocus
              required
              disabled={loading}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                background: 'rgba(15, 23, 42, 0.6)',
                color: 'var(--text-main)',
                fontSize: '0.9rem'
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                <Plane size={14} style={{ color: 'var(--accent-secondary)' }} />
                <span>Aéroport <span style={{ color: '#f87171' }}>*</span></span>
              </label>
              <select
                className="ts-filter-select"
                value={idAeroport}
                onChange={(e) => setIdAeroport(e.target.value)}
                required
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  background: 'rgba(15, 23, 42, 0.6)',
                  color: 'var(--text-main)',
                  fontSize: '0.9rem'
                }}
              >
                <option value="" disabled>Sélectionner un aéroport</option>
                {aeroports.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nom}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                <Compass size={14} style={{ color: 'var(--accent-pink)' }} />
                <span>Périmètre <span style={{ color: '#f87171' }}>*</span></span>
              </label>
              <select
                className="ts-filter-select"
                value={idPerimetre}
                onChange={(e) => setIdPerimetre(e.target.value)}
                required
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  background: 'rgba(15, 23, 42, 0.6)',
                  color: 'var(--text-main)',
                  fontSize: '0.9rem'
                }}
              >
                <option value="" disabled>Sélectionner un périmètre</option>
                {perimetres.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              className="ts-reset-btn"
              onClick={onClose}
              disabled={loading}
              style={{ padding: '0.55rem 1rem' }}
            >
              Annuler
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 1.25rem',
                borderRadius: '8px'
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="spinner-icon" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Check size={16} />
                  <span>{isEditing ? 'Mettre à jour' : 'Créer la zone'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

