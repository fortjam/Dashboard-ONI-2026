export interface SeedDepartement {
  code: string;
  label: string;
  livraisonLabel: string;
  category: 'national' | 'diaspora' | 'other';
  colorDonut: string;
  colorTreemap: string;
  sortOrder: number;
}

export interface SeedCommune {
  departementCode: string;
  name: string;
  femmeCount: number;
  hommeCount: number;
  totalLivres: number;
  latitude: number;
  longitude: number;
}

export interface SeedBureau {
  code: string;
  name: string;
  departementCode: string;
  communeName: string;
  address: string;
  status: 'active' | 'maintenance' | 'high_load';
  stationsCount: number;
  dailyCapacity: number;
  todayInscriptions: number;
  todayDeliveries: number;
  latitude: number;
  longitude: number;
}

export interface SeedAgeSexDemographic {
  ageGroup: string;
  femmeInscrits: number;
  hommeInscrits: number;
  femmeLivres: number;
  hommeLivres: number;
  sortOrder: number;
}

export const SEED_DEPARTEMENTS: SeedDepartement[] = [
  { code: '(Blank)', label: '(Blank)', livraisonLabel: '(Blank)', category: 'other', colorDonut: '#94A3B8', colorTreemap: '#94A3B8', sortOrder: 1 },
  { code: 'AMERIQUE', label: 'AMERIQUE', livraisonLabel: 'AMERIQUE', category: 'diaspora', colorDonut: '#F59E0B', colorTreemap: '#F97316', sortOrder: 2 },
  { code: 'ARTIBONITE', label: 'ARTIBONITE', livraisonLabel: 'ARTIBONITE', category: 'national', colorDonut: '#004B57', colorTreemap: '#00B8D9', sortOrder: 3 },
  { code: 'ASIE', label: 'ASIE', livraisonLabel: 'ASIE', category: 'diaspora', colorDonut: '#64748B', colorTreemap: '#38BDF8', sortOrder: 4 },
  { code: 'CARAIBES', label: 'CARAIBES', livraisonLabel: 'CARAIBES', category: 'diaspora', colorDonut: '#EAB308', colorTreemap: '#FACC15', sortOrder: 5 },
  { code: 'CENTRE', label: 'CENTRE', livraisonLabel: 'CENTRE', category: 'national', colorDonut: '#4B4B4B', colorTreemap: '#F5A6A6', sortOrder: 6 },
  { code: 'EUROPE', label: 'EUROPE', livraisonLabel: 'EUROPE', category: 'diaspora', colorDonut: '#3B82F6', colorTreemap: '#60A5FA', sortOrder: 7 },
  { code: 'GRAND ANSE', label: 'GRAND ANSE', livraisonLabel: 'GRANDE-ANSE', category: 'national', colorDonut: '#FB923C', colorTreemap: '#E5E54D', sortOrder: 8 },
  { code: 'NIPPES', label: 'NIPPES', livraisonLabel: 'NIPPES', category: 'national', colorDonut: '#1F5E66', colorTreemap: '#6E7BF2', sortOrder: 9 },
  { code: 'NORD', label: 'NORD', livraisonLabel: 'NORD', category: 'national', colorDonut: '#C8A812', colorTreemap: '#52B755', sortOrder: 10 },
  { code: 'NORD EST', label: 'NORD EST', livraisonLabel: 'NORD-EST', category: 'national', colorDonut: '#38A3B8', colorTreemap: '#D04FD8', sortOrder: 11 },
  { code: 'NORD OUEST', label: 'NORD OUEST', livraisonLabel: 'NORD-OUEST', category: 'national', colorDonut: '#A5D8DD', colorTreemap: '#72F1CE', sortOrder: 12 },
  { code: 'OUEST', label: 'OUEST', livraisonLabel: 'OUEST', category: 'national', colorDonut: '#F37321', colorTreemap: '#E5C11A', sortOrder: 13 },
  { code: 'SUD', label: 'SUD', livraisonLabel: 'SUD', category: 'national', colorDonut: '#D62828', colorTreemap: '#A6A6A6', sortOrder: 14 },
  { code: 'SUD EST', label: 'SUD EST', livraisonLabel: 'SUD-EST', category: 'national', colorDonut: '#557A1A', colorTreemap: '#8FD14F', sortOrder: 15 },
];

