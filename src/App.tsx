import React, { useState, useEffect, useMemo } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { 
  LayoutDashboard, 
  Package, 
  Truck, 
  MapPin, 
  CheckCircle, 
  LogOut, 
  Users, 
  Plus, 
  Camera, 
  FileText, 
  Search, 
  AlertCircle,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
  History,
  Settings,
  Menu,
  X,
  ChevronRight,
  Layers,
  Send,
  MessageSquare,
  Check,
  Filter,
  Bell,
  Ticket,
  ShieldCheck,
  Scan,
  Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { format, differenceInDays } from 'date-fns';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { api } from './services/api';
import { User, Parcel, Company, Transaction, UserRole, CityAddress, ChatMessage, Collection, Notification } from './types';
import { CURRENCIES, PARCEL_STATUSES, CITIES, PAYMENT_METHODS } from './constants';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return d;
}

// --- Components ---

const Button = ({ className, variant = 'primary', ...props }: any) => {
  const variants: any = {
    primary: 'bg-yellow-400 text-black hover:bg-yellow-500 shadow-[0_0_15px_rgba(250,204,21,0.3)]',
    secondary: 'bg-zinc-900 text-yellow-400 border border-yellow-400/30 hover:bg-zinc-800',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'bg-transparent text-yellow-400 hover:bg-yellow-400/10',
  };
  return (
    <button 
      className={cn('px-4 py-2 rounded-lg font-bold uppercase tracking-wider text-xs transition-all active:scale-95 disabled:opacity-50', variants[variant], className)} 
      {...props} 
    />
  );
};

const Input = ({ className, label, ...props }: any) => (
  <div className="space-y-1">
    {label && <label className="text-xs font-bold uppercase tracking-widest text-yellow-400/70">{label}</label>}
    <input 
      className={cn('w-full px-3 py-2 bg-zinc-900 border border-yellow-400/20 text-yellow-400 rounded-lg focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none transition-all placeholder:text-yellow-400/20', className)} 
      {...props} 
    />
  </div>
);

const Select = ({ className, label, options, ...props }: any) => (
  <div className="space-y-1">
    {label && <label className="text-xs font-bold uppercase tracking-widest text-yellow-400/70">{label}</label>}
    <select 
      className={cn('w-full px-3 py-2 bg-zinc-900 border border-yellow-400/20 text-yellow-400 rounded-lg focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none transition-all', className)} 
      {...props}
    >
      {options.map((opt: any) => (
        <option key={opt.value || opt} value={opt.value || opt} className="bg-zinc-900">{opt.label || opt}</option>
      ))}
    </select>
  </div>
);

const Card = ({ children, className }: any) => (
  <div className={cn('bg-zinc-900/50 backdrop-blur-md rounded-xl border border-yellow-400/10 shadow-xl overflow-hidden', className)}>
    {children}
  </div>
);

