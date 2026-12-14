import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Compass, X, Check, Loader2 } from 'lucide-react';
import { perimetresApi } from '../../../api';
import { useFeedback } from '../../../context/FeedbackContext';
import { sanitizeUserError } from '../../../utils/errorHandler';

export default function PerimetreModal({
  isOpen,
  onClose,
  onRefresh
}) {
  const { showSuccess, showError } = useFeedback();
  const [nom, setNom] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNom('');
      setModalError('');
    }
  }, [isOpen]);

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

    const trimmedNom = nom.trim();
    if (!trimmedNom) {
      setModalError('Le nom du périmètre est obligatoire.');
      return;
    }

    setLoading(true);
    try {
      await perimetresApi.create({ nom: trimmedNom });
      showSuccess(`Périmètre « ${trimmedNom} » créé avec succès !`);
      if (onRefresh) await onRefresh();
      onClose();
    } catch (err) {
      const errMsg = sanitizeUserError(err, 'Erreur lors de la création du périmètre.');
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
          maxWidth: '460px',
          background: 'var(--bg-secondary, #0f172a)',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '16px',
          padding: '1.75rem',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 30px rgba(236, 72, 153, 0.15)',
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
                background: 'rgba(236, 72, 153, 0.15)',
                border: '1px solid rgba(236, 72, 153, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-pink, #ec4899)'
              }}
            >
              <Compass size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Nouveau périmètre
              </h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Classification des zones d'exploitation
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
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
              Nom du périmètre <span style={{ color: '#f87171' }}>*</span>
            </label>
            <input
              type="text"
              className="ts-filter-input"
              placeholder="ex: National, International, Public, Transit..."
              value={nom}
              onChange={(e) => setNom(e.target.value)}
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
                  <span>Création...</span>
                </>
              ) : (
                <>
                  <Check size={16} />
                  <span>Créer le périmètre</span>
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