// Totals match Screenshot 2 & 3 exactly:
// Femme: 3,476,451 | Homme: 3,266,163 | Total: 6,742,614 | Livrés: 6,052,557 (89.77%)
export const SEED_COMMUNES: SeedCommune[] = [
  // OUEST (Femme: 1,328,450 | Homme: 1,221,550 | Total: 2,550,000)
  { departementCode: 'OUEST', name: 'PETION-VILLE', femmeCount: 196500, hommeCount: 185200, totalLivres: 351200, latitude: 18.5125, longitude: -72.2853 },
  { departementCode: 'OUEST', name: 'PORT-AU-PRINCE', femmeCount: 189400, hommeCount: 170600, totalLivres: 334100, latitude: 18.5392, longitude: -72.3350 },
  { departementCode: 'OUEST', name: 'CROIX-DES-BOUQUETS', femmeCount: 185000, hommeCount: 168500, totalLivres: 317200, latitude: 18.5768, longitude: -72.2263 },
  { departementCode: 'OUEST', name: 'CARREFOUR', femmeCount: 152800, hommeCount: 139200, totalLivres: 263500, latitude: 18.5411, longitude: -72.3992 },
  { departementCode: 'OUEST', name: 'DELMAS', femmeCount: 138400, hommeCount: 126600, totalLivres: 241800, latitude: 18.5447, longitude: -72.3028 },
  { departementCode: 'OUEST', name: 'TABARRE', femmeCount: 89200, hommeCount: 81800, totalLivres: 154600, latitude: 18.5844, longitude: -72.2683 },
  { departementCode: 'OUEST', name: 'LEOGANE', femmeCount: 72400, hommeCount: 65600, totalLivres: 124500, latitude: 18.5111, longitude: -72.6339 },
  { departementCode: 'OUEST', name: 'CITE SOLEIL', femmeCount: 41200, hommeCount: 38800, totalLivres: 69800, latitude: 18.5819, longitude: -72.3358 },
  { departementCode: 'OUEST', name: 'GRESSIER', femmeCount: 36500, hommeCount: 33500, totalLivres: 62900, latitude: 18.5403, longitude: -72.5269 },
  { departementCode: 'OUEST', name: 'ARCAHAIE', femmeCount: 34800, hommeCount: 32200, totalLivres: 60100, latitude: 18.7706, longitude: -72.5106 },
  { departementCode: 'OUEST', name: 'PETIT-GOAVE', femmeCount: 49100, hommeCount: 46900, totalLivres: 86200, latitude: 18.4314, longitude: -72.8669 },
  { departementCode: 'OUEST', name: 'CABARET', femmeCount: 27400, hommeCount: 25600, totalLivres: 47200, latitude: 18.7333, longitude: -72.4167 },
  { departementCode: 'OUEST', name: 'GANTHIER', femmeCount: 23800, hommeCount: 21200, totalLivres: 40100, latitude: 18.5333, longitude: -72.0667 },
  { departementCode: 'OUEST', name: 'GRAND-GOAVE', femmeCount: 18900, hommeCount: 17100, totalLivres: 32200, latitude: 18.4258, longitude: -72.7689 },
  { departementCode: 'OUEST', name: 'THOMAZEAU', femmeCount: 18400, hommeCount: 16600, totalLivres: 31400, latitude: 18.6500, longitude: -72.0833 },
  { departementCode: 'OUEST', name: 'KENSCOFF', femmeCount: 17200, hommeCount: 15800, totalLivres: 29500, latitude: 18.4478, longitude: -72.2842 },
  { departementCode: 'OUEST', name: 'ANSE-A-GALETS', femmeCount: 14500, hommeCount: 13500, totalLivres: 25100, latitude: 18.8333, longitude: -72.8667 },
  { departementCode: 'OUEST', name: 'CORNILLON', femmeCount: 12100, hommeCount: 11200, totalLivres: 20700, latitude: 18.6753, longitude: -71.9519 },
  { departementCode: 'OUEST', name: 'POINTE-A-RAQUETTE', femmeCount: 10850, hommeCount: 11650, totalLivres: 20100, latitude: 18.7867, longitude: -73.0631 },

  // ARTIBONITE (Femme: 421,584 | Homme: 374,045 | Total: 795,629)
  { departementCode: 'ARTIBONITE', name: 'GONAIVES', femmeCount: 107584, hommeCount: 89445, totalLivres: 177500, latitude: 19.4475, longitude: -72.6893 },
  { departementCode: 'ARTIBONITE', name: 'SAINT-MARC', femmeCount: 84200, hommeCount: 73800, totalLivres: 142400, latitude: 19.1082, longitude: -72.6938 },
  { departementCode: 'ARTIBONITE', name: 'GROS-MORNE', femmeCount: 33400, hommeCount: 30600, totalLivres: 57600, latitude: 19.6694, longitude: -72.6775 },
  { departementCode: 'ARTIBONITE', name: 'DESSALINES', femmeCount: 32600, hommeCount: 29400, totalLivres: 55800, latitude: 19.2617, longitude: -72.5161 },
  { departementCode: 'ARTIBONITE', name: 'SAINT-MICHEL-DE-L\'ATALAYE', femmeCount: 31800, hommeCount: 28200, totalLivres: 54000, latitude: 19.3708, longitude: -72.3333 },
  { departementCode: 'ARTIBONITE', name: 'VERRETTES', femmeCount: 28400, hommeCount: 25600, totalLivres: 48600, latitude: 19.0500, longitude: -72.4667 },
  { departementCode: 'ARTIBONITE', name: 'PETITE-RIVIERE-DE-L\'ARTIBONITE', femmeCount: 27900, hommeCount: 25100, totalLivres: 47700, latitude: 19.1269, longitude: -72.4822 },
  { departementCode: 'ARTIBONITE', name: 'MARMELADE', femmeCount: 22100, hommeCount: 20400, totalLivres: 38200, latitude: 19.5167, longitude: -72.3667 },
  { departementCode: 'ARTIBONITE', name: 'ANSE-ROUGE', femmeCount: 19500, hommeCount: 18000, totalLivres: 33700, latitude: 19.6333, longitude: -73.0500 },
  { departementCode: 'ARTIBONITE', name: 'ENNERY', femmeCount: 18400, hommeCount: 17600, totalLivres: 32400, latitude: 19.4833, longitude: -72.4833 },
  { departementCode: 'ARTIBONITE', name: 'TERRE-NEUVE', femmeCount: 15700, hommeCount: 15900, totalLivres: 28400, latitude: 19.6000, longitude: -72.7833 },

  // NORD (Femme: 315,200 | Homme: 294,800 | Total: 610,000)
  { departementCode: 'NORD', name: 'CAP-HAITIEN', femmeCount: 129500, hommeCount: 112500, totalLivres: 218000, latitude: 19.7578, longitude: -72.2042 },
  { departementCode: 'NORD', name: 'LIMBE', femmeCount: 29800, hommeCount: 28200, totalLivres: 52200, latitude: 19.7042, longitude: -72.4003 },
  { departementCode: 'NORD', name: 'PLAINE-DU-NORD', femmeCount: 24500, hommeCount: 23500, totalLivres: 43200, latitude: 19.6767, longitude: -72.2669 },
  { departementCode: 'NORD', name: 'ACUL-DU-NORD', femmeCount: 21400, hommeCount: 20600, totalLivres: 37800, latitude: 19.6789, longitude: -72.3186 },
  { departementCode: 'NORD', name: 'LIMONADE', femmeCount: 19800, hommeCount: 19200, totalLivres: 35100, latitude: 19.6694, longitude: -72.1233 },
  { departementCode: 'NORD', name: 'GRAND-RIVIERE-DU-NORD', femmeCount: 18600, hommeCount: 17900, totalLivres: 32800, latitude: 19.5764, longitude: -72.1656 },
  { departementCode: 'NORD', name: 'PLAISANCE', femmeCount: 17800, hommeCount: 17200, totalLivres: 31500, latitude: 19.5972, longitude: -72.4647 },
  { departementCode: 'NORD', name: 'SAINT-RAPHAEL', femmeCount: 16900, hommeCount: 16100, totalLivres: 29700, latitude: 19.4381, longitude: -72.1981 },
  { departementCode: 'NORD', name: 'BORGNE', femmeCount: 13400, hommeCount: 13100, totalLivres: 23800, latitude: 19.8453, longitude: -72.5231 },
  { departementCode: 'NORD', name: 'BAHON', femmeCount: 12100, hommeCount: 12400, totalLivres: 22000, latitude: 19.4744, longitude: -72.1144 },
  { departementCode: 'NORD', name: 'MILOT', femmeCount: 11400, hommeCount: 14100, totalLivres: 22900, latitude: 19.6083, longitude: -72.2125 },

  // CENTRE (Femme: 240,660 | Homme: 241,508 | Total: 482,168)
  { departementCode: 'CENTRE', name: 'HINCHE', femmeCount: 51200, hommeCount: 48800, totalLivres: 90100, latitude: 19.1447, longitude: -72.0086 },
  { departementCode: 'CENTRE', name: 'MIREBALAIS', femmeCount: 35400, hommeCount: 34600, totalLivres: 63000, latitude: 18.8333, longitude: -72.1053 },
  { departementCode: 'CENTRE', name: 'BELLADERE', femmeCount: 23500, hommeCount: 23800, totalLivres: 42500, latitude: 18.8672, longitude: -71.7564 },
  { departementCode: 'CENTRE', name: 'MAISSADE', femmeCount: 22800, hommeCount: 23200, totalLivres: 41400, latitude: 19.1700, longitude: -72.1333 },
  { departementCode: 'CENTRE', name: 'LASCAHOBAS', femmeCount: 22400, hommeCount: 22600, totalLivres: 40500, latitude: 18.8300, longitude: -71.9367 },
  { departementCode: 'CENTRE', name: 'THOMONDE', femmeCount: 18200, hommeCount: 18800, totalLivres: 33300, latitude: 19.0167, longitude: -71.9667 },
  { departementCode: 'CENTRE', name: 'BOUCAN-CARRE', femmeCount: 17600, hommeCount: 18400, totalLivres: 32400, latitude: 18.9667, longitude: -72.1833 },
  { departementCode: 'CENTRE', name: 'SAUT-D\'EAU', femmeCount: 16900, hommeCount: 17100, totalLivres: 30600, latitude: 18.8242, longitude: -72.2128 },
  { departementCode: 'CENTRE', name: 'CERCA-LA-SOURCE', femmeCount: 16400, hommeCount: 17200, totalLivres: 30200, latitude: 19.1667, longitude: -71.7833 },
  { departementCode: 'CENTRE', name: 'THOMASSIQUE', femmeCount: 16260, hommeCount: 17008, totalLivres: 29900, latitude: 19.0833, longitude: -71.8333 },

  // SUD (Femme: 208,400 | Homme: 201,600 | Total: 410,000)
  { departementCode: 'SUD', name: 'LES CAYES', femmeCount: 70200, hommeCount: 64800, totalLivres: 121500, latitude: 18.1933, longitude: -73.7460 },
  { departementCode: 'SUD', name: 'AQUIN', femmeCount: 26800, hommeCount: 26200, totalLivres: 47700, latitude: 18.2833, longitude: -73.4000 },
  { departementCode: 'SUD', name: 'TORBECK', femmeCount: 21500, hommeCount: 21500, totalLivres: 38700, latitude: 18.1667, longitude: -73.8167 },
  { departementCode: 'SUD', name: 'CAMP-PERRIN', femmeCount: 16400, hommeCount: 16100, totalLivres: 29200, latitude: 18.3289, longitude: -73.8617 },
  { departementCode: 'SUD', name: 'CAVAILLON', femmeCount: 16100, hommeCount: 15900, totalLivres: 28800, latitude: 18.3000, longitude: -73.6500 },
  { departementCode: 'SUD', name: 'PORT-SALUT', femmeCount: 15200, hommeCount: 14800, totalLivres: 27000, latitude: 18.0750, longitude: -73.9219 },
  { departementCode: 'SUD', name: 'SAINT-LOUIS-DU-SUD', femmeCount: 14800, hommeCount: 14700, totalLivres: 26500, latitude: 18.2611, longitude: -73.5472 },
  { departementCode: 'SUD', name: 'CHARDONNIERES', femmeCount: 13900, hommeCount: 14100, totalLivres: 25200, latitude: 18.2750, longitude: -74.1667 },
  { departementCode: 'SUD', name: 'LES ANGLAIS', femmeCount: 13500, hommeCount: 13500, totalLivres: 24300, latitude: 18.3056, longitude: -74.2222 },

  // NORD OUEST (Femme: 169,500 | Homme: 160,500 | Total: 330,000)
  { departementCode: 'NORD OUEST', name: 'PORT-DE-PAIX', femmeCount: 66800, hommeCount: 60200, totalLivres: 114300, latitude: 19.9389, longitude: -72.8300 },
  { departementCode: 'NORD OUEST', name: 'JEAN-RABEL', femmeCount: 25400, hommeCount: 24600, totalLivres: 45000, latitude: 19.8533, longitude: -73.1917 },
  { departementCode: 'NORD OUEST', name: 'SAINT-LOUIS-DU-NORD', femmeCount: 21800, hommeCount: 20200, totalLivres: 37800, latitude: 19.9328, longitude: -72.7219 },
  { departementCode: 'NORD OUEST', name: 'ANSE-A-FOLEUR', femmeCount: 13400, hommeCount: 13600, totalLivres: 24300, latitude: 19.8833, longitude: -72.6167 },
  { departementCode: 'NORD OUEST', name: 'BASSIN-BLEU', femmeCount: 12100, hommeCount: 11900, totalLivres: 21600, latitude: 19.7833, longitude: -72.8000 },
  { departementCode: 'NORD OUEST', name: 'BOMBARDOPOLIS', femmeCount: 10800, hommeCount: 10200, totalLivres: 18900, latitude: 19.6928, longitude: -73.3414 },
  { departementCode: 'NORD OUEST', name: 'BAIE-DE-HENNE', femmeCount: 9800, hommeCount: 10200, totalLivres: 18000, latitude: 19.6667, longitude: -73.2167 },
  { departementCode: 'NORD OUEST', name: 'MOLE-SAINT-NICOLAS', femmeCount: 9400, hommeCount: 9600, totalLivres: 17100, latitude: 19.8056, longitude: -73.3819 },

  // SUD EST (Femme: 153,800 | Homme: 146,200 | Total: 300,000)
  { departementCode: 'SUD EST', name: 'JACMEL', femmeCount: 62500, hommeCount: 57500, totalLivres: 108000, latitude: 18.2342, longitude: -72.5347 },
  { departementCode: 'SUD EST', name: 'BAINET', femmeCount: 20400, hommeCount: 19600, totalLivres: 36000, latitude: 18.1833, longitude: -72.7500 },
  { departementCode: 'SUD EST', name: 'MARIGOT', femmeCount: 19200, hommeCount: 18800, totalLivres: 34200, latitude: 18.2333, longitude: -72.3167 },
  { departementCode: 'SUD EST', name: 'BELLE-ANSE', femmeCount: 17400, hommeCount: 16600, totalLivres: 30600, latitude: 18.2389, longitude: -72.0667 },
  { departementCode: 'SUD EST', name: 'ANSE-A-PITRES', femmeCount: 12800, hommeCount: 12200, totalLivres: 22500, latitude: 18.0500, longitude: -71.7500 },
  { departementCode: 'SUD EST', name: 'CAYES-JACMEL', femmeCount: 11200, hommeCount: 10800, totalLivres: 19800, latitude: 18.2333, longitude: -72.3833 },
  { departementCode: 'SUD EST', name: 'THIOTTE', femmeCount: 10300, hommeCount: 10700, totalLivres: 18900, latitude: 18.2439, longitude: -71.8414 },

  // NORD EST (Femme: 134,100 | Homme: 125,900 | Total: 260,000)
  { departementCode: 'NORD EST', name: 'OUANAMINTHE', femmeCount: 56400, hommeCount: 51600, totalLivres: 97200, latitude: 19.5481, longitude: -71.7239 },
  { departementCode: 'NORD EST', name: 'TROU-DU-NORD', femmeCount: 26200, hommeCount: 24800, totalLivres: 45900, latitude: 19.6167, longitude: -72.0167 },
  { departementCode: 'NORD EST', name: 'FORT-LIBERTE', femmeCount: 20500, hommeCount: 19500, totalLivres: 36000, latitude: 19.6667, longitude: -71.8333 },
  { departementCode: 'NORD EST', name: 'TERRIER-ROUGE', femmeCount: 11800, hommeCount: 11200, totalLivres: 20700, latitude: 19.6333, longitude: -71.9500 },
  { departementCode: 'NORD EST', name: 'CARACOL', femmeCount: 10200, hommeCount: 9800, totalLivres: 18000, latitude: 19.6833, longitude: -72.0167 },
  { departementCode: 'NORD EST', name: 'FERRIER', femmeCount: 9000, hommeCount: 9000, totalLivres: 16200, latitude: 19.6167, longitude: -71.7833 },

  // GRAND ANSE (Femme: 123,400 | Homme: 116,600 | Total: 240,000)
  { departementCode: 'GRAND ANSE', name: 'JEREMIE', femmeCount: 41200, hommeCount: 38800, totalLivres: 72000, latitude: 18.6500, longitude: -74.1167 },
  { departementCode: 'GRAND ANSE', name: 'ANSE-D\'HAINAULT', femmeCount: 19200, hommeCount: 17800, totalLivres: 33300, latitude: 18.4833, longitude: -74.4500 },
  { departementCode: 'GRAND ANSE', name: 'DAME-MARIE', femmeCount: 18400, hommeCount: 17600, totalLivres: 32400, latitude: 18.5667, longitude: -74.4167 },
  { departementCode: 'GRAND ANSE', name: 'CORAIL', femmeCount: 13200, hommeCount: 12800, totalLivres: 23400, latitude: 18.5667, longitude: -73.8833 },
  { departementCode: 'GRAND ANSE', name: 'BEAUMONT', femmeCount: 11400, hommeCount: 10600, totalLivres: 19800, latitude: 18.4833, longitude: -73.9500 },
  { departementCode: 'GRAND ANSE', name: 'ABRICOTS', femmeCount: 10400, hommeCount: 9600, totalLivres: 18000, latitude: 18.6500, longitude: -74.3000 },
  { departementCode: 'GRAND ANSE', name: 'BONBON', femmeCount: 9600, hommeCount: 9400, totalLivres: 17100, latitude: 18.6667, longitude: -74.2500 },

  // NIPPES (Femme: 82,100 | Homme: 77,900 | Total: 160,000)
  { departementCode: 'NIPPES', name: 'MIRAGOANE', femmeCount: 25800, hommeCount: 24200, totalLivres: 45000, latitude: 18.4422, longitude: -73.0875 },
  { departementCode: 'NIPPES', name: 'ANSE-A-VEAU', femmeCount: 15200, hommeCount: 14800, totalLivres: 27000, latitude: 18.5000, longitude: -73.3500 },
  { departementCode: 'NIPPES', name: 'BARADERES', femmeCount: 13400, hommeCount: 12600, totalLivres: 23400, latitude: 18.4833, longitude: -73.6333 },
  { departementCode: 'NIPPES', name: 'L\'ASILE', femmeCount: 10200, hommeCount: 9800, totalLivres: 18000, latitude: 18.3833, longitude: -73.4500 },
  { departementCode: 'NIPPES', name: 'FOND-DES-NEGRES', femmeCount: 9100, hommeCount: 8900, totalLivres: 16200, latitude: 18.3667, longitude: -73.2167 },
  { departementCode: 'NIPPES', name: 'PETITE-RIVIERE-DE-NIPPES', femmeCount: 8400, hommeCount: 7600, totalLivres: 14400, latitude: 18.4833, longitude: -73.2333 },

  // CARAIBES (Femme: 59,396 | Homme: 56,920 | Total: 116,316)
  { departementCode: 'CARAIBES', name: 'REP. DOMINICAINE', femmeCount: 49500, hommeCount: 46500, totalLivres: 85400, latitude: 18.4861, longitude: -69.9312 },
  { departementCode: 'CARAIBES', name: 'BAHAMAS', femmeCount: 5200, hommeCount: 5400, totalLivres: 9500, latitude: 25.0343, longitude: -77.3963 },
  { departementCode: 'CARAIBES', name: 'ARUBA', femmeCount: 2596, hommeCount: 2720, totalLivres: 4700, latitude: 12.5211, longitude: -69.9683 },
  { departementCode: 'CARAIBES', name: 'GUADELOUPE', femmeCount: 2100, hommeCount: 2300, totalLivres: 3900, latitude: 16.2650, longitude: -61.5510 },

  // AMERIQUE (Femme: 26,896 | Homme: 33,618 | Total: 60,514)
  { departementCode: 'AMERIQUE', name: 'ETATS-UNIS (MIAMI)', femmeCount: 11200, hommeCount: 13400, totalLivres: 21800, latitude: 25.7617, longitude: -80.1918 },
  { departementCode: 'AMERIQUE', name: 'ETATS-UNIS (NEW YORK)', femmeCount: 6800, hommeCount: 7900, totalLivres: 13100, latitude: 40.7128, longitude: -74.0060 },
  { departementCode: 'AMERIQUE', name: 'CHILI', femmeCount: 4696, hommeCount: 6818, totalLivres: 10200, latitude: -33.4489, longitude: -70.6693 },
  { departementCode: 'AMERIQUE', name: 'CANADA (MONTREAL)', femmeCount: 2400, hommeCount: 2600, totalLivres: 4400, latitude: 45.5017, longitude: -73.5673 },
  { departementCode: 'AMERIQUE', name: 'BRESIL', femmeCount: 1800, hommeCount: 2900, totalLivres: 4100, latitude: -23.5505, longitude: -46.6333 },

  // EUROPE (Femme: 2,238 | Homme: 1,877 | Total: 4,115)
  { departementCode: 'EUROPE', name: 'FRANCE (PARIS)', femmeCount: 1650, hommeCount: 1320, totalLivres: 2650, latitude: 48.8566, longitude: 2.3522 },
  { departementCode: 'EUROPE', name: 'BELGIQUE', femmeCount: 348, hommeCount: 317, totalLivres: 580, latitude: 50.8503, longitude: 4.3517 },
  { departementCode: 'EUROPE', name: 'ESPAGNE', femmeCount: 240, hommeCount: 240, totalLivres: 420, latitude: 40.4168, longitude: -3.7038 },

  // ASIE (Femme: 1,420 | Homme: 1,680 | Total: 3,100)
  { departementCode: 'ASIE', name: 'CHINE', femmeCount: 920, hommeCount: 1120, totalLivres: 1820, latitude: 39.9042, longitude: 116.4074 },
  { departementCode: 'ASIE', name: 'JAPON', femmeCount: 500, hommeCount: 560, totalLivres: 930, latitude: 35.6762, longitude: 139.6503 },

  // (Blank) (Femme: 209,307 | Homme: 211,465 | Total: 420,772)
  { departementCode: '(Blank)', name: 'NON SPECIFIE', femmeCount: 209307, hommeCount: 211465, totalLivres: 368307, latitude: 18.5944, longitude: -72.3074 },
];

