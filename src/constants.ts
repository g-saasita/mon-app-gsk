export const CURRENCIES = [
  { code: 'USD', name: 'Dollar Américain', symbol: '$' },
  { code: 'CDF', name: 'Franc Congolais', symbol: 'FC' },
  { code: 'UGX', name: 'Shilling Ougandais', symbol: 'UGX' },
  { code: 'TZS', name: 'Shilling Tanzanien', symbol: 'TZS' },
  { code: 'KES', name: 'Shilling Kenyan', symbol: 'KES' },
  { code: 'BIF', name: 'Franc Burundais', symbol: 'FBu' },
  { code: 'RWF', name: 'Franc Rwandais', symbol: 'RF' },
];

export const PARCEL_STATUSES = [
  { id: 'depot', label: 'Dépôt', description: 'En attente au départ' },
  { id: 'embarque', label: 'Embarqué', description: 'En cours de transport' },
  { id: 'suivi', label: 'Suivi', description: 'Escale / Re-embarqué' },
  { id: 'livrable', label: 'Livrable', description: 'Arrivé au dépôt destination' },
  { id: 'retire', label: 'Retiré', description: 'Livré au destinataire' },
];

export const PAYMENT_METHODS = [
  'Cash',
  'Visa',
  'Airtel Money (Tous pays)',
  'Orange Money',
  'M-Pesa (Tous pays)',
  'Mobile Money',
  'MoneyGram'
];

export const CITIES = [
  { name: 'Kinshasa', lat: -4.4419, lng: 15.2663 },
  { name: 'Goma', lat: -1.6796, lng: 29.2285 },
  { name: 'Bukavu', lat: -2.5089, lng: 28.8608 },
  { name: 'Lubumbashi', lat: -11.6609, lng: 27.4794 },
  { name: 'Kampala', lat: 0.3476, lng: 32.5825 },
  { name: 'Dar es Salaam', lat: -6.7924, lng: 39.2083 },
  { name: 'Nairobi', lat: -1.2921, lng: 36.8219 },
  { name: 'Bujumbura', lat: -3.3822, lng: 29.3644 },
  { name: 'Kigali', lat: -1.9441, lng: 30.0619 },
  { name: 'Dubai', lat: 25.2048, lng: 55.2708 },
  { name: 'Guangzhou', lat: 23.1291, lng: 113.2644 },
  { name: 'Paris', lat: 48.8566, lng: 2.3522 },
  { name: 'Brussels', lat: 50.8503, lng: 4.3517 },
  { name: 'Istanbul', lat: 41.0082, lng: 28.9784 },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
  { name: 'Johannesburg', lat: -26.2041, lng: 28.0473 },
  { name: 'Lagos', lat: 6.5244, lng: 3.3792 },
  { name: 'Casablanca', lat: 33.5731, lng: -7.5898 },
  { name: 'New York', lat: 40.7128, lng: -74.0060 },
  { name: 'London', lat: 51.5074, lng: -0.1278 },
  { name: 'Tokyo', lat: 35.6762, lng: 139.6503 },
  { name: 'Shanghai', lat: 31.2304, lng: 121.4737 },
  { name: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { name: 'Hong Kong', lat: 22.3193, lng: 114.1694 },
  { name: 'Bangkok', lat: 13.7563, lng: 100.5018 },
  { name: 'Seoul', lat: 37.5665, lng: 126.9780 },
  { name: 'Cairo', lat: 30.0444, lng: 31.2357 }
];