const ProgressBar = ({ status }: { status: string }) => {
  const currentIndex = PARCEL_STATUSES.findIndex(s => s.id === status);
  
  return (
    <div className="w-full py-2 px-1">
      <div className="relative flex justify-between items-center">
        {/* Background Line */}
        <div className="absolute top-[6px] left-0 w-full h-[2px] bg-zinc-800 z-0" />
        
        {/* Active Line */}
        <div 
          className="absolute top-[6px] left-0 h-[2px] bg-yellow-400 z-0 transition-all duration-500" 
          style={{ width: `${(currentIndex / (PARCEL_STATUSES.length - 1)) * 100}%` }}
        />

        {PARCEL_STATUSES.map((s, idx) => (
          <div key={s.id} className="relative z-10 flex flex-col items-center">
            <div className={cn(
              "w-3 h-3 rounded-full border-2 transition-all duration-300",
              idx <= currentIndex 
                ? "bg-yellow-400 border-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.4)]" 
                : "bg-zinc-950 border-zinc-700"
            )} />
            <span className={cn(
              "text-[7px] font-black uppercase mt-1 tracking-tighter",
              idx <= currentIndex ? "text-yellow-400" : "text-zinc-600"
            )}>
              {s.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('gsk_token'));
  const [view, setView] = useState('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [cityAddresses, setCityAddresses] = useState<CityAddress[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [toasts, setToasts] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<any[]>(JSON.parse(localStorage.getItem('gsk_offline_queue') || '[]'));
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(false);
  const [chatPhoto, setChatPhoto] = useState<string | null>(null);
  const [settings, setSettings] = useState<any>({ exchange_rate: '2800', language: 'fr' });
  const [language, setLanguage] = useState(localStorage.getItem('gsk_lang') || 'fr');

  const TRANSLATIONS: any = {
    fr: {
      dashboard: 'Tableau de Bord',
      facturation: 'Facturation',
      depot: 'Dépôt Départ',
      embarquement: 'Embarquement',
      suivi: 'Suivi Colis',
      livrable: 'Dépôt Arrivée',
      retrait: 'Retrait Colis',
      chat: 'Chat Pro',
      history: 'Historique',
      settings: 'Paramètres',
      rapport: 'Rapport',
      finances: 'Finances',
      admin: 'Administration',
      cat_logistics: 'Transport de marchandises',
      cat_transport: 'Transport de personnes',
      cat_events: 'Gestion d\'événements',
      business_category: 'Catégorie d\'activité',
      company_logo: 'Logo de l\'entreprise',
      upload_logo: 'Télécharger le logo',
      tickets: 'Billetterie',
      new_ticket: 'Nouveau Billet',
      passenger_name: 'Nom du Passager',
      event_name: 'Nom de l\'Événement',
      departure_city: 'Ville de Départ',
      destination_city: 'Ville de Destination',
      departure_time: 'Heure de Départ',
      ticket_type: 'Type de Billet',
      passenger: 'Passager',
      event: 'Événement',
      logout: 'Quitter',
      search: 'Rechercher...',
      save: 'Enregistrer',
      cancel: 'Annuler',
      confirm: 'Confirmer',
      error: 'Erreur',
      success: 'Succès',
      loading: 'Chargement...',
      welcome: 'Bienvenue',
      total_parcels: 'Total Colis',
      income: 'Recettes',
      expense: 'Dépenses',
      balance: 'Balance Nette',
      exchange_rate: 'Taux de Change',
      language_select: 'Langue du Système',
      offline_mode: 'Mode Hors-Ligne',
      offline_desc: 'L\'application utilise une mise en cache locale. Vos actions sont synchronisées automatiquement.',
      carrier_info: 'Informations Transporteur',
      agency_name: 'Nom de l\'Agence',
      driver_name: 'Nom du Chauffeur',
      vehicle_plate: 'Plaque d\'Immatriculation',
      estimated_arrival: 'Date d\'Arrivée Probable',
      select_parcels: 'Sélectionner les Colis',
      validate_loading: 'Valider Embarquement',
      note_expense: 'Noter une Dépense',
      amount: 'Montant',
      currency: 'Devise',
      description: 'Description',
      category: 'Catégorie',
      take_photo: 'Prendre Photo',
      scan_code: 'Scanner Code-Barres / QR',
      profitability_route: 'Rentabilité par Trajet',
      expense_analysis: 'Analyse des Dépenses',
      income_total: 'Recettes Totales',
      expense_total: 'Dépenses Totales',
      net_balance: 'Balance Nette',
      general_dashboard: 'Général',
      in_depot: 'En Dépôt',
      in_transit: 'En Transit',
      delivered: 'Livrés',
      transfer_status: 'Statut des Transferts',
      financial_summary: 'Résumé Financier',
      restricted_access: 'Accès restreint',
      depot_alerts: 'Alertes Dépôt (3+ jours)',
      tracking_alerts: 'Alertes Suivi (>12h)',
      depot_alerts_desc: 'colis sont en dépôt depuis plus de 3 jours.',
      tracking_alerts_desc: 'colis en transit n\'ont pas encore été confirmés par le service de suivi.',
      agents: 'Agents',
      parcels: 'Colis',
      new_billing: 'Nouvelle Facturation',
      sender: 'Expéditeur',
      receiver: 'Destinataire',
      parcel_details: 'Détails du Colis',
      payment_status: 'Statut Paiement',
      payment_method: 'Mode de Paiement',
      validate_and_print: 'Valider et Imprimer Facture',
      port_due: 'Port Dû (À payer à l\'arrivée)',
      port_paid: 'Port Payé (Cash)',
      loading_manifest: 'Manifeste d\'Embarquement',
      parcel_code: 'Code Colis',
      carrier_plate: 'Transporteur / Plaque',
      send_date: 'Date Envoi',
      expected_arrival: 'Arrivée Prévue',
      status: 'Statut',
      all_parcels: 'Tous les Colis',
      tracking_transit: 'Suivi (Transit)',
      arrival_depot: 'Dépôt Arrivée',
      withdrawal_authorized: 'Retrait Autorisé',
      incorrect_withdrawal_code: 'Code de retrait incorrect ou non autorisé',
      success_billing: 'Colis enregistré avec succès!',
      error_billing: 'Erreur lors de l\'enregistrement',
      tracking_report_sent: 'Rapport envoyé dans le chat',
      arrival_confirmed: 'Arrivée confirmée pour toute la collection',
      name: 'Nom',
      contact: 'Contact',
      price: 'Prix',
      city: 'Ville',
      take_photo_and_load: 'Prendre Photo & Embarquer',
      confirm_continuity: 'Confirmer Continuité',
      arrival_depot_storage: 'Mise en Dépôt Arrivée',
      withdrawal_code_placeholder: 'Code de retrait...',
      validate_delivery: 'Valider Livraison',
      authorize: 'Autoriser',
      notification_sent: 'Notification envoyée',
      loading_photo: 'Photo Embarquement',
      financial_management: 'Gestion Financière',
      new_transaction: 'Nouvelle Transaction',
      type: 'Type',
      income_label: 'Recette',
      expense_label: 'Dépense',
      amount_label: 'Montant',
      currency_label: 'Devise',
      description_label: 'Description',
      category_label: 'Catégorie',
      link_to_collection: 'Lier à une Collection (Route)',
      none: 'Aucune',
      transaction_saved: 'Transaction enregistrée',
      transport: 'Transport',
      rent: 'Loyer',
      salaries: 'Salaires',
      maintenance: 'Maintenance',
      customs: 'Douane',
      others: 'Autres',
      activity_history: 'Historique des Activités',
      new_parcel_title: 'Nouveau colis',
      unknown_agent: 'Inconnu',
      agent: 'Agent',
      start_date: 'Date Début',
      end_date: 'Date Fin',
      client_name: 'Nom Client',
      filter: 'Filtrer',
      export_pdf: 'Exporter PDF',
      performance_report: 'Rapport de Performance',
      reports_stats: 'Rapports & Statistiques',
      download_pdf: 'Télécharger Rapport PDF',
      general_report_title: 'RAPPORT GÉNÉRAL GSK LOGISTICS',
      generated_at: 'Généré le',
      parcel_summary: 'RÉSUMÉ DES COLIS',
      total_parcels_label: 'Total Colis',
      financial_summary_label: 'RÉSUMÉ FINANCIER',
      total_income_label: 'Recettes Totales',
      total_expenses_label: 'Dépenses Totales',
      balance_label: 'Balance',
      total_volume: 'Volume Total',
      parcels_registered: 'Colis enregistrés',
      total_collected: 'Total encaissé',
      total_disbursed: 'Total décaissé',
      status_distribution: 'Répartition par Statut',
      system_administration: 'Administration Système',
      delivery_cities_global: 'Villes de Livraison (Global)',
      choose_global_city: 'Choisir une Ville du Globe',
      local_delivery_address: 'Adresse de Livraison Locale',
      local_contact: 'Contact Local',
      activate_city: 'Activer cette Ville',
      deactivate: 'Désactiver',
      delete: 'Supprimer',
      remove: 'Retirer',
      admin_management: 'Gestion Administrateurs',
      company_name: 'Nom Entreprise',
      full_name: 'Nom Complet',
      username: 'Identifiant',
      password: 'Mot de Passe',
      add_admin: 'Ajouter Administrateur',
      promote_assistant: 'Promouvoir Assistant',
      team_management: 'Gestion Équipe (Agents/Superviseurs)',
      role: 'Rôle',
      company: 'Entreprise',
      saving: 'Enregistrement...',
      remove_access: 'Retirer Accès',
      restore_access: 'Rétablir Accès',
      delivery_addresses_by_city: 'Adresses de Livraison par Ville',
      full_address: 'Adresse Complète',
      contact_phone: 'Contact (Téléphone)',
      add_address: 'Ajouter Adresse',
      login_title: 'GSK LOGISTICS',
      login_subtitle: 'Transport Express & Logistique',
      login_id_placeholder: 'ID Utilisateur',
      login_password_placeholder: '••••••••',
      authenticating: 'Authentification...',
      access_system: 'Accéder au Système',
      user_creation_failed: 'Erreur: Impossible de créer l\'utilisateur. Vérifiez si l\'identifiant existe déjà.',
      city_activated: 'Ville activée pour livraison',
      delete_city_confirm: 'Supprimer cette ville ?',
      delete_error: 'Erreur lors de la suppression',
      new_password_for: 'Nouveau mot de passe pour',
      invoice_title: 'FACTURE GSK LOGISTICS',
      tracking_code: 'Code Suivi',
      withdrawal_code: 'Code Retrait',
      date_label: 'Date',
      sender_label: 'EXPÉDITEUR',
      receiver_label: 'DESTINATAIRE',
      parcel_details_label: 'DÉTAILS DU COLIS',
      destination_label: 'Destination',
      agent_label: 'Agent',
      delivery_address_label: 'ADRESSE DE LIVRAISON',
      contact_label: 'Contact',
      payment_label: 'PAIEMENT',
      amount_to_pay: 'Montant à Payer',
      payment_method_label: 'Mode de Paiement',
      payment_status_label: 'Statut du Paiement',
      thank_you: 'Merci pour votre confiance !',
      price_label: 'PRIX',
      cash_paid: 'CASH (PAYÉ)',
      withdrawal_slip_title: 'GSK LOGISTICS - BORDEREAU DE RETRAIT',
      signature_client: 'SIGNATURE CLIENT',
      signature_agent: 'SIGNATURE AGENT',
      tracking_report_title: 'RAPPORT DE SUIVI',
      parcels_delayed: 'colis en retard d\'embarquement (>12h)',
      codes_label: 'Codes',
      professional_chat: 'Chat Professionnel',
      recipient_label: 'Destinataire',
      everyone_public: 'Tout le monde (Public)',
      private_message_placeholder: 'Message privé...',
      public_message_placeholder: 'Message public...',
      expense_saved: 'Dépense enregistrée',
      twilio_configuration: 'Configuration Twilio',
      twilio_sid: 'Twilio SID',
      twilio_auth_token: 'Twilio Auth Token',
      twilio_phone_number: 'Numéro Twilio',
      twilio_status: 'Statut Twilio',
      configured: 'Configuré',
      not_configured: 'Non configuré',
      configure: 'Configurer',
      register_admin: 'Inscription Administrateur',
      pending_validation: 'En attente de validation',
      approve: 'Approuver',
      reject: 'Rejeter',
      registration_success: 'Demande envoyée. Attendez la validation.',
      already_have_account: 'Déjà un compte ? Se connecter',
      no_account_register: 'Pas de compte ? S\'inscrire comme Administrateur',
      pending_admins: 'Administrateurs en attente',
      tax_id: 'Numéro d\'impôt',
      head_office: 'Siège social',
      main_contact: 'Contact principal',
      address: 'Adresse',
      account_holder_1: 'Identité Mandataire 1',
      account_holder_2: 'Identité Mandataire 2',
      id_card: 'Carte d\'identité',
      operating_license: 'Licence d\'exploitation (Facultative)',
      main_delivery_city: 'Ville principale des livraisons',
      global_search_placeholder: 'Rechercher un colis (Code, Destinataire, Retrait)...',
      search_results: 'Résultats de recherche',
      no_results: 'Aucun colis trouvé pour cette recherche.',
      status_history: 'Historique des Statuts',
      changed_by: 'Modifié par',
      no_history: 'Aucun historique disponible',
      select_all: 'Tout Sélectionner',
      validate_selected: 'Valider Sélection',
      confirm_tracking: 'Confirmer Suivi',
      boarding_manifest: 'Manifeste d\'Embarquement',
      scan_ticket: 'Scanner Billet',
      ticket_used: 'Billet déjà utilisé',
      ticket_valid: 'Billet Valide',
      ticket_invalid: 'Billet Invalide',
      share_whatsapp: 'Partager via WhatsApp',
      offline_sync: 'Synchronisation Hors-Ligne',
      sync_pending: 'Synchronisation en attente...',
      delete_permanent_confirm: 'Êtes-vous sûr de vouloir supprimer définitivement cet administrateur ? Cette action est irréversible.',
      delete_temporary: 'Supprimer temporairement',
      delete_permanent: 'Supprimer définitivement',
      restore: 'Rétablir',
    },
    en: {
      dashboard: 'Dashboard',
      facturation: 'Billing',
      depot: 'Origin Depot',
      embarquement: 'Loading',
      suivi: 'Tracking',
      livrable: 'Arrival Depot',
      retrait: 'Parcel Pickup',
      chat: 'Pro Chat',
      history: 'History',
      settings: 'Settings',
      rapport: 'Report',
      finances: 'Finances',
      admin: 'Administration',
      logout: 'Logout',
      search: 'Search...',
      save: 'Save',
      cancel: 'Cancel',
      confirm: 'Confirm',
      error: 'Error',
      success: 'Success',
      loading: 'Loading...',
      welcome: 'Welcome',
      total_parcels: 'Total Parcels',
      income: 'Income',
      expense: 'Expenses',
      balance: 'Net Balance',
      exchange_rate: 'Exchange Rate',
      language_select: 'System Language',
      offline_mode: 'Offline Mode',
      offline_desc: 'The application uses local caching. Your actions are automatically synchronized.',
      carrier_info: 'Carrier Information',
      agency_name: 'Agency Name',
      driver_name: 'Driver Name',
      vehicle_plate: 'Vehicle Plate',
      estimated_arrival: 'Estimated Arrival',
      select_parcels: 'Select Parcels',
      validate_loading: 'Validate Loading',
      note_expense: 'Note Expense',
      amount: 'Amount',
      currency: 'Currency',
      description: 'Description',
      category: 'Category',
      take_photo: 'Take Photo',
      scan_code: 'Scan Barcode / QR',
      profitability_route: 'Route Profitability',
      expense_analysis: 'Expense Analysis',
      income_total: 'Total Income',
      expense_total: 'Total Expenses',
      net_balance: 'Net Balance',
      general_dashboard: 'General Dashboard',
      in_depot: 'In Depot',
      in_transit: 'In Transit',
      delivered: 'Delivered',
      transfer_status: 'Transfer Status',
      financial_summary: 'Financial Summary',
      restricted_access: 'Restricted Access',
      depot_alerts: 'Depot Alerts (3+ days)',
      tracking_alerts: 'Tracking Alerts (>12h)',
      depot_alerts_desc: 'parcels have been in depot for more than 3 days.',
      tracking_alerts_desc: 'parcels in transit have not yet been confirmed by the tracking service.',
      agents: 'Agents',
      parcels: 'Parcels',
      new_billing: 'New Billing',
      sender: 'Sender',
      receiver: 'Receiver',
      parcel_details: 'Parcel Details',
      destination_city: 'Destination City',
      payment_status: 'Payment Status',
      payment_method: 'Payment Method',
      validate_and_print: 'Validate and Print Invoice',
      port_due: 'Port Due (Pay on arrival)',
      port_paid: 'Port Paid (Cash)',
      loading_manifest: 'Loading Manifest',
      parcel_code: 'Parcel Code',
      carrier_plate: 'Carrier / Plate',
      send_date: 'Send Date',
      expected_arrival: 'Expected Arrival',
      status: 'Status',
      all_parcels: 'All Parcels',
      tracking_transit: 'Tracking (Transit)',
      arrival_depot: 'Arrival Depot',
      withdrawal_authorized: 'Withdrawal Authorized',
      incorrect_withdrawal_code: 'Incorrect or unauthorized withdrawal code',
      success_billing: 'Parcel registered successfully!',
      error_billing: 'Error during registration',
      tracking_report_sent: 'Report sent to chat',
      arrival_confirmed: 'Arrival confirmed for the entire collection',
      name: 'Name',
      contact: 'Contact',
      price: 'Price',
      city: 'City',
      take_photo_and_load: 'Take Photo & Load',
      confirm_continuity: 'Confirm Continuity',
      arrival_depot_storage: 'Arrival Depot Storage',
      withdrawal_code_placeholder: 'Withdrawal code...',
      validate_delivery: 'Validate Delivery',
      authorize: 'Authorize',
      notification_sent: 'Notification sent',
      loading_photo: 'Loading Photo',
      financial_management: 'Financial Management',
      new_transaction: 'New Transaction',
      type: 'Type',
      income_label: 'Income',
      expense_label: 'Expense',
      amount_label: 'Amount',
      currency_label: 'Currency',
      description_label: 'Description',
      category_label: 'Category',
      link_to_collection: 'Link to Collection (Route)',
      none: 'None',
      transaction_saved: 'Transaction saved',
      transport: 'Transport',
      rent: 'Rent',
      salaries: 'Salaries',
      maintenance: 'Maintenance',
      customs: 'Customs',
      others: 'Others',
      activity_history: 'Activity History',
      new_parcel_title: 'New parcel',
      unknown_agent: 'Unknown',
      agent: 'Agent',
      start_date: 'Start Date',
      end_date: 'End Date',
      client_name: 'Client Name',
      filter: 'Filter',
      export_pdf: 'Export PDF',
      performance_report: 'Performance Report',
      reports_stats: 'Reports & Statistics',
      download_pdf: 'Download PDF Report',
      general_report_title: 'GSK LOGISTICS GENERAL REPORT',
      generated_at: 'Generated on',
      parcel_summary: 'PARCEL SUMMARY',
      total_parcels_label: 'Total Parcels',
      financial_summary_label: 'FINANCIAL SUMMARY',
      total_income_label: 'Total Income',
      total_expenses_label: 'Total Expenses',
      balance_label: 'Balance',
      total_volume: 'Total Volume',
      parcels_registered: 'Parcels registered',
      total_collected: 'Total collected',
      total_disbursed: 'Total disbursed',
      status_distribution: 'Status Distribution',
      system_administration: 'System Administration',
      delivery_cities_global: 'Delivery Cities (Global)',
      choose_global_city: 'Choose a Global City',
      local_delivery_address: 'Local Delivery Address',
      local_contact: 'Local Contact',
      activate_city: 'Activate this City',
      deactivate: 'Deactivate',
      delete: 'Delete',
      remove: 'Remove',
      admin_management: 'Admin Management',
      company_name: 'Company Name',
      full_name: 'Full Name',
      username: 'Username',
      password: 'Password',
      add_admin: 'Add Administrator',
      promote_assistant: 'Promote Assistant',
      team_management: 'Team Management (Agents/Supervisors)',
      role: 'Role',
      company: 'Company',
      saving: 'Saving...',
      remove_access: 'Remove Access',
      restore_access: 'Restore Access',
      delivery_addresses_by_city: 'Delivery Addresses by City',
      full_address: 'Full Address',
      contact_phone: 'Contact (Phone)',
      add_address: 'Add Address',
      login_title: 'GSK LOGISTICS',
      login_subtitle: 'Express Transport & Logistics',
      login_id_placeholder: 'User ID',
      login_password_placeholder: '••••••••',
      authenticating: 'Authenticating...',
      access_system: 'Access System',
      user_creation_failed: 'Error: Failed to create user. Check if username already exists.',
      city_activated: 'City activated for delivery',
      delete_city_confirm: 'Delete this city?',
      delete_error: 'Error during deletion',
      new_password_for: 'New password for',
      invoice_title: 'GSK LOGISTICS INVOICE',
      tracking_code: 'Tracking Code',
      withdrawal_code: 'Withdrawal Code',
      date_label: 'Date',
      sender_label: 'SENDER',
      receiver_label: 'RECEIVER',
      parcel_details_label: 'PARCEL DETAILS',
      destination_label: 'Destination',
      agent_label: 'Agent',
      delivery_address_label: 'DELIVERY ADDRESS',
      contact_label: 'Contact',
      payment_label: 'PAYMENT',
      amount_to_pay: 'Amount to Pay',
      payment_method_label: 'Payment Method',
      payment_status_label: 'Payment Status',
      thank_you: 'Thank you for your trust!',
      price_label: 'PRICE',
      cash_paid: 'CASH (PAID)',
      withdrawal_slip_title: 'GSK LOGISTICS - WITHDRAWAL SLIP',
      signature_client: 'CLIENT SIGNATURE',
      signature_agent: 'AGENT SIGNATURE',
      tracking_report_title: 'TRACKING REPORT',
      parcels_delayed: 'parcels delayed for loading (>12h)',
      codes_label: 'Codes',
      professional_chat: 'Professional Chat',
      recipient_label: 'Recipient',
      everyone_public: 'Everyone (Public)',
      private_message_placeholder: 'Private message...',
      public_message_placeholder: 'Public message...',
      expense_saved: 'Expense recorded',
      twilio_configuration: 'Twilio Configuration',
      twilio_sid: 'Twilio SID',
      twilio_auth_token: 'Twilio Auth Token',
      twilio_phone_number: 'Twilio Phone Number',
      twilio_status: 'Twilio Status',
      configured: 'Configured',
      not_configured: 'Not Configured',
      configure: 'Configure',
      register_admin: 'Administrator Registration',
      pending_validation: 'Pending Validation',
      approve: 'Approve',
      reject: 'Reject',
      registration_success: 'Request sent. Wait for validation.',
      already_have_account: 'Already have an account? Login',
      no_account_register: 'No account? Register as Administrator',
      pending_admins: 'Pending Administrators',
      tax_id: 'Tax ID',
      head_office: 'Head Office',
      main_contact: 'Main Contact',
      address: 'Address',
      account_holder_1: 'Main Account Holder 1',
      account_holder_2: 'Main Account Holder 2',
      id_card: 'ID Card',
      operating_license: 'Operating License (Optional)',
      main_delivery_city: 'Main Delivery City',
      global_search_placeholder: 'Search parcel (Code, Recipient, Withdrawal)...',
      search_results: 'Search Results',
      no_results: 'No parcels found for this search.',
      status_history: 'Status History',
      changed_by: 'Changed by',
      no_history: 'No history available',
      select_all: 'Select All',
      validate_selected: 'Validate Selected',
      confirm_tracking: 'Confirm Tracking',
      boarding_manifest: 'Boarding Manifest',
      scan_ticket: 'Scan Ticket',
      ticket_used: 'Ticket already used',
      ticket_valid: 'Valid Ticket',
      ticket_invalid: 'Invalid Ticket',
      share_whatsapp: 'Share via WhatsApp',
      offline_sync: 'Offline Sync',
      sync_pending: 'Sync pending...',
      delete_permanent_confirm: 'Are you sure you want to permanently delete this administrator? This action is irreversible.',
      delete_temporary: 'Temporary Delete',
      delete_permanent: 'Permanent Delete',
      restore: 'Restore',
    },
    ln: { // Lingala
      dashboard: 'Etando ya Mosala',
      facturation: 'Kofutisa',
      depot: 'Esika ya Kotia',
      embarquement: 'Komata na Motuka',
      suivi: 'Kolanda Eloko',
      livrable: 'Esika ya Kokoma',
      retrait: 'Kozua Eloko',
      chat: 'Lisolo',
      history: 'Lisolo ya Kala',
      settings: 'Boponami',
      rapport: 'Lapolo',
      finances: 'Mbongo',
      admin: 'Boyangeli',
      logout: 'Kobima',
      search: 'Koluka...',
      save: 'Kobomba',
      cancel: 'Kotika',
      confirm: 'Kondima',
      error: 'Mbeba',
      success: 'Malamu',
      loading: 'Ezali koya...',
      welcome: 'Mbote',
      total_parcels: 'Nyonso ya Biloko',
      income: 'Mbongo Ekoti',
      expense: 'Mbongo Ebimi',
      balance: 'Mbongo Etikali',
      exchange_rate: 'Talo ya Mbongo',
      language_select: 'Lokota ya Mosala',
      offline_mode: 'Mosala Soki Internet Ezali Te',
      offline_desc: 'Mosala ekobombama na kati ya masini. Ekosangana soki internet ezongi.',
      carrier_info: 'Sango ya Motuka',
      agency_name: 'Nkombo ya Ndako',
      driver_name: 'Nkombo ya Chauffeur',
      vehicle_plate: 'Nimelo ya Motuka',
      estimated_arrival: 'Mokolo ya Kokoma',
      select_parcels: 'Pona Biloko',
      validate_loading: 'Ndima Komata',
      note_expense: 'Koma Mbongo Ebimi',
      amount: 'Talo',
      currency: 'Mbongo',
      description: 'Ndimbola',
      category: 'Lolenge',
      take_photo: 'Kanga Photo',
      scan_code: 'Scan Code',
      profitability_route: 'Litomba na Nzela',
      expense_analysis: 'Kotala Mbongo Ebimi',
      income_total: 'Mbongo Nyonso Ekoti',
      expense_total: 'Mbongo Nyonso Ebimi',
      net_balance: 'Mbongo Etikali',
      general_dashboard: 'ya Boyangeli',
      in_depot: 'Na Esika ya Kotia',
      in_transit: 'Na Nzela',
      delivered: 'Ekoma',
      transfer_status: 'Lolenge ya Bokomi',
      financial_summary: 'Sango ya Mbongo',
      restricted_access: 'Okoki kokota te',
      depot_alerts: 'Kakebisa Esika ya Kotia (Mikolo 3+)',
      tracking_alerts: 'Kakebisa Kolanda (Ngonga 12+)',
      depot_alerts_desc: 'biloko ezali na esika ya kotia koleka mikolo 3.',
      tracking_alerts_desc: 'biloko na nzela naino endimami te na service ya kolanda.',
      agents: 'Basali',
      parcels: 'Biloko',
      new_billing: 'Kofutisa ya Sika',
      sender: 'Motindi',
      receiver: 'Mozui',
      parcel_details: 'Sango ya Eloko',
      destination_city: 'Engumba ya Kokoma',
      payment_status: 'Lolenge ya Kofuta',
      payment_method: 'Ndenge ya Kofuta',
      validate_and_print: 'Ndima mpe Bimisa Facture',
      port_due: 'Kofuta soki ekomi',
      port_paid: 'Ofuti kala',
      loading_manifest: 'Lapolo ya Komata',
      parcel_code: 'Nimelo ya Eloko',
      carrier_plate: 'Motuka / Plaque',
      send_date: 'Mokolo ya Kotinda',
      expected_arrival: 'Mokolo ya Kokoma',
      status: 'Lolenge',
      all_parcels: 'Biloko Nyonso',
      tracking_transit: 'Kolanda (Na Nzela)',
      arrival_depot: 'Esika ya Kokoma',
      withdrawal_authorized: 'Okoki kozua',
      incorrect_withdrawal_code: 'Nimelo ya kozua ezali mabe',
      success_billing: 'Eloko ekomami malamu!',
      error_billing: 'Mbeba na kokoma',
      tracking_report_sent: 'Lapolo etindami na chat',
      arrival_confirmed: 'Kokoma endimami mpo na nyonso',
      name: 'Nkombo',
      contact: 'Contact',
      price: 'Talo',
      city: 'Engumba',
      take_photo_and_load: 'Kanga Photo mpe Mata',
      confirm_continuity: 'Ndima Kolanda',
      arrival_depot_storage: 'Kotia na Esika ya Kokoma',
      withdrawal_code_placeholder: 'Nimelo ya kozua...',
      validate_delivery: 'Ndima Kozua',
      authorize: 'Ndima',
      notification_sent: 'Sango etindami',
      loading_photo: 'Photo ya Komata',
      financial_management: 'Boyangeli Mbongo',
      new_transaction: 'Mbongo ya Sika',
      type: 'Lolenge',
      income_label: 'Mbongo Ekoti',
      expense_label: 'Mbongo Ebimi',
      amount_label: 'Talo',
      currency_label: 'Mbongo',
      description_label: 'Ndimbola',
      category_label: 'Lolenge',
      link_to_collection: 'Kanga na Nzela',
      none: 'Moko te',
      transaction_saved: 'Mbongo ekomami malamu',
      transport: 'Transport',
      rent: 'Loyer',
      salaries: 'Salaires',
      maintenance: 'Maintenance',
      customs: 'Douane',
      others: 'Misusu',
      activity_history: 'Lisolo ya Mosala',
      new_parcel_title: 'Eloko ya sika',
      unknown_agent: 'Ayebani te',
      agent: 'Mosali',
      start_date: 'Mokolo ya Kobanda',
      end_date: 'Mokolo ya Kosuka',
      client_name: 'Nkombo ya Client',
      filter: 'Pona',
      export_pdf: 'Bimisa PDF',
      performance_report: 'Lapolo ya Mosala',
      reports_stats: 'Lapolo mpe Mitango',
      download_pdf: 'Bimisa Lapolo PDF',
      general_report_title: 'LAPOLO YA NYONSO GSK LOGISTICS',
      generated_at: 'Ebimi mokolo ya',
      parcel_summary: 'LAPOLO YA BILOKO',
      total_parcels_label: 'Nyonso ya Biloko',
      financial_summary_label: 'LAPOLO YA MBONGO',
      total_income_label: 'Mbongo Nyonso Ekoti',
      total_expenses_label: 'Mbongo Nyonso Ebimi',
      balance_label: 'Mbongo Etikali',
      total_volume: 'Nyonso ya Biloko',
      parcels_registered: 'Biloko ekomami',
      total_collected: 'Mbongo Nyonso Ekoti',
      total_disbursed: 'Mbongo Nyonso Ebimi',
      status_distribution: 'Lolenge ya Bokaboli',
      system_administration: 'Boyangeli ya Masini',
      delivery_cities_global: 'Engumba ya Bokomi (Nyonso)',
      choose_global_city: 'Pona Engumba ya Mokili',
      local_delivery_address: 'Adresi ya Bokomi ya Esika oyo',
      local_contact: 'Contact ya Esika oyo',
      activate_city: 'Pela Engumba oyo',
      deactivate: 'Longola',
      delete: 'Longola',
      remove: 'Longola',
      admin_management: 'Boyangeli ya Bakonzi',
      company_name: 'Nkombo ya Ndako',
      full_name: 'Nkombo ya Mobimba',
      username: 'Identifiant',
      password: 'Mot de Passe',
      add_admin: 'Bakisa Mokonzi',
      promote_assistant: 'Tombola Assistant',
      team_management: 'Boyangeli ya Basali (Agents/Superviseurs)',
      role: 'Mosala',
      company: 'Ndako',
      saving: 'Ezali kokoma...',
      remove_access: 'Longola Nzela',
      restore_access: 'Zongisa Nzela',
      delivery_addresses_by_city: 'Adresi ya Bokomi na Engumba',
      full_address: 'Adresi ya Mobimba',
      contact_phone: 'Contact (Téléphone)',
      add_address: 'Bakisa Adresi',
      login_title: 'GSK LOGISTICS',
      login_subtitle: 'Transport ya Mbangu & Logistique',
      login_id_placeholder: 'ID ya Mosali',
      login_password_placeholder: '••••••••',
      authenticating: 'Ezali kotala...',
      access_system: 'Kota na kati',
      user_creation_failed: 'Mbeba: Ekoki kokoma mosali te. Tala soki nkombo ezali kala.',
      city_activated: 'Engumba epelami mpo na bokomi',
      delete_city_confirm: 'Longola engumba oyo?',
      delete_error: 'Mbeba na bolongoli',
      new_password_for: 'Mot de passe ya sika mpo na',
      invoice_title: 'FACTURE GSK LOGISTICS',
      tracking_code: 'Nimelo ya Kolanda',
      withdrawal_code: 'Nimelo ya Kozua',
      date_label: 'Mokolo',
      sender_label: 'MOTINDI',
      receiver_label: 'MOZUI',
      parcel_details_label: 'SANGO YA ELOKO',
      destination_label: 'Engumba ya Kokoma',
      agent_label: 'Mosali',
      delivery_address_label: 'ADRESI YA BOKOMI',
      contact_label: 'Contact',
      payment_label: 'KOFUTA',
      amount_to_pay: 'Talo ya Kofuta',
      payment_method_label: 'Ndenge ya Kofuta',
      payment_status_label: 'Lolenge ya Kofuta',
      thank_you: 'Matondi mpo na confiance na bino !',
      price_label: 'TALO',
      cash_paid: 'CASH (EFUTAMI)',
      withdrawal_slip_title: 'GSK LOGISTICS - BORDEREAU YA KOZUA',
      signature_client: 'SIGNATURE YA MOZUI',
      signature_agent: 'SIGNATURE YA MOSALI',
      tracking_report_title: 'RAPPORT YA KOLANDA',
      parcels_delayed: 'biloko euti koumela mpo na kokotisa na motuka (>12h)',
      codes_label: 'Ba Nimelo',
      professional_chat: 'Lisolo ya Mosala',
      recipient_label: 'Mozui',
      everyone_public: 'Bato nionso (Public)',
      private_message_placeholder: 'Sango ya sekele...',
      public_message_placeholder: 'Sango mpo na banso...',
      expense_saved: 'Mbongo ebimi ekomami',
      twilio_configuration: 'Boponami ya Twilio',
      twilio_sid: 'Twilio SID',
      twilio_auth_token: 'Twilio Auth Token',
      twilio_phone_number: 'Nimelo ya Twilio',
      twilio_status: 'Statut ya Twilio',
      configured: 'Ebongisami',
      not_configured: 'Ebongisami te',
      configure: 'Kobongisa',
    },
    sw: { // Swahili
      dashboard: 'Dashibodi',
      facturation: 'Malipo',
      depot: 'Ghala la Mwanzo',
      embarquement: 'Kupakia',
      suivi: 'Ufuatiliaji',
      livrable: 'Ghala la Kuwasili',
      retrait: 'Kuchukua Kifurushi',
      chat: 'Mazungumzo',
      history: 'Historia',
      settings: 'Mipangilio',
      rapport: 'Ripoti',
      finances: 'Fedha',
      admin: 'Utawala',
      logout: 'Ondoka',
      search: 'Tafuta...',
      save: 'Hifadhi',
      cancel: 'Ghairi',
      confirm: 'Thibitisha',
      error: 'Hitilafu',
      success: 'Mafanikio',
      loading: 'Inapakia...',
      welcome: 'Karibu',
      total_parcels: 'Jumla ya Vifurushi',
      income: 'Mapato',
      expense: 'Gharama',
      balance: 'Salio Halisi',
      exchange_rate: 'Kiwango cha Kubadilisha',
      language_select: 'Lugha ya Mfumo',
      offline_mode: 'Hali ya Nje ya Mtandao',
      offline_desc: 'Programu hutumia uhifadhi wa ndani. Vitendo vyako vinasawazishwa kiotomatiki.',
      carrier_info: 'Habari za Msafirishaji',
      agency_name: 'Jina la Wakala',
      driver_name: 'Jina la Dereva',
      vehicle_plate: 'Namba ya Gari',
      estimated_arrival: 'Kuwasili Kunatarajiwa',
      select_parcels: 'Chagua Vifurushi',
      validate_loading: 'Thibitisha Kupakia',
      note_expense: 'Gharama ya Kumbuka',
      amount: 'Kiasi',
      currency: 'Sarafu',
      description: 'Maelezo',
      category: 'Kategoria',
      take_photo: 'Piga Picha',
      scan_code: 'Scan Code',
      profitability_route: 'Faida kwa Njia',
      expense_analysis: 'Uchambuzi wa Gharama',
      income_total: 'Jumla ya Mapato',
      expense_total: 'Jumla ya Gharama',
      net_balance: 'Salio Halisi',
      general_dashboard: 'Kuu',
      in_depot: 'Ghalani',
      in_transit: 'Njia',
      delivered: 'Imewasilishwa',
      transfer_status: 'Hali ya Uhamisho',
      financial_summary: 'Muhtasari wa Fedha',
      restricted_access: 'Ufikiaji Umezuiwa',
      depot_alerts: 'Tahadhari za Ghala (Siku 3+)',
      tracking_alerts: 'Tahadhari za Ufuatiliaji (>12h)',
      depot_alerts_desc: 'vifurushi vimekuwa ghalani kwa zaidi ya siku 3.',
      tracking_alerts_desc: 'vifurushi vilivyo njiani bado havijathibitishwa na huduma ya ufuatiliaji.',
      agents: 'Wakala',
      parcels: 'Vifurushi',
      new_billing: 'Malipo Mapya',
      sender: 'Mtumaji',
      receiver: 'Mpokeaji',
      parcel_details: 'Maelezo ya Kifurushi',
      destination_city: 'Mji wa Marudio',
      payment_status: 'Hali ya Malipo',
      payment_method: 'Njia ya Malipo',
      validate_and_print: 'Thibitisha na Chapisha Ankara',
      port_due: 'Inalipwa wakati wa kuwasili',
      port_paid: 'Imelipwa tayari',
      loading_manifest: 'Orodha ya Kupakia',
      parcel_code: 'Nambari ya Kifurushi',
      carrier_plate: 'Msafirishaji / Namba',
      send_date: 'Tarehe ya Kutuma',
      expected_arrival: 'Kuwasili Kunatarajiwa',
      status: 'Hali',
      all_parcels: 'Vifurushi Vyote',
      tracking_transit: 'Ufuatiliaji (Njia)',
      arrival_depot: 'Ghala la Kuwasili',
      withdrawal_authorized: 'Utoaji umeruhusiwa',
      incorrect_withdrawal_code: 'Nambari ya utoaji si sahihi au hairuhusiwi',
      success_billing: 'Kifurushi kimesajiliwa kwa mafanikio!',
      error_billing: 'Hitilafu wakati wa usajili',
      tracking_report_sent: 'Ripoti imetumwa kwenye mazungumzo',
      arrival_confirmed: 'Kuwasili kumethibitishwa kwa mkusanyiko mzima',
      name: 'Jina',
      contact: 'Mawasiliano',
      price: 'Bei',
      city: 'Mji',
      take_photo_and_load: 'Piga Picha na Pakia',
      confirm_continuity: 'Thibitisha Mwendelezo',
      arrival_depot_storage: 'Hifadhi ya Ghala la Kuwasili',
      withdrawal_code_placeholder: 'Nambari ya utoaji...',
      validate_delivery: 'Thibitisha Uwasilishaji',
      authorize: 'Ruhusu',
      notification_sent: 'Taarifa imetumwa',
      loading_photo: 'Picha ya Kupakia',
      financial_management: 'Usimamizi wa Fedha',
      new_transaction: 'Malipo Mapya',
      type: 'Aina',
      income_label: 'Mapato',
      expense_label: 'Gharama',
      amount_label: 'Kiasi',
      currency_label: 'Sarafu',
      description_label: 'Maelezo',
      category_label: 'Kategoria',
      link_to_collection: 'Unganisha na Mkusanyiko',
      none: 'Hakuna',
      transaction_saved: 'Malipo yamehifadhiwa',
      transport: 'Usafiri',
      rent: 'Kodi',
      salaries: 'Mishahara',
      maintenance: 'Matengenezo',
      customs: 'Forodha',
      others: 'Nyingine',
      activity_history: 'Historia ya Shughuli',
      new_parcel_title: 'Kifurushi kipya',
      unknown_agent: 'Haijulikani',
      agent: 'Wakala',
      start_date: 'Tarehe ya Kuanza',
      end_date: 'Tarehe ya Kumaliza',
      client_name: 'Jina la Mteja',
      filter: 'Chuja',
      export_pdf: 'Hamisha PDF',
      performance_report: 'Ripoti ya Utendaji',
      reports_stats: 'Ripoti na Takwimu',
      download_pdf: 'Pakua Ripoti ya PDF',
      general_report_title: 'RIPOTI KUU YA GSK LOGISTICS',
      generated_at: 'Imetolewa mnamo',
      parcel_summary: 'MUHTASARI WA VIFURUSHI',
      total_parcels_label: 'Jumla ya Vifurushi',
      financial_summary_label: 'MUHTASARI WA FEDHA',
      total_income_label: 'Jumla ya Mapato',
      total_expenses_label: 'Jumla ya Gharama',
      balance_label: 'Salio',
      total_volume: 'Jumla ya Kiasi',
      parcels_registered: 'Vifurushi vimesajiliwa',
      total_collected: 'Jumla ya zilizokusanywa',
      total_disbursed: 'Jumla ya zilizotolewa',
      status_distribution: 'Usambazaji wa Hali',
      system_administration: 'Utawala wa Mfumo',
      delivery_cities_global: 'Miji ya Uwasilishaji (Ulimwenguni)',
      choose_global_city: 'Chagua Mji wa Ulimwengu',
      local_delivery_address: 'Anwani ya Uwasilishaji ya Ndani',
      local_contact: 'Mawasiliano ya Ndani',
      activate_city: 'Washa Mji huu',
      deactivate: 'Zima',
      delete: 'Futa',
      remove: 'Ondoa',
      admin_management: 'Usimamizi wa Wasimamizi',
      company_name: 'Jina la Kampuni',
      full_name: 'Jina Kamili',
      username: 'Kitambulisho',
      password: 'Nywila',
      add_admin: 'Ongeza Msimamizi',
      promote_assistant: 'Pandisha Cheo kuwa Msaidizi',
      team_management: 'Usimamizi wa Timu (Wakala/Wasimamizi)',
      role: 'Jukumu',
      company: 'Kampuni',
      saving: 'Inahifadhi...',
      remove_access: 'Ondoa Ufikiaji',
      restore_access: 'Rudisha Ufikiaji',
      delivery_addresses_by_city: 'Anwani za Uwasilishaji kwa Mji',
      full_address: 'Anwani Kamili',
      contact_phone: 'Mawasiliano (Simu)',
      add_address: 'Ongeza Anwani',
      login_title: 'GSK LOGISTICS',
      login_subtitle: 'Usafiri wa Haraka na Vifaa',
      login_id_placeholder: 'Kitambulisho cha Mtumiaji',
      login_password_placeholder: '••••••••',
      authenticating: 'Inathibitisha...',
      access_system: 'Ingia kwenye Mfumo',
      user_creation_failed: 'Hitilafu: Imeshindwa kuunda mtumiaji. Angalia ikiwa jina la mtumiaji tayari lipo.',
      city_activated: 'Mji umewashwa kwa uwasilishaji',
      delete_city_confirm: 'Futa mji huu?',
      delete_error: 'Hitilafu wakati wa kufuta',
      new_password_for: 'Nywila mpya ya',
      invoice_title: 'ANKARA YA GSK LOGISTICS',
      tracking_code: 'Nambari ya Ufuatiliaji',
      withdrawal_code: 'Nambari ya Utoaji',
      date_label: 'Tarehe',
      sender_label: 'MTUMAJI',
      receiver_label: 'MPOKEAJI',
      parcel_details_label: 'MAELEZO YA KIFURUSHI',
      destination_label: 'Marudio',
      agent_label: 'Wakala',
      delivery_address_label: 'ANWANI YA UWASILISHAJI',
      contact_label: 'Mawasiliano',
      payment_label: 'MALIPO',
      amount_to_pay: 'Kiasi cha Kulipa',
      payment_method_label: 'Njia ya Malipo',
      payment_status_label: 'Hali ya Malipo',
      thank_you: 'Asante kwa imani yako!',
      price_label: 'BEI',
      cash_paid: 'CASH (IMELIPWA)',
      withdrawal_slip_title: 'GSK LOGISTICS - CHETI CHA UTOAJI',
      signature_client: 'SAHIHI YA MTEJA',
      signature_agent: 'SAHIHI YA WAKALA',
      tracking_report_title: 'RIPOTI YA UFUATILIAJI',
      parcels_delayed: 'vifurushi vilivyochelewa kupakiwa (>12h)',
      codes_label: 'Nambari',
      professional_chat: 'Soga la Kitaalamu',
      recipient_label: 'Mpokeaji',
      everyone_public: 'Kila mtu (Umma)',
      private_message_placeholder: 'Ujumbe wa faragha...',
      public_message_placeholder: 'Ujumbe wa umma...',
      expense_saved: 'Gharama imerekodiwa',
      twilio_configuration: 'Mipangilio ya Twilio',
      twilio_sid: 'Twilio SID',
      twilio_auth_token: 'Twilio Auth Token',
      twilio_phone_number: 'Nambari ya Twilio',
      twilio_status: 'Hali ya Twilio',
      configured: 'Imesanidiwa',
      not_configured: 'Haijasanidiwa',
      configure: 'Kusanidi',
      register_admin: 'Usajili wa Msimamizi',
      pending_validation: 'Inasubiri Uidhinishaji',
      approve: 'Idhinisha',
      reject: 'Kataa',
      registration_success: 'Ombi limetumwa. Subiri uidhinishaji.',
      already_have_account: 'Tayari una akaunti? Ingia',
      no_account_register: 'Huna akaunti? Jisajili kama Msimamizi',
      pending_admins: 'Wasimamizi Wanaosubiri',
      tax_id: 'Nambari ya Kodi',
      head_office: 'Ofisi Kuu',
      main_contact: 'Mawasiliano Kuu',
      address: 'Anwani',
      account_holder_1: 'Mwenye Akaunti Mkuu 1',
      account_holder_2: 'Mwenye Akaunti Mkuu 2',
      id_card: 'Kitambulisho',
      operating_license: 'Leseni ya Uendeshaji (Hiari)',
      main_delivery_city: 'Mji Mkuu wa Uwasilishaji',
      global_search_placeholder: 'Tafuta kifurushi (Nambari, Mpokeaji, Kuchukua)...',
      search_results: 'Matokeo ya Utafutaji',
      no_results: 'Hakuna vifurushi vilivyopatikana kwa utafutaji huu.',
      status_history: 'Historia ya Hali',
      changed_by: 'Ilibadilishwa na',
      no_history: 'Hakuna historia inayopatikana',
      select_all: 'Chagua Zote',
      validate_selected: 'Thibitisha Zilizochaguliwa',
    }
  };

  const t = (key: string) => TRANSLATIONS[language]?.[key] || TRANSLATIONS['fr'][key] || key;

  const changeLanguage = (lang: string) => {
    setLanguage(lang);
    localStorage.setItem('gsk_lang', lang);
  };

  // Login State
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [registerData, setRegisterData] = useState({ 
    username: '', 
    password: '', 
    full_name: '', 
    company_name: '',
    category: 'logistics',
    logo_url: '',
    tax_id: '',
    head_office: '',
    main_contact: '',
    address: '',
    account_holder_1: '',
    account_holder_2: '',
    id_card_url: '',
    license_url: '',
    main_delivery_city: ''
  });
  const [isRegistering, setIsRegistering] = useState(false);
  const [showCamera, setShowCamera] = useState<{ id: number, status: string, field?: string } | null>(null);
  const [showCollection, setShowCollection] = useState(false);
  const [showQuickExpense, setShowQuickExpense] = useState(false);
  const [selectedParcelHistory, setSelectedParcelHistory] = useState<any>(null);
  const [parcelHistory, setParcelHistory] = useState<any[]>([]);

  const fetchParcelHistory = async (parcelId: number) => {
    try {
      const data = await api.get(`/api/parcels/${parcelId}/history`);
      setParcelHistory(data);
    } catch (e) {
      console.error('Failed to fetch history:', e);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('gsk_token');
    localStorage.removeItem('gsk_user');
    setToken(null);
    setUser(null);
    setView('dashboard');
  };

  useEffect(() => {
    if (token) {
      fetchInitialData();
    }
  }, [token]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('gsk_offline_queue', JSON.stringify(offlineQueue));
    if (isOnline && offlineQueue.length > 0) {
      syncOfflineQueue();
    }
  }, [offlineQueue, isOnline]);

  const syncOfflineQueue = async () => {
    const queue = [...offlineQueue];
    for (const item of queue) {
      try {
        if (item.type === 'ticket_scan') {
          await api.patch(`/api/tickets/${item.id}/status`, { status: item.status, scanned_at: item.scanned_at });
        }
        setOfflineQueue(prev => prev.filter(i => i.timestamp !== item.timestamp));
      } catch (e) {
        console.error('Sync failed for item', item, e);
      }
    }
    fetchInitialData();
  };

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      // 1. Get current user info from local storage or verify with server
      const storedUser = localStorage.getItem('gsk_user');
      let currentUser = storedUser ? JSON.parse(storedUser) : null;
      
      if (!currentUser) {
        currentUser = await api.get('/api/auth/me');
        localStorage.setItem('gsk_user', JSON.stringify(currentUser));
      }
      setUser(currentUser);

      // 2. Fetch data based on role
      const [pData, addrData, msgData, collData, notifData] = await Promise.all([
        api.get('/api/parcels'),
        api.get('/api/city-addresses'),
        api.get('/api/messages'),
        api.get('/api/collections'),
        api.get('/api/notifications')
      ]);
      setParcels(pData);
      setCityAddresses(addrData);
      setMessages(msgData);
      setCollections(collData);
      setNotifications(notifData);

      if (currentUser.role !== 'agent') {
        const fData = await api.get('/api/financials/summary');
        setTransactions(fData);
        
        const uData = await api.get('/api/users');
        setUsers(uData);
      }
      
      if (currentUser.role === 'concepteur' || currentUser.role === 'assistant_concepteur' || currentUser.role === 'administrateur') {
        const cData = await api.get('/api/companies');
        setCompanies(cData);
      }

      const company = companies.find(c => c.id === currentUser.company_id);
      if (company?.category === 'transport' || company?.category === 'events' || currentUser.role === 'concepteur') {
        const tData = await api.get('/api/tickets');
        setTickets(tData);
      }

      const sData = await api.get('/api/settings');
      setSettings(prev => ({ ...prev, ...sData }));
    } catch (e) {
      console.error('Failed to fetch initial data:', e);
      // Only logout if it's an auth error
      if (typeof e === 'object' && e !== null && ('error' in e) && (e.error === 'Unauthorized' || e.error === 'Invalid token')) {
        handleLogout();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/auth/login', loginData);
      localStorage.setItem('gsk_token', res.token);
      localStorage.setItem('gsk_user', JSON.stringify(res.user));
      setToken(res.token);
      setUser(res.user);
      fetchInitialData();
    } catch (e: any) {
      alert(e.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/auth/register-admin', registerData);
      alert(res.message || t('registration_success'));
      setIsRegistering(false);
    } catch (e: any) {
      alert(e.error || t('error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}?token=${token}`);

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'notification') {
          setNotifications(prev => [data.notification, ...prev]);
          // Add toast
          const id = Date.now();
          setToasts(prev => [...prev, { id, ...data.notification }]);
          setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
          }, 5000);
          
          // Optional: play sound
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
          audio.play().catch(() => {});
        } else if (data.type === 'chat_message') {
          setMessages(prev => [...prev, data.message]);
          // Optional: play sound
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3');
          audio.play().catch(() => {});
        }
      };

      return () => ws.close();
    }
  }, [user]);

  const markNotificationAsRead = async (id: number) => {
    try {
      await api.patch(`/api/notifications/${id}/read`, {});
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (e) {}
  };

  const generateInvoice = (parcel: Parcel) => {
    const doc = new jsPDF();
    const cityAddr = cityAddresses.find(a => a.city === parcel.destination_city);

    doc.setFontSize(20);
    doc.text(t('invoice_title'), 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`${t('tracking_code')}: ${parcel.code}`, 20, 40);
    doc.text(`${t('withdrawal_code')}: ${parcel.withdrawal_code}`, 20, 50);
    doc.text(`${t('date_label')}: ${format(new Date(parcel.created_at), 'dd/MM/yyyy HH:mm')}`, 20, 60);
    
    doc.line(20, 65, 190, 65);
    
    doc.text(t('sender_label') + ':', 20, 75);
    doc.text(`${t('name')}: ${parcel.sender_name}`, 30, 85);
    doc.text(`${t('contact')}: ${parcel.sender_contact}`, 30, 95);
    
    doc.text(t('receiver_label') + ':', 110, 75);
    doc.text(`${t('name')}: ${parcel.receiver_name}`, 120, 85);
    doc.text(`${t('contact')}: ${parcel.receiver_contact}`, 120, 95);
    
    doc.line(20, 105, 190, 105);
    
    doc.text(t('parcel_details_label') + ':', 20, 115);
    doc.text(`${t('description')}: ${parcel.details}`, 30, 125);
    doc.text(`${t('destination_label')}: ${parcel.destination_city}`, 30, 135);
    doc.text(`${t('agent_label')}: ${user?.full_name || 'GSK Agent'}`, 30, 145);

    if (cityAddr) {
      doc.setFontSize(10);
      doc.text(t('delivery_address_label') + ':', 20, 160);
      doc.text(`${cityAddr.address}`, 30, 170);
      doc.text(`${t('contact_label')}: ${cityAddr.contact}`, 30, 180);
    }
    
    doc.setFontSize(16);
    doc.text(`${t('price_label')}: ${parcel.price} ${parcel.currency}`, 105, 200, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`${t('status')}: ${parcel.payment_status === 'paid' ? t('cash_paid') : t('port_due')}`, 105, 210, { align: 'center' });
    if (parcel.payment_method) {
      doc.text(`${t('payment_method_label')}: ${parcel.payment_method}`, 105, 220, { align: 'center' });
    }
    
    doc.setFontSize(10);
    doc.text(t('thank_you'), 105, 230, { align: 'center' });
    doc.save(`Facture_${parcel.code}.pdf`);
  };

  const CameraModal = ({ onCapture, onClose }: { onCapture: (img: string) => void, onClose: () => void }) => {
    const videoRef = React.useRef<HTMLVideoElement>(null);
    const canvasRef = React.useRef<HTMLCanvasElement>(null);

    useEffect(() => {
      navigator.mediaDevices.getUserMedia({ video: true }).then(stream => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    }, []);

    const capture = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (canvas && video) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')?.drawImage(video, 0, 0);
        onCapture(canvas.toDataURL('image/jpeg'));
        onClose();
      }
    };

    return (
      <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 max-w-lg w-full space-y-4">
          <div className="relative aspect-video bg-black rounded-xl overflow-hidden">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <div className="flex gap-3">
            <Button className="flex-1" onClick={capture}>{t('take_photo')}</Button>
            <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
          </div>
        </div>
      </div>
    );
  };

  const ScannerModal = ({ onScan, onClose }: { onScan: (code: string) => void, onClose: () => void }) => {
    const [cameraError, setCameraError] = useState<string | null>(null);

    useEffect(() => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError("Votre navigateur est trop ancien pour utiliser la caméra. Veuillez mettre à jour Chrome.");
        return;
      }

      const scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }, false);
      scanner.render((decodedText) => {
        onScan(decodedText);
        scanner.clear();
        onClose();
      }, (error) => {
        // console.warn(error);
      });
      return () => {
        scanner.clear().catch(e => console.error("Failed to clear scanner", e));
      };
    }, []);

    return (
      <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
        <div className="bg-zinc-950 border border-yellow-400/20 rounded-2xl p-6 max-w-lg w-full space-y-4">
          <h3 className="text-xl font-bold text-yellow-400">{t('scan_code')}</h3>
          {cameraError ? (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-sm font-bold text-center">
              {cameraError}
            </div>
          ) : (
            <div id="reader" className="rounded-xl overflow-hidden bg-black border border-yellow-400/10"></div>
          )}
          <Button variant="secondary" className="w-full" onClick={onClose}>{t('cancel')}</Button>
        </div>
      </div>
    );
  };

  const CollectionModal = ({ onClose }: { onClose: () => void }) => {
    const [selected, setSelected] = useState<number[]>([]);
    const [carrierInfo, setCarrierInfo] = useState({ 
      agency_name: '', 
      driver_name: '', 
      vehicle_plate: '', 
      estimated_arrival_at: '',
      manager_name: user?.full_name || ''
    });
    const available = parcels.filter(p => p.status === 'depot' && !p.collection_id);

    const createCollection = async () => {
      if (selected.length === 0) return;
      try {
        await api.post('/api/collections', { 
          parcel_ids: selected,
          ...carrierInfo
        });
        alert('Collection créée et embarquée avec succès');
        fetchInitialData();
        onClose();
      } catch (e) {
        alert('Erreur');
      }
    };

    return (
      <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
        <div className="bg-zinc-950 border border-yellow-400/20 rounded-2xl p-6 max-w-2xl w-full space-y-4 max-h-[90vh] flex flex-col">
          <h3 className="text-xl font-bold text-yellow-400">{t('carrier_info')}</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-yellow-400/5 rounded-xl border border-yellow-400/10">
            <Input label={t('agency_name')} value={carrierInfo.agency_name} onChange={(e: any) => setCarrierInfo({...carrierInfo, agency_name: e.target.value})} required />
            <Input label={t('driver_name')} value={carrierInfo.driver_name} onChange={(e: any) => setCarrierInfo({...carrierInfo, driver_name: e.target.value})} required />
            <Input label={t('vehicle_plate')} value={carrierInfo.vehicle_plate} onChange={(e: any) => setCarrierInfo({...carrierInfo, vehicle_plate: e.target.value})} required />
            <Input label="Nom du Gérant" value={carrierInfo.manager_name} onChange={(e: any) => setCarrierInfo({...carrierInfo, manager_name: e.target.value})} required />
            <Input label={t('estimated_arrival')} type="datetime-local" value={carrierInfo.estimated_arrival_at} onChange={(e: any) => setCarrierInfo({...carrierInfo, estimated_arrival_at: e.target.value})} required />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2">
            <p className="text-[10px] font-bold text-yellow-400/40 uppercase tracking-widest">{t('select_parcels')}</p>
            {available.map(p => (
              <label key={p.id} className="flex items-center gap-3 p-3 border border-yellow-400/10 rounded-lg cursor-pointer hover:bg-yellow-400/5">
                <input 
                  type="checkbox" 
                  className="accent-yellow-400"
                  checked={selected.includes(p.id)} 
                  onChange={e => e.target.checked ? setSelected([...selected, p.id]) : setSelected(selected.filter(id => id !== p.id))}
                />
                <div className="flex-1">
                  <div className="font-bold text-yellow-400">{p.code}</div>
                  <div className="text-[10px] text-yellow-400/40 uppercase font-black">{p.receiver_name} - {p.destination_city}</div>
                </div>
              </label>
            ))}
          </div>
          <div className="flex gap-3 pt-4 border-t border-yellow-400/10">
            <Button className="flex-1" onClick={createCollection} disabled={selected.length === 0 || !carrierInfo.agency_name || !carrierInfo.driver_name || !carrierInfo.vehicle_plate}>
              {t('validate_loading')} ({selected.length})
            </Button>
            <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
          </div>
        </div>
      </div>
    );
  };

  const QuickExpenseModal = ({ onClose }: { onClose: () => void }) => {
    const [formData, setFormData] = useState({ type: 'expense', amount: '', currency: 'USD', description: '', category: 'Maintenance' });
    
    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await api.post('/api/transactions', { ...formData, amount: parseFloat(formData.amount) });
        alert(t('expense_saved'));
        fetchInitialData();
        onClose();
      } catch (e) {
        alert(t('error'));
      }
    };

    return (
      <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
        <div className="bg-zinc-950 border border-yellow-400/20 rounded-2xl p-6 max-w-md w-full space-y-4">
          <h3 className="text-xl font-bold text-yellow-400">{t('note_expense')}</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Input label={t('amount')} type="number" value={formData.amount} onChange={(e: any) => setFormData({...formData, amount: e.target.value})} required />
              <Select label={t('currency')} options={CURRENCIES.map(c => c.code)} value={formData.currency} onChange={(e: any) => setFormData({...formData, currency: e.target.value})} />
            </div>
            <Input label={t('description')} value={formData.description} onChange={(e: any) => setFormData({...formData, description: e.target.value})} required />
            <Select label={t('category')} options={['Transport', 'Loyer', 'Salaires', 'Maintenance', 'Douane', 'Autres']} value={formData.category} onChange={(e: any) => setFormData({...formData, category: e.target.value})} />
            <div className="flex gap-3">
              <Button type="submit" className="flex-1">{t('save')}</Button>
              <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  const ChatView = () => {
    const [msg, setMsg] = useState('');
    const [recipientId, setRecipientId] = useState<number | null>(null);
    const scrollRef = React.useRef<HTMLDivElement>(null);

    const admins = useMemo(() => users.filter(u => u.role === 'administrateur' || u.role === 'concepteur' || u.role === 'assistant_concepteur'), [users]);

    useEffect(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages]);

    const send = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!msg.trim() && !chatPhoto) return;
      try {
        await api.post('/api/messages', { 
          content: msg, 
          recipient_id: recipientId,
          photo_url: chatPhoto 
        });
        setMsg('');
        setChatPhoto(null);
        fetchInitialData();
      } catch (e) {
        alert('Erreur');
      }
    };

    const filteredMessages = useMemo(() => {
      // If user is Concepteur, show all or filtered by recipient
      // If user is Admin, show messages to them or from them
      return messages.filter(m => {
        if (!recipientId) return !m.recipient_id; // Public chat
        return (m.user_id === user?.id && m.recipient_id === recipientId) || 
               (m.user_id === recipientId && m.recipient_id === user?.id);
      });
    }, [messages, recipientId, user]);

    return (
      <div className="h-full flex flex-col space-y-4">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-yellow-400">{t('professional_chat')}</h1>
          <div className="flex items-center gap-2">
            <span className="text-xs text-yellow-400/60 uppercase font-bold">{t('recipient_label')}:</span>
            <select 
              className="bg-zinc-900 border border-yellow-400/20 text-yellow-400 rounded-lg px-3 py-1 text-xs outline-none"
              value={recipientId || ''}
              onChange={e => setRecipientId(e.target.value ? parseInt(e.target.value) : null)}
            >
              <option value="">{t('everyone_public')}</option>
              {admins.filter(a => a.id !== user?.id).map(a => (
                <option key={a.id} value={a.id}>{a.full_name} ({a.role})</option>
              ))}
            </select>
          </div>
        </div>
        <Card className="flex-1 flex flex-col overflow-hidden border-yellow-400/10">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {filteredMessages.map(m => (
              <div key={m.id} className={cn("flex flex-col", m.user_id === user?.id ? "items-end" : "items-start")}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold text-yellow-400/60 uppercase">
                    {m.full_name} {m.recipient_name ? `→ ${m.recipient_name}` : ''}
                  </span>
                  <span className="text-[8px] px-1 bg-yellow-400/10 text-yellow-400 rounded">{m.role}</span>
                </div>
                <div className={cn(
                  "px-4 py-2 rounded-2xl text-sm max-w-[80%]",
                  m.user_id === user?.id ? "bg-yellow-400 text-black rounded-tr-none" : "bg-zinc-900 text-yellow-400 border border-yellow-400/10 rounded-tl-none"
                )}>
                  {m.photo_url && (
                    <img src={m.photo_url} alt="Chat" className="max-w-full rounded-lg mb-2 cursor-pointer" onClick={() => window.open(m.photo_url)} referrerPolicy="no-referrer" />
                  )}
                  {m.content}
                </div>
                <span className="text-[8px] text-yellow-400/30 mt-1">{format(new Date(m.created_at), 'HH:mm')}</span>
              </div>
            ))}
          </div>
          <form onSubmit={send} className="p-4 border-t border-yellow-400/10 flex flex-col gap-2">
            {chatPhoto && (
              <div className="relative w-20 h-20 mb-2">
                <img src={chatPhoto} className="w-full h-full object-cover rounded-lg border border-yellow-400" referrerPolicy="no-referrer" />
                <button onClick={() => setChatPhoto(null)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"><X size={12} /></button>
              </div>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="px-3" onClick={() => setShowCamera({ id: 0, status: 'chat', field: 'chat' })}>
                <Camera size={18} />
              </Button>
              <label className="cursor-pointer">
                <input 
                  type="file" 
                  className="hidden" 
                  accept="image/*" 
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => setChatPhoto(reader.result as string);
                      reader.readAsDataURL(file);
                    }
                  }} 
                />
                <div className="h-full px-3 bg-zinc-900 text-yellow-400 border border-yellow-400/30 hover:bg-zinc-800 rounded-lg flex items-center justify-center transition-all active:scale-95">
                  <Plus size={18} />
                </div>
              </label>
              <input 
                className="flex-1 min-w-0 bg-zinc-900 border border-yellow-400/20 rounded-xl px-4 py-2 outline-none focus:ring-2 ring-yellow-400 text-yellow-400" 
                placeholder={recipientId ? t('private_message_placeholder') : t('public_message_placeholder')}
                value={msg}
                onChange={e => setMsg(e.target.value)}
              />
              <Button type="submit" className="px-6 shrink-0"><Send size={18} /></Button>
            </div>
          </form>
        </Card>
      </div>
    );
  };
  const SearchResultsView = () => {
    const results = useMemo(() => {
      if (!globalSearch.trim()) return [];
      const query = globalSearch.toLowerCase();
      return parcels.filter(p => 
        p.code.toLowerCase().includes(query) ||
        p.receiver_name.toLowerCase().includes(query) ||
        p.withdrawal_code.toLowerCase().includes(query)
      );
    }, [parcels, globalSearch]);

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-yellow-400 tracking-tighter">{t('search_results')}</h1>
          <div className="text-sm text-yellow-400/40 font-bold uppercase tracking-widest">
            {results.length} {t('parcels')}
          </div>
        </div>

        {results.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map(p => (
              <Card key={p.id} className="p-4 space-y-3 border-yellow-400/10">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <div className="font-black text-yellow-400 tracking-wider">{p.code}</div>
                    <button 
                      onClick={() => {
                        setSelectedParcelHistory(p);
                        fetchParcelHistory(p.id);
                      }}
                      className="p-1 hover:bg-yellow-400/10 rounded transition-colors text-yellow-400/40 hover:text-yellow-400"
                      title={t('status_history')}
                    >
                      <History size={14} />
                    </button>
                  </div>
                  <div className={cn(
                    "text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-widest",
                    p.status === 'depot' ? "bg-yellow-400/10 text-yellow-400" :
                    p.status === 'retire' ? "bg-emerald-400/10 text-emerald-400" :
                    "bg-blue-400/10 text-blue-400"
                  )}>
                    {PARCEL_STATUSES.find(s => s.id === p.status)?.label}
                  </div>
                </div>
                <div className="text-xs space-y-1 text-yellow-400/70">
                  <div className="flex justify-between"><span className="opacity-50">{t('receiver')}:</span> <span className="font-black">{p.receiver_name}</span></div>
                  <div className="flex justify-between"><span className="opacity-50">{t('withdrawal_code')}:</span> <span className="font-black">{p.withdrawal_code}</span></div>
                  <div className="flex justify-between"><span className="opacity-50">{t('city')}:</span> <span className="font-black">{p.destination_city}</span></div>
                </div>
                <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => {
                  // For now just show details in a simple way
                  alert(`${t('parcel_details')}: ${p.code}\n${t('sender')}: ${p.sender_name}\n${t('receiver')}: ${p.receiver_name}\n${t('status')}: ${PARCEL_STATUSES.find(s => s.id === p.status)?.label}`);
                }}>
                  {t('details')}
                </Button>
              </Card>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-yellow-400/20">
            <Search size={64} className="mb-4 opacity-10" />
            <p className="font-bold uppercase tracking-widest">{t('no_results')}</p>
          </div>
        )}
      </div>
    );
  };

  const DashboardView = () => {
    const stats = useMemo(() => {
      let filteredParcels = parcels;
      if (user?.role === 'agent') {
        filteredParcels = parcels.filter(p => p.agent_id === user.id);
      }
      const total = filteredParcels.length;
      const inDepot = filteredParcels.filter(p => p.status === 'depot').length;
      const inTransit = filteredParcels.filter(p => ['embarque', 'suivi'].includes(p.status)).length;
      const delivered = filteredParcels.filter(p => p.status === 'retire').length;
      
      const alerts = filteredParcels.filter(p => {
        if (p.status !== 'depot') return false;
        const days = differenceInDays(new Date(), new Date(p.created_at));
        return days >= 3;
      });

      const alerts12h = filteredParcels.filter(p => {
        if (p.status !== 'embarque') return false;
        const hours = (new Date().getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60);
        return hours >= 12 && !p.tracking_confirmed_at;
      });

      return { total, inDepot, inTransit, delivered, alerts, alerts12h };
    }, [parcels, user]);

    const financialStats = useMemo(() => {
      let filteredTransactions = transactions;
      if (user?.role === 'agent') {
        filteredTransactions = transactions.filter(t => t.agent_id === user.id);
      }
      const income = filteredTransactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
      const expense = filteredTransactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
      return { income, expense, balance: income - expense };
    }, [transactions, user]);

    const adminStats = useMemo(() => {
      if (!['concepteur', 'assistant_concepteur'].includes(user?.role || '')) return [];
      return companies.map(c => {
        const companyUsers = users.filter(u => u.company_id === c.id);
        const companyParcels = parcels.filter(p => p.company_id === c.id);
        const companyIncome = transactions.filter(t => t.company_id === c.id && t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
        return {
          id: c.id,
          name: c.name,
          agents: companyUsers.filter(u => u.role === 'agent').length,
          parcels: companyParcels.length,
          income: companyIncome
        };
      });
    }, [companies, users, parcels, transactions, user]);

    const chartData = [
      { name: 'Dépôt', value: stats.inDepot },
      { name: 'Transit', value: stats.inTransit },
      { name: 'Livré', value: stats.delivered },
    ];

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-yellow-400 tracking-tighter">{t('dashboard')} {['concepteur', 'assistant_concepteur'].includes(user?.role || '') ? t('general_dashboard') : ''}</h1>
          <div className="text-sm text-yellow-400/40 font-bold uppercase tracking-widest">{format(new Date(), 'dd MMMM yyyy')}</div>
        </div>

        {['concepteur', 'assistant_concepteur'].includes(user?.role || '') && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {adminStats.map(as => (
              <Card key={as.id} className="p-6 border-yellow-400/20 bg-zinc-900/50">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="font-black text-yellow-400 text-lg">{as.name}</h3>
                  <span className="text-[10px] px-2 py-1 bg-yellow-400/10 text-yellow-400 rounded-full font-bold">ID: {as.id}</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('agents')}</div>
                    <div className="text-xl font-black text-yellow-400">{as.agents}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('parcels')}</div>
                    <div className="text-xl font-black text-yellow-400">{as.parcels}</div>
                  </div>
                  <div className="col-span-2 pt-2 border-t border-yellow-400/10">
                    <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('income')}</div>
                    <div className="text-xl font-black text-emerald-400">{as.income.toLocaleString()} $</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {stats.alerts.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-start gap-3"
          >
            <AlertCircle className="text-red-500 shrink-0" />
            <div>
              <h3 className="text-red-500 font-bold">{t('depot_alerts')}</h3>
              <p className="text-red-400 text-sm">
                {stats.alerts.length} {t('depot_alerts_desc')}
              </p>
            </div>
          </motion.div>
        )}

        {stats.alerts12h.length > 0 && (
          <div className="space-y-4">
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-orange-500/10 border border-orange-500/20 p-4 rounded-xl flex items-start gap-3"
            >
              <AlertCircle className="text-orange-500 shrink-0" />
              <div>
                <h3 className="text-orange-500 font-bold">{t('tracking_alerts')}</h3>
                <p className="text-orange-400 text-sm">
                  {stats.alerts12h.length} {t('tracking_alerts_desc')}
                </p>
              </div>
            </motion.div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {stats.alerts12h.map(p => (
                <Card key={p.id} className="p-2 border-orange-500/20 bg-orange-500/5">
                  <div className="aspect-square rounded-lg overflow-hidden mb-2">
                    <img src={p.loading_photo_url} alt={p.code} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div className="text-[10px] font-black text-orange-500 text-center uppercase tracking-widest">{p.code}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 flex items-center gap-4 border-yellow-400/10">
            <div className="p-3 bg-yellow-400/10 rounded-lg text-yellow-400"><Package size={24} /></div>
            <div>
              <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('total_parcels')}</div>
              <div className="text-xl font-black text-yellow-400">{stats.total}</div>
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-4 border-yellow-400/10">
            <div className="p-3 bg-yellow-400/10 rounded-lg text-yellow-400"><History size={24} /></div>
            <div>
              <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('in_depot')}</div>
              <div className="text-xl font-black text-yellow-400">{stats.inDepot}</div>
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-4 border-yellow-400/10">
            <div className="p-3 bg-yellow-400/10 rounded-lg text-yellow-400"><Truck size={24} /></div>
            <div>
              <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('in_transit')}</div>
              <div className="text-xl font-black text-yellow-400">{stats.inTransit}</div>
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-4 border-yellow-400/10">
            <div className="p-3 bg-yellow-400/10 rounded-lg text-yellow-400"><CheckCircle size={24} /></div>
            <div>
              <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('delivered')}</div>
              <div className="text-xl font-black text-yellow-400">{stats.delivered}</div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6">
            <h3 className="font-bold mb-6">{t('transfer_status')}</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold mb-6">{t('financial_summary')}</h3>
            {financialStats ? (
              <div className="space-y-6">
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-sm text-gray-500">{t('income')}</div>
                    <div className="text-2xl font-bold text-emerald-600">+{financialStats.income.toLocaleString()} $</div>
                  </div>
                  <ArrowUpRight className="text-emerald-500 mb-1" />
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-sm text-gray-500">{t('expense')}</div>
                    <div className="text-2xl font-bold text-red-600">-{financialStats.expense.toLocaleString()} $</div>
                  </div>
                  <ArrowDownRight className="text-red-500 mb-1" />
                </div>
                <div className="pt-4 border-t">
                  <div className="text-sm text-gray-500">{t('balance')}</div>
                  <div className="text-3xl font-black text-indigo-600">{financialStats.balance.toLocaleString()} $</div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-yellow-400/30">
                <Wallet size={48} className="mb-2 opacity-20" />
                <p className="text-xs font-bold uppercase tracking-widest">{t('restricted_access')}</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  };

  const FacturationView = () => {
    const [formData, setFormData] = useState({
      sender_name: '', sender_contact: '',
      receiver_name: '', receiver_contact: '',
      details: '', price: '', currency: 'USD', destination_city: CITIES[0].name,
      payment_status: 'due', payment_method: 'Cash'
    });

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      try {
        const res = await api.post('/api/parcels', {
          ...formData,
          price: parseFloat(formData.price)
        });
        alert(`${t('success_billing')} Code: ${res.code}`);
        fetchInitialData();
        setFormData({
          sender_name: '', sender_contact: '',
          receiver_name: '', receiver_contact: '',
          details: '', price: '', currency: 'USD', destination_city: CITIES[0].name,
          payment_status: 'due'
        });
      } catch (e: any) {
        alert(e.error || t('error_billing'));
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold">{t('new_billing')}</h1>
        <Card className="p-6">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-bold text-indigo-600 border-b pb-2">{t('sender')}</h3>
              <Input label={t('name')} value={formData.sender_name} onChange={(e: any) => setFormData({...formData, sender_name: e.target.value})} required />
              <Input label={t('contact')} value={formData.sender_contact} onChange={(e: any) => setFormData({...formData, sender_contact: e.target.value})} required />
            </div>
            <div className="space-y-4">
              <h3 className="font-bold text-indigo-600 border-b pb-2">{t('receiver')}</h3>
              <Input label={t('name')} value={formData.receiver_name} onChange={(e: any) => setFormData({...formData, receiver_name: e.target.value})} required />
              <Input label={t('contact')} value={formData.receiver_contact} onChange={(e: any) => setFormData({...formData, receiver_contact: e.target.value})} required />
            </div>
            <div className="md:col-span-2 space-y-4">
              <h3 className="font-bold text-indigo-600 border-b pb-2">{t('parcel_details')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input label={t('description')} value={formData.details} onChange={(e: any) => setFormData({...formData, details: e.target.value})} required />
                <Select label={t('destination_city')} options={CITIES.map(c => c.name)} value={formData.destination_city} onChange={(e: any) => setFormData({...formData, destination_city: e.target.value})} />
                <div className="grid grid-cols-2 gap-2">
                  <Input label={t('price')} type="number" value={formData.price} onChange={(e: any) => setFormData({...formData, price: e.target.value})} required />
                  <Select label={t('currency')} options={CURRENCIES.map(c => ({ value: c.code, label: c.code }))} value={formData.currency} onChange={(e: any) => setFormData({...formData, currency: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select 
                  label={t('payment_status')} 
                  options={[{value: 'due', label: t('port_due')}, {value: 'paid', label: t('port_paid')}]} 
                  value={formData.payment_status} 
                  onChange={(e: any) => setFormData({...formData, payment_status: e.target.value})} 
                />
                <Select 
                  label={t('payment_method')} 
                  options={PAYMENT_METHODS} 
                  value={formData.payment_method} 
                  onChange={(e: any) => setFormData({...formData, payment_method: e.target.value})} 
                />
              </div>
            </div>
            <div className="md:col-span-2 pt-4">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t('loading') : t('validate_and_print')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  };

  const ManifesteModal = ({ onClose }: { onClose: () => void }) => {
    const inTransit = parcels.filter(p => ['embarque', 'suivi'].includes(p.status));
    const collectionsMap = useMemo(() => {
      const map = new Map();
      collections.forEach(c => map.set(c.id, c));
      return map;
    }, [collections]);

    return (
      <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
        <div className="bg-zinc-950 border border-yellow-400/20 rounded-2xl p-6 max-w-4xl w-full space-y-4 max-h-[90vh] flex flex-col">
          <div className="flex justify-between items-center">
            <h3 className="text-xl font-bold text-yellow-400">{t('loading_manifest')}</h3>
            <Button variant="ghost" onClick={onClose}><X size={20} /></Button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-yellow-400/10 text-yellow-400 uppercase tracking-widest font-black">
                <tr>
                  <th className="p-3">{t('parcel_code')}</th>
                  <th className="p-3">{t('receiver')}</th>
                  <th className="p-3">{t('carrier_plate')}</th>
                  <th className="p-3">{t('send_date')}</th>
                  <th className="p-3">{t('expected_arrival')}</th>
                  <th className="p-3">{t('status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-yellow-400/10">
                {inTransit.map(p => {
                  const coll = collectionsMap.get(p.collection_id);
                  const isPriority = p.estimated_arrival_at && new Date(p.estimated_arrival_at) < new Date();
                  return (
                    <tr key={p.id} className={cn("hover:bg-yellow-400/5", isPriority && "bg-red-500/5")}>
                      <td className="p-3 font-bold text-yellow-400">{p.code}</td>
                      <td className="p-3 text-yellow-400/70">{p.receiver_name}</td>
                      <td className="p-3 text-yellow-400/70">
                        {coll ? `${coll.agency_name} (${coll.vehicle_plate})` : 'Individuel'}
                      </td>
                      <td className="p-3 text-yellow-400/70">{format(new Date(p.created_at), 'dd/MM HH:mm')}</td>
                      <td className="p-3 font-bold text-yellow-400">
                        {p.estimated_arrival_at ? format(new Date(p.estimated_arrival_at), 'dd/MM HH:mm') : '-'}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-1 bg-blue-400/10 text-blue-400 rounded-full font-bold uppercase text-[8px]">
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const StatusHistoryModal = () => {
    if (!selectedParcelHistory) return null;
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <Card className="w-full max-w-lg bg-slate-900 border-yellow-400/20 p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-black text-yellow-400 uppercase tracking-widest flex items-center gap-2">
              <History className="w-6 h-6" />
              {t('status_history')} - {selectedParcelHistory.code}
            </h2>
            <button onClick={() => setSelectedParcelHistory(null)} className="text-yellow-400/50 hover:text-yellow-400 transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
          
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
            {parcelHistory.length === 0 ? (
              <div className="text-center py-8 text-yellow-400/30 italic">
                {t('no_history')}
              </div>
            ) : (
              parcelHistory.map((h, i) => (
                <div key={h.id} className="relative pl-6 pb-4 border-l border-yellow-400/20 last:pb-0">
                  <div className="absolute left-[-5px] top-0 w-2 h-2 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]" />
                  <div className="bg-yellow-400/5 rounded-lg p-3 border border-yellow-400/10">
                    <div className="flex justify-between items-start mb-1">
                      <span className="px-2 py-0.5 bg-yellow-400/20 text-yellow-400 rounded text-[10px] font-bold uppercase tracking-wider">
                        {h.status}
                      </span>
                      <span className="text-[10px] text-yellow-400/40 font-mono">
                        {format(new Date(h.created_at), 'dd/MM/yyyy HH:mm')}
                      </span>
                    </div>
                    <div className="text-xs text-yellow-400/70">
                      <span className="opacity-50">{t('changed_by')}:</span> {h.agent_name || t('unknown_agent')}
                    </div>
                    {h.notes && (
                      <div className="mt-2 text-xs text-yellow-400/60 italic bg-black/20 p-2 rounded">
                        {h.notes}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    );
  };

  const ParcelListView = ({ filterStatus }: { filterStatus?: string }) => {
    const [search, setSearch] = useState('');
    const [withdrawalCodeInput, setWithdrawalCodeInput] = useState('');
    const [manualCode, setManualCode] = useState('');
    const [showManifeste, setShowManifeste] = useState(false);
    const [showScanner, setShowScanner] = useState(false);
    const [selectedCollectionId, setSelectedCollectionId] = useState<number | null>(null);
    const [selectedParcels, setSelectedParcels] = useState<number[]>([]);
    const [filterCollectionId, setFilterCollectionId] = useState<number | null>(null);

    const filtered = parcels.filter(p => {
      // Logic for which parcels to show in which view
      let matchesStatus = false;
      if (filterStatus === 'embarque') {
        // Embarquement view shows parcels at 'depot' ready to be loaded
        matchesStatus = p.status === 'depot';
        // Non-admins only see parcels that are NOT yet in a collection (handled by available in CollectionModal, but here too)
        if (user?.role !== 'concepteur' && user?.role !== 'administrateur' && user?.role !== 'assistant_concepteur') {
          if (p.collection_id) return false;
        }
      } else if (filterStatus === 'suivi') {
        // Suivi view shows parcels that are 'embarque' (in transit)
        matchesStatus = p.status === 'embarque';
      } else if (filterStatus === 'livrable') {
        // Dépôt Arrivée view shows parcels that are 'suivi' (confirmed transit)
        matchesStatus = p.status === 'suivi';
      } else if (filterStatus === 'retire') {
        // Retrait view shows parcels that are 'livrable' (arrived at destination)
        matchesStatus = p.status === 'livrable';
      } else if (filterStatus) {
        matchesStatus = p.status === filterStatus;
      } else {
        matchesStatus = true;
      }

      const matchesSearch = p.code.toLowerCase().includes(search.toLowerCase()) || 
                            p.receiver_name.toLowerCase().includes(search.toLowerCase()) ||
                            p.withdrawal_code?.toLowerCase().includes(search.toLowerCase());
      
      const matchesCollection = filterCollectionId ? p.collection_id === filterCollectionId : true;
      
      return matchesSearch && matchesStatus && matchesCollection;
    });

    const alerts12h = useMemo(() => {
      if (filterStatus !== 'suivi') return [];
      return parcels.filter(p => {
        if (p.status !== 'embarque') return false;
        const hours = (new Date().getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60);
        return hours >= 12 && !p.tracking_confirmed_at;
      });
    }, [parcels, filterStatus]);

    const updateStatus = async (id: number, status: string, extra: any = {}) => {
      try {
        let location = {};
        try {
          const pos: any = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
          });
          location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        } catch (e) {
          console.warn('Geolocation failed', e);
        }

        await api.patch(`/api/parcels/${id}/status`, { status, ...extra, ...location });
        fetchInitialData();
      } catch (e) {
        alert('Erreur');
      }
    };

    const handleWithdrawal = async (parcel: Parcel) => {
      if (withdrawalCodeInput === parcel.withdrawal_code) {
        await updateStatus(parcel.id, 'retire');
        setWithdrawalCodeInput('');
        generateWithdrawalSlip(parcel);
      } else if (withdrawalCodeInput === parcel.code && parcel.withdrawal_authorized) {
        await updateStatus(parcel.id, 'retire');
        setWithdrawalCodeInput('');
        generateWithdrawalSlip(parcel);
      } else {
        alert(t('incorrect_withdrawal_code'));
      }
    };

    const authorizeWithdrawal = async (id: number) => {
      await api.patch(`/api/parcels/${id}/status`, { status: 'livrable', withdrawal_authorized: true });
      fetchInitialData();
    };

    const handleBulkSelectedArrival = async () => {
      if (selectedParcels.length === 0) return;
      setLoading(true);
      try {
        let location = {};
        try {
          const pos: any = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
          });
          location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        } catch (e) {}

        await Promise.all(selectedParcels.map(id => 
          api.patch(`/api/parcels/${id}/status`, { status: 'livrable', ...location })
        ));
        
        alert(t('arrival_confirmed'));
        setSelectedParcels([]);
        fetchInitialData();
      } catch (e) {
        alert(t('error'));
      } finally {
        setLoading(false);
      }
    };

    const generateWithdrawalSlip = (parcel: Parcel) => {
      const doc = new jsPDF();
      const drawSlip = (yOffset: number) => {
        doc.setFontSize(20);
        doc.text(t('withdrawal_slip_title'), 105, 20 + yOffset, { align: 'center' });
        doc.setFontSize(10);
        doc.text(`${t('date_label').toUpperCase()}: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 105, 30 + yOffset, { align: 'center' });
        
        doc.rect(20, 40 + yOffset, 170, 60);
        doc.text(`${t('parcel_code')}: ${parcel.code}`, 30, 50 + yOffset);
        doc.text(`${t('receiver')}: ${parcel.receiver_name}`, 30, 60 + yOffset);
        doc.text(`${t('contact')}: ${parcel.receiver_contact}`, 30, 70 + yOffset);
        doc.text(`${t('description')}: ${parcel.details}`, 30, 80 + yOffset);
        doc.text(`${t('price')}: ${parcel.price} ${parcel.currency}`, 30, 90 + yOffset);

        doc.text(t('signature_client') + ':', 30, 110 + yOffset);
        doc.text(t('signature_agent') + ':', 130, 110 + yOffset);
        doc.line(30, 125 + yOffset, 80, 125 + yOffset);
        doc.line(130, 125 + yOffset, 180, 125 + yOffset);
      };

      drawSlip(0);
      doc.line(0, 148, 210, 148); // Middle cut line
      drawSlip(148);
      
      doc.save(`bordereau_${parcel.code}.pdf`);
    };

    const sendTrackingReport = async () => {
      if (alerts12h.length === 0) return;
      const content = `${t('tracking_report_title')}: ${alerts12h.length} ${t('parcels_delayed')}. ${t('codes_label')}: ${alerts12h.map(p => p.code).join(', ')}`;
      await api.post('/api/messages', { content });
      alert(t('tracking_report_sent'));
    };

    const handleBulkArrival = async () => {
      if (!selectedCollectionId) return;
      try {
        let location = {};
        try {
          const pos: any = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
          });
          location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        } catch (e) {}

        await api.post(`/api/collections/${selectedCollectionId}/arrive`, location);
        alert(t('arrival_confirmed'));
        fetchInitialData();
        setSelectedCollectionId(null);
      } catch (e) {
        alert(t('error'));
      }
    };

    const inTransitCollections = useMemo(() => {
      const activeCollIds = new Set(parcels.filter(p => p.status === 'suivi').map(p => p.collection_id));
      return collections.filter(c => activeCollIds.has(c.id));
    }, [parcels, collections]);

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between gap-4">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold capitalize text-yellow-400 tracking-tighter">
              {filterStatus === 'suivi' ? t('tracking_transit') : 
               filterStatus === 'livrable' ? t('arrival_depot') :
               filterStatus ? t(filterStatus) : t('all_parcels')}
            </h1>
            {filterStatus === 'embarque' && (
              <Button variant="secondary" onClick={() => setShowCollection(true)}>
                <Plus size={16} className="mr-2" /> Collection & Embarquer
              </Button>
            )}
            {filterStatus === 'livrable' && (
              <Button variant="secondary" onClick={() => setShowManifeste(true)}>
                <FileText size={16} className="mr-2" /> Manifeste
              </Button>
            )}
            <Button variant="secondary" onClick={() => setShowScanner(true)}>
              <Camera size={16} className="mr-2" /> Scanner
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-yellow-400/40" size={18} />
            <input 
              className="pl-10 pr-4 py-2 bg-zinc-900 border border-yellow-400/20 rounded-lg outline-none focus:ring-2 ring-yellow-400 text-yellow-400" 
              placeholder="Rechercher code..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filterStatus === 'livrable' && inTransitCollections.length > 0 && (
          <Card className="p-4 border-yellow-400/10 bg-yellow-400/5">
            <div className="flex flex-col md:flex-row items-center gap-4">
              <div className="flex-1">
                <h3 className="text-sm font-bold text-yellow-400 uppercase tracking-widest">Arrivée Groupée (Bulk)</h3>
                <p className="text-[10px] text-yellow-400/60">Confirmer l'arrivée de tous les colis d'un transporteur</p>
              </div>
              <div className="flex gap-2 w-full md:w-auto">
                <select 
                  className="bg-zinc-900 border border-yellow-400/20 text-yellow-400 rounded-lg px-3 py-2 text-xs outline-none flex-1"
                  value={selectedCollectionId || ''}
                  onChange={e => setSelectedCollectionId(e.target.value ? parseInt(e.target.value) : null)}
                >
                  <option value="">Sélectionner Transporteur...</option>
                  {inTransitCollections.map(c => (
                    <option key={c.id} value={c.id}>{c.code} - {c.agency_name} ({c.vehicle_plate})</option>
                  ))}
                </select>
                <Button onClick={handleBulkArrival} disabled={!selectedCollectionId}>Confirmer Arrivée</Button>
              </div>
            </div>
          </Card>
        )}

        {filterStatus === 'livrable' && (
          <div className="flex flex-wrap items-center gap-4 bg-zinc-900/50 p-3 rounded-xl border border-yellow-400/10">
            <div className="flex items-center gap-2">
              <Filter size={14} className="text-yellow-400/40" />
              <select 
                className="bg-transparent text-xs text-yellow-400 outline-none border-none"
                value={filterCollectionId || ''}
                onChange={e => {
                  setFilterCollectionId(e.target.value ? parseInt(e.target.value) : null);
                  setSelectedParcels([]);
                }}
              >
                <option value="" className="bg-zinc-900">Filtrer par Transporteur...</option>
                {inTransitCollections.map(c => (
                  <option key={c.id} value={c.id} className="bg-zinc-900">{c.agency_name} ({c.vehicle_plate})</option>
                ))}
              </select>
            </div>
            
            <div className="h-4 w-px bg-yellow-400/10 mx-2" />
            
            <Button 
              size="sm" 
              variant="ghost" 
              className="text-[10px] h-7 px-2"
              onClick={() => {
                if (selectedParcels.length === filtered.length) {
                  setSelectedParcels([]);
                } else {
                  setSelectedParcels(filtered.map(p => p.id));
                }
              }}
            >
              {selectedParcels.length === filtered.length ? 'Désélectionner' : t('select_all')}
            </Button>

            {selectedParcels.length > 0 && (
              <Button 
                size="sm" 
                className="h-7 px-3 text-[10px] bg-yellow-400 text-black font-black"
                onClick={handleBulkSelectedArrival}
                disabled={loading}
              >
                {t('validate_selected')} ({selectedParcels.length})
              </Button>
            )}
          </div>
        )}

        {filterStatus === 'suivi' && alerts12h.length > 0 && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex justify-between items-center">
            <div className="flex items-center gap-3 text-red-500">
              <AlertCircle size={20} />
              <span className="text-xs font-bold uppercase tracking-widest">
                {alerts12h.length} Colis en retard ({'>'}12h) non confirmés
              </span>
            </div>
            <Button size="sm" onClick={sendTrackingReport} className="bg-red-500 text-white">Envoyer Rapport Chat</Button>
          </div>
        )}

        {['suivi', 'livrable'].includes(filterStatus || '') && (
          <Card className="p-4 border-yellow-400/10">
            <div className="flex gap-2">
              <Input 
                placeholder="Entrer Code Colis Manuellement..." 
                value={manualCode} 
                onChange={(e: any) => setManualCode(e.target.value)}
              />
              <Button onClick={() => {
                const p = parcels.find(x => x.code === manualCode);
                if (!p) return alert('Colis non trouvé');
                setSearch(p.code);
              }}>Vérifier</Button>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(p => (
            <Card 
              key={p.id} 
              className={cn(
                "p-4 space-y-3 border-yellow-400/10 transition-all cursor-pointer",
                selectedParcels.includes(p.id) && "ring-2 ring-yellow-400 bg-yellow-400/5"
              )}
              onClick={() => {
                if (filterStatus === 'livrable') {
                  setSelectedParcels(prev => 
                    prev.includes(p.id) ? prev.filter(id => id !== p.id) : [...prev, p.id]
                  );
                }
              }}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  {filterStatus === 'livrable' && (
                    <div className={cn(
                      "w-4 h-4 rounded border flex items-center justify-center transition-colors",
                      selectedParcels.includes(p.id) ? "bg-yellow-400 border-yellow-400" : "border-yellow-400/30"
                    )}>
                      {selectedParcels.includes(p.id) && <Check size={12} className="text-black" />}
                    </div>
                  )}
                  <div className="font-black text-yellow-400 tracking-wider">{p.code}</div>
                  <button 
                    onClick={() => {
                      setSelectedParcelHistory(p);
                      fetchParcelHistory(p.id);
                    }}
                    className="p-1 hover:bg-yellow-400/10 rounded transition-colors text-yellow-400/40 hover:text-yellow-400"
                    title={t('status_history')}
                  >
                    <History size={14} />
                  </button>
                </div>
                <div className={cn(
                  "text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-widest",
                  p.status === 'depot' ? "bg-yellow-400/10 text-yellow-400" :
                  p.status === 'retire' ? "bg-emerald-400/10 text-emerald-400" :
                  "bg-blue-400/10 text-blue-400"
                )}>
                  {PARCEL_STATUSES.find(s => s.id === p.status)?.label}
                </div>
              </div>

              <ProgressBar status={p.status} />

              {p.lat && p.lng && (
                <div className="flex items-center gap-1 text-[8px] text-yellow-400/40 uppercase font-bold">
                  <MapPin size={10} /> {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                </div>
              )}

              {p.loading_photo_url && (
                <div className="aspect-video rounded-lg overflow-hidden border border-yellow-400/10">
                  <img src={p.loading_photo_url} alt={t('loading_photo')} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  <div className="absolute top-2 right-2 bg-black/50 px-2 py-1 rounded text-[8px] text-white font-bold uppercase">{t('loading_photo')}</div>
                </div>
              )}

              <div className="text-xs space-y-2 text-yellow-400/70">
                <div className="flex justify-between"><span className="font-bold uppercase opacity-50">{t('receiver')}:</span> <span className="font-black text-yellow-400">{p.receiver_name}</span></div>
                <div className="flex justify-between"><span className="font-bold uppercase opacity-50">{t('city')}:</span> <span className="font-black text-yellow-400">{p.destination_city}</span></div>
                <div className="flex justify-between"><span className="font-bold uppercase opacity-50">{t('price')}:</span> <span className="font-black text-yellow-400">{p.price} {p.currency}</span></div>
                {p.estimated_arrival_at && (
                  <div className="flex justify-between text-blue-400">
                    <span className="font-bold uppercase opacity-50">{t('expected_arrival')}:</span> 
                    <span className="font-black">{format(new Date(p.estimated_arrival_at), 'dd/MM HH:mm')}</span>
                  </div>
                )}
              </div>
              
              <div className="pt-3 border-t border-yellow-400/10 flex flex-wrap gap-2">
                {p.status === 'depot' && (
                  <Button className="flex-1" onClick={() => setShowCamera({ id: p.id, status: 'embarque', field: 'loading_photo_url' })}>
                    {t('take_photo_and_load')}
                  </Button>
                )}
                
                {p.status === 'embarque' && filterStatus === 'suivi' && (
                  <Button className="flex-1" onClick={() => updateStatus(p.id, 'suivi', { tracking_confirmed_at: new Date().toISOString() })}>
                    {t('confirm_continuity')}
                  </Button>
                )}

                {p.status === 'suivi' && (user?.role === 'administrateur' || user?.role === 'superviseur') && (
                  <Button 
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" 
                    onClick={() => updateStatus(p.id, 'livrable', { tracking_confirmed_at: new Date().toISOString() })}
                  >
                    {t('confirm_tracking')}
                  </Button>
                )}

                {p.status === 'suivi' && filterStatus === 'livrable' && (user?.role !== 'agent' || user?.permissions?.can_livrer) && (
                  <Button className="flex-1" onClick={() => updateStatus(p.id, 'livrable', { arrival_confirmed_at: new Date().toISOString() })}>
                    {t('arrival_depot_storage')}
                  </Button>
                )}
                
                {p.status === 'livrable' && filterStatus === 'retrait' && (
                  <div className="w-full space-y-2">
                    <Input 
                      placeholder={t('withdrawal_code_placeholder')} 
                      value={withdrawalCodeInput} 
                      onChange={(e: any) => setWithdrawalCodeInput(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button className="flex-1" onClick={() => handleWithdrawal(p)}>{t('validate_delivery')}</Button>
                      {user?.role === 'administrateur' && !p.withdrawal_authorized && (
                        <Button variant="secondary" onClick={() => authorizeWithdrawal(p.id)}>{t('authorize')}</Button>
                      )}
                    </div>
                  </div>
                )}

                <Button variant="secondary" className="p-2" onClick={() => generateInvoice(p)}><Printer size={16} /></Button>
                <Button 
                  variant="ghost" 
                  className="p-2 text-blue-400" 
                  onClick={() => {
                    const msg = `GSK LOGISTICS: Votre colis ${p.code} est maintenant ${PARCEL_STATUSES.find(s => s.id === p.status)?.label}. Code retrait: ${p.withdrawal_code}`;
                    console.log('SMS Simulation:', msg);
                    alert(`${t('notification_sent')} au ${p.receiver_contact}:\n\n${msg}`);
                  }}
                >
                  <Send size={16} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
        {showManifeste && <ManifesteModal onClose={() => setShowManifeste(false)} />}
        {showScanner && <ScannerModal onScan={(code) => setSearch(code)} onClose={() => setShowScanner(false)} />}
      </div>
    );
  };

  const FinanceView = () => {
    const [formData, setFormData] = useState({ type: 'expense', amount: '', currency: 'USD', description: '', category: 'Transport', collection_id: null as number | null });

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await api.post('/api/transactions', { ...formData, amount: parseFloat(formData.amount) });
        alert(t('transaction_saved'));
        fetchInitialData();
        setFormData({ type: 'expense', amount: '', currency: 'USD', description: '', category: 'Transport', collection_id: null });
      } catch (e) {
        alert(t('error'));
      }
    };

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('financial_management')}</h1>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6 h-fit">
            <h3 className="font-bold mb-4">{t('new_transaction')}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Select label={t('type')} options={[{value: 'income', label: t('income_label')}, {value: 'expense', label: t('expense_label')}]} value={formData.type} onChange={(e: any) => setFormData({...formData, type: e.target.value})} />
              <div className="grid grid-cols-2 gap-2">
                <Input label={t('amount_label')} type="number" value={formData.amount} onChange={(e: any) => setFormData({...formData, amount: e.target.value})} required />
                <Select label={t('currency_label')} options={CURRENCIES.map(c => c.code)} value={formData.currency} onChange={(e: any) => setFormData({...formData, currency: e.target.value})} />
              </div>
              <Input label={t('description_label')} value={formData.description} onChange={(e: any) => setFormData({...formData, description: e.target.value})} required />
              <Select label={t('category_label')} options={[t('transport'), t('rent'), t('salaries'), t('maintenance'), t('customs'), t('others')]} value={formData.category} onChange={(e: any) => setFormData({...formData, category: e.target.value})} />
              {formData.type === 'expense' && (
                <Select 
                  label={t('link_to_collection')} 
                  options={[{value: '', label: t('none')}, ...collections.map(c => ({ value: c.id, label: `${c.code} - ${c.agency_name}` }))]} 
                  value={formData.collection_id || ''} 
                  onChange={(e: any) => setFormData({...formData, collection_id: e.target.value ? parseInt(e.target.value) : null})} 
                />
              )}
              <Button type="submit" className="w-full">{t('save')}</Button>
            </form>
          </Card>

          <Card className="lg:col-span-2 p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-yellow-400 uppercase tracking-widest text-xs">{t('profitability_route')}</h3>
              <div className="text-[10px] text-yellow-400/40 font-bold uppercase">{t('expense_analysis')}</div>
            </div>
            <div className="space-y-4">
              {collections.map(c => {
                const routeExpenses = transactions.filter(t => t.collection_id === c.id && t.type === 'expense').reduce((acc, t) => {
                  const amount = t.currency === 'CDF' ? t.amount / parseFloat(settings.exchange_rate || '2800') : t.amount;
                  return acc + amount;
                }, 0);
                const routeIncome = parcels.filter(p => p.collection_id === c.id).reduce((acc, p) => {
                  const amount = p.currency === 'CDF' ? (p.price || 0) / parseFloat(settings.exchange_rate || '2800') : (p.price || 0);
                  return acc + amount;
                }, 0);
                const margin = routeIncome - routeExpenses;

                if (routeIncome === 0 && routeExpenses === 0) return null;

                return (
                  <div key={c.id} className="p-4 bg-yellow-400/5 border border-yellow-400/10 rounded-xl">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-black text-yellow-400">{c.code}</div>
                        <div className="text-[10px] text-yellow-400/40 uppercase font-bold">{c.agency_name} - {c.vehicle_plate}</div>
                      </div>
                      <div className={cn("text-lg font-black", margin >= 0 ? "text-emerald-400" : "text-red-400")}>
                        {margin.toFixed(2)} $
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-[10px] uppercase font-bold">
                      <div className="text-emerald-400/60">{t('income_total')}: {routeIncome.toFixed(2)} $</div>
                      <div className="text-red-400/60 text-right">{t('expense_total')}: {routeExpenses.toFixed(2)} $</div>
                    </div>
                    <div className="mt-2 h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <div 
                        className={cn("h-full", margin >= 0 ? "bg-emerald-400" : "bg-red-400")}
                        style={{ width: `${Math.min(100, (Math.abs(margin) / (routeIncome || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="lg:col-span-2 p-6">
            <h3 className="font-bold mb-4">Historique des Transactions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b">
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Description</th>
                    <th className="pb-2">Catégorie</th>
                    <th className="pb-2 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice().reverse().map(t => (
                    <tr key={t.id} className="border-b last:border-0">
                      <td className="py-3">{format(new Date(t.created_at), 'dd/MM HH:mm')}</td>
                      <td className="py-3">{t.description}</td>
                      <td className="py-3"><span className="px-2 py-0.5 bg-gray-100 rounded text-xs">{t.category}</span></td>
                      <td className={cn("py-3 text-right font-bold", t.type === 'income' ? 'text-emerald-600' : 'text-red-600')}>
                        {t.type === 'income' ? '+' : '-'}{t.amount} {t.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const HistoryView = () => {
    const [search, setSearch] = useState('');
    
    const history = useMemo(() => {
      let items: any[] = [];
      
      // Parcel creations
      parcels.forEach(p => {
        items.push({
          id: `p-${p.id}`,
          date: p.created_at,
          type: 'colis',
          title: `${t('new_parcel_title')}: ${p.code}`,
          details: `${t('sender')}: ${p.sender_name} -> ${t('receiver')}: ${p.receiver_name} (${p.destination_city})`,
          agent_id: p.agent_id,
          company_id: p.company_id
        });
      });

      // Transactions
      transactions.forEach(t_item => {
        items.push({
          id: `t-${t_item.id}`,
          date: t_item.created_at,
          type: 'finance',
          title: `${t_item.type === 'income' ? t('income_label') : t('expense_label')}: ${t_item.amount} ${t_item.currency}`,
          details: t_item.description,
          agent_id: t_item.agent_id,
          company_id: t_item.company_id
        });
      });

      // Filter by role
      if (user?.role === 'agent') {
        items = items.filter(i => i.agent_id === user.id);
      } else if (user?.role !== 'concepteur' && user?.role !== 'assistant_concepteur') {
        items = items.filter(i => i.company_id === user?.company_id);
      }

      return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [parcels, transactions, user]);

    const filtered = history.filter(h => 
      h.title.toLowerCase().includes(search.toLowerCase()) || 
      h.details.toLowerCase().includes(search.toLowerCase())
    );

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-yellow-400">{t('activity_history')}</h1>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-yellow-400/40" size={18} />
            <input 
              className="pl-10 pr-4 py-2 bg-zinc-900 border border-yellow-400/20 rounded-lg outline-none focus:ring-2 ring-yellow-400 text-yellow-400" 
              placeholder={t('search')} 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="divide-y divide-yellow-400/10">
            {filtered.map(item => (
              <div key={item.id} className="p-4 hover:bg-yellow-400/5 transition-colors">
                <div className="flex justify-between items-start mb-1">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[8px] px-1.5 py-0.5 rounded font-bold uppercase",
                      item.type === 'colis' ? "bg-blue-400/10 text-blue-400" : "bg-emerald-400/10 text-emerald-400"
                    )}>
                      {item.type}
                    </span>
                    <h4 className="font-bold text-yellow-400">{item.title}</h4>
                  </div>
                  <span className="text-[10px] text-yellow-400/40">{format(new Date(item.date), 'dd/MM/yyyy HH:mm')}</span>
                </div>
                <p className="text-xs text-yellow-400/60">{item.details}</p>
                {['concepteur', 'assistant_concepteur', 'administrateur'].includes(user?.role || '') && (
                  <div className="mt-2 text-[8px] text-yellow-400/30 uppercase font-bold">
                    {t('agent')}: {users.find(u => u.id === item.agent_id)?.full_name || t('unknown_agent')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  };

  const ReportView = () => {
    const [filters, setFilters] = useState({
      startDate: '',
      endDate: '',
      agentId: '',
      clientName: ''
    });

    const stats = useMemo(() => {
      let fParcels = parcels;
      let fTransactions = transactions;

      // Role based filtering
      if (user?.role === 'agent') {
        fParcels = fParcels.filter(p => p.agent_id === user.id);
        fTransactions = fTransactions.filter(t => t.agent_id === user.id);
      } else if (user?.role !== 'concepteur' && user?.role !== 'assistant_concepteur') {
        fParcels = fParcels.filter(p => p.company_id === user?.company_id);
        fTransactions = fTransactions.filter(t => t.company_id === user?.company_id);
      }

      // Filter by date
      if (filters.startDate) {
        const start = new Date(filters.startDate);
        fParcels = fParcels.filter(p => new Date(p.created_at) >= start);
        fTransactions = fTransactions.filter(t => new Date(t.created_at) >= start);
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        fParcels = fParcels.filter(p => new Date(p.created_at) <= end);
        fTransactions = fTransactions.filter(t => new Date(t.created_at) <= end);
      }

      // Filter by agent
      if (filters.agentId) {
        fParcels = fParcels.filter(p => p.agent_id === parseInt(filters.agentId));
        fTransactions = fTransactions.filter(t => t.agent_id === parseInt(filters.agentId));
      }

      // Filter by client
      if (filters.clientName) {
        const search = filters.clientName.toLowerCase();
        fParcels = fParcels.filter(p => 
          p.sender_name.toLowerCase().includes(search) || 
          p.receiver_name.toLowerCase().includes(search)
        );
      }

      const total = fParcels.length;
      const byStatus = PARCEL_STATUSES.map(s => ({
        label: s.label,
        count: fParcels.filter(p => p.status === s.id).length
      }));
      const income = fTransactions.filter(t => t.type === 'income').reduce((acc, t) => {
        const amount = t.currency === 'CDF' ? t.amount / parseFloat(settings.exchange_rate || '2800') : t.amount;
        return acc + amount;
      }, 0);
      const expense = fTransactions.filter(t => t.type === 'expense').reduce((acc, t) => {
        const amount = t.currency === 'CDF' ? t.amount / parseFloat(settings.exchange_rate || '2800') : t.amount;
        return acc + amount;
      }, 0);
      return { total, byStatus, income, expense, balance: income - expense };
    }, [parcels, transactions, user, filters]);

    const generateGeneralReport = () => {
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.setTextColor(250, 204, 21); // Yellow
      doc.text(t('general_report_title'), 105, 20, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`${t('generated_at')}: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 20, 30);
      
      if (filters.startDate || filters.endDate) {
        doc.text(`Période: ${filters.startDate || 'Début'} - ${filters.endDate || 'Fin'}`, 20, 35);
      }
      
      if (filters.agentId) {
        const agent = users.find(u => u.id === parseInt(filters.agentId));
        doc.text(`Agent: ${agent?.full_name || 'Inconnu'}`, 20, 40);
      }

      doc.setDrawColor(250, 204, 21);
      doc.line(20, 45, 190, 45);

      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text(t('parcel_summary'), 20, 55);
      
      doc.setFontSize(11);
      doc.text(`${t('total_parcels_label')}: ${stats.total}`, 30, 65);
      stats.byStatus.forEach((s, i) => {
        doc.text(`${s.label}: ${s.count}`, 40, 75 + (i * 8));
      });

      const yFinTitle = 75 + (stats.byStatus.length * 8) + 15;
      doc.setFontSize(14);
      doc.text(t('financial_summary_label'), 20, yFinTitle);
      
      doc.setFontSize(11);
      doc.text(`${t('total_income_label')}: ${stats.income.toLocaleString()} USD`, 30, yFinTitle + 10);
      doc.text(`${t('total_expenses_label')}: ${stats.expense.toLocaleString()} USD`, 30, yFinTitle + 20);
      doc.setTextColor(stats.balance >= 0 ? 0 : 200, 0, 0);
      doc.text(`${t('balance_label')}: ${stats.balance.toLocaleString()} USD`, 30, yFinTitle + 30);

      doc.save(`Rapport_GSK_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
    };

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-yellow-400">{t('reports_stats')}</h1>
          <Button onClick={generateGeneralReport} className="flex items-center gap-2">
            <Printer size={18} /> {t('download_pdf')}
          </Button>
        </div>

        <Card className="p-4 border-yellow-400/10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Input 
              type="date" 
              label={t('start_date')} 
              value={filters.startDate} 
              onChange={(e: any) => setFilters({...filters, startDate: e.target.value})} 
            />
            <Input 
              type="date" 
              label={t('end_date')} 
              value={filters.endDate} 
              onChange={(e: any) => setFilters({...filters, endDate: e.target.value})} 
            />
            {user?.role !== 'agent' && (
              <Select 
                label={t('agent')} 
                options={[
                  { value: '', label: t('all_parcels') },
                  ...users.filter(u => {
                    if (['concepteur', 'assistant_concepteur'].includes(user?.role || '')) return true;
                    return u.company_id === user?.company_id;
                  }).map(u => ({ value: u.id, label: u.full_name }))
                ]} 
                value={filters.agentId} 
                onChange={(e: any) => setFilters({...filters, agentId: e.target.value})} 
              />
            )}
            <Input 
              label={t('client_name')} 
              placeholder={t('withdrawal_code_placeholder')} 
              value={filters.clientName} 
              onChange={(e: any) => setFilters({...filters, clientName: e.target.value})} 
            />
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 border-yellow-400/20">
            <h3 className="text-xs font-bold text-yellow-400/50 uppercase mb-4">{t('total_volume')}</h3>
            <div className="text-4xl font-black text-yellow-400">{stats.total}</div>
            <p className="text-[10px] text-yellow-400/30 mt-2 uppercase">{t('parcels_registered')}</p>
          </Card>
          <Card className="p-6 border-emerald-400/20">
            <h3 className="text-xs font-bold text-emerald-400/50 uppercase mb-4">{t('income')}</h3>
            <div className="text-4xl font-black text-emerald-400">{stats.income.toLocaleString()} $</div>
            <p className="text-[10px] text-emerald-400/30 mt-2 uppercase">{t('total_collected')}</p>
          </Card>
          <Card className="p-6 border-red-400/20">
            <h3 className="text-xs font-bold text-red-400/50 uppercase mb-4">{t('expense')}</h3>
            <div className="text-4xl font-black text-red-400">{stats.expense.toLocaleString()} $</div>
            <p className="text-[10px] text-red-400/30 mt-2 uppercase">{t('total_disbursed')}</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="font-bold mb-6 text-yellow-400 uppercase tracking-widest text-xs">{t('status_distribution')}</h3>
            <div className="space-y-4">
              {stats.byStatus.map(s => (
                <div key={s.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold uppercase">
                    <span className="text-yellow-400/60">{s.label}</span>
                    <span className="text-yellow-400">{s.count}</span>
                  </div>
                  <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-yellow-400" 
                      style={{ width: `${stats.total > 0 ? (s.count / stats.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold mb-6 text-yellow-400 uppercase tracking-widest text-xs">Performance Financière</h3>
            <div className="flex items-center justify-center h-48">
              <div className="text-center">
                <div className="text-[10px] text-yellow-400/40 uppercase font-bold mb-1">Balance Nette</div>
                <div className={cn("text-5xl font-black tracking-tighter", stats.balance >= 0 ? "text-emerald-400" : "text-red-400")}>
                  {stats.balance.toLocaleString()} $
                </div>
                <div className="flex items-center justify-center gap-2 mt-4">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                    <ArrowUpRight size={12} /> {stats.income.toLocaleString()}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-bold text-red-400">
                    <ArrowDownRight size={12} /> {stats.expense.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const AdminView = () => {
    const [newAdmin, setNewAdmin] = useState({ 
      username: '', password: '', full_name: '', company_name: '',
      twilio_sid: '', twilio_auth_token: '', twilio_phone_number: '',
      tax_id: '', head_office: '', main_contact: '', address: '',
      account_holder_1: '', account_holder_2: '',
      id_card_url: '', license_url: '', main_delivery_city: ''
    });
    const [newUser, setNewUser] = useState({ 
      username: '', password: '', full_name: '', 
      role: 'agent' as UserRole,
      company_id: null as number | null,
      permissions: {
        can_facturer: true, can_embarquer: true, can_suivre: true, can_livrer: true, can_retirer: true, can_depenser: true
      }
    });
    const [newCityAddr, setNewCityAddr] = useState({ city: CITIES[0].name, address: '', contact: '' });

    const [editingCompany, setEditingCompany] = useState<Company | null>(null);

    const CompanyEditModal = ({ company, onClose }: { company: Company, onClose: () => void }) => {
      const [data, setData] = useState({ ...company });

      const handleSave = async () => {
        try {
          await api.patch(`/api/companies/${company.id}`, data);
          alert(t('success'));
          fetchInitialData();
          onClose();
        } catch (e) {
          alert(t('error'));
        }
      };

      return (
        <div className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4">
          <Card className="bg-zinc-950 border-yellow-400/20 p-6 max-w-lg w-full space-y-4">
            <h3 className="text-xl font-bold text-yellow-400">{t('twilio_configuration')} - {company.name}</h3>
            <div className="space-y-4">
              <Input label={t('company_name')} value={data.name} onChange={(e: any) => setData({...data, name: e.target.value})} />
              <Input label={t('twilio_sid')} value={data.twilio_sid || ''} onChange={(e: any) => setData({...data, twilio_sid: e.target.value})} />
              <Input label={t('twilio_auth_token')} type="password" value={data.twilio_auth_token || ''} onChange={(e: any) => setData({...data, twilio_auth_token: e.target.value})} />
              <Input label={t('twilio_phone_number')} value={data.twilio_phone_number || ''} onChange={(e: any) => setData({...data, twilio_phone_number: e.target.value})} />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="secondary" className="flex-1" onClick={onClose}>{t('cancel')}</Button>
              <Button className="flex-1" onClick={handleSave}>{t('save')}</Button>
            </div>
          </Card>
        </div>
      );
    };

    const createAdmin = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const company = await api.post('/api/companies', { 
          name: newAdmin.company_name,
          twilio_sid: newAdmin.twilio_sid,
          twilio_auth_token: newAdmin.twilio_auth_token,
          twilio_phone_number: newAdmin.twilio_phone_number,
          tax_id: newAdmin.tax_id,
          head_office: newAdmin.head_office,
          main_contact: newAdmin.main_contact,
          address: newAdmin.address,
          account_holder_1: newAdmin.account_holder_1,
          account_holder_2: newAdmin.account_holder_2,
          id_card_url: newAdmin.id_card_url,
          license_url: newAdmin.license_url,
          main_delivery_city: newAdmin.main_delivery_city
        });
        await api.post('/api/users', { 
          username: newAdmin.username, 
          password: newAdmin.password, 
          full_name: newAdmin.full_name, 
          role: 'administrateur',
          company_id: company.id
        });
        alert('Administrateur et Entreprise créés');
        fetchInitialData();
        setNewAdmin({ 
          username: '', password: '', full_name: '', company_name: '',
          twilio_sid: '', twilio_auth_token: '', twilio_phone_number: ''
        });
      } catch (e) {
        alert('Erreur');
      }
    };

    const [creatingUser, setCreatingUser] = useState(false);

    const createUser = async (e: React.FormEvent) => {
      e.preventDefault();
      setCreatingUser(true);
      try {
        console.log('Attempting to create user:', newUser);
        await api.post('/api/users', newUser);
        alert('Utilisateur créé avec succès');
        fetchInitialData();
        setNewUser({ 
          username: '', password: '', full_name: '', 
          role: 'agent',
          company_id: null,
          permissions: {
            can_facturer: true, can_embarquer: true, can_suivre: true, can_livrer: true, can_retirer: true, can_depenser: true
          }
        });
      } catch (err: any) {
        console.error('User creation failed:', err);
        alert(t('user_creation_failed'));
      } finally {
        setCreatingUser(false);
      }
    };

    const toggleStatus = async (u: User) => {
      await api.patch(`/api/users/${u.id}`, { status: u.status === 'active' ? 'inactive' : 'active' });
      fetchInitialData();
    };

    const updatePermissions = async (u: User, perms: any) => {
      await api.patch(`/api/users/${u.id}`, { permissions: perms });
      fetchInitialData();
    };

    const addCityAddress = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await api.post('/api/city-addresses', newCityAddr);
        alert(t('city_activated'));
        fetchInitialData();
        setNewCityAddr({ city: CITIES[0].name, address: '', contact: '' });
      } catch (e) {
        alert(t('error'));
      }
    };

    const deleteCityAddress = async (id: number) => {
      if (!window.confirm(t('delete_city_confirm'))) return;
      try {
        await api.delete(`/api/city-addresses/${id}`);
        fetchInitialData();
      } catch (e) {
        alert(t('error'));
      }
    };

    const deleteUser = async (id: number, permanent = false) => {
      if (permanent && !window.confirm(t('delete_permanent_confirm'))) return;
      try {
        await api.delete(`/api/users/${id}${permanent ? '?permanent=true' : ''}`);
        fetchInitialData();
      } catch (e) {
        alert(t('delete_error'));
      }
    };

    const restoreUser = async (id: number) => {
      try {
        await api.patch(`/api/users/${id}/status`, { status: 'active' });
        fetchInitialData();
      } catch (e) {
        alert(t('error'));
      }
    };

    const changePassword = async (u: User) => {
      const newPass = window.prompt(`${t('new_password_for')} ${u.full_name}:`);
      if (!newPass) return;
      try {
        await api.patch(`/api/users/${u.id}`, { password: newPass });
      } catch (e) {
        alert(t('error'));
      }
    };

    return (
      <div className="space-y-6">
        {editingCompany && <CompanyEditModal company={editingCompany} onClose={() => setEditingCompany(null)} />}
        <h1 className="text-2xl font-bold text-yellow-400 tracking-tighter">{t('system_administration')}</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('delivery_cities_global')}</h3>
            <form onSubmit={addCityAddress} className="space-y-4 mb-6">
              <Select label={t('choose_global_city')} options={CITIES.map(c => c.name)} value={newCityAddr.city} onChange={(e: any) => setNewCityAddr({...newCityAddr, city: e.target.value})} />
              <Input label={t('local_delivery_address')} value={newCityAddr.address} onChange={(e: any) => setNewCityAddr({...newCityAddr, address: e.target.value})} required />
              <Input label={t('local_contact')} value={newCityAddr.contact} onChange={(e: any) => setNewCityAddr({...newCityAddr, contact: e.target.value})} required />
              <Button type="submit" className="w-full">{t('activate_city')}</Button>
            </form>
            <div className="space-y-2">
              {cityAddresses.map(ca => (
                <div key={ca.id} className="p-3 bg-zinc-900 border border-yellow-400/10 rounded-xl flex justify-between items-center">
                  <div>
                    <div className="font-bold text-yellow-400">{ca.city}</div>
                    <div className="text-[10px] text-yellow-400/40">{ca.address} - {ca.contact}</div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteCityAddress(ca.id)} className="text-red-500">{t('deactivate')}</Button>
                </div>
              ))}
            </div>
          </Card>
          {['concepteur', 'assistant_concepteur'].includes(user?.role || '') && (
            <Card className="p-6">
              <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('pending_admins')}</h3>
              <div className="space-y-2">
                {users.filter(u => u.status === 'pending').map(u => {
                  const company = companies.find(c => c.id === u.company_id);
                  return (
                    <div key={u.id} className="p-4 bg-yellow-400/5 border border-yellow-400/20 rounded-xl space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-yellow-400 text-lg">{u.full_name}</div>
                          <div className="text-xs text-yellow-400/60">@{u.username}</div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            onClick={() => api.patch(`/api/users/${u.id}/status`, { status: 'active' }).then(fetchInitialData)}
                            className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500 hover:text-white"
                          >
                            <CheckCircle size={14} className="mr-1" /> {t('approve')}
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => deleteUser(u.id)}
                            className="text-red-500 hover:bg-red-500/10"
                          >
                            <X size={14} className="mr-1" /> {t('reject')}
                          </Button>
                        </div>
                      </div>

                      {company && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-black/20 p-4 rounded-lg border border-yellow-400/5">
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('company_name')}</div>
                            <div className="text-yellow-400 font-bold">{company.name}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('tax_id')}</div>
                            <div className="text-yellow-400">{company.tax_id || 'N/A'}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('head_office')}</div>
                            <div className="text-yellow-400">{company.head_office || 'N/A'}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('main_contact')}</div>
                            <div className="text-yellow-400">{company.main_contact || 'N/A'}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('address')}</div>
                            <div className="text-yellow-400">{company.address || 'N/A'}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('main_delivery_city')}</div>
                            <div className="text-yellow-400">{company.main_delivery_city || 'N/A'}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('account_holder_1')}</div>
                            <div className="text-yellow-400">{company.account_holder_1 || 'N/A'}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('account_holder_2')}</div>
                            <div className="text-yellow-400">{company.account_holder_2 || 'N/A'}</div>
                          </div>
                          
                          <div className="col-span-full grid grid-cols-2 gap-4 mt-2">
                            {company.id_card_url && (
                              <div className="space-y-2">
                                <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('id_card')}</div>
                                <img src={company.id_card_url} alt="ID Card" className="w-full h-32 object-cover rounded border border-yellow-400/20" referrerPolicy="no-referrer" />
                              </div>
                            )}
                            {company.license_url && (
                              <div className="space-y-2">
                                <div className="text-yellow-400/40 uppercase font-bold tracking-widest text-[8px]">{t('operating_license')}</div>
                                <img src={company.license_url} alt="License" className="w-full h-32 object-cover rounded border border-yellow-400/20" referrerPolicy="no-referrer" />
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {users.filter(u => u.status === 'pending').length === 0 && (
                  <div className="text-center py-8 text-yellow-400/20 text-xs font-bold uppercase tracking-widest">
                    Aucune demande en attente
                  </div>
                )}
              </div>
            </Card>
          )}

          {['concepteur', 'assistant_concepteur'].includes(user?.role || '') && (
            <Card className="p-6">
              <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('admin_management')}</h3>
              <form onSubmit={createAdmin} className="space-y-4 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label={t('company_name')} value={newAdmin.company_name} onChange={(e: any) => setNewAdmin({...newAdmin, company_name: e.target.value})} required />
                  <Input label={t('tax_id')} value={newAdmin.tax_id} onChange={(e: any) => setNewAdmin({...newAdmin, tax_id: e.target.value})} required />
                  <Input label={t('head_office')} value={newAdmin.head_office} onChange={(e: any) => setNewAdmin({...newAdmin, head_office: e.target.value})} required />
                  <Input label={t('main_contact')} value={newAdmin.main_contact} onChange={(e: any) => setNewAdmin({...newAdmin, main_contact: e.target.value})} required />
                  <Input label={t('address')} value={newAdmin.address} onChange={(e: any) => setNewAdmin({...newAdmin, address: e.target.value})} required />
                  <Input label={t('main_delivery_city')} value={newAdmin.main_delivery_city} onChange={(e: any) => setNewAdmin({...newAdmin, main_delivery_city: e.target.value})} required />
                  <Input label={t('account_holder_1')} value={newAdmin.account_holder_1} onChange={(e: any) => setNewAdmin({...newAdmin, account_holder_1: e.target.value})} required />
                  <Input label={t('account_holder_2')} value={newAdmin.account_holder_2} onChange={(e: any) => setNewAdmin({...newAdmin, account_holder_2: e.target.value})} required />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-yellow-400/50 uppercase tracking-widest">{t('id_card')}</label>
                    <div className="flex items-center gap-2">
                      <Button 
                        type="button" 
                        variant="secondary" 
                        size="sm" 
                        className="w-full"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e: any) => {
                            const file = e.target.files[0];
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setNewAdmin({...newAdmin, id_card_url: reader.result as string});
                            };
                            reader.readAsDataURL(file);
                          };
                          input.click();
                        }}
                      >
                        <Camera size={14} className="mr-2" /> {newAdmin.id_card_url ? t('success') : t('take_photo')}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-yellow-400/50 uppercase tracking-widest">{t('operating_license')}</label>
                    <div className="flex items-center gap-2">
                      <Button 
                        type="button" 
                        variant="secondary" 
                        size="sm" 
                        className="w-full"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e: any) => {
                            const file = e.target.files[0];
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setNewAdmin({...newAdmin, license_url: reader.result as string});
                            };
                            reader.readAsDataURL(file);
                          };
                          input.click();
                        }}
                      >
                        <Camera size={14} className="mr-2" /> {newAdmin.license_url ? t('success') : t('take_photo')}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label={t('full_name')} value={newAdmin.full_name} onChange={(e: any) => setNewAdmin({...newAdmin, full_name: e.target.value})} required />
                  <Input label={t('username')} value={newAdmin.username} onChange={(e: any) => setNewAdmin({...newAdmin, username: e.target.value})} required />
                </div>
                <Input label={t('password')} type="password" value={newAdmin.password} onChange={(e: any) => setNewAdmin({...newAdmin, password: e.target.value})} required />
                
                <div className="p-3 bg-yellow-400/5 border border-yellow-400/10 rounded-xl space-y-3">
                  <h4 className="text-[10px] font-bold text-yellow-400 uppercase tracking-widest">{t('twilio_configuration')}</h4>
                  <Input label={t('twilio_sid')} value={newAdmin.twilio_sid} onChange={(e: any) => setNewAdmin({...newAdmin, twilio_sid: e.target.value})} />
                  <Input label={t('twilio_auth_token')} type="password" value={newAdmin.twilio_auth_token} onChange={(e: any) => setNewAdmin({...newAdmin, twilio_auth_token: e.target.value})} />
                  <Input label={t('twilio_phone_number')} value={newAdmin.twilio_phone_number} onChange={(e: any) => setNewAdmin({...newAdmin, twilio_phone_number: e.target.value})} />
                </div>

                <Button type="submit" className="w-full">{t('add_admin')}</Button>
              </form>
              <div className="space-y-2">
                {users.filter(u => u.role === 'administrateur').map(u => (
                  <div key={u.id} className="p-3 bg-zinc-900 border border-yellow-400/10 rounded-xl flex justify-between items-center">
                    <div>
                      <div className="font-bold text-yellow-400">{u.full_name}</div>
                      <div className="text-[10px] text-yellow-400/40 uppercase">{u.status}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => {
                        const comp = companies.find(c => c.id === u.company_id);
                        if (comp) setEditingCompany(comp);
                      }} className="text-yellow-400">Twilio</Button>
                      <Button variant="ghost" size="sm" onClick={() => changePassword(u)} className="text-yellow-400">Code</Button>
                      
                      {u.status === 'deleted' ? (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => restoreUser(u.id)} className="text-emerald-500">
                            {t('restore')}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteUser(u.id, true)} className="text-red-600 font-bold">
                            {t('delete_permanent')}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => toggleStatus(u)} className={u.status === 'active' ? 'text-red-500' : 'text-emerald-500'}>
                            {u.status === 'active' ? t('deactivate') : t('confirm')}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteUser(u.id)} className="text-red-400 italic">
                            {t('delete_temporary')}
                          </Button>
                        </>
                      )}
                      
                      <Button variant="ghost" size="sm" onClick={() => api.patch(`/api/users/${u.id}`, { role: 'assistant_concepteur' }).then(fetchInitialData)} className="text-yellow-400">{t('promote_assistant')}</Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {['concepteur', 'assistant_concepteur'].includes(user?.role || '') && (
            <Card className="p-6">
              <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('twilio_configuration')}</h3>
              <div className="space-y-2">
                {companies.map(c => (
                  <div key={c.id} className="p-3 bg-zinc-900 border border-yellow-400/10 rounded-xl flex justify-between items-center">
                    <div>
                      <div className="font-bold text-yellow-400">{c.name}</div>
                      <div className="flex items-center gap-2">
                        <div className={cn("w-1.5 h-1.5 rounded-full", c.twilio_sid ? "bg-emerald-500" : "bg-red-500")} />
                        <span className="text-[10px] text-yellow-400/40 uppercase font-bold">
                          {c.twilio_sid ? t('configured') : t('not_configured')}
                        </span>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setEditingCompany(c)} className="text-yellow-400">
                      <Settings size={14} className="mr-1" /> {t('configure')}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {user?.role === 'administrateur' && (
            <Card className="p-6">
              <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('twilio_configuration')}</h3>
              {companies.find(c => c.id === user.company_id) ? (
                <div className="space-y-4">
                  <div className="p-3 bg-zinc-900 border border-yellow-400/10 rounded-xl flex justify-between items-center">
                    <div>
                      <div className="font-bold text-yellow-400">{companies.find(c => c.id === user.company_id)?.name}</div>
                      <div className="flex items-center gap-2">
                        <div className={cn("w-1.5 h-1.5 rounded-full", companies.find(c => c.id === user.company_id)?.twilio_sid ? "bg-emerald-500" : "bg-red-500")} />
                        <span className="text-[10px] text-yellow-400/40 uppercase font-bold">
                          {companies.find(c => c.id === user.company_id)?.twilio_sid ? t('configured') : t('not_configured')}
                        </span>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setEditingCompany(companies.find(c => c.id === user.company_id)!)} className="text-yellow-400">
                      <Settings size={14} className="mr-1" /> {t('configure')}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-yellow-400/20 text-xs font-bold uppercase tracking-widest">
                  Entreprise non trouvée
                </div>
              )}
            </Card>
          )}

          {['concepteur', 'assistant_concepteur', 'administrateur'].includes(user?.role || '') && (
            <Card className="p-6">
              <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('team_management')}</h3>
              <form onSubmit={createUser} className="space-y-4 mb-6">
                <Input label={t('full_name')} value={newUser.full_name} onChange={(e: any) => setNewUser({...newUser, full_name: e.target.value})} required />
                <Input label={t('username')} value={newUser.username} onChange={(e: any) => setNewUser({...newUser, username: e.target.value})} required />
                <Input label={t('password')} type="password" value={newUser.password} onChange={(e: any) => setNewUser({...newUser, password: e.target.value})} required />
                <div className="grid grid-cols-2 gap-4">
                  <Select 
                    label={t('role')} 
                    options={[{value: 'agent', label: 'Agent'}, {value: 'sous_administrateur', label: 'Sous-Administrateur'}, {value: 'superviseur', label: 'Superviseur'}]} 
                    value={newUser.role} 
                    onChange={(e: any) => setNewUser({...newUser, role: e.target.value})} 
                  />
                  {['concepteur', 'assistant_concepteur'].includes(user?.role || '') && (
                    <Select 
                      label={t('company')} 
                      options={companies.map(c => ({ value: c.id, label: c.name }))} 
                      value={newUser.company_id || ''} 
                      onChange={(e: any) => setNewUser({...newUser, company_id: parseInt(e.target.value)})} 
                    />
                  )}
                </div>
                {['agent', 'sous_administrateur', 'superviseur'].includes(newUser.role) && (
                  <div className="grid grid-cols-2 gap-2 p-3 bg-yellow-400/5 rounded-xl border border-yellow-400/10">
                    {Object.keys(newUser.permissions).map((p: any) => (
                      <label key={p} className="flex items-center gap-2 text-[10px] text-yellow-400/60 uppercase font-bold cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={(newUser.permissions as any)[p]} 
                          onChange={e => setNewUser({...newUser, permissions: {...newUser.permissions, [p]: e.target.checked}})}
                        />
                        {p.replace('can_', '').replace('_', ' ')}
                      </label>
                    ))}
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={creatingUser}>
                  {creatingUser ? t('saving') : t('save')}
                </Button>
              </form>
              <div className="space-y-2">
                {users.filter(u => {
                  if (['concepteur', 'assistant_concepteur'].includes(user?.role || '')) {
                    return u.role !== 'concepteur' && u.role !== 'assistant_concepteur' && u.role !== 'administrateur';
                  }
                  return u.company_id === user?.company_id && u.id !== user?.id;
                }).map(u => (
                  <div key={u.id} className="p-3 bg-zinc-900 border border-yellow-400/10 rounded-xl space-y-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-bold text-yellow-400">{u.full_name}</div>
                        <div className="text-[10px] text-yellow-400/40 uppercase">{u.role} - {u.status}</div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => toggleStatus(u)} className={u.status === 'active' ? 'text-red-500' : 'text-emerald-500'}>
                        {u.status === 'active' ? t('remove_access') : t('restore_access')}
                      </Button>
                    </div>
                    {['agent', 'sous_administrateur', 'superviseur'].includes(u.role) && (
                      <div className="flex flex-wrap gap-2">
                        {Object.keys(u.permissions || {}).map((p: any) => (
                          <button 
                            key={p}
                            onClick={() => updatePermissions(u, {...u.permissions, [p]: !(u.permissions as any)[p]})}
                            className={cn(
                              "text-[8px] px-2 py-1 rounded font-bold uppercase tracking-widest border transition-all",
                              (u.permissions as any)[p] ? "bg-yellow-400/20 border-yellow-400 text-yellow-400" : "bg-zinc-800 border-zinc-700 text-zinc-500"
                            )}
                          >
                            {p.replace('can_', '')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-6">
            <h3 className="font-bold mb-4 text-yellow-400 uppercase tracking-widest text-xs">{t('delivery_addresses_by_city')}</h3>
            <form onSubmit={addCityAddress} className="space-y-4 mb-6">
              <Select label={t('city')} options={CITIES.map(c => c.name)} value={newCityAddr.city} onChange={(e: any) => setNewCityAddr({...newCityAddr, city: e.target.value})} />
              <Input label={t('full_address')} value={newCityAddr.address} onChange={(e: any) => setNewCityAddr({...newCityAddr, address: e.target.value})} required />
              <Input label={t('contact_phone')} value={newCityAddr.contact} onChange={(e: any) => setNewCityAddr({...newCityAddr, contact: e.target.value})} required />
              <Button type="submit" className="w-full">{t('add_address')}</Button>
            </form>
            <div className="space-y-2">
              {cityAddresses.map(addr => (
                <div key={addr.id} className="p-3 bg-yellow-400/5 border border-yellow-400/10 rounded-lg flex justify-between items-center">
                  <div>
                    <div className="font-black text-yellow-400 text-xs uppercase">{addr.city}</div>
                    <div className="text-[10px] text-yellow-400/60">{addr.address}</div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => api.delete(`/api/city-addresses/${addr.id}`).then(fetchInitialData)} className="text-red-500">{t('delete')}</Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    );
  };

  // --- Render Logic ---

  if (!token) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          <Card className="p-8 space-y-6 border-yellow-400/30 bg-zinc-950">
            <div className="text-center space-y-2">
              <div className="w-20 h-20 bg-yellow-400 rounded-2xl mx-auto flex items-center justify-center text-black shadow-[0_0_30px_rgba(250,204,21,0.4)]">
                <Truck size={40} />
              </div>
              <h1 className="text-3xl font-black text-yellow-400 tracking-tighter">{t('login_title')}</h1>
              <p className="text-yellow-400/50 text-xs font-bold uppercase tracking-widest">{t('login_subtitle')}</p>
            </div>
            
            {isRegistering ? (
              <form onSubmit={handleRegister} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
                <h2 className="text-xl font-bold text-yellow-400 text-center">{t('register_admin')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input 
                    label={t('company_name')} 
                    value={registerData.company_name}
                    onChange={(e: any) => setRegisterData({...registerData, company_name: e.target.value})}
                    required
                  />
                  <Select 
                    label={t('business_category')} 
                    options={[
                      { value: 'logistics', label: t('cat_logistics') },
                      { value: 'transport', label: t('cat_transport') },
                      { value: 'events', label: t('cat_events') }
                    ]}
                    value={registerData.category}
                    onChange={(e: any) => setRegisterData({...registerData, category: e.target.value})}
                    required
                  />
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-yellow-400/50 uppercase tracking-widest">{t('company_logo')}</label>
                    <Button 
                      type="button" 
                      variant="secondary" 
                      size="sm" 
                      className="w-full"
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = 'image/*';
                        input.onchange = (e: any) => {
                          const file = e.target.files[0];
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setRegisterData({...registerData, logo_url: reader.result as string});
                          };
                          reader.readAsDataURL(file);
                        };
                        input.click();
                      }}
                    >
                      <Camera size={14} className="mr-2" /> {registerData.logo_url ? t('success') : t('upload_logo')}
                    </Button>
                  </div>
                  <Input 
                    label={t('tax_id')} 
                    value={registerData.tax_id}
                    onChange={(e: any) => setRegisterData({...registerData, tax_id: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('head_office')} 
                    value={registerData.head_office}
                    onChange={(e: any) => setRegisterData({...registerData, head_office: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('main_contact')} 
                    value={registerData.main_contact}
                    onChange={(e: any) => setRegisterData({...registerData, main_contact: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('address')} 
                    value={registerData.address}
                    onChange={(e: any) => setRegisterData({...registerData, address: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('main_delivery_city')} 
                    value={registerData.main_delivery_city}
                    onChange={(e: any) => setRegisterData({...registerData, main_delivery_city: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('account_holder_1')} 
                    value={registerData.account_holder_1}
                    onChange={(e: any) => setRegisterData({...registerData, account_holder_1: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('account_holder_2')} 
                    value={registerData.account_holder_2}
                    onChange={(e: any) => setRegisterData({...registerData, account_holder_2: e.target.value})}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-yellow-400/50 uppercase tracking-widest">{t('id_card')}</label>
                    <div className="flex items-center gap-2">
                      <Button 
                        type="button" 
                        variant="secondary" 
                        size="sm" 
                        className="w-full"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e: any) => {
                            const file = e.target.files[0];
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setRegisterData({...registerData, id_card_url: reader.result as string});
                            };
                            reader.readAsDataURL(file);
                          };
                          input.click();
                        }}
                      >
                        <Camera size={14} className="mr-2" /> {registerData.id_card_url ? t('success') : t('take_photo')}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-yellow-400/50 uppercase tracking-widest">{t('operating_license')}</label>
                    <div className="flex items-center gap-2">
                      <Button 
                        type="button" 
                        variant="secondary" 
                        size="sm" 
                        className="w-full"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e: any) => {
                            const file = e.target.files[0];
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setRegisterData({...registerData, license_url: reader.result as string});
                            };
                            reader.readAsDataURL(file);
                          };
                          input.click();
                        }}
                      >
                        <Camera size={14} className="mr-2" /> {registerData.license_url ? t('success') : t('take_photo')}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input 
                    label={t('full_name')} 
                    value={registerData.full_name}
                    onChange={(e: any) => setRegisterData({...registerData, full_name: e.target.value})}
                    required
                  />
                  <Input 
                    label={t('username')} 
                    value={registerData.username}
                    onChange={(e: any) => setRegisterData({...registerData, username: e.target.value})}
                    required
                  />
                </div>
                <Input 
                  label={t('password')} 
                  type="password" 
                  value={registerData.password}
                  onChange={(e: any) => setRegisterData({...registerData, password: e.target.value})}
                  required
                />
                <Button type="submit" className="w-full py-4 text-sm" disabled={loading}>
                  {loading ? t('loading') : t('register_admin')}
                </Button>
                <button 
                  type="button"
                  onClick={() => setIsRegistering(false)}
                  className="w-full text-xs font-bold text-yellow-400/60 uppercase hover:text-yellow-400 transition-colors"
                >
                  {t('already_have_account')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <Input 
                  label={t('username')} 
                  placeholder={t('login_id_placeholder')} 
                  value={loginData.username}
                  onChange={(e: any) => setLoginData({...loginData, username: e.target.value})}
                  required
                />
                <Input 
                  label={t('password')} 
                  type="password" 
                  placeholder={t('login_password_placeholder')} 
                  value={loginData.password}
                  onChange={(e: any) => setLoginData({...loginData, password: e.target.value})}
                  required
                />
                <Button type="submit" className="w-full py-4 text-sm" disabled={loading}>
                  {loading ? t('authenticating') : t('access_system')}
                </Button>
                <button 
                  type="button"
                  onClick={() => setIsRegistering(true)}
                  className="w-full text-xs font-bold text-yellow-400/60 uppercase hover:text-yellow-400 transition-colors"
                >
                  {t('no_account_register')}
                </button>
              </form>
            )}
          </Card>
        </motion.div>
      </div>
    );
  }

  const SettingsView = () => {
    const [rate, setRate] = useState(settings.exchange_rate || '2800');
    const [selectedLang, setSelectedLang] = useState(language);

    const save = async () => {
      try {
        await api.post('/api/settings', { key: 'exchange_rate', value: rate });
        await api.post('/api/settings', { key: 'language', value: selectedLang });
        changeLanguage(selectedLang);
        alert(t('success'));
        fetchInitialData();
      } catch (e) {
        alert(t('error'));
      }
    };

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-yellow-400">{t('settings')}</h1>
        <Card className="p-6 space-y-6">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-yellow-400/60 uppercase tracking-widest">{t('exchange_rate')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input 
                label={`${t('exchange_rate')} (1 USD = ? CDF)`} 
                type="number" 
                value={rate} 
                onChange={(e: any) => setRate(e.target.value)} 
              />
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-yellow-400/10">
            <h3 className="text-sm font-bold text-yellow-400/60 uppercase tracking-widest">{t('language_select')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select 
                label={t('language_select')}
                options={[
                  { value: 'fr', label: 'Français (Défaut)' },
                  { value: 'en', label: 'English' },
                  { value: 'ln', label: 'Lingala' },
                  { value: 'sw', label: 'Swahili' }
                ]}
                value={selectedLang}
                onChange={(e: any) => setSelectedLang(e.target.value)}
              />
            </div>
          </div>
          
          <div className="pt-6 border-t border-yellow-400/10">
            <Button onClick={save} className="w-full">{t('save')}</Button>
          </div>
        </Card>

        <Card className="p-6 border-blue-400/20 bg-blue-400/5">
          <div className="flex items-start gap-3">
            <AlertCircle className="text-blue-400 shrink-0" />
            <div className="space-y-2">
              <h3 className="text-blue-400 font-bold">{t('offline_mode')}</h3>
              <p className="text-blue-400/70 text-xs">
                {t('offline_desc')}
              </p>
            </div>
          </div>
        </Card>
      </div>
    );
  };

  const NotificationsList = () => (
    <div className="absolute right-0 top-12 w-80 bg-zinc-950 border border-yellow-400/20 rounded-2xl shadow-2xl z-[100] overflow-hidden">
      <div className="p-4 border-b border-yellow-400/10 flex justify-between items-center bg-yellow-400/5">
        <h3 className="font-bold text-yellow-400 uppercase tracking-widest text-xs">Notifications</h3>
        <button 
          onClick={() => setShowNotifications(false)}
          className="text-yellow-400/40 hover:text-yellow-400 transition-colors"
        >
          <X size={16} />
        </button>
      </div>
      <div className="max-h-96 overflow-y-auto custom-scrollbar">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-yellow-400/20 text-xs font-bold uppercase tracking-widest">
            Aucune notification
          </div>
        ) : (
          notifications.map(n => (
            <div 
              key={n.id} 
              className={cn(
                "p-4 border-b border-yellow-400/5 hover:bg-yellow-400/5 transition-colors cursor-pointer",
                !n.is_read && "bg-yellow-400/[0.02]"
              )}
              onClick={() => markNotificationAsRead(n.id)}
            >
              <div className="flex justify-between items-start mb-1">
                <div className={cn(
                  "font-bold text-xs uppercase tracking-tight",
                  n.type === 'delayed_parcel' ? "text-red-500" : "text-yellow-400"
                )}>
                  {n.title}
                </div>
                {!n.is_read && <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full shadow-[0_0_8px_rgba(250,204,21,0.6)]" />}
              </div>
              <p className="text-[10px] text-yellow-400/60 leading-relaxed mb-2">{n.content}</p>
              <div className="text-[8px] text-yellow-400/30 font-bold uppercase tracking-widest">
                {format(new Date(n.created_at), 'HH:mm - dd/MM')}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const menuItems = [
    { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard, roles: ['concepteur', 'assistant_concepteur', 'administrateur', 'sous_administrateur', 'superviseur', 'agent'] },
    { id: 'facturation', label: t('facturation'), icon: Plus, roles: ['administrateur', 'sous_administrateur', 'superviseur', 'agent'], perm: 'can_facturer' },
    { id: 'depot', label: t('depot'), icon: Package, roles: ['administrateur', 'sous_administrateur', 'superviseur', 'agent'], filter: 'depot', perm: 'can_facturer' },
    { id: 'embarquement', label: t('embarquement'), icon: Truck, roles: ['administrateur', 'sous_administrateur', 'superviseur', 'agent'], filter: 'embarque', perm: 'can_embarquer' },
    { id: 'suivi', label: t('suivi'), icon: MapPin, roles: ['administrateur', 'sous_administrateur', 'superviseur', 'agent'], filter: 'suivi', perm: 'can_suivre' },
    { id: 'livrable', label: t('livrable'), icon: Layers, roles: ['administrateur', 'sous_administrateur', 'superviseur', 'agent'], filter: 'livrable', perm: 'can_livrer' },
    { id: 'retrait', label: t('retrait'), icon: CheckCircle, roles: ['administrateur', 'sous_administrateur', 'superviseur', 'agent'], filter: 'retire', perm: 'can_retirer' },
    { id: 'chat', label: t('chat'), icon: MessageSquare, roles: ['concepteur', 'assistant_concepteur', 'administrateur', 'sous_administrateur', 'superviseur', 'agent'] },
    { id: 'history', label: t('history'), icon: History, roles: ['concepteur', 'assistant_concepteur', 'administrateur', 'sous_administrateur', 'superviseur', 'agent'] },
    { id: 'settings', label: t('settings'), icon: Settings, roles: ['concepteur', 'assistant_concepteur'] },
    { id: 'rapport', label: t('rapport'), icon: FileText, roles: ['concepteur', 'assistant_concepteur', 'administrateur', 'sous_administrateur', 'superviseur'] },
    { id: 'finances', label: t('finances'), icon: Wallet, roles: ['concepteur', 'assistant_concepteur', 'administrateur', 'sous_administrateur', 'superviseur'] },
    { id: 'tickets', label: t('tickets'), icon: Ticket, roles: ['concepteur', 'assistant_concepteur', 'administrateur', 'sous_administrateur', 'superviseur', 'agent'], condition: (c: any) => c?.category === 'transport' || c?.category === 'events' },
    { id: 'admin', label: t('admin'), icon: ShieldCheck, roles: ['concepteur', 'assistant_concepteur', 'administrateur'] },
  ];

  const company = companies.find(c => c.id === user?.company_id);

  const filteredMenu = menuItems.filter(item => {
    const hasRole = item.roles.includes(user?.role || '');
    if (!hasRole) return false;
    if (item.condition && !item.condition(company)) return false;
    if (['agent', 'sous_administrateur', 'superviseur'].includes(user?.role || '') && item.perm) {
      return (user.permissions as any)[item.perm];
    }
    return true;
  });

  const TicketsView = () => {
    const [newTicket, setNewTicket] = useState({
      passenger_name: '',
      passenger_contact: '',
      event_name: '',
      departure_city: CITIES[0].name,
      destination_city: CITIES[0].name,
      departure_time: '',
      price: '',
      currency: 'USD',
      type: company?.category === 'events' ? 'event' : 'passenger',
      is_special: false,
      seat_number: ''
    });

    const createTicket = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      try {
        await api.post('/api/tickets', newTicket);
        alert(t('success'));
        fetchInitialData();
        setNewTicket({
          passenger_name: '',
          passenger_contact: '',
          event_name: '',
          departure_city: CITIES[0].name,
          destination_city: CITIES[0].name,
          departure_time: '',
          price: '',
          currency: 'USD',
          type: company?.category === 'events' ? 'event' : 'passenger',
          is_special: false,
          seat_number: ''
        });
      } catch (e) {
        alert(t('error'));
      } finally {
        setLoading(false);
      }
    };

    const [showScanner, setShowScanner] = useState(false);
    const [scanResult, setScanResult] = useState<any>(null);

    useEffect(() => {
      const checkArrivals = async () => {
        if (!navigator.geolocation || !isOnline) return;
        
        navigator.geolocation.getCurrentPosition(async (position) => {
          const boarded = tickets.filter(t => t.status === 'boarded');
          for (const ticket of boarded) {
            const destCity = CITIES.find(c => c.name === ticket.destination_city);
            if (destCity) {
              const dist = getDistance(position.coords.latitude, position.coords.longitude, destCity.lat, destCity.lng);
              if (dist < 5) {
                try {
                  await api.patch(`/api/tickets/${ticket.id}/status`, { status: 'used', scanned_at: new Date().toISOString() });
                  fetchInitialData();
                } catch (e) {
                  console.error('Auto arrival update failed', e);
                }
              }
            }
          }
        }, (err) => console.warn('Geolocation error during auto-check', err), { timeout: 10000 });
      };

      const interval = setInterval(checkArrivals, 60000);
      checkArrivals();
      return () => clearInterval(interval);
    }, [tickets, isOnline]);

    const handleScan = async (code: string) => {
      const ticket = tickets.find(t => t.code === code);
      if (!ticket) {
        setScanResult({ status: 'error', message: t('ticket_invalid') });
        return;
      }

      if (ticket.status === 'used') {
        setScanResult({ status: 'error', message: t('ticket_used') });
        return;
      }

      // Geolocation check
      let isAtDestination = false;
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
        });
        const destCity = CITIES.find(c => c.name === ticket.destination_city);
        if (destCity) {
          const dist = getDistance(position.coords.latitude, position.coords.longitude, destCity.lat, destCity.lng);
          if (dist < 5) { // Within 5km
            isAtDestination = true;
          }
        }
      } catch (e) {
        console.warn('Geolocation failed during scan', e);
      }

      if (isAtDestination && ticket.status === 'valid') {
        setScanResult({ status: 'error', message: "Impossible d'embarquer : vous êtes déjà à destination." });
        return;
      }

      const newStatus = (ticket.status === 'valid' && !isAtDestination) ? 'boarded' : 'used';
      const scannedAt = new Date().toISOString();

      // Allow scanning already boarded tickets for verification without error
      if (ticket.status === 'boarded' && newStatus === 'used') {
        // This is the second scan (during trip)
      }

      if (isOnline) {
        try {
          await api.patch(`/api/tickets/${ticket.id}/status`, { status: newStatus, scanned_at: scannedAt });
          fetchInitialData();
          setScanResult({ status: 'success', message: t('ticket_valid'), ticket });
        } catch (e) {
          alert(t('error'));
        }
      } else {
        setOfflineQueue(prev => [...prev, { 
          type: 'ticket_scan', 
          id: ticket.id, 
          status: newStatus, 
          scanned_at: scannedAt,
          timestamp: Date.now() 
        }]);
        // Update local state for immediate feedback
        setTickets(prev => prev.map(t => t.id === ticket.id ? { ...t, status: newStatus, scanned_at: scannedAt } : t));
        setScanResult({ status: 'success', message: t('ticket_valid') + ' (Offline)', ticket });
      }
    };

    const shareWhatsApp = (ticket: any) => {
      const msg = `GSK TRANSPORT: Billet ${ticket.code} pour ${ticket.destination_city}. Passager: ${ticket.passenger_name}. Départ: ${new Date(ticket.departure_time).toLocaleString()}.`;
      const url = `https://wa.me/${ticket.passenger_contact.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank');
    };

    const boardedTickets = useMemo(() => tickets.filter(t => t.status === 'boarded' || t.status === 'used'), [tickets]);

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-yellow-400 tracking-tighter">{t('tickets')}</h1>
          <div className="flex gap-2">
            {!isOnline && (
              <div className="flex items-center gap-2 px-3 py-1 bg-yellow-400/10 border border-yellow-400/20 rounded-full text-[10px] font-bold text-yellow-400 uppercase">
                <AlertCircle size={12} /> {t('offline_sync')} ({offlineQueue.length})
              </div>
            )}
            <Button variant="secondary" onClick={() => setShowScanner(true)}>
              <Scan size={16} className="mr-2" /> {t('scan_ticket')}
            </Button>
          </div>
        </div>
        
        <Card className="p-6">
          <form onSubmit={createTicket} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Input label={t('passenger_name')} value={newTicket.passenger_name} onChange={(e: any) => setNewTicket({...newTicket, passenger_name: e.target.value})} required />
                <Input label={t('contact')} value={newTicket.passenger_contact} onChange={(e: any) => setNewTicket({...newTicket, passenger_contact: e.target.value})} required />
                
                {company?.category === 'events' ? (
                  <Input label={t('event_name')} value={newTicket.event_name} onChange={(e: any) => setNewTicket({...newTicket, event_name: e.target.value})} required />
                ) : (
                  <>
                    <Select label={t('departure_city')} options={CITIES.map(c => c.name)} value={newTicket.departure_city} onChange={(e: any) => setNewTicket({...newTicket, departure_city: e.target.value})} required />
                    <Select label={t('destination_city')} options={CITIES.map(c => c.name)} value={newTicket.destination_city} onChange={(e: any) => setNewTicket({...newTicket, destination_city: e.target.value})} required />
                  </>
                )}
              
              <Input label={t('departure_time')} type="datetime-local" value={newTicket.departure_time} onChange={(e: any) => setNewTicket({...newTicket, departure_time: e.target.value})} required />
              <div className="flex gap-2">
                <Input label={t('price')} type="number" value={newTicket.price} onChange={(e: any) => setNewTicket({...newTicket, price: e.target.value})} required />
                <Select label="Devise" options={['USD', 'CDF']} value={newTicket.currency} onChange={(e: any) => setNewTicket({...newTicket, currency: e.target.value})} />
              </div>
              {user?.role === 'concepteur' && (
                <div className="flex items-center gap-4 p-3 bg-yellow-400/5 border border-yellow-400/10 rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={newTicket.is_special} 
                      onChange={(e) => setNewTicket({...newTicket, is_special: e.target.checked})}
                      className="w-4 h-4 rounded border-yellow-400/20 bg-black text-yellow-400 focus:ring-yellow-400/50"
                    />
                    <span className="text-xs font-bold text-yellow-400 uppercase tracking-widest">Billet Spécial (Hors Compta)</span>
                  </label>
                  <div className="flex-1">
                    <Input 
                      label="N° Siège" 
                      placeholder="Ex: 12A" 
                      value={newTicket.seat_number} 
                      onChange={(e: any) => setNewTicket({...newTicket, seat_number: e.target.value})} 
                    />
                  </div>
                </div>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={loading}>{t('confirm')}</Button>
          </form>
        </Card>

        {boardedTickets.length > 0 && (
          <Card className="p-6 border-yellow-400/10 bg-yellow-400/5">
            <div className="flex items-center gap-3 mb-4">
              <Users className="text-yellow-400" size={20} />
              <h2 className="text-lg font-bold text-yellow-400 uppercase tracking-widest">{t('boarding_manifest')}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-yellow-400/10 text-yellow-400/40 uppercase tracking-widest">
                    <th className="py-3 px-4">{t('passenger_name')}</th>
                    <th className="py-3 px-4">{t('destination_city')}</th>
                    <th className="py-3 px-4">Siège</th>
                    <th className="py-3 px-4">{t('status')}</th>
                    <th className="py-3 px-4">Scan</th>
                  </tr>
                </thead>
                <tbody className="text-yellow-400/80">
                  {boardedTickets.map(t => (
                    <tr key={t.id} className="border-b border-yellow-400/5 hover:bg-yellow-400/5 transition-colors">
                      <td className="py-3 px-4 font-bold">
                        {t.passenger_name}
                        {t.is_special === 1 && <span className="ml-2 text-[8px] bg-yellow-400 text-black px-1 rounded">SPÉCIAL</span>}
                      </td>
                      <td className="py-3 px-4">{t.destination_city}</td>
                      <td className="py-3 px-4 font-mono text-yellow-400">{t.seat_number || '-'}</td>
                      <td className="py-3 px-4">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[8px] font-bold uppercase",
                          t.status === 'boarded' ? "bg-blue-400/10 text-blue-400" : "bg-emerald-400/10 text-emerald-400"
                        )}>
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[10px] opacity-50">{t.scanned_at ? new Date(t.scanned_at).toLocaleString() : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tickets.map(ticket => (
            <Card key={ticket.id} className="p-4 relative overflow-hidden">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <div className="text-[10px] font-bold text-yellow-400/40 uppercase tracking-widest">{ticket.code}</div>
                  <div className="text-lg font-bold text-yellow-400">{ticket.passenger_name}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => shareWhatsApp(ticket)} className="p-2 hover:bg-yellow-400/10 rounded-lg text-emerald-400 transition-colors">
                    <Share2 size={16} />
                  </button>
                  {company?.logo_url && (
                    <img src={company.logo_url} alt="Logo" className="h-8 w-auto object-contain" referrerPolicy="no-referrer" />
                  )}
                </div>
              </div>
              
              <div className="space-y-2 text-xs text-yellow-400/80">
                {ticket.type === 'event' ? (
                  <div className="flex justify-between"><span>{t('event')}</span><span className="font-bold">{ticket.event_name}</span></div>
                ) : (
                  <>
                    <div className="flex justify-between"><span>{t('departure_city')}</span><span className="font-bold">{ticket.departure_city}</span></div>
                    <div className="flex justify-between"><span>{t('destination_city')}</span><span className="font-bold">{ticket.destination_city}</span></div>
                  </>
                )}
                <div className="flex justify-between"><span>{t('departure_time')}</span><span className="font-bold">{new Date(ticket.departure_time).toLocaleString()}</span></div>
                <div className="flex justify-between"><span>{t('price')}</span><span className="font-bold text-yellow-400">{ticket.price} {ticket.currency}</span></div>
                <div className="flex justify-between">
                  <span>{t('status')}</span>
                  <span className={cn(
                    "font-bold uppercase",
                    ticket.status === 'valid' ? "text-blue-400" : 
                    ticket.status === 'boarded' ? "text-yellow-400" : "text-emerald-400"
                  )}>{ticket.status}</span>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-yellow-400/10 flex justify-center">
                <div className="bg-white p-2 rounded">
                  <div className="w-24 h-24 bg-black flex items-center justify-center text-[8px] text-white text-center p-2">
                    QR CODE<br/>{ticket.code}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {showScanner && (
          <ScannerModal 
            onScan={(code) => {
              handleScan(code);
              setShowScanner(false);
            }} 
            onClose={() => setShowScanner(false)} 
          />
        )}

        <AnimatePresence>
          {scanResult && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              onClick={() => setScanResult(null)}
            >
              <Card className={cn(
                "w-full max-w-sm p-8 text-center space-y-6 border-2",
                scanResult.status === 'success' ? "border-emerald-500 bg-emerald-500/5" : "border-red-500 bg-red-500/5"
              )}>
                <div className="flex justify-center">
                  {scanResult.status === 'success' ? (
                    <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center text-black">
                      <Check size={40} strokeWidth={3} />
                    </div>
                  ) : (
                    <div className="w-20 h-20 bg-red-500 rounded-full flex items-center justify-center text-white">
                      <X size={40} strokeWidth={3} />
                    </div>
                  )}
                </div>
                <div>
                  <h2 className={cn(
                    "text-2xl font-black uppercase tracking-tighter mb-2",
                    scanResult.status === 'success' ? "text-emerald-500" : "text-red-500"
                  )}>
                    {scanResult.message}
                  </h2>
                  {scanResult.ticket && (
                    <div className="text-yellow-400 font-bold text-lg">
                      {scanResult.ticket.passenger_name}
                    </div>
                  )}
                </div>
                <Button className="w-full" onClick={() => setScanResult(null)}>{t('confirm')}</Button>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-black flex overflow-hidden">
      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-zinc-950 border-r border-yellow-400/10 transition-transform lg:translate-x-0 lg:static",
        !isSidebarOpen && "-translate-x-full"
      )}>
        <div className="h-full flex flex-col">
          <div className="p-8 flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-400 rounded-xl flex items-center justify-center text-black shadow-[0_0_20px_rgba(250,204,21,0.2)]">
              <Truck size={22} />
            </div>
            <span className="font-black text-2xl tracking-tighter text-yellow-400">GSK</span>
          </div>

          <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
            {filteredMenu.map(item => (
              <button
                key={item.id}
                onClick={() => {
                  setView(item.id);
                  if (window.innerWidth < 1024) setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  view === item.id 
                    ? "bg-yellow-400 text-black shadow-[0_0_15px_rgba(250,204,21,0.2)]" 
                    : "text-yellow-400/50 hover:bg-yellow-400/5 hover:text-yellow-400"
                )}
              >
                <item.icon size={18} />
                {item.label}
              </button>
            ))}
          </nav>

          <div className="p-6 border-t border-yellow-400/10">
            <div className="flex items-center gap-3 mb-6 px-2">
              <div className="w-12 h-12 bg-yellow-400/10 border border-yellow-400/20 rounded-full flex items-center justify-center text-yellow-400 font-black text-xl">
                {user?.full_name?.[0]}
              </div>
              <div className="overflow-hidden">
                <div className="text-sm font-black text-yellow-400 truncate">{user?.full_name}</div>
                <div className="text-[10px] font-bold text-yellow-400/40 uppercase tracking-widest">{user?.role}</div>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors"
            >
              <LogOut size={18} />
              {t('logout')}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content - Full Screen with 2mm margin */}
      <main className="flex-1 flex flex-col min-w-0 p-[2mm]">
        <div className="flex-1 bg-zinc-950 rounded-lg border border-yellow-400/10 flex flex-col overflow-hidden relative">
          <header className="h-16 border-b border-yellow-400/10 flex items-center justify-between px-6 shrink-0 gap-4">
            <div className="flex items-center gap-4 flex-1">
              <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="lg:hidden p-2 text-yellow-400">
                {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
              <div className="relative flex-1 max-w-xl">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-yellow-400/40" size={18} />
                <input 
                  className="w-full pl-10 pr-4 py-2 bg-zinc-900/50 border border-yellow-400/10 rounded-xl outline-none focus:ring-2 ring-yellow-400 text-yellow-400 text-sm transition-all" 
                  placeholder={t('global_search_placeholder')}
                  value={globalSearch}
                  onChange={e => {
                    setGlobalSearch(e.target.value);
                    if (e.target.value.trim()) setView('search_results');
                    else if (view === 'search_results') setView('dashboard');
                  }}
                />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 text-yellow-400 hover:bg-yellow-400/10 rounded-xl transition-all relative group"
                >
                  <Bell size={20} className="group-hover:scale-110 transition-transform" />
                  {notifications.filter(n => !n.is_read).length > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-600 text-white text-[8px] font-black flex items-center justify-center rounded-full border-2 border-zinc-950 animate-pulse">
                      {notifications.filter(n => !n.is_read).length}
                    </span>
                  )}
                </button>
                <AnimatePresence>
                  {showNotifications && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    >
                      <NotificationsList />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {(user?.role !== 'agent' || user?.permissions?.can_depenser) && (
                <Button size="sm" onClick={() => setShowQuickExpense(true)} className="bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500 hover:text-white">
                  <Wallet size={16} className="mr-2" /> Noter Dépense
                </Button>
              )}
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-yellow-400/40">
                Terminal: <span className="text-yellow-400">GSK Express Hub</span>
              </div>
            </div>
          </header>

          <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.02 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="h-full"
              >
                {view === 'search_results' && <SearchResultsView />}
                {view === 'dashboard' && <DashboardView />}
                {view === 'facturation' && <FacturationView />}
                {view === 'chat' && <ChatView />}
                {view === 'history' && <HistoryView />}
                {view === 'rapport' && <ReportView />}
                {['depot', 'embarquement', 'suivi', 'livrable', 'retrait'].includes(view) && (
                  <ParcelListView filterStatus={menuItems.find(m => m.id === view)?.filter} />
                )}
                {view === 'finances' && <FinanceView />}
                {view === 'admin' && <AdminView />}
        {view === 'tickets' && <TicketsView />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {showQuickExpense && <QuickExpenseModal onClose={() => setShowQuickExpense(false)} />}

        {showCamera && (
          <CameraModal 
            onClose={() => setShowCamera(null)} 
            onCapture={async (img) => {
              if (showCamera.status === 'chat') {
                setChatPhoto(img);
                return;
              }
              const updateData: any = { status: showCamera.status };
              if (showCamera.field) {
                updateData[showCamera.field] = img;
              } else {
                updateData.photo_url = img;
              }
              await api.patch(`/api/parcels/${showCamera.id}/status`, updateData);
              fetchInitialData();
            }} 
          />
        )}
        {showCollection && <CollectionModal onClose={() => setShowCollection(false)} />}
        {selectedParcelHistory && <StatusHistoryModal />}

        {/* Toasts */}
        <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-3 pointer-events-none">
          <AnimatePresence>
            {toasts.map(toast => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, x: 50, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 20, scale: 0.9 }}
                className="pointer-events-auto"
              >
                <Card className={cn(
                  "p-4 min-w-[300px] max-w-sm border-l-4 shadow-2xl",
                  toast.type === 'delayed_parcel' ? "border-l-red-500" : "border-l-yellow-400"
                )}>
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-1">
                      <div className="font-black text-xs uppercase tracking-widest text-yellow-400">{toast.title}</div>
                      <p className="text-[10px] text-yellow-400/70 leading-relaxed font-bold">{toast.content}</p>
                    </div>
                    <button 
                      onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                      className="text-yellow-400/20 hover:text-yellow-400 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