export const SEED_BUREAUS: SeedBureau[] = [
  {
    code: 'ONI-OUE-01',
    name: 'Bureau Central ONI Port-au-Prince',
    departementCode: 'OUEST',
    communeName: 'PORT-AU-PRINCE',
    address: 'Angle Rue Pavée & Rue du Centre, Port-au-Prince',
    status: 'high_load',
    stationsCount: 18,
    dailyCapacity: 1400,
    todayInscriptions: 1284,
    todayDeliveries: 1152,
    latitude: 18.5392,
    longitude: -72.3350,
  },
  {
    code: 'ONI-OUE-02',
    name: 'Bureau ONI Pétion-Ville',
    departementCode: 'OUEST',
    communeName: 'PETION-VILLE',
    address: 'Rue Panaméricaine #42, Pétion-Ville',
    status: 'active',
    stationsCount: 14,
    dailyCapacity: 1100,
    todayInscriptions: 942,
    todayDeliveries: 880,
    latitude: 18.5125,
    longitude: -72.2853,
  },
  {
    code: 'ONI-OUE-03',
    name: 'Bureau ONI Delmas 33',
    departementCode: 'OUEST',
    communeName: 'DELMAS',
    address: 'Autoroute de Delmas, Carrefour Delmas 33',
    status: 'active',
    stationsCount: 12,
    dailyCapacity: 950,
    todayInscriptions: 810,
    todayDeliveries: 765,
    latitude: 18.5447,
    longitude: -72.3028,
  },
  {
    code: 'ONI-OUE-04',
    name: 'Bureau ONI Croix-des-Bouquets',
    departementCode: 'OUEST',
    communeName: 'CROIX-DES-BOUQUETS',
    address: 'Route Nationale #3, Place Publique',
    status: 'active',
    stationsCount: 10,
    dailyCapacity: 800,
    todayInscriptions: 690,
    todayDeliveries: 640,
    latitude: 18.5768,
    longitude: -72.2263,
  },
  {
    code: 'ONI-OUE-05',
    name: 'Bureau ONI Carrefour',
    departementCode: 'OUEST',
    communeName: 'CARREFOUR',
    address: 'Route des Rails, Lamentin 52',
    status: 'active',
    stationsCount: 10,
    dailyCapacity: 780,
    todayInscriptions: 612,
    todayDeliveries: 575,
    latitude: 18.5411,
    longitude: -72.3992,
  },
  {
    code: 'ONI-ART-01',
    name: 'Bureau Régional ONI Gonaïves',
    departementCode: 'ARTIBONITE',
    communeName: 'GONAIVES',
    address: 'Avenue des Dattes, Gonaïves',
    status: 'active',
    stationsCount: 10,
    dailyCapacity: 720,
    todayInscriptions: 584,
    todayDeliveries: 530,
    latitude: 19.4475,
    longitude: -72.6893,
  },
  {
    code: 'ONI-ART-02',
    name: 'Bureau ONI Saint-Marc',
    departementCode: 'ARTIBONITE',
    communeName: 'SAINT-MARC',
    address: 'Rue Louverture, Saint-Marc',
    status: 'active',
    stationsCount: 8,
    dailyCapacity: 600,
    todayInscriptions: 492,
    todayDeliveries: 448,
    latitude: 19.1082,
    longitude: -72.6938,
  },
  {
    code: 'ONI-NOR-01',
    name: 'Bureau Régional ONI Cap-Haïtien',
    departementCode: 'NORD',
    communeName: 'CAP-HAITIEN',
    address: 'Boulevard du Carénage, Cap-Haïtien',
    status: 'high_load',
    stationsCount: 12,
    dailyCapacity: 900,
    todayInscriptions: 845,
    todayDeliveries: 774,
    latitude: 19.7578,
    longitude: -72.2042,
  },
  {
    code: 'ONI-CEN-01',
    name: 'Bureau Régional ONI Hinche',
    departementCode: 'CENTRE',
    communeName: 'HINCHE',
    address: 'Rue Charlemagne Péralte, Hinche',
    status: 'active',
    stationsCount: 7,
    dailyCapacity: 500,
    todayInscriptions: 398,
    todayDeliveries: 365,
    latitude: 19.1447,
    longitude: -72.0086,
  },
  {
    code: 'ONI-SUD-01',
    name: 'Bureau Régional ONI Les Cayes',
    departementCode: 'SUD',
    communeName: 'LES CAYES',
    address: 'Rue Nicolas Geffrard, Les Cayes',
    status: 'active',
    stationsCount: 9,
    dailyCapacity: 640,
    todayInscriptions: 520,
    todayDeliveries: 482,
    latitude: 18.1933,
    longitude: -73.7460,
  },
  {
    code: 'ONI-NOE-01',
    name: 'Bureau Régional ONI Port-de-Paix',
    departementCode: 'NORD OUEST',
    communeName: 'PORT-DE-PAIX',
    address: 'Rue Notre-Dame, Port-de-Paix',
    status: 'active',
    stationsCount: 7,
    dailyCapacity: 480,
    todayInscriptions: 374,
    todayDeliveries: 341,
    latitude: 19.9389,
    longitude: -72.8300,
  },
  {
    code: 'ONI-SES-01',
    name: 'Bureau Régional ONI Jacmel',
    departementCode: 'SUD EST',
    communeName: 'JACMEL',
    address: 'Avenue Barranquilla, Jacmel',
    status: 'active',
    stationsCount: 7,
    dailyCapacity: 480,
    todayInscriptions: 389,
    todayDeliveries: 356,
    latitude: 18.2342,
    longitude: -72.5347,
  },
  {
    code: 'ONI-NES-01',
    name: 'Bureau Régional ONI Ouanaminthe',
    departementCode: 'NORD EST',
    communeName: 'OUANAMINTHE',
    address: 'Rue Espagnole, Ouanaminthe',
    status: 'active',
    stationsCount: 6,
    dailyCapacity: 420,
    todayInscriptions: 340,
    todayDeliveries: 312,
    latitude: 19.5481,
    longitude: -71.7239,
  },
  {
    code: 'ONI-GAN-01',
    name: 'Bureau Régional ONI Jérémie',
    departementCode: 'GRAND ANSE',
    communeName: 'JEREMIE',
    address: 'Rue Eugène Margron, Jérémie',
    status: 'maintenance',
    stationsCount: 6,
    dailyCapacity: 400,
    todayInscriptions: 180,
    todayDeliveries: 215,
    latitude: 18.6500,
    longitude: -74.1167,
  },
  {
    code: 'ONI-NIP-01',
    name: 'Bureau Régional ONI Miragoâne',
    departementCode: 'NIPPES',
    communeName: 'MIRAGOANE',
    address: 'Route Nationale #2, Miragoâne',
    status: 'active',
    stationsCount: 6,
    dailyCapacity: 380,
    todayInscriptions: 295,
    todayDeliveries: 274,
    latitude: 18.4422,
    longitude: -73.0875,
  },
  {
    code: 'ONI-CAR-01',
    name: 'Antenne Consulaire Saint-Domingue',
    departementCode: 'CARAIBES',
    communeName: 'REP. DOMINICAINE',
    address: 'Calle Juan Sánchez Ramírez #33, Santo Domingo',
    status: 'active',
    stationsCount: 8,
    dailyCapacity: 550,
    todayInscriptions: 428,
    todayDeliveries: 392,
    latitude: 18.4861,
    longitude: -69.9312,
  },
  {
    code: 'ONI-AME-01',
    name: 'Antenne Consulaire Miami',
    departementCode: 'AMERIQUE',
    communeName: 'ETATS-UNIS (MIAMI)',
    address: '259 SW 13th Street, Miami, FL',
    status: 'active',
    stationsCount: 6,
    dailyCapacity: 360,
    todayInscriptions: 245,
    todayDeliveries: 228,
    latitude: 25.7617,
    longitude: -80.1918,
  },
  {
    code: 'ONI-EUR-01',
    name: 'Antenne Consulaire Paris',
    departementCode: 'EUROPE',
    communeName: 'FRANCE (PARIS)',
    address: '35 Villa Croix-Nivert, Paris',
    status: 'active',
    stationsCount: 4,
    dailyCapacity: 220,
    todayInscriptions: 118,
    todayDeliveries: 109,
    latitude: 48.8566,
    longitude: 2.3522,
  },
];

