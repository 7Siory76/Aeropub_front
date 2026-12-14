import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
    X, Copy, FileText, Layers,
    AlertCircle, Sparkles, Loader2
} from 'lucide-react';
import {
    abonnementsApi, emplacementsApi, clientsApi,
    utilisateursApi, typeStatutAbonnementApi, documentsApi
} from '../../../api';
import { useFeedback } from '../../../context/FeedbackContext';
import { useAuth } from '../../../context/AuthContext';
import { sanitizeUserError } from '../../../utils/errorHandler';
import SearchableSelect from '../../../components/SearchableSelect';
 
// Lit une date venant de l'API ("2026-12-31", "2026-12-31 00:00:00" ou "2026-12-30T21:00:00.000Z")
// comme une date LOCALE à minuit, sans décalage de fuseau horaire.
const parseLocalDate = (value) => {
    if (!value) return null;
    if (value instanceof Date) {
        return isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
    const str = String(value).trim();
    if (/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
        const d = new Date(str);
        return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};
 
export default function AddAbonnementModal({
    onClose,
    onRefresh,
    allAbonnements = [],
    emplacements = [],
    clients = [],
    utilisateurs = [],
    typeStatut = []
}) {
    const { user } = useAuth();
    const { navigateWithFeedback, scrollToTop } = useFeedback();
    const [loading, setLoading] = useState(false);
    const [modalError, setModalError] = useState('');
 
    const [selectedFile, setSelectedFile] = useState(null);
    const [fileType, setFileType] = useState('Contrat');
 
    useEffect(() => {
        if (modalError) {
            scrollToTop();
        }
    }, [modalError, scrollToTop]);
 
    // Les modes de création
    const [creationMode, setCreationMode] = useState('vierge');
    const [selectedDuplicateRef, setSelectedDuplicateRef] = useState('');
 
    // Listes de données avec chargement automatique si non fournies
    const [clientsList, setClientsList] = useState(clients);
    const [commercialsList, setCommercialsList] = useState(utilisateurs);
    const [typeStatutList, setTypeStatutList] = useState(typeStatut);
    const [availableEmplacements, setAvailableEmplacements] = useState(emplacements);
    const [abonnementsList, setAbonnementsList] = useState(allAbonnements);
 
    const [dureeValeur, setDureeValeur] = useState(1);
    const [dureeUnite, setDureeUnite] = useState('an');
 
    const getDureeContratText = (val, unite) => {
        const n = parseInt(val, 10) || 1;
        if (unite === 'an') {
            return `${n} ${n > 1 ? 'ans' : 'an'}`;
        }
        return `${n} mois`;
    };
 
    // ⚠️ Pas de toISOString() : elle convertit en UTC et, à Madagascar (UTC+3),
    // minuit local devient 21h la veille → la date recule d'un jour.
    const formatDateForInput = (d) => {
        const date = parseLocalDate(d);
        if (!date) return '';
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const j = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${j}`;
    };
 
    const todayStr = formatDateForInput(new Date());
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
 
    const nextYearStr = formatDateForInput(nextYear);
 
    // État initial du formulaire (Fiche vierge par défaut)
    const [formData, setFormData] = useState({
        reference: '',
        id_client: '',
        id_commercial: user?.id || '',
        annonceur_campagne: '',
        tarif: '',
        periodicite: 'Annuel',
        date_debut: todayStr,
        date_echeance: nextYearStr,
        preavis_jours: 30,
        reconduction_tacite: false,
        motif_non_renouvellement: '',
        id_abonnement_precedent: '',
        statut: 'Brouillon'
    });
    const [selectedSupports, setSelectedSupports] = useState([]);
    const [supportToAdd, setSupportToAdd] = useState('');
    const [supportPriceToAdd, setSupportPriceToAdd] = useState('');
 
    // Synchronisation automatique du tarif total avec la somme des prix des supports
    useEffect(() => {
        if (selectedSupports.length > 0) {
            const sum = selectedSupports.reduce((total, s) => total + (parseFloat(s.prix_support) || 0), 0);
            setFormData(prev => ({ ...prev, tarif: sum > 0 ? String(sum) : prev.tarif }));
        }
    }, [selectedSupports]);
 
    const handleUpdateSupportPrice = (supRef, newPrice) => {
        setSelectedSupports(prev => prev.map(s => {
            if (s.reference === supRef) {
                return { ...s, prix_support: newPrice };
            }
            return s;
        }));
    };
 
    // Présélection automatique du commercial connecté s'il se charge de manière asynchrone
    useEffect(() => {
        if (user?.id && !formData.id_commercial) {
            setFormData(prev => ({ ...prev, id_commercial: user.id }));
        }
    }, [user?.id]);
 
    // Recalcul automatique de la date d'échéance selon la durée et date_debut
    useEffect(() => {
        if (!formData.date_debut) return;
        const [year, month, day] = formData.date_debut.split('-').map(Number);
        if (!year || !month || !day) return;
 
        const dateCalculEcheance = new Date(year, month - 1, day);
        const nombreDuree = parseInt(dureeValeur, 10) || 1;
 
        if (dureeUnite === 'an') {
            dateCalculEcheance.setFullYear(dateCalculEcheance.getFullYear() + nombreDuree);
        } else if (dureeUnite === 'mois') {
            dateCalculEcheance.setMonth(dateCalculEcheance.getMonth() + nombreDuree);
        }
 
        const anneeEcheance = dateCalculEcheance.getFullYear();
        const moisEcheance = String(dateCalculEcheance.getMonth() + 1).padStart(2, '0');
        const jourEcheance = String(dateCalculEcheance.getDate()).padStart(2, '0');
 
        let autoPeriodicite = 'Annuel';
        if (dureeUnite === 'mois') {
            if (nombreDuree <= 1) autoPeriodicite = 'Mensuel';
            else if (nombreDuree >= 2 && nombreDuree <= 4) autoPeriodicite = 'Trimestriel';
            else if (nombreDuree >= 5 && nombreDuree <= 8) autoPeriodicite = 'Semestriel';
            else autoPeriodicite = 'Annuel';
        } else {
            autoPeriodicite = 'Annuel';
        }
 
        setFormData(prev => ({
            ...prev,
            date_echeance: `${anneeEcheance}-${moisEcheance}-${jourEcheance}`,
            periodicite: autoPeriodicite
        }));
    }, [formData.date_debut, dureeValeur, dureeUnite]);
 
    //chargement des données
    useEffect(() => {
        if (clients && clients.length > 0) setClientsList(clients);
        else clientsApi.getAll().then(d => setClientsList(d || [])).catch(() => { });
        if (utilisateurs && utilisateurs.length > 0) setCommercialsList(utilisateurs);
        else utilisateursApi.getAll().then(d => setCommercialsList(d || [])).catch(() => { });
        if (emplacements && emplacements.length > 0) setAvailableEmplacements(emplacements);
        else emplacementsApi.getAll().then(d => setAvailableEmplacements(d || [])).catch(() => { });
        if (allAbonnements && allAbonnements.length > 0) setAbonnementsList(allAbonnements);
        else abonnementsApi.getAll().then(d => setAbonnementsList(d || [])).catch(() => { });
        if (typeStatut && typeStatut.length > 0) setTypeStatutList(typeStatut);
        else typeStatutAbonnementApi.getAll().then(d => setTypeStatutList(d || [])).catch(() => { });
    }, [clients, utilisateurs, emplacements, allAbonnements, typeStatut]);
 
    // Un commercial connecté ne voit que SES contrats dans la liste de duplication
    const isCommercial = String(user?.role || user?.nom_role || '').toLowerCase().includes('commercial');
    const contratsDuplicables = useMemo(() => {
        if (!isCommercial) return abonnementsList;
        return abonnementsList.filter(a => String(a.id_commercial) === String(user?.id));
    }, [abonnementsList, isCommercial, user?.id]);
 
    // Gestion de la duplication d'un contrat existant
    const handleSelectContractToDuplicate = async (ref) => {
        setSelectedDuplicateRef(ref);
        if (!ref) return;
 
        const source = contratsDuplicables.find(a =>
            String(a.reference) === String(ref) || String(a.id) === String(ref)
        );
        if (!source) return;
 
        // Fonction helper pour extraire tous les supports d'un objet contrat
        const extractSupports = (contratSource) => {
            if (!contratSource) return [];
            if (Array.isArray(contratSource.supports_details) && contratSource.supports_details.length > 0) {
                return contratSource.supports_details.map(s => ({
                    reference: s.reference_support || s.reference,
                    prix_support: parseFloat(s.prix_support) || 0
                })).filter(s => Boolean(s.reference));
            }
            if (Array.isArray(contratSource.supports) && contratSource.supports.length > 0) {
                return contratSource.supports.map(s => ({
                    reference: typeof s === 'string' ? s : (s.reference_support || s.reference),
                    prix_support: s && typeof s === 'object' && s.prix_support !== undefined ? (parseFloat(s.prix_support) || 0) : 0
                })).filter(s => Boolean(s.reference));
            }
            if (contratSource.supports_associes || contratSource.supports_list) {
                const raw = contratSource.supports_associes || contratSource.supports_list;
                return String(raw).split(/[,;]+/).map(s => s.trim()).filter(Boolean).map(ref => ({ reference: ref, prix_support: 0 }));
            }
            if (contratSource.reference_emplacement || contratSource.reference_support) {
                const single = String(contratSource.reference_emplacement || contratSource.reference_support).trim();
                return single ? [{ reference: single, prix_support: parseFloat(contratSource.tarif) || 0 }] : [];
            }
            return [];
        };
 
        const sourceSupports = extractSupports(source);
 
        // Calcul automatique du suffixe de renouvellement (-R1, -R2...)
        const refStr = String(source.reference || '').trim();
        const match = refStr.match(/^(.*?)(?:-R(\d+))?$/i);
        const baseRef = match && match[1] ? match[1] : refStr;
        const currentR = match && match[2] ? parseInt(match[2], 10) : 0;
        const nextReference = `${baseRef}-R${currentR + 1}`;
 
        // Calcul des dates : Début au lendemain de l'échéance précédente (ou aujourd'hui)
        let newDateDebut = todayStr;
        let newDateFin = nextYearStr;
        const oldFin = parseLocalDate(source.date_echeance || source.date_fin);
        if (oldFin) {
            const nextDebut = new Date(oldFin);
            nextDebut.setDate(nextDebut.getDate() + 1); // lendemain de l'échéance
            newDateDebut = formatDateForInput(nextDebut);
 
            const nextFin = new Date(nextDebut);
            nextFin.setFullYear(nextFin.getFullYear() + 1);
            newDateFin = formatDateForInput(nextFin);
        }
 
        // Pré-remplissage avec les données du contrat source
        setFormData({
            reference: nextReference, // Suffixe incrémental généré (-R1, -R2...)
            id_client: source.id_client || '',
            id_commercial: source.id_commercial || '',
            annonceur_campagne: source.annonceur_campagne ? `${source.annonceur_campagne} (Renouvellement)` : '',
            tarif: source.tarif ?? '',
            periodicite: source.periodicite || 'Annuel',
            date_debut: newDateDebut,
            date_echeance: newDateFin,
            preavis_jours: source.preavis_jours ?? 30,
            reconduction_tacite: Boolean(source.reconduction_tacite),
            motif_non_renouvellement: '',
            id_abonnement_precedent: source.reference, // Liaison directe avec l'ancien contrat
            statut: 'Actif'
        });
 
        setSelectedSupports(sourceSupports);
 
        // Récupération asynchrone des données fraîches via l'API au cas où
        try {
            const fresh = await abonnementsApi.getById(ref);
            if (fresh) {
                const freshSupports = extractSupports(fresh);
                if (freshSupports.length > 0) {
                    setSelectedSupports(freshSupports);
                }
            }
        } catch (err) {
            // Silencieux, sourceSupports est déjà actif
        }
    };
    // Basculer vers le mode Fiche Vierge
    const handleResetToVierge = () => {
        setCreationMode('vierge');
        setSelectedDuplicateRef('');
        setFormData({
            reference: '',
            id_client: '',
            id_commercial: user?.id || '',
            annonceur_campagne: '',
            tarif: '',
            periodicite: 'Annuel',
            date_debut: todayStr,
            date_echeance: nextYearStr,
            preavis_jours: 30,
            reconduction_tacite: false,
            motif_non_renouvellement: '',
            id_abonnement_precedent: '',
            statut: 'Brouillon'
        });
        setSelectedSupports([]);
    };
 
    // Règle métier : Vérification de la disponibilité d'un support sur [date_debut, date_echeance]
    const checkSupportAvailabilityOnDates = (empRef, startDateStr, endDateStr) => {
        if (!empRef || !startDateStr || !endDateStr) return { available: true };
        const cleanEmpRef = String(empRef).trim().toUpperCase();
        const targetStartTime = new Date(startDateStr + 'T00:00:00').getTime();
        const targetEndTime = new Date(endDateStr + 'T23:59:59').getTime();
        if (isNaN(targetStartTime) || isNaN(targetEndTime)) return { available: true };
        for (const otherAbo of abonnementsList) {
            const rawSt = String(otherAbo.statut_abonnement || otherAbo.statut || '').trim().toLowerCase();
            const cleanSt = rawSt.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (
                cleanSt.includes('archiv') ||
                cleanSt.includes('resili') ||
                cleanSt.includes('annul') ||
                cleanSt.includes('expir') ||
                rawSt.includes('résili') ||
                rawSt.includes('archiv') ||
                rawSt.includes('expir')
            ) {
                continue;
            }
            const supsList = (otherAbo.supports_associes || '').split(',').map(s => s.trim().toUpperCase());
            const firstSup = String(otherAbo.reference_emplacement || otherAbo.reference_support || '').trim().toUpperCase();
            if (firstSup) supsList.push(firstSup);
            if (!supsList.includes(cleanEmpRef)) continue;
            const otherStart = new Date(String(otherAbo.date_debut || '').replace(' ', 'T')).getTime();
            const otherEnd = new Date(String(otherAbo.date_fin || otherAbo.date_echeance || '').replace(' ', 'T')).getTime();
            if (isNaN(otherStart) || isNaN(otherEnd)) continue;
            if (otherStart <= targetEndTime && otherEnd >= targetStartTime) {
                return {
                    available: false,
                    conflictWith: otherAbo,
                    conflictDebut: otherAbo.date_debut,
                    conflictFin: otherAbo.date_fin || otherAbo.date_echeance
                };
            }
        }
        return { available: true };
    };
 
    // Liste des supports disponibles sur la période
    const filteredAvailableEmplacements = useMemo(() => {
        return availableEmplacements.filter(emp => {
            if (selectedSupports.some(s => s.reference === emp.reference)) return false;
            const check = checkSupportAvailabilityOnDates(emp.reference, formData.date_debut, formData.date_echeance);
            return check.available;
        });
    }, [availableEmplacements, selectedSupports, formData.date_debut, formData.date_echeance, abonnementsList]);
 
    const handleAddSupport = () => {
        setModalError('');
        if (!supportToAdd) return;
        const check = checkSupportAvailabilityOnDates(supportToAdd, formData.date_debut, formData.date_echeance);
        if (!check.available) {
            const c = check.conflictWith;
            setModalError(`Le support "${supportToAdd}" est déjà réservé par le contrat ${c?.reference} sur cette période.`);
            return;
        }
        if (!selectedSupports.some(s => s.reference === supportToAdd)) {
            const price = supportPriceToAdd !== '' ? (parseFloat(supportPriceToAdd) || 0) : 0;
            setSelectedSupports(prev => [...prev, { reference: supportToAdd, prix_support: price }]);
        }
        setSupportToAdd('');
        setSupportPriceToAdd('');
    };
 
    const handleRemoveSupport = (supRef) => {
        setSelectedSupports(prev => prev.filter(s => s.reference !== supRef));
    };
 
    // Soumission et enregistrement du nouveau contrat
    const handleSubmit = async (e) => {
        e.preventDefault();
        setModalError('');
        if (!formData.id_client) {
            setModalError('Veuillez sélectionner un client.');
            return;
        }
        if (formData.tarif !== '' && formData.tarif !== null && formData.tarif !== undefined) {
            const parsedTarif = parseFloat(formData.tarif);
            if (isNaN(parsedTarif) || parsedTarif < 0) {
                setModalError('Le montant du tarif ne peut pas être négatif.');
                return;
            }
        }
        if (formData.preavis_jours !== '' && formData.preavis_jours !== null && formData.preavis_jours !== undefined) {
            const parsedPreavis = parseInt(formData.preavis_jours, 10);
            if (isNaN(parsedPreavis) || parsedPreavis < 0) {
                setModalError('Le délai de préavis ne peut pas être négatif.');
                return;
            }
        }
        if (new Date(formData.date_echeance) < new Date(formData.date_debut)) {
            setModalError("La date d'échéance doit être postérieure à la date de début.");
            return;
        }
        // Vérification finale des conflits sur tous les supports sélectionnés
        for (const sup of selectedSupports) {
            const check = checkSupportAvailabilityOnDates(sup.reference, formData.date_debut, formData.date_echeance);
            if (!check.available) {
                setModalError(`Impossible de créer le contrat : le support "${sup.reference}" est en conflit de dates.`);
                return;
            }
        }
        setLoading(true);
        try {
            const newAbo = await abonnementsApi.create({
                reference: formData.reference.trim() || undefined, // Auto-généré si non spécifié
                id_client: parseInt(formData.id_client, 10),
                id_commercial: formData.id_commercial ? parseInt(formData.id_commercial, 10) : (user?.id ? parseInt(user.id, 10) : 1),
                id_abonnement_precedent: formData.id_abonnement_precedent || null,
                annonceur_campagne: formData.annonceur_campagne || null,
                tarif: formData.tarif !== '' ? parseFloat(formData.tarif) : 0,
                periodicite: formData.periodicite || 'Annuel',
                date_debut: formData.date_debut,
                date_echeance: formData.date_echeance,
                reconduction_tacite: formData.reconduction_tacite,
                preavis_jours: parseInt(formData.preavis_jours || 30, 10),
                motif_non_renouvellement: formData.motif_non_renouvellement || null,
                statut: formData.statut || 'Brouillon',
                supports: selectedSupports.map(s => ({
                    reference_support: s.reference,
                    prix_support: parseFloat(s.prix_support) || 0
                }))
            });
            const targetRef = newAbo?.reference || formData.reference.trim();
            if (selectedFile && targetRef) {
                const uploadFormData = new FormData();
                uploadFormData.append('file', selectedFile);
                uploadFormData.append('id_abonnement', targetRef);
                uploadFormData.append('type_document', fileType);
                await documentsApi.upload(uploadFormData);
            }
            onClose();
            if (onRefresh) onRefresh();
            navigateWithFeedback('dashboard', 'abonnements', `Nouveau contrat « ${formData.reference?.trim() || 'créé'} » enregistré avec succès !`);
        } catch (err) {
            const msg = sanitizeUserError(err, 'Erreur lors de la création du contrat.');
            setModalError(msg);
        } finally {
            setLoading(false);
        }
    };
 
    return createPortal(
        <div className="modal-backdrop-portal" onClick={onClose}>
            <div
                className="glass-panel client-modal-box"
                style={{ maxWidth: '780px', maxHeight: '92vh', overflowY: 'auto', animation: 'scaleUp 0.25s ease' }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* En-tête */}
                <div className="client-modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <h3 className="client-modal-title" style={{ fontSize: '1.4rem' }}>
                                📄 Nouveau Contrat Publicitaire
                            </h3>
                            <span className="wireframe-badge badge-available">
                                {creationMode === 'dupliquer' ? 'Duplication' : 'Fiche vierge'}
                            </span>
                        </div>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                            Création d'un nouvel abonnement ou duplication à partir d'un contrat existant
                        </p>
                    </div>
                    <button type="button" className="close-btn" onClick={onClose}>
                        <X size={18} />
                    </button>
                </div>
 
                {modalError && (
                    <div className="modal-error-box">
                        <AlertCircle size={18} style={{ flexShrink: 0 }} />
                        <span>{modalError}</span>
                    </div>
                )}
                {/* Sélection du mode de création */}
                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem', marginBottom: '0.5rem' }}>
                    <button
                        type="button"
                        className={`pill-btn ${creationMode === 'vierge' ? 'active' : ''}`}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1, justifyContent: 'center' }}
                        onClick={handleResetToVierge}
                    >
                        <FileText size={16} />
                        <span>Créer à partir d'une fiche vierge</span>
                    </button>
                    <button
                        type="button"
                        className={`pill-btn ${creationMode === 'dupliquer' ? 'active' : ''}`}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1, justifyContent: 'center' }}
                        onClick={() => setCreationMode('dupliquer')}
                    >
                        <Copy size={16} />
                        <span>Dupliquer un contrat existant</span>
                    </button>
                </div>
                {/* Sélection du contrat modèle */}
                {creationMode === 'dupliquer' && (
                    <div style={{
                        background: 'rgba(6, 182, 212, 0.08)',
                        border: '1px solid rgba(6, 182, 212, 0.3)',
                        borderRadius: '10px',
                        padding: '0.85rem',
                        marginBottom: '0.85rem',
                        marginTop: '0.5rem'
                    }}>
                        <label className="modal-label" style={{ color: '#06b6d4', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                            <Sparkles size={16} />
                            <span>Choisir le contrat modèle à dupliquer :</span>
                        </label>
                        <SearchableSelect
                            options={contratsDuplicables}
                            value={selectedDuplicateRef}
                            onChange={(selectedContractRef) => handleSelectContractToDuplicate(selectedContractRef)}
                            placeholder="-- Sélectionner un contrat source --"
                            searchPlaceholder="Rechercher par référence, client, campagne..."
                            getOptionValue={(a) => a.reference}
                            getOptionLabel={(a) => `${a.reference} — ${a.raison_sociale || a.nom_client || 'Client'}`}
                            getOptionSublabel={(a) => a.annonceur_campagne ? `Campagne : ${a.annonceur_campagne}` : null}
                        />
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                            ℹ️ Les informations de ce contrat (client, commercial, tarifs, supports, etc.) seront automatiquement injectées dans le formulaire.
                        </p>
                    </div>
                )}
                {/* Formulaire de saisie */}
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', marginTop: '0.8rem' }}>
                    {/* Dossier de renouvellement */}
                    {formData.id_abonnement_precedent && (
                        <div style={{
                            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(6, 182, 212, 0.1))',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            borderRadius: '10px',
                            padding: '0.75rem 1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            flexWrap: 'wrap'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <span style={{ fontSize: '1.3rem' }}>🔄</span>
                                <div>
                                    <div style={{ color: '#10b981', fontWeight: 700, fontSize: '0.88rem' }}>
                                        Dossier de renouvellement lié
                                    </div>
                                    <div style={{ color: 'var(--text-muted, #94a3b8)', fontSize: '0.78rem' }}>
                                        Contrat parent d'origine : <strong style={{ color: '#38bdf8' }}>{formData.id_abonnement_precedent}</strong>
                                    </div>
                                </div>
                            </div>
                            <span style={{
                                background: 'rgba(16, 185, 129, 0.2)',
                                border: '1px solid rgba(16, 185, 129, 0.5)',
                                color: '#10b981',
                                fontWeight: 700,
                                fontSize: '0.78rem',
                                padding: '0.25rem 0.65rem',
                                borderRadius: '9999px'
                            }}>
                                Suffixe : {formData.reference || 'Auto'}
                            </span>
                        </div>
                    )}
 
                    {/* Référence et campagne */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.9rem' }}>
                        <div className="modal-form-group">
                            <label className="modal-label">Référence (optionnel) :</label>
                            <input
                                type="text"
                                className="modal-input"
                                placeholder="Ex: ABO-2026-042 (Auto si vide)"
                                value={formData.reference}
                                onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                            />
                        </div>
                        <div className="modal-form-group">
                            <label className="modal-label">Campagne / Annonceur :</label>
                            <input
                                type="text"
                                className="modal-input"
                                placeholder="Ex: Lancement Fibre 2026, Campagne été..."
                                value={formData.annonceur_campagne}
                                onChange={(e) => setFormData({ ...formData, annonceur_campagne: e.target.value })}
                            />
                        </div>
                    </div>
                    {/* Client et commercial */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
                        <div className="modal-form-group">
                            <label className="modal-label">Client (raison sociale) * :</label>
                            <SearchableSelect
                                required
                                options={clientsList}
                                value={formData.id_client}
                                onChange={(selectedClientId) => setFormData(prev => ({ ...prev, id_client: selectedClientId }))}
                                placeholder="-- Sélectionner un client --"
                                searchPlaceholder="Rechercher un client (nom, secteur)..."
                                getOptionValue={(c) => c.id}
                                getOptionLabel={(c) => c.raison_sociale || c.nom_client}
                                getOptionSublabel={(c) => c.secteur_activite ? `Secteur : ${c.secteur_activite}` : (c.contact || null)}
                                getOptionBadge={(c) => c.etat_client || null}
                            />
                        </div>
                        <div className="modal-form-group">
                            <label className="modal-label">Commercial attitré :</label>
                            <SearchableSelect
                                options={commercialsList}
                                value={formData.id_commercial}
                                onChange={(selectedCommercialId) => setFormData(prev => ({ ...prev, id_commercial: selectedCommercialId }))}
                                placeholder="-- Sélectionner un commercial --"
                                searchPlaceholder="Rechercher un commercial..."
                                getOptionValue={(u) => u.id}
                                getOptionLabel={(u) => u.nom}
                                getOptionBadge={(u) => u.role || null}
                            />
                        </div>
                    </div>
                    {/* Durée et dates */}
                    <div style={{ marginBottom: '1rem', background: 'rgba(255, 255, 255, 0.02)', padding: '0.8rem', borderRadius: '10px', border: '1px solid var(--border-glass)' }}>
                        <label className="modal-label" style={{ marginBottom: '0.4rem', color: '#06b6d4', fontWeight: 600 }}>
                            ⏱️ Durée du contrat :
                        </label>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                            <input
                                type="number"
                                min="1"
                                max="120"
                                className="modal-input"
                                style={{ width: '85px', textAlign: 'center', fontWeight: 700 }}
                                value={dureeValeur}
                                onChange={(e) => setDureeValeur(Math.max(1, parseInt(e.target.value, 10) || 1))}
                            />
                            <select
                                className="modal-select"
                                style={{ width: '130px' }}
                                value={dureeUnite}
                                onChange={(e) => setDureeUnite(e.target.value)}
                            >
                                <option value="an">An(s)</option>
                                <option value="mois">Mois</option>
                            </select>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                (Contrat de {getDureeContratText(dureeValeur, dureeUnite)})
                            </span>
                        </div>
                    </div>
 
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
                        <div className="modal-form-group">
                            <label className="modal-label">Date de début * :</label>
                            <input
                                type="date"
                                required
                                className="modal-input"
                                value={formData.date_debut}
                                onChange={(e) => setFormData({ ...formData, date_debut: e.target.value })}
                            />
                        </div>
                        <div className="modal-form-group">
                            <label className="modal-label">Date d'échéance * (calculée) :</label>
                            <input
                                type="date"
                                required
                                className="modal-input"
                                value={formData.date_echeance}
                                onChange={(e) => setFormData({ ...formData, date_echeance: e.target.value })}
                            />
                        </div>
                    </div>
                    {/* Supports rattachés au contrat avec prix par support */}
                    <div className="modal-form-group" style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-glass)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                            <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                                <Layers size={16} style={{ color: '#06b6d4' }} />
                                <span>Supports et prix par support :</span>
                            </label>
                            {selectedSupports.length > 0 && (
                                <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>
                                    Total supports : {selectedSupports.reduce((sum, s) => sum + (parseFloat(s.prix_support) || 0), 0).toLocaleString('fr-FR')}
                                </span>
                            )}
                        </div>
 
                        {/* Liste des supports avec prix unitaire */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.85rem' }}>
                            {selectedSupports.length === 0 ? (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem', fontStyle: 'italic' }}>
                                    Aucun support sélectionné pour ce contrat. Choisissez un support ci-dessous avec son prix.
                                </span>
                            ) : (
                                selectedSupports.map((sup) => {
                                    const check = checkSupportAvailabilityOnDates(sup.reference, formData.date_debut, formData.date_echeance);
                                    const hasConflict = !check.available;
                                    return (
                                        <div
                                            key={sup.reference}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: '0.6rem',
                                                padding: '0.5rem 0.85rem',
                                                borderRadius: '8px',
                                                fontSize: '0.88rem',
                                                // Fond clair et translucide : lisible en mode clair comme en mode sombre
                                                background: hasConflict ? 'rgba(239, 68, 68, 0.10)' : 'rgba(6, 182, 212, 0.08)',
                                                border: hasConflict ? '1px solid #ef4444' : '1px solid rgba(6, 182, 212, 0.35)',
                                                color: 'var(--text-main, inherit)',
                                                flexWrap: 'wrap'
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <span style={{ fontWeight: 700, color: 'var(--accent-secondary)' }}>
                                                    📍 {sup.reference}
                                                </span>
                                                {hasConflict && <span title="Conflit détecté sur cette période">⚠️</span>}
                                            </div>
 
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Prix support :</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    className="modal-input"
                                                    placeholder="0"
                                                    style={{ width: '130px', padding: '0.3rem 0.6rem', textAlign: 'right', fontWeight: 700, height: '34px' }}
                                                    value={sup.prix_support === 0 ? '' : sup.prix_support}
                                                    onChange={(e) => handleUpdateSupportPrice(sup.reference, e.target.value)}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveSupport(sup.reference)}
                                                    style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.2rem' }}
                                                    title="Retirer ce support"
                                                >
                                                    <X size={15} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
 
                        {/* Ajout d'un support disponible avec prix */}
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <div style={{ flex: '1 1 240px' }}>
                                <SearchableSelect
                                    options={filteredAvailableEmplacements}
                                    value={supportToAdd}
                                    onChange={(selectedSupportRef) => setSupportToAdd(selectedSupportRef)}
                                    placeholder={filteredAvailableEmplacements.length > 0
                                        ? `-- Choisir un support libre (${filteredAvailableEmplacements.length} disponibles) --`
                                        : `-- Aucun support disponible sur ces dates --`}
                                    searchPlaceholder="Rechercher par référence, type, zone..."
                                    disabled={filteredAvailableEmplacements.length === 0}
                                    getOptionValue={(emp) => emp.reference}
                                    getOptionLabel={(emp) => `${emp.reference} — ${emp.nom_type_support || emp.nom_type || 'Support'}`}
                                    getOptionSublabel={(emp) => emp.nom_zone ? `Zone : ${emp.nom_zone}` : null}
                                />
                            </div>
                            <div style={{ width: '140px' }}>
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    className="modal-input"
                                    placeholder="Prix du support..."
                                    value={supportPriceToAdd}
                                    onChange={(e) => setSupportPriceToAdd(e.target.value)}
                                    style={{ height: '44px' }}
                                />
                            </div>
                            <button
                                type="button"
                                className="pill-btn active"
                                style={{ padding: '0.55rem 1rem', fontSize: '0.85rem', whiteSpace: 'nowrap', height: '44px' }}
                                onClick={handleAddSupport}
                                disabled={!supportToAdd || loading}
                            >
                                + Ajouter
                            </button>
                        </div>
                    </div>
                    {/* Tarif et périodicité */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div className="modal-form-group">
                            <label className="modal-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span>Tarif total :</span>
                                <span style={{ fontSize: '0.74rem', color: '#10b981', fontWeight: 600 }}>
                                    ⚡ Somme des supports
                                </span>
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                className="modal-input"
                                placeholder="Total calculé..."
                                value={formData.tarif}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === '' || parseFloat(val) >= 0) {
                                        setFormData({ ...formData, tarif: val });
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === '-' || e.key === 'e') {
                                        e.preventDefault();
                                    }
                                }}
                            />
                        </div>
                        <div className="modal-form-group">
                            <label className="modal-label">Périodicité :</label>
                            <select
                                className="modal-select"
                                value={formData.periodicite}
                                onChange={(e) => setFormData({ ...formData, periodicite: e.target.value })}
                            >
                                <option value="Mensuel">Mensuel</option>
                                <option value="Trimestriel">Trimestriel</option>
                                <option value="Semestriel">Semestriel</option>
                                <option value="Annuel">Annuel</option>
                            </select>
                        </div>
                    </div>
                    {/* Statut : masqué en duplication (le contrat dupliqué reste en statut « Actif ») */}
                    {creationMode !== 'dupliquer' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                        <div className="modal-form-group">
                            <label className="modal-label">Statut initial :</label>
                            <select
                                className="modal-select"
                                value={formData.statut}
                                onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
                            >
                                {typeStatutList && typeStatutList.length > 0 ? (
                                    typeStatutList.map(st => (
                                        <option key={st.id || st.nom_statut} value={st.nom_statut}>
                                            {st.nom_statut.charAt(0).toUpperCase() + st.nom_statut.slice(1)}
                                        </option>
                                    ))
                                ) : (
                                    <>
                                        <option value="Brouillon">Brouillon</option>
                                        <option value="Soumis">Soumis</option>
                                        <option value="Actif">Actif</option>
                                    </>
                                )}
                            </select>
                        </div>
                    </div>
                    )}
                    {/* Préavis et reconduction tacite */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem', alignItems: 'center' }}>
                        <div className="modal-form-group">
                            <label className="modal-label">Préavis (jours) :</label>
                            <input
                                type="number"
                                min="0"
                                className="modal-input"
                                value={formData.preavis_jours}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === '' || parseInt(val, 10) >= 0) {
                                        setFormData({ ...formData, preavis_jours: val });
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === '-' || e.key === 'e') {
                                        e.preventDefault();
                                    }
                                }}
                            />
                        </div>
                        <div className="modal-form-group" style={{ paddingTop: '1.2rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
                                <input
                                    type="checkbox"
                                    checked={formData.reconduction_tacite}
                                    onChange={(e) => setFormData({ ...formData, reconduction_tacite: e.target.checked })}
                                    style={{ width: '18px', height: '18px', accentColor: 'var(--accent-primary)' }}
                                />
                                <span>Reconduction tacite automatique</span>
                            </label>
                        </div>
                    </div>
 
                    <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '0.85rem', borderRadius: '10px', border: '1px solid var(--border-glass)' }}>
                        <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                            <FileText size={15} style={{ color: 'var(--accent-primary)' }} />
                            <span>Joindre le contrat signé / devis initial (optionnel) :</span>
                        </label>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                            <select
                                className="modal-select"
                                style={{ width: '150px' }}
                                value={fileType}
                                onChange={(e) => setFileType(e.target.value)}
                            >
                                <option value="Contrat">Contrat signé</option>
                                <option value="BAT">BAT</option>
                                <option value="Devis">Devis</option>
                            </select>
                            <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                                onChange={(e) => setSelectedFile(e.target.files[0] || null)}
                            />
                        </div>
                    </div>
 
                    {/* Actions */}
                    <div className="modal-footer" style={{ marginTop: '0.6rem' }}>
                        <button
                            type="button"
                            className="pill-btn"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            className="pill-btn active"
                            disabled={loading}
                            style={{ padding: '0.65rem 1.6rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                        >
                            {loading && <Loader2 size={16} className="btn-spinner" />}
                            <span>{loading ? 'Création en cours...' : 'Créer le contrat'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
 
 
}