import React, { useState, useEffect, useMemo } from 'react';
import { Plane, Compass, MapPin, Search, RotateCcw, Plus, Trash2, Edit } from 'lucide-react';
import ZoneModal from '../modals/ZoneModal';
import AeroportModal from '../modals/AeroportModal';
import PerimetreModal from '../modals/PerimetreModal';
import DeleteConfirmModal from '../modals/DeleteConfirmModal';
import { zonesApi, aeroportsApi, perimetresApi } from '../../../api';
import { useFeedback } from '../../../context/FeedbackContext';

export default function ZonesTab({
  zones = [],
  aeroports = [],
  perimetres = [],
  emplacements = [],
  initialSearchQuery = '',
  onRefresh
}) {
  const { showSuccess, showError } = useFeedback();

  const [searchTerm, setSearchTerm] = useState(initialSearchQuery);
  const [selectedAeroport, setSelectedAeroport] = useState('all');
  const [selectedPerimetre, setSelectedPerimetre] = useState('all');

  // Modales d'ajout et d'édition
  const [showZoneModal, setShowZoneModal] = useState(false);
  const [zoneToEdit, setZoneToEdit] = useState(null);
  const [showAeroportModal, setShowAeroportModal] = useState(false);
  const [showPerimetreModal, setShowPerimetreModal] = useState(false);

  // Modale de confirmation de suppression
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    itemType: '',
    item: null,
    name: '',
    associatedCount: 0,
    associatedLabel: ''
  });

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchTerm(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const aeroList = aeroports.length > 0 ? aeroports : [
    { id: 1, nom: 'Ivato' },
    { id: 2, nom: 'Nosy Be' }
  ];

  const periList = perimetres.length > 0 ? perimetres : [
    { id: 1, nom: 'National' },
    { id: 2, nom: 'International' }
  ];

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    selectedAeroport !== 'all' ||
    selectedPerimetre !== 'all';

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedAeroport('all');
    setSelectedPerimetre('all');
  };

  const filteredZones = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return zones.filter((z) => {
      // 1. Recherche textuelle
      if (q) {
        const match =
          (z.nom_zone || z.nom_lieu || z.type_zone || '').toLowerCase().includes(q) ||
          (z.nom_aeroport || '').toLowerCase().includes(q) ||
          (z.nom_perimetre || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      // 2. Aéroport
      if (selectedAeroport !== 'all') {
        const aero = (z.nom_aeroport || '').toLowerCase();
        if (aero !== selectedAeroport.toLowerCase() && String(z.id_aeroport) !== String(selectedAeroport)) {
          return false;
        }
      }

      // 3. Périmètre
      if (selectedPerimetre !== 'all') {
        const peri = (z.nom_perimetre || '').toLowerCase();
        if (peri !== selectedPerimetre.toLowerCase() && String(z.id_perimetre) !== String(selectedPerimetre)) {
          return false;
        }
      }

      return true;
    });
  }, [zones, searchTerm, selectedAeroport, selectedPerimetre]);

  // --- Handlers de suppression ---

  const handleOpenDeleteAeroport = (aero) => {
    const attachedZones = zones.filter(z => z.id_aeroport === aero.id);
    setDeleteModal({
      isOpen: true,
      itemType: 'Aéroport',
      item: aero,
      name: aero.nom,
      associatedCount: attachedZones.length,
      associatedLabel: 'zone(s) terminale(s) rattachée(s)'
    });
  };

  const handleOpenDeletePerimetre = (peri) => {
    const attachedZones = zones.filter(z => z.id_perimetre === peri.id);
    setDeleteModal({
      isOpen: true,
      itemType: 'Périmètre',
      item: peri,
      name: peri.nom,
      associatedCount: attachedZones.length,
      associatedLabel: 'zone(s) terminale(s) rattachée(s)'
    });
  };

  const handleOpenDeleteZone = (zone) => {
    const attachedSupports = emplacements.filter(e => e.id_zone === zone.id);
    setDeleteModal({
      isOpen: true,
      itemType: 'Zone terminale',
      item: zone,
      name: zone.nom_zone || zone.nom_lieu || zone.type_zone,
      associatedCount: attachedSupports.length,
      associatedLabel: 'support(s) publicitaire(s) rattaché(s)'
    });
  };

  const handleConfirmDelete = async () => {
    const { itemType, item } = deleteModal;
    if (!item) return;

    try {
      if (itemType === 'Aéroport') {
        await aeroportsApi.delete(item.id);
        showSuccess(`Aéroport « ${item.nom} » supprimé avec succès !`);
      } else if (itemType === 'Périmètre') {
        await perimetresApi.delete(item.id);
        showSuccess(`Périmètre « ${item.nom} » supprimé avec succès !`);
      } else if (itemType === 'Zone terminale') {
        await zonesApi.delete(item.id);
        showSuccess(`Zone « ${item.nom_zone || item.nom_lieu || item.type_zone} » supprimée avec succès !`);
      }

      if (onRefresh) await onRefresh();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Erreur lors de la suppression.');
      throw err;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Aéroports et périmètres */}
      <div className="two-col-grid">
        {/* Colonne Aéroports */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h4 className="col-title-cyan" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Plane size={16} />
              <span>Aéroports rattachés ({aeroList.length})</span>
            </h4>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowAeroportModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                borderRadius: '8px'
              }}
            >
              <Plus size={14} />
              <span>Aéroport</span>
            </button>
          </div>

          {aeroList.map((a) => {
            const countZones = zones.filter(z => z.id_aeroport === a.id).length;
            return (
              <div
                key={a.id}
                className="zone-card-cyan"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.65rem 0.9rem'
                }}
              >
                <div>
                  #{a.id} - <strong style={{ color: 'var(--text-main)' }}>{a.nom}</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: '0.6rem' }}>
                    ({countZones} zone{countZones > 1 ? 's' : ''})
                  </span>
                </div>
                <button
                  type="button"
                  title="Supprimer cet aéroport"
                  onClick={() => handleOpenDeleteAeroport(a)}
                  style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    borderRadius: '6px',
                    padding: '0.35rem',
                    color: '#f87171',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Colonne Périmètres */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h4 className="col-title-pink" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Compass size={16} />
              <span>Périmètres d'exploitation ({periList.length})</span>
            </h4>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowPerimetreModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                borderRadius: '8px'
              }}
            >
              <Plus size={14} />
              <span>Périmètre</span>
            </button>
          </div>

          {periList.map((p) => {
            const countZones = zones.filter(z => z.id_perimetre === p.id).length;
            return (
              <div
                key={p.id}
                className="zone-card-pink"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.65rem 0.9rem'
                }}
              >
                <div>
                  #{p.id} - <strong style={{ color: 'var(--text-main)' }}>{p.nom}</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: '0.6rem' }}>
                    ({countZones} zone{countZones > 1 ? 's' : ''})
                  </span>
                </div>
                <button
                  type="button"
                  title="Supprimer ce périmètre"
                  onClick={() => handleOpenDeletePerimetre(p)}
                  style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    borderRadius: '6px',
                    padding: '0.35rem',
                    color: '#f87171',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zones terminales */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h4 className="col-title-indigo" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MapPin size={16} />
            <span>Zones terminales d'affichage</span>
          </h4>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setZoneToEdit(null);
              setShowZoneModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 1rem',
              fontSize: '0.85rem',
              borderRadius: '8px'
            }}
          >
            <Plus size={15} />
            <span>Nouvelle zone</span>
          </button>
        </div>

        {/* Filtres */}
        <div className="ts-filters-bar">
          <div className="ts-filter-group">
            <Search size={14} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="ts-filter-input"
              placeholder="Rechercher une zone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '180px' }}
            />
          </div>

          <div className="ts-filter-group">
            <span>Aéroport :</span>
            <select
              className="ts-filter-select"
              value={selectedAeroport}
              onChange={(e) => setSelectedAeroport(e.target.value)}
            >
              <option value="all">Tous les aéroports ✈️</option>
              {aeroList.map((a) => (
                <option key={a.id} value={a.nom}>
                  {a.nom}
                </option>
              ))}
            </select>
          </div>

          <div className="ts-filter-group">
            <span>Périmètre :</span>
            <select
              className="ts-filter-select"
              value={selectedPerimetre}
              onChange={(e) => setSelectedPerimetre(e.target.value)}
            >
              <option value="all">Tous les périmètres 🧭</option>
              {periList.map((p) => (
                <option key={p.id} value={p.nom}>
                  {p.nom}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="ts-reset-btn"
              onClick={resetFilters}
              title="Réinitialiser tous les filtres"
            >
              <RotateCcw size={13} />
              <span>Réinitialiser</span>
            </button>
          )}

          <div className="ts-filter-badge-count">
            {filteredZones.length} / {zones.length} zone{filteredZones.length > 1 ? 's' : ''}
          </div>
        </div>

        {filteredZones.length === 0 ? (
          <p className="empty-msg">Aucune zone terminale ne correspond à ces critères.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '0.85rem', marginTop: '0.75rem' }}>
            {filteredZones.map((z) => {
              const countSupports = emplacements.filter(e => e.id_zone === z.id).length;
              return (
                <div
                  key={z.id}
                  className="zone-card-indigo"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                    position: 'relative'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <strong style={{ color: 'var(--text-main)', fontSize: '0.95rem' }}>
                        #{z.id} - {z.nom_zone || z.nom_lieu || z.type_zone}
                      </strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          title="Modifier cette zone"
                          onClick={() => {
                            setZoneToEdit(z);
                            setShowZoneModal(true);
                          }}
                          style={{
                            background: 'rgba(56, 189, 248, 0.1)',
                            border: '1px solid rgba(56, 189, 248, 0.25)',
                            borderRadius: '6px',
                            padding: '0.3rem',
                            color: 'var(--accent-secondary, #38bdf8)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Edit size={13} />
                        </button>
                        <button
                          type="button"
                          title="Supprimer cette zone"
                          onClick={() => handleOpenDeleteZone(z)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            borderRadius: '6px',
                            padding: '0.3rem',
                            color: '#f87171',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                      Aéroport : <span style={{ color: 'var(--accent-primary)' }}>{z.nom_aeroport || 'Ivato'}</span> | Périmètre : <span style={{ color: 'var(--accent-secondary)' }}>{z.nom_perimetre || 'National'}</span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Supports rattachés :</span>
                    <span style={{ fontWeight: 600, color: countSupports > 0 ? 'var(--accent-secondary)' : 'var(--text-muted)' }}>
                      {countSupports} support{countSupports > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale d'ajout / modification de zone */}
      <ZoneModal
        isOpen={showZoneModal}
        zone={zoneToEdit}
        aeroports={aeroList}
        perimetres={periList}
        onClose={() => {
          setShowZoneModal(false);
          setZoneToEdit(null);
        }}
        onRefresh={onRefresh}
      />

      {/* Modale d'ajout d'aéroport */}
      <AeroportModal
        isOpen={showAeroportModal}
        onClose={() => setShowAeroportModal(false)}
        onRefresh={onRefresh}
      />

      {/* Modale d'ajout de périmètre */}
      <PerimetreModal
        isOpen={showPerimetreModal}
        onClose={() => setShowPerimetreModal(false)}
        onRefresh={onRefresh}
      />

      {/* Modale de confirmation de suppression générique */}
      <DeleteConfirmModal
        isOpen={deleteModal.isOpen}
        title={`Supprimer ${deleteModal.itemType.toLowerCase()}`}
        itemName={deleteModal.name}
        itemType={deleteModal.itemType}
        associatedCount={deleteModal.associatedCount}
        associatedLabel={deleteModal.associatedLabel}
        confirmDescription={`Êtes-vous certain de vouloir supprimer définitivement ${deleteModal.itemType.toLowerCase()} « ${deleteModal.name} » ?`}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteModal(prev => ({ ...prev, isOpen: false, item: null }))}
      />
    </div>
  );
}