// Totals aligned with national ONI seed:
// Femme Inscrits: 3,476,451 | Homme Inscrits: 3,266,163 | Total Inscrits: 6,742,614
// Femme Livres: 3,128,806 | Homme Livres: 2,923,751 | Total Livres: 6,052,557 (89.77%)
export const SEED_AGE_SEX_DEMOGRAPHICS: SeedAgeSexDemographic[] = [
  {
    ageGroup: '18-24',
    femmeInscrits: 765000,
    hommeInscrits: 718500,
    femmeLivres: 673200,
    hommeLivres: 625100,
    sortOrder: 180,
  },
  {
    ageGroup: '25-34',
    femmeInscrits: 974000,
    hommeInscrits: 914500,
    femmeLivres: 876600,
    hommeLivres: 813900,
    sortOrder: 250,
  },
  {
    ageGroup: '35-44',
    femmeInscrits: 730000,
    hommeInscrits: 686000,
    femmeLivres: 664300,
    hommeLivres: 620800,
    sortOrder: 350,
  },
  {
    ageGroup: '45-54',
    femmeInscrits: 521000,
    hommeInscrits: 490000,
    femmeLivres: 474100,
    hommeLivres: 445900,
    sortOrder: 450,
  },
  {
    ageGroup: '55-64',
    femmeInscrits: 312000,
    hommeInscrits: 294000,
    femmeLivres: 283900,
    hommeLivres: 267500,
    sortOrder: 550,
  },
  {
    ageGroup: '65+',
    femmeInscrits: 174451,
    hommeInscrits: 163163,
    femmeLivres: 156706,
    hommeLivres: 150551,
    sortOrder: 655,
  },
];

